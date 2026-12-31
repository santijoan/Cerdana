// Karaoke (servidor). Cada equip (jugador o parella) tria una cançó, la canta amb un vídeo de karaoke (música sense veu + lletra)
// i els altres el puntuen d'1 a 5 estrelles.
// Els vots es guarden amb clau pid+'#' perquè cap clau acabi en "At" (el despausat mou els camps …At).
// Fases (G.step.k): intro → choose → ready → sing → vote | applause → reveal → (següent equip) … → partyOver
// Afinòmetre: el mòbil de qui canta pot escoltar amb el micròfon i envia una nota 0-100 ('mic'); es guarda a G.mic i a la
// revelació se suma als vots (fins a +1 ⭐) o es fa la mitjana amb l'aplaudiment (mode d'un sol equip).
// Si un vídeo no es pot reproduir (la tele ho diu amb 'bad'), es canvia per una altra cançó (com a molt 2 vegades).
import { KSONGS } from '../../public/games/karaoke-songs.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 1, max: 12 };
export const KK = { INTRO_MS: 7000, CHOOSE_MS: 20000, CHOOSE_OFF_MS: 5000, READY_MS: 5000, SING_MS: 240000, NOVID_MS: 90000, BAD_SING_MS: 25000, MAX_SWAPS: 2, VOTE_MS: 15000, APPLAUSE_MS: 10000, REVEAL_MS: 7500, EARLY_MS: 1500 };

const rid = () => Math.random().toString(36).slice(2, 9);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
const isOn = (st, pid) => { const p = st.players.find((x) => x.id === pid); return !!p && p.connected !== false; }; // qui ja no és a la sala (l'han tret) compta com a desconnectat
const teamOn = (st, t) => t.pids.some((id) => isOn(st, id));
const T = (G, id) => G.teams.find((t) => t.id === id);

// 4 cançons que encara no s'han cantat, barrejant idiomes (castellà i anglès)
// SING_MS = màxim 4 minuts; la tele avisa quan sap quant dura el vídeo (op 'left') o quan s'acaba ('ended')
function options(G, avoid = []) {
  const bad = G.bad || [];
  let pool = KSONGS.filter((v) => !G.used.includes(v.id) && !avoid.includes(v.id) && !bad.includes(v.id));
  if (pool.length < 4) pool = KSONGS.filter((v) => !G.used.includes(v.id) && !bad.includes(v.id));
  if (pool.length < 4) pool = KSONGS.filter((v) => !G.used.includes(v.id));
  if (pool.length < 4) pool = [...KSONGS];
  const out = [];
  for (const lang of shuffle(['es', 'es', 'en'])) {
    const l = pool.filter((v) => v.lang === lang && !out.includes(v.id));
    if (l.length) out.push(pick1(l).id);
  }
  const rest = shuffle(pool.filter((v) => !out.includes(v.id)));
  while (out.length < 4 && rest.length) out.push(rest.pop().id);
  return shuffle(out);
}

export function start(st, now) {
  const G = st.party;
  G.rounds = G.teams.length <= 4 ? 2 : 1;
  G.queue = [];
  for (let r = 0; r < G.rounds; r++) {
    let o = shuffle(G.teams.map((t) => t.id));
    // que un equip no canti dues vegades seguides entre rondes
    if (G.queue.length && o.length > 1 && o[0] === G.queue[G.queue.length - 1].team) o.push(o.shift());
    o.forEach((team) => G.queue.push({ team, round: r + 1 }));
  }
  G.idx = -1;
  G.used = [];
  G.bad = [];
  G.mic = null;
  G.perfs = [];
  G.score = Object.fromEntries(G.teams.map((t) => [t.id, 0]));
  G.votes = {};
  G.claps = 0;
  G.step = { k: 'intro', id: rid(), endsAt: now + KK.INTRO_MS };
  st.timer = { at: G.step.endsAt, kind: 'party' };
}

function setStep(st, step, now) {
  const G = st.party;
  G.step = { id: rid(), ...step };
  st.timer = G.step.endsAt ? { at: G.step.endsAt, kind: 'party' } : null;
}

function nextTeam(st, now) {
  const G = st.party;
  G.idx++;
  if (G.idx >= G.queue.length) return finish(st);
  const q = G.queue[G.idx];
  const t = T(G, q.team);
  setStep(st, { k: 'choose', team: q.team, round: q.round, n: G.idx + 1, opts: options(G), rerolled: false, endsAt: now + (teamOn(st, t) ? KK.CHOOSE_MS : KK.CHOOSE_OFF_MS) }, now);
}

function choose(st, song, auto, now) {
  const G = st.party, S = G.step;
  G.used.push(song);
  G.mic = null;
  setStep(st, { k: 'ready', team: S.team, round: S.round, n: S.n, song, auto: !!auto, endsAt: now + KK.READY_MS }, now);
}

