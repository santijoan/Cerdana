// Karaoke a la tele: escenari amb focus, vídeo de KARAOKE de YouTube a pantalla completa (música sense veu + lletra),
// votacions amb estrelles i marcador
import { KSONG } from './karaoke-songs.js';
import { LANGS, LANG_TAG, fmt, starsHTML, songSub } from './karaoke-data.js';
import { isLite } from '../tv-lite.js';

export const tick = true;
let built = '', mainKey = '', sideKey = '', lastStep = '', lastSec = -1, lastClaps = 0, revealT = [];

// ---------- reproductor de YouTube (propi del karaoke) ----------
// Com al bingo: youtube-nocookie i, a les Smart TV (mode lleuger), qualitat mitjana perquè no es talli.
// Si un vídeo no es pot reproduir (ni el de recanvi), la tele ho diu al servidor ('bad') i aquest posa una altra cançó;
// els vídeos que fallen es recorden en aquesta tele uns dies (localStorage.kkBad) i no es tornen a proposar.
const YT_API_MS = 12000;  // si l'API de YouTube no arriba en 12 s, es dona per perduda (es torna a provar a la cançó següent)
const loadMs = () => (isLite() ? 22000 : 12000); // temps perquè el reproductor estigui a punt (les Smart TV són lentes)
const STUCK_MS = 30000;   // a punt però sense arrencar mai (buffering eternament): vídeo de recanvi
const TAP_MS = 5000;      // ha de sonar i no sona (el navegador bloqueja la reproducció automàtica): botó ▶️
let yt = null, ytKey = '', ytAlt = false, ytDead = false, ytReady = false, ytStarted = false, ytEnded = false, ytPlaying = false;
let ytAttemptAt = 0, ytPaused = false, ytSaidDead = '', ytNoVid = '', ytApi = null, ytPReady = false, ytGoAt = 0, ytLeftSent = '', ytBadSent = '', ytAvoidSent = '', ytNoApi = false;
let cur = { s: null, ctx: null }; // últim estat, per als callbacks del reproductor

function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve(true);
  if (!ytApi) {
    ytApi = new Promise((res) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { prev?.(); } catch {} res(true); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api';
        sc.onerror = () => { sc.remove(); res(false); };
        document.head.appendChild(sc);
      }
    });
  }
  // si falla o tarda massa, es torna a provar a la cançó següent
  return Promise.race([ytApi, new Promise((r) => setTimeout(() => r(false), YT_API_MS))]).then((ok) => { if (!ok && !(window.YT && window.YT.Player)) ytApi = null; return ok || !!(window.YT && window.YT.Player); });
}
const step = () => cur.s?.party?.step || {};
const nowMs = () => (cur.ctx ? cur.ctx.now() : Date.now());
// vídeos que ja han fallat en aquesta tele (3 dies)
const BAD_DAYS = 3 * 864e5;
function badList() { try { const o = JSON.parse(localStorage.kkBad || '{}'); const t = Date.now(); return Object.keys(o).filter((k) => t - o[k] < BAD_DAYS); } catch { return []; } }
function markBad(id) { try { const o = JSON.parse(localStorage.kkBad || '{}'); const t = Date.now(); for (const k of Object.keys(o)) if (t - o[k] > BAD_DAYS) delete o[k]; o[id] = t; localStorage.kkBad = JSON.stringify(o); } catch {} }

