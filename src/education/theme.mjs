const button = document.querySelector('[data-theme-toggle]');
if (button) {
  const root = document.documentElement;
  const key = 'pilsal.appearance';
  const preference = matchMedia('(prefers-color-scheme: dark)');
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch {}
  const current = () => root.dataset.theme ?? (preference.matches ? 'dark' : 'light');
  const render = () => { button.textContent = current() === 'dark' ? '라이트 모드' : '다크 모드'; };
  button.addEventListener('click', () => {
    root.dataset.theme = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(key,root.dataset.theme); } catch {}
    render();
  });
  preference.addEventListener('change',render);
  render();
  button.hidden = false;
}
