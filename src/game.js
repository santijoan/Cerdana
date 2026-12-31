import { VIDEOS, VIDEO_INTRO_MS, VIDEO_SONG_MS, VIDEO_REVEAL_MS, VIDEO_ROUND } from '../public/shared/videos.js';
import { SONGS, BINGO_SONG_MS, BINGO_REVEAL_MS } from '../public/shared/songs.js';
import { MOVIES, MOVIE_INTRO_MS, MOVIE_CLIP_MS, MOVIE_REVEAL_MS, MOVIE_ROUND } from '../public/shared/movies.js';
import { TRIVIA_GEN } from '../public/shared/trivia-extra.js';
import { isParty, startParty, partyAct, partyTvAct, partyTimer, shiftParty, partyPublic, partyPrivate, syncPairs, finalGroups, swapPair, joinNames, syncGroups, swapGroup } from './party.js';
// Lògica del joc (pura, sense dependències de Cloudflare)
import {
  SUSPECTS, ITEMS, ROOMS, CARD, PASSAGE_POS, DEFAULT_ALLOWED, CASES, PLAYABLE,
  QUESTIONS, TRIVIA, NUMBERS, SUERTE, DOGS, makeBoard, roomPos, BOARDS, LENGTHS,
} from '../public/shared/data.js';

const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rid = () => Math.random().toString(36).slice(2, 10);

export const MAX_PLAYERS = 12;
const MAX_WITH_GUESTS = 20; // família + invitats
const GUEST_COLORS = ['#e8590c', '#1098ad', '#7048e8', '#2f9e44', '#d6336c', '#f59f00', '#1c7ed6', '#ae3ec9', '#0ca678', '#f03e3e'];
const VOTE_MS = 30000;
const TRIVIA_MS = 25000;
const NUMBER_MS = 30000;
const REFUTE_MS = 60000;
const ASK_MS = 45000;   // interrogatori: temps per triar quina carta s'ensenya
const END_MS = 30000;   // final del torn: si no fa res més, el torn passa sol
const MAX_PISTAS_TURN = 2;

export function newState(code) {
  return {
    code, phase: 'lobby', seq: 0, players: [], log: [], history: [], banner: null,
    npcPos: {}, npcItems: {}, turn: null, turnNo: 0, solution: null, winner: null, timer: null,
    decks: {}, createdAt: Date.now(), allowed: DEFAULT_ALLOWED.slice(), caseChoice: 'random',
    caseId: null, board: makeBoard(Math.random, 'rapida'), dims: { cols: BOARDS.rapida.cols, rows: BOARDS.rapida.rows }, passages: BOARDS.rapida.passages,
    length: 'rapida', games: 0, usedCases: [], publicCards: [], round: 0, inGame: null,
  };
}

// ---------- helpers ----------
const P = (st, id) => st.players.find((p) => p.id === id);
const nameOf = (st, id) => (P(st, id) ? P(st, id).name : '?');
const cname = (id) => (CARD[id] ? CARD[id].name : id);
const art = (id) => CARD[id].art || CARD[id].name;
function log(st, text, kind = 'info') {
  st.log.push({ id: rid(), text, kind, ts: Date.now() });
  if (st.log.length > 80) st.log.splice(0, st.log.length - 80);
}
function banner(st, b) {
  st.banner = { id: rid(), ts: Date.now(), ...b };
  st.banners = [...(st.banners || []), st.banner].slice(-6);
}
function draw(st, key, src) {
  if (!st.decks[key] || st.decks[key].length === 0) st.decks[key] = shuffle(src.map((_, i) => i));
  return src[st.decks[key].pop()];
}
function reveal(st, toId, fromId, card, why) {
  const p = P(st, toId);
  if (!p || !card) return;
  p.seen[card] = fromId;
  p.reveal = { id: rid(), card, from: fromId, why };
  p.priv.push({ id: rid(), card, from: fromId, why, ts: Date.now() });
}
function randomCardFor(st, viewerId, targetId) {
  const v = P(st, viewerId), t = P(st, targetId);
  if (!t || !t.hand.length) return null;
  const unseen = t.hand.filter((c) => !v.seen[c]);
  return pick(unseen.length ? unseen : t.hand);
}
function seatAfter(st, id) {
  const D = seats(st);
  const i = D.findIndex((p) => p.id === id);
  const out = [];
  for (let k = 1; k < D.length; k++) out.push(D[(i + k) % D.length]);
  return out;
}
const curP = (st) => (st.turn ? P(st, st.turn.pid) : null);
// Parelles al Misteri, als bingos i al trivial: cada grup és un sol "seient" (el primer del grup);
// els altres membres tenen partnerOf = id del seient i juguen amb les seves cartes, cartró i punts.
const seats = (st) => st.players.filter((p) => !p.partnerOf);
const membersOf = (st, seat) => st.players.filter((p) => p.id === seat.id || p.partnerOf === seat.id);
const seatOn = (st, seat) => membersOf(st, seat).some((p) => p.connected !== false);
// verb en singular o plural (parella)
const vb = (st, p, one, many) => (p && st.players.some((x) => x.partnerOf === p.id) ? many : one);
const PAIR_MODES = ['misteri', 'bingo', 'videos', 'pelis', 'numeros', 'trivial'];
function clearPairs(st) {
  for (const p of st.players) {
    if (p.ownName) { p.name = p.ownName; delete p.ownName; }
    delete p.partnerOf;
  }
}
function applyPairs(st) {
  for (const g of finalGroups(st)) {
    if (g.length < 2) continue;
    const lead = P(st, g[0]);
    lead.ownName = lead.name;
    lead.name = joinNames(g.map((id) => P(st, id).name));
    for (const id of g.slice(1)) P(st, id).partnerOf = lead.id;
  }
}
const roomAt = (st, pos) => (st.board[pos] && st.board[pos].type === 'room' ? st.board[pos].room : null);
const RP = (st) => roomPos(st.board);
const BS = (st) => st.board.length;
const passagesOf = (st) => st.passages || PASSAGE_POS;
const passageFrom = (st, pos) => (passagesOf(st)[pos] !== undefined && roomAt(st, pos) ? roomAt(st, passagesOf(st)[pos]) : null);
// cartes en joc (partida ràpida: només una part dels sospitosos, estances i objectes)
const inGame = (st) => st.inGame || { suspects: SUSPECTS.map((x) => x.id), rooms: ROOMS.map((x) => x.id), items: ITEMS.map((x) => x.id) };
const gameCards = (st) => { const G = inGame(st); return [...G.suspects, ...G.rooms, ...G.items]; };
const KIND_OF = { suspect: 'suspects', room: 'rooms', item: 'items' };
const isIn = (st, id, kind) => !!CARD[id] && CARD[id].kind === kind && inGame(st)[KIND_OF[kind]].includes(id);

