// 🎧 DJ / Fiesta: la tele. Videoclips de YouTube a pantalla completa, encadenats amb un fos d'àudio i d'imatge.
// Dos reproductors (A/B): mentre sona l'un, l'altre ja té carregada (en silenci i aturada al punt d'inici) la
// cançó que ve; a l'hora d'encadenar, la que ve puja de volum i la que sona en baixa durant DJ.XF_S segons.
// La tele avisa el servidor ('advance') quan toca encadenar: o bé DJ.END_GAP_S abans que s'acabi el vídeo, o bé
// després de DJ.MAX_PLAY_S segons. Si un vídeo no es pot reproduir (error 100/101/150…, no arrenca o s'encalla),
// prova el de recanvi del catàleg i, si no, 'bad' → el servidor passa a la següent i ho diu amb un avís.
// Mode lleuger (tele lenta): qualitat mitjana, fos més curt i sense animacions (ni visualitzador ni transicions).
// 🎚️ Estils: des de la tele (o el mòbil de qui mana) es tria quina música posa el mode automàtic; es veu a dalt.
import { DJ, DJ_LINES, GENRES, GENRE, fmtDur, ytThumb } from './dj-data.js';
import { isLite } from '../tv-lite.js';
import { say, isSpeaking } from '../tv-audio.js';

let H = null, S = null, G = null;
let loop = 0, built = false, lastEv = null, firstVoice = false, nAuto = 0, saidEmpty = false;
let master = Math.max(0, Math.min(100, Number(localStorage.djVol ?? 90) || 0));
const slots = [null, null]; // { el, p, mk, vid, vol, ramp }
let A = -1; // ranura de la cançó que sona
let cur = null; // { key, it, slot, vid, alt, phase: 'load' | 'play', loadAt, t0, start, adv, advAt, lastT, moveAt }
let pre = null; // { key, it, slot, vid, alt, phase: 'load' | 'ready' | 'fail', start }
let fading = null; // { slot, key } la que s'apaga
let duckV = 1, pausedLocal = false, needTap = false, errSaidAt = 0, genT = 0, genVoiceT = 0;
let gen = 0; // es incrementa a stop(): les càrregues que encara eren en marxa ja no fan res
let ahead = null; // clau de la cançó que sonava quan la tele, sense xarxa, ha passat sola a la següent (cal dir-ho al servidor)
const online = () => !!H?.net?.connected;
// (el comandament de la tele no fa «pointerdown»: també serveix qualsevol tecla)
const unlock = () => { if (!needTap || !cur) return; needTap = false; try { P(cur.slot)?.unMute(); P(cur.slot)?.playVideo(); } catch {} };
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
const QV = () => (isLite() ? 'medium' : null);
const XF = () => (isLite() ? DJ.XF_LITE_S : DJ.XF_S);
const dbg = (window.__djdbg = { log: [] });
const log = (...a) => { dbg.log.push(Date.now() % 1e6 + ' ' + a.join(' ')); if (dbg.log.length > 200) dbg.log.shift(); };

