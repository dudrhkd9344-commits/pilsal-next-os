import {courses, ratings, sessionTypes} from './education-store.mjs?v=context2';

export function calendarEvents(state, student) {
  const showStudent = row => row.student === student;
  const event = (row, group, title, start) => ({
    id: group + ':' + row.id, groupId:group, title, start, allDay:true,
    classNames:['event-' + group],
    extendedProps:{group, record:row.id}
  });
  const skillName = row => courses[row.course].skills[row.skill];
  return [
    ...(state.sessions ?? []).filter(row=>!row.cancelled).map(row => event(row,'sessions',courses[row.course].name + ' · ' + sessionTypes[row.type] + (row.start ? ' · '+row.start+'–'+row.end : ''),row.day)),
    ...state.evaluations.filter(showStudent).map(row => event(row,'evaluations',skillName(row) + ' · ' + ratings[row.status],row.day)),
    ...state.goals.filter(showStudent).map(row => event(row,'goals',skillName(row) + ' · 목표 기한',row.due))
  ];
}

export function createSchedule({node,today,notice,safely,events,currentSession,save}) {
  const form = node('session-form');
  const filter = node('calendar-filter');
  const detail = node('calendar-detail');
  let editing = '';
  let calendar;
  for (const [key,course] of Object.entries(courses)) form.elements.course.add(new Option(course.name,key));
  for (const [key,name] of Object.entries(sessionTypes)) form.elements.type.add(new Option(name,key));
  const reset = (day = today()) => {
    editing = '';
    form.reset();
    form.elements.day.value = day;
    node('session-heading').textContent = '일정 등록';
  };
  const refresh = () => calendar?.refetchEvents();
  node('new-session').onclick = () => reset();
  form.onsubmit = safely(async () => {
    const data = new FormData(form);
    const day = data.get('day');
    await save({...currentSession(editing),id:editing || crypto.randomUUID(),day,course:data.get('course'),type:data.get('type')});
    reset(day);
    filter.value = 'all';
    refresh();
    calendar?.gotoDate(day);
    notice('수련 일정을 저장했습니다.');
  });
  reset();
  const Calendar = window.FullCalendar?.Calendar;
  if (!Calendar) {
    detail.textContent = '일정표를 불러오지 못했습니다. 새로고침해 주세요.';
    return {refresh};
  }
  const requestedDay = new URLSearchParams(location.search).get('date');
  const initialDay = requestedDay && /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) && new Date(requestedDay).toJSON()?.slice(0,10) === requestedDay ? requestedDay : today();
  const narrow = matchMedia('(max-width: 650px)').matches;
  calendar = new Calendar(node('calendar'), {
    initialView:narrow ? 'listMonth' : 'dayGridMonth',
    initialDate:initialDay,
    headerToolbar:false,
    locale:'ko',
    firstDay:1,
    dayMaxEvents:3,
    fixedWeekCount:false,
    height:'auto',
    dayHeaderFormat:{weekday:'short'},
    titleFormat:{year:'numeric',month:'long'},
    allDayText:'종일',
    noEventsText:'이 달에 표시할 기록이 없습니다.',
    eventInteractive:true,
    events:(_range,success) => {
      const value = filter.value;
      success(events().filter(event => value === 'all' || event.groupId === value));
    },
    datesSet(info) {
      node('calendar-period').textContent = info.view.title;
      node('calendar-month').setAttribute('aria-pressed',String(info.view.type === 'dayGridMonth'));
      node('calendar-list').setAttribute('aria-pressed',String(info.view.type === 'listMonth'));
    },
    dateClick(info) {
      reset(info.dateStr);
      form.elements.day.focus();
    },
    eventClick({event}) {
      detail.textContent = event.startStr + ' · ' + event.title;
      if (event.extendedProps.group !== 'sessions') return;
      const row = currentSession(event.extendedProps.record);
      if (!row) return;
      editing = row.id;
      for (const field of ['course','type','day']) form.elements[field].value = row[field];
      node('session-heading').textContent = '일정 수정';
      form.elements.course.focus();
    }
  });
  node('calendar-prev').onclick = () => calendar.prev();
  node('calendar-today').onclick = () => calendar.gotoDate(today());
  node('calendar-next').onclick = () => calendar.next();
  node('calendar-month').onclick = () => calendar.changeView('dayGridMonth');
  node('calendar-list').onclick = () => calendar.changeView('listMonth');
  filter.onchange = refresh;
  calendar.render();
  return {refresh};
}