function ytDestroy() {
  try { yt?.destroy(); } catch {}
  yt = null;
  const box = document.getElementById('kkYtBox');
  if (box) box.innerHTML = '';
}
const ytQuality = () => { if (!isLite()) return; try { yt?.setPlaybackQuality?.('medium'); } catch {} };
async function ytLoad(key, vid) {
  ytReady = false; ytPReady = false; ytStarted = false; ytEnded = false; ytPlaying = false; ytAttemptAt = Date.now();
  const ok = await loadYT();
  if (key !== ytKey) return;
  if (!ok) return ytFail(key, 'api');
  ytDestroy();
  const box = document.getElementById('kkYtBox');
  if (!box) return;
  const div = document.createElement('div'); box.appendChild(div);
  ytAttemptAt = Date.now();
  try {
    yt = new window.YT.Player(div, {
      width: '100%', height: '100%', videoId: vid, host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin, ...(isLite() ? { vq: 'medium' } : {}) },
      events: {
        onReady: (e) => { if (key !== ytKey) return; ytPReady = true; ytAttemptAt = Date.now(); try { e.target.mute(); ytQuality(); e.target.playVideo(); } catch {} noCaptions(); },
        onStateChange: (e) => ytState(e, key),
        onError: (e) => { console.warn('karaoke YT error', e?.data); ytFail(key, 'err' + e?.data); },
      },
    });
  } catch (e) { ytFail(key, 'ex'); }
}
// sense subtítols automàtics de YouTube (YouTube els activa sol quan el vídeo comença sense so): taparien la lletra del karaoke
function noCaptions() { try { yt?.unloadModule?.('captions'); yt?.unloadModule?.('cc'); } catch {} }
function sendLeft() {
  const S = step();
  if (S.k !== 'sing' || ytLeftSent === S.id) return;
  const d = yt?.getDuration?.() || 0, t = yt?.getCurrentTime?.() || 0;
  if (d > 5) { ytLeftSent = S.id; cur.ctx?.act('left', { id: S.id, ms: Math.round((d - t) * 1000) }); }
}
function ytState(e, key) {
  if (key !== ytKey || !yt) return;
  if (e.data === 1) { noCaptions(); ytQuality(); }
  if (e.data === 1 && !ytReady) {
    // primer cop que es reprodueix: es deixa preparat al principi (els karaokes tenen compte enrere) fins que toqui cantar
    ytReady = true;
    const S = step();
    if (S.k !== 'sing' || nowMs() < S.startAt) { try { yt.seekTo(0, true); yt.pauseVideo(); } catch {} }
    else ytGo();
    paint();
    return;
  }
  if (e.data === 1 && ytStarted) { ytPlaying = true; sendLeft(); paint(); }
  if (e.data === 0 && ytStarted && !ytEnded) {
    // el vídeo de karaoke s'ha acabat: la tele ho diu al servidor i es passa a votar
    ytEnded = true;
    const S = step();
    if (S.k === 'sing') cur.ctx?.act('ended', { id: S.id });
    paint();
  }
}
function ytGo() {
  const S = step();
  if (!yt || !ytPReady || ytStarted || S.k !== 'sing' || cur.s?.paused) return;
  // sempre des del principi: el vídeo de karaoke porta el compte enrere i la lletra sincronitzada
  try { yt.seekTo(0, true); yt.unMute(); yt.setVolume(100); ytQuality(); yt.playVideo(); } catch {}
  noCaptions(); setTimeout(noCaptions, 1500);
  ytStarted = true; ytPaused = false; ytGoAt = Date.now();
  // es canta fins que s'acaba el vídeo (el servidor ho limita a 4 minuts): la durada s'envia quan comença a sonar
  if (yt.getPlayerState?.() === 1) { ytPlaying = true; sendLeft(); }
  paint();
}
// el vídeo no va: el de recanvi; si tampoc, una altra cançó (servidor) o, si ja és tard, es canta sense vídeo
function ytFail(key, why) {
  if (key !== ytKey || ytDead) return;
  const S = step(), v = KSONG[S.song];
  if (!ytAlt && v?.alt && why !== 'api') { ytAlt = true; ytLoad(key, v.alt); return; }
  ytDead = true; ytDestroy();
  // si l'API de YouTube no carrega no és culpa del vídeo: no es recorda com a dolent
  if (why !== 'api' && v) markBad(v.id);
  // (si és l'API de YouTube la que no arriba, canviar de cançó no serviria de res: es canta sense vídeo)
  ytNoApi = why === 'api';
  if (!ytNoApi && (S.k === 'ready' || S.k === 'sing') && ytBadSent !== S.id && !cur.s?.paused) { ytBadSent = S.id; cur.ctx?.act('bad', { id: S.id }); }
  paint();
}
// mostra/amaga el vídeo segons l'estat del reproductor
function paint() {
  const w = document.getElementById('kkVid');
  if (!w) return;
  const S = step();
  w.classList.toggle('on', S.k === 'sing');
  w.classList.toggle('load', !!ytKey);
  w.classList.toggle('playing', S.k === 'sing' && ytStarted && !ytDead && !ytEnded);
  // ha de sonar i no sona: el navegador de la tele no deixa reproduir sol → botó gran (OK al comandament)
  const tap = S.k === 'sing' && ytStarted && !ytPlaying && !ytDead && !ytEnded && !cur.s?.paused && Date.now() - ytGoAt > TAP_MS;
  const tb = document.getElementById('kkTap');
  if (tb && tb.classList.contains('on') !== tap) { tb.classList.toggle('on', tap); if (tap) try { tb.focus({ preventScroll: true }); } catch {} }
  const late = ytNoApi || (S.k === 'sing' && ((S.swaps || 0) >= 2 || nowMs() - S.startAt > 24000)); // ja no es canviarà de cançó
  const nv = document.getElementById('kkNoVidMsg');
  if (nv) {
    const t = ytDead ? (late ? '📼 ¡Cantamos sin vídeo!' : '📼 Este vídeo no funciona: buscamos otra canción…') : ytEnded ? '👏 ¡Hasta el final!' : '⏳ Cargando el vídeo…';
    if (nv.dataset.t !== t) { nv.dataset.t = t; nv.textContent = t; } // (amb emojis en imatge, textContent no coincidiria)
  }
  if (S.k === 'sing' && ytDead && ytSaidDead !== ytKey && late) { ytSaidDead = ytKey; cur.ctx?.say('¡Cantamos sin vídeo!'); }
  // sense vídeo no cal esperar 4 minuts: el servidor escurça el temps
  if (S.k === 'sing' && ytDead && ytNoVid !== S.id && !cur.s?.paused) { ytNoVid = S.id; cur.ctx?.act('novid', { id: S.id }); }
}
function ytTap() {
  try { yt?.unMute(); yt?.setVolume(100); yt?.playVideo(); } catch {}
  ytGoAt = Date.now(); paint();
}
function ytControl(s) {
  const G = s.party, S = G.step;
  const want = (S.k === 'ready' || S.k === 'sing') && KSONG[S.song] ? `${s.games}|${S.n}|${S.song}` : '';
  if (want !== ytKey) {
    ytKey = want; ytAlt = false; ytDead = false; ytNoApi = false; ytReady = false; ytPReady = false; ytStarted = false; ytEnded = false; ytPlaying = false;
    ytDestroy();
    if (want) ytLoad(want, KSONG[S.song].yt);
  }
  if (!want) return paint();
  // vigilant: si no arrenca, vídeo de recanvi i després una altra cançó
  if (s.paused) ytAttemptAt = Math.max(ytAttemptAt, Date.now() - loadMs() + 3000); // en pausa no compta
  const age = Date.now() - ytAttemptAt;
  if (!ytDead && !ytPReady && age > loadMs()) ytFail(want, 'timeout');
  // a punt però mai arrenca sol (reproducció automàtica bloquejada o buffering): quan toqui cantar s'intenta igualment
  else if (!ytDead && ytPReady && !ytReady && S.k === 'sing' && !s.paused && nowMs() >= S.startAt - 150) { ytReady = true; ytGo(); }
  // ha arrencat (o s'ha intentat) però no sona de cap manera
  if (!ytDead && S.k === 'sing' && ytStarted && !ytPlaying && !s.paused && Date.now() - ytGoAt > STUCK_MS) ytFail(want, 'stuck');
  if (S.k === 'sing' && !s.paused && ytReady && !ytStarted && nowMs() >= S.startAt - 150) ytGo();
  if (ytStarted && yt) {
    try {
      if (s.paused && !ytPaused) { yt.pauseVideo(); ytPaused = true; }
      else if (!s.paused && ytPaused) { yt.playVideo(); ytPaused = false; ytGoAt = Date.now(); }
    } catch {}
  }
  paint();
}

