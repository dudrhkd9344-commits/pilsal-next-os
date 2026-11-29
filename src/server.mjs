import {createServer} from 'node:http';
import {reportDraft} from './report-draft.mjs';
import {reportPreview} from './report-preview.mjs';
const skills=Array.from({length:10},(_,i)=>'skill-'+i);
const tenant='synthetic',student='demo';
const events=skills.slice(0,7).map((skill,i)=>({id:'e'+i,tenant,student,skill,status:'mastered',time:i<3?1:2}));
const records=[{id:'o1',tenant,student,time:2,kind:'observation',text:'가상 평가 기록: 10개 기술 중 7개 숙련.',reviewed:true,parentShare:true},{id:'g1',tenant,student,time:2,kind:'goal',text:'다음 평가에서 기본 자세와 균형을 확인합니다.',reviewed:true,parentShare:true}];
export function demoReport(){return reportDraft({tenant,student,skills,events,records,from:1,to:2});}
export function createDemoServer(){
 return createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'});return res.end();}
  if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok',mode:'synthetic-demo'}));}
  if(req.url==='/reports/demo'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(reportPreview(demoReport()));}
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PILSAL NEXT OS</title><style>body{background:#111;color:#fff;font:18px system-ui;margin:0;padding:32px}main{max-width:760px;margin:auto}a{display:inline-block;background:#b91c1c;color:white;padding:16px;text-decoration:none;border-radius:8px}small{color:#ccc}</style><main><small>가상 데이터 전용 · 개발 미리보기</small><h1>PILSAL NEXT OS</h1><h2>성장 관리</h2><p>기술 숙련도와 교육 목표를 확인합니다.</p><a href="/reports/demo">성장 결과지 열기</a></main></html>');}
  res.writeHead(404);res.end();
 });
}
