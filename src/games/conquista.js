// Reinos de Olivaria (servidor). Joc d'estratègia per equips (1–3 reinos) contra la Horda de Ceniza (IA).
// Etapes: intro → [event (des de la ronda 2) → harvest → plan → march → battle → summary] × rondes → final → partyOver.
// Tots planifiquen alhora des del mòbil; la resolució és pura (public/games/conquista-rules.js).
// Tots els terminis acaben en "At" (la pausa els desplaça amb shiftParty).
import { ok, err } from '../party.js';
import { T, ROUNDS, PACE, ROLE_ORDER, ROLES, FACTIONS, HUMAN_FACS, CFG, R, U, sum5 } from '../../public/games/conquista-data.js';
import * as X from '../../public/games/conquista-rules.js';

export const LIMITS = { min: 1, max: 3 };
export const TEAMS = 'groups';
const POLL = 3000;
const OFF_MS = 20000;   // equip sense ningú connectat: pilot automàtic
const MAX_ORD = 40;

const isOn = (st, pid) => { const p = st.players.find((x) => x.id === pid); return !!p && p.connected !== false; };
const teamOn = (st, t) => t.pids.some((pid) => isOn(st, pid));
const rid = () => Math.random().toString(36).slice(2, 8);

// equips (els fa party.js amb st.groups); aquí només s'hi posen colors de la facció
export function formTeams(st, groups) {
  return groups.map((pids, k) => ({ id: 't' + k, pids, color: '#888', name: '' }));
}

function ev(G, k, data = {}) {
  G.evN = (G.evN || 0) + 1;
  G.ev.push({ n: G.evN, k, ...data });
  if (G.ev.length > 16) G.ev.splice(0, G.ev.length - 16);
}

export function start(st, now) {
  const G = st.party;
  G.seed = (Math.random() * 2 ** 32) >>> 0;
  G.rngN = 0;
  G.cfg = { mode: G.teams.length === 1 ? 'alianza' : 'reinos', diff: 'normal', len: 'normal', pace: 'normal' };
  const facs = X.shuffleR(G, HUMAN_FACS.slice());
  G.fac = {};
  G.teams.forEach((t, k) => { G.fac[t.id] = facs[k]; t.color = FACTIONS[facs[k]].color; });
  G.roles = {};
  for (const t of G.teams) X.shuffleR(G, t.pids.slice()).forEach((pid, k) => (G.roles[pid] = ROLE_ORDER[k % 4]));
  G.rounds = ROUNDS[G.cfg.len];
  G.round = 0;
  G.ev = []; G.evN = 0;
  G.event = null; G.rumor = null; G.res = null; G.inc = null; G.plans = {}; G.aiPlan = null;
  X.setupBoard(G);
  G.deck = X.newDeck(G);
  G.stage = 'intro';
  G.introEndsAt = now + T.intro;
  G.stageAt = now;
  st.timer = { at: G.introEndsAt, kind: 'party' };
}

function setTimer(st, at) { st.timer = { at, kind: 'party' }; }