// ---------- afinòmetre en directe (nivell del micròfon del mòbil de qui canta) ----------
const mic = {}; // pid → { l, s, v, n, at }
window.addEventListener('netmsg', (e) => {
  const m = e.detail;
  if (!m || m.t !== 'kkm' || !m.p) return;
  mic[m.p] = { l: m.l || 0, s: m.s || 0, v: !!m.v, n: m.n, at: Date.now() };
  paintMic();
});
function paintMic() {
  const box = document.getElementById('kkAfi');
  if (!box) return;
  const S = step(), t = cur.s?.party?.teams.find((x) => x.id === S.team);
  const live = S.k === 'sing' && t ? t.pids.map((id) => mic[id]).filter((x) => x && x.n === S.n && Date.now() - x.at < 3000) : [];
  box.classList.toggle('on', live.length > 0);
  if (!live.length) return;
  const best = live.reduce((a, b) => (b.s > a.s ? b : a));
  const lv = Math.max(...live.map((x) => x.l));
  const f = box.querySelector('.kk-afi-fill'), n = box.querySelector('.kk-afi-n');
  if (f) f.style.transform = `scaleY(${Math.max(0.03, lv / 100).toFixed(2)})`;
  box.classList.toggle('voz', live.some((x) => x.v));
  if (n && n.textContent !== String(best.s)) n.textContent = best.s;
}

