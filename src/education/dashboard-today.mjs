import {courses,sessionTypes,restoreEducation} from './education-store.mjs?v=context2';

const list = document.querySelector('#today-schedule');
const date = document.querySelector('#today-date');
if (list && date) {
  const now = new Date();
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(now);
  date.dateTime = day;
  date.textContent = new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Seoul'}).format(now);
  try {
    const backup = localStorage.getItem('pilsal.synthetic.education.v1');
    if (backup) {
      const sessions = restoreEducation(backup).sessions.filter(session => session.day === day && !session.cancelled);
      if (sessions.length) list.replaceChildren(...sessions.map(session => {
        const row = document.createElement('li');
        row.textContent = sessionTypes[session.type] + ' · ' + courses[session.course].name;
        return row;
      }));
    }
  } catch {
    list.firstElementChild.textContent = '이 기기의 일정 기록을 읽을 수 없습니다.';
  }
}
