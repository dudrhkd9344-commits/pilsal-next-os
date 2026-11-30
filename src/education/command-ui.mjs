import {emptyEducation,restoreEducation} from './education-store.mjs?v=context2';
import {runCommand,undoCommand} from './command-center.mjs?v=org3';
import {commitSessionChange,proposeModelSchedule} from './command-context.mjs?v=org3';
import {authorizeWork,executeOrganization,organizationSettings,teams} from './organization.mjs';
import {scheduleCSV} from './command-import.mjs';

const key = 'pilsal.synthetic.education.v1';
const get = id => document.getElementById(id);
const conversation = get('conversation');
const organizationKey = 'pilsal.organization.v1';
function settings() {
  try { return organizationSettings(JSON.parse(localStorage.getItem(organizationKey))); }
  catch { return organizationSettings(null); }
}
function renderTeams() {
  const current = settings();
  const list = teams.map(team=>{
    const li = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = team.name;
    const description = document.createElement('p');
    description.textContent = team.role;
    li.append(label,description);
    if (!team.connected) {
      const status = document.createElement('span');
      status.textContent = '업무 연결 전';
      li.append(status);
    } else if (['operations','quality'].includes(team.id)) {
      const status = document.createElement('span');
      status.textContent = '필수 기능';
      li.append(status);
    } else {
      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = !current.disabled.includes(team.id);
      const control = document.createElement('label');
      control.append(toggle,team.name+'팀 활성화');
      toggle.onchange = ()=>{
        const disabled = settings().disabled.filter(id=>id!==team.id);
        if (!toggle.checked) disabled.push(team.id);
        try { localStorage.setItem(organizationKey,JSON.stringify({disabled})); }
        catch { message('전문팀 설정을 저장하지 못했습니다.','response');renderTeams(); }
      };
      li.append(control);
    }
    return li;
  });
  get('team-list').replaceChildren(...list);
}

const input = get('instruction');
const submit = get('execute');
const undo = get('undo');
let lastBatch = '';
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const style = get('notice-style');
const styleKey = 'pilsal.command.notice-style';
try { if (localStorage.getItem(styleKey) === 'concise') style.value = 'concise'; } catch {}
style.onchange = () => {
  try { localStorage.setItem(styleKey,style.value); message('이 브라우저에 공지 문체 선호를 저장했습니다.','response'); }
  catch { message('공지 문체 선호를 저장하지 못했습니다.','response'); }
};
const env = () => ({today:today(),makeId:()=>crypto.randomUUID(),noticeStyle:style.value});
const contextKey = 'pilsal.command.session';
let context = null;
try {
  const sessionId = sessionStorage.getItem(contextKey);
  if (sessionId) context = {sessionId};
} catch {}
function setContext(value) {
  context = value;
  try {
    if (value?.sessionId) sessionStorage.setItem(contextKey,value.sessionId);
    else sessionStorage.removeItem(contextKey);
  } catch {}
}
let pending = null;
let importEpoch = 0;
function review(text, action) {
  pending = action;
  get('pending-text').textContent = text;
  get('pending').hidden = false;
}
function discard() {
  pending = null;
  get('pending').hidden = true;
}
function saveResult(result) {
  const verified = result.trace ? result : authorizeWork(result,settings(),{source:result.source});
  if (verified.state !== verified.previous) localStorage.setItem(key,JSON.stringify(verified.state));
  return verified;
}

function read() {
  const raw = localStorage.getItem(key);
  return raw === null ? emptyEducation() : restoreEducation(raw);
}

