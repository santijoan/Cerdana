// Parxís (servidor). 2-4 equips (individual o parelles: la parella comparteix color i fitxes). Un sol dau.
import { GOAL, CORR0, assignColors, moveOptions, bestOption, cellOf } from '../../public/games/parchis-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 2, max: 4 };
const INTRO_MS = 6000;      // temps per llegir com es juga
const DICE_MS = 900;        // animació del dau a la tele
const STEP_MS = 230;        // per casella quan una fitxa camina
const BONUS_STEP_MS = 140;  // les 20 / 10 caselles de premi van més de pressa
const AUTO_ONE_MS = 1200;   // si només hi ha un moviment possible, es fa sol
const IDLE_MS = 30000;      // si ningú fa res en 30 s, juga sol
const IDLE_OFF_MS = 6000;   // si ningú de l'equip està connectat, juga sol aviat
const MAX_ROUNDS = 400;     // xarxa de seguretat: no s'eternitza mai

const rid = () => Math.random().toString(36).slice(2, 9);
const connected = (st, teamId) => st.party.teams.find((t) => t.id === teamId).pids.some((id) => st.players.find((p) => p.id === id)?.connected !== false);
const idleFor = (st, teamId) => (connected(st, teamId) ? IDLE_MS : IDLE_OFF_MS);
const teamName = (st, id) => st.party.teams.find((t) => t.id === id)?.name || '?';
// verb en singular o plural segons si l'equip és d'una persona o de més
const vb = (st, id, one, many) => ((st.party.teams.find((t) => t.id === id)?.pids.length || 1) > 1 ? many : one);

export function start(st, now) {
  const G = st.party;
  G.col = assignColors(G.teams);
  G.pcs = Object.fromEntries(G.teams.map((t) => [t.id, [-1, -1, -1, -1]]));
  // ordre de joc: seguint el tauler (groc → blau → vermell → verd), començant pel primer equip
  const seq = [...G.teams].sort((a, b) => G.col[a.id] - G.col[b.id]).map((t) => t.id);
  const k = seq.indexOf(G.teams[0].id);
  G.order = [...seq.slice(k), ...seq.slice(0, k)];
  G.turnIdx = 0;
  G.turnN = 1;
  G.last = null;
  G.roll = null;
  G.introUntilAt = now + INTRO_MS;
  newTurn(st, G.order[0], now);
  G.turn.phase = 'intro';
  st.timer = { at: now + INTRO_MS, kind: 'party' };
}

function newTurn(st, team, now, keep = null) {
  const G = st.party;
  G.turn = { team, id: rid(), phase: 'roll', d: 0, v: 0, sixes: keep ? keep.sixes : 0, lastPiece: keep ? keep.lastPiece : null, again: false, bonus: [], bonusN: 0, opts: [], sinceAt: now };
  st.timer = { at: now + idleFor(st, team), kind: 'party' };
}

function setPick(st, now, opts, delayOne) {
  const T = st.party.turn;
  T.phase = 'pick';
  T.opts = opts;
  T.sinceAt = now;
  st.timer = { at: now + (opts.length === 1 ? delayOne : idleFor(st, T.team)), kind: 'party' };
}

function anim(st, now, ms) {
  const T = st.party.turn;
  T.phase = 'anim';
  T.opts = [];
  st.party.busyUntilAt = now + ms;
  st.timer = { at: now + ms, kind: 'party' };
}

function event(st, ev) { st.party.last = { id: rid(), ...ev }; }

function roll(st, now, auto = false) {
  const G = st.party, T = G.turn, P = G.pcs[T.team];
  const d = 1 + Math.floor(Math.random() * 6);
  const v = d === 6 && !P.includes(-1) ? 7 : d;
  T.d = d; T.v = v;
  if (d === 6) T.sixes++;
  T.again = d === 6 && T.sixes < 3;
  G.roll = { id: rid(), team: T.team, d, v, auto, sixes: T.sixes };
  if (d === 6 && T.sixes >= 3) {
    // tres sisos: l'última fitxa moguda torna a casa (si no és al passadís o a la meta)
    const i = T.lastPiece;
    let ev = { kind: 'three', team: T.team, text: `¡${teamName(st, T.team)} ${vb(st, T.team, 'ha', 'han')} sacado tres seises!` };
    if (i !== null && P[i] >= 0 && P[i] < CORR0) {
      ev = { ...ev, piece: i, cell: cellOf(G.col[T.team], P[i]), text: `¡Tres seises! Una ficha de ${teamName(st, T.team)} vuelve a casa` };
      P[i] = -1;
    }
    event(st, ev);
    T.bonus = [];
    anim(st, now, DICE_MS + 2600);
    return;
  }
  const opts = moveOptions(G.col, G.pcs, T.team, v, d);
  if (!opts.length) {
    event(st, { kind: 'pass', team: T.team, text: `${teamName(st, T.team)} ${vb(st, T.team, 'no puede', 'no pueden')} mover ninguna ficha con un ${v}` });
    anim(st, now, DICE_MS + 1600);
    return;
  }
  setPick(st, now, opts, DICE_MS + AUTO_ONE_MS);
}

