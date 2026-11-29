import {emptyEducation,restoreEducation} from './education-store.mjs?v=command1';
import {runCommand,undoCommand} from './command-center.mjs';

const key = 'pilsal.synthetic.education.v1';
const get = id => document.getElementById(id);
const conversation = get('conversation');
const input = get('instruction');
const submit = get('execute');
const undo = get('undo');
let lastBatch = '';
const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date());

function read() {
  const raw = localStorage.getItem(key);
  return raw === null ? emptyEducation() : restoreEducation(raw);
}

function message(text,kind,results = []) {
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
      link.href = result.href;
      link.textContent = result.title;
      const detail = document.createElement('p');
      detail.textContent = result.detail;
      li.append(link,detail);
      list.append(li);
    }
    entry.append(list);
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
  message(text,'request');
  submit.disabled = true;
  undo.disabled = true;
  try {
    const result = await locked(()=>{
      const state = read();
      const result = runCommand(state,text,{today:today(),makeId:()=>crypto.randomUUID()});
      if (result.count) localStorage.setItem(key,JSON.stringify(result.state));
      return result;
    });
    history(result.state);
    message(result.count ? result.count+'건을 이 브라우저에 저장했습니다.' : '기록을 확인했습니다. 새로 저장한 항목은 없습니다.','response',result.results);
  } catch (error) {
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
window.addEventListener('storage',event=>{if(event.key === key || event.key === null) refresh();});
refresh();
