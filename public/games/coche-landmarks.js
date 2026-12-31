// Úbeda al volante: monuments reconeixibles i detalls de carrer (tot procedural, fusionat per zones i materials).
// - Sacra Capilla del Salvador, Palacio de las Cadenas (Ayuntamiento), Santa María, Hospital de Santiago,
//   Torre del Reloj, Casa de las Torres, Palacio del Marqués de Mancera (Torre del Tesorero), Parador…
//   als seus llocs reals (planta d'OpenStreetMap): torres, cúpules, frontons, cornises, espadanyes, portades
//   platerescas (atles "deco" pintat al canvas, en metres reals perquè res no quedi deformat).
// - Carrers: soportales (Plaza de Andalucía i Corredera de San Fernando), balcons de forja amb volum,
//   xemeneies, merlets a les muralles, fanals fernandins a les façanes i rètols amb el nom dels carrers.
// Res no toca les col·lisions ni el graf de carrers (la navegació queda igual).
import * as THREE from '/vendor/three.module.min.js';
import { rng } from './coche-tex.js';

// ---------- monuments (id d'OSM → descripció) ----------
// front: punt cap on mira la façana principal (es tria l'aresta de la planta que hi dona més de cara);
// frame: [[x,z] extrem esquerre, [x,z] extrem dret] de la façana vista des de fora (si cal precisió)
export const LANDMARKS = {
  r10975099: { kind: 'salvador', h: 19, front: [333, 170], variant: 4 },
  r3919433: { kind: 'cadenas', h: 15, front: [290, 280], variant: 3, roof: true },
  r10384910: { kind: 'santamaria', h: 15, front: [287, 170], variant: 4, roof: true },
  r12484751: { kind: 'palace', h: 11, front: [394, 200], variant: 3, roof: true },
  r3919435: { kind: 'hospital', h: 13, frame: [[-385, -286.5], [-458, -287]], variant: 7, roof: true },
  w235519422: { kind: 'reloj', h: 15.5, stone: true, minArea: 30 },
  r4020934: { kind: 'torres', h: 13, variant: 3, roof: true },
  r10384909: { kind: 'mancera', h: 12, front: [300, 247], variant: 3, roof: true },
};
// palaus i edificis històrics amb nom: pedra daurada encara que OSM no els marqui com a monument
export const PALACE_RE = /^(palacio|casa de (los|las|la) |casa del |hospital|antigu[oa]s? |c[aá]rcel|p[oó]sito|museo|conservatorio|convento|real monasterio|oratorio|parador|ayuntamiento|alh[oó]ndiga|casa museo)/i;

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const STONE = [0.98, 0.93, 0.84], STONE_D = [0.78, 0.72, 0.62], WHITE = [0.95, 0.94, 0.9], IRON = [0.1, 0.1, 0.11], LEAD = [0.33, 0.37, 0.42];