// ---------- YouTube ----------
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  return new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch {} res(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }
  });
}
function wrap() {
  let w = document.getElementById('djwrap');
  if (!w) {
    w = document.createElement('div'); w.id = 'djwrap';
    w.innerHTML = '<div class="djslot" id="djs0"><div id="djp0"></div></div><div class="djslot" id="djs1"><div id="djp1"></div></div>';
    document.body.appendChild(w);
  }
  w.classList.add('on');
  return w;
}
function mkPlayer(i, vid) {
  const s = slots[i] || (slots[i] = { el: (wrap(), document.getElementById('djs' + i)), p: null, mk: null, vid: '', vol: 0, ramp: null, sent: -1 });
  if (s.p) return Promise.resolve(s.p);
  if (s.mk) return s.mk;
  const q = QV(), g = gen;
  s.mk = loadYT().then(() => new Promise((res, rej) => {
    if (g !== gen || slots[i] !== s) return rej(new Error('stopped'));
    const p = new window.YT.Player('djp' + i, { width: '100%', height: '100%', videoId: vid, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin, ...(q ? { vq: q } : {}) },
      events: { onReady: () => { if (s.dead) { try { p.destroy(); } catch {} return rej(new Error('stopped')); } s.p = p; s.vid = vid; s.fresh = true; res(p); }, onStateChange: (e) => { if (!s.dead) onState(i, e); }, onError: (e) => { if (!s.dead) onError(i, e); } } });
  }));
  return s.mk;
}
async function slotLoad(i, vid, start) {
  const had = !!slots[i]?.p, g = gen;
  const p = await mkPlayer(i, vid);
  const s = slots[i];
  if (g !== gen || !s || s.dead) throw new Error('stopped');
  try { p.mute(); p.setVolume(0); } catch {}
  s.vol = 0; s.ramp = null; s.sent = 0;
  if (had || !s.fresh || s.vid !== vid) { const q = QV(); try { p.loadVideoById({ videoId: vid, startSeconds: start || 0, ...(q ? { suggestedQuality: q } : {}) }); } catch {} }
  s.fresh = false; s.vid = vid;
  return p;
}
const P = (i) => slots[i]?.p || null;
const st = (i) => { try { return P(i)?.getPlayerState?.() ?? -1; } catch { return -1; } };
const vidOf = (i) => { try { return P(i)?.getVideoData?.()?.video_id || ''; } catch { return ''; } };
function stopSlot(i) { const s = slots[i]; if (!s) return; s.ramp = null; s.vol = 0; try { s.p?.mute(); s.p?.stopVideo(); } catch {} s.el?.classList.remove('show'); }
function ramp(i, to, secs) { const s = slots[i]; if (!s) return; s.ramp = { from: s.vol, to, t0: performance.now(), d: Math.max(0.05, secs) * 1000 }; }
function show(i) {
  const lite = isLite();
  for (const k of [0, 1]) { const el = slots[k]?.el; if (!el) continue; el.style.transitionDuration = lite ? '0s' : (k === i ? XF() * 0.6 : XF()) + 's'; el.classList.toggle('top', k === i); }
  slots[i]?.el?.classList.add('show');
}

function onState(i, e) {
  const d = e.data;
  if (cur && cur.slot === i && vidOf(i) === cur.vid) {
    if (d === 1 && cur.phase === 'load') return go(cur);
    if (d === 1 && pausedLocal) { try { P(i).pauseVideo(); } catch {} }
    if (d === 0 && cur.phase === 'play') advance('ended');
    return;
  }
  if (pre && pre.slot === i && vidOf(i) === pre.vid) {
    // ja arrenca: s'atura (en silenci) al punt d'inici; quan toqui, només caldrà donar-li al play
    if (d === 1 && pre.phase === 'load') { try { P(i).seekTo(pre.start, true); P(i).pauseVideo(); } catch {} pre.phase = 'ready'; log('pre ready', pre.it.title); }
    else if (d === 1 && pre.phase === 'ready') { try { P(i).pauseVideo(); } catch {} } // no ha de sonar d'amagat
  }
}
function onError(i, e) {
  const code = e?.data;
  if (cur && cur.slot === i) {
    log('error cur', code, cur.it.title);
    if (cur.alt && cur.vid !== cur.alt) { const c = cur; c.vid = c.alt; c.phase = 'load'; c.loadAt = Date.now(); slotLoad(i, c.vid, c.start).catch(() => { if (c === cur) bad(c, 'load'); }); return; }
    return bad(cur, code);
  }
  if (pre && pre.slot === i) {
    log('error pre', code, pre.it.title);
    if (pre.alt && pre.vid !== pre.alt) { const r = pre; r.vid = r.alt; r.phase = 'load'; slotLoad(i, r.vid, r.start).catch(() => { if (pre === r) r.phase = 'fail'; }); return; }
    pre.phase = 'fail';
    if (online()) H.act('bad', { key: pre.key, yt: pre.it.yt, code });
  }
}
function bad(c, code) {
  if (c.bad) return; c.bad = code; c.badAt = Date.now();
  if (online()) H.act('bad', { key: c.key, yt: c.it.yt, code }); // (sense xarxa: es torna a enviar en tornar, des de step)
  if (Date.now() - errSaidAt > 60000) { errSaidAt = Date.now(); say(DJ_LINES.error); } // (com a molt un cop per minut)
}

