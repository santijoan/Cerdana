// Joc de l'oca a la tele: tauler en espiral, fitxes que caminen casella a casella i dau
import { OCA_END, cellInfo, SPECIAL, OQUES } from './oca-data.js';

const W = 10, H = 8;
// coordenades en espiral (de fora cap a dins), començant a baix a l'esquerra
const COORD = (() => {
  const out = [];
  let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
  while (out.length < 64 && x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1 && out.length < 64; x++) out.push([x, y1]);
    for (let y = y1 - 1; y >= y0 && out.length < 64; y--) out.push([x1, y]);
    for (let x = x1 - 1; x >= x0 && out.length < 64; x--) out.push([x, y0]);
    for (let y = y0 + 1; y < y1 && out.length < 64; y++) out.push([x0, y]);
    x0++; y0++; x1--; y1--;
  }
  return out;
})();

let built = '', shownRoll = null, animPos = {}, animT = [], lastTurnSaid = null;

function boardHTML() {
  const cells = COORD.map(([x, y], n) => {
    const info = cellInfo(n);
    const cls = n === 0 ? 'start' : n === OCA_END ? 'end' : OQUES.includes(n) ? 'oca' : SPECIAL[n] ? 'sp' : '';
    return `<div class="oc ${cls}" style="grid-column:${x + 1};grid-row:${y + 1}"><span class="n">${n === 0 ? '' : n}</span>${info ? `<span class="e">${info.emoji}</span>` : ''}${info && n !== 0 && !OQUES.includes(n) ? `<span class="nm">${info.name}</span>` : n === 0 ? '<span class="nm">Salida</span>' : ''}</div>`;
  }).join('');
  return `<div class="oca-wrap"><div class="oca-board" id="ocaBoard">${cells}
      <div class="oca-center" style="grid-column:3/8;grid-row:3/6"><div class="oca-goose">🪿</div><div class="title-font gold">La oca</div><small>¡De oca a oca y tiro porque me toca!</small></div>
      <div id="ocaTokens"></div></div>
    <div class="oca-side"><div id="ocaTurn"></div><div id="ocaDice"></div><div id="ocaMsg" class="oca-msg"></div><div id="ocaTeams"></div></div></div>`;
}

// posició en píxels del centre d'una casella dins del tauler
function cellXY(n) {
  const [x, y] = COORD[n];
  return { x: (x + 0.5) / W * 100, y: (y + 0.5) / H * 100 };
}

function placeTokens(s, ctx) {
  const G = s.party;
  const box = document.getElementById('ocaTokens');
  if (!box) return;
  // fitxes que comparteixen casella es reparteixen en cercle
  const at = {};
  for (const t of G.teams) { const p = animPos[t.id] ?? G.pos[t.id]; (at[p] ||= []).push(t.id); }
  for (const t of G.teams) {
    let el = box.querySelector(`[data-t="${t.id}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'otk'; el.dataset.t = t.id; el.style.setProperty('--tc', t.color); el.innerHTML = ctx.teamAvs(t); box.appendChild(el); }
    const p = animPos[t.id] ?? G.pos[t.id];
    const here = at[p], k = here.indexOf(t.id), n = here.length;
    const { x, y } = cellXY(p);
    const ang = (k / n) * Math.PI * 2, r = n > 1 ? (n > 2 ? 2.6 : 2.2) : 0;
    el.classList.toggle('sm', n > 2);
    el.style.left = `calc(${x}% + ${Math.cos(ang) * r}%)`;
    el.style.top = `calc(${y}% + ${Math.sin(ang) * r * 1.2}%)`;
    el.classList.toggle('cur', G.turn.team === t.id && !G.winners.length);
  }
}

function sideHTML(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.pos[b.id] - G.pos[a.id]);
  return rank.map((t) => `<div class="oteam ${G.turn.team === t.id ? 'cur' : ''}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b>
    <span class="op">${G.pos[t.id] === 0 ? 'Salida' : 'Casilla ' + G.pos[t.id]}</span>${G.skip[t.id] ? `<span class="osk">⏳ ${G.skip[t.id]} turno${G.skip[t.id] > 1 ? 's' : ''}</span>` : ''}</div>`).join('');
}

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
    animPos[L.team] = p; placeTokens(s, ctx);
    if (i >= L.steps.length) ctx.SFX.whoosh(); else ctx.SFX.tick();
  }, 900 + i * 260)));
  const tEnd = 900 + path.length * 260;
  animT.push(setTimeout(() => {
    delete animPos[L.team]; placeTokens(s, ctx);
    const t = ctx.team(L.team);
    if (L.events.length) {
      msg.innerHTML = L.events.map((e) => `<div class="oev ${e.kind}">${ctx.esc(e.text)}</div>`).join('');
      const say = L.events.filter((e) => e.kind !== 'back').map((e) => e.text)[0];
      if (say) ctx.say(say);
      if (L.win) ctx.SFX.fanfare(); else if (L.again) ctx.SFX.magic(); else if (L.skip || L.end === 0) ctx.SFX.fail();
    } else msg.innerHTML = `<div class="oev">${ctx.esc(t?.name || '')} ${t && t.pids.length > 1 ? 'avanzan' : 'avanza'} hasta la ${L.end}</div>`;
  }, tEnd));
}

export function render(s, prev, root, ctx, { force, tick }) {
  const G = s.party;
  const key = 'oca:' + s.games;
  if (built !== key || !root.querySelector('#ocaBoard')) { root.innerHTML = boardHTML(); built = key; shownRoll = null; animPos = {}; }
  if (tick) return;
  const cur = ctx.team(G.turn.team);
  const wait = ctx.now() < G.busyUntilAt && !G.last;
  document.getElementById('ocaTurn').innerHTML = wait
    ? `<div class="okick">Cómo se juega</div><p class="ohow">Tirad el dado desde el móvil cuando sea vuestro turno. Si caéis en una 🪿 oca, saltáis a la siguiente y volvéis a tirar. ¡Hay que llegar justo a la 63!</p>`
    : `<div class="okick">Turno ${G.turnN}</div>${ctx.teamChip(cur)}<div class="osub">${ctx.now() < G.busyUntilAt ? '🎲 Tirando el dado…' : ((cur?.pids.length || 1) > 1 ? 'Tirad el dado desde el móvil 🎲' : 'Tira el dado desde el móvil 🎲')}</div>`;
  document.getElementById('ocaTeams').innerHTML = sideHTML(s, ctx);
  if (G.last && G.last.id !== shownRoll) { shownRoll = G.last.id; animate(s, ctx, G.last); }
  if (!G.last && !document.getElementById('ocaDice').innerHTML) document.getElementById('ocaDice').innerHTML = `<div class="dice">${ctx.dicePips(6)}</div>`;
  if (G.turn.id !== lastTurnSaid && !wait && ctx.now() >= G.busyUntilAt - 100) { lastTurnSaid = G.turn.id; ctx.SFX.blip(); }
  placeTokens(s, ctx);
}
export function music() { return 'ambient'; }
export function stop() { animT.forEach(clearTimeout); animT = []; built = ''; }
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.pos[b.id] - G.pos[a.id]);
  return `<div class="pt-rank">${rank.map((t, i) => `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.pos[t.id] === 63 ? '🏆 63' : 'casilla ' + G.pos[t.id]}</em></div>`).join('')}</div>`;
}