function newRound(st, now) {
  const G = st.party;
  G.round++;
  G.res = null;
  G.event = null;
  if (G.round >= 2) {
    const id = X.drawEvent(G);
    if (id) { G.event = { id, round: G.round }; G.stage = 'event'; G.stageAt = now; G.nextAt = now + T.event; setTimer(st, G.nextAt); return; }
  }
  goHarvest(st, now);
}
function goHarvest(st, now) {
  const G = st.party;
  X.harvest(G);
  G.stage = 'harvest'; G.stageAt = now; G.nextAt = now + T.harvest;
  setTimer(st, G.nextAt);
}
function goPlan(st, now) {
  const G = st.party;
  G.stage = 'plan'; G.stageAt = now;
  G.endsAt = now + (G.round === 1 ? T.firstPlan : PACE[G.cfg.pace] * 1000);
  G.plans = {};
  for (const t of G.teams) G.plans[t.id] = { ord: [], ready: {}, auto: t.pids.length ? 0 : 1 };
  const ai = X.aiPlan(G);
  G.aiPlan = ai.ord;
  G.rumor = ai.target || null;
  G.waveWarn = X.waveNext(G) && G.own.ceniza === 'ai';
  if (G.cfg.mode === 'alianza' && G.round === X.wakeRound(G) && !G.woke) { G.woke = true; ev(G, 'wake'); }
  for (const t of G.teams) if (G.plans[t.id].auto) autopilot(st, t);
  schedulePlan(st, now);
}
function schedulePlan(st, now) {
  const G = st.party;
  setTimer(st, Math.min(G.endsAt, now + POLL));
}
function autopilot(st, t) {
  const G = st.party, P = G.plans[t.id];
  P.auto = 1;
  P.ord = X.botPlan(G, t.id, 'greedy').map((o) => ({ ...o, id: rid(), by: 'auto' }));
}
function allReady(st) {
  const G = st.party;
  return G.teams.every((t) => {
    const P = G.plans[t.id];
    if (P.auto) return true;
    const on = t.pids.filter((pid) => isOn(st, pid));
    return on.length > 0 && on.every((pid) => P.ready[pid]);
  });
}
function goMarch(st, now) {
  const G = st.party;
  for (const t of G.teams) { // a l'últim moment: equips sense ningú i sense pla
    const P = G.plans[t.id];
    if (!P.auto && !P.ord.length && !teamOn(st, t)) autopilot(st, t);
  }
  const orders = { ai: G.aiPlan || [] };
  for (const t of G.teams) orders[t.id] = G.plans[t.id].ord;
  const res = X.resolveRound(G, orders);
  // cinemàtiques: com a molt 4 batalles i 45 s
  const pri = (b) => (b.big ? 2 : 0) + (b.conq ? 1 : 0) + (b.att.some((a) => G.fac[a.team]) || G.fac[b.def.team] ? 2 : 0);
  const order = res.battles.map((b, i) => [pri(b), -i, b]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).map((x) => x[2]);
  let total = 0;
  const show = [];
  for (const b of order) {
    const d = b.big ? T.big : T.small;
    if (show.length >= 4 || total + d > T.battleMax) continue;
    show.push(b.id); total += d + T.gap;
  }
  res.show = res.battles.filter((b) => show.includes(b.id)).map((b) => b.id); // en l'ordre de resolució
  res.dur = res.show.map((id) => (res.battles.find((b) => b.id === id).big ? T.big : T.small));
  G.aiPlan = null;
  G.stage = 'march'; G.stageAt = now;
  G.nextAt = now + (res.moves.length ? T.march : 1500);
  setTimer(st, G.nextAt);
  ev(G, 'resolved', { round: G.round, battles: res.battles.length });
}
function goBattle(st, now) {
  const G = st.party, res = G.res;
  if (!res.show.length) return goSummary(st, now);
  G.stage = 'battle'; G.stageAt = now;
  G.nextAt = now + res.dur.reduce((a, b) => a + b + T.gap, 0) + 800;
  setTimer(st, G.nextAt);
}
function goSummary(st, now) {
  const G = st.party;
  G.stage = 'summary'; G.stageAt = now; G.nextAt = now + T.summary;
  setTimer(st, G.nextAt);
}
function endOrNext(st, now) {
  const G = st.party;
  const end = X.checkEnd(G);
  if (end) {
    G.end = { ...end, horde: G.cfg.mode === 'reinos' && X.winnersOf(G).length === 0 };
    G.winners = X.winnersOf(G);
    G.stage = 'final'; G.stageAt = now; G.nextAt = now + T.final;
    setTimer(st, G.nextAt);
    return;
  }
  newRound(st, now);
}

