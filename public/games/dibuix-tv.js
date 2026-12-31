// Dibuixa i endevina (tele): fases amb compte enrere, revelació de cada cadena i votació
import { norm } from './dibuix-data.js';

export const tick = true;
let built = '', shownRev = null, said = new Set(), doneSeen = new Set(), lastTick = -1;

const TITLES = {
  write: ['✍️ ¡Escribid algo!', 'Cada uno escribe en el móvil algo para que lo dibujen los demás'],
  draw: ['🎨 ¡A dibujar!', 'Dibujad en el móvil lo que os ha tocado. ¡Nada de letras!'],
  guess: ['🤔 ¿Qué es esto?', 'Mirad el dibujo que os ha tocado y escribid qué creéis que es'],
};
const SAYS = { write: '¡Escribid algo para que lo dibujen los demás!', draw: '¡A dibujar!', guess: '¡Ahora toca adivinar qué es!' };
const DOODLES = ['✏️', '🖍️', '🎨', '🖌️', '⭐', '🎁', '🚲', '☃️', '🐶', '🎄'];

function sayOnce(ctx, key, text) { if (said.has(key)) return; said.add(key); ctx.say(text); }

// imatges: <img data-k="draw:…"> s'omplen quan arriben
function img(key, cls = '') {
  return key ? `<img class="${cls}" data-k="${key}" alt="">` : `<div class="${cls} dbt-blank">🫥<small>En blanco</small></div>`;
}
function fillImgs(root, ctx) {
  root.querySelectorAll('img[data-k]').forEach((el) => { const d = ctx.drawCache[el.dataset.k]; if (d && el.getAttribute('src') !== d) el.src = d; });
}
function fetchKeys(ctx, keys) { for (let i = 0; i < keys.length; i += 8) ctx.getDraws(keys.slice(i, i + 8)); }

function doodleBg() {
  return `<div class="dbt-doodles">${Array.from({ length: 14 }, (_, i) => `<span style="left:${(i * 37) % 100}%;animation-delay:-${(i * 1.7) % 12}s;animation-duration:${11 + (i % 5) * 2}s;font-size:${3 + (i % 3)}rem">${DOODLES[i % DOODLES.length]}</span>`).join('')}</div>`;
}

// ---------- escriure / dibuixar / endevinar ----------
function playHTML(s, ctx) {
  const G = s.party, [t, sub] = TITLES[G.stage];
  const how = G.stage === 'write'
    ? `<div class="dbt-how"><b>¿Cómo se juega?</b> Es como el teléfono escacharrado: lo que escribáis lo dibujará otro equipo, el siguiente tendrá que adivinar qué es, otro lo volverá a dibujar… ¡y al final veremos cómo ha acabado cada cadena! 😂</div>`
    : `<div class="dbt-how">${G.stage === 'draw' ? '🎨 Ningún equipo toca nunca su propia cadena. ¡Dibujad lo mejor que podáis!' : '🔎 ¿No sabéis qué es? Inventáoslo: ¡cuanto más divertido, mejor!'}</div>`;
  return `<div class="dbt">${doodleBg()}
    <div class="dbt-top">
      <div class="dbt-kick">${(G.rounds || 1) > 1 ? `Ronda ${G.round} de ${G.rounds} · ` : ''}${G.stage === 'write' ? 'Dibuja y adivina' : `Paso ${G.step} de ${G.nSteps}`}</div>
      <h1 class="title-font">${t}</h1><p class="dbt-sub">${sub}</p>
    </div>
    <div class="dbt-clock"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" class="bg"/><circle cx="50" cy="50" r="45" class="fg" id="dbtRing"/></svg><b id="dbtCd"></b></div>
    <div class="dbt-teams">${G.teams.map((tm) => `<div class="dbt-team" data-t="${tm.id}" style="--tc:${tm.color}">${ctx.teamAvs(tm)}<b>${ctx.esc(tm.name)}</b><span class="dbt-st"><i class="w">${G.stage === 'guess' ? '🤔' : '✏️'}</i><i class="d">✅</i></span></div>`).join('')}</div>
    ${how}</div>`;
}
function updatePlay(s, ctx, root) {
  const G = s.party;
  for (const el of root.querySelectorAll('.dbt-team')) {
    const d = G.done.includes(el.dataset.t);
    if (d && !el.classList.contains('done')) {
      el.classList.add('done');
      const k = (G.round || 1) + ':' + G.step + ':' + el.dataset.t;
      if (!doneSeen.has(k)) { doneSeen.add(k); ctx.SFX.ding(); }
    } else if (!d) el.classList.remove('done');
  }
  clock(s, ctx, root);
}
function clock(s, ctx, root) {
  const G = s.party, cdEl = root.querySelector('#dbtCd'), ring = root.querySelector('#dbtRing');
  if (!cdEl || !G.endsAt) return;
  const left = Math.max(0, G.endsAt - ctx.now()), sec = Math.ceil(left / 1000);
  const total = Math.max(1, G.endsAt - G.stepAt);
  cdEl.textContent = sec;
  if (ring) ring.style.strokeDashoffset = String(283 * (1 - left / total));
  root.querySelector('.dbt-clock')?.classList.toggle('hurry', sec <= 10);
  // últims 10 s: compte enrere gran al mig de la tele i un "tic" cada segon (el so segueix el botó de so de la tele)
  let big = root.querySelector('#dbtBig');
  if (!big) { big = document.createElement('div'); big.id = 'dbtBig'; big.className = 'dbt-big'; root.querySelector('.dbt-clock')?.parentElement?.appendChild(big); }
  const show = sec <= 10 && sec > 0 && !s.paused;
  big.classList.toggle('on', show);
  if (show && big.dataset.s !== String(sec)) { big.dataset.s = String(sec); big.textContent = sec; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); }
  if (sec <= 10 && sec > 0 && sec !== lastTick && !s.paused) { lastTick = sec; ctx.SFX.tick(); if (sec <= 3) setTimeout(() => ctx.SFX.tick(), 120); }
}