// ---------- encadenament ----------
const startOf = (it) => Math.max(0, Number(it.start) || 0);
function transition(it, local = false) {
  const old = cur, quick = !local && (S.party.cur?.why === 'skip' || S.party.cur?.why === 'bad' || !old || old.phase !== 'play');
  let n;
  if (pre && pre.key === it.key && pre.phase !== 'fail') n = pre.slot;
  else n = A < 0 ? 0 : 1 - A;
  if (fading && fading.slot === n) { stopSlot(n); fading = null; }
  if (old && old.slot === n) stopSlot(n);
  const c = { key: it.key, it, slot: n, vid: it.yt, alt: it.alt || null, phase: 'load', loadAt: Date.now(), start: startOf(it), adv: false, lastT: -1, moveAt: Date.now() };
  // la tele s'acaba de (re)connectar a mitja cançó: continua per on anava
  // (playAt: quan hauria estat el segon 0 del vídeo, segons la tele que el feia sonar; startAt: quan es va triar)
  const sc = !local && !old && S.party.cur?.key === it.key ? S.party.cur : null;
  if (sc?.playAt) { const pos = (H.now() - sc.playAt) / 1000; if (pos > c.start + 6 && pos < c.start + 280) c.start = pos; }
  else if (sc) { const late = (H.now() - (sc.startAt || H.now())) / 1000; if (late > 6 && late < 240) c.start += late; }
  let loading = false; // la càrrega prèvia d'aquesta mateixa cançó encara és en marxa: no cal tornar-la a demanar
  if (pre && pre.key === it.key && pre.phase !== 'fail') { c.vid = pre.vid; if (pre.phase === 'ready') c.phase = 'ready'; else loading = !!P(n) && vidOf(n) === pre.vid; }
  else if (pre && pre.slot === n) { /* la ranura tenia una altra càrrega prèvia: es reaprofita */ }
  if (pre?.slot === n) pre = null;
  log('transition', it.title, 'slot', n, 'phase', c.phase, quick ? 'quick' : 'xf');
  // la que sonava: s'apaga (fos llarg si sonava de debò; ràpid si s'ha saltat; de cop si encara no havia arrencat)
  if (old && old.slot !== n) {
    if (old.phase === 'play') { fading = { slot: old.slot, key: old.key, until: performance.now() + (quick ? DJ.SKIP_XF_S : XF()) * 1000 }; ramp(old.slot, 0, quick ? DJ.SKIP_XF_S : XF()); }
    else stopSlot(old.slot);
  }
  cur = c; A = n; c.quick = quick;
  if (c.phase === 'ready') go(c);
  else if (loading && st(n) === 1) go(c); // (ja ha arrencat)
  else if (!loading) slotLoad(n, c.vid, c.start).catch(() => { if (c === cur) bad(c, 'load'); });
}
function go(c) {
  const p = P(c.slot); if (!p || c !== cur) return;
  c.phase = 'play'; c.t0 = c.playReq = Date.now(); c.moveAt = Date.now(); c.lastT = -1;
  try { if (Math.abs((p.getCurrentTime() || 0) - c.start) > 3) p.seekTo(c.start, true); p.unMute(); p.setVolume(0); slots[c.slot].sent = 0; if (!pausedLocal) p.playVideo(); else p.pauseVideo(); } catch {}
  slots[c.slot].vol = 0;
  const xf = fading ? XF() : 1.5;
  ramp(c.slot, 100, c.quick && fading ? DJ.SKIP_XF_S : xf);
  show(c.slot);
  log('go', c.it.title, 'xf', xf);
  voiceFor(c);
}
// frases d'en Coco DJ entre cançons (la música es baixa mentre parla)
function voiceFor(c) {
  const why = S.party.cur?.why;
  let line = null;
  if (!firstVoice) { firstVoice = true; if (H.now() - (S.party.startAt || 0) < 30000) line = DJ_LINES.intro; }
  else if (why === 'skip') line = DJ_LINES.skip;
  else if (c.it.by) line = DJ_LINES.request[Math.floor(Math.random() * DJ_LINES.request.length)];
  else if (++nAuto % 3 === 0) line = DJ_LINES.auto[Math.floor(Math.random() * DJ_LINES.auto.length)];
  if (line) setTimeout(() => { if (cur === c && !S?.paused) say(line); }, 2200);
}
function advance(why) {
  if (!cur || cur.adv) return;
  cur.adv = true; cur.advAt = Date.now(); cur.adv1 = cur.adv1 || cur.advAt;
  log('advance', why, cur.it.title, online() ? '' : '(offline)');
  if (online()) H.act('advance', { from: cur.key });
}
// sense xarxa i la cançó s'acaba: la tele passa sola a la que ja té carregada (la que el servidor triaria) i ho diu en tornar
function goAhead() {
  const c = cur;
  if (!c || ahead || !pre || pre.phase !== 'ready') return false;
  log('offline: local advance to', pre.it.title);
  ahead = c.key;
  transition(pre.it, true);
  return true;
}

