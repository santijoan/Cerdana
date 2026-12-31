// Karaoke: «afinómetro» al mòbil de qui canta (micròfon + Web Audio).
// No tenim la melodia de la cançó, així que NO diu si les notes són les correctes: puntua (0-100) si es canta de debò:
//   · presència: quina part de la cançó hi ha veu (no silenci)          · notes aguantades (to estable ≥ 0,25 s)
//   · amplitud de to (no un "mmmm" pla)                                  · dinàmica (no cridar sempre igual)
//   · frases (cantar i respirar, no un so continu)
// Antitrampes: el soroll (sense to) no compta com a veu; un so continu i pla es tracta com a fons; cridar penalitza;
// la música de la tele: el llindar de veu s'adapta al soroll de fons (mesurat abans de cantar i durant la cançó)
// i cal un to de veu clar (80-1000 Hz). No es grava ni s'envia l'àudio: només la nota i el nivell.
const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
const FRAME_MS = 50;

export const M = {
  state: 'off',     // off | asking | on | denied | nosupport | error
  wanted: false,    // l'han activat alguna vegada en aquesta pàgina (al torn següent s'intenta sol)
  n: null,          // actuació (step.n) que s'està mesurant
  phase: '',        // 'cal' (calibrant, abans de cantar) | 'sing' (comptant) | ''
  level: 0, voiced: false, note: '', score: null, msg: '',
};
let ac = null, stream = null, src = null, an = null, buf = null, fbuf = null, iv = 0, wake = null, onTick = null;
let floor = 0, calVals = [], bgWin = [], st = null, lastT = 0, lastLoud = 0, lastVoice = 0, lastNoteAt = 0;

export const micSupported = () => !!(AC && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && window.isSecureContext);

function newStats() {
  return { tTotal: 0, tVoiced: 0, tHeld: 0, tLoud: 0, onsets: 0, midi: [], db: [], seg: null, gap: 1, notes: 0 };
}
export function beginSong(n) {
  if (M.n === n) return;
  M.n = n; st = newStats(); M.score = null; M.msg = ''; calVals = []; bgWin = [];
}
export function setPhase(p) { if (M.phase !== p) { M.phase = p; if (p === 'cal') calVals = []; } }

// s'ha de cridar des d'un toc (iPhone: l'AudioContext només arrenca així)
export async function startMic(tick) {
  onTick = tick || onTick;
  if (!micSupported()) { M.state = 'nosupport'; return false; }
  if (M.state === 'on') return true;
  M.state = 'asking'; onTick?.();
  try {
    if (!ac) ac = new AC();
    if (ac.state !== 'running') { try { await ac.resume(); } catch {} }
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    if (ac.state !== 'running') { try { await ac.resume(); } catch {} }
    src = ac.createMediaStreamSource(stream);
    an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
    src.connect(an);
    buf = new Float32Array(an.fftSize); fbuf = an.getFloatTimeDomainData ? null : new Uint8Array(an.fftSize);
    stream.getAudioTracks().forEach((t) => (t.onended = () => { stopMic(); M.state = 'off'; onTick?.(); }));
    M.state = 'on'; M.wanted = true; lastT = performance.now(); lastVoice = lastT;
    clearInterval(iv); iv = setInterval(frame, FRAME_MS);
    try { wake = await navigator.wakeLock?.request('screen'); } catch {}
    onTick?.();
    return true;
  } catch (e) {
    stopMic();
    M.state = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'error';
    onTick?.();
    return false;
  }
}
export function stopMic() {
  clearInterval(iv); iv = 0;
  try { stream?.getTracks().forEach((t) => t.stop()); } catch {}
  try { src?.disconnect(); } catch {}
  stream = null; src = null; an = null;
  try { wake?.release(); } catch {} wake = null;
  try { if (ac && ac.state === 'running') ac.suspend(); } catch {}
  if (M.state === 'on' || M.state === 'asking') M.state = 'off';
  M.level = 0; M.voiced = false; M.phase = '';
}
// si ja s'havia donat permís en aquesta pàgina, es torna a encendre sol (sense toc); si no es pot, quedarà el botó
export async function autoMic(tick) {
  if (!M.wanted || M.state === 'on' || M.state === 'asking' || !micSupported()) return false;
  if (ac && ac.state !== 'running') { try { await ac.resume(); } catch {} if (ac.state !== 'running') return false; }
  return startMic(tick);
}

// ---------- anàlisi ----------
const pct = (arr, p) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * p)))]; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const NOTES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

// YIN amb el senyal reduït a la meitat (barat per a mòbils): to fonamental entre 80 i 1000 Hz, o 0
let ds = null, dd = null;
export function yin(x, sr) {
  const n2 = x.length >> 1, sr2 = sr / 2;
  if (!ds || ds.length !== n2) ds = new Float32Array(n2);
  for (let i = 0; i < n2; i++) ds[i] = (x[2 * i] + x[2 * i + 1]) * 0.5;
  const tMin = Math.floor(sr2 / 1000), tMax = Math.min(Math.floor(sr2 / 80), n2 >> 1), W = n2 - tMax;
  if (!dd || dd.length !== tMax + 1) dd = new Float32Array(tMax + 1);
  dd[0] = 1; let run = 0;
  for (let t = 1; t <= tMax; t++) {
    let s = 0;
    for (let j = 0; j < W; j++) { const d = ds[j] - ds[j + t]; s += d * d; }
    run += s; dd[t] = run > 0 ? (s * t) / run : 1;
  }
  let tau = -1;
  for (let t = tMin; t <= tMax; t++) {
    if (dd[t] < 0.15) { while (t + 1 <= tMax && dd[t + 1] < dd[t]) t++; tau = t; break; }
  }
  if (tau < 0) return { f: 0, c: 0 };
  const a = dd[tau - 1] ?? dd[tau], b = dd[tau], c = dd[tau + 1] ?? dd[tau];
  const den = a + c - 2 * b, shift = den ? (a - c) / (2 * den) : 0;
  return { f: sr2 / (tau + clamp(shift, -1, 1)), c: 1 - b };
}