// ---------- revelació ----------
// La cadena es munta un cop (capçalera + tira de miniatures) i a cada pas només canvia el centre i les classes de la tira:
// així una tele lenta no ha de tornar a descodificar tots els dibuixos a cada pas.
function itemHTML(it, ctx, big) {
  const tm = ctx.team(it.by);
  const who = `<div class="dbr-who">${ctx.teamChip(tm)}${it.auto ? '<span class="dbr-auto">😴 no estaba</span>' : ''}</div>`;
  if (it.t === 'text') return `<div class="dbr-item text ${big ? 'big' : ''}"><div class="dbr-bubble">«${ctx.esc(it.v)}»</div>${who}</div>`;
  return `<div class="dbr-item draw ${big ? 'big' : ''}"><div class="dbr-frame">${img(it.v, 'dbr-img')}</div>${who}</div>`;
}
function revealShell(s, ctx) {
  const G = s.party, R = G.rev, ch = G.chains[R.c], owner = ctx.team(ch.owner), items = ch.items;
  const cn = R.c - (G.base || 0) + 1, ct = G.chains.length - (G.base || 0), rnd = (G.rounds || 1) > 1 ? `Ronda ${G.round} · ` : '';
  const strip = items.map((it, i) => {
    const inner = it.t === 'text' ? `<div class="dbs-t dbs-c">${ctx.esc(it.v)}</div>` : `<div class="dbs-c">${img(it.v, 'dbs-img')}</div>`;
    return `${i ? '<span class="dbs-arr">➜</span>' : ''}<div class="dbs" data-i="${i}" style="--tc:${ctx.team(it.by)?.color || '#888'}"><div class="dbs-t dbs-q">?</div>${inner}</div>`;
  }).join('');
  return `<div class="dbr">
    <div class="dbr-head"><span class="dbr-kick">${rnd}Cadena ${cn}/${ct}</span>${ctx.teamChip(owner)}
      <span class="dbr-btns"><button class="btn" id="dbrNext">⏭️ Siguiente</button><button class="btn ghost" id="dbrPause">⏸️</button></span></div>
    <div class="dbr-stage"></div>
    <div class="dbr-strip">${strip}</div></div>`;
}
function revealCenter(s, ctx) {
  const G = s.party, R = G.rev, ch = G.chains[R.c], owner = ctx.team(ch.owner), items = ch.items;
  const cn = R.c - (G.base || 0) + 1, ct = G.chains.length - (G.base || 0), rnd = (G.rounds || 1) > 1 ? `Ronda ${G.round} · ` : '';
  if (R.i < 0) return `<div class="dbr-intro"><div class="dbr-num">${rnd}Cadena ${cn} de ${ct}</div><h1 class="title-font">La cadena de</h1>${ctx.teamChip(owner)}<p>¡Vamos a ver qué ha pasado con esta cadena! 👀</p></div>`;
  const it = items[R.i], last = R.i === items.length - 1;
  const lead = R.i === 0 ? 'Lo escribió' : it.t === 'draw' ? 'Y lo dibujaron así…' : 'Y adivinaron…';
  let center = `<div class="dbr-lead">${lead}</div>${itemHTML(it, ctx, true)}`;
  if (last) {
    const firstT = items[0].v, lastT = [...items].reverse().find((x) => x.t === 'text').v;
    const same = norm(firstT) === norm(lastT) && items.length > 2;
    center += `<div class="dbr-end ${same ? 'ok' : ''}">${items.length > 2 ? (same ? '🎉 ¡Ha llegado entera!' : `Empezó como «${ctx.esc(firstT)}» y ha acabado como «${ctx.esc(lastT)}» 🤣`) : `¡Era «${ctx.esc(firstT)}»!`}</div>`;
  }
  return center;
}
function revealStep(s, ctx, root) {
  const R = s.party.rev;
  const st = root.querySelector('.dbr-stage');
  if (st) st.innerHTML = revealCenter(s, ctx);
  root.querySelectorAll('.dbs').forEach((el) => { const i = Number(el.dataset.i); el.classList.toggle('vis', i <= R.i); el.classList.toggle('cur', i === R.i); });
}
// la tele avisa el servidor quan ja ha ensenyat el pas (amb el dibuix carregat): el compte del pas comença llavors
let ackFor = null, stepShown = null;
function ackWhenShown(ctx, root, id) {
  if (ackFor === id) return;
  ackFor = id;
  const t0 = Date.now();
  const check = () => {
    if (ackFor !== id || shownRev !== id) return;
    const imgs = [...root.querySelectorAll('.dbr-stage img[data-k]')];
    const ready = imgs.every((im) => im.getAttribute('src') && im.complete);
    if (!ready && Date.now() - t0 < 5000) return setTimeout(check, 150);
    // dos fotogrames: el pas ja és a la pantalla
    requestAnimationFrame(() => requestAnimationFrame(() => { if (shownRev === id) ctx.act('shown', { id }); }));
  };
  check();
}

