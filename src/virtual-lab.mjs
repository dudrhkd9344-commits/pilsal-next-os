import {growthReport} from './growth.mjs';
export function simulate({seed=42,count=1000,months=12}={}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isInteger(count)||count<1||count>1000||!Number.isInteger(months)||months<1||months>60)throw new RangeError('Invalid experiment');
 let state=seed>>>0;const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
 const skills=['kick','fall','sparring','defense'];let passed=0,failed=0,records=0,missing=0;const errors={};const start=performance.now();
 for(let i=0;i<count;i++){
 const student='synthetic-'+i,tenant='lab-'+i%3,events=[],expected=new Map();let before=0;
 for(let m=1;m<=months;m++){
 if(m===months)before=[...expected.values()].filter(s=>s==='mastered').length;
 for(const skill of skills){if(random()<.2)continue;const status=['new','practice','mastered'][Math.floor(random()*3)];events.push({id:student+'-'+m+'-'+skill,tenant,student,skill,status,time:m});expected.set(skill,status);}
 }
 records+=events.length;
 try{const report=growthReport({tenant,student,skills,events:[...events,{id:'foreign',tenant:'foreign',student,skill:'kick',status:'mastered',time:months}],from:months-1,to:months});
 const after=[...expected.values()].filter(s=>s==='mastered').length;
 if(!events.some(e=>e.time===months))missing++;
 if(report.before.mastered!==before||report.after.mastered!==after||report.change!==(after-before)*25||report.observations!==events.filter(e=>e.time===months).length)throw Error('growth invariant');
 passed++;
 }catch(e){failed++;errors[e.message]=(errors[e.message]||0)+1;}
 }
 return {seed,count,months,records,passed,failed,missing,errors,elapsedMs:performance.now()-start,scope:'synthetic growth only'};
}
