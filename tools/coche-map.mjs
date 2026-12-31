#!/usr/bin/env node
// coche-map.mjs — genera public/games/coche-map.json (mapa del casco histórico de Úbeda
// para el minijuego de conducción). Descarga OSM (Overpass) + elevación (AWS terrarium z15).
//
// Uso:  node tools/coche-map.mjs [--refresh]
//   MAPWORK=/ruta/scratch  (carpeta de caché y de node_modules con pngjs; por defecto la de abajo)
//   Requiere `npm i pngjs` en $MAPWORK (no en el repo). Descargas con curl (respeta HTTPS_PROXY).
//
// Coordenadas: metros locales, equirectangular alrededor del centro del bbox:
//   x = (lon-lon0)*cos(lat0)*111320   (este +)
//   z = -(lat-lat0)*110540            (SUR +, convención three.js: norte = -z)
// Polígonos (buildings/areas): anillo exterior, sin punto de cierre repetido, y con
//   WINDING CONSISTENTE: Σ(x_i*z_{i+1} - x_{i+1}*z_i) > 0, es decir, sentido HORARIO
//   cuando se dibuja con x a la derecha y z hacia abajo (vista cenital con norte arriba).
// Presupuestos pensados para smart TV antigua: JSON ≤ 1 MB, árboles ≤ 2500, farolas ≤ 700.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'public', 'games', 'coche-map.json');
const WORK = process.env.MAPWORK || '/tmp/claude-0/s/890233748130/scratchpad/mapwork';
const CACHE = path.join(WORK, 'cache');
const REFRESH = process.argv.includes('--refresh');
fs.mkdirSync(CACHE, { recursive: true });
const { PNG } = createRequire(path.join(WORK, 'package.json'))('pngjs');

// ---------- Parámetros ----------
const BBOX = { s: 38.0035, w: -3.3835, n: 38.0155, e: -3.3600 };
const LAT0 = (BBOX.s + BBOX.n) / 2, LON0 = (BBOX.w + BBOX.e) / 2;
const KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110540;
const TERRAIN_STEP = 8, TERRAIN_Z = 15;
const B_SIMPLIFY = 0.5, B_MIN_AREA = 10, LINE_SIMPLIFY = 0.3;
const MAX_TREES = 2500, MAX_LAMPS = 700;

const toX = lon => (lon - LON0) * KX;
const toZ = lat => -(lat - LAT0) * KZ;
const r1 = v => Math.round(v * 10) / 10;
const MINX = toX(BBOX.w), MAXX = toX(BBOX.e), MINZ = toZ(BBOX.n), MAXZ = toZ(BBOX.s);

// ---------- Descargas ----------
function curl(url, file, postData, tries = 6) {
  if (!REFRESH && fs.existsSync(file) && fs.statSync(file).size > 0) return fs.readFileSync(file);
  let wait = 5000;
  for (let i = 0; i < tries; i++) {
    try {
      const args = ['-sS', '-f', '--max-time', '180', '-A', 'ubeda-map-builder/1.0', '-o', file];
      if (postData) args.push('--data-urlencode', 'data@' + postData);
      execFileSync('curl', [...args, url], { stdio: ['ignore', 'inherit', 'inherit'] });
      return fs.readFileSync(file);
    } catch (e) {
      console.warn(`  fallo descargando ${url} (intento ${i + 1}); reintento en ${wait / 1000}s`);
      execFileSync('sleep', [String(wait / 1000)]);
      wait *= 2;
    }
  }
  throw new Error('No se pudo descargar ' + url);
}

function fetchOSM() {
  const b = `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}`;
  const q = `[out:json][timeout:120][bbox:${b}];
(
  way["building"]; relation["building"];
  way["highway"]; way["area:highway"];
  way["barrier"~"^(city_wall|wall|retaining_wall)$"]; way["historic"~"citywalls|city_gate|castle"];
  way["leisure"~"^(park|garden|pitch|playground)$"]; relation["leisure"~"^(park|garden)$"];
  way["landuse"]; relation["landuse"];
  way["amenity"]; way["place"="square"]; relation["place"="square"];
  way["natural"~"^(water|wood|scrub|tree_row|grassland)$"];
  way["tourism"]; way["historic"]; relation["historic"]; relation["tourism"]; relation["amenity"];
  node["natural"="tree"]; node["highway"="street_lamp"];
  node["name"];
);
out geom;`;
  const qf = path.join(CACHE, 'overpass.ql');
  fs.writeFileSync(qf, q);
  // servidor principal y espejos (si uno falla o devuelve 429/504 se prueba el siguiente)
  const EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  for (const ep of EPS) {
    try { const j = JSON.parse(curl(ep, path.join(CACHE, 'osm.json'), qf, 3)); if (j.elements?.length) return j; }
    catch (e) { console.warn('  ' + ep + ': ' + e.message); }
    fs.rmSync(path.join(CACHE, 'osm.json'), { force: true });
  }
  throw new Error('Overpass no disponible');
}

