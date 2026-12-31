import { SONG, BINGO_SONG_MS } from "./shared/songs.js";
import { N, hashText } from "./shared/narration.js";
import { say, sayNow, stopVoice, isSpeaking, voiceLevel } from "./tv-audio.js";
import { VIDEO, vTeaser, vCombo, TPL_N } from "./shared/videos.js";
import { MOVIE, firstEmoji } from "./shared/movies.js";
import { isLite } from "./tv-lite.js";
let pelis = false;
const MEDIA = (id) => pelis ? MOVIE[id] : VIDEO[id];
const sideCls = (S) => {
  const n = S.players.filter((p) => !p.partnerOf).length;
  return n > 14 ? "many many2" : n > 8 ? "many" : "";
};
let ytSkip = "", ytDead = "", flashUntil = 0, ytStartedAt = 0;
let ytFails = 0, ytTry = 0, ytTryAt = 0, ytReady = "", ytStarted = "", ytStart = 0, ytMusicAt = 0;
let yt = null, ytKey = "", ytAlt = false, ytSeek = null, ytNet = null, ytWant = false;
let ytCur = null, ytFresh = false, ytStall = "", ytStallAt = 0, ytVol = -1, ytCap = null, ytWaitFrom = 0, ytStalls = 0, ytReadyAt = 0;
const slots = [null, null];
let act = 0, pre = null;
const QV = () => isLite() ? ytStalls >= 2 ? "small" : "medium" : null;
function ytClockAct(k, extra = {}) {
  if (!ytNet || !ytCur || ytCur.revealed) return;
  try {
    ytNet.act("bclock", { k, n: ytCur.n, rep: ytCur.rep || 0, ...extra });
  } catch {
  }
}
const ytQuality = (p = yt) => {
  var _a;
  const q = QV();
  if (!q) return;
  try {
    (_a = p == null ? void 0 : p.setPlaybackQuality) == null ? void 0 : _a.call(p, q);
  } catch {
  }
};
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  return new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev == null ? void 0 : prev();
      res();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
}
function ytBox() {
  let w = document.getElementById("ytwrap");
  if (!w) {
    w = document.createElement("div");
    w.id = "ytwrap";
    w.innerHTML = '<div class="ytslot" id="yts0"><div id="ytp0"></div></div><div class="ytslot pre" id="yts1"><div id="ytp1"></div></div><div class="ytmask"></div><div class="ytcap"></div>';
    document.body.appendChild(w);
    const st = document.createElement("style");
    st.textContent = "#ytwrap .ytslot{position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;overflow:hidden;background:#000}#ytwrap .ytslot.pre{opacity:0;z-index:0;pointer-events:none}#ytwrap .ytcap{z-index:3}#ytwrap .ytslot iframe{position:absolute;left:0;top:-22%;width:100%;height:144%;border:0;transform:none!important}#ytwrap .ytmask{position:absolute;left:0;right:0;top:0;height:6%;background:#000;z-index:2;pointer-events:none}#ytload{position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);z-index:9;padding:1rem 2.2rem;border-radius:1.4rem;background:#05071ae6;color:#ffe7a8;font:700 2rem Fredoka,sans-serif;box-shadow:0 0 0 .25rem #ffd36b;display:none}#ytload.on{display:block}html.ytcover #bingo .bg-main{visibility:hidden}";
    document.head.appendChild(st);
    const ld = document.createElement("div");
    ld.id = "ytload";
    ld.textContent = "⏳ Cargando el vídeo… un momento";
    document.body.appendChild(ld);
  }
  return w;
}
function startFor(id, d) {
  const mv = pelis ? MOVIE[id] : null;
  return mv ? Math.max(0, Math.min(Number(mv.start) || (/^(granfamilia|mrmarshall|marcelino|mortadelo)$/.test(mv.id) ? 0 : 8), d - 30)) : Math.max(25, Math.min(d * 0.27, d - 45));
}
const slotEl = (i) => {
  ytBox();
  return document.getElementById("yts" + i);
};
function mkPlayer(i, vid) {
  const s = slots[i] || (slots[i] = { el: slotEl(i), p: null, mk: null });
  if (s.p) return Promise.resolve(s.p);
  if (s.mk) return s.mk;
  const q = QV();
  s.mk = loadYT().then(() => new Promise((res) => {
    const p = new window.YT.Player("ytp" + i, {
      width: "100%",
      height: "100%",
      videoId: vid,
      host: "https://www.youtube-nocookie.com",
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin, ...q ? { vq: q } : {} },
      events: {
        onReady: () => {
          s.p = p;
          s.fresh = vid;
          res(p);
        },
        onStateChange: (e) => i === act ? ytState(e) : preState(i, e),
        onError: (e) => i === act ? ytError(e) : preError(i, e)
      }
    });
  }));
  return s.mk;
}
async function slotLoad(i, vid) {
  var _a;
  const had = !!((_a = slots[i]) == null ? void 0 : _a.p);
  const p = await mkPlayer(i, vid);
  try {
    p.mute();
  } catch {
  }
  if (had || slots[i].fresh !== vid) {
    const q = QV();
    p.loadVideoById({ videoId: vid, startSeconds: 0, ...q ? { suggestedQuality: q } : {} });
  } else {
    slots[i].fresh = "";
    try {
      p.playVideo();
    } catch {
    }
  }
  ytQuality(p);
  return p;
}
async function ytPlay(v, key, offset) {
  const vid = ytAlt && v.alt ? v.alt : v.yt;
  ytSeek = { key, offset };
  if (pre && pre.slot === act) pre = null;
  const p = await slotLoad(act, vid);
  if (ytKey === key) {
    yt = p;
    showSlot(act);
  }
}
function showSlot(i) {
  var _a, _b;
  (_b = (_a = slots[i]) == null ? void 0 : _a.el) == null ? void 0 : _b.classList.remove("pre");
  const o = slots[1 - i];
  if (o == null ? void 0 : o.el) o.el.classList.add("pre");
}
async function preload(id) {
  const v = MEDIA(id);
  if (!(v == null ? void 0 : v.yt)) return;
  const i = 1 - act;
  const my = pre = { id, slot: i, vid: v.yt, alt: false, phase: "load", start: 0, t0: Date.now() };
  try {
    await slotLoad(i, my.vid);
  } catch {
    if (pre === my) my.phase = "fail";
  }
}
function preState(i, e) {
  var _a, _b, _c;
  const P = pre;
  if (!P || P.slot !== i || !((_a = slots[i]) == null ? void 0 : _a.p)) return;
  const p = slots[i].p;
  try {
    const vd = (_c = (_b = p.getVideoData) == null ? void 0 : _b.call(p)) == null ? void 0 : _c.video_id;
    if (vd && vd !== P.vid) return;
  } catch {
  }
  if (P.phase === "load" && e.data === 1) {
    P.start = startFor(P.id, p.getDuration() || 180);
    try {
      p.seekTo(P.start, true);
      p.pauseVideo();
    } catch {
    }
    P.phase = "ready";
    P.readyAt = Date.now();
  } else if (P.phase === "ready" && e.data === 1) {
    try {
      p.pauseVideo();
    } catch {
    }
  }
}
function preError(i, e) {
  const P = pre;
  if (!P || P.slot !== i) return;
  console.warn("YT preload error", e == null ? void 0 : e.data, P.id);
  const v = MEDIA(P.id);
  if (!P.alt && (v == null ? void 0 : v.alt)) {
    P.alt = true;
    P.vid = v.alt;
    P.phase = "load";
    slotLoad(i, P.vid).catch(() => {
      P.phase = "fail";
    });
  } else P.phase = "fail";
}
function adopt(vk) {
  var _a, _b;
  const P = pre, old = act;
  pre = null;
  act = P.slot;
  yt = slots[act].p;
  ytAlt = P.alt;
  showSlot(act);
  try {
    (_b = (_a = slots[old]) == null ? void 0 : _a.p) == null ? void 0 : _b.stopVideo();
  } catch {
  }
  try {
    yt.mute();
  } catch {
  }
  ytQuality();
  if (P.phase === "ready") {
    ytSeek = null;
    ytFails = 0;
    ytTry = 0;
    ytStart = P.start;
    ytReady = vk;
    ytReadyAt = P.readyAt;
  } else ytSeek = { key: vk, offset: 0 };
}
function ytAhead(p = yt) {
  try {
    const d = p.getDuration(), f = p.getVideoLoadedFraction(), t = p.getCurrentTime();
    return d > 0 ? f * d - t : 0;
  } catch {
    return 0;
  }
}
function ytState(e) {
  if (e.data === 1 && ytSeek && ytSeek.key === ytKey) {
    ytStart = startFor(ytKey.split("|")[0], yt.getDuration() || 180);
    ytSeek = null;
    ytFails = 0;
    ytTry = 0;
    ytReady = ytKey;
    ytReadyAt = Date.now();
    ytQuality();
    if (Date.now() + ytClock() < ytMusicAt - 400) {
      yt.seekTo(ytStart, true);
      yt.pauseVideo();
    } else ytGo();
    return;
  }
  if (ytStarted && ytStarted === ytKey) {
    if (e.data === 3 && ytStall !== ytKey) {
      ytStall = ytKey;
      ytStallAt = Date.now() + ytClock();
      ytStalls++;
      ytClockAct("stall");
      ytQuality();
    } else if (e.data === 1 && ytStall === ytKey) {
      ytUnstall();
    }
  }
}
function ytUnstall() {
  if (!ytStall) return;
  ytStall = "";
  ytStallAt = 0;
  ytClockAct("play");
}
let ytClock = () => 0;
function ytGo() {
  if (!yt || ytStarted === ytKey) return;
  if (ytDead && ytDead === ytKey) {
    try {
      yt.pauseVideo();
    } catch {
    }
    return;
  }
  ytStarted = ytKey;
  ytStartedAt = Date.now();
  ytWaitFrom = 0;
  const late = (Date.now() + ytClock() - ytMusicAt) / 1e3;
  const off = !ytFresh && late > 4 ? late : 0;
  if (ytFresh && late > 0.8) ytClockAct("late", { ms: Math.round(late * 1e3) });
  if (ytStall !== ytKey) {
    ytStall = ytKey;
    ytStallAt = Date.now() + ytClock();
    ytClockAct("stall");
  }
  yt.seekTo(ytStart + off, true);
  yt.unMute();
  yt.setVolume(100);
  ytVol = 100;
  yt.playVideo();
}
function ytError(e) {
  console.warn("YT error", e == null ? void 0 : e.data, ytKey);
  const v = MEDIA(ytKey.split("|")[0]), key = ytKey;
  if (!v || !key) return;
  ytTry = (ytTry || 0) + 1;
  ytReady = "";
  ytStarted = "";
  ytWaitFrom = 0;
  if (ytStall === key) {
    ytStall = "";
    ytStallAt = 0;
    ytClockAct("play");
  }
  if (ytTry === 1 && v.alt && !ytAlt) {
    ytAlt = true;
    ytPlay(v, key, 0);
    return;
  }
  if (ytTry <= 2) {
    setTimeout(() => {
      if (ytKey === key) ytPlay(v, key, 0);
    }, 1200);
    return;
  }
  if (!pelis && Date.now() + ytClock() < ytMusicAt && (ytFails = (ytFails || 0) + 1) <= 3) ytSkip = key;
  else ytDead = key;
}
window.__ytdbg = () => ({ act, pre: pre && { id: pre.id, slot: pre.slot, phase: pre.phase, alt: pre.alt }, key: ytKey, ready: ytReady, started: ytStarted, stall: ytStall, dead: ytDead, states: slots.map((s) => {
  var _a, _b, _c;
  try {
    return (_c = (_b = (_a = s == null ? void 0 : s.p) == null ? void 0 : _a.getPlayerState) == null ? void 0 : _b.call(_a)) != null ? _c : null;
  } catch {
    return "x";
  }
}), vids: slots.map((s) => {
  var _a, _b, _c;
  try {
    return ((_c = (_b = (_a = s == null ? void 0 : s.p) == null ? void 0 : _a.getVideoData) == null ? void 0 : _b.call(_a)) == null ? void 0 : _c.video_id) || null;
  } catch {
    return null;
  }
}), ahead: +ytAhead().toFixed(1) });
function playNow(now, cur, vk) {
  if (!cur || cur.id || !vk || vk !== ytKey || ytDead === vk) return now;
  const mAt = cur.musicAt || cur.startAt;
  if (ytStarted !== vk) return Math.max(Math.min(now, mAt), now - 9e3);
  if (ytStall === vk && ytStallAt) return Math.min(now, ytStallAt);
  return now;
}
const djWatch = {};
let djRound = "", djUsed = {}, djSong = "", djSt = null;
function djControl(S, B, cur, now, mAt, H) {
  var _a;
  if (djRound !== String(B.startAt)) {
    djRound = String(B.startAt);
    djUsed = {};
    djSong = "";
  }
  if (S.phase !== "bingo" || S.paused) {
    djShow(H, null);
    return;
  }
  if (!cur) {
    if (djSong !== "intro") {
      djSong = "intro";
      djSt = { arrive: Date.now() + 1100, said: false, text: N.bingo.videoIntro, parts: [N.bingo.videoIntro] };
      H.playOnce("djin");
    }
  } else {
    const key = B.startAt + "|" + cur.n;
    if (djSong !== key) {
      djSong = key;
      const v = VIDEO[cur.audio];
      const ops = N.bingo.openers, op = ops[djPerm(B.startAt, ops.length)[(cur.n - 1) % ops.length]];
      const combo = vCombo(v), used = djUsed[combo] = djUsed[combo] || [];
      let t = (cur.n + B.startAt) % TPL_N;
      for (let i = 0; i < TPL_N && used.includes(t); i++) t = (t + 1) % TPL_N;
      used.push(t);
      const tz = vTeaser(v, t);
      const late = now >= mAt;
      stopVoice();
      djSt = { arrive: Date.now() + 800, said: late, text: `${op} ${tz}`, parts: [op, tz], party: null };
      for (const t2 of [op, tz]) {
        const a = new Audio(`/audio/voice/${hashText(t2)}.mp3`);
        a.preload = "auto";
      }
      if (!late && !((_a = document.getElementById("djbox")) == null ? void 0 : _a.classList.contains("on"))) H.playOnce("djin");
    }
    if (cur.party && cur.id && !djSt.party && now > cur.revealAt + 2500 && now < cur.revealAt + 9e3 && Date.now() > flashUntil) {
      const pp = djPerm(B.startAt + 7, N.bingo.party.length - 1).map((i) => i + 1);
      const nParty = Math.floor(cur.n / 5) - 1;
      const pl = N.bingo.party[nParty === 0 ? 0 : pp[(nParty - 1) % pp.length]];
      djSt.party = { text: pl, until: now + 7e3 };
      djSt.saidAt = Date.now();
      sayNow(pl);
    }
  }
  if (djSt && !djSt.said && Date.now() >= djSt.arrive && Date.now() > flashUntil) {
    djSt.said = true;
    djSt.saidAt = Date.now();
    sayNow(...djSt.parts);
  }
  const introOn = (!cur || now < mAt + (isSpeaking() ? 3e3 : 0)) && (!(djSt == null ? void 0 : djSt.said) || isSpeaking() || Date.now() < (djSt.saidAt || 0) + 1500);
  const partyOn = (djSt == null ? void 0 : djSt.party) && now < djSt.party.until;
  djShow(H, introOn ? djSt : partyOn ? { text: djSt.party.text, said: true, partyMode: true } : null);
}
function djBodySVG() {
  const curls = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#fur)"/>`).join("");
  const leg = (x, y, h, front) => `<g class="dj-leg ${front}"><rect x="${x}" y="${y}" width="10" height="${h}" rx="5" fill="url(#legf)"/>${curls([[x + 5, y + 10, 9]])}${curls([[x + 5, y + h + 4, 12]])}</g>`;
  return `<svg viewBox="0 0 220 200" class="dj-svg"><defs>
      <radialGradient id="fur" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8a6c60"/><stop offset=".45" stop-color="#3a2b25"/><stop offset="1" stop-color="#1a120f"/></radialGradient>
      <linearGradient id="legf" x1="0" x2="1"><stop offset="0" stop-color="#3a2b25"/><stop offset="1" stop-color="#1a120f"/></linearGradient>
      <radialGradient id="snout" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#6a544a"/><stop offset="1" stop-color="#231915"/></radialGradient>
      <linearGradient id="band" x1="0" x2="1"><stop offset="0" stop-color="#e23b3b"/><stop offset="1" stop-color="#b01f1f"/></linearGradient>
      <linearGradient id="glass" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff7ac0"/><stop offset="1" stop-color="#7b2cff"/></linearGradient>
    </defs>
    <ellipse cx="110" cy="190" rx="72" ry="8" fill="#000" opacity=".4" class="dj-shadow"/>
    ${leg(60, 128, 44, "dj-leg-b")}${leg(140, 128, 44, "dj-leg-a")}
    <g class="dj-tail"><rect x="38" y="80" width="7" height="32" rx="3.5" fill="url(#legf)" transform="rotate(-25 42 110)"/>${curls([[32, 76, 13], [26, 70, 7], [38, 69, 7]])}</g>
    <g class="dj-bodyg">${curls([[58, 112, 17], [66, 126, 14], [52, 124, 11]])}<rect x="70" y="106" width="64" height="22" rx="11" fill="url(#legf)"/>${curls([[142, 108, 20], [150, 124, 15], [132, 122, 14], [140, 94, 13]])}</g>
    ${leg(76, 130, 46, "dj-leg-a")}${leg(126, 130, 46, "dj-leg-b")}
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
function djSVG() {
  const fur = "#241a16";
  const pts = [[50, 22, 13], [36, 28, 11], [64, 28, 11], [28, 42, 10], [72, 42, 10], [24, 58, 11], [76, 58, 11], [42, 18, 9], [58, 18, 9], [30, 74, 10], [70, 74, 10]];
  const blobs = pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fur}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#3d2e28"/>`).join("");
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
  const el = document.getElementById("djbox");
  if (!el || !el.classList.contains("on") && !el.classList.contains("out")) return;
  djRaf = requestAnimationFrame(djLoop);
  if (isLite() && t - djLast < 80) return;
  djLast = t;
  if (el.classList.contains("on")) {
    let lv = voiceLevel();
    if (lv < 0) lv = 0.35 + 0.35 * Math.sin(performance.now() / 70) * Math.sin(performance.now() / 130);
    djT = djT * 0.4 + lv * 0.6;
    const open = el.querySelector(".dj-open"), tg = el.querySelector(".dj-tongue");
    if (open) {
      open.setAttribute("ry", (1.2 + djT * 8).toFixed(2));
      open.setAttribute("rx", (6.5 + djT * 1.5).toFixed(2));
    }
    if (tg) tg.setAttribute("ry", (djT > 0.25 ? djT * 3.5 : 0).toFixed(2));
    el.style.setProperty("--lv", djT.toFixed(2));
  }
}
const djText = {};
function djPerm(seed, n) {
  const a = [...Array(n).keys()];
  let x = seed % 2147483647 || 1;
  for (let i = n - 1; i > 0; i--) {
    x = x * 16807 % 2147483647;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function djShow(H, st) {
  let el = document.getElementById("djbox");
  if (!el) {
    el = document.createElement("div");
    el.id = "djbox";
    el.innerHTML = `<div class="dj-walker">${djBodySVG()}</div><div class="dj-bubble"></div>`;
    document.body.appendChild(el);
  }
  const on = !!st;
  if (on && !el.classList.contains("on")) {
    el.classList.remove("out");
    el.classList.add("on", "walk");
    clearTimeout(el._w);
    el._w = setTimeout(() => el.classList.remove("walk"), 1100);
  }
  if (!on && el.classList.contains("on")) {
    el.classList.remove("on");
    el.classList.add("out", "walk");
    clearTimeout(el._w);
    el._w = setTimeout(() => el.classList.remove("out", "walk"), 1200);
  }
  if ((on || el.classList.contains("out")) && !djRaf) djRaf = requestAnimationFrame(djLoop);
  el.classList.toggle("party", !!(st == null ? void 0 : st.partyMode));
  const bubble = on && st.said && (isSpeaking() || st.partyMode || el.classList.contains("spoke"));
  if (on && st.said && isSpeaking()) el.classList.add("spoke");
  if (!on) el.classList.remove("spoke");
  el.classList.toggle("bubble", !!bubble);
  el.classList.toggle("talk", on && isSpeaking());
  if (on && el._t !== st.text) {
    el._t = st.text;
    el.classList.remove("spoke");
    el.querySelector(".dj-bubble").textContent = st.text;
  }
}
export function stopVideo() {
  var _a, _b, _c, _d;
  (_a = document.getElementById("djbox")) == null ? void 0 : _a.classList.remove("on", "walk", "bubble");
  ytKey = "";
  ytReady = "";
  ytStarted = "";
  ytWant = false;
  ytStall = "";
  pre = null;
  for (const s of slots) {
    try {
      (_b = s == null ? void 0 : s.p) == null ? void 0 : _b.stopVideo();
    } catch {
    }
  }
  (_c = document.getElementById("ytwrap")) == null ? void 0 : _c.classList.remove("on", "show");
  (_d = document.getElementById("ytload")) == null ? void 0 : _d.classList.remove("on");
  document.documentElement.classList.remove("ytcover");
}
const said = /* @__PURE__ */ new Set();
const once = (k, ...parts) => {
  if (said.has(k)) return;
  said.add(k);
  say(...parts);
};
let audioEl = null, playingKey = "", lastBanner = /* @__PURE__ */ new Set(), overDone = "";
export function stopBingoAudio() {
  if (audioEl) {
    audioEl.pause();
    audioEl = null;
  }
  playingKey = "";
  stopVideo();
}
export function renderBingo(S, H) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
  const { $, esc, avatar, photos, net, clockOffset, playOnce, confetti, SFX, musicOn } = H;
  const B = S.bingo;
  if (!B) return;
  const now = Date.now() + clockOffset();
  const P = (id) => S.players.find((p) => p.id === id);
  const root = $("#bingo");
  const cur = B.cur;
  const key = cur && !B.num && !B.video && S.phase === "bingo" && !S.paused ? `${cur.audio}|${cur.rep}|${cur.startAt}` : "";
  if (key !== playingKey) {
    if (audioEl) {
      audioEl.pause();
      audioEl = null;
    }
    playingKey = key;
    if (key && musicOn()) {
      audioEl = new Audio(`/audio/bingo/${cur.audio}.mp3`);
      audioEl.volume = 0.9;
      const off = Math.max(0, (now - cur.startAt) / 1e3);
      audioEl.addEventListener("loadedmetadata", () => {
        if (off > 0.5 && off < audioEl.duration) audioEl.currentTime = off;
      }, { once: true });
      audioEl.play().catch(() => {
      });
    }
  }
  if (S.paused && audioEl) {
    audioEl.pause();
    audioEl = null;
    playingKey = "";
  }
  if (audioEl) audioEl.volume = isSpeaking() ? 0.3 : 0.9;
  pelis = !!B.pelis;
  if (B.video) {
    ytNet = net;
    const mAt = cur ? cur.musicAt || cur.startAt : 0;
    ytClock = clockOffset;
    ytMusicAt = mAt;
    const vk = cur && S.phase === "bingo" && !S.paused && musicOn() ? `${cur.audio}|${cur.rep}|${cur.startAt}` : "";
    ytCur = cur ? { n: cur.n, rep: cur.rep || 0, revealed: !!cur.id } : null;
    if (vk !== ytKey) {
      ytKey = vk;
      ytTryAt = Date.now();
      ytAlt = false;
      ytTry = 0;
      ytReady = "";
      ytStarted = "";
      ytDead = "";
      ytSkip = "";
      ytStall = "";
      ytStallAt = 0;
      ytWaitFrom = 0;
      ytFresh = !!cur && now < mAt + 1500;
      if (vk && pelis && !((_a = MOVIE[cur.audio]) == null ? void 0 : _a.yt)) ytDead = vk;
      else if (vk) {
        ytWant = true;
        ytBox().classList.add("on");
        if (pre && pre.id === cur.audio && pre.phase !== "fail" && ((_b = slots[pre.slot]) == null ? void 0 : _b.p)) adopt(vk);
        else ytPlay(MEDIA(cur.audio), vk, 0);
      } else {
        try {
          yt == null ? void 0 : yt.pauseVideo();
        } catch {
        }
        ytBox().classList.remove("on", "show");
      }
    }
    const box = ytBox();
    box.classList.toggle("show", !!(cur && (cur.id || pelis && ytStarted === vk && Date.now() - ytStartedAt > 2600) && S.phase === "bingo" && ytDead !== vk));
    box.classList.toggle("pelis", pelis);
    box.classList.toggle("guess", pelis && !(cur == null ? void 0 : cur.id));
    if (ytDead && ytDead === vk) box.classList.remove("on");
    const cap = (cur == null ? void 0 : cur.id) && pelis ? `🎬 ${esc(MOVIE[cur.id].title)} (${MOVIE[cur.id].year})${MOVIE[cur.id].orig ? `<small>${esc(MOVIE[cur.id].orig)}</small>` : ""}` : (cur == null ? void 0 : cur.id) ? `🎬 ${esc(VIDEO[cur.id].title)} · ${esc(VIDEO[cur.id].artist)} (${VIDEO[cur.id].year})${VIDEO[cur.id].fact ? `<small>💡 ${esc(VIDEO[cur.id].fact)}</small>` : ""}` : pelis ? "" : null;
    if (cap !== null && cap !== ytCap) {
      ytCap = cap;
      box.querySelector(".ytcap").innerHTML = cap;
    }
    if (ytSkip && ytSkip === vk && !isSpeaking()) {
      ytSkip = "";
      net.act("bnext");
    }
    if (vk && ytReady === vk && ytStarted !== vk && now >= mAt - 200 && (!isSpeaking() || now > mAt + 3e3)) {
      if (!ytWaitFrom) ytWaitFrom = Date.now();
      const need = isLite() ? 4 : 2.5;
      if (!ytFresh || Date.now() - ytReadyAt > 4e3 || ytAhead() >= need || Date.now() - ytWaitFrom > (isLite() ? 7e3 : 5e3)) {
        try {
          ytGo();
        } catch {
        }
      }
    }
    const nx = B.next;
    if (nx && S.phase === "bingo" && !S.paused && musicOn() && (!pre || pre.id !== nx) && !(pelis && !((_c = MOVIE[nx]) == null ? void 0 : _c.yt)) && (!cur || cur.id && cur.audio !== nx && now > cur.revealAt + (isLite() ? 2500 : 1e3))) preload(nx);
    const waitLoad = !!vk && ytDead !== vk && !(cur == null ? void 0 : cur.id) && (ytStarted !== vk && ytFresh && now > mAt + 1500 && !isSpeaking() || ytStall === vk && ytStallAt && now - ytStallAt > 1500);
    (_d = document.getElementById("ytload")) == null ? void 0 : _d.classList.toggle("on", waitLoad);
    if (ytStall && ytStall === vk && ytStarted === vk) {
      try {
        if (((_e = yt == null ? void 0 : yt.getPlayerState) == null ? void 0 : _e.call(yt)) === 1) {
          ytStall = "";
          ytClockAct("play");
        }
      } catch {
      }
    }
    if (vk && ytStarted !== vk && now > mAt + 2500 && !ytAlt && ((_f = MEDIA(cur.audio)) == null ? void 0 : _f.alt) && !djWatch[vk]) {
      djWatch[vk] = 1;
      ytAlt = true;
      ytReady = "";
      ytPlay(MEDIA(cur.audio), vk, 0);
    }
    if (pelis && vk && ytStarted !== vk && ytDead !== vk && now > mAt + (ytReady === vk ? 12e3 : 6e3) && Date.now() > ytTryAt + 6e3) {
      ytDead = vk;
      try {
        yt == null ? void 0 : yt.pauseVideo();
      } catch {
      }
      box.classList.remove("on");
    }
    if (!pelis && vk && ytStarted !== vk && ytDead !== vk && now > mAt + (ytReady === vk ? 14e3 : 1e4) && Date.now() > ytTryAt + 1e4) {
      ytDead = vk;
      try {
        yt == null ? void 0 : yt.pauseVideo();
      } catch {
      }
      box.classList.remove("on");
    }
    const fadeLeft = cur ? cur.nextAt - now : 99999;
    const vol = fadeLeft < 3500 ? Math.max(0, Math.round(100 * fadeLeft / 3500)) : 100;
    const wantVol = isSpeaking() ? Math.min(25, vol) : vol;
    try {
      if (ytStarted === vk && wantVol !== ytVol) {
        ytVol = wantVol;
        yt == null ? void 0 : yt.setVolume(wantVol);
      }
    } catch {
    }
    box.classList.toggle("fade", fadeLeft < 1200);
    document.documentElement.classList.toggle("ytcover", box.classList.contains("show") && fadeLeft >= 1200 && box.classList.contains("on"));
    if (!pelis) djControl(S, B, cur, now, mAt, H);
    else djShow(H, null);
  }
  for (const b of S.banners || []) {
    if (lastBanner.has(b.id)) continue;
    lastBanner.add(b.id);
    if (now - b.ts > 15e3) continue;
    if (b.kind === "bline") {
      (_g = SFX.magic) == null ? void 0 : _g.call(SFX);
      flash(root, `🎉 ¡LÍNEA!`, P(b.pid), H);
      say(N.bingo.line);
      flashUntil = Date.now() + 4600;
    }
    if (b.kind === "bingo") say(N.bingo.win);
  }
  if (S.phase === "bingoOver") {
    const k = S.games + "|" + B.winner;
    if (overDone !== k) {
      stopBingoAudio();
      const w = P(B.winner);
      root.innerHTML = `<div class="bg-over">
        <div class="bg-big">🏆</div>
        <div class="kick">${B.byMarks ? B.num ? "Se han acabado las bolas" : B.pelis ? "Se han acabado las películas" : "Se han acabado las canciones" : "¡BINGO!"}</div>
        ${w ? `${avatar(w, photos, "bg-win")}<h1 class="title-font gold">¡${esc((B.winners || [B.winner]).map((id) => {
        var _a2;
        return (_a2 = P(id)) == null ? void 0 : _a2.name;
      }).filter(Boolean).join(" y "))} ${(B.winners || []).length > 1 || ((_h = w.mates) == null ? void 0 : _h.length) ? "ganan" : "gana"} el bingo!</h1>` : '<h1 class="title-font gold">Fin del bingo</h1>'}
        ${B.line ? `<p class="bg-sub">🎉 Línea: ${esc(((_i = P(B.line)) == null ? void 0 : _i.name) || "")}</p>` : ""}
        <div class="bg-played">${B.played.map((id) => {
        var _a2, _b2, _c2, _d2;
        return B.num ? `<span class="chip">${id}</span>` : B.pelis ? `<span class="chip">${esc(firstEmoji((_a2 = MOVIE[id]) == null ? void 0 : _a2.emoji))} ${esc(((_b2 = MOVIE[id]) == null ? void 0 : _b2.title) || "")}</span>` : `<span class="chip">${((_c2 = SONG[id]) == null ? void 0 : _c2.emoji) || "🎵"} ${esc(((_d2 = SONG[id]) == null ? void 0 : _d2.title) || "")}</span>`;
      }).join("")}</div>
        <button class="btn big" id="bgAgain">🔁 Volver a la sala</button></div>`;
      $("#bgAgain").onclick = () => net.act("restart");
      overDone = k;
      playOnce("victory");
      confetti();
    }
    return;
  }
  overDone = "";
  if (S.phase === "bingo" && B.num) {
    if (!cur) once("intro" + B.startAt, N.bingo.numIntro);
    else {
      once("num" + cur.n + "|" + (cur.rep || 0), N.num(cur.id));
    }
  } else if (S.phase === "bingo" && B.video) {
    if (false) {
    } else if (false) {
      const k = cur.n + "|" + cur.startAt, v = VIDEO[cur.audio];
    }
  } else if (S.phase === "bingo") {
    if (!cur) once("intro" + B.startAt, N.bingo.intro);
    else {
      const k = cur.n + "|" + cur.startAt;
      once("listen" + k, N.bingo.listen);
      if (!cur.id && (now - cur.startAt) / BINGO_SONG_MS > 0.45) once("hint" + k, N.bingo.hint, (_j = SONG[cur.audio]) == null ? void 0 : _j.hint);
      if (cur.id) once("was" + k, N.bingo.was, SONG[cur.id].title);
    }
  }
  if (B.num) return renderNum(S, H, root, now, P);
  if (B.pelis) return renderPelis(S, H, root, now, P, cur);
  const started = !!cur;
  const pn = B.video ? playNow(now, cur, ytKey) : now;
  const left = cur ? Math.max(0, Math.ceil((cur.revealAt - Math.max(pn, cur.musicAt || 0)) / 1e3)) : Math.max(0, Math.ceil((B.startAt - now) / 1e3));
  const introPh = !!(B.video && cur && !cur.id && now < (cur.musicAt || 0));
  const prog = cur ? Math.max(0, Math.min(1, (pn - (cur.musicAt || cur.startAt)) / (B.songMs || BINGO_SONG_MS))) : 0;
  const song = (cur == null ? void 0 : cur.id) ? SONG[cur.id] : null;
  const main = !started ? `<div class="bg-howto"><div class="bg-big">${B.video ? "🎬" : "🎵"}</div><h1 class="title-font gold">${B.video ? "¡Bingo de videoclips!" : "¡Bingo musical!"}</h1>
        ${B.video ? '<p class="bg-vsub">🎧 Coco DJ os presenta cada canción · 📱 marcadla en el móvil · 🎉 ¡línea y bingo!</p>' : `<ol><li>Cada uno tiene un cartón con 12 canciones en el móvil.</li><li>Escuchad la tele: si la reconocéis, tocadla en el móvil. Si no la marcáis vosotros, no se marca: ¡estad atentos! Las que ya han salido las podéis marcar más tarde.</li>
        <li>Si marcáis una canción que no ha sonado, os quedáis bloqueados 5 segundos 🙈</li><li>Fila o columna entera = <b>LÍNEA</b>. Las 12 = <b>¡BINGO!</b></li></ol>`}
        <div class="bg-count">Empieza en ${left}…</div></div>` : introPh ? `<div class="bg-stage dj-stage"><div class="bg-num">Canción ${cur.n} de ${B.total}</div><div class="dj-spot"></div><div class="dj-onair">🎙️ EN DIRECTO · COCO DJ</div></div>` : `<div class="bg-stage ${song ? "revealed" : "playing"}">
        <div class="bg-num">Canción ${cur.n} de ${B.total}</div>
        <div class="vinyl ${song ? "" : "spin"}"><div class="lbl">${song ? song.emoji : "🎵"}</div></div>
        ${song ? `<div class="bg-title"><small>Era…</small>${song.emoji} ${esc(song.title)}</div>` : `<div class="eq">${Array.from({ length: 14 }, (_, i) => `<span style="animation-delay:${i * 0.13 % 0.9}s"></span>`).join("")}</div><div class="bg-q">¿Qué canción es? 🤔 <b>${left}</b></div><div class="bg-hint" style="visibility:${prog > 0.45 ? "visible" : "hidden"}">💡 Pista: ${esc(((_k = SONG[cur.audio]) == null ? void 0 : _k.hint) || "")}</div>`}
        <div class="bg-bar"><i style="width:${prog * 100}%"></i></div>
        <div class="bg-ctl"><button class="btn ghost" id="bgRep">🔁 Volver a ponerla</button><button class="btn ghost" id="bgNext">⏭️ Siguiente canción</button></div>
      </div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(((_l = P(B.line)) == null ? void 0 : _l.name) || "")}</span>` : ""}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => {
    const m = B.counts[p.id] || [];
    const n = m.filter(Boolean).length;
    return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b>
        <div class="mini9">${m.map((x) => `<i class="${x ? "on" : ""}"></i>`).join("")}</div><span class="n">${n}/12</span></div>`;
  }).join("")}
      <h3>Ya han sonado</h3><div class="bg-played">${B.played.slice().reverse().map((id) => `<span class="chip">${SONG[id].emoji} ${esc(SONG[id].title)}</span>`).join("") || '<span class="muted">Ninguna todavía</span>'}</div></div>`;
  const html = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
  const sig = [S.phase, cur == null ? void 0 : cur.n, cur == null ? void 0 : cur.rep, !!song, B.played.length, JSON.stringify(B.counts), B.line, started, introPh].join("|");
  if (root._sig !== sig) {
    root._sig = sig;
    root.innerHTML = html;
    (_m = $("#bgRep")) == null ? void 0 : _m.addEventListener("click", () => net.act("brepeat"));
    (_n = $("#bgNext")) == null ? void 0 : _n.addEventListener("click", () => net.act("bnext"));
    if (song) (_o = SFX.ding) == null ? void 0 : _o.call(SFX);
  } else {
    const q = root.querySelector(".bg-q b");
    if (q) q.textContent = left;
    const hn = root.querySelector(".bg-hint");
    if (hn) hn.style.visibility = prog > 0.45 ? "visible" : "hidden";
    const c = root.querySelector(".bg-count");
    if (c) c.textContent = `Empieza en ${left}…`;
    const bar = root.querySelector(".bg-bar i");
    if (bar) bar.style.width = prog * 100 + "%";
  }
}
function renderNum(S, H, root, now, P) {
  var _a, _b, _c, _d, _e, _f;
  const { esc, avatar, photos, net } = H;
  const B = S.bingo, cur = B.cur;
  const left = Math.max(0, Math.ceil((B.startAt - now) / 1e3));
  const called = new Set(B.played);
  const main = !cur ? `<div class="bg-howto"><div class="bg-big">🔢</div><h1 class="title-font gold">¡Bingo!</h1>
        <ol><li>Cada uno tiene un cartón con 15 números en el móvil.</li><li>El narrador va cantando números: si lo tenéis, ¡tocadlo!</li>
        <li>Si marcáis un número que no ha salido, os quedáis bloqueados 5 segundos 🙈</li><li>Una fila entera = <b>LÍNEA</b>. Todo el cartón = <b>¡BINGO!</b></li></ol>
        <div class="bg-count">Empieza en ${left}…</div></div>` : `<div class="bn-stage"><div class="bg-num">Bola ${cur.n} de 90</div>
        <div class="bn-ball" style="--h:${cur.id * 37 % 360}"><span>${cur.id}</span></div>
        <div class="bn-last">${B.played.slice(-6, -1).reverse().map((n) => `<span>${n}</span>`).join("")}</div>
        <div class="bn-board">${Array.from({ length: 90 }, (_, i) => `<i class="${called.has(i + 1) ? "on" : ""} ${cur.id === i + 1 ? "cur" : ""}">${i + 1}</i>`).join("")}</div>
        <div class="bg-ctl"><button class="btn ghost" id="bnSlow">🐢 Más lento</button><button class="btn ghost" id="bgRep">🔁 Repetir</button><button class="btn ghost" id="bnFast">🐇 Más rápido</button><span class="muted">cada ${(B.speed / 1e3).toFixed(1)} s</span></div></div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(((_a = P(B.line)) == null ? void 0 : _a.name) || "")}</span>` : ""}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => {
    const n = (B.counts[p.id] || []).filter(Boolean).length;
    return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b><div class="bn-prog"><i style="width:${n / 15 * 100}%"></i></div><span class="n">${n}/15</span></div>`;
  }).join("")}</div>`;
  const sig = ["num", cur == null ? void 0 : cur.n, B.speed, JSON.stringify(B.counts), B.line, !!cur].join("|");
  if (root._sig !== sig) {
    root._sig = sig;
    root.innerHTML = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
    (_b = root.querySelector("#bgRep")) == null ? void 0 : _b.addEventListener("click", () => net.act("brepeat"));
    (_c = root.querySelector("#bnSlow")) == null ? void 0 : _c.addEventListener("click", () => net.act("bspeed", { d: -1 }));
    (_d = root.querySelector("#bnFast")) == null ? void 0 : _d.addEventListener("click", () => net.act("bspeed", { d: 1 }));
    if (cur) (_f = (_e = H.SFX).ding) == null ? void 0 : _f.call(_e);
  } else {
    const c = root.querySelector(".bg-count");
    if (c) c.textContent = `Empieza en ${left}…`;
  }
}
function flash(root, txt, p, H) {
  const el = document.createElement("div");
  el.className = "bg-flash";
  el.innerHTML = `<div>${txt}</div>${p ? H.avatar(p, H.photos) + `<b>${H.esc(p.name)}</b>` : ""}`;
  document.body.appendChild(el);
  H.playOnce("sting");
  H.confetti();
  setTimeout(() => el.remove(), 4200);
}
function renderPelis(S, H, root, now, P, cur) {
  var _a, _b, _c, _d;
  const { esc, avatar, photos, net, SFX } = H;
  const B = S.bingo;
  const pn = B.video ? playNow(now, cur, ytKey) : now;
  const left = cur ? Math.max(0, Math.ceil((cur.revealAt - Math.max(pn, cur.musicAt || 0)) / 1e3)) : Math.max(0, Math.ceil((B.startAt - now) / 1e3));
  const prog = cur ? Math.max(0, Math.min(1, (pn - (cur.musicAt || cur.startAt)) / (B.songMs || 25e3))) : 0;
  const m = cur ? MOVIE[cur.audio] : null, shown = (cur == null ? void 0 : cur.id) ? MOVIE[cur.id] : null;
  const vk = cur ? `${cur.audio}|${cur.rep}|${cur.startAt}` : "";
  const clue = !!cur && (ytDead === vk || !(m == null ? void 0 : m.yt) || !H.musicOn());
  const main = !cur ? `<div class="bg-howto"><div class="bg-big">🎬</div><h1 class="title-font gold">¡Bingo de películas!</h1>
        <ol><li>Cada uno tiene un cartón con 12 películas en el móvil.</li><li>En la tele sale un trozo de una película: si la reconocéis, tocadla en el móvil. Si no la marcáis vosotros, no se marca: ¡estad atentos! Las que ya han salido las podéis marcar más tarde.</li>
        <li>Si marcáis una película que todavía no ha salido, os quedáis bloqueados 5 segundos 🙈</li><li>Fila o columna entera = <b>LÍNEA</b>. Las 12 = <b>¡BINGO!</b></li></ol>
        <div class="bg-count">Empieza en ${left}…</div></div>` : `<div class="bg-stage pl-stage ${shown ? "revealed" : "playing"}">
        <div class="bg-num">Película ${cur.n} de ${B.total}</div>
        ${shown ? `<div class="pl-emo">${esc(shown.emoji)}</div><div class="bg-title"><small>Era…</small>${esc(shown.title)} <span class="pl-y">(${shown.year})</span></div>${shown.orig ? `<div class="pl-orig">${esc(shown.orig)}</div>` : ""}` : clue ? `<div class="pl-clap">🎬</div><div class="pl-emo">${esc(m.emoji)}</div><div class="bg-q">¿Qué película es? 🤔 <b>${left}</b></div><div class="bg-hint pl-scene" style="visibility:${prog > 0.35 ? "visible" : "hidden"}">💡 ${esc(m.scene)}</div>` : `<div class="pl-clap spin">🎞️</div><div class="bg-q">¿Qué película es? 🤔 <b>${left}</b></div>`}
        <div class="bg-bar"><i style="width:${prog * 100}%"></i></div>
        <div class="bg-ctl"><button class="btn ghost" id="bgRep">🔁 Volver a ponerla</button><button class="btn ghost" id="bgNext">⏭️ Siguiente película</button></div>
      </div>`;
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Jugadores ${B.line ? `<span class="chip">🎉 Línea: ${esc(((_a = P(B.line)) == null ? void 0 : _a.name) || "")}</span>` : ""}</h3>
      ${S.players.filter((p) => !p.partnerOf).map((p) => {
    const c = B.counts[p.id] || [];
    const n = c.filter(Boolean).length;
    return `<div class="bg-pl">${avatar(p, photos)}<b>${esc(p.name)}</b>
        <div class="mini9">${c.map((x) => `<i class="${x ? "on" : ""}"></i>`).join("")}</div><span class="n">${n}/12</span></div>`;
  }).join("")}
      <h3>Ya han salido</h3><div class="bg-played">${B.played.slice().reverse().map((id) => {
    var _a2, _b2;
    return `<span class="chip">${esc(firstEmoji((_a2 = MOVIE[id]) == null ? void 0 : _a2.emoji))} ${esc(((_b2 = MOVIE[id]) == null ? void 0 : _b2.title) || "")}</span>`;
  }).join("") || '<span class="muted">Ninguna todavía</span>'}</div></div>`;
  const sig = ["pelis", S.phase, cur == null ? void 0 : cur.n, cur == null ? void 0 : cur.rep, !!shown, clue, B.played.length, JSON.stringify(B.counts), B.line].join("|");
  if (root._sig !== sig) {
    root._sig = sig;
    root.innerHTML = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
    (_b = root.querySelector("#bgRep")) == null ? void 0 : _b.addEventListener("click", () => net.act("brepeat"));
    (_c = root.querySelector("#bgNext")) == null ? void 0 : _c.addEventListener("click", () => net.act("bnext"));
    if (shown) (_d = SFX.ding) == null ? void 0 : _d.call(SFX);
  } else {
    const q = root.querySelector(".bg-q b");
    if (q) q.textContent = left;
    const hn = root.querySelector(".pl-scene");
    if (hn) hn.style.visibility = prog > 0.35 ? "visible" : "hidden";
    const c = root.querySelector(".bg-count");
    if (c) c.textContent = `Empieza en ${left}…`;
    const bar = root.querySelector(".bg-bar i");
    if (bar) bar.style.width = prog * 100 + "%";
  }
}
