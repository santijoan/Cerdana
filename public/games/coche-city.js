// Úbeda al volante: construeix la ciutat 3D a partir de coche-map.json (OpenStreetMap + relleu real).
// Pensat per a la tele antiga: tota la geometria estàtica es fusiona per zones (CH × CH metres) i per material
// (≈5 crides de dibuix per zona), les ombres dels edificis es "couen" a la textura del terra i la feina
// es fa a trossos (await pause()) perquè la tele no es pengi mentre es construeix.
import * as THREE from '/vendor/three.module.min.js';
import * as TX from './coche-tex.js';

export const CH = 160; // mida de cada zona (m)
export const SUN = new THREE.Vector3(-0.68, 0.6, 0.42).normalize(); // cap al sol: tarda daurada, des de l'oest-sud-oest
const pause = () => new Promise((r) => setTimeout(r, 0));

// ---------- relleu ----------
export function terrainSampler(T) {
  const { x0, z0, step, nx, nz, h } = T;
  const get = (i, j) => h[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))] / 10;
  return (x, z) => {
    const fx = (x - x0) / step, fz = (z - z0) / step;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    return get(i, j) * (1 - u) * (1 - v) + get(i + 1, j) * u * (1 - v) + get(i, j + 1) * (1 - u) * v + get(i + 1, j + 1) * u * v;
  };
}

// ---------- utilitats de polígons ----------
const area2 = (p) => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } return a / 2; };
export function pointInPoly(x, z, p) {
  let c = false;
  for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
// Desplaça el polígon cap a dins d (miter limitat). Retorna null si es gira o es fa massa petit.
function inset(p, d, sgn) {
  const n = p.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    let e1x = p[i * 2] - p[a * 2], e1z = p[i * 2 + 1] - p[a * 2 + 1], e2x = p[b * 2] - p[i * 2], e2z = p[b * 2 + 1] - p[i * 2 + 1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1; e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
    // normal cap endins (segons el sentit del polígon)
    const n1x = -e1z * sgn, n1z = e1x * sgn, n2x = -e2z * sgn, n2z = e2x * sgn;
    let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz);
    if (ml < 1e-3) { mx = n1x; mz = n1z; } else { mx /= ml; mz /= ml; }
    const cos = mx * n1x + mz * n1z, k = d / Math.max(0.35, cos);
    out.push(p[i * 2] + mx * k, p[i * 2 + 1] + mz * k);
  }
  const a0 = area2(p), a1 = area2(out);
  if (Math.sign(a0) !== Math.sign(a1) || Math.abs(a1) < Math.abs(a0) * 0.25) return null;
  return out;
}

// ---------- acumulador de geometria ----------
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get vc() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, w, r, g, b) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, w); this.c.push(r, g, b); return this.vc - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    if (!this.i.length) return null;
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    G.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    G.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    G.setIndex(this.vc > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    G.computeBoundingSphere(); G.computeBoundingBox();
    this.p = this.n = this.uv = this.c = this.i = null;
    return G;
  }
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const hex = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const WALL_TINTS = [0xffffff, 0xfbf6ea, 0xf6efdc, 0xf3e7c9, 0xf7f2f0, 0xeee2c4, 0xf0d9a8];
const STONE_TINTS = [0xffffff, 0xf2e3c4, 0xe8d3a6];
const ROOF_TINTS = [0xffffff, 0xe9d2c0, 0xd8b49c, 0xc9b6a6, 0xf0dccb];

