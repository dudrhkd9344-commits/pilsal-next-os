import {test} from 'node:test';
import assert from 'node:assert/strict';
import {studentMemory} from '../src/student-memory.mjs';
const row=(id,time,extra={})=>({id,time,tenant:'a',student:'s',kind:'observation',text:'가상 관찰 기록',reviewed:true,...extra});
const query=records=>studentMemory({tenant:'a',student:'s',records,asOf:10});
test('chronological cutoff and approval',()=>assert.deepEqual(query([row('b',10),row('a',1),row('c',11),row('d',2,{reviewed:false}),row('e',3,{deleted:true})]).map(x=>x.id),['a','b']));
test('foreign student and tenant excluded',()=>assert.deepEqual(query([row('a',1,{tenant:'b'}),row('b',1,{student:'other'})]),[]));
test('duplicate and malformed records rejected',()=>{assert.throws(()=>query([row('a',1),row('a',2)]));assert.throws(()=>query([row('a',1,{text:''})]));});
test('1000 synthetic students with 60 months',()=>{for(let i=0;i<1000;i++){const student='s'+i;const records=Array.from({length:60},(_,m)=>row(String(m),m+1,{student}));records.push(row('foreign',60,{student,tenant:'b'}));const result=studentMemory({tenant:'a',student,records,asOf:48});assert.equal(result.length,48);assert.equal(result.at(-1).time,48);}});