// ---------- Geometría ----------
const signedArea = p => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a / 2; };
function centroid(p) {
  let a = 0, cx = 0, cz = 0; const n = p.length / 2;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; const c = p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; a += c; cx += (p[2 * i] + p[2 * j]) * c; cz += (p[2 * i + 1] + p[2 * j + 1]) * c; }
  if (Math.abs(a) < 1e-6) { let sx = 0, sz = 0; for (let i = 0; i < n; i++) { sx += p[2 * i]; sz += p[2 * i + 1]; } return [sx / n, sz / n]; }
  return [cx / (3 * a), cz / (3 * a)];
}
function pip(x, z, p) {
  let ins = false; const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i], zi = p[2 * i + 1], xj = p[2 * j], zj = p[2 * j + 1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx, qz = az + t * dz;
  return [Math.hypot(px - qx, pz - qz), qx, qz, t];
}
// Douglas-Peucker sobre array de pares [[x,z],...]
function dp(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1])[0]; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function simplifyRing(pts, tol) { // pts sin cierre
  if (pts.length < 4) return pts;
  // partir por el punto más lejano al primero para que DP funcione en anillos
  let far = 0, fd = -1;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = dp(pts.slice(0, far + 1), tol), b = dp([...pts.slice(far), pts[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
// Recorte de polígono contra el rectángulo (Sutherland–Hodgman)
function clipPoly(pts) {
  const edges = [[p => p[0] >= MINX, (a, b) => inter(a, b, 0, MINX)], [p => p[0] <= MAXX, (a, b) => inter(a, b, 0, MAXX)],
                 [p => p[1] >= MINZ, (a, b) => inter(a, b, 1, MINZ)], [p => p[1] <= MAXZ, (a, b) => inter(a, b, 1, MAXZ)]];
  function inter(a, b, k, v) { const t = (v - a[k]) / (b[k] - a[k]); return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; }
  let out = pts;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}
// Recorte de polilínea (Liang–Barsky por segmento) → lista de tramos
function clipLine(pts) {
  const parts = []; let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const dx = x1 - x0, dz = z1 - z0; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0 - MINX], [dx, MAXX - x0], [-dz, z0 - MINZ], [dz, MAXZ - z0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p; if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { if (cur) { parts.push(cur); cur = null; } continue; }
    const a = [x0 + t0 * dx, z0 + t0 * dz], b = [x0 + t1 * dx, z0 + t1 * dz];
    if (!cur) cur = [a];
    cur.push(b);
    if (t1 < 1) { parts.push(cur); cur = null; }
  }
  if (cur) parts.push(cur);
  return parts.filter(p => p.length >= 2);
}
const geomToPts = g => g.filter(Boolean).map(q => [toX(q.lon), toZ(q.lat)]);
const flat = pts => pts.flatMap(([x, z]) => [r1(x), r1(z)]);
function ringFinish(pts, tol, minArea) {
  if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts = pts.slice(0, -1);
  pts = clipPoly(pts); if (pts.length < 3) return null;
  pts = simplifyRing(pts, tol); if (pts.length < 3) return null;
  let p = flat(pts); const a = signedArea(p);
  if (Math.abs(a) < minArea) return null;
  if (a < 0) { const q = []; for (let i = p.length / 2 - 1; i >= 0; i--) q.push(p[2 * i], p[2 * i + 1]); p = q; }
  return p;
}
// Ensambla anillos exteriores de una relación multipolygon
function outerRings(rel) {
  const segs = (rel.members || []).filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => m.geometry.filter(Boolean).map(g => [g.lon, g.lat]));
  const key = p => p[0].toFixed(7) + ',' + p[1].toFixed(7);
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let guard = 0;
    while (key(ring[0]) !== key(ring.at(-1)) && guard++ < 500) {
      const end = key(ring.at(-1)); let found = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (key(s[0]) === end) { ring = ring.concat(s.slice(1)); segs.splice(i, 1); found = true; break; }
        if (key(s.at(-1)) === end) { ring = ring.concat(s.slice().reverse().slice(1)); segs.splice(i, 1); found = true; break; }
      }
      if (!found) break;
    }
    if (ring.length >= 4) rings.push(ring.map(([lon, lat]) => ({ lon, lat })));
  }
  return rings;
}
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Índice espacial simple en rejilla
class Grid {
  constructor(cell = 40) { this.c = cell; this.m = new Map(); }
  add(item, p) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    for (let gx = Math.floor(x0 / this.c); gx <= Math.floor(x1 / this.c); gx++) for (let gz = Math.floor(z0 / this.c); gz <= Math.floor(z1 / this.c); gz++) { const k = gx + ',' + gz; if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(item); } }
  at(x, z) { return this.m.get(Math.floor(x / this.c) + ',' + Math.floor(z / this.c)) || []; }
}

