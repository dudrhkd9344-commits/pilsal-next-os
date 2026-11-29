import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCase,addEvent,closeCase,aggregateCases} from '../src/consultation.mjs';
const sample=()=>createCase({id:'synthetic',tenant:'a',category:'parent',consent:true});
test('case lifecycle',()=>{const c=addEvent(sample(),'a',{kind:'meeting',note:'synthetic',date:'2026-11-30'});assert.equal(c.events.length,1);assert.throws(()=>addEvent(closeCase(c,'a'),'a',{kind:'meeting',note:'x',date:'2026-11-30'}));});
test('tenant isolation',()=>{assert.throws(()=>closeCase(sample(),'b'));assert.throws(()=>addEvent(sample(),'b',{}));});
test('aggregate suppresses small groups and excludes other tenants',()=>{assert.deepEqual(aggregateCases([sample()],'a'),{});assert.deepEqual(aggregateCases(Array.from({length:5},sample),'a'),{parent:5});assert.deepEqual(aggregateCases(Array.from({length:5},sample),'b'),{});});
