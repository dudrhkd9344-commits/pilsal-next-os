import {analyzeEducation,courses,restoreEducation} from './education-store.mjs?v=context2';
import {runContext} from './command-context.mjs?v=org3';

export const teams = [
  ['operations','총괄 운영','업무 실행과 결과 취합'],
  ['writing','글쓰기','일정 기반 공지와 상담 초안'],
  ['education','교육연구','평가 기록을 활용한 지도 활동'],
  ['growth','심리·성장 지원','관찰과 해석을 구분한 비진단적 지도 지원'],
  ['consultation','전화상담 지원','지도자용 상담 질문 자료'],
  ['fieldtrip','체험학습 기획 및 진행','장소 조사와 행사 운영'],
  ['athlete','선수육성','훈련 계획과 경기력'],
  ['science','스포츠과학','공식 연구 근거 검토'],
  ['marketing','마케팅','브랜드별 홍보 기획'],
  ['recreation','레크리에이션','교육 놀이와 참여 프로그램'],
  ['experience','감동기획','성장과 성취 콘텐츠'],
  ['data','데이터분석','평가 기록과 성장 요약'],
  ['schedule','일정 및 자동화 관리','일정 실행 및 훈련 시간 확인'],
  ['quality','품질검증','데이터 스키마와 근거 점검'],
  ['strategy','운영전략','운영 기준과 서비스 개선']
].map(([id,name,role])=>({
  id,name,role,
  connected:['operations','writing','education','growth','consultation','data','schedule','quality'].includes(id)
}));

const core = ['operations','quality'];
const names = Object.fromEntries(teams.map(team=>[team.id,team.name]));
const trace = (team,detail,status='처리')=>({team,name:names[team],detail,status});
const collectionTeam = {students:'operations',sessions:'schedule',evaluations:'education',goals:'education'};
const resultTeam = {...collectionTeam,report:'data',notice:'writing'};

export function organizationSettings(raw) {
  const disabled = Array.isArray(raw?.disabled) ? raw.disabled.filter(id=>teams.some(team=>team.id===id&&team.connected&&!core.includes(id))) : [];
  return {disabled:[...new Set(disabled)]};
}
function requireTeams(ids,settings) {
  const blocked = ids.find(id=>settings.disabled.includes(id));
  if (blocked) throw Error(names[blocked]+'팀이 비활성화되어 이번 업무를 저장하지 않았습니다.');
}

export function authorizeWork(result,config,{source='규칙 기반'}={}) {
  const {state,previous,pending} = result;
  const settings = organizationSettings(config);
  const changed = state !== previous;
  const audit = changed ? state.commandHistory?.at(-1)?.rows ?? [] : [];
  const route = new Set((result.results ?? []).map(row=>resultTeam[row.kind]).filter(Boolean));
  for (const row of audit) {
    const owner = collectionTeam[row.collection];
    if (!owner) throw Error('등록되지 않은 업무 유형이라 저장할 수 없습니다.');
    route.add(owner);
  }
  if (pending) route.add('schedule');
  requireTeams([...route],settings);
  let overlap = 0;
  const changedSessions = audit.filter(entry=>entry.collection==='sessions'&&!entry.row.cancelled).map(entry=>entry.row);
  for (const row of changedSessions) {
    if (!row.start) continue;
    overlap += state.sessions.filter(other=>other.id!==row.id&&!other.cancelled&&other.day===row.day&&other.start&&row.start<other.end&&row.end>other.start).length;
  }
  if (changed) restoreEducation(JSON.stringify(state));
  const detail = [];
  for (const team of route) {
    if (team === 'operations') continue;
    const count = audit.filter(row=>collectionTeam[row.collection]===team).length;
    const output = (result.results ?? []).filter(row=>resultTeam[row.kind]===team).length;
    detail.push(trace(team,count ? count+'건의 변경 검토' : pending && team==='schedule' ? '기존 일정 변경안을 확인 대기로 전달' : output+'건의 결과 연결'));
  }
  return {
    ...result,source,
    trace:[
      trace('operations','실행할 업무와 필요한 기능을 배정'),
      ...detail,
      trace('quality',changed ? '저장 전 데이터 형식 및 팀 활성화 상태 검증' : pending ? '확인 전에는 변경을 저장하지 않음' : '조회 결과 확인 및 쓰기 없음'),
      ...(overlap ? [trace('schedule','같은 날 시간이 겹치는 일정이 있습니다. 기록에서 시간을 확인해 주세요.','확인 필요')] : [])
    ]
  };
}

