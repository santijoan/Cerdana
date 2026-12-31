// ¡Última! (servidor). Joc de cartes per descartar-se: cada equip (persona o parella) té una mà;
// en parella, qualsevol dels mòbils de l'equip pot jugar. La mà només viatja a priv() (cadascú la seva).
// Etapes: intro → play → roundEnd → (deal → play → roundEnd)… → done → partyOver.
// Lògica pura i determinista excepte l'atzar (Math.random): es pot provar amb una simulació (sense xarxa).
import { makeDeck, canPlay, sortHand, cardPts, COLOR_IDS, DECK_SIZE, TURN_MS, DRAWN_MS, CATCH_GRACE_MS, INTRO_MS } from '../../public/games/cartas-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 2, max: 12 };
export const HAND = 7;
export const DEAL_MS = 3500;        // animació de repartir (rondes 2 i 3)
export const ROUND_END_MS = 13500;  // resum de la ronda
export const OVER_MS = 7500;        // celebració abans del podi
export const OFF_MS = 3500;         // equip sense ningú connectat: juga sol després d'això
export const AFK_MS = 9000;         // equip que ja ha deixat passar el temps 2 cops: juga sol abans
const POLL = 3000;
const EV_KEEP = 24;

const rid = () => Math.random().toString(36).slice(2, 9);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isOn = (st, pid) => { const p = st.players.find((x) => x.id === pid); return !!p && p.connected !== false; }; // qui ja no és a la sala (l'han tret) compta com a desconnectat
const teamOn = (st, tid) => st.party.teams.find((t) => t.id === tid)?.pids.some((pid) => isOn(st, pid));
const top = (G) => G.discard[G.discard.length - 1] || null;

function ev(G, k, data = {}) {
  G.evN = (G.evN || 0) + 1;
  G.ev.push({ n: G.evN, k, ...data });
  if (G.ev.length > EV_KEEP) G.ev.splice(0, G.ev.length - EV_KEEP);
}

