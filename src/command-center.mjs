import {courses,ratings,sessionTypes,saveEducation,restoreEducation,analyzeEducation} from './education-store.mjs?v=context2';

const weekdays = '일월화수목금토';
const addDays = (day, count) => new Date(Date.parse(day) + count * 86400000).toISOString().slice(0,10);
const monthDay = '(?:\\d{4}-\\d{2}-\\d{2}|(?:\\d{4}년\\s*)?\\d{1,2}월\\s*\\d{1,2}일|오늘|내일|모레)';
const collectionNames = {sessions:'일정',students:'가상 수련생',evaluations:'기술 평가',goals:'교육 목표'};
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const courseFor = name => Object.keys(courses).find(key => courses[key].name === name || courses[key].name.endsWith(' ' + name));
const error = message => { throw new Error(message); };

function toDay(text, today) {
  if (text === '오늘') return today;
  if (text === '내일') return addDays(today,1);
  if (text === '모레') return addDays(today,2);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return validDay(text);
  const match = text.match(/^(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일$/);
  if (!match) error('날짜를 오늘, 내일, 12월 4일 또는 2026-12-04처럼 입력해 주세요.');
  return validDay(`${match[1] ?? today.slice(0,4)}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`);
}

function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < '1900-01-01' || day > '2199-12-31' || new Date(day).toJSON()?.slice(0,10) !== day) error('달력에 존재하는 날짜를 입력해 주세요.');
  return day;
}

function sessionFrom(text) {
  const type = [
    ['camp',/^선수팀\s*강화합[숙숩]$/], ['team',/^선수팀\s*훈련$/], ['selfdefense',/^호신술\s*수업$/],
    ['assessment',/^평가(?:\s*예정)?$/], ['training',/^수련$/]
  ].find(([,pattern]) => pattern.test(text))?.[0];
  return type;
}

function locateSkill(name) {
  for (const [course, config] of Object.entries(courses)) {
    const skill = Object.keys(config.skills).find(key => config.skills[key] === name);
    if (skill) return {course,skill};
  }
  error('현재 교육 과정에 등록된 기술명을 입력해 주세요.');
}

