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
const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };

if (!code) {
  main.innerHTML = `<div class="stack center" style="margin-top:18vh"><div class="big-emoji">🕵️</div><h1>Misteri a la Cerdanya</h1>
    <p class="muted">Escriu el codi que surt a la tele</p>
    <input id="c" maxlength="4" autocomplete="off" style="font:700 2em Fredoka;text-transform:uppercase;letter-spacing:.3em;text-align:center;padding:12px;border-radius:14px;border:2px solid var(--line);background:#0006;color:#fff">
    <button class="btn green" id="go">Entrar</button></div>`;
  const go = () => { const c = $('#c').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.href = '/p/' + c; else toast('El codi té 4 lletres'); };
  $('#go').onclick = go;
  $('#c').onkeydown = (e) => e.key === 'Enter' && go();
} else {
  main.innerHTML = '<div class="center muted" style="margin-top:30vh">Connectant…</div>';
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
  } catch { toast("No s'ha pogut fer servir la foto"); }
  e.target.value = '';
};
const takePhoto = () => $('#photoInput').click();

// ---------------- ajudes ----------------
const me = () => S?.players.find((p) => p.id === pid);
const P = (id) => S.players.find((p) => p.id === id);
const nm = (id) => esc(P(id)?.name || '?');
const act = (a, extra) => net.act(a, extra);
const isKnown = (c) => S.me && (S.me.hand.includes(c) || S.me.seen[c]);
const mark = (c) => S.me?.notes?.[c] || '';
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

  let h;
  if (!m) h = s.phase === 'lobby' ? joinView() : reclaimView();
  else if (s.paused && ['turn', 'bingo', 'quiz', 'party'].includes(s.phase)) h = `<div class="center stack" style="margin-top:16vh"><div class="big-emoji">⏸️</div><h2>Partida en pausa</h2><p class="muted">Quan la tele la torni a engegar, continuareu on éreu. Podeu tancar el mòbil tranquil·lament: tot queda guardat.</p></div>`;
  else if (s.phase === 'party' || s.phase === 'partyOver') h = partyView(S, PH);
  else if (s.phase === 'bingo' || s.phase === 'bingoOver') h = bingoView();
  else if (s.phase === 'quiz' || s.phase === 'quizOver') h = quizView();
  else if (s.phase === 'lobby') h = lobbyView();
  else if (s.phase === 'intro') h = introView();
  else if (s.phase === 'over') h = overView();
  else h = { joc: gameView, cartes: handView, llibreta: notesView, historial: historyView }[ui.tab]();
  const screenKey = [s.phase, ui.tab, s.turn?.id, s.turn?.step, s.turn?.pid === pid].join('|');
  if (h !== lastKey) {
    const focused = document.activeElement?.id;
    main.innerHTML = h; lastKey = h; bind();
    if (focused === 'numIn' || focused === 'gname') { const n = $('#' + focused); if (n) { n.focus(); try { if (focused === 'gname') n.setSelectionRange(n.value.length, n.value.length); } catch {} } }
  }
  if (screenKey !== ui.screenKey) { ui.screenKey = screenKey; window.scrollTo(0, 0); }
  renderModal();
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $('#tabs').classList.toggle('hidden', !me() || ['lobby', 'intro', 'bingo', 'bingoOver', 'quiz', 'quizOver', 'party', 'partyOver'].includes(s.phase));
}
$$('#tabs button').forEach((b) => (b.onclick = () => { ui.tab = b.dataset.tab; b.classList.remove('dot'); render(S); window.scrollTo(0, 0); }));

function renderHeader() {
  const m = me(), s = S;
  const myTurn = s.phase === 'turn' && s.turn?.pid === pid;
  const h = `${avatar(m, photos)}<div class="grow"><div class="nm">${esc(m.name)}</div>
    <div class="meta">${s.phase === 'turn' || s.phase === 'over' ? `🔍 ${m.pistas} pist${m.pistas === 1 ? 'a' : 'es'} · 🃏 ${m.handCount} cartes${m.out ? ' · ❌ eliminat' : ''}` : `Partida ${esc(code)}`}</div></div>
    ${myTurn ? '<span class="turnpill">Et toca!</span>' : ''}`;
  if ($('#hdr')._h !== h) { $('#hdr').innerHTML = h; $('#hdr')._h = h; }
}

