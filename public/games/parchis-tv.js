// Parxís a la tele: tauler clàssic en creu (SVG), fitxes brillants que salten casella a casella, dau i marcador
import { COLS, EXIT, ENTRY, SAFE, GOAL, cellOf, SAY } from './parchis-data.js';

// Geometria (unitats SVG): braços de 3 carrils (W) per 8 caselles (L)
const L = 40, W = 60, A = 8 * L, B = A + 3 * W, S = B + 8 * L; // A=320 B=500 S=820
const ARM = ['b', 'r', 't', 'l']; // braç de cada color: groc baix, blau dreta, vermell dalt, verd esquerra
function armCell(arm, lane, r) {
  if (arm === 'b') return { x: A + lane * W, y: B + r * L, w: W, h: L, v: true };
  if (arm === 't') return { x: A + lane * W, y: A - (r + 1) * L, w: W, h: L, v: true };
  if (arm === 'r') return { x: B + r * L, y: A + lane * W, w: L, h: W, v: false };
  return { x: A - (r + 1) * L, y: A + lane * W, w: L, h: W, v: false };
}
const CELLS = (() => {
  const o = {};
  for (let n = 1; n <= 68; n++) {
    let c;
    if (n <= 8) c = armCell('b', 2, 8 - n);
    else if (n <= 16) c = armCell('r', 2, n - 9);
    else if (n === 17) c = armCell('r', 1, 7);
    else if (n <= 25) c = armCell('r', 0, 25 - n);
    else if (n <= 33) c = armCell('t', 2, n - 26);
    else if (n === 34) c = armCell('t', 1, 7);
    else if (n <= 42) c = armCell('t', 0, 42 - n);
    else if (n <= 50) c = armCell('l', 0, n - 43);
    else if (n === 51) c = armCell('l', 1, 7);
    else if (n <= 59) c = armCell('l', 2, 59 - n);
    else if (n <= 67) c = armCell('b', 0, n - 60);
    else c = armCell('b', 1, 7);
    o['r' + n] = { ...c, n };
  }
  for (let c = 0; c < 4; c++) for (let k = 0; k < 7; k++) o['c' + c + '_' + k] = { ...armCell(ARM[c], 1, 6 - k), corr: c };
  return o;
})();
const HOME = [{ x: B, y: B }, { x: B, y: 0 }, { x: 0, y: 0 }, { x: 0, y: B }]; // cantonada (320×320)
const MID = (A + B) / 2;
// centre del triangle de meta de cada color
const META = [{ x: MID, y: B - 34, dx: 1, dy: 0 }, { x: B - 34, y: MID, dx: 0, dy: 1 }, { x: MID, y: A + 34, dx: 1, dy: 0 }, { x: A + 34, y: MID, dx: 0, dy: 1 }];

// posició (unitats SVG) d'una fitxa: casella, ordre dins la casella i quantes n'hi ha
function spot(cell, k, n) {
  const t = cell[0], c = +cell[1];
  if (t === 'h') {
    const H = HOME[c], o = [[-1, -1], [1, -1], [-1, 1], [1, 1]][k % 4];
    return { x: H.x + 160 + o[0] * 52, y: H.y + 160 + o[1] * 52 };
  }
  if (t === 'm') { const M = META[c], off = (k - (n - 1) / 2) * 30; return { x: M.x + M.dx * off, y: M.y + M.dy * off, small: true }; }
  const C = CELLS[cell];
  const cx = C.x + C.w / 2, cy = C.y + C.h / 2;
  if (n < 2) return { x: cx, y: cy };
  const off = (k ? 1 : -1) * 16;
  return C.v ? { x: cx + off, y: cy } : { x: cx, y: cy + off };
}

