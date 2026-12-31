import { CARD, SUSPECTS, SPACE_INFO, KIND_LABEL, solText } from "./data.js";
import { faceImg } from "./faces.js";
import { roomImg } from "./rooms.js";
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s != null ? s : "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const SUS = Object.fromEntries(SUSPECTS.map((s) => [s.id, s]));
export function connect(code, role, pid, handlers) {
  let ws, alive = false, timer, retry = 0, closedByUs = false, lastIn = 0, probeT = 0;
  const revive = () => {
    var _a;
    if (closedByUs) return;
    const old = ws;
    if (old) {
      old.onclose = null;
      old.onmessage = null;
      try {
        old.close();
      } catch {
      }
    }
    ws = null;
    alive = false;
    clearInterval(timer);
    (_a = handlers.onStatus) == null ? void 0 : _a.call(handlers, false);
    open();
  };
  const probe = (ms) => {
    if (!alive || probeT) return;
    const t0 = Date.now();
    try {
      ws.send('{"t":"ping"}');
    } catch {
    }
    probeT = setTimeout(() => {
      probeT = 0;
      if (alive && lastIn < t0) revive();
    }, ms);
  };
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const api = {
    send(obj) {
      var _a;
      if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
      else (_a = handlers.onError) == null ? void 0 : _a.call(handlers, "Sin conexión… reconectando");
    },
    act(a, extra = {}) {
      api.send({ t: "act", a, ...extra });
    },
    get connected() {
      return alive;
    },
    close() {
      closedByUs = true;
      ws == null ? void 0 : ws.close();
    }
  };
  function open() {
    if (ws && ws.readyState <= 1) return;
    ws = new WebSocket(`${proto}://${location.host}/ws/${code}`);
    ws.onopen = () => {
      var _a;
      alive = true;
      retry = 0;
      ws.send(JSON.stringify({ t: "hello", role, pid }));
      (_a = handlers.onStatus) == null ? void 0 : _a.call(handlers, true);
      clearInterval(timer);
      lastIn = Date.now();
      timer = setInterval(() => {
        if (Date.now() - lastIn > 35e3) return revive();
        try {
          ws.send('{"t":"ping"}');
        } catch {
        }
      }, 2e4);
    };
    ws.onmessage = (e) => {
      var _a, _b, _c, _d, _e;
      lastIn = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === "state") (_a = handlers.onState) == null ? void 0 : _a.call(handlers, m.s);
      else if (m.t === "photos") (_b = handlers.onPhotos) == null ? void 0 : _b.call(handlers, m.photos);
      else if (m.t === "draws") (_c = handlers.onDraws) == null ? void 0 : _c.call(handlers, m.draws);
      else if (m.t === "error") (_d = handlers.onError) == null ? void 0 : _d.call(handlers, m.error);
      else if (m.t === "gone") {
        closedByUs = true;
        (_e = handlers.onGone) == null ? void 0 : _e.call(handlers);
      } else window.dispatchEvent(new CustomEvent("netmsg", { detail: m }));
    };
    ws.onclose = () => {
      var _a;
      alive = false;
      clearInterval(timer);
      (_a = handlers.onStatus) == null ? void 0 : _a.call(handlers, false);
      if (closedByUs) return;
      retry++;
      setTimeout(open, Math.min(4e3, 300 * retry));
    };
  }
  open();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !closedByUs) {
      open();
      probe(4e3);
    }
  });
  window.addEventListener("online", () => {
    if (!closedByUs) {
      open();
      probe(4e3);
    }
  });
  return api;
}
export const colorOf = (p) => {
  var _a;
  return typeof p === "object" && (p == null ? void 0 : p.color) || ((_a = SUS[typeof p === "string" ? p : p == null ? void 0 : p.char]) == null ? void 0 : _a.color) || "#555";
};
export const seats = (s) => s.players.filter((p) => !p.partnerOf);
export function avatar(p, photos, cls = "") {
  var _a;
  if (typeof p === "object" && ((_a = p == null ? void 0 : p.mates) == null ? void 0 : _a.length)) {
    const all = [{ ...p, mates: void 0 }, ...p.mates];
    const n = all.length;
    return `<span class="av duo ${cls}" style="--c:${colorOf(p)};--n:${n}">${all.map((x) => `<span class="h">${avatar(x, photos)}</span>`).join("")}</span>`;
  }
  const charId = typeof p === "string" ? p : p.char;
  const photo = typeof p === "object" && (photos == null ? void 0 : photos[p.id]);
  const style = `--c:${colorOf(p)}`;
  if (photo) return `<span class="av ${cls}" style="${style}"><img src="${photo}" alt=""></span>`;
  if (typeof p === "object" && p.guest) {
    const ini = esc((p.ownName || p.name || "?").trim().charAt(0).toUpperCase());
    return `<span class="av ${cls}" style="${style}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${colorOf(p)}"/><text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Fredoka, sans-serif" font-weight="700" font-size="52" fill="#fff">${ini}</text></svg></span>`;
  }
  return `<span class="av ${cls}" style="${style}">${faceImg(charId)}</span>`;
}
export function cardHTML(id, opts = {}) {
  var _a, _b;
  const c = CARD[id];
  if (!c) return "";
  const pl = (_a = opts.players) == null ? void 0 : _a.find((p) => p.char === id);
  const photo = pl && ((_b = opts.photos) == null ? void 0 : _b[pl.id]);
  let pic;
  if (c.kind === "suspect") pic = photo ? `<img src="${photo}" alt="">` : `<span class="face">${faceImg(id)}</span>`;
  else if (c.kind === "room") pic = `<span class="rimg">${roomImg(id)}</span>`;
  else pic = `<span class="emo">${c.emoji}</span>`;
  return `<div class="card k-${c.kind} ${opts.cls || ""}" data-card="${id}" ${opts.attrs || ""}>
    <div class="card-kind">${KIND_LABEL[c.kind]}</div><div class="card-pic">${pic}</div><div class="card-name">${esc(c.name)}</div>${opts.extra || ""}</div>`;
}
export function spaceLabel(board, i) {
  const sp = board[i];
  if (sp.type === "room") return { emoji: CARD[sp.room].emoji, label: CARD[sp.room].name, room: true, desc: "¡Aquí puedes hacer una sospecha!" };
  const info = SPACE_INFO[sp.type];
  return { emoji: info.emoji, label: info.label, room: false, desc: info.desc };
}
export function toast(msg, ms = 2600) {
  let t = $("#toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), ms);
}
let lock = null;
export async function keepAwake() {
  try {
    if ("wakeLock" in navigator && !lock) {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => lock = null);
    }
  } catch {
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && lock === null) keepAwake();
});
export const sugText = solText;
export function voteOpts(s) {
  const one = (p) => ({ ...p, mates: void 0, name: p.ownName || p.name });
  const fam = SUSPECTS.map((c) => {
    const pl = s.players.find((p) => p.char === c.id && !p.guest);
    return { id: c.id, name: c.short, color: c.color, av: pl ? one(pl) : c.id };
  });
  return [...fam, ...s.players.filter((p) => p.guest).map((p) => ({ id: p.id, name: p.ownName || p.name, color: p.color, av: one(p) }))];
}
