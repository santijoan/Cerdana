// Música i narrador de la tele
import { hashText, norm } from './shared/narration.js';

const prefs = {
  music: localStorage.tvMusic !== '0',
  voice: localStorage.tvVoice !== '0',
};
export const audioPrefs = prefs;

// ---------- Música ----------
const LOOPS = { lobby: 0.42, ambient: 0.32, intrigue: 0.42 };
const ONESHOT = { victory: 0.75, sting: 0.7, fail: 0.6, djin: 0.5 };
const els = {};
function el(name) {
  if (!els[name]) {
    const a = new Audio(`/audio/music/${name}.mp3`);
    a.preload = 'auto';
    a.loop = name in LOOPS;
    a._base = LOOPS[name] ?? ONESHOT[name] ?? 0.5;
    a._target = 0;
    a.volume = 0;
    els[name] = a;
  }
  return els[name];
}
let current = null;
let duck = 1;
let unlocked = false;
export function unlockAudio() {
  unlocked = true;
  audioGraph();
  for (const n of [...Object.keys(LOOPS), ...Object.keys(ONESHOT)]) el(n).load();
  if (current) playLoop(current, true);
}
export function playLoop(name, force = false) {
  if (current === name && !force) return;
  current = name;
  for (const [n, a] of Object.entries(els)) if (n in LOOPS && n !== name) a._target = 0;
  if (!name) return;
  const a = el(name);
  a._target = 1;
  if (prefs.music && unlocked && a.paused) { if (a.ended || a.currentTime > a.duration - 1) a.currentTime = 0; a.play().catch(() => {}); }
}
export function playOnce(name, { pauseLoop = 0 } = {}) {
  if (!prefs.music || !unlocked) return;
  const a = el(name);
  a.currentTime = 0;
  a.volume = Math.min(1, a._base * (duck < 1 ? (name === 'victory' ? 0.2 : 0.45) : 1));
  a.play().catch(() => {});
  if (pauseLoop) { hold = Date.now() + pauseLoop; }
}
let hold = 0;
// mescla suau (fade) cada 50 ms
setInterval(() => {
  const now = Date.now();
  for (const [n, a] of Object.entries(els)) {
    if (!(n in LOOPS)) {
      // músiques curtes (victòria, sting, fallada): també baixen quan parla el narrador
      if (!a.paused) { const want = a._base * (duck < 1 ? (n === 'victory' ? 0.2 : 0.45) : 1); a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(want - a.volume) * Math.min(Math.abs(want - a.volume), 0.05))); }
      continue;
    }
    const on = prefs.music && a._target > 0 && now > hold;
    const want = on ? a._base * duck : 0;
    const v = a.volume + Math.sign(want - a.volume) * Math.min(Math.abs(want - a.volume), 0.03);
    a.volume = Math.max(0, Math.min(1, v));
    if (a.volume === 0 && !a.paused && !on) a.pause();
    if (on && a.paused && unlocked && !a._pending) { a._pending = true; a.play().catch(() => {}).finally(() => { a._pending = false; }); }
  }
}, 50);
export function setMusic(on) {
  prefs.music = on; localStorage.tvMusic = on ? '1' : '0';
  if (!on) Object.values(els).forEach((a) => { if (!(a.loop)) a.pause(); });
}

// ---------- Narrador ----------
let manifest = null;
fetch('/audio/voice/manifest.json').then((r) => r.json()).then((m) => { manifest = new Set(m); }).catch(() => { manifest = new Set(); });
const q = [];
let speaking = false;
let voiceEl = null;
let caVoice = null;
const pickVoice = () => {
  if (caVoice !== null || !('speechSynthesis' in window)) return caVoice;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return null;
  caVoice = vs.find((v) => v.lang?.toLowerCase().startsWith('ca')) || false;
  return caVoice;
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { caVoice = null; };

// say('frase', 'frase2', ...) — cada tros es busca a l'àudio pregravat
let pausedNow = false;
export function setPaused(p) { pausedNow = !!p; if (p) stopVoice(); }
export function say(...parts) {
  if (!prefs.voice || pausedNow) return;
  const list = parts.flat().filter(Boolean).map(norm).filter(Boolean);
  if (!list.length) return;
  // no acumular retard: es descarten les frases velles (>12 s esperant) i com a molt 2 en cua
  const now = Date.now();
  for (let i = q.length - 1; i >= 0; i--) if (now - q[i].at > 12000) q.splice(i, 1);
  if (q.length > 2) q.splice(0, q.length - 2);
  list.at = now;
  q.push(list);
  if (!speaking) next();
}
export const isSpeaking = () => speaking;
let actx = null, analyser = null, levelBuf = null;
function audioGraph() {
  try {
    if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); analyser = actx.createAnalyser(); analyser.fftSize = 512; levelBuf = new Uint8Array(analyser.fftSize); analyser.connect(actx.destination); }
    if (actx.state === 'suspended') actx.resume();
    return actx.state === 'running';
  } catch { return false; }
}
// 0..1: com de fort parla ara mateix el narrador (o -1 si no es pot mesurar)
export function voiceLevel() {
  if (!analyser || !speaking || !voiceEl?._routed) return speaking ? -1 : 0;
  analyser.getByteTimeDomainData(levelBuf);
  let sum = 0; for (let i = 0; i < levelBuf.length; i++) { const v = (levelBuf[i] - 128) / 128; sum += v * v; }
  return Math.min(1, Math.sqrt(sum / levelBuf.length) * 6);
}
export function sayNow(...parts) { stopVoice(); say(...parts); }
let gen = 0; // cada stopVoice invalida les frases que encara sonaven
export function stopVoice() {
  gen++;
  q.length = 0;
  if (voiceEl) { voiceEl.pause(); voiceEl = null; }
  try { speechSynthesis.cancel(); } catch {}
  speaking = false; duck = 1;
}
function next() {
  const item = q.shift();
  if (!item) { speaking = false; duck = 1; return; }
  speaking = true; duck = 0.35;
  const g = gen;
  playParts(item, 0, () => { if (g === gen) setTimeout(next, 250); }, g);
}
function playParts(parts, i, done, g = gen) {
  if (g !== gen) return;
  if (i >= parts.length || !prefs.voice) return done();
  const t = parts[i], h = hashText(t);
  const go = () => { if (g === gen) playParts(parts, i + 1, done, g); };
  if (manifest && manifest.has(h)) {
    const a = new Audio(`/audio/voice/${h}.mp3`);
    voiceEl = a;
    if (audioGraph()) { try { actx.createMediaElementSource(a).connect(analyser); a._routed = true; } catch {} }
    a.volume = 1;
    let fin = false, safety;
    const end = () => { if (fin) return; fin = true; clearTimeout(safety); go(); };
    a.onended = end; a.onerror = end;
    a.play().catch(end);
    safety = setTimeout(end, 20000);
  } else {
    const v = pickVoice();
    if (!v) return go();
    try {
      const u = new SpeechSynthesisUtterance(t);
      u.voice = v; u.lang = v.lang; u.rate = 1.02;
      u.onend = go; u.onerror = go;
      speechSynthesis.speak(u);
    } catch { go(); }
  }
}
export function setVoice(on) { prefs.voice = on; localStorage.tvVoice = on ? '1' : '0'; if (!on) stopVoice(); }