function parseLine(line,today) {
  const suffix = '(?:\\s*(?:등록(?:해줘)?|이야|예정이야|진행해))?';
  const repeat = line.match(new RegExp('^매주\\s*(['+weekdays+'])요일(?:은)?\\s+(.+?)\\s+(\\d{1,2})주'+suffix+'$'));
  if (repeat) {
    const [,weekday,label,countText] = repeat;
    const type = sessionFrom(label);
    const count = Number(countText);
    if (!type || count < 1 || count > 12) error('반복 일정 유형과 1~12주 기간을 확인해 주세요.');
    const offset = (weekdays.indexOf(weekday) - new Date(today).getUTCDay() + 7) % 7;
    return Array.from({length:count},(_,index) => ({kind:'sessions',row:{course:type === 'selfdefense' ? 'basics':'sparring',type,day:addDays(today,offset + index*7)}}));
  }
  if (line.startsWith('매주')) error('반복 주수를 알려 주세요. 예: 매주 수요일은 호신술 수업 4주 등록');
  const datePrefix = line.match(new RegExp('^('+monthDay+')(?:부터\\s*('+monthDay+'|\\d{1,2}일)까지)?\\s+(?:(기본기|대련)\\s+)?(.+?)'+suffix+'$'));
  if (datePrefix) {
    const [,start,end,courseName,label] = datePrefix;
    const type = sessionFrom(label);
    if (!type) error('일정 유형을 수련, 평가 예정, 선수팀 훈련, 선수팀 강화합숙 또는 호신술 수업으로 입력해 주세요.');
    const first = toDay(start,today);
    const sameMonth = end?.match(/^(\d{1,2})일$/);
    const last = sameMonth ? validDay(first.slice(0,8) + sameMonth[1].padStart(2,'0')) : end ? toDay(end,today) : first;
    const days = 1 + (Date.parse(last)-Date.parse(first))/86400000;
    if (days < 1 || days > 14) error('종료일은 시작일과 같거나 이후여야 하며 한 번에 최대 14일입니다.');
    const course = courseName ? courseFor(courseName) : ['camp','team'].includes(type) ? 'sparring' : 'basics';
    return Array.from({length:days},(_,offset) => ({kind:'sessions',row:{course,type,day:addDays(first,offset)}}));
  }
  const person = line.match(/^가상\s*수련생\s*#?(\d{1,6})(?:이|가|의)?\s+(.+)$/);
  if (!person) error('가상 수련생은 고유 번호로 지정해 주세요. 예: 가상 수련생 301. 지원 명령은 예시에서 확인할 수 있습니다.');
  const number = Number(person[1]);
  const task = person[2];
  const signup = task.match(new RegExp('^(\\d{1,2})세(?:\\s+('+monthDay+')\\s*(?:시작|입관))?\\s*등록(?:해줘)?$'));
  if (signup) return [{kind:'students',row:{number,age:Number(signup[1]),joined:signup[2] ? toDay(signup[2],today) : today}}];
  const skills = Object.values(courses).flatMap(course=>Object.values(course.skills)).map(escapePattern).join('|');
  const evaluation = task.match(new RegExp('^('+monthDay+')\\s*('+skills+')(?:을|를)?\\s*(입문|연습 중|연습중|숙련|마스터)(?:했어|\\s*기록(?:해줘)?)?$'));
  if (evaluation) {
    const day = toDay(evaluation[1],today);
    if (day > today) error('기술 평가일은 오늘 또는 이전 날짜로 입력해 주세요.');
    const status = {'입문':'new','연습 중':'practice','연습중':'practice','숙련':'mastered','마스터':'mastered'}[evaluation[3]];
    return [{kind:'evaluations',number,row:{...locateSkill(evaluation[2]),day,status}}];
  }
  const goal = task.match(new RegExp('^('+skills+')\\s*목표\\s*('+monthDay+')까지(?:\\s*설정(?:해줘)?)?$'));
  if (goal) return [{kind:'goals',number,row:{...locateSkill(goal[1]),due:toDay(goal[2],today)}}];
  const report = task.match(/^(기본기|대련)\s*성장 결과지(?:\s*(?:조회|만들어줘))?$/);
  if (report) return [{kind:'report',number,course:courseFor(report[1])}];
  error('지원하는 기술명과 업무 표현을 사용해 주세요. 이미 등록한 기록의 수정은 교육 관리에서 확인 후 진행할 수 있습니다.');
}

const rowEqual = (left,right) => Object.keys(right).every(key=>left[key]===right[key]);
const duplicate = (kind,left,right) => {
  const fields = {
    students:['number'], evaluations:['student','course','skill','day'],
    goals:['student','course','skill'], sessions:['course','type','day']
  };
  return fields[kind].every(field=>left[field]===right[field]);
};

export function runCommand(state, input, {today,makeId}) {
  validDay(today);
  if (typeof input !== 'string' || input.length > 1000 || !input.trim()) error('업무를 1,000자 이내로 입력해 주세요.');
  const text = input.normalize('NFC').trim();
  if (/삭제|덮어쓰|발송|권한|결제|개인정보|비밀번호|전화번호|전체 초기화/.test(text)) error('삭제·덮어쓰기·전송·권한 변경·비용 발생 업무는 여기에서 실행할 수 없습니다.');
  const plan = text.split(/\s*(?:\n|;|\s그리고\s)\s*/).map(line=>parseLine(line.replace(/[.?!]+$/u,''),today)).flat();
  if (plan.length > 40) error('한 번에 처리할 업무는 40건까지입니다.');
  let next = state;
  const rows = [];
  const results = [];
  const usedIds = commandIds(state);
  const freshId = () => {
    const value = makeId();
    validateNewId(usedIds,value);
    usedIds.add(value);
    return value;
  };
  for (const step of plan) {
    const {kind} = step;
    const student = step.number === undefined ? null : next.students.find(row=>row.number === step.number);
    if (step.number !== undefined && !student) error('가상 수련생 #' + step.number + '을 찾을 수 없습니다. 이 요청의 변경은 저장되지 않았습니다.');
    if (kind === 'report') {
      const analysis = analyzeEducation(next,student.id,step.course,today);
      const {metrics,summary} = analysis.report;
      const prompts = analysis.goals.map(goal=>courses[step.course].skills[goal.skill]+' '+goal.due+'까지 · '+(goal.achieved?'달성':'진행 중'));
      results.push({kind:'report',title:'가상 수련생 #'+student.number+' 성장 결과지 초안',detail:summary + (analysis.hasComparison ? ' 숙련도 ' + metrics.before.percent + '% → ' + metrics.after.percent + '%.' : '') + (prompts.length ? '\n목표: '+prompts.join(', ') : ''),href:'./?student='+student.number+'&course='+step.course+'#report'});
      continue;
    }
    const row = student ? {...step.row,student:student.id} : step.row;
    const existing = next[kind].find(value=>!value.cancelled && duplicate(kind,value,row));
    if (existing && !rowEqual(existing,row)) error('기존 기록과 값이 다릅니다. 교육 관리에서 현재 기록을 확인한 후 수정해 주세요.');
    if (!existing) {
      const saved = {id:freshId(),...row};
      next = saveEducation(next,kind,saved);
      rows.push({collection:kind,row:saved});
    }
    const title = kind === 'sessions' ? sessionTypes[row.type] + ' · ' + row.day : kind === 'students' ? '가상 수련생 #' + row.number : courses[row.course].skills[row.skill] + ' · #' + student.number;
    const href = kind === 'sessions' ? './?date=' + row.day + '#schedule' : './?student=' + (student?.number ?? row.number) + (row.course ? '&course=' + row.course : '') + '#evaluation';
    results.push({kind,title,detail:existing ? '같은 기록이 이미 있습니다.' : collectionNames[kind] + ' 저장',href});
  }
  if (rows.length) next = recordCommand(next,rows,{today,makeId:freshId});
  return {state:next,results,count:rows.length};
}

const commandIds = state => new Set(['students','evaluations','goals','sessions','commandHistory'].flatMap(key=>(state[key] ?? []).map(row=>row.id)));
function validateNewId(ids,value) {
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,64}$/.test(value) || ids.has(value)) error('새 기록의 식별자가 충돌했습니다. 변경은 저장되지 않았습니다.');
}

export function recordCommand(state,rows,{today,makeId}) {
  const id = makeId();
  validateNewId(commandIds(state),id);
  return restoreEducation(JSON.stringify({...state,commandHistory:[...(state.commandHistory ?? []),{id,day:today,rows}].slice(-30)}));
}

export function undoCommand(state,batchId) {
  const history = state.commandHistory ?? [];
  const last = history.findLast(batch=>!batch.undone);
  if (!last || last.id !== batchId) error('마지막으로 저장한 업무만 취소할 수 있습니다.');
  const next = {...state,commandHistory:history.map(batch=>batch === last ? {...batch,undone:true} : batch)};
  for (const {collection,row,before} of [...last.rows].reverse()) {
    const existing = next[collection].find(value=>value.id === row.id);
    if (!existing || !rowEqual(existing,row) || !rowEqual(row,existing)) error('이후에 변경된 기록이 있어 안전하게 취소할 수 없습니다.');
    next[collection] = before ? next[collection].map(value=>value.id === row.id ? before : value) : next[collection].filter(value=>value.id !== row.id);
  }
  try { return restoreEducation(JSON.stringify(next)); }
  catch { error('연결된 기록이 남아 있어 안전하게 취소할 수 없습니다.'); }
}
