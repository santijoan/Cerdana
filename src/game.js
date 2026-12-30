import { VIDEOS, VIDEO_INTRO_MS, VIDEO_SONG_MS, VIDEO_REVEAL_MS, VIDEO_ROUND } from '../public/shared/videos.js';
import { SONGS, BINGO_SONG_MS, BINGO_REVEAL_MS } from '../public/shared/songs.js';
import { MOVIES, MOVIE_INTRO_MS, MOVIE_CLIP_MS, MOVIE_REVEAL_MS, MOVIE_ROUND } from '../public/shared/movies.js';
import { TRIVIA_GEN } from '../public/shared/trivia-extra.js';
import { isParty, startParty, partyAct, partyTvAct, partyTimer, shiftParty, partyPublic, partyPrivate, syncPairs, finalGroups, swapPair, joinNames } from './party.js';
// Lògica del joc (pura, sense dependències de Cloudflare)
import {
  SUSPECTS, ITEMS, ROOMS, CARD, BOARD_SIZE, PASSAGE_POS, START_POS, DEFAULT_ALLOWED, CASES, PLAYABLE,
  QUESTIONS, TRIVIA, NUMBERS, SUERTE, DOGS, makeBoard, roomPos,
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
const REFUTE_MS = 120000;

export function newState(code) {
  return {
    code, phase: 'lobby', seq: 0, players: [], log: [], history: [], banner: null,
    npcPos: {}, npcItems: {}, turn: null, turnNo: 0, solution: null, winner: null, timer: null,
    decks: {}, createdAt: Date.now(), allowed: DEFAULT_ALLOWED.slice(), caseChoice: 'random',
    caseId: null, board: makeBoard(), games: 0, usedCases: [],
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
const passageFrom = (st, pos) => (PASSAGE_POS[pos] !== undefined && roomAt(st, pos) ? roomAt(st, PASSAGE_POS[pos]) : null);

// ---------- accions ----------
export function handle(st, from, msg, now = Date.now()) {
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
      if (st.quiz?.cur) for (const k of ['startAt', 'endsAt']) if (typeof st.quiz.cur[k] === 'number') st.quiz.cur[k] += d;
      if (st.bingo?.cur) for (const k of ['startAt', 'musicAt', 'revealAt', 'nextAt']) if (typeof st.bingo.cur[k] === 'number') st.bingo.cur[k] += d;
      if (st.party) shiftParty(st, d);
      st.timer = tm ? { ...tm, at: tm.at + d } : null;
      st.paused = null;
      log(st, '▶️ Sigue la partida', 'info');
    }
    return ok();
  }
  if (st.paused && !['note', 'ack', 'leave', 'restart'].includes(a)) return err('La partida está en pausa');

  switch (a) {
    case 'join': {
      if (!from.pid) return err('Sin identificador');
      const ch = SUSPECTS.find((s) => s.id === msg.char);
      if (!ch) return err('Personaje no válido');
      if (!PLAYABLE.includes(ch.id)) return err(`${ch.short} no puede jugar (¡pero está entre los sospechosos!)`);
      if (!st.allowed.includes(ch.id)) return err(`${ch.short} no juega en esta partida`);
      const taken = st.players.find((p) => p.char === ch.id && p.id !== from.pid);
      if (taken) return err(`${ch.short} ya está cogido`);
      if (st.phase !== 'lobby') return err('La partida ya ha empezado');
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
      if (st.phase !== 'lobby') return err('La partida ya ha empezado');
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
    case 'brepeat': {
      if (from.role !== 'tv' || st.phase !== 'bingo' || !st.bingo.cur) return err();
      if (st.bingo.num) { st.bingo.cur.rep = (st.bingo.cur.rep || 0) + 1; return ok(); }
      const c = st.bingo.cur; c.rep = (c.rep || 0) + 1; c.startAt = now; c.musicAt = now; c.revealAt = now + (st.bingo.songMs || BINGO_SONG_MS); c.nextAt = c.revealAt + (st.bingo.revealMs || BINGO_REVEAL_MS);
      st.timer = { at: c.revealAt, kind: 'bingoReveal' };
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
      if (st.players.length < (st.mode === 'misteri' || !st.mode ? 2 : 1)) return err('Hacen falta al menos 2 jugadores');
      clearPairs(st);
      if (!isParty(st.mode) && st.teamMode === 'parelles' && PAIR_MODES.includes(st.mode || 'misteri')) {
        applyPairs(st);
        if ((st.mode || 'misteri') === 'misteri' && seats(st).length < 2) { clearPairs(st); return err('Hacen falta al menos 2 parejas (4 personas)'); }
      }
      if (st.mode === 'pelis') { startBingo(st, now, false, true, Array.isArray(msg.seen) ? msg.seen.slice(-200) : []); return ok(); } // (des del mòbil no arriba la memòria de la tele: llavors, només la de la sala)
      if (st.mode === 'videos') { startBingo(st, now, false, true, null, Array.isArray(msg.seen) ? msg.seen.slice(-300) : []); return ok(); } // memòria de la tele: no es repeteixen cançons entre partides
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
      Object.assign(st, { phase: 'lobby', bingo: null, quiz: null, party: null, paused: null, log: [], history: [], banner: null, banners: [], turn: null, turnNo: 0, solution: null, winner: null, timer: null, npcPos: {}, npcItems: {}, lastMove: null });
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

  if (!isTurn) return err('No es tu turno');

  switch (a) {
    case 'roll': {
      if (T.step !== 'start' || T.rolled) return err();
      const v = 1 + Math.floor(Math.random() * 6);
      T.rolled = true;
      me.summoned = false;
      delete T.suerte; delete T.space;
      T.roll = { v, id: rid() };
      const p = me.pos;
      T.options = [
        { to: (p + v) % BOARD_SIZE, dir: 'cw' },
        { to: (p - v + BOARD_SIZE) % BOARD_SIZE, dir: 'ccw' },
      ];
      T.step = 'choose';
      log(st, `${me.name} ${vb(st, me, 'saca', 'sacan')} un ${v} 🎲`, 'dice');
      return ok();
    }
    case 'choose': {
      if (T.step !== 'choose') return err();
      const o = Number.isInteger(msg.i) ? T.options[msg.i] : null;
      if (!o) return err();
      moveTo(st, me, o.to, o.dir === 'cw' ? T.roll.v : -T.roll.v);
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
      const room = roomAt(st, me.pos);
      if (!room) return err();
      if (!CARD[msg.suspect] || CARD[msg.suspect].kind !== 'suspect') return err();
      if (!CARD[msg.item] || CARD[msg.item].kind !== 'item') return err();
      doSuggest(st, me, msg.suspect, msg.item, room, now);
      return ok();
    }
    case 'skipSuggest': {
      if (T.step !== 'suggest') return err();
      T.step = 'end';
      return ok();
    }
    case 'pista': {
      if (!['start', 'end'].includes(T.step) || T.usedPista) return err();
      if (me.pistas < 1) return err('No tienes pistas');
      const t = P(st, msg.target);
      if (!t || t.partnerOf || t.id === me.id || !t.hand.length) return err();
      const c = randomCardFor(st, me.id, t.id);
      me.pistas--;
      T.usedPista = true;
      reveal(st, me.id, t.id, c, 'pista');
      log(st, `${me.name} ${vb(st, me, 'usa', 'usan')} una pista 🔍 para espiar a ${t.name}`, 'pista');
      banner(st, { kind: 'spy', emoji: '🔍', title: `${me.name} ${vb(st, me, 'espía', 'espían')} a ${t.name}`, text: `${vb(st, me, 'Ha', 'Han')} visto una de sus cartas en secreto…`, by: me.id, who: t.id });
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
      if (CARD[msg.suspect]?.kind !== 'suspect' || CARD[msg.item]?.kind !== 'item' || CARD[msg.room]?.kind !== 'room') return err();
      doAccuse(st, me, msg.suspect, msg.item, msg.room);
      return ok();
    }
    case 'pickRoom': {
      if (T.step !== 'pickRoom' || !ROOMS.some((r) => r.id === msg.room)) return err();
      moveTo(st, me, RP(st)[msg.room], 0, true);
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
  st.board = makeBoard();
  const s = pick(SUSPECTS).id, i = pick(ITEMS).id, r = pick(ROOMS).id;
  st.solution = { suspect: s, item: i, room: r };
  const rest = shuffle([...SUSPECTS, ...ITEMS, ...ROOMS].map((x) => x.id).filter((x) => x !== s && x !== i && x !== r));
  const starts = shuffle(START_POS);
  st.players = shuffle(st.players); // ordre de joc aleatori
  st.players.forEach((p) => Object.assign(p, { hand: [], pistas: 0, out: false, skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], shown: [] }));
  const D = seats(st); // detectius (en parelles, un per parella)
  D.forEach((p, k) => (p.pos = starts[k % starts.length]));
  st.players.forEach((p) => { if (p.partnerOf) p.pos = P(st, p.partnerOf).pos; });
  rest.forEach((x, k) => D[k % D.length].hand.push(x));
  st.npcPos = {};
  st.npcItems = {};
  const npcs = SUSPECTS.filter((x) => !st.players.find((p) => p.char === x.id));
  const rooms = shuffle(ROOMS.map((x) => x.id));
  npcs.forEach((n, k) => (st.npcPos[n.id] = rooms[k % rooms.length]));
  st.firstIdx = 0;
  st.phase = 'intro';
  st.history = [];
  st.log = [];
  st.decks = {};
  st.turnNo = 0;
  st.lastMove = null;
  st.banner = null;
  st.banners = [];
  log(st, '¡Empieza la investigación!', 'start');
}

function beginTurn(st, pid) {
  st.turnNo++;
  st.turn = { pid, step: 'start', rolled: false, usedPista: false, n: st.turnNo, id: rid() };
  st.timer = null;
}

function nextTurn(st) {
  st.timer = null;
  const order = seatAfter(st, st.turn.pid);
  order.push(P(st, st.turn.pid));
  for (const p of order) {
    if (p.out) continue;
    if (p.skip) {
      p.skip = false;
      log(st, `${p.name} ${vb(st, p, 'pierde', 'pierden')} este turno 😴`, 'warn');
      continue;
    }
    beginTurn(st, p.id);
    return;
  }
  const alive = seats(st).find((p) => !p.out);
  if (alive) beginTurn(st, alive.id);
  else gameOver(st, null);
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
  switch (sp.type) {
    case 'pista':
      me.pistas++;
      { const d = pick(DOGS); banner(st, { kind: 'coco', dog: d.id, emoji: '🐾', title: `¡El olfato de ${d.name}!`, text: `${d.name} ha olfateado algo y ${vb(st, me, 'le', 'les')} da 1 pista a ${me.name}.` }); }
      log(st, `${me.name} ${vb(st, me, 'gana', 'ganan')} 1 pista 🐾`, 'pista');
      T.step = 'end';
      return;
    case 'suerte':
      return suerte(st, me, draw(st, 's', SUERTE));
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
      moveTo(st, me, (me.pos + d + BOARD_SIZE) % BOARD_SIZE, d);
      if (roomAt(st, me.pos)) T.step = 'suggest';
      break;
    }
    case 'gotoRoom':
      moveTo(st, me, rp[card.room], 0, true);
      T.step = 'suggest';
      break;
    case 'anyRoom': T.step = 'pickRoom'; break;
    case 'allToRoom':
      seats(st).forEach((p) => {
        if (p.pos !== rp[card.room]) p.pos = rp[card.room];
        if (p.id !== me.id) p.summoned = true;
      });
      st.lastMove = { all: true, id: rid() };
      T.step = 'suggest';
      break;
    case 'rollAgain': T.rolled = false; T.step = 'start'; break;
    case 'swap': T.step = seats(st).length > 1 ? 'pickPlayer' : 'end'; break;
    case 'peekRandom': {
      const others = seats(st).filter((p) => p.id !== me.id && p.hand.length);
      if (others.length) { const t = pick(others); reveal(st, me.id, t.id, randomCardFor(st, me.id, t.id), 'imac'); }
      break;
    }
    case 'peekLeft': {
      const t = seatAfter(st, me.id).find((p) => p.hand.length);
      if (t) reveal(st, me.id, t.id, randomCardFor(st, me.id, t.id), 'xafarderia');
      break;
    }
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
    if (!CARD[msg.v] || CARD[msg.v].kind !== 'suspect') return err();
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
  if (st.paused) return false;
  const t = st.timer;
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
  if (M.kind === 'vote') {
    const counts = {};
    Object.values(M.answers).forEach((v) => (counts[v] = (counts[v] || 0) + 1));
    const max = Math.max(0, ...Object.values(counts));
    M.counts = counts;
    M.top = Object.keys(counts).filter((k) => counts[k] === max && max > 0);
    M.prize = !!(M.answers[me.id] && M.top.includes(M.answers[me.id]));
    if (M.prize) me.pistas++;
    log(st, `Votación: “${M.q}” → ${M.top.map((c) => CARD[c].short).join(', ') || 'nadie'}${M.prize ? ` (¡${me.name} ${vb(st, me, 'acierta y gana', 'aciertan y ganan')} 1 pista!)` : ''}`, 'mini');
  } else if (M.kind === 'trivia') {
    const right = Object.keys(M.answers).filter((id) => M.answers[id] === M.correct).sort((a, b) => M.times[a] - M.times[b]);
    M.winner = right[0] || null;
    M.right = right;
    if (M.winner) P(st, M.winner).pistas++;
    log(st, `Trivial: ${M.winner ? `¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'acierta', 'aciertan')} antes que nadie y ${vb(st, P(st, M.winner), 'gana', 'ganan')} 1 pista!` : 'nadie lo ha acertado'}`, 'mini');
  } else if (M.kind === 'number') {
    const ids = Object.keys(M.answers);
    ids.sort((a, b) => Math.abs(M.answers[a] - M.answer) - Math.abs(M.answers[b] - M.answer) || M.times[a] - M.times[b]);
    M.ranking = ids.map((id) => ({ id, v: M.answers[id], d: Math.abs(M.answers[id] - M.answer) }));
    M.winner = ids[0] || null;
    if (M.winner) P(st, M.winner).pistas++;
    log(st, `Más cerca: la respuesta era ${M.answer}${M.unit ? ' ' + M.unit : ''}. ${M.winner ? `¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'es quien más se ha acercado y gana', 'son quienes más se han acercado y ganan')} 1 pista!` : ''}`, 'mini');
  } else if (M.kind === 'reflex') {
    if (M.winner) {
      P(st, M.winner).pistas++;
      log(st, `⚡ ¡${nameOf(st, M.winner)} ${vb(st, P(st, M.winner), 'pulsa', 'pulsan')} antes que nadie (${M.time} ms) y ${vb(st, P(st, M.winner), 'gana', 'ganan')} 1 pista!`, 'mini');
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
function startBingo(st, now, num = false, video = false, pelisSeen = null, vidSeen = []) {
  const pelis = Array.isArray(pelisSeen);
  let ids = num ? Array.from({ length: 90 }, (_, i) => i + 1) : (pelis ? MOVIES : video ? VIDEOS : SONGS).map((x) => x.id);
  if (pelis) { // 30 pel·lícules que no hagin sortit (memòria de la tele + de la sala); quan s'acaben, primer les més antigues
    const seen = [...new Set([...pelisSeen.map(String).filter((id) => ids.includes(id)), ...(st.pelUsed || [])])];
    const fresh = shuffle(ids.filter((id) => !seen.includes(id)));
    const pick = [...fresh, ...seen.filter((id) => ids.includes(id))].slice(0, MOVIE_ROUND);
    st.pelUsed = [...seen.filter((id) => !pick.includes(id)), ...pick].slice(-ids.length + 1);
    ids = pick;
  } else if (video) { // cada ronda, 30 cançons que encara no hagin sonat (memòria de la tele + de la sala); quan s'acaben, primer les més antigues
    const seen = [...new Set([...(vidSeen || []).map(String).filter((id) => ids.includes(id)), ...(st.vidUsed || [])])];
    const fresh = shuffle(ids.filter((id) => !seen.includes(id)));
    const pick = [...fresh, ...seen].slice(0, VIDEO_ROUND);
    st.vidUsed = [...seen.filter((id) => !pick.includes(id)), ...pick].slice(-ids.length + VIDEO_ROUND);
    ids = pick;
  }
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
  else if (!SUSPECTS.some((x) => x.id === v)) return err();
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
  return { video: !!B.video, pelis: !!B.pelis, pelUsed: B.pelis ? st.pelUsed || [] : undefined, vidUsed: B.video && !B.pelis ? st.vidUsed || [] : undefined, songMs: B.songMs || BINGO_SONG_MS, winners: B.winners || (B.winner ? [B.winner] : []), lines: B.lines || (B.line ? [B.line] : []), num: !!B.num, speed: B.speed, idx: B.idx, total: B.order.length, played: B.played.filter((id) => !B.cur || id !== B.cur.id || B.cur.revealed), cur, line: B.line, winner: B.winner, byMarks: !!B.byMarks, startAt: B.startAt,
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
    caseChoice: st.caseChoice, caseId: st.caseId, games: st.games, pairs: st.teamMode === 'parelles' ? st.pairs || [] : null,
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
    v.me = { id: self.id, seat: p.id, hand: p.hand, notes: p.notes, seen: p.seen, reveal: p.reveal, priv: p.priv.slice(-40), shown: (p.shown || []).slice(-30) };
    const T = st.turn;
    if (T && T.step === 'refute' && T.refute.who === p.id) v.turn.refute.matches = T.refute.matches;
    if (T && T.mini && !T.mini.done && T.mini.answers) v.me.miniAnswer = T.mini.answers[p.id];
  } else v.me = null;
  return v;
}
