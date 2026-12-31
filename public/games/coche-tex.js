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

// Façanes: atles vertical de 4 variants (cada bloc de S×S: a dalt un pis, a baix la planta baixa).
// El shader de la paret tria la variant (vegeu wallMaterial a coche-city.js) i repeteix el pis per a cada planta.
//   0 · encalada, porticons verds, balcó de ferro i sòcol ocre
//   1 · encalada, reixes, finestres de fusta fosca i sòcol d'almagra (el vermell típic d'Andalusia)
//   2 · pintada d'ocre/albero amb marcs blancs, porticons marrons i balcó
//   3 · palau renaixentista de pedra daurada (carreus, finestres amb frontó, cornisa)
//   4 · església: carreus, finestral alt en arc a dalt i portada amb arc i fornícula a baix (pis de 6,6 m)
//   5 · casa encalada amb botiga a la planta baixa (aparador i tendal)
export const FACADE_VARIANTS = 8; // espais a l'atles (potència de 2 per a les teles WebGL1); se n'usen 7 (6: soportal)
export function facade(S = 256) {
  const c = cv(S, S * FACADE_VARIANTS), g = c.getContext('2d', { willReadFrequently: true }), r = rng(7), H = S / 2;
  const lw = (k) => Math.max(1, S / k);
  const glass = (x, y, w, h) => { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#2b3646'); gr.addColorStop(0.55, '#4b5d75'); gr.addColorStop(1, '#1d2430'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  const mullion = (x, y, w, h, col = '#e8e2d4') => { g.strokeStyle = col; g.lineWidth = lw(128); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * 0.4); g.lineTo(x + w, y + h * 0.4); g.stroke(); };
  const shutters = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x - w * 0.42, y, w * 0.3, h); g.fillRect(x + w * 1.12, y, w * 0.3, h); g.strokeStyle = '#0003'; g.lineWidth = 1; for (let k = 1; k < 7; k++) { const yy = y + h * k / 7; g.beginPath(); g.moveTo(x - w * 0.42, yy); g.lineTo(x - w * 0.12, yy); g.moveTo(x + w * 1.12, yy); g.lineTo(x + w * 1.42, yy); g.stroke(); } };
  const balcony = (x, y, w, h, flowers = true) => {
    g.fillStyle = '#5c5146'; g.fillRect(x - w * 0.2, y + h * 0.98, w * 1.4, h * 0.06);
    g.strokeStyle = '#222'; g.lineWidth = lw(170);
    g.beginPath(); g.moveTo(x - w * 0.18, y + h * 0.62); g.lineTo(x + w * 1.18, y + h * 0.62); g.stroke();
    for (let k = 0; k <= 9; k++) { const xx = x - w * 0.18 + w * 1.36 * k / 9; g.beginPath(); g.moveTo(xx, y + h * 0.62); g.lineTo(xx, y + h * 0.98); g.stroke(); }
    if (flowers) { g.fillStyle = '#b5532f'; g.fillRect(x + w * 0.05, y + h * 0.86, w * 0.22, h * 0.1); g.fillStyle = '#2f7d32'; g.beginPath(); g.arc(x + w * 0.16, y + h * 0.84, w * 0.12, 0, 7); g.fill(); g.fillStyle = '#e03131'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + w * (0.08 + r() * 0.16), y + h * (0.78 + r() * 0.06), w * 0.035, 0, 7); g.fill(); } }
  };
  const grille = (x, y, w, h) => { g.strokeStyle = '#1c1c1c'; g.lineWidth = Math.max(1.5, S / 110); for (let k = 0; k <= 5; k++) { const xx = x + w * k / 5; g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); } g.beginPath(); g.moveTo(x, y + h * 0.25); g.lineTo(x + w, y + h * 0.25); g.moveTo(x, y + h * 0.75); g.lineTo(x + w, y + h * 0.75); g.stroke(); };
  const lime = (y0, base, n = 40) => { g.fillStyle = base; g.fillRect(0, y0, S, S); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${190 + r() * 40},${180 + r() * 40},${160 + r() * 30},0.08)`; g.beginPath(); g.arc(r() * S, y0 + r() * S, 6 + r() * S * 0.12, 0, 7); g.fill(); } };
  const zocalo = (y0, top, bot) => { const zg = g.createLinearGradient(0, y0 + H * 0.78, 0, y0 + S); zg.addColorStop(0, top); zg.addColorStop(1, bot); g.fillStyle = zg; g.fillRect(0, y0 + H * 0.8, S, H * 0.2); g.fillStyle = '#0003'; g.fillRect(0, y0 + H * 0.8, S, S * 0.006); };
  const cornice = (y0, col) => { g.fillStyle = col; g.fillRect(0, y0 + H - S * 0.025, S, S * 0.025); g.fillStyle = '#0002'; g.fillRect(0, y0 + H, S, S * 0.008); };
  const door = (y0, x, w, col, arch) => { const y = y0 + H * 0.18, h = H * 0.82; g.fillStyle = '#d9cdb5'; g.fillRect(x - w * 0.1, y - h * 0.05, w * 1.2, h * 1.05); g.fillStyle = col; if (arch) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill(); } else g.fillRect(x, y, w, h); g.strokeStyle = '#0005'; g.lineWidth = lw(150); for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + w * k / 4, y + (arch ? w * 0.4 : 0)); g.lineTo(x + w * k / 4, y + h); g.stroke(); } g.fillStyle = '#c9a227'; g.beginPath(); g.arc(x + w * 0.8, y + h * 0.55, S * 0.008, 0, 7); g.fill(); };
  // ---- 0: encalada clàssica ----
  { const y0 = 0; lime(y0, '#f4f0e6');
    const fr = (x, y, w, h) => { g.fillStyle = '#d9cdb5'; g.fillRect(x - w * 0.12, y - h * 0.08, w * 1.24, h * 1.12); glass(x, y, w, h); mullion(x, y, w, h); };
    fr(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56); shutters(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56, '#2f6b4f'); balcony(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56);
    cornice(y0, '#d8ccb3');
    fr(S * 0.38, y0 + H * 1.2, S * 0.24, H * 0.46); shutters(S * 0.38, y0 + H * 1.2, S * 0.24, H * 0.46, '#6b4a2f'); grille(S * 0.36, y0 + H * 1.17, S * 0.28, H * 0.53);
    zocalo(y0 + H, '#a58b6a', '#7c6648'); }
  // ---- 1: encalada amb reixes i sòcol d'almagra ----
  { const y0 = S; lime(y0, '#f7f4ec', 30);
    const wx = S * 0.38, ww = S * 0.24;
    g.fillStyle = '#4a3020'; g.fillRect(wx - S * 0.02, y0 + H * 0.2, ww + S * 0.04, H * 0.6); glass(wx, y0 + H * 0.23, ww, H * 0.54); mullion(wx, y0 + H * 0.23, ww, H * 0.54, '#4a3020');
    // cierro (reixa sortint) al pis
    g.fillStyle = '#2a2a2a'; g.fillRect(wx - S * 0.05, y0 + H * 0.16, ww + S * 0.1, S * 0.012); g.fillRect(wx - S * 0.05, y0 + H * 0.8, ww + S * 0.1, S * 0.016); grille(wx - S * 0.04, y0 + H * 0.18, ww + S * 0.08, H * 0.62);
    g.fillStyle = '#e8e3d6'; g.fillRect(0, y0 + H - S * 0.02, S, S * 0.02);
    // planta baixa: porta de fusta amb arc
    door(y0 + H, S * 0.37, S * 0.26, '#5a3a22', true);
    zocalo(y0 + H, '#9c3d2b', '#7a2c1f'); }
  // ---- 2: ocre (albero) amb marcs blancs ----
  { const y0 = S * 2; lime(y0, '#e8c98f', 30);
    const fr = (x, y, w, h) => { g.fillStyle = '#f6f1e6'; g.fillRect(x - w * 0.16, y - h * 0.1, w * 1.32, h * 1.16); glass(x, y, w, h); mullion(x, y, w, h); };
    fr(S * 0.37, y0 + H * 0.2, S * 0.26, H * 0.58); shutters(S * 0.37, y0 + H * 0.2, S * 0.26, H * 0.58, '#7a4a2a'); balcony(S * 0.37, y0 + H * 0.2, S * 0.26, H * 0.58, r() < 2);
    cornice(y0, '#f6f1e6');
    fr(S * 0.38, y0 + H * 1.2, S * 0.24, H * 0.46); grille(S * 0.36, y0 + H * 1.17, S * 0.28, H * 0.53);
    zocalo(y0 + H, '#f2ede2', '#d8d0bf'); }
  // ---- 3: palau de pedra daurada ----
  { const y0 = S * 3; g.fillStyle = '#c9a66b'; g.fillRect(0, y0, S, S);
    const rows = 8, bh = S / rows;
    for (let y = 0; y < rows; y++) { let x = -(y % 2) * S / 6; while (x < S) { const bw = S / 3.2 + (r() - 0.5) * S / 10, t = 0.86 + r() * 0.22; g.fillStyle = `rgb(${Math.round(208 * t)},${Math.round(172 * t)},${Math.round(112 * t)})`; g.fillRect(x + 1, y0 + y * bh + 1, bw - 2, bh - 2); x += bw; } }
    const fr = (x, y, w, h, ped) => { g.fillStyle = '#b8935a'; g.fillRect(x - w * 0.2, y - h * 0.1, w * 1.4, h * 1.18); if (ped) { g.beginPath(); g.moveTo(x - w * 0.3, y - h * 0.1); g.lineTo(x + w / 2, y - h * 0.34); g.lineTo(x + w * 1.3, y - h * 0.1); g.closePath(); g.fill(); } glass(x, y, w, h); mullion(x, y, w, h, '#b8935a'); };
    fr(S * 0.38, y0 + H * 0.32, S * 0.24, H * 0.5, true); balcony(S * 0.38, y0 + H * 0.32, S * 0.24, H * 0.5, false);
    // pilastres i cornisa
    g.fillStyle = '#d9b97f'; g.fillRect(0, y0, S * 0.06, S); g.fillRect(S * 0.94, y0, S * 0.06, S);
    g.fillStyle = '#e0c48d'; g.fillRect(0, y0 + H - S * 0.035, S, S * 0.035); g.fillStyle = '#0003'; g.fillRect(0, y0 + H, S, S * 0.01);
    fr(S * 0.39, y0 + H * 1.25, S * 0.22, H * 0.4, false); grille(S * 0.37, y0 + H * 1.22, S * 0.26, H * 0.47);
    const pg = g.createLinearGradient(0, y0 + S * 0.8, 0, y0 + S); pg.addColorStop(0, '#0000'); pg.addColorStop(1, '#0003'); g.fillStyle = pg; g.fillRect(0, y0 + S * 0.8, S, S * 0.2); }
  // ---- 4: església (cada "pis" fa 6,6 m) ----
  { const y0 = S * 4; const rows = 10, bh = S / rows;
    g.fillStyle = '#c29a5c'; g.fillRect(0, y0, S, S);
    for (let y = 0; y < rows; y++) { let x = -(y % 2) * S / 8; while (x < S) { const bw = S / 4 + (r() - 0.5) * S / 12, t = 0.85 + r() * 0.24; g.fillStyle = `rgb(${Math.round(206 * t)},${Math.round(166 * t)},${Math.round(104 * t)})`; g.fillRect(x + 1, y0 + y * bh + 1, bw - 2, bh - 2); x += bw; } }
    const arch = (x, y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill(); };
    // a dalt: finestral alt amb dovelles
    arch(S * 0.36, y0 + H * 0.12, S * 0.28, H * 0.78, '#a7804a'); arch(S * 0.4, y0 + H * 0.18, S * 0.2, H * 0.7, '#2a2a33');
    g.strokeStyle = '#a7804a'; g.lineWidth = lw(90); g.beginPath(); g.moveTo(S * 0.5, y0 + H * 0.3); g.lineTo(S * 0.5, y0 + H * 0.88); g.stroke();
    g.fillStyle = '#d9b77c'; g.fillRect(0, y0 + H - S * 0.03, S, S * 0.03); // imposta
    // a baix: arc cec amb fornícula (no totes les parets tenen porta, però dona relleu)
    arch(S * 0.3, y0 + H * 1.1, S * 0.4, H * 0.9, '#a7804a'); arch(S * 0.35, y0 + H * 1.18, S * 0.3, H * 0.82, '#8f6c3c');
    arch(S * 0.44, y0 + H * 1.28, S * 0.12, H * 0.3, '#5a4630');
    g.fillStyle = '#0003'; g.fillRect(0, y0 + S * 0.92, S, S * 0.08); }
  // ---- 5: encalada amb botiga ----
  { const y0 = S * 5; lime(y0, '#f5f1e8', 30);
    const fr = (x, y, w, h) => { g.fillStyle = '#d9cdb5'; g.fillRect(x - w * 0.12, y - h * 0.08, w * 1.24, h * 1.12); glass(x, y, w, h); mullion(x, y, w, h); };
    fr(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56); shutters(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56, '#7d2a22'); balcony(S * 0.36, y0 + H * 0.22, S * 0.28, H * 0.56);
    cornice(y0, '#e2d8c4');
    // aparador i tendal de ratlles
    g.fillStyle = '#3d3a36'; g.fillRect(S * 0.12, y0 + H * 1.28, S * 0.76, H * 0.58); glass(S * 0.15, y0 + H * 1.32, S * 0.7, H * 0.5);
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f1ede4' : (r() < 0.5 ? '#2f6b4f' : '#b03a2e'); g.fillRect(S * 0.08 + k * S * 0.105, y0 + H * 1.1, S * 0.105, H * 0.16); }
    g.fillStyle = '#0003'; g.fillRect(S * 0.08, y0 + H * 1.26, S * 0.84, S * 0.012);
    zocalo(y0 + H, '#8d8677', '#6d675b'); }
  // ---- 6: casa amb soportal (Plaza de Andalucía, Corredera): pis encalat amb balcó i, a baix, la galeria fosca ----
  { const y0 = S * 6; lime(y0, '#f3eee2', 30);
    const fr = (x, y, w, h) => { g.fillStyle = '#cdb68a'; g.fillRect(x - w * 0.14, y - h * 0.09, w * 1.28, h * 1.14); glass(x, y, w, h); mullion(x, y, w, h); };
    fr(S * 0.36, y0 + H * 0.2, S * 0.28, H * 0.58); balcony(S * 0.36, y0 + H * 0.2, S * 0.28, H * 0.58);
    cornice(y0, '#d9c9a6');
    // galeria: llinda de pedra, interior en ombra amb un aparador i el pilar de pedra a les vores
    const ag = g.createLinearGradient(0, y0 + H * 1.1, 0, y0 + S); ag.addColorStop(0, '#2a2520'); ag.addColorStop(1, '#4a4238'); g.fillStyle = ag; g.fillRect(0, y0 + H, S, H);
    g.fillStyle = '#5c5246'; g.fillRect(S * 0.24, y0 + H * 1.3, S * 0.52, H * 0.6); glass(S * 0.27, y0 + H * 1.34, S * 0.46, H * 0.5); g.fillStyle = '#ffe3a0aa'; g.fillRect(S * 0.27, y0 + H * 1.34, S * 0.46, H * 0.05);
    g.fillStyle = '#d6c39b'; g.fillRect(0, y0 + H, S, H * 0.14); g.fillStyle = '#0004'; g.fillRect(0, y0 + H * 1.14, S, S * 0.01);
    for (const x of [0, S * 0.88]) { g.fillStyle = '#cbb68c'; g.fillRect(x, y0 + H * 1.12, S * 0.12, H * 0.88); g.fillStyle = '#0002'; for (let k = 1; k < 5; k++) g.fillRect(x, y0 + H * (1.12 + 0.17 * k), S * 0.12, S * 0.006); } }
  // ---- 7: edifici renaixentista auster (Hospital de Santiago): carreus, finestres petites i escasses (crugia de 9 m, pis de 6,6 m) ----
  { const y0 = S * 7; g.fillStyle = '#c9a66b'; g.fillRect(0, y0, S, S);
    const rows = 14, bh = S / rows;
    for (let y = 0; y < rows; y++) { let x = -(y % 2) * S / 10; while (x < S) { const bw = S / 5.5 + (r() - 0.5) * S / 14, t = 0.87 + r() * 0.2; g.fillStyle = `rgb(${Math.round(210 * t)},${Math.round(176 * t)},${Math.round(118 * t)})`; g.fillRect(x + 1, y0 + y * bh + 1, bw - 2, bh - 2); x += bw; } }
    const win = (x, y, w, h) => { g.fillStyle = '#b8935a'; g.fillRect(x - w * 0.18, y - h * 0.12, w * 1.36, h * 1.24); glass(x, y, w, h); grille(x, y, w, h); };
    win(S * 0.43, y0 + H * 0.3, S * 0.14, H * 0.34);
    g.fillStyle = '#e0c48d'; g.fillRect(0, y0 + H - S * 0.02, S, S * 0.02);
    win(S * 0.44, y0 + H * 1.25, S * 0.12, H * 0.26);
    const pg = g.createLinearGradient(0, y0 + S * 0.85, 0, y0 + S); pg.addColorStop(0, '#0000'); pg.addColorStop(1, '#0003'); g.fillStyle = pg; g.fillRect(0, y0 + S * 0.85, S, S * 0.15); }
  noise(g, S, S * 8, 14, r);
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
  // a dalt (S/4) les serralades; a baix (S/4) la vall d'oliverars que es veu des dels miradors, en perspectiva
  const c = cv(S, S / 2), g = c.getContext('2d', { willReadFrequently: true }), r = rng(31), H = S / 4;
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
  const vg = g.createLinearGradient(0, H, 0, 2 * H); vg.addColorStop(0, '#8e9468'); vg.addColorStop(0.35, '#7c8152'); vg.addColorStop(1, '#8a7a55'); g.fillStyle = vg; g.fillRect(0, H, S, H);
  for (let k = 1; k < 34; k++) { // fileres d'oliveres: més juntes i petites com més lluny (a dalt)
    const t = k / 34, y = H + H * t * t, rr = 0.6 + t * t * S / 300, step = rr * 3.4;
    for (let x = (k % 2) * step / 2; x < S; x += step * (0.85 + r() * 0.3)) { g.fillStyle = `rgba(${48 + r() * 20},${62 + r() * 20},${30 + r() * 10},${0.55 + t * 0.35})`; g.beginPath(); g.ellipse(x, y, rr, rr * 0.6, 0, 0, 7); g.fill(); }
  }
  const hz = g.createLinearGradient(0, H * 0.9, 0, H * 1.35); hz.addColorStop(0, 'rgba(214,205,180,0.55)'); hz.addColorStop(1, 'rgba(214,205,180,0)'); g.fillStyle = hz; g.fillRect(0, H * 0.9, S, H * 0.45);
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