function frame() {
  if (!an) return;
  const now = performance.now(), dt = Math.min(0.2, (now - lastT) / 1000); lastT = now;
  if (fbuf) { an.getByteTimeDomainData(fbuf); for (let i = 0; i < fbuf.length; i++) buf[i] = (fbuf[i] - 128) / 128; } else an.getFloatTimeDomainData(buf);
  let ss = 0, peak = 0;
  for (let i = 0; i < buf.length; i++) { const v = buf[i]; ss += v * v; const a = v < 0 ? -v : v; if (a > peak) peak = a; }
  const rms = Math.sqrt(ss / buf.length);
  // fons: abans de cantar (calibració) i, durant la cançó, el 5 % més baix dels últims 10 s
  if (M.phase === 'cal') { calVals.push(rms); if (calVals.length > 200) calVals.shift(); floor = Math.min(0.01, pct(calVals, 0.2)); }
  bgWin.push(rms); if (bgWin.length > 200) bgWin.shift();
  const bg = bgWin.length > 40 ? pct(bgWin, 0.05) : 0;
  const thr = Math.max(0.005, floor * 2.5, Math.min(bg * 1.6, 0.05));
  let voiced = false, midi = 0;
  if (rms > thr) {
    const { f, c } = yin(buf, ac.sampleRate);
    if (f >= 80 && f <= 1000 && c > 0.8) { voiced = true; midi = 69 + 12 * Math.log2(f / 440); }
  }
  const db = 20 * Math.log10(rms + 1e-9), fdb = 20 * Math.log10(Math.max(thr / 2.5, 0.002));
  M.level = Math.round(clamp((db - fdb) / 40) * 100);
  M.voiced = voiced;
  if (voiced) { M.note = NOTES[((Math.round(midi) % 12) + 12) % 12]; lastNoteAt = now; } else if (now - lastNoteAt > 600) M.note = '';
  if (M.phase === 'sing' && st) accumulate(st, dt, voiced, midi, db, rms, peak, now);
  onTick?.(true);
}

function closeSeg(s) {
  if (s.seg && s.seg.len >= 0.25) { s.tHeld += s.seg.len; s.notes++; }
  s.seg = null;
}
function accumulate(s, dt, voiced, midi, db, rms, peak, now) {
  s.tTotal += dt;
  const loud = rms > 0.35 || peak > 0.98;
  if (loud) { s.tLoud += dt; lastLoud = now; }
  if (voiced) {
    if (s.gap >= 0.15) s.onsets++;
    s.gap = 0;
    s.tVoiced += dt; lastVoice = now;
    if (s.midi.length < 8000) { s.midi.push(midi); s.db.push(db); }
    if (s.seg && Math.abs(midi - s.seg.m) < 0.7) { s.seg.len += dt; s.seg.m += (midi - s.seg.m) * 0.15; }
    else { closeSeg(s); s.seg = { m: midi, len: dt }; }
  } else { s.gap += dt; if (s.gap > 0.08) closeSeg(s); }
  // missatges per a qui canta
  M.msg = loud && now - lastLoud < 800 && s.tLoud > 3 ? 'loud' : now - lastVoice > 4000 ? 'quiet' : s.seg && s.seg.len > 0.6 ? 'held' : voiced ? 'voice' : '';
}

// nota 0-100 (null si encara no hi ha prou dades)
export function micScore() {
  const s = st;
  if (!s || s.tTotal < 4) return null;
  const vr = s.tVoiced / s.tTotal;
  if (s.tVoiced < 1.5) return Math.round(clamp(vr / 0.5) * 10);
  const held = (s.tHeld + (s.seg && s.seg.len >= 0.25 ? s.seg.len : 0)) / s.tVoiced;
  const range = pct(s.midi, 0.9) - pct(s.midi, 0.1);
  const mean = s.db.reduce((a, b) => a + b, 0) / s.db.length;
  const sd = Math.sqrt(s.db.reduce((a, b) => a + (b - mean) * (b - mean), 0) / s.db.length);
  const phrase = s.tVoiced / Math.max(1, s.onsets);
  const presence = clamp(vr / 0.5), stab = clamp(held / 0.45), rng = clamp((range - 1.5) / 7), dyn = clamp((sd - 1.5) / 4);
  const phr = phrase < 0.4 ? clamp(phrase / 0.4) : phrase > 8 ? clamp(1 - (phrase - 8) / 12) : 1;
  let raw = 30 * presence + 25 * stab + 18 * rng + 12 * dyn + 15 * phr;
  const loudFrac = s.tLoud / Math.max(1, s.tTotal);
  if (loudFrac > 0.3) raw *= 1 - Math.min(0.5, loudFrac - 0.3);
  if (range < 2) raw = Math.min(raw, 30);       // un "mmmm" pla no arriba lluny
  raw *= Math.min(1, vr / 0.15);                // si gairebé no es canta, tot baixa
  return Math.round(clamp(raw, 0, 100));
}
export function micDetail() {
  const s = st;
  if (!s) return null;
  return { t: Math.round(s.tTotal), voz: Math.round((s.tVoiced / Math.max(1, s.tTotal)) * 100), notas: s.notes, rango: Math.round((pct(s.midi, 0.9) - pct(s.midi, 0.1)) * 10) / 10 };
}