// avisos (vibració)
function notify(prev) {
  const s = S, T = s.turn, PT = prev?.turn;
  if (!T || s.phase !== 'turn') return;
  if (T.pid === pid && (!PT || PT.id !== T.id)) { vib([100, 60, 100]); ui.tab = 'joc'; ui.mode = null; ui.sel = {}; }
  if (T.step === 'refute' && T.refute?.who === pid && !(PT?.step === 'refute' && PT.refute?.id === T.refute.id)) { vib([200, 80, 200]); ui.tab = 'joc'; }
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
  return `<div class="center"><div class="big-emoji">🕵️</div><h1>Misteri a la Cerdanya</h1><p class="muted">Qui ets tu?</p></div>
    <div class="chars">${list.map((c) => `<button class="char ${ch === c.id ? 'sel' : ''}" data-char="${c.id}" ${taken[c.id] ? 'disabled' : ''} style="--c:${c.color}">
      ${avatar(c.id, photos)}<b>${esc(c.short)}</b>${taken[c.id] ? (taken[c.id].connected ? '<small>ja està agafat</small>' : '<small>desconnectat</small>') : ''}</button>`).join('')}</div>
    ${list.some((c) => taken[c.id] && !taken[c.id].connected) ? `<p class="muted center" style="margin-top:14px">Ja t'havies apuntat amb un altre mòbil? Toca'l aquí:</p><div class="row">${list.filter((c) => taken[c.id] && !taken[c.id].connected).map((c) => `<button class="btn ghost sm" data-reclaim="${taken[c.id].id}">Sóc ${esc(c.short)}</button>`).join('')}</div>` : ''}
    ${ch ? `<div class="panel" style="margin-top:16px">
      <div class="me-av">${pendingPhoto ? `<span class="av" style="--c:${SUS[ch].color}"><img src="${pendingPhoto}"></span>` : avatar(ch, photos)}</div>
      <div class="stack"><button class="btn ghost" data-act="photo">📸 ${pendingPhoto ? 'Repetir la foto' : "Fes-te una foto (opcional)"}</button>
      <button class="btn green" data-act="join">Entrar com a ${esc(SUS[ch].short)}!</button></div></div>` : ''}
    <div class="panel" style="margin-top:16px">${ui.guest ? `<h3 style="margin-top:0">👤 Entrar com a invitat</h3>
      <div class="stack"><input id="gname" class="num-in" type="text" maxlength="14" autocomplete="off" placeholder="Com et dius?" value="${esc(ui.gname || '')}">
      <button class="btn green" data-act="joinGuest">Entrar</button></div><p class="muted" style="margin-bottom:0">Els invitats juguen a tots els jocs menys al Misteri.</p>`
      : `<button class="btn ghost" data-act="guest">👤 No soc de la família: entrar com a invitat</button>`}</div>`;
}

// Partida començada i aquest mòbil no és de cap jugador: pot ocupar el lloc d'algú desconnectat
function reclaimView() {
  const off = S.players.filter((p) => !p.connected);
  return `<div class="center"><div class="big-emoji">🕵️</div><h1>La partida ja ha començat</h1>
    <p class="muted">${off.length ? 'Si ja jugaves amb un altre mòbil (o has canviat de mòbil), toca el teu personatge per continuar:' : 'Tots els jugadors estan connectats. Espera la propera partida!'}</p></div>
    <div class="chars">${off.map((p) => `<button class="char" data-reclaim="${p.id}" style="--c:${colorOf(p)}">${avatar(p, photos)}<b>${esc(p.name)}</b><small>Sóc jo!</small></button>`).join('')}</div>`;
}

