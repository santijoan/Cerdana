// Úbeda al volante (servidor). La conducció (3D) la fa la tele; el servidor només porta
// les etapes (instruccions → "et toca" → torn → resultat → … → final), l'ordre dels torns i els punts.
// Els mandos del mòbil van directes a la tele amb {t:'cc'} (el Durable Object els reenvia sense desar res).
import { ok, err } from '../party.js';
import { INTRO_MS, READY_MS, COUNT_MS, RESULT_MS, turnMs, turnsEach } from '../../public/games/coche-data.js';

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
  G.stage = 'intro';
  G.introEndsAt = now + INTRO_MS;
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

const isOn = (st, team) => team.pids.some((id) => st.players.find((p) => p.id === id)?.connected !== false);

function nextTurn(st, now) {
  const G = st.party;
  G.turn++;
  if (G.turn >= G.queue.length) return finish(st, now);
  G.cur = G.queue[G.turn];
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
    if (G.stage !== 'ready' || team.id !== G.cur) return err('Todavía no te toca');
    beginPlay(st, now);
    return ok();
  }
  return err('Usa los mandos de la pantalla');
}

// Tele: 'go' (saltar instruccions), 'turn' (resultat del torn), 'start' (començar el torn ja)
export function tvAct(st, msg, now) {
  const G = st.party;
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
    if (G.stage !== 'play' || Number(msg.r) !== G.turn) return ok({ silentFor: [] }); // ja comptat (dues teles)
    endTurn(st, now, msg);
    return ok();
  }
  return err();
}

export function timer(st, now) {
  const G = st.party;
  if (G.stage === 'intro') { nextTurn(st, now); return true; }
  if (G.stage === 'ready') {
    const t = G.teams.find((x) => x.id === G.cur);
    if (t && isOn(st, t)) beginPlay(st, now); // si el mòbil hi és, comença igualment
    else endTurn(st, now, { pts: 0, absent: true }); // no hi és: es salta el torn
    return true;
  }
  if (G.stage === 'play') { endTurn(st, now, { pts: 0 }); return true; }
  if (G.stage === 'result') { nextTurn(st, now); return true; }
  if (G.stage === 'final') { st.phase = 'partyOver'; st.timer = null; return true; }
  return false;
}

export function pub(st) {
  const G = st.party;
  return {
    stage: G.stage, turn: G.turn, queue: G.queue, cur: G.cur, turnMs: G.turnMs, seed: G.seed,
    introEndsAt: G.introEndsAt, readyEndsAt: G.readyEndsAt || 0, playAt: G.playAt || 0, turnEndsAt: G.turnEndsAt || 0, nextAt: G.nextAt || 0,
    scores: G.scores, best: G.best, done: G.done, turns: G.turns, last: G.last,
  };
}
