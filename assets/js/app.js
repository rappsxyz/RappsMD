(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const root = document.body;
  const savedTheme = localStorage.getItem('rapps-theme');
  if (savedTheme === 'light') root.classList.add('light-theme');
  const themeButton = $('.theme-toggle');
  themeButton?.addEventListener('click', () => {
    root.classList.toggle('light-theme');
    localStorage.setItem('rapps-theme', root.classList.contains('light-theme') ? 'light' : 'dark');
  });
  const menuButton = $('.menu-toggle');
  const nav = $('#mainNav');
  menuButton?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.innerHTML = open ? '<i data-lucide="x"></i>' : '<i data-lucide="menu"></i>';
    window.lucide?.createIcons();
  });
  $$('#mainNav a').forEach(link => link.addEventListener('click', () => {
    nav?.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
    if (menuButton) menuButton.innerHTML = '<i data-lucide="menu"></i>';
    window.lucide?.createIcons();
  }));
  const revealTargets = $$('.section, .project-card, .glass-panel, .tool-mini');
  revealTargets.forEach(el => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }), {threshold: .08});
    revealTargets.forEach(el => observer.observe(el));
  } else revealTargets.forEach(el => el.classList.add('visible'));
  $$('.copy-contact').forEach(button => button.addEventListener('click', async () => {
    const feedback = $('.copy-feedback');
    try { await navigator.clipboard.writeText(button.dataset.copy); if (feedback) feedback.textContent = 'Telegram link copied.'; }
    catch { if (feedback) feedback.textContent = 'Copy tidak didukung browser ini. Gunakan tombol Telegram.'; }
  }));
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
  if (window.lucide) window.lucide.createIcons();
})();