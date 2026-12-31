// Bingo musical: pantalla de la tele
import { SONG, BINGO_SONG_MS } from './shared/songs.js';
import { N, hashText } from './shared/narration.js';
import { say, sayNow, stopVoice, isSpeaking, voiceLevel } from './tv-audio.js';
import { VIDEO, vTeaser, vCombo, TPL_N } from './shared/videos.js';
import { MOVIE, firstEmoji } from './shared/movies.js';
import { isLite } from './tv-lite.js';
// bingo de pel·lícules: mateix reproductor, però amb fragments de pel·lícules i sense presentador
let pelis = false;
const MEDIA = (id) => (pelis ? MOVIE[id] : VIDEO[id]);
// molts jugadors: llista compacta (i a dues columnes) perquè hi càpiguen tots
const sideCls = (S) => { const n = S.players.filter((p) => !p.partnerOf).length; return n > 14 ? 'many many2' : n > 8 ? 'many' : ''; };

// ---------- reproductor de YouTube (bingos de videoclips i de pel·lícules) ----------
// Doble memòria intermèdia: dos reproductors. Mentre sona (o es revela) un vídeo, el següent ja es carrega en silenci
// a l'altre reproductor (amagat), aturat al tros on començarà; quan arriba la cançó nova, es canvien i prou.
// Així una tele lenta (Android TV, WebView) ja el té carregat i no s'encalla a l'arrencada.
let ytSkip = '', ytDead = '', flashUntil = 0, ytStartedAt = 0;
let ytFails = 0, ytTry = 0, ytTryAt = 0, ytReady = '', ytStarted = '', ytStart = 0, ytMusicAt = 0;
let yt = null, ytKey = '', ytAlt = false, ytSeek = null, ytNet = null, ytWant = false;
// rellotge de la cançó: la tele avisa el servidor quan el vídeo arrenca tard o s'encalla (buffering), i el servidor l'espera
let ytCur = null, ytFresh = false, ytStall = '', ytStallAt = 0, ytVol = -1, ytCap = null, ytWaitFrom = 0, ytStalls = 0, ytReadyAt = 0;
const slots = [null, null]; // { el, p, mk } · el reproductor actiu és slots[act]; l'altre, el de la càrrega prèvia
let act = 0, pre = null; // pre: { id, slot, vid, alt, phase: 'load' | 'ready' | 'fail', start }
const QV = () => (isLite() ? (ytStalls >= 2 ? 'small' : 'medium') : null);
function ytClockAct(k, extra = {}) { if (!ytNet || !ytCur || ytCur.revealed) return; try { ytNet.act('bclock', { k, n: ytCur.n, rep: ytCur.rep || 0, ...extra }); } catch {} }
const ytQuality = (p = yt) => { const q = QV(); if (!q) return; try { p?.setPlaybackQuality?.(q); } catch {} };
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  return new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }
  });
}
function ytBox() {
  let w = document.getElementById('ytwrap');
  if (!w) {
    w = document.createElement('div'); w.id = 'ytwrap';
    w.innerHTML = '<div class="ytslot" id="yts0"><div id="ytp0"></div></div><div class="ytslot pre" id="yts1"><div id="ytp1"></div></div><div class="ytmask"></div><div class="ytcap"></div>';
    document.body.appendChild(w);
    const st = document.createElement('style'); // (aquí i no a tv.css: va amb el reproductor)
    // retall fix (sense transform ni animació, també en mode lleuger): el reproductor és més alt que la finestra i en queda
    // fora la franja de dalt (títol del vídeo, canal, «veure més tard», compartir) i la de baix (logotip, recomanacions);
    // i, per si de cas, una màscara negra opaca i quieta tapa la part de dalt. Així el títol de YouTube no diu la resposta.
    st.textContent = '#ytwrap .ytslot{position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;overflow:hidden;background:#000}#ytwrap .ytslot.pre{opacity:0;z-index:0;pointer-events:none}#ytwrap .ytcap{z-index:3}'
      + '#ytwrap .ytslot iframe{position:absolute;left:0;top:-22%;width:100%;height:144%;border:0;transform:none!important}'
      + '#ytwrap .ytmask{position:absolute;left:0;right:0;top:0;height:6%;background:#000;z-index:2;pointer-events:none}'
      + '#ytload{position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);z-index:9;padding:1rem 2.2rem;border-radius:1.4rem;background:#05071ae6;color:#ffe7a8;font:700 2rem Fredoka,sans-serif;box-shadow:0 0 0 .25rem #ffd36b;display:none}#ytload.on{display:block}'
      + 'html.ytcover #bingo .bg-main{visibility:hidden}';
    document.head.appendChild(st);
    const ld = document.createElement('div'); ld.id = 'ytload'; ld.textContent = '⏳ Cargando el vídeo… un momento'; document.body.appendChild(ld);
  }
  return w;
}
// on comença cada vídeo: pel·lícules, a l'escena triada; cançons, cap a un quart (normalment la tornada)
function startFor(id, d) {
  const mv = pelis ? MOVIE[id] : null;
  return mv ? Math.max(0, Math.min(Number(mv.start) || (/^(granfamilia|mrmarshall|marcelino|mortadelo)$/.test(mv.id) ? 0 : 8), d - 30)) : Math.max(25, Math.min(d * 0.27, d - 45));
}
const slotEl = (i) => { ytBox(); return document.getElementById('yts' + i); };
// crea (un sol cop) el reproductor d'una ranura; els avisos van a l'actiu o a la càrrega prèvia segons la ranura
function mkPlayer(i, vid) {
  const s = slots[i] || (slots[i] = { el: slotEl(i), p: null, mk: null });
  if (s.p) return Promise.resolve(s.p);
  if (s.mk) return s.mk;
  const q = QV();
  s.mk = loadYT().then(() => new Promise((res) => {
    const p = new window.YT.Player('ytp' + i, { width: '100%', height: '100%', videoId: vid, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin, ...(q ? { vq: q } : {}) },
      events: { onReady: () => { s.p = p; s.fresh = vid; res(p); },
        onStateChange: (e) => (i === act ? ytState(e) : preState(i, e)),
        onError: (e) => (i === act ? ytError(e) : preError(i, e)) } });
  }));
  return s.mk;
}
// carrega un vídeo en una ranura que ja té reproductor (o el crea amb aquest vídeo)
async function slotLoad(i, vid) {
  const had = !!slots[i]?.p;
  const p = await mkPlayer(i, vid);
  try { p.mute(); } catch {}
  if (had || slots[i].fresh !== vid) { const q = QV(); p.loadVideoById({ videoId: vid, startSeconds: 0, ...(q ? { suggestedQuality: q } : {}) }); }
  else { slots[i].fresh = ''; try { p.playVideo(); } catch {} }
  ytQuality(p);
  return p;
}
async function ytPlay(v, key, offset) {
  const vid = ytAlt && v.alt ? v.alt : v.yt;
  ytSeek = { key, offset };
  if (pre && pre.slot === act) pre = null; // (no pot ser, però per si de cas)
  const p = await slotLoad(act, vid);
  if (ytKey === key) { yt = p; showSlot(act); }
}
function showSlot(i) { slots[i]?.el?.classList.remove('pre'); const o = slots[1 - i]; if (o?.el) o.el.classList.add('pre'); }
// ---- càrrega prèvia del vídeo següent ----
async function preload(id) {
  const v = MEDIA(id); if (!v?.yt) return;
  const i = 1 - act;
  const my = pre = { id, slot: i, vid: v.yt, alt: false, phase: 'load', start: 0, t0: Date.now() };
  try { await slotLoad(i, my.vid); } catch { if (pre === my) my.phase = 'fail'; }
}
function preState(i, e) {
  const P = pre; if (!P || P.slot !== i || !slots[i]?.p) return;
  const p = slots[i].p;
  try { const vd = p.getVideoData?.()?.video_id; if (vd && vd !== P.vid) return; } catch {}
  if (P.phase === 'load' && e.data === 1) {
    // ja arrenca: es posa (en silenci i aturat) al tros on començarà, i el reproductor continua carregant des d'aquí
    P.start = startFor(P.id, p.getDuration() || 180);
    try { p.seekTo(P.start, true); p.pauseVideo(); } catch {}
    P.phase = 'ready'; P.readyAt = Date.now();
  } else if (P.phase === 'ready' && e.data === 1) { try { p.pauseVideo(); } catch {} } // no ha de sonar d'amagat
}
function preError(i, e) {
  const P = pre; if (!P || P.slot !== i) return;
  console.warn('YT preload error', e?.data, P.id);
  const v = MEDIA(P.id);
  if (!P.alt && v?.alt) { P.alt = true; P.vid = v.alt; P.phase = 'load'; slotLoad(i, P.vid).catch(() => { P.phase = 'fail'; }); }
  else P.phase = 'fail';
}
// la cançó nova és la que ja s'havia carregat: es canvia de reproductor
function adopt(vk) {
  const P = pre, old = act;
  pre = null; act = P.slot; yt = slots[act].p; ytAlt = P.alt;
  showSlot(act);
  try { slots[old]?.p?.stopVideo(); } catch {} // l'anterior para (i deixa de gastar xarxa i descodificador)
  try { yt.mute(); } catch {}
  ytQuality();
  if (P.phase === 'ready') { ytSeek = null; ytFails = 0; ytTry = 0; ytStart = P.start; ytReady = vk; ytReadyAt = P.readyAt; }
  else ytSeek = { key: vk, offset: 0 };
}
// segons de vídeo ja carregats per davant de la posició actual
function ytAhead(p = yt) { try { const d = p.getDuration(), f = p.getVideoLoadedFraction(), t = p.getCurrentTime(); return d > 0 ? f * d - t : 0; } catch { return 0; } }
function ytState(e) {
  // quan el vídeo ja és carregat: salta al tros més conegut i s'espera aturat i en silenci fins que el presentador acaba de parlar
  if (e.data === 1 && ytSeek && ytSeek.key === ytKey) {
    ytStart = startFor(ytKey.split('|')[0], yt.getDuration() || 180);
    ytSeek = null; ytFails = 0; ytTry = 0; ytReady = ytKey; ytReadyAt = Date.now();
    ytQuality();
    if (Date.now() + ytClock() < ytMusicAt - 400) { yt.seekTo(ytStart, true); yt.pauseVideo(); }
    else ytGo();
    return;
  }
  // ja sona: si s'encalla (3 = buffering), el rellotge de la cançó s'espera fins que torni a sonar (1)
  if (ytStarted && ytStarted === ytKey) {
    if (e.data === 3 && ytStall !== ytKey) { ytStall = ytKey; ytStallAt = Date.now() + ytClock(); ytStalls++; ytClockAct('stall'); ytQuality(); }
    else if (e.data === 1 && ytStall === ytKey) { ytUnstall(); }
  }
}
function ytUnstall() { if (!ytStall) return; ytStall = ''; ytStallAt = 0; ytClockAct('play'); }
let ytClock = () => 0;
function ytGo() {
  if (!yt || ytStarted === ytKey) return;
  if (ytDead && ytDead === ytKey) { try { yt.pauseVideo(); } catch {} return; } // ja s'ha passat a la pista: no ha de sonar d'amagat
  ytStarted = ytKey; ytStartedAt = Date.now(); ytWaitFrom = 0;
  const late = (Date.now() + ytClock() - ytMusicAt) / 1000;
  // si la tele ha vist la cançó des del principi i el vídeo arrenca tard (tele lenta, xarxa, s'esperava que carregués), no se salta res:
  // comença per la tornada i el servidor endarrereix el rellotge. Si la tele s'ha connectat a mitja cançó, es posa al dia.
  const off = !ytFresh && late > 4 ? late : 0;
  if (ytFresh && late > 0.8) ytClockAct('late', { ms: Math.round(late * 1000) });
  if (ytStall !== ytKey) { ytStall = ytKey; ytStallAt = Date.now() + ytClock(); ytClockAct('stall'); } // fins que no soni de debò (estat 1), el rellotge compta com a encallat
  yt.seekTo(ytStart + off, true); yt.unMute(); yt.setVolume(100); ytVol = 100; yt.playVideo();
}
function ytError(e) {
  console.warn('YT error', e?.data, ytKey);
  const v = MEDIA(ytKey.split('|')[0]), key = ytKey;
  if (!v || !key) return;
  ytTry = (ytTry || 0) + 1;
  // 1r: vídeo de recanvi (o torna-ho a provar) · 2n: torna-ho a provar · després: següent cançó / pista
  ytReady = ''; ytStarted = ''; ytWaitFrom = 0; // el reintent ha de tornar a arrencar el vídeo
  if (ytStall === key) { ytStall = ''; ytStallAt = 0; ytClockAct('play'); } // mentre es reintenta, el rellotge no es queda penjat
  if (ytTry === 1 && v.alt && !ytAlt) { ytAlt = true; ytPlay(v, key, 0); return; }
  if (ytTry <= 2) { setTimeout(() => { if (ytKey === key) ytPlay(v, key, 0); }, 1200); return; }
  // només es salta la cançó si encara no havia de començar la música (com a molt 3 seguides)
  if (!pelis && Date.now() + ytClock() < ytMusicAt && (ytFails = (ytFails || 0) + 1) <= 3) ytSkip = key; // (pel·lícules: mai se salta, es mostra la pista) // se salta quan en Coco acabi de parlar
  else ytDead = key; // el vídeo no va: es mostra el disc i el títol en lloc del vídeo
}
// (per a les proves: estat del reproductor)
window.__ytdbg = () => ({ act, pre: pre && { id: pre.id, slot: pre.slot, phase: pre.phase, alt: pre.alt }, key: ytKey, ready: ytReady, started: ytStarted, stall: ytStall, dead: ytDead, states: slots.map((s) => { try { return s?.p?.getPlayerState?.() ?? null; } catch { return 'x'; } }), vids: slots.map((s) => { try { return s?.p?.getVideoData?.()?.video_id || null; } catch { return null; } }), ahead: +ytAhead().toFixed(1) });
// hora "de joc" per al compte enrere de la tele: mentre el vídeo no ha arrencat o està encallat, el rellotge no corre
function playNow(now, cur, vk) {
  if (!cur || cur.id || !vk || vk !== ytKey || ytDead === vk) return now;
  const mAt = cur.musicAt || cur.startAt;
  if (ytStarted !== vk) return Math.max(Math.min(now, mAt), now - 9000); // (com a molt el que s'espera a arrencar)
  if (ytStall === vk && ytStallAt) return Math.min(now, ytStallAt);
  return now;
}
// ---------- en Coco DJ, el presentador ----------
const djWatch = {};
let djRound = '', djUsed = {}, djSong = '', djSt = null;
// decideix què diu i fa en Coco a cada moment (una sola vegada per cançó, sense repetir res a la ronda)
function djControl(S, B, cur, now, mAt, H) {
  if (djRound !== String(B.startAt)) { djRound = String(B.startAt); djUsed = {}; djSong = ''; }
  if (S.phase !== 'bingo' || S.paused) { djShow(H, null); return; }
  if (!cur) { // instruccions inicials
    if (djSong !== 'intro') { djSong = 'intro'; djSt = { arrive: Date.now() + 1100, said: false, text: N.bingo.videoIntro, parts: [N.bingo.videoIntro] }; H.playOnce('djin'); }
  } else {
    const key = B.startAt + '|' + cur.n;
    if (djSong !== key) {
      djSong = key;
      const v = VIDEO[cur.audio];
      const ops = N.bingo.openers, op = ops[djPerm(B.startAt, ops.length)[(cur.n - 1) % ops.length]];
      const combo = vCombo(v), used = (djUsed[combo] = djUsed[combo] || []);
      let t = (cur.n + B.startAt) % TPL_N; for (let i = 0; i < TPL_N && used.includes(t); i++) t = (t + 1) % TPL_N;
      used.push(t);
      const tz = vTeaser(v, t);
      const late = now >= mAt; // si la tele s'ha connectat tard, no parla per sobre de la música
      stopVoice();
      djSt = { arrive: Date.now() + 800, said: late, text: `${op} ${tz}`, parts: [op, tz], party: null };
      for (const t of [op, tz]) { const a = new Audio(`/audio/voice/${hashText(t)}.mp3`); a.preload = 'auto'; } // es descarrega abans
      if (!late && !document.getElementById('djbox')?.classList.contains('on')) H.playOnce('djin');
    }
    if (cur.party && cur.id && !djSt.party && now > cur.revealAt + 2500 && now < cur.revealAt + 9000 && Date.now() > flashUntil) {
      const pp = djPerm(B.startAt + 7, N.bingo.party.length - 1).map((i) => i + 1); // la primera sempre és "Va, que no us veig ballar ni cantar!"
      const nParty = Math.floor(cur.n / 5) - 1;
      const pl = N.bingo.party[nParty === 0 ? 0 : pp[(nParty - 1) % pp.length]];
      djSt.party = { text: pl, until: now + 7000 }; djSt.saidAt = Date.now();
      sayNow(pl);
    }
  }
  if (djSt && !djSt.said && Date.now() >= djSt.arrive && Date.now() > flashUntil) { djSt.said = true; djSt.saidAt = Date.now(); sayNow(...djSt.parts); }
  const introOn = (!cur || now < mAt + (isSpeaking() ? 3000 : 0)) && (!djSt?.said || isSpeaking() || Date.now() < (djSt.saidAt || 0) + 1500);
  const partyOn = djSt?.party && now < djSt.party.until;
  djShow(H, introOn ? djSt : partyOn ? { text: djSt.party.text, said: true, partyMode: true } : null);
}
// en Coco de cos sencer: camina, mou la cua i les orelles, i la boca segueix la veu
function djBodySVG() {
  const curls = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#fur)"/>`).join('');
  const leg = (x, y, h, front) => `<g class="dj-leg ${front}"><rect x="${x}" y="${y}" width="10" height="${h}" rx="5" fill="url(#legf)"/>${curls([[x + 5, y + 10, 9]])}${curls([[x + 5, y + h + 4, 12]])}</g>`;
  return `<svg viewBox="0 0 220 200" class="dj-svg"><defs>
      <radialGradient id="fur" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8a6c60"/><stop offset=".45" stop-color="#3a2b25"/><stop offset="1" stop-color="#1a120f"/></radialGradient>
      <linearGradient id="legf" x1="0" x2="1"><stop offset="0" stop-color="#3a2b25"/><stop offset="1" stop-color="#1a120f"/></linearGradient>
      <radialGradient id="snout" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#6a544a"/><stop offset="1" stop-color="#231915"/></radialGradient>
      <linearGradient id="band" x1="0" x2="1"><stop offset="0" stop-color="#e23b3b"/><stop offset="1" stop-color="#b01f1f"/></linearGradient>
      <linearGradient id="glass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff7ac0"/><stop offset="1" stop-color="#7b2cff"/></linearGradient>
    </defs>
    <ellipse cx="110" cy="190" rx="72" ry="8" fill="#000" opacity=".4" class="dj-shadow"/>
    ${leg(60, 128, 44, 'dj-leg-b')}${leg(140, 128, 44, 'dj-leg-a')}
    <g class="dj-tail"><rect x="38" y="80" width="7" height="32" rx="3.5" fill="url(#legf)" transform="rotate(-25 42 110)"/>${curls([[32, 76, 13], [26, 70, 7], [38, 69, 7]])}</g>
    <g class="dj-bodyg">${curls([[58, 112, 17], [66, 126, 14], [52, 124, 11]])}<rect x="70" y="106" width="64" height="22" rx="11" fill="url(#legf)"/>${curls([[142, 108, 20], [150, 124, 15], [132, 122, 14], [140, 94, 13]])}</g>
    ${leg(76, 130, 46, 'dj-leg-a')}${leg(126, 130, 46, 'dj-leg-b')}
    <g class="dj-head">
      <g class="dj-ear dj-ear-l">${curls([[134, 70, 11], [131, 86, 12], [133, 102, 11], [136, 114, 8]])}</g>
      <g class="dj-ear dj-ear-r">${curls([[188, 70, 11], [191, 86, 12], [189, 102, 11], [186, 114, 8]])}</g>
      ${curls([[161, 38, 16], [145, 46, 13], [177, 46, 13], [149, 27, 11], [173, 27, 11], [161, 20, 12], [138, 58, 9], [184, 58, 9]])}
      <ellipse cx="161" cy="72" rx="23" ry="26" fill="url(#fur)"/>
      <g class="dj-shades"><rect x="143" y="33" width="15" height="9" rx="4" fill="url(#glass)"/><rect x="164" y="33" width="15" height="9" rx="4" fill="url(#glass)"/><rect x="157" y="36" width="8" height="2" fill="#222"/><rect x="146" y="34.5" width="5" height="2" rx="1" fill="#fff" opacity=".6"/></g>
      <path d="M131 60 C133 6, 189 6, 191 60" stroke="#1c1c1c" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="123" y="54" width="15" height="24" rx="6" fill="#ff4fa3"/><rect x="184" y="54" width="15" height="24" rx="6" fill="#ff4fa3"/>
      <rect x="125" y="57" width="4" height="17" rx="2" fill="#fff" opacity=".35"/>
      <g class="dj-brows"><path d="M146 58 q6 -4 11 0" stroke="#a88a7c" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M165 58 q6 -4 11 0" stroke="#a88a7c" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
      <circle cx="152" cy="67" r="6" fill="#fff"/><circle cx="170" cy="67" r="6" fill="#fff"/>
      <circle class="dj-pupil" cx="153" cy="68" r="3.8" fill="#120c0a"/><circle class="dj-pupil" cx="171" cy="68" r="3.8" fill="#120c0a"/>
      <circle cx="154.4" cy="66.4" r="1.3" fill="#fff"/><circle cx="172.4" cy="66.4" r="1.3" fill="#fff"/>
      <g class="dj-lids"><rect x="145" y="60" width="14" height="14" fill="#3a2b25"/><rect x="163" y="60" width="14" height="14" fill="#3a2b25"/></g>
      <ellipse cx="161" cy="84" rx="13" ry="10" fill="url(#snout)"/>
      <g class="dj-mouth"><ellipse class="dj-open" cx="161" cy="90" rx="7" ry="1.2" fill="#1a0508"/><ellipse class="dj-tongue" cx="161" cy="92" rx="4.5" ry="0" fill="#ff6b8a"/></g>
      <path d="M153 87.5 q4 3 8 0 q4 3 8 0" stroke="#0b0706" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="161" cy="79" rx="5.2" ry="3.8" fill="#0b0706"/><ellipse cx="159.6" cy="77.8" rx="1.7" ry="1" fill="#fff" opacity=".55"/>
      <path d="M140 99 L182 99 L161 118Z" fill="url(#band)"/><circle cx="161" cy="105" r="2" fill="#fff" opacity=".85"/><circle cx="153" cy="102" r="1.6" fill="#fff" opacity=".85"/><circle cx="169" cy="102" r="1.6" fill="#fff" opacity=".85"/>
    </g>
    <g class="dj-mic"><rect x="186" y="96" width="5" height="26" rx="2" fill="#555" transform="rotate(25 188 110)"/><circle cx="192" cy="94" r="7" fill="#aaa"/><path d="M186 92 h12 M186 95 h12" stroke="#777" stroke-width="1"/></g>
  </svg>`;
}
// cara d'en Coco amb boca, ulls i celles que es mouen
function djSVG() {
  const fur = '#241a16';
  const pts = [[50, 22, 13], [36, 28, 11], [64, 28, 11], [28, 42, 10], [72, 42, 10], [24, 58, 11], [76, 58, 11], [42, 18, 9], [58, 18, 9], [30, 74, 10], [70, 74, 10]];
  const blobs = pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fur}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#3d2e28"/>`).join('');
  return `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#ffe3b8"/>${blobs}
    <ellipse cx="50" cy="52" rx="20" ry="22" fill="${fur}"/>
    <g class="dj-brows"><path d="M34 36 q6 -4 12 0" stroke="#5a463c" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M54 36 q6 -4 12 0" stroke="#5a463c" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
    <circle cx="42" cy="47" r="5" fill="#fff"/><circle cx="58" cy="47" r="5" fill="#fff"/>
    <circle class="dj-pupil" cx="42.6" cy="47.6" r="3" fill="#120c0a"/><circle class="dj-pupil" cx="58.6" cy="47.6" r="3" fill="#120c0a"/>
    <circle cx="43.6" cy="46.4" r="1" fill="#fff"/><circle cx="59.6" cy="46.4" r="1" fill="#fff"/>
    <g class="dj-lids"><rect x="36" y="41" width="12" height="12" fill="${fur}"/><rect x="52" y="41" width="12" height="12" fill="${fur}"/></g>
    <ellipse cx="50" cy="61" rx="11" ry="8.5" fill="#33261f"/>
    <ellipse cx="50" cy="57" rx="4" ry="3" fill="#0b0706"/>
    <g class="dj-mouth"><ellipse class="dj-open" cx="50" cy="65.5" rx="6.5" ry="1.2" fill="#3b0d12"/><ellipse class="dj-tongue" cx="50" cy="67" rx="4" ry="0" fill="#ff6b8a"/></g>
    <path d="M43 64 q7 4 14 0" stroke="#0b0706" stroke-width="1.3" fill="none"/>
    <path d="M26 78 L74 78 L50 97Z" fill="#d22f2f"/></svg>`;
}
let djT = 0, djRaf = 0, djLast = 0;
function djLoop(t = 0) {
  djRaf = 0;
  const el = document.getElementById('djbox');
  if (!el || (!el.classList.contains('on') && !el.classList.contains('out'))) return; // amagat: el bucle s'atura (djShow el torna a engegar)
  djRaf = requestAnimationFrame(djLoop);
  if (isLite() && t - djLast < 80) return; // mode lleuger: la boca es mou a ~12 fps
  djLast = t;
  if (el.classList.contains('on')) {
    let lv = voiceLevel();
    if (lv < 0) lv = 0.35 + 0.35 * Math.sin(performance.now() / 70) * Math.sin(performance.now() / 130); // sense mesura: boca "parlant"
    djT = djT * 0.4 + lv * 0.6; // suavitzat
    const open = el.querySelector('.dj-open'), tg = el.querySelector('.dj-tongue');
    if (open) { open.setAttribute('ry', (1.2 + djT * 8).toFixed(2)); open.setAttribute('rx', (6.5 + djT * 1.5).toFixed(2)); }
    if (tg) tg.setAttribute('ry', (djT > 0.25 ? djT * 3.5 : 0).toFixed(2));
    el.style.setProperty('--lv', djT.toFixed(2));
  }
}
const djText = {};
// permutació "aleatòria" però fixa per a cada ronda (la llavor és l'hora d'inici)
function djPerm(seed, n) {
  const a = [...Array(n).keys()]; let x = seed % 2147483647 || 1;
  for (let i = n - 1; i > 0; i--) { x = (x * 16807) % 2147483647; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function djShow(H, st) {
  let el = document.getElementById('djbox');
  if (!el) {
    el = document.createElement('div'); el.id = 'djbox';
    el.innerHTML = `<div class="dj-walker">${djBodySVG()}</div><div class="dj-bubble"></div>`;
    document.body.appendChild(el);
  }
  const on = !!st;
  if (on && !el.classList.contains('on')) { el.classList.remove('out'); el.classList.add('on', 'walk'); clearTimeout(el._w); el._w = setTimeout(() => el.classList.remove('walk'), 1100); }
  if (!on && el.classList.contains('on')) { el.classList.remove('on'); el.classList.add('out', 'walk'); clearTimeout(el._w); el._w = setTimeout(() => el.classList.remove('out', 'walk'), 1200); }
  if ((on || el.classList.contains('out')) && !djRaf) djRaf = requestAnimationFrame(djLoop);
  el.classList.toggle('party', !!st?.partyMode);
  // la bafarada surt quan comença a parlar
  const bubble = on && st.said && (isSpeaking() || st.partyMode || el.classList.contains('spoke'));
  if (on && st.said && isSpeaking()) el.classList.add('spoke');
  if (!on) el.classList.remove('spoke');
  el.classList.toggle('bubble', !!bubble);
  el.classList.toggle('talk', on && isSpeaking());
  if (on && el._t !== st.text) { el._t = st.text; el.classList.remove('spoke'); el.querySelector('.dj-bubble').textContent = st.text; }
}
export function stopVideo() {
  document.getElementById('djbox')?.classList.remove('on', 'walk', 'bubble'); ytKey = ''; ytReady = ''; ytStarted = ''; ytWant = false; ytStall = ''; pre = null;
  for (const s of slots) { try { s?.p?.stopVideo(); } catch {} }
  document.getElementById('ytwrap')?.classList.remove('on', 'show'); document.getElementById('ytload')?.classList.remove('on'); document.documentElement.classList.remove('ytcover');
}
const said = new Set(); // frases ja dites (per no repetir-les)
const once = (k, ...parts) => { if (said.has(k)) return; said.add(k); say(...parts); };

let audioEl = null, playingKey = '', lastBanner = new Set(), overDone = '';
export function stopBingoAudio() { if (audioEl) { audioEl.pause(); audioEl = null; } playingKey = ''; stopVideo(); }

export function renderBingo(S, H) {
  const { $, esc, avatar, photos, net, clockOffset, playOnce, confetti, SFX, musicOn } = H;
  const B = S.bingo; if (!B) return;
  const now = Date.now() + clockOffset();
  const P = (id) => S.players.find((p) => p.id === id);
  const root = $('#bingo');

  // àudio de la cançó actual
  const cur = B.cur;
  const key = cur && !B.num && !B.video && S.phase === 'bingo' && !S.paused ? `${cur.audio}|${cur.rep}|${cur.startAt}` : '';
  if (key !== playingKey) {
    if (audioEl) { audioEl.pause(); audioEl = null; }
    playingKey = key;
    if (key && musicOn()) {
      audioEl = new Audio(`/audio/bingo/${cur.audio}.mp3`);
      audioEl.volume = 0.9;
      const off = Math.max(0, (now - cur.startAt) / 1000);
      audioEl.addEventListener('loadedmetadata', () => { if (off > 0.5 && off < audioEl.duration) audioEl.currentTime = off; }, { once: true });
      audioEl.play().catch(() => {});
    }
  }
  if (S.paused && audioEl) { audioEl.pause(); audioEl = null; playingKey = ''; }
  if (audioEl) audioEl.volume = isSpeaking() ? 0.3 : 0.9; // la cançó baixa quan parla el narrador
  pelis = !!B.pelis;
  if (B.video) {
    ytNet = net;
    const mAt = cur ? (cur.musicAt || cur.startAt) : 0;
    ytClock = clockOffset; ytMusicAt = mAt;
    const vk = cur && S.phase === 'bingo' && !S.paused && musicOn() ? `${cur.audio}|${cur.rep}|${cur.startAt}` : '';
    ytCur = cur ? { n: cur.n, rep: cur.rep || 0, revealed: !!cur.id } : null;
    if (vk !== ytKey) {
      ytKey = vk; ytTryAt = Date.now(); ytAlt = false; ytTry = 0; ytReady = ''; ytStarted = ''; ytDead = ''; ytSkip = ''; ytStall = ''; ytStallAt = 0; ytWaitFrom = 0;
      ytFresh = !!cur && now < mAt + 1500;
      if (vk && pelis && !MOVIE[cur.audio]?.yt) ytDead = vk; // sense vídeo: directament la pista d'emojis
      else if (vk) {
        ytWant = true; ytBox().classList.add('on');
        if (pre && pre.id === cur.audio && pre.phase !== 'fail' && slots[pre.slot]?.p) adopt(vk); // ja carregat a l'altre reproductor
        else ytPlay(MEDIA(cur.audio), vk, 0);
      }
      else { try { yt?.pauseVideo(); } catch {} ytBox().classList.remove('on', 'show'); }
    }
    const box = ytBox();
    box.classList.toggle('show', !!(cur && (cur.id || (pelis && ytStarted === vk && Date.now() - ytStartedAt > 2600)) && S.phase === 'bingo' && ytDead !== vk));
    box.classList.toggle('pelis', pelis); box.classList.toggle('guess', pelis && !cur?.id);
    if (ytDead && ytDead === vk) box.classList.remove('on');
    // el rètol de sobre del vídeo només es toca quan canvia (cada canvi obliga a repintar a sobre del vídeo)
    const cap = cur?.id && pelis ? `🎬 ${esc(MOVIE[cur.id].title)} (${MOVIE[cur.id].year})${MOVIE[cur.id].orig ? `<small>${esc(MOVIE[cur.id].orig)}</small>` : ''}`
      : cur?.id ? `🎬 ${esc(VIDEO[cur.id].title)} · ${esc(VIDEO[cur.id].artist)} (${VIDEO[cur.id].year})${VIDEO[cur.id].fact ? `<small>💡 ${esc(VIDEO[cur.id].fact)}</small>` : ''}`
      : pelis ? '' : null;
    if (cap !== null && cap !== ytCap) { ytCap = cap; box.querySelector('.ytcap').innerHTML = cap; }
    // quan el presentador acaba (o arriba l'hora), comença la música
    if (ytSkip && ytSkip === vk && !isSpeaking()) { ytSkip = ''; net.act('bnext'); }
    // (i no arrenca fins que en té uns segons carregats, com a molt uns segons d'espera: el rellotge no corre mentrestant)
    if (vk && ytReady === vk && ytStarted !== vk && now >= mAt - 200 && (!isSpeaking() || now > mAt + 3000)) {
      if (!ytWaitFrom) ytWaitFrom = Date.now();
      const need = isLite() ? 4 : 2.5;
      if (!ytFresh || Date.now() - ytReadyAt > 4000 || ytAhead() >= need || Date.now() - ytWaitFrom > (isLite() ? 7000 : 5000)) { try { ytGo(); } catch {} }
    }
    // la següent ja es va carregant (a la presentació, o quan aquesta ja s'ha revelat), en silenci a l'altre reproductor
    const nx = B.next;
    if (nx && S.phase === 'bingo' && !S.paused && musicOn() && (!pre || pre.id !== nx) && !(pelis && !MOVIE[nx]?.yt)
      && (!cur || (cur.id && cur.audio !== nx && now > cur.revealAt + (isLite() ? 2500 : 1000)))) preload(nx);
    // avís de "carregant" si el vídeo es fa esperar (o s'ha encallat) i el rellotge està aturat
    const waitLoad = !!vk && ytDead !== vk && !cur?.id && ((ytStarted !== vk && ytFresh && now > mAt + 1500 && !isSpeaking()) || (ytStall === vk && ytStallAt && now - ytStallAt > 1500));
    document.getElementById('ytload')?.classList.toggle('on', waitLoad);
    // per si no arriba l'avís del reproductor: quan ja sona de debò, el rellotge continua
    if (ytStall && ytStall === vk && ytStarted === vk) { try { if (yt?.getPlayerState?.() === 1) { ytStall = ''; ytClockAct('play'); } } catch {} }
    // vigilant: si el vídeo no és a punt quan toca, prova el de recanvi
    if (vk && ytStarted !== vk && now > mAt + 2500 && !ytAlt && MEDIA(cur.audio)?.alt && !djWatch[vk]) { djWatch[vk] = 1; ytAlt = true; ytReady = ''; ytPlay(MEDIA(cur.audio), vk, 0); }
    // pel·lícules: si als 6 s el vídeo encara no ha començat (també després d'una pausa o de recarregar la tele), es mostra la pista i el joc continua
    if (pelis && vk && ytStarted !== vk && ytDead !== vk && now > mAt + (ytReady === vk ? 12000 : 6000) && Date.now() > ytTryAt + 6000) { ytDead = vk; try { yt?.pauseVideo(); } catch {} box.classList.remove('on'); }
    // videoclips: si als 10 s encara no sona (vídeo encallat sense error), es deixa córrer: el joc continua amb el disc i, al final, el títol
    if (!pelis && vk && ytStarted !== vk && ytDead !== vk && now > mAt + (ytReady === vk ? 14000 : 10000) && Date.now() > ytTryAt + 10000) { ytDead = vk; try { yt?.pauseVideo(); } catch {} box.classList.remove('on'); }
    // fos al final: els últims 3,5 s el volum baixa a poc a poc i la imatge s'esvaeix
    const fadeLeft = cur ? cur.nextAt - now : 99999;
    const vol = fadeLeft < 3500 ? Math.max(0, Math.round(100 * fadeLeft / 3500)) : 100;
    const wantVol = isSpeaking() ? Math.min(25, vol) : vol;
    try { if (ytStarted === vk && wantVol !== ytVol) { ytVol = wantVol; yt?.setVolume(wantVol); } } catch {}
    box.classList.toggle('fade', fadeLeft < 1200);
    // amb el vídeo a sobre, el que hi ha a sota no es pinta (ni s'anima): menys feina per a la tele
    document.documentElement.classList.toggle('ytcover', box.classList.contains('show') && fadeLeft >= 1200 && box.classList.contains('on'));
    // presentador (en Coco DJ): surt mentre presenta la cançó i als moments de ball
    if (!pelis) djControl(S, B, cur, now, mAt, H); else djShow(H, null);
  }

  // celebracions
  for (const b of S.banners || []) {
    if (lastBanner.has(b.id)) continue;
    lastBanner.add(b.id);
    if (now - b.ts > 15000) continue;
    if (b.kind === 'bline') { SFX.magic?.(); flash(root, `🎉 ¡LÍNEA!`, P(b.pid), H); say(N.bingo.line); flashUntil = Date.now() + 4600; }
    if (b.kind === 'bingo') say(N.bingo.win);
  }

  if (S.phase === 'bingoOver') {
    const k = S.games + '|' + B.winner;
    if (overDone !== k) {
      stopBingoAudio();
      const w = P(B.winner);
      root.innerHTML = `<div class="bg-over">
        <div class="bg-big">🏆</div>
        <div class="kick">${B.byMarks ? (B.num ? 'Se han acabado las bolas' : B.pelis ? 'Se han acabado las películas' : 'Se han acabado las canciones') : '¡BINGO!'}</div>
        ${w ? `${avatar(w, photos, 'bg-win')}<h1 class="title-font gold">¡${esc((B.winners || [B.winner]).map((id) => P(id)?.name).filter(Boolean).join(' y '))} ${(B.winners || []).length > 1 || w.mates?.length ? 'ganan' : 'gana'} el bingo!</h1>` : '<h1 class="title-font gold">Fin del bingo</h1>'}
        ${B.line ? `<p class="bg-sub">🎉 Línea: ${esc(P(B.line)?.name || '')}</p>` : ''}
        <div class="bg-played">${B.played.map((id) => B.num ? `<span class="chip">${id}</span>` : B.pelis ? `<span class="chip">${esc(firstEmoji(MOVIE[id]?.emoji))} ${esc(MOVIE[id]?.title || '')}</span>` : `<span class="chip">${SONG[id]?.emoji || '🎵'} ${esc(SONG[id]?.title || '')}</span>`).join('')}</div>
        <button class="btn big" id="bgAgain">🔁 Volver a la sala</button></div>`;
      $('#bgAgain').onclick = () => net.act('restart');
      overDone = k; // només quan s'ha pogut dibuixar
      playOnce('victory'); confetti();
    }
    return;
  }
  overDone = '';

  // narrador
  if (S.phase === 'bingo' && B.num) {
    if (!cur) once('intro' + B.startAt, N.bingo.numIntro);
    else { once('num' + cur.n + '|' + (cur.rep || 0), N.num(cur.id)); }
  } else if (S.phase === 'bingo' && B.video) {
    if (false) {
    } else if (false) {
      const k = cur.n + '|' + cur.startAt, v = VIDEO[cur.audio];
      // (el presentador el controla djControl)
    }
  } else if (S.phase === 'bingo') {
    if (!cur) once('intro' + B.startAt, N.bingo.intro);
    else {
      const k = cur.n + '|' + cur.startAt;
      once('listen' + k, N.bingo.listen);
      if (!cur.id && (now - cur.startAt) / BINGO_SONG_MS > 0.45) once('hint' + k, N.bingo.hint, SONG[cur.audio]?.hint);
      if (cur.id) once('was' + k, N.bingo.was, SONG[cur.id].title);
    }
  }
  if (B.num) return renderNum(S, H, root, now, P);
  if (B.pelis) return renderPelis(S, H, root, now, P, cur);
  const started = !!cur;
  const pn = B.video ? playNow(now, cur, ytKey) : now; // (el compte enrere s'atura mentre el vídeo carrega)
  const left = cur ? Math.max(0, Math.ceil((cur.revealAt - Math.max(pn, cur.musicAt || 0)) / 1000)) : Math.max(0, Math.ceil((B.startAt - now) / 1000));
  const introPh = !!(B.video && cur && !cur.id && now < (cur.musicAt || 0));
  const prog = cur ? Math.max(0, Math.min(1, (pn - (cur.musicAt || cur.startAt)) / (B.songMs || BINGO_SONG_MS))) : 0;
  const song = cur?.id ? SONG[cur.id] : null;
  const main = !started
    ? `<div class="bg-howto"><div class="bg-big">${B.video ? '🎬' : '🎵'}</div><h1 class="title-font gold">${B.video ? '¡Bingo de videoclips!' : '¡Bingo musical!'}</h1>
        ${B.video ? '<p class="bg-vsub">🎧 Coco DJ os presenta cada canción · 📱 marcadla en el móvil · 🎉 ¡línea y bingo!</p>' : `<ol><li>Cada uno tiene un cartón con 12 canciones en el móvil.</li><li>Escuchad la tele: si la reconocéis, tocadla en el móvil. Si no la marcáis vosotros, no se marca: ¡estad atentos! Las que ya han salido las podéis marcar más tarde.</li>
        <li>Si marcáis una canción que no ha sonado, os quedáis bloqueados 5 segundos 🙈</li><li>Fila o columna entera = <b>LÍNEA</b>. Las 12 = <b>¡BINGO!</b></li></ol>`}
        <div class="bg-count">Empieza en ${left}…</div></div>`
    : introPh ? `<div class="bg-stage dj-stage"><div class="bg-num">Canción ${cur.n} de ${B.total}</div><div class="dj-spot"></div><div class="dj-onair">🎙️ EN DIRECTO · COCO DJ</div></div>`
    : `<div class="bg-stage ${song ? 'revealed' : 'playing'}">
        <div class="bg-num">Canción ${cur.n} de ${B.total}</div>
        <div class="vinyl ${song ? '' : 'spin'}"><div class="lbl">${song ? song.emoji : '🎵'}</div></div>
        ${song ? `<div class="bg-title"><small>Era…</small>${song.emoji} ${esc(song.title)}</div>`
               : `<div class="eq">${Array.from({ length: 14 }, (_, i) => `<span style="animation-delay:${(i * 0.13) % 0.9}s"></span>`).join('')}</div><div class="bg-q">¿Qué canción es? 🤔 <b>${left}</b></div><div class="bg-hint" style="visibility:${prog > 0.45 ? 'visible' : 'hidden'}">💡 Pista: ${esc(SONG[cur.audio]?.hint || '')}</div>`}
        <div class="bg-bar"><i style="width:${prog * 100}%"></i></div>
        <div class="bg-ctl"><button class="btn ghost" id="bgRep">🔁 Volver a ponerla</button><button class="btn ghost" id="bgNext">⏭️ Siguiente canción</button></div>
      </div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(P(B.line)?.name || '')}</span>` : ''}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => { const m = B.counts[p.id] || []; const n = m.filter(Boolean).length; return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b>
        <div class="mini9">${m.map((x) => `<i class="${x ? 'on' : ''}"></i>`).join('')}</div><span class="n">${n}/12</span></div>`; }).join('')}
      <h3>Ya han sonado</h3><div class="bg-played">${B.played.slice().reverse().map((id) => `<span class="chip">${SONG[id].emoji} ${esc(SONG[id].title)}</span>`).join('') || '<span class="muted">Ninguna todavía</span>'}</div></div>`;
  const html = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
  // redibuixa sense perdre l'animació del disc si només canvia el comptador
  const sig = [S.phase, cur?.n, cur?.rep, !!song, B.played.length, JSON.stringify(B.counts), B.line, started, introPh].join('|');
  if (root._sig !== sig) {
    root._sig = sig; root.innerHTML = html;
    $('#bgRep')?.addEventListener('click', () => net.act('brepeat'));
    $('#bgNext')?.addEventListener('click', () => net.act('bnext'));
    if (song) SFX.ding?.();
  } else {
    const q = root.querySelector('.bg-q b'); if (q) q.textContent = left;
    const hn = root.querySelector('.bg-hint'); if (hn) hn.style.visibility = prog > 0.45 ? 'visible' : 'hidden';
    const c = root.querySelector('.bg-count'); if (c) c.textContent = `Empieza en ${left}…`;
    const bar = root.querySelector('.bg-bar i'); if (bar) bar.style.width = prog * 100 + '%';
  }
}

function renderNum(S, H, root, now, P) {
  const { esc, avatar, photos, net } = H;
  const B = S.bingo, cur = B.cur;
  const left = Math.max(0, Math.ceil((B.startAt - now) / 1000));
  const called = new Set(B.played);
  const main = !cur
    ? `<div class="bg-howto"><div class="bg-big">🔢</div><h1 class="title-font gold">¡Bingo!</h1>
        <ol><li>Cada uno tiene un cartón con 15 números en el móvil.</li><li>El narrador va cantando números: si lo tenéis, ¡tocadlo!</li>
        <li>Si marcáis un número que no ha salido, os quedáis bloqueados 5 segundos 🙈</li><li>Una fila entera = <b>LÍNEA</b>. Todo el cartón = <b>¡BINGO!</b></li></ol>
        <div class="bg-count">Empieza en ${left}…</div></div>`
    : `<div class="bn-stage"><div class="bg-num">Bola ${cur.n} de 90</div>
        <div class="bn-ball" style="--h:${(cur.id * 37) % 360}"><span>${cur.id}</span></div>
        <div class="bn-last">${B.played.slice(-6, -1).reverse().map((n) => `<span>${n}</span>`).join('')}</div>
        <div class="bn-board">${Array.from({ length: 90 }, (_, i) => `<i class="${called.has(i + 1) ? 'on' : ''} ${cur.id === i + 1 ? 'cur' : ''}">${i + 1}</i>`).join('')}</div>
        <div class="bg-ctl"><button class="btn ghost" id="bnSlow">🐢 Más lento</button><button class="btn ghost" id="bgRep">🔁 Repetir</button><button class="btn ghost" id="bnFast">🐇 Más rápido</button><span class="muted">cada ${(B.speed / 1000).toFixed(1)} s</span></div></div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(P(B.line)?.name || '')}</span>` : ''}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => { const n = (B.counts[p.id] || []).filter(Boolean).length; return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b><div class="bn-prog"><i style="width:${n / 15 * 100}%"></i></div><span class="n">${n}/15</span></div>`; }).join('')}</div>`;
  const sig = ['num', cur?.n, B.speed, JSON.stringify(B.counts), B.line, !!cur].join('|');
  if (root._sig !== sig) {
    root._sig = sig; root.innerHTML = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
    root.querySelector('#bgRep')?.addEventListener('click', () => net.act('brepeat'));
    root.querySelector('#bnSlow')?.addEventListener('click', () => net.act('bspeed', { d: -1 }));
    root.querySelector('#bnFast')?.addEventListener('click', () => net.act('bspeed', { d: 1 }));
    if (cur) H.SFX.ding?.();
  } else { const c = root.querySelector('.bg-count'); if (c) c.textContent = `Empieza en ${left}…`; }
}

function flash(root, txt, p, H) {
  const el = document.createElement('div');
  el.className = 'bg-flash';
  el.innerHTML = `<div>${txt}</div>${p ? H.avatar(p, H.photos) + `<b>${H.esc(p.name)}</b>` : ''}`;
  document.body.appendChild(el);
  H.playOnce('sting'); H.confetti();
  setTimeout(() => el.remove(), 4200);
}

// ---------- bingo de pel·lícules (sense presentador) ----------
function renderPelis(S, H, root, now, P, cur) {
  const { esc, avatar, photos, net, SFX } = H;
  const B = S.bingo;
  const pn = B.video ? playNow(now, cur, ytKey) : now; // (el compte enrere s'atura mentre el vídeo carrega)
  const left = cur ? Math.max(0, Math.ceil((cur.revealAt - Math.max(pn, cur.musicAt || 0)) / 1000)) : Math.max(0, Math.ceil((B.startAt - now) / 1000));
  const prog = cur ? Math.max(0, Math.min(1, (pn - (cur.musicAt || cur.startAt)) / (B.songMs || 25000))) : 0;
  const m = cur ? MOVIE[cur.audio] : null, shown = cur?.id ? MOVIE[cur.id] : null;
  const vk = cur ? `${cur.audio}|${cur.rep}|${cur.startAt}` : '';
  const clue = !!cur && (ytDead === vk || !m?.yt || !H.musicOn());
  const main = !cur
    ? `<div class="bg-howto"><div class="bg-big">🎬</div><h1 class="title-font gold">¡Bingo de películas!</h1>
        <ol><li>Cada uno tiene un cartón con 12 películas en el móvil.</li><li>En la tele sale un trozo de una película: si la reconocéis, tocadla en el móvil. Si no la marcáis vosotros, no se marca: ¡estad atentos! Las que ya han salido las podéis marcar más tarde.</li>
        <li>Si marcáis una película que todavía no ha salido, os quedáis bloqueados 5 segundos 🙈</li><li>Fila o columna entera = <b>LÍNEA</b>. Las 12 = <b>¡BINGO!</b></li></ol>
        <div class="bg-count">Empieza en ${left}…</div></div>`
    : `<div class="bg-stage pl-stage ${shown ? 'revealed' : 'playing'}">
        <div class="bg-num">Película ${cur.n} de ${B.total}</div>
        ${shown ? `<div class="pl-emo">${esc(shown.emoji)}</div><div class="bg-title"><small>Era…</small>${esc(shown.title)} <span class="pl-y">(${shown.year})</span></div>${shown.orig ? `<div class="pl-orig">${esc(shown.orig)}</div>` : ''}`
          : clue ? `<div class="pl-clap">🎬</div><div class="pl-emo">${esc(m.emoji)}</div><div class="bg-q">¿Qué película es? 🤔 <b>${left}</b></div><div class="bg-hint pl-scene" style="visibility:${prog > 0.35 ? 'visible' : 'hidden'}">💡 ${esc(m.scene)}</div>`
          : `<div class="pl-clap spin">🎞️</div><div class="bg-q">¿Qué película es? 🤔 <b>${left}</b></div>`}
        <div class="bg-bar"><i style="width:${prog * 100}%"></i></div>
        <div class="bg-ctl"><button class="btn ghost" id="bgRep">🔁 Volver a ponerla</button><button class="btn ghost" id="bgNext">⏭️ Siguiente película</button></div>
      </div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(P(B.line)?.name || '')}</span>` : ''}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => { const c = B.counts[p.id] || []; const n = c.filter(Boolean).length; return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b>
        <div class="mini9">${c.map((x) => `<i class="${x ? 'on' : ''}"></i>`).join('')}</div><span class="n">${n}/12</span></div>`; }).join('')}
      <h3>Ya han salido</h3><div class="bg-played">${B.played.slice().reverse().map((id) => `<span class="chip">${esc(firstEmoji(MOVIE[id]?.emoji))} ${esc(MOVIE[id]?.title || '')}</span>`).join('') || '<span class="muted">Ninguna todavía</span>'}</div></div>`;
  const sig = ['pelis', S.phase, cur?.n, cur?.rep, !!shown, clue, B.played.length, JSON.stringify(B.counts), B.line].join('|');
  if (root._sig !== sig) {
    root._sig = sig; root.innerHTML = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
    root.querySelector('#bgRep')?.addEventListener('click', () => net.act('brepeat'));
    root.querySelector('#bgNext')?.addEventListener('click', () => net.act('bnext'));
    if (shown) SFX.ding?.();
  } else {
    const q = root.querySelector('.bg-q b'); if (q) q.textContent = left;
    const hn = root.querySelector('.pl-scene'); if (hn) hn.style.visibility = prog > 0.35 ? 'visible' : 'hidden';
    const c = root.querySelector('.bg-count'); if (c) c.textContent = `Empieza en ${left}…`;
    const bar = root.querySelector('.bg-bar i'); if (bar) bar.style.width = prog * 100 + '%';
  }
}