// el vídeo d'aquesta cançó no es pot veure (ni el de recanvi): se'n posa una altra i es torna a comptar
function swapSong(st, now) {
  const G = st.party, S = G.step;
  if (!G.bad.includes(S.song)) G.bad.push(S.song);
  const next = options(G)[0];
  if (!next) return false;
  G.used.push(next);
  G.mic = null;
  setStep(st, { k: 'ready', team: S.team, round: S.round, n: S.n, song: next, auto: !!S.auto, swaps: (S.swaps || 0) + 1, swapped: S.song, endsAt: now + KK.READY_MS + 2000 }, now);
  return true;
}

function sing(st, now) {
  const G = st.party, S = G.step;
  setStep(st, { k: 'sing', team: S.team, round: S.round, n: S.n, song: S.song, swaps: S.swaps || 0, startAt: now, endsAt: now + KK.SING_MS }, now);
}

const votersOf = (st, teamId) => st.party.teams.filter((t) => t.id !== teamId).flatMap((t) => t.pids);

function endSing(st, now) {
  const G = st.party, S = G.step;
  const voters = votersOf(st, S.team);
  G.votes = {};
  G.claps = 0;
  const base = { team: S.team, round: S.round, n: S.n, song: S.song, singAt: S.startAt, sungMs: now - S.startAt };
  if (!voters.length) setStep(st, { ...base, k: 'applause', endsAt: now + KK.APPLAUSE_MS }, now);
  else {
    setStep(st, { ...base, k: 'vote', voters, endsAt: now + KK.VOTE_MS }, now);
    checkEarly(st, now);
  }
}

// s'acaba abans d'hora quan tots els votants connectats ja han votat
function checkEarly(st, now) {
  const G = st.party, S = G.step;
  const on = S.voters.filter((id) => isOn(st, id));
  if (on.every((id) => G.votes[id + '#']) && S.endsAt > now + KK.EARLY_MS) { S.endsAt = now + KK.EARLY_MS; st.timer = { at: S.endsAt, kind: 'party' }; }
}

function reveal(st, now) {
  const G = st.party, S = G.step;
  const applause = S.k === 'applause';
  const vals = applause ? [] : S.voters.map((id) => G.votes[id + '#']).filter((v) => v >= 1 && v <= 5);
  const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0;
  const claps = applause ? Math.min(100, 35 + G.claps * 3) : null;
  // afinòmetre: nota del micròfon (0-100) si el mòbil de qui cantava l'ha enviada
  const mic = G.mic && G.mic.n === S.n ? G.mic.score : null;
  const bonus = mic != null ? Math.round(mic) / 100 : 0; // fins a +1 ⭐
  const total = Math.round((avg + bonus) * 100) / 100;
  const meter = applause ? (mic != null ? Math.round((claps + mic) / 2) : claps) : null;
  const perf = { team: S.team, round: S.round, song: S.song, avg, votes: vals.length, voters: applause ? 0 : S.voters.length, applause: meter, claps, mic, total };
  G.perfs.push(perf);
  if (!applause) G.score[S.team] = Math.round((G.score[S.team] + total) * 100) / 100;
  setStep(st, { k: 'reveal', team: S.team, round: S.round, n: S.n, song: S.song, avg, votes: vals.length, voters: perf.voters, applause: meter, claps, mic, bonus, total, last: G.idx >= G.queue.length - 1, endsAt: now + KK.REVEAL_MS + (mic != null ? 2000 : 0) }, now);
}

function finish(st) {
  const G = st.party;
  const best = Math.max(...G.teams.map((t) => G.score[t.id]));
  G.winners = G.teams.filter((t) => Math.abs(G.score[t.id] - best) < 0.001).map((t) => t.id);
  G.step = { k: 'end', id: rid() };
  st.phase = 'partyOver';
  st.timer = null;
}

// avança una fase (per temps o perquè algú ho ha demanat)
function advance(st, now) {
  const G = st.party, S = G.step;
  switch (S.k) {
    case 'intro': return nextTeam(st, now);
    case 'choose': return choose(st, pick1(S.opts), true, now);
    case 'ready': return sing(st, now);
    case 'sing': return endSing(st, now);
    case 'vote': case 'applause': return reveal(st, now);
    case 'reveal': return nextTeam(st, now);
  }
}

