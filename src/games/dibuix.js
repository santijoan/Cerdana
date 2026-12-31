// Dibuixa i endevina (servidor): el joc del telèfon amb dibuixos.
// 1) Cada equip escriu una cosa. 2) Les cadenes roten: dibuixar ↔ endevinar (cap equip toca mai la seva cadena
// ni la mateixa dues vegades). 3) La tele ensenya cada cadena pas a pas. 4) Votació del dibuix més divertit.
import { WORDS, pick } from '../../public/games/dibuix-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 2, max: 12 };
export const T_WRITE = 60000, T_DRAW = 80000, T_GUESS = 40000, T_VOTE = 25000;
const MAX_STEPS = 8;
const OFF_GRACE = 8000;   // si només falten equips desconnectats, s'espera com a molt això
const LATE_MS = 2500;     // marge després del final per als enviaments automàtics dels mòbils
const POLL = 4000;        // el rellotge es revisa sovint per detectar-ho
const REV_INTRO = 3000, REV_TEXT = 3800, REV_DRAW = 4800, REV_END = 2500;
// la revelació va al ritme de la tele: cada pas compta des que la tele avisa que ja l'ensenya (op 'shown').
// Si la tele no avisa (desconnectada, versió antiga), el pas s'allarga com a molt ACK_WAIT i continua sol.
const ACK_WAIT = 6000;
const MAXLEN = 40;