// ---------- dibuix ----------
function shell() {
  const bars = Array.from({ length: 14 }, (_, i) => `<i style="--d:${(i * 0.13) % 0.9}s;--h:${30 + ((i * 37) % 60)}%"></i>`).join('');
  return `<div class="kk">
    <div class="kk-bg"><div class="kk-spot a"></div><div class="kk-spot b"></div><div class="kk-spot c"></div><div class="kk-floor"></div></div>
    <div class="kk-main" id="kkMain"></div>
    <div class="kk-vid" id="kkVid">
      <div class="kk-novid"><div class="kk-mic big">🎤</div><div class="kk-eq">${bars}</div><div class="kk-nvt" id="kkNoVidSong"></div><div class="kk-nvm" id="kkNoVidMsg"></div></div>
      <div class="kk-ytbox" id="kkYtBox"></div>
      <div class="kk-ov" id="kkOv"></div>
      <div class="kk-afi" id="kkAfi"><div class="kk-afi-t">¡Afinómetro!</div><div class="kk-afi-bar"><i class="kk-afi-fill"></i></div><div class="kk-afi-n">0</div><small>🎤 móvil</small></div>
      <button class="kk-tap" id="kkTap">▶️ Pulsa OK para empezar el vídeo</button>
      <button class="kk-skip" id="kkSkipV">⏭️ Saltar</button>
    </div>
    <aside class="kk-side" id="kkSide"></aside></div>`;
}
const songHTML = (ctx, id, cls = '') => { const v = KSONG[id]; return v ? `<div class="kk-song ${cls} ${v.title.length > 24 ? 'long2' : v.title.length > 14 ? 'long' : ''}"><div class="kk-ti title-font">${ctx.esc(v.title)}</div><div class="kk-ar">${ctx.esc(songSub(v))}</div></div>` : ''; };
const cd = (end) => `<span class="kk-cd" data-end="${end}"></span>`;
const skipBtn = '<button class="kk-skip" data-kkskip>⏭️ Saltar</button>';

