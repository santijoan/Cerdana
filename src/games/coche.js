// Úbeda al volante (servidor). La conducció (3D) la fa la tele; el servidor només porta
// les etapes (instruccions → "et toca" → torn → resultat → … → final), l'ordre dels torns i els punts.
// Els mandos del mòbil van directes a la tele amb {t:'cc'} (el Durable Object els reenvia sense desar res).
import { ok, err } from '../party.js';
import { INTRO_MS, READY_MS, COUNT_MS, RESULT_MS, FREE_RIDE_MS, DESTS, turnMs, turnsEach } from '../../public/games/coche-data.js';

export const LIMITS = { min: 1, max: 12 };
const FINAL_MS = 5000;

export function start(st, now) {
  const G = st.party;
  const ids = G.teams.map((t) => t.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  G.queue = [];
  for (let k = 0; k < turnsEach(ids.length); k++) G.queue.push(...(k % 2 ? [...ids].reverse() : ids));
  G.turnMs = turnMs(ids.length);
  G.turn = -1;
  G.cur = null;
  G.scores = Object.fromEntries(ids.map((id) => [id, 0]));
  G.best = Object.fromEntries(ids.map((id) => [id, 0]));
  G.done = Object.fromEntries(ids.map((id) => [id, 0])); // torns jugats
  G.turns = [];
  G.last = null;
  G.seed = Math.floor(Math.random() * 1e9);
  // modalitat (es tria a les instruccions): missions amb punts o passeig lliure
  G.free = false;
  G.curs = [];       // equips que condueixen ara (missions: un; passeig lliure: fins a dos cotxes)
  G.dest = {};       // passeig lliure: pid → { i: índex de DESTS (-1 = cap), n: comptador }
  G.slots = [];
  G.stage = 'intro';
  G.introEndsAt = now + INTRO_MS;
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

const isOn = (st, team) => team.pids.some((id) => st.players.find((p) => p.id === id)?.connected !== false);

// Passeig lliure: es condueix de dos en dos (pantalla partida): per parelles, cada parella; individual, els
// jugadors s'agrupen de dos en dos en l'ordre de la cua. Es va rotant fins que la tele torna a la sala.
function freeSlots(G) {
  const ids = [...new Set(G.queue)];
  if (G.teamMode === 'parelles') return ids.map((id) => [id]);
  const out = []; for (let i = 0; i < ids.length; i += 2) out.push(ids.slice(i, i + 2));
  return out;
}
function nextRide(st, now) {
  const G = st.party;
  G.turn++;
  G.curs = G.slots[G.turn % G.slots.length];
  G.cur = G.curs[0];
  G.stage = 'ready';
  G.readyEndsAt = now + READY_MS;
  G.playAt = 0; G.turnEndsAt = 0;
  G.last = null;
  G.dest = {};
  st.timer = { at: G.readyEndsAt, kind: 'party' };
}

function nextTurn(st, now) {
  const G = st.party;
  if (G.free) return nextRide(st, now);
  G.turn++;
  if (G.turn >= G.queue.length) return finish(st, now);
  G.cur = G.queue[G.turn];
  G.curs = [G.cur];
  G.stage = 'ready';
  G.readyEndsAt = now + READY_MS;
  G.playAt = 0;
  G.last = null;
  st.timer = { at: G.readyEndsAt, kind: 'party' };
}

function beginPlay(st, now) {
  const G = st.party;
  G.stage = 'play';
  G.playAt = now;                         // la tele compta 3, 2, 1 i després corre el rellotge del torn
  if (G.free) { // sense límit si només hi ha un grup de pilots; si n'hi ha més, es canvien cada FREE_RIDE_MS
    G.turnEndsAt = G.slots.length > 1 ? now + COUNT_MS + FREE_RIDE_MS : 0;
    st.timer = G.turnEndsAt ? { at: G.turnEndsAt, kind: 'party' } : null;
    return;
  }
  G.turnEndsAt = now + COUNT_MS + G.turnMs;
  st.timer = { at: G.turnEndsAt + 25000, kind: 'party' }; // si la tele no diu res (tancada), el torn acaba sense punts
}

function endTurn(st, now, r) {
  const G = st.party;
  const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const res = { tid: G.cur, pts: n(r?.pts, 20000), m: n(r?.m, 99), o: n(r?.o, 999), c: !!r?.c, absent: !!r?.absent };
  G.scores[G.cur] += res.pts;
  G.best[G.cur] = Math.max(G.best[G.cur], res.pts);
  G.done[G.cur]++;
  G.turns.push(res);
  G.last = res;
  G.stage = 'result';
  G.nextAt = now + RESULT_MS;
  st.timer = { at: G.nextAt, kind: 'party' };
}

function finish(st, now) {
  const G = st.party;
  const top = Math.max(...G.teams.map((t) => G.scores[t.id]));
  G.winners = top > 0 ? G.teams.filter((t) => G.scores[t.id] === top).map((t) => t.id) : [];
  G.stage = 'final';
  G.cur = null;
  G.nextAt = now + FINAL_MS;
  st.timer = { at: G.nextAt, kind: 'party' };
}

// Mòbil: el pilot diu «¡Listo!» quan té el mòbil a la mà
export function act(st, me, team, msg, now) {
  const G = st.party;
  if (msg.op === 'ready') {
    if (G.stage !== 'ready' || !G.curs.includes(team.id)) return err('Todavía no te toca');
    beginPlay(st, now);
    return ok();
  }
  // a les instruccions, qualsevol mòbil tria la modalitat
  if (msg.op === 'mode') return setMode(G, msg);
  // passeig lliure: el pilot tria on vol anar (el GPS l'hi porta)
  if (msg.op === 'dest') {
    if (!G.free || !G.curs.includes(team.id) || !['ready', 'play'].includes(G.stage)) return err('Ahora no conduces');
    const i = Math.floor(Number(msg.i));
    if (!(i >= -1 && i < DESTS.length)) return err();
    G.dest[me.id] = { i, n: (G.dest[me.id]?.n || 0) + 1 };
    return ok();
  }
  return err('Usa los mandos de la pantalla');
}

// Tele: 'go' (saltar instruccions), 'turn' (resultat del torn), 'start' (començar el torn ja)
function setMode(G, msg) {
  if (G.stage !== 'intro') return err('La partida ya ha empezado');
  G.free = !!msg.free;
  G.slots = G.free ? freeSlots(G) : [];
  return ok();
}

export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op === 'mode') return setMode(G, msg);
  // passeig lliure: canviar de pilots ara
  if (msg.op === 'next') {
    if (!G.free || !['ready', 'play'].includes(G.stage)) return err();
    nextRide(st, now);
    return ok();
  }
  if (msg.op === 'go') {
    if (G.stage !== 'intro') return err();
    nextTurn(st, now);
    return ok();
  }
  if (msg.op === 'start') {
    if (G.stage !== 'ready') return err();
    beginPlay(st, now);
    return ok();
  }
  if (msg.op === 'turn') {
    if (G.free || G.stage !== 'play' || Number(msg.r) !== G.turn) return ok({ silentFor: [] }); // ja comptat (dues teles)
    endTurn(st, now, msg);
    return ok();
  }
  return err();
}