function message(text,kind,results = [],trace = [],source = '규칙 기반') {
  const entry = document.createElement('div');
  entry.className = 'message ' + kind;
  const description = document.createElement('p');
  description.textContent = text;
  entry.append(description);
  if (results.length) {
    const list = document.createElement('ul');
    for (const result of results) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = new URL(result.href,import.meta.url).href;
      link.textContent = result.title;
      const detail = document.createElement('p');
      detail.textContent = result.detail;
      li.append(link,detail);
      list.append(li);
    }
    entry.append(list);
  }
  if (trace.length) {
    const details = document.createElement('details');
    details.className = 'team-trace';
    const summary = document.createElement('summary');
    summary.textContent = '업무 처리 기록 · '+source;
    const list = document.createElement('ol');
    for (const step of trace) {
      const li = document.createElement('li');
      li.textContent = step.name+'팀 · '+step.status+' · '+step.detail;
      list.append(li);
    }
    details.append(summary,list);
    entry.append(details);
  }
  conversation.append(entry);
  conversation.scrollTop = conversation.scrollHeight;
}

function history(state) {
  const entries = state.commandHistory ?? [];
  lastBatch = entries.findLast(batch=>!batch.undone)?.id ?? '';
  undo.hidden = !lastBatch;
  const list = entries.slice(-5).reverse().map(batch=>{
    const item = document.createElement('li');
    const names = {students:'수련생',sessions:'일정',evaluations:'평가',goals:'목표'};
    const changes = Object.keys(names)
      .map(collection=>[collection,batch.rows.filter(row=>row.collection===collection).length])
      .filter(([,count])=>count).map(([collection,count])=>names[collection]+' '+count+'건').join(' · ');
    item.textContent = batch.day + ' · ' + changes + (batch.undone ? ' · 취소됨' : '');
    return item;
  });
  if (!list.length) {
    const item = document.createElement('li');
    item.textContent = '저장한 업무가 없습니다.';
    list.push(item);
  }
  get('history').replaceChildren(...list);
}

async function locked(action) {
  if (!navigator.locks) throw Error('이 브라우저는 안전한 저장 기능을 지원하지 않습니다.');
  return navigator.locks.request(key,action);
}

get('command-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if (submit.disabled || !input.value.trim()) return;
  const text = input.value;
  input.value = '';
  discard();
  importEpoch++;
  message(text,'request');
  submit.disabled = true;
  undo.disabled = true;
  try {
    const result = await locked(()=>{
      const state = read();
      return saveResult(executeOrganization(state,text,context,env(),settings()));
    });
    history(result.state);
    setContext(result.context);
    if (result.pending) {
      message('일정 변경안이 확인을 기다리고 있습니다.','response',[],result.trace,result.source);
      review(result.message,()=>{
        const previous = read();
        const state = commitSessionChange(previous,result.pending,env());
        return saveResult({state,previous,message:'확인한 일정 변경을 저장했습니다.'});
      });
    } else message(result.message,'response',result.results,result.trace,result.source);
  } catch (error) {
    if (!input.value) input.value = text;
    message(error.name === 'QuotaExceededError' ? '저장 공간이 부족합니다. 이번 요청은 저장되지 않았습니다.' : error.message,'response');
  } finally {
    submit.disabled = false;
    undo.disabled = false;
  }
});

undo.addEventListener('click',async ()=>{
  const batchId = lastBatch;
  undo.disabled = true;
  submit.disabled = true;
  try {
    const state = await locked(()=>{
      const next = undoCommand(read(),batchId);
      localStorage.setItem(key,JSON.stringify(next));
      return next;
    });
    history(state);
    message('마지막 업무로 추가된 기록을 취소했습니다.','response');
  } catch (error) {
    message(error.message,'response');
  } finally {
    submit.disabled = false;
    undo.disabled = false;
  }
});

document.querySelectorAll('[data-example]').forEach(button=>button.addEventListener('click',()=>{
  input.value = button.dataset.example;
  input.focus();
}));

function refresh() {
  try { history(read()); }
  catch (error) { message(error.message,'response'); }
}
window.addEventListener('storage',event=>{if(event.key === key || event.key === null) refresh();if(event.key===organizationKey || event.key===null)renderTeams();});
refresh();