// ---------- atles de detalls (4×4 cel·les) ----------
// Cada cel·la es dibuixa en metres (w×h de la peça al món), y=0 a dalt.
export const DECO = { salvador: 0, cadenas: 1, hospital: 2, clock: 3, santamaria: 4, belfry: 5, arms: 6, glaze: 7, lead: 8, cadenasDoor: 9, door: 10, torres: 11, window: 12, gate: 13, arcade: 14, blank: 15 };
export function decoAtlas(C = 256) {
  const c = cv(C * 4), g = c.getContext('2d'), r = rng(41);
  const cell = (i, w, h, fn) => { g.save(); g.translate((i % 4) * C, Math.floor(i / 4) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip(); g.scale(C / w, C / h); fn(w, h); g.restore(); };
  const ashlar = (w, h, base = [208, 170, 110], bh = 0.42) => {
    g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += bh, row++) { let x = -(row % 2) * 0.5; while (x < w) { const bw = 0.7 + r() * 0.6, t = 0.86 + r() * 0.2; g.fillStyle = `rgb(${Math.round(base[0] * t)},${Math.round(base[1] * t)},${Math.round(base[2] * t)})`; g.fillRect(x + 0.02, y + 0.02, bw - 0.04, bh - 0.04); x += bw; } }
  };
  const arch = (x, y, w, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill(); };
  const carve = (x, y, w, h, n = 60, s = 0.12) => { for (let k = 0; k < n; k++) { const xx = x + r() * w, yy = y + r() * h; g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.35)' : 'rgba(255,240,200,0.35)'; g.fillRect(xx, yy, s * (0.5 + r()), s * (0.3 + r() * 0.6)); } };
  const figure = (x, y, hgt, col = 'rgba(120,88,50,0.75)') => { g.fillStyle = col; g.beginPath(); g.arc(x, y + hgt * 0.1, hgt * 0.09, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - hgt * 0.12, y + hgt * 0.22); g.lineTo(x + hgt * 0.12, y + hgt * 0.22); g.lineTo(x + hgt * 0.17, y + hgt); g.lineTo(x - hgt * 0.17, y + hgt); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,236,190,0.35)'; g.fillRect(x - hgt * 0.1, y + hgt * 0.25, hgt * 0.05, hgt * 0.7); };
  const column = (x, y0, y1, wd) => { g.fillStyle = '#e2c48a'; g.fillRect(x, y0, wd, y1 - y0); g.fillStyle = 'rgba(110,80,45,0.45)'; for (let k = 1; k < 4; k++) g.fillRect(x + wd * k / 4 - 0.02, y0 + 0.3, 0.04, y1 - y0 - 0.6); g.fillStyle = '#f0d8a4'; g.fillRect(x - 0.12, y0, wd + 0.24, 0.3); g.fillRect(x - 0.1, y1 - 0.3, wd + 0.2, 0.3); g.fillStyle = 'rgba(90,60,30,0.4)'; g.fillRect(x + wd - 0.06, y0 + 0.3, 0.06, y1 - y0 - 0.6); };
  const band = (x, y, w, h, col = '#e6c993') => { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(80,55,30,0.45)'; g.fillRect(x, y + h - 0.06, w, 0.06); };
  const shield = (x, y, s, quarters = true) => {
    g.fillStyle = '#b48a52'; g.beginPath(); g.moveTo(x - s * 0.5, y); g.lineTo(x + s * 0.5, y); g.lineTo(x + s * 0.5, y + s * 0.6); g.quadraticCurveTo(x + s * 0.5, y + s * 1.05, x, y + s * 1.2); g.quadraticCurveTo(x - s * 0.5, y + s * 1.05, x - s * 0.5, y + s * 0.6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(70,45,20,0.7)'; g.lineWidth = s * 0.05; g.stroke();
    if (quarters) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s * 1.15); g.moveTo(x - s * 0.5, y + s * 0.5); g.lineTo(x + s * 0.5, y + s * 0.5); g.stroke(); g.fillStyle = 'rgba(70,45,20,0.5)'; g.beginPath(); g.arc(x - s * 0.25, y + s * 0.25, s * 0.12, 0, 7); g.arc(x + s * 0.25, y + s * 0.8, s * 0.12, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(150,110,60,0.9)'; g.beginPath(); g.ellipse(x, y - s * 0.2, s * 0.32, s * 0.22, 0, 0, 7); g.fill(); // cimera
  };
  const door = (x, y, w, h) => { arch(x, y, w, h, '#3f2817'); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(x + w / 2, y + w * 0.25); g.lineTo(x + w / 2, y + h); g.stroke(); g.fillStyle = 'rgba(200,170,110,0.6)'; for (let k = 0; k < 24; k++) { g.beginPath(); g.arc(x + w * (0.15 + 0.7 * (k % 4) / 3), y + w * 0.55 + (h - w * 0.7) * Math.floor(k / 4) / 5, 0.04, 0, 7); g.fill(); } };
  const glass = (x, y, w, h) => { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#2b3646'); gr.addColorStop(0.6, '#4d5f78'); gr.addColorStop(1, '#1c222c'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
  const rail = (x, y, w, h) => { g.strokeStyle = '#161616'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.moveTo(x, y + h); g.lineTo(x + w, y + h); for (let k = 0; k <= Math.round(w / 0.14); k++) { g.moveTo(x + k * 0.14, y); g.lineTo(x + k * 0.14, y + h); } g.stroke(); };

  // 0 · portada plateresca del Salvador (12 × 16 m)
  cell(DECO.salvador, 12, 16, (w, h) => {
    ashlar(w, h, [214, 176, 112]);
    band(0.8, 1.0, 10.4, 0.35); band(0.8, 8.3, 10.4, 0.9, '#e8cc95'); carve(0.9, 8.4, 10.2, 0.7, 120, 0.1); band(0.8, 3.7, 10.4, 0.35);
    // cos superior: finestra d'arc de mig punt amb frontó
    g.fillStyle = '#e8cc95'; g.beginPath(); g.moveTo(4.3, 1.4); g.lineTo(6, 0.35); g.lineTo(7.7, 1.4); g.closePath(); g.fill();
    arch(5.0, 1.45, 2.0, 2.2, '#e3c38a'); arch(5.25, 1.7, 1.5, 1.95, '#28303c'); g.fillStyle = '#e3c38a'; g.fillRect(5.97, 2.2, 0.06, 1.45);
    column(3.8, 1.4, 3.7, 0.3); column(7.9, 1.4, 3.7, 0.3);
    // cos central: relleu de la Transfiguració entre fornícules amb sants
    g.fillStyle = '#c79e62'; g.fillRect(4.0, 4.3, 4.0, 3.8); g.fillStyle = '#d9b679'; g.fillRect(4.2, 4.5, 3.6, 3.4);
    figure(6, 4.6, 1.8, 'rgba(110,80,44,0.85)'); figure(5.0, 6.0, 1.6); figure(7.0, 6.0, 1.6); figure(6, 6.4, 1.3, 'rgba(95,68,36,0.7)'); carve(4.2, 4.5, 3.6, 3.4, 90, 0.1);
    for (const x of [2.4, 9.6]) { arch(x - 0.6, 4.4, 1.2, 3.3, '#b48d55'); figure(x, 4.9, 2.6); }
    column(1.2, 3.95, 8.3, 0.35); column(3.25, 3.95, 8.3, 0.35); column(8.4, 3.95, 8.3, 0.35); column(10.45, 3.95, 8.3, 0.35);
    // cos inferior: porta en arc triomfal amb arquivoltes, columnes aparellades i escuts amb tenants
    for (const [rr, col] of [[2.35, '#e6c891'], [2.05, '#c9a064'], [1.85, '#e1c085']]) { g.fillStyle = col; g.beginPath(); g.arc(6, 11.6, rr, Math.PI, 0); g.lineTo(6 + rr, h); g.lineTo(6 - rr, h); g.closePath(); g.fill(); }
    for (let k = 0; k <= 16; k++) { const a = Math.PI + k / 16 * Math.PI; g.strokeStyle = 'rgba(100,70,35,0.6)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(6 + Math.cos(a) * 1.85, 11.6 + Math.sin(a) * 1.85); g.lineTo(6 + Math.cos(a) * 2.35, 11.6 + Math.sin(a) * 2.35); g.stroke(); }
    door(4.4, 10.0, 3.2, 6.0); carve(3.6, 9.3, 4.8, 1.0, 50, 0.1);
    column(2.5, 9.2, 16, 0.42); column(3.2, 9.2, 16, 0.42); column(8.4, 9.2, 16, 0.42); column(9.1, 9.2, 16, 0.42);
    shield(1.3, 10.3, 1.3); shield(10.7, 10.3, 1.3); figure(0.5, 10.2, 2.4); figure(11.5, 10.2, 2.4);
    g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, 15.4, w, 0.6);
  });
  // 1 · crugia de la façana del Palacio de las Cadenas (6,2 × 14 m: àtic amb ull de bou, balcó amb frontó, finestra amb reixa)
  const cadenasBay = (withDoor) => (w, h) => {
    ashlar(w, h, [216, 182, 122], 0.5);
    // pilastres
    for (const x of [0, w - 0.4]) { g.fillStyle = '#e6cc98'; g.fillRect(x, 0, 0.4, h); g.fillStyle = 'rgba(100,70,40,0.35)'; g.fillRect(x + 0.34, 0, 0.06, h); }
    // àtic: ull de bou amb cariàtides / atlants
    g.fillStyle = '#e8cf9c'; g.beginPath(); g.ellipse(w / 2, 1.85, 1.05, 0.78, 0, 0, 7); g.fill(); g.fillStyle = '#2a313b'; g.beginPath(); g.ellipse(w / 2, 1.85, 0.8, 0.56, 0, 0, 7); g.fill();
    figure(0.95, 0.4, 2.8, 'rgba(150,112,64,0.9)'); figure(w - 0.95, 0.4, 2.8, 'rgba(150,112,64,0.9)');
    band(0, 3.4, w, 0.45);
    // planta noble: balcó amb frontó triangular
    g.fillStyle = '#e8cf9c'; g.beginPath(); g.moveTo(1.6, 4.85); g.lineTo(w / 2, 4.15); g.lineTo(w - 1.6, 4.85); g.closePath(); g.fill(); g.fillStyle = 'rgba(90,60,30,0.4)'; g.fillRect(1.6, 4.82, w - 3.2, 0.07);
    g.fillStyle = '#e3c890'; g.fillRect(1.95, 4.95, w - 3.9, 3.45); glass(2.2, 5.15, w - 4.4, 3.25); g.fillStyle = '#5a3a22'; g.fillRect(w / 2 - 0.04, 5.15, 0.08, 3.25); g.fillRect(2.2, 6.3, w - 4.4, 0.07);
    rail(1.75, 7.5, w - 3.5, 0.85); g.fillStyle = '#cdb27c'; g.fillRect(1.6, 8.35, w - 3.2, 0.18);
    band(0, 8.7, w, 0.4);
    if (withDoor) { // porta principal amb llinda i escut
      g.fillStyle = '#e3c890'; g.fillRect(1.65, 9.7, w - 3.3, 4.3); door(2.05, 10.0, w - 4.1, 4.0); shield(w / 2, 9.15, 0.6, false);
    } else {
      g.fillStyle = '#e3c890'; g.fillRect(2.1, 10.0, w - 4.2, 2.9); glass(2.35, 10.25, w - 4.7, 2.4); g.strokeStyle = '#151515'; g.lineWidth = 0.06; g.beginPath(); for (let k = 0; k <= 6; k++) { const x = 2.35 + (w - 4.7) * k / 6; g.moveTo(x, 10.1); g.lineTo(x, 12.8); } g.moveTo(2.2, 10.9); g.lineTo(w - 2.2, 10.9); g.moveTo(2.2, 12.0); g.lineTo(w - 2.2, 12.0); g.stroke();
    }
    g.fillStyle = 'rgba(70,50,25,0.3)'; g.fillRect(0, 13.4, w, 0.6);
  };
  cell(DECO.cadenas, 6.2, 14, cadenasBay(false));
  cell(DECO.cadenasDoor, 6.2, 14, cadenasBay(true));
  // 2 · portada del Hospital de Santiago (8 × 10 m): arc de mig punt de grans dovelles i tabernacle amb Santiago a cavall
  cell(DECO.hospital, 8, 10, (w, h) => {
    ashlar(w, h, [212, 178, 120], 0.5);
    for (let k = 0; k <= 13; k++) { const a = Math.PI + k / 13 * Math.PI, t = 0.88 + r() * 0.2; g.fillStyle = `rgb(${Math.round(226 * t)},${Math.round(194 * t)},${Math.round(136 * t)})`; g.beginPath(); g.moveTo(4 + Math.cos(a) * 1.45, 6.5 + Math.sin(a) * 1.45); g.arc(4, 6.5, 2.55, a, a + Math.PI / 13); g.arc(4, 6.5, 1.45, a + Math.PI / 13, a, true); g.closePath(); g.fill(); g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 0.05; g.stroke(); }
    door(2.55, 5.05, 2.9, 4.95);
    g.fillStyle = '#e0c38c'; g.fillRect(2.3, 0.7, 3.4, 3.1); g.beginPath(); g.moveTo(2.1, 0.75); g.lineTo(4, 0.05); g.lineTo(5.9, 0.75); g.closePath(); g.fill();
    g.fillStyle = '#c9a368'; g.fillRect(2.6, 1.0, 2.8, 2.5);
    g.fillStyle = 'rgba(95,66,34,0.9)'; g.beginPath(); g.ellipse(3.9, 2.75, 0.85, 0.35, 0, 0, 7); g.fill(); g.fillRect(3.25, 2.9, 0.12, 0.55); g.fillRect(4.45, 2.9, 0.12, 0.55); g.beginPath(); g.ellipse(4.85, 2.35, 0.22, 0.35, 0.6, 0, 7); g.fill(); figure(3.85, 1.25, 1.35, 'rgba(110,75,40,0.95)');
    shield(1.2, 1.4, 0.9); shield(6.8, 1.4, 0.9);
    g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, 9.5, w, 0.5);
  });
  // 3 · rellotge
  cell(DECO.clock, 3, 3, (w) => {
    ashlar(w, w, [205, 168, 108], 0.5);
    g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(1.5, 1.5, 1.38, 0, 7); g.fill(); g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(1.5, 1.5, 1.25, 0, 7); g.fill();
    g.strokeStyle = '#1b1b1b'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.lineWidth = k % 3 ? 0.05 : 0.1; g.beginPath(); g.moveTo(1.5 + Math.cos(a) * 0.95, 1.5 + Math.sin(a) * 0.95); g.lineTo(1.5 + Math.cos(a) * 1.18, 1.5 + Math.sin(a) * 1.18); g.stroke(); }
    g.lineCap = 'round'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(1.5, 1.5); g.lineTo(1.5 + Math.cos(-2.4) * 0.6, 1.5 + Math.sin(-2.4) * 0.6); g.stroke(); g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.5, 1.5); g.lineTo(1.5 + Math.cos(-0.5) * 0.9, 1.5 + Math.sin(-0.5) * 0.9); g.stroke();
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(1.5, 1.5, 0.08, 0, 7); g.fill();
  });
  // 4 · portada de Santa María (10 × 14 m) amb el relleu de l'Adoració dels pastors i frontó
  cell(DECO.santamaria, 10, 14, (w, h) => {
    ashlar(w, h, [206, 170, 112]);
    g.fillStyle = '#e4c78f'; g.beginPath(); g.moveTo(2.4, 2.9); g.lineTo(5, 1.1); g.lineTo(7.6, 2.9); g.closePath(); g.fill(); shield(5, 1.85, 0.7, false);
    band(2.2, 2.9, 5.6, 0.35); g.fillStyle = '#c69d62'; g.fillRect(3.2, 3.3, 3.6, 4.0); g.fillStyle = '#d7b47a'; g.fillRect(3.4, 3.5, 3.2, 3.6);
    figure(4.1, 4.3, 2.6); figure(5.0, 4.0, 2.9, 'rgba(105,75,40,0.85)'); figure(5.9, 4.3, 2.6); g.fillStyle = 'rgba(100,70,40,0.7)'; g.fillRect(4.6, 6.4, 0.8, 0.4); carve(3.4, 3.5, 3.2, 3.6, 70, 0.1);
    column(2.6, 3.3, 7.3, 0.32); column(7.08, 3.3, 7.3, 0.32);
    band(1.6, 7.3, 6.8, 0.75, '#e6ca94'); carve(1.7, 7.4, 6.6, 0.5, 80, 0.1);
    for (const [rr, col] of [[1.95, '#e3c58d'], [1.7, '#c99f63']]) { g.fillStyle = col; g.beginPath(); g.arc(5, 10.0, rr, Math.PI, 0); g.lineTo(5 + rr, h); g.lineTo(5 - rr, h); g.closePath(); g.fill(); }
    door(3.6, 8.6, 2.8, 5.4);
    column(2.0, 8.05, 14, 0.42); column(2.6, 8.05, 14, 0.42); column(6.98, 8.05, 14, 0.42); column(7.58, 8.05, 14, 0.42);
    g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, 13.5, w, 0.5);
  });
  // 5 · obertura de campanar amb campana (2,5 × 4 m)
  cell(DECO.belfry, 2.5, 4, (w, h) => {
    ashlar(w, h, [210, 172, 112], 0.4);
    arch(0.35, 0.45, 1.8, 3.55, '#e2c48b'); arch(0.5, 0.6, 1.5, 3.4, '#171519');
    g.fillStyle = '#7a5a2a'; g.beginPath(); g.moveTo(0.95, 1.85); g.quadraticCurveTo(1.0, 1.25, 1.25, 1.22); g.quadraticCurveTo(1.5, 1.25, 1.55, 1.85); g.lineTo(1.65, 2.05); g.lineTo(0.85, 2.05); g.closePath(); g.fill(); g.fillStyle = '#b08a48'; g.fillRect(0.95, 1.45, 0.08, 0.5);
    g.fillStyle = '#e2c48b'; g.fillRect(0.2, 3.85, 2.1, 0.15);
  });
  // 6 · escut nobiliari
  cell(DECO.arms, 2, 2.4, (w, h) => { ashlar(w, h, [206, 168, 106], 0.4); g.fillStyle = 'rgba(160,120,70,0.8)'; g.beginPath(); g.ellipse(1, 1.3, 0.95, 1.05, 0, 0, 7); g.fill(); shield(1, 0.65, 1.1); });
  // 7 · ceràmica vidriada blava i blanca (cúpula de la torre del Hospital de Santiago)
  cell(DECO.glaze, 8, 8, () => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1d4f9e' : '#eef2f6'; g.fillRect(x, y, 1, 1); g.fillStyle = (x + y) % 2 ? '#eef2f6' : '#1d4f9e'; g.beginPath(); g.moveTo(x + 0.5, y + 0.2); g.lineTo(x + 0.8, y + 0.5); g.lineTo(x + 0.5, y + 0.8); g.lineTo(x + 0.2, y + 0.5); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 0.1, y + 0.08, 0.5, 0.08); }
  });
  // 8 · plom / pissarra en escates (cupulí del campanar del Salvador)
  cell(DECO.lead, 4, 4, () => { g.fillStyle = '#4c5560'; g.fillRect(0, 0, 4, 4); for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) { const t = 0.8 + r() * 0.35; g.fillStyle = `rgb(${Math.round(92 * t)},${Math.round(102 * t)},${Math.round(114 * t)})`; g.beginPath(); g.arc(x * 0.5 - (y % 2) * 0.25, y * 0.25 + 0.2, 0.24, 0, Math.PI); g.fill(); } });
  // 10 · porta de palau amb dovelles i escut (3 × 4,6 m)
  cell(DECO.door, 3, 4.6, (w, h) => { ashlar(w, h, [206, 168, 108], 0.4); for (let k = 0; k <= 9; k++) { const a = Math.PI + k / 9 * Math.PI; g.strokeStyle = 'rgba(100,70,35,0.6)'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(1.5 + Math.cos(a) * 1.0, 2.0 + Math.sin(a) * 1.0); g.lineTo(1.5 + Math.cos(a) * 1.45, 2.0 + Math.sin(a) * 1.45); g.stroke(); } door(0.5, 1.0, 2.0, 3.6); g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, 4.4, w, 0.2); });
  // 11 · portada plateresca de la Casa de las Torres (7 × 11 m)
  cell(DECO.torres, 7, 11, (w, h) => {
    ashlar(w, h, [210, 174, 114]);
    g.fillStyle = '#dcbd84'; g.fillRect(1.0, 0.6, 5.0, 10.4); carve(1.1, 0.7, 4.8, 10.2, 260, 0.11);
    shield(3.5, 1.1, 1.5); figure(1.6, 1.0, 2.2); figure(5.4, 1.0, 2.2);
    arch(2.6, 3.6, 1.8, 2.2, '#e3c58c'); arch(2.8, 3.8, 1.4, 2.0, '#28303c');
    band(0.8, 6.1, 5.4, 0.4);
    column(1.2, 6.5, 11, 0.38); column(5.42, 6.5, 11, 0.38); door(2.2, 6.9, 2.6, 4.1);
  });
  // 12 · finestral d'església
  cell(DECO.window, 3, 6, (w, h) => { ashlar(w, h, [204, 166, 106], 0.45); arch(0.5, 0.4, 2.0, 5.3, '#e0c088'); arch(0.75, 0.65, 1.5, 4.95, '#262c38'); g.fillStyle = '#e0c088'; g.fillRect(1.46, 1.6, 0.08, 4.0); g.beginPath(); g.arc(1.5, 1.4, 0.35, 0, 7); g.fill(); g.fillStyle = '#262c38'; g.beginPath(); g.arc(1.5, 1.4, 0.22, 0, 7); g.fill(); });
  // 13 · porta de muralla (arc de ferradura apuntat entre carreus)
  cell(DECO.gate, 5, 7, (w, h) => { ashlar(w, h, [196, 160, 104], 0.45); g.fillStyle = '#d9bb84'; g.beginPath(); g.moveTo(0.9, h); g.lineTo(0.9, 3.4); g.quadraticCurveTo(0.9, 1.0, 2.5, 0.6); g.quadraticCurveTo(4.1, 1.0, 4.1, 3.4); g.lineTo(4.1, h); g.fill(); g.fillStyle = '#1e1a17'; g.beginPath(); g.moveTo(1.3, h); g.lineTo(1.3, 3.5); g.quadraticCurveTo(1.3, 1.5, 2.5, 1.1); g.quadraticCurveTo(3.7, 1.5, 3.7, 3.5); g.lineTo(3.7, h); g.fill(); });
  // 14 · soportal vist de prop (no s'usa ara mateix, reservat) · 15 · pedra llisa
  cell(DECO.arcade, 4, 4, (w, h) => ashlar(w, h, [200, 166, 110], 0.5));
  cell(DECO.blank, 4, 4, (w, h) => ashlar(w, h, [210, 174, 114], 0.45));
  // soroll suau per a tot l'atles
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * 12; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  g.putImageData(img, 0, 0);
  return c;
}

