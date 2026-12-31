import { CATS } from "./mimica-data.js";
export const tick = true;
let curS = null, built = "", stageKey = "", scoreKey = "", doneKey = "", lastSec = -1, said = /* @__PURE__ */ new Set(), seenHits = /* @__PURE__ */ new Set(), lastCat = "", timers = [];
const cat = (id) => CATS[id] || { name: "?", emoji: "❓" };
const secs = (at, ctx) => Math.max(0, Math.ceil((at - ctx.now()) / 1e3));
function sayOnce(ctx, key, text) {
  if (said.has(key)) return;
  said.add(key);
  ctx.say(text);
}
const av = (ctx, pid, cls = "") => {
  const p = ctx.P(pid);
  return p ? ctx.avatar(p, ctx.photos, cls) : "";
};
const nm = (ctx, pid) => {
  var _a;
  return ctx.esc(((_a = ctx.P(pid)) == null ? void 0 : _a.name) || "?");
};
const RES = { ok: "✅", pass: "⏭️", time: "⏰" };
function shell() {
  return `<div class="mmt">
    <div class="mmt-main">
      <div class="mmt-head"><span class="mmt-kick" id="mmtKick"></span><button class="btn ghost mmt-skip" id="mmtSkip">⏭️ Saltar turno</button></div>
      <div class="mmt-stage" id="mmtStage"></div>
    </div>
    <aside class="mmt-side"><div class="mmt-side-t title-font">🏆 Marcador</div><div id="mmtScore" class="mmt-score"></div></aside>
  </div>`;
}
function guessLine(s, ctx, T) {
  const G = s.party, tm = ctx.team(T.team);
  if (G.teamMode === "parelles") {
    const mates = tm.pids.filter((id) => id !== T.actor);
    return `${mates.length > 1 ? "Adivinan" : "Adivina"} ${mates.map((id) => `${av(ctx, id, "mmt-mini")}<b>${nm(ctx, id)}</b>`).join(" y ")}`;
  }
  return "🗣️ Todos pueden adivinar: ¡gritad la respuesta!";
}
function introHTML(s, ctx) {
  const G = s.party, solo = G.teamMode !== "parelles", nx = G.next;
  return `<div class="mmt-intro">
    <div class="mmt-logo">🤫</div><h1 class="title-font">Mímica</h1>
    <div class="mmt-rules">
      <div><span>📱</span><p>Quien hace mímica ve la palabra en <b>su móvil</b>. ¡Nadie más la ve!</p></div>
      <div><span>🤐</span><p>Prohibido hablar o hacer ruidos: ¡solo gestos! <b>60 segundos</b> para hacer adivinar todas las que podáis.</p></div>
      <div><span>${solo ? "🙋" : "👫"}</span><p>${solo ? "Adivina cualquiera: <b>+1</b> para quien la acierta y <b>+1</b> para quien hace la mímica." : "Solo adivina <b>tu pareja</b>: cada acierto, <b>+1</b> para el equipo."}</p></div>
      <div><span>⏭️</span><p>Si una es demasiado difícil, se puede <b>pasar</b> (3 veces por turno).</p></div>
    </div>
    <div class="mmt-first">${nx ? `Empieza ${av(ctx, nx.actor, "mmt-mid")}<b>${nm(ctx, nx.actor)}</b>` : ""} · <span id="mmtIntroCd"></span></div>
  </div>`;
}
function readyHTML(s, ctx) {
  const T = s.party.turn, tm = ctx.team(T.team);
  return `<div class="mmt-ready" style="--tc:${tm.color}">
    <div class="mmt-ready-l">${av(ctx, T.actor, "mmt-huge")}<div class="mmt-who"><b>${nm(ctx, T.actor)}</b> hace mímica</div>${s.party.teamMode === "parelles" ? ctx.teamChip(tm) : ""}<div class="mmt-guess">${guessLine(s, ctx, T)}</div></div>
    <div class="mmt-ready-r"><div class="mmt-prep title-font">Preparados…</div><div class="mmt-big" id="mmtReadyN"></div><div class="mmt-hush">🤐 Recordad: ¡sin hablar!</div></div>
  </div>`;
}
function playHTML(s, ctx) {
  const T = s.party.turn, tm = ctx.team(T.team);
  return `<div class="mmt-play" style="--tc:${tm.color}">
    <div class="mmt-actor">${av(ctx, T.actor, "mmt-huge")}<div class="mmt-who"><b>${nm(ctx, T.actor)}</b> hace mímica 🤫</div>${s.party.teamMode === "parelles" ? ctx.teamChip(tm) : ""}<div class="mmt-guess">${guessLine(s, ctx, T)}</div></div>
    <div class="mmt-center">
      <div class="mmt-clock" id="mmtClock"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" class="bg"/><circle cx="50" cy="50" r="45" class="fg" id="mmtRing"/></svg><b id="mmtSec"></b></div>
      <div class="mmt-cat" id="mmtCat"></div>
    </div>
    <div class="mmt-stats">
      <div class="mmt-hits"><small>Aciertos</small><b id="mmtHits">0</b></div>
      <div class="mmt-pass" id="mmtPass"></div>
      <div class="mmt-pop" id="mmtPop"></div>
    </div>
    <div class="mmt-done" id="mmtDone"></div>
  </div>`;
}
function wordCard(w, ctx, k) {
  return `<div class="mmt-w ${w.res}" style="animation-delay:${(k * 0.07).toFixed(2)}s"><span class="e">${w.emoji}</span><span class="t">${ctx.esc(w.t)}</span><span class="r">${RES[w.res] || ""}</span>${w.by ? `<span class="by">${av(ctx, w.by, "mmt-mini")}${nm(ctx, w.by)}</span>` : ""}</div>`;
}
function recapHTML(s, ctx) {
  const G = s.party, T = G.turn, tm = ctx.team(T.team), nx = G.next;
  const last = !nx;
  const nextLine = last ? "🏁 ¡Era el último turno!" : `Ahora le toca a ${av(ctx, nx.actor, "mmt-mid")}<b>${nm(ctx, nx.actor)}</b> · ¡prepárate! <span id="mmtNextCd"></span>`;
  if (T.skipped) {
    return `<div class="mmt-recap skip"><div class="mmt-zz">${T.skipped === "off" ? "😴" : "⏭️"}</div>
      <h1 class="title-font">${T.skipped === "off" ? `${nm(ctx, T.actor)} no está…` : "Turno saltado"}</h1>
      <p class="mmt-sub">¡Pasamos al siguiente!</p><div class="mmt-next">${nextLine}</div></div>`;
  }
  const words = T.done || [];
  const ok = words.filter((w) => w.res === "ok").length;
  return `<div class="mmt-recap" style="--tc:${tm.color}">
    <div class="mmt-rhead">${av(ctx, T.actor, "mmt-mid")}<div><h1 class="title-font">¡Se acabó el tiempo!</h1>
      <p class="mmt-sub"><b>${nm(ctx, T.actor)}</b> ${ok === 0 ? "no ha hecho adivinar ninguna 😅" : `ha hecho adivinar <b class="gold">${ok}</b> ${ok === 1 ? "palabra" : "palabras"}${ok >= 6 ? " 🔥" : ""}`}</p></div></div>
    <div class="mmt-words ${words.length > 8 ? "many" : ""} ${words.length > 14 ? "lots" : ""}">${words.length ? words.map((w, k) => wordCard(w, ctx, k)).join("") : '<p class="mmt-sub">Ninguna palabra…</p>'}</div>
    <div class="mmt-next">${nextLine}</div></div>`;
}
function doneHTML() {
  return `<div class="mmt-intro"><div class="mmt-logo">🥁</div><h1 class="title-font">¡Se acabó la mímica!</h1><p class="mmt-sub">Vamos a ver quién ha ganado…</p></div>`;
}
function scoreHTML(s, ctx) {
  const G = s.party, T = G.turn;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  return rank.map((t) => `<div class="mmt-st ${T && T.team === t.id && G.stage !== "done" ? "cur" : ""}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><span>${G.score[t.id]}</span></div>`).join("");
}
function kick(s) {
  const G = s.party, T = G.turn;
  if (G.stage === "intro") return `${G.rounds} ${G.rounds > 1 ? "rondas" : "ronda"} · ${G.total} turnos`;
  if (G.stage === "done" || !T) return "Final";
  return `Ronda ${T.round} de ${G.rounds} · Turno ${T.n + 1} de ${G.total}`;
}
function updPlay(s, ctx, root) {
  const T = s.party.turn;
  const left = Math.max(0, T.endsAt - ctx.now()), sec = Math.ceil(left / 1e3);
  const secEl = root.querySelector("#mmtSec"), ring = root.querySelector("#mmtRing"), clock = root.querySelector("#mmtClock");
  if (secEl) secEl.textContent = T.graceAt && left <= 0 ? "⏰" : sec;
  if (ring) ring.style.strokeDashoffset = String(283 * (1 - left / 6e4));
  clock == null ? void 0 : clock.classList.toggle("hurry", sec <= 10);
  if (sec <= 5 && sec > 0 && sec !== lastSec) {
    lastSec = sec;
    ctx.SFX.tick();
  }
  const catEl = root.querySelector("#mmtCat");
  const ck = T.picking ? "picking" : T.cat ? `${T.cat}:${T.nWords}` : "none";
  if (catEl && ck !== lastCat) {
    lastCat = ck;
    if (T.picking) catEl.innerHTML = `<div class="mmt-catin pick"><span class="e">🙋</span><div><small>¡Acertado!</small><b>¿Quién lo ha adivinado?</b></div></div>`;
    else if (T.cat) {
      const c = cat(T.cat);
      catEl.innerHTML = `<div class="mmt-catin"><span class="e">${c.emoji}</span><div><small>Categoría</small><b>${c.name}</b></div></div>`;
    } else catEl.innerHTML = "";
  }
  const h = root.querySelector("#mmtHits");
  if (h && h.textContent !== String(T.hits)) h.textContent = T.hits;
  const p = root.querySelector("#mmtPass");
  if (p) {
    const l = T.maxPass - T.passes;
    const v = `⏭️ ${l === 0 ? "Ya no puede pasar" : `Puede pasar ${l} ${l === 1 ? "vez" : "veces"}`}`;
    if (p.dataset.t !== v) {
      p.dataset.t = v;
      p.textContent = v;
    }
  }
  const words = T.done || [];
  const dk = T.id + ":" + words.length;
  if (dk !== doneKey) {
    doneKey = dk;
    const box = root.querySelector("#mmtDone");
    if (box) box.innerHTML = words.slice(-8).map((w) => `<span class="mmt-chip ${w.res}">${RES[w.res]} ${ctx.esc(w.t)}${w.by ? ` <i>${nm(ctx, w.by)}</i>` : ""}</span>`).join("");
    const lastW = words[words.length - 1], key = T.id + ":" + words.length;
    if (lastW && !seenHits.has(key)) {
      seenHits.add(key);
      const pop = root.querySelector("#mmtPop");
      if (lastW.res === "ok") {
        ctx.SFX.ding();
        if (pop) {
          pop.innerHTML = `<span class="ok">+1${lastW.by ? ` ${av(ctx, lastW.by, "mmt-mini")}` : ""}</span>`;
          restart(pop);
        }
        h == null ? void 0 : h.classList.remove("bump");
        void (h == null ? void 0 : h.offsetWidth);
        h == null ? void 0 : h.classList.add("bump");
        if (T.hits % 5 === 0) ctx.confetti();
      } else if (lastW.res === "pass") {
        ctx.SFX.whoosh();
        if (pop) {
          pop.innerHTML = '<span class="pass">¡Pasa!</span>';
          restart(pop);
        }
      }
    }
  }
}
function restart(el) {
  el.classList.remove("go");
  void el.offsetWidth;
  el.classList.add("go");
}
export function render(s, prev, root, ctx, { tick: isTick }) {
  const G = s.party, T = G.turn;
  const key = "mim:" + s.games;
  curS = s;
  if (built !== key || !root.querySelector(".mmt")) {
    built = key;
    stageKey = "";
    scoreKey = "";
    doneKey = "";
    lastCat = "";
    root.innerHTML = shell();
    root.querySelector("#mmtSkip").onclick = () => {
      var _a;
      const S = curS.party;
      ctx.SFX.blip();
      ctx.act("skip", { id: ((_a = S.turn) == null ? void 0 : _a.id) || null });
    };
  }
  const sk = `${G.stage}:${(T == null ? void 0 : T.id) || ""}`;
  const stage = root.querySelector("#mmtStage");
  if (sk !== stageKey) {
    stageKey = sk;
    lastSec = -1;
    lastCat = "";
    doneKey = "";
    if (G.stage === "intro") {
      stage.innerHTML = introHTML(s, ctx);
      sayOnce(ctx, s.games + ":intro", "¡Bienvenidos a la mímica! ¡Quien hace mímica no puede hablar ni hacer ruidos!");
    } else if (G.stage === "ready") {
      stage.innerHTML = readyHTML(s, ctx);
      ctx.SFX.drum();
      sayOnce(ctx, T.id + ":ready", "Preparados…");
    } else if (G.stage === "play") {
      stage.innerHTML = playHTML(s, ctx);
      (T.done || []).forEach((_, i) => seenHits.add(T.id + ":" + (i + 1)));
      if (ctx.now() - T.startAt < 4e3) {
        ctx.SFX.go();
        sayOnce(ctx, T.id + ":go", "¡Silencio! ¡Empieza la mímica!");
      }
    } else if (G.stage === "recap") {
      stage.innerHTML = recapHTML(s, ctx);
      if (T.skipped) {
        ctx.SFX.fail();
        if (T.skipped === "off") sayOnce(ctx, T.id + ":off", "No está… ¡pasamos al siguiente!");
      } else {
        ctx.SFX.slam();
        sayOnce(ctx, T.id + ":end", "¡Se acabó el tiempo!");
        if (T.hits >= 6) timers.push(setTimeout(() => {
          ctx.SFX.fanfare();
          sayOnce(ctx, T.id + ":great", "¡Increíble! ¡Qué máquina!");
        }, 2200));
      }
    } else if (G.stage === "done") {
      stage.innerHTML = doneHTML();
      ctx.SFX.drum();
      sayOnce(ctx, s.games + ":done", "¡Se acabó la mímica! ¡Vamos a ver quién ha ganado!");
    }
    const sb = root.querySelector("#mmtSkip");
    sb.textContent = G.stage === "intro" ? "▶️ Empezar ya" : G.stage === "recap" ? "⏭️ Siguiente" : "⏭️ Saltar turno";
    sb.style.visibility = G.stage === "done" ? "hidden" : "";
  }
  root.querySelector("#mmtKick").textContent = kick(s);
  const sc = scoreHTML(s, ctx);
  if (sc !== scoreKey) {
    scoreKey = sc;
    root.querySelector("#mmtScore").innerHTML = sc;
  }
  if (s.paused) return;
  if (G.stage === "intro") {
    const e = root.querySelector("#mmtIntroCd");
    if (e) e.textContent = `empezamos en ${secs(G.introEndsAt, ctx)} s`;
  } else if (G.stage === "ready") {
    const e = root.querySelector("#mmtReadyN"), n = secs(T.startAt, ctx);
    if (e && e.dataset.t !== String(n || "🤫")) {
      e.dataset.t = String(n || "🤫");
      e.textContent = n || "🤫";
      restart(e);
      if (n > 0 && n <= 5) ctx.SFX.tick();
    }
  } else if (G.stage === "play") updPlay(s, ctx, root);
  else if (G.stage === "recap") {
    const e = root.querySelector("#mmtNextCd");
    if (e && T.nextAt) e.textContent = `(${secs(T.nextAt, ctx)} s)`;
  }
  void isTick;
  void prev;
}
export function music(s) {
  var _a;
  return ((_a = s.party) == null ? void 0 : _a.stage) === "play" ? "intrigue" : "ambient";
}
export function stop() {
  timers.forEach(clearTimeout);
  timers = [];
  built = "";
  stageKey = "";
  scoreKey = "";
  doneKey = "";
  lastCat = "";
  lastSec = -1;
  said = /* @__PURE__ */ new Set();
  seenHits = /* @__PURE__ */ new Set();
}
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.score[b.id] - G.score[a.id]);
  return `<div class="pt-rank">${rank.map((t) => {
    var _a;
    return `<div style="--tc:${t.color}"><span>${1 + rank.filter((x) => G.score[x.id] > G.score[t.id]).length}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>${G.score[t.id]} punto${G.score[t.id] === 1 ? "" : "s"}${G.teamMode !== "parelles" && ((_a = G.guessed) == null ? void 0 : _a[t.pids[0]]) ? ` · 🙋 ${G.guessed[t.pids[0]]} adivinada${G.guessed[t.pids[0]] === 1 ? "" : "s"}` : ""}</em></div>`;
  }).join("")}</div>`;
}
