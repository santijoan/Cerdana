import { W, H, ARENAS, arenaFor, SPAWNS, PRACTICE_SPAWNS, CRATE, TANK_COLORS, TANK_NAMES, LIVES, ROUND_MS, SUDDEN_MS, COUNT_MS, SAY, ARENA_SAY, WINS, MAX_ROUNDS } from "./tanques-data.js";
import { faceSVG } from "../shared/faces.js";
import { isLite } from "../tv-lite.js";
const R = 30;
const VS = R / 26;
const BR = 6;
const SPEED = 235;
const BSPEED = 540;
const BOUNCES = 2;
const STEP = 1 / 60;
const PUPS = {
  rapid: { e: "⚡", t: "¡Disparo rápido!", c: "#ffd43b", dur: 8 },
  triple: { e: "🔱", t: "¡Triple disparo!", c: "#ff922b", dur: 8 },
  shield: { e: "🛡️", t: "¡Escudo!", c: "#4dabf7", dur: 15 },
  heart: { e: "❤️", t: "¡Una vida más!", c: "#ff6b6b", dur: 0 },
  fast: { e: "🚀", t: "¡Turbo!", c: "#69db7c", dur: 8 }
};
const PUP_KEYS = Object.keys(PUPS);
const EMO_IMG = /* @__PURE__ */ new Map();
function emoImg(e) {
  if (!document.documentElement.classList.contains("emoji-img")) return null;
  let im = EMO_IMG.get(e);
  if (!im) {
    const cp = [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== "fe0f").join("-");
    im = new Image();
    im.src = "/emoji/" + cp + ".svg";
    EMO_IMG.set(e, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
const EMO_RE = new RegExp("\\p{Extended_Pictographic}\\uFE0F?(\\u200D\\p{Extended_Pictographic}\\uFE0F?)*", "gu");
function emo(g, e, x, y, size) {
  const im = emoImg(e);
  if (im) g.drawImage(im, x - size / 2, y - size / 2, size, size);
  else {
    g.font = size + "px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(e, x, y);
  }
}
let cur = null;
let built = "", sim = null, raf = 0, lastT = 0, acc = 0, sideKey = "", ovKey = "", said = /* @__PURE__ */ new Set(), hpKey = "", hpSentAt = 0, lastNarr = 0;
const inputs = {};
const lastF = {};
const faces = {};
window.addEventListener("netmsg", (e) => {
  const m = e.detail;
  if (!m || m.t !== "tk" || !m.p) return;
  const now = performance.now();
  inputs[m.p] = { mx: m.mx || 0, my: m.my || 0, ax: m.ax || 0, ay: m.ay || 0, at: now };
  if (lastF[m.p] === void 0) {
    lastF[m.p] = m.f;
    return;
  }
  if (m.f > lastF[m.p] && sim) {
    const t = tankOfPid(m.p);
    if (t) t.fireQ = typeof m.fa === "number" ? m.fa : "turret";
  }
  lastF[m.p] = m.f;
});
const teamOfPid = (pid) => {
  var _a;
  return (_a = cur == null ? void 0 : cur.s.party) == null ? void 0 : _a.teams.find((t) => t.pids.includes(pid));
};
const tankOfPid = (pid) => {
  const tm = teamOfPid(pid);
  return tm && (sim == null ? void 0 : sim.tanks.find((t) => t.id === tm.id));
};
const isOn = (pid) => {
  var _a;
  return ((_a = cur == null ? void 0 : cur.s.players.find((p) => p.id === pid)) == null ? void 0 : _a.connected) !== false;
};
let AC = null, noiseBuf = null, master = null;
const sndOn = () => localStorage.tvSound !== "0";
function ac() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      master.gain.value = 0.8;
      master.connect(AC.destination);
    } catch {
      return null;
    }
  }
  if (AC.state === "suspended") AC.resume().catch(() => {
  });
  if (!noiseBuf) {
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return AC;
}
document.addEventListener("pointerdown", () => {
  if (AC && AC.state === "suspended") AC.resume().catch(() => {
  });
});
function osc(f0, f1, dur, type = "sine", vol = 0.2, when = 0) {
  const a = ac();
  if (!a || !sndOn()) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function hiss(dur, vol, f0, f1, type = "lowpass", when = 0, q = 0.8) {
  const a = ac();
  if (!a || !sndOn()) return;
  const t = a.currentTime + when, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noiseBuf;
  src.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random());
  src.stop(t + dur + 0.05);
}
let lastBounce = 0, lastShot = 0;
const SND = {
  shot: () => {
    const n = performance.now();
    if (n - lastShot < 30) return;
    lastShot = n;
    hiss(0.12, 0.35, 3e3, 400, "lowpass");
    osc(420, 90, 0.12, "square", 0.08);
  },
  bounce: () => {
    const n = performance.now();
    if (n - lastBounce < 45) return;
    lastBounce = n;
    osc(1400 + Math.random() * 500, 700, 0.06, "triangle", 0.09);
  },
  hit: () => {
    hiss(0.18, 0.4, 1800, 200, "bandpass", 0, 1.2);
    osc(220, 70, 0.2, "sawtooth", 0.12);
  },
  shield: () => {
    osc(900, 1800, 0.18, "sine", 0.12);
    osc(1350, 2400, 0.22, "sine", 0.07, 0.05);
  },
  boom: () => {
    hiss(1.1, 0.7, 1200, 60, "lowpass", 0, 0.6);
    osc(110, 30, 0.9, "sine", 0.5);
    osc(70, 25, 1.1, "triangle", 0.3, 0.05);
  },
  crate: () => {
    hiss(0.25, 0.35, 2500, 300, "bandpass", 0, 2);
    osc(300, 120, 0.12, "square", 0.06);
  },
  crack: () => {
    hiss(0.08, 0.25, 3e3, 900, "bandpass", 0, 3);
  },
  pup: () => [660, 880, 1100, 1320].forEach((f, i) => osc(f, f * 1.02, 0.14, "triangle", 0.1, i * 0.06)),
  beep: (hi) => osc(hi ? 1046 : 523, hi ? 1046 : 523, hi ? 0.5 : 0.18, "square", 0.1),
  click: () => osc(1800, 1500, 0.03, "square", 0.05),
  poof: () => hiss(0.1, 0.18, 1500, 500, "bandpass", 0, 1)
};
function faceFor(s, team, photos) {
  const p = s.players.find((x) => x.id === team.pids[0]);
  if (!p) return null;
  const key = p.id + ":" + ((photos == null ? void 0 : photos[p.id]) ? "ph" + (p.photoV || 0) : p.guest ? "g" : p.char);
  if (faces[key]) return faces[key];
  let src = null;
  if (photos == null ? void 0 : photos[p.id]) src = photos[p.id];
  else if (!p.guest && p.char) src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(faceSVG(p.char));
  if (!src) return faces[key] = { letter: (p.ownName || p.name || "?").trim().charAt(0).toUpperCase() };
  const img = new Image();
  img.src = src;
  return faces[key] = { img };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
function circRect(x, y, r, q) {
  const cx = clamp(x, q.x, q.x + q.w), cy = clamp(y, q.y, q.y + q.h);
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy < r * r;
}
function pushOut(o, r, q) {
  const cx = clamp(o.x, q.x, q.x + q.w), cy = clamp(o.y, q.y, q.y + q.h);
  let dx = o.x - cx, dy = o.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
  if (d2 < 1e-6) {
    const l = o.x - q.x, rr2 = q.x + q.w - o.x, t = o.y - q.y, b = q.y + q.h - o.y, m = Math.min(l, rr2, t, b);
    if (m === l) o.x = q.x - r;
    else if (m === rr2) o.x = q.x + q.w + r;
    else if (m === t) o.y = q.y - r;
    else o.y = q.y + q.h + r;
    return true;
  }
  const d = Math.sqrt(d2);
  o.x = cx + dx / d * r;
  o.y = cy + dy / d * r;
  return true;
}
const solids = () => [...sim.walls, ...sim.crates.filter((c) => c.hp > 0)];
function segBlocked(x0, y0, x1, y1) {
  for (const q of solids()) for (let k = 0; k <= 6; k++) {
    const x = x0 + (x1 - x0) * k / 6, y = y0 + (y1 - y0) * k / 6;
    if (x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h) return true;
  }
  return false;
}
function newSim(s, ctx, round, practice) {
  const A = practice ? ARENAS[0] : arenaFor(round, s.party.order);
  const teams = s.party.teams;
  const tanks = teams.map((tm, i) => {
    const SP = practice ? PRACTICE_SPAWNS : SPAWNS;
    const [x, y] = SP[i % SP.length];
    const ang = Math.atan2(H / 2 - y, W / 2 - x);
    return { id: tm.id, i, color: TANK_COLORS[i % TANK_COLORS.length], name: tm.name, x, y, ang, tur: ang, aimed: false, hp: LIVES, alive: true, vx: 0, vy: 0, cd: 0, kills: 0, shield: 0, rapid: 0, triple: 0, fast: 0, flash: 0, tread: 0, recoil: 0, face: faceFor(s, tm, ctx.photos), fireQ: void 0, smokeT: 0, deadAt: 0 };
  });
  sim = {
    key: s.games + ":" + (practice ? "p" : round),
    round,
    practice,
    A,
    tanks,
    walls: A.walls.map(([x, y, w, h, k]) => ({ x, y, w, h, k })),
    crates: A.crates.map(([x, y]) => ({ x, y, w: CRATE, h: CRATE, hp: 2, hit: 0 })),
    bullets: [],
    parts: [],
    rings: [],
    pups: [],
    texts: [],
    t: 0,
    phase: practice ? "fight" : "count",
    countT: 0,
    lastBeep: -1,
    shake: 0,
    endAt: null,
    result: null,
    sudden: false,
    reportedAt: 0,
    floor: null,
    out: []
  };
  sim.floor = paintStatic(sim);
}
function teamInput(tank) {
  const tm = cur.s.party.teams.find((t) => t.id === tank.id);
  let mx = 0, my = 0, aim = null, aimAt = 0;
  const now = performance.now();
  for (const pid of (tm == null ? void 0 : tm.pids) || []) {
    const I = inputs[pid];
    if (!I || !isOn(pid)) continue;
    if (now - I.at > 2600 && (I.mx || I.my || I.ax || I.ay)) continue;
    mx += I.mx;
    my += I.my;
    if ((I.ax || I.ay) && I.at > aimAt) {
      aim = Math.atan2(I.ay, I.ax);
      aimAt = I.at;
    }
  }
  const m = Math.hypot(mx, my);
  if (m > 1) {
    mx /= m;
    my /= m;
  }
  return { mx, my, aim };
}
function fire(t) {
  if (sim.phase !== "fight" || !t.alive) return;
  if (t.cd > 0) return;
  const mine = sim.bullets.filter((b) => b.owner === t.id).length;
  const maxB = t.rapid > 0 ? 7 : t.triple > 0 ? 6 : 3;
  if (mine >= maxB) {
    SND.click();
    return;
  }
  const angs = t.triple > 0 ? [-0.2, 0, 0.2] : [0];
  let shot = false;
  for (const da of angs) {
    const a = t.tur + da, mx = t.x + Math.cos(a) * (R + 14), my = t.y + Math.sin(a) * (R + 14);
    if (mx < BR || my < BR || mx > W - BR || my > H - BR || segBlocked(t.x, t.y, mx, my)) {
      spark(mx, my, 4, "#ffe066");
      continue;
    }
    sim.bullets.push({ x: mx, y: my, vx: Math.cos(a) * BSPEED, vy: Math.sin(a) * BSPEED, owner: t.id, color: t.color, b: 0, life: 6, trail: [] });
    shot = true;
  }
  t.cd = t.rapid > 0 ? 0.13 : 0.3;
  if (!shot) {
    SND.click();
    return;
  }
  t.recoil = 1;
  t.vx -= Math.cos(t.tur) * 60;
  t.vy -= Math.sin(t.tur) * 60;
  for (let i = 0; i < 6; i++) sim.parts.push({ x: t.x + Math.cos(t.tur) * (R + 16), y: t.y + Math.sin(t.tur) * (R + 16), vx: Math.cos(t.tur + (Math.random() - 0.5)) * (80 + Math.random() * 120), vy: Math.sin(t.tur + (Math.random() - 0.5)) * (80 + Math.random() * 120), life: 0.25, max: 0.25, size: 5 + Math.random() * 5, color: "#ffd8a8", kind: "fire" });
  SND.shot();
}
function spark(x, y, n = 8, color = "#fff3bf") {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 220;
    sim.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3, max: 0.3, size: 2 + Math.random() * 3, color, kind: "spark" });
  }
}
function explode(x, y, color, big = true) {
  const n = big ? 46 : 18;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * (big ? 380 : 200);
    sim.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.6, max: 1.1, size: 6 + Math.random() * (big ? 16 : 8), color: ["#ffe066", "#ff922b", "#fa5252", "#fff"][i % 4], kind: "fire" });
  }
  for (let i = 0; i < (big ? 16 : 6); i++) {
    const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 120;
    sim.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2 + Math.random(), max: 2.2, size: 14 + Math.random() * 18, color: "#495057", kind: "smoke" });
  }
  if (big) for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    sim.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.9, max: 0.9, size: 6 + Math.random() * 6, color, kind: "debris", rot: Math.random() * 6 });
  }
  sim.rings.push({ x, y, r: 10, life: 0.5, max: 0.5, big });
  sim.shake = Math.max(sim.shake, big ? 16 : 6);
}
function floatText(x, y, text, color = "#fff") {
  sim.texts.push({ x, y, text, color, life: 1.6, max: 1.6 });
}
function hitTank(t, b) {
  const by = sim.tanks.find((x) => x.id === b.owner);
  t.flash = 0.18;
  t.vx += b.vx * 0.25;
  t.vy += b.vy * 0.25;
  spark(b.x, b.y, 12, "#fff");
  if (sim.practice || sim.phase !== "fight") {
    SND.poof();
    floatText(t.x, t.y - 50, "¡Toque!", "#ffe066");
    return;
  }
  if (t.shield > 0) {
    t.shield = 0;
    SND.shield();
    sim.rings.push({ x: t.x, y: t.y, r: R + 6, life: 0.4, max: 0.4 });
    floatText(t.x, t.y - 50, "🛡️ ¡Bloqueado!", "#74c0fc");
    return;
  }
  t.hp = sim.sudden ? 0 : t.hp - 1;
  SND.hit();
  sim.shake = Math.max(sim.shake, 5);
  if (t.hp > 0) return;
  t.alive = false;
  t.deadAt = sim.t;
  sim.out.push(t.id);
  if (by && by.id !== t.id) {
    by.kills++;
    floatText(by.x, by.y - 56, "💥 +1", "#ffe066");
  } else floatText(t.x, t.y - 60, "¡Autogol! 🙈", "#ffa8a8");
  explode(t.x, t.y, t.color, true);
  SND.boom();
  const now = performance.now();
  if (now - lastNarr > 9e3 && sim.tanks.filter((x) => x.alive).length > 1) {
    lastNarr = now;
    cur.ctx.say(Math.random() < 0.6 ? SAY[9] : SAY[15]);
  }
}
function breakCrate(c) {
  c.hp = 0;
  SND.crate();
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 220;
    sim.parts.push({ x: c.x + CRATE / 2, y: c.y + CRATE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, max: 0.8, size: 5 + Math.random() * 8, color: ["#c08a4a", "#8d5a2b", "#e0b478"][i % 3], kind: "debris", rot: Math.random() * 6 });
  }
  if (Math.random() < 0.5) sim.pups.push({ x: c.x + CRATE / 2, y: c.y + CRATE / 2, kind: PUP_KEYS[Math.floor(Math.random() * PUP_KEYS.length)], life: 14, born: sim.t });
}
function step(dt) {
  const S = sim;
  if (S.phase === "count") {
    S.countT += dt;
    const left = Math.ceil(COUNT_MS / 1e3 - S.countT);
    if (left !== S.lastBeep && left >= 0) {
      S.lastBeep = left;
      if (left > 0 && left <= 3) SND.beep(false);
    }
    if (S.countT >= COUNT_MS / 1e3) {
      S.phase = "fight";
      SND.beep(true);
    }
  }
  const fighting = S.phase === "fight";
  if (fighting && !S.practice) S.t += dt;
  if (fighting && !S.practice && !S.sudden && S.t * 1e3 >= SUDDEN_MS) {
    S.sudden = true;
    for (const t of S.tanks) if (t.alive) {
      t.hp = 1;
      t.shield = 0;
    }
    cur.ctx.say(SAY[6]);
    SND.beep(true);
  }
  for (const t of S.tanks) {
    t.flash = Math.max(0, t.flash - dt);
    t.recoil = Math.max(0, t.recoil - dt * 6);
    t.cd -= dt;
    for (const k2 of ["rapid", "triple", "fast", "shield"]) if (t[k2] > 0) t[k2] = Math.max(0, t[k2] - dt);
    if (!t.alive) {
      t.smokeT -= dt;
      if (t.smokeT <= 0) {
        t.smokeT = 0.18;
        S.parts.push({ x: t.x + (Math.random() - 0.5) * 20, y: t.y, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 1.4, max: 1.4, size: 10 + Math.random() * 10, color: "#343a40", kind: "smoke" });
      }
      continue;
    }
    const inp = teamInput(t);
    const sp = S.phase === "fight" ? SPEED * (t.fast > 0 ? 1.45 : 1) : 0;
    const k = Math.min(1, dt * 9);
    t.vx += (inp.mx * sp - t.vx) * k;
    t.vy += (inp.my * sp - t.vy) * k;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    for (const q of solids()) pushOut(t, R, q);
    t.x = clamp(t.x, R, W - R);
    t.y = clamp(t.y, R, H - R);
    const v = Math.hypot(t.vx, t.vy);
    if (v > 18 && Math.hypot(inp.mx, inp.my) > 0.15) {
      let target = Math.atan2(t.vy, t.vx);
      if (Math.abs(angDiff(t.ang, target)) > Math.PI * 0.6) target += Math.PI;
      t.ang += clamp(angDiff(t.ang, target), -9 * dt, 9 * dt);
      if (!t.aimed) t.tur = t.ang;
    }
    t.tread += v * dt;
    if (inp.aim !== null) {
      t.aimed = true;
      t.tur += clamp(angDiff(t.tur, inp.aim), -18 * dt, 18 * dt);
    }
    if (t.fireQ !== void 0) {
      if (typeof t.fireQ === "number") {
        t.tur = t.fireQ;
        t.aimed = true;
      }
      t.fireQ = void 0;
      fire(t);
    }
    for (const p of S.pups) if (p.life > 0 && Math.hypot(p.x - t.x, p.y - t.y) < R + 20) {
      p.life = 0;
      const P = PUPS[p.kind];
      if (p.kind === "heart") t.hp = S.sudden ? 1 : Math.min(LIVES + 1, t.hp + 1);
      else t[p.kind] = P.dur;
      floatText(t.x, t.y - 56, P.e + " " + P.t, P.c);
      SND.pup();
    }
  }
  const al = S.tanks.filter((t) => t.alive);
  for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) {
    const a = al[i], b = al[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < R * 2) {
      const o = (R * 2 - d) / 2;
      a.x -= dx / d * o;
      a.y -= dy / d * o;
      b.x += dx / d * o;
      b.y += dy / d * o;
    }
  }
  for (const b of S.bullets) {
    b.life -= dt;
    const n = Math.max(1, Math.ceil(BSPEED * dt / 5)), h = dt / n;
    for (let s = 0; s < n && b.life > 0; s++) {
      const px = b.x, py = b.y;
      b.x += b.vx * h;
      b.y += b.vy * h;
      let bounced = false;
      if (b.x < BR) {
        b.x = BR;
        b.vx = Math.abs(b.vx);
        bounced = true;
      } else if (b.x > W - BR) {
        b.x = W - BR;
        b.vx = -Math.abs(b.vx);
        bounced = true;
      }
      if (b.y < BR) {
        b.y = BR;
        b.vy = Math.abs(b.vy);
        bounced = true;
      } else if (b.y > H - BR) {
        b.y = H - BR;
        b.vy = -Math.abs(b.vy);
        bounced = true;
      }
      for (const q of S.walls) if (circRect(b.x, b.y, BR, q)) {
        const inX = px > q.x - BR && px < q.x + q.w + BR, inY = py > q.y - BR && py < q.y + q.h + BR;
        if (!inX || inX && inY) {
          b.vx = -b.vx;
          b.x = px;
        }
        if (!inY || inX && inY) {
          b.vy = -b.vy;
          b.y = py;
        }
        bounced = true;
        break;
      }
      if (bounced) {
        b.b++;
        if (b.b > BOUNCES) {
          b.life = 0;
          spark(b.x, b.y, 6, "#ced4da");
          SND.poof();
          break;
        }
        SND.bounce();
        spark(b.x, b.y, 4, "#fff3bf");
      }
      for (const c of S.crates) if (c.hp > 0 && circRect(b.x, b.y, BR, c)) {
        b.life = 0;
        c.hit = 0.15;
        spark(b.x, b.y, 8, "#e0b478");
        c.hp--;
        if (c.hp <= 0) breakCrate(c);
        else SND.crack();
        break;
      }
      if (b.life <= 0) break;
      for (const t of S.tanks) if (t.alive && (t.id !== b.owner || b.b > 0) && Math.hypot(t.x - b.x, t.y - b.y) < R + BR) {
        b.life = 0;
        hitTank(t, b);
        break;
      }
    }
    b.trail.push(b.x, b.y);
    if (b.trail.length > 14) b.trail.splice(0, 2);
  }
  for (let i = 0; i < S.bullets.length; i++) for (let j = i + 1; j < S.bullets.length; j++) {
    const a = S.bullets[i], c = S.bullets[j];
    if (a.life > 0 && c.life > 0 && Math.hypot(a.x - c.x, a.y - c.y) < BR * 2 + 2) {
      a.life = c.life = 0;
      spark((a.x + c.x) / 2, (a.y + c.y) / 2, 10, "#fff");
      SND.poof();
    }
  }
  S.bullets = S.bullets.filter((b) => b.life > 0);
  for (const p of S.pups) p.life -= dt;
  S.pups = S.pups.filter((p) => p.life > 0);
  for (const c of S.crates) c.hit = Math.max(0, c.hit - dt);
  for (const p of S.parts) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const f = p.kind === "smoke" ? 0.97 : 0.92;
    p.vx *= f;
    p.vy *= f;
    if (p.rot !== void 0) p.rot += dt * 8;
  }
  S.parts = S.parts.filter((p) => p.life > 0);
  if (S.parts.length > 600) S.parts.splice(0, S.parts.length - 600);
  for (const r of S.rings) {
    r.life -= dt;
    r.r += dt * (r.big ? 420 : 160);
  }
  S.rings = S.rings.filter((r) => r.life > 0);
  for (const x of S.texts) {
    x.life -= dt;
    x.y -= dt * 30;
  }
  S.texts = S.texts.filter((x) => x.life > 0);
  S.shake = Math.max(0, S.shake - dt * 40);
  if (fighting && !S.practice && !S.result) {
    const alive = S.tanks.filter((t) => t.alive);
    if (alive.length <= 1 && S.endAt === null) S.endAt = S.t + 1.3;
    if (S.endAt !== null && S.t >= S.endAt || S.t * 1e3 >= ROUND_MS) finishRound();
  }
}
function finishRound() {
  const S = sim;
  const alive = S.tanks.filter((t) => t.alive);
  let w = null;
  if (alive.length === 1) w = alive[0].id;
  else if (alive.length > 1) {
    const best = [...alive].sort((a, b) => b.hp - a.hp || b.kills - a.kills);
    if (best[0].hp > best[1].hp || best[0].kills > best[1].kills) w = best[0].id;
  }
  S.phase = "end";
  S.result = { w, k: Object.fromEntries(S.tanks.map((t) => [t.id, t.kills])) };
  if (w) {
    const t = S.tanks.find((x) => x.id === w);
    floatText(t.x, t.y - 70, "🏆 ¡Ronda ganada!", "#ffe066");
    SND.pup();
  }
  report();
}
function report() {
  const S = sim;
  if (!(S == null ? void 0 : S.result) || !cur) return;
  const G = cur.s.party;
  if (G.stage !== "play" || G.round !== S.round) return;
  if (performance.now() - S.reportedAt < 2500) return;
  S.reportedAt = performance.now();
  cur.ctx.act("round", { r: S.round, w: S.result.w, k: S.result.k });
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}
function rng(seed) {
  let s = seed;
  return () => {
    s = s * 16807 % 2147483647;
    return s / 2147483647;
  };
}
function paintFloor(g, A) {
  const rnd = rng(A.id.length * 999 + 7);
  if (A.floor === "parquet") {
    g.fillStyle = "#a9733f";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 34) {
      let x = -rnd() * 200;
      while (x < W) {
        const l = 140 + rnd() * 200;
        g.fillStyle = `hsl(${28 + rnd() * 6}, ${45 + rnd() * 10}%, ${36 + rnd() * 10}%)`;
        g.fillRect(x + 1, y + 1, l - 2, 32);
        g.fillStyle = "#0000001c";
        for (let k = 0; k < 3; k++) g.fillRect(x + 8, y + 8 + k * 8 + rnd() * 3, l - 20, 1);
        x += l;
      }
    }
    g.fillStyle = "#8f2d2d";
    rr(g, 560, 360, 480, 280, 22);
    g.fill();
    g.strokeStyle = "#e9c46a";
    g.lineWidth = 6;
    rr(g, 578, 378, 444, 244, 14);
    g.stroke();
    g.strokeStyle = "#e9c46a88";
    g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(800, 500, 60 + i * 34, 30 + i * 20, 0, 0, Math.PI * 2);
      g.stroke();
    }
  } else if (A.floor === "tierra") {
    g.fillStyle = "#c8a466";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() < 0.5 ? "#b38d50" : "#d8b97c";
      g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    g.strokeStyle = "#a57f4433";
    g.lineWidth = 10;
    for (let y = 120; y < H; y += 125) {
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= W; x += 80) g.lineTo(x, y + Math.sin(x / 140) * 8);
      g.stroke();
    }
    for (let i = 0; i < 110; i++) {
      const x = rnd() * W, y = rnd() * H;
      g.strokeStyle = ["#7c8b3c", "#93a34a", "#6b7a33"][i % 3];
      g.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (k - 2) * 4, y - 8 - rnd() * 8);
        g.stroke();
      }
    }
  } else if (A.floor === "baldosa") {
    for (let y = 0; y < H; y += 50) for (let x = 0; x < W; x += 50) {
      g.fillStyle = (x + y) / 50 % 2 ? "#e9eef5" : "#5b86b8";
      g.fillRect(x, y, 50, 50);
    }
    g.fillStyle = "#ffffff22";
    for (let y = 0; y < H; y += 50) g.fillRect(0, y, W, 2);
    for (let x = 0; x < W; x += 50) g.fillRect(x, 0, 2, H);
    g.fillStyle = "#b5482f";
    rr(g, 600, 360, 400, 280, 30);
    g.fill();
    g.strokeStyle = "#f2d27a";
    g.lineWidth = 5;
    rr(g, 615, 375, 370, 250, 22);
    g.stroke();
  } else if (A.floor === "terrazo") {
    for (let y = 0; y < H; y += 80) for (let x = y / 80 % 2 ? -40 : 0; x < W; x += 80) {
      g.fillStyle = `hsl(${14 + rnd() * 6}, ${48 + rnd() * 10}%, ${50 + rnd() * 8}%)`;
      g.fillRect(x + 2, y + 2, 76, 76);
    }
    g.fillStyle = "#fff3bf18";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(700, 0);
    g.lineTo(300, H);
    g.lineTo(0, H);
    g.fill();
    g.strokeStyle = "#3d3d3d";
    g.lineWidth = 6;
    for (let x = 20; x < W; x += 34) {
      g.beginPath();
      g.moveTo(x, H - 14);
      g.lineTo(x, H - 2);
      g.stroke();
    }
    g.fillStyle = "#2b2b2b";
    g.fillRect(0, H - 16, W, 5);
  } else if (A.floor === "nieve") {
    g.fillStyle = "#eef3f8";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rnd() < 0.5 ? "#dde6ef" : "#ffffff";
      g.beginPath();
      g.arc(rnd() * W, rnd() * H, 2 + rnd() * 6, 0, 7);
      g.fill();
    }
    g.strokeStyle = "#c8d4e0";
    g.lineWidth = 5;
    for (let i = 0; i < 14; i++) {
      const x = rnd() * W, y = rnd() * H;
      g.beginPath();
      g.arc(x, y, 30 + rnd() * 60, rnd() * 3, rnd() * 3 + 1.5);
      g.stroke();
    }
    for (let x = 30; x < W; x += 60) {
      g.fillStyle = ["#fa5252", "#fcc419", "#51cf66", "#339af0"][(x / 60 | 0) % 4];
      g.beginPath();
      g.arc(x, 18 + Math.sin(x / 40) * 6, 6, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(x + 30, H - 18 + Math.sin(x / 40) * 6, 6, 0, 7);
      g.fill();
    }
  } else if (A.floor === "empedrado") {
    g.fillStyle = "#8a7a63";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 28) for (let x = y / 28 % 2 ? -14 : 0; x < W; x += 28) {
      g.fillStyle = `hsl(${30 + rnd() * 10}, ${14 + rnd() * 10}%, ${42 + rnd() * 16}%)`;
      g.beginPath();
      g.ellipse(x + 14, y + 14, 12, 11, rnd(), 0, 7);
      g.fill();
    }
    g.fillStyle = "#5c7a3a55";
    for (let i = 0; i < 60; i++) {
      g.beginPath();
      g.arc(rnd() * W, rnd() * H, 6 + rnd() * 10, 0, 7);
      g.fill();
    }
  } else if (A.floor === "pasillo") {
    g.fillStyle = "#b07b45";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 30) {
      let x = -rnd() * 150;
      while (x < W) {
        const l = 120 + rnd() * 160;
        g.fillStyle = `hsl(${30 + rnd() * 6}, 45%, ${40 + rnd() * 9}%)`;
        g.fillRect(x + 1, y + 1, l - 2, 28);
        x += l;
      }
    }
    for (let y = 340; y < 660; y += 64) for (let x = 0; x < W; x += 64) {
      g.fillStyle = (x + y) / 64 % 2 ? "#d8cdb8" : "#c9bba0";
      g.fillRect(x, y, 64, 64);
    }
    g.fillStyle = "#2f6f8f";
    rr(g, 180, 430, 1240, 140, 16);
    g.fill();
    g.strokeStyle = "#f1e3c6";
    g.lineWidth = 4;
    rr(g, 192, 442, 1216, 116, 12);
    g.stroke();
    for (const [y0, dir] of [[300, -1], [660, 1]]) {
      g.fillStyle = "#c9bba0";
      g.fillRect(720, y0, 160, 40);
      g.strokeStyle = "#8b5a2b88";
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.arc(720, dir < 0 ? y0 : y0 + 40, 150, dir < 0 ? -Math.PI / 2 : 0, dir < 0 ? 0 : Math.PI / 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#8b5a2b";
      g.save();
      g.translate(720, dir < 0 ? y0 : y0 + 40);
      g.rotate(dir < 0 ? -Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25);
      g.fillRect(0, -6, 150, 12);
      g.restore();
    }
  } else {
    g.fillStyle = "#d9c39a";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 100) for (let x = 0; x < W; x += 100) {
      g.fillStyle = `hsl(${38 + rnd() * 6}, ${38 + rnd() * 10}%, ${70 + rnd() * 8}%)`;
      g.fillRect(x + 2, y + 2, 96, 96);
    }
    g.strokeStyle = "#b89c6a";
    g.lineWidth = 8;
    g.beginPath();
    g.arc(800, 500, 230, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(800, 500, 300, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      g.beginPath();
      g.moveTo(800 + Math.cos(a) * 230, 500 + Math.sin(a) * 230);
      g.lineTo(800 + Math.cos(a) * 300, 500 + Math.sin(a) * 300);
      g.stroke();
    }
  }
}
function paintWall(g, q) {
  const { x, y, w, h, k } = q;
  g.save();
  g.shadowColor = "#0008";
  g.shadowBlur = 14;
  g.shadowOffsetX = 5;
  g.shadowOffsetY = 7;
  if (k === "sofa") {
    g.fillStyle = "#5f4b8b";
    rr(g, x, y, w, h, 18);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#7d67ad";
    for (let i = 0; i < 3; i++) {
      rr(g, x + 26 + i * (w - 52) / 3 + 4, y + 18, (w - 52) / 3 - 8, h - 26, 12);
      g.fill();
    }
    g.fillStyle = "#4b3a72";
    rr(g, x, y, w, 16, 10);
    g.fill();
    rr(g, x, y, 24, h, 10);
    g.fill();
    rr(g, x + w - 24, y, 24, h, 10);
    g.fill();
  } else if (k === "mesa") {
    g.fillStyle = "#7a4a24";
    rr(g, x, y, w, h, 10);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "#9c6435";
    g.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(x + 8, y + i * h / 4);
      g.lineTo(x + w - 8, y + i * h / 4);
      g.stroke();
    }
    g.fillStyle = "#2f9e44";
    g.beginPath();
    g.arc(x + 60, y + h / 2, 22, 0, 7);
    g.fill();
    g.fillStyle = "#51cf66";
    g.beginPath();
    g.arc(x + 54, y + h / 2 - 6, 8, 0, 7);
    g.fill();
    g.fillStyle = "#f8f9fa";
    g.beginPath();
    g.arc(x + w - 60, y + h / 2, 24, 0, 7);
    g.fill();
    g.fillStyle = "#5c940d";
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(x + w - 60 + Math.cos(i) * 11, y + h / 2 + Math.sin(i * 2) * 9, 6, 4, i, 0, 7);
      g.fill();
    }
  } else if (k === "mueble") {
    g.fillStyle = "#4a3020";
    rr(g, x, y, w, h, 8);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#111";
    rr(g, x + 90, y + 10, w - 180, 22, 4);
    g.fill();
    g.fillStyle = "#4dabf7aa";
    g.fillRect(x + 96, y + 14, w - 192, 3);
    g.fillStyle = "#6b4a33";
    for (let i = 0; i < 4; i++) g.fillRect(x + 12 + i * (w - 24) / 4, y + 38, (w - 24) / 4 - 8, 14);
  } else if (k === "estante") {
    g.fillStyle = "#6b4226";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    const cols = ["#e03131", "#1971c2", "#f08c00", "#2b8a3e", "#862e9c", "#f8f9fa"];
    for (let yy = y + 6, i = 0; yy < y + h - 10; i++) {
      const hh = 10 + i * 7 % 12;
      g.fillStyle = cols[i % cols.length];
      g.fillRect(x + 6, yy, w - 12, hh - 2);
      yy += hh;
    }
  } else if (k === "maceta") {
    g.fillStyle = "#c2552d";
    g.beginPath();
    g.arc(x + w / 2, y + h / 2, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      g.fillStyle = i % 2 ? "#2b8a3e" : "#40c057";
      g.beginPath();
      g.ellipse(x + w / 2 + Math.cos(a) * 14, y + h / 2 + Math.sin(a) * 14, 16, 7, a, 0, 7);
      g.fill();
    }
  } else if (k === "olivo") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#5c4630";
    g.beginPath();
    g.arc(cx, cy, 14, 0, 7);
    g.fill();
    g.shadowColor = "#0006";
    g.shadowBlur = 18;
    const cs = [[0, 0, 36], [-20, -14, 22], [18, -16, 22], [-18, 16, 22], [20, 16, 22]];
    for (const [dx, dy, r] of cs) {
      g.fillStyle = "#6f8f3a";
      g.beginPath();
      g.arc(cx + dx, cy + dy, r, 0, 7);
      g.fill();
    }
    g.shadowColor = "transparent";
    for (const [dx, dy, r] of cs) {
      g.fillStyle = "#8fae52";
      g.beginPath();
      g.arc(cx + dx - 4, cy + dy - 4, r * 0.55, 0, 7);
      g.fill();
    }
    g.fillStyle = "#343d1c";
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.ellipse(cx + Math.cos(i * 2.4) * 22, cy + Math.sin(i * 2.4) * 20, 3.5, 2.5, i, 0, 7);
      g.fill();
    }
  } else if (k === "piedra") {
    g.fillStyle = "#868e96";
    rr(g, x, y, w, h, 10);
    g.fill();
    g.shadowColor = "transparent";
    for (let i = 0; i < 6; i++) {
      g.fillStyle = ["#adb5bd", "#ced4da", "#9aa1a8"][i % 3];
      g.beginPath();
      g.ellipse(x + 12 + i * (w - 24) / 5, y + h / 2 + (i % 2 ? 4 : -4), 14, 12, i, 0, 7);
      g.fill();
    }
  } else if (k === "fuente") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#b5a07a";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      g.lineTo(cx + Math.cos(a) * w * 0.54, cy + Math.sin(a) * h * 0.54);
    }
    g.closePath();
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#3b8fd1";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + i * Math.PI / 4;
      g.lineTo(cx + Math.cos(a) * w * 0.44, cy + Math.sin(a) * h * 0.44);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = "#a5d8ff88";
    g.lineWidth = 3;
    for (let r = 14; r < 60; r += 14) {
      g.beginPath();
      g.arc(cx, cy, r, 0, 7);
      g.stroke();
    }
    g.fillStyle = "#cfbf98";
    g.beginPath();
    g.arc(cx, cy, 16, 0, 7);
    g.fill();
  } else if (k === "columna") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#c9b48a";
    g.beginPath();
    g.arc(cx, cy, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "#a8946b";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, w / 2 - 7, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, w / 2 - 15, 0, 7);
    g.stroke();
  } else if (k === "banco") {
    g.fillStyle = "#9c7a4a";
    rr(g, x, y, w, h, 8);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#b8935c";
    for (let i = 0; i < 3; i++) g.fillRect(x + 6, y + 5 + i * 11, w - 12, 8);
  } else if (k === "encimera" || k === "alacena") {
    g.fillStyle = k === "encimera" ? "#e9ecef" : "#8b5a2b";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    if (k === "encimera") {
      g.fillStyle = "#adb5bd";
      rr(g, x + 30, y + 14, 90, h - 28, 8);
      g.fill();
      g.fillStyle = "#74c0fc";
      rr(g, x + 38, y + 20, 74, h - 40, 6);
      g.fill();
      g.fillStyle = "#e8590c";
      g.beginPath();
      g.arc(x + w - 70, y + h / 2, 16, 0, 7);
      g.fill();
      g.fillStyle = "#ffe066";
      g.beginPath();
      g.arc(x + w - 120, y + h / 2, 12, 0, 7);
      g.fill();
    } else {
      g.strokeStyle = "#5e3b1a";
      g.lineWidth = 3;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(x + i * w / 4, y + 6);
        g.lineTo(x + i * w / 4, y + h - 6);
        g.stroke();
      }
      g.fillStyle = "#f1c27d";
      for (let i = 0; i < 4; i++) g.fillRect(x + i * w / 4 + w / 8 - 8, y + h / 2 - 3, 16, 6);
    }
  } else if (k === "fogones") {
    g.fillStyle = "#343a40";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    for (let i = 0; i < 4; i++) {
      const cx = x + 30 + i * (w - 60) / 3, cy = y + h / 2;
      g.strokeStyle = "#868e96";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, 17, 0, 7);
      g.stroke();
      if (i === 1) {
        g.fillStyle = "#495057";
        g.beginPath();
        g.arc(cx, cy, 15, 0, 7);
        g.fill();
        g.fillRect(cx + 12, cy - 3, 26, 6);
        g.fillStyle = "#ffd43b";
        g.beginPath();
        g.ellipse(cx - 3, cy, 6, 4, 0, 0, 7);
        g.fill();
      }
      if (i === 2) {
        g.fillStyle = "#ff6b6b88";
        g.beginPath();
        g.arc(cx, cy, 10, 0, 7);
        g.fill();
      }
    }
  } else if (k === "nevera") {
    g.fillStyle = "#f8f9fa";
    rr(g, x, y, w, h, 10);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#ced4da";
    g.fillRect(x + 6, y + h * 0.38, w - 12, 3);
    g.fillRect(x + w - 16, y + 10, 5, 26);
    g.fillRect(x + w - 16, y + h * 0.45, 5, 30);
    g.fillStyle = "#ff6b6b";
    g.beginPath();
    g.arc(x + 22, y + 22, 7, 0, 7);
    g.fill();
    g.fillStyle = "#ffd43b";
    g.fillRect(x + 16, y + 60, 16, 12);
  } else if (k === "mesaCocina") {
    g.fillStyle = "#9c6b3c";
    rr(g, x, y, w, h, 16);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#f8f9fa";
    rr(g, x + 20, y + 20, w - 40, h - 40, 12);
    g.fill();
    g.fillStyle = "#e03131";
    for (let yy = y + 20; yy < y + h - 20; yy += 20) for (let xx = x + 20 + (yy - y) / 20 % 2 * 20; xx < x + w - 20; xx += 40) g.fillRect(xx, yy, 20, 20);
    g.fillStyle = "#f1c27d";
    g.beginPath();
    g.ellipse(x + w / 2, y + h / 2, 50, 26, 0, 0, 7);
    g.fill();
    g.fillStyle = "#e9b66b";
    g.beginPath();
    g.ellipse(x + w / 2, y + h / 2, 38, 18, 0, 0, 7);
    g.fill();
  } else if (k === "silla") {
    g.fillStyle = "#7a4a24";
    rr(g, x, y, w, h, 8);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#a0683a";
    rr(g, x + 6, y + 6, w - 12, h - 12, 6);
    g.fill();
  } else if (k === "jardinera") {
    g.fillStyle = "#9c4a2a";
    rr(g, x, y, w, h, 8);
    g.fill();
    g.shadowColor = "transparent";
    for (let yy = y + 16; yy < y + h; yy += 30) {
      g.fillStyle = "#2f9e44";
      g.beginPath();
      g.arc(x + w / 2, yy, 15, 0, 7);
      g.fill();
      g.fillStyle = ["#f03e3e", "#e64980", "#fab005"][(yy / 30 | 0) % 3];
      g.beginPath();
      g.arc(x + w / 2 + 4, yy - 4, 7, 0, 7);
      g.fill();
    }
  } else if (k === "tendedero") {
    g.fillStyle = "#adb5bd";
    rr(g, x, y + h / 2 - 3, w, 6, 3);
    g.fill();
    g.shadowColor = "transparent";
    const cols = ["#4dabf7", "#ff8787", "#ffd43b", "#f8f9fa", "#69db7c", "#da77f2"];
    for (let i = 0; i < 7; i++) {
      g.fillStyle = cols[i % cols.length];
      const xx = x + 20 + i * (w - 40) / 7;
      rr(g, xx, y - 6, 44, h + 12, 6);
      g.fill();
      g.fillStyle = "#0002";
      g.fillRect(xx + 18, y - 6, 8, h + 12);
    }
  } else if (k === "mesita") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#495057";
    g.beginPath();
    g.arc(cx, cy, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#e9ecef";
    g.beginPath();
    g.arc(cx, cy, w / 2 - 8, 0, 7);
    g.fill();
    g.fillStyle = "#212529";
    g.beginPath();
    g.arc(cx - 14, cy - 10, 10, 0, 7);
    g.fill();
    g.fillStyle = "#8d5a2b";
    g.beginPath();
    g.arc(cx - 14, cy - 10, 7, 0, 7);
    g.fill();
    g.fillStyle = "#2f9e44";
    g.beginPath();
    g.arc(cx + 16, cy + 12, 12, 0, 7);
    g.fill();
  } else if (k === "barandilla") {
    g.fillStyle = "#212529";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#495057";
    for (let yy = y + 8; yy < y + h - 4; yy += 14) g.fillRect(x + 6, yy, w - 12, 5);
  } else if (k === "arbol") {
    const cx = x + w / 2, cy = y + h / 2;
    for (const [r, c] of [[62, "#1b5e20"], [48, "#2e7d32"], [32, "#388e3c"], [16, "#43a047"]]) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, rr2 = i % 2 ? r * 0.8 : r;
        g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2);
      }
      g.closePath();
      g.fill();
      g.shadowColor = "transparent";
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, d = 18 + i * 13 % 38;
      g.fillStyle = ["#fa5252", "#fcc419", "#339af0", "#f8f9fa"][i % 4];
      g.beginPath();
      g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5, 0, 7);
      g.fill();
    }
    g.fillStyle = "#ffd43b";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 6 : 14;
      g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2);
    }
    g.closePath();
    g.fill();
  } else if (k === "belen") {
    g.fillStyle = "#8d6e63";
    rr(g, x, y, w, h, 8);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#6d4c41";
    g.beginPath();
    g.moveTo(x + w / 2 - 60, y + h - 6);
    g.lineTo(x + w / 2, y + 6);
    g.lineTo(x + w / 2 + 60, y + h - 6);
    g.fill();
    g.fillStyle = "#ffe8a3";
    g.beginPath();
    g.ellipse(x + w / 2, y + h - 18, 14, 9, 0, 0, 7);
    g.fill();
    for (const [dx, c] of [[-100, "#1971c2"], [-70, "#c92a2a"], [80, "#f08c00"], [110, "#5f3dc4"]]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + w / 2 + dx, y + h / 2, 12, 0, 7);
      g.fill();
      g.fillStyle = "#ffd8a8";
      g.beginPath();
      g.arc(x + w / 2 + dx, y + h / 2 - 4, 6, 0, 7);
      g.fill();
    }
    g.fillStyle = "#ffd43b";
    g.beginPath();
    g.arc(x + w / 2, y - 2, 7, 0, 7);
    g.fill();
  } else if (k === "munyeco") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(cx, cy, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    g.beginPath();
    g.arc(cx, cy, 18, 0, 7);
    g.fillStyle = "#f1f3f5";
    g.fill();
    g.fillStyle = "#e8590c";
    g.beginPath();
    g.moveTo(cx, cy - 3);
    g.lineTo(cx + 16, cy);
    g.lineTo(cx, cy + 3);
    g.fill();
    g.fillStyle = "#212529";
    g.beginPath();
    g.arc(cx - 6, cy - 6, 2.5, 0, 7);
    g.arc(cx - 6, cy + 6, 2.5, 0, 7);
    g.fill();
    g.strokeStyle = "#c92a2a";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, 24, 2, 4);
    g.stroke();
  } else if (k === "farola") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#212529";
    g.beginPath();
    g.arc(cx, cy, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "#ffd43b";
    g.shadowBlur = 30;
    g.shadowOffsetX = 0;
    g.shadowOffsetY = 0;
    g.fillStyle = "#ffe066";
    g.beginPath();
    g.arc(cx, cy, 10, 0, 7);
    g.fill();
  } else if (k === "muralla" || k === "torre") {
    g.fillStyle = "#9a8358";
    rr(g, x, y, w, h, k === "torre" ? 14 : 4);
    g.fill();
    g.shadowColor = "transparent";
    const bw = 22, bh = 14;
    g.strokeStyle = "#6e5b3a";
    g.lineWidth = 2;
    for (let yy = y; yy < y + h; yy += bh) for (let xx = x + ((yy - y) / bh % 2 ? -bw / 2 : 0); xx < x + w; xx += bw) g.strokeRect(Math.max(x, xx), yy, Math.min(bw, x + w - Math.max(x, xx)), Math.min(bh, y + h - yy));
    if (k === "torre") {
      g.fillStyle = "#7a6643";
      for (let i = 0; i < 4; i++) {
        g.fillRect(x + 6 + i * (w - 12) / 4, y + 2, (w - 12) / 8, 12);
        g.fillRect(x + 6 + i * (w - 12) / 4, y + h - 14, (w - 12) / 8, 12);
      }
      g.fillStyle = "#c92a2a";
      g.beginPath();
      g.moveTo(x + w / 2, y + h / 2 - 22);
      g.lineTo(x + w / 2 + 26, y + h / 2 - 12);
      g.lineTo(x + w / 2, y + h / 2 - 2);
      g.fill();
      g.fillStyle = "#343a40";
      g.fillRect(x + w / 2 - 2, y + h / 2 - 24, 4, 34);
    }
  } else if (k === "tabique") {
    g.fillStyle = "#f1e3c6";
    rr(g, x, y, w, h, 4);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#d8c7a4";
    g.fillRect(x, y + h - 6, w, 6);
  } else if (k === "cama") {
    g.fillStyle = "#6b4226";
    rr(g, x, y, w, h, 10);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#74c0fc";
    rr(g, x + 8, y + 8, w - 16, h - 16, 8);
    g.fill();
    g.fillStyle = "#4dabf7";
    rr(g, x + 8, y + h * 0.4, w - 16, h * 0.6 - 8, 8);
    g.fill();
    g.fillStyle = "#f8f9fa";
    rr(g, x + 18, y + 14, w / 2 - 26, 30, 10);
    g.fill();
    rr(g, x + w / 2 + 8, y + 14, w / 2 - 26, 30, 10);
    g.fill();
  } else if (k === "armario") {
    g.fillStyle = "#5c3d22";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "#3e2914";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + w / 2, y + 4);
    g.lineTo(x + w / 2, y + h - 4);
    g.stroke();
    g.fillStyle = "#d4a373";
    g.fillRect(x + w / 2 - 10, y + h / 2 - 8, 4, 16);
    g.fillRect(x + w / 2 + 6, y + h / 2 - 8, 4, 16);
  } else if (k === "zapatero") {
    g.fillStyle = "#a0683a";
    rr(g, x, y, w, h, 6);
    g.fill();
    g.shadowColor = "transparent";
    for (let i = 0; i < 3; i++) {
      g.fillStyle = ["#212529", "#c92a2a", "#1971c2"][i];
      g.beginPath();
      g.ellipse(x + 16 + i * 24, y + h / 2, 8, 16, 0, 0, 7);
      g.fill();
    }
  } else if (k === "perchero") {
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = "#5c3d22";
    g.beginPath();
    g.arc(cx, cy, w / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ["#e03131", "#f2c12e", "#2f9e44", "#1c7ed6"][i];
      const a = i * Math.PI / 2 + 0.4;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16, 12, 7, a, 0, 7);
      g.fill();
    }
  } else {
    g.fillStyle = "#666";
    g.fillRect(x, y, w, h);
  }
  g.restore();
}
function paintStatic(S) {
  const c = document.createElement("canvas");
  const f = isLite() ? 1 : Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  c.width = W * f;
  c.height = H * f;
  const g = c.getContext("2d");
  g.scale(f, f);
  paintFloor(g, S.A);
  g.strokeStyle = "#00000055";
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, H - 10);
  for (const q of S.walls) paintWall(g, q);
  return c;
}
function drawCrate(g, c, A) {
  if (c.hp <= 0) return;
  const { x, y } = c, s = CRATE;
  g.save();
  if (c.hit > 0) g.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
  g.shadowColor = "#0007";
  g.shadowBlur = 10;
  g.shadowOffsetX = 4;
  g.shadowOffsetY = 6;
  const style = { salon: "carton", pasillo: "carton", cocina: "saco", navidad: "regalo", murallas: "barril", balcon: "geranio" }[A.id] || "madera";
  if (style === "barril") {
    g.fillStyle = "#8d5a2b";
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
    g.fill();
    g.shadowColor = "transparent";
    g.strokeStyle = "#495057";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, s / 2 - 5, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(x + s / 2, y + s / 2, s / 2 - 16, 0, 7);
    g.stroke();
  } else if (style === "regalo") {
    g.fillStyle = ["#e03131", "#1c7ed6", "#7048e8", "#2f9e44"][(x + y) / 10 % 4 | 0];
    rr(g, x, y, s, s, 5);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#ffd43b";
    g.fillRect(x + s / 2 - 5, y, 10, s);
    g.fillRect(x, y + s / 2 - 5, s, 10);
    g.beginPath();
    g.ellipse(x + s / 2 - 9, y + s / 2, 9, 6, 0.5, 0, 7);
    g.ellipse(x + s / 2 + 9, y + s / 2, 9, 6, -0.5, 0, 7);
    g.fill();
  } else if (style === "saco") {
    g.fillStyle = "#e9d8b4";
    rr(g, x, y, s, s, 16);
    g.fill();
    g.shadowColor = "transparent";
    g.fillStyle = "#8d6e63";
    g.font = "bold 12px sans-serif";
    g.textAlign = "center";
    g.fillText("HARINA", x + s / 2, y + s / 2 + 4);
    g.strokeStyle = "#c9b28a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + 10, y + 10);
    g.lineTo(x + s - 10, y + 10);
    g.stroke();
  } else {
    g.fillStyle = style === "carton" ? "#c9a06a" : "#b07b3f";
    rr(g, x, y, s, s, 5);
    g.fill();
    g.shadowColor = "transparent";
  }
  if (style === "barril" || style === "regalo" || style === "saco") {
  } else if (style === "geranio") {
    g.strokeStyle = "#7a4f22";
    g.lineWidth = 4;
    g.strokeRect(x + 4, y + 4, s - 8, s - 8);
    for (const [dx, dy, c2] of [[-10, -8, "#f03e3e"], [10, -6, "#e64980"], [0, 10, "#f03e3e"]]) {
      g.fillStyle = "#2f9e44";
      g.beginPath();
      g.arc(x + s / 2 + dx, y + s / 2 + dy, 9, 0, 7);
      g.fill();
      g.fillStyle = c2;
      g.beginPath();
      g.arc(x + s / 2 + dx, y + s / 2 + dy, 5, 0, 7);
      g.fill();
    }
  } else if (style === "carton") {
    g.fillStyle = "#b48a55";
    g.fillRect(x + s / 2 - 6, y, 12, s);
    g.fillStyle = "#5c3d1e";
    g.font = "bold 10px sans-serif";
    g.textAlign = "center";
    g.fillText("FRÁGIL", x + s / 2, y + s - 8);
  } else {
    g.strokeStyle = "#7a4f22";
    g.lineWidth = 4;
    g.strokeRect(x + 4, y + 4, s - 8, s - 8);
    g.beginPath();
    g.moveTo(x + 6, y + 6);
    g.lineTo(x + s - 6, y + s - 6);
    g.moveTo(x + s - 6, y + 6);
    g.lineTo(x + 6, y + s - 6);
    g.stroke();
    if (A.id === "olivar") {
      g.fillStyle = "#2b8a3e";
      g.beginPath();
      g.ellipse(x + s / 2, y + s / 2, 9, 6, 0.5, 0, 7);
      g.fill();
    } else {
      g.fillStyle = "#fd7e14";
      for (const [dx, dy] of [[-8, -6], [8, -6], [0, 8]]) {
        g.beginPath();
        g.arc(x + s / 2 + dx, y + s / 2 + dy, 7, 0, 7);
        g.fill();
      }
    }
  }
  if (c.hp === 1) {
    g.strokeStyle = "#3b2412";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 10, y + 14);
    g.lineTo(x + 26, y + 30);
    g.lineTo(x + 20, y + 44);
    g.moveTo(x + 26, y + 30);
    g.lineTo(x + 46, y + 26);
    g.stroke();
  }
  g.restore();
}
function drawTank(g, t, time) {
  var _a, _b, _c;
  g.save();
  g.translate(t.x, t.y);
  g.scale(VS, VS);
  if (!t.alive) {
    g.rotate(t.ang);
    g.globalAlpha = 0.85;
    g.fillStyle = "#212529";
    rr(g, -28, -22, 56, 44, 10);
    g.fill();
    g.fillStyle = "#343a40";
    g.beginPath();
    g.arc(0, 0, 13, 0, 7);
    g.fill();
    g.restore();
    return;
  }
  g.fillStyle = "#0005";
  g.beginPath();
  g.ellipse(5, 8, 36, 30, 0, 0, 7);
  g.fill();
  g.save();
  g.rotate(t.ang);
  for (const sy of [-1, 1]) {
    g.fillStyle = "#212529";
    rr(g, -31, sy * 21 - 8, 62, 16, 6);
    g.fill();
    g.fillStyle = "#495057";
    const off = t.tread * (sy > 0 ? 1 : 1) % 9;
    for (let xx = -29 + off; xx < 29; xx += 9) g.fillRect(xx, sy * 21 - 7, 3, 14);
  }
  g.fillStyle = shade(t.color, -25);
  rr(g, -27, -17, 54, 34, 8);
  g.fill();
  g.fillStyle = t.color;
  rr(g, -24, -14, 48, 28, 7);
  g.fill();
  g.fillStyle = shade(t.color, 25);
  rr(g, -20, -10, 22, 20, 5);
  g.fill();
  g.fillStyle = "#0003";
  g.fillRect(16, -12, 5, 24);
  g.restore();
  g.save();
  g.rotate(t.tur);
  const rec = t.recoil * 6;
  g.fillStyle = "#343a40";
  rr(g, 6 - rec, -6, 36, 12, 4);
  g.fill();
  g.fillStyle = shade(t.color, -10);
  rr(g, 8 - rec, -4, 32, 8, 3);
  g.fill();
  g.fillStyle = "#212529";
  g.fillRect(36 - rec, -7, 8, 14);
  g.restore();
  g.fillStyle = shade(t.color, -30);
  g.beginPath();
  g.arc(0, 0, 17, 0, 7);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(0, 0, 14, 0, 7);
  g.clip();
  if (((_b = (_a = t.face) == null ? void 0 : _a.img) == null ? void 0 : _b.complete) && t.face.img.naturalWidth) g.drawImage(t.face.img, -14, -14, 28, 28);
  else {
    g.fillStyle = shade(t.color, 30);
    g.fillRect(-14, -14, 28, 28);
    g.fillStyle = "#fff";
    g.font = "bold 18px Fredoka, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(((_c = t.face) == null ? void 0 : _c.letter) || "", 0, 1);
  }
  g.restore();
  g.strokeStyle = "#fff";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 14, 0, 7);
  g.stroke();
  if (t.flash > 0) {
    g.fillStyle = `rgba(255,255,255,${t.flash * 4})`;
    g.beginPath();
    g.arc(0, 0, 34, 0, 7);
    g.fill();
  }
  if (t.shield > 0) {
    g.strokeStyle = `rgba(116,192,252,${0.55 + Math.sin(time * 8) * 0.25})`;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, 26 + 12, 0, 7);
    g.stroke();
  }
  if (t.fast > 0 || t.rapid > 0 || t.triple > 0) {
    const es = [t.fast > 0 && "🚀", t.rapid > 0 && "⚡", t.triple > 0 && "🔱"].filter(Boolean);
    es.forEach((e, i) => emo(g, e, (i - (es.length - 1) / 2) * 20, 46, 18));
  }
  g.restore();
}
function drawLabel(g, t) {
  if (!t.alive) return;
  const name = t.name.length > 18 ? t.name.slice(0, 17) + "…" : t.name;
  g.save();
  g.font = "600 17px Fredoka, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const w = g.measureText(name).width + 18, y = t.y - R - 26 < 14 ? t.y + R + 22 : t.y - R - 26;
  const x = clamp(t.x, w / 2 + 4, W - w / 2 - 4);
  g.fillStyle = "#000a";
  rr(g, x - w / 2, y - 12, w, 24, 12);
  g.fill();
  g.strokeStyle = t.color;
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = "#fff";
  g.fillText(name, x, y + 1);
  const n = Math.max(t.hp, 0), hw = 15;
  for (let i = 0; i < n; i++) heart(g, x - (n - 1) * hw / 2 + i * hw, y + 22, 6, sim.sudden ? "#ffd43b" : "#ff6b6b");
  g.restore();
}
function heart(g, x, y, s, c) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x, y + s);
  g.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.4, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.6, y - s * 1.4, x + s * 1.6, y - s * 0.2, x, y + s);
  g.fill();
  g.strokeStyle = "#0008";
  g.lineWidth = 1.2;
  g.stroke();
}
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, gg = n >> 8 & 255, b = n & 255;
  const f = (v) => clamp(Math.round(p > 0 ? v + (255 - v) * p / 100 : v * (1 + p / 100)), 0, 255);
  return `rgb(${f(r)},${f(gg)},${f(b)})`;
}
let cv = null, g2 = null, cssW = 0, cssH = 0, scale = 1, dpr = 1, lastDraw = 0;
function fit() {
  const wrap = cv.parentElement;
  if (!wrap) return;
  const ww = wrap.clientWidth, wh = wrap.clientHeight;
  const dp = isLite() ? 0.75 : Math.min(2, window.devicePixelRatio || 1);
  if (ww === cssW && wh === cssH && dp === dpr && cv.width) return;
  cssW = ww;
  cssH = wh;
  scale = Math.min(ww / W, wh / H);
  dpr = dp;
  cv.style.width = W * scale + "px";
  cv.style.height = H * scale + "px";
  cv.width = Math.round(W * scale * dpr);
  cv.height = Math.round(H * scale * dpr);
}
function draw(time) {
  const S = sim, g = g2;
  fit();
  g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  if (S.shake > 0) g.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  g.drawImage(S.floor, 0, 0, W, H);
  for (const c of S.crates) drawCrate(g, c, S.A);
  for (const p of S.pups) {
    const P = PUPS[p.kind], bob = Math.sin(time * 4 + p.x) * 4, a = p.life < 3 ? Math.sin(time * 18) > 0 ? 1 : 0.3 : 1;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = "#000a";
    g.beginPath();
    g.arc(p.x, p.y + bob, 21, 0, 7);
    g.fill();
    g.strokeStyle = P.c;
    g.lineWidth = 4;
    g.stroke();
    emo(g, P.e, p.x, p.y + bob + 1, 24);
    g.restore();
  }
  for (const t of S.tanks) if (!t.alive) drawTank(g, t, time);
  for (const p of S.parts) if (p.kind === "smoke") {
    g.globalAlpha = Math.max(0, p.life / p.max) * 0.5;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  for (const t of S.tanks) if (t.alive) drawTank(g, t, time);
  for (const b of S.bullets) {
    g.strokeStyle = b.color + "88";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    for (let i = 0; i < b.trail.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, b.trail[i], b.trail[i + 1]);
    g.stroke();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(b.x, b.y, BR + 1, 0, 7);
    g.fill();
    g.fillStyle = b.color;
    g.beginPath();
    g.arc(b.x, b.y, BR - 1.5, 0, 7);
    g.fill();
  }
  for (const p of S.parts) {
    if (p.kind === "smoke") continue;
    const k = Math.max(0, p.life / p.max);
    g.globalAlpha = k;
    g.fillStyle = p.color;
    if (p.kind === "debris") {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      g.restore();
    } else {
      g.beginPath();
      g.arc(p.x, p.y, p.size * (p.kind === "fire" ? 0.5 + k * 0.5 : 1), 0, 7);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  for (const r of S.rings) {
    g.strokeStyle = `rgba(255,240,200,${r.life / r.max})`;
    g.lineWidth = r.big ? 8 : 4;
    g.beginPath();
    g.arc(r.x, r.y, r.r, 0, 7);
    g.stroke();
  }
  if (S.A.floor === "nieve") {
    g.fillStyle = "#ffffffcc";
    for (let i = 0; i < 70; i++) {
      const fx = (i * 197 + Math.sin(time + i) * 30) % W, fy = (i * 131 + time * (40 + i % 5 * 12)) % H;
      g.beginPath();
      g.arc(fx, fy, 2 + i % 3, 0, 7);
      g.fill();
    }
  }
  for (const t of S.tanks) drawLabel(g, t);
  for (const x of S.texts) {
    g.globalAlpha = Math.min(1, x.life / x.max * 2);
    g.font = "700 26px Fredoka, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 5;
    g.strokeStyle = "#000c";
    let txt = x.text;
    const es = emoImg("⭐") ? txt.match(EMO_RE) || [] : [];
    if (es.length) txt = txt.replace(EMO_RE, "").replace(/\s+/g, " ").trim();
    g.strokeText(txt, x.x, x.y);
    g.fillStyle = x.color;
    g.fillText(txt, x.x, x.y);
    if (es.length) {
      const tw = g.measureText(txt).width;
      es.forEach((e, i) => emo(g, e, x.x - tw / 2 - 16 - i * 28, x.y - 9, 26));
    }
  }
  g.globalAlpha = 1;
  if (S.phase === "count") {
    const left = Math.ceil(COUNT_MS / 1e3 - S.countT), f = (COUNT_MS / 1e3 - S.countT) % 1;
    g.fillStyle = "#0006";
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(W / 2, H / 2);
    const sc = 1 + (1 - f) * 0.3;
    g.scale(sc, sc);
    g.font = "800 260px Fredoka, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 14;
    g.strokeStyle = "#000";
    const txt = left > 3 ? "" : left > 0 ? String(left) : "¡YA!";
    g.strokeText(txt, 0, 0);
    g.fillStyle = "#ffd43b";
    g.fillText(txt, 0, 0);
    g.restore();
  }
  if (S.sudden && S.phase === "fight" && S.t * 1e3 < SUDDEN_MS + 2500) {
    const sk = emoImg("☠️"), txt = sk ? "¡MUERTE SÚBITA!" : "☠️ ¡MUERTE SÚBITA!";
    g.font = "800 90px Fredoka, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 10;
    g.strokeStyle = "#000";
    g.strokeText(txt, W / 2, H / 2);
    g.fillStyle = "#ff6b6b";
    g.fillText(txt, W / 2, H / 2);
    if (sk) {
      const tw = g.measureText(txt).width;
      g.drawImage(sk, W / 2 - tw / 2 - 100, H / 2 - 75, 84, 84);
    }
  }
}
function loop(t) {
  raf = 0;
  if (!sim || !cv || !cv.isConnected) {
    raf = 0;
    return;
  }
  const dt = Math.min(0.1, (t - (lastT || t)) / 1e3);
  lastT = t;
  const paused = !!(cur == null ? void 0 : cur.s.paused);
  if (!paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) {
      step(STEP);
      acc -= STEP;
      n++;
    }
    if (n === 6) acc = 0;
  }
  if (!isLite() || t - lastDraw > 28) {
    lastDraw = t;
    draw(t / 1e3);
    uiTick();
  }
  if (sim.result) report();
  raf = requestAnimationFrame(loop);
}
const esc = (x) => cur.ctx.esc(x);
function uiTick() {
  var _a;
  const s = cur.s, G = s.party, S = sim;
  const clock = document.getElementById("tkClock");
  if (clock) {
    let txt = "";
    if (G.stage === "intro") txt = `⏳ ${Math.max(0, Math.ceil((G.introEndsAt - cur.ctx.now()) / 1e3))} s`;
    else if (S.phase === "fight" && !S.practice) {
      const left = S.sudden ? ROUND_MS - S.t * 1e3 : SUDDEN_MS - S.t * 1e3;
      const sec = Math.max(0, Math.ceil(left / 1e3));
      txt = (S.sudden ? "☠️ " : "⏱️ ") + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    } else if (G.stage === "between" || G.stage === "final") txt = "";
    if (clock._t !== txt) {
      clock._t = txt;
      clock.textContent = txt;
      clock.classList.toggle("hot", S.sudden);
    }
  }
  const key = JSON.stringify([G.round, G.stage, G.wins, S.tanks.map((t) => [t.hp, t.alive, t.kills, t.shield > 0]), s.players.map((p) => p.connected !== false), S.practice]);
  if (key !== sideKey) {
    sideKey = key;
    const side = document.getElementById("tkSide");
    if (side) side.innerHTML = sideHTML(s);
  }
  const ph = S.practice ? "practice" : S.phase;
  const hk = JSON.stringify([S.round, ph, S.tanks.map((t) => [t.hp, t.alive ? 1 : 0, t.shield > 0 ? 1 : 0])]);
  const now = performance.now();
  if (hk !== hpKey && now - hpSentAt > 200 || now - hpSentAt > 3e3) {
    hpKey = hk;
    hpSentAt = now;
    const h = Object.fromEntries(S.tanks.map((t) => [t.id, [t.hp, t.alive ? 1 : 0, t.shield > 0 ? 1 : 0, t.kills]]));
    if ((_a = cur.ctx.net) == null ? void 0 : _a.connected) cur.ctx.net.send({ t: "tkh", r: S.round || 0, ph, h });
  }
}
const miniTank = (c) => `<svg viewBox="0 0 64 48" class="tk-mini"><rect x="2" y="2" width="60" height="12" rx="5" fill="#222"/><rect x="2" y="34" width="60" height="12" rx="5" fill="#222"/><rect x="6" y="8" width="52" height="32" rx="8" fill="${c}"/><circle cx="30" cy="24" r="11" fill="#0004"/><rect x="34" y="20" width="28" height="8" rx="3" fill="#333"/></svg>`;
function sideHTML(s) {
  const G = s.party, S = sim;
  const rows = G.teams.map((tm, i) => {
    const t = S.tanks.find((x) => x.id === tm.id);
    const off = !tm.pids.some((id) => {
      var _a;
      return ((_a = s.players.find((p) => p.id === id)) == null ? void 0 : _a.connected) !== false;
    });
    const stars = Array.from({ length: WINS }, (_, k) => `<i class="${k < (G.wins[tm.id] || 0) ? "on" : ""}">★</i>`).join("");
    const hearts = t && t.alive ? "❤️".repeat(Math.max(0, t.hp)) + (t.shield > 0 ? "🛡️" : "") : "💥";
    return `<div class="tkt-row ${t && !t.alive ? "dead" : ""} ${off ? "off" : ""}" style="--tc:${TANK_COLORS[i % TANK_COLORS.length]}">${miniTank(TANK_COLORS[i % TANK_COLORS.length])}
      ${cur.ctx.teamAvs(tm)}<div class="tkt-nm"><b>${esc(tm.name)}</b><small>${off ? "📵 sin conexión" : S.practice ? "practicando" : hearts}</small></div><span class="tkt-stars">${stars}</span></div>`;
  }).join("");
  const order = (G.order || []).map((id, k) => {
    const A = ARENAS.find((x) => x.id === id);
    return A ? `<li class="${G.round === k + 1 ? "cur" : G.round > k + 1 ? "done" : ""}"><span>${A.emoji}</span>${esc(A.name)}</li>` : "";
  }).join("");
  return `<div class="tkt-side-t title-font">🏆 Rondas</div><div class="tkt-need">Gana quien consiga <b>${WINS}</b> ronda${WINS > 1 ? "s" : ""} ★ (máx. ${MAX_ROUNDS})</div><div class="tkt-rows">${rows}</div>
    ${order ? `<div class="tkt-arenas"><div>🗺️ Arenas de esta batalla <small>(de ${ARENAS.length})</small></div><ol>${order}</ol></div>` : ""}`;
}
const PHONE_SVG = `<svg viewBox="0 0 200 110" class="tkt-phone"><rect x="4" y="4" width="192" height="102" rx="16" fill="#1d2140" stroke="#fff6" stroke-width="3"/><circle cx="55" cy="58" r="30" fill="#ffffff14" stroke="#fff5" stroke-width="2"/><circle cx="66" cy="50" r="13" fill="#4dabf7"/><circle cx="145" cy="58" r="30" fill="#ffffff14" stroke="#fff5" stroke-width="2"/><circle cx="156" cy="66" r="13" fill="#ff6b6b"/><text x="55" y="100" fill="#fff" font-size="11" text-anchor="middle" font-family="sans-serif">mover</text><text x="145" y="100" fill="#fff" font-size="11" text-anchor="middle" font-family="sans-serif">apuntar · soltar</text></svg>`;
function overlay(s) {
  const G = s.party, ov = document.getElementById("tkOv");
  if (!ov) return;
  const pairs = G.teamMode === "parelles";
  let key = G.stage + ":" + G.round, h = "";
  if (G.stage === "intro") {
    h = `<div class="tkt-intro">
      <div class="tkt-practice">🎯 ¡Probad los mandos! Ahora los disparos <b>no hacen daño</b></div>
      <div class="tkt-rules">
        <div>${PHONE_SVG}<p><b>Izquierda:</b> mover.<br><b>Derecha:</b> apunta y <b>suelta</b> para disparar.</p></div>
        <div><span>🏓</span><p>Las balas <b>rebotan 2 veces</b>. ¡Tu propia bala rebotada también te da!</p></div>
        <div><span>❤️</span><p><b>${LIVES} vidas</b> por ronda. Gana el último tanque que quede.</p></div>
        <div><span>${pairs ? "👫" : "📦"}</span><p>${pairs ? "Un tanque por pareja: <b>uno conduce y el otro dispara</b>." : "Rompe <b>cajas</b>: sueltan premios ⚡🔱🛡️❤️🚀"}</p></div>
      </div></div>`;
  } else if (G.stage === "between" || G.stage === "final") {
    const L = G.last, tm = (L == null ? void 0 : L.w) && cur.ctx.team(L.w);
    const nextA = arenaFor(G.round + 1, G.order);
    h = `<div class="tkt-card ${G.stage}">
      <div class="tkt-kick">Ronda ${G.round}${G.stage === "final" ? " · ¡fin de la batalla!" : ""}</div>
      ${tm ? `<div class="tkt-rw" style="--tc:${TANK_COLORS[G.teams.indexOf(tm) % 12]}">${cur.ctx.teamAvs(tm, "big")}<h2>${tm.pids.length > 1 ? "Ganan" : "Gana"} <b>${esc(tm.name)}</b></h2></div>` : "<h2>🤝 ¡Empate! Nadie se lleva la ronda</h2>"}
      ${G.stage === "between" ? `<p class="tkt-next">Siguiente arena: <b>${nextA.emoji} ${esc(nextA.name)}</b>${G.round + 1 === MAX_ROUNDS ? " · <b>¡última ronda!</b>" : ""}</p>` : '<p class="tkt-next">🏆 Vamos a ver quién ha ganado…</p>'}
    </div>`;
  } else if (G.stage === "play" && sim && sim.phase === "count") {
    key += ":count";
    h = `<div class="tkt-arena-name">${sim.A.emoji} ${esc(sim.A.name)}<small>Ronda ${G.round}${G.round === MAX_ROUNDS ? " · ¡la última!" : ""}</small></div>`;
  }
  if (key !== ovKey) {
    ovKey = key;
    ov.innerHTML = h;
  }
}
function sayOnce(key, ...parts) {
  if (said.has(key)) return;
  said.add(key);
  cur.ctx.say(...parts);
}
function shell() {
  return `<div class="tkt">
    <div class="tkt-main">
      <div class="tkt-head"><span class="tkt-title">💥 Batalla de tanques</span><span class="tkt-round" id="tkRound"></span><span class="tkt-clock" id="tkClock"></span><button class="btn ghost tkt-go" id="tkGo">▶️ ¡Empezar ya!</button></div>
      <div class="tkt-wrap" id="tkWrap"><canvas id="tkCv"></canvas><div class="tkt-ov" id="tkOv"></div></div>
    </div>
    <aside class="tkt-side" id="tkSide"></aside>
  </div>`;
}
export function render(s, prev, root, ctx) {
  var _a, _b, _c;
  cur = { s, ctx };
  const G = s.party;
  const key = "tk:" + s.games;
  if (built !== key || !root.querySelector("#tkCv")) {
    root.innerHTML = shell();
    built = key;
    sim = null;
    sideKey = "";
    ovKey = "";
    cssW = 0;
    cv = root.querySelector("#tkCv");
    g2 = cv.getContext("2d");
    root.querySelector("#tkGo").onclick = () => ctx.act("go");
  }
  if (G.stage === "intro") {
    if (!sim || sim.key !== s.games + ":p") newSim(s, ctx, 0, true);
    sayOnce(s.games + ":intro", SAY[0], SAY[1], SAY[2], ...G.teamMode === "parelles" ? [SAY[3]] : [], SAY[4]);
  } else if (G.stage === "play") {
    if (!sim || sim.key !== s.games + ":" + G.round) {
      newSim(s, ctx, G.round, false);
      const late = (ctx.now() - (G.roundAt || 0) - COUNT_MS) / 1e3;
      if (G.roundAt && late > 5) sim.t = Math.min(late, (ROUND_MS - 2e4) / 1e3);
      if (G.round === 1 && !said.has(s.games + ":go1")) (_a = ctx.stopVoice) == null ? void 0 : _a.call(ctx);
      sayOnce(s.games + ":go" + G.round, SAY[5]);
    }
  } else if (G.stage === "between" || G.stage === "final") {
    if (!sim) newSim(s, ctx, G.round, false);
    if (sim.phase !== "end") {
      sim.phase = "end";
    }
    if (G.stage === "between") {
      const nx = arenaFor(G.round + 1, G.order);
      sayOnce(s.games + ":btw" + G.round, ((_b = G.last) == null ? void 0 : _b.w) ? SAY[7] : SAY[8], G.round + 1 === MAX_ROUNDS ? SAY[10] : ARENA_SAY[nx.id]);
    } else sayOnce(s.games + ":final", ((_c = G.last) == null ? void 0 : _c.w) ? SAY[7] : SAY[8], SAY[11]);
  }
  for (const t of sim.tanks) {
    const tm = G.teams.find((x) => x.id === t.id);
    t.face = faceFor(s, tm, ctx.photos);
  }
  root.querySelector("#tkGo").classList.toggle("hidden", G.stage !== "intro");
  root.querySelector("#tkRound").innerHTML = G.stage === "intro" ? "Cómo se juega" : `Ronda <b>${G.round}</b> de ${MAX_ROUNDS} · ${sim.A.emoji} ${esc(sim.A.name)}`;
  overlay(s);
  if (!raf) {
    lastT = 0;
    acc = 0;
    raf = requestAnimationFrame(loop);
  }
}
setInterval(() => {
  if (cur && sim && (cv == null ? void 0 : cv.isConnected)) overlay(cur.s);
}, 250);
window.__tanques = {
  get sim() {
    return sim;
  },
  arena(id) {
    if (!sim) return;
    const A = ARENAS.find((x) => x.id === id);
    if (!A) return;
    sim.A = A;
    sim.walls = A.walls.map(([x, y, w, h, k]) => ({ x, y, w, h, k }));
    sim.crates = A.crates.map(([x, y]) => ({ x, y, w: CRATE, h: CRATE, hp: 2, hit: 0 }));
    sim.floor = paintStatic(sim);
  }
};
export function music(s) {
  var _a;
  return ((_a = s.party) == null ? void 0 : _a.stage) === "intro" ? "ambient" : "lobby";
}
export function stop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  sim = null;
  built = "";
  cur = null;
  said = /* @__PURE__ */ new Set();
}
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.wins[b.id] - G.wins[a.id] || G.kills[b.id] - G.kills[a.id]);
  return `<div class="pt-rank">${rank.map((t, i) => `<div style="--tc:${TANK_COLORS[G.teams.indexOf(t) % 12]}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>★ ${G.wins[t.id] || 0} · 💥 ${G.kills[t.id] || 0}</em></div>`).join("")}</div>`;
}
export { TANK_NAMES };
