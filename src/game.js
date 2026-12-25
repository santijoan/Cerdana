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

export const MAX_PLAYERS = 9;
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
  const i = st.players.findIndex((p) => p.id === id);
  const out = [];
  for (let k = 1; k < st.players.length; k++) out.push(st.players[(i + k) % st.players.length]);
  return out;
}
const curP = (st) => (st.turn ? P(st, st.turn.pid) : null);
const roomAt = (st, pos) => (st.board[pos] && st.board[pos].type === 'room' ? st.board[pos].room : null);
const RP = (st) => roomPos(st.board);
const passageFrom = (st, pos) => (PASSAGE_POS[pos] !== undefined && roomAt(st, pos) ? roomAt(st, PASSAGE_POS[pos]) : null);

// ---------- accions ----------
export function handle(st, from, msg, now = Date.now()) {
  const a = msg.a;
  const me = from.pid ? P(st, from.pid) : null;
  const isTurn = me && st.turn && st.turn.pid === me.id && st.phase === 'turn';
  const T = st.turn;

  // Pausa: només la tele la pot posar/treure; mentre dura, no es pot jugar
  if (a === 'pause') {
    if (from.role !== 'tv' || st.phase !== 'turn') return err();
    if (!st.paused) {
      st.paused = { at: now, timer: st.timer };
      st.timer = null;
      log(st, '⏸️ Partida en pausa', 'info');
    } else {
      const d = now - st.paused.at;
      const tm = st.paused.timer;
      if (T && T.mini) for (const k of ['endsAt', 'startAt', 'goAt']) if (T.mini[k]) T.mini[k] += d;
      if (T && T.refute && T.refute.endsAt) T.refute.endsAt += d;
      st.timer = tm ? { ...tm, at: tm.at + d } : null;
      st.paused = null;
      log(st, '▶️ Continua la partida', 'info');
    }
    return ok();
  }
  if (st.paused && !['note', 'ack', 'leave'].includes(a)) return err('La partida està en pausa');

  switch (a) {
    case 'join': {
      if (!from.pid) return err('Sense identificador');
      const ch = SUSPECTS.find((s) => s.id === msg.char);
      if (!ch) return err('Personatge no vàlid');
      if (!PLAYABLE.includes(ch.id)) return err(`${ch.short} no pot jugar (però és sospitosa!)`);
      if (!st.allowed.includes(ch.id)) return err(`${ch.short} no juga en aquesta partida`);
      const taken = st.players.find((p) => p.char === ch.id && p.id !== from.pid);
      if (taken) return err(`${ch.short} ja està agafat`);
      if (st.phase !== 'lobby') return err('La partida ja ha començat');
      if (me) { me.char = ch.id; me.name = ch.short; return ok(); }
      if (st.players.length >= MAX_PLAYERS) return err('Ja sou massa jugadors');
      st.players.push({
        id: from.pid, char: ch.id, name: ch.short, pos: 0, hand: [], pistas: 0, out: false,
        skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], photoV: 0,
      });
      log(st, `${ch.short} s'ha unit a la partida`, 'join');
      return ok();
    }
    case 'leave': {
      if (st.phase !== 'lobby') return err('Ara no es pot sortir');
      const id = from.role === 'tv' ? msg.pid : from.pid;
      st.players = st.players.filter((p) => p.id !== id);
      return ok();
    }
    case 'toggleChar': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      const id = msg.char;
      if (!CARD[id] || CARD[id].kind !== 'suspect' || !PLAYABLE.includes(id)) return err();
      if (st.allowed.includes(id)) {
        if (st.players.some((p) => p.char === id)) return err('Aquest personatge ja està jugant');
        st.allowed = st.allowed.filter((x) => x !== id);
      } else st.allowed.push(id);
      return ok();
    }
    case 'setCase': {
      if (from.role !== 'tv' || st.phase !== 'lobby') return err();
      if (msg.c !== 'random' && !CASES.find((c) => c.id === msg.c)) return err();
      st.caseChoice = msg.c;
      return ok();
    }
    case 'start': {
      if (st.phase !== 'lobby') return err('Ja ha començat');
      if (st.players.length < 2) return err('Calen almenys 2 jugadors');
      startGame(st);
      return ok();
    }
    case 'introDone': {
      if (st.phase !== 'intro') return ok();
      if (from.role !== 'tv' && st.players.length && !msg.force) return ok(); // només la tele (o el mòbil si no hi ha tele)
      st.phase = 'turn';
      beginTurn(st, st.players[st.firstIdx].id);
      return ok();
    }
    case 'restart': {
      if (st.phase !== 'over') return err('La partida no ha acabat');
      for (const p of st.players) Object.assign(p, { hand: [], pistas: 0, out: false, skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], shown: [] });
      Object.assign(st, { phase: 'lobby', paused: null, log: [], history: [], banner: null, banners: [], turn: null, turnNo: 0, solution: null, winner: null, timer: null, npcPos: {}, npcItems: {}, lastMove: null });
      return ok();
    }
    case 'note': {
      if (!me) return err();
      if (msg.mark) me.notes[msg.card] = String(msg.mark).slice(0, 2);
      else delete me.notes[msg.card];
      return ok({ silentFor: me.id });
    }
    case 'ack': {
      if (me) me.reveal = null;
      return ok({ silentFor: me && me.id });
    }
    case 'forceSkip': {
      if (from.role !== 'tv' || st.phase !== 'turn') return err();
      log(st, `S'ha saltat el torn de ${nameOf(st, T.pid)}`, 'warn');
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
    if (!T || T.step !== 'refute' || !me || T.refute.who !== me.id) return err("No et toca ensenyar cap carta");
    if (!T.refute.matches.includes(msg.card)) return err('Aquesta carta no val');
    finishRefute(st, msg.card);
    return ok();
  }

  if (!isTurn) return err('No és el teu torn');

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
      log(st, `${me.name} treu un ${v} 🎲`, 'dice');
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
      if (!dest) return err('Aquí no hi ha cap passadís');
      T.rolled = true;
      me.summoned = false;
      moveTo(st, me, RP(st)[dest], 0, true);
      log(st, `${me.name} fa servir el passadís secret cap a ${cname(dest)} 🚪`, 'move');
      banner(st, { kind: 'passage', emoji: '🚪', title: 'Passadís secret!', text: `${me.name} apareix ${CARD[dest].a}`, room: dest, pid: me.id });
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
      doSuggest(st, me, msg.suspect, msg.item, room);
      return ok();
    }
    case 'skipSuggest': {
      if (T.step !== 'suggest') return err();
      T.step = 'end';
      return ok();
    }
    case 'pista': {
      if (!['start', 'end'].includes(T.step) || T.usedPista) return err();
      if (me.pistas < 1) return err('No tens pistes');
      const t = P(st, msg.target);
      if (!t || t.id === me.id || !t.hand.length) return err();
      const c = randomCardFor(st, me.id, t.id);
      me.pistas--;
      T.usedPista = true;
      reveal(st, me.id, t.id, c, 'pista');
      log(st, `${me.name} fa servir una pista 🔍 per espiar ${t.name}`, 'pista');
      banner(st, { kind: 'spy', emoji: '🔍', title: `${me.name} espia ${t.name}`, text: "Ha vist una de les seves cartes en secret…", by: me.id, who: t.id });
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
      if (!t || t.id === me.id) return err();
      const a1 = me.pos, a2 = t.pos;
      moveTo(st, me, a2, 0, true);
      moveTo(st, t, a1, 0, true);
      st.lastMove = { all: true, id: rid() };
      if (roomAt(st, t.pos)) t.summoned = true;
      log(st, `${me.name} es canvia de lloc amb ${t.name}`, 'move');
      T.step = roomAt(st, me.pos) ? 'suggest' : 'end';
      return ok();
    }
    case 'endTurn': {
      if (T.step !== 'end') return err();
      nextTurn(st);
      return ok();
    }
  }
  return err('Acció desconeguda');
}

