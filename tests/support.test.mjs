import {test} from 'node:test';import assert from 'node:assert/strict';import {supportPlan} from '../src/support.mjs';
const base={category:'wellbeing',safety:'none',voluntary:true};
test('urgent overrides refusal',()=>assert.equal(supportPlan({...base,safety:'immediate',voluntary:false}).priority,'urgent'));
test('concern requires professional review',()=>assert.equal(supportPlan({...base,safety:'concern'}).priority,'professional'));
test('unknown never treated as safe',()=>assert.equal(supportPlan({...base,safety:'unknown'}).priority,'clarify'));
test('voluntary participation',()=>assert.equal(supportPlan({...base,voluntary:false}).priority,'respect'));
test('all categories and privacy',()=>{for(const category of ['enrollment','parent','renewal','wellbeing','athlete']){const p=supportPlan({...base,category});assert.equal(p.priority,'routine');assert.equal(p.externalAI,false);assert.equal(p.review,true)}});
test('invalid input rejected',()=>assert.throws(()=>supportPlan({...base,category:'toString'})));
