import {analyzeEducation} from '../src/education-store.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openSnapshots} from '../backend/snapshot-store.mjs';
import {createSnapshotServer} from '../backend/snapshot-server.mjs';

const profile = number => ({id:'v-'+number,number,age:5+number%20,joined:'2021-01-01'});
const document = students => ({version:1,students,evaluations:[],goals:[],sessions:[]});

test('real HTTP auth, concurrent writes, role isolation, rollback, and file-backed restart',async ()=>{
  const directory = await mkdtemp(join(tmpdir(),'pilsal-snapshot-'));
  const path = join(directory,'education.sqlite');
  const actors = [
    {dojo:'dojo-a',role:'owner'}, {dojo:'dojo-a',role:'coach'},
    {dojo:'dojo-a',role:'viewer'}, {dojo:'dojo-b',role:'owner'}
  ].map(actor=>({...actor,token:randomBytes(32).toString('base64url')}));
  const config = actors.map(({dojo,role,token})=>({dojo,role,tokenHash:createHash('sha256').update(token).digest('hex')}));
  let store = openSnapshots(path);
  const server = createSnapshotServer({read:(...args)=>store.read(...args),replace:(...args)=>store.replace(...args),restore:(...args)=>store.restore(...args),revisions:(...args)=>store.revisions(...args),isRevoked:id=>store.isRevoked(id),revoke:id=>store.revoke(id)},config);
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin = 'http://127.0.0.1:'+server.address().port;
    const operator = await fetch(origin+'/');
    assert.equal(operator.status,200);
    assert.match(await operator.text(),/도장 백업 관리/);
    assert.match(operator.headers.get('content-security-policy'),/connect-src 'self'/);
    assert.equal((await fetch(origin+'/operator.mjs')).status,200);
    const base = origin+'/api/dojos/';
    const call = (actor,dojo='dojo-a',method='GET',{revision,payload,restore}={}) => fetch(base+dojo+'/education'+(restore?'/restore/'+restore:''),{
      method, headers:{
        ...(actor === null ? {} : {authorization:'Bearer '+actors[actor].token}),
        ...(revision === undefined ? {} : {'if-match':'"'+revision+'"'}),
        ...(payload === undefined ? {} : {'content-type':'application/json'})
      },
      body:payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload)
    });
    assert.equal((await call(null)).status,401);
    assert.equal((await call(3)).status,403);
    assert.equal((await call(2,'dojo-a','PUT',{revision:0,payload:document([])})).status,403);
    assert.equal((await call(1,'dojo-a','PUT',{payload:document([])})).status,428);
    const first=document(Array.from({length:1000},(_,i)=>profile(i+1)));
    first.evaluations.push({id:'old-eval',student:'v-1',course:'basics',skill:'step',day:'2021-11-28',status:'practice'});
    first.goals.push({id:'old-goal',student:'v-1',course:'basics',skill:'step',due:'2026-12-31'});
    const imported=await call(1,'dojo-a','PUT',{revision:0,payload:first});
    assert.equal(imported.status,200);
    assert.equal(imported.headers.get('etag'),'"1"');
    assert.deepEqual((await imported.json()).document,first);
    assert.deepEqual((await (await call(3,'dojo-b')).json()).document,document([]));
    const edits = [12,19].map(age=>({...first,students:first.students.map((row,index)=>index?row:{...row,age})}));
    const conflicts = await Promise.all(edits.map(payload=>call(1,'dojo-a','PUT',{revision:1,payload})));
    assert.deepEqual(conflicts.map(res=>res.status).sort(),[200,409]);
    assert.equal((await call(1,'dojo-a','PUT',{revision:2,payload:'{broken'})).status,422);
    assert.equal((await call(1,'dojo-a','PUT',{revision:2,payload:{...first,students:[...first.students,profile(1)]}})).status,422);
    assert.equal((await call(1,'dojo-a','PUT',{revision:2,payload:'x'.repeat(5_000_001)})).status,413);
    assert.equal((await call(1,'dojo-a','POST',{revision:2,restore:1})).status,403);
    assert.equal((await call(3,'dojo-b','POST',{revision:0,restore:1})).status,404);
    assert.equal((await call(0,'dojo-a','POST',{revision:2,restore:1})).headers.get('etag'),'"3"');
    const history = actor=>fetch(base+'dojo-a/education/revisions',{headers:{authorization:'Bearer '+actors[actor].token}});
    assert.equal((await history(1)).status,403);
    assert.equal((await history(3)).status,403);
    assert.deepEqual(await (await history(0)).json(),{revisions:[3,2,1]});
    const access = (actor,dojo='dojo-a',id) => fetch(base+dojo+'/access'+(id?'/'+id:''),{
      method:id?'DELETE':'GET',headers:{authorization:'Bearer '+actors[actor].token}
    });
    assert.equal((await access(1)).status,403);
    const {entries} = await (await access(0)).json();
    assert.deepEqual(entries.map(entry=>entry.role),['coach','viewer']);
    assert.equal((await access(3,'dojo-b',entries[0].id)).status,404);
    assert.equal((await fetch(origin+'/work-modules/education-store.mjs')).status,200);
    assert.equal((await fetch(origin+'/work-modules/command-ui.mjs')).status,404);
    const coachRecord = {...first,evaluations:[...first.evaluations,{id:'today-eval',student:'v-1',course:'basics',skill:'step',day:'2026-11-30',status:'mastered'}]};
    assert.equal((await call(1,'dojo-a','PUT',{revision:3,payload:coachRecord})).status,200);
    const ownerRecord = (await (await call(0)).json()).document;
    assert.equal(analyzeEducation(ownerRecord,'v-1','basics','2026-11-30').report.metrics.after.percent,25);
    assert.equal((await access(0,'dojo-a',entries[0].id)).status,200);
    assert.equal((await call(1,'dojo-a','PUT',{revision:4,payload:first})).status,401);
    assert.equal((await call(0,'dojo-a','POST',{revision:4,restore:1})).headers.get('etag'),'"5"');
    assert.equal((await call(1)).status,401);
    store.close();
    store=openSnapshots(path);
    assert.equal((await call(1)).status,401);
    assert.equal((await (await access(0)).json()).entries[0].revoked,true);
    assert.deepEqual(await (await call(2)).json(),{revision:5,document:first,role:'viewer'});
    assert.deepEqual(await (await call(3,'dojo-b')).json(),{revision:0,document:document([]),role:'owner'});
  } finally {
    await new Promise(resolve=>server.close(resolve));
    store.close();
    await rm(directory,{recursive:true,force:true});
  }
});

test('all supported synthetic cohort sizes keep independent dojo snapshots',()=>{
  const store=openSnapshots(':memory:');
  try {
    for(const count of [1,10,50,100,300,500,1000]){
      const dojo='sample-'+count;
      const snapshot=document(Array.from({length:count},(_,i)=>profile(i+1)));
      store.replace(dojo,0,JSON.stringify(snapshot));
      store.replace(dojo,1,JSON.stringify(document([])));
      assert.deepEqual(store.restore(dojo,2,1),{revision:3,document:snapshot});
    }
    assert.equal(store.read('sample-50').document.students.length,50);
  } finally {store.close();}
});
