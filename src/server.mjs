import {educationAssets} from './education-assets.mjs';
import {createServer} from 'node:http';
import {reportDraft} from './report-draft.mjs';
import {dashboard} from './dashboard.mjs';
import {reportPreview} from './report-preview.mjs';
const skills=Array.from({length:10},(_,i)=>'skill-'+i);
const tenant='synthetic',student='demo';
const events=skills.slice(0,7).map((skill,i)=>({id:'e'+i,tenant,student,skill,status:'mastered',time:i<3?1:2}));
const records=[{id:'o1',tenant,student,time:2,kind:'observation',text:'가상 평가 기록: 10개 기술 중 7개 숙련.',reviewed:true,parentShare:true},{id:'g1',tenant,student,time:2,kind:'goal',text:'다음 평가에서 기본 자세와 균형을 확인합니다.',reviewed:true,parentShare:true}];
export function demoReport(){return reportDraft({tenant,student,skills,events,records,from:1,to:2});}

const students = [
 { name: '가상 수련생 A', slug: 'demo', report: demoReport() },
 { name: '가상 수련생 B', slug: 'student-b', report: syntheticReport('student-b', 2, 4) },
 { name: '가상 수련생 C', slug: 'student-c', report: syntheticReport('student-c', 1, 1) }
];
export const dashboardRoutes = ['/','/dashboard.html', ...students.map(({ slug }) => `/reports/${slug}/`)];

function syntheticReport(student, previous, current) {
 const events = skills.slice(0, current).map((skill, index) => ({
  id: skill, tenant, student, skill, status: 'mastered', time: index < previous ? 1 : 2
 }));
 const records = [{
  id: 'goal', tenant, student, time: 2, kind: 'goal', reviewed: true, parentShare: true,
  text: student === 'student-b' ? '기본 스텝 평가에서 이동 후 균형을 확인합니다.' : '다음 수업에 기본 동작을 다시 평가합니다.'
 }];
 return reportDraft({ tenant, student, skills, events, records, from: 1, to: 2 });
}
export function createDemoServer(){
 return createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'});return res.end();}
  if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok',mode:'synthetic-demo'}));}
  const path = req.url.split('?')[0];
  if (path === '/education') {
   res.writeHead(308,{Location:'/education/'});
   return res.end();
  }
  const asset = path.startsWith('/education/') && educationAssets.get(path.slice('/education/'.length) || 'index.html');
  if (asset) {
   res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
   res.writeHead(200,{'Content-Type':asset.type});
   return res.end(asset.content);
  }

  const selected = students.find(({ slug }) => path === `/reports/${slug}/` || path === `/reports/${slug}`);
  if (path === '/') {
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   return res.end(educationAssets.get('command.html').content.toString().replace(/(href|src)="\.\//g,'$1="./education/').replace('href="../reports/demo/"','href="./reports/demo/"').replace('href="../dashboard.html"','href="./dashboard.html"').replace('href="../"','href="./"'));
  }
  if (selected || path === '/dashboard.html') {
   res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
   return res.end(selected ? reportPreview(selected.report, { name: selected.name, home: '../../dashboard.html' }) : dashboard(students));
  }
  res.writeHead(404);res.end();
 });
}
