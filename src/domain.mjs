// Pure domain functions; no network, no personal data.
export function assess(records, required) {
 if (!Array.isArray(records)||!Array.isArray(required)) throw new TypeError('Invalid input');
 const ids=[...new Set(required)];
 const latest=new Map();
 for(const r of records) { if(!r||!ids.includes(r.skill)||!['new','practice','mastered'].includes(r.status)) throw new TypeError('Invalid assessment'); latest.set(r.skill,r.status); }
 const mastered=ids.filter(id=>latest.get(id)==='mastered').length;
 return {mastered,total:ids.length,percent:ids.length?Math.round(mastered*100/ids.length):0,eligible:ids.length>0&&mastered===ids.length};
}
export function learningScore(successes, failures) {
 if (![successes,failures].every(x=>Number.isSafeInteger(x)&&x>=0)) throw new TypeError('Invalid feedback');
 return (successes+2)/(successes+failures+4);
}
export function rankStrategies(items) {
 return items.map(x=>({...x,score:learningScore(x.successes,x.failures)})).sort((a,b)=>b.score-a.score||String(a.id).localeCompare(String(b.id)));
}
export function gameDifficulty(level, recent) {
 if(!Number.isInteger(level)||level<1||level>10||!Array.isArray(recent)||recent.some(x=>typeof x!=='boolean')) throw new TypeError('Invalid game history');
 if(recent.length<10)return level;
 const rate=recent.slice(-10).filter(Boolean).length/10;
 return Math.max(1,Math.min(10,level+(rate>=.8?1:rate<=.3?-1:0)));
}
