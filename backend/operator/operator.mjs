import {courses,ratings,saveEducation,analyzeEducation} from '/work-modules/education-store.mjs';
const element = id => document.getElementById(id);
let session;
let current;
let pending;
let busy = false;

const status = message => { element('status').textContent = message; };
function clearReview() {
  pending = undefined;
  element('approval').hidden = true;
}
function closeSession() {
  session = undefined;
  current = undefined;
  element('student-search').value = '';
  clearReview();
  element('records').hidden = true;
  element('file').value = '';
  element('token').value = '';
}
async function request(path = '',options = {},resource = 'education') {
  const response = await fetch('/api/dojos/'+session.dojo+'/'+resource+path,{
    ...options,
    cache:'no-store',
    headers:{Authorization:'Bearer '+session.token,...options.headers}
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) closeSession();
    if (response.status === 409) { current = undefined; clearReview(); }
    throw Error(data.error);
  }
  return {data,etag:response.headers.get('ETag')};
}
function summarize(document) {
  return '수련생 '+document.students.length+'명 · 평가 '+document.evaluations.length+'건 · 목표 '+document.goals.length+'건 · 일정 '+document.sessions.length+'건';
}
async function refresh() {
  clearReview();
  const latest = await request();
  current = latest;
  element('summary').textContent = '버전 '+latest.data.revision+' · '+summarize(latest.data.document);
  element('replace').hidden = latest.data.role === 'viewer';
  element('recover').hidden = true;
  element('access').hidden = true;
  if (latest.data.role === 'owner') {
    const history = await request('/revisions');
    const versions = history.data.revisions.filter(revision=>revision !== latest.data.revision);
    element('revision').replaceChildren(...versions.map(version=>new Option('버전 '+version,version)));
    element('recover').hidden = !versions.length;
    const {data} = await request('',{},'access');
    const entries = data.entries.filter(entry=>!entry.revoked);
    element('access-list').replaceChildren(...entries.map(entry=>new Option((entry.role==='coach'?'지도자':'조회 전용')+' · '+entry.id.slice(0,8),entry.id)));
    element('revoke').disabled = !entries.length;
    element('access').hidden = false;
  }
  renderEducation(latest.data);
  element('records').hidden = false;
  status('최신 버전을 조회했습니다.');
}
function handle(action) {
  return async event=>{
    event.preventDefault();
    if (busy) return;
    busy = true;
    try { await action(); }
    catch (error) { status(error.message); }
    finally { busy = false; }
  };
}
function review(label,operation) {
  if (!current) throw Error('최신 버전을 먼저 조회하세요.');
  pending = {...operation,etag:current.etag};
  element('proposal').textContent = label+' 기존 버전은 복원 이력에 보관됩니다.';
  element('approval').hidden = false;
}
element('connect').onsubmit = handle(async ()=>{
  const token = element('token').value;
  closeSession();
  const dojo = element('dojo').value.trim();
  if (!/^[a-z0-9-]{1,48}$/.test(dojo) || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error('도장 코드와 접속 토큰 형식을 확인하세요.');
  session = {dojo,token};
  await refresh();
});
element('refresh').onclick = handle(refresh);
element('disconnect').onclick = handle(()=>{
  closeSession();
  status('접속을 종료했습니다.');
});
element('export').onclick = handle(()=>{
  if (!current) throw Error('최신 버전을 먼저 조회하세요.');
  const url = URL.createObjectURL(new Blob([JSON.stringify(current.data.document,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pilsal-'+session.dojo+'-v'+current.data.revision+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
element('replace').onsubmit = handle(async ()=>{
  clearReview();
  const file = element('file').files[0];
  if (!file || file.size > 5_000_000) throw Error('5MB 이내 가상 백업을 선택하세요.');
  const body = await file.text();
  const document = JSON.parse(body);
  if (document?.version !== 1 || !['students','evaluations','goals'].every(key=>Array.isArray(document[key]))) throw Error('교육 백업 형식을 확인하세요.');
  review(summarize({...document,sessions:Array.isArray(document.sessions)?document.sessions:[]})+'을 반영합니다.',{path:'',method:'PUT',body});
});
element('recover').onsubmit = handle(()=>{
  const revision = element('revision').value;
  if (!/^\d+$/.test(revision)) throw Error('복원할 버전을 선택하세요.');
  review('버전 '+revision+'의 내용을 새 버전으로 복원합니다.',{path:'/restore/'+revision,method:'POST'});
});
element('revoke').onclick = handle(()=>{
  const entry = element('access-list').selectedOptions[0];
  if (!entry) return;
  pending = {accessId:entry.value};
  element('proposal').textContent = entry.textContent+' 권한을 회수합니다. 현재 토큰은 다시 사용할 수 없습니다.';
  element('approval').hidden = false;
  element('approval').scrollIntoView({block:'nearest'});
});
element('cancel').onclick = handle(clearReview);
element('apply').onclick = handle(async ()=>{
  const action = pending;
  clearReview();
  if (!action) return;
  if (action.accessId) {
    await request('/'+action.accessId,{method:'DELETE'},'access');
    await refresh();
    status('접속 권한을 회수했습니다.');
    return;
  }
  const saved = await request(action.path,{method:action.method,body:action.body,headers:{'If-Match':action.etag,...(action.body ? {'Content-Type':'application/json'} : {})}});
  try { await refresh(); }
  catch { status('버전 '+saved.data.revision+' 저장을 확인했습니다. 최신 화면을 다시 조회하세요.');return; }
  status('버전 '+saved.data.revision+'에 반영했습니다.');
});

const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const students = element('student');
const course = element('course');
const evaluation = element('evaluate');
const options = (control,entries) => control.replaceChildren(...entries.map(([id,label])=>new Option(label,id)));
options(course,Object.entries(courses).map(([id,value])=>[id,value.name]));
options(evaluation.elements.rating,Object.entries(ratings));
evaluation.elements.date.value = today();
function renderGrowth() {
  const student = current?.data.document.students.find(row=>row.id===students.value);
  const previousSkill = evaluation.elements.skill.value;
  options(evaluation.elements.skill,Object.entries(courses[course.value].skills));
  if (Object.hasOwn(courses[course.value].skills,previousSkill)) evaluation.elements.skill.value = previousSkill;
  renderQueue();
  evaluation.hidden = !student || current.data.role==='viewer';
  element('print').disabled = !student;
  element('growth-student').textContent = student ? '가상 수련생 #'+student.number+' · '+courses[course.value].name : '수련생을 선택하세요.';
  element('growth-summary').textContent = '';
  element('growth-count').textContent = '';
  if (!student) return;
  const result = analyzeEducation(current.data.document,student.id,course.value,today());
  const {before,after} = result.report.metrics;
  const count = result.evaluations.filter(item=>item.day<=today()).length;
  element('growth-summary').textContent = count ? result.report.summary : '기준일까지 저장된 평가가 없습니다.';
  element('growth-count').textContent = count ? '현재 숙련도 '+after.percent+'%'+(result.hasComparison?' · 이전 '+before.percent+'%':'') : '';
}
function matchingStudents(data) {
  const query = element('student-search').value.trim();
  return data.document.students.filter(row=>String(row.number).includes(query)).sort((a,b)=>a.number-b.number);
}
function evaluatedStudents(data) {
  return new Set(data.document.evaluations.filter(row=>row.course===course.value && row.skill===evaluation.elements.skill.value && row.day===evaluation.elements.date.value).map(row=>row.student));
}
function renderQueue() {
  if (!current) return;
  const evaluated = evaluatedStudents(current.data);
  const matches = matchingStudents(current.data);
  element('evaluation-queue').textContent = '선택 기술·날짜 기준 · 검색 결과 '+matches.length+'명 중 '+matches.filter(row=>!evaluated.has(row.id)).length+'명 미평가';
}
function renderEducation(data) {
  const previous = students.value;
  const matches = matchingStudents(data);
  options(students,matches.map(student=>[student.id,'가상 수련생 #'+student.number]));
  if (previous) students.value = matches.some(student=>student.id===previous) ? previous : '';
  element('enroll').hidden = data.role==='viewer';
  renderGrowth();
}
element('student-search').oninput = () => { if (current) renderEducation(current.data); };
evaluation.elements.skill.onchange = renderQueue;
evaluation.elements.date.onchange = renderQueue;
students.onchange = renderGrowth;
course.onchange = renderGrowth;
element('print').onclick = () => window.print();
async function saveRecord(collection,record) {
  if (!current) throw Error('최신 버전을 먼저 조회하세요.');
  const next = saveEducation(current.data.document,collection,record);
  current = await request('',{method:'PUT',body:JSON.stringify(next),headers:{'Content-Type':'application/json','If-Match':current.etag}});
  return current.data;
}
element('enroll').onsubmit = handle(async event=>{
  const form = new FormData(event.target);
  const id = crypto.randomUUID();
  const data = await saveRecord('students',{id,number:Number(form.get('number')),age:Number(form.get('age')),joined:today()});
  element('student-search').value = '';
  renderEducation(data);
  students.value = id;
  renderGrowth();
  element('summary').textContent = '버전 '+data.revision+' · '+summarize(data.document);
  status('가상 수련생을 서버에 등록했습니다.');
});
evaluation.onsubmit = handle(async event=>{
  const form = new FormData(event.target);
  const advance = event.submitter?.value === 'next';
  const day = form.get('date');
  if (day > today()) throw Error('평가 날짜는 오늘 또는 이전이어야 합니다.');
  const data = await saveRecord('evaluations',{id:crypto.randomUUID(),student:students.value,course:course.value,skill:form.get('skill'),status:form.get('rating'),day});
  renderEducation(data);
  element('summary').textContent = '버전 '+data.revision+' · '+summarize(data.document);
  if (advance) {
    const evaluated = evaluatedStudents(data);
    const next = matchingStudents(data).find(student=>!evaluated.has(student.id));
    if (next) {
      students.value = next.id;
      renderGrowth();
      evaluation.elements.rating.focus();
      status('저장했습니다. 다음 미평가 수련생 #'+next.number+'을 열었습니다.');
      return;
    }
    status('저장했습니다. 검색 결과에 미평가 수련생이 없습니다.');
  } else status('기술 평가를 서버에 저장했습니다.');
});

// Refresh the shared report while the page is visible and no confirmation is open.
setInterval(async ()=>{
  if (document.hidden || busy || pending || !current) return;
  busy = true;
  try {
    const latest = await request();
    if (current.etag !== latest.etag) {
      current = latest;
      renderEducation(latest.data);
      element('summary').textContent = '버전 '+latest.data.revision+' · '+summarize(latest.data.document);
      status('서버에 저장된 최신 평가를 반영했습니다.');
    }
  } catch (error) {
    status(error.message);
  } finally { busy = false; }
},10000);
