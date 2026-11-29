const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function reportPreview(draft){
 if(draft?.status!=='draft'||draft.requiresCoachReview!==true)throw new Error('Draft preview only');
 const {before,after}=draft.metrics;
 const bar=(label,m)=>{if(!Number.isInteger(m.mastered)||!Number.isInteger(m.total)||m.mastered<0||m.total<0||m.mastered>m.total)throw new Error('Invalid metric');const p=m.total?Math.round(m.mastered*100/m.total):0;return '<section><strong>'+label+'</strong><p>'+m.mastered+' / '+m.total+' 기술</p><progress max="100" value="'+p+'"></progress></section>';};
 const rows=a=>a.map(x=>'<p>'+esc(x.text)+'</p>').join('')||'<p>기록 없음</p>';
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><title>성장 결과지 초안</title><style>@page{size:A4;margin:15mm}body{font:15px/1.6 sans-serif;color:#222;max-width:180mm;margin:auto;overflow-wrap:anywhere}h1{border-bottom:4px solid #b91c1c}section{break-inside:avoid;margin:12px 0}progress{width:100%;accent-color:#b91c1c}aside{border:2px solid #222;padding:8px}p{white-space:pre-wrap}</style><body><aside>검토용 초안 · 학부모 전달 금지</aside><h1>PILSAL 성장 결과지</h1>'+bar('이전 평가',before)+bar('현재 평가',after)+'<h2>성장 분석</h2><p>'+esc(draft.summary)+'</p><h2>관찰 기록</h2>'+rows(draft.observations)+'<h2>교육 목표</h2>'+rows(draft.goals)+'</body></html>';
}