const tint = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function boardSVG() {
  let h = `<svg class="pq-svg" viewBox="-14 -14 ${S + 28} ${S + 28}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="pqWood" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#8a5a32"/><stop offset="1" stop-color="#4a2c16"/></radialGradient>
    <filter id="pqSh" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-opacity=".35"/></filter>
  </defs>
  <rect x="-14" y="-14" width="${S + 28}" height="${S + 28}" rx="26" fill="url(#pqWood)"/>
  <rect x="-2" y="-2" width="${S + 4}" height="${S + 4}" rx="12" fill="#fff8e7"/>`;
  // cases
  HOME.forEach((H, c) => {
    const col = COLS[c];
    h += `<rect x="${H.x + 6}" y="${H.y + 6}" width="${A - 12}" height="${A - 12}" rx="22" fill="${col.hex}" stroke="${col.dark}" stroke-width="4"/>
      <rect x="${H.x + 22}" y="${H.y + 22}" width="${A - 44}" height="${A - 44}" rx="16" fill="none" stroke="#ffffff66" stroke-width="3" stroke-dasharray="10 8"/>
      <circle cx="${H.x + 160}" cy="${H.y + 160}" r="112" fill="#fffdf6" stroke="${col.dark}" stroke-width="5" filter="url(#pqSh)"/>
      ${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<circle cx="${H.x + 160 + a * 52}" cy="${H.y + 160 + b * 52}" r="27" fill="${tint(col.hex, 0.22)}" stroke="${tint(col.dark, 0.5)}" stroke-width="2.5"/>`).join('')}`;
  });
  // caselles de l'anella i passadissos
  for (const [key, C] of Object.entries(CELLS)) {
    let fill = '#fffdf6', stroke = '#6b4a2b';
    if (C.corr !== undefined) fill = tint(COLS[C.corr].hex, 0.85);
    const ex = EXIT.indexOf(C.n);
    if (ex >= 0) fill = tint(COLS[ex].hex, 0.9);
    const en = ENTRY.indexOf(C.n);
    if (en >= 0) fill = tint(COLS[en].hex, 0.35);
    h += `<rect class="pq-cell" data-c="${key}" x="${C.x}" y="${C.y}" width="${C.w}" height="${C.h}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
    if (C.n) {
      const cx = C.x + C.w / 2 + (C.v ? 6 : 0), cy = C.y + C.h / 2 + (C.v ? 0 : 6);
      if (SAFE.has(C.n)) h += `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${ex >= 0 ? '#fff' : '#8a6a45'}" stroke-width="2.4" opacity=".9"/><text x="${cx}" y="${cy + 4.5}" class="pq-star" fill="${ex >= 0 ? '#fff' : '#a07b4f'}">★</text>`;
      // número a la vora exterior de la casella
      const sf = SAFE.has(C.n);
      const tx = C.v ? C.x + (sf || C.x < MID - W ? 8 : C.x > MID ? C.w - 8 : C.w / 2) : C.x + C.w / 2;
      const ty = C.v ? C.y + C.h / 2 + 4 : C.y + (sf || C.y < MID - W ? 11 : C.y > MID ? C.h - 4 : C.h / 2 + 4);
      h += `<text x="${C.v ? tx : tx}" y="${ty}" class="pq-num">${C.n}</text>`;
    }
  }
  // centre: quatre triangles de meta
  const tri = [
    `${A},${B} ${B},${B} ${MID},${MID}`, `${B},${A} ${B},${B} ${MID},${MID}`,
    `${A},${A} ${B},${A} ${MID},${MID}`, `${A},${A} ${A},${B} ${MID},${MID}`,
  ];
  tri.forEach((p, c) => { h += `<polygon points="${p}" fill="${COLS[c].hex}" stroke="${COLS[c].dark}" stroke-width="3"/>`; });
  h += `<circle cx="${MID}" cy="${MID}" r="26" fill="#fff8e7" stroke="#6b4a2b" stroke-width="3"/><text x="${MID}" y="${MID + 9}" class="pq-goal">🏁</text>`;
  h += `<rect x="0" y="0" width="${S}" height="${S}" rx="10" fill="none" stroke="#6b4a2b" stroke-width="4"/></svg>`;
  return h;
}

