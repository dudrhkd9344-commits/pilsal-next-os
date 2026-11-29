import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyEducation,restoreEducation,saveEducation} from '../src/education-store.mjs';
import {undoCommand,runCommand} from '../src/command-center.mjs';
import {runContext,commitSessionChange,proposeModelSchedule,resolveDate} from '../src/command-context.mjs';
import {scheduleCSV} from '../src/command-import.mjs';
import {calendarEvents} from '../src/calendar.mjs';

let sequence=0;
const env={today:'2026-11-30',makeId:()=> 'ct-'+(++sequence)};
const start=()=>runContext(emptyEducation(),'다음 주 토요일에 선수팀 강화훈련이 있어.',null,env);

test('contextual schedule, time, lunch and source-grounded notice with persisted fields',()=>{
  const initial=start();
  assert.equal(initial.state.sessions[0].day,'2026-12-12');
  const hours=runContext(initial.state,'오전 10시부터 오후 5시까지야.',initial.context,env);
  const lunch=runContext(hours.state,'점심시간은 12시부터 한 시간이야.',hours.context,env);
  assert.deepEqual(lunch.state.sessions[0],{id:initial.context.sessionId,course:'sparring',type:'team',day:'2026-12-12',start:'10:00',end:'17:00',lunchStart:'12:00',lunchEnd:'13:00'});
  const restored=restoreEducation(JSON.stringify(lunch.state));
  const notice=runContext(restored,'이걸로 학부모 공지도 만들어줘.',lunch.context,env);
  assert.match(notice.results[0].detail,/2026-12-12[\s\S]+10:00~17:00[\s\S]+12:00~13:00/);
  assert.doesNotMatch(notice.results[0].detail,/비용|장소/);
  assert.equal(notice.state,restored);
  const concise=runContext(restored,'이걸로 학부모 공지도 만들어줘',lunch.context,{...env,noticeStyle:'concise'});
  assert.match(concise.results[0].detail,/^필살합기도 일정 안내/);
  assert.doesNotMatch(concise.results[0].detail,/감사합니다/);
  assert.throws(()=>runContext(restored,'이걸로 공지 만들어줘',null,env),/연결할 일정/);
  assert.throws(()=>runContext(hours.state,'점심시간은 오후 8시부터 한 시간이야',hours.context,env),/훈련 시간/);
});

test('reviewed move and soft cancellation reject stale records and can be undone',()=>{
  const initial=start();
  const proposed=runContext(initial.state,'그 일정을 내일로 미뤄줘',initial.context,env);
  assert.equal(proposed.state,initial.state);
  assert.equal(proposed.pending.after.day,'2026-12-01');
  const concurrent=saveEducation(initial.state,'sessions',{...initial.state.sessions[0],day:'2026-12-02'});
  assert.throws(()=>commitSessionChange(concurrent,proposed.pending,env),/변경되었습니다/);
  const moved=commitSessionChange(initial.state,proposed.pending,env);
  const cancel=runContext(moved,'그 일정 취소해줘',initial.context,env);
  const cancelled=commitSessionChange(moved,cancel.pending,env);
  assert.equal(calendarEvents(cancelled,'').length,0);
  const restored=undoCommand(cancelled,cancelled.commandHistory.at(-1).id);
  assert.equal(restored.sessions[0].day,'2026-12-01');
  assert.equal(calendarEvents(restored,'').length,1);
});

test('validate calendar boundaries, CSV, and model proposals before execution',()=>{
  assert.equal(resolveDate('다음 주 월요일','2026-12-31'),'2027-01-04');
  assert.equal(resolveDate('이번 주 일요일','2026-12-01'),'2026-12-06');
  const rows=scheduleCSV('날짜,유형\n2026-12-05,"선수팀 훈련"\n2026-12-07,호신술 수업\n');
  assert.deepEqual(runCommand(emptyEducation(),rows.map(row=>row.command).join('\n'),env).state.sessions.map(row=>row.day),['2026-12-05','2026-12-07']);
  assert.throws(()=>scheduleCSV('date,type\n2026-02-30,수련'),/2행/);
  assert.throws(()=>scheduleCSV('date,type\n2026-12-05,=1+2'),/2행/);
  assert.throws(()=>proposeModelSchedule(emptyEducation(),{type:'delete',day:'2026-12-01'},env),/모델/);
  assert.throws(()=>proposeModelSchedule(emptyEducation(),{type:'team',day:'2026-02-30'},env),/날짜/);
  assert.throws(()=>proposeModelSchedule(emptyEducation(),{type:'team',day:'2026-12-01',extra:'x'},env),/모델/);
  assert.equal(proposeModelSchedule(emptyEducation(),{type:'team',day:'2026-12-01'},env).next.count,1);
});

test('bulk evaluation resolves 1,000 synthetic records and commits only when every number exists',()=>{
  const students=Array.from({length:1000},(_,i)=>({id:'s-'+i,number:i+1,age:12,joined:'2026-11-01'}));
  const state=restoreEducation(JSON.stringify({...emptyEducation(),students}));
  const updated=runContext(state,'가상 수련생 1, 1000 오늘 기본 자세 숙련 기록',null,env);
  assert.deepEqual(updated.state.evaluations.map(row=>row.student),['s-0','s-999']);
  assert.throws(()=>runContext(state,'가상 수련생 1, 1001 오늘 기본 자세 숙련 기록',null,env),/1001/);
  assert.equal(state.evaluations.length,0);
});
