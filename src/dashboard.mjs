const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

export function dashboard(students) {
  const comparisons = students.filter(({ report }) => report.metrics.observations > 0);
  const change = comparisons.length
    ? Math.round(comparisons.reduce((sum, { report }) => sum + report.metrics.change, 0) / comparisons.length)
    : null;
  const average = comparisons.length ? Math.round(comparisons.reduce((sum,{report}) => sum + report.metrics.after.percent,0) / comparisons.length) : null;
  const points = value => `${value > 0 ? '+' : ''}${value}%p`;
  const roster = students.map(({ name, slug, report }) => {
    const { before, after, observations } = report.metrics;
    return `<article class="student">
      <div class="person"><span class="monogram" aria-hidden="true">${escapeHtml(name.slice(-1))}</span><div><h3>${escapeHtml(name)}</h3><p class="muted">${observations ? `새 평가 기록 ${observations}건` : '새 평가 기록 없음'}</p></div></div>
      <div class="comparison"><div class="bars"><meter min="0" max="100" value="${before.percent}" aria-label="${escapeHtml(name)} 이전 기술 숙련도"></meter><meter min="0" max="100" value="${after.percent}" aria-label="${escapeHtml(name)} 현재 기술 숙련도"></meter></div><div class="percent"><span>${before.percent}%</span><strong>${after.percent}%</strong></div></div>
      <a class="report-link" href="./reports/${slug}/">성장 결과지 <span aria-hidden="true">↗︎</span><span class="sr-only"> · ${escapeHtml(name)}</span></a>
      <details><summary>교육 목표와 평가 기록</summary><div><h4>다음 교육 목표</h4><p>${escapeHtml(report.goals[0]?.text ?? '등록된 목표가 없습니다.')}</p><h4>관찰 기록</h4><p>${escapeHtml(report.observations[0]?.text ?? '공유 가능한 관찰 기록이 없습니다.')}</p></div></details>
    </article>`;
  }).join('');

  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PILSAL NEXT OS</title><link rel="stylesheet" href="./education/design.css?v=performance1"><link rel="stylesheet" href="./education/dashboard.css?v=performance1"><script type="module" src="./education/theme.mjs"></script><script type="module" src="./education/dashboard-today.mjs?v=context2"></script></head>
<body class="app-shell">
<aside class="rail"><a class="wordmark" href="./"><span class="wordmark-mark" aria-hidden="true">P</span><span>PILSAL<small>NEXT OS</small></span></a>
<nav aria-label="주 메뉴">
<a href="./education/command.html">업무 명령</a>
<a href="#overview" aria-current="page"><img alt="" src="./education/lucide/chart-no-axes-combined.svg">교육 현황</a>
<a href="./education/"><img alt="" src="./education/lucide/clipboard-check.svg">교육 관리</a>
<a href="#students"><img alt="" src="./education/lucide/user-round.svg">수련생 성장</a>
<a href="./education/#schedule"><img alt="" src="./education/lucide/archive.svg">수련 일정</a>
</nav><div class="rail-footer"><small>PILSAL HAPKIDO</small><button class="theme" type="button" data-theme-toggle hidden>다크 모드</button></div></aside>
<main class="content" id="overview">
<div class="topline"><span class="kicker">PILSAL PERFORMANCE</span><span class="environment">공개 검증 · 가상 데이터</span></div>
<header class="performance-hero">
<div><p class="kicker">교육 현황</p><h1>교육 대시보드</h1><p>일정과 평가를 저장하고 수련생별 성장 기록을 확인하세요.</p><a class="action" href="./education/command.html">업무 명령 시작 <span aria-hidden="true">↗︎</span></a></div>
<div class="hero-stat"><strong>${average === null ? '—' : average + '%'}</strong><span>평가 대상의 현재 평균 숙련도</span></div>
</header>
<dl class="overview-stats">
<div><dt>가상 수련생</dt><dd>${students.length}명</dd></div>
<div><dt>새 평가 기록이 있는 수련생</dt><dd>${comparisons.length}명</dd></div>
<div><dt>평가 대상 평균 변화</dt><dd>${change === null ? '기록 없음' : points(change)}</dd></div>
</dl>
<div class="dashboard-grid">
<section id="students" class="panel roster"><header><div><h2>수련생 성장</h2><p class="muted">이전 평가와 현재 평가의 기술 숙련도</p></div><div class="legend"><span>이전</span><span>현재</span></div></header>${roster}</section>
<div class="context-stack"><aside class="panel today"><div><h2>오늘 일정</h2><time id="today-date"></time></div><ul id="today-schedule"><li>이 기기에 등록된 오늘 일정이 없습니다.</li></ul><a href="./education/#schedule">일정 열기 <span aria-hidden="true">↗︎</span></a></aside><aside class="panel workflow" aria-label="빠른 실행"><h2>빠른 실행</h2>
<a href="./education/#student-form"><span><strong>수련생 등록</strong><small>가상 수련생 정보 입력</small></span><span aria-hidden="true">↗︎</span></a>
<a href="./education/#evaluation"><span><strong>기술 평가</strong><small>수련생 선택 후 평가 입력</small></span><span aria-hidden="true">↗︎</span></a>
<a href="./education/#schedule"><span><strong>수련 일정</strong><small>훈련·평가·목표 기한 보기</small></span><span aria-hidden="true">↗︎</span></a>
<a href="./reports/demo/"><span><strong>성장 결과지</strong><small>가상 수련생 A 결과지</small></span><span aria-hidden="true">↗︎</span></a>
</aside></div></div></main></body></html>`;
}