let cur = null, diceT = null;
const re = () => cur && placeTokens(cur.s, cur.ctx);
let built = '', shownRoll = null, shownLast = null, animOver = {}, animT = [], saidWin = false;
const pk = (t, i) => t + ':' + i;

function sideHTML() {
  return `<div class="pq-side">
    <div class="pq-title"><span class="title-font gold">Parchís</span><span class="pq-round" id="pqRound"></span></div>
    <div id="pqTurn" class="pq-turn"></div>
    <div class="pq-diebox"><div id="pqDice"></div><div id="pqDieTxt" class="pq-dietxt"></div></div>
    <div id="pqMsg" class="pq-msg"></div>
    <div id="pqTeams" class="pq-teams"></div></div>`;
}

// col·loca totes les fitxes (amb les posicions provisionals de l'animació)
function placeTokens(s, ctx) {
  const G = s.party, box = document.getElementById('pqTokens');
  if (!box) return;
  const cellFor = (tid, i) => animOver[pk(tid, i)] ?? cellOf(G.col[tid], G.pcs[tid][i]);
  const at = {};
  for (const t of G.teams) for (let i = 0; i < 4; i++) {
    const cell = cellFor(t.id, i);
    (at[cell] ||= []).push(pk(t.id, i));
  }
  const T = G.turn, hl = new Set(T.phase === 'pick' ? T.opts.map((o) => pk(T.team, o.i)) : []);
  for (const t of G.teams) {
    const c = G.col[t.id];
    for (let i = 0; i < 4; i++) {
      const key = pk(t.id, i);
      let el = box.querySelector(`[data-k="${key}"]`);
      if (!el) {
        el = document.createElement('div');
        el.className = 'pq-tk'; el.dataset.k = key;
        el.style.setProperty('--pc', COLS[c].hex); el.style.setProperty('--pd', COLS[c].dark);
        el.innerHTML = `<div class="pq-tk-in"><span>${i + 1}</span></div>`;
        box.appendChild(el);
      }
      const cell = cellFor(t.id, i);
      const here = at[cell];
      const home = cell[0] === 'h';
      const p = spot(cell, home ? i : here.indexOf(key), home ? 4 : here.length);
      el.style.left = ((p.x + 14) / (S + 28) * 100) + '%';
      el.style.top = ((p.y + 14) / (S + 28) * 100) + '%';
      el.classList.toggle('small', !!p.small);
      el.classList.toggle('hl', hl.has(key) && !animOver[key]);
    }
  }
  // caselles de destí ressaltades
  const tg = new Set(T.phase === 'pick' ? T.opts.map((o) => o.cell) : []);
  document.querySelectorAll('.pq-cell').forEach((r) => r.classList.toggle('tg', tg.has(r.dataset.c)));
}

function hop(el) {
  const inner = el?.firstElementChild;
  if (!inner) return;
  inner.classList.remove('hopA', 'hopB');
  inner.classList.add(inner._h ? 'hopA' : 'hopB'); inner._h = !inner._h;
}

function animateMove(s, ctx, Lm) {
  animT.forEach(clearTimeout); animT = [];
  const G = s.party;
  const key = pk(Lm.team, Lm.piece);
  const capKey = Lm.cap ? pk(Lm.cap.team, Lm.cap.i) : null;
  const step = Lm.bonus ? 140 : 230;
  animOver = {};
  animOver[key] = cellOf(Lm.col, Lm.from);
  if (capKey) animOver[capKey] = Lm.cap.cell;
  placeTokens(s, ctx);
  const el = () => document.querySelector(`[data-k="${key}"]`);
  Lm.path.forEach((cell, i) => animT.push(setTimeout(() => {
    animOver[key] = cell; re(); hop(el()); ctx.SFX.tick();
  }, 120 + i * step)));
  const tEnd = 120 + Lm.path.length * step;
  animT.push(setTimeout(() => {
    delete animOver[key];
    if (capKey) { ctx.SFX.slam(); const ce = document.querySelector(`[data-k="${capKey}"]`); ce?.classList.add('eaten'); animT.push(setTimeout(() => { delete animOver[capKey]; ce?.classList.remove('eaten'); re(); }, 700)); ctx.say(SAY[0]); }
    else if (Lm.goal) { ctx.SFX.fanfare(); if (!Lm.won) ctx.say(SAY[1]); }
    else if (Lm.exit) ctx.SFX.ding();
    re();
    showMsg(ctx, Lm);
  }, tEnd));
}

