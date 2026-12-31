// ¡Última! (mòbil): cadascú només veu la seva mà (en parella, la de l'equip). Les cartes que es poden tirar
// s'il·luminen; tocar-ne una la tira (els comodins demanen el color). Si tens més cartes del mateix número/símbol,
// el primer toc la tria i pots afegir-hi les iguals («Tirar 2 cartas»); un segon toc a la mateixa la tira sola.
// Botons: robar (sempre, encara que en puguis tirar), passar, «¡Última!» i «¡Te pillé!».
import { COLORS, COLOR_IDS, cardHTML, VALUES } from './cartas-data.js';

let pick = null;          // comodí pendent de triar color: { ids, t }
let sel = null;           // cartes triades per tirar juntes: { ids: [...], t }
let vibTurn = '', seenHand = new Set(), handKey = '', newIds = new Set(), lastGame = '';

const cd = (at) => `<span class="cd" data-end="${at}"></span>`;
const nm = (ctx, t) => ctx.esc(t?.name || '?');

function strip(S, ctx) {
  const G = S.party, T = G.turn;
  return `<div class="cp-strip">${G.order.map((tid) => {
    const t = ctx.team(tid), n = G.counts[tid];
    const me = ctx.myTeam?.id === tid;
    return `<span class="cp-op ${T?.team === tid ? 'cur' : ''} ${me ? 'me' : ''} ${G.uno?.team === tid ? 'uno' : ''}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${me ? 'Tú' : nm(ctx, t)}</b><i>${n}</i></span>`;
  }).join(`<span class="cp-dir">${G.dir > 0 ? '›' : '‹'}</span>`)}</div>`;
}

function topBox(S) {
  const G = S.party, c = COLORS[G.color];
  return `<div class="cp-top" style="--gc:${c.hex}">
    <div class="cp-topc">${cardHTML(G.top, 'ph', G.top && !G.top.c ? G.color : null)}</div>
    <div class="cp-topi"><small>En la mesa</small><b><span class="cp-dot" style="--q:${c.hex}"></span>${c.short}</b><span class="cp-dirl">${G.dir > 0 ? '🔃 sentido normal' : '🔄 sentido al revés'}</span></div></div>`;
}

function handHTML(my, playable, canTap) {
  const h = my.hand || [];
  const cls = h.length > 20 ? 'xs' : h.length > 12 ? 'sm' : '';
  const sv = sel && sel.ids.length ? h.find((c) => c.id === sel.ids[0])?.v : null;
  const state = (c) => {
    if (sv != null) { const k = sel.ids.indexOf(c.id); return k >= 0 ? 'sel' : c.v === sv ? 'ok add' : 'no'; }
    return playable.has(c.id) ? 'ok' : canTap ? 'no' : '';
  };
  return `<div class="cp-hand ${cls}">${h.map((c) => { const k = sel ? sel.ids.indexOf(c.id) : -1; return `<button class="cp-c ${state(c)} ${newIds.has(c.id) ? 'new' : ''} ${my.drawn === c.id ? 'drawn' : ''}" data-cid="${c.id}" data-wild="${c.c ? '' : '1'}">${cardHTML(c, 'ph')}${k >= 0 ? `<em class="cp-n">${k + 1}</em>` : ''}</button>`; }).join('')}</div>`;
}
// cartes de la mà amb el mateix número/símbol que `card` (sense comptar-la)
const twins = (my, card) => (my.hand || []).filter((c) => c.id !== card.id && c.v === card.v);
function selBar(my) {
  const h = my.hand || [], cs = sel.ids.map((id) => h.find((c) => c.id === id)).filter(Boolean);
  if (!cs.length) return '';
  const last = cs[cs.length - 1], more = twins(my, cs[0]).filter((c) => !sel.ids.includes(c.id)).length;
  const col = last.c ? `<span class="cp-dot" style="--q:${COLORS[last.c].hex}"></span>${COLORS[last.c].short}` : 'el que elijas';
  return `<div class="cp-multi"><div class="cp-mh">${cs.length === 1
    ? (more ? `Tienes ${more === 1 ? 'otra igual' : more + ' más iguales'}: <b>tócala${more > 1 ? 's' : ''} para tirarlas juntas</b>, o vuelve a tocar la tuya para tirarla sola.` : 'Vuelve a tocarla o pulsa Tirar.')
    : `Color final: <b>${col}</b> (lo pone la última que tocas)${more ? ` · puedes añadir ${more} más` : ''}`}</div>
    <div class="cp-mb"><button class="btn green" data-cpgo="1">✅ Tirar ${cs.length === 1 ? 'la carta' : cs.length + ' cartas'}</button><button class="btn ghost" data-cpsel="0">✖️</button></div></div>`;
}

function pickerHTML() {
  return `<div class="cp-pick"><div class="cp-pickin"><h2>🎨 Elige el color</h2>
    <div class="cp-pickg">${COLOR_IDS.map((c) => `<button class="cp-pc" data-color="${c}" style="--q:${COLORS[c].hex};--qd:${COLORS[c].dark}"><span>${COLORS[c].emoji}</span>${COLORS[c].short}</button>`).join('')}</div>
    <button class="btn ghost" data-cpcancel="1">↩️ Mejor otra carta</button></div></div>`;
}

export function view(S, ctx) {
  const G = S.party, my = ctx.my || {}, T = G.turn, me = ctx.myTeam;
  if (lastGame !== String(S.games)) { lastGame = String(S.games); seenHand = new Set(); handKey = ''; newIds = new Set(); pick = null; sel = null; }
  // cartes noves a la mà (es marquen una estona)
  const ids = (my.hand || []).map((c) => c.id), hk = ids.join(',');
  if (hk !== handKey) {
    const fresh = handKey ? ids.filter((id) => !seenHand.has(id)) : [];
    newIds = new Set(fresh);
    seenHand = new Set(ids); handKey = hk;
  }
  const pairNote = me && me.pids.length > 1 ? `<div class="cp-pair">👫 Cartas compartidas con ${ctx.esc(me.pids.filter((id) => id !== ctx.pid).map((id) => ctx.P(id)?.name || '?').join(' y '))}</div>` : '';
  if (G.stage === 'intro') {
    return `<div class="cp-wrap"><div class="cp-head">${ctx.teamChip(me)}</div>
      <div class="panel cp-rules"><h2>🃏 ¡Última!</h2>
        <p>Tira una carta del <b>mismo color</b> o del <b>mismo número/símbolo</b> que la de la mesa. Si no tienes, <b>roba</b> (puedes robar siempre, aunque tengas).</p>
        <p>✌️ ¿Tienes <b>varias iguales</b>? Toca una y luego las demás: <b>se tiran juntas</b>.</p>
        <p>Con <b>una sola carta</b>, pulsa <b>«¡Última!»</b>. Si te pillan antes, ¡robas 2!</p>
        <p class="muted">Gana quien se queda sin cartas. ⏱️ ${cd(G.introEndsAt)} s · Mira la tele 📺</p></div>
      ${pairNote}<h3 class="cp-ht">Tus cartas (${ids.length})</h3>${handHTML(my, new Set(), false)}</div>`;
  }
  if (G.stage === 'roundEnd' || G.stage === 'done') {
    const W = G.roundWin, wt = W && ctx.team(W.team), mine = W && me && W.team === me.id;
    return `<div class="cp-wrap center"><div class="big-emoji">${mine ? '🏆' : '🃏'}</div>
      <h1>${mine ? (me.pids.length > 1 ? '¡Os habéis quedado sin cartas!' : '¡Te has quedado sin cartas!') : `¡${nm(ctx, wt)} ${wt?.pids.length > 1 ? 'se quedan' : 'se queda'} sin cartas!`}</h1>
      ${G.rounds > 1 ? `<p>Ronda ${G.round} de ${G.rounds} · Tus puntos: <b>${G.score[me.id]}</b></p>` : ''}
      <p class="muted">${G.stage === 'roundEnd' ? `Siguiente ronda en ${cd(G.nextAt)} s` : 'Mira la tele 📺'}</p></div>`;
  }
  if (G.stage === 'deal' || !T) return `<div class="cp-wrap center"><div class="big-emoji">🔀</div><h2>Repartiendo cartas…</h2><p class="muted">Ronda ${G.round} de ${G.rounds}</p></div>`;
  const mineTurn = !!my.mine;
  const playable = new Set(my.playable || []);
  const turnTeam = ctx.team(T.team);
  const U = G.uno;
  const n = ids.length;
  let status;
  if (mineTurn) status = `<div class="cp-st me"><b>${me.pids.length > 1 ? '¡Os toca!' : '¡Te toca!'}</b> <span>⏱️ ${cd(T.endsAt)} s</span><small>${my.drawn != null ? 'Has robado una carta que sirve: tócala para tirarla o pulsa Pasar' : playable.size ? 'Toca una carta iluminada para tirarla (o roba si prefieres)' : 'No tienes ninguna que sirva: roba una carta'}</small></div>`;
  else status = `<div class="cp-st">Le toca a ${ctx.teamAvs(turnTeam)} <b>${nm(ctx, turnTeam)}</b> <span>⏱️ ${cd(T.endsAt)} s</span></div>`;
  const btns = [];
  if (!mineTurn || my.drawn != null || (sel && sel.t !== T.id)) sel = null;
  if (sel) { sel.ids = sel.ids.filter((id) => ids.includes(id)); if (!sel.ids.length) sel = null; }
  if (mineTurn && my.drawn == null && !sel) btns.push(`<button class="btn ${playable.size ? 'ghost' : ''} cp-draw" data-cp="draw">🂠 Robar carta</button>`);
  if (mineTurn && my.drawn != null) btns.push('<button class="btn ghost cp-pass" data-cp="pass">⏭️ Pasar</button>');
  const canCall = (U && U.team === me.id && !U.called) || (mineTurn && (my.canPre ?? (n === 2 && playable.size)) && my.drawn == null && !my.pre);
  if (canCall) btns.push('<button class="btn cp-ultima" data-cp="ultima">📣 ¡Última!</button>');
  else if ((U && U.team === me.id && U.called) || my.pre) btns.push('<span class="cp-said">✅ ¡Última dicha!</span>');
  let catchBtn = '';
  if (U && !U.called && U.team !== me.id) {
    const vt = ctx.team(U.team);
    catchBtn = `<button class="btn red cp-catch" data-cp="catch">🫵 ¡Te pillé! <small>${nm(ctx, vt)} ${vt.pids.length > 1 ? 'tienen 1 carta y no han dicho' : 'tiene 1 carta y no ha dicho'} «¡Última!»</small></button>`;
  }
  return `<div class="cp-wrap ${mineTurn ? 'myturn' : ''} ${sel ? 'has-sel' : ''}">
    ${strip(S, ctx)}
    ${topBox(S)}
    ${status}
    ${catchBtn}
    ${btns.length ? `<div class="cp-btns">${btns.join('')}</div>` : ''}
    ${pairNote}
    <h3 class="cp-ht">Tus cartas (${n})</h3>
    ${handHTML(my, playable, mineTurn)}
    ${sel ? selBar(my) : ''}
    ${pick ? pickerHTML() : ''}
  </div>`;
}

export function bind(S, ctx) {
  const G = S.party, my = ctx.my || {}, T = G.turn;
  if (T && my.mine && vibTurn !== T.id) { vibTurn = T.id; ctx.vib([120, 60, 120]); }
  const tid = T?.id;
  const hand = my.hand || [];
  const send = (ids) => {
    const cs = ids.map((id) => hand.find((c) => c.id === id)).filter(Boolean);
    if (!cs.length) return;
    sel = null;
    if (!cs[cs.length - 1].c) { pick = { ids: cs.map((c) => c.id), t: tid }; ctx.vib(20); ctx.rerender(); return; }
    ctx.vib(30);
    cs.forEach((c) => { const b = ctx.$(`[data-cid="${c.id}"]`); if (b) { b.classList.add('going'); b.disabled = true; } });
    ctx.act('play', cs.length > 1 ? { cards: cs.map((c) => c.id), tid } : { card: cs[0].id, tid });
    if (cs.length > 1) ctx.rerender();
  };
  const nope = (b, text) => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); ctx.vib(60); ctx.toast(text); };
  ctx.$$('[data-cid]').forEach((b) => (b.onclick = () => {
    const id = Number(b.dataset.cid), card = hand.find((c) => c.id === id);
    if (!my.mine) { ctx.toast('Espera tu turno ⏳'); return; }
    if (!card) return;
    const ok = (my.playable || []).includes(id);
    if (sel && sel.ids.length) {
      const first = hand.find((c) => c.id === sel.ids[0]);
      if (sel.ids.includes(id)) { // segon toc a una triada: si és l'única, es tira; si no, es treu
        if (sel.ids.length === 1) return send(sel.ids);
        sel.ids = sel.ids.filter((x) => x !== id); ctx.vib(15); ctx.rerender(); return;
      }
      if (first && card.v === first.v) { sel.ids.push(id); ctx.vib(20); ctx.rerender(); return; }
      if (!ok) return nope(b, 'Para tirar varias, tienen que ser del mismo número o símbolo');
      sel = null; // ha tocat una altra carta que es pot tirar: comença de nou amb aquesta
    }
    if (!ok) return nope(b, my.drawn != null ? 'Solo puedes tirar la carta que has robado' : 'Esa carta no se puede tirar ahora');
    if (my.drawn == null && twins(my, card).length) { sel = { ids: [id], t: tid }; ctx.vib(20); ctx.rerender(); return; }
    send([id]);
  }));
  const go = ctx.$('[data-cpgo]');
  if (go) go.onclick = () => { if (sel) send(sel.ids); };
  const unsel = ctx.$('[data-cpsel]');
  if (unsel) unsel.onclick = () => { sel = null; ctx.rerender(); };
  ctx.$$('[data-color]').forEach((b) => (b.onclick = () => {
    if (!pick) return;
    const p = pick; pick = null; ctx.vib(30);
    ctx.act('play', p.ids.length > 1 ? { cards: p.ids, color: b.dataset.color, tid: p.t } : { card: p.ids[0], color: b.dataset.color, tid: p.t });
    ctx.rerender();
  }));
  const cancel = ctx.$('[data-cpcancel]');
  if (cancel) cancel.onclick = () => { pick = null; ctx.rerender(); };
  // si el torn ha passat mentre triava el color, es tanca
  if (pick && (!my.mine || pick.t !== tid)) { pick = null; setTimeout(() => ctx.rerender(), 0); }
  ctx.$$('[data-cp]').forEach((b) => (b.onclick = () => {
    const op = b.dataset.cp;
    ctx.vib(op === 'catch' || op === 'ultima' ? [60, 40, 60] : 30);
    b.disabled = true; setTimeout(() => { if (b.isConnected) b.disabled = false; }, 1500);
    ctx.act(op, op === 'draw' || op === 'pass' ? { tid } : {});
  }));
}
void VALUES;
