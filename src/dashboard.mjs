const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

export function dashboard(students) {
  const comparisons = students.filter(({ report }) => report.metrics.observations > 0);
  const change = comparisons.length
    ? Math.round(comparisons.reduce((sum, { report }) => sum + report.metrics.change, 0) / comparisons.length)
    : null;
  const points = value => `${value > 0 ? '+' : ''}${value}%p`;
  const roster = students.map(({ name, slug, report }) => {
    const { before, after, observations } = report.metrics;
    return `<article class="student">
      <div class="student-header"><h3>${escapeHtml(name)}</h3><a href="./reports/${slug}/">성장 결과지 <span aria-hidden="true">↗</span><span class="sr-only"> · ${escapeHtml(name)}</span></a></div>
      <p class="scores">이전 <b>${before.percent}%</b> → 현재 <b>${after.percent}%</b></p>
      <meter min="0" max="100" value="${after.percent}" aria-label="${escapeHtml(name)} 현재 기술 숙련도">${after.percent}%</meter>
      <p class="muted">${after.total}개 중 ${after.mastered}개 숙련 · ${observations ? `새 평가 기록 ${observations}건` : '새 평가 기록 없음'}</p>
      <details><summary>교육 목표와 평가 기록</summary><h4>다음 교육 목표</h4>
        <p>${escapeHtml(report.goals[0]?.text ?? '등록된 목표가 없습니다.')}</p>
        <h4>관찰 기록</h4><p>${escapeHtml(report.observations[0]?.text ?? '공유 가능한 관찰 기록이 없습니다.')}</p>
      </details>
    </article>`;
  }).join('');

  return `<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PILSAL NEXT OS</title>
<style>
*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:#101113;color:#f6f5f5;font:16px/1.55 system-ui,sans-serif}
a{color:inherit}a:focus-visible,summary:focus-visible{outline:2px solid #ff777e;outline-offset:4px}h1,h2,h3,h4,p{margin:0}
.shell{max-width:1240px;margin:auto;padding-inline:clamp(18px,5vw,64px)}
.site-header{border-bottom:1px solid #36383e}.site-header .shell{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;padding-block:16px}
.brand{font-weight:900;letter-spacing:.08em;white-space:nowrap}.brand span{color:#ff676f}
nav{display:flex;flex-wrap:wrap;gap:8px 18px}nav a,.student-header a{display:inline-flex;align-items:center;min-height:44px;text-underline-offset:5px}
.hero{padding-block:clamp(32px,8vw,88px) 28px}.hero p{color:#c7c8cf}.hero h1{font-size:clamp(2.5rem,8vw,5.4rem);letter-spacing:-.075em;line-height:1.06;margin:12px 0 16px}
.hero h1::before{content:"";display:block;width:52px;height:5px;background:#ef3947;margin-bottom:18px}
.metrics{margin:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-block:1px solid #464751;background:#18191d}
.metrics div{padding:clamp(12px,3vw,28px);min-width:0}.metrics div+div{border-left:1px solid #464751}
dt,.muted{color:#c7c8cf;font-size:.88rem}dd{margin:5px 0 0;font-size:clamp(1.32rem,4vw,2.75rem);font-weight:850;letter-spacing:-.05em;font-variant-numeric:tabular-nums}
.roster{padding-block:42px 60px}.roster h2{font-size:1.75rem;margin-bottom:16px}.students{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 270px),1fr));gap:14px}
.student{min-width:0;padding:18px;background:#191a1e;border-top:2px solid #ef3947}.student-header{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.student-header a{color:#ff9ba0;gap:5px}
.scores{margin-top:16px;color:#d7d7dd}meter{display:block;width:100%;height:16px;margin:7px 0}meter::-webkit-meter-bar{background:#353640;border:0;border-radius:0}meter::-webkit-meter-optimum-value{background:#ef3947}meter::-moz-meter-bar{background:#ef3947}
details{border-top:1px solid #464751;margin-top:14px}summary{cursor:pointer;min-height:44px;padding-block:10px}details h4{margin-top:10px}details p{margin:4px 0 10px;color:#d7d7dd;overflow-wrap:anywhere}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media(max-width:420px){.site-header .shell{gap:0}.hero{padding-top:26px}}
</style></head>
<body>
<header class="site-header"><div class="shell"><div class="brand">PILSAL <span>NEXT OS</span></div>
<nav aria-label="주 메뉴"><a href="#overview">교육 현황</a><a href="./education/">교육 관리</a><a href="#students">수련생 성장</a><a href="./reports/demo/">성장 결과지</a></nav></div></header>
<main class="shell">
<section id="overview" class="hero"><p>가상 데이터 · 공개 검증 환경</p><h1>교육 대시보드</h1><p>수련생별 기술 숙련도와 다음 교육 목표를 확인하세요.</p></section>
<dl class="metrics">
<div><dt>가상 수련생</dt><dd>${students.length}명</dd></div>
<div><dt>새 평가 기록이 있는 수련생</dt><dd>${comparisons.length}명</dd></div>
<div><dt>평가 대상 평균 변화</dt><dd>${change === null ? '기록 없음' : points(change)}</dd></div>
</dl>
<section id="students" class="roster"><h2>수련생 성장</h2><div class="students">${roster}</div></section>
</main></body></html>`;
}
