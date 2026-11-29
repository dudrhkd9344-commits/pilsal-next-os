import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDemoServer} from '../src/server.mjs';
test('local demo HTTP flow',async()=>{
 const s=createDemoServer();
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 try{
 const base='http://127.0.0.1:'+s.address().port;
 const home=await fetch(base);assert.equal(home.status,200);assert.match(await home.text(),/href="\/reports\/demo"/);
 const report=await fetch(base+'/reports/demo');assert.equal(report.status,200);assert.equal(report.headers.get('cache-control'),'no-store');assert.match(report.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 const html=await report.text();assert.match(html,/aria-valuenow="30"/);assert.match(html,/aria-valuenow="70"/);assert.match(html,/학부모 전달 금지/);
 assert.deepEqual(await (await fetch(base+'/health')).json(),{status:'ok',mode:'synthetic-demo'});
 assert.equal((await fetch(base+'/missing')).status,404);
 assert.equal((await fetch(base,{method:'POST'})).status,405);
 }finally{await new Promise(resolve=>s.close(resolve));}
});