export function start(st, now) {
  const G = st.party;
  G.order = shuffle(G.teams.map((t) => t.id));
  G.rounds = 1;
  G.round = 0;
  G.score = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.wins = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.afk = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.ev = []; G.evN = 0;
  G.history = [];
  dealRound(st, now);
  G.stage = 'intro';
  G.introEndsAt = now + INTRO_MS;
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

// reparteix una ronda nova: baralla sencera, 7 cartes a cada equip i una carta numèrica a la pila
function dealRound(st, now) {
  const G = st.party;
  G.round++;
  G.deck = shuffle(makeDeck());
  G.discard = [];
  G.hands = {};
  for (const t of G.order) G.hands[t] = G.deck.splice(0, HAND);
  // la primera carta de la pila: un número (les especials tornen a la baralla)
  let guard = 0;
  while (guard++ < 200) {
    const c = G.deck.shift();
    if (/^\d$/.test(c.v)) { G.discard.push(c); break; }
    G.deck.splice(Math.floor(Math.random() * (G.deck.length + 1)), 0, c);
  }
  G.color = top(G).c;
  G.dir = 1;
  // qui comença: a la ronda 1 el primer de l'ordre; després, el següent de qui va començar l'anterior
  G.startIdx = G.round === 1 ? 0 : ((G.startIdx || 0) + 1) % G.order.length;
  G.turnIdx = G.startIdx;
  G.turn = null;
  G.uno = null;            // equip amb 1 carta: { team, called, sinceAt }
  G.pre = null;            // equip que ha dit «¡Última!» abans de tirar la penúltima: { team, turn }
  G.noPlay = 0;            // torns seguits sense que ningú tiri (si la baralla és buida i no es pot jugar)
  G.roundWin = null;
  G.fresh = {};
  G.turnN = 0;
  ev(G, 'deal', { round: G.round, card: top(G) });
}

function beginTurn(st, now, idx = st.party.turnIdx) {
  const G = st.party;
  G.turnIdx = ((idx % G.order.length) + G.order.length) % G.order.length;
  const team = G.order[G.turnIdx];
  G.turnN++;
  const afk = (G.afk[team] || 0) >= 2;
  G.turn = { id: rid(), team, n: G.turnN, sinceAt: now, endsAt: now + (afk ? AFK_MS : TURN_MS), drawn: null, autoAt: teamOn(st, team) ? null : now + OFF_MS };
  G.stage = 'play';
  schedule(st, now);
}

function schedule(st, now) {
  const G = st.party, T = G.turn;
  if (G.stage !== 'play' || !T) return;
  let at = Math.min(T.endsAt, now + POLL);
  if (T.autoAt) at = Math.min(at, T.autoAt);
  st.timer = { at: Math.max(at, now + 50), kind: 'party' };
}

// avança n posicions en el sentit actual
const stepIdx = (G, n) => G.turnIdx + G.dir * n;

// treu una carta de la baralla; si és buida, es barregen les de la pila (menys la de dalt)
function drawOne(G) {
  if (!G.deck.length && G.discard.length > 1) {
    const keep = G.discard.pop();
    G.deck = shuffle(G.discard);
    G.discard = [keep];
    ev(G, 'shuffle', { count: G.deck.length });
  }
  return G.deck.shift() || null;
}
function drawN(G, team, n, why, by = null) {
  const got = [];
  for (let i = 0; i < n; i++) { const c = drawOne(G); if (!c) break; G.hands[team].push(c); got.push(c.id); }
  if (G.uno && G.uno.team === team && G.hands[team].length !== 1) G.uno = null;
  (G.fresh ||= {})[team] = got; // les cartes noves només les veu el mòbil de l'equip (priv)
  ev(G, 'draw', { team, count: got.length, why, by });
  return got;
}

// l'equip actual tira una o més cartes del mateix número/símbol (ja validades). La primera val sobre la pila;
// l'última posa el color. Efectes acumulats: 2× Salta → salten dos equips, 2× Roba 2 → el següent roba 4…
function playCards(st, now, cards, color, auto = false) {
  const G = st.party, T = G.turn, team = T.team;
  const hand = G.hands[team];
  const k = cards.length, v = cards[0].v;
  for (const card of cards) {
    hand.splice(hand.findIndex((c) => c.id === card.id), 1);
    G.discard.push(card);
  }
  const last = cards[k - 1];
  G.color = last.c || color;
  G.noPlay = 0;
  if (G.uno && G.uno.team !== team) G.uno = null; // ja ha jugat el següent: massa tard per pillar-lo
  cards.forEach((card, i) => ev(G, 'play', { team, card, color: card.c || G.color, auto, left: hand.length + (k - 1 - i), multi: k, i }));
  if (k > 1) ev(G, 'multi', { team, count: k, v });
  if (hand.length === 1) {
    const pre = G.pre && G.pre.team === team && G.pre.turn === T.id;
    G.uno = { team, called: !!pre || auto, sinceAt: now };
    if (G.uno.called) ev(G, 'ultima', { team, auto });
  } else if (G.uno && G.uno.team === team) G.uno = null;
  G.pre = null;
  const n = G.order.length;
  const at = (s) => G.order[((stepIdx(G, s) % n) + n) % n];
  let steps = 1;
  if (v === 'skip') {
    const m = Math.min(k, n - 1); // amb 2 jugadors, saltar-ne dos és tornar a tirar
    steps = 1 + m;
    ev(G, 'skip', { team: at(1), teams: Array.from({ length: m }, (_, i) => at(i + 1)), count: k });
  }
  if (v === 'rev') {
    if (k % 2) G.dir = -G.dir;
    steps = n === 2 ? 2 : 1;
    ev(G, 'rev', { dir: G.dir, count: k });
  }
  if (v === 'd2' || v === 'w4') {
    const victim = at(1);
    drawN(G, victim, (v === 'd2' ? 2 : 4) * k, v, team);
    steps = 2;
  }
  if (v === 'w' || v === 'w4') ev(G, 'color', { color: G.color, team });
  if (!hand.length) return endRound(st, now, team);
  beginTurn(st, now, stepIdx(G, steps));
}
const playCard = (st, now, card, color, auto = false) => playCards(st, now, [card], color, auto);

// es pot quedar amb 1 carta en aquest torn? (per poder dir «¡Última!» abans de tirar)
function canReachOne(G, team) {
  const hand = G.hands[team], T = G.turn;
  if (hand.length < 2 || !T || T.team !== team || T.drawn != null) return false;
  return hand.some((c) => canPlay(c, top(G), G.color) && hand.filter((x) => x.v === c.v).length >= hand.length - 1);
}

function passTurn(st, now, why = 'pass') {
  const G = st.party, T = G.turn;
  G.noPlay++;
  ev(G, 'pass', { team: T.team, why });
  if (G.uno && G.uno.team !== T.team) G.uno = null;
  // seguretat: si la baralla és buida i fa molt que ningú pot tirar, la ronda s'acaba (guanya qui té menys cartes)
  if (!G.deck.length && G.discard.length <= 1 && G.noPlay >= G.order.length * 2) {
    const min = Math.min(...G.order.map((t) => G.hands[t].length));
    return endRound(st, now, G.order.find((t) => G.hands[t].length === min), true);
  }
  beginTurn(st, now, stepIdx(G, 1));
}

function endRound(st, now, winner, stuck = false) {
  const G = st.party;
  const pts = {};
  let total = 0;
  for (const t of G.order) { if (t === winner) continue; pts[t] = G.hands[t].reduce((s, c) => s + cardPts(c), 0); total += pts[t]; }
  G.score[winner] += total;
  G.wins[winner]++;
  G.roundWin = { team: winner, pts: total, from: pts, stuck, hands: Object.fromEntries(G.order.map((t) => [t, sortHand(G.hands[t])])) };
  G.history.push({ round: G.round, team: winner, pts: total });
  G.turn = null; G.uno = null; G.pre = null;
  G.endedAt = now; // la tele deixa veure l'última jugada uns segons abans del resum
  ev(G, 'win', { team: winner, round: G.round });
  if (G.round >= G.rounds) {
    G.stage = 'done';
    const best = Math.max(...G.teams.map((t) => G.score[t.id]));
    G.winners = G.rounds === 1 ? [winner] : G.teams.filter((t) => G.score[t.id] === best).map((t) => t.id);
    G.overAt = now + OVER_MS + (G.rounds > 1 ? 4000 : 0);
    st.timer = { at: G.overAt, kind: 'party' };
  } else {
    G.stage = 'roundEnd';
    G.nextAt = now + ROUND_END_MS;
    st.timer = { at: G.nextAt, kind: 'party' };
  }
}

// ---------- jugador automàtic (equips desconnectats o que no responen) ----------
function bestColor(hand) {
  const n = { o: 0, a: 0, t: 0, g: 0 };
  for (const c of hand) if (c.c) n[c.c] += 1 + (/^\d$/.test(c.v) ? 0 : 0.5);
  const best = COLOR_IDS.reduce((b, c) => (n[c] > n[b] ? c : b), COLOR_IDS[Math.floor(Math.random() * 4)]);
  return best;
}
export function autoChoice(G, team) {
  const hand = G.hands[team], t = top(G), T = G.turn;
  let cands = hand.filter((c) => canPlay(c, t, G.color));
  if (T && T.drawn != null) cands = cands.filter((c) => c.id === T.drawn);
  if (!cands.length) return null;
  const rank = (c) => (!c.c ? (c.v === 'w4' ? 0 : 1) : c.c === G.color ? 10 + (/^\d$/.test(c.v) ? Number(c.v) / 10 : 2) : 5);
  cands.sort((a, b) => rank(b) - rank(a));
  const card = cands[0];
  return { card, color: card.c ? null : bestColor(hand.filter((c) => c.id !== card.id)) };
}
function autoPlay(st, now) {
  const G = st.party, T = G.turn;
  const ch = autoChoice(G, T.team);
  if (ch) return playCard(st, now, ch.card, ch.color, true);
  if (T.drawn != null) return passTurn(st, now, 'auto');
  if (G.uno && G.uno.team !== T.team) G.uno = null;
  const got = drawN(G, T.team, 1, 'turn');
  const c = got.length ? G.hands[T.team].find((x) => x.id === got[0]) : null;
  if (c && canPlay(c, top(G), G.color)) { T.drawn = c.id; return playCard(st, now, c, c.c ? null : bestColor(G.hands[T.team].filter((x) => x.id !== c.id)), true); }
  return passTurn(st, now, 'auto');
}

// s'ha acabat el temps d'un equip connectat: roba una carta i passa
function timeoutTurn(st, now) {
  const G = st.party, T = G.turn;
  G.afk[T.team] = (G.afk[T.team] || 0) + 1;
  if (G.afk[T.team] >= 2 || !teamOn(st, T.team)) return autoPlay(st, now);
  if (T.drawn != null) return passTurn(st, now, 'time');
  ev(G, 'timeout', { team: T.team });
  if (G.uno && G.uno.team !== T.team) G.uno = null;
  drawN(G, T.team, 1, 'time');
  return passTurn(st, now, 'time');
}

// ---------- accions dels mòbils ----------
export function act(st, me, team, msg, now) {
  const G = st.party, T = G.turn, op = msg.op;
  if (!['play', 'draw', 'pass', 'ultima', 'catch'].includes(op)) return err();
  if (G.stage !== 'play' || !T) return err(G.stage === 'intro' ? 'Aún no hemos empezado: ¡mira la tele!' : 'Ahora no se puede');
  const hand = G.hands[team.id];
  if (op === 'ultima') {
    if (G.uno && G.uno.team === team.id) {
      if (G.uno.called) return ok({ stale: true });
      G.uno.called = true; ev(G, 'ultima', { team: team.id, by: me.id });
      return ok();
    }
    if (canReachOne(G, team.id)) {
      if (G.pre && G.pre.turn === T.id) return ok({ stale: true });
      G.pre = { team: team.id, turn: T.id }; ev(G, 'ultima', { team: team.id, by: me.id, pre: true });
      return ok();
    }
    return err(hand.length === 1 ? '¡Ya lo habías dicho!' : 'Solo cuando te quede una carta');
  }
  if (op === 'catch') {
    const U = G.uno;
    if (!U || U.called || U.team === team.id) return ok({ stale: true });
    if (now < U.sinceAt + CATCH_GRACE_MS) return err('¡Espera un segundo! Aún puede decirlo');
    G.uno = null;
    ev(G, 'catch', { team: U.team, by: team.id, byPid: me.id });
    drawN(G, U.team, 2, 'catch', team.id);
    return ok();
  }
  // play / draw / pass: només l'equip que té el torn, i del torn que veu el mòbil
  if (T.team !== team.id) return err('No es vuestro turno');
  if (msg.tid && msg.tid !== T.id) return ok({ stale: true });
  G.afk[team.id] = 0;
  if (op === 'draw') {
    if (T.drawn != null) return ok({ stale: true });
    if (G.uno && G.uno.team !== team.id) G.uno = null; // ja juga el següent: massa tard per pillar-lo
    const got = drawN(G, team.id, 1, 'turn', me.id);
    const c = got.length ? hand.find((x) => x.id === got[0]) : null;
    if (c && canPlay(c, top(G), G.color)) {
      T.drawn = c.id;
      T.endsAt = Math.min(T.endsAt, now + DRAWN_MS);
      if (T.endsAt < now + 6000) T.endsAt = now + 6000;
      schedule(st, now);
      return ok();
    }
    passTurn(st, now, c ? 'nofit' : 'empty');
    return ok();
  }
  if (op === 'pass') {
    if (T.drawn == null) return err('Primero roba una carta');
    passTurn(st, now, 'pass');
    return ok();
  }
  // play: una carta (msg.card) o diverses del mateix número/símbol (msg.cards, en l'ordre triat)
  const ids = Array.isArray(msg.cards) ? msg.cards.map(Number) : [Number(msg.card)];
  if (!ids.length || ids.length > hand.length || new Set(ids).size !== ids.length) return ok({ stale: true });
  let cards = ids.map((id) => hand.find((c) => c.id === id));
  if (cards.some((c) => !c)) return ok({ stale: true });
  if (T.drawn != null && (cards.length > 1 || cards[0].id !== T.drawn)) return err('Solo puedes tirar la carta que acabas de robar');
  if (cards.some((c) => c.v !== cards[0].v)) return err('Para tirar varias, tienen que ser del mismo número o símbolo');
  // la primera ha de valer sobre la de la mesa (si n'hi ha una altra que sí, es posa davant)
  if (!canPlay(cards[0], top(G), G.color)) {
    const i = cards.findIndex((c) => canPlay(c, top(G), G.color));
    if (i < 0) return err(cards.length > 1 ? 'Ninguna de esas cartas se puede tirar ahora' : 'Esa carta no se puede tirar ahora');
    cards = [cards[i], ...cards.filter((_, j) => j !== i)];
  }
  let color = null;
  const last = cards[cards.length - 1];
  if (!last.c) { color = String(msg.color || ''); if (!COLOR_IDS.includes(color)) return err('Elige un color'); }
  playCards(st, now, cards, color);
  return ok();
}

// Botons de la tele: començar ja, nombre de rondes (a la intro), passar de ronda, saltar torn
export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op === 'rounds') {
    if (G.stage !== 'intro') return err('Solo antes de empezar');
    G.rounds = Number(msg.v) === 3 ? 3 : 1;
    return ok();
  }
  if (msg.op !== 'skip') return err();
  if (G.stage === 'intro') { beginTurn(st, now, G.startIdx); ev(G, 'go'); return ok(); }
  if (G.stage === 'roundEnd') { nextRound(st, now); return ok(); }
  if (G.stage === 'deal') { beginTurn(st, now, G.startIdx); return ok(); }
  if (G.stage === 'play') {
    if (!G.turn || msg.id !== G.turn.id || now - G.turn.sinceAt < 1500) return ok({ stale: true });
    timeoutTurn(st, now);
    return ok();
  }
  return err('Ahora no');
}

