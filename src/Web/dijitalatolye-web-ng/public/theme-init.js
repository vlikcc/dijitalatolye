// Tasarım sistemi (src/atolye.css) yalnızca açık temaya sahiptir; eski tema token'ları da açık değerde tutulur.
// index.html'de satır içi değil harici dosya: CSP script-src 'self' ('unsafe-inline' yok).
(function () {
  document.documentElement.setAttribute('data-theme', 'light');
  try { localStorage.removeItem('da-theme'); } catch (e) { /* yoksay */ }
})();