// rètols de carrer (rajola blanca amb vora blava, com les plaques ceràmiques del casc antic)
export function signAtlas(names, W = 512) {
  const cols = 2, rows = Math.ceil(names.length / cols) || 1, sw = W / cols, sh = sw / 4;
  const c = cv(W, 2 ** Math.ceil(Math.log2(rows * sh))), g = c.getContext('2d');
  g.fillStyle = '#f2efe6'; g.fillRect(0, 0, c.width, c.height);
  names.forEach((n, i) => {
    const x = (i % cols) * sw, y = Math.floor(i / cols) * sh, p = sh * 0.07;
    g.fillStyle = '#fbfaf4'; g.fillRect(x + p, y + p, sw - 2 * p, sh - 2 * p);
    g.strokeStyle = '#1f4e9a'; g.lineWidth = sh * 0.07; g.strokeRect(x + p * 1.8, y + p * 1.8, sw - p * 3.6, sh - p * 3.6);
    g.strokeStyle = '#c8a24a'; g.lineWidth = sh * 0.02; g.strokeRect(x + p * 3, y + p * 3, sw - p * 6, sh - p * 6);
    let fs = sh * 0.42; g.font = `700 ${fs}px Georgia, 'Times New Roman', serif`;
    while (g.measureText(n).width > sw - p * 9 && fs > sh * 0.18) { fs -= 1; g.font = `700 ${fs}px Georgia, 'Times New Roman', serif`; }
    g.fillStyle = '#163e80'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + sw / 2, y + sh / 2 + fs * 0.04);
  });
  return { canvas: c, slot: (i) => { const x = (i % cols) * sw, y = Math.floor(i / cols) * sh; return [x / c.width, 1 - (y + sh) / c.height, (x + sw) / c.width, 1 - y / c.height]; } };
}

