// Genera la geografia de Olivaria (Reinos de Olivaria): cel·les de Voronoi dels centres de les regions
// retallades per una costa dibuixada a mà, fronteres "fetes a mà" (desplaçament de punts mitjans amb llavor
// per aresta, iguals per als dos veïns), el riu, els camins i la decoració de terreny.
// Ús: node tools/conquista-map.mjs  → escriu public/games/conquista-geo.js
import { writeFileSync } from 'node:fs';
import { REGIONS } from '../public/games/conquista-data.js';

const W = 1600, H = 900;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngOf = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// costa (sentit horari)
const COAST0 = [[70, 150], [130, 75], [260, 52], [380, 82], [500, 42], [640, 28], [800, 40], [900, 72], [1040, 55], [1160, 88], [1300, 58], [1450, 70], [1540, 125], [1568, 260], [1538, 380], [1572, 520], [1546, 660], [1562, 800], [1480, 866], [1330, 850], [1180, 872], [1050, 852], [900, 876], [760, 858], [620, 882], [500, 856], [360, 872], [250, 834], [140, 806], [98, 720], [58, 622], [96, 540], [52, 440], [92, 350], [48, 252]];

function wiggle(p, q, depth, amp, seed) {
  // retorna punts interiors de p a q (sense p ni q)
  const r = rngOf(seed);
  const rec = (a, b, d, A) => {
    if (d === 0) return [];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const off = (r() * 2 - 1) * A * L;
    const m = [mx - (dy / L) * off, my + (dx / L) * off];
    return [...rec(a, m, d - 1, A * 0.8), m, ...rec(m, b, d - 1, A * 0.8)];
  };
  return rec(p, q, depth, amp);
}
// costa densa i irregular
const COAST = [];
for (let i = 0; i < COAST0.length; i++) {
  const p = COAST0[i], q = COAST0[(i + 1) % COAST0.length];
  COAST.push(p, ...wiggle(p, q, 4, 0.16, hash('c' + i)));
}

function clip(poly, a, b, c) { // manté a·x + b·y <= c
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length];
    const fp = a * P[0] + b * P[1] - c, fq = a * Q[0] + b * Q[1] - c;
    if (fp <= 0) out.push(P);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
  }
  return out;
}
const S = REGIONS.map((r) => [r.x, r.y]);
const cells = REGIONS.map((r, i) => {
  let poly = COAST.map((p) => p.slice());
  S.forEach((s, j) => {
    if (j === i) return;
    const a = s[0] - S[i][0], b = s[1] - S[i][1];
    const c = (s[0] * s[0] + s[1] * s[1] - S[i][0] * S[i][0] - S[i][1] * S[i][1]) / 2;
    poly = clip(poly, a, b, c);
  });
  return poly;
});
const d2 = (p, s) => (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2;
// arestes interiors: punt mitjà equidistant a i i a un altre j, i aquests dos els més propers
function neighborOf(i, p, q) {
  const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const ds = S.map((s) => Math.sqrt(d2(m, s)));
  const order = ds.map((d, k) => [d, k]).sort((x, y) => x[0] - y[0]);
  const [a, b] = [order[0], order[1]];
  if (Math.abs(a[0] - b[0]) < 0.6 && (a[1] === i || b[1] === i)) return a[1] === i ? b[1] : a[1];
  return -1;
}
const adj = {};
const key = (p) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const paths = {}, mini = {};
const round = (v) => Math.round(v * 10) / 10;
cells.forEach((poly, i) => {
  const pts = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    pts.push(p);
    const j = neighborOf(i, p, q);
    if (j >= 0) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const a = REGIONS[i].id, b = REGIONS[j].id;
      (adj[a] ||= {})[b] = ((adj[a] || {})[b] || 0) + L;
      if (L > 12) {
        const kp = key(p), kq = key(q), fwd = kp < kq;
        const [A, B] = fwd ? [p, q] : [q, p];
        let mid = wiggle(A, B, L > 120 ? 4 : 3, 0.13, hash(kp < kq ? kp + kq : kq + kp));
        if (!fwd) mid = mid.reverse();
        pts.push(...mid);
      }
    }
  }
  const id = REGIONS[i].id;
  paths[id] = 'M' + pts.map((p) => `${round(p[0])} ${round(p[1])}`).join('L') + 'Z';
  mini[id] = 'M' + dp(poly, 7).map((p) => `${Math.round(p[0])} ${Math.round(p[1])}`).join('L') + 'Z';
  cells[i].wig = pts;
});
function dp(pts, eps) { // Douglas-Peucker (tancat)
  const rec = (a) => {
    if (a.length < 3) return a;
    const [p, q] = [a[0], a[a.length - 1]];
    let best = 0, bi = 0;
    for (let k = 1; k < a.length - 1; k++) {
      const x = a[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const d = Math.abs((q[0] - p[0]) * (p[1] - x[1]) - (p[0] - x[0]) * (q[1] - p[1])) / L;
      if (d > best) { best = d; bi = k; }
    }
    if (best <= eps) return [p, q];
    return [...rec(a.slice(0, bi + 1)).slice(0, -1), ...rec(a.slice(bi))];
  };
  let far = 0, fd = 0; pts.forEach((x, k) => { const d = Math.hypot(x[0] - pts[0][0], x[1] - pts[0][1]); if (d > fd) { fd = d; far = k; } });
  return [...rec(pts.slice(0, far + 1)).slice(0, -1), ...rec([...pts.slice(far), pts[0]]).slice(0, -1)];
}

// comprova la veïnatge dissenyada contra la del mapa
let bad = 0;
for (const r of REGIONS) {
  const geo = Object.entries(adj[r.id] || {}).filter(([, L]) => L > 8).map(([k]) => k);
  for (const a of r.adj) if (!geo.includes(a)) { console.log(`✗ ${r.id}–${a}: adjacents al joc però sense frontera`); bad++; }
  for (const g of geo) if (!r.adj.includes(g)) { console.log(`· ${r.id}–${g}: frontera de ${Math.round(adj[r.id][g])}px però no adjacents al joc`); bad++; }
  for (const a of r.adj) if (!REGIONS.find((x) => x.id === a)?.adj.includes(r.id)) { console.log(`✗ ${r.id}→${a} no és simètrica`); bad++; }
}

const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const distEdge = (pt, poly) => { let m = 1e9; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1; let t = ((pt[0] - p[0]) * dx + (pt[1] - p[1]) * dy) / L2; t = Math.max(0, Math.min(1, t)); m = Math.min(m, Math.hypot(pt[0] - p[0] - t * dx, pt[1] - p[1] - t * dy)); } return m; };