// votacions: la família (sospitosos) i també els invitats que juguen
const validVote = (st, v) => (CARD[v] && CARD[v].kind === 'suspect') || st.players.some((p) => p.guest && p.id === v);
const voteName = (st, v) => (CARD[v] ? CARD[v].short : P(st, v) ? P(st, v).ownName || P(st, v).name : '?');
// ---------- accions ----------
const BCLOCK_MAX = 30000; // el que pot endarrerir-se una cançó del bingo de vídeos si a la tele li costa arrencar o s'encalla (no es talla: s'allarga)
export function handle(st, from, msg, now = Date.now()) {
  const r = handleAct(st, from, msg, now);
  syncEndTimer(st, now);
  return r;
}
// Final del torn: compte enrere perquè el torn passi sol si el jugador no fa res més
function syncEndTimer(st, now) {
  const T = st.turn;
  if (st.paused || st.phase !== 'turn' || !T) return;
  if (T.step === 'end') {
    if (!st.timer) { st.timer = { at: now + END_MS, kind: 'endAuto' }; T.endsAt = st.timer.at; }
  } else {
    if (st.timer?.kind === 'endAuto') st.timer = null;
    delete T.endsAt;
  }
}
function handleAct(st, from, msg, now) {
  const a = msg.a;
  const self = from.pid ? P(st, from.pid) : null;
  const me = self && self.partnerOf ? P(st, self.partnerOf) || self : self; // en parelles, qualsevol mòbil del grup juga pel seient
  const isTurn = me && st.turn && st.turn.pid === me.id && st.phase === 'turn';
  const T = st.turn;

  // Pausa: només la tele la pot posar/treure; mentre dura, no es pot jugar
  if (a === 'pause') {
    if (from.role !== 'tv' || !['turn', 'bingo', 'quiz', 'party'].includes(st.phase)) return err();
    if (!st.paused) {
      st.paused = { at: now, timer: st.timer };
      st.timer = null;
      log(st, '⏸️ Partida en pausa', 'info');
    } else {
      const d = now - st.paused.at;
      const tm = st.paused.timer;
      if (T && T.mini) for (const k of ['endsAt', 'startAt', 'goAt']) if (T.mini[k]) T.mini[k] += d;
      if (T && T.refute && T.refute.endsAt) T.refute.endsAt += d;
      if (T && T.ask && T.ask.endsAt) T.ask.endsAt += d;
      if (T && T.endsAt) T.endsAt += d;
      if (st.quiz?.cur) for (const k of ['startAt', 'endsAt']) if (typeof st.quiz.cur[k] === 'number') st.quiz.cur[k] += d;
      if (st.bingo?.cur) for (const k of ['startAt', 'musicAt', 'revealAt', 'nextAt']) if (typeof st.bingo.cur[k] === 'number') st.bingo.cur[k] += d;
      if (st.bingo?.cur) st.bingo.cur.stallAt = null; // en tornar de la pausa el vídeo es torna a carregar
      if (st.party) shiftParty(st, d);
      st.timer = tm ? { ...tm, at: tm.at + d } : null;
      st.paused = null;
      log(st, '▶️ Sigue la partida', 'info');
    }
    return ok();
  }
  if (st.paused && !['note', 'ack', 'leave', 'restart', 'kick'].includes(a)) return err('La partida está en pausa');

  switch (a) {
    case 'join': {
      if (!from.pid) return err('Sin identificador');
      const ch = SUSPECTS.find((s) => s.id === msg.char);
      if (!ch) return err('Personaje no válido');
      if (!PLAYABLE.includes(ch.id)) return err(`${ch.short} no puede jugar (¡pero está entre los sospechosos!)`);
      if (!st.allowed.includes(ch.id)) return err(`${ch.short} no juega en esta partida`);
      const taken = st.players.find((p) => p.char === ch.id && p.id !== from.pid);
      if (taken) return err(`${ch.short} ya está cogido`);
      if (st.phase !== 'lobby' && !(st.phase === 'party' && st.party?.kind === 'dj')) return err('La partida ya ha empezado'); // (a la festa del DJ s'hi pot entrar quan vulguis)
      if (me) { Object.assign(me, { char: ch.id, name: ch.short, guest: false, color: undefined }); return ok(); }
      if (st.players.length >= MAX_WITH_GUESTS) return err('Ya sois demasiados jugadores');
      st.players.push({
        id: from.pid, char: ch.id, name: ch.short, pos: 0, hand: [], pistas: 0, out: false,
        skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], photoV: 0,
      });
      log(st, `${ch.short} se ha unido a la partida`, 'join');
      syncPairs(st);
      return ok();
    }
    case 'joinGuest': {
      // invitats: gent de fora de la família, amb el seu nom (només per als bingos i el trivial)
      if (!from.pid) return err('Sin identificador');
      if (st.phase !== 'lobby' && !(st.phase === 'party' && st.party?.kind === 'dj')) return err('La partida ya ha empezado'); // (a la festa del DJ s'hi pot entrar quan vulguis)
      let name = String(msg.name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!name) return err('Escribe tu nombre');
      const used = new Set(st.players.filter((p) => p.id !== from.pid).map((p) => p.name.toLowerCase()));
      for (let k = 2; used.has(name.toLowerCase()); k++) name = name.replace(/ \d+$/, '') + ' ' + k;
      if (me) { Object.assign(me, { char: 'guest', guest: true, name }); return ok(); }
      if (st.players.length >= MAX_WITH_GUESTS) return err('Ya sois demasiados jugadores');
      const color = GUEST_COLORS[st.players.filter((p) => p.guest).length % GUEST_COLORS.length];
      st.players.push({
        id: from.pid, char: 'guest', guest: true, color, name, pos: 0, hand: [], pistas: 0, out: false,
        skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], photoV: 0,
      });
      log(st, `${name} (invitado) se ha unido a la partida`, 'join');
      syncPairs(st);
      return ok();
    }
    case 'kick': { // treure un jugador (família o invitat) en qualsevol moment: la tele, o el mateix jugador («Salir»)
      const id = from.role === 'tv' ? msg.pid : from.pid;
      if (!id || !P(st, id)) return err('Ese jugador ya no está');
      removePlayer(st, id, now);
      return ok();
    }
    case 'leave': {
      if (st.phase !== 'lobby') return err('Ahora no se puede salir');
      const id = from.role === 'tv' ? msg.pid : from.pid;
      st.players = st.players.filter((p) => p.id !== id);
      syncPairs(st);
      return ok();
    }
    case 'toggleChar': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      const id = msg.char;
      if (!CARD[id] || CARD[id].kind !== 'suspect' || !PLAYABLE.includes(id)) return err();
      if (st.allowed.includes(id)) {
        if (st.players.some((p) => p.char === id)) return err('Este personaje ya está jugando');
        st.allowed = st.allowed.filter((x) => x !== id);
      } else st.allowed.push(id);
      return ok();
    }
    case 'setMode': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      st.mode = ['videos', 'pelis', 'numeros', 'trivial'].includes(msg.mode) || isParty(msg.mode) ? msg.mode : 'misteri';
      if (st.mode === 'conquista') syncGroups(st, !(st.groups || []).flat().length);
      if (Array.isArray(msg.seen)) { const k = st.mode === 'pelis' ? 'pelUsed' : st.mode === 'videos' ? 'vidUsed' : null; if (k) { const srv = st[k] || [], s = new Set(srv); st[k] = [...msg.seen.slice(-600).map(String).filter((id) => !s.has(id)), ...srv]; } } // la memòria de la tele arriba a la sala (per si es comença des del mòbil)
      return ok();
    }
    case 'setTeams': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      const was = st.teamMode;
      st.teamMode = msg.v === 'parelles' ? 'parelles' : 'solo';
      syncPairs(st, st.teamMode === 'parelles' && was !== 'parelles'); // en passar a parelles, parelles a l'atzar
      return ok();
    }
    case 'shufflePairs': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      syncPairs(st, true);
      return ok();
    }
    case 'swapPair': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      return swapPair(st, msg.p1, msg.p2) ? ok() : err();
    }
    case 'setGroups': { // Reinos de Olivaria: quants equips ('auto' | 1 | 2 | 3)
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      st.groupN = ['1', '2', '3'].includes(String(msg.v)) ? Number(msg.v) : 'auto';
      syncGroups(st, true);
      return ok();
    }
    case 'shuffleGroups': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      syncGroups(st, true);
      return ok();
    }
    case 'swapGroup': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      return swapGroup(st, msg.p1, msg.p2) ? ok() : err();
    }
    case 'g': {
      if (!me && from.role === 'tv') return partyTvAct(st, msg, now);
      return partyAct(st, me, msg, now);
    }
    case 'bmark': {
      if (st.phase !== 'bingo' || !me) return err();
      return bingoMark(st, me, msg.i | 0, now);
    }
    case 'bnext': {
      if (from.role !== 'tv' || st.phase !== 'bingo') return err();
      bingoNext(st, now);
      return ok();
    }
    case 'qanswer': {
      if (st.phase !== 'quiz' || !me) return err();
      return quizAnswer(st, me, msg.v, now);
    }
    case 'qnext': {
      if (from.role !== 'tv' || st.phase !== 'quiz') return err();
      quizStep(st, now);
      return ok();
    }
    case 'bspeed': {
      if (from.role !== 'tv' || st.phase !== 'bingo' || !st.bingo.num) return err();
      st.bingo.speed = Math.max(3500, Math.min(12000, st.bingo.speed + (msg.d > 0 ? -1500 : 1500)));
      return ok();
    }
    case 'bclock': {
      // Bingo de vídeos: la tele avisa quan el vídeo arrenca tard o s'encalla (buffering). El rellotge de la cançó
      // l'espera (com a molt BCLOCK_MAX per cançó), perquè a una Smart TV lenta no se li mengi la cançó. Si la tele
      // no avisa mai, el rellotge va com sempre.
      const B = st.bingo, c = B?.cur;
      if (from.role !== 'tv' || st.phase !== 'bingo' || !B || !(B.video || B.pelis) || !c || c.revealed || c.n !== msg.n || (c.rep || 0) !== (Number(msg.rep) || 0)) return ok({ silentFor: [] });
      if (msg.k === 'stall') { c.stallAt = now; return ok({ silentFor: [] }); }
      let d = 0;
      if (msg.k === 'late') d = Math.max(0, Math.min(Number(msg.ms) || 0, 12000));
      else if (msg.k === 'play' && c.stallAt) { d = now - c.stallAt; c.stallAt = null; }
      d = Math.max(0, Math.min(d, BCLOCK_MAX - (c.shift || 0)));
      if (d < 400) return ok({ silentFor: [] });
      c.shift = (c.shift || 0) + d;
      c.musicAt += d; c.revealAt += d; c.nextAt += d;
      st.timer = { at: c.revealAt, kind: 'bingoReveal' };
      return ok();
    }
    case 'brepeat': {
      if (from.role !== 'tv' || st.phase !== 'bingo' || !st.bingo.cur) return err();
      if (st.bingo.num) { st.bingo.cur.rep = (st.bingo.cur.rep || 0) + 1; return ok(); }
      const c = st.bingo.cur; c.rep = (c.rep || 0) + 1; c.startAt = now; c.musicAt = now; c.revealAt = now + (st.bingo.songMs || BINGO_SONG_MS); c.nextAt = c.revealAt + (st.bingo.revealMs || BINGO_REVEAL_MS);
      st.timer = { at: c.revealAt, kind: 'bingoReveal' };
      return ok();
    }
    case 'setLength': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      st.length = LENGTHS[msg.v] ? msg.v : 'rapida';
      return ok();
    }
    case 'setCase': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      if (msg.c !== 'random' && !CASES.find((c) => c.id === msg.c)) return err();
      st.caseChoice = msg.c;
      return ok();
    }
    case 'start': {
      if (st.phase !== 'lobby') return err('Ya ha empezado');
      if (st.players.length < (st.mode === 'misteri' || !st.mode ? 2 : st.mode === 'dj' ? 0 : 1)) return err('Hacen falta al menos 2 jugadores'); // (el DJ pot sonar només amb la tele)
      clearPairs(st);
      if (!isParty(st.mode) && st.teamMode === 'parelles' && PAIR_MODES.includes(st.mode || 'misteri')) {
        applyPairs(st);
        if ((st.mode || 'misteri') === 'misteri' && seats(st).length < 2) { clearPairs(st); return err('Hacen falta al menos 2 parejas (4 personas)'); }
      }
      if (st.mode === 'pelis') { startBingo(st, now, false, true, Array.isArray(msg.seen) ? msg.seen.slice(-600) : []); return ok(); } // (des del mòbil no arriba la memòria de la tele: llavors, només la de la sala)
      if (st.mode === 'videos') { startBingo(st, now, false, true, null, Array.isArray(msg.seen) ? msg.seen.slice(-600) : []); return ok(); } // memòria de la tele: no es repeteixen cançons entre partides
      if (st.mode === 'bingo' || st.mode === 'numeros') { startBingo(st, now, st.mode === 'numeros', false); return ok(); }
      if (st.mode === 'trivial') { startQuiz(st, now, msg.seen); return ok(); }
      if (isParty(st.mode)) return startParty(st, now);
      startGame(st);
      return ok();
    }
    case 'introDone': {
      if (st.phase !== 'intro') return ok();
      if (from.role !== 'tv' && st.players.length && !msg.force) return ok(); // només la tele (o el mòbil si no hi ha tele)
      st.phase = 'turn';
      beginTurn(st, seats(st)[st.firstIdx || 0].id);
      return ok();
    }
    case 'restart': {
      if (!['over', 'bingoOver', 'quizOver', 'partyOver'].includes(st.phase) && !(from.role === 'tv' && ['party', 'bingo', 'quiz'].includes(st.phase) && msg.force)) return err('La partida no ha terminado');
      for (const p of st.players) Object.assign(p, { hand: [], pistas: 0, out: false, skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], shown: [] });
      clearPairs(st); syncPairs(st);
      Object.assign(st, { phase: 'lobby', bingo: null, quiz: null, party: null, paused: null, log: [], history: [], banner: null, banners: [], turn: null, turnNo: 0, solution: null, winner: null, timer: null, npcPos: {}, npcItems: {}, lastMove: null, publicCards: [], round: 0 });
      for (const p of st.players) p.sure = {};
      return ok();
    }
    case 'note': {
      if (!me) return err();
      if (msg.mark) me.notes[msg.card] = String(msg.mark).slice(0, 2);
      else delete me.notes[msg.card];
      return ok({ silentFor: membersOf(st, me).map((p) => p.id) });
    }
    case 'ack': {
      // en parella, la revelació no s'esborra (cada mòbil l'amaga pel seu compte), perquè l'altre també la vegi
      if (me && membersOf(st, me).length === 1) me.reveal = null;
      return ok({ silentFor: me ? membersOf(st, me).map((p) => p.id) : null });
    }
    case 'forceSkip': {
      if (from.role !== 'tv' || st.phase !== 'turn') return err();
      log(st, `Se ha saltado el turno de ${nameOf(st, T.pid)}`, 'warn');
      if (T.step === 'refute') { finishRefute(st, pick(T.refute.matches)); }
      if (T.step === 'ask') finishAsk(st, autoShow(st));
      if (T.step === 'mini') endMini(st, now);
      nextTurn(st);
      return ok();
    }
    case 'vote':
    case 'trivia':
    case 'tap':
    case 'number':
      return miniInput(st, me, msg, now);
  }

  if (a === 'refute') {
    if (!T || T.step !== 'refute' || !me || T.refute.who !== me.id) return err("No te toca enseñar ninguna carta");
    if (!T.refute.matches.includes(msg.card)) return err('Esa carta no vale');
    finishRefute(st, msg.card);
    return ok();
  }
  if (a === 'showCard') { // interrogatori: el jugador interrogat tria quina carta ensenya
    if (!T || T.step !== 'ask' || !me || T.ask.who !== me.id) return err('No te toca enseñar ninguna carta');
    if (!me.hand.includes(msg.card)) return err('Esa carta no la tienes');
    finishAsk(st, msg.card);
    return ok();
  }

  if (!isTurn) return err('No es tu turno');

  switch (a) {
    case 'roll': {
      if (T.step !== 'start' || T.rolled) return err();
      const v = 1 + Math.floor(Math.random() * 6);
      T.rolled = true;
      me.summoned = false;
      delete T.suerte; delete T.space; delete T.free;
      T.roll = { v, id: rid() };
      T.options = moveOptions(st, me.pos, v);
      T.step = 'choose';
      log(st, `${me.name} ${vb(st, me, 'saca', 'sacan')} un ${v} 🎲`, 'dice');
      return ok();
    }
    case 'choose': {
      if (T.step !== 'choose') return err();
      const o = Number.isInteger(msg.i) ? T.options[msg.i] : null;
      if (!o) return err();
      moveTo(st, me, o.to, o.dir === 'cw' ? o.steps : -o.steps);
      land(st, me, now);
      return ok();
    }
    case 'passage': {
      if (T.step !== 'start' || T.rolled) return err();
      const dest = passageFrom(st, me.pos);
      if (!dest) return err('Aquí no hay ningún pasadizo');
      T.rolled = true;
      me.summoned = false;
      moveTo(st, me, RP(st)[dest], 0, true);
      log(st, `${me.name} ${vb(st, me, 'usa', 'usan')} el pasadizo secreto y ${vb(st, me, 'aparece', 'aparecen')} ${CARD[dest].a} 🚪`, 'move');
      banner(st, { kind: 'passage', emoji: '🚪', title: '¡Pasadizo secreto!', text: `${me.name} ${vb(st, me, 'aparece', 'aparecen')} ${CARD[dest].a}`, room: dest, pid: me.id });
      T.step = 'suggest';
      return ok();
    }
    case 'suggestHere': {
      if (T.step !== 'start' || T.rolled || !me.summoned || !roomAt(st, me.pos)) return err();
      T.rolled = true;
      me.summoned = false;
      T.step = 'suggest';
      return ok();
    }
    case 'suggest': {
      if (T.step !== 'suggest') return err();
      const room = T.free ? msg.room : roomAt(st, me.pos);
      if (!room || !isIn(st, room, 'room')) return err(T.free ? 'Elige una habitación' : 'No estás en ninguna habitación');
      if (!isIn(st, msg.suspect, 'suspect')) return err('Elige quién');
      if (!isIn(st, msg.item, 'item')) return err('Elige con qué');
      doSuggest(st, me, msg.suspect, msg.item, room, now);
      return ok();
    }
    case 'skipSuggest': {
      if (T.step !== 'suggest') return err();
      T.step = 'end';
      return ok();
    }
    case 'pista': {
      if (!['start', 'end'].includes(T.step)) return err();
      if ((T.pistaN || 0) >= MAX_PISTAS_TURN) return err(`Como mucho ${MAX_PISTAS_TURN} pistas por turno`);
      if (me.pistas < 1) return err('No tienes pistas');
      const r = spy(st, me, msg.target, msg.kind, 'pista');
      if (r !== true) return err(r);
      me.pistas--;
      T.pistaN = (T.pistaN || 0) + 1;
      T.usedPista = T.pistaN >= MAX_PISTAS_TURN;
      if (st.timer?.kind === 'endAuto') st.timer = null; // més temps per decidir
      return ok();
    }
    case 'lupa': {
      if (T.step !== 'lupa') return err();
      const r = spy(st, me, msg.target, msg.kind, 'lupa');
      if (r !== true) return err(r);
      T.step = 'end';
      return ok();
    }
    case 'interrogate': {
      if (T.step !== 'interrogate') return err();
      const t = P(st, msg.target);
      if (!t || t.partnerOf || t.id === me.id || !t.hand.length) return err('Elige a otro jugador');
      T.ask = { by: me.id, who: t.id, id: rid(), endsAt: now + (!seatOn(st, t) ? 4000 : ASK_MS) };
      T.step = 'ask';
      st.timer = { at: T.ask.endsAt, kind: 'askAuto' };
      log(st, `🕯️ ${me.name} ${vb(st, me, 'interroga', 'interrogan')} a ${t.name}`, 'pista');
      banner(st, { kind: 'ask', emoji: '🕯️', title: `${me.name} ${vb(st, me, 'interroga', 'interrogan')} a ${t.name}`, text: `${t.name} ${vb(st, t, 'tiene', 'tienen')} que enseñarle una carta… ¡la que ${vb(st, t, 'quiera', 'quieran')}!`, by: me.id, who: t.id });
      return ok();
    }
    case 'telefono': {
      if (T.step !== 'telefono') return err();
      const c = msg.card;
      if (!gameCards(st).includes(c)) return err('Elige una carta');
      const sol = st.solution, inEnv = [sol.suspect, sol.room, sol.item].includes(c);
      if (inEnv) { me.sure = me.sure || {}; me.sure[c] = true; } else if (!me.seen[c] && !me.hand.includes(c)) me.seen[c] = 'tel';
      me.reveal = { id: rid(), card: c, why: 'telefono', inEnv };
      me.priv.push({ id: rid(), card: c, why: 'telefono', inEnv, ts: Date.now() });
      log(st, `☎️ ${me.name} ${vb(st, me, 'llama', 'llaman')} al mayordomo para preguntarle por una carta…`, 'pista');
      banner(st, { kind: 'phone', emoji: '☎️', title: `${me.name} ${vb(st, me, 'llama', 'llaman')} al mayordomo`, text: `${vb(st, me, 'Ha', 'Han')} preguntado en secreto si una carta está en el sobre…`, by: me.id });
      T.step = 'end';
      return ok();
    }
    case 'accuseOpen': {
      if (!['start', 'end'].includes(T.step) || me.out) return err();
      T.prev = T.step;
      T.step = 'accuse';
      return ok();
    }
    case 'accuseCancel': {
      if (T.step !== 'accuse') return err();
      T.step = T.prev || 'start';
      return ok();
    }
    case 'accuse': {
      if (T.step !== 'accuse') return err();
      if (!isIn(st, msg.suspect, 'suspect') || !isIn(st, msg.item, 'item') || !isIn(st, msg.room, 'room')) return err('Elige quién, dónde y con qué');
      doAccuse(st, me, msg.suspect, msg.item, msg.room);
      return ok();
    }
    case 'pickRoom': {
      if (T.step !== 'pickRoom' || !isIn(st, msg.room, 'room')) return err();
      moveTo(st, me, RP(st)[msg.room], 0, true);
      log(st, `${me.name} ${vb(st, me, 'va', 'van')} ${CARD[msg.room].a.replace(/^en el /, 'al ').replace(/^en /, 'a ')} 🗝️`, 'move');
      T.free = false;
      T.step = 'suggest';
      return ok();
    }
    case 'pickPlayer': {
      if (T.step !== 'pickPlayer') return err();
      const t = P(st, msg.target);
      if (!t || t.partnerOf || t.id === me.id) return err();
      const a1 = me.pos, a2 = t.pos;
      moveTo(st, me, a2, 0, true);
      moveTo(st, t, a1, 0, true);
      st.lastMove = { all: true, id: rid() };
      t.summoned = !!roomAt(st, t.pos); // si el canvi el treu d'una estància, ja no pot sospitar-hi
      log(st, `${me.name} ${vb(st, me, 'se cambia', 'se cambian')} de sitio con ${t.name}`, 'move');
      T.step = roomAt(st, me.pos) ? 'suggest' : 'end';
      return ok();
    }
    case 'endTurn': {
      if (T.step !== 'end') return err();
      nextTurn(st);
      return ok();
    }
  }
  return err('Acción desconocida');
}

