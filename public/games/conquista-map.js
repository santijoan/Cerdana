// Reinos de Olivaria (tele): el mapa. La base (pergamí, mar, costa, terrenys, riu, camins, noms) és un SVG
// que es dibuixa UNA vegada i es converteix en <img> (es rasteritza un cop). A sobre: una capa SVG amb el
// color de cada regió, i una capa DOM amb les aldees (sprites SVG que creixen amb els edificis) i els
// exèrcits. Només s'actualitza el que canvia (claus per regió). Animacions: només transform i opacity.
import { GEO } from './conquista-geo.js';
import { REGIONS, R, FACTIONS, NEUTRAL, U, UNITS, sum5 } from './conquista-data.js';

export const sideColor = (s, side) => (side === 'n' ? NEUTRAL.color : side === 'ai' ? FACTIONS.ceniza.color : FACTIONS[s.party.fac[side]]?.color || '#888');
export const sideFac = (s, side) => (side === 'ai' ? 'ceniza' : side === 'n' ? null : s.party.fac[side]);

// ---------- símbols de terreny ----------
const SYM = `
<symbol id="cq-tree" viewBox="-14 -26 28 30"><ellipse cx="0" cy="2" rx="10" ry="3" fill="#3b4a20" opacity=".25"/><rect x="-1.6" y="-6" width="3.2" height="8" fill="#6b4a2b"/><circle cx="0" cy="-13" r="9" fill="#4f7a2d"/><circle cx="-4" cy="-16" r="5.5" fill="#6a9a3a"/><circle cx="3.5" cy="-11" r="4.5" fill="#3f6624"/></symbol>
<symbol id="cq-pine" viewBox="-12 -32 24 36"><ellipse cx="0" cy="2" rx="8" ry="2.5" fill="#2b3a18" opacity=".25"/><rect x="-1.5" y="-4" width="3" height="6" fill="#5a3d22"/><path d="M0-30L9-8H-9Z" fill="#2f5a2a"/><path d="M0-30L9-8H0Z" fill="#244a22"/><path d="M0-20L10 -2H-10Z" fill="#356b30"/><path d="M0-20L10-2H0Z" fill="#2a5527"/></symbol>
<symbol id="cq-olive" viewBox="-12 -20 24 24"><ellipse cx="0" cy="2" rx="8" ry="2.4" fill="#4a4a20" opacity=".22"/><path d="M-1 1Q0-5 -2-8M1 1Q1-5 3-7" stroke="#6b5434" stroke-width="2" fill="none"/><ellipse cx="0" cy="-11" rx="8.5" ry="6" fill="#8a9a5b"/><ellipse cx="-3" cy="-13" rx="4.5" ry="3.4" fill="#a9b77a"/><circle cx="3" cy="-9" r="1.2" fill="#3c4a22"/></symbol>
<symbol id="cq-wheat" viewBox="-14 -12 28 14"><path d="M-12 0Q-6-3 0 0T12 0" stroke="#c9a23a" stroke-width="2" fill="none"/><g stroke="#d9b44a" stroke-width="1.6" stroke-linecap="round"><path d="M-8 0V-8M-4 -1V-10M0 0V-8M4 -1V-10M8 0V-8"/></g><g fill="#e8c766"><ellipse cx="-8" cy="-9" rx="1.4" ry="2.6"/><ellipse cx="-4" cy="-11" rx="1.4" ry="2.6"/><ellipse cx="0" cy="-9" rx="1.4" ry="2.6"/><ellipse cx="4" cy="-11" rx="1.4" ry="2.6"/><ellipse cx="8" cy="-9" rx="1.4" ry="2.6"/></g></symbol>
<symbol id="cq-field" viewBox="-20 -10 40 18"><path d="M-18 4L-6-8L18-6L8 6Z" fill="#cdb76a" opacity=".55"/><path d="M-12-2L12 0M-9-5L15-3M-15 1L9 3" stroke="#a98f45" stroke-width="1" opacity=".6"/></symbol>
<symbol id="cq-hill" viewBox="-26 -16 52 20"><path d="M-24 3Q-12-16 2 3Z" fill="#b39463"/><path d="M-24 3Q-12-16 -10 3Z" fill="#c8ab78"/><path d="M-4 3Q10-12 24 3Z" fill="#a88a58"/><path d="M-4 3Q10-12 8 3Z" fill="#bd9f6c"/></symbol>
<symbol id="cq-mount" viewBox="-34 -46 68 50"><ellipse cx="0" cy="2" rx="30" ry="4" fill="#3a3326" opacity=".22"/><path d="M-32 2L-6-42L26 2Z" fill="#8f8574"/><path d="M-6-42L26 2H2Z" fill="#6f6656"/><path d="M-6-42L-15-27L-9-30L-5-25L0-31L4-27Z" fill="#f4f1ea"/><path d="M8 2L22-22L34 2Z" fill="#7d7363"/><path d="M22-22L34 2H24Z" fill="#62594a"/></symbol>
<symbol id="cq-peak" viewBox="-24 -40 48 44"><path d="M-22 2L0-38L22 2Z" fill="#9b917f"/><path d="M0-38L22 2H4Z" fill="#776d5c"/><path d="M0-38L-8-24L-2-27L2-22L6-27Z" fill="#fbf9f4"/></symbol>
<symbol id="cq-rock" viewBox="-10 -8 20 10"><path d="M-9 2L-6-5L1-7L8-2L9 2Z" fill="#8c8270"/><path d="M1-7L8-2L9 2H2Z" fill="#6c6354"/></symbol>
<symbol id="cq-reed" viewBox="-10 -14 20 16"><g stroke="#5d7a3a" stroke-width="1.5" stroke-linecap="round"><path d="M-6 1Q-7-6-9-11M-2 1V-12M2 1Q3-6 5-10M6 1Q8-4 9-8"/></g><ellipse cx="-2" cy="-12" rx="1.5" ry="3" fill="#7a5a32"/></symbol>
<symbol id="cq-wave" viewBox="-16 -5 32 8"><path d="M-14 1Q-9-4 -4 1T6 1T14 -1" stroke="#cfe8ef" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".7"/></symbol>`;
const TFILL = { llanura: '#d9cf8e', bosque: '#a7b57d', colina: '#d1b57e', montana: '#bdb09a', rio: '#c2cf94' };

