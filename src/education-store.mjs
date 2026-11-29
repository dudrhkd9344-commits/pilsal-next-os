import {reportDraft} from './report-draft.mjs';

export const courses = {
  basics: { name: '합기도 기본기', skills: { stance:'기본 자세', step:'스텝', balance:'균형', fall:'낙법' } },
  sparring: { name: '합기도 대련', skills: { distance:'거리 조절', movement:'이동과 균형', reaction:'신호 반응' } }
};
export const ratings = { new:'입문', practice:'연습 중', mastered:'숙련' };
export const sessionTypes = {training:'수련', assessment:'평가 예정', team:'선수팀 훈련', camp:'선수팀 강화합숙', selfdefense:'호신술 수업'};
export const emptyEducation = () => ({ version:1, students:[], evaluations:[], goals:[], sessions:[] });
const fail = message => { throw new Error(message); };
const owns = (object, key) => typeof key === 'string' && Object.hasOwn(object, key);
const id = value => typeof value === 'string' && /^[a-z0-9-]{1,64}$/.test(value);
const date = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
  && value >= '1900-01-01' && value <= '2199-12-31' && new Date(value).toJSON()?.slice(0,10) === value;

export function restoreEducation(input) {
  if (typeof input !== 'string' || input.length > 5_000_000) fail('백업 파일 크기를 확인해 주세요.');
  let raw;
  try { raw = JSON.parse(input); } catch { fail('백업 파일을 읽을 수 없습니다.'); }
  if (raw?.version !== 1 || !['students','evaluations','goals'].every(key => Array.isArray(raw[key]))) fail('지원하지 않는 백업 형식입니다.');
  const result = emptyEducation();
  const seen = new Set();
  const students = new Set();
  const unique = key => {
    if (seen.has(key)) fail('중복된 기록이 있습니다.');
    seen.add(key);
  };
  for (const row of raw.students) {
    if (!id(row?.id) || !Number.isInteger(row.number) || row.number < 1 || row.number > 999999
      || !Number.isInteger(row.age) || row.age < 5 || row.age > 99 || !date(row.joined)) fail('가상 수련생 정보를 확인해 주세요.');
    unique('student:' + row.id);
    unique('number:' + row.number);
    students.add(row.id);
    result.students.push({ id:row.id, number:row.number, age:row.age, joined:row.joined });
  }
  for (const row of [...raw.evaluations, ...raw.goals]) {
    if (!row || !students.has(row.student) || !owns(courses,row.course) || !owns(courses[row.course].skills,row.skill)) fail('수련생 또는 기술을 확인해 주세요.');
  }
  for (const row of raw.evaluations) {
    if (!id(row.id) || !date(row.day) || !owns(ratings,row.status)) fail('평가 날짜와 숙련 단계를 확인해 주세요.');
    unique('evaluation:' + row.id);
    unique(JSON.stringify([row.student,row.course,row.skill,row.day]));
    result.evaluations.push({ id:row.id, student:row.student, course:row.course, skill:row.skill, day:row.day, status:row.status });
  }
  for (const row of raw.goals) {
    if (!id(row.id) || !date(row.due)) fail('교육 목표의 기한을 확인해 주세요.');
    unique('goal:' + row.id);
    unique(JSON.stringify([row.student,row.course,row.skill]));
    result.goals.push({ id:row.id, student:row.student, course:row.course, skill:row.skill, due:row.due });
  }
  const sessions = raw.sessions === undefined ? [] : raw.sessions;
  if (!Array.isArray(sessions)) fail('일정 데이터 형식을 확인해 주세요.');
  for (const row of sessions) {
    if (!id(row?.id) || !owns(courses,row.course) || !owns(sessionTypes,row.type) || !date(row.day)) fail('일정 날짜와 유형을 확인해 주세요.');
    unique('session:' + row.id);
    unique(JSON.stringify([row.course,row.type,row.day]));
    result.sessions.push({ id:row.id, course:row.course, type:row.type, day:row.day });
  }
  if (raw.commandHistory !== undefined) {
    if (!Array.isArray(raw.commandHistory) || raw.commandHistory.length > 30) fail('업무 이력 형식을 확인해 주세요.');
    result.commandHistory = raw.commandHistory.map(batch => {
      if (!id(batch?.id) || !date(batch.day) || !Array.isArray(batch.rows) || batch.rows.length > 40 || !batch.rows.length) fail('업무 이력 형식을 확인해 주세요.');
      unique('command:' + batch.id);
      const rows = batch.rows.map(entry => {
        if (!['students','evaluations','goals','sessions'].includes(entry?.collection) || !id(entry.row?.id)) fail('업무 이력의 기록을 확인해 주세요.');
        // Project history rows to the same fixed fields as live records.
        const fields = {
          students:['id','number','age','joined'], evaluations:['id','student','course','skill','day','status'],
          goals:['id','student','course','skill','due'], sessions:['id','course','type','day']
        };
        const row = Object.fromEntries(fields[entry.collection].map(field => [field,entry.row[field]]));
        if (Object.values(row).some(value => !['string','number'].includes(typeof value))) fail('업무 이력의 기록을 확인해 주세요.');
        return {collection:entry.collection,row};
      });
      return {id:batch.id,day:batch.day,rows,...(batch.undone === true ? {undone:true} : {})};
    });
  }
  return result;
}

export function saveEducation(state, collection, value) {
  const rows = state[collection];
  const index = rows.findIndex(row => row.id === value.id);
  const updated = rows.slice();
  if (index === -1) updated.push(value);
  else updated[index] = value;
  return restoreEducation(JSON.stringify({...state,[collection]:updated}));
}

export function analyzeEducation(state, student, course, asOf) {
  const belongs = row => row.student === student && row.course === course;
  const evaluations = state.evaluations.filter(belongs).sort((a,b) => b.day.localeCompare(a.day));
  const dated = evaluations.filter(row => row.day <= asOf);
  const latest = new Map();
  for (const row of dated) if (!latest.has(row.skill)) latest.set(row.skill,row.status);
  const goals = state.goals.filter(belongs).map(goal => ({ ...goal, achieved:latest.get(goal.skill) === 'mastered' }));
  const events = dated.map(row => ({ ...row, tenant:'synthetic', time:Date.parse(row.day) }));
  const to = events[0]?.time ?? Date.parse(asOf);
  const from = events.find(row => row.time < to)?.time ?? to - 86_400_000;
  const report = reportDraft({ tenant:'synthetic', student, skills:Object.keys(courses[course].skills), events, records:[], from, to });
  return { evaluations, latest, goals, report, hasComparison:events.some(row => row.time < to) };
}