// cada 125 ms: volums (fosos i veu); cada 250 ms, la resta: quan encadenar, càrrega prèvia, encallades, xarxa
let ticks = 0, aheadAt = 0;
function step() {
  if (!S || S.phase !== 'party' || S.party?.kind !== 'dj') return;
  const now = performance.now();
  const wantDuck = isSpeaking() ? 0.35 : 1;
  duckV += Math.sign(wantDuck - duckV) * Math.min(Math.abs(wantDuck - duckV), 0.04);
  for (let i = 0; i < 2; i++) {
    const s = slots[i];
    if (!s?.p) continue;
    if (s.ramp) { const k = Math.min(1, (now - s.ramp.t0) / s.ramp.d); s.vol = s.ramp.from + (s.ramp.to - s.ramp.from) * (k * k * (3 - 2 * k)); if (k >= 1) s.ramp = null; }
    const v = Math.round(s.vol * master / 100 * (cur?.slot === i ? duckV : 1));
    if (v !== s.sent) { s.sent = v; try { s.p.setVolume(v); } catch {} }
  }
  if (++ticks % 2) return;
  if (fading && now >= fading.until) { stopSlot(fading.slot); log('faded', fading.key); fading = null; }
  if (pausedLocal) return;
  const c = cur, net = online(), ms = Date.now(), sc = S.party.cur;
  // la tele, sense xarxa, ha passat sola a la següent: en tornar, el servidor s'hi posa
  if (ahead) { if (sc?.key !== ahead) ahead = null; else if (net && ms - aheadAt > 3000) { aheadAt = ms; H.act('advance', { from: ahead }); } }
  if (!c) return;
  // l'avís de «no es pot reproduir» s'ha perdut (sense xarxa): es torna a enviar
  if (c.bad && net && sc?.key === c.key && ms - c.badAt > 8000) { const code = c.bad; c.bad = false; bad(c, code); }
  if (c.phase === 'load' || c.phase === 'ready') {
    if (!net) c.loadAt = Math.max(c.loadAt, ms - (DJ.LOAD_TIMEOUT_S - 5) * 1000); // (sense xarxa no és culpa del vídeo)
    if (ms - c.loadAt > DJ.LOAD_TIMEOUT_S * 1000) { log('timeout', c.it.title); bad(c, 'timeout'); }
    return;
  }
  const p = P(c.slot); let t = 0, d = 0;
  try { t = p.getCurrentTime() || 0; d = p.getDuration() || 0; } catch {}
  // el navegador no ha deixat sonar el vídeo amb so (cap toc a la pantalla): continua en silenci fins que algú toqui
  if (st(c.slot) === 2 && ms - c.playReq > 2500) { needTap = true; c.playReq = ms; try { p.mute(); p.playVideo(); } catch {} c.moveAt = ms; log('autoplay blocked: muted'); }
  if (t > c.lastT + 0.05) { c.lastT = t; c.moveAt = ms; }
  else if (!net) c.moveAt = Math.max(c.moveAt, ms - (DJ.STALL_S - 5) * 1000);
  else if (ms - c.moveAt > DJ.STALL_S * 1000 && !c.adv) { log('stall', c.it.title); c.moveAt = ms + 1e9; bad(c, 'stall'); }
  if (d > 0) {
    const maxPlay = c.it.by ? DJ.MAX_PLAY_S + 60 : DJ.MAX_PLAY_S; // les peticions sonen una mica més
    const cut = Math.max(Math.min(c.start + 20, d - 1), Math.min(d - DJ.END_GAP_S, c.start + maxPlay));
    c.cut = cut; c.t = t; c.d = d;
    if (t >= cut) advance('cut');
    // durada i posició per a la barra dels mòbils (i per continuar on anava si es recarrega la tele)
    if (net && sc?.key === c.key && !sc.playAt && ms - c.t0 > 1500 && ms - (c.durAt || 0) > 5000) { c.durAt = ms; H.act('dur', { key: c.key, dur: d, pos: t, t0: c.start }); } // (pos, no «t»: «t» és el tipus de missatge)
  }
  if (c.adv && ms - c.advAt > 6000 && sc?.key === c.key) { c.adv = false; log('advance retry'); } // (no ha arribat resposta: es torna a provar)
  const up = ahead ? null : S.party.queue[0] || S.party.next;
  // sense xarxa (o sense resposta i ja s'acaba): la tele passa sola a la que té preparada
  if (c.adv && pre?.phase === 'ready' && up && pre.key === up.key && (!net || (ms - c.adv1 > 4000 && (st(c.slot) === 0 || t >= d - 2.5)))) { goAhead(); return; }
  // càrrega prèvia de la que ve (quan ja no hi ha cap fos en marxa)
  if (up && !fading && ms - c.t0 > 3000 && (!pre || pre.key !== up.key)) {
    const i = 1 - A, r = { key: up.key, it: up, slot: i, vid: up.yt, alt: up.alt || null, phase: 'load', start: startOf(up) };
    pre = r;
    log('preload', up.title, 'slot', i);
    slotLoad(i, r.vid, r.start).catch(() => { if (pre === r) r.phase = 'fail'; });
  }
}

