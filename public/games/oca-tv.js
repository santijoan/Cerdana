// Joc de l'oca a la tele: tauler clàssic en espiral (63 caselles cap al jardí del centre), dibuixat una sola
// vegada en un SVG (lleuger per a les Smart TV); només es mouen les fitxes, amb transform (salt casella a casella).
import { OCA_END, cellInfo, SPECIAL, OQUES, WELL } from './oca-data.js';

// ---------- geometria: graella de 12×8 caselles de 100 unitats, dues voltes en espiral cap a dins ----------
const W = 12, H = 8, U = 100, VBW = W * U, VBH = H * U;
const RING = (() => {
  const out = [];
  let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
  for (let r = 0; r < 2; r++) {
    for (let x = x0; x <= x1; x++) out.push([x, y1]);           // a baix, cap a la dreta
    for (let y = y1 - 1; y >= y0; y--) out.push([x1, y]);       // a la dreta, cap amunt
    for (let x = x1 - 1; x >= x0; x--) out.push([x, y0]);       // a dalt, cap a l'esquerra
    for (let y = y0 + 1; y < y1; y++) out.push([x0, y]);        // a l'esquerra, cap avall
    x0++; y0++; x1--; y1--;
  }
  return out; // 64 posicions: 0..62 són caselles; la 64a és l'entrada al jardí
})();
const GATE = RING[63];
const GARDEN = { x: 2 * U, y: 2 * U, w: 8 * U, h: 4 * U }; // la 63
// centre (en unitats del viewBox) on va una fitxa a la casella n
function cellC(n) {
  if (n >= OCA_END) return { x: GARDEN.x + GARDEN.w * 0.74, y: GARDEN.y + GARDEN.h * 0.62 };
  const [x, y] = RING[n];
  return { x: (x + 0.5) * U, y: (y + 0.56) * U };
}

