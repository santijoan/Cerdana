import { COLORS, COLOR_IDS, VALUES, cardHTML, cardName, SAY_COLOR, SAY_MULTI, SAY_DRAW, TURN_MS } from "./cartas-data.js";
const MULTI_NAME = { 2: "Doble", 3: "Triple", 4: "Cuádruple" };
import { isLite } from "../tv-lite.js";
export const tick = true;
const HOLD_MS = 2600;
let bannerFree = 0;
let curS = null, built = "", stageKey = "", lastEv = -1, said = /* @__PURE__ */ new Set(), timers = [], lastTop = null, seatKey = "", lastSec = -1, lastColor = null, lastDir = null, roundKey = "";
const nm = (ctx, t) => ctx.esc((t == null ? void 0 : t.name) || "?");
const secs = (at, ctx) => Math.max(0, Math.ceil((at - ctx.now()) / 1e3));
function sayOnce(ctx, key, ...text) {
  if (said.has(key)) return;
  said.add(key);
  ctx.say(...text);
}
const later = (ms, fn) => timers.push(setTimeout(fn, ms));
let AC = null;
const soundOn = () => {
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
    } catch {
    }
  }
  if ((AC == null ? void 0 : AC.state) === "suspended") AC.resume();
  return AC;
}
function noise(dur = 0.08, freq = 2400, vol = 0.25, when = 0) {
  if (!soundOn()) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when, len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}