function move(st, now, o) {
  const G = st.party, T = G.turn, c = G.col[T.team];
  const isBonus = T.phase === 'pick' && T.bonusN > 0;
  G.pcs[T.team][o.i] = o.to;
  T.lastPiece = o.i;
  const name = teamName(st, T.team);
  let text = o.exit ? `${name} ${vb(st, T.team, 'saca', 'sacan')} una ficha de casa` : `${name} ${vb(st, T.team, 'mueve', 'mueven')} la ficha ${o.i + 1}`;
  if (o.cap) {
    G.pcs[o.cap.team][o.cap.i] = -1;
    T.bonus.push(20);
    text = `¡${name} se ${vb(st, T.team, 'come', 'comen')} una ficha de ${teamName(st, o.cap.team)}! +20`;
  }
  if (o.goal) { T.bonus.push(10); text = `¡${name} ${vb(st, T.team, 'lleva', 'llevan')} una ficha a la meta! +10`; }
  const won = G.pcs[T.team].every((p) => p === GOAL);
  event(st, { kind: 'move', team: T.team, piece: o.i, col: c, from: o.from, to: o.to, path: o.path, cap: o.cap, goal: o.goal, exit: o.exit, bonus: isBonus ? T.bonusN : 0, text, won });
  T.bonusN = 0;
  const ms = 250 + o.path.length * (isBonus ? BONUS_STEP_MS : STEP_MS) + (o.cap ? 1400 : 0) + (o.goal ? 1200 : 0);
  if (won) {
    G.winners = [T.team];
    G.finishAt = now + ms + 3500;
    T.phase = 'anim'; T.opts = [];
    G.busyUntilAt = now + ms;
    st.timer = { at: G.finishAt, kind: 'party' };
    return;
  }
  anim(st, now, ms);
}

// després d'una animació: premis pendents, tornar a tirar (6) o torn del següent
function advance(st, now) {
  const G = st.party, T = G.turn;
  while (T.bonus.length) {
    const n = T.bonus.shift();
    const opts = moveOptions(G.col, G.pcs, T.team, n, null);
    if (opts.length) { T.bonusN = n; T.v = n; setPick(st, now, opts, AUTO_ONE_MS); return; }
    event(st, { kind: 'lost', team: T.team, text: `${teamName(st, T.team)} ${vb(st, T.team, 'no puede', 'no pueden')} usar el premio de ${n}` });
    anim(st, now, 1600);
    return;
  }
  if (T.again) { newTurn(st, T.team, now, T); return; }
  G.turnIdx = (G.turnIdx + 1) % G.order.length;
  if (G.turnIdx === 0) G.turnN++;
  if (G.turnN > MAX_ROUNDS) return finishByRank(st, now);
  newTurn(st, G.order[G.turnIdx], now);
}

export function rank(G) {
  const score = (tid) => { const P = G.pcs[tid]; return P.filter((p) => p === GOAL).length * 1000 + P.reduce((a, p) => a + Math.max(0, p + 1), 0); };
  return [...G.teams].sort((a, b) => score(b.id) - score(a.id));
}

function finishByRank(st, now) {
  const G = st.party;
  G.winners = [rank(G)[0].id];
  G.finishAt = now + 2000;
  G.turn.phase = 'anim'; G.turn.opts = [];
  st.timer = { at: G.finishAt, kind: 'party' };
}

export function act(st, me, team, msg, now) {
  const G = st.party, T = G.turn;
  if (G.winners.length) return err('El juego ya ha terminado');
  if (T.team !== team.id) return err('No es vuestro turno');
  if (T.phase === 'intro') return err('Un momento, que empieza…');
  if (msg.op === 'roll') {
    if (T.phase !== 'roll') return err('Ahora no toca tirar');
    roll(st, now);
    return ok();
  }
  if (msg.op === 'move') {
    if (T.phase !== 'pick') return err('Ahora no toca mover');
    if (msg.tid && msg.tid !== T.id) return err('Ese movimiento ya no vale');
    const o = T.opts[msg.k | 0];
    if (!o) return err('Movimiento no válido');
    move(st, now, o);
    return ok();
  }
  return err();
}

export function timer(st, now) {
  const G = st.party, T = G.turn;
  if (G.winners.length) {
    if (now >= G.finishAt - 50) { st.phase = 'partyOver'; st.timer = null; return true; }
    st.timer = { at: G.finishAt, kind: 'party' };
    return false;
  }
  if (T.phase === 'intro') { newTurn(st, T.team, now); return true; }
  if (T.phase === 'roll') { roll(st, now, true); return true; }
  if (T.phase === 'pick') { move(st, now, bestOption(T.opts)); return true; }
  advance(st, now);
  return true;
}

export function pub(st) {
  const G = st.party, T = G.turn;
  return {
    col: G.col, pcs: G.pcs, order: G.order, turnN: G.turnN, last: G.last, roll: G.roll, introUntilAt: G.introUntilAt, busyUntilAt: G.busyUntilAt || 0,
    turn: { team: T.team, id: T.id, phase: T.phase, d: T.d, v: T.v, sixes: T.sixes, bonusN: T.bonusN, again: T.again, sinceAt: T.sinceAt, opts: T.opts.map((o) => ({ i: o.i, from: o.from, to: o.to, cap: !!o.cap, goal: o.goal, exit: o.exit, cell: o.path[o.path.length - 1] })) },
  };
}
