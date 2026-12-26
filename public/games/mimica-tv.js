// Mímica (tele): instruccions, «Preparats» amb compte enrere, el torn amb rellotge gran, categoria i encerts,
// el resum de paraules del torn i el marcador. La paraula secreta no arriba mai a la tele (només la categoria).
import { CATS } from './mimica-data.js';

export const tick = true;
let curS = null, built = '', stageKey = '', scoreKey = '', doneKey = '', lastSec = -1, said = new Set(), seenHits = new Set(), lastCat = '', timers = [];

const cat = (id) => CATS[id] || { name: '?', emoji: '❓' };
const secs = (at, ctx) => Math.max(0, Math.ceil((at - ctx.now()) / 1000));
function sayOnce(ctx, key, text) { if (said.has(key)) return; said.add(key); ctx.say(text); }
const av = (ctx, pid, cls = '') => { const p = ctx.P(pid); return p ? ctx.avatar(p, ctx.photos, cls) : ''; };
const nm = (ctx, pid) => ctx.esc(ctx.P(pid)?.name || '?');
const RES = { ok: '✅', pass: '⏭️', time: '⏰' };

function shell() {
  return `<div class="mmt">
    <div class="mmt-main">
      <div class="mmt-head"><span class="mmt-kick" id="mmtKick"></span><button class="btn ghost mmt-skip" id="mmtSkip">⏭️ Saltar torn</button></div>
      <div class="mmt-stage" id="mmtStage"></div>
    </div>
    <aside class="mmt-side"><div class="mmt-side-t title-font">🏆 Marcador</div><div id="mmtScore" class="mmt-score"></div></aside>
  </div>`;
}

function guessLine(s, ctx, T) {
  const G = s.party, tm = ctx.team(T.team);
  if (G.teamMode === 'parelles') {
    const mates = tm.pids.filter((id) => id !== T.actor);
    return `${mates.length > 1 ? 'Endevinen' : 'Endevina'} ${mates.map((id) => `${av(ctx, id, 'mmt-mini')}<b>${nm(ctx, id)}</b>`).join(' i ')}`;
  }
  return '🗣️ Tothom pot endevinar: crideu la resposta!';
}

// ---------- etapes ----------
function introHTML(s, ctx) {
  const G = s.party, solo = G.teamMode !== 'parelles', nx = G.next;
  return `<div class="mmt-intro">
    <div class="mmt-logo">🤫</div><h1 class="title-font">Mímica</h1>
    <div class="mmt-rules">
      <div><span>📱</span><p>Qui fa mímica veu la paraula al <b>seu mòbil</b>. Ningú més la veu!</p></div>
      <div><span>🤐</span><p>Prohibit parlar o fer sorolls: només gestos! <b>60 segons</b> per fer-ne endevinar tantes com pugueu.</p></div>
      <div><span>${solo ? '🙋' : '👫'}</span><p>${solo ? 'Endevina qualsevol: <b>+1</b> per a qui l’encerta i <b>+1</b> per a qui fa la mímica.' : 'Només endevina <b>la teva parella</b>: cada encert, <b>+1</b> per a l’equip.'}</p></div>
      <div><span>⏭️</span><p>Si una és massa difícil, es pot <b>passar</b> (3 cops per torn).</p></div>
    </div>
    <div class="mmt-first">${nx ? `Comença ${av(ctx, nx.actor, 'mmt-mid')}<b>${nm(ctx, nx.actor)}</b>` : ''} · <span id="mmtIntroCd"></span></div>
  </div>`;
}

function readyHTML(s, ctx) {
  const T = s.party.turn, tm = ctx.team(T.team);
  return `<div class="mmt-ready" style="--tc:${tm.color}">
    <div class="mmt-ready-l">${av(ctx, T.actor, 'mmt-huge')}<div class="mmt-who"><b>${nm(ctx, T.actor)}</b> fa mímica</div>${s.party.teamMode === 'parelles' ? ctx.teamChip(tm) : ''}<div class="mmt-guess">${guessLine(s, ctx, T)}</div></div>
    <div class="mmt-ready-r"><div class="mmt-prep title-font">Preparats…</div><div class="mmt-big" id="mmtReadyN"></div><div class="mmt-hush">🤐 Recordeu: sense parlar!</div></div>
  </div>`;
}