// ---------- treure un jugador ----------
// substitueix un id per un altre a tot arreu on pot sortir (quan l'hereu d'una parella passa a ser el seient)
function renameIds(o, a, b) {
  if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { if (o[i] === a) o[i] = b; else if (o[i] && typeof o[i] === 'object') renameIds(o[i], a, b); } return; }
  if (!o || typeof o !== 'object') return;
  for (const k of Object.keys(o)) {
    let v = o[k];
    if (v === a) v = o[k] = b; else if (v && typeof v === 'object') renameIds(v, a, b);
    if (k === a) { o[b] = v; delete o[k]; }
  }
}
function pairName(st, lead) {
  const ms = st.players.filter((x) => x.partnerOf === lead.id);
  const own = lead.ownName || lead.name;
  if (!ms.length) { lead.name = own; delete lead.ownName; } else { lead.ownName = own; lead.name = joinNames([own, ...ms.map((x) => x.name)]); }
}
function removePlayer(st, id, now) {
  const p = P(st, id);
  const name = p.ownName || p.name;
  st.gone = [...(st.gone || []).filter((g) => g.id !== id), { id, name, char: p.char, guest: !!p.guest, color: p.color }].slice(-40);
  if (st.phase === 'lobby') { st.players = st.players.filter((x) => x.id !== id); syncPairs(st); log(st, `${name} ha salido de la partida`, 'warn'); return; }
  const wasPaused = !!st.paused, sig0 = st.turn ? st.turn.id + st.turn.step : '';
  // jocs de festa: la persona surt del seu equip (un equip buit juga sol, com si no hi fos ningú connectat)
  if (st.party) for (const t of st.party.teams) if (t.pids.includes(id)) { t.pids = t.pids.filter((x) => x !== id); if (t.pids.length) t.name = joinNames(t.pids.map((x) => P(st, x)?.name || '?')); }
  const mates = st.players.filter((x) => x.partnerOf === id);
  const T = st.turn, inMystery = (st.phase === 'turn' || st.phase === 'intro') && !!st.solution;
  if (p.partnerOf) { // membre d'una parella: el seient continua amb els altres
    st.players = st.players.filter((x) => x.id !== id);
    const lead = P(st, p.partnerOf);
    if (lead) pairName(st, lead);
  } else if (mates.length) { // se'n va el titular de la parella: un company hereta el seient (cartes, fitxa, pistes…)
    const heir = mates[0];
    for (const k of ['pos', 'hand', 'pistas', 'out', 'skip', 'summoned', 'notes', 'seen', 'sure', 'reveal', 'priv', 'shown']) heir[k] = p[k];
    delete heir.partnerOf;
    heir.ownName = heir.name;
    mates.slice(1).forEach((m) => (m.partnerOf = heir.id));
    const i = st.players.indexOf(p);
    st.players = st.players.filter((x) => x !== p && x !== heir);
    st.players.splice(Math.min(i, st.players.length), 0, heir);
    for (const k of ['turn', 'history', 'bingo', 'quiz', 'party']) renameIds(st[k], id, heir.id);
    for (const x of st.players) { renameIds(x.seen, id, heir.id); renameIds(x.priv, id, heir.id); renameIds(x.shown, id, heir.id); }
    if (st.winner === id) st.winner = heir.id;
    pairName(st, heir);
  } else { // jugador sol: el seient desapareix
    if (inMystery && st.phase === 'turn' && T) {
      // si li tocava ensenyar una carta, s'ensenya sola abans que se'n vagi
      if (T.step === 'refute' && T.refute.who === id) finishRefute(st, pick(T.refute.matches));
      if (T.step === 'ask' && T.ask.who === id) finishAsk(st, autoShow(st));
    }
    const nextId = st.phase === 'turn' && T && T.pid === id ? seatAfter(st, id).find((x) => !x.out)?.id : null;
    st.players = st.players.filter((x) => x.id !== id);
    if (inMystery) {
      // les seves cartes no són al sobre: es descarten davant de tothom
      st.publicCards = st.publicCards || [];
      const cards = p.hand.filter((c) => !st.publicCards.some((x) => x.card === c));
      for (const c of cards) st.publicCards.push({ card: c, src: 'left', n: st.turnNo, round: st.round || 0 });
      if (cards.length) banner(st, { kind: 'butler', emoji: '🎩', cards, src: 'left', title: `${name} se ha ido`, text: 'Sus cartas no están en el sobre: se descartan para todos' });
      if (CARD[p.char]?.kind === 'suspect' && inGame(st).suspects.includes(p.char)) st.npcPos[p.char] = pick(inGame(st).rooms);
      if (st.phase === 'turn' && T && T.pid === id) {
        st.timer = null;
        if (nextId && P(st, nextId)) beginTurn(st, nextId);
      }
      if (st.phase === 'turn' && !seats(st).some((x) => !x.out)) gameOver(st, null);
    }
    if (st.bingo) for (const k of ['cards', 'marks', 'lock']) delete st.bingo[k]?.[id];
    if (st.quiz) delete st.quiz.scores?.[id];
  }
  // si el que tenia el torn estava triant algú i ja no queda ningú vàlid, continua
  const T2 = st.turn, cur = T2 && st.phase === 'turn' ? P(st, T2.pid) : null;
  if (cur && ['lupa', 'interrogate', 'pickPlayer'].includes(T2.step) && !seats(st).some((x) => x.id !== cur.id && (T2.step === 'pickPlayer' || x.hand.length))) { if (T2.step !== 'pickPlayer') cur.pistas++; T2.step = 'end'; }
  log(st, `🚪 ${name} ha salido de la partida`, 'warn');
  if (!st.players.length) { // no queda ningú: a la sala
    Object.assign(st, { phase: 'lobby', bingo: null, quiz: null, party: null, paused: null, turn: null, solution: null, winner: null, timer: null, banners: [], publicCards: [] });
    return;
  }
  // amb la partida en pausa, els rellotges nous també queden en pausa
  if (wasPaused && st.paused && (st.timer || (st.turn ? st.turn.id + st.turn.step : '') !== sig0)) { st.paused.timer = st.timer; st.timer = null; }
}