export function act(st, me, team, msg, now) {
  const G = st.party, S = G.step;
  if (st.phase !== 'party') return err('El juego ya ha terminado');
  const mine = team && S.team === team.id;
  switch (msg.op) {
    case 'pick': {
      if (S.k !== 'choose') return ok(); // ja s'ha triat (doble toc o la parella)
      if (!mine) return err('No os toca elegir');
      if (!S.opts.includes(msg.song)) return err('Esa canción no está en la lista');
      choose(st, msg.song, false, now);
      return ok();
    }
    case 'reroll': {
      if (S.k !== 'choose' || !mine) return err('Ahora no se puede');
      if (S.rerolled) return ok();
      S.opts = options(G, S.opts);
      S.rerolled = true;
      S.endsAt = Math.max(S.endsAt, now + KK.CHOOSE_MS);
      st.timer = { at: S.endsAt, kind: 'party' };
      return ok();
    }
    case 'done': {
      if (S.k !== 'sing') return ok();
      if (!mine) return err('No estáis cantando');
      endSing(st, now);
      return ok();
    }
    case 'mic': {
      // nota de l'afinòmetre (parcial durant la cançó o final en acabar): es queda la millor dels mòbils de l'equip
      if (!mine || Number(msg.n) !== S.n || !['sing', 'vote', 'applause'].includes(S.k)) return ok({ silentFor: me.id });
      const sc = Math.round(Number(msg.score));
      if (!(sc >= 0 && sc <= 100)) return err('Nota no válida');
      if (!G.mic || G.mic.n !== S.n) G.mic = { n: S.n, score: 0, by: {} };
      G.mic.by[me.id + '#'] = sc;
      G.mic.score = Math.max(...Object.values(G.mic.by));
      return ok({ silentFor: me.id });
    }
    case 'vote': {
      if (S.k !== 'vote') return err("Ahora no se vota");
      if (mine) return err('No os podéis votar a vosotros mismos 😉');
      if (!S.voters.includes(me.id)) return err('No puedes votar');
      const n = Math.round(Number(msg.n));
      if (!(n >= 1 && n <= 5)) return err('Voto no válido');
      G.votes[me.id + '#'] = n;
      checkEarly(st, now);
      return ok();
    }
    case 'clap': {
      if (S.k !== 'applause') return ok();
      G.claps = Math.min(500, G.claps + Math.max(1, Math.min(10, Math.round(Number(msg.n) || 1))));
      return ok();
    }
  }
  return err();
}

// accions de la tele (botó de saltar, o el vídeo s'ha acabat abans d'hora)
export function tvAct(st, msg, now) {
  const G = st.party, S = G.step;
  if (st.phase !== 'party') return err();
  if (!G.bad) G.bad = [];
  if (msg.op === 'ended') { if (S.k === 'sing' && msg.id === S.id) endSing(st, now); return ok(); }
  // la tele ja sap quant falta perquè s'acabi el vídeo de karaoke: es canta fins al final (màxim 4 min des de l'inici)
  if (msg.op === 'left') {
    if (S.k !== 'sing' || msg.id !== S.id) return ok();
    const left = Number(msg.ms);
    if (!(left > 0 && left < 3600000)) return err('Duración no válida');
    S.endsAt = Math.round(Math.min(S.startAt + KK.SING_MS, Math.max(now + 3000, now + left + 1500)));
    st.timer = { at: S.endsAt, kind: 'party' };
    return ok();
  }
  // no hi ha vídeo (YouTube no carrega): es canta sense vídeo una estona més curta
  if (msg.op === 'novid') {
    if (S.k !== 'sing' || msg.id !== S.id) return ok();
    const end = Math.max(now + 15000, S.startAt + KK.NOVID_MS);
    if (end < S.endsAt) { S.endsAt = end; st.timer = { at: S.endsAt, kind: 'party' }; }
    return ok();
  }
  // vídeos que en aquesta tele ja han fallat altres vegades: no es proposen
  if (msg.op === 'avoid') {
    const ids = (Array.isArray(msg.ids) ? msg.ids : []).filter((x) => typeof x === 'string' && KSONGS.some((v) => v.id === x)).slice(0, 60);
    G.bad = [...new Set([...(G.bad || []), ...ids])];
    return ok();
  }
  // aquest vídeo no es pot reproduir: una altra cançó (si encara som a temps), si no, es canta sense vídeo
  if (msg.op === 'bad') {
    if (!['ready', 'sing'].includes(S.k) || msg.id !== S.id) return ok();
    if ((S.swaps || 0) < KK.MAX_SWAPS && (S.k === 'ready' || now - S.startAt < KK.BAD_SING_MS) && swapSong(st, now)) return ok();
    if (!G.bad.includes(S.song)) G.bad.push(S.song);
    if (S.k === 'sing') { const end = Math.max(now + 15000, S.startAt + KK.NOVID_MS); if (end < S.endsAt) { S.endsAt = end; st.timer = { at: S.endsAt, kind: 'party' }; } }
    return ok();
  }
  if (msg.op === 'skip') { if (msg.id && msg.id !== S.id) return ok(); advance(st, now); return ok(); }
  return err();
}

export function timer(st, now) {
  const G = st.party;
  if (st.phase !== 'party') return false;
  const S = G.step;
  if (S.endsAt && now < S.endsAt - 50) { st.timer = { at: S.endsAt, kind: 'party' }; return false; }
  advance(st, now);
  return true;
}

export function pub(st) {
  const G = st.party, S = G.step;
  const step = { ...S };
  if (S.k === 'vote') step.voted = S.voters.filter((id) => G.votes[id + '#']);
  if (S.k === 'applause') step.claps = G.claps;
  return { rounds: G.rounds, total: G.queue.length, queue: G.queue, score: G.score, perfs: G.perfs, step };
}

export function priv(st, pid) {
  const G = st.party;
  const S = G.step, t = G.teams.find((x) => x.pids.includes(pid));
  if (S.k === 'vote') return { vote: G.votes[pid + '#'] || 0 };
  if (t && S.team === t.id && G.mic && G.mic.n === S.n) return { mic: G.mic.by[pid + '#'] ?? null };
  return {};
}

