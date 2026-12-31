// Mímica (servidor). Els equips fan torns; en cada torn un ACTOR de l'equip fa mímica durant 60 s.
// Només el mòbil de l'actor veu la paraula secreta (priv). La tele i els altres mòbils només en veuen la categoria.
//  · Per parelles: endevinen els companys de l'actor → +1 per a l'equip per encert.
//  · Individual: endevina qualsevol; l'actor tria qui ho ha endevinat → +1 per a qui endevina i +1 per a l'actor.
// Etapes: intro → (ready 5 s → play 60 s → recap) × torns → done → partyOver.
import { WORDS, roundsFor } from '../../public/games/mimica-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 2, max: 12 };
export const INTRO_MS = 12000, READY_MS = 5000, PLAY_MS = 60000;
const RECAP_MS = 9000, RECAP_SKIP_MS = 4500, PICK_GRACE_MS = 10000, OFF_MS = 10000, POLL = 3000, MAX_PASS = 3;
const USED_KEEP = WORDS.length - 60; // si queden menys de 60 paraules noves a la sala, es torna a començar la memòria

const rid = () => Math.random().toString(36).slice(2, 9);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isOn = (st, pid) => { const p = st.players.find((x) => x.id === pid); return !!p && p.connected !== false; }; // qui ja no és a la sala (l'han tret) compta com a desconnectat
const teamById = (G, id) => G.teams.find((t) => t.id === id);