function ok(extra = {}) { return { ok: true, ...extra }; }
function err(e = 'No se puede hacer') { return { ok: false, error: e }; }

function startGame(st) {
  // cas
  let c = st.caseChoice;
  if (c === 'random') {
    const fresh = CASES.filter((x) => !st.usedCases.includes(x.id));
    c = pick(fresh.length ? fresh : CASES).id;
  }
  st.caseId = c;
  st.usedCases = [...st.usedCases.filter((x) => x !== c), c].slice(-(CASES.length - 1));
  st.games++;
  const len = LENGTHS[st.length] ? st.length : 'rapida';
  st.length = len;
  const L = LENGTHS[len], B = BOARDS[len];
  st.players = shuffle(st.players); // ordre de joc aleatori
  const D0 = seats(st);
  // cartes en joc: a la ràpida, Coco + els de la família que juguen (i, si en falten, altres de la família)
  const order = (list, all) => all.map((x) => x.id).filter((id) => list.includes(id));
  let sus;
  if (L.suspects >= SUSPECTS.length) sus = SUSPECTS.map((x) => x.id);
  else {
    const fam = shuffle([...new Set(st.players.filter((p) => !p.guest && CARD[p.char]?.kind === 'suspect' && p.char !== 'coco').map((p) => p.char))]);
    const n = Math.min(8, Math.max(L.suspects, fam.length + 1));
    sus = ['coco', ...fam.slice(0, n - 1)];
    const others = shuffle(SUSPECTS.map((x) => x.id).filter((id) => !sus.includes(id)));
    while (sus.length < n) sus.push(others.pop());
  }
  const nItems = Math.min(ITEMS.length, L.items + (len === 'rapida' && D0.length >= 8 ? 1 : 0));
  const G = {
    suspects: order(sus, SUSPECTS),
    rooms: order(shuffle(ROOMS.map((x) => x.id)).slice(0, B.rooms.length), ROOMS),
    items: order(shuffle(ITEMS.map((x) => x.id)).slice(0, nItems), ITEMS),
  };
  st.inGame = G;
  st.board = makeBoard(Math.random, len, G.rooms);
  st.dims = { cols: B.cols, rows: B.rows };
  st.passages = B.passages;
  const s = pick(G.suspects), i = pick(G.items), r = pick(G.rooms);
  st.solution = { suspect: s, item: i, room: r };
  const rest = shuffle([...G.suspects, ...G.items, ...G.rooms].filter((x) => x !== s && x !== i && x !== r));
  st.players.forEach((p) => Object.assign(p, { hand: [], pistas: 0, out: false, skip: false, summoned: false, notes: {}, seen: {}, sure: {}, reveal: null, priv: [], shown: [] }));
  const D = seats(st); // detectius (en parelles, un per parella)
  // sortides repartides pel passadís (mai en una estància)
  const free = st.board.filter((x) => x.type !== 'room').map((x) => x.i);
  const off = Math.floor(Math.random() * free.length);
  D.forEach((p, k) => (p.pos = free[(off + Math.floor((k * free.length) / D.length)) % free.length]));
  st.players.forEach((p) => { if (p.partnerOf) p.pos = P(st, p.partnerOf).pos; });
  rest.forEach((x, k) => D[k % D.length].hand.push(x));
  st.npcPos = {};
  st.npcItems = {};
  const npcs = G.suspects.filter((x) => !st.players.find((p) => p.char === x));
  const rooms = shuffle(G.rooms);
  npcs.forEach((n, k) => (st.npcPos[n] = rooms[k % rooms.length]));
  st.firstIdx = 0;
  st.phase = 'intro';
  st.history = [];
  st.log = [];
  st.decks = {};
  st.turnNo = 0;
  st.round = 0;
  st.publicCards = [];
  st.lastMove = null;
  st.banner = null;
  st.banners = [];
  log(st, '¡Empieza la investigación!', 'start');
}

function beginTurn(st, pid) {
  st.turnNo++;
  st.turn = { pid, step: 'start', rolled: false, usedPista: false, pistaN: 0, n: st.turnNo, id: rid() };
  st.timer = null;
}

function nextTurn(st) {
  st.timer = null;
  const D = seats(st);
  const order = seatAfter(st, st.turn.pid);
  order.push(P(st, st.turn.pid));
  let next = null;
  for (const p of order) {
    if (p.out) continue;
    if (p.skip) {
      p.skip = false;
      log(st, `${p.name} ${vb(st, p, 'pierde', 'pierden')} este turno 😴`, 'warn');
      continue;
    }
    next = p;
    break;
  }
  if (!next) next = D.find((p) => !p.out);
  if (!next) { gameOver(st, null); return; }
  // cada ronda (o cada 4 torns, si sou molts) el majordom dona una pista a tothom
  const every = Math.max(3, Math.min(4, D.length));
  if (st.turnNo > 0 && st.turnNo % every === 0) {
    st.round = (st.round || 0) + 1;
    butlerClue(st, 'round');
  }
  beginTurn(st, next.id);
}

// Opcions de moviment: la casella exacta en cada sentit, i també qualsevol estància per on es passi
// (com al Cluedo, per entrar en una habitació no cal treure el número exacte)
function moveOptions(st, pos, v) {
  const n = BS(st), out = [];
  for (const [dir, d] of [['cw', 1], ['ccw', -1]]) {
    for (let k = 1; k <= v; k++) {
      const to = (pos + d * k + n * 8) % n;
      if (to === pos) break;
      const room = roomAt(st, to);
      if ((room || k === v) && !out.some((o) => o.to === to)) out.push({ to, dir, steps: k, room: !!room });
    }
  }
  return out;
}

function moveTo(st, p, to, steps = 0, jump = false) {
  st.lastMove = { pid: p.id, from: p.pos, to, steps, jump, id: rid() };
  p.pos = to;
}

