// Emojis en imatge (Twemoji, CC-BY 4.0) per a les teles i mòbils que no saben dibuixar els emojis nous
// (a les Smart TV antigues surten com a quadradets). Només s'activa si cal, o amb ?emoji=img / localStorage.emojiImg='1'.
(function () {
  const q = new URLSearchParams(location.search).get('emoji');
  if (q === 'img') localStorage.emojiImg = '1';
  if (q === 'native') localStorage.emojiImg = '0';
  // prova: un emoji del 2020 (🫒) i un del 2018 (🦢) es dibuixen en color i diferents d'un caràcter inexistent?
  function supports(e) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d'); x.textBaseline = 'top'; x.font = '20px sans-serif';
      x.fillText(e, 0, 0);
      const d = x.getImageData(0, 0, 24, 24).data;
      let col = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && (Math.abs(d[i] - d[i + 1]) > 30 || Math.abs(d[i + 1] - d[i + 2]) > 30)) col++;
      return col > 8; // els emojis de veritat tenen color; el "tofu" és gris o negre
    } catch { return true; }
  }
  // iPhone/iPad/Mac i mòbils moderns ja dibuixen els emojis: només s'activa sola a les teles o navegadors vells
  const apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  const need = localStorage.emojiImg === '1' || (localStorage.emojiImg !== '0' && !apple && !(supports('\u{1FAD2}') && supports('\u{1F9A2}')));
  if (!need) return;
  document.documentElement.classList.add('emoji-img');
  const st = document.createElement('style');
  st.textContent = 'img.emoji{height:1em;width:1em;margin:0 .05em 0 .1em;vertical-align:-.12em;display:inline-block}';
  document.head.appendChild(st);
  const s = document.createElement('script');
  s.src = '/vendor/twemoji.min.js';
  s.onload = () => {
    const opts = { base: '/', folder: 'emoji', ext: '.svg' };
    const run = (n) => { try { window.twemoji.parse(n, opts); } catch {} };
    run(document.body);
    // contingut nou: s'analitza en bloc com a molt cada 120 ms (barat per a teles lentes)
    let pending = new Set(), t = 0;
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) pending.add(n.nodeType === 3 ? n.parentNode : n);
      if (!t) t = setTimeout(() => { t = 0; const list = [...pending]; pending = new Set(); for (const n of list) if (n && n.isConnected) run(n); }, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: false });
  };
  document.head.appendChild(s);
})();
