// Úbeda al volante: textures procedurals (canvas). Res: mida base segons la qualitat (256 a la tele antiga).
// Res no es descarrega: tot es pinta en començar (façanes encalades, carreus de pedra daurada, teules, empedrat, cel…).

// generador pseudoaleatori estable (les textures surten iguals cada cop)
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function noise(g, w, h, amt, r, n = 1) {
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * amt * n; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  g.putImageData(img, 0, 0);
}

// Façana: a dalt (meitat superior del canvas) un pis amb balcó; a baix (meitat inferior) la planta baixa amb sòcol.
// El shader de la paret repeteix la meitat de dalt per a cada pis (vegeu wallMaterial).
export function facade(S = 256) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true }), r = rng(7), H = S / 2;
  g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, S, S);
  noise(g, S, S, 18, r);
  // taques suaus de calç
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${200 + r() * 40},${190 + r() * 40},${170 + r() * 30},0.08)`; g.beginPath(); g.arc(r() * S, r() * S, 6 + r() * S * 0.12, 0, 7); g.fill(); }
  const win = (x, y, w, h, balcony, shutterCol) => {
    // marc de pedra
    g.fillStyle = '#d9cdb5'; g.fillRect(x - w * 0.12, y - h * 0.08, w * 1.24, h * 1.12);
    // vidre fosc amb reflex
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#2b3646'); gr.addColorStop(0.55, '#4b5d75'); gr.addColorStop(1, '#1d2430');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = '#e8e2d4'; g.lineWidth = Math.max(1, S / 128); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * 0.4); g.lineTo(x + w, y + h * 0.4); g.stroke();
    // porticons oberts a banda i banda
    g.fillStyle = shutterCol; g.fillRect(x - w * 0.42, y, w * 0.3, h); g.fillRect(x + w * 1.12, y, w * 0.3, h);
    g.strokeStyle = '#0003'; g.lineWidth = 1; for (let k = 1; k < 7; k++) { const yy = y + h * k / 7; g.beginPath(); g.moveTo(x - w * 0.42, yy); g.lineTo(x - w * 0.12, yy); g.moveTo(x + w * 1.12, yy); g.lineTo(x + w * 1.42, yy); g.stroke(); }
    if (balcony) { // balcó de ferro forjat
      g.fillStyle = '#5c5146'; g.fillRect(x - w * 0.2, y + h * 0.98, w * 1.4, h * 0.06);
      g.strokeStyle = '#222'; g.lineWidth = Math.max(1, S / 170);
      g.beginPath(); g.moveTo(x - w * 0.18, y + h * 0.62); g.lineTo(x + w * 1.18, y + h * 0.62); g.stroke();
      for (let k = 0; k <= 9; k++) { const xx = x - w * 0.18 + w * 1.36 * k / 9; g.beginPath(); g.moveTo(xx, y + h * 0.62); g.lineTo(xx, y + h * 0.98); g.stroke(); }
      // test de flors (geranis)
      g.fillStyle = '#b5532f'; g.fillRect(x + w * 0.05, y + h * 0.86, w * 0.22, h * 0.1);
      g.fillStyle = '#2f7d32'; g.beginPath(); g.arc(x + w * 0.16, y + h * 0.84, w * 0.12, 0, 7); g.fill();
      g.fillStyle = '#e03131'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + w * (0.08 + r() * 0.16), y + h * (0.78 + r() * 0.06), w * 0.035, 0, 7); g.fill(); }
    }
  };
  // pis de dalt (y 0..H)
  win(S * 0.36, H * 0.22, S * 0.28, H * 0.56, true, '#2f6b4f');
  // cornisa entre pisos
  g.fillStyle = '#d8ccb3'; g.fillRect(0, H - S * 0.025, S, S * 0.025);
  g.fillStyle = '#0002'; g.fillRect(0, H, S, S * 0.008);
  // planta baixa (y H..S): finestra amb reixa i sòcol
  const y0 = H;
  win(S * 0.38, y0 + H * 0.2, S * 0.24, H * 0.46, false, '#6b4a2f');
  g.strokeStyle = '#1c1c1c'; g.lineWidth = Math.max(1.5, S / 110);
  for (let k = 0; k <= 5; k++) { const xx = S * 0.36 + S * 0.28 * k / 5; g.beginPath(); g.moveTo(xx, y0 + H * 0.17); g.lineTo(xx, y0 + H * 0.7); g.stroke(); }
  g.beginPath(); g.moveTo(S * 0.36, y0 + H * 0.3); g.lineTo(S * 0.64, y0 + H * 0.3); g.moveTo(S * 0.36, y0 + H * 0.58); g.lineTo(S * 0.64, y0 + H * 0.58); g.stroke();
  // sòcol (zócalo) ocre fosc
  const zg = g.createLinearGradient(0, y0 + H * 0.78, 0, S); zg.addColorStop(0, '#a58b6a'); zg.addColorStop(1, '#7c6648');
  g.fillStyle = zg; g.fillRect(0, y0 + H * 0.8, S, H * 0.2);
  g.fillStyle = '#0003'; g.fillRect(0, y0 + H * 0.8, S, S * 0.006);
  noise(g, S, S, 10, r);
  return c;
}

// Pedra daurada d'Úbeda (carreus) amb alguna finestra en arc: per a esglésies i palaus
export function ashlar(S = 256) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true }), r = rng(11);
  g.fillStyle = '#c9a66b'; g.fillRect(0, 0, S, S);
  const rows = 8, bh = S / rows;
  for (let y = 0; y < rows; y++) {
    let x = -(y % 2) * S / 6;
    while (x < S) {
      const bw = S / 4 + (r() - 0.5) * S / 10;
      const t = 0.85 + r() * 0.25;
      g.fillStyle = `rgb(${Math.round(205 * t)},${Math.round(168 * t)},${Math.round(108 * t)})`;
      g.fillRect(x + 1, y * bh + 1, bw - 2, bh - 2);
      x += bw;
    }
  }
  g.strokeStyle = '#8c6d42'; g.lineWidth = Math.max(1, S / 200);
  for (let y = 0; y <= rows; y++) { g.beginPath(); g.moveTo(0, y * bh); g.lineTo(S, y * bh); g.stroke(); }
  // finestra en arc de mig punt
  const wx = S * 0.4, wy = S * 0.25, ww = S * 0.2, wh = S * 0.38;
  g.fillStyle = '#b38f58'; g.beginPath(); g.moveTo(wx - S * 0.03, wy + wh); g.lineTo(wx - S * 0.03, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2 + S * 0.03, Math.PI, 0); g.lineTo(wx + ww + S * 0.03, wy + wh); g.fill();
  g.fillStyle = '#2a2a33'; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill();
  noise(g, S, S, 22, r);
  // pàtina fosca a baix
  const pg = g.createLinearGradient(0, S * 0.75, 0, S); pg.addColorStop(0, '#0000'); pg.addColorStop(1, '#0002'); g.fillStyle = pg; g.fillRect(0, 0, S, S);
  return c;
}

// Teules àrabs (en files)
export function tiles(S = 256) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true }), r = rng(3);
  g.fillStyle = '#7d4b35'; g.fillRect(0, 0, S, S);
  const n = 8, w = S / n, rows = 8, h = S / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) {
    const t = 0.8 + r() * 0.35, ox = (y % 2) * w / 2;
    const gr = g.createLinearGradient(x * w + ox, 0, x * w + ox + w, 0);
    gr.addColorStop(0, `rgb(${Math.round(112 * t)},${Math.round(66 * t)},${Math.round(46 * t)})`);
    gr.addColorStop(0.5, `rgb(${Math.round(176 * t)},${Math.round(108 * t)},${Math.round(76 * t)})`);
    gr.addColorStop(1, `rgb(${Math.round(102 * t)},${Math.round(60 * t)},${Math.round(42 * t)})`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x * w + ox + w / 2, y * h + h * 0.55, w * 0.48, h * 0.62, 0, 0, 7); g.fill();
    if (r() < 0.12) { g.fillStyle = '#5a6b3a55'; g.beginPath(); g.arc(x * w + ox + w / 2, y * h + h * 0.5, w * 0.25, 0, 7); g.fill(); } // molsa
  }
  noise(g, S, S, 16, r);
  return c;
}

// Detall del terra (repetit cada pocs metres): R empedrat, G gra d'asfalt, B lloses
export function groundDetail(S = 256) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true }), r = rng(5);
  const R = cv(S), gr = R.getContext('2d', { willReadFrequently: true });
  gr.fillStyle = '#000'; gr.fillRect(0, 0, S, S);
  // còdols: el·lipses clares amb junts foscos
  const n = 9;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const cx = (x + 0.5 + (r() - 0.5) * 0.3) * S / n, cy = (y + 0.5 + (r() - 0.5) * 0.3) * S / n, rr = S / n * (0.38 + r() * 0.08);
    const v = 150 + r() * 90;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gg = gr.createRadialGradient(cx + dx - rr * 0.3, cy + dy - rr * 0.3, rr * 0.1, cx + dx, cy + dy, rr);
      gg.addColorStop(0, `rgb(${v + 30},0,0)`); gg.addColorStop(1, `rgb(${v - 40},0,0)`);
      gr.fillStyle = gg; gr.beginPath(); gr.ellipse(cx + dx, cy + dy, rr, rr * (0.8 + r() * 0.3), r() * 3, 0, 7); gr.fill();
    }
  }
  const Rd = gr.getImageData(0, 0, S, S).data;
  // lloses
  const B = cv(S), gb = B.getContext('2d', { willReadFrequently: true });
  gb.fillStyle = 'rgb(0,0,200)'; gb.fillRect(0, 0, S, S);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 170 + r() * 70; gb.fillStyle = `rgb(0,0,${v})`; gb.fillRect(x * S / 4 + 2 + (y % 2) * S / 8, y * S / 4 + 2, S / 4 - 4, S / 4 - 4); gb.fillRect(x * S / 4 + 2 + (y % 2) * S / 8 - S, y * S / 4 + 2, S / 4 - 4, S / 4 - 4); }
  const Bd = gb.getImageData(0, 0, S, S).data;
  const img = g.createImageData(S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Rd[i]; d[i + 1] = 128 + (r() - 0.5) * 90 + (r() - 0.5) * 40; d[i + 2] = Bd[i + 2] + (r() - 0.5) * 30; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Núvols (per a la cúpula del cel): alfa a partir de soroll fractal suau
export function clouds(S = 512) {
  const c = cv(S, S / 2), g = c.getContext('2d', { willReadFrequently: true }), r = rng(21);
  g.clearRect(0, 0, S, S / 2);
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = S * 0.08 + r() * S * 0.32, rr = S * (0.02 + r() * 0.06);
    for (let k = 0; k < 6; k++) {
      const xx = x + (r() - 0.5) * rr * 3, yy = y + (r() - 0.5) * rr * 0.8, r2 = rr * (0.6 + r() * 0.7);
      for (const dx of [0, -S, S]) {
        const gg = g.createRadialGradient(xx + dx, yy, 0, xx + dx, yy, r2);
        gg.addColorStop(0, 'rgba(255,255,255,0.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gg; g.beginPath(); g.arc(xx + dx, yy, r2, 0, 7); g.fill();
      }
    }
  }
  return c;
}

// Serralada de l'horitzó (Sierra Mágina al sud-est, la de Cazorla a l'est i la vall del Guadalquivir amb oliveres)
export function mountains(S = 1024) {
  const c = cv(S, S / 4), g = c.getContext('2d', { willReadFrequently: true }), r = rng(31), H = S / 4;
  const ridge = (base, amp, col, seed, rough) => {
    const rr = rng(seed);
    const ph = [rr() * 6, rr() * 6, rr() * 6, rr() * 6];
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= S; x += 2) {
      const t = x / S * Math.PI * 2;
      // Sierra Mágina (cap al sud, ~ angle 0.5 del panorama) més alta
      const big = Math.exp(-Math.pow((x / S - 0.5) * 5, 2)) * 0.9 + Math.exp(-Math.pow((x / S - 0.28) * 6, 2)) * 0.55;
      const y = base - amp * (0.35 + big + 0.18 * Math.sin(t * 3 + ph[0]) + 0.1 * Math.sin(t * 7 + ph[1]) + rough * 0.05 * Math.sin(t * 23 + ph[2]) + rough * 0.03 * Math.sin(t * 51 + ph[3]));
      g.lineTo(x, y);
    }
    g.lineTo(S, H); g.closePath(); g.fill();
  };
  ridge(H * 0.92, H * 0.55, '#8d93a8', 1, 1);
  ridge(H * 0.95, H * 0.32, '#77806f', 2, 1.5);
  // oliverars a la plana: fileres de punts
  g.fillStyle = '#5d6b3b'; g.fillRect(0, H * 0.9, S, H * 0.1);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,55,25,${0.4 + r() * 0.4})`; g.fillRect(r() * S, H * (0.88 + r() * 0.12), 2, 1.5); }
  return c;
}