// ---------- materials ----------
// Parets encalades: la textura té el pis de dalt (meitat superior) i la planta baixa (meitat inferior);
// v és l'alçada en pisos: per sota d'1 es veu la planta baixa i a partir d'aquí es repeteix el pis.
function wallMaterial(map, lit) {
  const m = new (lit ? THREE.MeshLambertMaterial : THREE.MeshLambertMaterial)({ map, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        // v = pis + 20 × variant (atles de 8 espais de façana apilats: la 0 a dalt del canvas)
        float vi = floor((vMapUv.y + 5.0) / 20.0);
        float fl = vMapUv.y - vi * 20.0;
        float fy = fl < 1.0 ? clamp(fl, 0.0, 1.0) * 0.5 : 0.5 + fract(fl) * 0.5;
        vec2 fuv = vec2(vMapUv.x, (7.0 - vi + clamp(fy, 0.003, 0.997)) * 0.125);
        vec4 sampledDiffuseColor = texture2D( map, fuv );
        diffuseColor *= sampledDiffuseColor;
      #endif`);
  };
  m.customProgramCacheKey = () => 'ubWall8';
  return m;
}
// Terra: textura cuita de tot el mapa (carrers, places, ombres) × detall repetit segons el tipus de paviment
function groundMaterial(base, surf, detail, Q) {
  const m = new THREE.MeshLambertMaterial({ map: base });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tSurf = { value: surf }; sh.uniforms.tDet = { value: detail }; sh.uniforms.detK = { value: Q.detail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv2w;\nvarying vec2 vDet;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvDet = uv2w;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tSurf; uniform sampler2D tDet; uniform float detK; varying vec2 vDet;').replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        vec3 w = texture2D( tSurf, vMapUv ).rgb;
        vec3 dA = texture2D( tDet, vDet * 0.45 ).rgb;
        vec3 dB = texture2D( tDet, vDet * 0.22 ).rgb;
        vec3 dC = texture2D( tDet, vDet * 0.95 ).rgb; // empedrat de còdols petits (com els de l'Úbeda vella)
        float d = w.r * mix(dC.r, dA.r, 0.25) + w.b * dB.b + (1.0 - w.r - w.b) * (0.25 + dA.g * 0.75);
        sampledDiffuseColor.rgb *= mix(1.0, d * 1.55, detK);
        diffuseColor *= sampledDiffuseColor;
      #endif`);
  };
  m.customProgramCacheKey = () => 'ubGround2' + Q.detail;
  return m;
}

// ---------- construcció ----------
// Q: qualitat (vegeu coche-gfx.js). onProg(0..1) per a la barra de càrrega.
export async function buildCity(map, Q, onProg = () => {}) {
  const [minX, minZ, maxX, maxZ] = map.bounds;
  const H = terrainSampler(map.terrain);
  const W = maxX - minX, D = maxZ - minZ;
  const ncx = Math.ceil(W / CH), ncz = Math.ceil(D / CH);
  const chunkOf = (x, z) => Math.max(0, Math.min(ncx - 1, Math.floor((x - minX) / CH))) + Math.max(0, Math.min(ncz - 1, Math.floor((z - minZ) / CH))) * ncx;
  const geos = {}; // clau "mat:chunk" → Geo
  const G = (mat, ch) => (geos[mat + ':' + ch] ||= new Geo());

  // ---- textures ----
  const S = Q.tex;
  const mk = (c, rep = true) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Q.aniso; return t; };
  const tFacade = mk(TX.facade(S)); tFacade.wrapT = THREE.ClampToEdgeWrapping;
  const tStone = mk(TX.ashlar(S)), tTiles = mk(TX.tiles(S));
  const tDet = mk(TX.groundDetail(Math.min(256, S))); tDet.colorSpace = THREE.NoColorSpace;
  await pause(); onProg(0.05);

  // ---- terra cuit: carrers, places, jardins i ombres ----
  // mides en potència de 2 (la tele antiga no ha de redimensionar res en pujar-la): s'hi dibuixa amb px en x
  // i una escala vertical a part (ys), així les línies i els polígons queden bé en desplegar-la sobre el mapa
  const pot = (v) => 2 ** Math.round(Math.log2(Math.max(4, v)));
  const gw = pot(Q.ground), px = gw / W, gh = Math.min(gw, pot(D * px)), ys = (gh / D) / px;
  const gcv = document.createElement('canvas'); gcv.width = gw; gcv.height = gh;
  const g = gcv.getContext('2d');
  const scv = document.createElement('canvas'); scv.width = Math.max(4, gw >> 1); scv.height = Math.max(4, gh >> 1);
  const sg = scv.getContext('2d', { willReadFrequently: true }); // pes del paviment: R empedrat, B lloses
  const aniso = (c) => c.setTransform(1, 0, 0, ys, 0, 0);
  aniso(g); aniso(sg);
  const path = (ctx, p, k, close) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) { const X = (p[i] - minX) * k, Z = (p[i + 1] - minZ) * k; i ? ctx.lineTo(X, Z) : ctx.moveTo(X, Z); } if (close) ctx.closePath(); };
  // fons: terra d'oliverar
  const r = TX.rng(9);
  // soroll de terra amb una rajola de 128 px repetida (molt més barat que milers de rectangles a la tele)
  const tile = (base, dots, n, rad) => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = base; q.fillRect(0, 0, 128, 128); for (let i = 0; i < n; i++) { q.fillStyle = dots[i % dots.length]; q.beginPath(); q.arc(r() * 128, r() * 128, rad * (0.5 + r()), 0, 7); q.fill(); } return g.createPattern(c, 'repeat'); };
  const pDirt = tile('#a89a76', ['#8c7e5a40', '#6f623f33', '#b9ab8840', '#7a6a4a30'], 260, 1.4);
  const pGreen = tile('#7d8f4e', ['#5a6e3466', '#8ea25a55', '#4d602c55'], 120, 3);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = pDirt; g.fillRect(0, 0, gw, gh); g.restore();
  sg.fillStyle = '#000'; sg.fillRect(0, 0, scv.width, scv.height / ys);
  const AREA_COL = { plaza: '#cdbb9c', park: '#7d8f4e', garden: '#7f9450', grass: '#8b9a57', olive: '#a39069', parking: '#8a8580', water: '#5d8fb0' };
  for (const a of map.areas || []) {
    g.fillStyle = AREA_COL[a.k] || '#b0a080'; path(g, a.p, px, true); g.fill();
    if (a.k === 'plaza') { sg.fillStyle = '#0000ff'; path(sg, a.p, px / 2, true); sg.fill(); }
    if (a.k === 'park' || a.k === 'garden' || a.k === 'grass') { g.save(); g.globalAlpha = 0.8; g.fillStyle = pGreen; path(g, a.p, px, true); g.fill(); g.restore(); }
  }
  await pause(); onProg(0.1);
  const ROAD_COL = { asphalt: '#4d4c4f', cobble: '#8d8274', paving: '#c3b49a', dirt: '#a08a66' };
  const roads = map.roads || [];
  const order = { foot: 0, steps: 0, track: 0, ser: 1, liv: 2, res: 2, ped: 2, ter: 3, sec: 4, pri: 5 };
  const sorted = [...roads].sort((a, b) => (order[a.t] || 0) - (order[b.t] || 0));
  g.lineCap = 'round'; g.lineJoin = 'round'; sg.lineCap = 'round'; sg.lineJoin = 'round';
  // vorades (més amples i fosques) i després el paviment
  for (const rd of sorted) { if (rd.t === 'foot' || rd.t === 'steps') continue; g.strokeStyle = rd.s === 'asphalt' ? '#9b9486' : '#6f6558'; g.lineWidth = (rd.w + (rd.s === 'asphalt' ? 2.4 : 0.8)) * px; path(g, rd.p, px); g.stroke(); }
  for (const rd of sorted) {
    g.strokeStyle = rd.t === 'steps' ? '#b9ab92' : ROAD_COL[rd.s] || ROAD_COL.asphalt; g.lineWidth = rd.w * px; path(g, rd.p, px); g.stroke();
    if (rd.s === 'cobble' || rd.s === 'paving' || rd.t === 'steps') { sg.strokeStyle = rd.s === 'cobble' ? '#ff0000' : '#0000ff'; sg.lineWidth = rd.w * px / 2; path(sg, rd.p, px / 2); sg.stroke(); }
    else { sg.strokeStyle = '#000'; sg.lineWidth = rd.w * px / 2; path(sg, rd.p, px / 2); sg.stroke(); }
  }
  // línies discontínues als carrers grans
  g.setLineDash([3 * px, 4 * px]); g.strokeStyle = '#e8e4d8'; g.lineWidth = Math.max(1, 0.18 * px);
  for (const rd of roads) if ((rd.t === 'pri' || rd.t === 'sec' || rd.t === 'ter') && rd.s === 'asphalt' && !rd.o) { path(g, rd.p, px); g.stroke(); }
  g.setLineDash([]);
  await pause(); onProg(0.18);

  // ombres cuites: cada edifici projecta la seva planta desplaçada cap a l'est-nord-est (sol de tarda)
  const shc = document.createElement('canvas'); shc.width = gw; shc.height = gh;
  const sh = shc.getContext('2d'); aniso(sh); sh.fillStyle = '#000';
  const ox = -SUN.x / SUN.y, oz = -SUN.z / SUN.y; // desplaçament de l'ombra per metre d'alçada
  const blds = map.buildings || [];
  for (let bi = 0; bi < blds.length; bi++) {
    const b = blds[bi], hh = Math.min(b.h, 40), steps = Q.shadowSteps;
    for (let k = 0; k <= steps; k++) { const t = hh * k / steps; sh.beginPath(); for (let i = 0; i < b.p.length; i += 2) { const X = (b.p[i] + ox * t - minX) * px, Z = (b.p[i + 1] + oz * t - minZ) * px; i ? sh.lineTo(X, Z) : sh.moveTo(X, Z); } sh.closePath(); sh.fill(); }
    if (bi % 400 === 399) await pause();
  }
  for (const w of map.walls || []) { sh.strokeStyle = '#000'; sh.lineWidth = w.h * Math.hypot(ox, oz) * px; sh.lineCap = 'butt'; sh.beginPath(); for (let i = 0; i < w.p.length; i += 2) { const X = (w.p[i] + ox * w.h / 2 - minX) * px, Z = (w.p[i + 1] + oz * w.h / 2 - minZ) * px; i ? sh.lineTo(X, Z) : sh.moveTo(X, Z); } sh.stroke(); }
  const T = map.trees || [];
  for (let i = 0; i < T.length; i += 2) { sh.beginPath(); sh.ellipse((T[i] + ox * 3 - minX) * px, (T[i + 1] + oz * 3 - minZ) * px, 2.6 * px, 2.2 * px, Math.atan2(oz, ox), 0, 7); sh.fill(); }
  sh.filter = 'none';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.42; g.globalCompositeOperation = 'multiply'; g.drawImage(shc, 0, 0); g.restore();
  // edificis (per sota no es veuen, però al minimapa sí)
  // còpia petita de les ombres per saber si el cotxe és a l'ombra (CPU)
  const SHW = Math.min(512, gw), SHH = Math.round(SHW * gh / gw);
  const shs = document.createElement('canvas'); shs.width = SHW; shs.height = SHH; const shg = shs.getContext('2d', { willReadFrequently: true }); shg.drawImage(shc, 0, 0, SHW, SHH);
  const shadowData = shg.getImageData(0, 0, SHW, SHH).data;
  shc.width = shc.height = 1;
  const shadowAt = (x, z) => { const i = Math.floor((x - minX) / W * SHW), j = Math.floor((z - minZ) / D * SHH); if (i < 0 || j < 0 || i >= SHW || j >= SHH) return 0; return shadowData[(j * SHW + i) * 4 + 3] / 255; };
  // minimapa (es pinta un cop): plànol net i llegible, com un mapa de carrers (zones verdes, places, carrers
  // blancs amb vora, empedrat del casc antic més càlid, edificis i monuments en ocre)
  const MMW = Q.tier ? 2048 : 1024, mmk = MMW / W, mm = document.createElement('canvas'); mm.width = MMW; mm.height = Math.round(D * mmk);
  const mg = mm.getContext('2d');
  mg.fillStyle = '#e3d8bf'; mg.fillRect(0, 0, mm.width, mm.height);
  const MM_AREA = { plaza: '#f1e8d6', park: '#a9c08a', garden: '#b2c792', grass: '#bccb98', olive: '#cdc39a', parking: '#d9d4cc', water: '#8fb8d6' };
  for (const a of map.areas || []) { mg.fillStyle = MM_AREA[a.k] || '#ddd2b8'; path(mg, a.p, mmk, true); mg.fill(); }
  mg.lineCap = 'round'; mg.lineJoin = 'round';
  const mmW = (rd) => Math.max(1.2, (rd.t === 'foot' || rd.t === 'steps' ? 1.6 : rd.w) * mmk);
  for (const rd of sorted) { if (rd.t === 'foot' || rd.t === 'steps' || rd.t === 'track') continue; mg.strokeStyle = '#8f8169'; mg.lineWidth = mmW(rd) + Math.max(1.5, 1.6 * mmk); path(mg, rd.p, mmk); mg.stroke(); }
  for (const rd of sorted) { mg.strokeStyle = rd.t === 'foot' || rd.t === 'steps' ? '#f6efe2' : rd.t === 'track' ? '#cdb994' : rd.s === 'cobble' ? '#f7ead0' : rd.t === 'pri' || rd.t === 'sec' ? '#fff4c2' : '#ffffff'; mg.lineWidth = mmW(rd); path(mg, rd.p, mmk); mg.stroke(); }
  for (const b of blds) { const mon = b.k === 'church' || b.k === 'monument' || b.k === 'tower'; mg.fillStyle = mon ? '#d6a95a' : '#c9b796'; path(mg, b.p, mmk, true); mg.fill(); mg.strokeStyle = mon ? '#a87a35' : '#b09d7b'; mg.lineWidth = 0.8; mg.stroke(); }
  await pause(); onProg(0.28);

  // superfície per a la física (empedrat / asfalt / lloses / terra) a partir del mapa de pesos
  const SW = scv.width, SH = scv.height, surfData = sg.getImageData(0, 0, SW, SH).data;
  const roadMask = (() => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; const q = c.getContext('2d', { willReadFrequently: true }); aniso(q); q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = '#fff'; for (const rd of roads) { q.lineWidth = rd.w * px / 2; path(q, rd.p, px / 2); q.stroke(); } q.fillStyle = '#fff'; for (const a of map.areas || []) if (a.k === 'plaza' || a.k === 'parking') { path(q, a.p, px / 2, true); q.fill(); } q.setTransform(1, 0, 0, 1, 0, 0); return q.getImageData(0, 0, SW, SH).data; })();
  const surfaceAt = (x, z) => { const i = Math.floor((x - minX) / W * SW), j = Math.floor((z - minZ) / D * SH); if (i < 0 || j < 0 || i >= SW || j >= SH) return 'dirt'; const o = (j * SW + i) * 4; if (roadMask[o] < 100) return 'dirt'; return surfData[o] > 120 ? 'cobble' : surfData[o + 2] > 120 ? 'paving' : 'asphalt'; };

  const tBase = new THREE.CanvasTexture(gcv); tBase.colorSpace = THREE.SRGBColorSpace; tBase.anisotropy = Q.aniso; tBase.minFilter = THREE.LinearMipmapLinearFilter;
  tBase.onUpdate = () => { gcv.width = gcv.height = 1; tBase.onUpdate = null; }; // allibera memòria un cop pujada
  const tSurf = new THREE.CanvasTexture(scv); tSurf.colorSpace = THREE.NoColorSpace; tSurf.onUpdate = () => { scv.width = scv.height = 1; tSurf.onUpdate = null; };

  // ---- malla del terreny (per zones) ----
  const TR = map.terrain, st = TR.step;
  const tstep = st * Q.terrainStep;
  for (let cz = 0; cz < ncz; cz++) for (let cx = 0; cx < ncx; cx++) {
    const ch = cx + cz * ncx, gg = G('ground', ch);
    const x0 = minX + cx * CH, z0 = minZ + cz * CH, x1 = Math.min(maxX, x0 + CH), z1 = Math.min(maxZ, z0 + CH);
    const nx = Math.max(1, Math.round((x1 - x0) / tstep)), nz = Math.max(1, Math.round((z1 - z0) / tstep));
    const base = gg.vc;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, y = H(x, z);
      const e = 2, hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e);
      const nl = Math.hypot(hx, 2 * e, hz);
      gg.v(x, y, z, -hx / nl, 2 * e / nl, -hz / nl, (x - minX) / W, 1 - (z - minZ) / D, 1, 1, 1);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i; gg.quad(a, a + nx + 1, a + nx + 2, a + 1); }
  }
  await pause(); onProg(0.35);

  // ---- edificis ----
  const segs = []; // segments de col·lisió [x1, z1, x2, z2]
  const tmpV = (x, z) => new THREE.Vector2(x, z);
  const domes = [];
  for (let bi = 0; bi < blds.length; bi++) {
    const b = blds[bi], p = b.p, n = p.length / 2;
    if (n < 3) continue;
    const a2 = area2(p), sgn = Math.sign(a2) || 1;
    let cx = 0, cz = 0, ymin = 1e9, ymax = -1e9;
    for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; const y = H(p[i * 2], p[i * 2 + 1]); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
    cx /= n; cz /= n;
    const ch = chunkOf(cx, cz), rnd = hash(b.id || String(bi));
    // esglésies, torres i muralles: carreus de pedra; palaus i edificis públics: façana de palau (variant 3);
    // cases: encalades (0, 1) o d'ocre (2), barrejades
    const stone = b.k === 'wall';
    const r2 = hash((b.id || String(bi)) + 'v');
    const church = b.k === 'church' || b.k === 'tower';
    const variant = church ? 4 : b.k === 'monument' || (b.k === 'civic' && r2 < 0.6) ? 3 : r2 < 0.4 ? 0 : r2 < 0.68 ? 1 : r2 < 0.88 ? 2 : 5;
    const tint = hex(stone || church ? STONE_TINTS[Math.floor(rnd * STONE_TINTS.length)] : variant >= 2 ? 0xffffff : WALL_TINTS[Math.floor(rnd * WALL_TINTS.length)]);
    const vOff = variant * 20, fh = church ? 6.6 : 3.3; // alçada de cada "pis" de la textura
    const yb = ymin - 0.8, yt = ymax + Math.max(3, b.h) * (ymax - ymin > 6 ? 0.85 : 1);
    const wg = G(stone ? 'stone' : 'wall', ch);
    // parets
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1];
      const L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.05) continue;
      segs.push(x1, z1, x2, z2);
      // normal cap enfora
      const nx = (z2 - z1) / L * sgn, nz = -(x2 - x1) / L * sgn;
      const e0 = H((x1 + x2) / 2, (z1 + z2) / 2);
      let u1, vb, vt;
      if (stone) { u1 = L / 4.2; vb = (yb - e0) / 4.2; vt = (yt - e0) / 4.2; }
      else { u1 = L < 2.4 ? 0.18 : Math.max(1, Math.round(L / (church ? 7 : variant === 3 ? 4.2 : 3.5))); vb = Math.max(-4.5, (yb - e0) / fh) + vOff; vt = Math.min(14.5, (yt - e0) / fh) + vOff; }
      const ao = 0.62;
      const v0 = wg.v(x1, yb, z1, nx, 0, nz, 0, vb, tint[0] * ao, tint[1] * ao, tint[2] * ao);
      wg.v(x2, yb, z2, nx, 0, nz, u1, vb, tint[0] * ao, tint[1] * ao, tint[2] * ao);
      wg.v(x2, yt, z2, nx, 0, nz, u1, vt, tint[0], tint[1], tint[2]);
      wg.v(x1, yt, z1, nx, 0, nz, 0, vt, tint[0], tint[1], tint[2]);
      if (sgn > 0) wg.quad(v0, v0 + 3, v0 + 2, v0 + 1); else wg.quad(v0, v0 + 1, v0 + 2, v0 + 3);
    }
    // teulada: vessant de teules (anell interior) i terrat pla, o piràmide a les torres
    const rg = G('roof', ch), rt = hex(ROOF_TINTS[Math.floor(rnd * 7) % ROOF_TINTS.length]);
    const big = Math.abs(a2) > 900;
    const isTower = b.k === 'tower';
    const d = isTower ? 0 : b.k === 'church' ? Math.min(4, Math.sqrt(Math.abs(a2)) * 0.18) : Math.min(1.6, Math.sqrt(Math.abs(a2)) * 0.12);
    const rise = isTower ? Math.min(6, Math.sqrt(Math.abs(a2)) * 0.6) : b.k === 'church' ? d * 0.9 : d * 0.75;
    const inner = isTower || d < 0.3 ? null : inset(p, d, sgn);
    const ov = 0.35; // ràfec
    const ring = (outer, innerP, yo, yi) => {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = outer[i * 2], az = outer[i * 2 + 1], bx = outer[j * 2], bz = outer[j * 2 + 1];
        const ix = innerP ? innerP[i * 2] : cx, iz = innerP ? innerP[i * 2 + 1] : cz, jx = innerP ? innerP[j * 2] : cx, jz = innerP ? innerP[j * 2 + 1] : cz;
        const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
        const nx0 = (bz - az) / L * sgn, nz0 = -(bx - ax) / L * sgn;
        const s = Math.hypot((ix + jx) / 2 - (ax + bx) / 2, (iz + jz) / 2 - (az + bz) / 2) || 1;
        const ny = s / Math.hypot(s, yi - yo), nh = (yi - yo) / Math.hypot(s, yi - yo);
        const o = rg.vc;
        rg.v(ax + nx0 * ov, yo - 0.15, az + nz0 * ov, nx0 * nh, ny, nz0 * nh, 0, 0, rt[0] * 0.85, rt[1] * 0.85, rt[2] * 0.85);
        rg.v(bx + nx0 * ov, yo - 0.15, bz + nz0 * ov, nx0 * nh, ny, nz0 * nh, L / 2.2, 0, rt[0] * 0.85, rt[1] * 0.85, rt[2] * 0.85);
        rg.v(jx, yi, jz, nx0 * nh, ny, nz0 * nh, L / 2.2, s / 2.2, rt[0], rt[1], rt[2]);
        rg.v(ix, yi, iz, nx0 * nh, ny, nz0 * nh, 0, s / 2.2, rt[0], rt[1], rt[2]);
        if (sgn > 0) rg.quad(o, o + 3, o + 2, o + 1); else rg.quad(o, o + 1, o + 2, o + 3);
      }
    };
    const cap = (poly, y, col) => {
      const contour = []; for (let i = 0; i < poly.length; i += 2) contour.push(tmpV(poly[i], poly[i + 1]));
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { tris = []; }
      const o = rg.vc;
      for (let i = 0; i < contour.length; i++) rg.v(contour[i].x, y, contour[i].y, 0, 1, 0, contour[i].x / 2.2, contour[i].y / 2.2, col[0], col[1], col[2]);
      for (const t of tris) { const area = (contour[t[1]].x - contour[t[0]].x) * (contour[t[2]].y - contour[t[0]].y) - (contour[t[2]].x - contour[t[0]].x) * (contour[t[1]].y - contour[t[0]].y); if (area < 0) rg.i.push(o + t[0], o + t[1], o + t[2]); else rg.i.push(o + t[0], o + t[2], o + t[1]); }
    };
    if (isTower || (!inner && Math.abs(a2) < 160)) ring(p, null, yt, yt + Math.max(1.2, rise));
    else if (inner) { ring(p, inner, yt, yt + rise); cap(inner, yt + rise, big ? [0.86, 0.8, 0.72] : [rt[0] * 0.95, rt[1] * 0.92, rt[2] * 0.9]); }
    else cap(p, yt, [0.8, 0.74, 0.66]);
    // cúpula de la Sacra Capilla del Salvador i d'altres esglésies grans
    if (b.k === 'church' && Math.abs(a2) > 700 && /salvador|santa mar|san pablo|trinidad|san pedro|san nicol/i.test(b.n || '')) {
      let ex = cx, ez = cz, best = -1e9; for (let i = 0; i < n; i++) if (p[i * 2] > best) { best = p[i * 2]; ex = p[i * 2]; ez = p[i * 2 + 1]; }
      const k = /salvador/i.test(b.n) ? 0.55 : 0.0;
      domes.push({ x: cx + (ex - cx) * k, z: cz + (ez - cz) * k, y: yt + rise, r: Math.min(9, Math.sqrt(Math.abs(a2)) * 0.18), ch, bell: !/salvador/i.test(b.n) });
    }
    if (bi % 250 === 249) { await pause(); onProg(0.35 + 0.4 * bi / blds.length); }
  }
  // cúpules (semiesferes de pedra amb llanterna) i campanars
  for (const dm of domes) {
    const sg2 = G('stone', dm.ch), seg = Q.domeSeg, rings = Math.max(4, seg / 2);
    if (dm.bell) { // campanar quadrat
      const s = dm.r * 0.55, y0 = dm.y - 4, y1 = dm.y + dm.r * 1.6;
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b2 = a + Math.PI / 2; const x1 = dm.x + Math.cos(a) * s, z1 = dm.z + Math.sin(a) * s, x2 = dm.x + Math.cos(b2) * s, z2 = dm.z + Math.sin(b2) * s; const nx = Math.cos(a + Math.PI / 4), nz = Math.sin(a + Math.PI / 4); const o = sg2.v(x1, y0, z1, nx, 0, nz, 0, 0, 1, 1, 1); sg2.v(x2, y0, z2, nx, 0, nz, 1.2, 0, 1, 1, 1); sg2.v(x2, y1, z2, nx, 0, nz, 1.2, (y1 - y0) / 4.2, 1, 1, 1); sg2.v(x1, y1, z1, nx, 0, nz, 0, (y1 - y0) / 4.2, 1, 1, 1); sg2.quad(o, o + 3, o + 2, o + 1); sg2.quad(o, o + 1, o + 2, o + 3); }
      const rg = G('roof', dm.ch), o = rg.vc; rg.v(dm.x, y1 + s * 1.3, dm.z, 0, 1, 0, 0.5, 1, 1, 1, 1);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; rg.v(dm.x + Math.cos(a) * s * 1.5, y1, dm.z + Math.sin(a) * s * 1.5, Math.cos(a), 0.6, Math.sin(a), k / 4, 0, 0.9, 0.9, 0.9); }
      for (let k = 0; k < 4; k++) rg.i.push(o, o + 1 + ((k + 1) % 4), o + 1 + k, o, o + 1 + k, o + 1 + ((k + 1) % 4));
      continue;
    }
    // tambor + cúpula
    const base = sg2.vc, drum = dm.r * 0.5;
    for (let j = 0; j <= rings; j++) {
      const ph = j / rings * Math.PI / 2;
      for (let i = 0; i <= seg; i++) {
        const th = i / seg * Math.PI * 2, cr = Math.cos(ph), sr = Math.sin(ph);
        sg2.v(dm.x + Math.cos(th) * dm.r * cr, dm.y + drum + dm.r * sr * 1.05, dm.z + Math.sin(th) * dm.r * cr, Math.cos(th) * cr, sr, Math.sin(th) * cr, i / seg * 6, j / rings * 2, 0.95, 0.88, 0.75);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i; sg2.quad(a, a + seg + 1, a + seg + 2, a + 1); }
    const db = sg2.vc;
    for (let i = 0; i <= seg; i++) { const th = i / seg * Math.PI * 2; sg2.v(dm.x + Math.cos(th) * dm.r, dm.y - 1, dm.z + Math.sin(th) * dm.r, Math.cos(th), 0, Math.sin(th), i / seg * 6, 0, 0.8, 0.8, 0.8); sg2.v(dm.x + Math.cos(th) * dm.r, dm.y + drum, dm.z + Math.sin(th) * dm.r, Math.cos(th), 0, Math.sin(th), i / seg * 6, drum / 4.2, 1, 1, 1); }
    for (let i = 0; i < seg; i++) { const a = db + i * 2; sg2.quad(a, a + 1, a + 3, a + 2); }
  }
  await pause(); onProg(0.78);

  // ---- muralles ----
  for (const w of map.walls || []) {
    const p = w.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.1) continue;
      segs.push(x1, z1, x2, z2);
      const th = w.h > 4 ? 1.6 : 0.4, nx = (z2 - z1) / L, nz = -(x2 - x1) / L, ch = chunkOf((x1 + x2) / 2, (z1 + z2) / 2), sg2 = G('stone', ch);
      const y1 = H(x1, z1), y2 = H(x2, z2);
      for (const s of [1, -1]) {
        const ox2 = nx * th / 2 * s, oz2 = nz * th / 2 * s;
        const o = sg2.v(x1 + ox2, y1 - 1, z1 + oz2, nx * s, 0, nz * s, 0, 0, 0.7, 0.66, 0.6);
        sg2.v(x2 + ox2, y2 - 1, z2 + oz2, nx * s, 0, nz * s, L / 4.2, 0, 0.7, 0.66, 0.6);
        sg2.v(x2 + ox2, y2 + w.h, z2 + oz2, nx * s, 0, nz * s, L / 4.2, (w.h + 1) / 4.2, 0.92, 0.88, 0.8);
        sg2.v(x1 + ox2, y1 + w.h, z1 + oz2, nx * s, 0, nz * s, 0, (w.h + 1) / 4.2, 0.92, 0.88, 0.8);
        if (s > 0) sg2.quad(o, o + 3, o + 2, o + 1); else sg2.quad(o, o + 1, o + 2, o + 3);
      }
      const o = sg2.v(x1 + nx * th / 2, y1 + w.h, z1 + nz * th / 2, 0, 1, 0, 0, 0, 0.85, 0.8, 0.72); sg2.v(x2 + nx * th / 2, y2 + w.h, z2 + nz * th / 2, 0, 1, 0, L / 4.2, 0, 0.85, 0.8, 0.72); sg2.v(x2 - nx * th / 2, y2 + w.h, z2 - nz * th / 2, 0, 1, 0, L / 4.2, 0.3, 0.85, 0.8, 0.72); sg2.v(x1 - nx * th / 2, y1 + w.h, z1 - nz * th / 2, 0, 1, 0, 0, 0.3, 0.85, 0.8, 0.72);
      sg2.quad(o, o + 3, o + 2, o + 1); sg2.quad(o, o + 1, o + 2, o + 3);
    }
  }

  // ---- arbres (oliveres, tarongers i pins) i fanals: geometria baixa fusionada amb colors de vèrtex ----
  const trees = [];
  const rt = TX.rng(77);
  const ico = new THREE.IcosahedronGeometry(1, 0), icoP = ico.attributes.position, icoI = ico.index ? ico.index.array : null;
  for (let i = 0; i < T.length; i += 2) {
    const x = T[i], z = T[i + 1], y = H(x, z), ch = chunkOf(x, z), vg = G('veg', ch);
    const olive = surfaceAt(x, z) === 'dirt' && rt() < 0.8;
    const hgt = olive ? 2.6 + rt() * 1.2 : 4 + rt() * 3, rad = olive ? 2.2 + rt() * 0.8 : 2 + rt() * 1.4;
    trees.push(x, z);
    // tronc (prisma de 4 cares)
    const tw = olive ? 0.28 : 0.22, tc = olive ? [0.42, 0.37, 0.3] : [0.38, 0.27, 0.18];
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, b2 = a + Math.PI / 2; const nx = Math.cos(a + Math.PI / 4), nz = Math.sin(a + Math.PI / 4); const o = vg.v(x + Math.cos(a) * tw, y - 0.2, z + Math.sin(a) * tw, nx, 0, nz, 0, 0, tc[0] * 0.7, tc[1] * 0.7, tc[2] * 0.7); vg.v(x + Math.cos(b2) * tw, y - 0.2, z + Math.sin(b2) * tw, nx, 0, nz, 0, 0, tc[0] * 0.7, tc[1] * 0.7, tc[2] * 0.7); vg.v(x + Math.cos(b2) * tw * 0.7, y + hgt * 0.6, z + Math.sin(b2) * tw * 0.7, nx, 0, nz, 0, 0, tc[0], tc[1], tc[2]); vg.v(x + Math.cos(a) * tw * 0.7, y + hgt * 0.6, z + Math.sin(a) * tw * 0.7, nx, 0, nz, 0, 0, tc[0], tc[1], tc[2]); vg.quad(o, o + 3, o + 2, o + 1); }
    // copa: icosaedre deformat (dues boles a les oliveres)
    const blobs = olive ? 2 : 1;
    for (let q = 0; q < blobs; q++) {
      const bx = x + (q ? (rt() - 0.5) * rad : 0), bz = z + (q ? (rt() - 0.5) * rad : 0), by = y + hgt * (olive ? 0.75 : 0.72) + (q ? -0.3 : 0);
      const sx = rad * (q ? 0.75 : 1), sy = (olive ? rad * 0.55 : rad * 0.95) * (q ? 0.8 : 1);
      const col = olive ? [0.36 + rt() * 0.06, 0.42 + rt() * 0.06, 0.27] : [0.16 + rt() * 0.07, 0.3 + rt() * 0.09, 0.12];
      const o = vg.vc;
      for (let k = 0; k < icoP.count; k++) {
        const ix = icoP.getX(k), iy = icoP.getY(k), iz = icoP.getZ(k), jh = Math.sin(ix * 12.9898 + iy * 78.233 + iz * 37.719 + i * 0.13 + q) * 43758.5453, j = 0.85 + (jh - Math.floor(jh)) * 0.3, sh2 = 0.7 + 0.3 * (iy + 1) / 2; // mateix desplaçament als vèrtexs compartits (sense esquerdes)
        vg.v(bx + ix * sx * j, by + iy * sy * j, bz + iz * sx * j, ix, iy, iz, 0, 0, col[0] * sh2, col[1] * sh2, col[2] * sh2);
      }
      if (icoI) for (let k = 0; k < icoI.length; k++) vg.i.push(o + icoI[k]); else for (let k = 0; k < icoP.count; k++) vg.i.push(o + k);
      // taronges als tarongers dels carrers
      if (!olive && rt() < 0.5) for (let k = 0; k < 4; k++) { const a = rt() * 7, e = rt() * 1.2 - 0.3; const qx = bx + Math.cos(a) * sx * 0.95, qy = by + e * sy * 0.6, qz = bz + Math.sin(a) * sx * 0.95; const o2 = vg.vc; vg.v(qx, qy + 0.18, qz, 0, 1, 0, 0, 0, 1, 0.55, 0.1); vg.v(qx + 0.16, qy - 0.1, qz, 1, 0, 0, 0, 0, 0.9, 0.45, 0.05); vg.v(qx - 0.16, qy - 0.1, qz + 0.1, -1, 0, 0, 0, 0, 0.9, 0.45, 0.05); vg.i.push(o2, o2 + 1, o2 + 2, o2, o2 + 2, o2 + 1); }
    }
    if (i % 600 === 598) await pause();
  }
  ico.dispose();
  const L = map.lamps || [];
  for (let i = 0; i < L.length; i += 2) {
    const x = L[i], z = L[i + 1], y = H(x, z), vg = G('veg', chunkOf(x, z));
    const box = (x0, y0, z0, sx, sy, sz, c) => boxInto(vg, x0, y0, z0, sx, sy, sz, c);
    box(x, y + 1.8, z, 0.07, 1.8, 0.07, [0.13, 0.13, 0.14]);
    box(x, y + 3.75, z, 0.22, 0.22, 0.22, [0.95, 0.86, 0.6]);
    box(x, y + 4.05, z, 0.28, 0.06, 0.28, [0.12, 0.12, 0.13]);
  }
  await pause(); onProg(0.85);

  // ---- materials i malles ----
  const mats = {
    ground: groundMaterial(tBase, tSurf, tDet, Q),
    wall: wallMaterial(tFacade),
    stone: new THREE.MeshLambertMaterial({ map: tStone, vertexColors: true }),
    roof: new THREE.MeshLambertMaterial({ map: tTiles, vertexColors: true }),
    veg: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };
  const group = new THREE.Group();
  const meshes = [];
  for (const [k, geo] of Object.entries(geos)) {
    const [mat] = k.split(':');
    const B = geo.build(); if (!B) continue;
    if (mat === 'ground') { // coordenades del detall (en metres) com a segon joc d'UV
      const P = B.attributes.position, uv2 = new Float32Array(P.count * 2);
      for (let i = 0; i < P.count; i++) { uv2[i * 2] = P.getX(i) / 2; uv2[i * 2 + 1] = P.getZ(i) / 2; }
      B.setAttribute('uv2w', new THREE.BufferAttribute(uv2, 2));
    }
    for (const a of Object.values(B.attributes)) a.onUpload(function () { this.array = null; }); // allibera la còpia a JS un cop és a la GPU
    B.index.onUpload(function () { this.array = null; });
    const m = new THREE.Mesh(B, mats[mat]);
    m.matrixAutoUpdate = false; m.updateMatrix();
    if (meshes.length % 12 === 11) await pause();
    m.renderOrder = mat === 'ground' ? 0 : 1;
    group.add(m); meshes.push(m);
  }
  await pause(); onProg(0.92);

  // ---- graella de col·lisions ----
  const CELL = 12, gnx = Math.ceil(W / CELL) + 2, gnz = Math.ceil(D / CELL) + 2;
  const cells = new Array(gnx * gnz);
  const S2 = new Float32Array(segs);
  for (let s = 0; s < S2.length; s += 4) {
    const ax = Math.min(S2[s], S2[s + 2]), bx = Math.max(S2[s], S2[s + 2]), az = Math.min(S2[s + 1], S2[s + 3]), bz = Math.max(S2[s + 1], S2[s + 3]);
    const i0 = Math.floor((ax - minX) / CELL) + 1, i1 = Math.floor((bx - minX) / CELL) + 1, j0 = Math.floor((az - minZ) / CELL) + 1, j1 = Math.floor((bz - minZ) / CELL) + 1;
    for (let j = Math.max(0, j0); j <= Math.min(gnz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(gnx - 1, i1); i++) (cells[j * gnx + i] ||= []).push(s);
  }
  // crida cb(x1,z1,x2,z2) per cada segment a prop de (x, z) en un radi r
  const near = (x, z, r, cb) => {
    const i0 = Math.floor((x - r - minX) / CELL) + 1, i1 = Math.floor((x + r - minX) / CELL) + 1, j0 = Math.floor((z - r - minZ) / CELL) + 1, j1 = Math.floor((z + r - minZ) / CELL) + 1;
    const seen = near.seen || (near.seen = new Set()); seen.clear();
    for (let j = Math.max(0, j0); j <= Math.min(gnz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(gnx - 1, i1); i++) {
      const c = cells[j * gnx + i]; if (!c) continue;
      for (const s of c) { if (seen.has(s)) continue; seen.add(s); cb(S2[s], S2[s + 1], S2[s + 2], S2[s + 3]); }
    }
  };
  // ¿el segment de (ax,az) a (bx,bz) creua alguna paret? (càmera i visibilitat)
  const blocked = (ax, az, bx, bz) => {
    let hit = 1;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, rr = Math.hypot(bx - ax, bz - az) / 2 + 1;
    near(mx, mz, rr, (x1, z1, x2, z2) => {
      const dx = bx - ax, dz = bz - az, ex = x2 - x1, ez = z2 - z1, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) return;
      const t = ((x1 - ax) * ez - (z1 - az) * ex) / den, u = ((x1 - ax) * dz - (z1 - az) * dx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < hit) hit = t;
    });
    return hit; // fracció lliure (1 = res al mig)
  };
  // alçada exacta de la malla del terreny (triangles de la zona): per enganxar coses al terra (ruta del GPS)
  // sense que la malla, més basta a la tele (pas de 24 m), les tapi
  const Hm = (x, z) => {
    const ch = chunkOf(x, z), cx = ch % ncx, cz = (ch - cx) / ncx;
    const x0 = minX + cx * CH, z0 = minZ + cz * CH, x1 = Math.min(maxX, x0 + CH), z1 = Math.min(maxZ, z0 + CH);
    const nx = Math.max(1, Math.round((x1 - x0) / tstep)), nz = Math.max(1, Math.round((z1 - z0) / tstep));
    const fx = Math.max(0, Math.min(nx - 1e-6, (x - x0) / (x1 - x0) * nx)), fz = Math.max(0, Math.min(nz - 1e-6, (z - z0) / (z1 - z0) * nz));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const P = (a, b) => H(x0 + (x1 - x0) * a / nx, z0 + (z1 - z0) * b / nz);
    const ha = P(i, j), hb = P(i, j + 1), hc = P(i + 1, j + 1), hd = P(i + 1, j);
    return v >= u ? ha + (hc - hb) * u + (hb - ha) * v : ha + (hd - ha) * u + (hc - hd) * v;
  };
  onProg(1);
  return { group, meshes, mats, textures: [tFacade, tStone, tTiles, tDet, tBase, tSurf], H, Hm, W, D, minX, minZ, maxX, maxZ, ncx, ncz, chunkOf, near, blocked, surfaceAt, shadowAt, minimap: mm, mmk, trees };
}