let baseURL = null;
export function baseSVG() {
  const labels = REGIONS.map((r) => {
    const big = !!r.cap;
    const nm = r.short.toUpperCase();
    return `<text x="${r.x}" y="${r.y - (r.id === 'ceniza' ? 104 : big ? 92 : 58)}" class="lb${big ? ' cap' : ''}" text-anchor="middle">${nm}</text>`;
  }).join('');
  const deco = GEO.deco.map(([k, x, y, sc]) => {
    const w = { tree: 28, pine: 24, olive: 24, wheat: 28, field: 40, hill: 52, mount: 68, peak: 48, rock: 20, reed: 20 }[k];
    const h = { tree: 30, pine: 36, olive: 24, wheat: 14, field: 18, hill: 20, mount: 50, peak: 44, rock: 10, reed: 16 }[k];
    return `<use href="#cq-${k}" x="${(x - (w * sc) / 2).toFixed(0)}" y="${(y - h * sc).toFixed(0)}" width="${(w * sc).toFixed(0)}" height="${(h * sc).toFixed(0)}"/>`;
  }).join('');
  const waves = GEO.waves.map(([x, y]) => `<use href="#cq-wave" x="${x - 16}" y="${y - 4}" width="32" height="8"/>`).join('');
  const cells = REGIONS.map((r) => `<path d="${GEO.cells[r.id]}" fill="${TFILL[r.terr]}"/>`).join('');
  const roads = GEO.roads.map(([, , d]) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1600 900" width="1600" height="900">
<defs>${SYM}
<radialGradient id="sea" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#4f97a8"/><stop offset=".7" stop-color="#2f6f86"/><stop offset="1" stop-color="#1f4f66"/></radialGradient>
<radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0f05" stop-opacity=".5"/></radialGradient>
<linearGradient id="landsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#5a3a10" stop-opacity=".12"/></linearGradient>
<style>.lb{font:700 21px Georgia,'Times New Roman',serif;letter-spacing:2px;fill:#3b2a14;paint-order:stroke;stroke:#f3e6c4;stroke-width:5px;stroke-linejoin:round}.lb.cap{font-size:24px;fill:#2a1a08}.sea{font:italic 700 30px Georgia,serif;letter-spacing:9px;fill:#cfe6ee;opacity:.75}.ttl{font:700 46px Georgia,serif;letter-spacing:6px;fill:#3b2410}</style>
</defs>
<rect width="1600" height="900" fill="url(#sea)"/>${waves}
<path d="${GEO.coast}" fill="none" stroke="#8fc3cf" stroke-width="26" stroke-linejoin="round" opacity=".45"/>
<path d="${GEO.coast}" fill="none" stroke="#bfe0e6" stroke-width="11" stroke-linejoin="round" opacity=".55"/>
<path d="${GEO.coast}" fill="#d9cf8e"/>
<g>${cells}</g>
<path d="${GEO.coast}" fill="url(#landsh)"/>
<g fill="none" stroke="#b49a63" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" opacity=".75">${roads}</g>
<ellipse cx="878" cy="238" rx="54" ry="24" fill="#5aa2b4" stroke="#3f7f92" stroke-width="3"/><ellipse cx="868" cy="233" rx="30" ry="9" fill="#9fd3de" opacity=".6"/>
<g fill="none" stroke-linecap="round">${GEO.river.map((d, i) => `<path d="${d}" stroke="#3f7f92" stroke-width="${i ? 9 : 15}"/><path d="${d}" stroke="#69adc0" stroke-width="${i ? 5 : 9}"/><path d="${d}" stroke="#b5e0e9" stroke-width="${i ? 1.4 : 2.4}" stroke-dasharray="10 18" opacity=".8"/>`).join('')}</g>
<g>${deco}</g>
<g fill="none" stroke="#5b4422" stroke-width="2.4" stroke-dasharray="7 5" opacity=".55">${REGIONS.map((r) => `<path d="${GEO.cells[r.id]}"/>`).join('')}</g>
<path d="${GEO.coast}" fill="none" stroke="#4a3418" stroke-width="3.4" stroke-linejoin="round"/>
${labels}
<text x="30" y="880" class="sea" transform="rotate(-90 30 880)">MAR DE PONIENTE</text>
<text x="1100" y="893" class="sea" style="font-size:22px">MAR DEL SUR</text>
<g transform="translate(1530 820)"><circle r="40" fill="#efe2bd" stroke="#5b4422" stroke-width="2.5" opacity=".9"/><path d="M0-36L7 0L0 36L-7 0Z" fill="#5b4422"/><path d="M-36 0L0-7L36 0L0 7Z" fill="#8a6a3a"/><path d="M0-36L7 0H-7Z" fill="#b8312f"/><text y="-44" text-anchor="middle" style="font:700 16px Georgia,serif;fill:#3b2410">N</text></g>
<rect width="1600" height="900" fill="url(#vig)"/>
</svg>`;
}
export function baseImg() {
  if (!baseURL) { try { baseURL = URL.createObjectURL(new Blob([baseSVG()], { type: 'image/svg+xml' })); } catch { baseURL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(baseSVG()); } }
  return baseURL;
}

// ---------- aldees ----------
// mida: aldea (0–1 edificis), pueblo (2–3), ciudad (4+). muralla: anell per nivell; torres; maravilla
const HOUSES = [[-22, 6], [20, 8], [-4, 12], [-30, -4], [30, -2], [6, -6], [-14, -10], [16, -14]];
function house(x, y, roof, wall, s = 1, fac) {
  const w = 16 * s, h = 11 * s;
  if (fac === 'ceniza') return `<g transform="translate(${x} ${y})"><path d="M${-w / 2} 0V${-h * 0.6}L0 ${-h * 1.9}L${w / 2} ${-h * 0.6}V0Z" fill="#3a2e3f"/><path d="M0 ${-h * 1.9}L${w / 2} ${-h * 0.6}V0H0Z" fill="#261d2b"/><path d="M${-w / 2 - 2} ${-h * 0.5}L0 ${-h * 2.2}L${w / 2 + 2} ${-h * 0.5}" stroke="#9a8a7a" stroke-width="1.5" fill="none"/><rect x="-2" y="${-h * 0.55}" width="4" height="${h * 0.55}" fill="#e8590c" opacity=".85"/></g>`;
  return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="${wall}"/><rect x="${w / 2 - w * 0.32}" y="${-h}" width="${w * 0.32}" height="${h}" fill="#000" opacity=".12"/><path d="M${-w / 2 - 2} ${-h}L0 ${-h - 9 * s}L${w / 2 + 2} ${-h}Z" fill="${roof}"/><path d="M0 ${-h - 9 * s}L${w / 2 + 2} ${-h}H0Z" fill="#000" opacity=".18"/><rect x="${-2.2 * s}" y="${-h * 0.55}" width="${4.4 * s}" height="${h * 0.55}" fill="#5a3d22"/></g>`;
}
function keep(fac, col, dark) {
  if (fac === 'ceniza') return `<g><path d="M-11 4L-8-58H8L11 4Z" fill="#241a2a"/><path d="M0-58H8L11 4H0Z" fill="#160f1a"/><path d="M-12-58H12L9-66H-9Z" fill="#3a2e3f"/><path d="M-6-66L0-86L6-66Z" fill="#1a1020"/><rect x="-3" y="-46" width="6" height="9" fill="#ff6b3d"/><rect x="-3" y="-28" width="6" height="8" fill="#ff8c42" opacity=".8"/><circle cx="0" cy="-74" r="3" fill="#ff3d2e"/></g>`;
  return `<g><rect x="-10" y="-34" width="20" height="36" fill="#d9ccb0"/><rect x="2" y="-34" width="8" height="36" fill="#000" opacity=".14"/>${[-10, -4, 2, 8].map((x) => `<rect x="${x}" y="-39" width="4" height="5" fill="#d9ccb0"/>`).join('')}<rect x="-3" y="-24" width="6" height="8" rx="3" fill="#3b2a14"/><path d="M0-39V-62" stroke="#4a3418" stroke-width="2"/><path d="M0-62L18-57L0-51Z" fill="${col}"/><path d="M0-57L18-57L0-51Z" fill="${dark}" opacity=".5"/></g>`;
}
function wonder(fac, col) {
  if (fac === 'loma') return `<g transform="translate(44 -2)"><ellipse cx="0" cy="0" rx="20" ry="7" fill="#b8a88a"/><path d="M-20 0V-16A20 7 0 0 1 20 -16V0Z" fill="#e6d8b8"/><g fill="#7a6648">${[-15, -8, -1, 6, 13].map((x) => `<rect x="${x}" y="-13" width="4" height="7" rx="2"/>`).join('')}</g><ellipse cx="0" cy="-16" rx="20" ry="7" fill="none" stroke="#b8a88a" stroke-width="2"/><path d="M0-23V-34" stroke="#4a3418" stroke-width="1.5"/><path d="M0-34L10-31L0-28Z" fill="#f2c12e"/></g>`;
  if (fac === 'plata') return `<g transform="translate(44 4)"><rect x="-3" y="-30" width="6" height="30" fill="#8a8f96"/><circle cx="0" cy="-40" r="18" fill="#c9d4dc"/><circle cx="-8" cy="-46" r="10" fill="#e9eef2"/><circle cx="9" cy="-36" r="9" fill="#aab6c0"/><circle cx="2" cy="-52" r="2" fill="#fff"/><circle cx="-12" cy="-34" r="1.6" fill="#fff"/><circle cx="12" cy="-46" r="1.6" fill="#fff"/></g>`;
  if (fac === 'pena') return `<g transform="translate(44 2)"><path d="M-18 0L-14-22H14L18 0Z" fill="#6a5a4a"/><path d="M0-22H14L18 0H0Z" fill="#4f4236"/><rect x="6" y="-40" width="7" height="20" fill="#5a4a3c"/><path d="M-8-6H8L6-14H-6Z" fill="#ff922b"/><circle cx="9" cy="-46" r="5" fill="#bbb" opacity=".6"/><circle cx="13" cy="-54" r="4" fill="#ccc" opacity=".45"/></g>`;
  return '';
}
export function villageSVG(side, fac, bld = {}, isCap, terr) {
  const n = Object.values(bld).filter(Boolean).length - (bld.muralla ? 1 : 0) - (bld.torre ? 1 : 0);
  const F = fac ? FACTIONS[fac] : null;
  const col = F ? F.color : NEUTRAL.color, dark = F ? F.dark : NEUTRAL.dark;
  const roof = fac === 'plata' ? '#3d7a45' : fac === 'pena' ? '#9a4a1c' : fac === 'loma' ? '#b8432f' : '#8a5a34';
  const wallC = fac === 'plata' ? '#e8eedd' : fac === 'pena' ? '#cdbba0' : '#efe3c6';
  const size = isCap ? Math.min(8, 4 + n) : n >= 4 ? 6 : n >= 2 ? 4 : 2;
  const wl = bld.muralla || 0, tw = bld.torre || 0;
  let houses = '';
  const hs = HOUSES.slice(0, size).map(([x, y], i) => ({ x, y: y + 4, s: isCap ? 1 : 0.9 + (i % 2) * 0.1 })).sort((a, b) => a.y - b.y);
  for (const h of hs) houses += house(h.x, h.y, roof, wallC, h.s, fac);
  const rx = 44 + wl * 3, ry = 22 + wl * 2;
  const wallBack = wl ? `<path d="M${-rx} 6A${rx} ${ry} 0 0 1 ${rx} 6" fill="none" stroke="#7d7466" stroke-width="${4 + wl * 1.6}"/>` : '';
  const wallFront = wl ? `<path d="M${-rx} 6A${rx} ${ry} 0 0 0 ${rx} 6" fill="none" stroke="#9a9182" stroke-width="${5 + wl * 1.8}"/><path d="M${-rx} 2A${rx} ${ry} 0 0 0 ${rx} 2" fill="none" stroke="#b9b0a0" stroke-width="${2 + wl * 0.8}" stroke-dasharray="4 4"/>${wl >= 3 ? `<rect x="-7" y="${ry - 6}" width="14" height="14" fill="#7d7466"/><rect x="-4" y="${ry - 2}" width="8" height="10" rx="4" fill="#3b2a14"/>` : ''}` : '';
  const towers = [[-rx, 4], [rx, 4]].slice(0, tw).map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-6" y="-26" width="12" height="28" fill="#a59c8c"/><rect x="0" y="-26" width="6" height="28" fill="#000" opacity=".15"/><path d="M-8-26L0-38L8-26Z" fill="${dark}"/><rect x="-1.5" y="-20" width="3" height="6" fill="#2a1a08"/></g>`).join('');
  const banner = !isCap && side !== 'n' ? `<path d="M${-rx + 6} -6V-34" stroke="#4a3418" stroke-width="1.6"/><path d="M${-rx + 6} -34L${-rx + 22} -30L${-rx + 6} -25Z" fill="${col}"/>` : '';
  const w = fac && bld.maravilla ? wonder(fac, col) : '';
  return `<svg viewBox="-70 -92 140 124" width="140" height="124">${wallBack}<ellipse cx="0" cy="10" rx="${rx + 4}" ry="${ry * 0.55}" fill="#3a2a10" opacity=".18"/>${houses}${isCap ? keep(fac, col, dark) : ''}${w}${towers}${wallFront}${banner}</svg>`;
}

// ---------- muntatge ----------
export function mountMap(el) {
  el.innerHTML = `<div class="cq-map"><img class="cq-base" alt="" src="${baseImg()}">
    <svg class="cq-own" viewBox="0 0 1600 900">${REGIONS.map((r) => `<path data-r="${r.id}" d="${GEO.cells[r.id]}"/>`).join('')}</svg>
    <svg class="cq-fx" viewBox="0 0 1600 900"><defs><marker id="cqAh" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><g id="cqArrows"></g></svg>
    <div class="cq-layer">${REGIONS.map((r) => `<div class="cq-v" data-r="${r.id}" style="left:${r.x}px;top:${r.y - 8}px"><div class="cq-vs"></div></div><div class="cq-ar" data-r="${r.id}" style="left:${r.x}px;top:${r.y + 42}px"></div>`).join('')}<div id="cqFloat"></div></div></div>`;
  const q = (s) => el.querySelector(s);
  return {
    el, own: q('.cq-own'), arrows: q('#cqArrows'), float: q('#cqFloat'), layer: q('.cq-layer'),
    vk: {}, ak: {}, ok: {},
  };
}
// actualitza colors, aldees i exèrcits (només el que ha canviat)
export function updateMap(M, s, ctx, hideArmies = false) {
  const G = s.party;
  for (const r of REGIONS) {
    const side = G.own[r.id], col = sideColor(s, side);
    const ok = side + col;
    if (M.ok[r.id] !== ok) {
      M.ok[r.id] = ok;
      const p = M.own.querySelector(`[data-r="${r.id}"]`);
      p.setAttribute('fill', col); p.setAttribute('class', side === 'n' ? 'n' : side === 'ai' ? 'ai' : 'h');
    }
    const fac = sideFac(s, side), b = G.bld[r.id] || {};
    const isCap = !!r.cap;
    const vk = side + JSON.stringify(b);
    if (M.vk[r.id] !== vk) {
      const box = M.layer.querySelector(`.cq-v[data-r="${r.id}"]`);
      const grew = M.vk[r.id] !== undefined;
      M.vk[r.id] = vk;
      box.firstElementChild.innerHTML = villageSVG(side, fac, b, isCap, r.terr);
      if (grew) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
    }
    const a = G.army[r.id] || [0, 0, 0, 0, 0];
    const ak = hideArmies ? 'h' : side + a.join(',') + (G.heroOut ? '' : '');
    if (M.ak[r.id] !== ak) {
      M.ak[r.id] = ak;
      const box = M.layer.querySelector(`.cq-ar[data-r="${r.id}"]`);
      box.innerHTML = hideArmies ? '' : tokenHTML(s, side, a);
      box.style.setProperty('--tc', col);
    }
  }
}
export function tokenHTML(s, side, a) {
  const n = sum5(a);
  if (!n && !a[4]) return '';
  const F = sideFac(s, side);
  const em = F ? FACTIONS[F].emblem : '🏘️';
  const parts = U.slice(0, 4).map((u, k) => (a[k] ? `<i>${UNITS[u].e}${a[k]}</i>` : '')).join('');
  return `<div class="cq-tok ${side === 'n' ? 'n' : ''}"><b class="cq-em">${a[4] ? '👑' : em}</b><b class="cq-n">${n}</b><span class="cq-mix">${parts}</span></div>`;
}
// fletxes i fitxes que marxen
export function marchArrows(M, s, moves, lite) {
  const pts = (id) => R[id];
  M.arrows.innerHTML = moves.map((m) => {
    const a = pts(m.f), b = pts(m.t), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
    const sx = a.x + (dx / L) * 40, sy = a.y + 30 + (dy / L) * 20, ex = b.x - (dx / L) * 46, ey = b.y + 30 - (dy / L) * 26;
    const mx = (sx + ex) / 2 - dy * 0.12, my = (sy + ey) / 2 + dx * 0.12 - 18;
    return `<path class="cq-arrow" d="M${sx} ${sy}Q${mx} ${my} ${ex} ${ey}" stroke="${sideColor(s, m.team)}" marker-end="url(#cqAh)"/>`;
  }).join('');
  M.float.innerHTML = moves.map((m, i) => {
    const a = pts(m.f), b = pts(m.t), F = sideFac(s, m.team);
    return `<div class="cq-mtok" style="left:${a.x}px;top:${a.y + 40}px;--dx:${b.x - a.x}px;--dy:${b.y - a.y}px;--d:${(i % 6) * 0.12}s;--tc:${sideColor(s, m.team)}"><b>${m.h ? '👑' : F ? FACTIONS[F].emblem : ''}</b>${m.n}</div>`;
  }).join('');
}
export function clearFx(M) { M.arrows.innerHTML = ''; M.float.innerHTML = ''; }
export function floaters(M, list) {
  M.float.innerHTML = list.map((f, i) => `<div class="cq-float" style="left:${f.x}px;top:${f.y}px;--d:${i * 0.15}s">${f.html}</div>`).join('');
}
export function flash(M, ids, cls = 'flash') {
  for (const id of ids) {
    const p = M.own.querySelector(`[data-r="${id}"]`);
    if (!p) continue;
    p.classList.remove(cls); void p.getBoundingClientRect(); p.classList.add(cls);
  }
}
