import { SUSPECTS, CARD, CASES, PASSAGE_POS, PLAYABLE, BOARD_SIZE, spaceCoord, SPACE_INFO, solText } from './shared/data.js';
import { $, $$, esc, connect, avatar, colorOf, cardHTML, spaceLabel, toast, keepAwake, SUS } from './shared/client.js';
import { faceSVG } from './shared/faces.js';
import { roomSVG, planSVG } from './shared/rooms.js';
import { N } from './shared/narration.js';
import { renderBingo, stopBingoAudio } from './tv-bingo.js';
import { renderQuiz } from './tv-quiz.js';
import { renderParty, partyMusic, PARTY_INFO, stopParty } from './games/party-tv.js';
import { say, sayNow, stopVoice, playLoop, playOnce, unlockAudio, setMusic, setVoice, audioPrefs, setPaused } from './tv-audio.js';

const code = (location.pathname.match(/\/tv\/([A-Za-z]{4})/) || [])[1]?.toUpperCase();
let S = null;
const drawCache = {}; let prevParty = null;
let photos = {};
let clockOffset = 0;
const prefs = { sound: localStorage.tvSound !== '0' };
const P = (id) => S.players.find((p) => p.id === id);
const nm = (id) => esc(P(id)?.name || '?');
const CASE = () => CASES.find((c) => c.id === S.caseId) || CASES[0];