// ---------- votació ----------
function allDrawings(G) {
  const out = [];
  (G.chains || []).forEach((ch, c) => ch.items.forEach((it, i) => { if (it.t === 'draw' && it.v) out.push({ id: c + ':' + i, key: it.v, by: it.by, prompt: ch.items[i - 1]?.v || '' }); }));
  return out;
}
function voteHTML(s, ctx) {
  const G = s.party, D = allDrawings(G);
  // mida de les targetes perquè tot hi càpiga (zona útil ≈ 92 × 40 rem)
  let cols = 1, sz = 0;
  for (let c = 1; c <= Math.max(1, D.length); c++) { const rows = Math.ceil(D.length / c); const z = Math.min(92 / c - 1.2, 40 / rows - 3.2, 22); if (z > sz) { sz = z; cols = c; } }
  return `<div class="dbt dbv">${doodleBg()}
    <div class="dbt-top"><div class="dbt-kick">Votación</div><h1 class="title-font">🗳️ El dibujo más divertido</h1><p class="dbt-sub">Votad desde el móvil · <span id="dbvCount"></span></p></div>
    <div class="dbt-clock small"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" class="bg"/><circle cx="50" cy="50" r="45" class="fg" id="dbtRing"/></svg><b id="dbtCd"></b></div>
    <div class="dbv-grid" style="--cols:${cols};--sz:${sz.toFixed(1)}rem">${D.map((d, k) => `<div class="dbv-card" style="--tc:${ctx.team(d.by)?.color};animation-delay:${k * 0.08}s">${img(d.key, 'dbv-img')}<small>${ctx.esc(d.prompt)}</small></div>`).join('')}</div></div>`;
}