function playHTML(s, ctx) {
  const T = s.party.turn, tm = ctx.team(T.team);
  return `<div class="mmt-play" style="--tc:${tm.color}">
    <div class="mmt-actor">${av(ctx, T.actor, 'mmt-huge')}<div class="mmt-who"><b>${nm(ctx, T.actor)}</b> fa mímica 🤫</div>${s.party.teamMode === 'parelles' ? ctx.teamChip(tm) : ''}<div class="mmt-guess">${guessLine(s, ctx, T)}</div></div>
    <div class="mmt-center">
      <div class="mmt-clock" id="mmtClock"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" class="bg"/><circle cx="50" cy="50" r="45" class="fg" id="mmtRing"/></svg><b id="mmtSec"></b></div>
      <div class="mmt-cat" id="mmtCat"></div>
    </div>
    <div class="mmt-stats">
      <div class="mmt-hits"><small>Encerts</small><b id="mmtHits">0</b></div>
      <div class="mmt-pass" id="mmtPass"></div>
      <div class="mmt-pop" id="mmtPop"></div>
    </div>
    <div class="mmt-done" id="mmtDone"></div>
  </div>`;
}

function wordCard(w, ctx, k) {
  return `<div class="mmt-w ${w.res}" style="animation-delay:${(k * 0.07).toFixed(2)}s"><span class="e">${w.emoji}</span><span class="t">${ctx.esc(w.t)}</span><span class="r">${RES[w.res] || ''}</span>${w.by ? `<span class="by">${av(ctx, w.by, 'mmt-mini')}${nm(ctx, w.by)}</span>` : ''}</div>`;
}

function recapHTML(s, ctx) {
  const G = s.party, T = G.turn, tm = ctx.team(T.team), nx = G.next;
  const last = !nx;
  const nextLine = last ? '🏁 Era l’últim torn!' : `Ara toca a ${av(ctx, nx.actor, 'mmt-mid')}<b>${nm(ctx, nx.actor)}</b> · prepara’t! <span id="mmtNextCd"></span>`;
  if (T.skipped) {
    return `<div class="mmt-recap skip"><div class="mmt-zz">${T.skipped === 'off' ? '😴' : '⏭️'}</div>
      <h1 class="title-font">${T.skipped === 'off' ? `${nm(ctx, T.actor)} no hi és…` : 'Torn saltat'}</h1>
      <p class="mmt-sub">Passem al següent!</p><div class="mmt-next">${nextLine}</div></div>`;
  }
  const words = T.done || [];
  const ok = words.filter((w) => w.res === 'ok').length;
  return `<div class="mmt-recap" style="--tc:${tm.color}">
    <div class="mmt-rhead">${av(ctx, T.actor, 'mmt-mid')}<div><h1 class="title-font">S'ha acabat el temps!</h1>
      <p class="mmt-sub"><b>${nm(ctx, T.actor)}</b> ${ok === 0 ? 'no n’ha fet endevinar cap 😅' : `ha fet endevinar <b class="gold">${ok}</b> ${ok === 1 ? 'paraula' : 'paraules'}${ok >= 6 ? ' 🔥' : ''}`}</p></div></div>
    <div class="mmt-words ${words.length > 10 ? 'many' : ''}">${words.length ? words.map((w, k) => wordCard(w, ctx, k)).join('') : '<p class="mmt-sub">Cap paraula…</p>'}</div>
    <div class="mmt-next">${nextLine}</div></div>`;
}

function doneHTML() {
  return `<div class="mmt-intro"><div class="mmt-logo">🥁</div><h1 class="title-font">S'ha acabat la mímica!</h1><p class="mmt-sub">Mirem qui ha guanyat…</p></div>`;
}

// ---------- marcador ----------
function scoreHTML(s, ctx) {
  const G = s.party, T = G.turn;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  return rank.map((t) => `<div class="mmt-st ${T && T.team === t.id && G.stage !== 'done' ? 'cur' : ''}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><span>${G.score[t.id]}</span></div>`).join('');
}