const SND = {
  slap: () => {
    noise(0.09, 1800, 0.35);
    noise(0.05, 500, 0.25, 0.01);
  },
  flick: (k = 0) => noise(0.05, 3200, 0.16, k * 0.09),
  shuffle: () => {
    for (let i = 0; i < 14; i++) noise(0.04, 2500 + Math.random() * 1500, 0.12, i * 0.045);
  }
};
const EX_TOP = { c: "o", v: "7" };
const EX = [
  [{ c: "a", v: "7" }, true, "Mismo número"],
  [{ c: "o", v: "2" }, true, "Mismo color"],
  [{ c: "t", v: "5" }, false, "No vale"],
  [{ c: null, v: "w" }, true, "Comodín: siempre"]
];
function introHTML(s, ctx) {
  const G = s.party, first = ctx.team(G.order[0]);
  return `<div class="ctv-intro">
    <div class="ctv-ihead"><div class="ctv-logo">${cardHTML({ c: "t", v: "1" }, "ctv-lc l1")}${cardHTML(null, "ctv-lc l2")}${cardHTML({ c: null, v: "w" }, "ctv-lc l3")}</div>
      <div><h1 class="title-font">¡Última!</h1><p class="ctv-tag">El juego de cartas de la familia: <b>¡quédate sin cartas el primero!</b></p></div></div>
    <div class="ctv-igrid">
      <section class="ctv-box ex">
        <h3>1 · ¿Qué carta puedo tirar?</h3>
        <div class="ctv-ex"><div class="ctv-ex-top"><small>En la mesa</small>${cardHTML(EX_TOP, "m")}</div>
          <div class="ctv-ex-arrow">➜</div>
          <div class="ctv-ex-hand">${EX.map(([c, okk, t], i) => `<div class="ctv-ex-c ${okk ? "ok" : "no"}" style="--d:${i * 1.2}s">${cardHTML(c, "m")}<span>${okk ? "✅" : "❌"} ${t}</span></div>`).join("")}</div></div>
        <p>Del <b>mismo color</b> o del <b>mismo número o símbolo</b>. ¿No tienes ninguna? <b>Roba una</b> del mazo, ¡o cuando quieras! (si te sirve, la puedes tirar).</p>
        <div class="ctv-demo">
          <div class="ctv-dph"><div class="ctv-dph-t">📱 Tu móvil</div><div class="ctv-dph-h">${cardHTML({ c: "t", v: "5" }, "s dno")}${cardHTML({ c: "a", v: "1" }, "s dno")}<div class="ctv-dslot"></div></div><span class="ctv-dfinger">👆</span></div>
          <div class="ctv-darrow">toca la carta y… ➜</div>
          <div class="ctv-dtv"><div class="ctv-dph-t">📺 La mesa</div><div class="ctv-dpile">${cardHTML(EX_TOP, "s")}</div></div>
          <div class="ctv-dcard">${cardHTML({ c: "o", v: "2" }, "s")}</div>
        </div>
      </section>
      <section class="ctv-box sp">
        <h3>2 · Cartas especiales</h3>
        <div class="ctv-sp">${[
    [{ c: "a", v: "skip" }, "Salta turno", "El siguiente se queda sin jugar."],
    [{ c: "g", v: "rev" }, "Cambio de sentido", "Se juega al revés. ¡Con 2 jugadores, vuelves a tirar!"],
    [{ c: "t", v: "d2" }, "Roba 2", "El siguiente roba 2 y pierde el turno."],
    [{ c: null, v: "w" }, "Comodín", "Sirve siempre. Eliges el color nuevo."],
    [{ c: null, v: "w4" }, "Comodín Roba 4", "Eliges color y el siguiente roba 4 y pierde el turno."]
  ].map(([c, t, d]) => `<div class="ctv-spi">${cardHTML(c, "s")}<div><b>${t}</b><small>${d}</small></div></div>`).join("")}</div>
      </section>
      <section class="ctv-box ul">
        <h3>3 · ¡Última!</h3>
        <div class="ctv-ul"><div class="ctv-ulph"><div class="ctv-ulbtn">¡Última!</div><div class="ctv-ulcard">${cardHTML({ c: "g", v: "4" }, "s")}</div></div>
          <p>Cuando te quede <b>una sola carta</b>, pulsa <b>«¡Última!»</b> en el móvil. Si no lo haces y otro te pilla con <b>«¡Te pillé!»</b>, <b>robas 2</b>.</p></div>
        <p class="ctv-dbl">✌️ <b>¿Varias iguales?</b> ¡Tíralas juntas!</p>
        <h3>4 · En el móvil</h3>
        <p>📱 Ves <b>solo tus cartas</b>. Las que puedes tirar se iluminan: <b>tócala para tirarla</b>. ⏱️ Tienes ${TURN_MS / 1e3} s por turno.${G.teamMode === "parelles" ? " 👫 La pareja comparte las cartas: puede tirar cualquiera de los dos." : ""}</p>
        <h3>5 · ¿Quién gana?</h3>
        <p id="ctvWho">${G.rounds === 1 ? "🏆 El primero que se queda <b>sin cartas</b>." : "🏆 Quien gana una ronda se lleva los puntos de las cartas de los demás (número = su valor, especiales 20, comodines 50). Tras 3 rondas, ¡gana quien tenga más puntos!"}</p>
      </section>
    </div>
    <div class="ctv-ifoot">
      <div class="ctv-rounds"><span>Partida a</span><button class="ctv-rb ${G.rounds === 1 ? "on" : ""}" data-rounds="1">1 ronda</button><button class="ctv-rb ${G.rounds === 3 ? "on" : ""}" data-rounds="3">3 rondas (por puntos)</button></div>
      <div class="ctv-first">Empieza ${ctx.teamAvs(first)}<b>${nm(ctx, first)}</b> · <span id="ctvIntroCd"></span></div>
    </div>
  </div>`;
}
function seatPos(k, n) {
  const a0 = n === 2 ? Math.PI : -Math.PI / 2;
  const a = a0 + k * 2 * Math.PI / n;
  const rx = n <= 4 ? 38 : 41, ry = n <= 4 ? 34 : 37;
  return { x: 50 + rx * Math.cos(a), y: 51 + ry * Math.sin(a) };
}
function tableHTML(s, ctx) {
  const G = s.party, n = G.order.length;
  const seats = G.order.map((tid, k) => {
    const t = ctx.team(tid), p = seatPos(k, n);
    return `<div class="ctv-seat" data-team="${tid}" style="left:${p.x}%;top:${p.y}%;--tc:${t.color}">
      <div class="ctv-sh">${ctx.teamAvs(t)}<b>${nm(ctx, t)}</b></div>
      <div class="ctv-cnt"><div class="ctv-fan"></div><span class="ctv-n"></span></div>
      <div class="ctv-tbar"><i></i></div><div class="ctv-badge"></div></div>`;
  }).join("");
  return `<div class="ctv-table ${n > 8 ? "many" : ""}">
    <div class="ctv-felt"></div>
    <svg class="ctv-ring" viewBox="0 0 200 200"><defs><marker id="ctvAh" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor"/></marker></defs>
      ${[0, 1, 2, 3].map((i) => `<path d="${arc(i)}" marker-end="url(#ctvAh)"/>`).join("")}</svg>
    <div class="ctv-center">
      <div class="ctv-deck" id="ctvDeck">${cardHTML(null, "tv")}${cardHTML(null, "tv d2")}<span id="ctvDeckN"></span></div>
      <div class="ctv-pile" id="ctvPile"></div>
      <div class="ctv-info"><div class="ctv-color" id="ctvColor"></div><div class="ctv-turn" id="ctvTurn"></div></div>
    </div>
    ${seats}
    <div class="ctv-log" id="ctvLog"></div>
  </div>`;
}
function arc(i) {
  const r = 92, a1 = (i * 90 + 12) * Math.PI / 180, a2 = (i * 90 + 70) * Math.PI / 180;
  const p = (a) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
  return `M${p(a1)} A${r} ${r} 0 0 1 ${p(a2)}`;
}
function pileHTML(G) {
  const under = (G.under || []).map((c, i) => cardHTML(c, `tv under u${i}`)).join("");
  return `${under}${cardHTML(G.top, "tv top", G.top && !G.top.c ? G.color : null)}`;
}
function updTable(s, ctx, root) {
  var _a;
  const G = s.party, T = G.turn;
  const table = root.querySelector(".ctv-table");
  if (!table) return;
  if (G.color !== lastColor) {
    lastColor = G.color;
    const c = COLORS[G.color];
    table.style.setProperty("--gc", c.hex);
    root.querySelector("#ctvColor").innerHTML = `<span class="ctv-cdot" style="--q:${c.hex}"></span>Color: <b>${c.short}</b>`;
  }
  if (G.dir !== lastDir) {
    lastDir = G.dir;
    root.querySelector(".ctv-ring").classList.toggle("ccw", G.dir < 0);
  }
  const tk = G.top ? G.top.id + ":" + G.color : "";
  if (tk !== lastTop) {
    lastTop = tk;
    root.querySelector("#ctvPile").innerHTML = pileHTML(G);
  }
  const dn = root.querySelector("#ctvDeckN");
  if (dn.textContent !== String(G.deckN)) dn.textContent = G.deckN;
  const sk = JSON.stringify([G.counts, T == null ? void 0 : T.team, T == null ? void 0 : T.drawn, G.uno, s.players.map((p) => p.connected)]);
  if (sk !== seatKey) {
    seatKey = sk;
    for (const el of root.querySelectorAll(".ctv-seat")) {
      const tid = el.dataset.team, n = (_a = G.counts[tid]) != null ? _a : 0, t = ctx.team(tid);
      el.classList.toggle("cur", (T == null ? void 0 : T.team) === tid);
      el.classList.toggle("off", !t.pids.some((pid) => {
        var _a2;
        return ((_a2 = ctx.P(pid)) == null ? void 0 : _a2.connected) !== false;
      }));
      const shown = Math.min(n, 12);
      const fan = el.querySelector(".ctv-fan");
      if (fan.childElementCount !== shown) {
        fan.innerHTML = Array.from({ length: shown }, (_, i) => `<i style="--i:${i - (shown - 1) / 2}"></i>`).join("");
        fan.style.setProperty("--s", Math.min(7, 44 / Math.max(1, shown - 1)).toFixed(1) + "deg");
      }
      el.querySelector(".ctv-n").textContent = n === 1 ? "1 carta" : `${n} cartas`;
      const U = G.uno && G.uno.team === tid ? G.uno : null;
      el.classList.toggle("uno", !!U);
      el.classList.toggle("called", !!(U == null ? void 0 : U.called));
      const badge = el.querySelector(".ctv-badge");
      badge.innerHTML = U ? U.called ? "¡ÚLTIMA!" : "⚠️ ¡1 carta!" : el.classList.contains("off") ? "😴 juega solo" : "";
    }
    const cur = T && ctx.team(T.team);
    root.querySelector("#ctvTurn").innerHTML = cur ? `<span class="ctv-tl">Le toca a</span>${ctx.teamAvs(cur)}<b style="color:${cur.color}">${nm(ctx, cur)}</b>${T.drawn ? cur.pids.length > 1 ? "<em>han robado… ¿la tiran?</em>" : "<em>ha robado… ¿la tira?</em>" : ""}<span class="ctv-tsec" id="ctvTsec"></span>` : "";
  }
  if (T && !s.paused) {
    const left = Math.max(0, T.endsAt - ctx.now()), tot = Math.max(1, T.endsAt - T.sinceAt);
    const bar = root.querySelector(`.ctv-seat[data-team="${T.team}"] .ctv-tbar i`);
    if (bar) bar.style.width = (100 * left / tot).toFixed(1) + "%";
    const sec = Math.ceil(left / 1e3), e = root.querySelector("#ctvTsec");
    if (e) {
      e.textContent = `⏱️ ${sec}`;
      e.classList.toggle("hurry", sec <= 5);
    }
    if (sec <= 5 && sec > 0 && sec !== lastSec) {
      lastSec = sec;
      ctx.SFX.tick();
    }
  }
}
function rectIn(root, el) {
  const fx = root.querySelector("#ctvFx").getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left - fx.left + r.width / 2, y: r.top - fx.top + r.height / 2, w: r.width, h: r.height };
}
function fly(root, html, fromEl, toEl, { delay = 0, dur = 650, spin = 0, scale0 = 0.45, scale1 = 1, fade = false } = {}) {
  const fx = root.querySelector("#ctvFx");
  if (!fx || !fromEl || !toEl) return;
  if (isLite() || document.hidden) return;
  if (fx.childElementCount > 10) return;
  const a = rectIn(root, fromEl), b = rectIn(root, toEl);
  const el = document.createElement("div");
  el.className = "ctv-fly";
  el.innerHTML = html;
  el.style.left = b.x + "px";
  el.style.top = b.y + "px";
  fx.appendChild(el);
  const anim = el.animate([
    { transform: `translate(-50%,-50%) translate(${a.x - b.x}px,${a.y - b.y}px) scale(${scale0}) rotate(${spin}deg)`, opacity: 0.9 },
    { transform: `translate(-50%,-50%) translate(${(a.x - b.x) * 0.4}px,${(a.y - b.y) * 0.4 - 60}px) scale(${Math.max(scale0, scale1) * 1.12}) rotate(${spin / 3}deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(-50%,-50%) scale(${scale1}) rotate(0deg)`, opacity: fade ? 0.2 : 1 }
  ], { duration: dur, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" });
  anim.onfinish = () => el.remove();
  later(dur + delay + 400, () => el.remove());
}
let banTimers = [];
function banner(root, html, cls = "", ms = 1800) {
  const now = Date.now();
  let wait = Math.max(0, bannerFree - now);
  if (wait > 1300) {
    banTimers.forEach(clearTimeout);
    banTimers = [];
    root.querySelectorAll(".ctv-ban").forEach((x) => x.remove());
    wait = 0;
  }
  if (isLite()) {
    ms = Math.min(ms, 1500);
    if (wait > 300) {
      banTimers.forEach(clearTimeout);
      banTimers = [];
      root.querySelectorAll(".ctv-ban").forEach((x) => x.remove());
      wait = 0;
    }
  }
  const dur = wait > 0 ? Math.min(ms, 1600) : ms;
  bannerFree = now + wait + dur;
  const show = () => {
    const fx = root.querySelector("#ctvFx");
    if (!fx) return;
    fx.querySelectorAll(".ctv-ban").forEach((x) => x.remove());
    const el = document.createElement("div");
    el.className = "ctv-ban " + cls;
    el.style.animationDuration = dur + "ms";
    el.innerHTML = html;
    fx.appendChild(el);
    later(dur, () => el.remove());
  };
  if (wait) banTimers.push(setTimeout(show, wait));
  else show();
}
function bumpSeat(root, tid, cls) {
  const el = root.querySelector(`.ctv-seat[data-team="${tid}"]`);
  if (!el) return null;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  later(1600, () => el.classList.remove(cls));
  return el;
}
function logLine(s, ctx, e) {
  const t = (id) => {
    var _a;
    return `<b style="color:${(_a = ctx.team(id)) == null ? void 0 : _a.color}">${nm(ctx, ctx.team(id))}</b>`;
  };
  const n = (id, one, many) => {
    var _a;
    return ((_a = ctx.team(id)) == null ? void 0 : _a.pids.length) > 1 ? many : one;
  };
  switch (e.k) {
    case "play":
      return `${t(e.team)} ${n(e.team, "tira", "tiran")} ${cardName(e.card)}${!e.card.c ? ` → ${COLORS[e.color].short}` : ""}`;
    case "draw":
      return e.why === "turn" || e.why === "time" ? `${t(e.team)} ${n(e.team, "roba", "roban")} ${e.count === 1 ? "una carta" : e.count}` : e.why === "catch" ? `${t(e.team)} ${n(e.team, "roba 2 (¡pillado!)", "roban 2 (¡pillados!)")}` : `${t(e.team)} ${n(e.team, "roba", "roban")} ${e.count}`;
    case "pass":
      return e.why === "pass" || e.why === "nofit" ? `${t(e.team)} ${n(e.team, "pasa", "pasan")}` : "";
    case "catch":
      return `😱 ${t(e.by)} ${n(e.by, "ha", "han")} pillado a ${t(e.team)}`;
    case "ultima":
      return e.pre ? "" : `📣 ${t(e.team)}: ¡Última!`;
    case "shuffle":
      return "🔀 Se baraja el montón";
    case "timeout":
      return `⏰ ${t(e.team)}: se acabó el tiempo`;
    case "multi":
      return `✌️ ${t(e.team)}: ¡${MULTI_NAME[e.count] || e.count + " cartas"} de golpe!`;
    default:
      return "";
  }
}
function handleEvents(s, ctx, root, fresh) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const G = s.party;
  const list = (G.ev || []).filter((e) => e.n > lastEv);
  if (lastEv < 0 || fresh) {
    lastEv = G.evN || 0;
    return;
  }
  lastEv = G.evN || 0;
  const pile = root.querySelector("#ctvPile"), deck = root.querySelector("#ctvDeck");
  const seat = (tid) => root.querySelector(`.ctv-seat[data-team="${tid}"]`);
  let k = 0;
  for (const e of list) {
    const ln = logLine(s, ctx, e);
    if (ln) {
      const box = root.querySelector("#ctvLog");
      if (box) {
        box.insertAdjacentHTML("afterbegin", `<div>${ln}</div>`);
        while (box.childElementCount > 4) box.lastElementChild.remove();
      }
    }
    const d = k * 180;
    if (e.k === "play") {
      if (seat(e.team) && pile) fly(root, cardHTML(e.card, "tv", !e.card.c ? e.color : null), seat(e.team), pile, { delay: d, spin: (Math.random() - 0.5) * 50, scale0: 0.3 });
      later(d + 420, () => {
        SND.slap();
        const top = pile == null ? void 0 : pile.querySelector(".top");
        top == null ? void 0 : top.classList.remove("land");
        void (top == null ? void 0 : top.offsetWidth);
        top == null ? void 0 : top.classList.add("land");
      });
      if (e.auto) bumpSeat(root, e.team, "autoP");
      if (e.left === 0) sayOnce(ctx, "last:" + e.n, "¡Se ha quedado sin cartas! ¡Victoria!");
      k++;
    } else if (e.k === "draw" && e.count > 0) {
      const n = Math.min(e.count, 4);
      for (let i = 0; i < n; i++) {
        if (deck && seat(e.team)) fly(root, cardHTML(null, "tv"), deck, seat(e.team), { delay: d + i * 140, dur: 560, scale0: 0.63, scale1: 0.28, fade: true });
        later(d + i * 140, () => SND.flick());
      }
      if (e.count >= 2) {
        bumpSeat(root, e.team, "hit");
        if (e.why === "d2" || e.why === "w4") banner(root, `<span class="big">+${e.count}</span><small>${nm(ctx, ctx.team(e.team))} ${((_a = ctx.team(e.team)) == null ? void 0 : _a.pids.length) > 1 ? "roban" : "roba"} ${e.count} y pierde${((_b = ctx.team(e.team)) == null ? void 0 : _b.pids.length) > 1 ? "n" : ""} el turno</small>`, "plus " + e.why, 2200);
      }
      if (e.why === "d2") {
        ctx.SFX.whoosh();
        sayOnce(ctx, "ev:" + e.n, e.count > 2 && SAY_DRAW[e.count] ? SAY_DRAW[e.count] : "¡Roba dos!");
      }
      if (e.why === "w4") {
        ctx.SFX.slam();
        sayOnce(ctx, "ev:" + e.n, e.count > 4 && SAY_DRAW[e.count] ? SAY_DRAW[e.count] : "¡Comodín roba cuatro! ¡Uf!");
      }
      k++;
    } else if (e.k === "skip") {
      const sk = ((_c = e.teams) == null ? void 0 : _c.length) ? e.teams : [e.team];
      sk.forEach((x) => bumpSeat(root, x, "skipped"));
      const skn = sk.map((x) => nm(ctx, ctx.team(x))).join(" y "), skp = sk.length > 1 || ((_d = ctx.team(e.team)) == null ? void 0 : _d.pids.length) > 1;
      banner(root, `<span class="big">⦸${sk.length > 1 ? "×" + sk.length : ""}</span><small>¡Salta${sk.length > 1 ? "n " + sk.length + " turnos" : " turno"}! ${skn} ${skp ? "no juegan" : "no juega"}</small>`, "skip", 2e3);
      ctx.SFX.fail();
      sayOnce(ctx, "ev:" + e.n, sk.length > 2 ? "¡Saltan varios turnos!" : sk.length > 1 ? "¡Saltan dos turnos!" : "¡Salta turno!");
    } else if (e.k === "rev") {
      const even = (e.count || 1) % 2 === 0;
      banner(root, `<span class="big">⇄${even ? "×" + e.count : ""}</span><small>${even ? "¡Doble cambio: el sentido no cambia!" : "¡Cambio de sentido!"}${G.order.length === 2 ? " Vuelve a tirar" : ""}</small>`, "rev", 2e3);
      const ring = root.querySelector(".ctv-ring");
      ring == null ? void 0 : ring.classList.remove("flip");
      void (ring == null ? void 0 : ring.getBoundingClientRect());
      ring == null ? void 0 : ring.classList.add("flip");
      ctx.SFX.magic();
      sayOnce(ctx, "ev:" + e.n, even ? "¡Doble cambio de sentido! Todo sigue igual." : "¡Cambio de sentido!");
    } else if (e.k === "multi") {
      bumpSeat(root, e.team, "shout");
      banner(root, `<span class="big">✌️ ¡${(MULTI_NAME[e.count] || e.count + " cartas").toUpperCase()}!</span><small>${nm(ctx, ctx.team(e.team))} ${((_e = ctx.team(e.team)) == null ? void 0 : _e.pids.length) > 1 ? "tiran" : "tira"} ${e.count} cartas iguales de golpe</small>`, "multi", 2e3);
      ctx.SFX.ding();
      sayOnce(ctx, "ev:" + e.n, SAY_MULTI[Math.min(e.count, 4)] || SAY_MULTI[4]);
    } else if (e.k === "color") {
      const c = COLORS[e.color];
      banner(root, `<span class="ctv-cbig" style="--q:${c.hex}">${c.emoji}</span><small>¡Cambiamos a <b style="color:${c.hex}">${c.short.toLowerCase()}</b>!</small>`, "color", 2200);
      ctx.SFX.magic();
      const isW4 = list.some((x) => x.k === "draw" && x.why === "w4" && x.n > e.n - 3);
      if (!isW4) sayOnce(ctx, "ev:" + e.n, "¡Comodín! Cambio de color.");
      later(isW4 ? 2600 : 1400, () => sayOnce(ctx, "col:" + e.n, SAY_COLOR[e.color]));
    } else if (e.k === "ultima") {
      if (!e.pre) {
        bumpSeat(root, e.team, "shout");
        banner(root, `<span class="big ul">¡ÚLTIMA!</span><small>${ctx.teamAvs(ctx.team(e.team))} ${nm(ctx, ctx.team(e.team))} ${((_f = ctx.team(e.team)) == null ? void 0 : _f.pids.length) > 1 ? "solo tienen" : "solo tiene"} una carta</small>`, "ultima", 2300);
        ctx.SFX.ding();
        sayOnce(ctx, "ev:" + e.n, "¡Última carta!");
      }
    } else if (e.k === "catch") {
      bumpSeat(root, e.team, "hit");
      banner(root, `<span class="big">😱 ¡PILLADO!</span><small>${nm(ctx, ctx.team(e.by))} ${((_g = ctx.team(e.by)) == null ? void 0 : _g.pids.length) > 1 ? "han" : "ha"} pillado a ${nm(ctx, ctx.team(e.team))}: ${((_h = ctx.team(e.team)) == null ? void 0 : _h.pids.length) > 1 ? "roban" : "roba"} 2</small>`, "catch", 2600);
      ctx.SFX.fail();
      sayOnce(ctx, "ev:" + e.n, "¡Pillado! Roba dos cartas.");
    } else if (e.k === "shuffle") {
      SND.shuffle();
      sayOnce(ctx, "ev:" + e.n, "Barajamos las cartas del montón.");
      deck == null ? void 0 : deck.classList.remove("shuf");
      void (deck == null ? void 0 : deck.offsetWidth);
      deck == null ? void 0 : deck.classList.add("shuf");
    } else if (e.k === "timeout") {
      bumpSeat(root, e.team, "hit");
      sayOnce(ctx, "ev:" + e.n, "¡Se acabó el tiempo! Roba una carta.");
    } else if (e.k === "go") {
      ctx.SFX.go();
      sayOnce(ctx, "go:" + s.games, "¡Empieza la partida!");
    }
  }
}
function dealAnim(s, ctx, root) {
  const G = s.party;
  const deck = root.querySelector("#ctvDeck");
  const seats = [...root.querySelectorAll(".ctv-seat")];
  if (!deck || !seats.length) return;
  SND.shuffle();
  const per = Math.min(7, Math.max(2, Math.floor(28 / seats.length)));
  for (let r = 0; r < per; r++) seats.forEach((el, i) => {
    const d = 400 + (r * seats.length + i) * 55;
    fly(root, cardHTML(null, "tv"), deck, el, { delay: d, dur: 460, scale0: 0.63, scale1: 0.28, fade: true });
    later(d, () => SND.flick());
  });
  const pile = root.querySelector("#ctvPile .top");
  pile == null ? void 0 : pile.classList.add("flipin");
  void G;
}
function roundEndHTML(s, ctx) {
  const G = s.party, W = G.roundWin, wt = ctx.team(W.team), more = G.stage === "roundEnd", pl = wt.pids.length > 1;
  const others = G.order.filter((t) => t !== W.team).sort((a, b) => (W.from[b] || 0) - (W.from[a] || 0));
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  const many = others.length > 6;
  return `<div class="ctv-rend ${many ? "many" : ""}">
    <div class="ctv-rwin" style="--tc:${wt.color}">${ctx.teamAvs(wt, "big")}<div><div class="ctv-kick2">${G.rounds > 1 ? `Ronda ${G.round} de ${G.rounds}` : "Fin de la partida"}</div>
      <h1 class="title-font">${W.stuck ? `¡${nm(ctx, wt)} ${pl ? "tienen" : "tiene"} menos cartas!` : `¡${nm(ctx, wt)} ${pl ? "se quedan" : "se queda"} sin cartas!`}</h1>
      ${G.rounds > 1 ? `<p>${pl ? "Se llevan" : "Se lleva"} <b class="gold">${W.pts} puntos</b> con las cartas que les quedan a los demás</p>` : ""}</div></div>
    <div class="ctv-rbody">
      <div class="ctv-rleft">${others.map((t) => {
    const tm = ctx.team(t), h = W.hands[t] || [];
    return `<div class="ctv-rrow" style="--tc:${tm.color}">${ctx.teamAvs(tm)}<b>${nm(ctx, tm)}</b><div class="ctv-rcards">${h.slice(0, 14).map((c) => cardHTML(c, "xs")).join("")}${h.length > 14 ? `<span>+${h.length - 14}</span>` : ""}</div>${G.rounds > 1 ? `<em>${W.from[t] || 0} pts</em>` : `<em>${h.length} ${h.length === 1 ? "carta" : "cartas"}</em>`}</div>`;
  }).join("")}</div>
      ${G.rounds > 1 ? `<div class="ctv-rright"><h3>🏆 Puntos</h3>${rank.map((t, i) => `<div class="ctv-rsc ${t.id === W.team ? "w" : ""}" style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.score[t.id]}</em></div>`).join("")}</div>` : ""}
    </div>
    <div class="ctv-rnext">${more ? `Siguiente ronda en <span id="ctvNextCd"></span> s` : "🥁 ¡Vamos a ver el podio!"}</div>
  </div>`;
}
function kick(s) {
  const G = s.party;
  if (G.stage === "intro") return "Cómo se juega";
  return G.rounds > 1 ? `Ronda ${G.round} de ${G.rounds}` : "¡Última!";
}
function shell() {
  return `<div class="ctv">
    <div class="ctv-head"><span class="ctv-kick" id="ctvKick"></span><button class="btn ghost ctv-skip" id="ctvSkip"></button></div>
    <div class="ctv-stage" id="ctvStage"></div>
    <div class="ctv-fx" id="ctvFx"></div>
  </div>`;
}
export function render(s, prev, root, ctx) {
  var _a;
  const G = s.party;
  curS = s;
  const key = "cartas:" + s.games;
  let fresh = false;
  if (built !== key || !root.querySelector(".ctv")) {
    built = key;
    stageKey = "";
    lastEv = -1;
    seatKey = "";
    lastTop = null;
    lastColor = null;
    lastDir = null;
    roundKey = "";
    root.innerHTML = shell();
    fresh = true;
    root.querySelector("#ctvSkip").onclick = () => {
      var _a2;
      const S = curS.party;
      ctx.SFX.blip();
      ctx.act("skip", { id: ((_a2 = S.turn) == null ? void 0 : _a2.id) || null });
    };
  }
  const hold = (G.stage === "roundEnd" || G.stage === "done") && G.endedAt && stageKey.startsWith("table") && ctx.now() < G.endedAt + HOLD_MS;
  const tableStage = G.stage === "play" || G.stage === "deal" || hold;
  const sk = tableStage ? "table:" + G.round : G.stage + ":" + G.round + (G.stage === "intro" ? ":" + G.rounds : "");
  const stage = root.querySelector("#ctvStage");
  if (sk !== stageKey) {
    const was = stageKey;
    stageKey = sk;
    seatKey = "";
    lastTop = null;
    lastColor = null;
    lastDir = null;
    lastSec = -1;
    if (G.stage === "intro") {
      stage.innerHTML = introHTML(s, ctx);
      stage.querySelectorAll("[data-rounds]").forEach((b) => b.onclick = () => {
        ctx.SFX.blip();
        ctx.act("rounds", { v: Number(b.dataset.rounds) });
      });
      if (!was.startsWith("intro")) {
        sayOnce(ctx, s.games + ":i1", "¡Bienvenidos a Última! El juego de cartas de la familia.");
        sayOnce(ctx, s.games + ":i2", "Tira una carta del mismo color o del mismo número. Si no puedes, roba una.");
        sayOnce(ctx, s.games + ":i3", "Cuando te quede una sola carta, pulsa el botón Última. ¡Si te pillan, robas dos!");
        sayOnce(ctx, s.games + ":i4", "Si tienes varias cartas iguales, puedes tirarlas juntas. Y siempre puedes robar en vez de tirar.");
      }
    } else if (tableStage) {
      stage.innerHTML = tableHTML(s, ctx);
      updTable(s, ctx, root);
      const rk = s.games + ":" + G.round;
      if (rk !== roundKey && (G.stage === "deal" || !was.startsWith("table") && ctx.now() - (((_a = G.turn) == null ? void 0 : _a.sinceAt) || 0) < 5e3 && G.turnN <= 1)) {
        roundKey = rk;
        later(80, () => dealAnim(s, ctx, root));
        sayOnce(ctx, "deal:" + rk, G.round > 1 ? "¡Siguiente ronda!" : "¡Repartimos las cartas!");
      }
      roundKey = rk;
    } else if (G.stage === "roundEnd" || G.stage === "done") {
      stage.innerHTML = roundEndHTML(s, ctx);
      if (!fresh) {
        ctx.SFX.fanfare();
        ctx.confetti();
      }
      sayOnce(ctx, "rend:" + s.games + ":" + G.round, "¡Ronda terminada!");
    }
  }
  const sb = root.querySelector("#ctvSkip");
  const lab = G.stage === "intro" ? "▶️ Empezar ya" : G.stage === "roundEnd" && !hold ? "⏭️ Siguiente ronda" : G.stage === "deal" ? "▶️ Empezar" : "⏭️ Saltar turno";
  if (sb.dataset.t !== lab) {
    sb.dataset.t = lab;
    sb.textContent = lab;
  }
  sb.style.visibility = G.stage === "done" || hold ? "hidden" : "";
  const kk = kick(s), kEl = root.querySelector("#ctvKick");
  if (kEl.dataset.t !== kk) {
    kEl.dataset.t = kk;
    kEl.textContent = kk;
  }
  if (tableStage) {
    updTable(s, ctx, root);
    handleEvents(s, ctx, root, fresh);
  } else if (lastEv < 0 || G.stage !== "intro") lastEv = G.evN || 0;
  if (s.paused) return;
  if (G.stage === "intro") {
    const e = root.querySelector("#ctvIntroCd");
    if (e) e.textContent = `empezamos en ${secs(G.introEndsAt, ctx)} s`;
  }
  if (G.stage === "roundEnd") {
    const e = root.querySelector("#ctvNextCd");
    if (e) e.textContent = secs(G.nextAt, ctx);
  }
}
export function music(s) {
  var _a;
  const st = (_a = s.party) == null ? void 0 : _a.stage;
  return st === "intro" ? "ambient" : st === "play" || st === "deal" ? "lobby" : "ambient";
}
export function stop() {
  timers.forEach(clearTimeout);
  timers = [];
  banTimers.forEach(clearTimeout);
  banTimers = [];
  bannerFree = 0;
  built = "";
  stageKey = "";
  seatKey = "";
  lastEv = -1;
  lastTop = null;
  lastColor = null;
  lastDir = null;
  roundKey = "";
  said = /* @__PURE__ */ new Set();
}
export function overBody(s, ctx) {
  const G = s.party;
  if (G.rounds === 1) {
    const rank2 = [...G.order].sort((a, b) => {
      var _a, _b, _c, _d, _e, _f;
      return ((_c = (_b = (_a = G.roundWin) == null ? void 0 : _a.hands[a]) == null ? void 0 : _b.length) != null ? _c : 0) - ((_f = (_e = (_d = G.roundWin) == null ? void 0 : _d.hands[b]) == null ? void 0 : _e.length) != null ? _f : 0);
    }).map((id) => ctx.team(id));
    return `<div class="pt-rank">${rank2.map((t, i) => {
      var _a, _b, _c;
      const n = (_c = (_b = (_a = G.roundWin) == null ? void 0 : _a.hands[t.id]) == null ? void 0 : _b.length) != null ? _c : 0;
      return `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${n === 0 ? "🏆 sin cartas" : `${n} carta${n === 1 ? "" : "s"}`}</em></div>`;
    }).join("")}</div>`;
  }
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  return `<div class="pt-rank">${rank.map((t) => `<div style="--tc:${t.color}"><span>${1 + rank.filter((x) => G.score[x.id] > G.score[t.id]).length}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.score[t.id]} puntos · ${G.wins[t.id]} ronda${G.wins[t.id] === 1 ? "" : "s"}</em></div>`).join("")}</div>`;
}
void VALUES;
void COLOR_IDS;