export function timer(st, now) {
  const G = st.party;
  if (G.stage === 'intro') { nextTurn(st, now); return true; }
  if (G.stage === 'ready') {
    if (G.free) { // algú dels pilots hi és: comença; si no, el grup següent
      if (G.teams.some((t) => G.curs.includes(t.id) && isOn(st, t))) beginPlay(st, now); else nextRide(st, now);
      return true;
    }
    const t = G.teams.find((x) => x.id === G.cur);
    if (t && isOn(st, t)) beginPlay(st, now); // si el mòbil hi és, comença igualment
    else endTurn(st, now, { pts: 0, absent: true }); // no hi és: es salta el torn
    return true;
  }
  if (G.stage === 'play') { if (G.free) nextRide(st, now); else endTurn(st, now, { pts: 0 }); return true; }
  if (G.stage === 'result') { nextTurn(st, now); return true; }
  if (G.stage === 'final') { st.phase = 'partyOver'; st.timer = null; return true; }
  return false;
}

export function pub(st) {
  const G = st.party;
  return {
    stage: G.stage, turn: G.turn, queue: G.queue, cur: G.cur, curs: G.curs, free: G.free, slots: G.slots, dest: G.dest, turnMs: G.turnMs, seed: G.seed,
    introEndsAt: G.introEndsAt, readyEndsAt: G.readyEndsAt || 0, playAt: G.playAt || 0, turnEndsAt: G.turnEndsAt || 0, nextAt: G.nextAt || 0,
    scores: G.scores, best: G.best, done: G.done, turns: G.turns, last: G.last,
  };
}