// ================= SO =================
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
document.addEventListener('pointerdown', () => { audio(); unlockAudio(); });
function tone(freq, dur = 0.12, type = 'sine', vol = 0.18, when = 0) {
  if (!prefs.sound) return;
  const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
const SFX = {
  blip: () => tone(660, 0.07, 'square', 0.05),
  dice: () => { for (let i = 0; i < 9; i++) tone(200 + Math.random() * 500, 0.04, 'square', 0.05, i * 0.08); },
  ding: () => { tone(880, 0.3, 'sine', 0.2); tone(1320, 0.4, 'sine', 0.12, 0.08); },
  join: () => { tone(523, 0.12); tone(784, 0.2, 'sine', 0.18, 0.1); },
  magic: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, i * 0.07)),
  fail: () => { tone(220, 0.35, 'sawtooth', 0.12); tone(165, 0.6, 'sawtooth', 0.12, 0.3); },
  fanfare: () => [[523, 0], [523, .15], [523, .3], [659, .45], [784, .75], [659, 1.0], [784, 1.15], [1046, 1.4]].forEach(([f, w]) => tone(f, 0.35, 'triangle', 0.16, w)),
  drum: () => { for (let i = 0; i < 24; i++) tone(90 + Math.random() * 30, 0.06, 'triangle', 0.2 * (i / 24), i * 0.07); },
  go: () => tone(1046, 0.4, 'square', 0.15),
  tick: () => tone(1200, 0.03, 'square', 0.04),
  secret: () => { tone(392, 0.2, 'sine', 0.15); tone(311, 0.4, 'sine', 0.15, 0.18); },
  whoosh: () => { for (let i = 0; i < 10; i++) tone(300 + i * 80, 0.05, 'sine', 0.05, i * 0.03); },
  bark: () => { tone(520, 0.08, 'square', 0.12); tone(420, 0.1, 'square', 0.12, 0.12); },
  slam: () => { tone(80, 0.5, 'sawtooth', 0.25); tone(60, 0.6, 'square', 0.15, 0.05); },
};
// ================= CONTROLS =================
const setBtn = () => { $('#bSound').classList.toggle('off', !prefs.sound); $('#bVoice').classList.toggle('off', !audioPrefs.voice); $('#bMusic').classList.toggle('off', !audioPrefs.music); };
$('#bSound').onclick = () => { prefs.sound = !prefs.sound; localStorage.tvSound = prefs.sound ? '1' : '0'; setBtn(); };
$('#bVoice').onclick = () => { setVoice(!audioPrefs.voice); setBtn(); };
$('#bMusic').onclick = () => { setMusic(!audioPrefs.music); setBtn(); if (S) musicFor(); };
$('#bFull').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
$('#bSkip').onclick = () => { if (S?.phase === 'party' && confirm('Vols acabar aquest joc i tornar a la sala?')) return net.act('restart', { force: true }); if (S?.phase === 'turn' && confirm("Vols saltar el torn actual? (només si algú s'ha quedat penjat)")) net.act('forceSkip'); };
$('#bPause').onclick = () => { if (['turn', 'bingo', 'quiz', 'party'].includes(S?.phase)) net.act('pause'); };
$('#bResume').onclick = () => { audio(); if (S?.paused) net.act('pause'); };
setBtn();
const show = (id) => $$('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));

// ================= ARRENCADA =================
let net = null;
if (!code) {
  show('s-start');
  $('#bCreate').onclick = async () => {
    const r = await fetch('/api/new', { method: 'POST' }).then((r) => r.json()).catch(() => ({}));
    if (r.code) location.href = '/tv/' + r.code;
    else toast("No s'ha pogut crear la partida");
  };
} else {
  $('#tapToStart').classList.remove('hidden');
  $('#tapToStart').onclick = () => { audio(); unlockAudio(); SFX.ding(); if (S?.phase === 'lobby') say(N.welcome); keepAwake(); $('#tapToStart').classList.add('hidden'); document.documentElement.requestFullscreen?.().catch(() => {}); };
  try { localStorage.lastTv = code; } catch {}
  net = connect(code, 'tv', null, {
    onState: (s) => { clockOffset = s.now - Date.now(); const prev = S; S = s; render(prev); },
    onPhotos: (p) => { Object.assign(photos, p); if (S) render(S, true); },
    onDraws: (d) => { Object.assign(drawCache, d); if (S && (S.phase === 'party' || S.phase === 'partyOver')) renderParty(S, prevParty, BH, true); },
    onStatus: (ok) => { $('#conn').classList.toggle('hidden', ok); if (!ok) BH._askedDraws?.clear(); },
    onError: (e) => toast(e),
  });
}

// ================= RENDER =================
let overTimer = null;
function render(prev, force = false) {
  const s = S;
  $('#pauseOv').classList.toggle('hidden', !(s.paused && ['turn', 'bingo', 'quiz', 'party'].includes(s.phase)));
  if (s.phase !== 'party' && s.phase !== 'partyOver') stopParty();
  if (s.phase !== 'bingo' && s.phase !== 'bingoOver') stopBingoAudio();
  $('#bPause').textContent = s.paused ? '▶️' : '⏸️';
  setPaused(s.paused);
  if (s.phase !== 'over') { clearTimeout(overTimer); overTimer = null; }
  if (s.phase === 'lobby') { show('s-lobby'); renderLobby(prev); }
  else if (s.phase === 'intro') { show('s-intro'); renderIntro(prev); }
  else if (s.phase === 'turn') { show('s-game'); renderGame(prev, force); }
  else if (s.phase === 'bingo' || s.phase === 'bingoOver') { show('s-bingo'); renderBingo(s, BH); if (s.bingo?.pelUsed?.length) try { localStorage.pelisSeen = JSON.stringify(s.bingo.pelUsed); } catch {} }
  else if (s.phase === 'quiz' || s.phase === 'quizOver') { show('s-quiz'); renderQuiz(s, BH); if (s.quiz?.seen?.length) try { localStorage.quizSeen = JSON.stringify(s.quiz.seen); } catch {} }
  else if (s.phase === 'party' || s.phase === 'partyOver') { show('s-party'); renderParty(s, prev, BH); prevParty = s; }
  else if (s.phase === 'over') {
    if (prev && prev.phase === 'turn') {
      renderGame(prev, force);
      if (!overTimer) overTimer = setTimeout(() => { show('s-over'); renderOver(); }, 600);
    } else if (!overTimer) { show('s-over'); renderOver(); }
  }
  if (prev && prev.players.length < s.players.length && s.phase === 'lobby') SFX.join();
  musicFor();
}
// música segons el moment del joc
function musicFor() {
  const s = S;
  if (!s) return;
  if (s.phase === 'party' || s.phase === 'partyOver') return playLoop(partyMusic(s));
  if (s.phase === 'quiz') return playLoop('ambient');
  if (s.phase === 'quizOver') return playLoop('lobby');
  if (s.phase === 'bingo') return playLoop(s.bingo?.num ? 'ambient' : null);
  if (s.phase === 'bingoOver') return playLoop('lobby');
  if (s.phase === 'lobby') return playLoop('lobby');
  if (s.phase === 'intro' || s.paused) return playLoop('ambient');
  if (s.phase === 'over') return playLoop(null);
  const st = s.turn?.step;
  const tense = st === 'refute' || st === 'accuse' || (st === 'mini' && s.turn.mini && !s.turn.mini.done);
  playLoop(tense ? 'intrigue' : 'ambient');
}

// ---------- SALA D'ESPERA ----------
let qrDone = false;
let overShown = null, introShown = null;
function renderLobby() {
  const s = S;
  overShown = null; introShown = null; stageKey = ''; seenBanners = new Set((s.banners || []).map((b) => b.id));
  $('.envelope')?.classList.remove('go');
  if (!qrDone) {
    const url = `${location.origin}/p/${code}`;
    const q = qrcode(0, 'M');
    q.addData(url); q.make();
    $('#qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    $('#qrUrl').textContent = url.replace(/^https?:\/\//, '');
    $('#qrCode').textContent = code;
    qrDone = true;
  }
  $('#modes').innerHTML = [['misteri', '🕵️', 'Misteri a la Cerdanya'], ['bingo', '🎵', 'Bingo musical'], ['videos', '🎬', 'Bingo de videoclips'], ['pelis', '🍿', 'Bingo de pel·lícules'], ['numeros', '🔢', 'Bingo de números'], ['trivial', '❓', 'Trivial familiar'], ...Object.entries(PARTY_INFO).map(([id, x]) => [id, x.emoji, x.name])].map(([id, e, t]) =>
    `<button class="mode ${(s.mode || 'misteri') === id ? 'on' : ''}" data-mode="${id}"><span>${e}</span>${t}</button>`).join('');
  $$('#modes [data-mode]').forEach((b) => (b.onclick = () => net.act('setMode', { mode: b.dataset.mode })));
  const party = PARTY_INFO[s.mode];
  $('#teams').classList.toggle('hidden', !party);
  $('#teams').innerHTML = party ? `<span>Com jugueu?</span>${[['solo', '🙋 Individual'], ['parelles', '👫 Per parelles']].map(([v, t]) => `<button class="tm ${(s.teamMode || 'solo') === v ? 'on' : ''}" data-tm="${v}">${t}</button>`).join('')}<small>${esc(party.desc)}</small>` : '';
  $$('#teams [data-tm]').forEach((b) => (b.onclick = () => net.act('setTeams', { v: b.dataset.tm })));
  $('#cases').classList.toggle('hidden', ['bingo', 'videos', 'pelis', 'numeros', 'trivial'].includes(s.mode) || !!PARTY_INFO[s.mode]);
  $('#bStart').textContent = s.mode === 'bingo' ? '🎵 Començar el bingo' : s.mode === 'numeros' ? '🔢 Començar el bingo' : s.mode === 'videos' ? '🎬 Començar el bingo' : s.mode === 'pelis' ? '🍿 Començar el bingo' : s.mode === 'trivial' ? '❓ Començar el trivial' : PARTY_INFO[s.mode] ? `${PARTY_INFO[s.mode].emoji} Començar: ${PARTY_INFO[s.mode].name}` : 'Començar la investigació';
  $('#cases').innerHTML = [{ id: 'random', emoji: '🎲', title: 'A la sort' }, ...CASES].map((c) =>
    `<button class="case ${s.caseChoice === c.id ? 'on' : ''}" data-case="${c.id}"><span class="e">${c.emoji}</span>${esc(c.title)}</button>`).join('');
  $$('#cases [data-case]').forEach((b) => (b.onclick = () => net.act('setCase', { c: b.dataset.case })));
  $('#slots').innerHTML = SUSPECTS.filter((c) => PLAYABLE.includes(c.id)).map((c) => {
    const p = s.players.find((x) => x.char === c.id);
    const allowed = s.allowed.includes(c.id);
    const st = p ? (p.connected ? 'Preparat per jugar!' : 'Desconnectat') : allowed ? 'Esperant…' : 'No juga';
    return `<div class="slot ${p ? 'in' : ''} ${!allowed ? 'disabled' : ''}" data-toggle="${c.id}" style="--c:${c.color}">
      ${avatar(p || c.id, photos)}<div><div class="nm">${esc(c.short)}</div><div class="st ${p && !p.connected ? 'off' : ''}">${st}</div></div></div>`;
  }).join('');
  const guests = s.players.filter((p) => p.guest);
  $('#slots').classList.toggle('many', guests.length > 1 || s.players.length > 9);
  $('#slots').insertAdjacentHTML('beforeend', guests.map((p) => `<div class="slot in guest" style="--c:${colorOf(p)}">${avatar(p, photos)}<div><div class="nm">${esc(p.name)}</div><div class="st ${!p.connected ? 'off' : ''}">${p.connected ? 'Invitat · preparat!' : 'Desconnectat'}</div></div><button class="gx" data-kick="${p.id}" title="Treure">✕</button></div>`).join(''));
  $$('#slots [data-toggle]').forEach((b) => (b.onclick = () => net.act('toggleChar', { char: b.dataset.toggle })));
  $$('#slots [data-kick]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); net.act('leave', { pid: b.dataset.kick }); }));
  $('#lobbyGuest').textContent = guests.length && (s.mode || 'misteri') === 'misteri' ? '⚠️ Els invitats juguen a tots els jocs menys al Misteri' : '';
  const n = s.players.length;
  const minP = (s.mode || 'misteri') === 'misteri' ? 2 : PARTY_INFO[s.mode] ? (PARTY_INFO[s.mode].min === 1 ? 1 : PARTY_INFO[s.mode].min * ((s.teamMode || 'solo') === 'parelles' ? 2 : 1)) : 1;
  $('#bStart').disabled = n < minP;
  $('#lobbyHint').textContent = n < minP ? (minP === 1 ? 'Cal almenys 1 jugador' : `Calen almenys ${minP} jugadors`) : `${n} jugador${n === 1 ? '' : 's'} preparat${n === 1 ? '' : 's'}`;
}
$('#bStart').onclick = () => { audio(); SFX.magic(); let seen = []; try { seen = JSON.parse(localStorage.quizSeen || '[]'); } catch {} let pel = []; try { pel = JSON.parse(localStorage.pelisSeen || '[]'); } catch {} net.act('start', S?.mode === 'trivial' ? { seen } : S?.mode === 'pelis' ? { seen: pel } : {}); };

// ---------- INTRO ----------
let howtoTimers = [];
function renderIntro() {
  if (introShown === S.games) return;
  introShown = S.games;
  if (S.games === 1 && !sessionStorage['howto_' + code]) showHowto(storyIntro);
  else storyIntro();
}
// Instruccions abans de la primera partida
const HOWTO_ART = [
  () => `<div class="ht-plan">${planSVG({ labels: true, uid: 'h' })}</div>`,
  () => `<div class="ht-row">${['rosita', 'cuina', 'paella'].map((c) => cardHTML(c, { photos })).join('')}</div>`,
  () => `<div class="ht-row"><div class="ht-big">🎲</div><div class="ht-room">${roomSVG('sala')}</div></div>`,
  () => `<div class="ht-row"><div class="ht-big">🤫</div><div class="cardback big">?</div><div class="ht-big">📒</div></div>`,
  () => `<div class="ht-row">${Object.values(SPACE_INFO).map((i) => `<div class="ht-sp"><span>${i.emoji}</span>${esc(i.label)}</div>`).join('')}</div>`,
  () => `<div class="ht-row"><div class="ht-big">⚖️</div><div class="ht-big">🏆</div></div>`,
];
const HOWTO_TITLE = ['El misteri', 'Les teves cartes', 'Al teu torn', 'Ensenyar cartes', 'Caselles especials', "L'acusació"];
function showHowto(then) {
  const box = $('#howto');
  box.classList.remove('hidden');
  let i = 0;
  const finish = () => { howtoTimers.forEach(clearTimeout); howtoTimers = []; box.classList.add('hidden'); sessionStorage['howto_' + code] = '1'; stopVoice(); then(); };
  const slide = () => {
    if (i >= N.howto.length || S.phase !== 'intro') return finish();
    box.innerHTML = `<div class="ht-kick">📖 Com es juga · ${i + 1}/${N.howto.length}</div><h1 class="title-font gold">${HOWTO_TITLE[i]}</h1>
      <div class="ht-art">${HOWTO_ART[i]()}</div><p class="ht-text">${esc(N.howto[i])}</p>
      <div class="ht-dots">${N.howto.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <button class="btn ghost" id="htSkip">Saltar les instruccions ⏭️</button>`;
    $('#htSkip').onclick = finish;
    SFX.blip();
    say(N.howto[i]);
    const ms = 2500 + N.howto[i].length * 62;
    i++;
    howtoTimers.push(setTimeout(slide, ms));
  };
  slide();
}
function storyIntro() {
  const c = CASE();
  $('#caseKicker').textContent = `Cas ${S.games}: ${c.title}`;
  $('#caseEmoji').textContent = c.emoji;
  const lines = [...c.intro, 'Algú de la família ' + c.crime + '. Vosaltres sou els detectius.',
    '<span class="big">Qui ho ha fet? On? Amb què?</span>',
    'La solució és dins aquest sobre secret. Mireu les vostres cartes al mòbil: <b>el que teniu vosaltres no pot ser la solució.</b>'];
  $('#introText').innerHTML = lines.map((t) => `<p>${t}</p>`).join('');
  $('.envelope').classList.remove('go');
  const ps = $$('#introText p');
  ps.forEach((p, i) => setTimeout(() => { p.classList.add('on'); SFX.blip(); }, 500 + i * 2300));
  setTimeout(() => { $('.envelope').classList.add('go'); SFX.magic(); }, 500 + 4 * 2300);
  say(c.speech, N.caseEnd);
}
$('#bIntro').onclick = () => { audio(); stopVoice(); net.act('introDone'); };

// ---------- TAULER ----------
let boardSig = '';
function buildBoard() {
  const sig = S.board.map((b) => b.room || b.type).join(',');
  if (sig === boardSig) return;
  boardSig = sig;
  const b = $('#board');
  $$('.sp', b).forEach((e) => e.remove());
  for (const sp of S.board) {
    const { r, c } = spaceCoord(sp.i);
    const el = document.createElement('div');
    el.className = 'sp ' + (sp.type === 'room' ? 'room' : 't-' + sp.type);
    el.dataset.i = sp.i;
    el.style.gridRow = r + 1; el.style.gridColumn = c + 1;
    if (sp.type === 'room') {
      const R = CARD[sp.room];
      const pass = PASSAGE_POS[sp.i] !== undefined ? S.board[PASSAGE_POS[sp.i]].room : null;
      el.innerHTML = `<div class="rbg">${roomSVG(R.id)}</div>${pass ? `<span class="pass" title="Drecera a ${esc(CARD[pass].short)}">🚪</span>` : ''}<div class="l">${R.emoji} ${esc(R.short)}</div><div class="guests"></div>`;
    } else {
      const I = SPACE_INFO[sp.type];
      el.innerHTML = `<div class="e">${I.emoji}</div><div class="l">${I.label}</div>`;
    }
    b.appendChild(el);
  }
  Object.keys(shownPos).forEach((k) => delete shownPos[k]);
}
window.addEventListener('resize', () => S?.phase === 'turn' && placePawns());

const shownPos = {};
const walking = {};
let lastMoveId = null;
function cellCenter(i) {
  const el = $(`.sp[data-i="${i}"]`);
  const wrap = $('.board-wrap').getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - wrap.left + r.width / 2, y: r.top - wrap.top + r.height / 2, w: r.width, h: r.height };
}
function placePawns() {
  const s = S;
  const layer = $('#pawns');
  const groups = {};
  s.players.forEach((p) => { const pos = shownPos[p.id] ?? p.pos; (groups[pos] = groups[pos] || []).push(p.id); });
  for (const p of s.players) {
    let el = layer.querySelector(`[data-p="${p.id}"]`);
    if (!el) { el = document.createElement('div'); el.className = 'pawn'; el.dataset.p = p.id; layer.appendChild(el); }
    const html = avatar(p, photos);
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
    const pos = shownPos[p.id] ?? p.pos;
    const g = groups[pos], k = g.indexOf(p.id), n = g.length;
    const c = cellCenter(pos);
    let dx = 0, dy = 0;
    // la fitxa es fa petita si n'hi ha moltes i queda a la part de baix, perquè es vegi el nom de la casella
    const m = Math.min(c.w, c.h), size = m * (n === 1 ? 0.56 : n === 2 ? 0.44 : n <= 4 ? 0.36 : 0.3);
    el.style.setProperty('--ps', size + 'px');
    if (n > 1) { const cols = Math.min(n, n <= 4 ? 2 : 3), rows = Math.ceil(n / cols); const col = k % cols, row = Math.floor(k / cols); dx = (col - (cols - 1) / 2) * size * 1.02; dy = (row - (rows - 1) / 2) * size * 0.9; }
    el.style.left = c.x + dx + 'px';
    // a les estances el nom és a dalt (fitxa a baix); a les caselles normals el nom és a baix (fitxa sobre la icona)
    const isRoom = S.board[pos].type === 'room';
    el.style.top = c.y + dy + (isRoom ? c.h * (n > 4 ? 0.12 : 0.2) : -c.h * 0.08) + 'px';
    el.classList.toggle('cur', s.turn?.pid === p.id);
    el.style.opacity = p.out ? 0.45 : 1;
  }
  $$('.pawn', layer).forEach((el) => { if (!s.players.find((p) => p.id === el.dataset.p)) el.remove(); });
}
function animateMoves() {
  const lm = S.lastMove;
  for (const p of S.players) {
    if (walking[p.id]) continue;
    const from = shownPos[p.id];
    if (from === undefined || from === p.pos) { shownPos[p.id] = p.pos; continue; }
    if (lm && lm.id !== lastMoveId && lm.pid === p.id && lm.steps && !lm.jump) {
      const dir = Math.sign(lm.steps);
      let cur = from, left = Math.abs(lm.steps);
      walking[p.id] = true;
      const stepFn = () => {
        cur = (cur + dir + BOARD_SIZE) % BOARD_SIZE; left--;
        shownPos[p.id] = cur;
        SFX.blip();
        const el = $(`.pawn[data-p="${p.id}"]`);
        el?.classList.remove('hop'); void el?.offsetWidth; el?.classList.add('hop');
        placePawns();
        const target = S.players.find((x) => x.id === p.id)?.pos;
        if (left > 0 && cur !== target) setTimeout(stepFn, 260);
        else { shownPos[p.id] = target; walking[p.id] = false; placePawns(); }
      };
      setTimeout(stepFn, 200);
    } else { shownPos[p.id] = p.pos; SFX.whoosh(); }
  }
  if (lm) lastMoveId = lm.id;
}

function renderGame(prev, force) {
  const s = S;
  buildBoard();
  $('#codeChip').textContent = code;
  $('#caseTitle').textContent = `${CASE().emoji} ${CASE().title}`;
  $$('.sp.opt').forEach((e) => { e.classList.remove('opt'); delete e.dataset.dir; });
  if (s.turn?.step === 'choose') s.turn.options.forEach((o) => { const e = $(`.sp[data-i="${o.to}"]`); e.classList.add('opt'); e.dataset.dir = o.dir === 'cw' ? '➡️' : '⬅️'; });
  $$('.sp.room').forEach((e) => {
    const room = s.board[e.dataset.i].room;
    const g = Object.entries(s.npcPos || {}).filter(([, r]) => r === room).map(([id]) => avatar(id, photos)).join('');
    const its = Object.entries(s.npcItems || {}).filter(([, r]) => r === room).map(([id]) => `<span class="it">${CARD[id].emoji}</span>`).join('');
    const box = e.querySelector('.guests');
    if (box._h !== g + its) { box.innerHTML = g + its; box._h = g + its; }
  });
  animateMoves();
  requestAnimationFrame(() => placePawns());
  renderPlayers();
  renderMap();
  renderLog();
  renderStage(prev, force);
  handleBanners();
  turnEffects(prev);
}

function renderPlayers() {
  const s = S;
  const h = s.players.map((p) => `
    <div class="pl ${s.turn?.pid === p.id ? 'cur' : ''} ${p.out ? 'out' : ''}" style="--c:${colorOf(p)}">
      ${avatar(p, photos)}${p.connected ? '' : '<span class="offl" title="Desconnectat">📵</span>'}
      <div class="info"><div class="nm">${esc(p.name)} ${s.turn?.pid === p.id ? '🎲' : ''}</div>
      <div class="meta"><span>🔍 ${p.pistas} pist${p.pistas === 1 ? 'a' : 'es'}</span><span>🃏 ${p.handCount}</span></div></div>
      ${p.out ? '<span class="tag">Eliminat</span>' : p.skip ? '<span class="tag y">Perd torn</span>' : ''}
    </div>`).join('');
  const el = $('#plist');
  el.classList.toggle('many', s.players.length > 5); el.classList.toggle('lots', s.players.length > 6);
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
function renderMap() {
  const marks = {};
  for (const p of S.players) {
    const sp = S.board[shownPos[p.id] ?? p.pos];
    const k = sp.type === 'room' ? sp.room : 'passadis';
    (marks[k] = marks[k] || []).push(avatar(p, photos));
  }
  const cur = P(S.turn?.pid);
  const hl = cur && S.board[cur.pos].type === 'room' ? [S.board[cur.pos].room] : [];
  const h = planSVG({ highlight: hl, marks, labels: true });
  const el = $('#minimap');
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
}
function renderLog() {
  const h = S.log.slice(-16).reverse().map((l) => `<div class="k-${l.kind}">${esc(l.text)}</div>`).join('');
  const el = $('#log');
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
}

// ---------- ESCENARI CENTRAL ----------
let stageKey = '';
function setStageBg(room) {
  const bg = $('#stageBg');
  const key = room || 'none';
  if (bg._k === key) return;
  bg._k = key;
  if (room) { bg.style.background = ''; bg.innerHTML = `<div class="room-ill">${roomSVG(room)}</div><div class="room-name">${CARD[room].emoji} ${esc(CARD[room].name)}</div>`; }
  else { bg.style.background = ''; bg.innerHTML = ''; }
}
function renderStage(prev, force) {
  const s = S, T = s.turn;
  if (!T) return;
  const M = T.mini;
  const key = [T.id, T.step, T.roll?.id, M?.id, M?.done, M?.go, (M?.answered || []).length, T.refute?.id, T.refute?.done, T.suerte?.uid, force ? Math.random() : ''].join('|');
  if (key === stageKey) return;
  stageKey = key;
  const me = P(T.pid);
  const room = s.board[me.pos].type === 'room' ? CARD[s.board[me.pos].room] : null;
  setStageBg(T.step === 'mini' ? null : room?.id);
  const who = (txt) => `<div class="who">${avatar(me, photos)}<div style="text-align:left"><h2>${esc(me.name)}</h2>${txt ? `<div class="sub">${txt}</div>` : ''}</div></div>`;
  let h = '';
  switch (T.step) {
    case 'start':
      h = `<div class="kick">Torn ${T.n}</div>${who(`🔍 ${me.pistas} pist${me.pistas === 1 ? 'a' : 'es'}`)}
        <div class="sub">${me.summoned && room ? `L'han portat ${esc(room.a)} ${room.emoji}: pot fer una sospita sense tirar el dau.` : 'Tira el dau des del mòbil 🎲'}</div>`;
      break;
    case 'choose': {
      const v = T.roll.v;
      const o = T.options.map((op) => { const L = spaceLabel(s.board, op.to); return `<span class="chip">${op.dir === 'cw' ? '➡️' : '⬅️'} ${L.emoji} ${esc(L.label)}</span>`; }).join('');
      h = `${who('')}<div class="dice rolling" id="dice">${dicePips(1 + Math.floor(Math.random() * 6))}</div><div class="sub" id="diceTxt">&nbsp;</div><div class="chips">${o}</div>`;
      setTimeout(() => { const d = $('#dice'); if (d) { d.classList.remove('rolling'); d.classList.add('land'); d.innerHTML = dicePips(v); $('#diceTxt').textContent = `Ha tret un ${v}! Cap a on anirà?`; SFX.ding(); } }, 1100);
      SFX.dice();
      break;
    }
    case 'suggest':
      h = `${who(room ? `és ${esc(room.a)} ${room.emoji}` : '')}<div class="sub">Pensant la seva sospita… 🤔</div><div class="muted" style="margin-top:1rem">Qui ho ha fet i amb què?</div>`;
      break;
    case 'refute': {
      const R = T.refute;
      h = `<div class="kick">Sospita de ${nm(R.by)}</div><div class="cards">${[R.sug.suspect, R.sug.room, R.sug.item].map((c) => cardHTML(c, { players: s.players, photos })).join('')}</div>
        <div class="sub">Esperant que <b>${nm(R.who)}</b> triï quina carta ensenya… 🤫</div>
        ${R.passed.length ? `<div class="chips">${R.passed.map((id) => `<span class="chip no">${avatar(P(id), photos)} no en té cap</span>`).join('')}</div>` : ''}`;
      break;
    }
    case 'mini': h = miniStage(M); break;
    case 'pickRoom': h = `${who('')}<div class="sub">Està triant a quina estança anar… 🚗</div>`; break;
    case 'pickPlayer': h = `${who('')}<div class="sub">Està triant amb qui canviar-se de lloc… 🔀</div>`; break;
    case 'accuse':
      h = `<div class="kick">⚖️ Moment decisiu</div>${who('')}<h2 style="color:#ff8a7e">Farà una ACUSACIÓ!</h2><div class="sub">Si l'encerta, guanya la partida. Si falla… queda eliminat.</div>`;
      playOnce('sting'); say(N.accuse);
      break;
    case 'end': {
      let body;
      if (M && M.done) body = miniStage(M);
      else if (T.refute?.done) {
        const R = T.refute;
        body = `<div class="kick">Sospita de ${nm(R.by)}</div><div class="cards">${[R.sug.suspect, R.sug.room, R.sug.item].map((c) => cardHTML(c, { players: s.players, photos })).join('')}</div>
          <div class="sub">${R.shown ? `🤫 <b>${nm(R.who)}</b> li ha ensenyat una carta en secret` : "😱 Ningú no ha pogut ensenyar cap carta!"}</div>`;
      } else if (T.suerte) body = `<div style="font-size:6rem">${T.suerte.emoji}</div><div class="sub" style="max-width:50rem">${esc(T.suerte.text)}</div>`;
      else body = who('');
      h = `${body}<div class="muted" style="margin-top:1rem">${nm(T.pid)} pot fer servir una pista, acusar o acabar el torn</div>`;
      break;
    }
  }
  $('#stage').innerHTML = h;
}
function dicePips(v) {
  const map = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return Array.from({ length: 9 }, (_, i) => `<b style="visibility:${map[v].includes(i) ? 'visible' : 'hidden'}"></b>`).join('');
}
function miniStage(M) {
  const s = S;
  const chips = () => `<div class="chips">${s.players.map((p) => `<span class="chip ${(M.answered || []).includes(p.id) ? 'done' : ''}">${avatar(p, photos)} ${(M.answered || []).includes(p.id) ? '✅' : '…'}</span>`).join('')}</div>`;
  const timer = M.endsAt && !M.done ? `<div class="timer" data-end="${M.endsAt}"></div>` : '';
  if (M.kind === 'vote') {
    if (!M.done) return `${timer}<div class="kick">🗳️ Votació familiar · tothom vota al mòbil</div><div class="q-text">${esc(M.q)}</div>${chips()}`;
    const max = Math.max(1, ...Object.values(M.counts || {}));
    const bars = SUSPECTS.map((c) => {
      const n = M.counts[c.id] || 0;
      const pl = s.players.find((p) => p.char === c.id);
      return `<div class="vbar ${M.top.includes(c.id) ? 'top' : ''}"><div class="n">${n || ''}</div><div class="bar" style="height:${(n / max) * 70}%"></div>${avatar(pl || c.id, photos)}<div class="nm">${esc(c.short)}</div></div>`;
    }).join('');
    const tp = P(s.turn.pid);
    return `<div class="kick">🗳️ Resultat</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="vote-grid">${bars}</div>
      <div class="sub">${M.prize ? `🎉 ${esc(tp.name)} ha votat el mateix que la majoria i guanya 1 pista!` : `${esc(tp.name)} no ha coincidit amb la majoria`}</div>`;
  }
  if (M.kind === 'trivia') {
    const opts = M.opts.map((o, i) => `<div class="opt-b ${M.done ? (i === M.correct ? 'right' : 'wrong') : ''}"><span class="k">${'ABCD'[i]}</span>${esc(o)}</div>`).join('');
    if (!M.done) return `${timer}<div class="kick">❓ Trivial · el més ràpid a encertar guanya 1 pista</div><div class="q-text">${esc(M.q)}</div><div class="opts">${opts}</div>${chips()}`;
    return `<div class="kick">❓ Trivial</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="opts">${opts}</div>
      <div class="sub">${M.winner ? `⚡ ${nm(M.winner)} ha estat el més ràpid i guanya 1 pista!` : "Ningú no ho ha encertat 😅"}${M.right?.length > 1 ? `<br><span class="muted">També ho han encertat: ${M.right.slice(1).map(nm).join(', ')}</span>` : ''}</div>`;
  }
  if (M.kind === 'number') {
    if (!M.done) return `${timer}<div class="kick">🔢 Més a prop · qui s'acosti més guanya 1 pista</div><div class="q-text">${esc(M.q)}</div><div class="sub">Escriviu un número al mòbil</div>${chips()}`;
    return `<div class="kick">🔢 Més a prop</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="answer-big">${M.answer.toLocaleString('ca')} ${esc(M.unit)}</div>
      <div class="rank ${(M.ranking || []).length > 5 ? 'many' : ''}">${(M.ranking || []).map((r) => `<div>${avatar(P(r.id), photos)} ${nm(r.id)} <b>${Number(r.v).toLocaleString('ca')}</b></div>`).join('')}</div>`;
  }
  if (M.kind === 'reflex') {
    if (M.done) return `<div class="kick">⚡ Reflexos</div>${M.winner ? `<div class="who">${avatar(P(M.winner), photos)}<div style="text-align:left"><h2>${nm(M.winner)}</h2><div class="sub">${M.time} mil·lisegons! Guanya 1 pista</div></div></div>` : "<h2>Ningú no ha premut a temps</h2>"}`;
    if (!M.go) return `<div class="reflex wait"><div><div style="font-size:3rem">⚡ REFLEXOS ⚡</div><div style="font-size:2rem;font-weight:500;margin-top:1rem">Tothom amb el dit preparat…<br>Quan es posi <b style="color:#6fe0a5">VERD</b>, premeu el botó del mòbil!<br><span style="font-size:1.4rem;color:#ffb3ab">Si premeu abans, quedeu fora</span></div></div></div>`;
    return `<div class="reflex go">ARA!!</div>`;
  }
  return '';
}
setInterval(() => {
  $$('.timer[data-end]').forEach((t) => {
    const left = Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1000));
    if (t.textContent !== String(left)) { t.textContent = left; if (left <= 5 && left > 0) SFX.tick(); }
    t.classList.toggle('low', left <= 5);
  });
}, 250);

// ---------- EFECTES DE TORN ----------
function lowerThird(p, txt, sub) {
  const el = $('#lower');
  el.innerHTML = `${avatar(p, photos)}<div>${esc(txt)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 3200);
}
function turnEffects(prev) {
  const T = S.turn, PT = prev?.turn;
  if (!T) return;
  if (!PT || PT.id !== T.id) {
    const p = P(T.pid);
    SFX.ding();
    lowerThird(p, `Torn de ${p.name}`, `Torn ${T.n} · ${p.pistas} pist${p.pistas === 1 ? 'a' : 'es'}`);
    if (T.n === 1 && !PT) say(N.start);
    say(N.turn(p.char));
  }
  if (T.step === 'mini' && T.mini) {
    const pm = PT?.mini;
    if (!pm || pm.id !== T.mini.id) {
      const k = T.mini.kind;
      const t = { vote: ['🗳️', 'Votació familiar!'], trivia: ['❓', 'Trivial!'], reflex: ['⚡', 'Reflexos!'], number: ['🔢', 'Més a prop!'] }[k];
      queueScene({ kind: 'mini', emoji: t[0], title: t[1], id: 'mini' + T.mini.id });
      say(N.mini[k], k === 'reflex' ? null : T.mini.q);
    }
    if (T.mini.kind === 'reflex' && T.mini.go && !pm?.go) SFX.go();
  }
  if (T.mini?.done && PT?.mini && !PT.mini.done) {
    SFX.fanfare();
    const M = T.mini;
    const wn = M.kind === 'vote' ? (M.prize ? T.pid : null) : M.winner;
    const wc = wn && P(wn)?.char;
    if (M.kind === 'trivia') say(N.answerWas, M.opts[M.correct]);
    say(wc ? [N.name(wc), N.miniWin] : N.miniNone);
  }
}

// ================= ESCENES ANIMADES =================
let seenBanners = new Set();
const sq = [];
let sceneOn = false;
function handleBanners() {
  for (const b of S.banners || []) {
    if (seenBanners.has(b.id)) continue;
    seenBanners.add(b.id);
    if (Date.now() + clockOffset - b.ts > 25000) continue;
    if (b.kind === 'win') continue;
    queueScene(b);
  }
}
function queueScene(b) {
  sq.push(b);
  if (!sceneOn) nextScene();
}
const R = (a, b) => a + Math.random() * (b - a);
function nextScene() {
  // fora escenes velles, i res d'escenes en pausa o amb la partida acabada
  if (S?.paused || S?.phase === 'over') sq.length = 0;
  while (sq.length && Date.now() + clockOffset - (sq[0].ts || 0) > 15000) sq.shift();
  const b = sq.shift();
  const el = $('#scene');
  if (!b) { sceneOn = false; el.classList.add('out'); setTimeout(() => { if (!sceneOn) el.classList.add('hidden'); }, 380); return; }
  sceneOn = true;
  el.classList.remove('hidden', 'out');
  const hurry = sq.length >= 2 ? 0.6 : 1;
  const [html, ms] = buildScene(b);
  el.innerHTML = html;
  setTimeout(nextScene, ms * hurry);
}
const cardsOf = (sug) => `<div class="cards">${[sug.suspect, sug.room, sug.item].map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>`;
const pAv = (id, cls = '') => (P(id) ? avatar(P(id), photos, cls) : '');
function roomVars(room) { const r = CARD[room]; return r?.bg ? `--a:${r.bg[0]};--b:${r.bg[1]}` : ''; }

function buildScene(b) {
  switch (b.kind) {
    case 'sug': {
      const s = b.sug, sus = CARD[s.suspect], it = CARD[s.item], rm = CARD[s.room];
      const pl = S.players.find((p) => p.char === s.suspect);
      SFX.secret(); setTimeout(SFX.whoosh, 300); setTimeout(SFX.whoosh, 800);
      say(N.sug, N.think, N.name(s.suspect), N.room(s.room), N.item(s.item));
      return [`<div class="sc" style="${roomVars(s.room)}"><div class="sc-room">${roomSVG(s.room)}</div><div class="spot"></div>
        <div class="sc-kick">🔍 ${esc(b.title)}</div>
        <div class="row-c" style="margin:1.4rem 0">
          <div class="in-l">${avatar(pl || s.suspect, photos)}</div>
          <div class="prop spin d2">${it.emoji}</div>
        </div>
        <div class="sc-title" style="font-size:3.6rem">“Crec que ha estat ${esc(sus.art)}, ${esc(rm.a)}, ${esc(it.amb)}”</div>
        ${cardsOf(s)}</div>`, 7600];
    }
    case 'shown':
      SFX.secret(); setTimeout(SFX.whoosh, 900);
      say(N.shown);
      return [`<div class="sc"><div class="sc-big">🤫</div>
        <div class="sc-kick">Carta secreta</div>
        <div class="fly-wrap"><div class="in-l">${pAv(b.who)}</div><div class="cardback">?</div><div class="in-r">${pAv(b.by)}</div></div>
        <div class="sc-title" style="font-size:3.8rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4800];
    case 'none':
      playOnce('sting'); say(N.none);
      return [`<div class="sc" style="--a:#3a0d0d;--b:#0a0303"><div class="spot"></div><div class="sc-big">😱</div>
        <div class="prop in-d">😱</div><div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div>${b.sug ? cardsOf(b.sug) : ''}</div>`, 5600];
    case 'suerte': {
      SFX.magic();
      say(N.suerte, b.text);
      return [`<div class="sc" style="--a:#5a1d45;--b:#12051a">${sceneExtras(b.scene, b.pid, b)}
        <div class="flip3d"><div class="inner"><div class="face-b">🎁</div><div class="face-f"><div class="e">${b.dog ? `<span class="cdog">${avatar(b.dog, photos)}</span>` : b.emoji}</div><h3>Carta de la sort</h3><p>${esc(b.text)}</p></div></div></div></div>`, 7200];
    }
    case 'coco': {
      SFX.bark(); setTimeout(SFX.bark, 700);
      say(N.coco);
      let paws = '';
      for (let i = 0; i < 10; i++) paws += `<span style="left:${6 + i * 9}%;bottom:${i % 2 ? 0 : 1.4}rem;animation-delay:${0.3 + i * 0.3}s">🐾</span>`;
      return [`<div class="sc" style="--a:#5b3b1d;--b:#140b04"><div class="paws">${paws}</div><div class="runner">${avatar(b.dog || 'coco', photos)}</div>
        <div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4600];
    }
    case 'spy':
      SFX.secret();
      say(N.spy);
      return [`<div class="sc" style="--a:#1d3b5b;--b:#040b14"><div class="spot"></div>
        <div class="row-c"><div class="in-l">${pAv(b.by, 'sm')}</div><div style="position:relative">${pAv(b.who)}<div class="lupa" style="left:2rem;top:3rem">🔍</div></div></div>
        <div class="sc-title" style="font-size:3.8rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4400];
    case 'passage':
      SFX.whoosh();
      say(N.passage);
      return [`<div class="sc" style="${roomVars(b.room)}"><div class="sc-room">${roomSVG(b.room)}</div>
        <div class="door-frame"><div class="door"></div>${pAv(b.pid)}</div>
        <div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4400];
    case 'fail': {
      setTimeout(SFX.slam, 1200); playOnce('fail'); say(N.fail);
      return [`<div class="sc" style="--a:#4a0f0f;--b:#0d0202">
        <div style="position:relative;display:grid;place-items:center">${pAv(b.by)}<div class="bars"></div><div class="stamp">FALLADA!</div></div>
        <div class="sc-title shake">${esc(b.title)}</div>${b.acc ? cardsOf(b.acc) : ''}<div class="sc-text">${esc(b.text)}</div></div>`, 8000];
    }
    case 'mini':
      SFX.magic();
      return [`<div class="sc" style="--a:#24306e;--b:#05071a">
        <div class="mini-splash">${b.emoji}</div><div class="sc-title">${esc(b.title)}</div><div class="sc-text">Tothom al mòbil! 📱</div></div>`, 2300];
  }
  return [`<div class="sc"><div class="sc-title">${esc(b.title || '')}</div><div class="sc-text">${esc(b.text || '')}</div></div>`, 4000];
}

// petites animacions segons el tipus de carta de la sort
function sceneExtras(kind, pid, b) {
  const me = pid ? P(pid) : null;
  switch (kind) {
    case 'coco': return `<div class="runner">${avatar('coco', photos)}</div>`;
    // la Rita i els altres gossos: un per cada costat, que no es trobin mai!
    case 'dog': return `<div class="runner">${avatar(b?.dog || 'rita', photos)}</div><div class="runner rev" style="animation-delay:.6s">${avatar(b?.dog2 || ['coco', 'pluto', 'nupi', 'beti'].filter((d) => d !== b?.dog)[Math.floor(Math.random() * 3)], photos)}</div>`;
    case 'car': return `<div class="runner" style="font-size:12rem">🚗💨</div>`;
    case 'walk': return `<div class="runner rev">${me ? avatar(me, photos) : '🚶'}</div>`;
    case 'sleep': return [0, 1, 2].map((i) => `<div class="zz" style="left:${8 + i * 6}%;top:78%;animation-delay:${i * 0.8}s">Z</div>`).join('');
    case 'gift': case 'spy': case 'door': {
      const em = { gift: ['🎁', '✨', '⭐', '🎉'], spy: ['👀', '🔍', '❓'], door: ['🚪', '✨'] }[kind];
      let h = '';
      for (let i = 0; i < 14; i++) h += `<div class="spark" style="left:${R(5, 95)}%;top:${R(10, 90)}%;animation-delay:${R(0, 1.6)}s">${em[i % em.length]}</div>`;
      return h;
    }
    case 'all': return S.players.map((p, i) => `<div class="runner" style="animation-delay:${i * 0.35}s;bottom:${3 + (i % 3) * 7}vh">${avatar(p, photos)}</div>`).join('');
  }
  return '';
}

// ---------- algú passeja per l'escenari de tant en tant ----------
const WALK_LINES = {
  joananton: ['Jo ja sé qui ha estat…', 'Ho estic veient tot des de l\'iMac', 'Fred, fred… calent, calent!', 'No us ho diré pas', 'Qui m\'ha tocat l\'iMac?'],
  rita: ['Grrr… on és en Coco?', 'Només vull la Beti!', 'Guau! 🐾', 'Jo no he estat!'],
  beti: ['Guau! 🐾', 'On és la Rita?', 'Algú té galetes?'],
  coco: ['Guau! 🐾', 'La Rita em fa por…', 'Jo no he estat!', 'Vull el meu os!'],
  pluto: ['Guau! 🐾', 'Anem a passejar?', 'Ensumo alguna cosa…'],
  nupi: ['Guau! Guau!', 'Sóc petita però ho vigilo tot', 'Grrr…'],
  rosita: ['No fotis!', 'Qui vol més canelons?', 'Que vaig ben pintada?', 'No fotis, no fotis…'],
  cristina: ['Rita, quieta!', 'Tanqueu les portes, que hi ha gossos!', 'Jo tinc feina amb la Martina'],
  martina: ['Jo ho he vist tot…', 'Algú ha vist en Coco?', 'La mama i jo tenim reunió'],
  joan: ['Elemental!', 'Coco, vine!', 'Anem a La Trapa?'],
  mariona: ['Això no quadra…', 'Ho tinc tot apuntat', 'Pluto, Nupi, aquí!'],
  david: ["Heu provat d'apagar i tornar a engegar?", 'Ja us arreglo el wifi', 'Nupi, vine!'],
  bernat: ['Això ho arreglo en un moment', 'On és el meu tornavís?', 'Qui ha espatllat la porta?'],
  ori: ['Obre la boca…', 'Us heu rentat les dents?', 'Quin somriure més sospitós'],
};
function walkerTick() {
  setTimeout(walkerTick, R(28000, 50000));
  if (!S || S.phase !== 'turn' || sceneOn || document.hidden) return;
  const pool = [...new Set(['joananton', 'rita', 'beti', 'coco', 'pluto', 'nupi', ...SUSPECTS.map((x) => x.id).filter((id) => !S.players.find((p) => p.char === id))])];
  const id = pool[Math.floor(Math.random() * pool.length)];
  const lines = WALK_LINES[id] || ['Hmm…'];
  const w = $('#walker');
  w.className = 'walker';
  void w.offsetWidth;
  w.innerHTML = `<div class="bubble">${esc(lines[Math.floor(Math.random() * lines.length)])}</div>${avatar(id, photos)}`;
  w.className = 'walker go' + (Math.random() < 0.5 ? ' rev' : '');
  if (['rita', 'beti', 'coco', 'pluto', 'nupi'].includes(id)) setTimeout(SFX.bark, 6000);
}
setTimeout(walkerTick, 20000);

// ================= FINAL =================
function renderOver() {
  const s = S;
  const k = s.games + '|' + s.winner;
  if (overShown === k) return;
  overShown = k;
  const w = s.winner && P(s.winner);
  const sol = s.solution;
  const culprit = CARD[sol.suspect], room = CARD[sol.room], item = CARD[sol.item];
  const cpl = s.players.find((p) => p.char === sol.suspect);
  $('#over').innerHTML = `
    ${w ? `<div class="crown">👑</div>${avatar(w, photos)}<h1 class="title-font gold">${esc(w.name)} ha resolt el misteri!</h1>`
        : `<div style="font-size:8rem">🤷</div><h1 class="title-font gold">Ningú no ha resolt el misteri!</h1>`}
    <div class="story">${esc(CASE().title)}: ho va fer <b>${esc(culprit.art)}</b>, ${esc(room.a)}, ${esc(item.amb)}!</div>
    <div class="cards">${[sol.suspect, sol.room, sol.item].map((c, i) => cardHTML(c, { players: s.players, photos, cls: 'flip', attrs: `style="animation-delay:${0.6 + i * 0.7}s"` })).join('')}</div>
    <div style="position:relative;display:flex;align-items:center;gap:1.4rem;font-size:1.6rem" class="culprit">${avatar(cpl || sol.suspect, photos)}<span>El culpable!</span></div>
    <button class="btn big" id="bAgain">🔁 Jugar una altra partida</button>`;
  $('#bAgain').onclick = () => net.act('restart');
  stopVoice();
  playOnce('sting');
  setTimeout(() => { playOnce(w ? 'victory' : 'fail'); if (w) confetti(); }, 1800);
  say(w ? N.win(w.char) : N.nowin, N.culprit, N.name(sol.suspect), N.room(sol.room), N.item(sol.item));
  setTimeout(() => { if (S.phase === 'over') playLoop('lobby'); }, 12000);
}

// ================= CONFETI I NEU =================
const BH = { $, esc, avatar, colorOf, say, sayNow, stopVoice, playLoop, dicePips: (v) => dicePips(v), drawCache, get photos() { return photos; }, get net() { return net; }, clockOffset: () => clockOffset, playOnce, confetti: () => confetti(), SFX, musicOn: () => audioPrefs.music };
setInterval(() => { if (S && S.phase === 'bingo') renderBingo(S, BH); if (S && S.phase === 'quiz') renderQuiz(S, BH); if (S && S.phase === 'party') renderParty(S, null, BH, false, true); }, 500);
function confetti() {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#f5c451', '#e2463f', '#3fbf7f', '#4f6bd8', '#ffffff', '#ec407a'];
  const ps = Array.from({ length: 260 }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, s: 6 + Math.random() * 8, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  (function f(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t - t0 < 7000) requestAnimationFrame(f); else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}
(function snow() {
  const cv = $('#snow'), ctx = cv.getContext('2d');
  const fl = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.5, v: .0004 + Math.random() * .0012, d: Math.random() * 6 }));
  const rs = () => { cv.width = innerWidth; cv.height = innerHeight; };
  rs(); addEventListener('resize', rs);
  (function f() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#ffffff55';
    for (const p of fl) { p.y += p.v; p.d += .01; if (p.y > 1) p.y = -.02; ctx.beginPath(); ctx.arc((p.x + Math.sin(p.d) * .01) * cv.width, p.y * cv.height, p.r, 0, 6.28); ctx.fill(); }
    requestAnimationFrame(f);
  })();
})();
