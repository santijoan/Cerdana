import { SONG } from './shared/songs.js';
import { partyView, partyBind } from './games/party-phone.js';
import { PARTY_INFO } from './games/common.js';
import { SUSPECTS, ITEMS, ROOMS, CARD, PASSAGE_POS, PLAYABLE } from './shared/data.js';
import { $, $$, esc, connect, avatar, colorOf, cardHTML, spaceLabel, toast, keepAwake, sugText, SUS } from './shared/client.js';
import { roomSVG } from './shared/rooms.js';

const code = (location.pathname.match(/\/p\/([A-Za-z]{4})/) || [])[1]?.toUpperCase();
let pid = localStorage.pid;
if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 12); localStorage.pid = pid; }

let S = null, photos = {}, net = null, clockOffset = 0;
const ui = { tab: 'joc', chosen: null, sel: {}, mode: null, dismissed: localStorage['dis_' + code] || '', num: '' };
let pendingPhoto = null;

const main = $('#main');
const vib = (p) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch {} }; // sense haver tocat la pantalla, el navegador ho bloqueja (i avisa a la consola)

if (!code) {
  main.innerHTML = `<div class="stack center" style="margin-top:18vh"><div class="big-emoji">🕵️</div><h1>Misterio en Úbeda</h1>
    <p class="muted">Escribe el código que sale en la tele</p>
    <input id="c" maxlength="4" autocomplete="off" style="font:700 2em Fredoka;text-transform:uppercase;letter-spacing:.3em;text-align:center;padding:12px;border-radius:14px;border:2px solid var(--line);background:#0006;color:#fff">
    <button class="btn green" id="go">Entrar</button></div>`;
  const go = () => { const c = $('#c').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.href = '/p/' + c; else toast('El código tiene 4 letras'); };
  $('#go').onclick = go;
  $('#c').onkeydown = (e) => e.key === 'Enter' && go();
} else {
  main.innerHTML = '<div class="center muted" style="margin-top:30vh">Conectando…</div>';
  net = connect(code, 'player', pid, {
    onState: (s) => {
      // si aquest mòbil ha ocupat el lloc d'un jugador ("Sóc jo!"), adopta la seva identitat
      if (s.me && s.me.id !== pid) { pid = s.me.id; try { localStorage.pid = pid; } catch {} lastKey = ''; }
      clockOffset = s.now - Date.now(); const prev = S; S = s; render(prev);
    },
    onPhotos: (p) => { Object.assign(photos, p); if (S) { lastKey = ''; render(S); } },
    onDraws: (d) => { Object.assign(drawCache, d); if (S) { lastKey = ''; render(S); } },
    onStatus: (ok) => { $('#conn').classList.toggle('hidden', ok); if (!ok) PH._asked.clear(); },
    onError: (e) => toast(e),
  });
  document.addEventListener('click', () => keepAwake(), { once: true });
}

// ---------------- foto ----------------
$('#photoInput').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const size = 192;
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const s = Math.min(img.width, img.height);
    cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    const data = cv.toDataURL('image/jpeg', 0.75);
    if (me()) net.send({ t: 'photo', data });
    else { pendingPhoto = data; lastKey = ''; render(S); }
  } catch { toast('No se ha podido usar la foto'); }
  e.target.value = '';
};
const takePhoto = () => $('#photoInput').click();

// ---------------- ajudes ----------------
const me = () => S?.players.find((p) => p.id === pid);
// en parelles (Misteri, bingos, trivial) es juga amb el "seient" de la parella
const sid = () => S?.me?.seat || pid;
const seat = () => S?.players.find((p) => p.id === sid()) || me();
const gan = (p) => (p?.mates?.length ? 'Han' : 'Ha');
const P = (id) => S.players.find((p) => p.id === id);
const nm = (id) => esc(P(id)?.name || '?');
const act = (a, extra) => net.act(a, extra);
const isKnown = (c) => S.me && (S.me.hand.includes(c) || S.me.seen[c]);
const mark = (c) => S.me?.notes?.[c] || '';
// 'en la cocina' → 'a la cocina' / 'en el salón' → 'al salón'
const toRoom = (a) => String(a || '').replace(/^en el /, 'al ').replace(/^en /, 'a ');
const roomOf = (pos) => (S.board[pos]?.type === 'room' ? S.board[pos].room : null);

// ---------------- render principal ----------------
let lastKey = '';
function render(prev) {
  const s = S, m = me();
  const inGame = m && s.phase !== 'lobby';
  $('#tabs').classList.toggle('hidden', !inGame || s.phase === 'intro');
  $('#hdr').classList.toggle('hidden', !m);
  if (m) renderHeader();
  notify(prev);
  if (s.phase === 'over' && prev?.phase !== 'over') ui.tab = 'joc'; // en acabar, tothom veu el final (després pot mirar la libreta i l'historial)

  let h;
  if (!m) h = s.phase === 'lobby' ? joinView() : reclaimView();
  else if (s.paused && ['turn', 'bingo', 'quiz', 'party'].includes(s.phase)) h = `<div class="center stack" style="margin-top:16vh"><div class="big-emoji">⏸️</div><h2>Partida en pausa</h2><p class="muted">Cuando la tele la vuelva a poner en marcha, seguiréis donde estabais. Podéis bloquear el móvil tranquilamente: todo queda guardado.</p></div>`;
  else if (s.phase === 'party' || s.phase === 'partyOver') h = partyView(S, PH);
  else if (s.phase === 'bingo' || s.phase === 'bingoOver') h = bingoView();
  else if (s.phase === 'quiz' || s.phase === 'quizOver') h = quizView();
  else if (s.phase === 'lobby') h = lobbyView();
  else if (s.phase === 'intro') h = introView();
  else if (s.phase === 'over' && ui.tab === 'joc') h = overView();
  else h = { joc: gameView, cartes: handView, llibreta: notesView, historial: historyView }[ui.tab]();
  const screenKey = [s.phase, ui.tab, s.turn?.id, s.turn?.step, s.turn?.pid === sid()].join('|');
  if (h !== lastKey) {
    const focused = document.activeElement?.id;
    main.innerHTML = h; lastKey = h; bind(); tickCd();
    if (focused === 'numIn' || focused === 'gname') { const n = $('#' + focused); if (n) { n.focus(); try { if (focused === 'gname') n.setSelectionRange(n.value.length, n.value.length); } catch {} } }
  }
  if (screenKey !== ui.screenKey) { ui.screenKey = screenKey; window.scrollTo(0, 0); }
  renderModal();
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $('#tabs').classList.toggle('hidden', !me() || ['lobby', 'intro', 'bingo', 'bingoOver', 'quiz', 'quizOver', 'party', 'partyOver'].includes(s.phase));
}
$$('#tabs button').forEach((b) => (b.onclick = () => { ui.tab = b.dataset.tab; b.classList.remove('dot'); render(S); window.scrollTo(0, 0); }));