function showMsg(ctx, Lm) {
  const m = document.getElementById('pqMsg');
  if (!m || !Lm) return;
  const t = ctx.team(Lm.team);
  const cls = Lm.cap ? 'cap' : Lm.goal ? 'goal' : Lm.kind === 'three' || Lm.kind === 'pass' || Lm.kind === 'lost' ? 'bad' : '';
  const bonus = Lm.bonus ? ` <em>(premio de ${Lm.bonus})</em>` : '';
  m.innerHTML = `<div class="pq-ev ${cls}" style="--tc:${t?.color || '#fff'}">${ctx.esc(Lm.text)}${bonus}</div>`;
}

function teamsHTML(s, ctx) {
  const G = s.party, T = G.turn;
  return G.order.map((tid) => {
    const t = ctx.team(tid), c = G.col[tid], P = G.pcs[tid];
    const goal = P.filter((p) => p === GOAL).length, home = P.filter((p) => p < 0).length;
    const dots = [...P].sort((a, b) => b - a).map((p) => `<i class="${p === GOAL ? 'g' : p < 0 ? 'h' : ''}"></i>`).join('');
    return `<div class="pq-team ${T.team === tid && !G.winners.length ? 'cur' : ''}" style="--pc:${COLS[c].hex}">
      <div class="pq-tn">${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b></div>
      <div class="pq-ts"><span class="pq-dots">${dots}</span><span>🏠 ${home}</span><span class="pq-g">🏁 ${goal}/4</span></div></div>`;
  }).join('');
}

function turnHTML(s, ctx) {
  const G = s.party, T = G.turn, t = ctx.team(T.team);
  if (G.winners.length) { const w = ctx.team(G.winners[0]); return `<div class="pq-kick">Fin de la partida</div>${ctx.teamChip(w)}<div class="pq-sub">🏆 ¡Todas las fichas en la meta!</div>`; }
  if (T.phase === 'intro') return `<div class="pq-kick">Cómo se juega</div><p class="pq-how">Tirad el dado desde el móvil y elegid qué ficha movéis. Para salir de casa hace falta un <b>5</b>. Con el <b>6</b> se vuelve a tirar. Si te comes una ficha, <b>+20</b>; si llegas a la meta, <b>+10</b>. Dos fichas juntas hacen <b>barrera</b>. Las casillas con ★ son seguras.</p>`;
  const c = G.col[T.team];
  const pl = (t?.pids.length || 1) > 1;
  const what = T.phase === 'roll' ? (T.sixes ? (pl ? '¡Han sacado un 6: vuelven a tirar! 🎲' : '¡Ha sacado un 6: vuelve a tirar! 🎲') : (pl ? 'Tirad el dado desde el móvil 🎲' : 'Tira el dado desde el móvil 🎲'))
    : T.phase === 'pick' ? (T.bonusN ? `Premio de ${T.bonusN}: ${pl ? 'elegid' : 'elige'} qué ficha avanza` : `${pl ? 'Elegid' : 'Elige'} qué ficha mover (${T.v})`) : 'Moviendo…';
  return `<div class="pq-kick">Turno de las ${COLS[c].pl}</div>${ctx.teamChip(t)}<div class="pq-sub">${what}</div>`;
}

