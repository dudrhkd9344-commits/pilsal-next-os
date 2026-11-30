import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDemoServer} from '../src/server.mjs';
test('local demo HTTP flow',async()=>{
 const s=createDemoServer();
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 try{
 const base='http://127.0.0.1:'+s.address().port;
 const home=await fetch(base);assert.equal(home.status,200);
 const start=await home.text();
 assert.match(start,/href="\.\/reports\/demo\/"><strong>성장 결과지 보기/);
 const command = await (await fetch(base+'/education/command.html')).text();
 assert.match(command,/href="\.\.\/reports\/demo\/"><strong>성장 결과지 보기/);
 assert.match(start,/<h1>업무 명령<\/h1>/);
 assert.match(start,/href="\.\/dashboard\.html"/);
 const dashboard=await (await fetch(base+'/dashboard.html')).text();
 assert.match(dashboard,/교육 대시보드/);
 assert.match(dashboard,/<dd>3명<\/dd>/);
 assert.match(dashboard,/<dd>2명<\/dd>/);
 assert.match(dashboard,/<dd>\+30%p<\/dd>/);
 assert.equal((dashboard.match(/새 평가 기록 없음/g) ?? []).length,1);
 for (const [slug,name,score] of [['demo','A',70],['student-b','B',40],['student-c','C',10]]) {
  assert.ok(dashboard.includes('href="./reports/'+slug+'/"'));
  const page=await fetch(base+'/reports/'+slug+'/');
  assert.equal(page.status,200);
  const detail=await page.text();
  assert.ok(detail.includes('가상 수련생 '+name));
  assert.ok(detail.includes('aria-label="현재 평가 숙련도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+score+'"'));
 }
 const report=await fetch(base+'/reports/demo');assert.equal(report.status,200);assert.equal(report.headers.get('cache-control'),'no-store');assert.match(report.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 const html=await report.text();assert.match(html,/aria-valuenow="30"/);assert.match(html,/aria-valuenow="70"/);assert.match(html,/학부모 전달 금지/);
 assert.deepEqual(await (await fetch(base+'/health')).json(),{status:'ok',mode:'synthetic-demo'});
 assert.equal((await fetch(base+'/missing')).status,404);
 assert.equal((await fetch(base,{method:'POST'})).status,405);
 }finally{await new Promise(resolve=>s.close(resolve));}
});

test('education serves local Lucide assets and license with restrictive page CSP',async()=>{
 const server=createDemoServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const base='http://127.0.0.1:'+server.address().port;
  const page=await fetch(base+'/education/');
  assert.match(page.headers.get('content-security-policy'),/img-src 'self'/);
  const html=await page.text();
  const icons=[...html.matchAll(/<img src="(\.\/lucide\/[^"]+)" alt=""/g)];
  assert.equal(new Set(icons.map(([,path])=>path)).size,5);
  for (const [,path] of icons) {
   const icon=await fetch(new URL(path,base+'/education/'));
   assert.equal(icon.status,200);
   assert.match(icon.headers.get('content-type'),/^image\/svg\+xml/);
   const svg=await icon.text();
   assert.match(svg,/<svg[\s\S]+viewBox="0 0 24 24"/);
   assert.doesNotMatch(svg,/<script|<foreignObject|\b(?:href|onload)=/i);
  }
  assert.match(html,/href="\.\/lucide\/LICENSE"/);
  const license=await (await fetch(base+'/education/lucide/LICENSE')).text();
  assert.match(license,/ISC License/);
  assert.match(license,/Cole Bemis/);
  assert.equal((await fetch(base+'/education/lucide/unknown.svg')).status,404);
 } finally {
  await new Promise(resolve=>server.close(resolve));
 }
});