function nextRound(st, now) {
  const G = st.party;
  dealRound(st, now);
  G.stage = 'deal';
  G.dealEndsAt = now + DEAL_MS;
  st.timer = { at: G.dealEndsAt, kind: 'party' };
}

export function timer(st, now) {
  const G = st.party, T = G.turn;
  if (G.stage === 'done') {
    if (now < G.overAt - 50) { st.timer = { at: G.overAt, kind: 'party' }; return false; }
    st.phase = 'partyOver'; st.timer = null; return true;
  }
  if (G.stage === 'intro') {
    if (now < G.introEndsAt - 50) { st.timer = { at: G.introEndsAt, kind: 'party' }; return false; }
    beginTurn(st, now, G.startIdx); ev(G, 'go'); return true;
  }
  if (G.stage === 'deal') {
    if (now < G.dealEndsAt - 50) { st.timer = { at: G.dealEndsAt, kind: 'party' }; return false; }
    beginTurn(st, now, G.startIdx); return true;
  }
  if (G.stage === 'roundEnd') {
    if (now < G.nextAt - 50) { st.timer = { at: G.nextAt, kind: 'party' }; return false; }
    nextRound(st, now); return true;
  }
  if (G.stage === 'play' && T) {
    const on = teamOn(st, T.team);
    let changed = false;
    if (!on && !T.autoAt) { T.autoAt = now + OFF_MS; changed = true; }
    if (on && T.autoAt && (G.afk[T.team] || 0) < 2) { T.autoAt = null; changed = true; }
    if (T.autoAt && now >= T.autoAt - 50) { autoPlay(st, now); return true; }
    if (now >= T.endsAt - 50) { timeoutTurn(st, now); return true; }
    schedule(st, now);
    return changed;
  }
  return false;
}

