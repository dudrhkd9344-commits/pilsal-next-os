const esc = value => String(value).replace(/[&<>"']/g, character => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[character]);

export function reportPreview(draft, {name, home} = {}) {
  if (draft?.status !== 'draft' || draft.requiresCoachReview !== true) throw new Error('Draft preview only');
  const {before,after} = draft.metrics;
  const bar = (label, metric) => {
    const {mastered,total} = metric;
    if (!Number.isInteger(mastered) || !Number.isInteger(total) || mastered < 0 || total < 0 || mastered > total) throw new Error('Invalid metric');
    const percent = total ? Math.round(mastered * 100 / total) : 0;
    return `<section class="measurement"><h3>${label}</h3><p class="metric">${percent}<small>%</small></p><p>${mastered} / ${total} 기술</p>
<div class="track" role="progressbar" aria-label="${label} 숙련도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" data-value="${percent}"><div class="fill" style="width:${percent}%"></div></div></section>`;
  };
  const rows = items => items.map(item => '<p>' + esc(item.text) + '</p>').join('') || '<p>기록 없음</p>';
  const delta = after.total && before.total ? (after.percent ?? after.mastered * 100 / after.total) - (before.percent ?? before.mastered * 100 / before.total) : 0;
  const difference = Math.round(delta);
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>성장 결과지 초안</title>
<style>
@page{size:A4;margin:15mm}*{box-sizing:border-box}html{color-scheme:light}body{margin:0;background:#eeede9;color:#17181b;font:15px/1.55 system-ui,"Malgun Gothic",sans-serif;overflow-wrap:anywhere}
h1,h2,h3,p{margin:0}h1,h2,h3{letter-spacing:-.045em;line-height:1.18}
.sheet,.toolbar{width:min(calc(100% - 32px),800px);margin-inline:auto}
.toolbar{display:flex;justify-content:space-between;flex-wrap:wrap;align-items:center;gap:7px;padding-block:12px}.toolbar a{display:inline-flex;align-items:center;min-height:44px;color:#92263b;font-weight:750;text-underline-offset:4px}.toolbar span{color:#5c5d64;font-size:.78rem}
.sheet{background:#fff;margin-bottom:30px;border:1px solid #d7d6d1}
.mast{padding:clamp(17px,5vw,36px);color:#fff;background:#202126;border-top:5px solid #e84154}.mast strong{letter-spacing:.13em;font-size:.76rem;color:#ffadb4}.mast h1{font-size:clamp(2rem,7vw,3.6rem);margin:9px 0}.mast p{color:#eeebed}
.body{padding:clamp(14px,4.5vw,30px)}.status{background:#f8edf0;color:#851329;border-inline-start:3px solid #ad1830;padding:7px 10px;font-weight:750;font-size:.79rem;margin-bottom:15px}
.section-title{display:flex;align-items:baseline;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:9px}.section-title h2,.record h2{font-size:1.12rem}.delta{color:#951731;font-weight:800}
.grid,.records{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.measurement{padding:13px;border:1px solid #d7d6d1}.measurement h3{font-size:.87rem;color:#505258}.metric{font-size:clamp(1.8rem,6vw,3rem);font-variant-numeric:tabular-nums;font-weight:850;line-height:1.05;letter-spacing:-.07em;margin:6px 0}.metric small{font-size:.5em}
.track{height:8px;background:#e7e5e0;margin-top:8px;overflow:hidden}.fill{height:100%;background:#a71b33}.measurement:first-child .fill{background:#747682}
.record{border-top:1px solid #d7d6d1;padding-top:10px;margin-top:15px}.record h2{margin-bottom:6px}.record p{white-space:pre-wrap}.foot{margin-top:20px;padding-top:9px;border-top:1px solid #d7d6d1;color:#505258;font-size:.71rem}
@media(max-width:450px){.records{grid-template-columns:1fr;gap:0}.sheet,.toolbar{width:calc(100% - 22px)}}
@media print{body{background:white;font-size:11pt}.toolbar{display:none}.sheet{width:100%;margin:0;border:0}.mast,.track,.fill,.status{print-color-adjust:exact;-webkit-print-color-adjust:exact}.body{padding:16px 0}.measurement,.record{break-inside:avoid}.mast{padding:20px}.mast h1{font-size:27pt}}
</style></head><body>
${home ? `<nav class="toolbar"><a href="${esc(home)}">교육 대시보드로 돌아가기</a><span>A4 인쇄 · 브라우저에서 PDF 저장</span></nav>` : ''}
<main class="sheet"><header class="mast"><strong>PILSAL PERFORMANCE REPORT</strong><h1>성장 결과지</h1>${name ? `<p>${esc(name)}</p>` : ''}</header>
<div class="body"><aside class="status">검토용 초안 · 학부모 전달 금지</aside>
<div class="section-title"><h2>기술 숙련도 비교</h2><span class="delta">${difference > 0 ? '+' : ''}${difference}%p</span></div>
<div class="grid">${bar('이전 평가',before)}${bar('현재 평가',after)}</div>
<section class="record"><h2>성장 분석</h2><p>${esc(draft.summary)}</p></section>
<div class="records"><section class="record"><h2>관찰 기록</h2>${rows(draft.observations)}</section><section class="record"><h2>교육 목표</h2>${rows(draft.goals)}</section></div>
<footer class="foot">PILSAL HAPKIDO · 개인 성장 기록 / 검토용</footer></div></main></body></html>`;
}
