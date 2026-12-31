let AC = null, master = null, noiseBuf = null;
const on = () => {
  try {
    return localStorage.tvSound !== "0";
  } catch {
    return true;
  }
};
function ac() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      master.gain.value = 0.55;
      master.connect(AC.destination);
    } catch {
      return null;
    }
  }
  if (AC.state === "suspended") AC.resume();
  return AC;
}
function nbuf(a) {
  if (noiseBuf) return noiseBuf;
  const len = a.sampleRate * 2;
  noiseBuf = a.createBuffer(1, len, a.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function noise({ t = 0, dur = 0.2, f = 1200, q = 1, type = "bandpass", vol = 0.3, att = 5e-3, f2 = null }) {
  const a = ac();
  if (!a || !on()) return;
  const s = a.createBufferSource();
  s.buffer = nbuf(a);
  const st = a.currentTime + t;
  const fl = a.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(f, st);
  fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, st + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(1e-4, st);
  g.gain.exponentialRampToValueAtTime(vol, st + att);
  g.gain.exponentialRampToValueAtTime(1e-4, st + dur);
  s.connect(fl).connect(g).connect(master);
  s.start(st, Math.random());
  s.stop(st + dur + 0.05);
}
function tone({ t = 0, dur = 0.3, f = 440, f2 = null, type = "sine", vol = 0.2, att = 0.01, vib = 0, cut = 0 }) {
  const a = ac();
  if (!a || !on()) return;
  const st = a.currentTime + t, o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, st);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, st + dur);
  let out = o;
  if (vib) {
    const l = a.createOscillator(), lg = a.createGain();
    l.frequency.value = 5.2;
    lg.gain.value = vib;
    l.connect(lg).connect(o.frequency);
    l.start(st);
    l.stop(st + dur + 0.1);
  }
  if (cut) {
    const fl = a.createBiquadFilter();
    fl.type = "lowpass";
    fl.frequency.value = cut;
    o.connect(fl);
    out = fl;
  }
  const g = a.createGain();
  g.gain.setValueAtTime(1e-4, st);
  g.gain.exponentialRampToValueAtTime(vol, st + att);
  g.gain.setValueAtTime(vol, st + Math.max(att, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(1e-4, st + dur);
  out.connect(g).connect(master);
  o.start(st);
  o.stop(st + dur + 0.05);
}
export const SFX = {
  unlock: () => ac(),
  clash: (t = 0) => {
    noise({ t, dur: 0.16, f: 3800, q: 6, vol: 0.28 });
    tone({ t, dur: 0.22, f: 1850 + Math.random() * 600, type: "triangle", vol: 0.08 });
    tone({ t, dur: 0.3, f: 2700 + Math.random() * 500, type: "sine", vol: 0.05 });
  },
  melee: (n = 8, t = 0) => {
    for (let i = 0; i < n; i++) SFX.clash(t + i * 0.13 + Math.random() * 0.08);
    noise({ t, dur: n * 0.14, f: 500, q: 0.6, vol: 0.12, att: 0.2 });
  },
  whoosh: (t = 0) => noise({ t, dur: 0.35, f: 900, f2: 3500, q: 2, vol: 0.12, att: 0.05 }),
  volley: (t = 0) => {
    for (let i = 0; i < 6; i++) noise({ t: t + i * 0.05, dur: 0.5, f: 1200 + i * 200, f2: 4e3, q: 3, vol: 0.06, att: 0.08 });
    for (let i = 0; i < 7; i++) noise({ t: t + 0.7 + i * 0.06, dur: 0.06, f: 2200, q: 4, vol: 0.12 });
  },
  creak: (t = 0) => tone({ t, dur: 0.4, f: 180, f2: 120, type: "sawtooth", vol: 0.05, cut: 900 }),
  boom: (t = 0, v = 0.6) => {
    tone({ t, dur: 0.9, f: 110, f2: 32, type: "sine", vol: v });
    noise({ t, dur: 0.6, f: 300, type: "lowpass", vol: v * 0.6 });
  },
  catapult: (t = 0) => {
    SFX.creak(t);
    noise({ t: t + 0.25, dur: 0.25, f: 600, q: 1, vol: 0.12 });
  },
  crumble: (t = 0) => {
    SFX.boom(t, 0.45);
    for (let i = 0; i < 12; i++) noise({ t: t + 0.1 + i * 0.07 + Math.random() * 0.05, dur: 0.12, f: 400 + Math.random() * 1600, q: 2, vol: 0.12 });
  },
  horn: (t = 0) => {
    for (const [f, k] of [[110, 1], [165, 0.6], [220, 0.25]]) tone({ t, dur: 1.9, f, type: "sawtooth", vol: 0.09 * k, att: 0.25, vib: 2.5, cut: 1100 });
  },
  drums: (n = 8, t = 0) => {
    for (let i = 0; i < n; i++) {
      tone({ t: t + i * 0.42, dur: 0.5, f: i % 4 === 3 ? 70 : 90, f2: 45, vol: 0.35 });
      noise({ t: t + i * 0.42, dur: 0.15, f: 180, type: "lowpass", vol: 0.2 });
    }
  },
  gallop: (dur = 1.6, t = 0) => {
    for (let i = 0; i * 0.2 < dur; i++) for (const k of [0, 0.06, 0.12]) noise({ t: t + i * 0.2 + k, dur: 0.06, f: 260 + k * 600, q: 1.5, vol: 0.14 });
  },
  cheer: (t = 0) => {
    noise({ t, dur: 2.2, f: 1100, q: 0.5, vol: 0.16, att: 0.35 });
    for (let i = 0; i < 6; i++) tone({ t: t + 0.2 + i * 0.12, dur: 0.5, f: 500 + Math.random() * 400, type: "triangle", vol: 0.025, vib: 30 });
  },
  coins: (t = 0) => {
    for (let i = 0; i < 5; i++) {
      tone({ t: t + i * 0.08, dur: 0.25, f: 2400 + i * 180, type: "square", vol: 0.03, cut: 6e3 });
      tone({ t: t + i * 0.08, dur: 0.3, f: 3200 + i * 220, vol: 0.04 });
    }
  },
  hammer: (t = 0) => {
    for (let i = 0; i < 3; i++) {
      noise({ t: t + i * 0.22, dur: 0.07, f: 1800, q: 3, vol: 0.2 });
      tone({ t: t + i * 0.22, dur: 0.12, f: 900, vol: 0.06, type: "triangle" });
    }
  },
  thud: (t = 0) => {
    tone({ t, dur: 0.25, f: 140, f2: 60, vol: 0.25 });
    noise({ t, dur: 0.1, f: 300, type: "lowpass", vol: 0.15 });
  },
  tick: (t = 0) => tone({ t, dur: 0.06, f: 1400, vol: 0.06, type: "square", cut: 3e3 }),
  card: (t = 0) => {
    noise({ t, dur: 0.25, f: 2500, f2: 800, q: 1, vol: 0.12 });
    tone({ t: t + 0.05, dur: 0.6, f: 660, type: "triangle", vol: 0.05 });
    tone({ t: t + 0.15, dur: 0.7, f: 990, type: "triangle", vol: 0.04 });
  },
  dice: (t = 0) => {
    for (let i = 0; i < 5; i++) noise({ t: t + i * 0.07 + Math.random() * 0.03, dur: 0.05, f: 2600, q: 3, vol: 0.12 });
  },
  roar: (t = 0) => {
    tone({ t, dur: 1.4, f: 90, f2: 60, type: "sawtooth", vol: 0.12, vib: 6, cut: 700 });
    noise({ t, dur: 1.2, f: 350, q: 1, vol: 0.12, att: 0.2 });
  }
};