function land(st, me, now) {
  const T = st.turn;
  const sp = st.board[me.pos];
  if (sp.type === 'room') {
    me.summoned = false;
    T.step = 'suggest';
    log(st, `${me.name} ${vb(st, me, 'entra', 'entran')} ${CARD[sp.room].a}`, 'move');
    return;
  }
  T.space = sp.type;
  const others = () => seats(st).filter((p) => p.id !== me.id && p.hand.length);
  switch (sp.type) {
    case 'pista': // taulers antics
    case 'coco': {
      const d = pick(DOGS);
      const got = peekRandom(st, me, 'coco');
      if (!got) me.pistas++;
      banner(st, { kind: 'coco', dog: d.id, emoji: '🐩', title: `¡El olfato de ${d.name}!`, text: got ? `${d.name} ha olfateado una carta y se la chiva en secreto a ${me.name}.` : `${d.name} ${vb(st, me, 'le', 'les')} da 1 pista a ${me.name}.`, pid: me.id });
      log(st, `🐩 Coco ${got ? 'le chiva una carta' : 'le da 1 pista'} a ${me.name}`, 'pista');
      T.step = 'end';
      return;
    }
    case 'lupa':
      if (!others().length) { me.pistas++; T.step = 'end'; return; }
      log(st, `🔍 ${me.name} ${vb(st, me, 'encuentra', 'encuentran')} la lupa`, 'pista');
      T.step = 'lupa';
      return;
    case 'interrogatorio':
      if (!others().length) { me.pistas++; T.step = 'end'; return; }
      T.step = 'interrogate';
      return;
    case 'mayordomo': {
      me.pistas++;
      const cards = butlerClue(st, 'square', me);
      if (!cards) banner(st, { kind: 'butler', emoji: '🎩', cards: [], src: 'square', pid: me.id, title: 'El mayordomo', text: `${me.name} ${vb(st, me, 'gana', 'ganan')} 1 pista.` });
      log(st, `🎩 El mayordomo ${vb(st, me, 'le', 'les')} da 1 pista a ${me.name}`, 'pista');
      T.step = 'end';
      return;
    }
    case 'sospecha':
      T.free = true;
      T.step = 'suggest';
      log(st, `💭 ${me.name} ${vb(st, me, 'puede', 'pueden')} sospechar de cualquier habitación`, 'move');
      return;
    case 'atajo':
      banner(st, { kind: 'passage', emoji: '🗝️', title: '¡Atajo secreto!', text: `${me.name} ${vb(st, me, 'elige', 'eligen')} a qué habitación ir…`, pid: me.id });
      T.step = 'pickRoom';
      return;
    case 'trampa': {
      moveTo(st, me, (me.pos - 3 + BS(st) * 4) % BS(st), -3);
      banner(st, { kind: 'trap', emoji: '🕸️', title: '¡Una trampa!', text: `${me.name} ${vb(st, me, 'retrocede', 'retroceden')} 3 casillas.`, pid: me.id });
      log(st, `🕸️ ${me.name} ${vb(st, me, 'cae', 'caen')} en una trampa y ${vb(st, me, 'retrocede', 'retroceden')} 3 casillas`, 'warn');
      if (roomAt(st, me.pos)) { log(st, `${me.name} ${vb(st, me, 'entra', 'entran')} ${CARD[roomAt(st, me.pos)].a}`, 'move'); T.step = 'suggest'; } else T.step = 'end';
      return;
    }
    case 'telefono':
      T.step = 'telefono';
      return;
    case 'suerte': {
      const G = inGame(st);
      const deck = SUERTE.filter((c) => !c.room || G.rooms.includes(c.room));
      return suerte(st, me, draw(st, 's' + deck.length, deck));
    }
    case 'pregunta': {
      const q = draw(st, 'q', QUESTIONS);
      T.mini = { kind: 'vote', q, answers: {}, endsAt: now + VOTE_MS, done: false, id: rid() };
      T.step = 'mini';
      st.timer = { at: now + VOTE_MS, kind: 'miniEnd' };
      return;
    }
    case 'trivia': {
      const t = draw(st, 't', TRIVIA);
      const opts = shuffle(t.slice(1));
      T.mini = { kind: 'trivia', q: t[0], opts, correct: opts.indexOf(t[1]), answers: {}, times: {}, startAt: now, endsAt: now + TRIVIA_MS, done: false, id: rid() };
      T.step = 'mini';
      st.timer = { at: now + TRIVIA_MS, kind: 'miniEnd' };
      return;
    }
    case 'numero': {
      const n = draw(st, 'n', NUMBERS);
      T.mini = { kind: 'number', q: n[0], answer: n[1], unit: n[2], answers: {}, times: {}, startAt: now, endsAt: now + NUMBER_MS, done: false, id: rid() };
      T.step = 'mini';
      st.timer = { at: now + NUMBER_MS, kind: 'miniEnd' };
      return;
    }
    case 'reflejos': {
      const goAt = now + 4000 + Math.floor(Math.random() * 5000);
      T.mini = { kind: 'reflex', goAt, go: false, early: {}, winner: null, done: false, id: rid() };
      T.step = 'mini';
      st.timer = { at: goAt, kind: 'reflexGo' };
      return;
    }
  }
  T.step = 'end';
}

// Mirar una carta d'un jugador (lupa o pista): de la categoria triada, si pot ser una que no hagi vist
function spy(st, me, targetId, kind, why) {
  const t = P(st, targetId);
  if (!t || t.partnerOf || t.id === me.id || !t.hand.length) return 'Elige a otro jugador';
  const k = ['suspect', 'room', 'item'].includes(kind) ? kind : null;
  const ofKind = k ? t.hand.filter((c) => CARD[c].kind === k) : t.hand;
  const unseen = ofKind.filter((c) => !me.seen[c]);
  const KL = { suspect: 'sospechosos', room: 'lugares', item: 'objetos' };
  const tit = `${me.name} ${vb(st, me, 'espía', 'espían')} a ${t.name}`;
  if (k && !ofKind.length) { // no en té cap d'aquest tipus: també és una pista!
    me.reveal = { id: rid(), card: null, from: t.id, why: 'nokind', kind: k };
    me.priv.push({ id: rid(), card: null, from: t.id, why: 'nokind', kind: k, ts: Date.now() });
  } else if (k && !unseen.length) return `Ya has visto todas sus cartas de ${KL[k]}`;
  else reveal(st, me.id, t.id, pick(unseen.length ? unseen : ofKind), why);
  log(st, `🔍 ${me.name} ${vb(st, me, 'espía', 'espían')} a ${t.name}${k ? ` (${KL[k]})` : ''}`, 'pista');
  banner(st, { kind: 'spy', emoji: '🔍', title: tit, text: `${vb(st, me, 'Ha', 'Han')} mirado en secreto ${k ? `sus cartas de ${KL[k]}` : 'una de sus cartas'}…`, by: me.id, who: t.id });
  return true;
}
// Coco / suerte: una carta a l'atzar d'un altre jugador
function peekRandom(st, me, why) {
  const others = seats(st).filter((p) => p.id !== me.id && p.hand.some((c) => !me.seen[c]));
  if (!others.length) return false;
  const t = pick(others);
  reveal(st, me.id, t.id, randomCardFor(st, me.id, t.id), why);
  return true;
}
// Interrogatori: la carta que s'ensenya sola si no tria (una que no hagi vist, si pot ser)
function autoShow(st) {
  const A = st.turn.ask, w = P(st, A.who), by = P(st, A.by);
  const unseen = w.hand.filter((c) => !by.seen[c]);
  return pick(unseen.length ? unseen : w.hand);
}
function finishAsk(st, card) {
  const T = st.turn, A = T.ask;
  st.timer = null;
  const w = P(st, A.who), by = P(st, A.by);
  if (card && w && by) {
    reveal(st, by.id, w.id, card, 'interrogatorio');
    w.shown = w.shown || []; w.shown.push({ card, to: by.id, ts: Date.now() });
    log(st, `🕯️ ${w.name} ${vb(st, by, 'le', 'les')} ${vb(st, w, 'enseña', 'enseñan')} una carta a ${by.name} 🤫`, 'show');
    banner(st, { kind: 'shown', title: `${w.name} ${vb(st, by, 'le', 'les')} ${vb(st, w, 'enseña', 'enseñan')} una carta a ${by.name}`, text: `Solo ${vb(st, by, 'la ve', 'la ven')} en su móvil… 🤫`, by: by.id, who: w.id });
  }
  T.ask = { ...A, done: true };
  T.step = 'end';
}
// El majordom: descarta davant de tothom una carta (o dues) que NO és al sobre
function butlerClue(st, src, me = null) {
  const G = inGame(st), sol = st.solution;
  if (!sol) return null;
  st.publicCards = st.publicCards || [];
  const pub = new Set(st.publicCards.map((x) => x.card));
  const min = src === 'round' && st.length === 'completa' ? 3 : 2; // sempre en queden uns quants: el majordom no resol el cas
  const opts = [['suspect', G.suspects, sol.suspect], ['room', G.rooms, sol.room], ['item', G.items, sol.item]]
    .map(([k, list, s]) => ({ k, left: list.filter((c) => !pub.has(c)), pool: list.filter((c) => c !== s && !pub.has(c)) }))
    .filter((o) => o.left.length > min && o.pool.length);
  if (!opts.length) return null;
  const mx = Math.max(...opts.map((o) => o.left.length));
  const o = pick(opts.filter((x) => x.left.length === mx));
  const two = src === 'round' && st.round % 3 === 0 && o.left.length - 2 >= min && o.pool.length >= 2;
  const cards = shuffle(o.pool).slice(0, two ? 2 : 1);
  for (const c of cards) st.publicCards.push({ card: c, src, n: st.turnNo, round: st.round || 0 });
  const txt = cards.map((c) => (o.k === 'suspect' ? CARD[c].art : o.k === 'room' ? CARD[c].a : CARD[c].amb)).join(o.k === 'suspect' ? ' ni ' : ' ni ');
  const what = o.k === 'suspect' ? `No ha sido ${txt}` : o.k === 'room' ? `No ocurrió ${txt}` : `No se hizo ${txt}`;
  log(st, `🎩 El mayordomo${src === 'round' ? ` (pista nº ${st.round})` : ''}: «${what}»`, 'butler');
  banner(st, { kind: 'butler', emoji: '🎩', cards, ck: o.k, src, round: st.round || 0, pid: me?.id, title: src === 'round' ? `Pista del mayordomo nº ${st.round}` : 'Pista del mayordomo para todos', text: what });
  return cards;
}