function renderHeader() {
  const s = S, m = ['lobby'].includes(s.phase) ? me() : seat();
  const myTurn = s.phase === 'turn' && s.turn?.pid === sid();
  const h = `${avatar(m, photos)}<div class="grow"><div class="nm">${esc(m.name)}</div>
    <div class="meta">${s.phase === 'turn' || s.phase === 'over' ? `🔍 ${m.pistas} pista${m.pistas === 1 ? '' : 's'} · 🃏 ${m.handCount} cartas${m.out ? ` · ❌ ${m.mates?.length ? 'eliminados' : 'eliminado'}` : ''}` : `Partida ${esc(code)}`}${s.phase !== 'lobby' && m.mates?.length ? (m.mates.length > 1 ? ' · 👫 en trío' : ' · 👫 en pareja') : ''}</div></div>
    ${myTurn ? '<span class="turnpill">¡Te toca!</span>' : ''}`;
  if ($('#hdr')._h !== h) { $('#hdr').innerHTML = h; $('#hdr')._h = h; }
}

// avisos (vibració)
function notify(prev) {
  const s = S, T = s.turn, PT = prev?.turn;
  if (!T || s.phase !== 'turn') return;
  if (T.pid === sid() && (!PT || PT.id !== T.id)) { vib([100, 60, 100]); ui.tab = 'joc'; ui.mode = null; ui.sel = {}; }
  if (T.step === 'refute' && T.refute?.who === sid() && !(PT?.step === 'refute' && PT.refute?.id === T.refute.id)) { vib([200, 80, 200]); ui.tab = 'joc'; }
  if (T.step === 'mini' && (!PT || PT.mini?.id !== T.mini.id)) { vib(80); ui.tab = 'joc'; ui.num = ''; }
  if (T.mini?.kind === 'reflex' && T.mini.go && !PT?.mini?.go) vib(150);
  if (T.step !== PT?.step) { if (!['suggest', 'accuse'].includes(T.step)) ui.sel = {}; ui.mode = null; }
  if (S.history.length > (prev?.history?.length || 0) && ui.tab !== 'historial') $('#tabs [data-tab="historial"]')?.classList.add('dot');
}

// ---------------- vistes ----------------
function joinView() {
  const taken = Object.fromEntries(S.players.map((p) => [p.char, p]));
  const list = SUSPECTS.filter((c) => S.allowed.includes(c.id) && PLAYABLE.includes(c.id));
  const ch = ui.chosen && S.allowed.includes(ui.chosen) && !taken[ui.chosen] ? ui.chosen : null;
  return `<div class="center"><div class="big-emoji">🕵️</div><h1>Misterio en Úbeda</h1><p class="muted">¿Quién eres tú?</p></div>
    <div class="chars">${list.map((c) => `<button class="char ${ch === c.id ? 'sel' : ''}" data-char="${c.id}" ${taken[c.id] ? 'disabled' : ''} style="--c:${c.color}">
      ${avatar(c.id, photos)}<b>${esc(c.short)}</b>${taken[c.id] ? (taken[c.id].connected ? '<small>ya está cogido</small>' : '<small>desconectado</small>') : ''}</button>`).join('')}</div>
    ${list.some((c) => taken[c.id] && !taken[c.id].connected) ? `<p class="muted center" style="margin-top:14px">¿Ya te habías apuntado con otro móvil? Tócalo aquí:</p><div class="row">${list.filter((c) => taken[c.id] && !taken[c.id].connected).map((c) => `<button class="btn ghost sm" data-reclaim="${taken[c.id].id}">Soy ${esc(c.short)}</button>`).join('')}</div>` : ''}
    ${ch ? `<div class="panel" style="margin-top:16px">
      <div class="me-av">${pendingPhoto ? `<span class="av" style="--c:${SUS[ch].color}"><img src="${pendingPhoto}"></span>` : avatar(ch, photos)}</div>
      <div class="stack"><button class="btn ghost" data-act="photo">📸 ${pendingPhoto ? 'Repetir la foto' : 'Hazte una foto (opcional)'}</button>
      <button class="btn green" data-act="join">¡Entrar como ${esc(SUS[ch].short)}!</button></div></div>` : ''}
    <div class="panel" style="margin-top:16px">${ui.guest ? `<h3 style="margin-top:0">👤 Entrar como invitado</h3>
      <div class="stack"><input id="gname" class="num-in" type="text" maxlength="14" autocomplete="off" placeholder="¿Cómo te llamas?" value="${esc(ui.gname || '')}">
      <button class="btn green" data-act="joinGuest">Entrar</button></div><p class="muted" style="margin-bottom:0">Los invitados juegan a todos los juegos, también al Misterio (como detectives).</p>`
      : `<button class="btn ghost" data-act="guest">👤 No soy de la familia: entrar como invitado</button>`}</div>`;
}