function quizView() {
  const Z = S.quiz; if (!Z) return '';
  const rank = [...S.players].sort((a, b) => (Z.scores[b.id] || 0) - (Z.scores[a.id] || 0));
  const myPts = Z.scores[pid] || 0, pos = rank.findIndex((p) => p.id === pid) + 1;
  if (S.phase === 'quizOver') return `<div class="center"><div class="big-emoji">${Z.winner === pid ? '🏆' : '❓'}</div><h1>${Z.winner === pid ? 'Has guanyat el trivial!' : `Ha guanyat ${esc(P(Z.winner)?.name || '')}!`}</h1><p class="muted">Has quedat ${pos}r/a amb ${myPts} punts</p></div>`;
  const c = Z.cur;
  const head = `<div class="panel center" style="padding:8px"><b>❓ Trivial</b> · ${myPts} punts · ${pos}r/a</div>`;
  if (!c) return head + '<p class="center muted" style="margin-top:20vh">Mira la tele: aviat comença! 📺</p>';
  const mine = S.myQuiz;
  if (c.state === 'show') {
    const g = c.gain?.[pid];
    return head + `<div class="center" style="margin-top:12vh"><div class="big-emoji">${g ? '🎉' : mine === undefined ? '⏰' : '😅'}</div><h2>${g ? `+${g} punts!` : mine === undefined ? 'No has respost a temps' : c.kind === 'vote' ? 'Aquesta vegada no' : 'Resposta incorrecta'}</h2>${c.kind === 'trivia' ? `<p>Era: <b>${esc(c.answer)}</b></p>` : ''}</div>`;
  }
  if (mine !== undefined) return head + `<div class="center" style="margin-top:14vh"><div class="big-emoji">✅</div><h2>Resposta enviada</h2><p class="muted">Mira la tele 📺</p></div>`;
  if (c.kind === 'trivia') return head + `<h2 class="center" style="font-size:19px">${esc(c.q)}</h2><div class="stack">${c.opts.map((o, i) => `<button class="btn qz-ans" data-q="${i}" style="--c:${['#e8505b', '#3d8bfd', '#f5a524', '#22b07d'][i]}"><span class="k">${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>`;
  return head + `<h2 class="center" style="font-size:19px">🗳️ ${esc(c.q)}</h2><div class="chars">${SUSPECTS.map((x) => `<button class="char" data-qv="${x.id}" style="--c:${x.color}">${avatar(x.id, photos)}<b>${esc(x.short)}</b></button>`).join('')}</div>`;
}

function numView(B, my) {
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) { clearTimeout(numView._t); numView._t = setTimeout(() => { lastKey = ''; render(S); }, my.lock - (Date.now() + clockOffset) + 150); }
  const cur = B.cur;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">🔢 El teu cartró</h2>
      ${cur ? `<div class="num-now">Ha sortit el <b>${cur.id}</b></div>` : '<p class="muted">Mira la tele: aviat comença 🎱</p>'}
      ${B.line ? `<div class="muted">🎉 Línia: ${esc(P(B.line)?.name || '')}</div>` : '<div class="muted">Fila sencera = LÍNIA · Tot = BINGO</div>'}</div>
    ${locked ? '<p class="center" style="color:#ff8a7e"><b>🙈 Aquest número no ha sortit! Espera 5 segons…</b></p>' : ''}
    <div class="num-card ${locked ? 'locked' : ''}">${my.card.map((n, i) => n === null ? '<span class="ncell blank"></span>' : `<button class="ncell ${my.marks[i] ? 'on' : ''}" data-bmark="${i}">${n}</button>`).join('')}</div>
    <p class="center muted" style="margin-top:10px">Últims: ${B.played.slice(-5).reverse().join(' · ') || '—'}</p>`;
}

// ---------------- BINGO MUSICAL ----------------
function bingoView() {
  const B = S.bingo, my = S.myBingo;
  if (!B || !my) return `<div class="center" style="margin-top:20vh"><div class="big-emoji">🎵</div><h2>Bingo musical en marxa</h2><p class="muted">Espera la propera partida</p></div>`;
  if (S.phase === 'bingoOver') {
    const w = P(B.winner);
    return `<div class="center"><div class="big-emoji">${B.winner === pid ? '🏆' : '🎶'}</div><h1>${B.winner === pid ? 'Has guanyat el bingo!' : w ? `Ha guanyat ${esc(w.name)}!` : 'Fi del bingo'}</h1>
      <p class="muted">Has marcat ${my.marks.filter(Boolean).length} de ${B.num ? '15 números' : B.pelis ? '12 pel·lícules' : '12 cançons'}</p></div>`;
  }
  if (B.num) return numView(B, my);
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) { clearTimeout(bingoView._t); bingoView._t = setTimeout(() => { lastKey = ''; render(S); }, my.lock - (Date.now() + clockOffset) + 150); }
  const cur = B.cur;
  const head = !cur ? (B.pelis ? '<p class="center muted">Mira la tele: aviat comença la primera pel·lícula 🍿</p>' : '<p class="center muted">Mira la tele: aviat comença la primera cançó 🎵</p>')
    : cur.id ? `<p class="center">${B.pelis ? 'Era' : 'Ha sonat'}: <b>${SONG[cur.id].emoji} ${esc(SONG[cur.id].title)}</b></p>`
    : B.pelis ? `<p class="center"><b>🍿 Pel·lícula ${cur.n}…</b> La tens al cartró?</p>`
    : `<p class="center"><b>🎧 Sona la cançó ${cur.n}…</b> La tens al cartró?</p>`;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">${B.pelis ? '🍿' : '🎵'} El teu cartró</h2>${head}
      ${B.line ? `<div class="muted">🎉 Línia: ${esc(P(B.line)?.name || '')}</div>` : '<div class="muted">Fila o columna = LÍNIA · Totes = BINGO · Marca-les tu: no es marquen soles!</div>'}</div>
    ${locked ? `<p class="center" style="color:#ff8a7e"><b>🙈 Aquesta encara no ${B.pelis ? 'havia sortit' : 'havia sonat'}! Espera 5 segons…</b></p>` : ''}
    <div class="bingo-card ${locked ? 'locked' : ''}">${my.card.map((id, i) => `<button class="bcell ${my.marks[i] ? 'on' : ''}" data-bmark="${i}"><span class="e">${SONG[id].emoji}</span><span class="t${/[^\s(]{11,}/.test(SONG[id].title) ? ' lw' : ''}">${esc(SONG[id].title)}</span>${SONG[id].artist ? `<small class="ar">${esc(SONG[id].artist)}</small>` : ''}${my.marks[i] ? '<span class="stamp">✔</span>' : ''}</button>`).join('')}</div>`;
}

function lobbyView() {
  const m = me();
  return `<div class="center stack" style="margin-top:6vh"><div class="me-av">${avatar(m, photos)}</div>
    <h1>Hola, ${esc(m.name)}!</h1><p class="muted">Ja ets dins. Mira la tele 📺</p>
    <button class="btn ghost" data-act="photo">📸 ${photos[m.id] ? 'Canviar la meva foto' : 'Fes-te una foto'}</button>
    <div class="panel"><b>${S.players.length}</b> jugador${S.players.length === 1 ? '' : 's'}: ${S.players.map((p) => esc(p.name)).join(', ')}</div>
    <button class="btn" data-act="start" ${S.players.length < ((S.mode || 'misteri') === 'misteri' ? 2 : 1) ? 'disabled' : ''}>🚀 Començar la partida</button>
    <button class="btn ghost sm" data-act="leave" style="align-self:center">Canviar de personatge</button></div>
    ${(S.mode || 'misteri') === 'misteri' ? HOWTO : PARTY_INFO[S.mode] ? `<div class="panel howto"><h2>${PARTY_INFO[S.mode].emoji} ${esc(PARTY_INFO[S.mode].name)}</h2><p>${esc(PARTY_INFO[S.mode].desc)}</p></div>` : ''}`;
}
const HOWTO = `<div class="panel howto"><h2>📖 Com es juga</h2><ol>
  <li>🕵️ Alguna cosa ha passat a la casa del poble. Cal descobrir <b>qui</b> ho ha fet, <b>on</b> (quina estança) i <b>amb què</b>. En Joan Anton ja ho sap… però no ho dirà!</li>
  <li>🃏 Al mòbil tindràs unes <b>cartes secretes</b>. Les que tens tu <b>no</b> són la solució.</li>
  <li>🎲 Al teu torn, tira el dau i tria cap a on vas per les escales i les plantes. Si entres en una estança, fes una <b>sospita</b>.</li>
  <li>🤫 Si algú té una carta de la teva sospita, te l'ensenyarà en secret. Si et toca a tu, tria quina ensenyes.</li>
  <li>📒 Ho tens tot apuntat a la <b>Llibreta</b>. Mira també l'<b>Historial</b>.</li>
  <li>🎁 Caselles especials: sort, votacions, trivial, reflexos… guanya <b>pistes</b> per espiar cartes.</li>
  <li>⚖️ Quan ho tinguis clar, <b>acusa</b>. Si l'encertes guanyes; si falles, quedes eliminat!</li>
</ol></div>`;

function introView() {
  return `<h1>Les teves cartes secretes</h1>
    <p>Aquestes cartes les tens <b>tu</b>, així que <b>NO</b> poden ser la solució. Ja estan ratllades a la teva llibreta 📒.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>
    <p class="muted center">🤫 Que no te les vegin!</p>
    <p class="muted center">📺 Mireu la tele: quan acabi la història, començarà la partida.</p>
    <div style="margin-top:16px">${HOWTO}</div>`;
}

function handView() {
  return `<h2>🃏 Les meves cartes</h2><p class="muted">Si algú sospita d'una d'aquestes, li l'hauràs d'ensenyar.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>`;
}

function pickGrid(kind, list, selKey) {
  return `<div class="pick">${list.map((c) => {
    const known = isKnown(c.id), mk = mark(c.id);
    const pl = S.players.find((p) => p.char === c.id);
    const pic = kind === 'suspect' ? avatar(pl || c.id, photos) : kind === 'room' ? `<span class="rpic">${roomSVG(c.id)}</span>` : `<span class="e">${c.emoji}</span>`;
    return `<button class="pk k-${kind} ${ui.sel[selKey] === c.id ? 'sel' : ''} ${known || mk === '❌' ? 'known' : mk === '❓' ? 'maybe' : mk === '✅' ? 'yes' : ''}" data-sel="${selKey}" data-v="${c.id}">${pic}${esc(c.short || c.name)}</button>`;
  }).join('')}</div>`;
}
const roomHead = (room, title) => `<div class="room-head">${roomSVG(room)}<div class="rh-t"><h2>${title}</h2><small>${esc(CARD[room].desc || '')}</small></div></div>`;

function gameView() {
  const s = S, T = s.turn, m = me();
  const myTurn = T.pid === pid;
  const cur = P(T.pid);
  const room = roomOf(m.pos);

  // Em toca ensenyar una carta
  if (T.step === 'refute' && T.refute.who === pid) {
    const R = T.refute;
    return `<div class="panel hot"><h2>🤫 Has d'ensenyar una carta a ${nm(R.by)}!</h2>
      <p>${nm(R.by)} sospita: <b>${esc(sugText(R.sug))}</b></p><p>Tens ${R.matches.length === 1 ? 'aquesta carta' : 'aquestes cartes'}. Tria quina li ensenyes (només la veurà al seu mòbil):</p>
      <div class="hand">${R.matches.map((c) => cardHTML(c, { players: s.players, photos, attrs: `data-refute="${c}" role="button"` })).join('')}</div></div>`;
  }
  // Minijoc (tothom)
  if (T.step === 'mini') return miniView(T.mini);

  if (!myTurn) {
    let what = '';
    switch (T.step) {
      case 'start': what = 'Està a punt de tirar el dau 🎲'; break;
      case 'choose': what = `Ha tret un ${T.roll.v} i tria cap a on va`; break;
      case 'suggest': what = 'Està pensant la seva sospita 🤔'; break;
      case 'refute': what = `${nm(T.refute.who)} està triant quina carta ensenya 🤫`; break;
      case 'accuse': what = '⚖️ Està fent una ACUSACIÓ!'; break;
      case 'pickRoom': case 'pickPlayer': what = 'Està decidint…'; break;
      case 'end': what = 'Està acabant el seu torn'; break;
    }
    return `<div class="panel center"><div class="me-av">${avatar(cur, photos)}</div><h2>Torn de ${esc(cur.name)}</h2><p class="muted">${what}</p></div>
      ${m.out ? "<div class=\"panel\">❌ T'has equivocat en l'acusació: ja no pots guanyar, però continues ensenyant cartes quan te les demanin.</div>" : ''}
      <p class="muted center">Mira la tele 📺 · Apunta el que descobreixis a la 📒 Llibreta</p>`;
  }

  // ---- el meu torn ----
  if (ui.mode === 'pista') {
    const others = s.players.filter((p) => p.id !== pid && p.handCount > 0);
    return `<h2>🔍 Fer servir una pista</h2><p>Tria a qui vols espiar. Veuràs en secret una de les seves cartes (si pot ser, una que no hagis vist).</p>
      <div class="stack">${others.map((p) => `<button class="btn ghost dir-btn" data-pista="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${p.handCount} cartes</small></span></button>`).join('')}
      <button class="btn ghost" data-act="cancelMode">Tornar</button></div>`;
  }
  if (T.step === 'accuse') {
    const ok = ui.sel.as && ui.sel.ai && ui.sel.ar;
    return `<div class="panel hot"><h2>⚖️ Acusació final</h2><p>Si l'encertes, <b>guanyes!</b> Si falles, quedes eliminat. Pensa-t'ho bé…</p></div>
      <h3>Qui?</h3>${pickGrid('suspect', SUSPECTS, 'as')}
      <h3>On?</h3>${pickGrid('room', ROOMS, 'ar')}
      <h3>Amb què?</h3>${pickGrid('item', ITEMS, 'ai')}
      <div class="stack" style="margin-top:16px"><button class="btn red" data-act="accuse" ${ok ? '' : 'disabled'}>⚖️ Acuso!</button>
      <button class="btn ghost" data-act="accuseCancel">Millor no, tornar</button></div>`;
  }

  const extra = () => `<div class="row" style="margin-top:12px">
      ${!T.usedPista && m.pistas > 0 ? `<button class="btn ghost" data-act="pistaMode">🔍 Fer servir una pista (${m.pistas})</button>` : ''}
      ${!m.out ? '<button class="btn ghost" data-act="accuseOpen">⚖️ Acusar</button>' : ''}</div>`;

  switch (T.step) {
    case 'start': {
      const passTo = room && PASSAGE_POS[m.pos] !== undefined ? roomOf(PASSAGE_POS[m.pos]) : null;
      return `${room ? roomHead(room, `Ets ${esc(CARD[room].a)}`) : ''}<div class="panel center"><h2>🎲 Et toca!</h2>
        ${m.summoned && room ? `<p>T'han portat ${esc(CARD[room].a)}. Pots sospitar aquí sense tirar el dau.</p>` : ''}</div>
        <div class="stack"><button class="btn" data-act="roll">🎲 Tirar el dau</button>
        ${m.summoned && room ? `<button class="btn green" data-act="suggestHere">💭 Sospitar aquí (${esc(CARD[room].short)})</button>` : ''}
        ${passTo ? `<button class="btn ghost" data-act="passage">🚪 Drecera secreta ${esc(CARD[passTo].a.replace(/^a /, 'a ').replace(/^al /, 'al '))}</button>` : ''}</div>${extra()}`;
    }
    case 'choose':
      return `<div class="panel center"><div class="big-emoji">🎲</div><h2>Has tret un ${T.roll.v}!</h2><p class="muted">Cap a on vas?</p></div>
        <div class="stack">${T.options.map((o, i) => { const L = spaceLabel(s.board, o.to); const r = roomOf(o.to); return `<button class="btn ${r ? 'green' : 'ghost'} dir-btn" data-choose="${i}"><span class="e">${o.dir === 'cw' ? '➡️' : '⬅️'}</span>${r ? `<span class="rpic">${roomSVG(r)}</span>` : `<span class="e">${L.emoji}</span>`}<span>${esc(L.label)}<small>${esc(L.desc || '')}</small></span></button>`; }).join('')}</div>`;
    case 'suggest': {
      const ok = ui.sel.ss && ui.sel.si;
      return `${roomHead(room, `💭 Ets ${esc(CARD[room].a)}`)}<p class="muted">Fes la teva sospita: els altres t'hauran d'ensenyar una carta si en tenen.</p>
        <h3>Qui ho ha fet?</h3>${pickGrid('suspect', SUSPECTS, 'ss')}
        <h3>Amb què?</h3>${pickGrid('item', ITEMS, 'si')}
        <div class="stack" style="margin-top:16px"><button class="btn green" data-act="suggest" ${ok ? '' : 'disabled'}>💭 ${ok ? `Sospito de ${esc(CARD[ui.sel.ss].short)} ${esc(CARD[ui.sel.si].amb)}` : 'Tria qui i amb què'}</button>
        <button class="btn ghost sm" data-act="skipSuggest" style="align-self:center">Aquesta vegada no sospito</button></div>`;
    }
    case 'refute':
      return `<div class="panel center"><h2>⏳ Esperant…</h2><p>${nm(T.refute.who)} està triant quina carta t'ensenya 🤫</p></div>`;
    case 'pickRoom':
      return `<h2>🚗 A quina estança vols anar?</h2>${pickGrid('room', ROOMS, 'pr')}<div style="margin-top:14px"><button class="btn green" data-act="pickRoom" ${ui.sel.pr ? '' : 'disabled'}>Anar-hi</button></div>`;
    case 'pickPlayer':
      return `<h2>🔀 Amb qui et canvies de lloc?</h2><div class="stack">${s.players.filter((p) => p.id !== pid).map((p) => `<button class="btn ghost dir-btn" data-swap="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${esc(spaceLabel(s.board, p.pos).label)}</small></span></button>`).join('')}</div>`;
    case 'end':
      return `<div class="panel center"><h2>✅ Res més?</h2><p class="muted">Pots fer servir una pista, acusar o passar el torn.</p></div>
        <div class="stack"><button class="btn green" data-act="endTurn">👉 Acabar el meu torn</button></div>${extra()}`;
  }
  return '';
}