function ok(extra = {}) { return { ok: true, ...extra }; }
function err(e = 'No es pot fer') { return { ok: false, error: e }; }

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
  st.players.forEach((p, k) => {
    Object.assign(p, { hand: [], pistas: 0, out: false, skip: false, summoned: false, notes: {}, seen: {}, reveal: null, priv: [], shown: [] });
    p.pos = starts[k % starts.length];
  });
  rest.forEach((x, k) => st.players[k % st.players.length].hand.push(x));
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
  log(st, 'Comença la investigació!', 'start');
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
      log(st, `${p.name} perd aquest torn 😴`, 'warn');
      continue;
    }
    beginTurn(st, p.id);
    return;
  }
  const alive = st.players.find((p) => !p.out);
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
    log(st, `${me.name} entra ${CARD[sp.room].a}`, 'move');
    return;
  }
  T.space = sp.type;
  switch (sp.type) {
    case 'pista':
      me.pistas++;
      { const d = pick(DOGS); banner(st, { kind: 'coco', dog: d.id, emoji: '🐾', title: `L'olfacte ${d.art === 'en Coco' || d.art === 'en Pluto' ? "d'" + d.art : 'de ' + d.art}!`, text: `${d.art[0].toUpperCase() + d.art.slice(1)} ha ensumat alguna cosa i li dona 1 pista a ${me.name}.` }); }
      log(st, `${me.name} guanya 1 pista 🐾`, 'pista');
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
  banner(st, { kind: 'suerte', emoji: card.emoji, dog: card.dog || (DOGS.some((d) => d.id === card.id) ? card.id : undefined), dog2: card.dog2, scene: card.scene, title: 'Carta de la sort', text: card.text, pid: me.id });
  log(st, `${me.name}: ${card.text}`, 'suerte');
  T.step = 'end';
  const rp = RP(st);
  switch (card.fx) {
    case 'pista': me.pistas += card.n; break;
    case 'allPista': st.players.forEach((p) => p.pistas++); break;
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
      st.players.forEach((p) => {
        if (p.pos !== rp[card.room]) p.pos = rp[card.room];
        if (p.id !== me.id) p.summoned = true;
      });
      st.lastMove = { all: true, id: rid() };
      T.step = 'suggest';
      break;
    case 'rollAgain': T.rolled = false; T.step = 'start'; break;
    case 'swap': T.step = st.players.length > 1 ? 'pickPlayer' : 'end'; break;
    case 'peekRandom': {
      const others = st.players.filter((p) => p.id !== me.id && p.hand.length);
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

function doSuggest(st, me, suspect, item, room) {
  const T = st.turn;
  const rp = RP(st);
  const sp = st.players.find((p) => p.char === suspect);
  if (sp) {
    if (sp.id !== me.id && sp.pos !== rp[room]) {
      moveTo(st, sp, rp[room], 0, true);
      sp.summoned = true;
    }
  } else st.npcPos[suspect] = room;
  st.npcItems[item] = room;

  const sug = { suspect, item, room };
  const passed = [];
  log(st, `${me.name} sospita: ${art(suspect)}, ${CARD[room].a}, ${CARD[item].amb}`, 'sug');
  for (const p of seatAfter(st, me.id)) {
    const matches = p.hand.filter((c) => c === suspect || c === item || c === room);
    if (matches.length) {
      T.refute = { by: me.id, sug, who: p.id, matches, passed, id: rid() };
      T.step = 'refute';
      // si qui ha d'ensenyar la carta no hi és, s'escull sola de seguida
      st.timer = { at: Date.now() + (p.connected === false ? 4000 : REFUTE_MS), kind: 'refuteAuto' };
      banner(st, { kind: 'sug', title: `${me.name} sospita…`, sug, by: me.id });
      return;
    }
    passed.push(p.id);
  }
  T.refute = { by: me.id, sug, who: null, matches: [], passed, id: rid() };
  banner(st, { kind: 'sug', title: `${me.name} sospita…`, sug, by: me.id });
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
    log(st, `${nameOf(st, R.who)} li ensenya una carta a ${nameOf(st, R.by)} 🤫`, 'show');
    banner(st, { kind: 'shown', title: `${nameOf(st, R.who)} ensenya una carta a ${nameOf(st, R.by)}`, text: 'Només la veu al seu mòbil… 🤫', by: R.by, who: R.who });
  } else {
    log(st, 'Ningú no ha pogut ensenyar cap carta! 😱', 'warn');
    banner(st, { kind: 'none', emoji: '😱', title: 'Ningú no té cap carta!', text: 'Cap jugador ha pogut desmentir la sospita…', sug: R.sug, by: R.by });
  }
  T.refute = { ...R, done: true, shown: !!card };
  T.step = 'end';
}

function doAccuse(st, me, s, i, r) {
  const sol = st.solution;
  const right = s === sol.suspect && i === sol.item && r === sol.room;
  const acc = { suspect: s, item: i, room: r };
  if (right) {
    log(st, `🏆 ${me.name} ha resolt el misteri!`, 'win');
    banner(st, { kind: 'win', title: `${me.name} ha resolt el misteri!`, acc, by: me.id });
    gameOver(st, me.id);
    return;
  }
  me.out = true;
  me.reveal = { id: rid(), solution: sol, why: 'wrong' };
  log(st, `❌ ${me.name} acusa ${art(s)}, ${CARD[r].a}, ${CARD[i].amb}… i s'equivoca!`, 'fail');
  banner(st, { kind: 'fail', title: `${me.name} s'ha equivocat!`, acc, by: me.id, text: 'Queda fora de l\'acusació, però continua ensenyant cartes.' });
  if (!st.players.some((p) => !p.out)) { gameOver(st, null); return; }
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
    if (M.answers[me.id] !== undefined) return err('Ja has respost');
    const i = Number(msg.i);
    if (!(i >= 0 && i < M.opts.length)) return err();
    M.answers[me.id] = i;
    M.times[me.id] = now - M.startAt;
  } else if (msg.a === 'number' && M.kind === 'number') {
    if (M.answers[me.id] !== undefined) return err('Ja has respost');
    const v = Number(msg.v);
    if (!Number.isFinite(v)) return err('Escriu un número');
    M.answers[me.id] = v;
    M.times[me.id] = now - M.startAt;
  } else if (msg.a === 'tap' && M.kind === 'reflex') {
    if (M.winner || M.early[me.id]) return ok();
    if (!M.go || now < M.goAt) {
      M.early[me.id] = true;
      if (st.players.filter((p) => p.connected !== false).every((p) => M.early[p.id])) endMini(st, now);
      return ok();
    }
    M.winner = me.id;
    M.time = now - M.goAt;
    endMini(st, now);
    return ok();
  } else return err();
  if (st.players.filter((p) => p.connected !== false).every((p) => M.answers[p.id] !== undefined)) endMini(st, now);
  return ok();
}

export function onTimer(st, now = Date.now()) {
  if (st.paused) return false;
  const t = st.timer;
  if (!t || now < t.at - 50) return false;
  st.timer = null;
  const T = st.turn;
  if (t.kind === 'miniEnd' && T && T.step === 'mini') endMini(st, now);
  else if (t.kind === 'reflexGo' && T && T.step === 'mini' && T.mini.kind === 'reflex') {
    T.mini.go = true;
    T.mini.goAt = now;
    st.timer = { at: now + 10000, kind: 'miniEnd' };
  } else if (t.kind === 'refuteAuto' && T && T.step === 'refute') {
    log(st, `${nameOf(st, T.refute.who)} trigava massa: s'ensenya una carta a l'atzar`, 'warn');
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
    log(st, `Votació: “${M.q}” → ${M.top.map((c) => CARD[c].short).join(', ') || 'ningú'}${M.prize ? ` (${me.name} encerta i guanya 1 pista!)` : ''}`, 'mini');
  } else if (M.kind === 'trivia') {
    const right = Object.keys(M.answers).filter((id) => M.answers[id] === M.correct).sort((a, b) => M.times[a] - M.times[b]);
    M.winner = right[0] || null;
    M.right = right;
    if (M.winner) P(st, M.winner).pistas++;
    log(st, `Trivial: ${M.winner ? `${nameOf(st, M.winner)} ha estat el més ràpid i guanya 1 pista!` : 'ningú no ho ha encertat'}`, 'mini');
  } else if (M.kind === 'number') {
    const ids = Object.keys(M.answers);
    ids.sort((a, b) => Math.abs(M.answers[a] - M.answer) - Math.abs(M.answers[b] - M.answer) || M.times[a] - M.times[b]);
    M.ranking = ids.map((id) => ({ id, v: M.answers[id], d: Math.abs(M.answers[id] - M.answer) }));
    M.winner = ids[0] || null;
    if (M.winner) P(st, M.winner).pistas++;
    log(st, `Més a prop: la resposta era ${M.answer}${M.unit ? ' ' + M.unit : ''}. ${M.winner ? `${nameOf(st, M.winner)} s'hi ha acostat més i guanya 1 pista!` : ''}`, 'mini');
  } else if (M.kind === 'reflex') {
    if (M.winner) {
      P(st, M.winner).pistas++;
      log(st, `⚡ ${nameOf(st, M.winner)} és el més ràpid (${M.time} ms) i guanya 1 pista!`, 'mini');
    } else log(st, '⚡ Ningú no ha guanyat els reflexos', 'mini');
  }
  T.step = 'end';
}

// ---------- vistes ----------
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
    code: st.code, phase: st.phase, seq: st.seq, board: st.board, allowed: st.allowed, paused: !!st.paused,
    caseChoice: st.caseChoice, caseId: st.caseId, games: st.games,
    players: st.players.map((p) => ({
      id: p.id, char: p.char, name: p.name, pos: p.pos, pistas: p.pistas, out: p.out, skip: p.skip,
      summoned: p.summoned, handCount: p.hand.length, connected: !!p.connected, photoV: p.photoV,
    })),
    turn, history: st.history, log: st.log.slice(-40), banners: st.banners || [], npcPos: st.npcPos,
    npcItems: st.npcItems || {}, lastMove: st.lastMove || null,
    winner: st.winner, solution: st.phase === 'over' ? st.solution : null, now: Date.now(),
  };
}

export function playerView(st, pid) {
  const v = publicView(st);
  const p = P(st, pid);
  if (p) {
    v.me = { id: p.id, hand: p.hand, notes: p.notes, seen: p.seen, reveal: p.reveal, priv: p.priv.slice(-40), shown: (p.shown || []).slice(-30) };
    const T = st.turn;
    if (T && T.step === 'refute' && T.refute.who === pid) v.turn.refute.matches = T.refute.matches;
    if (T && T.mini && !T.mini.done && T.mini.answers) v.me.miniAnswer = T.mini.answers[pid];
  } else v.me = null;
  return v;
}