// Ombra suau (taca) per sota del cotxe i de la gent
export function blob(S = 64) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true });
  const gg = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S / 2);
  gg.addColorStop(0, 'rgba(0,0,0,0.75)'); gg.addColorStop(0.6, 'rgba(0,0,0,0.4)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gg; g.fillRect(0, 0, S, S);
  return c;
}
// Feix de llum (balisa de missió): degradat vertical
export function beam(S = 64) {
  const c = cv(8, S), g = c.getContext('2d', { willReadFrequently: true });
  const gg = g.createLinearGradient(0, S, 0, 0); gg.addColorStop(0, 'rgba(255,255,255,0.9)'); gg.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gg; g.fillRect(0, 0, 8, S);
  return c;
}
// Partícula de fum/pols
export function puff(S = 64) {
  const c = cv(S), g = c.getContext('2d', { willReadFrequently: true });
  const gg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gg.addColorStop(0, 'rgba(255,255,255,0.8)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gg; g.fillRect(0, 0, S, S);
  return c;
}
// Rètol de text (per als noms dels llocs i dels pilots)
export function label(text, { bg = '#0d1230e0', fg = '#fff', border = '#f5c451', size = 44 } = {}) {
  const c = cv(8, 8), g = c.getContext('2d', { willReadFrequently: true });
  g.font = `700 ${size}px Fredoka, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + size, h = Math.ceil(size * 1.6);
  c.width = w; c.height = h;
  g.font = `700 ${size}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = bg; g.strokeStyle = border; g.lineWidth = size * 0.12;
  const rr = h / 2; g.beginPath(); g.moveTo(rr, 2); g.lineTo(w - rr, 2); g.arc(w - rr, h / 2, rr - 2, -Math.PI / 2, Math.PI / 2); g.lineTo(rr, h - 2); g.arc(rr, h / 2, rr - 2, Math.PI / 2, -Math.PI / 2); g.fill(); g.stroke();
  g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + size * 0.05);
  return c;
}