function kick(s) {
  const G = s.party, T = G.turn;
  if (G.stage === 'intro') return `${G.rounds} ${G.rounds > 1 ? 'rondes' : 'ronda'} · ${G.total} torns`;
  if (G.stage === 'done' || !T) return 'Final';
  return `Ronda ${T.round} de ${G.rounds} · Torn ${T.n + 1} de ${G.total}`;
}

// ---------- actualitzacions ----------
function updPlay(s, ctx, root) {
  const T = s.party.turn;
  const left = Math.max(0, T.endsAt - ctx.now()), sec = Math.ceil(left / 1000);
  const secEl = root.querySelector('#mmtSec'), ring = root.querySelector('#mmtRing'), clock = root.querySelector('#mmtClock');
  if (secEl) secEl.textContent = T.graceAt && left <= 0 ? '⏰' : sec;
  if (ring) ring.style.strokeDashoffset = String(283 * (1 - left / 60000));
  clock?.classList.toggle('hurry', sec <= 10);
  if (sec <= 5 && sec > 0 && sec !== lastSec) { lastSec = sec; ctx.SFX.tick(); }
  const catEl = root.querySelector('#mmtCat');
  const ck = T.picking ? 'picking' : T.cat ? `${T.cat}:${T.nWords}` : 'none';
  if (catEl && ck !== lastCat) {
    lastCat = ck;
    if (T.picking) catEl.innerHTML = `<div class="mmt-catin pick"><span class="e">🙋</span><div><small>Encertat!</small><b>Qui ho ha endevinat?</b></div></div>`;
    else if (T.cat) { const c = cat(T.cat); catEl.innerHTML = `<div class="mmt-catin"><span class="e">${c.emoji}</span><div><small>Categoria</small><b>${c.name}</b></div></div>`; }
    else catEl.innerHTML = '';
  }
  const h = root.querySelector('#mmtHits');
  if (h && h.textContent !== String(T.hits)) h.textContent = T.hits;
  const p = root.querySelector('#mmtPass');
  if (p) { const l = T.maxPass - T.passes; const v = `⏭️ ${l === 0 ? 'Ja no pot passar' : `Pot passar ${l} ${l === 1 ? 'cop' : 'cops'}`}`; if (p.textContent !== v) p.textContent = v; }
  // paraules ja resoltes (encertades o passades): xips que van apareixent
  const words = T.done || [];
  const dk = T.id + ':' + words.length;
  if (dk !== doneKey) {
    doneKey = dk;
    const box = root.querySelector('#mmtDone');
    if (box) box.innerHTML = words.slice(-8).map((w) => `<span class="mmt-chip ${w.res}">${RES[w.res]} ${ctx.esc(w.t)}${w.by ? ` <i>${nm(ctx, w.by)}</i>` : ''}</span>`).join('');
    const lastW = words[words.length - 1], key = T.id + ':' + words.length;
    if (lastW && !seenHits.has(key)) {
      seenHits.add(key);
      const pop = root.querySelector('#mmtPop');
      if (lastW.res === 'ok') {
        ctx.SFX.ding();
        if (pop) { pop.innerHTML = `<span class="ok">+1${lastW.by ? ` ${av(ctx, lastW.by, 'mmt-mini')}` : ''}</span>`; restart(pop); }
        h?.classList.remove('bump'); void h?.offsetWidth; h?.classList.add('bump');
        if (T.hits % 5 === 0) ctx.confetti();
      } else if (lastW.res === 'pass') {
        ctx.SFX.whoosh();
        if (pop) { pop.innerHTML = '<span class="pass">Passa!</span>'; restart(pop); }
      }
    }
  }
}
function restart(el) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }

