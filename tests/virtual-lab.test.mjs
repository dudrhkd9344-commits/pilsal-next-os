import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulate} from '../src/virtual-lab.mjs';
for(const seed of [42,98765])for(const count of [1,10,50,100,300,500,1000])for(const months of [1,3,12,36,60]){
 test('lab '+[seed,count,months].join('/'),()=>{const r=simulate({seed,count,months});assert.equal(r.passed,count);assert.equal(r.failed,0);assert.ok(r.records<=count*months*4);assert.ok(r.missing<=count);});
}
test('deterministic results excluding timing',()=>{const a=simulate({seed:19,count:50,months:12}),b=simulate({seed:19,count:50,months:12});delete a.elapsedMs;delete b.elapsedMs;assert.deepEqual(a,b);});
test('invalid experiment boundaries',()=>{for(const opts of [{count:0},{count:1001},{months:0},{months:61},{seed:-1},{seed:4294967296},{count:1.5}])assert.throws(()=>simulate(opts),RangeError);});