function suerte(st, me, card) {
  const T = st.turn;
  T.suerte = { ...card, uid: rid() };
  banner(st, { kind: 'suerte', emoji: card.emoji, dog: card.dog || (DOGS.some((d) => d.id === card.id) ? card.id : undefined), dog2: card.dog2, scene: card.scene, title: 'Carta de la suerte', text: card.text, pid: me.id });
  log(st, `${me.name}: ${card.text}`, 'suerte');
  T.step = 'end';
  const rp = RP(st);
  switch (card.fx) {
    case 'pista': me.pistas += card.n; break;
    case 'allPista': seats(st).forEach((p) => p.pistas++); break;
    case 'losePista': me.pistas = Math.max(0, me.pistas - 1); break;
    case 'skip': me.skip = true; break;
    case 'back':
    case 'forward': {
      const d = card.fx === 'back' ? -card.n : card.n;
      moveTo(st, me, (me.pos + d + BS(st) * 4) % BS(st), d);
      if (roomAt(st, me.pos)) T.step = 'suggest';
      break;
    }
    case 'gotoRoom':
      if (rp[card.room] === undefined) { me.pistas++; break; }
      moveTo(st, me, rp[card.room], 0, true);
      T.step = 'suggest';
      break;
    case 'anyRoom': T.step = 'pickRoom'; break;
    case 'allToRoom':
      if (rp[card.room] === undefined) { seats(st).forEach((p) => p.pistas++); break; }
      seats(st).forEach((p) => {
        if (p.pos !== rp[card.room]) p.pos = rp[card.room];
        if (p.id !== me.id) p.summoned = true;
      });
      st.players.forEach((p) => { if (p.partnerOf && P(st, p.partnerOf)) p.pos = P(st, p.partnerOf).pos; });
      st.lastMove = { all: true, id: rid() };
      T.step = 'suggest';
      break;
    case 'rollAgain': T.rolled = false; T.step = 'start'; break;
    case 'swap': T.step = seats(st).length > 1 ? 'pickPlayer' : 'end'; break;
    case 'peekRandom': if (!peekRandom(st, me, 'imac')) me.pistas++; break;
    case 'peekLeft': {
      const t = seatAfter(st, me.id).find((p) => p.hand.length);
      if (t) reveal(st, me.id, t.id, randomCardFor(st, me.id, t.id), 'xafarderia');
      break;
    }
    case 'butler': if (!butlerClue(st, 'suerte', me)) me.pistas++; break;
  }
}

function doSuggest(st, me, suspect, item, room, now = Date.now()) {
  const T = st.turn;
  const rp = RP(st);
  let sp = st.players.find((p) => p.char === suspect);
  if (sp && sp.partnerOf) sp = P(st, sp.partnerOf); // el sospitós juga en parella: es mou la parella
  if (sp) {
    if (sp.id !== me.id && sp.pos !== rp[room]) {
      moveTo(st, sp, rp[room], 0, true);
      sp.summoned = true;
    }
  } else st.npcPos[suspect] = room;
  st.npcItems[item] = room;

  const sug = { suspect, item, room };
  const passed = [];
  log(st, `${me.name} ${vb(st, me, 'sospecha', 'sospechan')}: ${art(suspect)}, ${CARD[room].a}, ${CARD[item].amb}`, 'sug');
  for (const p of seatAfter(st, me.id)) {
    const matches = p.hand.filter((c) => c === suspect || c === item || c === room);
    if (matches.length) {
      T.refute = { by: me.id, sug, who: p.id, matches, passed, id: rid() };
      T.step = 'refute';
      // si qui ha d'ensenyar la carta no hi és, s'escull sola de seguida
      st.timer = { at: now + (!seatOn(st, p) ? 4000 : REFUTE_MS), kind: 'refuteAuto' };
      banner(st, { kind: 'sug', title: `${me.name} ${vb(st, me, 'sospecha', 'sospechan')}…`, sug, by: me.id });
      return;
    }
    passed.push(p.id);
  }
  T.refute = { by: me.id, sug, who: null, matches: [], passed, id: rid() };
  banner(st, { kind: 'sug', title: `${me.name} ${vb(st, me, 'sospecha', 'sospechan')}…`, sug, by: me.id });
  finishRefute(st, null);
}

function finishRefute(st, card) {
  const T = st.turn;
  const R = T.refute;
  st.timer = null;
  st.history.push({ id: rid(), n: st.turnNo, by: R.by, ...R.sug, shownBy: card ? R.who : null, passed: R.passed });
  if (card) {
    reveal(st, R.by, R.who, card, 'refute');
    const w = P(st, R.who);
    if (w) { w.shown = w.shown || []; w.shown.push({ card, to: R.by, ts: Date.now() }); }
    log(st, `${nameOf(st, R.who)} ${vb(st, P(st, R.by), 'le', 'les')} ${vb(st, w, 'enseña', 'enseñan')} una carta a ${nameOf(st, R.by)} 🤫`, 'show');
    banner(st, { kind: 'shown', title: `${nameOf(st, R.who)} ${vb(st, P(st, R.by), 'le', 'les')} ${vb(st, w, 'enseña', 'enseñan')} una carta a ${nameOf(st, R.by)}`, text: `Solo ${vb(st, P(st, R.by), 'la ve', 'la ven')} en su móvil… 🤫`, by: R.by, who: R.who });
  } else {
    log(st, '¡Nadie ha podido enseñar ninguna carta! 😱', 'warn');
    banner(st, { kind: 'none', emoji: '😱', title: '¡Nadie tiene ninguna carta!', text: 'Ningún jugador ha podido desmentir la sospecha…', sug: R.sug, by: R.by });
  }
  T.refute = { ...R, done: true, shown: !!card };
  T.step = 'end';
}

function doAccuse(st, me, s, i, r) {
  const sol = st.solution;
  const right = s === sol.suspect && i === sol.item && r === sol.room;
  const acc = { suspect: s, item: i, room: r };
  if (right) {
    log(st, `🏆 ¡${me.name} ${vb(st, me, 'ha', 'han')} resuelto el misterio!`, 'win');
    banner(st, { kind: 'win', title: `¡${me.name} ${vb(st, me, 'ha', 'han')} resuelto el misterio!`, acc, by: me.id });
    gameOver(st, me.id);
    return;
  }
  me.out = true;
  me.reveal = { id: rid(), solution: sol, why: 'wrong' };
  log(st, `❌ ${me.name} ${vb(st, me, 'acusa', 'acusan')} a ${art(s)}, ${CARD[r].a}, ${CARD[i].amb}… ¡y ${vb(st, me, 'se equivoca', 'se equivocan')}!`, 'fail');
  banner(st, { kind: 'fail', title: `¡${me.name} ${vb(st, me, 'se ha', 'se han')} equivocado!`, acc, by: me.id, text: vb(st, me, 'Ya no puede acusar, pero sigue enseñando cartas.', 'Ya no pueden acusar, pero siguen enseñando cartas.') });
  if (!seats(st).some((p) => !p.out)) { gameOver(st, null); return; }
  nextTurn(st);
}

function gameOver(st, winner) {
  st.phase = 'over';
  st.winner = winner;
  st.timer = null;
  if (st.turn) st.turn.step = 'over';
}

// ---------- minijocs ----------
function miniInput(st, me, msg, now) {
  const T = st.turn;
  if (!me || !T || T.step !== 'mini' || !T.mini || T.mini.done) return err();
  const M = T.mini;
  if (msg.a === 'vote' && M.kind === 'vote') {
    if (!validVote(st, msg.v)) return err();
    M.answers[me.id] = msg.v;
  } else if (msg.a === 'trivia' && M.kind === 'trivia') {
    if (M.answers[me.id] !== undefined) return err('Ya has respondido');
    const i = Number(msg.i);
    if (!(i >= 0 && i < M.opts.length)) return err();
    M.answers[me.id] = i;
    M.times[me.id] = now - M.startAt;
  } else if (msg.a === 'number' && M.kind === 'number') {
    if (M.answers[me.id] !== undefined) return err('Ya has respondido');
    const v = Number(msg.v);
    if (!Number.isFinite(v)) return err('Escribe un número');
    M.answers[me.id] = v;
    M.times[me.id] = now - M.startAt;
  } else if (msg.a === 'tap' && M.kind === 'reflex') {
    if (M.winner || M.early[me.id]) return ok();
    if (!M.go || now < M.goAt) {
      M.early[me.id] = true;
      if (seats(st).filter((p) => seatOn(st, p)).every((p) => M.early[p.id])) endMini(st, now);
      return ok();
    }
    M.winner = me.id;
    M.time = now - M.goAt;
    endMini(st, now);
    return ok();
  } else return err();
  if (seats(st).filter((p) => seatOn(st, p)).every((p) => M.answers[p.id] !== undefined)) endMini(st, now);
  return ok();
}

export function onTimer(st, now = Date.now()) {
  const r = onTimerInner(st, now);
  if (r) syncEndTimer(st, now);
  return r;
}
function onTimerInner(st, now) {
  if (st.paused) return false;
  const t = st.timer;
  // (bingo de vídeos: si la tele diu que el vídeo està encallat, la revelació s'espera fins que torni a sonar, com a molt BCLOCK_MAX)
  if (t && t.kind === 'bingoReveal' && now >= t.at - 50 && st.bingo?.cur?.stallAt && (st.bingo.cur.shift || 0) + (now - st.bingo.cur.stallAt) < BCLOCK_MAX) { st.timer = { at: now + 1000, kind: 'bingoReveal' }; return false; } // (sense avisar ningú: només es torna a mirar d'aquí a 1 s)
  if (t && t.kind === 'bingoReveal' && now >= t.at - 50) { st.bingo.cur.revealed = true; st.timer = { at: st.bingo.cur.nextAt, kind: 'bingoNext' }; return true; } // res es marca sol: cadascú ha de tocar el seu cartró
  if (t && t.kind === 'bingoNext' && now >= t.at - 50) { bingoNext(st, now); return true; }
  if (t && t.kind === 'quiz' && now >= t.at - 50) { quizStep(st, now); return true; }
  if (t && t.kind === 'party' && now >= t.at - 50) { st.timer = null; return partyTimer(st, now) || true; }
  if (!t || now < t.at - 50) return false;
  st.timer = null;
  const T = st.turn;
  if (t.kind === 'miniEnd' && T && T.step === 'mini') endMini(st, now);
  else if (t.kind === 'reflexGo' && T && T.step === 'mini' && T.mini.kind === 'reflex') {
    T.mini.go = true;
    T.mini.goAt = now;
    st.timer = { at: now + 10000, kind: 'miniEnd' };
  } else if (t.kind === 'refuteAuto' && T && T.step === 'refute') {
    log(st, `${nameOf(st, T.refute.who)} tardaba demasiado: se enseña una carta al azar`, 'warn');
    finishRefute(st, pick(T.refute.matches));
  } else if (t.kind === 'askAuto' && T && T.step === 'ask') {
    log(st, `${nameOf(st, T.ask.who)} tardaba demasiado: se enseña una carta al azar`, 'warn');
    finishAsk(st, autoShow(st));
  } else if (t.kind === 'endAuto' && T && T.step === 'end') {
    nextTurn(st);
  } else return false;
  return true;
}