// ---------- primitives ----------
// quad amb orientació automàtica (la cara mira cap a n)
function quad(g, P, n, uv, col) {
  const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  const o = g.vc;
  for (let k = 0; k < 4; k++) g.v(P[k][0], P[k][1], P[k][2], n[0], n[1], n[2], uv[k][0], uv[k][1], col[0], col[1], col[2]);
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) g.quad(o, o + 1, o + 2, o + 3); else g.quad(o, o + 3, o + 2, o + 1);
}
function tri(g, P, n, uv, col) {
  const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  const o = g.vc;
  for (let k = 0; k < 3; k++) g.v(P[k][0], P[k][1], P[k][2], n[0], n[1], n[2], uv[k][0], uv[k][1], col[0], col[1], col[2]);
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) g.i.push(o, o + 1, o + 2); else g.i.push(o, o + 2, o + 1);
}
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Marc local d'una façana: a = al llarg (esquerra→dreta vista des de fora), b = fondària cap endins, y = alçada absoluta
function frame(ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az) || 1, rx = (bx - ax) / L, rz = (bz - az) / L, nx = -rz, nz = rx; // n: cap enfora (cap a l'espectador)
  return { L, ax, az, rx, rz, nx, nz, w: (a, b) => [ax + rx * a - nx * b, az + rz * a - nz * b] };
}
// caixa en el marc local: a0..a1, b0..b1, y0..y1. uvk: metres per unitat de textura (0 = sense uv)
function boxF(g, F, a0, a1, b0, b1, y0, y1, col, uvk = 4.2, top = true, faces = 'nsew') {
  const P = (a, b, y) => { const [x, z] = F.w(a, b); return [x, y, z]; };
  const U = (s, t) => uvk ? [s / uvk, t / uvk] : [0, 0];
  const lo = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
  const side = (A, B, n, len) => { const o = g.vc; quad(g, [P(...A, y0), P(...B, y0), P(...B, y1), P(...A, y1)], n, [U(0, 0), U(len, 0), U(len, y1 - y0), U(0, y1 - y0)], col); for (let k = 0; k < 2; k++) { g.c[(o + k) * 3] = lo[0]; g.c[(o + k) * 3 + 1] = lo[1]; g.c[(o + k) * 3 + 2] = lo[2]; } };
  const N = [F.nx, 0, F.nz], S = [-F.nx, 0, -F.nz], R = [F.rx, 0, F.rz], Lf = [-F.rx, 0, -F.rz];
  if (faces.includes('n')) side([a0, b0], [a1, b0], N, a1 - a0);
  if (faces.includes('s')) side([a1, b1], [a0, b1], S, a1 - a0);
  if (faces.includes('e')) side([a1, b0], [a1, b1], R, b1 - b0);
  if (faces.includes('w')) side([a0, b1], [a0, b0], Lf, b1 - b0);
  if (top) quad(g, [P(a0, b0, y1), P(a1, b0, y1), P(a1, b1, y1), P(a0, b1, y1)], [0, 1, 0], [U(a0, b0), U(a1, b0), U(a1, b1), U(a0, b1)], col);
}
// piràmide (4 aigües) sobre el rectangle local; k: escala de la teula
function pyramidF(g, F, a0, a1, b0, b1, y0, h, col, uvk = 2.2, ridge = 0) {
  const P = (a, b, y) => { const [x, z] = F.w(a, b); return [x, y, z]; };
  const am = (a0 + a1) / 2, bm = (b0 + b1) / 2, ra = ridge * (a1 - a0) / 2;
  const T1 = P(am - ra, bm, y0 + h), T2 = P(am + ra, bm, y0 + h);
  const C = [P(a0, b0, y0), P(a1, b0, y0), P(a1, b1, y0), P(a0, b1, y0)];
  const faceN = (A, B, T) => { const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = T[0] - A[0], vy = T[1] - A[1], vz = T[2] - A[2]; let n = nrm(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; return n; };
  const sl = Math.hypot(h, Math.max(a1 - a0, b1 - b0) / 2);
  // davant i darrere (trapezis si hi ha carener), costats (triangles)
  const fr = [[C[0], C[1], T2, T1], [C[2], C[3], T1, T2]];
  for (const [A, B, Tb, Ta] of fr) { const n = faceN(A, B, Tb); const L = Math.hypot(B[0] - A[0], B[2] - A[2]); if (ridge) quad(g, [A, B, Tb, Ta], n, [[0, 0], [L / uvk, 0], [(L / 2 + ra) / uvk, sl / uvk], [(L / 2 - ra) / uvk, sl / uvk]], col); else tri(g, [A, B, Ta], n, [[0, 0], [L / uvk, 0], [L / 2 / uvk, sl / uvk]], col); }
  for (const [A, B, Tt] of [[C[1], C[2], T2], [C[3], C[0], T1]]) { const n = faceN(A, B, Tt); const L = Math.hypot(B[0] - A[0], B[2] - A[2]); tri(g, [A, B, Tt], n, [[0, 0], [L / uvk, 0], [L / 2 / uvk, sl / uvk]], col); }
}
// prisma de n costats (tambor, llanterna) centrat a (x,z)
function prism(g, x, z, r, y0, y1, n, col, uvk = 4.2, rot = 0, top = false) {
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * Math.PI * 2, b = rot + (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
    const P = [[x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(b) * r, y0, z + Math.sin(b) * r], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r]];
    const s = 2 * r * Math.sin(Math.PI / n);
    quad(g, P, [Math.cos(m), 0, Math.sin(m)], uvk ? [[0, 0], [s / uvk, 0], [s / uvk, (y1 - y0) / uvk], [0, (y1 - y0) / uvk]] : [[0, 0], [0, 0], [0, 0], [0, 0]], col);
  }
  if (top) for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2, b = rot + (i + 1) / n * Math.PI * 2; tri(g, [[x, y1, z], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r]], [0, 1, 0], [[0, 0], [0, 0], [0, 0]], col); }
}
// con de n costats (teulada del tambor)
function cone(g, x, z, r, y0, h, n, col, uvk = 2.2, rot = 0) {
  const sl = Math.hypot(r, h);
  for (let i = 0; i < n; i++) {
    const a = rot + i / n * Math.PI * 2, b = rot + (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
    const s = 2 * r * Math.sin(Math.PI / n), nn = nrm(Math.cos(m) * h, r, Math.sin(m) * h);
    tri(g, [[x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(b) * r, y0, z + Math.sin(b) * r], [x, y0 + h, z]], nn, uvk ? [[0, 0], [s / uvk, 0], [s / 2 / uvk, sl / uvk]] : [[0, 0], [0, 0], [0, 0]], col);
  }
}
// cúpula (hk: alçada relativa al radi; bulb: perfil de bulb). uv: cel·la de l'atles [u0,v0,u1,v1] o escala en metres
function dome(g, x, z, r, y0, hk, seg, rings, col, cellUV = null, bulb = false) {
  const prof = (t) => { // t: 0 base → 1 cim. retorna [radi relatiu, alçada relativa]
    if (!bulb) return [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)];
    const rr = t < 0.45 ? 1 + Math.sin(t / 0.45 * Math.PI / 2) * 0.18 : 1.18 * Math.cos((t - 0.45) / 0.55 * Math.PI / 2) ** 1.3; return [rr, t];
  };
  const base = g.vc;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, [pr, ph] = prof(t), [pr2, ph2] = prof(Math.min(1, t + 0.02));
    const dr = (pr2 - pr) * r, dy = (ph2 - ph) * r * hk;
    for (let i = 0; i <= seg; i++) {
      const th = i / seg * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const n = nrm(c * dy, -dr || 1e-3, s * dy);
      const nn = n[1] < 0 ? [c * 0.3, 1, s * 0.3] : n;
      const uv = cellUV ? [cellUV[0] + (cellUV[2] - cellUV[0]) * i / seg, cellUV[1] + (cellUV[3] - cellUV[1]) * t] : [i / seg * 2 * Math.PI * r / 2.2, t * r / 1.5];
      g.v(x + c * pr * r, y0 + ph * r * hk, z + s * pr * r, nn[0], nn[1], nn[2], uv[0], uv[1], col[0], col[1], col[2]);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; g.quad(a, a + seg + 1, a + seg + 2, a + 1); }
}
// creu de ferro
function cross(g, x, y, z, s = 1) { const P = (a, b, c, d, e, f) => { const o = g.vc; const n = [0, 0, 1]; quad(g, [[x + a, y + b, z + c], [x + d, y + b, z + c], [x + d, y + e, z + f], [x + a, y + e, z + f]], n, [[0, 0], [0, 0], [0, 0], [0, 0]], IRON); quad(g, [[x + a, y + b, z + c], [x + a, y + e, z + f], [x + d, y + e, z + f], [x + d, y + b, z + c]], [0, 0, -1], [[0, 0], [0, 0], [0, 0], [0, 0]], IRON); return o; }; P(-0.06 * s, 0, 0, 0.06 * s, 1.6 * s, 0); P(-0.45 * s, 1.05 * s, 0, 0.45 * s, 1.17 * s, 0); }