get('new-chat').onclick = () => {
  if (submit.disabled) return;
  discard();
  importEpoch++;
  setContext(null);
  input.value = '';
  conversation.replaceChildren();
  message('새 대화를 시작했습니다. 저장된 업무는 그대로 확인할 수 있습니다.','response');
  input.focus();
};
get('discard').onclick = () => {importEpoch++;discard();};
get('approve').onclick = async () => {
  if (!pending || submit.disabled) return;
  const action = pending;
  discard();
  submit.disabled = true;
  undo.disabled = true;
  try {
    const result = await locked(action);
    history(result.state);
    message(result.message,'response',result.results,result.trace,result.source);
  } catch(error) {
    message(error.message,'response');
  } finally {
    submit.disabled = false;
    undo.disabled = false;
  }
};

get('schedule-csv').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || submit.disabled) return;
  const epoch = ++importEpoch;
  discard();
  try {
    if (file.size > 16000) throw Error('가상 일정 CSV는 16KB 이내만 읽을 수 있습니다.');
    const content = await file.text();
    if (epoch !== importEpoch) return;
    const rows = scheduleCSV(content);
    review('파일에서 읽은 가상 일정 '+rows.length+'건:\n'+rows.map(row=>row.date+' · '+row.type).join('\n'),()=>{
      const previous = read();
      const result = runCommand(previous,rows.map(row=>row.command).join('\n'),env());
      return saveResult({state:result.state,previous,message:result.count+'건을 저장했습니다.',results:result.results});
    });
  } catch(error) {
    message(error.message,'response');
  }
};

const model = globalThis.LanguageModel;
const modelButton = get('local-model');
const modelOptions = {expectedInputs:[{type:'text',languages:['ko']}],expectedOutputs:[{type:'text',languages:['ko']}]};
const schema = {
  type:'object',additionalProperties:false,required:['type','day'],
  properties:{type:{type:'string',enum:['team','camp','selfdefense','training','assessment']},day:{type:'string'}}
};
async function showModel() {
  try {modelButton.hidden = !model || await model.availability(modelOptions) !== 'available';}
  catch {modelButton.hidden = true;}
  get('model-state').textContent = modelButton.hidden ? '기기 AI 사용 불가 · 규칙 기반 실행' : '기기 AI 사용 가능 · 제안 확인 후 저장';
}
modelButton.onclick = async ()=>{
  if (submit.disabled || !input.value.trim()) return;
  const text = input.value.trim();
  if (/삭제|덮어쓰|발송|권한|결제|개인정보|비밀번호|전화번호|취소/.test(text)) {
    message('이 기기 AI 입력에서는 신규 가상 일정만 제안할 수 있습니다.','response');
    return;
  }
  discard();
  importEpoch++;
  submit.disabled = true;
  undo.disabled = true;
  modelButton.disabled = true;
  modelButton.textContent = '일정을 해석하는 중…';
  let session;
  try {
    session = await model.create(modelOptions);
    const output = await session.prompt('한국어 입력에서 명시된 신규 일정 유형과 날짜만 추출. 날짜가 없거나 취소/변경 요청이면 day는 빈 문자열. 운영 날짜 '+today()+'. 유형 team 선수팀 훈련, camp 강화합숙, selfdefense 호신술, training 수련, assessment 평가. 사용자 문장: '+JSON.stringify(text),{responseConstraint:schema});
    const proposal = JSON.parse(output);
    const preview = proposeModelSchedule(read(),proposal,env());
    review('기기 AI의 일정 제안 · '+preview.title,()=>{
      const previous = read();
      const {next} = proposeModelSchedule(previous,proposal,env());
      return saveResult({state:next.state,previous,message:next.count+'건을 저장했습니다.',results:next.results,source:'기기 AI 제안 + 규칙 검증'});
    });
  } catch(error) {
    message('기기 AI가 검증 가능한 일정 제안을 만들지 못했습니다. '+error.message,'response');
  } finally {
    session?.destroy();
    modelButton.disabled = false;
    modelButton.textContent = '기기 AI로 일정 해석';
    submit.disabled = false;
    undo.disabled = false;
  }
};
showModel();
renderTeams();