// caixa (sense la cara de sota) dins d'un acumulador Geo: centre i mitges mides
export function boxInto(vg, x, y, z, sx, sy, sz, c) {
  const F = [
    [[1, 0, 0], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, -1, -1], [-1, 1, -1], [-1, 1, 1]]],
    [[0, 0, 1], [[1, -1, 1], [-1, -1, 1], [-1, 1, 1], [1, 1, 1]]], [[0, 0, -1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]],
    [[0, 1, 0], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]],
  ];
  for (const [[nx, ny, nz], q] of F) {
    const o = vg.vc;
    for (const [a, b, d] of q) vg.v(x + a * sx, y + b * sy, z + d * sz, nx, ny, nz, 0, 0, c[0], c[1], c[2]);
    vg.quad(o, o + 3, o + 2, o + 1);
  }
}
export { Geo };

// Graf de carrers per on poden anar els cotxes (navegació de la missió i trànsit)
// Amb city (blocked), es mesura l'amplada lliure real entre façanes de cada tram: si el cotxe no hi cap (<2,4 m)
// o el tram travessa un edifici (portes, arcs), no entra al graf (ni el GPS ni el trànsit hi van).
export async function roadGraph(map, city) {
  let work = 0;
  const corridor = (x0, z0, x1, z1) => {
    if (!city) return 99;
    if (city.blocked(x0, z0, x1, z1) < 0.999) return 0;
    const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L, nz = (x1 - x0) / L, R = 8;
    let w = 99;
    for (const t of [0.25, 0.5, 0.75]) { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; w = Math.min(w, (city.blocked(x, z, x + nx * R, z + nz * R) + city.blocked(x, z, x - nx * R, z - nz * R)) * R); }
    return w;
  };
  const DRIVE = new Set(['pri', 'sec', 'ter', 'res', 'liv', 'ser', 'ped']);
  const nodes = [], edges = [], key = new Map();
  const node = (x, z) => { const k = Math.round(x * 2) + ',' + Math.round(z * 2); let i = key.get(k); if (i === undefined) { i = nodes.length; key.set(k, i); nodes.push({ x, z, e: [] }); } return i; };
  for (const rd of map.roads || []) {
    if (!DRIVE.has(rd.t) || rd.w < 3.5) continue;
    const p = rd.p; let prev = node(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) {
      const x0 = p[i - 2], z0 = p[i - 1], x1 = p[i], z1 = p[i + 1], L = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.ceil(L / 14));
      for (let s = 1; s <= k; s++) {
        const cur = node(x0 + (x1 - x0) * s / k, z0 + (z1 - z0) * s / k);
        if (cur === prev) continue;
        const d = Math.hypot(nodes[cur].x - nodes[prev].x, nodes[cur].z - nodes[prev].z);
        const cw = corridor(nodes[prev].x, nodes[prev].z, nodes[cur].x, nodes[cur].z);
        if (++work % 400 === 0) await pause(); // no bloquejar la tele
        if (cw < 2.4) { prev = cur; continue; }
        const w = Math.min(rd.w, cw); // amplada útil
        nodes[prev].e.push([cur, d, w, rd.t]); nodes[cur].e.push([prev, d, w, rd.t]); edges.push([prev, cur]);
        prev = cur;
      }
    }
  }
  // es queda amb el component connex més gran
  const comp = new Int32Array(nodes.length).fill(-1); let best = -1, bestN = 0;
  for (let i = 0, c = 0; i < nodes.length; i++) {
    if (comp[i] >= 0) continue;
    const st = [i]; comp[i] = c; let n = 0;
    while (st.length) { const a = st.pop(); n++; for (const [b] of nodes[a].e) if (comp[b] < 0) { comp[b] = c; st.push(b); } }
    if (n > bestN) { bestN = n; best = c; }
    c++;
  }
  const main = nodes.map((_, i) => comp[i] === best);
  // node més proper (força bruta amb graella)
  const CELL = 40, grid = new Map();
  nodes.forEach((n, i) => { if (!main[i]) return; const k = Math.floor(n.x / CELL) + ',' + Math.floor(n.z / CELL); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const nearest = (x, z) => {
    let bi = -1, bd = 1e18;
    for (let rr = 1; rr <= 6 && bi < 0; rr++) {
      const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
      for (let j = gz - rr; j <= gz + rr; j++) for (let i = gx - rr; i <= gx + rr; i++) for (const k of grid.get(i + ',' + j) || []) { const d = (nodes[k].x - x) ** 2 + (nodes[k].z - z) ** 2; if (d < bd) { bd = d; bi = k; } }
    }
    return bi;
  };
  // A* (els carrers amples i les vies principals "pesen" menys: el GPS prefereix anar per fora; els carrerons
  // on el cotxe passa just, i sobretot els seus girs en angle recte, pesen més: s'hi encalla tothom)
  const edgeK = (w, t) => (t === 'ped' ? 1.6 : 1) * (w >= 7 ? 0.85 : w < 3.4 ? 2.6 : w < 4.2 ? 1.6 : 1);
  const path = (from, to) => {
    if (from < 0 || to < 0) return null;
    const N = nodes.length, gS = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
    const tx = nodes[to].x, tz = nodes[to].z;
    gS[from] = 0; push(from, 0);
    while (heap.length) {
      const a = pop(); if (a === to) break; if (closed[a]) continue; closed[a] = 1;
      for (const [b, d, w, t] of nodes[a].e) {
        const cost = d * edgeK(w, t);
        if (gS[a] + cost < gS[b]) { gS[b] = gS[a] + cost; prev[b] = a; push(b, gS[b] + Math.hypot(nodes[b].x - tx, nodes[b].z - tz) * 0.85); }
      }
    }
    if (prev[to] < 0 && from !== to) return null;
    const out = []; for (let k = to; k >= 0; k = prev[k]) { out.push(k); if (k === from) break; }
    return out.reverse();
  };
  // trams més propers a un punt (graella de trams): [{ a, b, t, px, pz, d, L }] ordenats per distància
  const ECELL = 20, egrid = new Map();
  edges.forEach(([a, b], k) => {
    if (!main[a]) return;
    const A = nodes[a], B = nodes[b];
    for (let gx = Math.floor(Math.min(A.x, B.x) / ECELL); gx <= Math.floor(Math.max(A.x, B.x) / ECELL); gx++) for (let gz = Math.floor(Math.min(A.z, B.z) / ECELL); gz <= Math.floor(Math.max(A.z, B.z) / ECELL); gz++) { const kk = gx + ',' + gz; (egrid.get(kk) || egrid.set(kk, []).get(kk)).push(k); }
  });
  const nearestEdges = (x, z, r = 30) => {
    const out = [], seen = new Set();
    for (let gx = Math.floor((x - r) / ECELL); gx <= Math.floor((x + r) / ECELL); gx++) for (let gz = Math.floor((z - r) / ECELL); gz <= Math.floor((z + r) / ECELL); gz++) for (const k of egrid.get(gx + ',' + gz) || []) {
      if (seen.has(k)) continue; seen.add(k);
      const [a, b] = edges[k], A = nodes[a], B = nodes[b], ex = B.x - A.x, ez = B.z - A.z, L2 = ex * ex + ez * ez || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / L2)), px = A.x + ex * t, pz = A.z + ez * t, d = Math.hypot(x - px, z - pz);
      if (d <= r) out.push({ a, b, t, px, pz, d, L: Math.sqrt(L2) });
    }
    return out.sort((p, q) => p.d - q.d);
  };
  // A* amb diversos orígens i destins (cada un amb un cost inicial / final): així la ruta surt del tram on és
  // el cotxe (endavant o enrere segons cap on mira) i arriba al tram on és l'objectiu. seeds/goals: [[node, cost]]
  const pathMulti = (seeds, goals, tx, tz) => {
    const N = nodes.length, gS = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const gExtra = new Map(); for (const [n, c] of goals) if (!gExtra.has(n) || gExtra.get(n) > c) gExtra.set(n, c);
    const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const hh = (i) => Math.hypot(nodes[i].x - tx, nodes[i].z - tz) * 0.85;
    for (const [n, c] of seeds) if (c < gS[n]) { gS[n] = c; prev[n] = -1; push(n, c + hh(n)); }
    let best = Infinity, bestN = -1;
    while (heap.length) {
      const [f, a] = pop(); if (f >= best) break; if (closed[a]) continue; closed[a] = 1;
      if (gExtra.has(a) && gS[a] + gExtra.get(a) < best) { best = gS[a] + gExtra.get(a); bestN = a; }
      for (const [b, d, w, t] of nodes[a].e) {
        const cost = d * edgeK(w, t);
        if (gS[a] + cost < gS[b]) { gS[b] = gS[a] + cost; prev[b] = a; push(b, gS[b] + hh(b)); }
      }
    }
    if (bestN < 0) return null;
    const out = []; for (let k = bestN; k >= 0; k = prev[k]) out.push(k);
    return { nodes: out.reverse(), cost: best };
  };
  // els punts de control de les missions es posen al node del graf més proper (sempre s'hi pot arribar amb cotxe)
  // (preferint un node d'un carrer prou ample, si n'hi ha un a menys de 70 m: als carrerons s'hi encalla tothom)
  const roomy = (i) => nodes[i].e.length > 0 && nodes[i].e.every((e) => e[2] >= 4.2);
  for (const p of map.poi || []) {
    const x = p.rx ?? p.x, z = p.rz ?? p.z; let k = nearest(x, z);
    if (k >= 0 && !roomy(k)) { let bd = 70 * 70, bk = -1; for (let i = 0; i < nodes.length; i++) { if (!main[i] || !roomy(i)) continue; const d = (nodes[i].x - x) ** 2 + (nodes[i].z - z) ** 2; if (d < bd) { bd = d; bk = i; } } if (bk >= 0) k = bk; }
    if (k >= 0) { p.rx = nodes[k].x; p.rz = nodes[k].z; }
  }
  return { nodes, edges, main, nearest, path, nearestEdges, pathMulti };
}
