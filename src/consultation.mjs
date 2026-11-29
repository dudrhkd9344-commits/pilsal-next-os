export function createCase({id,tenant,category,consent=false}) {
 if(!id||!tenant||!['enrollment','parent','renewal','wellbeing','athlete'].includes(category)) throw new TypeError('Invalid case');
 return {id,tenant,category,consent:consent===true,status:'open',events:[]};
}
export function addEvent(record,tenant,event) {
 if(record.tenant!==tenant) throw new Error('Access denied');
 if(record.status==='closed') throw new Error('Case closed');
 if(!['observation','meeting','followup','outcome'].includes(event.kind)||typeof event.note!=='string'||event.note.length>4000||!Number.isFinite(Date.parse(event.date))) throw new TypeError('Invalid event');
 return {...record,events:[...record.events,{kind:event.kind,note:event.note,date:event.date}]};
}
export function aggregateCases(records,tenant) {
 const counts={enrollment:0,parent:0,renewal:0,wellbeing:0,athlete:0};
 for(const r of records) if(r.tenant===tenant&&r.consent===true&&Object.hasOwn(counts,r.category)) counts[r.category]++;
 return Object.fromEntries(Object.entries(counts).filter(([k,v])=>v>=5));
}
export function closeCase(record,tenant) {
 if(record.tenant!==tenant) throw new Error('Access denied');
 return {...record,status:'closed'};
}
