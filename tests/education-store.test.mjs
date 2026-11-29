import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyEducation,restoreEducation,saveEducation,analyzeEducation} from '../src/education-store.mjs';

const student = {id:'student-1',number:1,age:10,joined:'2020-01-01'};
const record = {id:'step-first',student:student.id,course:'basics',skill:'step',day:'2020-02-01',status:'practice'};
const goal = {id:'step-goal',student:student.id,course:'basics',skill:'step',due:'2025-02-01'};
const asOf = '2026-01-01';

test('register, assess, track goal, revise, and restore without losing history', () => {
  const empty = emptyEducation();
  let data = saveEducation(empty,'students',student);
  data = saveEducation(data,'students',{...student,age:11});
  data = saveEducation(data,'goals',goal);
  data = saveEducation(data,'evaluations',record);
  data = saveEducation(data,'evaluations',{...record,id:'step-later',status:'mastered',day:'2025-02-01'});
  let analysis = analyzeEducation(data,student.id,'basics',asOf);
  assert.equal(analysis.report.metrics.before.percent,0);
  assert.equal(analysis.report.metrics.after.percent,25);
  assert.equal(analysis.hasComparison,true);
  assert.equal(analysis.goals[0].achieved,true);
  assert.equal(analyzeEducation(data,student.id,'sparring',asOf).latest.size,0);
  data = saveEducation(data,'evaluations',{...data.evaluations[1],status:'practice'});
  analysis = analyzeEducation(data,student.id,'basics',asOf);
  assert.equal(analysis.report.metrics.after.percent,0);
  assert.equal(analysis.goals[0].achieved,false);
  assert.deepEqual(restoreEducation(JSON.stringify(data)),data);
  assert.deepEqual(empty.students,[]);
  assert.equal(data.evaluations.length,2);
});

test('reject invalid calendar dates, duplicates, foreign rows and malformed backups', () => {
  const data = saveEducation(emptyEducation(),'students',student);
  assert.throws(() => saveEducation(data,'students',{...student,id:'student-2'}),/중복/);
  for (const edit of [{day:'2025-02-29'},{status:'invalid'},{student:'missing'},{course:'constructor'},{skill:'unknown'}]) {
    assert.throws(() => saveEducation(data,'evaluations',{...record,...edit}));
  }
  const evaluated = saveEducation(data,'evaluations',record);
  assert.throws(() => saveEducation(evaluated,'evaluations',{...record,id:'duplicate'}),/중복/);
  assert.throws(() => restoreEducation('{'));
  assert.throws(() => restoreEducation(JSON.stringify({...data,version:2})));
  assert.equal(data.evaluations.length,0);
  assert.deepEqual(restoreEducation(JSON.stringify({...data,students:[{...student,extra:'discard'}]})),data);
});

for (const count of [1,10,50,100,300,500,1000]) {
  test(`synthetic cohort ${count} with sparse five-year history and backup round trip`, () => {
    const students = Array.from({length:count},(_,i) => ({...student,id:'student-'+(i+1),number:i+1,age:5+(i*17)%50}));
    const evaluations = students.flatMap((entry,i) => i%7 === 0 ? [] : [
      {...record,id:'first-'+i,student:entry.id},
      {...record,id:'last-'+i,student:entry.id,day:'2025-02-01',status:i%3 === 0 ? 'mastered' : 'practice'}
    ]);
    const goals = students.map((entry,i) => ({...goal,id:'goal-'+i,student:entry.id}));
    const fixture = {version:1,students,evaluations,goals};
    const recovered = restoreEducation(JSON.stringify(fixture));
    assert.deepEqual(recovered,{...fixture,sessions:[]});
    for (const [i,entry] of students.entries()) {
      const result = analyzeEducation(recovered,entry.id,'basics',asOf);
      const expected = i%7 !== 0 && i%3 === 0;
      assert.equal(result.report.metrics.after.percent,expected ? 25 : 0);
      assert.equal(result.goals[0].achieved,expected);
      assert.equal(result.hasComparison,i%7 !== 0);
    }
  });
}