// ---------- Terreno ----------
function lonlatToPix(lon, lat, z) {
  const n = 256 * 2 ** z, s = Math.sin(lat * Math.PI / 180);
  return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}
function buildTerrain() {
  const nx = Math.ceil((MAXX - MINX) / TERRAIN_STEP) + 1, nz = Math.ceil((MAXZ - MINZ) / TERRAIN_STEP) + 1;
  const tiles = new Map();
  const tile = (tx, ty) => {
    const k = tx + '/' + ty; if (tiles.has(k)) return tiles.get(k);
    const f = path.join(CACHE, `terrarium_${TERRAIN_Z}_${tx}_${ty}.png`);
    const png = PNG.sync.read(curl(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${TERRAIN_Z}/${tx}/${ty}.png`, f));
    const hh = new Float32Array(256 * 256);
    for (let i = 0; i < 256 * 256; i++) hh[i] = png.data[4 * i] * 256 + png.data[4 * i + 1] + png.data[4 * i + 2] / 256 - 32768;
    tiles.set(k, hh); return hh;
  };
  const px = (gx, gy) => { const tx = Math.floor(gx / 256), ty = Math.floor(gy / 256); return tile(tx, ty)[(gy - ty * 256) * 256 + (gx - tx * 256)]; };
  const raw = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = MINX + i * TERRAIN_STEP, z = MINZ + j * TERRAIN_STEP;
    const [fx, fy] = lonlatToPix(LON0 + x / KX, LAT0 - z / KZ, TERRAIN_Z);
    const u = fx - 0.5, v = fy - 0.5, x0 = Math.floor(u), y0 = Math.floor(v), a = u - x0, b = v - y0;
    raw[j * nx + i] = px(x0, y0) * (1 - a) * (1 - b) + px(x0 + 1, y0) * a * (1 - b) + px(x0, y0 + 1) * (1 - a) * b + px(x0 + 1, y0 + 1) * a * b;
  }
  const sm = new Float64Array(nx * nz); // suavizado 3x3 (kernel 1-2-1)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let s = 0, w = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const k = (2 - Math.abs(di)) * (2 - Math.abs(dj)); s += raw[jj * nx + ii] * k; w += k;
    }
    sm[j * nx + i] = s / w;
  }
  let mn = Infinity, mx = -Infinity; for (const v of sm) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const min = Math.floor(mn);
  const h = Array.from(sm, v => Math.round((v - min) * 10));
  const at = (x, z) => { const i = Math.max(0, Math.min(nx - 1, Math.round((x - MINX) / TERRAIN_STEP))), j = Math.max(0, Math.min(nz - 1, Math.round((z - MINZ) / TERRAIN_STEP))); return min + h[j * nx + i] / 10; };
  return { t: { x0: r1(MINX), z0: r1(MINZ), step: TERRAIN_STEP, nx, nz, min, h }, max: mx, at };
}

// ---------- Clasificación ----------
const ROAD = { motorway: 'pri', trunk: 'pri', primary: 'pri', motorway_link: 'pri', trunk_link: 'pri', primary_link: 'pri', secondary: 'sec', secondary_link: 'sec', tertiary: 'ter', tertiary_link: 'ter', residential: 'res', unclassified: 'res', living_street: 'liv', service: 'ser', pedestrian: 'ped', footway: 'foot', path: 'foot', cycleway: 'foot', bridleway: 'foot', steps: 'steps', track: 'track' };
const ROAD_W = { pri: 9, sec: 8, ter: 7, res: 6, liv: 5, ser: 4, ped: 6, foot: 2.5, steps: 2.5, track: 3.5 };
const DRIVABLE = new Set(['pri', 'sec', 'ter', 'res', 'liv', 'ser', 'ped']);
// Casco antiguo intramuros aprox. (lat,lon) — calles empedradas por defecto
const OLDTOWN = [[38.0110, -3.3735], [38.0112, -3.3700], [38.0098, -3.3655], [38.0080, -3.3615], [38.0052, -3.3612], [38.0040, -3.3650], [38.0045, -3.3700], [38.0060, -3.3740], [38.0090, -3.3750]].flatMap(([la, lo]) => [toX(lo), toZ(la)]);

function surfaceOf(tags, t, cx, cz) {
  const s = tags.surface || '';
  if (/sett|cobble|paving_stones|unhewn|stone|rock/.test(s)) return 'cobble';
  if (/asphalt|concrete|chipseal/.test(s)) return 'asphalt';
  if (/dirt|gravel|ground|unpaved|compacted|earth|sand|grass|mud|pebble/.test(s)) return 'dirt';
  if (/paved|paving|tiles|brick|wood|metal/.test(s)) return t === 'foot' || t === 'steps' || t === 'ped' ? 'paving' : 'asphalt';
  if (t === 'pri' || t === 'sec' || t === 'ter') return 'asphalt';
  if (t === 'track') return 'dirt';
  if (t === 'foot' || t === 'steps') return pip(cx, cz, OLDTOWN) ? 'cobble' : 'paving';
  return pip(cx, cz, OLDTOWN) ? 'cobble' : 'asphalt';
}
function buildingKind(t) {
  const b = t.building || '';
  if (/^(church|chapel|cathedral|basilica|monastery|convent|temple)$/.test(b) || t.amenity === 'place_of_worship') return 'church';
  if (b === 'tower' || t.man_made === 'tower' || t['tower:type']) return 'tower';
  if (b === 'wall' || t.barrier === 'city_wall') return 'wall';
  if (b === 'palace' || b === 'castle' || t.historic || t.tourism === 'attraction' || t.tourism === 'museum' || t.amenity === 'townhall' || ((b === 'civic' || b === 'public') && (t.heritage || t['heritage:operator']))) return 'monument';
  if (/^(civic|public|school|hospital|government|university|college|kindergarten|train_station|transportation|fire_station)$/.test(b) || /^(school|hospital|library|police|courthouse|bus_station|marketplace|theatre|community_centre)$/.test(t.amenity || '')) return 'civic';
  if (/^(house|residential|apartments|yes|detached|semidetached_house|terrace|dormitory)$/.test(b)) return 'house';
  return 'other';
}
function buildingHeight(t, k, id) {
  const num = v => { const m = /([\d.]+)/.exec(v || ''); return m ? parseFloat(m[1]) : NaN; };
  let h = num(t.height); if (h > 0 && h < 120) return r1(h);
  const lv = num(t['building:levels']); if (lv > 0 && lv < 30) return r1(lv * 3.2 + 1);
  if (k === 'house') return r1(7 + hash(id) * 3);
  if (k === 'church') return 18;
  if (k === 'tower') return 25;
  if (/^(garage|garages|shed|roof|hut|carport|kiosk|cabin|toilets)$/.test(t.building || '')) return 3.5;
  if (k === 'monument') return r1(11 + hash(id) * 3);
  return 8;
}

// ---------- POIs (patrones de nombre) ----------
// Cada entrada: [id, etiqueta, [regex por orden de preferencia]]. Gana el primer regex con coincidencias;
// dentro de él, se prefieren elementos que no son calle y de mayor superficie.
const POIS = [
  ['vazquez_molina', 'Plaza Vázquez de Molina', [/^plaza (de )?v[aá]zquez de molina/i]],
  ['salvador', 'Sacra Capilla del Salvador', [/capilla del salvador/i, /salvador/i]],
  ['santa_maria', 'Santa María de los Reales Alcázares', [/santa mar[ií]a de los reales alc[aá]zares/i]],
  ['ayuntamiento', 'Palacio Vázquez de Molina (Ayuntamiento)', [/palacio (de )?(las cadenas|v[aá]zquez de molina)/i, /^ayuntamiento/i]],
  ['parador', 'Parador (Palacio del Deán Ortega)', [/de[aá]n ortega/i, /parador/i]],
  ['torre_reloj', 'Torre del Reloj', [/torre del reloj/i]],
  ['plaza_andalucia', 'Plaza de Andalucía', [/^plaza de andaluc[ií]a$/i]],
  ['hospital_santiago', 'Hospital de Santiago', [/hospital de santiago/i]],
  ['san_pablo', 'Iglesia de San Pablo', [/^(iglesia de )?san pablo$/i]],
  ['primero_mayo', 'Plaza 1º de Mayo', [/plaza (del )?(1|primero) de mayo/i]],
  ['cobos', 'Palacio de los Cobos', [/palacio (de )?(francisco )?de los cobos/i]],
  ['vela_cobos', 'Palacio Vela de los Cobos', [/vela de los cobos/i]],
  ['andalusi', 'Casa Museo Andalusí', [/andalus[ií]/i]],
  ['puerta_granada', 'Puerta de Granada', [/puerta de granada/i]],
  ['puerta_losal', 'Puerta del Losal', [/puerta del losal/i]],
  ['miradores', 'Redonda de Miradores', [/^miradores$/i, /redonda de miradores/i]],
  ['mirador_san_lorenzo', 'Mirador de San Lorenzo', [/^miradores de san lorenzo$/i, /^mirador de san lorenzo$/i]],
  ['san_pedro', 'Iglesia de San Pedro', [/iglesia de san pedro/i]],
  ['san_nicolas', 'Iglesia de San Nicolás', [/iglesia de san nicol[aá]s/i]],
  ['san_lorenzo', 'Iglesia de San Lorenzo', [/iglesia de san lorenzo/i]],
  ['trinidad', 'Iglesia de la Trinidad', [/iglesia de la (sant[ií]sima )?trinidad/i]],
  ['santo_domingo', 'Iglesia de Santo Domingo', [/^(iglesia de )?santo domingo$/i]],
  ['santa_clara', 'Real Monasterio de Santa Clara', [/(convento|monasterio).*santa clara/i]],
  ['san_juan_cruz', 'Oratorio de San Juan de la Cruz', [/oratorio de san juan de la cruz/i, /museo san juan de la cruz/i]],
  ['calle_real', 'Calle Real', [/^calle real$/i]],
  ['plaza_ayuntamiento', 'Plaza del Ayuntamiento', [/^plaza del ayuntamiento$/i]],
  ['plaza_toros', 'Plaza de Toros', [/plaza de toros/i]],
  ['mercado', 'Mercado de Abastos', [/mercado de abastos/i]],
  ['bus', 'Estación de Autobuses', [/estaci[oó]n de autobuses/i]],
];

// ================= MAIN =================
console.log('Descargando OSM…');
const osm = fetchOSM();
const els = osm.elements;
console.log(`  ${els.length} elementos`);
console.log('Terreno…');
const terr = buildTerrain();

const buildings = [], roads = [], areas = [], walls = [], trees = [], lamps = [];
const named = []; // {name, x, z, tags, area}
const bGrid = new Grid(40);

for (const e of els) {
  const t = e.tags || {};
  const id = (e.type === 'way' ? 'w' : e.type === 'relation' ? 'r' : 'n') + e.id;
  // --- nodos
  if (e.type === 'node') {
    const x = toX(e.lon), z = toZ(e.lat);
    if (x < MINX || x > MAXX || z < MINZ || z > MAXZ) continue;
    if (t.natural === 'tree') trees.push(x, z);
    if (t.highway === 'street_lamp') lamps.push(x, z);
    if (t.name) named.push({ name: t.name, x, z, tags: t, area: 0, id });
    continue;
  }
  const rings = e.type === 'relation' ? outerRings(e) : (e.geometry ? [e.geometry] : []);
  const closed = g => g.length >= 4 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon;
  // --- edificios
  if (t.building && t.building !== 'no' && !t['building:part']) {
    const k = buildingKind(t), h = buildingHeight(t, k, id);
    for (const g of rings) {
      if (!closed(g)) continue;
      const p = ringFinish(geomToPts(g), B_SIMPLIFY, B_MIN_AREA); if (!p) continue;
      const b = { p, h, k }; if (t.name) b.n = t.name; b.id = id;
      buildings.push(b); bGrid.add(b, p);
      if (t.name) { const [cx, cz] = centroid(p); named.push({ name: t.name, x: cx, z: cz, tags: t, area: Math.abs(signedArea(p)), id }); }
    }
    continue;
  }
  // --- murallas / muros
  if (t.barrier === 'city_wall' || t.historic === 'citywalls' || ((t.barrier === 'wall' || t.barrier === 'retaining_wall') && parseFloat(t.height) >= 2)) {
    const isCity = t.barrier === 'city_wall' || t.historic === 'citywalls';
    const h = parseFloat(t.height) > 0 ? parseFloat(t.height) : isCity ? 8 : 2;
    for (const g of rings) for (const part of clipLine(geomToPts(g))) { const pp = dp(part, LINE_SIMPLIFY); if (pp.length >= 2) walls.push({ p: flat(pp), h: r1(h) }); }
    continue;
  }
  // --- áreas
  let ak = null;
  if ((t.highway === 'pedestrian' && (t.area === 'yes' || e.type === 'relation')) || t['area:highway'] === 'pedestrian' || t.place === 'square') ak = 'plaza';
  else if (t.leisure === 'park' || t.natural === 'wood') ak = 'park';
  else if (t.leisure === 'garden') ak = 'garden';
  else if (/^(grass|meadow|village_green|recreation_ground|cemetery)$/.test(t.landuse || '') || /^(scrub|grassland)$/.test(t.natural || '') || /^(pitch|playground)$/.test(t.leisure || '')) ak = 'grass';
  else if (/^(orchard|farmland|vineyard)$/.test(t.landuse || '')) ak = 'olive';
  else if (t.amenity === 'parking' && t.parking !== 'underground') ak = 'parking';
  else if (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin' || t.amenity === 'fountain') ak = 'water';
  if (ak) {
    for (const g of rings) {
      if (!closed(g)) continue;
      const p = ringFinish(geomToPts(g), LINE_SIMPLIFY, 4); if (!p) continue;
      areas.push({ p, k: ak });
      if (t.name) { const [cx, cz] = centroid(p); named.push({ name: t.name, x: cx, z: cz, tags: t, area: Math.abs(signedArea(p)), id }); }
    }
    continue; // una plaza peatonal (area=yes) va como área, no como calle
  }
  // --- calles
  if (t.highway && ROAD[t.highway] && e.type === 'way' && t.area !== 'yes') {
    const ty = ROAD[t.highway];
    let w = parseFloat(t.width); if (!(w > 0 && w < 40)) w = ROAD_W[ty];
    const all = geomToPts(e.geometry || []);
    for (const part of clipLine(all)) {
      const pp = dp(part, LINE_SIMPLIFY); if (pp.length < 2) continue;
      const mid = pp[Math.floor(pp.length / 2)];
      const r = { p: flat(pp), w: r1(w), t: ty, s: surfaceOf(t, ty, mid[0], mid[1]) };
      if (t.name) r.n = t.name;
      if (t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout') r.o = 1;
      roads.push(r);
      if (t.name) named.push({ name: t.name, x: mid[0], z: mid[1], tags: t, area: 0, id, road: true });
    }
    continue;
  }
  if (t.natural === 'tree_row' && e.geometry) { // árboles en hilera: cada 8 m
    for (const part of clipLine(geomToPts(e.geometry))) for (let i = 0; i < part.length - 1; i++) {
      const [ax, az] = part[i], [bx, bz] = part[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < L; d += 8) trees.push(ax + (bx - ax) * d / L, az + (bz - az) * d / L);
    }
    continue;
  }
  if (t.name) { // otros con nombre (atracciones, amenities…)
    for (const g of rings) { const pts = geomToPts(g); if (!pts.length) continue; const p = flat(pts); const [cx, cz] = closed(g) ? centroid(p) : pts[Math.floor(pts.length / 2)]; named.push({ name: t.name, x: cx, z: cz, tags: t, area: closed(g) ? Math.abs(signedArea(p)) : 0, id }); }
  }
}

const insideBuilding = (x, z) => bGrid.at(x, z).some(b => pip(x, z, b.p));

// Quitar footways/steps totalmente dentro de una plaza (se dibuja igualmente)
const plazas = areas.filter(a => a.k === 'plaza');
const aGrid = new Grid(60); plazas.forEach(a => aGrid.add(a, a.p));
let droppedFoot = 0;
for (let i = roads.length - 1; i >= 0; i--) {
  const r = roads[i]; if (r.t !== 'foot' && r.t !== 'steps') continue;
  let allIn = true;
  for (let j = 0; j < r.p.length && allIn; j += 2) if (!aGrid.at(r.p[j], r.p[j + 1]).some(a => pip(r.p[j], r.p[j + 1], a.p))) allIn = false;
  if (allIn) { roads.splice(i, 1); droppedFoot++; }
}

// ---------- Árboles sintéticos ----------
const osmTrees = trees.length / 2;
{
  const synth = [];
  const parks = areas.filter(a => a.k === 'park' || a.k === 'garden'), olives = areas.filter(a => a.k === 'olive');
  const area = a => Math.abs(signedArea(a.p));
  const budget = Math.max(0, MAX_TREES - osmTrees);
  const parkArea = parks.reduce((s, a) => s + area(a), 0), oliveArea = olives.reduce((s, a) => s + area(a), 0);
  let parkN = parkArea / 60, oliveSp = 6.5;
  if (parkN > budget * 0.45) parkN = budget * 0.45;
  const oliveBudget = budget - parkN;
  if (oliveArea / (oliveSp * oliveSp) > oliveBudget) oliveSp = Math.sqrt(oliveArea / Math.max(1, oliveBudget));
  const bboxOf = p => { let a = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { a[0] = Math.min(a[0], p[i]); a[1] = Math.min(a[1], p[i + 1]); a[2] = Math.max(a[2], p[i]); a[3] = Math.max(a[3], p[i + 1]); } return a; };
  const roadGrid = new Grid(40); roads.forEach(r => roadGrid.add(r, r.p));
  const nearRoadFast = (x, z) => roadGrid.at(x, z).some(r => { for (let i = 0; i < r.p.length - 2; i += 2) if (segDist(x, z, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3])[0] < r.w / 2 + 1) return true; return false; });
  for (const a of parks) {
    const n = Math.round(area(a) / parkArea * parkN); const R = rng(Math.floor(hash(a.p.slice(0, 4).join()) * 4e9)); const bb = bboxOf(a.p);
    for (let k = 0, tries = 0; k < n && tries < n * 8; tries++) {
      const x = bb[0] + R() * (bb[2] - bb[0]), z = bb[1] + R() * (bb[3] - bb[1]);
      if (pip(x, z, a.p) && !insideBuilding(x, z) && !nearRoadFast(x, z)) { synth.push(x, z); k++; }
    }
  }
  for (const a of olives) {
    const bb = bboxOf(a.p), off = hash(a.p.slice(0, 2).join()) * oliveSp;
    for (let x = bb[0] + off; x < bb[2]; x += oliveSp) for (let z = bb[1] + off; z < bb[3]; z += oliveSp)
      if (pip(x, z, a.p) && !insideBuilding(x, z) && !nearRoadFast(x, z)) synth.push(x, z);
  }
  // recorte final al presupuesto (determinista: muestreo uniforme)
  const room = MAX_TREES - osmTrees, ns = synth.length / 2;
  for (let i = 0; i < Math.min(room, ns); i++) { const j = Math.floor(i * ns / Math.min(room, ns)); trees.push(synth[2 * j], synth[2 * j + 1]); }
}

// ---------- Farolas sintéticas ----------
const osmLamps = lamps.length / 2;
if (osmLamps < 200) {
  const cand = [];
  const lampRoads = roads.filter(r => r.t === 'ped' || r.t === 'res' || r.t === 'liv');
  for (const r of lampRoads) {
    let acc = 14, side = 1;
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3], L = Math.hypot(bx - ax, bz - az); if (!L) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let d = acc; d < L; d += 28) {
        const cx = ax + (bx - ax) * d / L, cz = az + (bz - az) * d / L;
        for (const f of [0.4, 0.25]) { const x = cx + nx * side * f * r.w, z = cz + nz * side * f * r.w; if (!insideBuilding(x, z)) { cand.push([x, z, Math.hypot(x, z)]); break; } }
        side = -side; acc = d;
      }
      acc = (acc - L) % 28; if (acc < 0) acc += 28;
    }
  }
  // prioridad: más cerca del centro histórico (Vázquez de Molina / Salvador)
  const cx0 = toX(-3.3700), cz0 = toZ(38.0080);
  cand.sort((a, b) => Math.hypot(a[0] - cx0, a[1] - cz0) - Math.hypot(b[0] - cx0, b[1] - cz0));
  for (const c of cand.slice(0, MAX_LAMPS - osmLamps)) lamps.push(c[0], c[1]);
}

// ---------- Utilidades de calles conducibles ----------
const drive = roads.filter(r => DRIVABLE.has(r.t) && r.w >= 4);
function nearestOnRoads(x, z, list, okFn = () => true) {
  let best = null;
  for (const r of list) for (let i = 0; i < r.p.length - 2; i += 2) {
    const [d, qx, qz] = segDist(x, z, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]);
    if ((!best || d < best.d) && okFn(qx, qz)) best = { d, x: qx, z: qz, r, i, dir: [r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]] };
  }
  return best;
}

// ---------- POIs ----------
const poi = [];
const used = new Set();
for (const [pid, label, res] of POIS) {
  let c = [];
  for (const re of res) { c = named.filter(n => re.test(n.name) && !used.has(n.id + n.name)); if (c.length) break; }
  if (!c.length) continue;
  // preferir polígonos grandes no-calle; para calle_real, la calle
  c.sort((a, b) => (pid === 'calle_real' ? (b.road ? 1 : 0) - (a.road ? 1 : 0) : (a.road ? 1 : 0) - (b.road ? 1 : 0)) || b.area - a.area);
  const n = c[0]; used.add(n.id + n.name);
  const rp = nearestOnRoads(n.x, n.z, drive, (qx, qz) => !insideBuilding(qx, qz));
  if (!rp) continue;
  poi.push({ id: pid, n: label, x: r1(n.x), z: r1(n.z), rx: r1(rp.x), rz: r1(rp.z), _src: n.name, _d: rp.d });
}

// ---------- Spawn ----------
const anda = poi.find(p => p.id === 'plaza_andalucia') || poi.find(p => p.id === 'torre_reloj') || { x: toX(-3.3720), z: toZ(38.0105) };
const carRoads = drive.filter(r => r.t !== 'ped');
const sp = nearestOnRoads(anda.x, anda.z, carRoads.filter(r => r.p.length >= 4), (qx, qz) => !insideBuilding(qx, qz));
const dl = Math.hypot(sp.dir[0], sp.dir[1]);
const spawn = { x: r1(sp.x), z: r1(sp.z), a: Math.round(Math.atan2(sp.dir[0] / dl, sp.dir[1] / dl) * 1000) / 1000 };

// ---------- Coches aparcados ----------
const parked = [];
const driveGrid = new Grid(40); drive.forEach(r => driveGrid.add(r, r.p));
{
  const cand = [];
  for (const r of roads.filter(r => r.t === 'res' || r.t === 'ter' || r.t === 'sec')) {
    const off = Math.max(0.6, 0.5 * r.w - 1.1);
    for (let i = 0; i < r.p.length - 2; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3], L = Math.hypot(bx - ax, bz - az);
      if (L < 22) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      for (let d = 10; d < L - 10; d += 15) {
        const side = hash(r.p[0] + ':' + i + ':' + d) < 0.5 ? 1 : -1;
        const x = ax + ux * d + nx * side * off, z = az + uz * d + nz * side * off;
        // huella del coche (4.3 x 1.8 m): esquinas fuera de edificios
        let ok = true;
        for (const [l, s] of [[2.15, 0.9], [2.15, -0.9], [-2.15, 0.9], [-2.15, -0.9], [0, 0]]) if (insideBuilding(x + ux * l + nx * s, z + uz * l + nz * s)) { ok = false; break; }
        // orientado según el sentido de la calle (en lado derecho) o el contrario (lado izquierdo)
        if (ok) cand.push({ x, z, r, a: side < 0 ? Math.atan2(ux, uz) : Math.atan2(-ux, -uz), dc: Math.hypot(x - anda.x, z - anda.z) });
      }
    }
  }
  cand.sort((a, b) => a.dc - b.dc);
  // dos pasadas: primero repartidos (≥110 m) para cubrir todo el mapa, luego relleno (≥30 m)
  for (const minSp of [110, 30]) for (const c of cand) {
    if (parked.length >= 36) break;
    if (c.dc > 900) continue;
    if (Math.hypot(c.x - spawn.x, c.z - spawn.z) < 25) continue;
    if (parked.some(p => Math.hypot(p.x - c.x, p.z - c.z) < minSp)) continue;
    // lejos de cruces: no invadir el eje de otra calle conducible
    const other = nearestOnRoads(c.x, c.z, driveGrid.at(c.x, c.z).filter(r => r !== c.r));
    if (other && other.d < other.r.w / 2 + 3) continue;
    parked.push({ x: r1(c.x), z: r1(c.z), a: Math.round(c.a * 1000) / 1000 });
  }
}

// ---------- Salida ----------
const out = {
  v: 1, attribution: '© OpenStreetMap contributors (ODbL)', origin: { lat: LAT0, lon: LON0 },
  bounds: [r1(MINX), r1(MINZ), r1(MAXX), r1(MAXZ)],
  terrain: terr.t, buildings, roads, areas, walls,
  trees: trees.map(r1), lamps: lamps.map(r1),
  poi: poi.map(({ _src, _d, ...p }) => p), spawn, parked,
};
const json = JSON.stringify(out);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, json);

// ---------- Comprobaciones ----------
console.log('\n== Resumen ==');
console.log(`tamaño: ${(json.length / 1024).toFixed(1)} KB  NaN: ${/NaN|null/.test(json) ? 'SÍ (revisar)' : 'no'}`);
console.log(`terrain ${terr.t.nx}x${terr.t.nz}  elev min ${terr.t.min} max ${terr.max.toFixed(1)} m`);
console.log(`buildings ${buildings.length} (con height/levels tag: ${els.filter(e => e.tags?.building && (e.tags.height || e.tags['building:levels'])).length})`);
console.log(`roads ${roads.length} (foot en plazas eliminados: ${droppedFoot})  areas ${areas.length}  walls ${walls.length}`);
console.log(`trees ${trees.length / 2} (osm ${osmTrees})  lamps ${lamps.length / 2} (osm ${osmLamps})  parked ${parked.length}`);
const tCount = {}; roads.forEach(r => tCount[r.t] = (tCount[r.t] || 0) + 1); console.log('road types', tCount);
const kCount = {}; buildings.forEach(b => kCount[b.k] = (kCount[b.k] || 0) + 1); console.log('building kinds', kCount);
const aCount = {}; areas.forEach(a => aCount[a.k] = (aCount[a.k] || 0) + 1); console.log('area kinds', aCount);
let inB = 0, tot = 0; for (const r of drive) for (let i = 0; i < r.p.length; i += 2) { tot++; if (insideBuilding(r.p[i], r.p[i + 1])) inB++; }
console.log(`vértices de calles conducibles dentro de edificios: ${inB}/${tot}`);
console.log(`spawn dentro de edificio: ${insideBuilding(spawn.x, spawn.z)}  parked dentro: ${parked.filter(p => insideBuilding(p.x, p.z)).length}`);
console.log('POIs:'); for (const p of poi) console.log(`  ${p.id.padEnd(20)} ${p.n.padEnd(42)} ← "${p._src}"  road d=${p._d.toFixed(1)}m  inB=${insideBuilding(p.rx, p.rz)}`);
console.log('faltan:', POIS.filter(([id]) => !poi.find(p => p.id === id)).map(p => p[0]).join(', ') || '-');
const vm = poi.find(p => p.id === 'vazquez_molina'), mir = poi.find(p => p.id === 'miradores');
if (vm) console.log(`altura Pl. Vázquez de Molina: ${terr.at(vm.x, vm.z).toFixed(1)} m`);
if (mir) console.log(`altura Redonda de Miradores: ${terr.at(mir.x, mir.z).toFixed(1)} m`);
console.log(`altura bajo escarpe sur (38.0040,-3.3690): ${terr.at(toX(-3.3690), toZ(38.0040)).toFixed(1)} m`);
console.log(`altura borde sur bbox (38.0036,-3.3690): ${terr.at(toX(-3.3690), toZ(38.0036)).toFixed(1)} m`);
console.log(`salida: ${OUT}`);