function endMini(st, now) {
  const T = st.turn;
  const M = T.mini;
  const me = curP(st);
  if (M.done) return;
  M.done = true;
  st.timer = null;
  const give = (id, n) => { const p = P(st, id); if (p) { p.pistas += n; M.gains[id] = (M.gains[id] || 0) + n; } };
  M.gains = {};
  if (M.kind === 'vote') {
    const counts = {};
    Object.values(M.answers).forEach((v) => (counts[v] = (counts[v] || 0) + 1));
    const max = Math.max(0, ...Object.values(counts));
    M.counts = counts;
    M.top = Object.keys(counts).filter((k) => counts[k] === max && max > 0);
    // tothom qui ha votat el mateix que la majoria guanya 1 pista
    M.agree = Object.keys(M.answers).filter((id) => M.top.includes(M.answers[id]));
    M.agree.forEach((id) => give(id, 1));
    M.prize = M.agree.includes(me.id);
    log(st, `Votación: “${M.q}” → ${M.top.map((c) => voteName(st, c)).join(', ') || 'nadie'}${M.agree.length ? ` (${M.agree.map((id) => nameOf(st, id)).join(', ')}: +1 pista)` : ''}`, 'mini');
  } else if (M.kind === 'trivia') {
    const right = Object.keys(M.answers).filter((id) => M.answers[id] === M.correct).sort((a, b) => M.times[a] - M.times[b]);
    M.winner = right[0] || null;
    M.right = right;
    right.forEach((id, k) => give(id, k === 0 ? 2 : 1));
    log(st, `Trivial: ${M.winner ? `¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'acierta', 'aciertan')} antes que nadie y ${vb(st, P(st, M.winner), 'gana', 'ganan')} 2 pistas!${right.length > 1 ? ` (${right.slice(1).map((id) => nameOf(st, id)).join(', ')}: +1)` : ''}` : 'nadie lo ha acertado'}`, 'mini');
  } else if (M.kind === 'number') {
    const ids = Object.keys(M.answers);
    ids.sort((a, b) => Math.abs(M.answers[a] - M.answer) - Math.abs(M.answers[b] - M.answer) || M.times[a] - M.times[b]);
    M.ranking = ids.map((id) => ({ id, v: M.answers[id], d: Math.abs(M.answers[id] - M.answer) }));
    M.winner = ids[0] || null;
    if (M.winner) give(M.winner, 2);
    if (ids.length >= 3) give(ids[1], 1);
    log(st, `Más cerca: la respuesta era ${M.answer}${M.unit ? ' ' + M.unit : ''}. ${M.winner ? `¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'es quien más se ha acercado y gana', 'son quienes más se han acercado y ganan')} 2 pistas!` : ''}`, 'mini');
  } else if (M.kind === 'reflex') {
    if (M.winner) {
      give(M.winner, 2);
      log(st, `⚡ ¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'pulsa', 'pulsan')} antes que nadie (${M.time} ms) y ${vb(st, P(st, M.winner), 'gana', 'ganan')} 2 pistas!`, 'mini');
    } else log(st, '⚡ Nadie ha ganado los reflejos', 'mini');
  }
  T.step = 'end';
}

// ---------- BINGO MUSICAL ----------
// cartró musical 4x3: línia = fila sencera (4) o columna sencera (3)
const LINES = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [0, 4, 8], [1, 5, 9], [2, 6, 10], [3, 7, 11]];
// cartró de bingo de 90 boles: 3 files x 9 columnes, 5 números per fila (columna c: desenes)
function ticket() {
  const cells = Array(27).fill(null);
  for (let r = 0; r < 3; r++) for (const c of shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5)) cells[r * 9 + c] = -1;
  for (let c = 0; c < 9; c++) {
    const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
    const rows = [0, 1, 2].filter((r) => cells[r * 9 + c] === -1);
    const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, rows.length).sort((a, b) => a - b);
    rows.forEach((r, k) => (cells[r * 9 + c] = pool[k]));
  }
  return cells;
}
// Rotació LRU dels bingos de vídeos/pel·lícules: memòria ordenada de la més antiga a la més recent (tele + sala).
// Cada partida agafa les n que fa més temps que no surten (primer les que no han sortit mai, a l'atzar entre empats).
// Una peli/cançó només passa al final de la memòria quan sona de veritat (bingoNext), no quan entra a la partida.
function lruPick(ids, client, server, n) {
  const ok = new Set(ids), srv = (server || []).map(String).filter((id) => ok.has(id)), inSrv = new Set(srv);
  const mem = [...new Set([...(Array.isArray(client) ? client : []).map(String).filter((id) => ok.has(id) && !inSrv.has(id)), ...srv])];
  const rank = new Map(mem.map((id, i) => [id, i + 1]));
  return { mem, pick: shuffle([...ids]).sort((a, b) => (rank.get(a) || 0) - (rank.get(b) || 0)).slice(0, n) };
}
function startBingo(st, now, num = false, video = false, pelisSeen = null, vidSeen = []) {
  const pelis = Array.isArray(pelisSeen);
  let ids = num ? Array.from({ length: 90 }, (_, i) => i + 1) : (pelis ? MOVIES : video ? VIDEOS : SONGS).map((x) => x.id);
  if (pelis) { const r = lruPick(ids, pelisSeen, st.pelUsed, MOVIE_ROUND); st.pelUsed = r.mem; ids = r.pick; }
  else if (video) { const r = lruPick(ids, vidSeen, st.vidUsed, VIDEO_ROUND); st.vidUsed = r.mem; ids = r.pick; }
  st.phase = 'bingo'; st.games = (st.games || 0) + 1;
  st.bingo = { num, video, pelis, introMs: pelis ? MOVIE_INTRO_MS : video ? VIDEO_INTRO_MS : 0, songMs: pelis ? MOVIE_CLIP_MS : video ? VIDEO_SONG_MS : BINGO_SONG_MS, revealMs: pelis ? MOVIE_REVEAL_MS : video ? VIDEO_REVEAL_MS : BINGO_REVEAL_MS, speed: 7000, order: shuffle([...ids]), idx: -1, played: [], cur: null, cards: {}, marks: {}, lock: {}, line: null, winner: null, startAt: now + 9000 };
  for (const p of seats(st)) {
    st.bingo.cards[p.id] = num ? ticket() : shuffle([...ids]).slice(0, 12);
    st.bingo.marks[p.id] = Array(num ? 27 : 12).fill(false);
  }
  st.log = []; log(st, num ? '🔢 ¡Empieza el bingo de números!' : pelis ? '🍿 ¡Empieza el bingo de películas!' : video ? '🎬 ¡Empieza el bingo de videoclips!' : '🎵 ¡Empieza el bingo!', 'info');
  st.timer = { at: now + 9000, kind: 'bingoNext' }; // temps per llegir les instruccions
}
function bingoNext(st, now) {
  const B = st.bingo;
  if (B.cur && !B.cur.revealed) B.cur.revealed = true;
  B.idx++;
  if (B.idx >= B.order.length) { // s'han acabat les cançons: guanya qui té més caselles
    const best = seats(st).filter((p) => B.marks[p.id]).sort((a, b) => B.marks[b.id].filter(Boolean).length - B.marks[a.id].filter(Boolean).length)[0];
    B.winner = best && B.marks[best.id].some(Boolean) ? best.id : null; B.byMarks = true; // si ningú no ha marcat res, no guanya ningú
    st.phase = 'bingoOver'; st.timer = null;
    banner(st, { kind: 'bingo', pid: B.winner }); return;
  }
  const id = B.order[B.idx];
  B.played.push(id);
  if (B.pelis) st.pelUsed = [...(st.pelUsed || []).filter((x) => x !== id), id]; else if (B.video) st.vidUsed = [...(st.vidUsed || []).filter((x) => x !== id), id]; // memòria LRU
  if (B.num) { B.cur = { id, n: B.idx + 1, startAt: now, nextAt: now + B.speed, revealed: true, rep: 0 }; st.timer = { at: B.cur.nextAt, kind: 'bingoNext' }; return; }
  const sm = B.songMs || BINGO_SONG_MS, rm = B.revealMs || BINGO_REVEAL_MS;
  const im = B.introMs || 0;
  const party = !!B.video && !B.pelis && (B.idx + 1) % 5 === 0; // moment de ball: el videoclip s'allarga
  B.cur = { id, n: B.idx + 1, party, startAt: now, musicAt: now + im, revealAt: now + im + sm, nextAt: now + im + sm + rm + (party ? 25000 : 0), revealed: false, rep: 0 };
  st.timer = { at: B.cur.revealAt, kind: 'bingoReveal' };
}
function bingoMark(st, me, i, now) {
  const B = st.bingo, card = B.cards[me.id], marks = B.marks[me.id];
  if (!card || i < 0 || i >= card.length || card[i] === null) return err();
  if (marks[i]) return ok({ silentFor: membersOf(st, me).map((p) => p.id) });
  if ((B.lock[me.id] || 0) > now) return err('Espera unos segundos… 🙈');
  if (!B.played.includes(card[i])) { B.lock[me.id] = now + 5000; log(st, `🙈 ${me.name} ha marcado una canción que aún no ha sonado`, 'warn'); return ok(); }
  marks[i] = true;
  return checkBingo(st, [me]);
}
function checkBingo(st, who) {
  const B = st.bingo;
  const lineOf = (p) => { const card = B.cards[p.id], marks = B.marks[p.id]; const lines = B.num ? [0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => r * 9 + c).filter((k) => card[k] !== null)) : LINES; return lines.some((L) => L.every((k) => marks[k])); };
  const fullOf = (p) => B.cards[p.id].every((c, k) => c === null || B.marks[p.id][k]);
  if (!B.line) { const l = who.filter(lineOf); if (l.length) { B.line = l[0].id; B.lines = l.map((p) => p.id); log(st, `🎉 ¡LÍNEA para ${l.map((p) => p.name).join(' y ')}!`, 'mini'); banner(st, { kind: 'bline', pid: l[0].id, pids: B.lines }); } }
  const w = who.filter(fullOf);
  if (w.length) { B.winner = w[0].id; B.winners = w.map((p) => p.id); st.phase = 'bingoOver'; st.timer = null; log(st, `🏆 ¡BINGO! ${w.map((p) => p.name).join(' y ')}`, 'mini'); banner(st, { kind: 'bingo', pid: w[0].id }); }
  return ok();
}