export function start(st, now) {
  const G = st.party;
  G.order = shuffle(G.teams.map((t) => t.id));
  G.rounds = roundsFor(G.teams.length);
  G.total = G.rounds * G.order.length;
  G.k = -1;                // índex del torn actual (0..total-1)
  G.score = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.guessed = {};          // pid → encerts endevinats (individual)
  G.acted = Object.fromEntries(G.teams.map((t) => [t.id, 0])); // per a cada equip, la posició del següent actor (rotació)
  G.usedNow = [];          // paraules d'aquesta partida (no es repeteixen mai)
  G.stage = 'intro';
  G.introEndsAt = now + INTRO_MS;
  G.turn = null;
  G.next = plan(st, 0);
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

// qui fa mímica al torn k: l'equip que toca i el membre següent de la rotació que estigui connectat
function plan(st, k) {
  const G = st.party;
  if (k >= G.total) return null;
  const team = teamById(G, G.order[k % G.order.length]);
  const n = team.pids.length, base = G.acted[team.id] || 0;
  let actor = null;
  for (let i = 0; i < n; i++) { const pid = team.pids[(base + i) % n]; if (isOn(st, pid)) { actor = pid; break; } }
  return { team: team.id, actor: actor || team.pids[base % n], off: !actor };
}

function beginTurn(st, now) {
  const G = st.party;
  G.k++;
  if (G.k >= G.total) return finish(st, now);
  const p = plan(st, G.k);
  // la rotació continua després de qui fa mímica ara (si algú no hi era, no es repeteix el mateix)
  const pids = teamById(G, p.team).pids;
  G.acted[p.team] = pids.indexOf(p.actor) + 1;
  G.next = plan(st, G.k + 1);
  G.turn = {
    id: rid(), n: G.k, round: Math.floor(G.k / G.order.length) + 1, team: p.team, actor: p.actor,
    readyAt: now, startAt: now + READY_MS, endsAt: now + READY_MS + PLAY_MS,
    words: [], passes: 0, hits: 0, picking: false, offAt: null, graceAt: null, skipped: null,
  };
  if (p.off) return skipTurn(st, now, 'off');
  G.stage = 'ready';
  st.timer = { at: G.turn.startAt, kind: 'party' };
}

function drawWord(st) {
  const G = st.party;
  const room = new Set(st.mimicaUsed || []), now = new Set(G.usedNow);
  let free = [];
  for (let i = 0; i < WORDS.length; i++) if (!room.has(i) && !now.has(i)) free.push(i);
  if (!free.length) { // la sala ja les ha vistes totes: es buida la memòria (però mai es repeteix dins la partida)
    st.mimicaUsed = [];
    for (let i = 0; i < WORDS.length; i++) if (!now.has(i)) free.push(i);
    if (!free.length) { const inTurn = new Set(G.turn.words.map((w) => w.i)); G.usedNow = [...inTurn]; free = WORDS.map((_, i) => i).filter((i) => !inTurn.has(i)); }
  }
  const i = free[Math.floor(Math.random() * free.length)];
  G.usedNow.push(i);
  (st.mimicaUsed ||= []).push(i);
  if (st.mimicaUsed.length > USED_KEEP) st.mimicaUsed = st.mimicaUsed.slice(-Math.floor(USED_KEEP / 2));
  G.turn.words.push({ i, res: null, by: null });
}

const curWord = (T) => (T && T.words.length ? T.words[T.words.length - 1] : null);

function skipTurn(st, now, why) {
  const G = st.party, T = G.turn;
  T.skipped = why;
  G.stage = 'recap';
  T.recapAt = now;
  T.nextAt = now + RECAP_SKIP_MS;
  G.next = plan(st, G.k + 1);
  st.timer = { at: T.nextAt, kind: 'party' };
}

function endTurn(st, now) {
  const G = st.party, T = G.turn;
  const w = curWord(T);
  if (w && !w.res) {
    // si l'actor estava triant qui ho ha endevinat i s'acaba el marge, l'encert compta per a l'actor
    if (T.picking) { w.res = 'ok'; T.hits++; G.score[T.team]++; }
    else w.res = 'time';
  }
  T.picking = false;
  G.stage = 'recap';
  T.recapAt = now;
  T.nextAt = now + RECAP_MS + Math.min(4000, T.words.length * 300);
  G.next = plan(st, G.k + 1);
  st.timer = { at: T.nextAt, kind: 'party' };
}

function finish(st, now) {
  const G = st.party;
  G.stage = 'done';
  G.turn = null;
  G.next = null;
  const best = Math.max(...G.teams.map((t) => G.score[t.id]));
  G.winners = G.teams.filter((t) => G.score[t.id] === best).map((t) => t.id);
  G.overAt = now + 3500;
  st.timer = { at: G.overAt, kind: 'party' };
}

const schedulePlay = (st, now) => { const T = st.party.turn; st.timer = { at: Math.min(T.graceAt || T.endsAt, now + POLL), kind: 'party' }; };

export function act(st, me, team, msg, now) {
  const G = st.party, T = G.turn;
  const op = msg.op;
  if (!['hit', 'pass', 'who', 'cancel'].includes(op)) return err();
  if (G.stage !== 'play' || !T) return err('Ahora no se puede');
  if (T.actor !== me.id) return err('No te toca hacer mímica 🤫');
  const w = curWord(T);
  // msg.k = número de la paraula que veu el mòbil: dos tocs seguits no compten dues vegades
  if (!w || Number(msg.k) !== T.words.length - 1 || w.res) return ok({ stale: true });
  if (now >= (T.graceAt || T.endsAt) + 300) return err('Se ha acabado el tiempo');
  const solo = G.teamMode !== 'parelles';
  if (op === 'hit') {
    if (T.picking) return ok({ stale: true });
    if (now >= T.endsAt + 300) return err('Se ha acabado el tiempo');
    if (solo) { T.picking = true; return ok(); }
    w.res = 'ok'; T.hits++; G.score[T.team]++;
  } else if (op === 'cancel') {
    if (!T.picking) return ok({ stale: true });
    T.picking = false;
    if (T.graceAt) { T.graceAt = null; endTurn(st, now); return ok(); }
    return ok();
  } else if (op === 'who') {
    if (!T.picking) return ok({ stale: true });
    const pid = String(msg.pid || '');
    const gt = G.teams.find((t) => t.pids.includes(pid));
    if (!gt || gt.id === T.team) return err('Elige quién lo ha adivinado');
    w.res = 'ok'; w.by = pid; T.picking = false; T.hits++;
    G.score[T.team]++; G.score[gt.id]++;
    G.guessed[pid] = (G.guessed[pid] || 0) + 1;
  } else if (op === 'pass') {
    if (T.picking) return ok({ stale: true });
    if (T.passes >= MAX_PASS) return err('Ya no puedes pasar más 😅');
    if (now >= T.endsAt + 300) return err('Se ha acabado el tiempo');
    w.res = 'pass'; T.passes++;
  }
  if (T.graceAt || now >= T.endsAt) { T.graceAt = null; endTurn(st, now); return ok(); }
  drawWord(st);
  return ok();
}

// Botó de la tele «⏭️ Saltar torn» (o saltar les instruccions)
export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op !== 'skip') return err();
  if (G.stage === 'intro') { beginTurn(st, now); return ok(); }
  // msg.id = torn que veia la tele: un doble toc (o un toc d'una pantalla antiga) no salta dues coses
  if (G.stage === 'ready' || G.stage === 'play') {
    if (G.turn.id !== msg.id) return ok({ stale: true });
    if (G.stage === 'ready') { if (now - G.turn.readyAt < 1500) return ok({ stale: true }); skipTurn(st, now, 'tv'); return ok(); }
    forceEnd(st, now);
    return ok();
  }
  if (G.stage === 'recap') {
    if (G.turn.id !== msg.id || now - (G.turn.recapAt || 0) < 1500) return ok({ stale: true });
    beginTurn(st, now); return ok();
  }
  return err('Ahora no');
}
function forceEnd(st, now) { const T = st.party.turn; T.picking = false; T.graceAt = null; endTurn(st, now); }