export function render(s, prev, root, ctx, { tick: isTick }) {
  const G = s.party, T = G.turn;
  const key = 'mim:' + s.games;
  curS = s; // el botó ha d'enviar el torn que es veu ARA (no el de quan es va crear la pantalla)
  if (built !== key || !root.querySelector('.mmt')) {
    built = key; stageKey = ''; scoreKey = ''; doneKey = ''; lastCat = '';
    root.innerHTML = shell();
    root.querySelector('#mmtSkip').onclick = () => { const S = curS.party; ctx.SFX.blip(); ctx.act('skip', { id: S.turn?.id || null }); };
  }
  const sk = `${G.stage}:${T?.id || ''}`;
  const stage = root.querySelector('#mmtStage');
  if (sk !== stageKey) {
    stageKey = sk; lastSec = -1; lastCat = ''; doneKey = '';
    if (G.stage === 'intro') { stage.innerHTML = introHTML(s, ctx); sayOnce(ctx, s.games + ':intro', 'Benvinguts a la mímica! Qui fa mímica no pot parlar ni fer sorolls!'); }
    else if (G.stage === 'ready') { stage.innerHTML = readyHTML(s, ctx); ctx.SFX.drum(); sayOnce(ctx, T.id + ':ready', 'Preparats…'); }
    else if (G.stage === 'play') {
      stage.innerHTML = playHTML(s, ctx);
      // les paraules que ja hi havia (p. ex. si la tele s'ha recarregat) no fan soroll
      (T.done || []).forEach((_, i) => seenHits.add(T.id + ':' + (i + 1)));
      if (ctx.now() - T.startAt < 4000) { ctx.SFX.go(); sayOnce(ctx, T.id + ':go', 'Silenci! Comença la mímica!'); }
    } else if (G.stage === 'recap') {
      stage.innerHTML = recapHTML(s, ctx);
      if (T.skipped) { ctx.SFX.fail(); if (T.skipped === 'off') sayOnce(ctx, T.id + ':off', 'No hi és… passem al següent!'); }
      else {
        ctx.SFX.slam(); sayOnce(ctx, T.id + ':end', "S'ha acabat el temps!");
        if (T.hits >= 6) timers.push(setTimeout(() => { ctx.SFX.fanfare(); sayOnce(ctx, T.id + ':great', 'Increïble! Quina màquina!'); }, 2200));
      }
    } else if (G.stage === 'done') { stage.innerHTML = doneHTML(); ctx.SFX.drum(); sayOnce(ctx, s.games + ':done', "S'ha acabat la mímica! Mirem qui ha guanyat!"); }
    const sb = root.querySelector('#mmtSkip');
    sb.textContent = G.stage === 'intro' ? '▶️ Començar ja' : G.stage === 'recap' ? '⏭️ Següent' : '⏭️ Saltar torn';
    sb.style.visibility = G.stage === 'done' ? 'hidden' : '';
  }
  root.querySelector('#mmtKick').textContent = kick(s);
  const sc = scoreHTML(s, ctx);
  if (sc !== scoreKey) { scoreKey = sc; root.querySelector('#mmtScore').innerHTML = sc; }
  // rellotges (en pausa queden quiets: res de comptar ni de fer tic-tac darrere la pantalla de pausa)
  if (s.paused) return;
  if (G.stage === 'intro') { const e = root.querySelector('#mmtIntroCd'); if (e) e.textContent = `comencem en ${secs(G.introEndsAt, ctx)} s`; }
  else if (G.stage === 'ready') {
    const e = root.querySelector('#mmtReadyN'), n = secs(T.startAt, ctx);
    if (e && e.textContent !== String(n || '🤫')) { e.textContent = n || '🤫'; restart(e); if (n > 0 && n <= 5) ctx.SFX.tick(); }
  } else if (G.stage === 'play') updPlay(s, ctx, root);
  else if (G.stage === 'recap') { const e = root.querySelector('#mmtNextCd'); if (e && T.nextAt) e.textContent = `(${secs(T.nextAt, ctx)} s)`; }
  void isTick; void prev;
}

export function music(s) { return s.party?.stage === 'play' ? 'intrigue' : 'ambient'; }
export function stop() { timers.forEach(clearTimeout); timers = []; built = ''; stageKey = ''; scoreKey = ''; doneKey = ''; lastCat = ''; lastSec = -1; said = new Set(); seenHits = new Set(); }

export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  return `<div class="pt-rank">${rank.map((t) => `<div style="--tc:${t.color}"><span>${1 + rank.filter((x) => G.score[x.id] > G.score[t.id]).length}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.score[t.id]} punt${G.score[t.id] === 1 ? '' : 's'}${G.teamMode !== 'parelles' && G.guessed?.[t.pids[0]] ? ` · 🙋 ${G.guessed[t.pids[0]]} endevinad${G.guessed[t.pids[0]] === 1 ? 'a' : 'es'}` : ''}</em></div>`).join('')}</div>`;
}