// ---------- construcció ----------
// ctx: { G(mat, ch), chunkOf, H, Q, surfaceAt, roads }
export function makeLandmarkKit(Q) {
  const cellUV = (i, inset = 0.004) => { const cx = i % 4, cy = Math.floor(i / 4); return [cx / 4 + inset, 1 - (cy + 1) / 4 + inset, (cx + 1) / 4 - inset, 1 - cy / 4 - inset]; };
  // calcomania sobre una cara vertical del marc (b < 0 = una mica enfora)
  const decal = (g, F, a0, a1, y0, y1, cell, b = -0.06) => {
    const [u0, v0, u1, v1] = typeof cell === 'number' ? cellUV(cell) : cell;
    const [x0, z0] = F.w(a0, b), [x1, z1] = F.w(a1, b);
    quad(g, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [F.nx, 0, F.nz], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [1, 1, 1]);
  };
  return { cellUV, decal };
}

// tria l'aresta de façana principal: la més llarga que mira cap al punt (o cap al carrer)
export function frontFrame(p, sgn, target, surfaceAt) {
  const n = p.length / 2; let best = null, bs = -1;
  let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; } cx /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 4) continue;
    const nx = (z2 - z1) / L * sgn, nz = -(x2 - x1) / L * sgn, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    let s;
    if (target) { const dx = target[0] - mx, dz = target[1] - mz, dl = Math.hypot(dx, dz) || 1; s = L * Math.max(0, (nx * dx + nz * dz) / dl) ** 3; }
    else s = surfaceAt && surfaceAt(mx + nx * 4, mz + nz * 4) !== 'dirt' ? L : L * 0.05;
    if (s > bs) { bs = s; best = [x1, z1, x2, z2, nx, nz]; }
  }
  if (!best) return null;
  const [x1, z1, x2, z2, nx, nz] = best;
  // ordena els extrems perquè a vagi d'esquerra a dreta vist des de fora (dreta = (nz, -nx))
  const rx = nz, rz = -nx;
  return (x2 - x1) * rx + (z2 - z1) * rz >= 0 ? frame(x1, z1, x2, z2) : frame(x2, z2, x1, z1);
}
export { frame, boxF, pyramidF, prism, cone, dome, quad, tri, cross, IRON, STONE, WHITE, LEAD };