// ---------- pantalla ----------
const PL = (id) => S.players.find((p) => p.id === id);
function who(it, cls = '') {
  if (!it?.by) return '';
  const p = PL(it.by) || { id: it.by, name: it.byName || '?', guest: true, char: 'guest' };
  return `<span class="dj-by">${H.avatar(p, H.photos, cls)}<b>${H.esc(it.byName || p.name)}</b></span>`;
}
function build(root) {
  const url = `${location.origin}/p/${S.code}`;
  let qr = '';
  try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch {}
  root.innerHTML = `<div class="djtv">
    <div class="dj-shade"></div>
    <div class="dj-head"><div class="dj-logo"><span class="dj-disc"></span><b>Coco DJ</b><small>· Fiesta</small></div><div class="dj-mode" id="djMode"></div><div class="dj-style" id="djStyle"></div></div>
    <div class="dj-now" id="djNow"></div>
    <div class="dj-side"><div class="dj-qr"><div class="dj-qrc">${qr}</div><div><b>📱 ¡Pide tu canción!</b><small>Escanea o entra en</small><em>${H.esc(url.replace(/^https?:\/\//, ''))}</em></div></div>
      <div class="dj-q"><h3>⏭️ A continuación</h3><div id="djQ"></div></div></div>
    <div class="dj-bar"><div class="dj-viz" aria-hidden="true">${'<i></i>'.repeat(9)}</div><div class="dj-prog"><i id="djProg"></i></div><span class="dj-time" id="djTime"></span>
      <div class="dj-ctrl"><button data-dj="skip" title="Siguiente">⏭️</button><button data-dj="pause" title="Pausa">⏯️</button><button data-dj="vdn" title="Bajar volumen">🔉</button><span id="djVol"></span><button data-dj="vup" title="Subir volumen">🔊</button><button data-dj="genre" id="djGenBtn" title="Estilo de música">🎚️</button><button data-dj="auto" id="djAuto" title="Modo automático">🤖</button><button data-dj="exit" title="Volver a la sala">🚪</button></div></div>
    <div class="dj-idle hidden" id="djIdle"><div class="dj-bigdisc"></div><h2>La pista está en silencio</h2><p>Pedid canciones con el móvil (escanead el QR) o encended el modo automático 🤖</p></div>
    <div class="dj-gen hidden" id="djGen"><h3>🎚️ ¿Qué música pone Coco DJ?</h3>
      <div class="dj-chips"><button class="dj-chip" data-djg="">🎶 Todo</button>${GENRES.map((g) => `<button class="dj-chip" data-djg="${g.k}">${g.e} ${H.esc(g.t)}</button>`).join('')}</div>
      <p>Puedes elegir varios. Lo que se pide con el móvil suena siempre.</p><button class="dj-genok" data-dj="genclose">✔ Listo</button></div>
    <div class="dj-toast" id="djToast"></div><div class="dj-tap">🔇 Toca la pantalla para activar el sonido</div>
  </div>`;
  root.querySelectorAll('[data-dj]').forEach((b) => (b.onclick = () => ctl(b.dataset.dj)));
  root.querySelector('.djtv').addEventListener('click', (e) => {
    const x = e.target.closest('[data-djq]'); if (x) return H.act(x.dataset.op, { key: x.dataset.djq });
    const g = e.target.closest('[data-djg]'); if (g) pickGenre(g.dataset.djg);
  });
  built = true;
}
function ctl(k) {
  if (k === 'skip') return H.act('skip');
  if (k === 'pause') return H.net.act('pause');
  if (k === 'auto') return H.act('auto', { on: !S.party.auto });
  if (k === 'genre' || k === 'genclose') return genPanel(k === 'genre' && document.getElementById('djGen')?.classList.contains('hidden'));
  if (k === 'exit') { if (confirm('¿Terminar la fiesta y volver a la sala?')) H.net.act('restart', { force: true }); return; }
  master = Math.max(0, Math.min(100, master + (k === 'vup' ? 10 : -10)));
  try { localStorage.djVol = String(master); } catch {}
  for (const s of slots) if (s) s.sent = -1;
  paint();
}
// panell d'estils (es tanca sol si no es toca en 25 s)
function genPanel(on) {
  document.getElementById('djGen')?.classList.toggle('hidden', !on);
  clearTimeout(genT); if (on) genT = setTimeout(() => genPanel(false), 25000);
}
let optG = null, optAt = 0; // (toc ràpid a uns quants botons: es parteix de l'últim que s'ha enviat, no de l'estat vell)
function pickGenre(k) {
  const cur = optG && Date.now() - optAt < 1500 ? optG : S.party.genres || [];
  const g = !k ? [] : cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
  optG = g; optAt = Date.now();
  H.act('genres', { g });
  genPanel(true);
}
// la frase d'en Coco DJ quan canvia l'estil: una sola, quan ja s'han acabat de tocar els botons
function genreVoice() {
  clearTimeout(genVoiceT);
  genVoiceT = setTimeout(() => {
    const g = S?.party?.genres || [];
    if (!cur || S.paused || S.party?.kind !== 'dj') return;
    say(!g.length ? DJ_LINES.genreAll : g.length === 1 ? DJ_LINES.genre[g[0]] : DJ_LINES.genreMix);
  }, 2500);
}
let toastT = 0;
function toast(txt) { const t = document.getElementById('djToast'); if (!t) return; t.textContent = txt; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 5000); }
const setH = (id, h) => { const el = document.getElementById(id); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
function paint() {
  const g = S.party, c = g.cur, esc = H.esc;
  setH('djMode', g.auto ? '<span class="on">🤖 Automático</span>' : '<span>🙋 Solo peticiones</span>');
  const ab = document.getElementById('djAuto'); if (ab) ab.classList.toggle('off', !g.auto);
  setH('djVol', master + '%');
  const gs = g.genres || [], gk = gs.join();
  setH('djStyle', `<span class="${gs.length ? 'on' : ''}">🎚️ ${gs.length ? gs.map((k) => `${GENRE[k].e} ${esc(GENRE[k].s)}`).join(' · ') : 'De todo'}</span>`);
  const gp = document.getElementById('djGen');
  if (gp && gp._k !== gk) { gp._k = gk; gp.querySelectorAll('[data-djg]').forEach((b) => b.classList.toggle('on', b.dataset.djg ? gs.includes(b.dataset.djg) : !gs.length)); }
  const big = c && cur?.key === c.key && cur.phase === 'play' && Date.now() - cur.t0 < 9000;
  setH('djNow', c ? `<div class="dj-card ${big ? 'big' : ''}"><img src="${ytThumb(c.yt)}" alt=""><div><small>${c.by ? '🙋 Petición' : '🎶 Suena ahora'}${c.likes ? ` · ❤️ ${c.likes}` : ''}</small><h2>${esc(c.title)}</h2><p>${esc(c.artist || '')}</p>${who(c)}</div></div>` : '');
  const list = g.queue.slice(0, 5), up = g.queue.length < 5 && g.next ? [g.next] : [];
  const rows = list.map((q, k) => `<div class="dj-qi ${q.pin ? 'pin' : ''}"><em>${k + 1}</em><img src="${ytThumb(q.yt)}" alt=""><div><b>${esc(q.title)}</b><small>${esc(q.artist || '')}</small>${who(q, 'sm')}</div><span class="dj-qa">${k ? `<button data-djq="${q.key}" data-op="top" title="Subir">⬆️</button>` : ''}<button data-djq="${q.key}" data-op="del" title="Quitar">✕</button></span></div>`).join('')
    + up.map((q) => `<div class="dj-qi auto"><em>🤖</em><img src="${ytThumb(q.yt)}" alt=""><div><b>${esc(q.title)}</b><small>${esc(q.artist || '')} · ${q.fb ? 'ya han sonado todas las del estilo' : 'elige Coco DJ'}</small></div></div>`).join('');
  setH('djQ', (rows || '<p class="dj-empty">Nada en la cola. ¡Pedid canciones con el móvil!</p>') + (g.qlen > 5 ? `<p class="dj-more">y ${g.qlen - 5} más…</p>` : ''));
  document.getElementById('djIdle')?.classList.toggle('hidden', !!c);
  document.querySelector('.djtv')?.classList.toggle('needtap', needTap);
  const pr = document.getElementById('djProg');
  if (pr && cur?.d) { const k = Math.max(0, Math.min(1, (cur.t - cur.start) / Math.max(1, cur.cut - cur.start))); pr.style.transform = `scaleX(${k.toFixed(3)})`; setH('djTime', `${fmtDur(cur.t)} / ${fmtDur(cur.d)}`); }
  else if (pr) { pr.style.transform = 'scaleX(0)'; setH('djTime', ''); }
}

export function render(s, prev, root, ctx) {
  S = s; H = ctx; G = s.party;
  if (!built || !root.querySelector('.djtv')) build(root);
  wrap();
  document.documentElement.classList.add('djon');
  if (!loop) loop = setInterval(step, 125);
  // pausa de la sala
  const wantPause = !!s.paused;
  if (wantPause !== pausedLocal) {
    pausedLocal = wantPause;
    for (const i of [0, 1]) { try { if (wantPause) P(i)?.pauseVideo(); else if ((cur?.slot === i && cur.phase === 'play') || fading?.slot === i) P(i)?.playVideo(); } catch {} }
    if (!wantPause && cur) { cur.moveAt = cur.playReq = Date.now(); if (cur.phase !== 'play') cur.loadAt = Date.now(); }
  }
  const c = G.cur;
  if (c && (!cur || cur.key !== c.key) && c.key !== ahead) transition(c); // (ahead: la tele ja va per davant del servidor)
  else if (!c && cur) { // ja no sona res (cua buida i mode automàtic apagat)
    if (cur.phase === 'play') { fading = { slot: cur.slot, key: cur.key, until: performance.now() + 3000 }; ramp(cur.slot, 0, 3); } else stopSlot(cur.slot);
    cur = null;
  }
  if (!c && !G.auto && !saidEmpty) { saidEmpty = true; say(DJ_LINES.empty); }
  if (c) saidEmpty = false;
  if (G.ev && G.ev.id !== lastEv?.id) { if (lastEv || Date.now() - (G.cur?.startAt || 0) < 15000) toast(G.ev.text); if (lastEv && G.ev.k === 'genre') genreVoice(); lastEv = G.ev; }
  paint();
}
export const tick = true;
export const music = () => null; // la música és la dels vídeos
export function stop() {
  if (loop) { clearInterval(loop); loop = 0; }
  clearTimeout(genT); clearTimeout(genVoiceT);
  if (!built && !slots[0] && !slots[1]) return;
  // es destrueixen els reproductors (a la tele, cada iframe de YouTube ocupa molta memòria); en tornar es tornen a crear
  gen++;
  for (const i of [0, 1]) { const s = slots[i]; if (!s) continue; s.dead = true; s.ramp = null; try { s.p?.mute(); s.p?.stopVideo(); s.p?.destroy(); } catch {} slots[i] = null; }
  document.getElementById('djwrap')?.remove();
  cur = null; pre = null; fading = null; A = -1; built = false; ahead = null; lastEv = null; firstVoice = false; nAuto = 0; pausedLocal = false; needTap = false; saidEmpty = false;
  document.getElementById('djwrap')?.classList.remove('on');
  document.documentElement.classList.remove('djon');
}
// (per a les proves)
dbg.seekEnd = (left = 15) => { try { const p = P(A); p.seekTo(p.getDuration() - left, true); } catch {} };
dbg.state = () => ({ A, cur: cur && { key: cur.key, title: cur.it.title, slot: cur.slot, phase: cur.phase, t: cur.t, cut: cur.cut, adv: cur.adv }, pre: pre && { key: pre.key, title: pre.it.title, slot: pre.slot, phase: pre.phase }, fading: fading && { slot: fading.slot, key: fading.key }, vols: slots.map((s) => s && Math.round(s.vol)), sent: slots.map((s) => s && s.sent), states: [0, 1].map(st), vids: [0, 1].map(vidOf), master });