const clean = (t) => String(t || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
const randWord = () => WORDS[Math.floor(Math.random() * WORDS.length)];

export function start(st, now) {
  const G = st.party;
  const n = G.teams.length;
  G.nSteps = Math.min(n - 1, MAX_STEPS);
  // amb pocs equips les cadenes són molt curtes: es juguen més rondes (cada ronda, cadenes noves)
  G.rounds = n <= 2 ? 3 : n === 3 ? 2 : 1;
  G.round = 0;
  G.chains = [];
  G.votes = {};
  G.tally = null;
  newRound(st, now);
}

function newRound(st, now) {
  const G = st.party, n = G.teams.length;
  G.round++;
  G.base = G.chains.length; // les cadenes d'aquesta ronda són G.chains[base .. base+n-1]
  G.order = pick(G.teams.map((t) => t.id), n); // ordre de la rotació (a l'atzar)
  G.chains.push(...G.order.map((id) => ({ owner: id, items: [] })));
  G.sugg = Object.fromEntries(G.teams.map((t) => [t.id, pick(WORDS, 3)]));
  G.stage = 'write';
  G.step = 0;
  G.done = {};
  G.stepAt = now;
  G.endsAt = now + T_WRITE;
  G.rev = null;
  schedule(st, now);
}

// a cada pas k (1..nSteps) la cadena c la fa l'equip order[(c + k) % n]
export const handlerIdx = (n, c, k) => (c + k) % n;
export const stepKind = (k) => (k === 0 ? 'write' : k % 2 === 1 ? 'draw' : 'guess');
function chainFor(G, teamId) {
  const n = G.order.length, ti = G.order.indexOf(teamId);
  if (ti < 0) return -1;
  return (G.base || 0) + ((ti - G.step) % n + n) % n;
}

const isOn = (st, pid) => { const p = st.players.find((x) => x.id === pid); return !!p && p.connected !== false; }; // qui ja no és a la sala (l'han tret) compta com a desconnectat
const teamOn = (st, t) => t.pids.some((id) => isOn(st, id));

function schedule(st, now) {
  const G = st.party;
  st.timer = { at: Math.min(G.endsAt, now + POLL), kind: 'party' };
}

function pendingTeams(st) {
  const G = st.party;
  return G.teams.filter((t) => !G.done[t.id]);
}

// omple el que falta i passa al pas següent (o a la revelació)
function endStep(st, now) {
  const G = st.party;
  const n = G.order.length;
  for (let c = 0; c < n; c++) {
    const by = G.order[handlerIdx(n, c, G.step)];
    const items = G.chains[(G.base || 0) + c].items;
    if (items.length > G.step) continue;
    if (G.stage === 'write') items.push({ t: 'text', v: randWord(), by, auto: true });
    else if (G.stage === 'draw') items.push({ t: 'draw', v: null, by, auto: true });
    else items.push({ t: 'text', v: randWord(), by, auto: true });
  }
  G.done = {};
  if (G.step >= G.nSteps) return startReveal(st, now);
  G.step++;
  G.stage = stepKind(G.step);
  G.stepAt = now;
  G.endsAt = now + (G.stage === 'draw' ? T_DRAW : T_GUESS);
  schedule(st, now);
}

function startReveal(st, now) {
  const G = st.party;
  G.stage = 'reveal';
  G.endsAt = null;
  G.revSeq = (G.revSeq || 0) + 1;
  G.rev = { c: G.base || 0, i: -1, id: G.revSeq * 1000, sinceAt: now, nextAt: now + REV_INTRO + ACK_WAIT, ack: false };
  st.timer = { at: G.rev.nextAt, kind: 'party' };
}

function revDur(G) {
  const R = G.rev, items = G.chains[R.c].items;
  if (R.i < 0) return REV_INTRO;
  const base = items[R.i].t === 'draw' ? REV_DRAW : REV_TEXT;
  return R.i === items.length - 1 ? base + REV_END : base;
}

function revNext(st, now) {
  const G = st.party, R = G.rev;
  const items = G.chains[R.c].items;
  R.id++;
  if (R.i < items.length - 1) R.i++;
  else if (R.c < G.chains.length - 1) { R.c++; R.i = -1; }
  else if (G.round < G.rounds) return newRound(st, now);
  else return startVote(st, now);
  R.sinceAt = now;
  R.ack = false;
  R.nextAt = now + revDur(G) + ACK_WAIT;
  st.timer = { at: R.nextAt, kind: 'party' };
}

// dibuixos que es poden votar: tots els que no estan en blanc
function drawings(G) {
  const out = [];
  G.chains.forEach((ch, c) => ch.items.forEach((it, i) => { if (it.t === 'draw' && it.v) out.push({ id: c + ':' + i, by: it.by }); }));
  return out;
}
const voters = (st) => {
  const G = st.party, D = drawings(G);
  return st.players.filter((p) => { const t = G.teams.find((x) => x.pids.includes(p.id)); return t && D.some((d) => d.by !== t.id); });
};

function startVote(st, now) {
  const G = st.party;
  G.rev = null;
  if (!voters(st).length) return finish(st, now);
  G.stage = 'vote';
  G.stepAt = now;
  G.endsAt = now + T_VOTE;
  G.votes = {};
  schedule(st, now);
}

function finish(st, now) {
  const G = st.party;
  const D = drawings(G);
  const tally = {};
  for (const v of Object.values(G.votes)) tally[v] = (tally[v] || 0) + 1;
  const byTeam = {};
  for (const d of D) byTeam[d.by] = (byTeam[d.by] || 0) + (tally[d.id] || 0);
  const best = Math.max(0, ...Object.values(byTeam));
  let winners = best > 0 ? Object.keys(byTeam).filter((t) => byTeam[t] === best) : [...new Set(D.map((d) => d.by))];
  if (!winners.length) winners = G.teams.map((t) => t.id);
  G.tally = tally;
  G.teamVotes = byTeam;
  G.winners = G.teams.map((t) => t.id).filter((id) => winners.includes(id));
  G.stage = 'done';
  G.endsAt = null;
  G.overAt = now + 1500;
  st.timer = { at: G.overAt, kind: 'party' };
}

function allVoted(st) {
  const G = st.party;
  const V = voters(st);
  return V.every((p) => G.votes[p.id] || !isOn(st, p.id)) && V.some((p) => G.votes[p.id]);
}

export function act(st, me, team, msg, now) {
  const G = st.party;
  const op = msg.op;
  if (op === 'next') {
    if (G.stage !== 'reveal') return err('Ahora no');
    if (now - G.rev.sinceAt < 1200) return ok(); // dos tocs alhora no salten dues coses
    revNext(st, now);
    return ok();
  }
  if (op === 'vote') {
    if (G.stage !== 'vote') return err('La votación ya ha terminado');
    const id = String(msg.v || '');
    const d = drawings(G).find((x) => x.id === id);
    if (!d) return err('Ese dibujo no está');
    if (d.by === team.id) return err('No puedes votar tu dibujo 😉');
    G.votes[me.id] = id;
    if (allVoted(st)) finish(st, now);
    return ok();
  }
  if (!['write', 'guess', 'draw'].includes(op)) return err();
  if (op !== G.stage) return err('Ya hemos pasado a otra cosa');
  if (G.done[team.id]) return ok({ already: true }); // el company ja ho ha enviat
  const c = chainFor(G, team.id);
  const items = G.chains[c].items;
  if (items.length !== G.step) return ok({ already: true });
  if (op === 'draw') {
    const img = typeof msg.img === 'string' && /^draw:[\w:.-]{1,80}$/.test(msg.img) ? msg.img : null;
    if (!img) return err('No se ha podido enviar el dibujo');
    items.push({ t: 'draw', v: img, by: team.id });
  } else {
    const v = clean(msg.text);
    if (!v) return err('¡Escribe algo!');
    items.push({ t: 'text', v, by: team.id });
  }
  G.done[team.id] = me.id;
  if (!pendingTeams(st).length) endStep(st, now);
  return ok();
}

// La tele (sense jugador) també pot fer «Següent» a la revelació, si el servidor li deixa (vegeu l'informe)
export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op === 'shown') { // la tele ja ensenya aquest pas: a partir d'ara compta el temps del pas
    const R = G.rev;
    if (G.stage !== 'reveal' || !R || R.ack || msg.id !== R.id) return ok({ silentFor: [] });
    R.ack = true;
    R.nextAt = Math.min(R.nextAt, now + revDur(G));
    st.timer = { at: R.nextAt, kind: 'party' };
    return ok({ silentFor: [] });
  }
  if (msg.op !== 'next' || G.stage !== 'reveal') return err('Ahora no');
  if (now - G.rev.sinceAt < 1200) return ok();
  revNext(st, now);
  return ok();
}