export function render(s, prev, root, ctx, { force, tick: isTick }) {
  const G = s.party;
  const stage = G.stage === 'done' ? 'vote' : G.stage;
  let key = `dib:${s.games}:${G.round || 1}:${stage}:${G.step}`;
  if (stage === 'reveal') key += ':' + G.rev.c; // la cadena es munta un cop; els passos no la refan
  if (built !== key || !root.querySelector('.dbt, .dbr')) {
    if (isTick && built === key) return;
    built = key;
    if (stage === 'write' || stage === 'draw' || stage === 'guess') {
      root.innerHTML = playHTML(s, ctx); lastTick = -1;
      sayOnce(ctx, `${s.games}:${G.round || 1}:${G.step}`, SAYS[stage]);
      if (G.step) ctx.SFX.go();
    } else if (stage === 'reveal') {
      // (la cadena sencera: capçalera i tira; els passos s'actualitzen a sota)
      root.innerHTML = revealShell(s, ctx); stepShown = null;
      root.querySelector('#dbrNext').onclick = () => ctx.act('next');
      root.querySelector('#dbrPause').onclick = () => ctx.net.act('pause');
    } else {
      root.innerHTML = voteHTML(s, ctx);
      fetchKeys(ctx, allDrawings(G).map((d) => d.key));
      sayOnce(ctx, `${s.games}:vote`, '¡Ahora votad el dibujo más divertido!');
    }
  }
  if (stage === 'reveal' && stepShown !== G.rev.id) {
    const R = G.rev;
    revealStep(s, ctx, root); stepShown = R.id;
    // dibuixos d'aquesta cadena i de la següent
    fetchKeys(ctx, [R.c, R.c + 1].filter((c) => c < G.chains.length).flatMap((c) => G.chains[c].items.filter((x) => x.t === 'draw' && x.v).map((x) => x.v)));
    const fresh = shownRev !== R.id; shownRev = R.id;
    if (!fresh) { /* la pantalla s'ha refet: sense tornar a fer sorolls */ }
    else if (R.i < 0) { sayOnce(ctx, `${s.games}:rev:${R.c}`, R.c === 0 ? '¡Vamos a ver qué ha pasado con esta cadena!' : ['¡Vamos a ver qué ha pasado con esta cadena!', 'Uy, uy, uy…'][R.c % 2]); ctx.SFX.drum(); }
    else {
      const items = G.chains[R.c].items;
      ctx.SFX.whoosh();
      if (R.i === items.length - 1 && items.length > 2) {
        const lastT = [...items].reverse().find((x) => x.t === 'text').v;
        const same = norm(items[0].v) === norm(lastT);
        setTimeout(() => { if (shownRev === R.id) { if (same) { ctx.SFX.fanfare(); ctx.confetti(); ctx.say('¡Increíble! ¡Ha llegado entera!'); } else { ctx.SFX.fail(); ctx.say(R.c % 2 ? '¡Qué lío más divertido!' : 'Uy, uy, uy…'); } } }, 900);
      }
    }
    fillImgs(root, ctx);
    ackWhenShown(ctx, root, R.id);
  }
  fillImgs(root, ctx);
  if (stage === 'write' || stage === 'draw' || stage === 'guess') updatePlay(s, ctx, root);
  else if (stage === 'vote') {
    if (!isTick) fetchKeys(ctx, allDrawings(G).map((d) => d.key)); // per si s'havia perdut la connexió
    clock(s, ctx, root);
    const c = root.querySelector('#dbvCount');
    if (c) c.textContent = `${(G.voted || []).length} voto${(G.voted || []).length === 1 ? '' : 's'}`;
  }
  void force;
}

export function music(s) { return s.party?.stage === 'reveal' ? 'intrigue' : 'ambient'; }
export function stop() { built = ''; shownRev = null; ackFor = null; stepShown = null; lastTick = -1; said = new Set(); doneSeen = new Set(); }

export function overBody(s, ctx) {
  const G = s.party, D = allDrawings(G), T = G.tally || {};
  const top = D.filter((d) => T[d.id]).sort((a, b) => T[b.id] - T[a.id]);
  const best = top.length ? T[top[0].id] : 0;
  const win = top.filter((d) => T[d.id] === best).slice(0, 3);
  const rest = top.filter((d) => !win.includes(d)).slice(0, 4);
  fetchKeys(ctx, [...win, ...rest].map((d) => d.key));
  const im = (d) => { const src = ctx.drawCache[d.key]; return src ? `<img src="${src}" alt="">` : '<div class="dbt-blank">…</div>'; };
  if (!win.length) return `<p class="dbo-none">Nadie ha votado… ¡todos los artistas ganan! 🎨</p>`;
  return `<div class="dbo">
    <div class="dbo-win">${win.map((d) => `<div class="dbo-card" style="--tc:${ctx.team(d.by)?.color}">${im(d)}<b>«${ctx.esc(d.prompt)}»</b><span>⭐ ${T[d.id]} voto${T[d.id] === 1 ? '' : 's'}</span></div>`).join('')}</div>
    ${rest.length ? `<div class="dbo-rest">${rest.map((d) => `<div class="dbo-mini" style="--tc:${ctx.team(d.by)?.color}">${im(d)}<span>⭐ ${T[d.id]}</span></div>`).join('')}</div>` : ''}</div>`;
}
