const kinds=new Set(['observation','student_statement','guardian_statement','goal','intervention','outcome']);
export function studentMemory({tenant,student,records,asOf}){
 if(typeof tenant!=='string'||!tenant||typeof student!=='string'||!student||!Array.isArray(records)||!Number.isFinite(asOf))throw new TypeError('Invalid memory request');
 const seen=new Set(), result=[];
 for(const r of records){
 if(r?.tenant!==tenant||r.student!==student)continue;
 if(typeof r.id!=='string'||!r.id||seen.has(r.id)||!Number.isFinite(r.time)||!kinds.has(r.kind)||typeof r.text!=='string'||!r.text.trim()||r.text.length>4000)throw new TypeError('Invalid memory record');
 seen.add(r.id);
 if(r.time<=asOf&&r.reviewed===true&&r.deleted!==true)result.push({id:r.id,time:r.time,kind:r.kind,text:r.text});
 }
 return result.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
}
