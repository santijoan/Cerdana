var _a;
import { DJ, DJ_LINES, fmtDur, ytThumb } from "./dj-data.js";
import { isLite } from "../tv-lite.js";
import { say, isSpeaking } from "../tv-audio.js";
let H = null, S = null, G = null;
let loop = 0, built = false, lastEv = null, firstVoice = false, nAuto = 0, saidEmpty = false;
let master = Math.max(0, Math.min(100, Number((_a = localStorage.djVol) != null ? _a : 90) || 0));
const slots = [null, null];
let A = -1;
let cur = null;
let pre = null;
let fading = null;
let duckV = 1, pausedLocal = false, needTap = false, errSaidAt = 0;
document.addEventListener("pointerdown", () => {
  var _a2, _b;
  if (!needTap || !cur) return;
  needTap = false;
  try {
    (_a2 = P(cur.slot)) == null ? void 0 : _a2.unMute();
    (_b = P(cur.slot)) == null ? void 0 : _b.playVideo();
  } catch {
  }
}, true);
const QV = () => isLite() ? "medium" : null;
const XF = () => isLite() ? DJ.XF_LITE_S : DJ.XF_S;
const dbg = window.__djdbg = { log: [] };
const log = (...a) => {
  dbg.log.push(Date.now() % 1e6 + " " + a.join(" "));
  if (dbg.log.length > 200) dbg.log.shift();
};
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  return new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        prev == null ? void 0 : prev();
      } catch {
      }
      res();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
}
function wrap() {
  let w = document.getElementById("djwrap");
  if (!w) {
    w = document.createElement("div");
    w.id = "djwrap";
    w.innerHTML = '<div class="djslot" id="djs0"><div id="djp0"></div></div><div class="djslot" id="djs1"><div id="djp1"></div></div>';
    document.body.appendChild(w);
  }
  w.classList.add("on");
  return w;
}
function mkPlayer(i, vid) {
  const s = slots[i] || (slots[i] = { el: (wrap(), document.getElementById("djs" + i)), p: null, mk: null, vid: "", vol: 0, ramp: null, sent: -1 });
  if (s.p) return Promise.resolve(s.p);
  if (s.mk) return s.mk;
  const q = QV();
  s.mk = loadYT().then(() => new Promise((res) => {
    const p = new window.YT.Player("djp" + i, {
      width: "100%",
      height: "100%",
      videoId: vid,
      host: "https://www.youtube-nocookie.com",
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, enablejsapi: 1, origin: location.origin, ...q ? { vq: q } : {} },
      events: { onReady: () => {
        s.p = p;
        s.vid = vid;
        s.fresh = true;
        res(p);
      }, onStateChange: (e) => onState(i, e), onError: (e) => onError(i, e) }
    });
  }));
  return s.mk;
}
async function slotLoad(i, vid, start) {
  var _a2;
  const had = !!((_a2 = slots[i]) == null ? void 0 : _a2.p);
  const p = await mkPlayer(i, vid);
  const s = slots[i];
  try {
    p.mute();
    p.setVolume(0);
  } catch {
  }
  s.vol = 0;
  s.ramp = null;
  s.sent = 0;
  if (had || !s.fresh || s.vid !== vid) {
    const q = QV();
    try {
      p.loadVideoById({ videoId: vid, startSeconds: start || 0, ...q ? { suggestedQuality: q } : {} });
    } catch {
    }
  }
  s.fresh = false;
  s.vid = vid;
  return p;
}
const P = (i) => {
  var _a2;
  return ((_a2 = slots[i]) == null ? void 0 : _a2.p) || null;
};
const st = (i) => {
  var _a2, _b, _c;
  try {
    return (_c = (_b = (_a2 = P(i)) == null ? void 0 : _a2.getPlayerState) == null ? void 0 : _b.call(_a2)) != null ? _c : -1;
  } catch {
    return -1;
  }
};
const vidOf = (i) => {
  var _a2, _b, _c;
  try {
    return ((_c = (_b = (_a2 = P(i)) == null ? void 0 : _a2.getVideoData) == null ? void 0 : _b.call(_a2)) == null ? void 0 : _c.video_id) || "";
  } catch {
    return "";
  }
};
function stopSlot(i) {
  var _a2, _b, _c;
  const s = slots[i];
  if (!s) return;
  s.ramp = null;
  s.vol = 0;
  try {
    (_a2 = s.p) == null ? void 0 : _a2.mute();
    (_b = s.p) == null ? void 0 : _b.stopVideo();
  } catch {
  }
  (_c = s.el) == null ? void 0 : _c.classList.remove("show");
}
function ramp(i, to, secs) {
  const s = slots[i];
  if (!s) return;
  s.ramp = { from: s.vol, to, t0: performance.now(), d: Math.max(0.05, secs) * 1e3 };
}
function show(i) {
  var _a2, _b, _c;
  const lite = isLite();
  for (const k of [0, 1]) {
    const el = (_a2 = slots[k]) == null ? void 0 : _a2.el;
    if (!el) continue;
    el.style.transitionDuration = lite ? "0s" : (k === i ? XF() * 0.6 : XF()) + "s";
    el.classList.toggle("top", k === i);
  }
  (_c = (_b = slots[i]) == null ? void 0 : _b.el) == null ? void 0 : _c.classList.add("show");
}
function onState(i, e) {
  const d = e.data;
  if (cur && cur.slot === i && vidOf(i) === cur.vid) {
    if (d === 1 && cur.phase === "load") return go(cur);
    if (d === 1 && pausedLocal) {
      try {
        P(i).pauseVideo();
      } catch {
      }
    }
    if (d === 0 && cur.phase === "play") advance("ended");
    return;
  }
  if (pre && pre.slot === i && vidOf(i) === pre.vid) {
    if (d === 1 && pre.phase === "load") {
      try {
        P(i).seekTo(pre.start, true);
        P(i).pauseVideo();
      } catch {
      }
      pre.phase = "ready";
      log("pre ready", pre.it.title);
    } else if (d === 1 && pre.phase === "ready") {
      try {
        P(i).pauseVideo();
      } catch {
      }
    }
  }
}
function onError(i, e) {
  const code = e == null ? void 0 : e.data;
  if (cur && cur.slot === i) {
    log("error cur", code, cur.it.title);
    if (cur.alt && cur.vid !== cur.alt) {
      cur.vid = cur.alt;
      cur.phase = "load";
      cur.loadAt = Date.now();
      slotLoad(i, cur.vid, cur.start);
      return;
    }
    return bad(cur, code);
  }
  if (pre && pre.slot === i) {
    log("error pre", code, pre.it.title);
    if (pre.alt && pre.vid !== pre.alt) {
      pre.vid = pre.alt;
      pre.phase = "load";
      slotLoad(i, pre.vid, pre.start);
      return;
    }
    pre.phase = "fail";
    H == null ? void 0 : H.act("bad", { key: pre.key, yt: pre.it.yt, code });
  }
}
function bad(c, code) {
  if (c.bad) return;
  c.bad = true;
  H == null ? void 0 : H.act("bad", { key: c.key, yt: c.it.yt, code });
  if (Date.now() - errSaidAt > 6e4) {
    errSaidAt = Date.now();
    say(DJ_LINES.error);
  }
}
const startOf = (it) => Math.max(0, Number(it.start) || 0);
function transition(it) {
  var _a2, _b, _c;
  const old = cur, quick = ((_a2 = S.party.cur) == null ? void 0 : _a2.why) === "skip" || ((_b = S.party.cur) == null ? void 0 : _b.why) === "bad" || !old || old.phase !== "play";
  let n;
  if (pre && pre.key === it.key && pre.phase !== "fail") n = pre.slot;
  else n = A < 0 ? 0 : 1 - A;
  if (fading && fading.slot === n) {
    stopSlot(n);
    fading = null;
  }
  if (old && old.slot === n) stopSlot(n);
  const c = { key: it.key, it, slot: n, vid: it.yt, alt: it.alt || null, phase: "load", loadAt: Date.now(), start: startOf(it), adv: false, lastT: -1, moveAt: Date.now() };
  const late = (H.now() - (((_c = S.party.cur) == null ? void 0 : _c.startAt) || H.now())) / 1e3;
  if (!old && late > 6 && late < 240) c.start += late;
  if (pre && pre.key === it.key && pre.phase !== "fail") {
    c.vid = pre.vid;
    if (pre.phase === "ready") c.phase = "ready";
  } else if (pre && pre.slot === n) {
  }
  if ((pre == null ? void 0 : pre.slot) === n) pre = null;
  log("transition", it.title, "slot", n, "phase", c.phase, quick ? "quick" : "xf");
  if (old && old.slot !== n) {
    if (old.phase === "play") {
      fading = { slot: old.slot, key: old.key, until: performance.now() + (quick ? DJ.SKIP_XF_S : XF()) * 1e3 };
      ramp(old.slot, 0, quick ? DJ.SKIP_XF_S : XF());
    } else stopSlot(old.slot);
  }
  cur = c;
  A = n;
  c.quick = quick;
  if (c.phase === "ready") go(c);
  else slotLoad(n, c.vid, c.start).catch(() => bad(c, "load"));
}
function go(c) {
  const p = P(c.slot);
  if (!p || c !== cur) return;
  c.phase = "play";
  c.t0 = Date.now();
  c.moveAt = Date.now();
  c.lastT = -1;
  try {
    if (Math.abs((p.getCurrentTime() || 0) - c.start) > 3) p.seekTo(c.start, true);
    p.unMute();
    p.setVolume(0);
    slots[c.slot].sent = 0;
    if (!pausedLocal) p.playVideo();
  } catch {
  }
  slots[c.slot].vol = 0;
  const xf = fading ? XF() : 1.5;
  ramp(c.slot, 100, c.quick && fading ? DJ.SKIP_XF_S : xf);
  show(c.slot);
  log("go", c.it.title, "xf", xf);
  setTimeout(() => {
    try {
      const d = p.getDuration();
      if (c === cur && d > 0) H == null ? void 0 : H.act("dur", { key: c.key, dur: d, t: p.getCurrentTime() || c.start, t0: c.start });
    } catch {
    }
  }, 1500);
  voiceFor(c);
}
function voiceFor(c) {
  var _a2;
  const why = (_a2 = S.party.cur) == null ? void 0 : _a2.why;
  let line = null;
  if (!firstVoice) {
    firstVoice = true;
    if (H.now() - (S.party.startAt || 0) < 3e4) line = DJ_LINES.intro;
  } else if (why === "skip") line = DJ_LINES.skip;
  else if (c.it.by) line = DJ_LINES.request[Math.floor(Math.random() * DJ_LINES.request.length)];
  else if (++nAuto % 3 === 0) line = DJ_LINES.auto[Math.floor(Math.random() * DJ_LINES.auto.length)];
  if (line) setTimeout(() => {
    if (cur === c && !(S == null ? void 0 : S.paused)) say(line);
  }, 2200);
}
function advance(why) {
  if (!cur || cur.adv) return;
  cur.adv = true;
  cur.advAt = Date.now();
  log("advance", why, cur.it.title);
  H == null ? void 0 : H.act("advance", { from: cur.key });
}
function step() {
  var _a2, _b;
  if (!S || S.phase !== "party" || ((_a2 = S.party) == null ? void 0 : _a2.kind) !== "dj") return;
  const now = performance.now();
  const wantDuck = isSpeaking() ? 0.35 : 1;
  duckV += Math.sign(wantDuck - duckV) * Math.min(Math.abs(wantDuck - duckV), 0.08);
  for (const [i, s] of slots.entries()) {
    if (!(s == null ? void 0 : s.p)) continue;
    if (s.ramp) {
      const k = Math.min(1, (now - s.ramp.t0) / s.ramp.d);
      s.vol = s.ramp.from + (s.ramp.to - s.ramp.from) * (k * k * (3 - 2 * k));
      if (k >= 1) s.ramp = null;
    }
    const v = Math.round(s.vol * master / 100 * ((cur == null ? void 0 : cur.slot) === i ? duckV : 1));
    if (v !== s.sent) {
      s.sent = v;
      try {
        s.p.setVolume(v);
      } catch {
      }
    }
  }
  if (fading && now >= fading.until) {
    stopSlot(fading.slot);
    log("faded", fading.key);
    fading = null;
  }
  if (pausedLocal) return;
  const c = cur;
  if (c && (c.phase === "load" || c.phase === "ready") && Date.now() - c.loadAt > DJ.LOAD_TIMEOUT_S * 1e3) {
    log("timeout", c.it.title);
    bad(c, "timeout");
  }
  if (c && c.phase === "play") {
    const p = P(c.slot);
    let t = 0, d = 0;
    try {
      t = p.getCurrentTime() || 0;
      d = p.getDuration() || 0;
    } catch {
    }
    if (st(c.slot) === 2 && Date.now() - c.t0 > 1500) {
      needTap = true;
      try {
        p.mute();
        p.playVideo();
      } catch {
      }
      c.moveAt = Date.now();
      log("autoplay blocked: muted");
    }
    if (t > c.lastT + 0.05) {
      c.lastT = t;
      c.moveAt = Date.now();
    } else if (Date.now() - c.moveAt > DJ.STALL_S * 1e3 && !c.adv) {
      log("stall", c.it.title);
      c.moveAt = Date.now() + 1e9;
      bad(c, "stall");
    }
    if (d > 0) {
      const maxPlay = c.it.by ? DJ.MAX_PLAY_S + 60 : DJ.MAX_PLAY_S;
      const cut = Math.max(Math.min(c.start + 20, d - 1), Math.min(d - DJ.END_GAP_S, c.start + maxPlay));
      c.cut = cut;
      c.t = t;
      c.d = d;
      if (t >= cut) advance("cut");
    }
    if (c.adv && Date.now() - c.advAt > 6e3 && ((_b = S.party.cur) == null ? void 0 : _b.key) === c.key) {
      c.adv = false;
      log("advance retry");
    }
    const up = S.party.queue[0] || S.party.next;
    if (up && !fading && Date.now() - c.t0 > 3e3 && (!pre || pre.key !== up.key) && !((pre == null ? void 0 : pre.key) === up.key && pre.phase === "fail")) {
      const i = 1 - A;
      pre = { key: up.key, it: up, slot: i, vid: up.yt, alt: up.alt || null, phase: "load", start: startOf(up) };
      log("preload", up.title, "slot", i);
      slotLoad(i, pre.vid, pre.start).catch(() => {
        if (pre) pre.phase = "fail";
      });
    }
  }
}
const PL = (id) => S.players.find((p) => p.id === id);
function who(it, cls = "") {
  if (!(it == null ? void 0 : it.by)) return "";
  const p = PL(it.by) || { id: it.by, name: it.byName || "?", guest: true, char: "guest" };
  return `<span class="dj-by">${H.avatar(p, H.photos, cls)}<b>${H.esc(it.byName || p.name)}</b></span>`;
}
function build(root) {
  const url = `${location.origin}/p/${S.code}`;
  let qr = "";
  try {
    const q = window.qrcode(0, "M");
    q.addData(url);
    q.make();
    qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  } catch {
  }
  root.innerHTML = `<div class="djtv">
    <div class="dj-shade"></div>
    <div class="dj-head"><div class="dj-logo"><span class="dj-disc"></span><b>Coco DJ</b><small>· Fiesta</small></div><div class="dj-mode" id="djMode"></div></div>
    <div class="dj-now" id="djNow"></div>
    <div class="dj-side"><div class="dj-qr"><div class="dj-qrc">${qr}</div><div><b>📱 ¡Pide tu canción!</b><small>Escanea o entra en</small><em>${H.esc(url.replace(/^https?:\/\//, ""))}</em></div></div>
      <div class="dj-q"><h3>⏭️ A continuación</h3><div id="djQ"></div></div></div>
    <div class="dj-bar"><div class="dj-viz" aria-hidden="true">${"<i></i>".repeat(9)}</div><div class="dj-prog"><i id="djProg"></i></div><span class="dj-time" id="djTime"></span>
      <div class="dj-ctrl"><button data-dj="skip" title="Siguiente">⏭️</button><button data-dj="pause" title="Pausa">⏯️</button><button data-dj="vdn" title="Bajar volumen">🔉</button><span id="djVol"></span><button data-dj="vup" title="Subir volumen">🔊</button><button data-dj="auto" id="djAuto" title="Modo automático">🤖</button><button data-dj="exit" title="Volver a la sala">🚪</button></div></div>
    <div class="dj-idle hidden" id="djIdle"><div class="dj-bigdisc"></div><h2>La pista está en silencio</h2><p>Pedid canciones con el móvil (escanead el QR) o encended el modo automático 🤖</p></div>
    <div class="dj-toast" id="djToast"></div><div class="dj-tap">🔇 Toca la pantalla para activar el sonido</div>
  </div>`;
  root.querySelectorAll("[data-dj]").forEach((b) => b.onclick = () => ctl(b.dataset.dj));
  root.querySelector(".djtv").addEventListener("click", (e) => {
    const x = e.target.closest("[data-djq]");
    if (x) H.act(x.dataset.op, { key: x.dataset.djq });
  });
  built = true;
}
function ctl(k) {
  if (k === "skip") return H.act("skip");
  if (k === "pause") return H.net.act("pause");
  if (k === "auto") return H.act("auto", { on: !S.party.auto });
  if (k === "exit") {
    if (confirm("¿Terminar la fiesta y volver a la sala?")) H.net.act("restart", { force: true });
    return;
  }
  master = Math.max(0, Math.min(100, master + (k === "vup" ? 10 : -10)));
  try {
    localStorage.djVol = String(master);
  } catch {
  }
  for (const s of slots) if (s) s.sent = -1;
  paint();
}
let toastT = 0;
function toast(txt) {
  const t = document.getElementById("djToast");
  if (!t) return;
  t.textContent = txt;
  t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), 5e3);
}
const setH = (id, h) => {
  const el = document.getElementById(id);
  if (el && el._h !== h) {
    el._h = h;
    el.innerHTML = h;
  }
};
function paint() {
  var _a2, _b;
  const g = S.party, c = g.cur, esc = H.esc;
  setH("djMode", g.auto ? '<span class="on">🤖 Automático</span>' : "<span>🙋 Solo peticiones</span>");
  const ab = document.getElementById("djAuto");
  if (ab) ab.classList.toggle("off", !g.auto);
  setH("djVol", master + "%");
  const big = c && (cur == null ? void 0 : cur.key) === c.key && cur.phase === "play" && Date.now() - cur.t0 < 9e3;
  setH("djNow", c ? `<div class="dj-card ${big ? "big" : ""}"><img src="${ytThumb(c.yt)}" alt=""><div><small>${c.by ? "🙋 Petición" : "🎶 Suena ahora"}${c.likes ? ` · ❤️ ${c.likes}` : ""}</small><h2>${esc(c.title)}</h2><p>${esc(c.artist || "")}</p>${who(c)}</div></div>` : "");
  const list = g.queue.slice(0, 5), up = g.queue.length < 5 && g.next ? [g.next] : [];
  const rows = list.map((q, k) => `<div class="dj-qi ${q.pin ? "pin" : ""}"><em>${k + 1}</em><img src="${ytThumb(q.yt)}" alt=""><div><b>${esc(q.title)}</b><small>${esc(q.artist || "")}</small>${who(q, "sm")}</div><span class="dj-qa">${k ? `<button data-djq="${q.key}" data-op="top" title="Subir">⬆️</button>` : ""}<button data-djq="${q.key}" data-op="del" title="Quitar">✕</button></span></div>`).join("") + up.map((q) => `<div class="dj-qi auto"><em>🤖</em><img src="${ytThumb(q.yt)}" alt=""><div><b>${esc(q.title)}</b><small>${esc(q.artist || "")} · elige Coco DJ</small></div></div>`).join("");
  setH("djQ", (rows || '<p class="dj-empty">Nada en la cola. ¡Pedid canciones con el móvil!</p>') + (g.qlen > 5 ? `<p class="dj-more">y ${g.qlen - 5} más…</p>` : ""));
  (_a2 = document.getElementById("djIdle")) == null ? void 0 : _a2.classList.toggle("hidden", !!c);
  (_b = document.querySelector(".djtv")) == null ? void 0 : _b.classList.toggle("needtap", needTap);
  const pr = document.getElementById("djProg");
  if (pr && (cur == null ? void 0 : cur.d)) {
    const k = Math.max(0, Math.min(1, (cur.t - cur.start) / Math.max(1, cur.cut - cur.start)));
    pr.style.transform = `scaleX(${k.toFixed(3)})`;
    setH("djTime", `${fmtDur(cur.t)} / ${fmtDur(cur.d)}`);
  } else if (pr) {
    pr.style.transform = "scaleX(0)";
    setH("djTime", "");
  }
}
export function render(s, prev, root, ctx) {
  var _a2, _b, _c;
  S = s;
  H = ctx;
  G = s.party;
  if (!built || !root.querySelector(".djtv")) build(root);
  wrap();
  document.documentElement.classList.add("djon");
  if (!loop) loop = setInterval(step, 250);
  const wantPause = !!s.paused;
  if (wantPause !== pausedLocal) {
    pausedLocal = wantPause;
    for (const i of [0, 1]) {
      try {
        if (wantPause) (_a2 = P(i)) == null ? void 0 : _a2.pauseVideo();
        else if ((cur == null ? void 0 : cur.slot) === i && cur.phase === "play" || (fading == null ? void 0 : fading.slot) === i) (_b = P(i)) == null ? void 0 : _b.playVideo();
      } catch {
      }
    }
    if (!wantPause && cur) {
      cur.moveAt = Date.now();
      if (cur.phase !== "play") cur.loadAt = Date.now();
    }
  }
  const c = G.cur;
  if (c && (!cur || cur.key !== c.key)) transition(c);
  else if (!c && cur) {
    if (cur.phase === "play") {
      fading = { slot: cur.slot, key: cur.key, until: performance.now() + 3e3 };
      ramp(cur.slot, 0, 3);
    } else stopSlot(cur.slot);
    cur = null;
  }
  if (!c && !G.auto && !saidEmpty) {
    saidEmpty = true;
    say(DJ_LINES.empty);
  }
  if (c) saidEmpty = false;
  if (G.ev && G.ev.id !== (lastEv == null ? void 0 : lastEv.id)) {
    if (lastEv || Date.now() - (((_c = G.cur) == null ? void 0 : _c.startAt) || 0) < 15e3) toast(G.ev.text);
    lastEv = G.ev;
  }
  paint();
}
export const tick = true;
export const music = () => null;
export function stop() {
  var _a2;
  if (loop) {
    clearInterval(loop);
    loop = 0;
  }
  if (!built && !slots[0] && !slots[1]) return;
  for (const i of [0, 1]) stopSlot(i);
  cur = null;
  pre = null;
  fading = null;
  A = -1;
  built = false;
  lastEv = null;
  firstVoice = false;
  nAuto = 0;
  pausedLocal = false;
  needTap = false;
  saidEmpty = false;
  (_a2 = document.getElementById("djwrap")) == null ? void 0 : _a2.classList.remove("on");
  document.documentElement.classList.remove("djon");
}
dbg.seekEnd = (left = 15) => {
  try {
    const p = P(A);
    p.seekTo(p.getDuration() - left, true);
  } catch {
  }
};
dbg.state = () => ({ A, cur: cur && { key: cur.key, title: cur.it.title, slot: cur.slot, phase: cur.phase, t: cur.t, cut: cur.cut, adv: cur.adv }, pre: pre && { key: pre.key, title: pre.it.title, slot: pre.slot, phase: pre.phase }, fading: fading && { slot: fading.slot, key: fading.key }, vols: slots.map((s) => s && Math.round(s.vol)), sent: slots.map((s) => s && s.sent), states: [0, 1].map(st), vids: [0, 1].map(vidOf), master });