// ---------- dibuixos (originals, plans, sense filtres) ----------
const INK = '#3b2412';
const DEFS = `<defs>
  <symbol id="og" viewBox="0 0 100 100"><!-- oca -->
    <path d="M18 58 L6 50 L12 66 Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M16 62 C16 48 34 44 50 50 L62 52 C74 54 82 60 82 68 C82 78 68 84 50 84 C30 84 16 76 16 62 Z" fill="#fff" stroke="${INK}" stroke-width="3.2"/>
    <path d="M30 62 C40 54 56 56 64 64 C54 72 40 72 30 62 Z" fill="#e9e1cf" stroke="${INK}" stroke-width="2.4"/>
    <path d="M64 56 C60 42 56 30 62 20" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>
    <path d="M64 56 C60 42 56 30 62 20" fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round"/>
    <circle cx="65" cy="19" r="8.5" fill="#fff" stroke="${INK}" stroke-width="3"/>
    <path d="M72 15 L88 20 L72 25 Z" fill="#f28c1c" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="67" cy="17" r="2" fill="${INK}"/>
    <path d="M42 84 L40 94 M40 94 L34 96 M40 94 L46 96 M56 84 L58 94 M58 94 L52 96 M58 94 L64 96" stroke="#f28c1c" stroke-width="3.2" stroke-linecap="round"/>
  </symbol>
  <symbol id="obr" viewBox="0 0 100 100"><!-- puente -->
    <path d="M4 82 Q16 76 28 82 T52 82 T76 82 T100 82" fill="none" stroke="#3d86c6" stroke-width="4"/>
    <path d="M4 92 Q16 86 28 92 T52 92 T76 92 T100 92" fill="none" stroke="#3d86c6" stroke-width="4"/>
    <path d="M6 74 L6 52 Q50 14 94 52 L94 74 L78 74 Q78 46 50 46 Q22 46 22 74 Z" fill="#c07a3a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M6 52 Q50 14 94 52" fill="none" stroke="${INK}" stroke-width="3"/>
    <path d="M18 42 L18 32 M34 33 L34 23 M50 30 L50 20 M66 33 L66 23 M82 42 L82 32 M10 47 Q50 6 90 47" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  </symbol>
  <symbol id="opo" viewBox="0 0 100 100"><!-- posada -->
    <rect x="20" y="44" width="60" height="44" fill="#f3d19c" stroke="${INK}" stroke-width="3"/>
    <path d="M12 48 L50 16 L88 48 Z" fill="#b8432a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="42" y="62" width="16" height="26" rx="2" fill="#7a4a24" stroke="${INK}" stroke-width="2.5"/>
    <rect x="26" y="54" width="12" height="12" fill="#ffe680" stroke="${INK}" stroke-width="2.5"/>
    <rect x="62" y="54" width="12" height="12" fill="#ffe680" stroke="${INK}" stroke-width="2.5"/>
    <path d="M80 30 L94 30 M88 30 L88 36" stroke="${INK}" stroke-width="2.5"/><rect x="82" y="36" width="13" height="11" rx="2" fill="#fff4d6" stroke="${INK}" stroke-width="2.2"/>
    <path d="M85 42 L92 42 M88.5 38 L88.5 45" stroke="#b8432a" stroke-width="2"/>
  </symbol>
  <symbol id="odi" viewBox="0 0 100 100"><!-- dados -->
    <g transform="rotate(-14 34 58)"><rect x="12" y="36" width="44" height="44" rx="9" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <circle cx="24" cy="48" r="4.5" fill="#c62828"/><circle cx="34" cy="58" r="4.5" fill="#c62828"/><circle cx="44" cy="68" r="4.5" fill="#c62828"/></g>
    <g transform="rotate(12 68 44)"><rect x="46" y="22" width="44" height="44" rx="9" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <circle cx="58" cy="34" r="4.5" fill="${INK}"/><circle cx="78" cy="34" r="4.5" fill="${INK}"/><circle cx="58" cy="54" r="4.5" fill="${INK}"/><circle cx="78" cy="54" r="4.5" fill="${INK}"/></g>
  </symbol>
  <symbol id="owe" viewBox="0 0 100 100"><!-- pozo -->
    <path d="M24 30 L24 60 M76 30 L76 60" stroke="#6b4423" stroke-width="5"/>
    <path d="M16 32 L50 12 L84 32 Z" fill="#8c5a2b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 32 L50 46" stroke="${INK}" stroke-width="2"/><path d="M43 46 L57 46 L55 56 L45 56 Z" fill="#a8743e" stroke="${INK}" stroke-width="2.2"/>
    <rect x="18" y="60" width="64" height="30" fill="#a49a90" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="50" cy="60" rx="32" ry="8" fill="#2a211b" stroke="${INK}" stroke-width="3"/>
    <path d="M18 75 L82 75 M34 60 L34 75 M60 60 L60 75 M26 75 L26 90 M48 75 L48 90 M70 75 L70 90" stroke="${INK}" stroke-width="2"/>
  </symbol>
  <symbol id="ola" viewBox="0 0 100 100"><!-- laberinto -->
    <rect x="10" y="10" width="80" height="80" rx="6" fill="#cfe0a8" stroke="#3f6b22" stroke-width="5"/>
    <path d="M50 10 L50 24 M22 22 L78 22 L78 78 L22 78 L22 36 M34 34 L66 34 L66 66 L34 66 L34 48 M46 46 L54 46 L54 54" fill="none" stroke="#3f6b22" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="50" cy="51" r="4" fill="#c62828"/>
  </symbol>
  <symbol id="oca2" viewBox="0 0 100 100"><!-- cárcel -->
    <rect x="12" y="12" width="76" height="76" rx="8" fill="#8d8379" stroke="${INK}" stroke-width="3"/>
    <path d="M12 34 L30 34 M60 30 L88 30 M12 62 L40 62 M70 66 L88 66 M30 12 L30 34 M70 30 L70 12" stroke="#6d645b" stroke-width="2"/>
    <rect x="24" y="24" width="52" height="52" rx="4" fill="#2b2420" stroke="${INK}" stroke-width="3"/>
    <path d="M36 24 L36 76 M50 24 L50 76 M64 24 L64 76" stroke="#c9c2b8" stroke-width="5"/>
    <path d="M24 50 L76 50" stroke="#c9c2b8" stroke-width="4"/>
  </symbol>
  <symbol id="osk" viewBox="0 0 100 100"><!-- calavera -->
    <path d="M14 84 L86 26 M14 26 L86 84" stroke="#f4ead8" stroke-width="9" stroke-linecap="round"/>
    <circle cx="12" cy="24" r="6" fill="#f4ead8"/><circle cx="88" cy="24" r="6" fill="#f4ead8"/><circle cx="12" cy="86" r="6" fill="#f4ead8"/><circle cx="88" cy="86" r="6" fill="#f4ead8"/>
    <path d="M50 14 C30 14 22 28 22 42 C22 52 28 58 32 60 L32 72 L68 72 L68 60 C72 58 78 52 78 42 C78 28 70 14 50 14 Z" fill="#f4ead8" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="39" cy="43" rx="8" ry="9" fill="${INK}"/><ellipse cx="61" cy="43" rx="8" ry="9" fill="${INK}"/>
    <path d="M50 52 L45 61 L55 61 Z" fill="${INK}"/><path d="M40 66 L40 72 M47 66 L47 72 M54 66 L54 72 M61 66 L61 72" stroke="${INK}" stroke-width="2.4"/>
  </symbol>
  <symbol id="ofl" viewBox="0 0 100 100"><!-- salida -->
    <path d="M26 92 L26 10" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <path d="M28 12 L82 12 L70 30 L82 48 L28 48 Z" fill="#d63a2a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  </symbol>
  <symbol id="otr" viewBox="0 0 100 100"><!-- arbre del jardí -->
    <rect x="44" y="58" width="12" height="36" fill="#7a4a24"/>
    <circle cx="50" cy="40" r="30" fill="#4f8f2f"/><circle cx="34" cy="50" r="18" fill="#5fa13a"/><circle cx="66" cy="48" r="18" fill="#5fa13a"/><circle cx="50" cy="26" r="16" fill="#6cb244"/>
  </symbol>
  <symbol id="ofw" viewBox="0 0 20 20"><!-- flor -->
    <circle cx="10" cy="5" r="4" fill="#fff"/><circle cx="15" cy="10" r="4" fill="#fff"/><circle cx="10" cy="15" r="4" fill="#fff"/><circle cx="5" cy="10" r="4" fill="#fff"/><circle cx="10" cy="10" r="3.4" fill="#f5b400"/>
  </symbol>
</defs>`;
const ICON = { 6: 'obr', 12: 'obr', 19: 'opo', 26: 'odi', 53: 'odi', 31: 'owe', 42: 'ola', 52: 'oca2', 58: 'osk' };
const FILL = { 6: '#cfe3f2', 12: '#cfe3f2', 19: '#f6d6ad', 26: '#e7d3ef', 53: '#e7d3ef', 31: '#d9d2c7', 42: '#dcebc0', 52: '#cfc8bf', 58: '#4a3a32' };