function miniView(M) {
  const end = M.endsAt ? `<p class="center muted">⏱️ <b class="cd" data-end="${M.endsAt}"></b> s</p>` : '';
  const mine = S.me.miniAnswer;
  if (M.kind === 'vote') {
    return `<div class="panel"><h3 style="margin-top:0">🗳️ Votació familiar</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="pick">${SUSPECTS.map((c) => { const pl = S.players.find((p) => p.char === c.id); return `<button class="pk ${mine === c.id ? 'sel' : ''}" data-vote="${c.id}">${avatar(pl || c.id, photos)}${esc(c.short)}</button>`; }).join('')}</div>
      <p class="muted center">${mine ? '✅ Vot enviat (el pots canviar)' : 'Toca qui triïs'}</p>`;
  }
  if (M.kind === 'trivia') {
    return `<div class="panel"><h3 style="margin-top:0">❓ Trivial · el més ràpid guanya!</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack">${M.opts.map((o, i) => `<button class="btn ${mine === i ? '' : 'ghost'} ans" data-trivia="${i}" ${mine !== undefined ? 'disabled' : ''}><span class="k">${'ABCD'[i]}</span>${esc(o)}</button>`).join('')}</div>
      ${mine !== undefined ? '<p class="center muted">✅ Resposta enviada. Mira la tele!</p>' : ''}`;
  }
  if (M.kind === 'number') {
    if (mine !== undefined) return `<div class="panel center"><h3 style="margin-top:0">🔢 Més a prop</h3><h2>${esc(M.q)}</h2><p>Has dit: <b>${Number(mine).toLocaleString('ca')}</b></p><p class="muted">✅ Mira la tele!</p>${end}</div>`;
    return `<div class="panel"><h3 style="margin-top:0">🔢 Més a prop · qui s'acosti més guanya</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack"><input id="numIn" class="num-in" type="number" inputmode="decimal" placeholder="Escriu un número" value="${esc(ui.num)}">
      <button class="btn green" data-act="number">Enviar</button></div>`;
  }
  if (M.kind === 'reflex') {
    if (M.early?.[pid]) return `<div class="panel center"><div class="big-emoji">🙈</div><h2>T'has avançat!</h2><p class="muted">Aquesta vegada quedes fora</p></div>`;
    return `<div class="center"><h2>${M.go ? 'ARA!! PREM!' : '⚡ Espera el verd…'}</h2></div>
      <button class="tapbtn ${M.go ? 'go' : ''}" data-act="tap">${M.go ? 'PREM!' : 'Espera…'}</button>`;
  }
  return '';
}

