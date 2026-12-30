// Mímica (mòbil). L'actor veu la paraula secreta i els botons «Encertat» / «Passar»; ningú més la veu.
// En mode individual, en tocar «Encertat» es tria qui ho ha endevinat. La resta de mòbils: «Mira la mímica!».
import { CATS } from './mimica-data.js';

const cd = (at) => `<span class="cd" data-end="${at}"></span>`;
const cat = (id) => CATS[id] || { name: '?', emoji: '❓' };
let vibTurn = '', vibNext = '';

function head(S, ctx) {
  const G = S.party, me = ctx.myTeam;
  const T = G.turn;
  return `<div class="mm-head">${ctx.teamChip(me)}<span class="mm-pts">⭐ ${G.score[me.id]} punto${G.score[me.id] === 1 ? '' : 's'}</span></div>
    ${T ? `<div class="mm-round">Ronda ${T.round} de ${G.rounds} · Turno ${T.n + 1} de ${G.total}</div>` : ''}`;
}
const avP = (ctx, pid, cls) => { const p = ctx.P(pid); return p ? ctx.avatar(p, ctx.photos, cls) : ''; };
const nm = (ctx, pid) => ctx.esc(ctx.P(pid)?.name || '?');

export function view(S, ctx) {
  const G = S.party, T = G.turn, my = ctx.my || {}, pid = ctx.pid;
  const solo = G.teamMode !== 'parelles';
  if (G.stage === 'intro') {
    const nx = G.next, mine = nx && nx.actor === pid;
    return `${head(S, ctx)}<div class="panel mm-card center"><div class="mm-emoji">🤫</div><h2>Mímica</h2>
      <p>Cuando te toque, verás una palabra aquí en el móvil. Hazla <b>solo con gestos</b>: ¡nada de hablar!</p>
      <p class="muted">${solo ? 'Adivina cualquiera: +1 para quien la acierta y +1 para quien hace la mímica.' : 'Adivina tu pareja: cada acierto, +1 para el equipo.'}</p></div>
      <div class="panel center mm-next ${mine ? 'me' : ''}">${mine ? '🎬 <b>¡Empiezas tú!</b> Prepárate…' : `Empieza ${avP(ctx, nx?.actor, 'mm-av-s')} <b>${nm(ctx, nx?.actor)}</b>`}<div class="muted">⏱️ ${cd(G.introEndsAt)} s</div></div>`;
  }
  if (G.stage === 'done' || !T) return `<div class="center mm-wait"><div class="mm-emoji">🥁</div><h2>¡Se acabó!</h2><p class="muted">Mira la tele 📺</p></div>`;
  const actor = T.actor === pid;
  const actorTeam = ctx.team(T.team);
  const mate = !solo && actorTeam.pids.includes(pid) && !actor;
  if (G.stage === 'ready') {
    if (actor) {
      return `<div class="mm-actor-ready center"><div class="mm-kick">🎬 ¡Te toca a ti!</div><h1>Prepárate…</h1>
        <div class="mm-count">${cd(T.startAt)}</div>
        <p>Ahora saldrá la palabra. <b>¡No hables ni hagas ruidos!</b> 🤐</p>
        <p class="muted">${solo ? 'Cuando alguien la acierte, toca «Acertado» y elige quién ha sido.' : 'Cuando tu pareja la acierte, toca «Acertado».'}</p></div>`;
    }
    return `${head(S, ctx)}${watchHTML(ctx, T, solo, mate, `Empieza en ${cd(T.startAt)} s`)}`;
  }
  if (G.stage === 'play') {
    if (actor) {
      const w = my.word;
      const bar = `<div class="mm-bar"><span class="mm-time">⏱️ ${T.graceAt ? '0' : cd(T.endsAt)}</span><span>✅ ${T.hits}</span><span>⏭️ ${T.maxPass - T.passes}</span></div>`;
      if (!w) return `${bar}<div class="center mm-wait"><h2>Un momento…</h2></div>`;
      const c = cat(w.cat);
      if (T.picking) {
        const others = S.players.filter((p) => !actorTeam.pids.includes(p.id) && ctx.teamOf(p.id));
        return `${bar}<div class="mm-pick"><h2>🙋 ¿Quién lo ha adivinado?</h2>
          <p class="muted center">«${ctx.esc(w.t)}»${T.graceAt ? ' · ⏰ Se acabó el tiempo, ¡elige rápido!' : ''}</p>
          <div class="mm-who">${others.map((p) => `<button class="mm-whob" data-mmwho="${ctx.esc(p.id)}" style="--c:${ctx.colorOf(p)}">${ctx.avatar(p, ctx.photos, 'mm-av')}<b>${ctx.esc(p.name)}</b></button>`).join('')}</div>
          <button class="btn ghost" data-mm="cancel">↩️ No, nadie (volver)</button></div>`;
      }
      return `${bar}<div class="mm-word" style="--k:${w.k}">
          <div class="mm-wcat">${c.emoji} ${c.name}</div>
          <div class="mm-wemoji">${w.emoji}</div>
          <div class="mm-wt">${ctx.esc(w.t)}</div>
          <div class="mm-secret">🤫 Solo lo ves tú. ¡Hazlo con gestos!</div></div>
        <button class="btn green mm-hit" data-mm="hit">✅ ¡Acertado!</button>
        <button class="btn ghost mm-passb" data-mm="pass" ${T.passes >= T.maxPass ? 'disabled' : ''}>⏭️ Pasar ${T.passes >= T.maxPass ? '(ya no quedan)' : `(${T.maxPass - T.passes})`}</button>`;
    }
    return `${head(S, ctx)}${watchHTML(ctx, T, solo, mate, `⏱️ ${cd(T.endsAt)} s · ✅ ${T.hits}`)}`;
  }
  if (G.stage === 'recap') {
    const nx = G.next, mine = nx && nx.actor === pid;
    const ok = (T.done || []).filter((w) => w.res === 'ok').length;
    const mineGuess = (T.done || []).filter((w) => w.by === pid).length;
    return `${head(S, ctx)}<div class="panel center mm-card">
        ${T.skipped ? `<div class="mm-emoji">${T.skipped === 'off' ? '😴' : '⏭️'}</div><h2>${T.skipped === 'off' ? `${nm(ctx, T.actor)} no está` : 'Turno saltado'}</h2>`
          : `<div class="mm-emoji">⏰</div><h2>¡Se acabó el tiempo!</h2><p>${actor ? 'Has' : `<b>${nm(ctx, T.actor)}</b> ha`} hecho adivinar <b>${ok}</b> ${ok === 1 ? 'palabra' : 'palabras'}</p>${mineGuess ? `<p class="mm-good">🙋 Has adivinado ${mineGuess}: ¡+${mineGuess}!</p>` : ''}`}
        <p class="muted">Mira la tele 📺</p></div>
      ${nx ? `<div class="panel center mm-next ${mine ? 'me' : ''}">${mine ? '🎬 <b>¡Ahora te toca a ti!</b><br>Coge el móvil y prepárate…' : `Siguiente: ${avP(ctx, nx.actor, 'mm-av-s')} <b>${nm(ctx, nx.actor)}</b>`}</div>` : ''}`;
  }
  return `<div class="center mm-wait"><h2>Mira la tele 📺</h2></div>`;
}