function sideHTML(s, ctx) {
  const G = s.party, S = G.step;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  const sung = (id) => G.perfs.filter((p) => p.team === id);
  const pos = S.n ? `Actuación ${S.n} de ${G.total}` : `${G.total} actuaciones`;
  return `<div class="kk-sh"><span>🏆 Marcador</span><small>${G.rounds > 1 ? `Ronda ${S.round || 1}/${G.rounds} · ` : ''}${pos}</small></div>
    ${rank.map((t, i) => `<div class="kk-row ${S.team === t.id && S.k !== 'intro' ? 'cur' : ''}" style="--tc:${t.color}"><span class="kk-pos">${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b>${S.team === t.id && S.k !== 'intro' ? '<span class="kk-now">🎤</span>' : ''}<span class="kk-sc">${G.teams.length > 1 ? fmt(G.score[t.id]) + '<small>⭐' : `${Math.max(0, ...sung(t.id).map((p) => p.applause || 0))}%<small>👏`} · ${sung(t.id).length}/${G.rounds}</small></span></div>`).join('')}`;
}

function mainHTML(s, ctx) {
  const G = s.party, S = G.step, t = ctx.team(S.team), v = KSONG[S.song];
  switch (S.k) {
    case 'intro': {
      const first = G.queue.filter((q) => q.round === 1).map((q) => ctx.team(q.team));
      return `<div class="kk-pane kk-intro ${first.length > 6 ? 'many' : ''}"><div class="kk-mic">🎤</div><h1 class="title-font gold">¡Karaoke!</h1>
        <ul class="kk-rules"><li>🎶 Cada ${G.teamMode === 'parelles' ? 'pareja' : 'jugador'} elige una canción en el móvil.</li><li>📺 En la tele sale el karaoke: música sin voz y la letra. ¡A cantar!</li>
          ${G.teams.length > 1 ? `<li>⭐ Los demás puntúan la actuación de 1 a 5 estrellas desde el móvil.</li>
          <li>🏆 Gana quien sume más estrellas${G.rounds > 1 ? ` en ${G.rounds} rondas` : ''}.</li>` : `<li>👏 Después de cada canción, la sala aplaude: ¡pulsad 👏 en el móvil!</li><li>🎤 ${G.rounds} canciones para calentar la voz.</li>`}
          <li>🎙️ <b>Afinómetro:</b> quien canta puede activar el micrófono de su móvil y ganar ${G.teams.length > 1 ? 'hasta 1 estrella extra' : 'más aplauso'} si canta con ganas y afinado.</li></ul>
        <div class="kk-order"><small>Orden</small>${first.map((x, i) => `<span class="kk-ord">${i + 1}. ${ctx.teamChip(x)}</span>`).join('')}</div></div>`;
    }
    case 'choose':
      return `<div class="kk-pane">${skipBtn}<div class="kk-kick">Turno de</div>${ctx.teamChip(t)}<h2 class="kk-h">está eligiendo la canción en el móvil… ${cd(S.endsAt)}</h2>
        <div class="kk-opts">${S.opts.map((id) => { const o = KSONG[id]; return o ? `<div class="kk-opt"><span class="kk-tag ${o.lang}">${LANG_TAG[o.lang] || ''}</span><b>${ctx.esc(o.title)}</b><small>${ctx.esc(songSub(o))}</small></div>` : ''; }).join('')}</div>
        ${S.rerolled ? '<p class="kk-note">🔀 ¡Han pedido otras canciones!</p>' : ''}</div>`;
    case 'ready':
      return `<div class="kk-pane kk-ready">${skipBtn}${S.swapped && KSONG[S.swapped] ? `<p class="kk-swap">📼 El vídeo de «${ctx.esc(KSONG[S.swapped].title)}» no funciona ahora mismo: ¡os ponemos otra canción!</p>` : ''}<div class="kk-kick">${S.auto ? '🎲 Canción al azar para' : 'Preparaos'}</div>${ctx.teamChip(t)}
        ${songHTML(ctx, S.song, 'xl')}<div class="kk-lang">${LANGS[v?.lang] || ''}</div><div class="kk-count" id="kkCount"></div></div>`;
    case 'sing':
      return '';
    case 'vote': {
      const voters = S.voters.map((id) => ctx.P(id)).filter(Boolean);
      return `<div class="kk-pane kk-vote">${skipBtn}<div class="kk-kick">⭐ ¡Ahora toca votar!</div><div class="kk-bigstars">${starsHTML(5, 'pulse')}</div>
        <h2 class="kk-h">¿Qué tal lo ha hecho ${ctx.teamChip(t)}?</h2>${songHTML(ctx, S.song)}
        <p class="kk-note">Votad desde el móvil · ${cd(S.endsAt)} s</p>
        <div class="kk-voters">${voters.map((p) => `<span class="kk-vtr" data-vp="${p.id}">${ctx.avatar(p, ctx.photos)}<i>✓</i></span>`).join('')}</div></div>`;
    }
    case 'applause':
      return `<div class="kk-pane kk-app">${skipBtn}<div class="kk-kick">👏 ¡Fuertes esos aplausos!</div>${ctx.teamChip(t)}${songHTML(ctx, S.song)}
        <div class="kk-meter"><div class="kk-fill" id="kkFill"></div><span id="kkPct"></span></div><p class="kk-note">¡Pulsad 👏 en el móvil y aplaudid bien fuerte! ${cd(S.endsAt)}</p></div>`;
    case 'reveal': {
      const next = !S.last && G.queue[S.n] ? ctx.team(G.queue[S.n].team) : null;
      const micLine = S.mic != null ? `<div class="kk-micres" id="kkMicRes"><span>🎙️ Afinómetro</span><b>${S.mic}<small>/100</small></b><em>${S.applause != null ? `👏 ${S.claps}% + 🎤 ${S.mic} ÷ 2` : `+${fmt(S.bonus)} ⭐ · total ${fmt(S.total)} ⭐`}</em></div>` : '';
      const body = S.applause != null
        ? `<div class="kk-meter big"><div class="kk-fill" style="width:${S.applause}%"></div><span>${S.applause}%</span></div><p class="kk-note">${S.mic != null ? 'Aplauso de la sala 👏 + afinómetro 🎙️' : 'Aplauso de la sala 👏'}</p>${micLine}`
        : S.votes ? `<div class="kk-score"><span id="kkNum">0,0</span><div class="kk-rstars" id="kkStars">${starsHTML(0)}</div></div><p class="kk-note">${S.votes} voto${S.votes > 1 ? 's' : ''}${S.votes < S.voters ? ` de ${S.voters}` : ''}</p>${micLine}`
          : `<div class="kk-score"><span>0,0</span></div><p class="kk-note">Nadie ha votado 😴</p>${micLine}`;
      return `<div class="kk-pane kk-rev ${S.mic != null ? 'withmic' : ''}"><div class="kk-kick">Puntuación</div>${ctx.teamChip(t)}${songHTML(ctx, S.song)}${body}
        <div class="kk-verdict" id="kkVerdict"></div>${next ? `<p class="kk-next">Siguiente: ${ctx.teamChip(next)}</p>` : '<p class="kk-next">🏁 ¡Última actuación!</p>'}</div>`;
    }
  }
  return '';
}

function verdict(a) { return a >= 4.5 ? '🌟 ¡Estrellas del karaoke!' : a >= 3.5 ? '🎉 ¡Muy bien!' : a >= 2.5 ? '🙂 No está nada mal' : a > 0 ? '🙈 Hay que ensayar un poco más…' : ''; }

// la línia de l'afinòmetre apareix un moment després de les estrelles
function micReveal(S, ctx) {
  if (S.mic == null) return;
  revealT.push(setTimeout(() => {
    const el = document.getElementById('kkMicRes');
    if (el) el.classList.add('on');
    ctx.SFX.ding();
    if (S.mic >= 75) ctx.say('¡El afinómetro se ha vuelto loco!');
    else if (S.mic >= 45) ctx.say('¡El afinómetro dice que no está nada mal!');
  }, 900));
}
function animateReveal(S, ctx) {
  revealT.forEach(clearTimeout); revealT = [];
  if (S.applause != null) { ctx.SFX.magic(); if (S.applause >= 80) ctx.confetti(); micReveal(S, ctx); return; }
  if (!S.votes) { ctx.SFX.fail(); micReveal(S, ctx); return; }
  ctx.SFX.drum();
  const N = 24, dur = 1700;
  for (let i = 1; i <= N; i++) revealT.push(setTimeout(() => {
    const x = (S.avg * i) / N;
    const n = document.getElementById('kkNum'), st = document.getElementById('kkStars');
    if (n) n.textContent = fmt(x);
    if (st) st.innerHTML = starsHTML(x);
    if (i === N) {
      const vd = document.getElementById('kkVerdict');
      if (vd) { vd.textContent = verdict(S.avg); vd.classList.add('on'); }
      if (S.avg >= 4.5) { ctx.SFX.fanfare(); ctx.confetti(); } else if (S.avg >= 3.5) ctx.SFX.magic(); else if (S.avg >= 2.5) ctx.SFX.ding(); else ctx.SFX.fail();
      if (S.avg >= 4) ctx.say('¡Menuda actuación!');
      micReveal(S, ctx);
    }
  }, (dur * i) / N));
}

function onStep(s, ctx, S) {
  const t = ctx.team(S.team);
  if (S.k === 'intro') { ctx.SFX.magic(); ctx.say('¡Vamos allá! ¡Que empiece el karaoke!'); }
  if (S.k === 'ready' && S.swapped) ctx.say('Ese vídeo no funciona. ¡Os ponemos otra canción!');
  if (S.k === 'choose') ctx.SFX.blip();
  if (S.k === 'ready') { ctx.SFX.whoosh(); if (S.n === 1 || S.n % 3 === 0) ctx.say('Calentad la voz…'); }
  if (S.k === 'sing') { ctx.stopVoice?.(); ctx.SFX.go(); }
  if (S.k === 'vote') { ctx.SFX.ding(); ctx.say('¡Ahora toca votar!'); }
  if (S.k === 'applause') { ctx.SFX.magic(); ctx.say('¡Fuertes esos aplausos!'); }
  if (S.k === 'reveal') animateReveal(S, ctx);
  lastSec = -1; lastClaps = 0;
  return t;
}

export function render(s, prev, root, ctx, { force, tick: isTick }) {
  const G = s.party, S = G.step;
  cur = { s, ctx };
  const key = 'kk:' + s.games;
  if (built !== key || !root.querySelector('#kkMain')) { root.innerHTML = shell(); built = key; mainKey = ''; sideKey = ''; ytKey = ''; ytDestroy(); }
  const now = ctx.now();
  if (!isTick) {
    const mk = [S.id, S.k, (S.opts || []).join(), S.rerolled, Object.keys(ctx.photos || {}).length].join('|');
    if (mk !== mainKey || force) {
      mainKey = mk;
      const m = root.querySelector('#kkMain');
      m.innerHTML = mainHTML(s, ctx);
      m.classList.toggle('hide', S.k === 'sing');
      m.querySelectorAll('[data-kkskip]').forEach((b) => (b.onclick = () => { ctx.SFX.blip(); ctx.act('skip', { id: S.id }); }));
    }
    const sk = sideHTML(s, ctx);
    if (sk !== sideKey) { sideKey = sk; const el = root.querySelector('#kkSide'); el.innerHTML = sk; const n = s.party.teams.length; el.classList.toggle('n7', n > 6 && n <= 9); el.classList.toggle('n10', n > 9); }
    if (S.id !== lastStep) { const first = !lastStep; lastStep = S.id; if (!first || S.k !== 'reveal' || now < S.endsAt - KK_REV_LATE) onStep(s, ctx, S); }
    // vídeo: títol i rètol de qui canta
    const t = ctx.team(S.team), v = KSONG[S.song];
    if (S.k === 'ready' || S.k === 'sing') {
      const ns = root.querySelector('#kkNoVidSong'), ov = root.querySelector('#kkOv');
      const nsh = v ? `<div class="title-font ${v.title.length > 24 ? 'long2' : v.title.length > 14 ? 'long' : ''}">${ctx.esc(v.title)}</div><small>${ctx.esc(songSub(v))}</small>` : '';
      if (ns._k !== nsh) { ns._k = nsh; ns.innerHTML = nsh; }
      // rètol petit a dalt a l'esquerra: la lletra del karaoke sol anar al mig i a baix
      const ovh = `<div class="kk-ovr">${ctx.teamChip(t)}<span class="kk-canta">🎤</span><span class="kk-ovt" id="kkLeft"></span></div><div class="kk-bar"><i id="kkBar"></i></div>`;
      if (ov._k !== ovh) { ov._k = ovh; ov.innerHTML = ovh; }
      const sb = root.querySelector('#kkSkipV');
      sb.onclick = () => { ctx.SFX.blip(); ctx.act('skip', { id: step().id }); };
    }
    // qui ja ha votat
    if (S.k === 'vote') root.querySelectorAll('[data-vp]').forEach((el) => el.classList.toggle('done', (S.voted || []).includes(el.dataset.vp)));
  }
  if (ytAvoidSent !== key && G.step.k !== 'end') { ytAvoidSent = key; const bad = badList(); if (bad.length) ctx.act('avoid', { ids: bad }); }
  const tb = root.querySelector('#kkTap');
  if (tb && !tb.onclick) tb.onclick = () => { ctx.SFX.blip?.(); ytTap(); };
  ytControl(s);
  paintMic();
  // cada mig segon: comptes enrere, barra de progrés, aplaudiment
  root.querySelectorAll('.kk-cd[data-end]').forEach((el) => { const v = String(Math.max(0, Math.ceil((Number(el.dataset.end) - now) / 1000))); if (el.textContent !== v) el.textContent = v; });
  if (S.k === 'ready' && !s.paused) {
    const sec = Math.max(0, Math.ceil((S.endsAt - now) / 1000));
    const c = root.querySelector('#kkCount');
    if (c && sec !== lastSec) { lastSec = sec; c.textContent = sec || '🎤'; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); if (sec > 0 && sec <= 5) ctx.SFX.tick(); }
  }
  if (S.k === 'sing') {
    const b = root.querySelector('#kkBar');
    if (b) b.style.width = Math.min(100, Math.max(0, ((now - S.startAt) / (S.endsAt - S.startAt)) * 100)).toFixed(1) + '%';
    const l = root.querySelector('#kkLeft');
    if (l) { const sec = Math.max(0, Math.ceil((S.endsAt - now) / 1000)), txt = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; if (l.textContent !== txt) l.textContent = txt; }
  }
  if (S.k === 'applause') {
    const pct = Math.min(100, 35 + (S.claps || 0) * 3);
    const f = root.querySelector('#kkFill'), p = root.querySelector('#kkPct');
    if (f) f.style.width = Math.max(5, pct - 4 + Math.random() * 8) + '%';
    if (p) p.textContent = pct + '%';
    if ((S.claps || 0) > lastClaps) { lastClaps = S.claps; ctx.SFX.tick(); }
  }
}
const KK_REV_LATE = 5000; // si la tele es connecta a mitja revelació, no es torna a animar

export function music(s) {
  const k = s.party?.step?.k;
  if (k === 'ready' || k === 'sing') return s.paused ? 'ambient' : null;
  return 'ambient';
}
export function stop() {
  revealT.forEach(clearTimeout); revealT = [];
  ytKey = ''; ytDestroy();
  built = ''; mainKey = ''; sideKey = ''; lastStep = '';
}
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  const solo = G.perfs.every((p) => p.applause != null);
  return `<div class="pt-rank kk-final">${rank.map((t, i) => `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}<small>${G.perfs.filter((p) => p.team === t.id).map((p) => `🎵 ${ctx.esc(KSONG[p.song]?.title || '')} ${p.applause != null ? `👏 ${p.applause}%` : `⭐ ${fmt(p.total ?? p.avg)}`}${p.mic != null ? ` (🎙️ ${p.mic})` : ''}`).join(' · ')}</small></b><em>${solo ? '👏' : `${fmt(G.score[t.id])} ⭐`}</em></div>`).join('')}</div>`;
}