export function timer(st, now) {
  const G = st.party;
  switch (G.stage) {
    case 'intro': newRound(st, now); return true;
    case 'event': goHarvest(st, now); return true;
    case 'harvest': goPlan(st, now); return true;
    case 'plan': {
      if (now >= G.endsAt - 50 || allReady(st)) { goMarch(st, now); return true; }
      let ch = false;
      for (const t of G.teams) {
        const P = G.plans[t.id];
        if (!P.auto && (!t.pids.length || (!teamOn(st, t) && now - G.stageAt > OFF_MS))) { autopilot(st, t); ch = true; }
      }
      if (ch && allReady(st)) { goMarch(st, now); return true; }
      schedulePlan(st, now);
      return ch;
    }
    case 'march': goBattle(st, now); return true;
    case 'battle': goSummary(st, now); return true;
    case 'summary': endOrNext(st, now); return true;
    case 'final': st.phase = 'partyOver'; st.timer = null; return true;
  }
  return false;
}

// ---------- accions dels mòbils ----------
function sameSlot(a, b) {
  if (a.k !== b.k) return false;
  if (a.k === 'b') return a.r === b.r;
  if (a.k === 'r') return a.r === b.r && a.u === b.u;
  if (a.k === 'm') return a.f === b.f && a.t === b.t;
  if (a.k === 'g') return a.to === b.to;
  return false;
}
function cleanOrder(o) {
  if (!o || typeof o !== 'object') return null;
  const s = (v) => String(v || '').slice(0, 12);
  if (o.k === 'b') return { k: 'b', r: s(o.r), b: s(o.b) };
  if (o.k === 'r') return { k: 'r', r: s(o.r), u: s(o.u), n: Math.max(0, Math.min(30, o.n | 0)) };
  if (o.k === 'm') return { k: 'm', f: s(o.f), t: s(o.t), n: U.map((_, i) => Math.max(0, Math.min(99, (o.n?.[i] | 0)))) };
  if (o.k === 'g') return { k: 'g', to: s(o.to), res: [0, 1, 2].map((i) => Math.max(0, Math.min(99, o.res?.[i] | 0))) };
  return null;
}
const isEmpty = (o) => (o.k === 'r' && !o.n) || (o.k === 'm' && !o.n.some((v) => v)) || (o.k === 'g' && !o.res.some((v) => v));

export function act(st, me, team, msg, now) {
  const G = st.party;
  const P = G.plans?.[team.id];
  if (msg.op === 'role') {
    if (!ROLES[msg.v]) return err();
    G.roles[me.id] = msg.v;
    return ok();
  }
  if (G.stage !== 'plan' || !P) return err('Ahora no se puede planear: ¡mira la tele!');
  const touched = () => { const was = Object.keys(P.ready).length > 0 || P.auto; P.ready = {}; if (P.auto && team.pids.some((pid) => isOn(st, pid))) P.auto = 0; return was; };
  if (msg.op === 'order') {
    const o = cleanOrder(msg.o);
    if (!o) return err();
    const rest = P.ord.filter((x) => !sameSlot(x, o));
    if (isEmpty(o)) { P.ord = rest; return touched() ? ok() : ok({ silentFor: team.pids }); }
    if (rest.length >= MAX_ORD) return err('Demasiadas órdenes');
    const cand = { ...o, id: rid(), by: me.id };
    const k = P.ord.findIndex((x) => sameSlot(x, o));
    const next = k >= 0 ? [...P.ord.slice(0, k), cand, ...P.ord.slice(k + 1)] : [...P.ord, cand];
    const chk = X.checkPlan(G, team.id, next);
    const bad = chk.bad.find((b) => b.o === cand);
    if (bad) return err(bad.why);
    P.ord = next;
    return touched() ? ok() : ok({ silentFor: team.pids });
  }
  if (msg.op === 'unorder') {
    const n = P.ord.length;
    P.ord = P.ord.filter((x) => x.id !== msg.id);
    if (P.ord.length === n) return ok({ silentFor: [me.id] });
    return touched() ? ok() : ok({ silentFor: team.pids });
  }
  if (msg.op === 'clear') { P.ord = []; return touched() ? ok() : ok({ silentFor: team.pids }); }
  if (msg.op === 'suggest') {
    const tab = { b: 'b', r: 'r', m: 'm' }[msg.tab] || null;
    const before = P.ord.length;
    const next = X.botPlan(G, team.id, 'greedy', tab, P.ord);
    P.ord = next.map((o) => (o.id ? o : { ...o, id: rid(), by: me.id, sug: 1 }));
    if (P.ord.length === before) return err('No se me ocurre nada más con lo que tenéis');
    return touched() ? ok() : ok({ silentFor: team.pids });
  }
  if (msg.op === 'ready') {
    if (msg.v) P.ready[me.id] = 1; else delete P.ready[me.id];
    if (allReady(st)) { ev(G, 'allReady'); goMarch(st, now); }
    return ok();
  }
  return err();
}

