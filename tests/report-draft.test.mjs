import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportDraft} from '../src/report-draft.mjs';
const base={tenant:'a',student:'s',skills:['kick','fall'],events:[],records:[],from:1,to:2};
const row=(id,extra={})=>({id,tenant:'a',student:'s',time:2,kind:'observation',text:id,reviewed:true,parentShare:true,...extra});
test('only approved shared current observations',()=>{const r=reportDraft({...base,records:[row('ok'),row('private',{parentShare:false}),row('deleted',{deleted:true}),row('future',{time:3}),row('foreign',{tenant:'b'}),row('unreviewed',{reviewed:false}),row('old',{time:1}),row('other',{student:'t'})]});assert.deepEqual(r.observations.map(x=>x.sourceId),['ok']);assert.equal(r.status,'draft');assert.equal(r.requiresCoachReview,true);});
test('missing assessment explicitly stated',()=>assert.match(reportDraft(base).summary,/새로운 기술 평가 기록이 없습니다/));
test('independent expected counts and change',()=>{const r=reportDraft({...base,events:[{id:'1',tenant:'a',student:'s',skill:'kick',status:'mastered',time:1},{id:'2',tenant:'a',student:'s',skill:'fall',status:'mastered',time:2}]});assert.equal(r.metrics.before.mastered,1);assert.equal(r.metrics.after.mastered,2);assert.equal(r.metrics.change,50);});
test('latest shared goal only',()=>assert.deepEqual(reportDraft({...base,records:[row('old',{kind:'goal',time:1}),row('new',{kind:'goal'}),row('private',{kind:'goal',parentShare:false})]}).goals.map(x=>x.sourceId),['new']));