export function render(s, prev, root, ctx, { force }) {
  const G = s.party;
  cur = { s, ctx };
  const key = 'pq:' + s.games;
  if (built !== key || !root.querySelector('#pqBoard')) {
    root.innerHTML = `<div class="pq-wrap"><div class="pq-board" id="pqBoard">${boardSVG()}<div id="pqTokens" class="pq-tokens"></div></div>${sideHTML()}</div>`;
    built = key; shownRoll = G.roll?.id || null; shownLast = G.last?.id || null; animOver = {}; saidWin = false;
    document.getElementById('pqDice').innerHTML = `<div class="dice">${ctx.dicePips(G.roll ? G.roll.d : 5)}</div>`;
    showMsg(ctx, G.last);
  }
  document.getElementById('pqRound').textContent = `Ronda ${G.turnN}`;
  document.getElementById('pqTurn').innerHTML = turnHTML(s, ctx);
  document.getElementById('pqTeams').innerHTML = teamsHTML(s, ctx);
  // dau
  if (G.roll && G.roll.id !== shownRoll) {
    shownRoll = G.roll.id;
    const R = G.roll, dice = document.getElementById('pqDice'), txt = document.getElementById('pqDieTxt');
    ctx.SFX.dice();
    dice.innerHTML = `<div class="dice rolling">${ctx.dicePips(1 + Math.floor(Math.random() * 6))}</div>`;
    txt.textContent = '';
    clearTimeout(diceT);
    diceT = setTimeout(() => {
      dice.innerHTML = `<div class="dice land">${ctx.dicePips(R.d)}</div>`;
      txt.innerHTML = R.v === 7 ? '¡6 → cuenta <b>7</b>!' : R.d === 6 ? (R.sixes >= 3 ? '¡Tercer 6!' : ((ctx.team(R.team)?.pids.length || 1) > 1 ? '¡Un 6: vuelven a tirar!' : '¡Un 6: vuelve a tirar!')) : R.d === 5 ? '¡Un 5!' : '';
      ctx.SFX.ding();
    }, 800);
  }
  // esdeveniments (moviment, tres sisos, passar)
  if (G.last && G.last.id !== shownLast) {
    shownLast = G.last.id;
    const Lm = G.last;
    if (Lm.kind === 'move') animateMove(s, ctx, Lm);
    else {
      if (Lm.kind === 'three' && Lm.piece !== undefined) { const k = pk(Lm.team, Lm.piece); animOver[k] = Lm.cell; animT.push(setTimeout(() => { delete animOver[k]; re(); ctx.SFX.fail(); ctx.say(SAY[2]); showMsg(ctx, Lm); }, 1000)); }
      else animT.push(setTimeout(() => { if (Lm.kind === 'three') { ctx.SFX.fail(); ctx.say(SAY[2]); } else ctx.SFX.fail(); showMsg(ctx, Lm); }, 900));
    }
  }
  if (G.winners.length && !saidWin) { saidWin = true; animT.push(setTimeout(() => { ctx.SFX.fanfare(); ctx.confetti?.(); ctx.say(SAY[3]); }, 1800)); }
  if (prev?.party?.turn?.id !== G.turn.id && G.turn.phase === 'roll') ctx.SFX.blip();
  placeTokens(s, ctx);
}

export function music() { return 'ambient'; }
export function stop() { clearTimeout(diceT); animT.forEach(clearTimeout); animT = []; built = ''; animOver = {}; }
export function overBody(s, ctx) {
  const G = s.party;
  const score = (tid) => { const P = G.pcs[tid]; return P.filter((p) => p === GOAL).length * 1000 + P.reduce((a, p) => a + Math.max(0, p + 1), 0); };
  const rank = [...G.teams].sort((a, b) => score(b.id) - score(a.id));
  return `<div class="pt-rank">${rank.map((t, i) => { const P = G.pcs[t.id]; return `<div style="--tc:${COLS[G.col[t.id]].hex}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>🏁 ${P.filter((p) => p === GOAL).length}/4 en la meta</em></div>`; }).join('')}</div>`;
}