// ---------- tele ----------
export function tvAct(st, msg, now) {
  const G = st.party;
  if (msg.op === 'cfg') {
    if (G.stage !== 'intro') return err();
    const c = msg.c || {};
    for (const k of ['mode', 'diff', 'len', 'pace']) if (c[k] && CFG[k][c[k]]) G.cfg[k] = c[k];
    if (G.teams.length === 1) G.cfg.mode = 'alianza';
    G.rounds = ROUNDS[G.cfg.len];
    X.setupBoard(G);
    G.deck = X.newDeck(G);
    return ok();
  }
  if (msg.op === 'go') {
    if (G.stage !== 'intro') return ok({ silentFor: [] });
    newRound(st, now);
    return ok();
  }
  if (msg.op === 'next') {
    if (G.stage === 'march') { goBattle(st, now); return ok(); }
    if (G.stage === 'battle') { goSummary(st, now); return ok(); }
    if (G.stage === 'summary') { endOrNext(st, now); return ok(); }
    if (G.stage === 'event') { goHarvest(st, now); return ok(); }
    if (G.stage === 'harvest') { goPlan(st, now); return ok(); }
    return ok({ silentFor: [] });
  }
  if (msg.op === 'endPlan') {
    if (G.stage !== 'plan' || now - G.stageAt < 15000) return err('Esperad un poco');
    goMarch(st, now);
    return ok();
  }
  return err();
}

// ---------- vistes ----------
export function pub(st) {
  const G = st.party;
  const ready = {}, auto = {};
  for (const t of G.teams) { const P = G.plans?.[t.id]; ready[t.id] = P ? Object.keys(P.ready) : []; auto[t.id] = P?.auto ? 1 : (!t.pids.length ? 1 : 0); }
  const showRes = ['march', 'battle', 'summary', 'final'].includes(G.stage);
  return {
    stage: G.stage, round: G.round, rounds: G.rounds, cfg: G.cfg, introEndsAt: G.introEndsAt, stageAt: G.stageAt, endsAt: G.endsAt || 0, nextAt: G.nextAt || 0,
    fac: G.fac, roles: G.roles, treas: G.treas, own: G.own, bld: G.bld, army: G.army, heroOut: G.heroOut, glory: G.glory,
    ready, auto, event: G.event, rumor: G.stage === 'plan' ? G.rumor : null, waveWarn: !!G.waveWarn, woke: !!G.woke, hordeDown: G.hordeDown || null,
    inc: G.stage === 'harvest' ? G.inc : null, res: showRes ? G.res : null, ev: G.ev.slice(-8), end: G.end || null,
    stats: G.stage === 'final' ? G.stats : null, aiCount: X.regionsOf(G, 'ai').length,
  };
}
export function priv(st, pid, team) {
  const G = st.party;
  if (!team) return {};
  const P = G.plans?.[team.id];
  const chk = P ? X.checkPlan(G, team.id, P.ord) : null;
  return { fac: G.fac[team.id], role: G.roles[pid] || 'con', plan: P ? P.ord : [], ready: !!P?.ready[pid], auto: P?.auto ? 1 : 0, left: chk ? chk.left : G.treas[team.id], cap: chk ? { used: chk.used, max: chk.cap } : null, out: chk ? chk.out : {} };
}
