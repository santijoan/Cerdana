import { FACTIONS, NEUTRAL, R, U, UNITS, TERR, sum5 } from "./conquista-data.js";
import { SFX } from "./conquista-sfx.js";
const W = 1280, H = 720;
const SKY = {
  llanura: ["#f6b26b", "#fbd9a0", "#9cc3d9"],
  bosque: ["#d98f5f", "#f2c08a", "#8fb7a8"],
  colina: ["#e8a15f", "#f7cf93", "#a8c2cf"],
  montana: ["#8e7cc3", "#d5a6bd", "#b4a7d6"],
  rio: ["#f0a868", "#fadcaa", "#9fc5e8"]
};
const GROUND = { llanura: ["#9aae55", "#7f9442"], bosque: ["#5f8a3c", "#4b7030"], colina: ["#b29a5e", "#967f48"], montana: ["#8a8272", "#6f675a"], rio: ["#8fae5a", "#76933f"] };
function hexA(h, a) {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`;
}
function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
function paintBG(terr, scale, seed) {
  const c = document.createElement("canvas");
  c.width = W * scale;
  c.height = H * scale;
  const g = c.getContext("2d");
  g.scale(scale, scale);
  const sk = SKY[terr] || SKY.llanura, gr = GROUND[terr] || GROUND.llanura, r = rngOf(seed);
  const lg = g.createLinearGradient(0, 0, 0, 470);
  lg.addColorStop(0, sk[2]);
  lg.addColorStop(0.55, sk[1]);
  lg.addColorStop(1, sk[0]);
  g.fillStyle = lg;
  g.fillRect(0, 0, W, 480);
  g.fillStyle = "rgba(255,240,200,.85)";
  g.beginPath();
  g.arc(980, 250, 60, 0, 7);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.35)";
  for (let i = 0; i < 5; i++) {
    const x = r() * W, y = 60 + r() * 160;
    g.beginPath();
    g.ellipse(x, y, 90 + r() * 80, 16 + r() * 10, 0, 0, 7);
    g.fill();
  }
  const ridge = (y0, amp, col, n) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 520);
    for (let x = 0; x <= W; x += W / n) g.lineTo(x, y0 - r() * amp);
    g.lineTo(W, 520);
    g.fill();
  };
  ridge(terr === "montana" ? 300 : 380, terr === "montana" ? 170 : 70, hexA("#5a5070", 0.45), 14);
  ridge(terr === "montana" ? 380 : 420, terr === "montana" ? 110 : 50, hexA("#4a5a40", 0.55), 22);
  if (terr === "montana") {
    g.fillStyle = "rgba(255,255,255,.7)";
    for (let i = 0; i < 6; i++) {
      const x = r() * W;
      g.beginPath();
      g.moveTo(x, 250 + r() * 40);
      g.lineTo(x - 22, 290);
      g.lineTo(x + 22, 290);
      g.fill();
    }
  }
  const gg = g.createLinearGradient(0, 440, 0, H);
  gg.addColorStop(0, gr[0]);
  gg.addColorStop(1, gr[1]);
  g.fillStyle = gg;
  g.beginPath();
  g.moveTo(0, 470);
  for (let x = 0; x <= W; x += 80) g.lineTo(x, 450 + Math.sin(x / 140) * 12);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  if (terr === "rio") {
    g.fillStyle = "#4f97b0";
    g.beginPath();
    g.moveTo(560, 470);
    g.bezierCurveTo(620, 560, 540, 640, 600, H);
    g.lineTo(700, H);
    g.bezierCurveTo(640, 640, 720, 560, 650, 470);
    g.fill();
    g.strokeStyle = "rgba(220,245,255,.6)";
    g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const y = 490 + i * 28;
      g.beginPath();
      g.moveTo(600 + Math.sin(i) * 20, y);
      g.lineTo(630 + Math.sin(i) * 20, y + 6);
      g.stroke();
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = 480 + r() * 240;
    g.fillStyle = hexA("#2a3a10", 0.15 + r() * 0.15);
    g.fillRect(x, y, 3 + r() * 6, 2);
  }
  if (terr === "bosque") for (let i = 0; i < 16; i++) {
    const x = r() * W, y = 440 + r() * 30;
    g.fillStyle = "#2f5a2a";
    g.beginPath();
    g.moveTo(x, y - 90);
    g.lineTo(x + 30, y);
    g.lineTo(x - 30, y);
    g.fill();
    g.fillStyle = "#244a22";
    g.beginPath();
    g.moveTo(x, y - 90);
    g.lineTo(x + 30, y);
    g.lineTo(x, y);
    g.fill();
  }
  if (terr === "colina" || terr === "llanura") for (let i = 0; i < 6; i++) {
    const x = r() * W, y = 455 + r() * 20;
    g.fillStyle = "#7d8f4a";
    g.beginPath();
    g.ellipse(x, y - 18, 22, 16, 0, 0, 7);
    g.fill();
    g.fillStyle = "#5a4a32";
    g.fillRect(x - 2, y - 6, 4, 10);
  }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(20,10,0,.45)");
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  return c;
}
function look(fac) {
  if (fac === "loma") return { tunic: "#b8312f", armor: "#c9ccd1", shield: "#1c7ed6", trim: "#f2c12e", skin: "#e8b48a", helm: "#d4b24a", plume: "#c92a2a" };
  if (fac === "plata") return { tunic: "#2f9e44", armor: "#dfe7ea", shield: "#c9d4dc", trim: "#2f9e44", skin: "#f1cfae", helm: "#e9eef2", plume: null, hood: "#1f6b30" };
  if (fac === "pena") return { tunic: "#e8590c", armor: "#8d939a", shield: "#9a4a1c", trim: "#ffd43b", skin: "#e0a57c", helm: "#9aa0a6", beard: "#b5651d", short: true };
  if (fac === "ceniza") return { tunic: "#3a2e3f", armor: "#2b2430", shield: "#1a1020", trim: "#c92a2a", skin: "#6b7d3a", helm: "#3a3a3a", spikes: true };
  return { tunic: "#8a6a44", armor: "#a08a6a", shield: "#7a5a34", trim: "#d9c59a", skin: "#e2b088", helm: null, peasant: true };
}
function drawUnit(g, kind, fac, fr) {
  const L = look(fac), sh = L.short ? 0.85 : 1;
  g.lineCap = "round";
  g.lineJoin = "round";
  const legs = (x, y, len, stride2) => {
    g.strokeStyle = "#3b2a1a";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x - 3, y - len);
    g.lineTo(x - 3 - stride2, y);
    g.moveTo(x + 3, y - len);
    g.lineTo(x + 3 + stride2, y);
    g.stroke();
  };
  const head = (x, y, r) => {
    g.fillStyle = L.skin;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    if (L.beard) {
      g.fillStyle = L.beard;
      g.beginPath();
      g.moveTo(x - r, y);
      g.quadraticCurveTo(x + 2, y + r * 2.4, x + r, y);
      g.fill();
    }
    if (L.hood) {
      g.fillStyle = L.hood;
      g.beginPath();
      g.arc(x, y - 1, r + 2, Math.PI * 0.95, Math.PI * 2.05);
      g.fill();
    }
    if (L.helm) {
      g.fillStyle = L.helm;
      g.beginPath();
      g.arc(x, y - 2, r + 1, Math.PI, 0);
      g.fill();
      if (L.plume) {
        g.fillStyle = L.plume;
        g.fillRect(x - 6, y - r - 7, 12, 5);
      }
    }
    if (L.spikes) {
      g.fillStyle = "#555";
      for (const k of [-5, 0, 5]) {
        g.beginPath();
        g.moveTo(x + k - 2, y - r);
        g.lineTo(x + k, y - r - 7);
        g.lineTo(x + k + 2, y - r);
        g.fill();
      }
      g.fillStyle = "#ff3d2e";
      g.fillRect(x + 2, y - 2, 3, 2);
    }
    if (fac === "ceniza") {
      g.fillStyle = "#f1f3f5";
      g.fillRect(x + 3, y + 3, 2, 3);
    }
  };
  if (kind === "c") {
    g.fillStyle = "#7a5230";
    g.fillRect(14, 62, 64, 10);
    g.fillStyle = "#5a3a1e";
    g.fillRect(20, 40, 8, 24);
    g.fillRect(64, 40, 8, 24);
    g.fillStyle = "#3b2a1a";
    for (const x of [24, 68]) {
      g.beginPath();
      g.arc(x, 78, 9, 0, 7);
      g.fill();
      g.fillStyle = "#8a6a44";
      g.beginPath();
      g.arc(x, 78, 4, 0, 7);
      g.fill();
      g.fillStyle = "#3b2a1a";
    }
    g.strokeStyle = "#6b4a2b";
    g.lineWidth = 6;
    g.beginPath();
    if (fr) {
      g.moveTo(46, 48);
      g.lineTo(80, 14);
    } else {
      g.moveTo(46, 48);
      g.lineTo(14, 30);
    }
    g.stroke();
    g.fillStyle = fac === "ceniza" ? "#d8d0c0" : "#6f6656";
    g.beginPath();
    g.arc(fr ? 80 : 14, fr ? 14 : 30, 7, 0, 7);
    g.fill();
    g.fillStyle = L.trim;
    g.fillRect(40, 36, 12, 6);
    return;
  }
  if (kind === "j") {
    const body = fac === "ceniza" ? "#5c5560" : fac === "pena" ? "#efe6d4" : fac === "plata" ? "#e9e4da" : "#7a4a2a";
    const st = fr ? 10 : -6;
    g.strokeStyle = fac === "pena" ? "#6b5a48" : "#3b2a1a";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(26, 62);
    g.lineTo(22 - st, 86);
    g.moveTo(34, 62);
    g.lineTo(38 + st, 86);
    g.moveTo(62, 62);
    g.lineTo(58 + st, 86);
    g.moveTo(70, 62);
    g.lineTo(74 - st, 86);
    g.stroke();
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(48, 56, 28, 13, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(70, 52);
    g.lineTo(86, 34);
    g.lineTo(94, 40);
    g.lineTo(78, 60);
    g.fill();
    if (fac === "ceniza") {
      g.fillStyle = "#ff3d2e";
      g.fillRect(86, 37, 3, 2);
      g.fillStyle = "#f1f3f5";
      g.fillRect(90, 42, 4, 3);
    }
    if (fac === "pena") {
      g.strokeStyle = "#8a7a66";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(86, 38, 6, 0, 5);
      g.stroke();
    }
    g.fillStyle = L.tunic;
    g.fillRect(34, 44, 26, 8);
    legs(46, 50, 0, 0);
    g.fillStyle = L.tunic;
    g.fillRect(40, 22, 14, 24);
    g.fillStyle = L.armor;
    g.fillRect(40, 24, 14, 10);
    head(47, 16, 7);
    g.strokeStyle = "#6b4a2b";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(42, 34);
    g.lineTo(92, fr ? 18 : 26);
    g.stroke();
    g.fillStyle = "#ccc";
    g.beginPath();
    g.moveTo(92, fr ? 14 : 22);
    g.lineTo(100, fr ? 16 : 25);
    g.lineTo(92, fr ? 22 : 30);
    g.fill();
    return;
  }
  const big = kind === "h" ? 1.25 : 1, s = sh * big;
  g.save();
  g.translate(48, 90);
  g.scale(s, s);
  g.translate(-48, -90);
  const stride = fr ? 6 : -2;
  if (kind === "h") {
    g.fillStyle = fac === "ceniza" ? "#160f1a" : L.trim === "#f2c12e" ? "#c92a2a" : L.tunic;
    g.beginPath();
    g.moveTo(38, 46);
    g.lineTo(28, 86);
    g.lineTo(58, 86);
    g.lineTo(54, 46);
    g.fill();
  }
  legs(48, 88, 24, stride);
  g.fillStyle = L.tunic;
  g.beginPath();
  g.moveTo(38, 66);
  g.lineTo(58, 66);
  g.lineTo(60, 44);
  g.lineTo(36, 44);
  g.fill();
  g.fillStyle = L.armor;
  g.fillRect(38, 44, 20, 12);
  head(48, 36, 8);
  if (kind === "h") {
    g.fillStyle = fac === "ceniza" ? "#c92a2a" : "#f2c12e";
    g.beginPath();
    g.moveTo(40, 28);
    g.lineTo(42, 20);
    g.lineTo(45, 26);
    g.lineTo(48, 18);
    g.lineTo(51, 26);
    g.lineTo(54, 20);
    g.lineTo(56, 28);
    g.fill();
  }
  if (kind === "a") {
    g.strokeStyle = "#6b4a2b";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(58, 48, 16, -1.2, 1.2);
    g.stroke();
    g.strokeStyle = "#ddd";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(58 + 16 * Math.cos(-1.2), 48 + 16 * Math.sin(-1.2));
    g.lineTo(fr ? 46 : 52, 48);
    g.lineTo(58 + 16 * Math.cos(1.2), 48 + 16 * Math.sin(1.2));
    g.stroke();
    if (fr) {
      g.strokeStyle = "#8a6a44";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(46, 48);
      g.lineTo(78, 48);
      g.stroke();
    }
  } else {
    g.strokeStyle = L.peasant ? "#7a5a34" : "#999";
    g.lineWidth = 3;
    g.beginPath();
    if (fac === "pena") {
      g.moveTo(54, 56);
      g.lineTo(fr ? 72 : 64, fr ? 30 : 24);
      g.stroke();
      g.fillStyle = "#bbb";
      g.beginPath();
      g.moveTo(fr ? 72 : 64, fr ? 30 : 24);
      g.lineTo(fr ? 82 : 74, fr ? 30 : 22);
      g.lineTo(fr ? 74 : 66, fr ? 40 : 34);
      g.fill();
    } else {
      g.moveTo(52, 60);
      g.lineTo(fr ? 84 : 70, fr ? 40 : 16);
      g.stroke();
      if (L.peasant) {
        g.beginPath();
        g.moveTo(fr ? 84 : 70, fr ? 40 : 16);
        g.lineTo(fr ? 90 : 72, fr ? 34 : 8);
        g.stroke();
      } else {
        g.fillStyle = "#ddd";
        g.beginPath();
        g.moveTo(fr ? 84 : 70, fr ? 40 : 16);
        g.lineTo(fr ? 92 : 73, fr ? 36 : 6);
        g.lineTo(fr ? 82 : 66, fr ? 36 : 14);
        g.fill();
      }
    }
    if (!L.peasant) {
      g.fillStyle = L.shield;
      if (fac === "loma") {
        g.fillRect(44, 44, 16, 26);
        g.fillStyle = L.trim;
        g.fillRect(50, 46, 4, 22);
        g.fillRect(45, 55, 14, 3);
      } else {
        g.beginPath();
        g.arc(52, 56, 10, 0, 7);
        g.fill();
        g.fillStyle = L.trim;
        g.beginPath();
        g.arc(52, 56, 3.5, 0, 7);
        g.fill();
      }
    }
  }
  g.restore();
}
const spriteCache = {};
function sprite(kind, fac, fr, scale) {
  const k = kind + (fac || "n") + fr + scale;
  if (spriteCache[k]) return spriteCache[k];
  const c = document.createElement("canvas");
  c.width = 100 * scale;
  c.height = 96 * scale;
  const g = c.getContext("2d");
  g.scale(scale, scale);
  drawUnit(g, kind, fac, fr);
  return spriteCache[k] = c;
}
export function playBattle(box, opts) {
  var _a, _b, _c, _d;
  const { log, dur, lite } = opts;
  const big = dur > 7e3;
  const scale = lite ? 0.5 : 1;
  box.innerHTML = `<canvas width="${W * scale}" height="${H * scale}"></canvas>
    <div class="cb-hud"><div class="cb-side a"><span class="cb-em"></span><div><b class="cb-nm"></b><small class="cb-mix"></small></div><b class="cb-cnt"></b></div><div class="cb-vs">⚔️</div><div class="cb-side d"><b class="cb-cnt"></b><div><b class="cb-nm"></b><small class="cb-mix"></small></div><span class="cb-em"></span></div></div>
    <div class="cb-title"><small></small><h2 class="title-font"></h2></div>
    <div class="cb-dice"><div class="cb-die a"></div><span>🎲</span><div class="cb-die d"></div></div>
    <div class="cb-call"></div>
    <div class="cb-res"><div class="cb-flag"></div><h2 class="title-font"></h2><p></p></div>`;
  const cv = box.querySelector("canvas"), g = cv.getContext("2d");
  const $ = (q) => box.querySelector(q);
  const aSide = log.aside, dSide = log.def.team;
  const fa = opts.sideFac(aSide), fd = opts.sideFac(dSide);
  const terr = log.terr || "llanura";
  const bg = paintBG(terr, scale, hash(log.id));
  const wall0 = log.field ? 0 : ((_a = log.wall) == null ? void 0 : _a[0]) || 0, wall1 = log.field ? 0 : (_c = (_b = log.wall) == null ? void 0 : _b[1]) != null ? _c : wall0, towers = log.field ? 0 : log.tower || 0;
  const A0 = log.att.reduce((s, a) => s.map((v, k) => v + a.u[k]), [0, 0, 0, 0, 0]), D0 = log.def.u.slice();
  const mkSprites = (u, fac, side) => {
    const tot = sum5(u), max = lite ? 8 : 12, list = [];
    const per = Math.max(1, Math.ceil(tot / max));
    for (let k = 0; k < 4; k++) {
      const n = Math.ceil(u[k] / per);
      for (let i = 0; i < n; i++) list.push({ k: U[k], fac, side });
    }
    if (u[4]) list.push({ k: "h", fac, side });
    const rr = rngOf(hash(log.id + side));
    const rank = { j: 0, i: 1, h: 1.5, a: 2, c: 3 };
    list.sort((a, b) => rank[a.k] - rank[b.k]);
    list.forEach((sp, i) => {
      const row = i % 4, col = Math.floor(i / 4);
      const backX = rank[sp.k] * 85 + col * 46 + rr() * 18;
      sp.y = 548 + row * 50 + rr() * 10;
      sp.fig = sp.k === "i" || sp.k === "a" ? [[0, 0], [-26, -16], [22, -12]] : sp.k === "j" ? [[0, 0], [-36, -18]] : [[0, 0]];
      sp.hx = side === "A" ? 470 - backX : 810 + backX + (wall0 ? 40 : 0);
      sp.x = side === "A" ? sp.hx - 520 : sp.hx + 520;
      sp.alive = true;
      sp.die = 0;
      sp.ph = rr() * 6;
      sp.per = per;
    });
    return list;
  };
  const SA = mkSprites(A0, fa, "A"), SD = mkSprites(D0, fd, "D");
  if (!log.field) SD.forEach((sp) => {
    sp.x = sp.hx;
  });
  const nameOf = opts.sideName;
  const mixTxt = (u) => U.slice(0, 4).map((x, k) => u[k] ? `${UNITS[x].e}${u[k]}` : "").filter(Boolean).join(" ") + (u[4] ? " 👑" : "");
  const setHud = (A, D) => {
    $(".cb-side.a .cb-cnt").textContent = sum5(A);
    $(".cb-side.d .cb-cnt").textContent = sum5(D);
    $(".cb-side.a .cb-mix").textContent = mixTxt(A);
    $(".cb-side.d .cb-mix").textContent = mixTxt(D);
  };
  $(".cb-side.a .cb-nm").textContent = log.joint ? "La Alianza" : nameOf(aSide);
  $(".cb-side.d .cb-nm").textContent = nameOf(dSide);
  $(".cb-side.a .cb-em").textContent = fa ? FACTIONS[fa].emblem : "🏘️";
  $(".cb-side.d .cb-em").textContent = fd ? FACTIONS[fd].emblem : "🏘️";
  box.style.setProperty("--ca", fa ? FACTIONS[fa].color : NEUTRAL.color);
  box.style.setProperty("--cd", fd ? FACTIONS[fd].color : NEUTRAL.color);
  setHud(A0, D0);
  $(".cb-title small").textContent = `${TERR[terr].e} ${TERR[terr].name}${wall0 ? ` · 🧱 Muralla ${wall0}` : ""}${towers ? ` · 🗼 ${towers}` : ""}${log.joint ? " · 🤝 Ataque conjunto" : ""}${log.field ? " · ⚔️ Choque en campo abierto" : ""}`;
  $(".cb-title h2").textContent = `⚔️ Batalla en ${R[log.r].name}`;
  const T = big ? { title: 0, siege: 1400, volley: 3200, melee: 4600, res: 8500 } : { title: 0, siege: 700, volley: 900, melee: 1500, res: 3300 };
  const hasSiege = log.rounds.some((r) => r.w[1] < r.w[0]) || towers > 0 || A0[3] > 0 && wall0 > 0;
  const hasVolley = !!((_d = log.rounds[0]) == null ? void 0 : _d.v);
  const cur = { A: A0.slice(), D: D0.slice(), wallShown: wall0 };
  const events = [];
  const at = (t, f) => events.push({ t, f, done: false });
  const sub = (X, k) => X.map((v, i) => v - ((k == null ? void 0 : k[i]) || 0));
  let shake = 0;
  const proj = [], parts = [];
  const maxParts = lite ? 26 : 70;
  const puff = (x, y, n, col, sp = 1) => {
    for (let i = 0; i < n && parts.length < maxParts; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 3 * sp, vy: -Math.random() * 2.5 * sp, life: 1, r: 6 + Math.random() * 10, col });
  };
  const refresh = () => {
    var _a2;
    for (const [S, X] of [[SA, cur.A], [SD, cur.D]]) {
      for (const k of ["i", "a", "j", "c"]) {
        const idx = U.indexOf(k), sps = S.filter((sp) => sp.k === k && sp.alive);
        const want = Math.ceil(X[idx] / (((_a2 = sps[0]) == null ? void 0 : _a2.per) || 1));
        for (let i = want; i < sps.length; i++) {
          sps[i].alive = false;
          sps[i].die = 1e-3;
          puff(sps[i].x, sps[i].y - 20, 3, "rgba(120,100,70,.5)");
        }
      }
    }
    setHud(cur.A, cur.D);
  };
  const call = (txt) => {
    const c = $(".cb-call");
    c.textContent = txt;
    c.classList.remove("on");
    void c.offsetWidth;
    c.classList.add("on");
  };
  at(0, () => {
    $(".cb-title").classList.add("on");
    SFX.horn();
    if (big) SFX.drums(4, 0.6);
  });
  at(T.siege - 200, () => $(".cb-title").classList.remove("on"));
  if (hasSiege) {
    at(T.siege, () => {
      if (A0[3] && wall0) {
        call("🪨 ¡Catapultas!");
        SA.filter((s) => s.k === "c" && s.alive).forEach((s, i) => {
          s.fire = 1;
          setTimeout(() => {
            s.fire = 0;
          }, 400);
          for (let k = 0; k < (big ? 2 : 1); k++) proj.push({ kind: "stone", x0: s.x + 30, y0: s.y - 50, x1: 760 + Math.random() * 30, y1: 470 + Math.random() * 60, t0: (T.siege + 150 + i * 220 + k * 500) / 1e3, dur: 0.9 });
          SFX.catapult(i * 0.22);
        });
      }
      if (towers) {
        call(A0[3] && wall0 ? "🪨 ¡Catapultas! 🗼 ¡Las torres disparan!" : "🗼 ¡Las torres disparan!");
        for (let i = 0; i < 6 * towers; i++) {
          const tg = SA[Math.floor(Math.random() * SA.length)];
          if (tg) proj.push({ kind: "arrow", x0: 790, y0: 380, x1: tg.x, y1: tg.y - 20, t0: (T.siege + 300 + i * 90) / 1e3, dur: 0.7 });
        }
        SFX.volley(0.3);
      }
    });
    at(T.siege + 1300, () => {
      var _a2;
      const r0 = log.rounds[0];
      if (r0 == null ? void 0 : r0.t) {
        cur.A = sub(cur.A, r0.t);
        refresh();
      }
      if (wall1 < wall0) {
        cur.wallShown = wall1;
        shake = 1;
        SFX.crumble();
        call(wall1 === 0 ? "🧱 ¡La muralla se derrumba!" : "🧱 ¡La muralla se agrieta!");
        if (wall1 === 0) (_a2 = opts.say) == null ? void 0 : _a2.call(opts, "wall");
        puff(770, 470, 14, "rgba(150,140,125,.7)", 2);
      } else if (A0[3] && wall0) {
        SFX.boom(0, 0.4);
        shake = 0.5;
        puff(770, 480, 8, "rgba(150,140,125,.7)", 1.5);
      }
    });
  }
  if (hasVolley) {
    at(T.volley, () => {
      var _a2;
      call("🏹 ¡Lluvia de flechas!");
      (_a2 = opts.say) == null ? void 0 : _a2.call(opts, "volley");
      SFX.volley();
      const n = lite ? 14 : 34;
      const shooters = (S) => S.filter((s) => s.k === "a" && s.alive);
      for (const [S, O, dir] of [[SA, SD, 1], [SD, SA, -1]]) {
        const sh = shooters(S);
        if (!sh.length) continue;
        for (let i = 0; i < n * (sh.length / (SA.length + SD.length) + 0.3); i++) {
          const s = sh[i % sh.length], tg = O[Math.floor(Math.random() * O.length)];
          if (!tg) continue;
          s.fire = 1;
          proj.push({ kind: "arrow", x0: s.x + 30 * dir, y0: s.y - 40, x1: tg.x + (Math.random() - 0.5) * 30, y1: tg.y - 20, t0: (T.volley + Math.random() * 500) / 1e3, dur: 0.9 });
        }
      }
    });
    at(T.volley + 1300, () => {
      const v = log.rounds[0].v;
      cur.A = sub(cur.A, v[0]);
      cur.D = sub(cur.D, v[1]);
      refresh();
      SA.concat(SD).forEach((s) => {
        s.fire = 0;
      });
    });
  }
  const nR = log.rounds.length, span = (T.res - T.melee) / Math.max(1, nR);
  log.rounds.forEach((r, i) => {
    const t02 = T.melee + i * span;
    at(t02, () => {
      var _a2;
      const die = (v) => ({ 0.7: "⚀", 0.85: "⚁", 1: "⚂", 1.15: "⚄", 1.3: "⚅" })[v] || "⚂";
      if (big) {
        $(".cb-die.a").textContent = die(r.d[0]);
        $(".cb-die.d").textContent = die(r.d[1]);
        const d = $(".cb-dice");
        d.classList.remove("on");
        void d.offsetWidth;
        d.classList.add("on");
        SFX.dice();
      }
      if (i === 0 && A0[2] && terr === "llanura" && !wall0) {
        call("🐎 ¡Carga de caballería!");
        (_a2 = opts.say) == null ? void 0 : _a2.call(opts, "charge");
        SFX.gallop(1.4);
      } else if (i === 0 && !hasVolley && !hasSiege) call("⚔️ ¡Al ataque!");
      else if (i > 0) call(`⚔️ Asalto ${i + 1}`);
      for (const s of SA) if (s.alive) s.tx = s.k === "a" || s.k === "c" ? s.hx + 60 : (wall0 && cur.wallShown ? 690 : 590) + (s.k === "j" ? 30 : 0) - (s.y - 548) * 0.35 - Math.random() * 60;
      for (const s of SD) if (s.alive) s.tx = s.k === "a" || s.k === "c" || wall0 && cur.wallShown ? s.hx : 700 + (s.y - 548) * 0.25 + Math.random() * 60;
      setTimeout(() => SFX.melee(big ? 9 : 5), 500);
    });
    at(t02 + span * 0.55, () => {
      puff(650, 560, lite ? 6 : 16, "rgba(160,140,100,.55)", 1.6);
      shake = 0.35;
    });
    at(t02 + span * 0.85, () => {
      var _a2, _b2;
      cur.A = sub(sub(cur.A, i ? r.t : null), (_a2 = r.m) == null ? void 0 : _a2[0]);
      cur.D = sub(cur.D, (_b2 = r.m) == null ? void 0 : _b2[1]);
      refresh();
    });
  });
  at(T.res, () => {
    var _a2;
    const res = $(".cb-res");
    const won = log.win === "A";
    res.querySelector("h2").textContent = won ? log.conq ? "¡Conquistada!" : "¡Victoria!" : log.retreat ? "¡Retirada!" : log.def.team === "n" ? "¡Los aldeanos resisten!" : "¡Resisten!";
    res.querySelector("p").textContent = won ? `${log.joint ? "La Alianza" : nameOf(aSide)} gana ${R[log.r].name}` : `${nameOf(dSide)} defiende ${R[log.r].name}`;
    res.querySelector(".cb-flag").textContent = won ? fa ? FACTIONS[fa].emblem : "🏳️" : fd ? FACTIONS[fd].emblem : "🛡️";
    res.style.setProperty("--wc", won ? fa ? FACTIONS[fa].color : "#888" : fd ? FACTIONS[fd].color : NEUTRAL.color);
    res.classList.add("on");
    SFX.cheer();
    if (won) SFX.drums(3);
    (_a2 = opts.say) == null ? void 0 : _a2.call(opts, won ? "conq" : "hold");
    for (const s of won ? SA : SD) if (s.alive) s.cheer = 1;
    for (const s of won ? SD : SA) if (s.alive && !won) s.tx = s.side === "A" ? s.hx - 200 : s.hx;
  });
  let raf = 0, alive = true, last = 0;
  const t0 = performance.now() - (opts.offset || 0);
  const minDt = lite ? 33 : 15;
  function frame(now) {
    var _a2;
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (now - last < minDt) return;
    const dt = Math.min(0.1, (now - last) / 1e3 || 0.016);
    last = now;
    const t = now - t0, ts = t / 1e3;
    for (const e of events) if (!e.done && t >= e.t) {
      e.done = true;
      try {
        e.f();
      } catch {
      }
    }
    g.setTransform(scale, 0, 0, scale, 0, 0);
    if (shake > 0) {
      g.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 10 * shake);
      shake = Math.max(0, shake - dt * 2);
    }
    g.drawImage(bg, 0, 0, W, H);
    if (wall0) {
      const L = cur.wallShown, hb = 30 + L * 16, hf = 70 + L * 40;
      const bx = 790, by = 468, fx = 742, fy = 720;
      g.fillStyle = "#7f776a";
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx, by - hb);
      g.lineTo(fx, fy - hf);
      g.lineTo(fx, fy);
      g.fill();
      g.fillStyle = "#a69e90";
      g.beginPath();
      g.moveTo(bx, by - hb);
      g.lineTo(bx + 34, by - hb - 4);
      g.lineTo(fx + 60, fy - hf - 10);
      g.lineTo(fx, fy - hf);
      g.fill();
      g.strokeStyle = "rgba(60,55,45,.35)";
      g.lineWidth = 2;
      for (let k = 1; k < 6; k++) {
        const u = k / 6;
        g.beginPath();
        g.moveTo(bx + (fx - bx) * u, by - hb + (fy - hf - by + hb) * u);
        g.lineTo(bx + (fx - bx) * u, by + (fy - by) * u);
        g.stroke();
      }
      if (L) {
        g.fillStyle = "#8f877a";
        for (let k = 0; k < 7; k++) {
          const u = (k + 0.3) / 7, x = bx + (fx - bx) * u, y = by - hb + (fy - hf - by + hb) * u, sz = 10 + u * 14;
          g.fillRect(x - sz / 2, y - sz, sz, sz);
        }
      } else {
        g.fillStyle = "#6f675a";
        for (let k = 0; k < 9; k++) g.fillRect(730 + k * 37 % 90, 600 + k * 23 % 110, 16 + k % 3 * 6, 10 + k % 2 * 6);
      }
      g.fillStyle = "#3b2a14";
      const gx = bx + (fx - bx) * 0.55, gy = by + (fy - by) * 0.55;
      g.beginPath();
      g.moveTo(gx - 10, gy);
      g.lineTo(gx - 10, gy - 40);
      g.arc(gx, gy - 40, 10, Math.PI, 0);
      g.lineTo(gx + 10, gy);
      g.fill();
    }
    for (let k = 0; k < towers; k++) {
      const x = 830 + k * 220, y = 470;
      g.fillStyle = "#9a9284";
      g.fillRect(x, y - 150, 50, 170);
      g.fillStyle = "#b3ab9c";
      g.fillRect(x, y - 150, 18, 170);
      g.fillStyle = fd ? FACTIONS[fd].dark : "#444";
      g.beginPath();
      g.moveTo(x - 8, y - 150);
      g.lineTo(x + 25, y - 196);
      g.lineTo(x + 58, y - 150);
      g.fill();
    }
    for (const [x, col, em, dir] of [[70, fa ? FACTIONS[fa].color : NEUTRAL.color, fa ? FACTIONS[fa].emblem : "🏘️", 1], [W - 70, fd ? FACTIONS[fd].color : NEUTRAL.color, fd ? FACTIONS[fd].emblem : "🏘️", -1]]) {
      const by = 560, wv = Math.sin(ts * 3 + x) * 6;
      g.strokeStyle = "#4a3418";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x, by - 230);
      g.stroke();
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, by - 225);
      g.quadraticCurveTo(x + dir * 50, by - 225 + wv, x + dir * 100, by - 215 + wv);
      g.lineTo(x + dir * 100, by - 140 + wv);
      g.quadraticCurveTo(x + dir * 50, by - 150 - wv, x, by - 145);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.25)";
      g.fillRect(dir > 0 ? x : x - 100, by - 225, 100, 6);
      g.font = "40px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(em, x + dir * 50, by - 182 + wv * 0.5);
    }
    if (t > T.melee + 400 && t < T.res && Math.random() < (lite ? 0.25 : 0.6)) {
      const fx = 600 + Math.random() * 160, fy = 560 + Math.random() * 120;
      if (parts.length < maxParts) parts.push({ x: fx, y: fy - 40, vx: (Math.random() - 0.5) * 5, vy: -2 - Math.random() * 3, life: 0.5, r: 4, col: "#ffe066" });
      puff(fx, fy, 1, "rgba(170,150,110,.45)", 1.2);
    }
    const all = SA.concat(SD).sort((a, b) => a.y - b.y);
    for (const s of all) {
      if (s.die > 1.2) continue;
      if (s.tx !== void 0) s.x += (s.tx - s.x) * Math.min(1, dt * (s.k === "j" ? 3.2 : 2));
      else s.x += (s.hx - s.x) * Math.min(1, dt * 1.6);
      const moving = Math.abs(((_a2 = s.tx) != null ? _a2 : s.hx) - s.x) > 4;
      const fr = s.fire || s.cheer ? 1 : moving ? Math.floor(ts * 8 + s.ph) % 2 : Math.floor(ts * 2 + s.ph) % 2 && t > T.melee && t < T.res ? 1 : 0;
      const img = sprite(s.k, s.fac, fr, scale);
      const sz = s.k === "j" || s.k === "c" ? 1.45 : s.k === "h" ? 1.4 : 1.25;
      const w = 100 * sz, h = 96 * sz;
      const bob = s.cheer ? -Math.abs(Math.sin(ts * 8 + s.ph)) * 10 : 0;
      g.save();
      g.globalAlpha = s.alive ? 1 : Math.max(0, 1 - s.die);
      g.translate(s.x, s.y + bob);
      if (!s.alive) {
        s.die += dt * 1.1;
        g.rotate((s.side === "A" ? -1 : 1) * Math.min(1.4, s.die * 2));
      }
      if (s.side === "D") g.scale(-1, 1);
      const figs = lite ? s.fig.slice(0, 2) : s.fig;
      for (let f = figs.length - 1; f >= 0; f--) {
        const [fx, fy] = figs[f];
        if (!lite) {
          g.fillStyle = "rgba(30,20,0,.22)";
          g.beginPath();
          g.ellipse(fx, fy, w * 0.3, 6, 0, 0, 7);
          g.fill();
        }
        g.drawImage(f && moving ? sprite(s.k, s.fac, 1 - fr, scale) : img, fx - w / 2, fy - h + 6, w, h);
      }
      g.restore();
    }
    for (let i = proj.length - 1; i >= 0; i--) {
      const p = proj[i], u = (ts - p.t0) / p.dur;
      if (u < 0) continue;
      if (u > 1) {
        if (p.kind === "stone") {
          puff(p.x1, p.y1, 6, "rgba(140,130,115,.7)", 1.6);
          shake = Math.max(shake, 0.4);
        }
        proj.splice(i, 1);
        continue;
      }
      const x = p.x0 + (p.x1 - p.x0) * u, y = p.y0 + (p.y1 - p.y0) * u - Math.sin(u * Math.PI) * (p.kind === "stone" ? 220 : 140);
      if (p.kind === "stone") {
        g.fillStyle = "#5a5248";
        g.beginPath();
        g.arc(x, y, 9, 0, 7);
        g.fill();
      } else {
        const u2 = Math.min(1, u + 0.03), x2 = p.x0 + (p.x1 - p.x0) * u2, y2 = p.y0 + (p.y1 - p.y0) * u2 - Math.sin(u2 * Math.PI) * 140;
        const a = Math.atan2(y2 - y, x2 - x);
        g.strokeStyle = "#3b2a1a";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.02;
      p.life -= dt * 0.9;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      g.globalAlpha = p.life * 0.8;
      g.fillStyle = p.col;
      if (lite) g.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
      else {
        g.beginPath();
        g.arc(p.x, p.y, p.r * (1.4 - p.life * 0.4), 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  raf = requestAnimationFrame(frame);
  return { stop() {
    alive = false;
    cancelAnimationFrame(raf);
  } };
}
