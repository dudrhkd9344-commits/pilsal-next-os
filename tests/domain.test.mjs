import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assess,learningScore,rankStrategies,gameDifficulty} from '../src/domain.mjs';
test('population simulations',()=>{for(const n of [1,50,300,1000]){const skills=Array.from({length:30},(_,i)=>i);for(let j=0;j<n;j++){const count=j%31;const result=assess(skills.slice(0,count).map(skill=>({skill,status:'mastered'})),skills);assert.equal(result.mastered,count);assert.equal(result.eligible,count===30);}}});
test('latest assessment wins and empty curriculum not eligible',()=>{assert.equal(assess([{skill:1,status:'mastered'},{skill:1,status:'practice'}],[1,1]).mastered,0);assert.equal(assess([],[]).eligible,false);});
test('invalid assessment rejected',()=>assert.throws(()=>assess([{skill:2,status:'mastered'}],[1])));
test('feedback ranking and cold start',()=>{assert.equal(learningScore(0,0),.5);assert.equal(rankStrategies([{id:'a',successes:1,failures:9},{id:'b',successes:9,failures:1}])[0].id,'b');assert.throws(()=>learningScore(-1,0));});
test('adaptive difficulty bounded',()=>{assert.equal(gameDifficulty(5,Array(10).fill(true)),6);assert.equal(gameDifficulty(1,Array(10).fill(false)),1);assert.equal(gameDifficulty(10,Array(10).fill(true)),10);assert.equal(gameDifficulty(5,[true]),5);});
