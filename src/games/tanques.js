// Batalla de tanques (servidor). La simulació (60 fps) la fa la tele; el servidor només porta
// les etapes (instruccions → ronda → marcador → …), les rondes guanyades i el resultat final.
// Els mòbils envien els mandos amb missatges {t:'tk'} que el Durable Object reenvia a la tele sense desar res.
import { ok, err } from '../party.js';
import { WINS, MAX_ROUNDS, INTRO_MS, ROUND_MS, COUNT_MS, BETWEEN_MS, ARENAS } from '../../public/games/tanques-data.js';

export const LIMITS = { min: 2, max: 12 };
const FALLBACK_MS = ROUND_MS + COUNT_MS + 25000; // si la tele no diu res (tancada), la ronda acaba en empat
const FINAL_MS = 4500;

export function start(st, now) {
  const G = st.party;
  G.stage = 'intro';
  G.introEndsAt = now + INTRO_MS;
  G.round = 0;
  // arenes en ordre a l'atzar, sense repetir-ne cap a la mateixa batalla
  G.order = ARENAS.map((a) => a.id);
  for (let i = G.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [G.order[i], G.order[j]] = [G.order[j], G.order[i]]; }
  G.order = G.order.slice(0, MAX_ROUNDS);
  G.arena = G.order[0];
  G.wins = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.kills = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.rounds = [];
  G.last = null;
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

function beginRound(st, now) {
  const G = st.party;
  G.round++;
  G.stage = 'play';
  G.roundAt = now;
  G.arena = G.order[(G.round - 1) % G.order.length];
  G.last = null;
  st.timer = { at: now + FALLBACK_MS, kind: 'party' };
}

function ranking(G) {
  return [...G.teams].sort((a, b) => (G.wins[b.id] - G.wins[a.id]) || (G.kills[b.id] - G.kills[a.id]));
}

function endRound(st, now, w, k) {
  const G = st.party;
  for (const t of G.teams) G.kills[t.id] += Math.max(0, Math.min(30, Math.floor(Number(k?.[t.id]) || 0)));
  if (w) G.wins[w]++;
  G.last = { r: G.round, w: w || null };
  G.rounds.push(G.last);
  const best = Math.max(...G.teams.map((t) => G.wins[t.id]));
  if (best >= WINS || G.round >= MAX_ROUNDS) {
    const top = ranking(G)[0];
    G.winners = best > 0 ? G.teams.filter((t) => G.wins[t.id] === G.wins[top.id] && G.kills[t.id] === G.kills[top.id]).map((t) => t.id) : [];
    G.stage = 'final';
    G.nextAt = now + FINAL_MS;
  } else {
    G.stage = 'between';
    G.nextAt = now + BETWEEN_MS;
  }
  st.timer = { at: G.nextAt, kind: 'party' };
}

// Els mòbils no fan accions pel servidor (els mandos van directes a la tele)
export function act() { return err('Usa los mandos de la pantalla'); }

// La tele: 'go' (començar ja), 'round' (resultat d'una ronda)
export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op === 'go') {
    if (G.stage !== 'intro') return err();
    beginRound(st, now);
    return ok();
  }
  if (msg.op === 'round') {
    if (G.stage !== 'play' || Number(msg.r) !== G.round) return ok({ silentFor: [] }); // ja comptada (dues teles)
    const w = G.teams.some((t) => t.id === msg.w) ? msg.w : null;
    endRound(st, now, w, msg.k && typeof msg.k === 'object' ? msg.k : {});
    return ok();
  }
  return err();
}

export function timer(st, now) {
  const G = st.party;
  if (G.stage === 'intro') { beginRound(st, now); return true; }
  if (G.stage === 'play') { endRound(st, now, null, {}); return true; }
  if (G.stage === 'between') { beginRound(st, now); return true; }
  if (G.stage === 'final') { st.phase = 'partyOver'; st.timer = null; return true; }
  return false;
}

export function pub(st) {
  const G = st.party;
  return { stage: G.stage, round: G.round, arena: G.arena, order: G.order, introEndsAt: G.introEndsAt, roundAt: G.roundAt || 0, nextAt: G.nextAt || 0, wins: G.wins, kills: G.kills, rounds: G.rounds, last: G.last, WINS, MAX_ROUNDS };
}