export function timer(st, now) {
  const G = st.party;
  if (G.stage === 'done') { st.phase = 'partyOver'; st.timer = null; return true; }
  if (G.stage === 'reveal') {
    if (now < G.rev.nextAt - 50) { st.timer = { at: G.rev.nextAt, kind: 'party' }; return false; }
    revNext(st, now);
    return true;
  }
  if (G.stage === 'vote') {
    if (now >= G.endsAt - 50 || allVoted(st)) { finish(st, now); return true; }
    schedule(st, now);
    return false;
  }
  // write / draw / guess
  const pend = pendingTeams(st);
  const offOnly = pend.every((t) => !teamOn(st, t));
  // marge: els mòbils envien sols el que tenien just abans del final; si arriba una mica tard, encara compta
  if (now >= G.endsAt - 50 && now < G.endsAt + LATE_MS - 50 && pend.length && !offOnly) { st.timer = { at: G.endsAt + LATE_MS, kind: 'party' }; return false; }
  if (now >= G.endsAt - 50 || !pend.length || (offOnly && now >= G.stepAt + OFF_GRACE)) { endStep(st, now); return true; }
  if (offOnly) { st.timer = { at: Math.min(G.endsAt, G.stepAt + OFF_GRACE), kind: 'party' }; return false; }
  schedule(st, now);
  return false;
}

export function pub(st) {
  const G = st.party;
  const out = { stage: G.stage, step: G.step, nSteps: G.nSteps, round: G.round || 1, rounds: G.rounds || 1, base: G.base || 0, order: G.order, endsAt: G.endsAt, stepAt: G.stepAt, done: Object.keys(G.done) };
  if (['reveal', 'vote', 'done'].includes(G.stage)) { out.chains = G.chains; out.rev = G.rev; }
  if (G.stage === 'vote') out.voted = Object.keys(G.votes);
  if (G.stage === 'done') { out.tally = G.tally; out.teamVotes = G.teamVotes; out.voted = Object.keys(G.votes); }
  return out;
}

export function priv(st, pid, team) {
  const G = st.party;
  if (!team) return {};
  const out = {};
  if (G.stage === 'write') out.sugg = G.sugg[team.id];
  if (['write', 'draw', 'guess'].includes(G.stage)) {
    const c = chainFor(G, team.id);
    const prev = G.step > 0 ? G.chains[c].items[G.step - 1] : null;
    const mine = G.chains[c].items[G.step];
    out.task = {
      id: `${st.games || 0}:${G.step}:${c}`,
      kind: G.stage,
      chain: c,
      prompt: prev ? prev.v : null,   // text a dibuixar o clau del dibuix a endevinar (null = en blanc)
      sent: !!G.done[team.id],
      byMate: !!G.done[team.id] && G.done[team.id] !== pid,
      mine: mine && mine.t === 'text' ? mine.v : null,
    };
  }
  if (G.stage === 'vote' || G.stage === 'done') out.myVote = G.votes[pid] || null;
  return out;
}
