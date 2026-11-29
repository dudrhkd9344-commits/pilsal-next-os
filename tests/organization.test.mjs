import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyEducation,restoreEducation} from '../src/education-store.mjs';
import {commitSessionChange} from '../src/command-context.mjs';
import {authorizeWork,executeOrganization,organizationSettings,teams} from '../src/organization.mjs';

let id=0;
const env={today:'2026-11-30',makeId:()=> 'team-'+(++id)};
const run=(state,text,context=null,config=null)=>executeOrganization(state,text,context,env,config);

test('routes narrowly and blocks disabled owners without changing data',()=>{
  assert.equal(teams.length,15);
  assert.equal(teams.filter(team=>team.connected).length,8);
  const original=emptyEducation();
  assert.throws(()=>run(original,'내일 대련 수련 등록',null,{disabled:['schedule']}),/비활성화/);
  assert.deepEqual(original,emptyEducation());
  const result=run(original,'내일 대련 수련 등록');
  assert.deepEqual(result.trace.map(row=>row.team),['operations','schedule','quality']);
  assert.equal(result.state.sessions.length,1);
  const notice=run(result.state,'이걸로 학부모 공지도 만들어줘',result.context);
  assert.deepEqual(notice.trace.map(row=>row.team),['operations','writing','quality']);
  assert.equal(notice.state,result.state);
  assert.deepEqual(organizationSettings({disabled:['quality','fieldtrip','writing','writing']}),{disabled:['writing']});
});

test('rechecks permissions on confirmation and surfaces actual timed conflicts',()=>{
  const first=run(emptyEducation(),'오늘 대련 수련 등록');
  const timed=run(first.state,'오전 10시부터 오후 5시까지야',first.context);
  const second=run(timed.state,'오늘 선수팀 훈련 등록');
  const collision=run(second.state,'오후 1시부터 오후 3시까지야',second.context);
  assert.ok(collision.trace.some(row=>row.status==='확인 필요'));
  const proposal=run(collision.state,'그 일정을 내일로 미뤄줘',second.context);
  assert.equal(proposal.state,collision.state);
  const next=commitSessionChange(proposal.state,proposal.pending,env);
  assert.throws(()=>authorizeWork({state:next,previous:proposal.state},{disabled:['schedule']}),/비활성화/);
  assert.deepEqual(authorizeWork({state:next,previous:proposal.state},null).trace.map(x=>x.team),['operations','schedule','quality']);
});

test('counseling workflow cross-checks data and does not write records',()=>{
  const prepared=run(emptyEducation(),'가상 수련생 301 12세 등록 그리고 가상 수련생 301 오늘 기본 자세 숙련 기록');
  const result=run(prepared.state,'가상 수련생 301 기본기 상담 자료 준비');
  assert.equal(result.state,prepared.state);
  assert.deepEqual(result.trace.map(row=>row.team),['operations','data','growth','education','consultation','writing','quality']);
  assert.match(result.results[0].detail,/평가 1건.*4개 기술 중 1개 숙련/);
  assert.match(result.results[0].detail,/판단할 수 없습니다/);
  assert.throws(()=>run(prepared.state,'가상 수련생 301 상담 자료 준비',null,{disabled:['growth']}),/비활성화/);
});

test('1,000-student lookup does not disclose another student’s ratings',()=>{
  const students=Array.from({length:1000},(_,i)=>({id:'s-'+i,number:i+1,age:12,joined:'2026-11-01'}));
  const evaluations=[{id:'ev-1',student:'s-0',course:'basics',skill:'step',day:'2026-11-01',status:'mastered'}];
  const state=restoreEducation(JSON.stringify({...emptyEducation(),students,evaluations}));
  const result=run(state,'가상 수련생 1000 상담 자료 준비');
  assert.match(result.results[0].detail,/평가가 없습니다/);
  assert.doesNotMatch(result.results[0].detail,/1개 숙련/);
  assert.throws(()=>run(state,'가상 수련생 1001 상담 자료 준비'),/찾을 수 없습니다/);
});
