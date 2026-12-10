// Kesir Karşılaştırma — Dijital Atölye örnek oyunu.
// Tek bağımlılık isteğe bağlı platform SDK'sıdır (window.DijitalAtolye); yoksa oyun yine çalışır.
(() => {
  'use strict';

  const SORU_SAYISI = 10;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const el = (id) => document.getElementById(id);
  const ekranlar = { baslangic: el('ekran-baslangic'), soru: el('ekran-soru'), son: el('ekran-son') };
  const kartlar = Array.from(document.querySelectorAll('.kart'));
  const geriBildirim = el('geri-bildirim');

  let soruNo = 0;
  let dogruSayisi = 0;
  let baslangicZamani = 0;
  let soru = null;

  el('soru-toplam').textContent = String(SORU_SAYISI);

  // --- Platform bildirimleri (SDK yoksa sessizce atlanır) ---
  const platform = window.DijitalAtolye;
  const puanYuzde = () => Math.round((dogruSayisi / SORU_SAYISI) * 100);
  const ilerlemeBildir = () => platform && platform.progress({ score: puanYuzde() });
  const bitisBildir = () => platform && platform.complete({
    score: puanYuzde(),
    durationSeconds: Math.round((Date.now() - baslangicZamani) / 1000),
  });

  // --- Soru üretimi ---
  const rastgele = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  function rastgeleKesir() {
    const payda = rastgele(2, 8);
    return { pay: rastgele(1, payda - 1), payda };
  }

  function yeniSoru() {
    let sol;
    let sag;
    do {
      sol = rastgeleKesir();
      sag = rastgeleKesir();
    } while (sol.pay * sag.payda === sag.pay * sol.payda); // eşit kesirleri sorma
    return { sol, sag, buyuk: sol.pay / sol.payda > sag.pay / sag.payda ? 'sol' : 'sag' };
  }

  // --- Çizim: kesri boyalı dilimli bir pasta olarak göster ---
  function pasta(kesir) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const r = 46;
    for (let i = 0; i < kesir.payda; i += 1) {
      const a1 = (i / kesir.payda) * 2 * Math.PI - Math.PI / 2;
      const a2 = ((i + 1) / kesir.payda) * 2 * Math.PI - Math.PI / 2;
      const x1 = 50 + r * Math.cos(a1);
      const y1 = 50 + r * Math.sin(a1);
      const x2 = 50 + r * Math.cos(a2);
      const y2 = 50 + r * Math.sin(a2);
      const buyukYay = a2 - a1 > Math.PI ? 1 : 0;
      const dilim = document.createElementNS(SVG_NS, 'path');
      dilim.setAttribute('d', `M50 50 L${x1} ${y1} A${r} ${r} 0 ${buyukYay} 1 ${x2} ${y2} Z`);
      dilim.setAttribute('fill', i < kesir.pay ? '#2f5bea' : '#e3e9fb');
      dilim.setAttribute('stroke', '#ffffff');
      dilim.setAttribute('stroke-width', '2');
      svg.appendChild(dilim);
    }
    return svg;
  }

  function kesirYazisi(kesir) {
    const kutu = document.createElement('span');
    kutu.className = 'kesir';
    const pay = document.createElement('span');
    pay.textContent = String(kesir.pay);
    const cizgi = document.createElement('span');
    cizgi.className = 'cizgi';
    const payda = document.createElement('span');
    payda.textContent = String(kesir.payda);
    kutu.append(pay, cizgi, payda);
    return kutu;
  }

  // --- Akış ---
  function goster(ad) {
    Object.entries(ekranlar).forEach(([anahtar, ekran]) => { ekran.hidden = anahtar !== ad; });
  }

  function soruyuGoster() {
    soru = yeniSoru();
    el('soru-no').textContent = String(soruNo + 1);
    geriBildirim.textContent = '';
    geriBildirim.className = 'geri-bildirim';
    kartlar.forEach((kart) => {
      const kesir = soru[kart.dataset.taraf];
      kart.replaceChildren(pasta(kesir), kesirYazisi(kesir));
      kart.setAttribute('aria-label', `${kesir.pay} bölü ${kesir.payda}`);
      kart.className = 'kart';
      kart.disabled = false;
    });
  }

  function sesCal(id) {
    const ses = el(id);
    ses.currentTime = 0;
    ses.play().catch(() => { /* tarayıcı otomatik oynatmayı engellediyse sessiz devam et */ });
  }

  function cevapla(taraf) {
    const dogru = taraf === soru.buyuk;
    if (dogru) dogruSayisi += 1;
    el('puan').textContent = String(dogruSayisi * 10);

    kartlar.forEach((kart) => {
      kart.disabled = true;
      if (kart.dataset.taraf === soru.buyuk) kart.classList.add('dogru');
      else if (kart.dataset.taraf === taraf) kart.classList.add('yanlis');
    });
    geriBildirim.textContent = dogru ? 'Doğru! 🎉' : 'Olmadı, yeşil olan daha büyük.';
    geriBildirim.classList.add(dogru ? 'dogru' : 'yanlis');
    sesCal(dogru ? 'ses-dogru' : 'ses-yanlis');
    ilerlemeBildir();

    soruNo += 1;
    setTimeout(() => {
      if (soruNo < SORU_SAYISI) {
        soruyuGoster();
      } else {
        el('dogru-sayisi').textContent = String(dogruSayisi);
        goster('son');
        bitisBildir();
      }
    }, 1200);
  }

  function basla() {
    soruNo = 0;
    dogruSayisi = 0;
    baslangicZamani = Date.now();
    el('puan').textContent = '0';
    goster('soru');
    soruyuGoster();
  }

  kartlar.forEach((kart) => kart.addEventListener('click', () => cevapla(kart.dataset.taraf)));
  el('basla').addEventListener('click', basla);
  el('tekrar').addEventListener('click', basla);
})();
