import {test} from 'node:test';import assert from 'node:assert/strict';import {backup,restore} from '../src/backup.mjs';
const p='synthetic-password';
test('1000 records round trip',async()=>{const rows=Array.from({length:1000},(_,i)=>({id:String(i),tenant:'a',score:i}));const b=await backup(rows,'a',p);assert.deepEqual(await restore(b,'a',p),rows);});
test('wrong password and tenant rejected',async()=>{const b=await backup([],'a',p);await assert.rejects(restore(b,'b',p));await assert.rejects(restore(b,'a','wrong-password'));});
test('tampering rejected',async()=>{const b=await backup([],'a',p);const bytes=Buffer.from(b.data,'base64');bytes[0]^=1;await assert.rejects(restore({...b,data:bytes.toString('base64')},'a',p));});
test('duplicate and foreign records rejected',async()=>{await assert.rejects(backup([{id:'1',tenant:'b'}],'a',p));await assert.rejects(backup([{id:'1',tenant:'a'},{id:'1',tenant:'a'}],'a',p));});