// Construeix el monument sobre la planta (les parets ja les fa coche-city.js amb la textura de pedra).
// job: { b, spec, p, sgn, yt (dalt de les parets), y0 (terra a la façana), ch }
export function buildLandmark(job, ctx) {
  const { b, spec, p, sgn, yt, ch } = job, { G, H, Q, kit, surfaceAt } = ctx;
  const S = G('stone', ch), R = G('roof', ch), V = G('veg', ch), D = G('deco', ch);
  const F = spec.frame ? frame(spec.frame[0][0], spec.frame[0][1], spec.frame[1][0], spec.frame[1][1]) : frontFrame(p, sgn, spec.front, surfaceAt);
  if (!F) return;
  const [mx, mz] = F.w(F.L / 2, 0), y0 = H(mx, mz), L = F.L, seg = Math.max(8, Q.domeSeg);
  // cornisa a tot el perímetre de la planta
  const ringCornice = (y, out = 0.45, hh = 0.5) => {
    const n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1]; if (Math.hypot(x2 - x1, z2 - z1) < 0.5) continue;
      const Fq = sgn < 0 ? frame(x1, z1, x2, z2) : frame(x2, z2, x1, z1);
      boxF(S, Fq, -out * 0.6, Fq.L + out * 0.6, -out, 0.3, y - hh, y, STONE, 4.2, true, 'n');
    }
  };
  // torre quadrada en el marc: a0..a1, b0..b1, del terra fins a yTop; amb cornises
  const tower = (a0, a1, b0, b1, yTop, bands = []) => { const yb = H(...F.w((a0 + a1) / 2, (b0 + b1) / 2)) - 1.5; boxF(S, F, a0, a1, b0, b1, Math.min(yb, y0 - 1), yTop, STONE); for (const yb of bands) boxF(S, F, a0 - 0.3, a1 + 0.3, b0 - 0.3, b1 + 0.3, yb - 0.4, yb, STONE); };
  const belfryDecals = (a0, a1, b0, b1, y1, y2, per = 1) => {
    const w = (a1 - a0) / per;
    for (let k = 0; k < per; k++) kit.decal(D, F, a0 + w * k + w * 0.12, a0 + w * (k + 1) - w * 0.12, y1, y2, DECO.belfry, b0 - 0.06);
    // costats i darrere
    const sides = [frame(...F.w(a1, b0), ...F.w(a1, b1)), frame(...F.w(a1, b1), ...F.w(a0, b1)), frame(...F.w(a0, b1), ...F.w(a0, b0))];
    for (const Fs of sides) { const ww = Fs.L / per; for (let k = 0; k < per; k++) kit.decal(D, Fs, ww * k + ww * 0.12, ww * (k + 1) - ww * 0.12, y1, y2, DECO.belfry); }
  };
  const k = spec.kind;
  if (k === 'salvador') {
    // façana occidental: frontó, contraforts amb pinacles, portada plateresca; nau amb teulada a dues aigües;
    // capçalera (rotonda) amb tambor octogonal, teulada i llanterna; campanar amb cupulí de plom
    const nave = Math.min(31, Math.max(20, L * 1.3)), rise = L * 0.27;
    const P = (a, b, y) => { const [x, z] = F.w(a, b); return [x, y, z]; };
    // frontó (timpà de pedra)
    tri(S, [P(-0.3, -0.05, yt), P(L + 0.3, -0.05, yt), P(L / 2, -0.05, yt + rise)], [F.nx, 0, F.nz], [[0, 0], [L / 4.2, 0], [L / 8.4, rise / 4.2]], STONE);
    boxF(S, F, -0.6, L + 0.6, -0.7, 0.4, yt - 0.7, yt, STONE); // cornisa
    // vessants de teula
    const sl = Math.hypot(L / 2 + 0.4, rise);
    for (const sd of [0, 1]) { const aE = sd ? L + 0.4 : -0.4; quad(R, [P(aE, -0.2, yt - 0.2), P(aE, nave, yt - 0.2), P(L / 2, nave, yt + rise), P(L / 2, -0.2, yt + rise)], nrm((sd ? 1 : -1) * F.rx * rise, L / 2, (sd ? 1 : -1) * F.rz * rise), [[0, 0], [nave / 2.2, 0], [nave / 2.2, sl / 2.2], [0, sl / 2.2]], [0.95, 0.9, 0.85]); }
    tri(S, [P(-0.3, nave, yt), P(L + 0.3, nave, yt), P(L / 2, nave, yt + rise)], [-F.nx, 0, -F.nz], [[0, 0], [L / 4.2, 0], [L / 8.4, rise / 4.2]], STONE);
    // contraforts de les cantonades i dels costats de la portada, amb pinacles
    const pin = (a, b, y, s) => { boxF(S, F, a - s, a + s, b - s, b + s, y, y + s * 2.4, STONE); pyramidF(S, F, a - s * 0.7, a + s * 0.7, b - s * 0.7, b + s * 0.7, y + s * 2.4, s * 5, STONE, 4.2); };
    for (const [a, w] of [[0.2, 0.85], [L - 0.2, 0.85]]) { boxF(S, F, a - w, a + w, -0.9, 1.2, y0 - 1, yt + 1.2, STONE); pin(a, 0.15, yt + 1.2, 0.7); }
    for (const a of [L / 2 - 6.6, L / 2 + 6.6]) { boxF(S, F, a - 0.55, a + 0.55, -0.7, 0.4, y0 - 1, yt - 1.5, STONE_D.map((v) => v * 1.18)); pin(a, -0.15, yt - 1.5, 0.5); }
    kit.decal(D, F, L / 2 - 6, L / 2 + 6, y0 - 0.2, y0 + 15.8, DECO.salvador, -0.08);
    pin(L / 2, 0, yt + rise - 0.3, 0.45);
    // capçalera
    const [dx, dz] = F.w(L / 2, nave + 3.5), dr = Math.min(9.5, L * 0.42);
    prism(S, dx, dz, dr, y0 - 1, yt + 4.5, 8, STONE, 4.2, Math.PI / 8);
    prism(S, dx, dz, dr + 0.45, yt + 4.0, yt + 4.6, 8, STONE, 0, Math.PI / 8);
    cone(R, dx, dz, dr + 1.0, yt + 4.5, 5.5, 8, [0.95, 0.88, 0.8], 2.2, Math.PI / 8);
    prism(S, dx, dz, 1.6, yt + 8.2, yt + 11.6, 8, STONE, 4.2, Math.PI / 8); cone(R, dx, dz, 2.1, yt + 11.6, 1.6, 8, [0.9, 0.82, 0.75], 2.2, Math.PI / 8); cross(V, dx, yt + 13.1, dz, 1.1);
    // campanar (costat sud, darrere la façana)
    const ta0 = L - 7.5, ta1 = L - 1.0, tb0 = nave - 9, tb1 = nave - 2.5, ty = yt + 10;
    tower(ta0, ta1, tb0, tb1, ty, [yt + 1, ty]);
    boxF(S, F, ta0 + 0.3, ta1 - 0.3, tb0 + 0.3, tb1 - 0.3, ty, ty + 6, STONE); belfryDecals(ta0 + 0.3, ta1 - 0.3, tb0 + 0.3, tb1 - 0.3, ty + 0.4, ty + 5.6, 2);
    boxF(S, F, ta0 - 0.1, ta1 + 0.1, tb0 - 0.1, tb1 + 0.1, ty + 6, ty + 6.6, STONE);
    const [tx, tz] = F.w((ta0 + ta1) / 2, (tb0 + tb1) / 2), tr = (ta1 - ta0) / 2 - 0.4;
    prism(S, tx, tz, tr, ty + 6.6, ty + 7.6, 8, STONE, 4.2, Math.PI / 8);
    dome(D, tx, tz, tr, ty + 7.6, 1.5, seg, Math.max(5, seg >> 1), [0.95, 0.95, 1], kit.cellUV(DECO.lead), true);
    prism(S, tx, tz, 0.55, ty + 7.6 + tr * 1.45, ty + 9.3 + tr, 6, STONE, 4.2); cone(D, tx, tz, 0.75, ty + 9.3 + tr, 1.0, 6, [0.9, 0.9, 0.95], 0); cross(V, tx, ty + 10.2 + tr, tz, 0.9);
  } else if (k === 'cadenas') {
    // 7 crugies (la del mig amb la porta), gran cornisa i les dues llanternes de les cantonades
    const n7 = 7, bw = L / n7, top = yt - 0.9;
    for (let i = 0; i < n7; i++) kit.decal(D, F, i * bw, (i + 1) * bw, y0 - 0.3, top, i === 3 ? DECO.cadenasDoor : DECO.cadenas);
    ringCornice(yt + 0.2, 1.0, 1.1);
    const lt = 4.8;
    for (const a0 of [0.2, L - lt - 0.2]) {
      boxF(S, F, a0, a0 + lt, 0.2, lt + 0.2, yt, yt + 6, STONE);
      belfryDecals(a0, a0 + lt, 0.2, lt + 0.2, yt + 0.6, yt + 5.4, 2);
      boxF(S, F, a0 - 0.35, a0 + lt + 0.35, -0.15, lt + 0.55, yt + 6, yt + 6.6, STONE);
      pyramidF(R, F, a0 - 0.45, a0 + lt + 0.45, -0.25, lt + 0.65, yt + 6.6, 2.0, [0.95, 0.88, 0.8]);
    }
    // costats: també amb la mateixa composició (sense porta), en les altres arestes llargues
    const n = p.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], Lq = Math.hypot(x2 - x1, z2 - z1); if (Lq < 25) continue; const nx = (z2 - z1) / Lq * sgn, nz = -(x2 - x1) / Lq * sgn; if (nx * F.nx + nz * F.nz > 0.8) continue; const Fq = (x2 - x1) * nz - (z2 - z1) * nx >= 0 ? frame(x1, z1, x2, z2) : frame(x2, z2, x1, z1); const m = Math.round(Lq / 6.2), ww = Lq / m, yq = H((x1 + x2) / 2, (z1 + z2) / 2); for (let q = 0; q < m; q++) kit.decal(D, Fq, q * ww, (q + 1) * ww, yq - 0.3, top, DECO.cadenas); }
  } else if (k === 'santamaria') {
    // portada central entre dues espadanyes (s. XIX) i el torreó desmochat de l'antic alminar
    kit.decal(D, F, L / 2 - 5, L / 2 + 5, y0 - 0.2, y0 + 13.8, DECO.santamaria, -0.08);
    for (const a of [L / 2 - 7.8, L / 2 + 7.8]) {
      const e0 = a - 2.2, e1 = a + 2.2, ytop = yt + 7.5;
      boxF(S, F, e0, e1, -0.6, 0.8, y0 - 1, ytop, STONE);
      kit.decal(D, F, e0 + 0.6, e1 - 0.6, yt + 1.2, yt + 6.8, DECO.belfry, -0.66);
      const Fb = frame(...F.w(e1, 0.8), ...F.w(e0, 0.8)); kit.decal(D, Fb, 0.6, Fb.L - 0.6, yt + 1.2, yt + 6.8, DECO.belfry);
      const P = (aa, bb, y) => { const [x, z] = F.w(aa, bb); return [x, y, z]; };
      for (const bb of [-0.6, 0.8]) tri(S, [P(e0 - 0.2, bb, ytop), P(e1 + 0.2, bb, ytop), P(a, bb, ytop + 1.8)], bb < 0 ? [F.nx, 0, F.nz] : [-F.nx, 0, -F.nz], [[0, 0], [1, 0], [0.5, 0.4]], STONE);
      const sl = Math.hypot(2.4, 1.8);
      for (const sd of [-1, 1]) quad(R, [P(a + sd * 2.4, -0.7, ytop - 0.05), P(a + sd * 2.4, 0.9, ytop - 0.05), P(a, 0.9, ytop + 1.8), P(a, -0.7, ytop + 1.8)], nrm(sd * F.rx * 1.8, 2.4, sd * F.rz * 1.8), [[0, 0], [0.7, 0], [0.7, sl / 2.2], [0, sl / 2.2]], [0.9, 0.85, 0.8]);
      { const [qx, qz] = F.w(a, 0.1); cross(V, qx, ytop + 1.75, qz, 0.8); }
    }
    tower(L - 6.5, L - 0.5, 0.5, 6.5, yt + 3.5, [yt + 3.5]);
  } else if (k === 'hospital') {
    // façana llarga i austera, portada amb Santiago Matamoros, torres als extrems (la de llevant amb cúpula
    // de ceràmica vidriada blava i blanca), cornisa i les torres de la capella al mig
    ringCornice(yt + 0.1, 0.6, 0.7);
    const tw = 8.5, tH = y0 + 27, bands = [y0 + 13.5, y0 + 20.5, tH];
    for (const [a0, glazed] of [[-1, true], [L - tw + 1, false]]) {
      tower(a0, a0 + tw, -1, tw - 1, tH, bands);
      for (const [yy, cell] of [[y0 + 15, DECO.window], [y0 + 22, DECO.arms]]) kit.decal(D, F, a0 + tw / 2 - 1.2, a0 + tw / 2 + 1.2, yy, yy + (cell === DECO.window ? 4 : 2.6), cell, -1.06);
      const [tx, tz] = F.w(a0 + tw / 2, tw / 2 - 1);
      if (glazed) {
        prism(S, tx, tz, tw / 2 - 0.6, tH, tH + 1.4, 8, STONE, 4.2, Math.PI / 8);
        dome(D, tx, tz, tw / 2 - 0.7, tH + 1.4, 0.95, seg, Math.max(5, seg >> 1), [1, 1, 1], kit.cellUV(DECO.glaze));
        prism(S, tx, tz, 0.9, tH + 1.3 + (tw / 2 - 0.7) * 0.92, tH + 3.4 + (tw / 2 - 0.7) * 0.9, 8, STONE, 4.2); cone(D, tx, tz, 1.15, tH + 3.4 + (tw / 2 - 0.7) * 0.9, 1.2, 8, [1, 1, 1], 0); cross(V, tx, tH + 4.5 + (tw / 2 - 0.7) * 0.9, tz, 0.8);
      } else pyramidF(R, F, a0 - 0.6, a0 + tw + 0.6, -1.6, tw - 0.4, tH, 2.4, [0.92, 0.86, 0.8]);
    }
    // portada (al cos sortint del mig si n'hi ha) i finestres escasses
    const Fp = frame(-404, -313.6, -427, -313.6), yp = H(-415.5, -313.6);
    kit.decal(D, Fp, Fp.L / 2 - 4, Fp.L / 2 + 4, yp - 0.2, yp + 9.8, DECO.hospital, -0.08);
    for (const a of [L * 0.2, L * 0.3, L * 0.7, L * 0.8]) kit.decal(D, F, a - 1, a + 1, y0 + 2, y0 + 5.07, DECO.door, -0.07);
    for (const a of [L / 2 - 7, L / 2 + 7]) { const tb = 24; tower(a - 3, a + 3, tb, tb + 6, y0 + 21, [y0 + 21]); pyramidF(R, F, a - 3.5, a + 3.5, tb - 0.5, tb + 6.5, y0 + 21, 2.4, [0.92, 0.86, 0.8]); }
  } else if (k === 'reloj') {
    // torre quadrada de carreus: impostes, rellotge a les quatre cares, cos de campanes i capitell
    const n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], Lq = Math.hypot(x2 - x1, z2 - z1); if (Lq < 3) continue;
      const nx = (z2 - z1) / Lq * sgn, nz = -(x2 - x1) / Lq * sgn, Fq = (x2 - x1) * nz - (z2 - z1) * nx >= 0 ? frame(x1, z1, x2, z2) : frame(x2, z2, x1, z1);
      const s = Math.min(3.2, Lq * 0.5); kit.decal(D, Fq, Lq / 2 - s / 2, Lq / 2 + s / 2, yt - s - 0.5, yt - 0.5, DECO.clock);
      kit.decal(D, Fq, Lq / 2 - 0.8, Lq / 2 + 0.8, y0 + 5.5, y0 + 8.5, DECO.window);
    }
    ringCornice(yt + 0.1, 0.4, 0.5); ringCornice(y0 + 4.8, 0.25, 0.35);
    // cos de campanes: quadrat centrat, orientat com la primera aresta
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; } cx /= n; cz /= n;
    let ex = p[2] - p[0], ez = p[3] - p[1]; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
    const s = Math.min(el, 8) * 0.36, Fx = cframe(cx, cz, ex, ez, s);
    boxF(S, Fx, 0, 2 * s, 0, 2 * s, yt + 0.1, yt + 4.4, STONE);
    for (const Fs of cfaces(cx, cz, ex, ez, s)) kit.decal(D, Fs, 0.35, Fs.L - 0.35, yt + 0.5, yt + 4.2, DECO.belfry);
    boxF(S, Fx, -0.35, 2 * s + 0.35, -0.35, 2 * s + 0.35, yt + 4.4, yt + 4.9, STONE);
    pyramidF(R, Fx, -0.3, 2 * s + 0.3, -0.3, 2 * s + 0.3, yt + 4.9, 2.6, [0.92, 0.86, 0.8]);
    const Fi = cframe(cx, cz, 1, 0, 0.05); boxF(V, Fi, 0, 0.1, 0, 0.1, yt + 7.2, yt + 9.2, IRON, 0); const Fj = cframe(cx, cz, 1, 0, 0.6); boxF(V, Fj, 0, 1.2, 0.55, 0.65, yt + 8.6, yt + 8.7, IRON, 0);
  } else if (k === 'torres') {
    kit.decal(D, F, L / 2 - 3.5, L / 2 + 3.5, y0 - 0.2, y0 + 10.8, DECO.torres, -0.08);
    for (const a0 of [-0.5, L - 6]) { tower(a0, a0 + 6.5, -0.5, 6, yt + 6, [yt, yt + 6]); kit.decal(D, F, a0 + 2.2, a0 + 4.3, yt + 1.6, yt + 4.6, DECO.window, -0.56); for (let q = 0; q < 4; q++) boxF(S, F, a0 + q * 1.75 - 0.1, a0 + q * 1.75 + 0.8, -0.7, 6.2, yt + 6, yt + 6.9, STONE); }
    ringCornice(yt + 0.1, 0.4, 0.5);
  } else if (k === 'mancera') {
    tower(0, 6.5, 0, 6.5, yt + 9, [yt, yt + 9]);
    boxF(S, F, 0.3, 6.2, 0.3, 6.2, yt + 9, yt + 12.5, STONE); belfryDecals(0.3, 6.2, 0.3, 6.2, yt + 9.3, yt + 12.3, 2);
    pyramidF(R, F, -0.4, 6.9, -0.4, 6.9, yt + 12.5, 2.3, [0.92, 0.86, 0.8]);
    kit.decal(D, F, L * 0.55 - 1.5, L * 0.55 + 1.5, y0, y0 + 4.6, DECO.door, -0.07); kit.decal(D, F, L * 0.55 - 1, L * 0.55 + 1, y0 + 5.2, y0 + 7.6, DECO.arms, -0.07);
    ringCornice(yt + 0.1, 0.45, 0.5);
  } else if (k === 'church') {
    // església del barri: campanar a la cantonada de la façana, porta i finestral
    const sq = Math.max(3.6, Math.min(6, L * 0.24)), a0 = L - sq, ty = yt + sq * 1.5;
    tower(a0, L, 0, sq, ty, [yt, ty]);
    boxF(S, F, a0 + 0.3, L - 0.3, 0.3, sq - 0.3, ty, ty + 4, STONE); belfryDecals(a0 + 0.3, L - 0.3, 0.3, sq - 0.3, ty + 0.3, ty + 3.8, sq > 5 ? 2 : 1);
    boxF(S, F, a0 - 0.15, L + 0.15, -0.15, sq + 0.15, ty + 4, ty + 4.5, STONE);
    pyramidF(R, F, a0 - 0.25, L + 0.25, -0.25, sq + 0.25, ty + 4.5, sq * 0.55, [0.92, 0.86, 0.8]);
    { const [qx, qz] = F.w(L - sq / 2, sq / 2); cross(V, qx, ty + 4.5 + sq * 0.55, qz, 0.8); }
    if (a0 > 4) { kit.decal(D, F, a0 / 2 - 1.5, a0 / 2 + 1.5, y0 - 0.1, y0 + 4.5, DECO.door, -0.07); if (yt - y0 > 11) kit.decal(D, F, a0 / 2 - 1.1, a0 / 2 + 1.1, y0 + 6, y0 + 10.4, DECO.window, -0.07); }
  } else if (k === 'palace') {
    ringCornice(yt + 0.1, 0.5, 0.55);
    kit.decal(D, F, L / 2 - 1.5, L / 2 + 1.5, y0, y0 + 4.6, DECO.door, -0.07); kit.decal(D, F, L / 2 - 1, L / 2 + 1, y0 + 5.2, y0 + 7.6, DECO.arms, -0.07);
  }
}
// marc d'un quadrat de costat 2s centrat a (cx,cz) i girat segons (ex,ez): a, b ∈ [0, 2s]
export function cframe(cx, cz, ex, ez, s) { const nx = -ez, nz = ex; return frame(cx + nx * s - ex * s, cz + nz * s - ez * s, cx + nx * s + ex * s, cz + nz * s + ez * s); }
// les quatre cares (marcs amb la normal cap enfora) d'aquest quadrat
export function cfaces(cx, cz, ex, ez, s) { const out = []; for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), sn = Math.sin(k * Math.PI / 2); const rx = ex * c - ez * sn, rz = ex * sn + ez * c; const nx = -rz, nz = rx; out.push(frame(cx + nx * s - rx * s, cz + nz * s - rz * s, cx + nx * s + rx * s, cz + nz * s + rz * s)); } return out; }

