import { CAR_COLORS, CAR_NAMES, RESULT_MS, DESTS } from "./coche-data.js";
const SEND_MS = 45, MAXR = 60;
let destOpen = false, freeMode = false;
let turnKey = "", C = null, myTeam = null, mode = 0, live = null, lastSent = 0, sendT = 0, sentKey = "", tiltZero = null;
let smode = (() => {
  try {
    const v = localStorage.ccSteer;
    return v === "arrows" || v === "tilt" ? v : "wheel";
  } catch {
    return "wheel";
  }
})();
let tilt = smode === "tilt";
const SM_LBL = { wheel: "👈 Arrastra para girar 👉", tilt: "📱 Inclina para girar · toca aquí para centrar", arrows: "" };
const inp = { x: 0, y: 0, g: 0, b: 0, h: 0, k: 0, e: 0, j: 0, ch: 0, cw: "" };
const r2 = (v) => Math.round(v * 100) / 100;
function send(force = false) {
  var _a;
  if (!C || !((_a = C.online) == null ? void 0 : _a.call(C))) return;
  const now = Date.now();
  const key = [inp.x, inp.y, inp.g, inp.b, inp.h, inp.k, inp.e, inp.j, inp.ch].join();
  if (!force && key === sentKey) return;
  if (!force && now - lastSent < SEND_MS) {
    if (!sendT) sendT = setTimeout(() => {
      sendT = 0;
      send();
    }, SEND_MS - (now - lastSent));
    return;
  }
  clearTimeout(sendT);
  sendT = 0;
  lastSent = now;
  sentKey = key;
  C.send({ t: "cc", ...inp });
}
setInterval(() => {
  if (C && document.querySelector(".ccp") && (inp.x || inp.y || inp.g || inp.b || inp.h) && Date.now() - lastSent > 900) send(true);
}, 300);
const held = /* @__PURE__ */ new Map();
function syncHeld() {
  for (const k of ["g", "b", "h", "k"]) inp[k] = 0;
  const on = /* @__PURE__ */ new Set();
  held.forEach((v) => {
    inp[v.k] = 1;
    on.add(v.el);
  });
  document.querySelectorAll(".ccp-drive [data-hold]").forEach((b) => b.classList.toggle("on", on.has(b)));
}
const zero = () => {
  held.clear();
  syncHeld();
  inp.x = inp.y = 0;
  arrows.L.clear();
  arrows.R.clear();
  document.querySelectorAll(".ccp-arr.on").forEach((b) => b.classList.remove("on"));
};
const stopAll = () => {
  if (!document.querySelector(".ccp-drive")) return;
  zero();
  document.querySelectorAll(".ccp-drive .on").forEach((e) => e.classList.remove("on"));
  const w = document.getElementById("ccWheel");
  if (w) w.style.transform = "";
  send(true);
};
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") stopAll();
});
window.addEventListener("pagehide", stopAll);
window.addEventListener("blur", stopAll);
setInterval(() => {
  if (!document.querySelector(".ccp") && document.documentElement.classList.contains("cc-lock")) document.documentElement.classList.remove("cc-lock");
}, 500);
const carSVG = (c) => `<svg viewBox="0 0 80 40" class="cc-mini"><path d="M6 28 Q6 18 16 17 L24 9 Q27 6 33 6 L52 6 Q58 6 61 10 L67 17 Q76 18 76 28 L76 31 L6 31Z" fill="${c}"/><path d="M27 10 L33 9 L45 9 L45 17 L22 17Z M49 9 L55 9 Q58 9 60 12 L63 17 L49 17Z" fill="#bfe3ff"/><circle cx="21" cy="31" r="6.5" fill="#222"/><circle cx="21" cy="31" r="2.6" fill="#aaa"/><circle cx="61" cy="31" r="6.5" fill="#222"/><circle cx="61" cy="31" r="2.6" fill="#aaa"/></svg>`;
const names = (ctx, ids) => {
  const n = ids.map((id) => {
    var _a;
    return ctx.esc(((_a = ctx.P(id)) == null ? void 0 : _a.name) || "?");
  });
  return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : n[0] || "";
};
const myColor = (G, ctx) => {
  const i = G.teams.findIndex((t) => t.id === ctx.myTeam.id);
  const k = ctx.myTeam.pids.indexOf(ctx.pid);
  return CAR_COLORS[(i * 2 + Math.min(1, Math.max(0, k))) % CAR_COLORS.length];
};
const myColorName = (G, ctx) => {
  const i = G.teams.findIndex((t) => t.id === ctx.myTeam.id);
  const k = ctx.myTeam.pids.indexOf(ctx.pid);
  return CAR_NAMES[(i * 2 + Math.min(1, Math.max(0, k))) % CAR_NAMES.length];
};
function freeQueueHTML(G, ctx) {
  var _a, _b;
  const L = ((_a = G.slots) == null ? void 0 : _a.length) || 1, now = G.curs || [];
  let k = -1;
  for (let j = 1; j <= L; j++) if ((((_b = G.slots) == null ? void 0 : _b[(G.turn + j) % L]) || []).includes(ctx.myTeam.id)) {
    k = j;
    break;
  }
  const mine = now.includes(ctx.myTeam.id);
  return `<div class="ccp-wait-n">${mine ? "🚗 <b>¡Ahora conduces tú!</b>" : L < 2 || k < 0 ? "🚗 Paseo libre" : k === 1 ? "⏭️ <b>¡Conduces en el próximo cambio!</b> Ten el móvil a mano" : `⏳ Conduces dentro de <b>${k}</b> cambios`}</div>`;
}
const modePick = (G) => `<div class="ccp-modes"><div>¿Cómo queréis jugar? <small>(lo puede elegir cualquiera)</small></div><button data-ccmode="0" class="${G.free ? "" : "sel"}">🏁 Misiones<small>Por turnos, con puntos y tiempo</small></button><button data-ccmode="1" class="${G.free ? "sel" : ""}">🚗 Paseo libre<small>Sin puntos ni prisas · tú eliges el destino</small></button></div>`;
const destShort = (i) => {
  var _a;
  return (((_a = DESTS[i]) == null ? void 0 : _a[1]) || "").replace(/^\S+\s/, "");
};
function destHTML(G, ctx) {
  var _a;
  const d = (_a = G.dest) == null ? void 0 : _a[ctx.pid], cur = d && d.i >= 0 ? d.i : -1;
  return `<div class="ccp-dlist ${destOpen ? "" : "hidden"}" id="ccDlist"><div class="ccp-dl-h"><b>📍 ¿Adónde vamos?</b><button data-dclose aria-label="Cerrar">✖️</button></div>
    <div class="ccp-dl-g">${DESTS.map(([, n], i) => `<button data-dest="${i}" class="${i === cur ? "sel" : ""}">${n}</button>`).join("")}<button data-dest="-1" class="none">🚫 Sin destino</button></div></div>`;
}
function queueHTML(G, ctx) {
  const left = G.queue.slice(Math.max(0, G.turn + (G.stage === "intro" ? 0 : 1)));
  const mineAt = left.indexOf(ctx.myTeam.id);
  const rank = [...G.teams].sort((a, b) => G.scores[b.id] - G.scores[a.id]);
  return `<div class="ccp-wait-n">${mineAt < 0 ? "✅ Ya has hecho tus turnos" : mineAt === 0 ? "⏭️ <b>¡Eres el siguiente!</b> Ten el móvil a mano" : `⏳ Te toca dentro de <b>${mineAt}</b> turno${mineAt > 1 ? "s" : ""}`}</div>
    <div class="ccp-rank">${rank.map((t) => `<div class="${t.id === ctx.myTeam.id ? "me" : ""} ${t.id === G.cur ? "cur" : ""}"><b>${ctx.esc(t.name)}</b><span>${t.id === G.cur ? "🚗 " : ""}${G.scores[t.id]} pts</span></div>`).join("")}</div>`;
}
function controls(G, ctx, practice) {
  var _a;
  const c = myColor(G, ctx);
  const free = G.free && !practice, d = (_a = G.dest) == null ? void 0 : _a[ctx.pid], di = d && d.i >= 0 ? d.i : -1;
  const duo = ctx.myTeam.pids.length > 1;
  return `<div class="ccp ccp-drive ${mode ? "foot" : ""} ${tilt ? "tilt" : ""} ${smode === "arrows" ? "arrows" : ""}" style="--tc:${c}">
    <div class="ccp-top">${carSVG(c)}<div class="ccp-who"><b>${duo ? `Coche ${myColorName(G, ctx)}` : "Tu coche"}</b><small id="ccInfo">${practice ? "🧪 Práctica libre: ¡prueba los mandos!" : "Mira la tele 📺"}</small></div><div class="ccp-mis" id="ccMis">${practice ? "Busca tu coche en la tele y date una vuelta por Úbeda 🫒" : "¡Preparados…!"}</div><span class="ccp-spd" id="ccSpd">0<small>km/h</small></span><span class="ccp-pts" id="ccPts"></span>${free ? `<button class="ccp-dest" id="ccDest">📍 ${di >= 0 ? ctx.esc(destShort(di)) : "Destino"}</button>` : ""}</div>
    <div class="ccp-pad">
      <div class="ccp-left">
        <div class="ccp-wheelzone" data-z="steer"><svg viewBox="0 0 100 100" class="ccp-wheel" id="ccWheel"><circle cx="50" cy="50" r="44" fill="none" stroke="#fff" stroke-width="9" opacity=".9"/><circle cx="50" cy="50" r="10" fill="#fff" opacity=".9"/><path d="M8 50 L40 50 M60 50 L92 50 M50 60 L50 92" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9"/><circle cx="50" cy="8" r="5" fill="var(--tc)"/></svg><span class="ccp-lbl" id="ccSteerLbl">${SM_LBL[smode]}</span><i class="ccp-steerbar"><b></b></i><div class="ccp-arrows"><button class="ccp-arr" data-arr="-1" aria-label="Izquierda">◀</button><button class="ccp-arr" data-arr="1" aria-label="Derecha">▶</button></div></div>
        <div class="ccp-stick" data-z="walk"><div class="ccp-base"><div class="ccp-knob"></div></div><span class="ccp-lbl">🚶 Camina</span></div>
      </div>
      <div class="ccp-right">
        <button class="ccp-ped gas" data-hold="g" data-slide><span>⛽</span>Acelerar</button>
        <button class="ccp-ped brk" data-hold="b" data-slide><span>🛑</span>Frenar<small>mantén para ir atrás</small></button>
        <button class="ccp-ped run" data-hold="g"><span>🏃</span>Correr</button>
        <button class="ccp-ped jmp" data-tap="j"><span>🦘</span>Saltar</button>
      </div>
    </div>
    <div class="ccp-btns">
      <button class="ccp-b hb car-only" data-hold="h">🅿️ Freno de mano<small>para derrapar</small></button>
      <button class="ccp-b car-only" data-hold="k">📣 Claxon</button>
      <button class="ccp-b door" data-tap="e"><span class="car-only">🚪 Bajar del coche</span><span class="foot-only">🚗 Subir al coche</span></button>
      <div class="ccp-b ccp-smode car-only" role="group" aria-label="Cómo girar">${[["wheel", "☸️", "Volante"], ["arrows", "⬅️➡️", "Flechas"], ["tilt", "📱", "Inclinar"]].map(([k, e, t]) => `<button data-sm="${k}" class="${smode === k ? "sel" : ""}"><span>${e}</span>${t}</button>`).join("")}</div>
    </div>
    ${free ? destHTML(G, ctx) : ""}
  </div>`;
}
export function view(S, ctx) {
  var _a, _b;
  const G = S.party, me = ctx.myTeam;
  freeMode = !!G.free;
  const tk = `${S.games}:${G.seed}:${G.turn}:${G.stage === "intro"}`;
  if (tk !== turnKey) {
    turnKey = tk;
    mode = 0;
    live = null;
    tiltZero = null;
    destOpen = false;
  }
  const seat = me.pids.indexOf(ctx.pid), bench = seat >= 2;
  const mine = (((_a = G.curs) == null ? void 0 : _a.length) ? G.curs : [G.cur]).includes(me.id) && !bench;
  const practice = G.stage === "intro" && G.queue[0] === me.id && !bench;
  if (G.stage === "play" && mine || practice) return controls(G, ctx, practice);
  if (G.stage === "ready" && mine) {
    const duo = me.pids.length > 1, drv = me.pids.slice(0, 2);
    return `<div class="ccp-ready"><div class="big-emoji">🚗</div><h1>¡Te toca conducir!</h1>
      <p>${G.free ? `🚗 <b>Paseo libre</b>: sin puntos ni prisas. ${(G.curs || []).length > 1 || duo ? "Conducís dos a la vez, cada uno con su móvil. " : ""}Podrás elegir un <b>📍 destino</b> y el GPS te lleva.` : duo ? `Conducís a la vez: <b>${names(ctx, drv)}</b>. Cada uno con su móvil y su coche.` : "Coge el móvil en <b>horizontal</b>, como un volante."}</p>
      <button class="btn big" id="ccReady">🏁 ¡Listo!</button><p class="muted">Empieza solo en unos segundos si no lo pulsas.</p></div>`;
  }
  if (G.stage === "result" && G.last) {
    const L = G.last, t = ctx.team(L.tid), my = L.tid === me.id;
    return `<div class="ccp-res"><div class="big-emoji">${L.absent ? "📵" : my ? "🏁" : "👏"}</div>
      <h2>${L.absent ? `${ctx.esc((t == null ? void 0 : t.name) || "")} no estaba` : my ? `¡${L.pts} puntos!` : `${ctx.esc((t == null ? void 0 : t.name) || "")}: ${L.pts} puntos`}</h2>
      ${L.absent ? "" : `<p>🎯 ${L.m} misi${L.m === 1 ? "ón" : "ones"} · 🫒 ${L.o} aceitunas${L.c ? " · 🐩 ¡Coco!" : ""}</p>`}${queueHTML(G, ctx)}</div>`;
  }
  if (G.stage === "final") return `<div class="ccp-res"><div class="big-emoji">🏆</div><h2>¡Fin del paseo por Úbeda!</h2>${queueHTML(G, ctx)}</div>`;
  const ts = (((_b = G.curs) == null ? void 0 : _b.length) ? G.curs : G.cur ? [G.cur] : []).map((id) => ctx.team(id)).filter(Boolean);
  return `<div class="ccp-wait"><div class="big-emoji">${G.stage === "intro" ? "📺" : "🚗"}</div>
    <h2>${G.stage === "intro" ? "Mira las instrucciones en la tele" : ts.length ? `${G.free ? "🚗 Paseo libre: conduce" + (ts.length > 1 ? "n" : "") : "Conduce"} <b>${ctx.esc(ts.map((t) => t.name).join(" y "))}</b>` : "Mira la tele"}</h2>
    ${G.stage === "intro" ? modePick(G) : ""}
    ${bench ? '<div class="ccp-bench">🪑 Esta vez conducen tus compañeros. ¡Anímalos!</div>' : ""}
    <div class="ccp-live" id="ccLive"></div>
    ${G.stage === "play" ? `<div class="ccp-cheer"><div>¡Anima desde aquí! Sale en la tele:</div>${["👏", "🔥", "😂", "📣", "🫒", "❤️"].map((e) => `<button data-cheer="${e}">${e}</button>`).join("")}</div>` : ""}
    ${G.free ? freeQueueHTML(G, ctx) : queueHTML(G, ctx)}
  </div>`;
}
function showLive() {
  var _a;
  if (!live || !C) return;
  const d = (_a = live.d) == null ? void 0 : _a[C.pid];
  if (d) {
    const [m, spd, pts, secs, mis, dmg] = d;
    const root = document.querySelector(".ccp-drive");
    if (root && (m ? 1 : 0) !== mode) {
      mode = m ? 1 : 0;
      root.classList.toggle("foot", !!mode);
      zero();
      send(true);
      C.vib(40);
    }
    const s = document.getElementById("ccSpd");
    if (s) {
      const t = mode ? "🚶<small>a pie</small>" : `${Math.round(spd)}<small>km/h</small>`;
      if (s._t !== t) {
        s._t = t;
        s.innerHTML = t;
      }
    }
    const p = document.getElementById("ccPts");
    const pt = freeMode ? `🫒 ${pts}` : `${pts} pts`;
    if (p && p._t !== pt) {
      p._t = pt;
      p.textContent = pt;
    }
    const i = document.getElementById("ccInfo");
    if (i && secs >= 0) {
      const t = `⏱️ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}${dmg > 0 ? ` · 🔧 ${dmg}%` : ""}`;
      if (i._t !== t) {
        i._t = t;
        i.textContent = t;
      }
    }
    const ms = document.getElementById("ccMis");
    if (ms && mis && ms._t !== mis) {
      ms._t = mis;
      ms.textContent = mis;
      if (!freeMode || mis.startsWith("📍 Ve a")) C.vib(25);
    }
  }
  const lv = document.getElementById("ccLive");
  if (lv && live.d) {
    const ds = Object.entries(live.d).slice(0, 2), two = ds.length > 1;
    const t = ds.map(([id, v]) => {
      var _a2, _b;
      return `<div>${two ? `<b>${C.esc(((_b = (_a2 = C.P) == null ? void 0 : _a2.call(C, id)) == null ? void 0 : _b.name) || "")}</b> ` : ""}${v[0] ? "🚶 a pie" : `🚗 ${Math.round(v[1])} km/h`} · ${freeMode ? `🫒 ${v[2]}` : `⭐ ${v[2]} pts`}${v[3] >= 0 && !two ? ` · ⏱️ ${Math.floor(v[3] / 60)}:${String(v[3] % 60).padStart(2, "0")}` : ""}<br><small>${C.esc(v[4] || "")}</small></div>`;
    }).join("");
    if (t && lv._t !== t) {
      lv._t = t;
      lv.innerHTML = t;
    }
  }
}
window.addEventListener("netmsg", (e) => {
  const m = e.detail;
  if (!m || m.t !== "cch" || !m.d) return;
  live = m;
  showLive();
});
function steerZone(el) {
  let id = null, ox = 0;
  const wheel = el.querySelector("#ccWheel");
  let lastTick = 0;
  const setX = (x) => {
    x = Math.max(-1, Math.min(1, x));
    const prev = inp.x;
    inp.x = r2(x);
    if (wheel) wheel.style.transform = `rotate(${inp.x * 120}deg)`;
    el.style.setProperty("--sx", inp.x);
    const n = Date.now();
    if (n - lastTick > 120 && (Math.abs(inp.x) >= 1 && Math.abs(prev) < 1 || prev !== 0 && Math.sign(prev) !== Math.sign(inp.x))) {
      lastTick = n;
      C == null ? void 0 : C.vib(8);
    }
    send();
  };
  el.addEventListener("pointerdown", (e) => {
    if (smode === "arrows") return;
    if (tilt) {
      e.preventDefault();
      tiltZero = null;
      tiltSm = 0;
      C == null ? void 0 : C.vib(15);
      return;
    }
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    ox = e.clientX;
    try {
      el.setPointerCapture(id);
    } catch {
    }
    el.classList.add("on");
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    e.preventDefault();
    const w = Math.max(90, el.clientWidth * 0.36);
    let x = (e.clientX - ox) / w;
    const a = Math.max(0, Math.min(1, (Math.abs(x) - 0.04) / 0.96));
    setX(Math.sign(x) * (0.35 * a + 0.65 * a * a));
    if (Math.abs(x) > 1.08) ox = e.clientX - Math.sign(x) * w * 1.08;
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    el.classList.remove("on");
    setX(0);
    send(true);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("lostpointercapture", end);
  el._setX = setX;
}
function walkStick(el) {
  const base = el.querySelector(".ccp-base"), knob = el.querySelector(".ccp-knob");
  let id = null, ox = 0, oy = 0;
  const home = () => {
    base.style.left = "";
    base.style.top = "";
    knob.style.transform = "";
    el.classList.remove("on");
  };
  const upd = (e) => {
    const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy), k = d > MAXR ? MAXR / d : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const m = d < 8 ? 0 : Math.min(1, d / MAXR), a = Math.atan2(dy, dx);
    inp.x = r2(Math.cos(a) * m);
    inp.y = r2(Math.sin(a) * m);
    send();
  };
  el.addEventListener("pointerdown", (e) => {
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId;
    try {
      el.setPointerCapture(id);
    } catch {
    }
    const r = el.getBoundingClientRect();
    ox = e.clientX;
    oy = e.clientY;
    base.style.left = ox - r.left + "px";
    base.style.top = oy - r.top + "px";
    el.classList.add("on");
    upd(e);
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId === id) {
      e.preventDefault();
      upd(e);
    }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    inp.x = inp.y = 0;
    send(true);
    home();
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("lostpointercapture", end);
}
function holdBtn(el, k) {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (held.has(e.pointerId)) return;
    held.set(e.pointerId, { el, k });
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
    }
    C == null ? void 0 : C.vib(12);
    syncHeld();
    send(true);
  });
  el.addEventListener("pointermove", (e) => {
    const h = held.get(e.pointerId);
    if (!h || !h.el.hasAttribute("data-slide")) return;
    for (const b of el.parentNode.querySelectorAll("[data-slide]")) {
      if (b === h.el || !b.offsetParent) continue;
      const r = b.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        h.el = b;
        h.k = b.dataset.hold;
        C == null ? void 0 : C.vib(8);
        syncHeld();
        send(true);
        break;
      }
    }
  });
  const up = (e) => {
    if (held.delete(e.pointerId)) {
      syncHeld();
      send(true);
    }
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("lostpointercapture", up);
}
function tapBtn(el, k) {
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    inp[k]++;
    C == null ? void 0 : C.vib(25);
    el.classList.add("on");
    setTimeout(() => el.classList.remove("on"), 150);
    send(true);
  });
}
let tiltA = null, tiltSm = 0, motionAt = 0;
const TILT_RANGE = 35, TILT_DEAD = 3;
function tiltApply(deg) {
  var _a, _b;
  if (tiltZero === null) tiltZero = deg;
  let d = deg - tiltZero;
  d = (d + 540) % 360 - 180;
  tiltSm += (d - tiltSm) * 0.35;
  const a = Math.max(0, Math.min(1, (Math.abs(tiltSm) - TILT_DEAD) / (TILT_RANGE - TILT_DEAD)));
  (_b = (_a = document.querySelector('[data-z="steer"]')) == null ? void 0 : _a._setX) == null ? void 0 : _b.call(_a, Math.sign(tiltSm) * (0.45 * a + 0.55 * a * a));
}
function onMotion(e) {
  const g = e.accelerationIncludingGravity;
  if (!g || g.x == null) return;
  motionAt = Date.now();
  if (!tilt || !C) return;
  if (Math.hypot(g.x, g.y) < 3) return;
  tiltApply(-Math.atan2(g.x, g.y) * 180 / Math.PI);
}
function onTilt(e) {
  var _a, _b, _c, _d, _e, _f;
  if (!tilt || !C || Date.now() - motionAt < 1e3) return;
  const land = Math.abs((_c = (_b = window.orientation) != null ? _b : (_a = screen.orientation) == null ? void 0 : _a.angle) != null ? _c : 0) === 90 || innerWidth > innerHeight;
  let v = land ? e.beta : e.gamma;
  if (v == null) return;
  if (land && (((_e = window.orientation) != null ? _e : (_d = screen.orientation) == null ? void 0 : _d.angle) === -90 || ((_f = screen.orientation) == null ? void 0 : _f.angle) === 270)) v = -v;
  tiltApply(v);
}
window.addEventListener("devicemotion", onMotion);
window.addEventListener("deviceorientation", onTilt);
async function setSteerMode(m) {
  var _a, _b, _c;
  if (m === smode) return;
  if (m === "tilt") {
    for (const E of [typeof DeviceMotionEvent !== "undefined" && DeviceMotionEvent, typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent]) {
      if (E && E.requestPermission) {
        try {
          if (await E.requestPermission() !== "granted") return (_a = C == null ? void 0 : C.toast) == null ? void 0 : _a.call(C, "Sin permiso para el giroscopio");
        } catch {
          return;
        }
      }
    }
  }
  smode = m;
  tilt = m === "tilt";
  tiltZero = null;
  tiltSm = 0;
  void tiltA;
  try {
    localStorage.ccSteer = m;
  } catch {
  }
  arrows.L.clear();
  arrows.R.clear();
  const root = document.querySelector(".ccp-drive");
  root == null ? void 0 : root.classList.toggle("tilt", tilt);
  root == null ? void 0 : root.classList.toggle("arrows", m === "arrows");
  document.querySelectorAll("[data-sm]").forEach((b) => b.classList.toggle("sel", b.dataset.sm === m));
  const l = document.getElementById("ccSteerLbl");
  if (l) l.textContent = SM_LBL[m];
  (_c = (_b = document.querySelector('[data-z="steer"]')) == null ? void 0 : _b._setX) == null ? void 0 : _c.call(_b, 0);
  send(true);
  C == null ? void 0 : C.vib(20);
}
const arrows = { L: /* @__PURE__ */ new Map(), R: /* @__PURE__ */ new Map(), raf: 0, t: 0 };
function arrowTick(now) {
  var _a, _b;
  arrows.raf = 0;
  const zone = document.querySelector('[data-z="steer"]');
  if (!(zone == null ? void 0 : zone._setX) || smode !== "arrows") return;
  const dt = Math.min(0.05, (now - (arrows.t || now)) / 1e3);
  arrows.t = now;
  const target = (arrows.R.size ? 1 : 0) - (arrows.L.size ? 1 : 0);
  const kmh = ((_b = (_a = live == null ? void 0 : live.d) == null ? void 0 : _a[C == null ? void 0 : C.pid]) == null ? void 0 : _b[1]) || 0;
  const up = 4 * (kmh < 20 ? 1.6 : kmh < 45 ? 1.2 : 1);
  const back = 7;
  const x = inp.x, toward = target !== 0 && (Math.sign(target) === Math.sign(x) || x === 0) ? up : back;
  const step = toward * dt;
  const nx = Math.abs(target - x) <= step ? target : x + Math.sign(target - x) * step;
  if (nx !== x) zone._setX(nx);
  if (target !== 0 || inp.x !== 0) arrows.raf = requestAnimationFrame(arrowTick);
  else arrows.t = 0;
}
function arrowKick() {
  if (!arrows.raf) {
    arrows.t = 0;
    arrows.raf = requestAnimationFrame(arrowTick);
  }
}
function arrowSync() {
  document.querySelectorAll(".ccp-arr").forEach((b) => b.classList.toggle("on", (b.dataset.arr === "1" ? arrows.R : arrows.L).size > 0));
  arrowKick();
}
function arrowBtns(zone) {
  const btns = [...zone.querySelectorAll(".ccp-arr")];
  const side = (b) => b.dataset.arr === "1" ? arrows.R : arrows.L;
  for (const b of btns) {
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      side(b).set(e.pointerId, b);
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
      }
      C == null ? void 0 : C.vib(10);
      arrowSync();
    });
    b.addEventListener("pointermove", (e) => {
      const cur = arrows.L.get(e.pointerId) || arrows.R.get(e.pointerId);
      if (!cur) return;
      for (const o of btns) {
        if (o === cur) continue;
        const r = o.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          side(cur).delete(e.pointerId);
          side(o).set(e.pointerId, o);
          C == null ? void 0 : C.vib(8);
          arrowSync();
          break;
        }
      }
    });
    const up = (e) => {
      if (arrows.L.delete(e.pointerId) | arrows.R.delete(e.pointerId)) arrowSync();
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
}
export function bind(S, ctx) {
  var _a, _b, _c, _d;
  C = ctx;
  myTeam = ((_a = ctx.myTeam) == null ? void 0 : _a.id) || null;
  const G = S.party;
  (_b = ctx.$("#ccReady")) == null ? void 0 : _b.addEventListener("click", () => {
    ctx.vib(60);
    ctx.act("ready");
  });
  ctx.$$("[data-ccmode]").forEach((b) => b.onclick = () => {
    ctx.vib(20);
    ctx.act("mode", { free: b.dataset.ccmode === "1" });
  });
  const dl = ctx.$("#ccDlist");
  (_c = ctx.$("#ccDest")) == null ? void 0 : _c.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    destOpen = !destOpen;
    dl == null ? void 0 : dl.classList.toggle("hidden", !destOpen);
    ctx.vib(15);
  });
  (_d = dl == null ? void 0 : dl.querySelector("[data-dclose]")) == null ? void 0 : _d.addEventListener("click", () => {
    destOpen = false;
    dl.classList.add("hidden");
  });
  dl == null ? void 0 : dl.querySelectorAll("[data-dest]").forEach((b) => b.onclick = () => {
    destOpen = false;
    dl.classList.add("hidden");
    ctx.vib(30);
    ctx.act("dest", { i: +b.dataset.dest });
  });
  dl == null ? void 0 : dl.addEventListener("touchmove", (e) => e.stopPropagation(), { passive: true });
  ctx.$$("[data-cheer]").forEach((b) => b.onclick = () => {
    inp.ch++;
    inp.cw = b.dataset.cheer;
    ctx.vib(20);
    b.classList.add("on");
    setTimeout(() => b.classList.remove("on"), 200);
    send(true);
  });
  const pad = ctx.$(".ccp-drive");
  zero();
  if (!pad) {
    send(true);
    return;
  }
  document.documentElement.classList.add("cc-lock");
  pad.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
  steerZone(pad.querySelector('[data-z="steer"]'));
  walkStick(pad.querySelector('[data-z="walk"]'));
  pad.querySelectorAll("[data-hold]").forEach((b) => holdBtn(b, b.dataset.hold));
  pad.querySelectorAll("[data-tap]").forEach((b) => tapBtn(b, b.dataset.tap));
  pad.querySelectorAll("[data-sm]").forEach((b) => b.onclick = () => setSteerMode(b.dataset.sm));
  arrows.L.clear();
  arrows.R.clear();
  arrowBtns(pad.querySelector('[data-z="steer"]'));
  sentKey = "";
  send(true);
  showLive();
  void G;
  void RESULT_MS;
}