// riu: del Lago Espejo, pel Puente Viejo i la Vega fins a Los Molinos i el mar; afluent pel Vado
const RIVER = [[[930, 205], [945, 300], [955, 400], [900, 480], [820, 540], [700, 580], [600, 640], [540, 720], [470, 830], [440, 900]], [[430, 230], [455, 330], [475, 440], [520, 540], [595, 630]]];
const cr = (pts) => { // Catmull-Rom → Bézier
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${p2[1]}`;
  }
  return d;
};
const river = RIVER.map(cr);
const riverPts = RIVER.flatMap((l) => { const o = []; for (let i = 0; i < l.length - 1; i++) for (let t = 0; t < 1; t += 0.1) o.push([l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t]); return o; });

// camins entre centres veïns (corbats una mica)
const roads = [];
for (const r of REGIONS) for (const a of r.adj) if (r.id < a) {
  const b = REGIONS.find((x) => x.id === a), rr = rngOf(hash(r.id + a));
  const mx = (r.x + b.x) / 2, my = (r.y + b.y) / 2, dx = b.x - r.x, dy = b.y - r.y, L = Math.hypot(dx, dy), off = (rr() - 0.5) * 0.25 * L;
  roads.push([r.id, a, `M${r.x} ${r.y}Q${round(mx - (dy / L) * off)} ${round(my + (dx / L) * off)} ${b.x} ${b.y}`]);
}

// decoració per terreny
const DECO = { llanura: ['wheat', 'olive', 'olive', 'field'], bosque: ['tree', 'tree', 'pine', 'tree'], colina: ['hill', 'hill', 'olive', 'rock'], montana: ['mount', 'mount', 'peak', 'rock'], rio: ['reed', 'olive', 'field', 'reed'] };
const deco = [];
REGIONS.forEach((r, i) => {
  const poly = cells[i].wig, rr = rngOf(hash('deco' + r.id));
  const want = r.terr === 'montana' ? 16 : r.terr === 'bosque' ? 26 : 13;
  let n = 0, tries = 0;
  const placed = [];
  while (n < want && tries++ < 900) {
    const x = r.x + (rr() - 0.5) * 360, y = r.y + (rr() - 0.5) * 300, p = [x, y];
    if (!inside(p, poly) || distEdge(p, poly) < 14) continue;
    if (Math.abs(x - r.x) < 85 && y > r.y - 75 && y < r.y + 72) continue; // aldea, nom i exèrcit
    if (riverPts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 22)) continue;
    const kind = DECO[r.terr][Math.floor(rr() * 4)];
    const s = kind === 'mount' || kind === 'peak' ? 0.8 + rr() * 0.6 : 0.7 + rr() * 0.5;
    if (placed.some((q) => Math.hypot(q[0] - x, q[1] - y) < (kind === 'mount' ? 46 : 26))) continue;
    placed.push(p); deco.push([kind, Math.round(x), Math.round(y), Math.round(s * 100) / 100]); n++;
  }
});
deco.sort((a, b) => a[2] - b[2]);
// ones al mar
const waves = [], wr = rngOf(7);
for (let k = 0; k < 400 && waves.length < 34; k++) {
  const x = wr() * W, y = wr() * H, p = [x, y];
  if (inside(p, COAST) || distEdge(p, COAST) < 18) continue;
  if (waves.some((q) => Math.hypot(q[0] - x, q[1] - y) < 60)) continue;
  waves.push([Math.round(x), Math.round(y)]);
}

const coast = 'M' + COAST.map((p) => `${round(p[0])} ${round(p[1])}`).join('L') + 'Z';
const coastMini = 'M' + dp(COAST, 6).map((p) => `${Math.round(p[0])} ${Math.round(p[1])}`).join('L') + 'Z';
const out = `// GENERAT per tools/conquista-map.mjs (no editar a mà)\nexport const GEO = ${JSON.stringify({ W, H, coast, coastMini, cells: paths, mini, river, roads, deco, waves })};\n`;
writeFileSync(new URL('../public/games/conquista-geo.js', import.meta.url), out);
console.log(`conquista-geo.js: ${(out.length / 1024).toFixed(1)} KB, mini ${(JSON.stringify(mini).length / 1024).toFixed(1)} KB, deco ${deco.length}, problemes de veïnatge: ${bad}`);