// ---------- TRIVIAL FAMILIAR ----------
const Q_MS = 20000, Q_SHOW_MS = 8000;
// identificador curt i estable d'una pregunta (per recordar les que ja han sortit)
export const qid = (q) => { let h = 5381; for (let i = 0; i < q.length; i++) h = ((h * 33) ^ q.charCodeAt(i)) >>> 0; return h.toString(36); };
// tria n elements que no hagin sortit; si no n'hi ha prou, s'obliden els d'aquell grup i es torna a començar
function fresh(list, key, n, seen) {
  const pool = list.filter((x) => !seen.has(qid(key(x))));
  if (pool.length >= n) return shuffle([...pool]).slice(0, n);
  // no n'hi ha prou: les que queden + les que fa més temps que van sortir; el grup torna a començar
  const order = [...seen];
  const age = (x) => order.indexOf(qid(key(x)));
  const rest = shuffle(list.filter((x) => seen.has(qid(key(x))))).sort((a, b) => age(a) - age(b));
  for (const x of list) seen.delete(qid(key(x)));
  return shuffle([...pool, ...rest.slice(0, n - pool.length)]);
}
function startQuiz(st, now, seenIn = []) {
  // memòria: el que recorda la tele (localStorage) + el que ha sortit en aquesta sala
  const seen = new Set([...(Array.isArray(seenIn) ? seenIn.slice(0, 600).map(String) : []), ...(st.quizSeen || [])]);
  const pick3 = fresh(TRIVIA, (t) => t[0], 3, seen);              // 3 preguntes de la família
  const pick9 = fresh(TRIVIA_GEN, (t) => t[0], 9, seen);          // 9 de cultura general
  const triv = shuffle([...pick3, ...pick9]).map((t) => { const opts = shuffle(t.slice(1)); return { kind: 'trivia', q: t[0], opts, correct: opts.indexOf(t[1]), answer: t[1] }; });
  const votes = fresh(QUESTIONS, (q) => q, 3, seen).map((q) => ({ kind: 'vote', q }));
  for (const q of [...triv, ...votes]) seen.add(qid(q.q));
  st.quizSeen = [...seen].slice(-600);
  const qs = [...triv];
  votes.forEach((v, k) => qs.splice(3 + k * 4, 0, v)); // una votació cada 4 preguntes
  st.phase = 'quiz'; st.games = (st.games || 0) + 1; st.log = [];
  st.quiz = { qs, idx: -1, cur: null, scores: Object.fromEntries(seats(st).map((p) => [p.id, 0])), startAt: now + 9000 };
  st.timer = { at: now + 9000, kind: 'quiz' };
}
function quizStep(st, now) {
  const Z = st.quiz;
  if (Z.cur && Z.cur.state === 'ask') return quizReveal(st, now);
  Z.idx++;
  if (Z.idx >= Z.qs.length) {
    st.phase = 'quizOver'; st.timer = null; Z.cur = null;
    const rank = seats(st).sort((a, b) => (Z.scores[b.id] || 0) - (Z.scores[a.id] || 0));
    const top = Z.scores[rank[0]?.id] || 0; // empat: guanyen tots els que tenen més punts (si ningú no n'ha fet, ningú)
    Z.winners = top > 0 ? rank.filter((p) => (Z.scores[p.id] || 0) === top).map((p) => p.id) : [];
    Z.winner = Z.winners[0] || null; banner(st, { kind: 'quizWin', pid: Z.winner }); return;
  }
  Z.cur = { n: Z.idx + 1, state: 'ask', startAt: now, endsAt: now + Q_MS, answers: {}, times: {} };
  st.timer = { at: Z.cur.endsAt, kind: 'quiz' };
}
function quizReveal(st, now) {
  const Z = st.quiz, c = Z.cur, q = Z.qs[Z.idx];
  c.state = 'show'; c.gain = {};
  if (q.kind === 'trivia') {
    for (const [pid, v] of Object.entries(c.answers)) if (v === q.correct) c.gain[pid] = 100 + Math.round(50 * Math.max(0, 1 - c.times[pid] / Q_MS));
  } else {
    const counts = {};
    for (const v of Object.values(c.answers)) counts[v] = (counts[v] || 0) + 1;
    const max = Math.max(0, ...Object.values(counts));
    c.counts = counts; c.top = Object.keys(counts).filter((k) => counts[k] === max && max > 0);
    for (const [pid, v] of Object.entries(c.answers)) if (c.top.includes(v)) c.gain[pid] = 50;
  }
  for (const [pid, g] of Object.entries(c.gain)) Z.scores[pid] = (Z.scores[pid] || 0) + g;
  st.timer = { at: now + Q_SHOW_MS, kind: 'quiz' };
}
function quizAnswer(st, me, v, now) {
  const Z = st.quiz, c = Z.cur, q = c && Z.qs[Z.idx];
  if (!c || c.state !== 'ask') return err('Ahora no se puede responder');
  if (c.answers[me.id] !== undefined) return err('Ya has respondido');
  if (q.kind === 'trivia') { if (!Number.isInteger(v) || v < 0 || v >= q.opts.length) return err(); }
  else if (!validVote(st, v)) return err();
  c.answers[me.id] = v; c.times[me.id] = now - c.startAt;
  if (seats(st).filter((p) => seatOn(st, p)).every((p) => c.answers[p.id] !== undefined)) quizReveal(st, now);
  return ok();
}
function quizPublic(st) {
  const Z = st.quiz; if (!Z) return null;
  const c = Z.cur, q = c ? Z.qs[Z.idx] : null;
  let cur = null;
  if (c && q) {
    cur = { n: c.n, state: c.state, startAt: c.startAt, endsAt: c.endsAt, kind: q.kind, q: q.q, opts: q.opts || null, answered: Object.keys(c.answers) };
    if (c.state === 'show') Object.assign(cur, { correct: q.correct, answer: q.answer, answers: c.answers, gain: c.gain, counts: c.counts, top: c.top });
  }
  return { total: Z.qs.length, idx: Z.idx, cur, scores: Z.scores, startAt: Z.startAt, winner: Z.winner || null, winners: Z.winners || (Z.winner ? [Z.winner] : []), seen: st.quizSeen || [] };
}

// ---------- vistes ----------
function bingoPublic(st) {
  const B = st.bingo; if (!B) return null;
  const cur = B.cur ? { ...B.cur, id: B.cur.revealed ? B.cur.id : null, audio: B.cur.id } : null;
  return { video: !!B.video, pelis: !!B.pelis, next: (B.video || B.pelis) && !B.num ? B.order[B.idx + 1] ?? null : undefined, pelUsed: B.pelis ? st.pelUsed || [] : undefined, vidUsed: B.video && !B.pelis ? st.vidUsed || [] : undefined, songMs: B.songMs || BINGO_SONG_MS, winners: B.winners || (B.winner ? [B.winner] : []), lines: B.lines || (B.line ? [B.line] : []), num: !!B.num, speed: B.speed, idx: B.idx, total: B.order.length, played: B.played.filter((id) => !B.cur || id !== B.cur.id || B.cur.revealed), cur, line: B.line, winner: B.winner, byMarks: !!B.byMarks, startAt: B.startAt,
    counts: Object.fromEntries(Object.entries(B.marks).map(([k, v]) => [k, v.map((x) => (x ? 1 : 0))])) };
}
export function publicView(st) {
  const T = st.turn;
  let turn = null;
  if (T) {
    turn = { ...T };
    if (T.refute) turn.refute = { ...T.refute, matches: undefined };
    if (T.mini) {
      const M = T.mini;
      turn.mini = { ...M };
      if (M.kind === 'reflex' && !M.go) delete turn.mini.goAt;
      if (!M.done) {
        turn.mini.answered = Object.keys(M.answers || {});
        delete turn.mini.answers;
        delete turn.mini.correct;
        delete turn.mini.answer;
        delete turn.mini.times;
      }
    }
  }
  return {
    code: st.code, phase: st.phase, seq: st.seq, board: st.board, allowed: st.allowed, paused: !!st.paused, mode: st.mode || 'misteri', teamMode: st.teamMode || 'solo', bingo: bingoPublic(st), quiz: quizPublic(st), party: partyPublic(st),
    caseChoice: st.caseChoice, caseId: st.caseId, games: st.games, pairs: st.teamMode === 'parelles' ? st.pairs || [] : null, groups: st.mode === 'conquista' ? st.groups || [] : null, groupN: st.groupN || 'auto',
    gone: st.gone || [], length: st.length || 'completa', dims: st.dims || { cols: 13, rows: 11 }, passages: passagesOf(st), inGame: inGame(st), publicCards: st.publicCards || [], round: st.round || 0,
    players: st.players.map((p) => {
      const o = {
        id: p.id, char: p.char, guest: !!p.guest, color: p.color, name: p.name, pos: p.pos, pistas: p.pistas, out: p.out, skip: p.skip,
        summoned: p.summoned, handCount: p.hand.length, connected: !!p.connected, photoV: p.photoV,
      };
      if (p.partnerOf) o.partnerOf = p.partnerOf;
      if (p.ownName) o.ownName = p.ownName;
      const mates = p.partnerOf ? [] : st.players.filter((x) => x.partnerOf === p.id);
      if (mates.length) { o.mates = mates.map((x) => ({ id: x.id, char: x.char, guest: !!x.guest, color: x.color, name: x.name })); o.seatOn = seatOn(st, p); o.ownColor = p.color; }
      return o;
    }),
    turn, history: st.history, log: st.log.slice(-40), banners: st.banners || [], npcPos: st.npcPos,
    npcItems: st.npcItems || {}, lastMove: st.lastMove || null,
    winner: st.winner, solution: st.phase === 'over' ? st.solution : null, now: Date.now(),
  };
}

export function playerView(st, pid) {
  const v = publicView(st);
  const self = P(st, pid);
  const p = self && self.partnerOf ? P(st, self.partnerOf) || self : self; // en parella: les dades del seient
  if (p) {
    if (st.quiz?.cur && st.quiz.cur.answers[p.id] !== undefined) v.myQuiz = st.quiz.cur.answers[p.id];
    if (st.party) v.myParty = partyPrivate(st, self.id);
    if (st.bingo && st.bingo.cards[p.id]) v.myBingo = { card: st.bingo.cards[p.id], marks: st.bingo.marks[p.id], lock: st.bingo.lock[p.id] || 0 };
    v.me = { id: self.id, seat: p.id, hand: p.hand, notes: p.notes, seen: p.seen, sure: p.sure || {}, reveal: p.reveal, priv: p.priv.slice(-40), shown: (p.shown || []).slice(-30) };
    const T = st.turn;
    if (T && T.step === 'refute' && T.refute.who === p.id) v.turn.refute.matches = T.refute.matches;
    if (T && T.mini && !T.mini.done && T.mini.answers) v.me.miniAnswer = T.mini.answers[p.id];
  } else v.me = null;
  return v;
}