// ---------- detalls genèrics dels edificis ----------
// soportales: arestes de cases que donen a la Corredera de San Fernando / Plaza de Andalucía / Plaza 1º de Mayo
export function arcadeEdges(map) {
  const RE = /corredera de san fernando|^plaza de andaluc|^plaza (del )?(1|primero)º? de mayo/i;
  const segs = [];
  for (const r of map.roads || []) if (r.n && RE.test(r.n)) for (let i = 0; i + 3 < r.p.length; i += 2) segs.push([r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2]);
  const out = new Map(); // índex d'edifici → [aresta i,...]
  const bl = map.buildings || [];
  for (let bi = 0; bi < bl.length; bi++) {
    const b = bl[bi]; if (b.k !== 'house' && b.k !== 'other') continue;
    const p = b.p, n = p.length / 2; let a = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } const sgn = Math.sign(a) || 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 3) continue;
      const nx = (z2 - z1) / L * sgn, nz = -(x2 - x1) / L * sgn, mx = (x1 + x2) / 2 + nx * 2, mz = (z1 + z2) / 2 + nz * 2;
      for (const [ax, az, bx, bz, hw] of segs) {
        if (mx < Math.min(ax, bx) - 12 || mx > Math.max(ax, bx) + 12 || mz < Math.min(az, bz) - 12 || mz > Math.max(az, bz) + 12) continue;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az) * dz) / l2)), d = Math.hypot(mx - ax - dx * t, mz - az - dz * t);
        const along = Math.abs((dx * (x2 - x1) + dz * (z2 - z1)) / (Math.sqrt(l2) * L)); // paral·lela al carrer
        if (d < hw + 5 && along > 0.7) { (out.get(bi) || out.set(bi, []).get(bi)).push(i); break; }
      }
    }
  }
  return out;
}