export function timer(st, now) {
  const G = st.party, T = G.turn;
  if (G.stage === 'done') {
    if (now < G.overAt - 50) { st.timer = { at: G.overAt, kind: 'party' }; return false; }
    st.phase = 'partyOver'; st.timer = null; return true;
  }
  if (G.stage === 'intro') {
    if (now < G.introEndsAt - 50) { st.timer = { at: G.introEndsAt, kind: 'party' }; return false; }
    beginTurn(st, now); return true;
  }
  if (G.stage === 'ready') {
    if (now < T.startAt - 50) { st.timer = { at: T.startAt, kind: 'party' }; return false; }
    if (!isOn(st, T.actor)) { skipTurn(st, now, 'off'); return true; }
    G.stage = 'play';
    drawWord(st);
    schedulePlay(st, now);
    return true;
  }
  if (G.stage === 'play') {
    // actor desconnectat més de 10 s → s'acaba el torn
    if (!isOn(st, T.actor)) { T.offAt ??= now; if (now - T.offAt >= OFF_MS - 50) { forceEnd(st, now); return true; } }
    else T.offAt = null;
    if (T.graceAt) { if (now >= T.graceAt - 50) { forceEnd(st, now); return true; } schedulePlay(st, now); return false; }
    if (now >= T.endsAt - 50) {
      if (T.picking) { T.graceAt = T.endsAt + PICK_GRACE_MS; schedulePlay(st, now); return true; }
      endTurn(st, now); return true;
    }
    schedulePlay(st, now);
    if (T.offAt) st.timer.at = Math.min(st.timer.at, T.offAt + OFF_MS);
    return false;
  }
  if (G.stage === 'recap') {
    if (now < T.nextAt - 50) { st.timer = { at: T.nextAt, kind: 'party' }; return false; }
    beginTurn(st, now); return true;
  }
  return false;
}

const wpub = (w) => ({ t: WORDS[w.i].t, emoji: WORDS[w.i].emoji, cat: WORDS[w.i].cat, res: w.res, by: w.by });

export function pub(st) {
  const G = st.party, T = G.turn;
  const out = { stage: G.stage, rounds: G.rounds, total: G.total, k: G.k, order: G.order, score: G.score, guessed: G.guessed, introEndsAt: G.introEndsAt, next: G.next ? { team: G.next.team, actor: G.next.actor } : null, overAt: G.overAt || null };
  if (T) {
    const w = curWord(T);
    out.turn = {
      id: T.id, n: T.n, round: T.round, team: T.team, actor: T.actor, readyAt: T.readyAt, startAt: T.startAt, endsAt: T.endsAt,
      graceAt: T.graceAt, hits: T.hits, passes: T.passes, maxPass: MAX_PASS, picking: T.picking, skipped: T.skipped, recapAt: T.recapAt || null, nextAt: T.nextAt || null,
      nWords: T.words.length,
      // la paraula en joc NO hi és mai: només la categoria
      cat: G.stage === 'play' && w && !w.res ? WORDS[w.i].cat : null,
      // paraules ja resoltes (encertades o passades): ja no són secretes
      done: T.words.filter((x) => x.res).map(wpub),
    };
  }
  return out;
}

export function priv(st, pid) {
  const G = st.party, T = G.turn;
  if (!T || T.actor !== pid) return {};
  const out = { actor: true };
  if (G.stage === 'play') {
    const w = curWord(T);
    if (w && !w.res) out.word = { k: T.words.length - 1, t: WORDS[w.i].t, cat: WORDS[w.i].cat, emoji: WORDS[w.i].emoji };
  }
  return out;
}