function boardSVG() {
  const G = 4; // marge entre caselles
  let cells = '';
  for (let n = 0; n < OCA_END; n++) {
    const [cx, cy] = RING[n];
    const x = cx * U + G, y = cy * U + G, w = U - 2 * G, h = U - 2 * G;
    const oca = OQUES.includes(n), sp = SPECIAL[n];
    const fill = n === 0 ? '#f7cf5e' : oca ? '#bfe0ee' : sp ? FILL[n] : n % 2 ? '#fbf1d6' : '#f3e0b3';
    const dark = n === 58;
    let art = '';
    if (n === 0) art = `<use xlink:href="#ofl" x="${x + 12}" y="${y + 8}" width="${w - 24}" height="${h - 30}"/>`;
    else if (oca) art = `<use xlink:href="#og" x="${x + 12}" y="${y + 16}" width="${w - 20}" height="${h - 22}"/>`;
    else if (sp) art = `<use xlink:href="#${ICON[n]}" x="${x + 16}" y="${y + 16}" width="${w - 32}" height="${h - 38}"/>`;
    const lab = n === 0 ? 'SALIDA' : sp ? sp.name.toUpperCase() : '';
    cells += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>${art}`
      + (n ? `<text x="${x + 8}" y="${y + 24}" class="on${dark ? ' d' : ''}">${n}</text>` : '')
      + (lab ? `<text x="${x + w / 2}" y="${y + h - 7}" class="ol${dark ? ' d' : ''}">${lab}</text>` : '');
  }
  const gx = GARDEN.x + 6, gy = GARDEN.y + 6, gw = GARDEN.w - 12, gh = GARDEN.h - 12;
  const [ex, ey] = GATE;
  const flowers = [[60, 300], [110, 330], [70, 360], [700, 120], [740, 90], [640, 340], [560, 360], [770, 360], [330, 345], [250, 360]]
    .map(([fx, fy]) => `<use xlink:href="#ofw" x="${gx + fx}" y="${gy + fy * 0.98}" width="22" height="22"/>`).join('');
  const garden = `<g>
    <rect x="${ex * U + 4}" y="${ey * U + 4}" width="${U}" height="${U - 8}" fill="#9bcf6a" stroke="${INK}" stroke-width="2.4"/>
    <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="22" fill="#9bcf6a" stroke="${INK}" stroke-width="3"/>
    <rect x="${ex * U + 6}" y="${ey * U + 6.5}" width="${U + 6}" height="${U - 13}" fill="#9bcf6a"/>
    <path d="M${ex * U + 20} ${ey * U + 50} L${gx + 40} ${ey * U + 50}" stroke="#d8c08a" stroke-width="26" stroke-linecap="round"/>
    <use xlink:href="#otr" x="${gx + 6}" y="${gy + 8}" width="120" height="120"/><use xlink:href="#otr" x="${gx + gw - 128}" y="${gy + 10}" width="116" height="116"/>
    <use xlink:href="#otr" x="${gx + gw - 92}" y="${gy + 150}" width="80" height="80"/>
    <ellipse cx="${gx + 290}" cy="${gy + 300}" rx="190" ry="50" fill="#5aa6d6" stroke="#2f6f9e" stroke-width="3"/>
    <path d="M${gx + 150} ${gy + 300} q20 -8 40 0 M${gx + 380} ${gy + 306} q20 -8 40 0 M${gx + 270} ${gy + 326} q20 -8 40 0" fill="none" stroke="#d8eefa" stroke-width="3" stroke-linecap="round"/>
    ${flowers}
    <use xlink:href="#og" x="${gx + 170}" y="${gy + 112}" width="225" height="225"/>
    <text x="${gx + gw / 2 + 40}" y="${gy + 70}" class="ot">Jardín de la Oca</text>
    <text x="${gx + gw / 2 + 40}" y="${gy + 104}" class="os">¡De oca a oca y tiro porque me toca!</text>
    <circle cx="${gx + gw * 0.74 + 6}" cy="${gy + gh * 0.62 + 6}" r="62" fill="#f7cf5e" stroke="${INK}" stroke-width="3"/>
    <circle cx="${gx + gw * 0.74 + 6}" cy="${gy + gh * 0.62 + 6}" r="52" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 5"/>
    <text x="${gx + gw * 0.74 + 6}" y="${gy + gh * 0.62 + 30}" class="o63">63</text>
  </g>`;
  return `<svg class="oca-svg" viewBox="0 0 ${VBW} ${VBH}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true">${DEFS}
    <rect x="0" y="0" width="${VBW}" height="${VBH}" rx="26" fill="#e9d29c"/>${cells}${garden}</svg>`;
}

let built = '', shownRoll = null, animPos = {}, animT = [], lastTurnSaid = null, saidIntro = '', scale = 1, onRes = null;

function boardHTML() {
  return `<div class="oca-wrap"><div class="oca-bbox" id="ocaBox"><div class="oca-board" id="ocaBoard">${boardSVG()}<div id="ocaTokens"></div></div></div>
    <div class="oca-side"><div id="ocaTurn"></div><div id="ocaDice"></div><div id="ocaMsg" class="oca-msg"></div><div id="ocaTeams"></div></div></div>`;
}

// el tauler fa 3:2 i s'encaixa a l'espai que hi ha (mida en px: les fitxes es col·loquen amb transform)
function fit() {
  const box = document.getElementById('ocaBox'), bd = document.getElementById('ocaBoard');
  if (!box || !bd) return;
  const bw = box.clientWidth, bh = box.clientHeight;
  if (!bw || !bh) return;
  const w = Math.min(bw, bh * VBW / VBH), h = w * VBH / VBW;
  bd.style.width = Math.floor(w) + 'px'; bd.style.height = Math.floor(h) + 'px';
  scale = w / VBW;
}

function placeTokens(s, ctx, hop = null) {
  const G = s.party;
  const box = document.getElementById('ocaTokens');
  if (!box) return;
  // fitxes que comparteixen casella es reparteixen al voltant del centre
  const at = {};
  for (const t of G.teams) { const p = animPos[t.id] ?? G.pos[t.id]; (at[p] ||= []).push(t.id); }
  for (const t of G.teams) {
    let el = box.querySelector(`[data-t="${t.id}"]`);
    if (!el) {
      el = document.createElement('div'); el.className = 'otk' + (t.pids.length > 1 ? ' multi' : '') + (t.pids.length > 2 ? ' trio' : ''); el.dataset.t = t.id; el.style.setProperty('--tc', t.color);
      el.innerHTML = `<div class="otk-in"><div class="otk-hop">${ctx.teamAvs(t)}</div></div>`; box.appendChild(el);
    }
    const p = animPos[t.id] ?? G.pos[t.id];
    const here = at[p], k = here.indexOf(t.id), n = here.length;
    const c = cellC(p);
    const big = p >= OCA_END;
    const r = n > 1 ? (big ? 46 : n > 3 ? 27 : 22) : 0;
    const ang = (k / n) * Math.PI * 2 - Math.PI / 2;
    const x = (c.x + Math.cos(ang) * r) * scale, y = (c.y + Math.sin(ang) * r * 0.9) * scale;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    el.classList.toggle('sm', n > 2 && !big);
    el.classList.toggle('xs', n > 4 && !big);
    el.classList.toggle('cur', G.turn.team === t.id && !G.winners.length);
    el.style.zIndex = G.turn.team === t.id ? 5 : 2;
    if (hop === t.id) { const h = el.firstChild.firstChild; h.className = 'otk-hop ' + (h.classList.contains('a') ? 'b' : 'a'); }
  }
}

function sideHTML(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.pos[b.id] - G.pos[a.id]);
  return rank.map((t) => {
    const sk = G.skip[t.id], inWell = G.well === t.id && G.pos[t.id] === WELL && sk;
    return `<div class="oteam ${G.turn.team === t.id ? 'cur' : ''}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b>
    <span class="op">${G.pos[t.id] === 0 ? 'Salida' : G.pos[t.id] >= OCA_END ? '🏆 63' : 'Casilla ' + G.pos[t.id]}</span>${sk ? `<span class="osk">${inWell ? 'En el pozo' : `⏳ ${sk} turno${sk > 1 ? 's' : ''} sin tirar`}</span>` : ''}</div>`;
  }).join('');
}

const HOW = `<div class="okick">Cómo se juega</div>
  <p class="ohow">Tirad el dado <b>desde el móvil</b> cuando sea vuestro turno y avanzad por la espiral hasta el <b>jardín de la oca</b> (casilla 63).</p>
  <ul class="olegend">
    <li><svg viewBox="0 0 100 100"><use xlink:href="#og"/></svg><span><b>Oca</b>: saltas a la siguiente oca y vuelves a tirar.</span></li>
    <li><svg viewBox="0 0 100 100"><use xlink:href="#obr"/></svg><span><b>Puente</b> (6 y 12) y <b>dados</b> (26 y 53): saltas al otro y tiras.</span></li>
    <li><svg viewBox="0 0 100 100"><use xlink:href="#opo"/></svg><span><b>Posada</b>: 1 turno sin tirar. <b>Cárcel</b>: 2.</span></li>
    <li><svg viewBox="0 0 100 100"><use xlink:href="#owe"/></svg><span><b>Pozo</b>: no sales hasta que otro caiga y te rescate.</span></li>
    <li><svg viewBox="0 0 100 100"><use xlink:href="#ola"/></svg><span><b>Laberinto</b>: vuelves a la 30.</span></li>
    <li><svg viewBox="0 0 100 100"><use xlink:href="#osk"/></svg><span><b>Calavera</b>: ¡vuelves a la casilla 1!</span></li>
  </ul>
  <p class="ohow sm">Hay que llegar <b>justo</b> a la 63: si te pasas, rebotas hacia atrás.</p>`;

function animate(s, ctx, L) {
  animT.forEach(clearTimeout); animT = [];
  const path = [...L.steps, ...L.jumps];
  animPos[L.team] = L.from;
  ctx.SFX.dice();
  const dice = document.getElementById('ocaDice');
  dice.innerHTML = `<div class="dice rolling">${ctx.dicePips(1 + Math.floor(Math.random() * 6))}</div>`;
  const msg = document.getElementById('ocaMsg');
  msg.textContent = '';
  animT.push(setTimeout(() => { dice.innerHTML = `<div class="dice land">${ctx.dicePips(L.d)}</div>`; ctx.SFX.ding(); }, 800));
  path.forEach((p, i) => animT.push(setTimeout(() => {
    animPos[L.team] = p; placeTokens(s, ctx, L.team);
    if (i >= L.steps.length) ctx.SFX.whoosh(); else ctx.SFX.tick();
  }, 900 + i * 260)));
  const tEnd = 900 + path.length * 260;
  animT.push(setTimeout(() => {
    delete animPos[L.team]; placeTokens(s, ctx);
    const t = ctx.team(L.team);
    const pl = t && t.pids.length > 1;
    if (L.events.length) {
      msg.innerHTML = L.events.map((e) => `<div class="oev ${e.kind}">${ctx.esc(e.text)}</div>`).join('')
        + (L.again ? `<div class="oev again">🎲 ${ctx.esc(t?.name || '')} ${pl ? 'vuelven' : 'vuelve'} a tirar</div>` : '');
      const say = L.events.filter((e) => e.kind !== 'back' && e.kind !== 'rescue').map((e) => e.text)[0];
      if (say) ctx.say(say);
      if (L.events.some((e) => e.kind === 'rescue')) setTimeout(() => ctx.say('¡Rescatado del pozo!'), 2600);
      if (L.win) ctx.SFX.fanfare(); else if (L.again) ctx.SFX.magic(); else if (L.skip || L.end === 1) ctx.SFX.fail();
    } else msg.innerHTML = `<div class="oev">${ctx.esc(t?.name || '')} ${pl ? 'avanzan' : 'avanza'} hasta la ${L.end}</div>`;
  }, tEnd));
}

export function render(s, prev, root, ctx, { force, tick }) {
  const G = s.party;
  const key = 'oca:' + s.games;
  if (built !== key || !root.querySelector('#ocaBoard')) {
    root.innerHTML = boardHTML(); built = key; shownRoll = null; animPos = {};
    fit();
    if (!onRes) { onRes = () => { fit(); if (curS) placeTokens(curS, curCtx); }; window.addEventListener('resize', onRes); }
    requestAnimationFrame(() => { fit(); placeTokens(s, ctx); });
  }
  curS = s; curCtx = ctx;
  if (tick) return;
  const cur = ctx.team(G.turn.team);
  const wait = ctx.now() < G.busyUntilAt && !G.last;
  const turnBox = document.getElementById('ocaTurn');
  const tk = wait ? 'how' : 'turn:' + G.turn.id + ':' + (ctx.now() < G.busyUntilAt);
  if (turnBox.dataset.k !== tk) {
    turnBox.dataset.k = tk;
    document.querySelector('.oca-side')?.classList.toggle('ohowing', wait);
    turnBox.innerHTML = wait ? HOW
      : `<div class="okick">Turno ${G.turnN}</div>${ctx.teamChip(cur)}<div class="osub">${ctx.now() < G.busyUntilAt ? '🎲 Tirando el dado…' : ((cur?.pids.length || 1) > 1 ? 'Tirad el dado desde el móvil 🎲' : 'Tira el dado desde el móvil 🎲')}</div>`;
  }
  if (wait && saidIntro !== key) { saidIntro = key; ctx.say('¡Bienvenidos al juego de la oca! Tirad el dado desde el móvil y llegad los primeros al jardín de la oca.', 'Hay que llegar justo a la casilla 63. Si te pasas, rebotas hacia atrás.'); }
  const th = sideHTML(s, ctx), tb = document.getElementById('ocaTeams');
  if (tb.dataset.h !== th) { tb.dataset.h = th; tb.innerHTML = th; }
  if (G.last && G.last.id !== shownRoll) { shownRoll = G.last.id; animate(s, ctx, G.last); }
  if (!G.last && !document.getElementById('ocaDice').innerHTML) document.getElementById('ocaDice').innerHTML = `<div class="dice">${ctx.dicePips(6)}</div>`;
  if (G.turn.id !== lastTurnSaid && !wait && ctx.now() >= G.busyUntilAt - 100) { lastTurnSaid = G.turn.id; ctx.SFX.blip(); }
  placeTokens(s, ctx);
}
let curS = null, curCtx = null;
export function music() { return 'ambient'; }
export function stop() { animT.forEach(clearTimeout); animT = []; built = ''; if (onRes) { window.removeEventListener('resize', onRes); onRes = null; } curS = null; }
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.pos[b.id] - G.pos[a.id]);
  return `<div class="pt-rank">${rank.map((t, i) => `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.pos[t.id] === 63 ? '🏆 63' : 'casilla ' + G.pos[t.id]}</em></div>`).join('')}</div>`;
}
