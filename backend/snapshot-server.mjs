import {educationAssets} from '../src/education-assets.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {SnapshotError} from './snapshot-store.mjs';

const operatorAssets = new Map([
  ['/', 'index.html','text/html'],
  ['/operator.css','operator.css','text/css'],
  ['/operator.mjs','operator.mjs','text/javascript']
].map(([route,file,type])=>[route,{type,content:readFileSync(new URL('./operator/'+file,import.meta.url))}]));

const workModules = new Set(['education-store.mjs','report-draft.mjs','growth.mjs','domain.mjs','student-memory.mjs']);
const maxBody = 5_000_000;
const digest = token => createHash('sha256').update(token).digest();

function credentials(config) {
  if (!Array.isArray(config) || !config.length) throw Error('가상 도장 인증 설정이 필요합니다.');
  const used = new Set();
  return config.map(entry=>{
    if (!entry || typeof entry.dojo !== 'string' || !/^[a-z0-9-]{1,48}$/.test(entry.dojo)
      || !['viewer','coach','owner'].includes(entry.role) || typeof entry.tokenHash !== 'string' || !/^[0-9a-f]{64}$/.test(entry.tokenHash)
      || used.has(entry.tokenHash)) throw Error('가상 도장 인증 설정의 형식 또는 중복을 확인하세요.');
    used.add(entry.tokenHash);
    return {dojo:entry.dojo,role:entry.role,id:digest('pilsal-access:'+entry.tokenHash).toString('hex'),digest:Buffer.from(entry.tokenHash,'hex')};
  });
}

async function body(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new SnapshotError(415,'application/json 요청만 허용합니다.');
  let length = 0;
  const chunks = [];
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    length += chunk.length;
    if (length > maxBody) {
      req.resume();
      throw new SnapshotError(413,'백업 요청 크기 제한을 초과했습니다.');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function revision(value) {
  if (typeof value !== 'string' || !/^"\d{1,16}"$/.test(value) || !Number.isSafeInteger(Number(value.slice(1,-1)))) return null;
  return Number(value.slice(1,-1));
}

export function createSnapshotServer(store,config) {
  const principals = credentials(config);
  return createServer({requestTimeout:15000,headersTimeout:10000},async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    const send = (status,payload) => {
      res.writeHead(status);
      res.end(JSON.stringify(payload));
    };
    try {
      const moduleName = req.url.startsWith('/work-modules/') && req.url.slice('/work-modules/'.length);
      const workModule = workModules.has(moduleName) && educationAssets.get(moduleName);
      const asset = operatorAssets.get(req.url) ?? (workModule && workModule.type.startsWith('text/javascript') ? workModule : null);
      if (asset && req.method === 'GET') {
        res.setHeader('Content-Type',asset.type+'; charset=utf-8');
        res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
        res.end(asset.content);
        return;
      }
      const route = req.url.match(/^\/api\/dojos\/([a-z0-9-]{1,48})\/education(?:\/(revisions)|\/restore\/(\d{1,16}))?$/);
      const access = req.url.match(/^\/api\/dojos\/([a-z0-9-]{1,48})\/access(?:\/([0-9a-f]{64}))?$/);
      if (!route && !access) return send(404,{error:'경로를 찾을 수 없습니다.'});
      const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
      const hash = token ? digest(token) : null;
      const principal = hash ? principals.find(entry=>timingSafeEqual(entry.digest,hash)) : null;
      if (!principal || store.isRevoked(principal.id)) return send(401,{error:'인증이 필요합니다.'});
      const [,dojo,revisions,restore] = route ?? access;
      if (dojo !== principal.dojo) return send(403,{error:'이 도장에 접근할 수 없습니다.'});
      if (access) {
        if (principal.role !== 'owner') return send(403,{error:'소유자만 접속 권한을 관리할 수 있습니다.'});
        const entries = principals.filter(entry=>entry.dojo===dojo && entry.role!=='owner');
        if (!access[2] && req.method==='GET') {
          return send(200,{entries:entries.map(({id,role})=>({id,role,revoked:store.isRevoked(id)}))});
        }
        if (access[2] && req.method==='DELETE') {
          if (!entries.some(entry=>entry.id===access[2])) return send(404,{error:'회수할 접속 권한을 찾을 수 없습니다.'});
          store.revoke(access[2]);
          return send(200,{revoked:true});
        }
        return send(405,{error:'요청 방식을 사용할 수 없습니다.'});
      }
      if (revisions) {
        if (req.method !== 'GET') return send(405,{error:'요청 방식을 사용할 수 없습니다.'});
        if (principal.role !== 'owner') return send(403,{error:'이 작업의 권한이 없습니다.'});
        return send(200,{revisions:store.revisions(dojo)});
      }
      let result;
      if (!restore && req.method === 'GET') result = store.read(dojo);
      else if ((!restore && req.method === 'PUT') || (restore && req.method === 'POST')) {
        if (principal.role === 'viewer' || (restore && principal.role !== 'owner')) return send(403,{error:'이 작업의 권한이 없습니다.'});
        const expected = revision(req.headers['if-match']);
        if (expected === null) return send(428,{error:'현재 백업 버전을 If-Match로 지정하세요.'});
        if (restore && (!Number.isSafeInteger(Number(restore)) || Number(restore)<1)) return send(404,{error:'백업 버전을 찾을 수 없습니다.'});
        const document = restore ? undefined : await body(req);
        if (store.isRevoked(principal.id)) return send(401,{error:'접속 권한이 회수되었습니다.'});
        result = restore ? store.restore(dojo,expected,Number(restore)) : store.replace(dojo,expected,document);
      } else return send(405,{error:'요청 방식을 사용할 수 없습니다.'});
      res.setHeader('ETag','"'+result.revision+'"');
      return send(200,{...result,role:principal.role});
    } catch (error) {
      if (res.destroyed) return;
      return send(error instanceof SnapshotError ? error.status : 500,{error:error instanceof SnapshotError ? error.message : '저장 요청을 처리하지 못했습니다.'});
    }
  });
}