// ---------- vistes ----------
export function pub(st) {
  const G = st.party, T = G.turn;
  return {
    stage: G.stage, round: G.round, rounds: G.rounds, order: G.order, dir: G.dir, color: G.color,
    top: top(G), under: G.discard.slice(-4, -1), deckN: G.deck.length, discardN: G.discard.length,
    counts: Object.fromEntries(G.order.map((t) => [t, G.hands[t].length])),
    score: G.score, wins: G.wins, history: G.history,
    turn: T ? { id: T.id, team: T.team, n: T.n, sinceAt: T.sinceAt, endsAt: T.endsAt, drawn: T.drawn != null, auto: !!T.autoAt } : null,
    uno: G.uno ? { team: G.uno.team, called: G.uno.called, sinceAt: G.uno.sinceAt } : null,
    ev: G.ev.slice(-12), evN: G.evN,
    introEndsAt: G.introEndsAt, dealEndsAt: G.dealEndsAt || null, endedAt: G.endedAt || null, nextAt: G.nextAt || null, overAt: G.overAt || null,
    roundWin: G.roundWin,
  };
}

export function priv(st, pid, team) {
  const G = st.party;
  if (!team || !G.hands[team.id]) return {};
  const hand = sortHand(G.hands[team.id]);
  const T = G.turn, t = top(G);
  const mine = G.stage === 'play' && T && T.team === team.id;
  const playable = mine ? hand.filter((c) => canPlay(c, t, G.color) && (T.drawn == null || c.id === T.drawn)).map((c) => c.id) : [];
  return { hand, playable, drawn: mine ? T.drawn : null, mine, fresh: (G.fresh || {})[team.id] || [], pre: !!(G.pre && G.pre.team === team.id && T && G.pre.turn === T.id), canPre: mine && G.stage === 'play' ? canReachOne(G, team.id) : false };
}

// per a la simulació: comprova que no s'ha perdut ni duplicat cap carta
export function cardCount(G) {
  const ids = [...G.deck, ...G.discard, ...Object.values(G.hands).flat()].map((c) => c.id);
  return { total: ids.length, unique: new Set(ids).size, expected: DECK_SIZE };
}
