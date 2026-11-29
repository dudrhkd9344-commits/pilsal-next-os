import {courses, ratings, emptyEducation, restoreEducation, saveEducation, analyzeEducation} from './education-store.mjs?v=context2';
import {calendarEvents, createSchedule} from './calendar.mjs?v=context2';

const key = 'pilsal.synthetic.education.v1';
const node = id => document.getElementById(id);
const notice = message => { node('notice').textContent = message; };
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const label = student => '가상 수련생 #' + student.number;
const studentForm = node('student-form');
const evaluationForm = node('evaluation-form');
const goalForm = node('goal-form');
let schedule;
const coursePicker = node('course');
let state = emptyEducation();
let raw = null;
let selected = '';
let editingEvaluation = '';
let pendingRestore = null;
let importSequence = 0;
const read = () => localStorage.getItem(key);
function populate(select, entries) {
  select.replaceChildren(...entries.map(([value, text]) => new Option(text,value)));
}
populate(coursePicker,Object.entries(courses).map(([code,course]) => [code,course.name]));
populate(evaluationForm.elements.status,Object.entries(ratings));

function persist(transform, replace = false) {
  if (!navigator.locks) return Promise.reject(Error('이 브라우저는 안전한 저장에 필요한 기능을 지원하지 않습니다.'));
  return navigator.locks.request(key, () => {
    const current = read();
    if (current !== raw) throw Error('다른 탭의 기록이 변경되었습니다. 새로고침한 뒤 다시 시도해 주세요.');
    const next = transform(replace || current === null ? emptyEducation() : restoreEducation(current));
    const encoded = JSON.stringify(next);
    localStorage.setItem(key,encoded);
    raw = encoded;
    state = next;
  });
}
const safely = action => async event => {
  event.preventDefault();
  try { await action(event); }
  catch (error) { notice(error.name === 'QuotaExceededError' ? '저장 공간이 부족합니다. 기존 기록은 유지됩니다.' : error.message); }
};
function rowList(target, rows, makeRow, fallback) {
  target.replaceChildren(...(rows.length ? rows.map(makeRow) : [makeTextRow(fallback)]));
}
function makeTextRow(text) {
  const li = document.createElement('li');
  li.textContent = text;
  return li;
}
function resetEvaluation(){
  editingEvaluation = '';
  evaluationForm.reset();
  evaluationForm.elements.day.value = today();
  evaluationForm.querySelector('button').textContent = '평가 저장';
}
function showMetric(id, value, text) {
  node(id).textContent = text;
  const meter = node(id + '-meter');
  meter.hidden = value === null;
  meter.value = value ?? 0;
}
function render() {
  const query = node('search').value.trim();
  populate(node('students'),state.students.filter(student => String(student.number).includes(query)).sort((a,b) => a.number - b.number).map(student => [student.id,label(student)]));
  node('students').value = selected;
  const student = state.students.find(row => row.id === selected);
  schedule?.refresh();
  node('education-panel').hidden = !student;
  if (!student) return;
  const course = coursePicker.value;
  const entries = Object.entries(courses[course].skills);
  const result = analyzeEducation(state,selected,course,today());
  const {before,after} = result.report.metrics;
  node('selected-name').textContent = label(student);
  const formatDay = time => new Date(time).toISOString().slice(0,10);
  const dates = result.hasComparison ? formatDay(result.report.from) + ' → ' + formatDay(result.report.to)
    : result.latest.size ? '최근 평가 ' + formatDay(result.report.to) : '평가 기록 없음';
  node('report-context').textContent = label(student) + ' · ' + courses[course].name + ' · ' + dates;
  showMetric('before',result.hasComparison ? before.percent : null,result.hasComparison ? before.percent + '%' : '비교 기록 없음');
  showMetric('after',result.latest.size ? after.percent : null,result.latest.size ? after.percent + '%' : '미평가');
  const achieved = result.goals.filter(goal => goal.achieved).length;
  const completion = result.goals.length ? Math.round(100 * achieved / result.goals.length) : null;
  showMetric('completion',completion,completion === null ? '목표 없음' : completion + '% (' + achieved + '/' + result.goals.length + ')');
  rowList(node('skills'),entries,([code,name]) => makeTextRow(name + ' · ' + (ratings[result.latest.get(code)] ?? '미평가')),'기술 없음');
  rowList(node('goals'),result.goals,goal => makeTextRow(courses[course].skills[goal.skill] + ' · ' + goal.due + ' · ' + (goal.achieved ? '달성' : goal.due < today() ? '기한 지남' : '진행 중')),'설정된 목표가 없습니다.');
  rowList(node('evaluations'),result.evaluations,record => {
    const li = makeTextRow(record.day + ' · ' + courses[course].skills[record.skill] + ' · ' + ratings[record.status] + ' ');
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'secondary';
    edit.textContent = '평가 수정';
    edit.setAttribute('aria-label',li.textContent.trim() + ' 수정');
    edit.onclick = () => {
      editingEvaluation = record.id;
      for (const field of ['skill','day','status']) evaluationForm.elements[field].value = record[field];
      evaluationForm.querySelector('button').textContent = '평가 수정 저장';
      evaluationForm.elements.skill.focus();
    };
    li.append(edit);
    return li;
  },'저장된 평가가 없습니다.');
}
function select(studentId) {
  selected = studentId;
  const student = state.students.find(row => row.id === selected);
  studentForm.reset();
  studentForm.elements.joined.value = today();
  if (student) for (const field of ['number','age','joined']) studentForm.elements[field].value = student[field];
  node('student-heading').textContent = student ? '수련생 정보 수정' : '가상 수련생 등록';
  changeCourse();
}
function changeCourse() {
  const entries = Object.entries(courses[coursePicker.value].skills);
  populate(evaluationForm.elements.skill,entries);
  populate(goalForm.elements.skill,entries);
  resetEvaluation();
  goalForm.elements.due.value = today();
  render();
}
studentForm.onsubmit = safely(async () => {
  const form = new FormData(studentForm);
  const id = selected || crypto.randomUUID();
  await persist(previous => saveEducation(previous,'students',{id,number:Number(form.get('number')),age:Number(form.get('age')),joined:form.get('joined')}));
  node('search').value = '';
  select(id);
  notice('가상 수련생 정보를 저장했습니다.');
});
evaluationForm.onsubmit = safely(async () => {
  const form = new FormData(evaluationForm);
  const student = selected;
  const course = coursePicker.value;
  const id = editingEvaluation || crypto.randomUUID();
  if (form.get('day') > today()) throw Error('평가일은 오늘까지 입력할 수 있습니다.');
  await persist(previous => saveEducation(previous,'evaluations',{id,student,course,skill:form.get('skill'),day:form.get('day'),status:form.get('status')}));
  resetEvaluation();
  render();
  notice('평가를 저장하고 성장 결과지를 갱신했습니다.');
});
goalForm.onsubmit = safely(async () => {
  const form = new FormData(goalForm);
  const student = selected;
  const course = coursePicker.value;
  const skill = form.get('skill');
  await persist(previous => {
    const existing = previous.goals.find(goal => goal.student === student && goal.course === course && goal.skill === skill);
    return saveEducation(previous,'goals',{id:existing?.id ?? crypto.randomUUID(),student,course,skill,due:form.get('due')});
  });
  render();
  notice('교육 목표를 저장했습니다.');
});
node('students').onchange = event => select(event.target.value);
node('search').oninput = render;
coursePicker.onchange = changeCourse;
node('new-student').onclick = () => { select(''); studentForm.elements.number.focus(); };
node('new-evaluation').onclick = resetEvaluation;
node('print').onclick = () => window.print();
node('export').onclick = safely(() => {
  const data = read();
  if (data !== null) restoreEducation(data);
  const url = URL.createObjectURL(new Blob([data ?? JSON.stringify(emptyEducation())],{type:'application/json'}));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'pilsal-synthetic-backup.json';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
function cancelRestore() {
  importSequence++;
  pendingRestore = null;
  node('restore-preview').hidden = true;
  node('import').value = '';
}
node('import').onchange = safely(async event => {
  const file = event.target.files[0];
  cancelRestore();
  if (!file) return;
  if (file.size > 5_000_000) throw Error('백업 파일이 너무 큽니다.');
  const sequence = importSequence;
  const content = await file.text();
  if (sequence !== importSequence) return;
  pendingRestore = restoreEducation(content);
  node('restore-summary').textContent = `수련생 ${pendingRestore.students.length}명 · 평가 ${pendingRestore.evaluations.length}건 · 목표 ${pendingRestore.goals.length}건 · 일정 ${pendingRestore.sessions.length}건`;
  node('restore-preview').hidden = false;
});
node('cancel-restore').onclick = cancelRestore;
node('restore').onclick = safely(async () => {
  const replacement = pendingRestore;
  if (!replacement) return;
  await persist(() => replacement,true);
  cancelRestore();
  select(replacement.students[0]?.id ?? '');
  notice('백업에서 가상 기록을 복원했습니다.');
});
window.addEventListener('storage',event => {
  if (event.key === key || event.key === null) notice('다른 탭에서 기록을 변경했습니다. 새로고침하면 최신 기록을 볼 수 있습니다.');
});
try {
  raw = read();
  if (raw !== null) state = restoreEducation(raw);
} catch { notice('저장 기록을 읽지 못했습니다. 검증된 백업 파일로 복원할 수 있습니다.'); }
schedule = createSchedule({
  node, today, notice, safely,
  events: () => calendarEvents(state,selected),
  currentSession: id => state.sessions.find(session => session.id === id),
  save: session => persist(previous => saveEducation(previous,'sessions',session))
});
const target = new URLSearchParams(location.search);
const requestedStudent = state.students.find(student=>String(student.number)===target.get('student'));
const requestedCourse = target.get('course');
if (requestedCourse && Object.hasOwn(courses,requestedCourse)) coursePicker.value = requestedCourse;
select(requestedStudent?.id ?? state.students[0]?.id ?? '');
if (location.hash === '#report') node('report').scrollIntoView();
