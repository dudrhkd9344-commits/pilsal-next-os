import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyEducation,restoreEducation,saveEducation} from '../src/education-store.mjs';
import {runCommand,undoCommand} from '../src/command-center.mjs';

const today = '2026-11-30';
let id = 0;
const execute = (state,command) => runCommand(state,command,{today,makeId:()=>String(++id)});
const signUp = '가상 수련생 301 12세 등록';
const assessment = '가상 수련생 301 오늘 기본 자세 마스터했어';
const camp = '12월 4일부터 5일까지 선수팀 강화합숙이야.';

test('date range, supported typo, relative dates and finite weekday repetition',()=>{
  let result = execute(emptyEducation(),camp);
  assert.deepEqual(result.state.sessions.map(row=>row.day),['2026-12-04','2026-12-05']);
  assert.equal(execute(result.state,camp.replace('합숙','합숩')).count,0);
  result = execute(result.state,'내일 대련 수련 등록');
  assert.equal(result.state.sessions.at(-1).day,'2026-12-01');
  result = execute(result.state,'매주 수요일은 호신술 수업 4주 등록');
  assert.deepEqual(result.state.sessions.slice(-4).map(row=>row.day),['2026-12-02','2026-12-09','2026-12-16','2026-12-23']);
  assert.throws(()=>execute(result.state,'매주 수요일은 호신술 수업으로 진행해'),/주수/);
  assert.throws(()=>execute(result.state,'2월 30일 수련 등록'),/날짜/);
  assert.throws(()=>execute(result.state,'12월 28일부터 2일까지 선수팀 강화합숙이야'),/종료일/);
});

test('multiple commands execute in order, disallow ambiguity or overwrite, and roll back on failure',()=>{
  const start = emptyEducation();
  const result = execute(start,[signUp,assessment,'가상 수련생 301 기본 자세 목표 12월 20일까지 설정','가상 수련생 301 기본기 성장 결과지'].join(' 그리고 '));
  assert.equal(result.count,3);
  assert.equal(result.state.evaluations[0].status,'mastered');
  assert.equal(result.state.goals[0].due,'2026-12-20');
  assert.match(result.results.at(-1).detail,/전체 4개 기술 중 1개/);
  assert.match(result.results.at(-1).href,/student=301&course=basics#report$/);
  assert.throws(()=>execute(start,camp+' 그리고 가상 수련생 302 오늘 기본 자세 숙련 기록'),/302/);
  assert.equal(start.sessions.length,0);
  assert.throws(()=>execute(result.state,assessment.replace('마스터했어','입문 기록')),/기존 기록/);
  assert.throws(()=>execute(result.state,'가상 수련생 A 오늘 기본 자세 숙련 기록'),/고유 번호/);
  assert.throws(()=>execute(result.state,'가상 수련생 301 평가 삭제'),/실행할 수 없습니다/);
});

test('undo protects later edits and dependent records; history survives export and restore',()=>{
  const result = execute(emptyEducation(),signUp+'\n'+assessment);
  const restored = restoreEducation(JSON.stringify(result.state));
  assert.deepEqual(restored,result.state);
  const batch = restored.commandHistory[0];
  assert.throws(()=>undoCommand(restored,'invalid'),/마지막/);
  const edited = saveEducation(restored,'evaluations',{...restored.evaluations[0],status:'new'});
  assert.throws(()=>undoCommand(edited,batch.id),/변경된/);
  const depends = saveEducation(restored,'goals',{id:'latergoal',student:restored.students[0].id,course:'basics',skill:'stance',due:'2026-12-20'});
  assert.throws(()=>undoCommand(depends,batch.id),/연결된/);
  assert.deepEqual(undoCommand(restored,batch.id),{...emptyEducation(),commandHistory:[{...batch,undone:true}]});
});

test('1,000 synthetic numbers with duplicate age and no ambiguity',()=>{
  const students = Array.from({length:1000},(_,i)=>({id:'s-'+i,number:i+1,age:12,joined:'2026-11-01'}));
  const sample = restoreEducation(JSON.stringify({...emptyEducation(),students}));
  const r = execute(sample,'가상 수련생 1000 오늘 기본 자세 숙련 기록');
  assert.deepEqual(r.state.students,students);
  assert.equal(r.state.evaluations.length,1);
  assert.equal(r.state.evaluations[0].student,'s-999');
});

test('generated ID collision never overwrites existing student or partially saves a batch',()=>{
 const original=saveEducation(emptyEducation(),'students',{id:'existing',number:1,age:10,joined:today});
 const snapshot=JSON.stringify(original);
 assert.throws(()=>runCommand(original,signUp,{today,makeId:()=> 'existing'}),/충돌/);
 assert.throws(()=>runCommand(original,camp,{today,makeId:()=> 'same'}),/충돌/);
 assert.throws(()=>runCommand(original,signUp,{today,makeId:()=> 'same'}),/충돌/);
 assert.equal(JSON.stringify(original),snapshot);
 const registered=execute(original,signUp).state;
 assert.equal(runCommand(registered,signUp,{today,makeId:()=>{throw Error('unexpected allocation')}}).count,0);
});
