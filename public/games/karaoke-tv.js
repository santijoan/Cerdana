// Karaoke a la tele: escenari amb focus, vídeo de KARAOKE de YouTube a pantalla completa (música sense veu + lletra),
// votacions amb estrelles i marcador
import { KSONG } from './karaoke-songs.js';
import { LANGS, LANG_TAG, fmt, starsHTML, songSub } from './karaoke-data.js';

export const tick = true;
let built = '', mainKey = '', sideKey = '', lastStep = '', lastSec = -1, lastClaps = 0, revealT = [];

// ---------- reproductor de YouTube (propi del karaoke) ----------
const YT_API_MS = 9000;   // si l'API de YouTube no arriba en 9 s, es canta sense vídeo
const YT_LOAD_MS = 10000; // si el vídeo no comença a carregar en 10 s, es prova el de recanvi
let yt = null, ytKey = '', ytAlt = false, ytDead = false, ytReady = false, ytStarted = false, ytEnded = false;
let ytAttemptAt = 0, ytPaused = false, ytSaidDead = '', ytNoVid = '', ytApi = null;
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

function ytDestroy() {
  try { yt?.destroy(); } catch {}
  yt = null;
  const box = document.getElementById('kkYtBox');
  if (box) box.innerHTML = '';
}
async function ytLoad(key, vid) {
  ytReady = false; ytStarted = false; ytEnded = false; ytAttemptAt = Date.now();
  const ok = await loadYT();
  if (key !== ytKey) return;
  if (!ok) return ytFail(key);
  ytDestroy();
  const box = document.getElementById('kkYtBox');
  if (!box) return;
  const div = document.createElement('div'); box.appendChild(div);
  ytAttemptAt = Date.now();
  try {
    yt = new window.YT.Player(div, {
      width: '100%', height: '100%', videoId: vid,
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0 },
      events: {
        onReady: (e) => { if (key !== ytKey) return; try { e.target.mute(); e.target.playVideo(); } catch {} noCaptions(); },
        onStateChange: (e) => ytState(e, key),
        onError: (e) => { console.warn('karaoke YT error', e?.data); ytFail(key); },
      },
    });
  } catch (e) { ytFail(key); }
}
// sense subtítols automàtics de YouTube (YouTube els activa sol quan el vídeo comença sense so): taparien la lletra del karaoke
function noCaptions() { try { yt?.unloadModule?.('captions'); yt?.unloadModule?.('cc'); } catch {} }
function ytState(e, key) {
  if (key !== ytKey || !yt) return;
  if (e.data === 1) noCaptions();
  if (e.data === 1 && !ytReady) {
    // primer cop que es reprodueix: es deixa preparat al principi (els karaokes tenen compte enrere) fins que toqui cantar
    ytReady = true;
    const S = step();
    if (S.k !== 'sing' || nowMs() < S.startAt) { try { yt.seekTo(0, true); yt.pauseVideo(); } catch {} }
    else ytGo();
    paint();
  }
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
  if (!yt || !ytReady || ytStarted || S.k !== 'sing' || cur.s?.paused) return;
  // sempre des del principi: el vídeo de karaoke porta el compte enrere i la lletra sincronitzada
  try { yt.seekTo(0, true); yt.unMute(); yt.setVolume(100); yt.playVideo(); } catch {}
  noCaptions(); setTimeout(noCaptions, 1500);
  ytStarted = true; ytPaused = false;
  // es canta fins que s'acaba el vídeo (el servidor ho limita a 4 minuts)
  const d = yt.getDuration?.() || 0;
  if (d > 5) cur.ctx?.act('left', { id: S.id, ms: Math.round(d * 1000) });
  paint();
}
function ytFail(key) {
  if (key !== ytKey || ytDead) return;
  const v = KSONG[step().song];
  if (!ytAlt && v?.alt) { ytAlt = true; ytLoad(key, v.alt); return; }
  ytDead = true; ytDestroy(); paint();
}
// mostra/amaga el vídeo segons l'estat del reproductor
function paint() {
  const w = document.getElementById('kkVid');
  if (!w) return;
  const S = step();
  w.classList.toggle('on', S.k === 'sing');
  w.classList.toggle('load', !!ytKey);
  w.classList.toggle('playing', S.k === 'sing' && ytStarted && !ytDead && !ytEnded);
  const nv = document.getElementById('kkNoVidMsg');
  if (nv) {
    const t = ytDead ? '📼 ¡Cantamos sin vídeo!' : ytEnded ? '👏 ¡Hasta el final!' : '⏳ Cargando el vídeo…';
    if (nv.textContent !== t) nv.textContent = t;
  }
  if (S.k === 'sing' && ytDead && ytSaidDead !== ytKey) { ytSaidDead = ytKey; cur.ctx?.say('¡Cantamos sin vídeo!'); }
  // sense vídeo no cal esperar 4 minuts: el servidor escurça el temps
  if (S.k === 'sing' && ytDead && ytNoVid !== S.id && !cur.s?.paused) { ytNoVid = S.id; cur.ctx?.act('novid', { id: S.id }); }
}
function ytControl(s) {
  const G = s.party, S = G.step;
  const want = (S.k === 'ready' || S.k === 'sing') && KSONG[S.song] ? `${s.games}|${S.n}|${S.song}` : '';
  if (want !== ytKey) {
    ytKey = want; ytAlt = false; ytDead = false; ytReady = false; ytStarted = false; ytEnded = false;
    ytDestroy();
    if (want) ytLoad(want, KSONG[S.song].yt);
  }
  if (!want) return paint();
  // vigilant: si no arrenca, vídeo de recanvi i després sense vídeo
  if (s.paused) ytAttemptAt = Math.max(ytAttemptAt, Date.now() - YT_LOAD_MS + 3000); // en pausa no compta
  if (!ytDead && !ytReady && Date.now() - ytAttemptAt > YT_LOAD_MS && (S.k === 'sing' || Date.now() - ytAttemptAt > YT_LOAD_MS + 2000)) ytFail(want);
  if (S.k === 'sing' && !s.paused && ytReady && !ytStarted && nowMs() >= S.startAt - 150) ytGo();
  if (ytStarted && yt) {
    try {
      if (s.paused && !ytPaused) { yt.pauseVideo(); ytPaused = true; }
      else if (!s.paused && ytPaused) { yt.playVideo(); ytPaused = false; }
    } catch {}
  }
  paint();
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
          <li>🏆 Gana quien sume más estrellas${G.rounds > 1 ? ` en ${G.rounds} rondas` : ''}.</li>` : `<li>👏 Después de cada canción, la sala aplaude: ¡pulsad 👏 en el móvil!</li><li>🎤 ${G.rounds} canciones para calentar la voz.</li>`}</ul>
        <div class="kk-order"><small>Orden</small>${first.map((x, i) => `<span class="kk-ord">${i + 1}. ${ctx.teamChip(x)}</span>`).join('')}</div></div>`;
    }
    case 'choose':
      return `<div class="kk-pane">${skipBtn}<div class="kk-kick">Turno de</div>${ctx.teamChip(t)}<h2 class="kk-h">está eligiendo la canción en el móvil… ${cd(S.endsAt)}</h2>
        <div class="kk-opts">${S.opts.map((id) => { const o = KSONG[id]; return o ? `<div class="kk-opt"><span class="kk-tag ${o.lang}">${LANG_TAG[o.lang] || ''}</span><b>${ctx.esc(o.title)}</b><small>${ctx.esc(songSub(o))}</small></div>` : ''; }).join('')}</div>
        ${S.rerolled ? '<p class="kk-note">🔀 ¡Han pedido otras canciones!</p>' : ''}</div>`;
    case 'ready':
      return `<div class="kk-pane kk-ready">${skipBtn}<div class="kk-kick">${S.auto ? '🎲 Canción al azar para' : 'Preparaos'}</div>${ctx.teamChip(t)}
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
      const body = S.applause != null
        ? `<div class="kk-meter big"><div class="kk-fill" style="width:${S.applause}%"></div><span>${S.applause}%</span></div><p class="kk-note">Aplauso de la sala 👏</p>`
        : S.votes ? `<div class="kk-score"><span id="kkNum">0,0</span><div class="kk-rstars" id="kkStars">${starsHTML(0)}</div></div><p class="kk-note">${S.votes} voto${S.votes > 1 ? 's' : ''}${S.votes < S.voters ? ` de ${S.voters}` : ''}</p>`
          : '<div class="kk-score"><span>0,0</span></div><p class="kk-note">Nadie ha votado 😴</p>';
      return `<div class="kk-pane kk-rev"><div class="kk-kick">Puntuación</div>${ctx.teamChip(t)}${songHTML(ctx, S.song)}${body}
        <div class="kk-verdict" id="kkVerdict"></div>${next ? `<p class="kk-next">Siguiente: ${ctx.teamChip(next)}</p>` : '<p class="kk-next">🏁 ¡Última actuación!</p>'}</div>`;
    }
  }
  return '';
}

function verdict(a) { return a >= 4.5 ? '🌟 ¡Estrellas del karaoke!' : a >= 3.5 ? '🎉 ¡Muy bien!' : a >= 2.5 ? '🙂 No está nada mal' : a > 0 ? '🙈 Hay que ensayar un poco más…' : ''; }

function animateReveal(S, ctx) {
  revealT.forEach(clearTimeout); revealT = [];
  if (S.applause != null) { ctx.SFX.magic(); if (S.applause >= 80) ctx.confetti(); return; }
  if (!S.votes) { ctx.SFX.fail(); return; }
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
    }
  }, (dur * i) / N));
}

function onStep(s, ctx, S) {
  const t = ctx.team(S.team);
  if (S.k === 'intro') { ctx.SFX.magic(); ctx.say('¡Vamos allá! ¡Que empiece el karaoke!'); }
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
  ytControl(s);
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
  return `<div class="pt-rank kk-final">${rank.map((t, i) => `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}<small>${G.perfs.filter((p) => p.team === t.id).map((p) => `🎵 ${ctx.esc(KSONG[p.song]?.title || '')} ${p.applause != null ? `👏 ${p.applause}%` : `⭐ ${fmt(p.avg)}`}`).join(' · ')}</small></b><em>${solo ? '👏' : `${fmt(G.score[t.id])} ⭐`}</em></div>`).join('')}</div>`;
}
