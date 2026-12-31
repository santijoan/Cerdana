import { FACTIONS, NEUTRAL, R, REGIONS, U, UNITS, EVENTS, CFG, ROLES, TERR, BUILD, SAY_TUT, SAY_MODE, SAY_ROLES, SAY_FIXED, SAY_CONQ, SAY_DEF, SAY_ROUND, regionSay, sum5, T as TM } from "./conquista-data.js";
import { mountMap, updateMap, marchArrows, clearFx, floaters, flash, villageSVG, baseImg, sideColor, sideFac } from "./conquista-map.js";
import { playBattle } from "./conquista-battle.js";
import { SFX } from "./conquista-sfx.js";
import { isLite } from "../tv-lite.js";
import { isSpeaking, audioPrefs } from "../tv-audio.js";
export const tick = true;
let curS = null, news = [], built = "", M = null, snap = null, stageKey = "", said = /* @__PURE__ */ new Set(), timers = [], battle = null, battleIdx = -1, lastSide = "", lastTop = "", tutStep = -1, tutTimer = null, overKey = "", lastCd = -1, rumorKey = "";
const later = (ms, f) => timers.push(setTimeout(f, ms));
const secs = (at, ctx) => Math.max(0, Math.ceil((at - ctx.now()) / 1e3));
function sayOnce(ctx, key, ...t) {
  if (said.has(key)) return;
  said.add(key);
  ctx.say(...t);
}
const facName = (s, side) => {
  var _a;
  return side === "ai" ? "La Horda de Ceniza" : side === "n" ? "Los aldeanos" : ((_a = FACTIONS[s.party.fac[side]]) == null ? void 0 : _a.name) || "?";
};
const STAGE = { intro: "📖 Cómo se juega", event: "📜 Noticias del reino", harvest: "🌾 Cosecha", plan: "📱 Planificad en el móvil", march: "🥁 ¡Los ejércitos marchan!", battle: "⚔️ Batallas", summary: "📜 Resumen de la ronda", final: "🏆 Fin de la guerra" };
export function stop() {
  timers.forEach(clearTimeout);
  timers = [];
  battle == null ? void 0 : battle.stop();
  battle = null;
  clearInterval(tutTimer);
  tutTimer = null;
  built = "";
}
export function music(s) {
  const G = s.party;
  if (G.stage === "intro") return "ambient";
  if (G.stage === "march" || G.stage === "battle") return "battle";
  if (G.cfg.mode === "alianza" && G.woke && G.own.ceniza === "ai") return "shadow";
  return "war";
}
function skeleton(root) {
  root.innerHTML = `<div class="cq">
    <div class="cq-main"><div class="cq-mapwrap"><div class="cq-scale"></div><div class="cq-rumor"></div></div>
      <div class="cq-top"><div class="cq-tl"></div><div class="cq-stage"></div><div class="cq-tbtn"><button class="cq-b" id="cqEnd">⏩ Terminar planificación</button><button class="cq-b" id="cqNext">⏭️ Saltar</button></div></div>
      <div class="cq-banner"></div></div>
    <aside class="cq-side"></aside>
    <div class="cq-over"></div>
    <div class="cq-battle"></div>
  </div>`;
}
function fit(root) {
  const wrap = root.querySelector(".cq-mapwrap"), sc = root.querySelector(".cq-scale");
  if (!wrap || !sc) return;
  const k = Math.min(wrap.clientWidth / 1600, wrap.clientHeight / 900);
  sc.style.transform = `translate(${(wrap.clientWidth - 1600 * k) / 2}px,${(wrap.clientHeight - 900 * k) / 2}px) scale(${k})`;
  sc._k = k;
}
let resizeHooked = false;
export function render(s, prev, root, ctx, { tick: isTick } = {}) {
  const G = s.party;
  curS = s;
  const key = "cq:" + s.games;
  if (built !== key || !root.querySelector(".cq")) {
    stop();
    built = key;
    news = [];
    said = /* @__PURE__ */ new Set();
    stageKey = "";
    snap = null;
    battleIdx = -1;
    lastSide = "";
    lastTop = "";
    overKey = "";
    tutStep = -1;
    rumorKey = "";
    skeleton(root);
    M = mountMap(root.querySelector(".cq-scale"));
    root.querySelector("#cqNext").onclick = () => {
      battle == null ? void 0 : battle.stop();
      battle = null;
      ctx.act("next");
    };
    root.querySelector("#cqEnd").onclick = () => ctx.act("endPlan");
    if (!resizeHooked) {
      resizeHooked = true;
      window.addEventListener("resize", () => {
        const r = document.querySelector("#party");
        if (r && built) fit(r);
      });
    }
    requestAnimationFrame(() => fit(root));
  }
  if (!isTick) {
    if (G.stage === "plan" || G.stage === "harvest" || G.stage === "event" || G.stage === "intro") snap = { own: G.own, army: G.army, bld: G.bld };
    const view = (G.stage === "march" || G.stage === "battle") && snap ? { ...s, party: { ...G, own: snap.own, army: snap.army, bld: snap.bld } } : s;
    updateMap(M, view, ctx, G.stage === "march");
    sidebar(s, root, ctx);
    onStage(s, root, ctx);
    rumor(s, root);
    if (G.stage === "intro") root.querySelectorAll(".cq-cfg").forEach((b) => b.classList.toggle("on", G.cfg[b.dataset.k] === b.dataset.v));
  }
  topbar(s, root, ctx);
  if (G.stage === "battle") runBattles(s, root, ctx);
  if (G.stage === "plan") {
    const left = secs(G.endsAt, ctx);
    if (left !== lastCd) {
      lastCd = left;
      if (left === 10) {
        sayOnce(ctx, "ten" + G.round, SAY_FIXED.ten);
        SFX.drums(2);
      }
      if (left <= 5 && left > 0) SFX.tick();
    }
  }
  if (G.stage === "intro") {
    const cd = root.querySelector("#cqIntroCd");
    if (cd) cd.textContent = secs(G.introEndsAt, ctx) + " s";
  }
}
function topbar(s, root, ctx) {
  const G = s.party;
  const cd = G.stage === "plan" ? secs(G.endsAt, ctx) : null;
  const html = `<span class="cq-logo">🏰</span><b>Reinos de Olivaria</b><span class="cq-rd">${G.stage === "intro" ? CFG.mode[G.cfg.mode] : `Ronda <b>${Math.max(1, G.round)}</b>/${G.rounds}${G.round === G.rounds && G.stage !== "final" ? " · <em>¡Última!</em>" : ""}`}</span>`;
  const stg = `<span>${STAGE[G.stage] || ""}</span>${cd !== null ? `<b class="cq-cd ${cd <= 10 ? "hot" : ""}">⏱️ ${cd}</b>` : ""}`;
  const k = html + stg;
  if (k !== lastTop) {
    lastTop = k;
    root.querySelector(".cq-tl").innerHTML = html;
    root.querySelector(".cq-stage").innerHTML = stg;
  }
  root.querySelector("#cqEnd").style.display = G.stage === "plan" && ctx.now() - G.stageAt > 15e3 ? "" : "none";
  root.querySelector("#cqNext").style.display = ["march", "battle", "summary", "event", "harvest"].includes(G.stage) ? "" : "none";
}
function teamPanel(s, t, ctx) {
  var _a, _b;
  const G = s.party, fac = G.fac[t.id], F = FACTIONS[fac];
  const tr = G.treas[t.id] || [0, 0, 0];
  const regs = Object.values(G.own).filter((o) => o === t.id).length;
  const army = Object.keys(G.own).filter((r) => G.own[r] === t.id).reduce((a, r) => a + sum5(G.army[r]), 0);
  const rdy = ((_a = G.ready) == null ? void 0 : _a[t.id]) || [];
  const auto = (_b = G.auto) == null ? void 0 : _b[t.id];
  const mem = t.pids.map((pid) => {
    const p = ctx.P(pid);
    if (!p) return "";
    const ok = rdy.includes(pid);
    const role = ROLES[G.roles[pid]];
    return `<span class="cq-mem ${ok ? "ok" : ""} ${p.connected === false ? "off" : ""}">${ctx.avatar(p, ctx.photos)}<i>${G.stage === "plan" ? ok ? "✅" : "✍️" : (role == null ? void 0 : role.e) || ""}</i></span>`;
  }).join("");
  return `<div class="cq-team" style="--tc:${F.color};--td:${F.dark}">
    <div class="cq-tb"><span class="cq-temb">${F.emblem}</span><div class="cq-tn"><b>${ctx.esc(F.name)}</b><small>${F.people}</small></div><span class="cq-gl" title="Gloria">${G.cfg.mode === "reinos" ? `👑${G.glory[t.id] || 0}` : `⭐${G.glory[t.id] || 0}`}</span></div>
    <div class="cq-tm">${mem || '<small class="muted">Nadie: juega solo</small>'}${auto ? '<span class="cq-auto">🤖 piloto automático</span>' : ""}</div>
    <div class="cq-tr"><span>🌾${tr[0]}</span><span>🪵${tr[1]}</span><span>🪙${tr[2]}</span><span title="Regiones">🗺️${regs}</span><span title="Soldados">⚔️${army}</span></div>
  </div>`;
}
function sidebar(s, root, ctx) {
  var _a;
  const G = s.party;
  const aiRegs = (_a = G.aiCount) != null ? _a : Object.values(G.own).filter((o) => o === "ai").length;
  const aiArmy = Object.keys(G.own).filter((r) => G.own[r] === "ai").reduce((a, r) => a + sum5(G.army[r]), 0);
  const sombra = Math.min(100, Math.round(aiRegs / 14 * 100));
  const horde = `<div class="cq-team horde ${G.hordeDown ? "down" : ""}" style="--tc:${FACTIONS.ceniza.color};--td:${FACTIONS.ceniza.dark}">
    <div class="cq-tb"><span class="cq-temb">💀</span><div class="cq-tn"><b>La Horda de Ceniza</b><small>${G.hordeDown ? "Derrotada" : G.cfg.mode === "alianza" ? G.woke ? "👁️ El Señor Oscuro ha despertado" : "El Señor Oscuro duerme…" : "Ataca a todos los reinos"}</small></div>${G.cfg.mode === "reinos" ? `<span class="cq-gl">👑${G.glory.ai || 0}</span>` : ""}</div>
    <div class="cq-tr"><span>🗺️${aiRegs}</span><span>⚔️${aiArmy}</span>${G.waveWarn ? '<span class="cq-warn">🥁 ¡Oleada en camino!</span>' : ""}</div>
    ${G.cfg.mode === "alianza" ? `<div class="cq-sombra"><span>🌑 Sombra</span><div class="cq-bar"><i style="transform:scaleX(${sombra / 100})"></i></div><b>${aiRegs}/14</b></div>` : ""}
  </div>`;
  const ev = G.event && EVENTS[G.event.id];
  const evc = ev ? `<div class="cq-evs"><span>${ev.e}</span><div><b>${ev.name}</b><small>${ev.d}</small></div></div>` : "";
  const goal = G.cfg.mode === "alianza" ? "🎯 <b>Conquistad la Torre de Ceniza</b> antes de la última ronda" : "🎯 Gana el reino con <b>más gloria 👑</b> al final";
  const next = G.cfg.mode === "alianza" && !G.woke ? `<div class="cq-next">👁️ El Señor Oscuro despertará en la ronda ${Math.ceil(G.rounds * 0.5)}</div>` : "";
  const nw = news.length && G.stage !== "summary" ? `<div class="cq-news"><b>📜 Ronda ${news.r}</b>${news.map((x) => `<div style="--tc:${x.c}">${x.t}</div>`).join("")}</div>` : "";
  const html = `<div class="cq-mode">${CFG.mode[G.cfg.mode]} · ${CFG.diff[G.cfg.diff]}</div><div class="cq-goal">${goal}</div>${G.teams.map((t) => teamPanel(s, t, ctx)).join("")}${horde}${evc}${next}${nw}
    <div class="cq-legend"><span>🛡️ vence a 🐎</span><span>🐎 vence a 🏹</span><span>🏹 vence a 🛡️</span><span>🪨 rompe 🧱</span></div>`;
  if (html !== lastSide) {
    lastSide = html;
    root.querySelector(".cq-side").innerHTML = html;
  }
}
function rumor(s, root) {
  const G = s.party, el = root.querySelector(".cq-rumor");
  const k = G.stage === "plan" && G.rumor ? G.rumor : "";
  if (k === rumorKey) return;
  rumorKey = k;
  if (!k) {
    el.innerHTML = "";
    return;
  }
  const sc = root.querySelector(".cq-scale")._k || 0.9, wrap = root.querySelector(".cq-mapwrap");
  const ox = (wrap.clientWidth - 1600 * sc) / 2, oy = (wrap.clientHeight - 900 * sc) / 2;
  el.innerHTML = `<div class="cq-eye" style="left:${ox + R[k].x * sc}px;top:${oy + (R[k].y - 20) * sc}px">👁️<small>La Horda mira hacia aquí</small></div>`;
}
function onStage(s, root, ctx) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  const G = s.party;
  const k = G.stage + ":" + G.round;
  if (k === stageKey) return;
  const was = stageKey;
  stageKey = k;
  const over = root.querySelector(".cq-over"), ban = root.querySelector(".cq-banner"), bat = root.querySelector(".cq-battle");
  timers.forEach(clearTimeout);
  timers = [];
  if (G.stage !== "intro") {
    clearInterval(tutTimer);
    tutTimer = null;
  }
  if (G.stage !== "battle") {
    battle == null ? void 0 : battle.stop();
    battle = null;
    battleIdx = -1;
    bat.classList.remove("on");
    bat.innerHTML = "";
  }
  if (G.stage !== "march") clearFx(M);
  over.className = "cq-over";
  over.innerHTML = "";
  ban.className = "cq-banner";
  ban.innerHTML = "";
  const fresh = ctx.now() - (G.stageAt || 0) < 2500;
  if (G.stage === "intro") return intro(s, root, ctx);
  if (G.stage === "event") {
    const ev = EVENTS[G.event.id];
    over.className = "cq-over on ev";
    over.innerHTML = `<div class="cq-card"><div class="cq-ck">Ronda ${G.round} · ${ctx.esc(SAY_ROUND.replace(/[¡!]/g, ""))}</div><div class="cq-ce">${ev.e}</div><h2 class="title-font">${ev.name}</h2><p>${ev.d}</p></div>`;
    if (fresh) {
      SFX.card();
      ctx.say(SAY_ROUND, ev.say);
    }
    return;
  }
  if (G.stage === "harvest") {
    banner(ban, `Ronda ${G.round} de ${G.rounds}`, G.round === 1 ? "Primera ronda: ¡construid y reclutad!" : "🌾 ¡Recoged la cosecha!");
    const list = [];
    for (const t of G.teams) {
      const inc = (_a = G.inc) == null ? void 0 : _a[t.id];
      const c = FACTIONS[G.fac[t.id]] && R[G.fac[t.id]];
      if (!inc || !c || G.own[c.id] !== t.id) continue;
      list.push({ x: c.x, y: c.y - 70, html: `<span style="--tc:${FACTIONS[G.fac[t.id]].color}">${inc[0] ? `+${inc[0]}🌾 ` : ""}${inc[1] ? `+${inc[1]}🪵 ` : ""}${inc[2] ? `+${inc[2]}🪙` : ""}</span>` });
    }
    if (((_b = G.inc) == null ? void 0 : _b.wave) && G.own.ceniza === "ai") list.push({ x: R.ceniza.x, y: R.ceniza.y - 70, html: `<span style="--tc:#7048e8">🥁 +${G.inc.wave} orcos</span>` });
    floaters(M, list.slice(0, isLite() ? 6 : 12));
    if (fresh) {
      SFX.coins();
      later(600, () => SFX.coins());
      ctx.say(G.round === 1 ? SAY_FIXED.first : G.round === G.rounds ? SAY_FIXED.last : SAY_FIXED.harvest);
      if ((_c = G.inc) == null ? void 0 : _c.wave) later(1500, () => SFX.drums(6));
    }
    return;
  }
  if (G.stage === "plan") {
    banner(ban, "📱 ¡A planear!", "Construid, reclutad y mandad a vuestros ejércitos desde el móvil", "small");
    later(3500, () => {
      ban.className = "cq-banner";
    });
    if (fresh) {
      const parts = [SAY_FIXED.plan];
      if (G.rumor) parts.push(SAY_FIXED.rumor, regionSay(G.rumor));
      ctx.say(...parts);
      if (G.waveWarn) later(4e3, () => {
        SFX.drums(8);
        ctx.say(SAY_FIXED.drums);
      });
      if (G.woke && G.cfg.mode === "alianza" && G.round === Math.ceil(G.rounds * 0.5)) later(1200, () => {
        SFX.roar();
        ctx.say(SAY_FIXED.wake);
        banner(ban, "👁️ ¡El Señor Oscuro despierta!", "Sale de la Torre de Ceniza con su ejército");
        later(4500, () => {
          ban.className = "cq-banner";
        });
      });
    }
    return;
  }
  if (G.stage === "march") {
    const res = G.res;
    if ((_d = res == null ? void 0 : res.moves) == null ? void 0 : _d.length) {
      marchArrows(M, s, res.moves, isLite());
      banner(ban, "🥁 ¡Que marchen los ejércitos!", `${res.moves.length} ${res.moves.length === 1 ? "ejército se mueve" : "ejércitos se mueven"}${res.battles.length ? ` · ⚔️ ${res.battles.length} batalla${res.battles.length > 1 ? "s" : ""}` : ""}`, "small");
      if (fresh) {
        SFX.horn();
        SFX.drums(6, 0.4);
        ctx.say(was.startsWith("plan") && ((_e = G.ev) == null ? void 0 : _e.some((e) => {
          var _a2;
          return e.k === "allReady" && e.n === ((_a2 = G.ev[G.ev.length - 2]) == null ? void 0 : _a2.n);
        })) ? SAY_FIXED.allReady : SAY_FIXED.march);
      }
    } else banner(ban, "🏕️ Los ejércitos descansan", "Nadie se mueve esta ronda", "small");
    return;
  }
  if (G.stage === "battle") {
    bat.classList.add("on");
    return;
  }
  if (G.stage === "summary") return summary(s, root, ctx, fresh);
  if (G.stage === "final") {
    const w = G.winners || [];
    const txt = G.cfg.mode === "alianza" ? ((_f = G.end) == null ? void 0 : _f.win) ? SAY_FIXED.allyWin : SAY_FIXED.shadow : ((_g = G.end) == null ? void 0 : _g.horde) ? SAY_FIXED.hordeWins : SAY_FIXED.end;
    banner(ban, G.cfg.mode === "alianza" ? ((_h = G.end) == null ? void 0 : _h.win) ? "🏆 ¡La Alianza ha vencido!" : "🌑 La sombra cubre Olivaria…" : ((_i = G.end) == null ? void 0 : _i.horde) ? "💀 ¡Ha ganado el Señor Oscuro!" : "🏆 ¡Se acaba la guerra!", w.length ? "Contemos la gloria…" : "");
    if (fresh) {
      ctx.say(txt);
      if (G.cfg.mode === "alianza" && ((_j = G.end) == null ? void 0 : _j.win)) {
        SFX.cheer();
        ctx.playOnce("war-fanfarria");
      } else ctx.playOnce("war-cuerno");
    }
  }
}
function banner(ban, h, p, cls = "") {
  ban.className = "cq-banner on " + cls;
  ban.innerHTML = `<div><h2 class="title-font">${h}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
}
function runBattles(s, root, ctx) {
  var _a;
  const G = s.party, res = G.res;
  if (!((_a = res == null ? void 0 : res.show) == null ? void 0 : _a.length)) return;
  const el = root.querySelector(".cq-battle");
  let t = ctx.now() - G.stageAt, idx = -1, off = 0;
  for (let i = 0, acc = 0; i < res.show.length; i++) {
    const d = res.dur[i] + TM.gap;
    if (t >= acc && t < acc + d) {
      idx = i;
      off = t - acc;
      break;
    }
    acc += d;
  }
  if (idx === battleIdx) return;
  battle == null ? void 0 : battle.stop();
  battle = null;
  battleIdx = idx;
  if (idx < 0) {
    el.classList.remove("on");
    el.innerHTML = "";
    return;
  }
  el.classList.add("on");
  const log = res.battles.find((b) => b.id === res.show[idx]);
  const sayK = (k) => {
    if (k === "conq") ctx.say(log.conq && SAY_CONQ[sideFac(s, log.aside)] ? [SAY_CONQ[sideFac(s, log.aside)], regionSay(log.r)] : SAY_FIXED.conq);
    else if (k === "hold") ctx.say(SAY_DEF[sideFac(s, log.def.team) || "n"] ? [SAY_DEF[sideFac(s, log.def.team) || "n"], regionSay(log.r)] : SAY_FIXED.hold);
    else if (k === "wall") ctx.say(SAY_FIXED.wall);
    else if (k === "volley" && log.big && !said.has("vol" + G.round)) {
      said.add("vol" + G.round);
      ctx.say(SAY_FIXED.volley);
    } else if (k === "charge") ctx.say(SAY_FIXED.charge);
  };
  if (off < 800) ctx.say(log.joint ? [SAY_FIXED.joint] : [SAY_FIXED.battle, regionSay(log.r)]);
  battle = playBattle(el, { log, dur: res.dur[idx], offset: off, lite: isLite(), say: off < 800 ? sayK : null, sideName: (side) => facName(s, side), sideFac: (side) => sideFac(s, side) });
  if (idx === res.show.length - 1 && res.battles.length > res.show.length) later(res.dur[idx] - 1500 - off, () => ctx.say(SAY_FIXED.skirm));
}
function summary(s, root, ctx, fresh) {
  var _a;
  const G = s.party, res = G.res || {}, over = root.querySelector(".cq-over");
  const conq = (res.conquered || []).filter((c) => !c.exile);
  flash(M, conq.map((c) => c.r));
  news = conq.slice(0, 4).map((c) => ({ c: sideColor(s, c.to), t: `${sideFac(s, c.to) ? FACTIONS[sideFac(s, c.to)].emblem : "🏳️"} ${ctx.esc(R[c.r].short)}` }));
  news.r = G.round;
  if (!news.length) {
    news = [{ c: "#888", t: (res.battles || []).length ? "🛡️ Nadie cambia de manos" : "🏕️ Ronda tranquila" }];
    news.r = G.round;
  }
  const row = (c) => `<li style="--tc:${sideColor(s, c.to)}"><span>${sideFac(s, c.to) ? FACTIONS[sideFac(s, c.to)].emblem : "🏳️"}</span><b>${ctx.esc(facName(s, c.to))}</b> conquista <b>${ctx.esc(R[c.r].name)}</b>${c.from !== "n" ? ` <small>a ${ctx.esc(facName(s, c.from))}</small>` : ""}</li>`;
  const holds = (res.battles || []).filter((b) => b.win === "D" && !b.field).slice(0, 3).map((b) => `<li style="--tc:${sideColor(s, b.def.team)}"><span>🛡️</span><b>${ctx.esc(facName(s, b.def.team))}</b> resiste en <b>${ctx.esc(R[b.r].name)}</b></li>`).join("");
  const built2 = (res.built || []).filter((b) => G.fac[b.team]).slice(0, 6).map((b) => `<span class="cq-bt" style="--tc:${sideColor(s, b.team)}">${BUILD[b.b].e} ${BUILD[b.b].name}${b.b === "muralla" || b.b === "torre" ? " " + b.lv : ""} <small>${ctx.esc(R[b.r].short)}</small></span>`).join("");
  const ex = (res.conquered || []).filter((c) => c.exile).map((c) => `<li><span>⛺</span><b>${ctx.esc(facName(s, c.to))}</b> se refugia en <b>${ctx.esc(R[c.r].name)}</b></li>`).join("");
  const glory = G.teams.slice().sort((a, b) => (G.glory[b.id] || 0) - (G.glory[a.id] || 0)).map((t) => `<span class="cq-gr" style="--tc:${FACTIONS[G.fac[t.id]].color}">${FACTIONS[G.fac[t.id]].emblem} ${G.glory[t.id] || 0}</span>`).join("") + (G.cfg.mode === "reinos" ? `<span class="cq-gr" style="--tc:#7048e8">💀 ${G.glory.ai || 0}</span>` : "");
  over.className = "cq-over on sum";
  over.innerHTML = `<div class="cq-sum"><h2 class="title-font">📜 Ronda ${G.round}</h2>
    <ul>${conq.slice(0, 5).map(row).join("")}${conq.length > 5 ? `<li><span>➕</span>y ${conq.length - 5} conquista${conq.length > 6 ? "s" : ""} más</li>` : ""}${holds}${ex}${!conq.length && !holds && !ex ? `<li><span>🏕️</span>${(res.battles || []).length ? "Nadie cambia de manos" : "Ronda tranquila: los reinos se preparan"}</li>` : ""}${res.hordeDown ? `<li><span>🏆</span><b>¡La Torre de Ceniza ha caído!</b> La Horda se dispersa</li>` : ""}</ul>
    ${built2 ? `<div class="cq-built">🏗️ ${built2}</div>` : ""}
    <div class="cq-glory">${G.cfg.mode === "reinos" ? "Gloria" : "Méritos"}: ${glory}</div></div>`;
  if (!fresh) return;
  if (built2) SFX.hammer();
  if (res.hordeDown || G.cfg.mode === "alianza" && G.own.ceniza !== "ai") {
    ctx.say(SAY_FIXED.fallen);
    SFX.cheer();
    return;
  }
  if (!(res.battles || []).length) ctx.say(SAY_FIXED.calm);
  else if (!((_a = res.show) == null ? void 0 : _a.length) && conq[0]) {
    const f = sideFac(s, conq[0].to);
    if (SAY_CONQ[f]) ctx.say(SAY_CONQ[f], regionSay(conq[0].r));
  }
}
const TUT = [
  { t: "Bienvenidos a Olivaria", e: "🏰", h: () => `<div class="ct ct-map"><img src="${baseImg()}" alt=""><div class="ct-flag f1">🦅</div><div class="ct-flag f2">🍃</div><div class="ct-flag f3">🔨</div><div class="ct-flag f4">💀</div></div>` },
  { t: "Vuestro reino", e: "🌾", h: (s) => `<div class="ct ct-res">${s.party.teams.map((t) => {
    const F = FACTIONS[s.party.fac[t.id]];
    return `<div class="ct-fac" style="--tc:${F.color}"><span>${F.emblem}</span><b>${F.name}</b><small>${F.bonus}</small></div>`;
  }).join("")}<div class="ct-inc"><span style="--i:0">+3 🌾 comida</span><span style="--i:1">+3 🪵 madera</span><span style="--i:2">+3 🪙 oro</span></div><p>🌾 llanuras · 🌲 bosques · ⛰️ colinas · 🏔️ montañas · 🌊 río: cada tierra da algo distinto</p></div>` },
  { t: "Construid", e: "🏗️", h: () => `<div class="ct ct-build"><div class="ct-v" style="--i:0">${villageSVG("t0", "loma", {}, false)}<b>Aldea</b></div><span class="ct-ar">➜</span><div class="ct-v" style="--i:1">${villageSVG("t0", "loma", { granja: 1, cuartel: 1, muralla: 1 }, false)}<b>Pueblo</b></div><span class="ct-ar">➜</span><div class="ct-v" style="--i:2">${villageSVG("t0", "loma", { granja: 1, cuartel: 1, arq: 1, mina: 1, muralla: 3, torre: 2, maravilla: 1 }, true)}<b>Ciudad</b></div><p>🌾 Granja · 🪓 Aserradero · ⛏️ Mina · 🛡️ Cuartel · 🏹 Arquería · 🐎 Establo · ⚙️ Taller · 🧱 Murallas · 🗼 Torres · 🏛️ Maravilla</p></div>` },
  { t: "Reclutad", e: "⚔️", h: () => `<div class="ct ct-tri2"><div class="ct-cyc"><div class="ct-uc">🛡️<b>Infantería</b></div><span class="ct-beat">vence a<br>➜</span><div class="ct-uc">🐎<b>Jinetes</b></div><span class="ct-beat">vence a<br>➜</span><div class="ct-uc">🏹<b>Arqueros</b></div><span class="ct-beat">vence a<br>➜</span><div class="ct-uc">🛡️<b>Infantería</b></div></div><div class="ct-cyc2"><div class="ct-uc s">🪨<b>Catapultas</b><small>derriban murallas 🧱</small></div><div class="ct-uc s">👑<b>Héroe</b><small>+20 % a su ejército · nunca muere</small></div></div><p>Cada soldado cuesta 🌾 🪵 🪙 y necesita su edificio: 🛡️ cuartel, 🏹 arquería, 🐎 establo, ⚙️ taller.</p></div>` },
  { t: "Mover y atacar", e: "🗺️", h: () => `<div class="ct ct-phone"><div class="ct-ph"><div class="ct-pht">🗺️ Mover</div><div class="ct-pb sel">🏰 La Loma · 🛡️6 🏹2</div><div class="ct-pb atk">⚔️ Atacar El Vado<small>🛡️3 aldeanos · 🌊 río</small></div><div class="ct-pb">➡️ Mover a Los Olivares</div><div class="ct-pred">🟢 Buena idea (quedarían ~5)</div></div><span class="ct-finger">👆</span><div class="ct-mini" style="background-image:url(${baseImg()})"><span class="a">⚔️</span></div></div>` },
  { t: "La batalla", e: "🎲", h: () => `<div class="ct ct-bat"><div class="ct-side a">🛡️🛡️🛡️🛡️🛡️<br>🏹🏹<b>7</b></div><div class="ct-dice"><span>⚄</span><span>⚂</span></div><div class="ct-side d">🧱<br>🛡️🛡️🛡️<b>3</b></div><div class="ct-out">¡Conquistada!</div><p>Cuentan los soldados, el terreno ⛰️, las murallas 🧱… ¡y un poco de suerte! 🎲</p></div>` },
  { t: "Todos a la vez", e: "⏱️", h: () => `<div class="ct ct-sim"><div class="ct-ring"><b>75</b><small>segundos</small></div><div class="ct-phs"><span>📱✅</span><span>📱✍️</span><span>📱✅</span></div><p>Todos planean <b>en secreto y a la vez</b>. Al acabar el tiempo (o cuando todos pulsan <b>✅ ¡Listos!</b>), ¡los ejércitos marchan!</p></div>` },
  { t: "Cómo se gana", e: "🏆", h: (s) => s.party.cfg.mode === "alianza" ? `<div class="ct ct-win al"><div class="ct-allies"><span>🦅</span><span>🍃</span><span>🔨</span></div><div class="ct-vs">VS</div><div class="ct-dark">💀<b>Torre de Ceniza</b></div><p>🤝 <b>La Gran Alianza</b>: todos juntos. Podéis atacar a la vez el mismo sitio (<b>ataque conjunto</b>). ¡Conquistad la <b>Torre de Ceniza</b> antes de la ronda ${s.party.rounds}! Si la sombra 🌑 cubre 14 regiones, gana la Horda.</p></div>` : `<div class="ct ct-win"><div class="ct-glory"><span>🗺️ región <b>+1</b></span><span>🏰 tu capital <b>+2</b></span><span>👑 capital enemiga <b>+3</b></span><span>⚔️ batalla ganada <b>+1</b></span><span>🏛️ maravilla <b>+5</b></span></div><p>⚔️ <b>Guerra de Reinos</b>: gana quien tenga <b>más gloria</b> al final de la ronda ${s.party.rounds}. ¡Cuidado con la Horda de Ceniza, que ataca a todos!</p></div>` },
  { t: "Vuestro papel", e: "👑", h: (s) => `<div class="ct ct-roles"><div class="ct-rl">${Object.values(ROLES).map((r) => `<div class="ct-uc s"><span>${r.e}</span><div><b>${r.name}</b><small>${r.d}</small></div></div>`).join("")}</div><p>Cada móvil se abre en la pestaña de su papel… <b>pero todos pueden hacer de todo</b>. ¡Hablad entre vosotros!</p></div>` }
];
const tutLine = (i, s) => i < SAY_TUT.length ? SAY_TUT[i] : i === SAY_TUT.length ? SAY_MODE[s.party.cfg.mode] : SAY_ROLES;
const tutEst = (t) => 1200 + t.length * 62;
function intro(s, root, ctx) {
  const G = s.party, over = root.querySelector(".cq-over");
  over.className = "cq-over on tut";
  const cfgBtns = (k) => Object.entries(CFG[k]).map(([v, t]) => `<button class="cq-cfg ${G.cfg[k] === v ? "on" : ""}" data-k="${k}" data-v="${v}" ${k === "mode" && G.teams.length === 1 && v === "reinos" ? 'disabled title="Con un solo equipo, todos contra la Horda"' : ""}>${t}</button>`).join("");
  const teams = G.teams.map((t) => {
    const F = FACTIONS[G.fac[t.id]];
    return `<div class="ct-team" style="--tc:${F.color}"><span>${F.emblem}</span><div><b>${F.name}</b><small>${t.pids.map((pid) => {
      var _a;
      const p = ctx.P(pid);
      return p ? `${((_a = ROLES[G.roles[pid]]) == null ? void 0 : _a.e) || ""} ${ctx.esc(p.name)}` : "";
    }).join(" · ")}</small></div></div>`;
  }).join("");
  over.innerHTML = `<div class="ct-wrap">
    <div class="ct-head"><div><div class="ct-k">Antes de empezar</div><h1 class="title-font gold">🏰 Reinos de Olivaria</h1></div><div class="ct-btns"><span id="cqIntroCd"></span><button class="btn big" id="cqGo">▶️ ¡Empezar ya!</button></div></div>
    <div class="ct-body"><div class="ct-stage"></div><ol class="ct-list">${TUT.map((x, i) => `<li data-k="${i}"><span>${x.e}</span>${x.t}</li>`).join("")}</ol></div>
    <div class="ct-foot"><div class="ct-cfgs"><div><small>Modo</small>${cfgBtns("mode")}</div><div><small>Dificultad</small>${cfgBtns("diff")}</div><div><small>Duración</small>${cfgBtns("len")}</div><div><small>Tiempo por ronda</small>${cfgBtns("pace")}</div></div><div class="ct-teams">${teams}<small class="muted">Roles: 👑 Gobernador · ⚔️ General · 🛡️ Capitán · 📜 Consejero (todos pueden hacer de todo)</small></div></div>
  </div>`;
  over.querySelector("#cqGo").onclick = () => {
    var _a;
    SFX.unlock();
    ++tok;
    clearInterval(tutTimer);
    (_a = ctx.stopVoice) == null ? void 0 : _a.call(ctx);
    ctx.act("go");
  };
  over.querySelectorAll(".cq-cfg").forEach((b) => b.onclick = () => ctx.act("cfg", { c: { [b.dataset.k]: b.dataset.v } }));
  let tok = 0;
  const show = (i, speak = true) => {
    tutStep = i;
    const my = ++tok;
    clearInterval(tutTimer);
    tutTimer = null;
    const st = over.querySelector(".ct-stage");
    if (!st) return;
    const line = tutLine(i, curS || s);
    st.innerHTML = `<div class="ct-step"><h2 class="title-font">${TUT[i].e} ${TUT[i].t}</h2>${TUT[i].h(curS || s)}</div><div class="ct-say"><span>🎩</span><p>${ctx.esc(line)}</p></div>`;
    over.querySelectorAll(".ct-list li").forEach((li) => {
      li.classList.toggle("on", +li.dataset.k === i);
      li.classList.toggle("past", +li.dataset.k < i);
    });
    if (speak) ctx.say(line);
    const t0 = Date.now();
    let heard = false;
    tutTimer = setInterval(() => {
      var _a;
      if (my !== tok || !over.querySelector(".ct-stage")) {
        clearInterval(tutTimer);
        return;
      }
      const el = Date.now() - t0;
      if (isSpeaking()) heard = true;
      const done = heard ? !isSpeaking() && el > 1500 : el > (audioPrefs.voice && el < 1500 ? Infinity : tutEst(line));
      if (done || el > tutEst(line) * 2 + 5e3) {
        clearInterval(tutTimer);
        tutTimer = null;
        if (i < TUT.length - 1) setTimeout(() => {
          if (my === tok) show(i + 1);
        }, heard ? 700 : 300);
        else (_a = over.querySelector("#cqGo")) == null ? void 0 : _a.classList.add("pulse");
      }
    }, 250);
  };
  let acc = 0, idx0 = 0;
  const el0 = ctx.now() - G.stageAt;
  while (idx0 < TUT.length - 1 && acc + tutEst(tutLine(idx0, s)) + 700 < el0) {
    acc += tutEst(tutLine(idx0, s)) + 700;
    idx0++;
  }
  show(idx0);
  over.querySelectorAll(".ct-list li").forEach((li) => li.onclick = () => {
    var _a;
    (_a = ctx.stopVoice) == null ? void 0 : _a.call(ctx);
    show(+li.dataset.k);
  });
}
export function overBody(s, ctx) {
  var _a, _b, _c, _d;
  const G = s.party;
  const rows = G.teams.slice().sort((a, b) => (G.glory[b.id] || 0) - (G.glory[a.id] || 0)).map((t, i) => {
    var _a2, _b2;
    const F = FACTIONS[G.fac[t.id]], regs = Object.values(G.own).filter((o) => o === t.id).length;
    return `<tr style="--tc:${F.color}"><td>${i + 1}</td><td><span class="cq-fe">${F.emblem}</span><b>${F.name}</b><small>${ctx.esc(t.pids.map((pid) => {
      var _a3;
      return ((_a3 = ctx.P(pid)) == null ? void 0 : _a3.name) || "";
    }).filter(Boolean).join(", ") || "—")}</small></td><td>${G.cfg.mode === "alianza" ? "⭐" : "👑"} ${G.glory[t.id] || 0}</td><td>🗺️ ${regs}</td><td>⚔️ ${((_b2 = (_a2 = G.stats) == null ? void 0 : _a2.bw) == null ? void 0 : _b2[t.id]) || 0}</td></tr>`;
  }).join("");
  const msg = G.cfg.mode === "alianza" ? ((_a = G.end) == null ? void 0 : _a.win) ? "🤝 ¡La Alianza ha conquistado la Torre de Ceniza! Olivaria es libre." : "🌑 La sombra cubre Olivaria… ¡Revancha!" : ((_b = G.end) == null ? void 0 : _b.horde) ? `💀 ¡Ha ganado el Señor Oscuro! (👑 ${G.glory.ai})` : "";
  return `<div class="cq-final">${msg ? `<p class="cq-fmsg">${msg}</p>` : ""}<table>${rows}${G.cfg.mode === "reinos" ? `<tr style="--tc:#7048e8"><td></td><td><span class="cq-fe">💀</span><b>La Horda de Ceniza</b></td><td>👑 ${G.glory.ai || 0}</td><td>🗺️ ${Object.values(G.own).filter((o) => o === "ai").length}</td><td>⚔️ ${((_d = (_c = G.stats) == null ? void 0 : _c.bw) == null ? void 0 : _d.ai) || 0}</td></tr>` : ""}</table></div>`;
}
