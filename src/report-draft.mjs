import {growthReport} from './growth.mjs';
import {studentMemory} from './student-memory.mjs';
export function reportDraft(input){
 const {tenant,student,records,from,to}=input;
 const metrics=growthReport(input);
 const allowed=records.filter(r=>r?.parentShare===true);
 const memory=studentMemory({tenant,student,records:allowed,asOf:to});
 const observations=memory.filter(r=>r.kind==='observation'&&r.time>from);
 const goals=memory.filter(r=>r.kind==='goal').slice(-1);
 const summary=metrics.observations===0?'이번 기간에는 새로운 기술 평가 기록이 없습니다.':`전체 ${metrics.after.total}개 기술 중 ${metrics.after.mastered}개를 습득한 상태입니다. 이전 기준일에는 ${metrics.before.mastered}개였습니다.`;
 return {from,to,metrics,summary,observations:observations.map(r=>({sourceId:r.id,time:r.time,text:r.text})),goals:goals.map(r=>({sourceId:r.id,time:r.time,text:r.text})),status:'draft',requiresCoachReview:true};
}