// Partida començada i aquest mòbil no és de cap jugador: pot ocupar el lloc d'algú desconnectat
function reclaimView() {
  const off = S.players.filter((p) => !p.connected);
  return `<div class="center"><div class="big-emoji">🕵️</div><h1>La partida ya ha empezado</h1>
    <p class="muted">${off.length ? 'Si ya jugabas con otro móvil (o has cambiado de móvil), toca tu personaje para continuar:' : 'Todos los jugadores están conectados. ¡Espera a la próxima partida!'}</p></div>
    <div class="chars">${off.map((p) => ({ ...p, mates: undefined, name: p.ownName || p.name })).map((p) => `<button class="char" data-reclaim="${p.id}" style="--c:${colorOf(p)}">${avatar(p, photos)}<b>${esc(p.name)}</b><small>¡Soy yo!</small></button>`).join('')}</div>`;
}

function quizView() {
  const Z = S.quiz; if (!Z) return '';
  const rank = S.players.filter((p) => !p.partnerOf).sort((a, b) => (Z.scores[b.id] || 0) - (Z.scores[a.id] || 0));
  const myPts = Z.scores[sid()] || 0, pos = rank.findIndex((p) => p.id === sid()) + 1;
  if (S.phase === 'quizOver') return `<div class="center"><div class="big-emoji">${(Z.winners || [Z.winner]).includes(sid()) ? '🏆' : '❓'}</div><h1>${(Z.winners || [Z.winner]).includes(sid()) ? (P(sid())?.mates?.length ? '¡Habéis ganado el trivial!' : '¡Has ganado el trivial!') : P(Z.winner) ? `¡${gan(P(Z.winner))} ganado ${esc(P(Z.winner).name)}!` : 'Fin del trivial'}</h1><p class="muted">Has quedado en el puesto ${pos}º con ${myPts} puntos</p></div>`;
  const c = Z.cur;
  const head = `<div class="panel center" style="padding:8px"><b>❓ Trivial</b> · ${myPts} puntos · ${pos}º</div>`;
  if (!c) return head + '<p class="center muted" style="margin-top:20vh">Mira la tele: ¡empieza enseguida! 📺</p>';
  const mine = S.myQuiz;
  if (c.state === 'show') {
    const g = c.gain?.[sid()];
    return head + `<div class="center" style="margin-top:12vh"><div class="big-emoji">${g ? '🎉' : mine === undefined ? '⏰' : '😅'}</div><h2>${g ? `¡+${g} puntos!` : mine === undefined ? 'No has respondido a tiempo' : c.kind === 'vote' ? 'Esta vez no' : 'Respuesta incorrecta'}</h2>${c.kind === 'trivia' ? `<p>Era: <b>${esc(c.answer)}</b></p>` : ''}</div>`;
  }
  if (mine !== undefined) return head + `<div class="center" style="margin-top:14vh"><div class="big-emoji">✅</div><h2>Respuesta enviada</h2><p class="muted">Mira la tele 📺</p></div>`;
  if (c.kind === 'trivia') return head + `<h2 class="center" style="font-size:19px">${esc(c.q)}</h2><div class="stack">${c.opts.map((o, i) => `<button class="btn qz-ans" data-q="${i}" style="--c:${['#e8505b', '#3d8bfd', '#f5a524', '#22b07d'][i]}"><span class="k">${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>`;
  return head + `<h2 class="center" style="font-size:19px">🗳️ ${esc(c.q)}</h2><div class="chars">${SUSPECTS.map((x) => `<button class="char" data-qv="${x.id}" style="--c:${x.color}">${avatar(x.id, photos)}<b>${esc(x.short)}</b></button>`).join('')}</div>`;
}

function numView(B, my) {
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) { clearTimeout(numView._t); numView._t = setTimeout(() => { lastKey = ''; render(S); }, my.lock - (Date.now() + clockOffset) + 150); }
  const cur = B.cur;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">🔢 Tu cartón</h2>
      ${cur ? `<div class="num-now">Ha salido el <b>${cur.id}</b></div>` : '<p class="muted">Mira la tele: empieza enseguida 🎱</p>'}
      ${B.line ? `<div class="muted">🎉 Línea: ${esc(P(B.line)?.name || '')}</div>` : '<div class="muted">Fila entera = LÍNEA · Todo = BINGO</div>'}</div>
    ${locked ? '<p class="center" style="color:#ff8a7e"><b>🙈 ¡Ese número no ha salido! Espera 5 segundos…</b></p>' : ''}
    <div class="num-card ${locked ? 'locked' : ''}">${my.card.map((n, i) => n === null ? '<span class="ncell blank"></span>' : `<button class="ncell ${my.marks[i] ? 'on' : ''}" data-bmark="${i}">${n}</button>`).join('')}</div>
    <p class="center muted" style="margin-top:10px">Últimos: ${B.played.slice(-5).reverse().join(' · ') || '—'}</p>`;
}

// ---------------- BINGO MUSICAL ----------------
function bingoView() {
  const B = S.bingo, my = S.myBingo;
  if (!B || !my) return `<div class="center" style="margin-top:20vh"><div class="big-emoji">🎵</div><h2>Bingo en marcha</h2><p class="muted">Espera a la próxima partida</p></div>`;
  if (S.phase === 'bingoOver') {
    const w = P(B.winner), won = (B.winners?.length ? B.winners : [B.winner]).includes(sid());
    return `<div class="center"><div class="big-emoji">${won ? '🏆' : '🎶'}</div><h1>${won ? (P(sid())?.mates?.length ? '¡Habéis ganado el bingo!' : '¡Has ganado el bingo!') : w ? `¡${gan(w)} ganado ${esc(w.name)}!` : 'Fin del bingo'}</h1>
      <p class="muted">Has marcado ${my.marks.filter(Boolean).length} de ${B.num ? '15 números' : B.pelis ? '12 películas' : '12 canciones'}</p></div>`;
  }
  if (B.num) return numView(B, my);
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) { clearTimeout(bingoView._t); bingoView._t = setTimeout(() => { lastKey = ''; render(S); }, my.lock - (Date.now() + clockOffset) + 150); }
  const cur = B.cur;
  const head = !cur ? (B.pelis ? '<p class="center muted">Mira la tele: enseguida empieza la primera película 🍿</p>' : '<p class="center muted">Mira la tele: enseguida empieza la primera canción 🎵</p>')
    : cur.id ? `<p class="center">${B.pelis ? 'Era' : 'Ha sonado'}: <b>${SONG[cur.id].emoji} ${esc(SONG[cur.id].title)}</b></p>`
    : B.pelis ? `<p class="center"><b>🍿 Película ${cur.n}…</b> ¿La tienes en el cartón?</p>`
    : `<p class="center"><b>🎧 Suena la canción ${cur.n}…</b> ¿La tienes en el cartón?</p>`;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">${B.pelis ? '🍿' : '🎵'} Tu cartón</h2>${head}
      ${B.line ? `<div class="muted">🎉 Línea: ${esc(P(B.line)?.name || '')}</div>` : '<div class="muted">Fila o columna = LÍNEA · Todas = BINGO · ¡Márcalas tú: no se marcan solas!</div>'}</div>
    ${locked ? `<p class="center" style="color:#ff8a7e"><b>🙈 ¡Esa todavía no ${B.pelis ? 'había salido' : 'había sonado'}! Espera 5 segundos…</b></p>` : ''}
    <div class="bingo-card ${locked ? 'locked' : ''}">${my.card.map((id, i) => `<button class="bcell ${my.marks[i] ? 'on' : ''}" data-bmark="${i}"><span class="e">${SONG[id].emoji}</span><span class="t${/[^\s(]{11,}/.test(SONG[id].title) ? ' lw' : ''}">${esc(SONG[id].title)}</span>${SONG[id].artist ? `<small class="ar">${esc(SONG[id].artist)}</small>` : ''}${my.marks[i] ? '<span class="stamp">✔</span>' : ''}</button>`).join('')}</div>`;
}

function lobbyView() {
  const m = me();
  return `<div class="center stack" style="margin-top:6vh"><div class="me-av">${avatar(m, photos)}</div>
    <h1>¡Hola, ${esc(m.name)}!</h1><p class="muted">Ya estás dentro. Mira la tele 📺</p>
    <button class="btn ghost" data-act="photo">📸 ${photos[m.id] ? 'Cambiar mi foto' : 'Hazte una foto'}</button>
    <div class="panel"><b>${S.players.length}</b> jugador${S.players.length === 1 ? '' : 'es'}: ${S.players.map((p) => esc(p.name)).join(', ')}</div>
    ${S.teamMode === 'parelles' ? ((g) => `<div class="panel">👫 <b>Jugáis por parejas.</b> ${g && g.length > 1 ? `Tu pareja: <b>${g.filter((id) => id !== pid).map((id) => esc(P(id)?.name || '')).join(' y ')}</b>` : 'Todavía no tienes pareja: se hará al empezar.'}<br><small class="muted">La pareja la puedes cambiar desde la tele.</small></div>`)((S.pairs || []).find((x) => x.includes(pid))) : ''}
    <button class="btn" data-act="start" ${S.players.length < ((S.mode || 'misteri') === 'misteri' ? 2 : 1) ? 'disabled' : ''}>🚀 Empezar la partida</button>
    <button class="btn ghost sm" data-act="leave" style="align-self:center">Cambiar de personaje</button></div>
    ${(S.mode || 'misteri') === 'misteri' ? HOWTO : PARTY_INFO[S.mode] ? `<div class="panel howto"><h2>${PARTY_INFO[S.mode].emoji} ${esc(PARTY_INFO[S.mode].name)}</h2><p>${esc(PARTY_INFO[S.mode].desc)}</p></div>` : ''}`;
}
const HOWTO = `<div class="panel howto"><h2>📖 Cómo se juega</h2><ol>
  <li>🕵️ Algo ha pasado en el piso de Úbeda. Hay que descubrir <b>quién</b> lo ha hecho, <b>dónde</b> (en qué habitación) y <b>con qué</b>. Coco ya lo sabe… ¡pero no lo dirá! 🐩</li>
  <li>🃏 En el móvil tendrás unas <b>cartas secretas</b>. Las que tienes tú <b>no</b> son la solución.</li>
  <li>🎲 En tu turno, tira el dado y elige hacia dónde vas por el piso. Si entras en una habitación, haz una <b>sospecha</b>.</li>
  <li>🤫 Si alguien tiene una carta de tu sospecha, te la enseñará en secreto. Si te toca a ti, elige cuál enseñas.</li>
  <li>📒 Lo tienes todo apuntado en la <b>Libreta</b>. Mira también el <b>Historial</b>.</li>
  <li>🎁 Casillas especiales: suerte, votaciones, trivial, reflejos… gana <b>pistas</b> para espiar cartas.</li>
  <li>⚖️ Cuando lo tengas claro, <b>acusa</b>. Si aciertas, ganas; si fallas, ¡quedas eliminado!</li>
</ol></div>`;

function introView() {
  return `<h1>Tus cartas secretas</h1>
    <p>Estas cartas las tienes <b>tú</b>, así que <b>NO</b> pueden ser la solución. Ya están tachadas en tu libreta 📒.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>
    <p class="muted center">🤫 ¡Que no te las vean!</p>
    <p class="muted center">📺 Mirad la tele: cuando acabe la historia, empezará la partida.</p>
    <div style="margin-top:16px">${HOWTO}</div>`;
}

function handView() {
  return `<h2>🃏 Mis cartas</h2><p class="muted">Si alguien sospecha de una de estas, se la tendrás que enseñar.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>`;
}

function pickGrid(kind, list, selKey) {
  return `<div class="pick">${list.map((c) => {
    const known = isKnown(c.id), mk = mark(c.id);
    const pl = S.players.find((p) => p.char === c.id);
    const pic = kind === 'suspect' ? avatar(pl ? { ...pl, mates: undefined } : c.id, photos) : kind === 'room' ? `<span class="rpic">${roomSVG(c.id)}</span>` : `<span class="e">${c.emoji}</span>`;
    return `<button class="pk k-${kind} ${ui.sel[selKey] === c.id ? 'sel' : ''} ${known || mk === '❌' ? 'known' : mk === '❓' ? 'maybe' : mk === '✅' ? 'yes' : ''}" data-sel="${selKey}" data-v="${c.id}">${pic}${esc(c.short || c.name)}</button>`;
  }).join('')}</div>`;
}
const roomHead = (room, title) => `<div class="room-head">${roomSVG(room)}<div class="rh-t"><h2>${title}</h2><small>${esc(CARD[room].desc || '')}</small></div></div>`;

function gameView() {
  const s = S, T = s.turn, m = seat();
  const myTurn = T.pid === sid();
  const cur = P(T.pid);
  const room = roomOf(m.pos);

  // Em toca ensenyar una carta
  if (T.step === 'refute' && T.refute.who === sid()) {
    const R = T.refute;
    return `<div class="panel hot"><h2>🤫 ¡Tienes que enseñarle una carta a ${nm(R.by)}!</h2>
      <p>${nm(R.by)} sospecha: <b>${esc(sugText(R.sug))}</b></p><p>Tienes ${R.matches.length === 1 ? 'esta carta' : 'estas cartas'}. Elige cuál le enseñas (solo la verá en su móvil):</p>
      <div class="hand">${R.matches.map((c) => cardHTML(c, { players: s.players, photos, attrs: `data-refute="${c}" role="button"` })).join('')}</div></div>`;
  }
  // Minijoc (tothom)
  if (T.step === 'mini') return miniView(T.mini);

  if (!myTurn) {
    let what = '';
    switch (T.step) {
      case 'start': what = 'Está a punto de tirar el dado 🎲'; break;
      case 'choose': what = `Ha sacado un ${T.roll.v} y elige hacia dónde va`; break;
      case 'suggest': what = 'Está pensando su sospecha 🤔'; break;
      case 'refute': what = `${nm(T.refute.who)} está eligiendo qué carta enseña 🤫`; break;
      case 'accuse': what = '⚖️ ¡Está haciendo una ACUSACIÓN!'; break;
      case 'pickRoom': case 'pickPlayer': what = 'Está decidiendo…'; break;
      case 'end': what = 'Está acabando su turno'; break;
    }
    return `<div class="panel center"><div class="me-av">${avatar(cur, photos)}</div><h2>Turno de ${esc(cur.name)}</h2><p class="muted">${what}</p></div>
      ${m.out ? '<div class="panel">❌ Te has equivocado en la acusación: ya no puedes ganar, pero sigues enseñando cartas cuando te las pidan.</div>' : ''}
      <p class="muted center">Mira la tele 📺 · Apunta lo que descubras en la 📒 Libreta</p>`;
  }

  // ---- el meu torn ----
  if (ui.mode === 'pista') {
    const others = s.players.filter((p) => !p.partnerOf && p.id !== sid() && p.handCount > 0);
    return `<h2>🔍 Usar una pista</h2><p>Elige a quién quieres espiar. Verás en secreto una de sus cartas (si puede ser, una que no hayas visto).</p>
      <div class="stack">${others.map((p) => `<button class="btn ghost dir-btn" data-pista="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${p.handCount} cartas</small></span></button>`).join('')}
      <button class="btn ghost" data-act="cancelMode">Volver</button></div>`;
  }
  if (T.step === 'accuse') {
    const ok = ui.sel.as && ui.sel.ai && ui.sel.ar;
    return `<div class="panel hot"><h2>⚖️ Acusación final</h2><p>Si aciertas, <b>¡ganas!</b> Si fallas, quedas eliminado. Piénsatelo bien…</p></div>
      <h3>¿Quién?</h3>${pickGrid('suspect', SUSPECTS, 'as')}
      <h3>¿Dónde?</h3>${pickGrid('room', ROOMS, 'ar')}
      <h3>¿Con qué?</h3>${pickGrid('item', ITEMS, 'ai')}
      <div class="stack" style="margin-top:16px"><button class="btn red" data-act="accuse" ${ok ? '' : 'disabled'}>⚖️ ¡Acuso!</button>
      <button class="btn ghost" data-act="accuseCancel">Mejor no, volver</button></div>`;
  }

  const extra = () => `<div class="row" style="margin-top:12px">
      ${!T.usedPista && m.pistas > 0 ? `<button class="btn ghost" data-act="pistaMode">🔍 Usar una pista (${m.pistas})</button>` : ''}
      ${!m.out ? '<button class="btn ghost" data-act="accuseOpen">⚖️ Acusar</button>' : ''}</div>`;

  switch (T.step) {
    case 'start': {
      const passTo = room && PASSAGE_POS[m.pos] !== undefined ? roomOf(PASSAGE_POS[m.pos]) : null;
      return `${room ? roomHead(room, `Estás ${esc(CARD[room].a)}`) : ''}<div class="panel center"><h2>🎲 ¡Te toca!</h2>
        ${m.summoned && room ? `<p>Te han llevado ${esc(toRoom(CARD[room].a))}. Puedes sospechar aquí sin tirar el dado.</p>` : ''}
        ${m.mates?.length ? '<p class="muted">👫 Jugáis en pareja: decididlo juntos, cualquiera de los dos móviles puede jugar.</p>' : ''}</div>
        <div class="stack"><button class="btn" data-act="roll">🎲 Tirar el dado</button>
        ${m.summoned && room ? `<button class="btn green" data-act="suggestHere">💭 Sospechar aquí (${esc(CARD[room].short)})</button>` : ''}
        ${passTo ? `<button class="btn ghost" data-act="passage">🚪 Atajo secreto ${esc(toRoom(CARD[passTo].a))}</button>` : ''}</div>${extra()}`;
    }
    case 'choose':
      return `<div class="panel center"><div class="big-emoji">🎲</div><h2>¡Has sacado un ${T.roll.v}!</h2><p class="muted">¿Hacia dónde vas?</p></div>
        <div class="stack">${T.options.map((o, i) => { const L = spaceLabel(s.board, o.to); const r = roomOf(o.to); return `<button class="btn ${r ? 'green' : 'ghost'} dir-btn" data-choose="${i}"><span class="e">${o.dir === 'cw' ? '➡️' : '⬅️'}</span>${r ? `<span class="rpic">${roomSVG(r)}</span>` : `<span class="e">${L.emoji}</span>`}<span>${esc(L.label)}<small>${esc(L.desc || '')}</small></span></button>`; }).join('')}</div>`;
    case 'suggest': {
      const ok = ui.sel.ss && ui.sel.si;
      return `${roomHead(room, `💭 Estás ${esc(CARD[room].a)}`)}<p class="muted">Haz tu sospecha: los demás te tendrán que enseñar una carta si tienen alguna.</p>
        <h3>¿Quién lo ha hecho?</h3>${pickGrid('suspect', SUSPECTS, 'ss')}
        <h3>¿Con qué?</h3>${pickGrid('item', ITEMS, 'si')}
        <div class="stack" style="margin-top:16px"><button class="btn green" data-act="suggest" ${ok ? '' : 'disabled'}>💭 ${ok ? `Sospecho de ${esc(CARD[ui.sel.ss].short)} ${esc(CARD[ui.sel.si].amb)}` : 'Elige quién y con qué'}</button>
        <button class="btn ghost sm" data-act="skipSuggest" style="align-self:center">Esta vez no sospecho</button></div>`;
    }
    case 'refute':
      return `<div class="panel center"><h2>⏳ Esperando…</h2><p>${nm(T.refute.who)} está eligiendo qué carta te enseña 🤫</p></div>`;
    case 'pickRoom':
      return `<h2>🚗 ¿A qué habitación quieres ir?</h2>${pickGrid('room', ROOMS, 'pr')}<div style="margin-top:14px"><button class="btn green" data-act="pickRoom" ${ui.sel.pr ? '' : 'disabled'}>Ir allí</button></div>`;
    case 'pickPlayer':
      return `<h2>🔀 ¿Con quién te cambias de sitio?</h2><div class="stack">${s.players.filter((p) => !p.partnerOf && p.id !== sid()).map((p) => `<button class="btn ghost dir-btn" data-swap="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${esc(spaceLabel(s.board, p.pos).label)}</small></span></button>`).join('')}</div>`;
    case 'end':
      return `<div class="panel center"><h2>✅ ¿Nada más?</h2><p class="muted">Puedes usar una pista, acusar o pasar el turno.</p></div>
        <div class="stack"><button class="btn green" data-act="endTurn">👉 Acabar mi turno</button></div>${extra()}`;
  }
  return '';
}

function miniView(M) {
  const end = M.endsAt ? `<p class="center muted">⏱️ <b class="cd" data-end="${M.endsAt}"></b> s</p>` : '';
  const mine = S.me.miniAnswer;
  if (M.kind === 'vote') {
    return `<div class="panel"><h3 style="margin-top:0">🗳️ Votación familiar</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="pick">${SUSPECTS.map((c) => { const pl = S.players.find((p) => p.char === c.id); return `<button class="pk ${mine === c.id ? 'sel' : ''}" data-vote="${c.id}">${avatar(pl ? { ...pl, mates: undefined } : c.id, photos)}${esc(c.short)}</button>`; }).join('')}</div>
      <p class="muted center">${mine ? '✅ Voto enviado (lo puedes cambiar)' : 'Toca a quien elijas'}</p>`;
  }
  if (M.kind === 'trivia') {
    return `<div class="panel"><h3 style="margin-top:0">❓ Trivial · ¡el más rápido gana!</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack">${M.opts.map((o, i) => `<button class="btn ${mine === i ? '' : 'ghost'} ans" data-trivia="${i}" ${mine !== undefined ? 'disabled' : ''}><span class="k">${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>
      ${mine !== undefined ? '<p class="center muted">✅ Respuesta enviada. ¡Mira la tele!</p>' : ''}`;
  }
  if (M.kind === 'number') {
    if (mine !== undefined) return `<div class="panel center"><h3 style="margin-top:0">🔢 Más cerca</h3><h2>${esc(M.q)}</h2><p>Has dicho: <b>${Number(mine).toLocaleString('es')}</b></p><p class="muted">✅ ¡Mira la tele!</p>${end}</div>`;
    return `<div class="panel"><h3 style="margin-top:0">🔢 Más cerca · gana quien más se acerque</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack"><input id="numIn" class="num-in" type="number" inputmode="decimal" placeholder="Escribe un número" value="${esc(ui.num)}">
      <button class="btn green" data-act="number">Enviar</button></div>`;
  }
  if (M.kind === 'reflex') {
    if (M.early?.[sid()]) return `<div class="panel center"><div class="big-emoji">🙈</div><h2>¡Te has adelantado!</h2><p class="muted">Esta vez te quedas fuera</p></div>`;
    return `<div class="center"><h2>${M.go ? '¡¡YA!! ¡PULSA!' : '⚡ Espera al verde…'}</h2></div>
      <button class="tapbtn ${M.go ? 'go' : ''}" data-act="tap">${M.go ? '¡PULSA!' : 'Espera…'}</button>`;
  }
  return '';
}

function notesView() {
  const sec = (title, list) => {
    const left = list.filter((c) => !isKnown(c.id) && mark(c.id) !== '❌').length;
    return `<div class="sec-h"><h3>${title}</h3><span>${left} posible${left === 1 ? '' : 's'}</span></div>${list.map((c) => {
      const inHand = S.me.hand.includes(c.id), seenFrom = S.me.seen[c.id];
      const known = inHand || seenFrom;
      const mk = mark(c.id);
      return `<div class="note ${known || mk === '❌' ? 'known' : ''}">${CARD[c.id].kind === 'suspect' ? avatar(c.id, photos) : `<span class="e">${c.emoji}</span>`}<div class="n"><span class="nn">${esc(c.name)}</span>
        ${known ? `<div class="s">${inHand ? (seat()?.mates?.length ? '🃏 La tenéis vosotros' : '🃏 La tienes tú') : `👁️ Te la ha enseñado ${nm(seenFrom)}`}</div>` : ''}</div>
        ${known ? '<span class="tagm">✗ descartada</span>' : `<button class="mk" data-mark="${c.id}">${mk || '·'}</button>`}</div>`;
    }).join('')}`;
  };
  return `<h2>📒 Mi libreta de detective</h2><p class="muted">Lo que sabes seguro se tacha solo. Toca el botón para apuntar: ❌ descartado · ❓ dudoso · ✅ ¡creo que es!</p>
    ${sec('¿Quién?', SUSPECTS)}${sec('¿Dónde?', ROOMS)}${sec('¿Con qué?', ITEMS)}`;
}

function historyView() {
  const H = S.history.slice().reverse();
  const spied = S.me.priv.filter((r) => r.why !== 'refute');
  const spiedHTML = spied.length ? `<h3>🔍 Cosas que has espiado</h3>${spied.slice().reverse().map((r) => `<div class="hist">${CARD[r.card].emoji} <b>${esc(CARD[r.card].name)}</b> — la tiene ${nm(r.from)}</div>`).join('')}` : '';
  if (!H.length) return `<h2>📜 Historial</h2><p class="muted">Todavía no ha habido ninguna sospecha.</p>${spiedHTML}`;
  return `<h2>📜 Historial de sospechas</h2><p class="muted">Fíjate en quién enseña cartas y quién no: ¡da muchas pistas!</p>${H.map((h) => {
    const mineReveal = h.by === sid() && h.shownBy ? S.me.priv.find((r) => r.why === 'refute' && r.from === h.shownBy && [h.suspect, h.item, h.room].includes(r.card)) : null;
    return `<div class="hist"><b>${nm(h.by)}</b> sospechó: ${esc(CARD[h.suspect].short)} · ${CARD[h.room].emoji} ${esc(CARD[h.room].short)} · ${CARD[h.item].emoji} ${esc(CARD[h.item].short)}
      <div class="r">${h.passed.length ? `No tenían ninguna: ${h.passed.map(nm).join(', ')}. ` : ''}${h.shownBy ? `🤫 <b>${nm(h.shownBy)}</b> enseñó una carta.` : '😱 ¡Nadie enseñó nada!'}
      ${mineReveal ? `<span class="mine">Te ha enseñado: ${esc(CARD[mineReveal.card].name)}</span>` : ''}</div></div>`;
  }).join('')}${spiedHTML}`;
}

function overView() {
  const s = S, w = s.winner && P(s.winner), sol = s.solution;
  return `<div class="center stack" style="margin-top:4vh">
    <div class="big-emoji">${s.winner === sid() ? '🏆' : w ? '👑' : '🤷'}</div>
    <h1>${s.winner === sid() ? '¡Has ganado!' : w ? `¡${gan(w)} ganado ${esc(w.name)}!` : 'Nadie lo ha resuelto'}</h1>
    <p>Lo hizo <b>${esc(sugText(sol))}</b>.</p>
    <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: s.players, photos })).join('')}</div>
    <button class="btn" data-act="restart">🔁 Jugar otra partida</button></div>`;
}

// ---------------- finestra de revelació ----------------
function renderModal() {
  const r = S.me?.reveal;
  if (!r || r.id === ui.dismissed) { $('#modal').classList.add('hidden'); return; }
  let h;
  if (r.why === 'wrong') {
    const sol = r.solution;
    h = `<div class="big-emoji">❌</div><h1>¡Te has equivocado!</h1><p>En secreto, la solución es:</p>
      <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>
      <p class="muted">¡No digas nada! Sigues jugando para enseñar cartas cuando te las pidan.</p>`;
  } else {
    const why = { refute: `${nm(r.from)} te enseña en secreto…`, pista: `Has espiado a ${nm(r.from)} y tiene…`, imac: `📸 Has descubierto que ${nm(r.from)} tiene…`, xafarderia: `Cotilleo: ${nm(r.from)} tiene…` }[r.why] || '';
    h = `<h2>🤫 ${why}</h2>${cardHTML(r.card, { players: S.players, photos })}<p class="muted">Ya lo he apuntado en tu libreta 📒</p>`;
  }
  const box = $('#modalBox');
  const html = h + '<button class="btn" id="ackBtn">Entendido</button>';
  if (box._h !== html) { box.innerHTML = html; box._h = html; vib(120); }
  $('#modal').classList.remove('hidden');
  $('#ackBtn').onclick = () => {
    ui.dismissed = r.id; localStorage['dis_' + code] = r.id;
    $('#modal').classList.add('hidden');
    act('ack');
  };
}

// ---------------- esdeveniments ----------------
// ---------- jocs de festa ----------
const drawCache = {};
const PH = {
  now: () => Date.now() + clockOffset,
  $, $$, esc, avatar, colorOf, toast, vib: (p) => vib(p), get pid() { return pid; }, get photos() { return photos; }, drawCache,
  act: (op, extra = {}) => act('g', { op, ...extra }),
  send: (o) => net.send(o),
  online: () => !!net?.connected,
  getDraws: (keys) => { const miss = keys.filter((k) => k && !(k in drawCache) && !PH._asked.has(k)); if (miss.length && net.connected) { miss.forEach((k) => PH._asked.add(k)); net.send({ t: 'getDraw', keys: miss }); } },
  _asked: new Set(),
  rerender: () => { lastKey = ''; render(S); },
  restart: () => act('restart'),
};

function bind() {
  if (S && (S.phase === 'party' || S.phase === 'partyOver')) partyBind(S, PH);
  $$('[data-bmark]').forEach((b) => (b.onclick = () => { vib(30); act('bmark', { i: +b.dataset.bmark }); }));
  $$('[data-q]').forEach((b) => (b.onclick = () => { vib(30); act('qanswer', { v: +b.dataset.q }); }));
  $$('[data-qv]').forEach((b) => (b.onclick = () => { vib(30); act('qanswer', { v: b.dataset.qv }); }));
  $$('[data-char]').forEach((b) => (b.onclick = () => { ui.chosen = b.dataset.char; lastKey = ''; render(S); setTimeout(() => $('[data-act=join]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }));
  $$('[data-reclaim]').forEach((b) => (b.onclick = () => act('reclaim', { target: b.dataset.reclaim })));
  $$('[data-sel]').forEach((b) => (b.onclick = () => { ui.sel[b.dataset.sel] = b.dataset.v; lastKey = ''; render(S); }));
  $$('[data-choose]').forEach((b) => (b.onclick = () => act('choose', { i: Number(b.dataset.choose) })));
  $$('[data-refute]').forEach((b) => (b.onclick = () => act('refute', { card: b.dataset.refute })));
  $$('[data-pista]').forEach((b) => (b.onclick = () => { act('pista', { target: b.dataset.pista }); ui.mode = null; }));
  $$('[data-swap]').forEach((b) => (b.onclick = () => act('pickPlayer', { target: b.dataset.swap })));
  $$('[data-vote]').forEach((b) => (b.onclick = () => { act('vote', { v: b.dataset.vote }); vib(30); }));
  $$('[data-trivia]').forEach((b) => (b.onclick = () => { act('trivia', { i: Number(b.dataset.trivia) }); vib(30); }));
  const gn = $('#gname');
  if (gn) { gn.oninput = () => (ui.gname = gn.value); gn.onkeydown = (e) => { if (e.key === 'Enter') $('[data-act="joinGuest"]')?.click(); }; }
  const ni = $('#numIn');
  if (ni) { ni.oninput = () => (ui.num = ni.value); ni.onkeydown = (e) => e.key === 'Enter' && sendNumber(); }
  $$('[data-mark]').forEach((b) => (b.onclick = () => {
    const order = ['', '❌', '❓', '✅'];
    const c = b.dataset.mark;
    const next = order[(order.indexOf(mark(c)) + 1) % order.length];
    S.me.notes[c] = next; if (!next) delete S.me.notes[c];
    act('note', { card: c, mark: next });
    lastKey = ''; render(S);
  }));
  $$('[data-act]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.act;
    switch (a) {
      case 'photo': return takePhoto();
      case 'join':
        act('join', { char: ui.chosen });
        if (pendingPhoto) setTimeout(() => { net.send({ t: 'photo', data: pendingPhoto }); pendingPhoto = null; }, 500);
        return;
      case 'guest': ui.guest = true; lastKey = ''; render(S); return setTimeout(() => $('#gname')?.focus(), 50);
      case 'joinGuest': { const n = ($('#gname')?.value || '').trim(); if (!n) return toast('Escribe tu nombre'); return act('joinGuest', { name: n }); }
      case 'leave': ui.chosen = null; return act('leave');
      case 'pistaMode': ui.mode = 'pista'; lastKey = ''; return render(S);
      case 'cancelMode': ui.mode = null; lastKey = ''; return render(S);
      case 'suggest': return act('suggest', { suspect: ui.sel.ss, item: ui.sel.si });
      case 'accuse':
        if (!confirm(`¿Seguro? Acusas ${('a ' + CARD[ui.sel.as].art).replace(/^a el /, 'al ')}, ${CARD[ui.sel.ar].a}, ${CARD[ui.sel.ai].amb}`)) return;
        return act('accuse', { suspect: ui.sel.as, item: ui.sel.ai, room: ui.sel.ar });
      case 'accuseOpen': ui.sel = {}; return act('accuseOpen');
      case 'pickRoom': return act('pickRoom', { room: ui.sel.pr });
      case 'number': return sendNumber();
      case 'tap': vib(40); return act('tap');
      default: return act(a);
    }
  }));
}
function sendNumber() {
  const v = String($('#numIn')?.value ?? ui.num).replace(',', '.').trim();
  if (v === '' || !Number.isFinite(Number(v))) return toast('Escribe un número');
  act('number', { v: Number(v) }); vib(30);
}

// compte enrere als minijocs
function tickCd() { $$('.cd[data-end]').forEach((t) => { t.textContent = Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1000)); }); }
setInterval(tickCd, 250);