function notesView() {
  const sec = (title, list) => {
    const left = list.filter((c) => !isKnown(c.id) && mark(c.id) !== '❌').length;
    return `<div class="sec-h"><h3>${title}</h3><span>${left} possible${left === 1 ? '' : 's'}</span></div>${list.map((c) => {
      const inHand = S.me.hand.includes(c.id), seenFrom = S.me.seen[c.id];
      const known = inHand || seenFrom;
      const mk = mark(c.id);
      return `<div class="note ${known || mk === '❌' ? 'known' : ''}">${CARD[c.id].kind === 'suspect' ? avatar(c.id, photos) : `<span class="e">${c.emoji}</span>`}<div class="n"><span class="nn">${esc(c.name)}</span>
        ${known ? `<div class="s">${inHand ? "🃏 La tens tu" : `👁️ Te l'ha ensenyat ${nm(seenFrom)}`}</div>` : ''}</div>
        ${known ? '<span class="tagm">✗ descartada</span>' : `<button class="mk" data-mark="${c.id}">${mk || '·'}</button>`}</div>`;
    }).join('')}`;
  };
  return `<h2>📒 La meva llibreta de detectiu</h2><p class="muted">El que saps segur es ratlla sol. Toca el botó per apuntar: ❌ descartat · ❓ dubtós · ✅ crec que és!</p>
    ${sec('Qui?', SUSPECTS)}${sec('On?', ROOMS)}${sec('Amb què?', ITEMS)}`;
}

function historyView() {
  const H = S.history.slice().reverse();
  const spied = S.me.priv.filter((r) => r.why !== 'refute');
  const spiedHTML = spied.length ? `<h3>🔍 Coses que has espiat</h3>${spied.slice().reverse().map((r) => `<div class="hist">${CARD[r.card].emoji} <b>${esc(CARD[r.card].name)}</b> — la té ${nm(r.from)}</div>`).join('')}` : '';
  if (!H.length) return `<h2>📜 Historial</h2><p class="muted">Encara no hi ha hagut cap sospita.</p>${spiedHTML}`;
  return `<h2>📜 Historial de sospites</h2><p class="muted">Fixa't en qui ensenya cartes i qui no: dona moltes pistes!</p>${H.map((h) => {
    const mineReveal = h.by === pid && h.shownBy ? S.me.priv.find((r) => r.why === 'refute' && r.from === h.shownBy && [h.suspect, h.item, h.room].includes(r.card)) : null;
    return `<div class="hist"><b>${nm(h.by)}</b> va sospitar: ${esc(CARD[h.suspect].short)} · ${CARD[h.room].emoji} ${esc(CARD[h.room].short)} · ${CARD[h.item].emoji} ${esc(CARD[h.item].short)}
      <div class="r">${h.passed.length ? `No en tenien cap: ${h.passed.map(nm).join(', ')}. ` : ''}${h.shownBy ? `🤫 <b>${nm(h.shownBy)}</b> va ensenyar una carta.` : '😱 Ningú no va ensenyar res!'}
      ${mineReveal ? `<span class="mine">T'ha ensenyat: ${esc(CARD[mineReveal.card].name)}</span>` : ''}</div></div>`;
  }).join('')}${spiedHTML}`;
}

function overView() {
  const s = S, w = s.winner && P(s.winner), sol = s.solution;
  return `<div class="center stack" style="margin-top:4vh">
    <div class="big-emoji">${s.winner === pid ? '🏆' : w ? '👑' : '🤷'}</div>
    <h1>${s.winner === pid ? 'Has guanyat!' : w ? `Ha guanyat ${esc(w.name)}!` : "Ningú no ho ha resolt"}</h1>
    <p>Ho va fer <b>${esc(sugText(sol))}</b>.</p>
    <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: s.players, photos })).join('')}</div>
    <button class="btn" data-act="restart">🔁 Jugar una altra partida</button></div>`;
}

// ---------------- finestra de revelació ----------------
function renderModal() {
  const r = S.me?.reveal;
  if (!r || r.id === ui.dismissed) { $('#modal').classList.add('hidden'); return; }
  let h;
  if (r.why === 'wrong') {
    const sol = r.solution;
    h = `<div class="big-emoji">❌</div><h1>T'has equivocat!</h1><p>En secret, la solució és:</p>
      <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: S.players, photos })).join('')}</div>
      <p class="muted">No diguis res! Continues jugant per ensenyar cartes quan te les demanin.</p>`;
  } else {
    const why = { refute: `${nm(r.from)} t'ensenya en secret…`, pista: `Has espiat ${nm(r.from)} i té…`, imac: `En Joan Anton t'ensenya a l'iMac que ${nm(r.from)} té…`, xafarderia: `Xafarderia: ${nm(r.from)} té…` }[r.why] || '';
    h = `<h2>🤫 ${why}</h2>${cardHTML(r.card, { players: S.players, photos })}<p class="muted">Ja ho he apuntat a la teva llibreta 📒</p>`;
  }
  const box = $('#modalBox');
  const html = h + '<button class="btn" id="ackBtn">Entesos</button>';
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
      case 'joinGuest': { const n = ($('#gname')?.value || '').trim(); if (!n) return toast('Escriu el teu nom'); return act('joinGuest', { name: n }); }
      case 'leave': ui.chosen = null; return act('leave');
      case 'pistaMode': ui.mode = 'pista'; lastKey = ''; return render(S);
      case 'cancelMode': ui.mode = null; lastKey = ''; return render(S);
      case 'suggest': return act('suggest', { suspect: ui.sel.ss, item: ui.sel.si });
      case 'accuse':
        if (!confirm(`Segur? Acuses ${CARD[ui.sel.as].art}, ${CARD[ui.sel.ar].a}, ${CARD[ui.sel.ai].amb}`)) return;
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
  if (v === '' || !Number.isFinite(Number(v))) return toast('Escriu un número');
  act('number', { v: Number(v) }); vib(30);
}

// compte enrere als minijocs
setInterval(() => {
  $$('.cd[data-end]').forEach((t) => { t.textContent = Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1000)); });
}, 250);
