// Joc de l'oca (servidor). Torns per equips (individual o parelles): qualsevol membre de l'equip pot tirar.
import { ocaMove, WELL } from '../../public/games/oca-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 1, max: 8 };
const ANIM_MS = 900;          // temps base perquè la tele animi la tirada
const STEP_MS = 260;          // per casella
const IDLE_MS = 30000;        // si ningú tira en 30 s, tira sol
const IDLE_OFF_MS = 6000;     // si l'equip no té ningú connectat, tira sol aviat
const INTRO_MS = 11000;       // temps per llegir com es juga

const rid = () => Math.random().toString(36).slice(2, 9);

export function start(st, now) {
  const G = st.party;
  G.pos = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.skip = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.order = G.teams.map((t) => t.id);
  G.turnIdx = 0;
  G.turnN = 1;
  G.last = null;
  G.well = null; // equip que és al pozo (fins que un altre hi cau i el rescata)
  G.busyUntilAt = now + INTRO_MS;
  G.turn = { team: G.order[0], id: rid(), sinceAt: now + INTRO_MS };
  G.ready = false; // quan s'acaba el temps d'instruccions, s'avisa tothom (els mòbils mostren el botó)
  st.timer = { at: now + INTRO_MS, kind: 'party' };
}

const connected = (st, teamId) => st.party.teams.find((t) => t.id === teamId).pids.some((id) => st.players.find((p) => p.id === id)?.connected !== false);
const idleFor = (st, teamId) => (connected(st, teamId) ? IDLE_MS : IDLE_OFF_MS);

function roll(st, now, auto = false) {
  const G = st.party, T = G.turn;
  const d = 1 + Math.floor(Math.random() * 6);
  const from = G.pos[T.team];
  const m = ocaMove(from, d);
  G.pos[T.team] = m.end;
  if (m.skip) G.skip[T.team] = m.skip;
  if (m.well) {
    // si hi havia algú altre al pozo, queda rescatat
    const prev = G.well;
    if (prev && prev !== T.team && G.pos[prev] === WELL && G.skip[prev] > 0) {
      G.skip[prev] = 0;
      const pt = G.teams.find((t) => t.id === prev);
      m.events.push({ kind: 'rescue', text: `¡${pt.name} ${pt.pids.length > 1 ? 'salen' : 'sale'} del pozo!`, team: prev });
    }
    G.well = T.team;
  } else if (G.well === T.team) G.well = null;
  const dur = ANIM_MS + (m.steps.length + m.jumps.length) * STEP_MS + (m.events.length ? 2600 : 600);
  G.last = { id: rid(), team: T.team, d, from, ...m, auto, done: false };
  G.busyUntilAt = now + dur;
  if (m.win) {
    G.winners = [T.team];
    G.finishAt = now + dur;
    st.timer = { at: now + dur + 1500, kind: 'party' };
    return;
  }
  st.timer = { at: now + dur, kind: 'party' };
}

function nextTurn(st, now) {
  const G = st.party;
  const L = G.last;
  if (!(L && L.again && L.team === G.turn.team)) {
    // passa al següent equip; els que tenen torns de càstig els van gastant
    let guard = 0;
    do {
      G.turnIdx = (G.turnIdx + 1) % G.order.length;
      if (G.turnIdx === 0) G.turnN++;
      const t = G.order[G.turnIdx];
      if (G.skip[t] > 0 && G.order.length > 1) { G.skip[t]--; G.skipped = { team: t, left: G.skip[t], id: rid() }; continue; }
      if (G.skip[t] > 0) G.skip[t]--; // jugant sol: el càstig només es descompta
      break;
    } while (++guard < 50);
  }
  G.turn = { team: G.order[G.turnIdx], id: rid(), sinceAt: now };
  st.timer = { at: now + idleFor(st, G.turn.team), kind: 'party' };
}

export function act(st, me, team, msg, now) {
  const G = st.party;
  if (msg.op !== 'roll') return err();
  if (G.winners.length) return err('El juego ya ha terminado');
  if (G.turn.team !== team.id) return err("No es vuestro turno");
  if (now < G.busyUntilAt) return err('Espera a que termine la tirada…');
  roll(st, now);
  return ok();
}

export function timer(st, now) {
  const G = st.party;
  if (G.winners.length) { st.phase = 'partyOver'; st.timer = null; return true; }
  if (now < G.busyUntilAt - 50) { st.timer = { at: G.busyUntilAt, kind: 'party' }; return false; }
  if (!G.ready) { G.ready = true; G.turn.sinceAt = now; st.timer = { at: now + idleFor(st, G.turn.team), kind: 'party' }; return true; }
  // s'ha acabat l'animació d'una tirada → torn següent; si no, ningú ha tirat → tira sol
  if (G.last && !G.last.done) { G.last.done = true; nextTurn(st, now); return true; }
  roll(st, now, true);
  return true;
}

export function pub(st) {
  const G = st.party;
  return { pos: G.pos, skip: G.skip, order: G.order, turn: G.turn, turnN: G.turnN, last: G.last, busyUntilAt: G.busyUntilAt, skipped: G.skipped || null, well: G.well || null };
}
