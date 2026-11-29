import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyEducation,restoreEducation,saveEducation} from '../src/education-store.mjs';
import {calendarEvents} from '../src/calendar.mjs';

const schedule = {id:'session-1',day:'2026-12-14',course:'sparring',type:'team'};

test('legacy backup migrates and schedule can be added, edited and restored', () => {
  const state = restoreEducation('{"version":1,"students":[],"evaluations":[],"goals":[]}');
  assert.deepEqual(state,emptyEducation());
  const added = saveEducation(state,'sessions',schedule);
  const revised = saveEducation(added,'sessions',{...schedule,day:'2026-12-15'});
  assert.deepEqual(restoreEducation(JSON.stringify(revised)),revised);
  assert.equal(calendarEvents(revised,'')[0].start,'2026-12-15');
  assert.throws(() => saveEducation(added,'sessions',{...schedule,id:'duplicate'}),/중복/);
  assert.throws(() => saveEducation(added,'sessions',{...schedule,day:'2026-02-30'}),/날짜/);
  assert.throws(() => restoreEducation(JSON.stringify({...added,sessions:null})),/형식/);
  assert.equal(added.sessions[0].day,schedule.day);
});

for (const count of [10,50,100,300,500,1000]) {
  test(`calendar scopes individual events across ${count} synthetic students`, () => {
    const students = Array.from({length:count},(_,i)=>({id:'u-'+i,number:i+1,age:5+i%30,joined:'2021-01-01'}));
    const evaluations = students.map(({id},i)=>({id:'e-'+i,student:id,course:'basics',skill:'step',day:'2021-12-14',status:'practice'}));
    const goals = students.map(({id},i)=>({id:'g-'+i,student:id,course:'basics',skill:'balance',due:'2026-12-14'}));
    const state = restoreEducation(JSON.stringify({version:1,students,evaluations,goals,sessions:[schedule]}));
    for (const [i,{id}] of students.entries()) {
      const events = calendarEvents(state,id);
      assert.deepEqual(events.map(e=>e.id),['sessions:session-1','evaluations:e-'+i,'goals:g-'+i]);
      assert.deepEqual(events.map(e=>e.start),['2026-12-14','2021-12-14','2026-12-14']);
    }
    assert.equal(calendarEvents(state,'').length,1);
  });
}
