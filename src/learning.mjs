export function recommend(events, tenant, {min=20, holdout=10}={}) {
 if(!Array.isArray(events)||typeof tenant!=='string'||!tenant||!Number.isSafeInteger(min)||min<20||!Number.isSafeInteger(holdout)||holdout<10) throw new TypeError('Invalid input');
 const groups=new Map(), seen=new Set();
 for(const e of events){if(e?.tenant!==tenant)continue;
 if(typeof e.id!=='string'||!e.id||typeof e.strategy!=='string'||!e.strategy||typeof e.success!=='boolean'||!Number.isFinite(e.time))throw new TypeError('Invalid feedback');
 if(seen.has(e.id))throw new Error('Duplicate feedback');seen.add(e.id);
 if(e.consent!==true||e.reviewed!==true)continue;
 if(!groups.has(e.strategy))groups.set(e.strategy,[]);groups.get(e.strategy).push(e);
 }
 const results=[];
 for(const [strategy,rows] of groups){rows.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));if(rows.length<min+holdout)continue;
 const train=rows.slice(0,-holdout), test=rows.slice(-holdout);
 const rate=a=>a.filter(e=>e.success).length/a.length;
 const trainingRate=rate(train),validationRate=rate(test);
 if(trainingRate<.6||validationRate<.6||validationRate<trainingRate-.2)continue;
 results.push({strategy,trainingRate,validationRate,samples:rows.length,requiresReview:true});}
 return results.sort((a,b)=>b.validationRate-a.validationRate||b.samples-a.samples||a.strategy.localeCompare(b.strategy));
}
