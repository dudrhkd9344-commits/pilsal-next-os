import {assess} from './domain.mjs';
export function growthReport({tenant,student,skills,events,from,to}){
 if(!tenant||!student||!Array.isArray(skills)||!Array.isArray(events)||!Number.isFinite(from)||!Number.isFinite(to)||from>=to)throw new TypeError('Invalid report');
 const required=[...new Set(skills)], seen=new Set();
 const rows=events.filter(e=>e?.tenant===tenant&&e.student===student).map(e=>{if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!Number.isFinite(e.time)||!required.includes(e.skill)||!['new','practice','mastered'].includes(e.status))throw new TypeError('Invalid event');seen.add(e.id);return e;}).sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 const simultaneous=new Map();
 for(const row of rows){const k=JSON.stringify([row.time,row.skill]);if(simultaneous.has(k)&&simultaneous.get(k)!==row.status)throw new Error('Conflicting assessment');simultaneous.set(k,row.status);}
 const snapshot=t=>assess(rows.filter(e=>e.time<=t),required);
 const before=snapshot(from),after=snapshot(to),period=rows.filter(e=>e.time>from&&e.time<=to);
 const latest=new Map(rows.filter(e=>e.time<=to).map(e=>[e.skill,e.status]));
 return {before,after,change:after.percent-before.percent,observations:period.length,nextSkills:required.filter(s=>latest.get(s)!=='mastered'),evidence:period.length?'observed':'no-new-observations'};
}
