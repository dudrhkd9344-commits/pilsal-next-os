import {test} from 'node:test';import assert from 'node:assert/strict';import {growthReport} from '../src/growth.mjs';
const base={tenant:'a',student:'s',skills:['kick','fall'],from:0,to:10};
const e=(id,skill,status,time)=>({id,skill,status,time,tenant:'a',student:'s'});
test('growth and next skill',()=>{const x=growthReport({...base,events:[e('1','kick','mastered',5)]});assert.equal(x.change,50);assert.deepEqual(x.nextSkills,['fall']);});
test('no observations not improvement',()=>assert.equal(growthReport({...base,events:[]}).evidence,'no-new-observations'));
test('foreign data excluded',()=>assert.equal(growthReport({...base,events:[{...e('1','kick','mastered',5),tenant:'b'}]}).after.mastered,0));
test('regression visible',()=>assert.equal(growthReport({...base,events:[e('1','kick','mastered',0),e('2','kick','practice',5)]}).change,-50));
test('1000 synthetic students',()=>{const events=Array.from({length:1000},(_,i)=>({...e(String(i),'kick','mastered',5),student:String(i)}));for(let i=0;i<1000;i++)assert.equal(growthReport({...base,student:String(i),events}).after.mastered,1);});

test('nonadjacent simultaneous conflict',()=>assert.throws(()=>growthReport({...base,events:[e('1','kick','mastered',5),e('2','fall','practice',5),e('3','kick','practice',5)]}),/Conflicting assessment/));
test('numeric ID rejected',()=>assert.throws(()=>growthReport({...base,events:[e(1,'kick','mastered',5)]}),TypeError));
