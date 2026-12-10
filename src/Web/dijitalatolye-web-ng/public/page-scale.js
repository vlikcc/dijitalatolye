// Tasarım 1755 px genişliğe göre çizilmiştir; daha dar pencerelerde sayfa orantılı küçültülür
// (frontend prototipindeki index.html betiğiyle aynı). CSP script-src 'self' için harici dosya.
(function () {
  function fitPage() {
    var w = window.innerWidth;
    var scale = w < 1755 ? (w / 1755) : 1;
    document.documentElement.style.setProperty('--page-scale', scale);
  }
  fitPage();
  window.addEventListener('resize', fitPage);
})();