function counseling(state,number,course,env,config) {
  const selected=['data','growth','education','consultation','writing'];
  requireTeams(selected,organizationSettings(config));
  const student=state.students.find(row=>row.number===number);
  if (!student) throw Error('가상 수련생 #'+number+'의 교육 기록을 찾을 수 없습니다.');
  const analysis=analyzeEducation(state,student.id,course,env.today);
  const records=analysis.evaluations.filter(row=>row.day<=env.today);
  const current=analysis.report.metrics.after;
  const targets=analysis.report.metrics.nextSkills;
  const first=targets.length?courses[course].skills[targets[0]]:null;
  const fact=records.length ? '저장된 '+courses[course].name+' 평가 '+records.length+'건. '+current.total+'개 기술 중 '+current.mastered+'개 숙련.' : '기준일까지 저장된 '+courses[course].name+' 평가가 없습니다.';
  const observation='집중도나 자신감은 현재 평가 기록만으로 판단할 수 없습니다. 다음 수업에서 과제 시작과 도움 요청 상황을 관찰합니다.';
  const activity=first ? first+' 한 가지를 짧게 시범 보인 뒤, 수련생이 다시 시도할 기회를 줍니다.' : '다음 수업에서 본인이 연습하고 싶은 기술을 선택하도록 합니다.';
  const question='최근 수업에 대해 아이가 집에서 어떤 이야기를 했나요? 다음 수업에서 부담 없이 해 볼 목표를 함께 정해도 될까요?';
  const draft='가상 수련생 #'+number+'의 '+courses[course].name+' 수련 내용을 공유드립니다. '+fact+' 다음 수업에서는 '+activity;
  // Generated facts are checked independently against the stored cohort and curriculum.
  if (current.mastered !== [...analysis.latest.values()].filter(status=>status==='mastered').length || current.total !== Object.keys(courses[course].skills).length) throw Error('성장 집계와 원자료가 일치하지 않아 초안을 만들지 않았습니다.');
  return {
    state,previous:state,source:'규칙 기반',message:'저장된 기록으로 지도자용 상담 자료를 작성했습니다.',
    results:[{title:'가상 수련생 #'+number+' 상담 자료',detail:[fact,observation,activity,question,draft].join('\n\n'),href:'./?student='+number+'&course='+course+'#report'}],
    trace:[
      trace('operations','상담 준비에 필요한 읽기 전용 업무 배정'),
      trace('data',fact),
      trace('growth','심리 추정 없이 관찰 항목 생성'),
      trace('education','기술 평가를 바탕으로 다음 활동 선정'),
      trace('consultation','학부모에게 확인할 질문 작성'),
      trace('writing','관찰과 계획을 구분한 상담 초안 작성'),
      trace('quality','숙련 수치 원자료 대조 및 저장·발송 없음')
    ]
  };
}

export function executeOrganization(state,input,context,env,config) {
  const task = input.normalize('NFC').trim().replace(/[.?!]+$/,'');
  const consult = task.match(/^가상\s*수련생\s*#?(\d{1,6})(?:\s*(기본기|대련))?\s*(?:학부모\s*)?상담(?:\s*자료)?\s*(?:준비|만들어\s*줘|써\s*줘)(?:해\s*줘)?$/);
  if (consult) return {...counseling(state,Number(consult[1]),consult[2]==='대련'?'sparring':'basics',env,config),context};
  return authorizeWork({...runContext(state,input,context,env),previous:state},config);
}
