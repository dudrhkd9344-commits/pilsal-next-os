const element = id => document.getElementById(id);
let session;
let current;
let pending;
let busy = false;

const status = message => { element('status').textContent = message; };
function clearReview() {
  pending = undefined;
  element('approval').hidden = true;
}
function closeSession() {
  session = undefined;
  current = undefined;
  clearReview();
  element('records').hidden = true;
  element('file').value = '';
  element('token').value = '';
}
async function request(path = '',options = {},resource = 'education') {
  const response = await fetch('/api/dojos/'+session.dojo+'/'+resource+path,{
    ...options,
    cache:'no-store',
    headers:{Authorization:'Bearer '+session.token,...options.headers}
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) closeSession();
    if (response.status === 409) current = undefined;
    throw Error(data.error);
  }
  return {data,etag:response.headers.get('ETag')};
}
function summarize(document) {
  return '수련생 '+document.students.length+'명 · 평가 '+document.evaluations.length+'건 · 목표 '+document.goals.length+'건 · 일정 '+document.sessions.length+'건';
}
async function refresh() {
  clearReview();
  const latest = await request();
  current = latest;
  element('summary').textContent = '버전 '+latest.data.revision+' · '+summarize(latest.data.document);
  element('replace').hidden = latest.data.role === 'viewer';
  element('recover').hidden = true;
  element('access').hidden = true;
  if (latest.data.role === 'owner') {
    const history = await request('/revisions');
    const versions = history.data.revisions.filter(revision=>revision !== latest.data.revision);
    element('revision').replaceChildren(...versions.map(version=>new Option('버전 '+version,version)));
    element('recover').hidden = !versions.length;
    const {data} = await request('',{},'access');
    const entries = data.entries.filter(entry=>!entry.revoked);
    element('access-list').replaceChildren(...entries.map(entry=>new Option((entry.role==='coach'?'지도자':'조회 전용')+' · '+entry.id.slice(0,8),entry.id)));
    element('revoke').disabled = !entries.length;
    element('access').hidden = false;
  }
  element('records').hidden = false;
  status('최신 버전을 조회했습니다.');
}
function handle(action) {
  return async event=>{
    event.preventDefault();
    if (busy) return;
    busy = true;
    try { await action(); }
    catch (error) { status(error.message); }
    finally { busy = false; }
  };
}
function review(label,operation) {
  if (!current) throw Error('최신 버전을 먼저 조회하세요.');
  pending = {...operation,etag:current.etag};
  element('proposal').textContent = label+' 기존 버전은 복원 이력에 보관됩니다.';
  element('approval').hidden = false;
}
element('connect').onsubmit = handle(async ()=>{
  const token = element('token').value;
  closeSession();
  const dojo = element('dojo').value.trim();
  if (!/^[a-z0-9-]{1,48}$/.test(dojo) || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error('도장 코드와 접속 토큰 형식을 확인하세요.');
  session = {dojo,token};
  await refresh();
});
element('refresh').onclick = handle(refresh);
element('disconnect').onclick = handle(()=>{
  closeSession();
  status('접속을 종료했습니다.');
});
element('export').onclick = handle(()=>{
  if (!current) throw Error('최신 버전을 먼저 조회하세요.');
  const url = URL.createObjectURL(new Blob([JSON.stringify(current.data.document,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pilsal-'+session.dojo+'-v'+current.data.revision+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
element('replace').onsubmit = handle(async ()=>{
  clearReview();
  const file = element('file').files[0];
  if (!file || file.size > 5_000_000) throw Error('5MB 이내 가상 백업을 선택하세요.');
  const body = await file.text();
  const document = JSON.parse(body);
  if (document?.version !== 1 || !['students','evaluations','goals'].every(key=>Array.isArray(document[key]))) throw Error('교육 백업 형식을 확인하세요.');
  review(summarize({...document,sessions:Array.isArray(document.sessions)?document.sessions:[]})+'을 반영합니다.',{path:'',method:'PUT',body});
});
element('recover').onsubmit = handle(()=>{
  const revision = element('revision').value;
  if (!/^\d+$/.test(revision)) throw Error('복원할 버전을 선택하세요.');
  review('버전 '+revision+'의 내용을 새 버전으로 복원합니다.',{path:'/restore/'+revision,method:'POST'});
});
element('revoke').onclick = handle(()=>{
  const entry = element('access-list').selectedOptions[0];
  if (!entry) return;
  pending = {accessId:entry.value};
  element('proposal').textContent = entry.textContent+' 권한을 회수합니다. 현재 토큰은 다시 사용할 수 없습니다.';
  element('approval').hidden = false;
  element('approval').scrollIntoView({block:'nearest'});
});
element('cancel').onclick = handle(clearReview);
element('apply').onclick = handle(async ()=>{
  const action = pending;
  clearReview();
  if (!action) return;
  if (action.accessId) {
    await request('/'+action.accessId,{method:'DELETE'},'access');
    await refresh();
    status('접속 권한을 회수했습니다.');
    return;
  }
  const saved = await request(action.path,{method:action.method,body:action.body,headers:{'If-Match':action.etag,...(action.body ? {'Content-Type':'application/json'} : {})}});
  try { await refresh(); }
  catch { status('버전 '+saved.data.revision+' 저장을 확인했습니다. 최신 화면을 다시 조회하세요.');return; }
  status('버전 '+saved.data.revision+'에 반영했습니다.');
});
