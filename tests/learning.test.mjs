import {test} from 'node:test';import assert from 'node:assert/strict';import {recommend} from '../src/learning.mjs';
const rows=(n,fn=()=>true)=>Array.from({length:n},(_,i)=>({id:String(i),tenant:'a',strategy:'x',success:fn(i),time:i,consent:true,reviewed:true}));
test('minimum samples and review',()=>{assert.deepEqual(recommend(rows(29),'a'),[]);assert.equal(recommend(rows(30),'a')[0].requiresReview,true)});
test('holdout regression rejected',()=>assert.deepEqual(recommend(rows(30,i=>i<20),'a'),[]));
test('tenant and consent isolation',()=>{assert.deepEqual(recommend(rows(1000),'b'),[]);assert.deepEqual(recommend(rows(30).map(e=>({...e,consent:false})),'a'),[])});
test('duplicate and malformed feedback rejected',()=>{assert.throws(()=>recommend([...rows(30),rows(1)[0]],'a'));assert.throws(()=>recommend([{...rows(1)[0],success:'yes'}],'a'))});
test('1000 synthetic feedback events',()=>assert.equal(recommend(rows(1000,i=>i%5!==0),'a')[0].samples,1000));
