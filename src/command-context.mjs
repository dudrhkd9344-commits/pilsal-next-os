import {sessionTypes,saveEducation} from './education-store.mjs?v=context2';
import {runCommand,recordCommand} from './command-center.mjs?v=org3';

const dayNames = '일월화수목금토';
const display = row => sessionTypes[row.type] + ' · ' + row.day;
const dateOffset = (day, n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const timePattern = '(오전|오후)?\\s*(\\d{1,2})\\s*(?:시(?:\\s*(\\d{1,2})분)?|:(\\d{2}))';
const clock = (group,inherited) => {
  const [period,hour,first,second] = group;
  const h = Number(hour);
  const m = Number(first ?? second ?? 0);
  const meridiem = period ?? inherited;
  if (m > 59 || h > 23 || (meridiem && (h < 1 || h > 12))) throw Error('시간을 확인해 주세요. 예: 오전 10시부터 오후 5시까지');
  return [meridiem ? h%12+(meridiem==='오후'?12:0) : h,m];
};
const minutes = ([h,m]) => h*60+m;
const format = total => [Math.floor(total/60),total%60].map(n=>String(n).padStart(2,'0')).join(':');

export function resolveDate(text,today) {
  if (text === '모레') return dateOffset(today,2);
  if (text === '내일') return dateOffset(today,1);
  if (text === '오늘') return today;
  const weekly = text.match(/^(이번|다음)\s*주\s*([일월화수목금토])요일$/);
  if (weekly) {
    const weekday = new Date(today).getUTCDay();
    const monday = (weekday+6)%7;
    return dateOffset(today,(dayNames.indexOf(weekly[2])+6)%7-monday+(weekly[1]==='다음'?7:0));
  }
  const simple = text.match(/^(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일$/);
  const day = simple ? (simple[1]??today.slice(0,4))+'-'+simple[2].padStart(2,'0')+'-'+simple[3].padStart(2,'0') : text;
  if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= '1900-01-01' && day <= '2199-12-31' && new Date(day).toJSON()?.slice(0,10)===day) return day;
  throw Error('변경할 날짜를 확인해 주세요.');
}

const dateText = '(?:(?:이번|다음)\\s*주\\s*[일월화수목금토]요일|오늘|내일|모레|(?:\\d{4}년\\s*)?\\d{1,2}월\\s*\\d{1,2}일|\\d{4}-\\d{2}-\\d{2})';
const choices = {team:'선수팀 훈련',camp:'선수팀 강화합숙',selfdefense:'호신술 수업',training:'수련',assessment:'평가 예정'};

function calendarLink(row) {
  return './?date='+row.day+'#schedule';
}

function contextRow(state, context) {
  const row = state.sessions.find(session=>session.id === context?.sessionId && !session.cancelled);
  if (!row) throw Error('이 대화에서 연결할 일정이 없습니다. 일정을 먼저 등록하거나 구체적인 일정을 적어 주세요.');
  return row;
}

export function commitSessionChange(state,pending,env) {
  const row = state.sessions.find(session=>session.id===pending.before.id);
  if (!row || JSON.stringify(row)!==JSON.stringify(pending.before)) throw Error('다른 곳에서 일정이 변경되었습니다. 내용을 확인한 뒤 다시 요청해 주세요.');
  const next = saveEducation(state,'sessions',pending.after);
  const saved = next.sessions.find(session=>session.id===pending.after.id);
  return recordCommand(next,[{collection:'sessions',row:saved,before:row}],env);
}

export function runContext(state,input,context,env) {
  const text=input.normalize('NFC').trim().replace(/[.?!]+$/,'');
  const result = (message,extra={}) => ({state,context,message,results:[],...extra});
  const notice = /^(?:이걸로|이 일정으로|방금 일정으로|그 일정으로)?\s*(?:학부모\s*)?공지(?:문)?(?:\s*초안)?(?:도|을|를)?\s*(?:만들어\s*줘|작성해\s*줘|써\s*줘)$/;
  if (notice.test(text)) {
    const row = contextRow(state,context);
    const concise = env.noticeStyle === 'concise';
    const lines = concise ? ['필살합기도 일정 안내',display(row)] : ['안녕하세요. 필살합기도입니다.',display(row)+' 일정을 안내드립니다.'];
    if(row.start) lines.push('훈련 시간 '+row.start+'~'+row.end);
    if(row.lunchStart) lines.push('점심 시간 '+row.lunchStart+'~'+row.lunchEnd);
    if (!concise) lines.push('감사합니다.');
    return result('저장된 일정으로 학부모 공지 초안을 만들었습니다.',{results:[{kind:'notice',title:'학부모 공지 초안',detail:lines.join('\n'),href:calendarLink(row)}]});
  }
  const change = text.match(new RegExp('^(?:(?:그|방금|이)\\s*일정(?:을|은|도)?\\s*)?('+dateText+')(?:로|으로)\\s*(?:바꿔\\s*줘|미뤄\\s*줘|변경(?:해\\s*줘)?)$'));
  const cancel = /^(?:그|방금|이)\s*일정(?:을|은)?\s*취소(?:해\s*줘)?$/.test(text);
  const time = text.match(new RegExp('^(?:훈련\s*시간(?:은|을)?\\s*)?'+timePattern+'부터\\s*'+timePattern+'까지(?:야|로\\s*바꿔\\s*줘)?$'));
  const lunch = text.match(new RegExp('^점심(?:\\s*시간)?(?:은|을)?\\s*'+timePattern+'부터\\s*(한|두|[1-2])\\s*시간(?:이야|으로\\s*바꿔\\s*줘)?$'));
  if (change || cancel || time || lunch) {
    const before = contextRow(state,context);
    let patch;
    if (change) patch = {day:resolveDate(change[1],env.today)};
    if (cancel) patch = {cancelled:true};
    if (time) patch = {start:format(minutes(clock(time.slice(1,5)))),end:format(minutes(clock(time.slice(5,9),time[1])))};
    if (lunch) {
      const parsed = clock(lunch.slice(1,5), Number(lunch[2])===12?'오후':undefined);
      const start = minutes(parsed);
      patch = {lunchStart:format(start),lunchEnd:format(start+(['두','2'].includes(lunch[5])?120:60))};
    }
    const after = {...before,...patch};
    const pending = {before,after};
    if (Object.keys(patch).every(key=>patch[key]===before[key])) return result('같은 값이 이미 기록되어 있습니다.');
    if (Object.keys(patch).some(key=>before[key] !== undefined)) return result('기존 일정을 변경할까요? '+display(before)+' → '+(cancel?'취소':display(after)+(time?' · '+after.start+'~'+after.end:lunch?' · 점심 '+after.lunchStart+'~'+after.lunchEnd:'')),{pending});
    if (cancel) return result('기존 일정을 취소할까요? '+display(before),{pending});
    return result('일정에 시간을 저장했습니다.',{state:commitSessionChange(state,pending,env),results:[{kind:'sessions',title:display(after),detail:time?after.start+'~'+after.end:'점심 '+after.lunchStart+'~'+after.lunchEnd,href:calendarLink(after)}]});
  }
  const colloquial = text.match(new RegExp('^('+dateText+')(?:에)?\\s*(선수팀\\s*(?:강화훈련|훈련|강화합숙)|호신술\\s*수업)(?:이|가)?\\s*(?:있어(?:요)?|잡아\\s*줘|넣어\\s*줘|예정이야)$'));
  let command = input;
  if (colloquial) {
    const label = colloquial[2].replace(/\s+/g,' ').replace('강화훈련','훈련');
    command = resolveDate(colloquial[1],env.today)+' '+label+' 등록';
  }
  const group = text.match(/^가상\s*수련생\s+((?:#?\d{1,6}\s*,\s*)+#?\d{1,6})\s+(.+)$/);
  if (group) command = [...new Set(group[1].split(',').map(value=>value.trim()))].map(number=>'가상 수련생 '+number+' '+group[2]).join('\n');
  const registered = runCommand(state,command,env);
  const recent = registered.state.commandHistory?.at(-1);
  const inserted = registered.count ? recent?.rows.filter(entry=>entry.collection==='sessions') ?? [] : [];
  return result(registered.count ? registered.count+'건을 이 브라우저에 저장했습니다.' : '기록을 확인했습니다. 새로 저장한 항목은 없습니다.',{
    state:registered.state,results:registered.results,
    context:inserted.length===1 ? {sessionId:inserted[0].row.id} : inserted.length ? null : context
  });
}

export function proposeModelSchedule(state,proposal,env) {
  if (!proposal || typeof proposal !== 'object' || Object.keys(proposal).length !== 2 || !Object.hasOwn(choices,proposal.type) || typeof proposal.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(proposal.day)) throw Error('모델이 확인 가능한 일정 유형과 날짜를 제시하지 못했습니다.');
  const next = runCommand(state,resolveDate(proposal.day,env.today)+' '+choices[proposal.type]+' 등록',env);
  return {next,title:choices[proposal.type]+' · '+proposal.day};
}