function watchHTML(ctx, T, solo, mate, sub) {
  const line = solo ? '🗣️ ¡Grita la respuesta en voz alta! Si la aciertas, +1 punto.'
    : mate ? '🗣️ ¡Adivínalo y dilo en voz alta!'
      : '🤐 Ahora adivina su pareja: vosotros, ¡calladitos!';
  return `<div class="mm-watch center ${mate ? 'mate' : ''}">
    ${avP(ctx, T.actor, 'mm-av-l')}
    <h2>¡Mira la mímica de ${nm(ctx, T.actor)}! 🤫</h2>
    <p class="mm-line">${line}</p>
    <p class="muted">${sub}</p></div>`;
}

export function bind(S, ctx) {
  const G = S.party, T = G.turn;
  if (T && T.actor === ctx.pid && (G.stage === 'ready' || G.stage === 'play') && vibTurn !== T.id) { vibTurn = T.id; ctx.vib([200, 100, 200]); }
  if (G.stage === 'recap' && G.next && G.next.actor === ctx.pid && T && vibNext !== T.id) { vibNext = T.id; ctx.vib(150); }
  const w = ctx.my?.word;
  const send = (op, extra = {}) => { if (!w) return; ctx.act(op, { k: w.k, ...extra }); };
  // si el missatge es perd o el servidor el rebutja, els botons es tornen a activar
  const relock = (els) => setTimeout(() => els.forEach((x) => { if (x.isConnected && !(x.dataset.mm === 'pass' && T.passes >= T.maxPass)) x.disabled = false; }), 2500);
  const hit = ctx.$('[data-mm="hit"]');
  if (hit) hit.onclick = () => { ctx.vib(40); hit.disabled = true; send('hit'); relock([hit]); };
  const pass = ctx.$('[data-mm="pass"]');
  if (pass) pass.onclick = () => { ctx.vib(20); pass.disabled = true; send('pass'); relock([pass]); };
  const cancel = ctx.$('[data-mm="cancel"]');
  if (cancel) cancel.onclick = () => { ctx.vib(20); send('cancel'); };
  ctx.$$('[data-mmwho]').forEach((b) => (b.onclick = () => { ctx.vib(40); const all = ctx.$$('[data-mmwho]'); all.forEach((x) => (x.disabled = true)); send('who', { pid: b.dataset.mmwho }); relock([...all]); }));
}
