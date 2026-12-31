import { hashText, norm } from "./shared/narration.js";
const prefs = {
  music: localStorage.tvMusic !== "0",
  voice: localStorage.tvVoice !== "0"
};
export const audioPrefs = prefs;
const FAMILIES = {
  lobby: ["lobby-navidad", "lobby-rumba", "lobby-lofi", "lobby-funky"],
  ambient: ["ambient-pistas", "ambient-calma", "ambient-paseo"],
  intrigue: ["intrigue-sombras", "intrigue-reloj", "intrigue-andaluz"],
  war: ["war-marcha", "war-campamento"],
  battle: ["war-batalla"],
  shadow: ["war-sombra"]
  // Reinos de Olivaria
};
const LOOPS = { lobby: 0.62, ambient: 0.48, intrigue: 0.52, war: 0.5, battle: 0.55, shadow: 0.52 };
const ONESHOT = { victory: 0.75, sting: 0.7, fail: 0.6, djin: 0.5, "war-cuerno": 0.7, "war-fanfarria": 0.75 };
const XFADE = 4;
const PRELOAD = 25;
const RESUME_MS = 45e3;
const els = {};
function el(name, group = name) {
  var _a, _b;
  if (!els[name]) {
    const a = new Audio(`/audio/music/${name}.mp3`);
    a.preload = "auto";
    a._name = name;
    a._isLoop = !(name in ONESHOT);
    a._group = a._isLoop ? group : null;
    a.loop = a._isLoop;
    const fam = Object.keys(FAMILIES).find((f) => f === name || FAMILIES[f].includes(name));
    a._base = a._isLoop ? (_a = LOOPS[fam]) != null ? _a : 0.5 : (_b = ONESHOT[name]) != null ? _b : 0.5;
    a._target = 0;
    a._mix = 0;
    a._rate = 0.06;
    a._stopAt = 0;
    a.volume = 0;
    a.addEventListener("error", () => {
      a._bad = true;
      const st = fams[a._group];
      if ((st == null ? void 0 : st.next) === a) st.next = null;
      if ((st == null ? void 0 : st.cur) === a && FAMILIES[a._group]) advance(a._group, true);
    });
    els[name] = a;
  }
  return els[name];
}
const fams = {};
function famState(f) {
  return fams[f] || (fams[f] = { cur: null, bag: [], next: null });
}
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function pickNext(f) {
  var _a;
  const st = famState(f), ok = (n) => {
    var _a2;
    return !((_a2 = els[n]) == null ? void 0 : _a2._bad);
  };
  const list = FAMILIES[f].filter(ok);
  if (!list.length) return null;
  const curName = (_a = st.cur) == null ? void 0 : _a._name;
  for (let tries = 0; tries < 3; tries++) {
    if (!st.bag.length) st.bag = shuffle(list.filter((n) => n !== curName || list.length === 1));
    while (st.bag.length) {
      const n = st.bag.shift();
      if (ok(n) && (n !== curName || list.length === 1)) return n;
    }
  }
  return list[0];
}
function nextEl(f) {
  var _a;
  const st = famState(f);
  if ((_a = st.next) == null ? void 0 : _a._bad) st.next = null;
  if (!st.next) {
    const n = pickNext(f);
    if (!n) return null;
    st.next = el(n, f);
  }
  return st.next;
}
function startEl(a, rate = 0.06) {
  a._target = 1;
  a._rate = rate;
  a._done = false;
  if (prefs.music && unlocked && a.paused && !a._pending) {
    a._pending = true;
    a.play().catch(() => {
    }).finally(() => {
      a._pending = false;
    });
  }
}
const nearEnd = (a) => a.ended || isFinite(a.duration) && a.currentTime > a.duration - XFADE - 1;
function advance(f, quick = false) {
  const st = famState(f), old = st.cur;
  const b = nextEl(f);
  st.next = null;
  if (!b || b === old) return;
  if (old) {
    old._target = 0;
    old._rate = quick ? 0.1 : 1 / (XFADE * 20);
    old._done = true;
  }
  st.cur = b;
  if (!b.paused) b.pause();
  try {
    b.currentTime = 0;
  } catch {
  }
  b._mix = 0;
  b._handoff = false;
  if (current === f) startEl(b, quick ? 0.06 : 1 / (XFADE * 20));
}
let current = null;
let duck = 1, duckLevel = 1;
let unlocked = false;
export function unlockAudio() {
  unlocked = true;
  audioGraph();
  for (const n of Object.keys(ONESHOT)) el(n).load();
  if (current) playLoop(current, true);
}
export function playLoop(name, force = false) {
  if (current === name && !force) return;
  current = name;
  for (const a2 of Object.values(els)) if (a2._isLoop && a2._group !== name) {
    a2._target = 0;
    a2._rate = 0.06;
  }
  if (!name) return;
  const st = famState(name);
  let a = st.cur;
  const stale = a && a.paused && a._stopAt && Date.now() - a._stopAt > RESUME_MS;
  if (!a || a._bad || stale || nearEnd(a)) {
    if (a) {
      a._target = 0;
      a._done = true;
    }
    a = FAMILIES[name] ? nextEl(name) : el(name, name);
    if (FAMILIES[name]) st.next = null;
    if (!a) return;
    st.cur = a;
    a._handoff = false;
    if (a.paused) {
      try {
        a.currentTime = 0;
      } catch {
      }
      a._mix = 0;
    }
  }
  startEl(a);
}
export function playOnce(name, { pauseLoop = 0 } = {}) {
  if (!prefs.music || !unlocked) return;
  const a = el(name);
  a.currentTime = 0;
  a.volume = Math.min(1, a._base * (duck < 1 ? name === "victory" ? 0.2 : 0.45 : 1));
  a.play().catch(() => {
  });
  if (pauseLoop) {
    hold = Date.now() + pauseLoop;
  }
}
let hold = 0;
const setVol = (a, v) => {
  v = Math.max(0, Math.min(1, v));
  if (Math.abs(a.volume - v) > 2e-3 || v === 0 && a.volume !== 0 || v === 1 && a.volume !== 1) a.volume = v;
};
setInterval(() => {
  const now = Date.now();
  duckLevel += Math.sign(duck - duckLevel) * Math.min(Math.abs(duck - duckLevel), 0.08);
  if (current && FAMILIES[current] && prefs.music && unlocked) {
    const st = famState(current), a = st.cur;
    if (a && !a.paused && isFinite(a.duration) && a.duration > XFADE * 3) {
      const left = a.duration - a.currentTime;
      if (left < PRELOAD) nextEl(current);
      if (left < XFADE + 0.2 && !a._handoff) {
        a._handoff = true;
        advance(current);
      } else if (left > XFADE + 1) a._handoff = false;
    }
  }
  for (const [n, a] of Object.entries(els)) {
    if (!a._isLoop) {
      if (!a.paused) {
        const want2 = a._base * (duck < 1 ? n === "victory" ? 0.2 : 0.45 : 1);
        setVol(a, a.volume + Math.sign(want2 - a.volume) * Math.min(Math.abs(want2 - a.volume), 0.05));
      }
      continue;
    }
    const on = prefs.music && a._target > 0 && now > hold;
    const want = on ? 1 : 0;
    a._mix = Math.max(0, Math.min(1, a._mix + Math.sign(want - a._mix) * Math.min(Math.abs(want - a._mix), a._rate || 0.06)));
    if (a.paused && !on && a._mix === 0) continue;
    setVol(a, a._base * a._mix * duckLevel);
    if (a._mix === 0 && !a.paused && !on) {
      a.pause();
      a._stopAt = now;
      if (a._done) {
        try {
          a.currentTime = 0;
        } catch {
        }
      }
    }
    if (on && a.paused && unlocked && !a._pending) {
      a._pending = true;
      a.play().catch(() => {
      }).finally(() => {
        a._pending = false;
      });
    }
  }
}, 50);
export function setMusic(on) {
  prefs.music = on;
  localStorage.tvMusic = on ? "1" : "0";
  if (!on) Object.values(els).forEach((a) => {
    if (!a._isLoop) a.pause();
  });
}
export function musicState() {
  return { current, tracks: Object.values(els).filter((a) => a._isLoop).map((a) => {
    var _a;
    return { name: a._name, group: a._group, playing: !a.paused, vol: +a.volume.toFixed(3), mix: +a._mix.toFixed(3), t: +a.currentTime.toFixed(1), dur: a.duration, cur: ((_a = fams[a._group]) == null ? void 0 : _a.cur) === a };
  }) };
}
let manifest = null;
fetch("/audio/voice/manifest.json").then((r) => r.json()).then((m) => {
  manifest = new Set(m);
}).catch(() => {
  manifest = /* @__PURE__ */ new Set();
});
const q = [];
let speaking = false;
let voiceEl = null;
let caVoice = null;
const pickVoice = () => {
  if (caVoice !== null || !("speechSynthesis" in window)) return caVoice;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return null;
  caVoice = vs.find((v) => {
    var _a;
    return (_a = v.lang) == null ? void 0 : _a.toLowerCase().replace("_", "-").startsWith("es-es");
  }) || vs.find((v) => {
    var _a;
    return (_a = v.lang) == null ? void 0 : _a.toLowerCase().startsWith("es");
  }) || false;
  return caVoice;
};
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {
  caVoice = null;
};
let pausedNow = false;
export function setPaused(p) {
  pausedNow = !!p;
  if (p) stopVoice();
}
export function say(...parts) {
  if (!prefs.voice || pausedNow) return;
  const list = parts.flat().filter(Boolean).map(norm).filter(Boolean);
  if (!list.length) return;
  const now = Date.now();
  for (let i = q.length - 1; i >= 0; i--) if (now - q[i].at > 12e3) q.splice(i, 1);
  if (q.length > 2) q.splice(0, q.length - 2);
  list.at = now;
  q.push(list);
  try {
    const L = window.__sayLog = window.__sayLog || [];
    L.push({ t: now, parts: list.slice(), rec: list.map((x) => !!(manifest == null ? void 0 : manifest.has(hashText(x)))) });
    if (L.length > 300) L.shift();
  } catch {
  }
  if (!speaking) next();
}
export const isSpeaking = () => speaking;
export const voiceBusy = () => speaking || q.length > 0;
const hintSeen = {};
export function sayHint(key, parts, { still = () => true, busy = () => false, wait = 6e3, first = 2, gap = 24e4, delay = 0 } = {}) {
  const h = hintSeen[key] = hintSeen[key] || { n: 0, at: 0 };
  if (h.n >= first && Date.now() - h.at < gap) return false;
  const t0 = Date.now();
  const tryIt = () => {
    if (!still()) return;
    if (voiceBusy() || pausedNow || busy()) {
      if (Date.now() - t0 < wait) setTimeout(tryIt, 400);
      return;
    }
    h.n++;
    h.at = Date.now();
    say(...[parts].flat());
  };
  setTimeout(tryIt, delay);
  return true;
}
export function resetHints() {
  for (const k in hintSeen) delete hintSeen[k];
}
let actx = null, analyser = null, levelBuf = null;
function audioGraph() {
  try {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      analyser = actx.createAnalyser();
      analyser.fftSize = 512;
      levelBuf = new Uint8Array(analyser.fftSize);
      analyser.connect(actx.destination);
    }
    if (actx.state === "suspended") actx.resume();
    return actx.state === "running";
  } catch {
    return false;
  }
}
export function voiceLevel() {
  if (!analyser || !speaking || !(voiceEl == null ? void 0 : voiceEl._routed)) return speaking ? -1 : 0;
  analyser.getByteTimeDomainData(levelBuf);
  let sum = 0;
  for (let i = 0; i < levelBuf.length; i++) {
    const v = (levelBuf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / levelBuf.length) * 6);
}
export function sayNow(...parts) {
  stopVoice();
  say(...parts);
}
let gen = 0;
export function stopVoice() {
  gen++;
  q.length = 0;
  if (voiceEl) {
    voiceEl.pause();
    voiceEl = null;
  }
  try {
    speechSynthesis.cancel();
  } catch {
  }
  speaking = false;
  duck = 1;
}
function next() {
  const item = q.shift();
  if (!item) {
    speaking = false;
    duck = 1;
    return;
  }
  speaking = true;
  duck = 0.35;
  const g = gen;
  playParts(item, 0, () => {
    if (g === gen) setTimeout(next, 250);
  }, g);
}
function playParts(parts, i, done, g = gen) {
  if (g !== gen) return;
  if (i >= parts.length || !prefs.voice) return done();
  const t = parts[i], h = hashText(t);
  const go = () => {
    if (g === gen) playParts(parts, i + 1, done, g);
  };
  if (manifest && manifest.has(h)) {
    const a = new Audio(`/audio/voice/${h}.mp3`);
    voiceEl = a;
    if (audioGraph()) {
      try {
        actx.createMediaElementSource(a).connect(analyser);
        a._routed = true;
      } catch {
      }
    }
    a.volume = 1;
    let fin = false, safety;
    const end = () => {
      if (fin) return;
      fin = true;
      clearTimeout(safety);
      go();
    };
    a.onended = end;
    a.onerror = end;
    a.play().catch(end);
    safety = setTimeout(end, 2e4);
  } else {
    const v = pickVoice();
    if (!v) return go();
    try {
      const u = new SpeechSynthesisUtterance(t);
      u.voice = v;
      u.lang = v.lang;
      u.rate = 0.92;
      u.pitch = 0.55;
      u.onend = go;
      u.onerror = go;
      speechSynthesis.speak(u);
    } catch {
      go();
    }
  }
}
export function setVoice(on) {
  prefs.voice = on;
  localStorage.tvVoice = on ? "1" : "0";
  if (!on) stopVoice();
}
