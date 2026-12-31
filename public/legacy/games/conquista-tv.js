import { FACTIONS, NEUTRAL, R, REGIONS, U, UNITS, EVENTS, CFG, ROLES, TERR, BUILD, SAY_TUT, SAY_MODE, SAY_ROLES, SAY_FIXED, SAY_PLAN, SAY_CONQ, SAY_DEF, SAY_ROUND, regionSay, sum5, T as TM } from "./conquista-data.js";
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
      const allRdy = G.teams.every((t) => {
        var _a;
        return !t.pids.length || ((_a = G.auto) == null ? void 0 : _a[t.id]) || t.pids.every((pid) => {
          var _a2, _b;
          return (((_a2 = G.ready) == null ? void 0 : _a2[t.id]) || []).includes(pid) || ((_b = ctx.P(pid)) == null ? void 0 : _b.connected) === false;
        });
      });
      if (left === 15 && !allRdy && ctx.now() - G.stageAt > 8e3) sayOnce(ctx, "fif" + G.round, SAY_FIXED.fifteen);
      if (left === 10) SFX.drums(2);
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
      const secsPlan = Math.round(((G.endsAt || 0) - (G.stageAt || 0)) / 1e3), near = [60, 75, 100, 120].reduce((a, b) => Math.abs(b - secsPlan) < Math.abs(a - secsPlan) ? b : a);
      const parts = [G.round <= 2 && SAY_PLAN[near] ? SAY_PLAN[near] : SAY_FIXED.plan];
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
    const res2 = G.res;
    if ((_d = res2 == null ? void 0 : res2.moves) == null ? void 0 : _d.length) {
      marchArrows(M, s, res2.moves, isLite());
      banner(ban, "🥁 ¡Que marchen los ejércitos!", `${res2.moves.length} ${res2.moves.length === 1 ? "ejército se mueve" : "ejércitos se mueven"}${res2.battles.length ? ` · ⚔️ ${res2.battles.length} batalla${res2.battles.length > 1 ? "s" : ""}` : ""}`, "small");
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
  const G = s.party, res2 = G.res;
  if (!((_a = res2 == null ? void 0 : res2.show) == null ? void 0 : _a.length)) return;
  const el = root.querySelector(".cq-battle");
  let t = ctx.now() - G.stageAt, idx = -1, off = 0;
  for (let i = 0, acc = 0; i < res2.show.length; i++) {
    const d = res2.dur[i] + TM.gap;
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
  const log = res2.battles.find((b) => b.id === res2.show[idx]);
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
  battle = playBattle(el, { log, dur: res2.dur[idx], offset: off, lite: isLite(), say: off < 800 ? sayK : null, sideName: (side) => facName(s, side), sideFac: (side) => sideFac(s, side) });
  if (idx === res2.show.length - 1 && res2.battles.length > res2.show.length) later(res2.dur[idx] - 1500 - off, () => ctx.say(SAY_FIXED.skirm));
}
function summary(s, root, ctx, fresh) {
  var _a;
  const G = s.party, res2 = G.res || {}, over = root.querySelector(".cq-over");
  const conq = (res2.conquered || []).filter((c) => !c.exile);
  flash(M, conq.map((c) => c.r));
  news = conq.slice(0, 4).map((c) => ({ c: sideColor(s, c.to), t: `${sideFac(s, c.to) ? FACTIONS[sideFac(s, c.to)].emblem : "🏳️"} ${ctx.esc(R[c.r].short)}` }));
  news.r = G.round;
  if (!news.length) {
    news = [{ c: "#888", t: (res2.battles || []).length ? "🛡️ Nadie cambia de manos" : "🏕️ Ronda tranquila" }];
    news.r = G.round;
  }
  const row = (c) => `<li style="--tc:${sideColor(s, c.to)}"><span>${sideFac(s, c.to) ? FACTIONS[sideFac(s, c.to)].emblem : "🏳️"}</span><b>${ctx.esc(facName(s, c.to))}</b> conquista <b>${ctx.esc(R[c.r].name)}</b>${c.from !== "n" ? ` <small>a ${ctx.esc(facName(s, c.from))}</small>` : ""}</li>`;
  const holds = (res2.battles || []).filter((b) => b.win === "D" && !b.field).slice(0, 3).map((b) => `<li style="--tc:${sideColor(s, b.def.team)}"><span>🛡️</span><b>${ctx.esc(facName(s, b.def.team))}</b> resiste en <b>${ctx.esc(R[b.r].name)}</b></li>`).join("");
  const built2 = (res2.built || []).filter((b) => G.fac[b.team]).slice(0, 6).map((b) => `<span class="cq-bt" style="--tc:${sideColor(s, b.team)}">${BUILD[b.b].e} ${BUILD[b.b].name}${b.b === "muralla" || b.b === "torre" ? " " + b.lv : ""} <small>${ctx.esc(R[b.r].short)}</small></span>`).join("");
  const ex = (res2.conquered || []).filter((c) => c.exile).map((c) => `<li><span>⛺</span><b>${ctx.esc(facName(s, c.to))}</b> se refugia en <b>${ctx.esc(R[c.r].name)}</b></li>`).join("");
  const glory = G.teams.slice().sort((a, b) => (G.glory[b.id] || 0) - (G.glory[a.id] || 0)).map((t) => `<span class="cq-gr" style="--tc:${FACTIONS[G.fac[t.id]].color}">${FACTIONS[G.fac[t.id]].emblem} ${G.glory[t.id] || 0}</span>`).join("") + (G.cfg.mode === "reinos" ? `<span class="cq-gr" style="--tc:#7048e8">💀 ${G.glory.ai || 0}</span>` : "");
  over.className = "cq-over on sum";
  over.innerHTML = `<div class="cq-sum"><h2 class="title-font">📜 Ronda ${G.round}</h2>
    <ul>${conq.slice(0, 5).map(row).join("")}${conq.length > 5 ? `<li><span>➕</span>y ${conq.length - 5} conquista${conq.length > 6 ? "s" : ""} más</li>` : ""}${holds}${ex}${!conq.length && !holds && !ex ? `<li><span>🏕️</span>${(res2.battles || []).length ? "Nadie cambia de manos" : "Ronda tranquila: los reinos se preparan"}</li>` : ""}${res2.hordeDown ? `<li><span>🏆</span><b>¡La Torre de Ceniza ha caído!</b> La Horda se dispersa</li>` : ""}</ul>
    ${built2 ? `<div class="cq-built">🏗️ ${built2}</div>` : ""}
    <div class="cq-glory">${G.cfg.mode === "reinos" ? "Gloria" : "Méritos"}: ${glory}</div></div>`;
  if (!fresh) return;
  if (built2) SFX.hammer();
  if (res2.hordeDown || G.cfg.mode === "alianza" && G.own.ceniza !== "ai") {
    ctx.say(SAY_FIXED.fallen);
    SFX.cheer();
    return;
  }
  if (!(res2.battles || []).length) ctx.say(SAY_FIXED.calm);
  else if (!((_a = res2.show) == null ? void 0 : _a.length) && conq[0]) {
    const f = sideFac(s, conq[0].to);
    if (SAY_CONQ[f]) ctx.say(SAY_CONQ[f], regionSay(conq[0].r));
  } else if (G.round <= 3) sayOnce(ctx, "sum" + G.round, SAY_FIXED.sum);
}
const EXF = { t0: "loma", t1: "plata", t2: "pena" };
const EX0 = () => {
  const own = {}, army = {}, bld = {};
  for (const r of REGIONS) {
    own[r.id] = "n";
    army[r.id] = [2, 0, 0, 0, 0];
    bld[r.id] = {};
  }
  Object.assign(own, { loma: "t0", olivar: "t0", campina: "t0", plata: "t1", robledal: "t1", lago: "t1", pena: "t2", canteras: "t2", minas: "t2", ceniza: "ai", paso: "ai", pantano: "ai", cuevas: "ai", ruinas: "ai", yermo: "ai" });
  Object.assign(army, { loma: [5, 2, 0, 1, 1], olivar: [2, 0, 0, 0, 0], campina: [1, 1, 0, 0, 0], plata: [4, 3, 0, 0, 1], robledal: [2, 1, 0, 0, 0], pena: [6, 1, 0, 0, 1], ceniza: [7, 2, 2, 1, 0], paso: [4, 1, 0, 0, 0], pantano: [3, 0, 0, 0, 0], yermo: [3, 0, 1, 0, 0], vado: [3, 0, 0, 0, 0] });
  Object.assign(bld, { loma: { granja: 1, cuartel: 1 }, plata: { aserr: 1, arq: 1 }, pena: { mina: 1, cuartel: 1, muralla: 1 }, ceniza: { muralla: 2, torre: 1 } });
  return { own, army, bld };
};
const EXMUT = {
  3: (x) => {
    x.bld.loma = { ...x.bld.loma, muralla: 1, arq: 1 };
  },
  4: (x) => {
    x.army.loma = [8, 4, 0, 1, 1];
  },
  9: (x) => {
    x.army.loma = [3, 4, 0, 1, 1];
    x.army.vado = [4, 1, 0, 0, 1];
    x.own.vado = "t0";
  },
  11: (x) => {
    x.army.paso = [1, 1, 0, 0, 0];
    x.army.puente = [5, 0, 0, 0, 0];
    x.own.puente = "ai";
  }
};
const exState = (i) => {
  var _a;
  const x = EX0();
  for (let k = 0; k < i; k++) (_a = EXMUT[k]) == null ? void 0 : _a.call(EXMUT, x);
  return x;
};
const exView = (x) => ({ party: { fac: EXF, own: x.own, army: x.army, bld: x.bld, heroOut: {} } });
const BATTLE_EX = {
  id: "tut1",
  r: "vado",
  terr: "rio",
  field: false,
  att: [{ team: "t0", u: [5, 0, 0, 0, 1] }],
  aside: "t0",
  def: { team: "n", u: [3, 0, 0, 0, 0] },
  wall: [0, 0],
  tower: 0,
  rounds: [{ d: [1.3, 0.85], w: [0, 0], t: null, v: null, m: [[1, 0, 0, 0, 0], [2, 0, 0, 0, 0]] }, { d: [1, 1], w: [0, 0], t: null, v: null, m: [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0]] }],
  win: "A",
  conq: true,
  big: true
};
const PTABS = [["b", "🏗️", "Construir"], ["r", "⚔️", "Reclutar"], ["m", "🗺️", "Mover"], ["p", "📜", "Plan"]];
const phoneMock = (tab, body, cd = "") => `<div class="ctp"><div class="ctp-h"><span>🦅</span><div><b>Reino de la Loma</b><small>👑 Gobernador · Ronda 1/8</small></div>${cd ? `<b class="ctp-cd">⏱️ ${cd}</b>` : ""}</div>
  ${tab ? `<nav class="ctp-tabs">${PTABS.map(([k, e, t]) => `<span class="${tab === k ? "on" : ""}" data-tab="${k}"><i>${e}</i>${t}</span>`).join("")}</nav>` : ""}<div class="ctp-b">${body}</div></div>`;
const res = (a = [9, 8, 6]) => `<div class="ctp-res"><span>🌾 ${a[0]}</span><span>🪵 ${a[1]}</span><span>🪙 ${a[2]}</span></div>`;
const TUT = [
  {
    t: "Bienvenidos a Olivaria",
    e: "🏰",
    cap: "🦅 Humanos · 🍃 Elfos · 🔨 Enanos · 💀 la Horda",
    ph: () => phoneMock("", `<div class="ctp-big">🦅</div><b>Vuestro reino</b><small>Cada equipo, un reino. Cada uno con su móvil 📱</small>`),
    play: (T) => {
      ["loma", "plata", "pena", "ceniza"].forEach((r, i) => T.at(500 + i * 900, () => {
        var _a, _b;
        flash(T.M, [r]);
        T.pin(r, ["🦅", "🍃", "🔨", "💀"][i]);
        (_b = (_a = SFX).card) == null ? void 0 : _b.call(_a);
      }));
      T.cap(4200);
    }
  },
  {
    t: "1 · La cosecha",
    e: "🌾",
    cap: "🌾 llanura = comida · 🌲 bosque = madera · ⛰️ colina y 🏔️ montaña = oro",
    ph: () => phoneMock("", `<div class="ctp-big">🌾</div><b>¡Cosecha!</b>${res([4, 3, 2]).replace(/(🌾|🪵|🪙) /g, "+$1 ")}<small>Enseguida podréis planear… 📺</small>`),
    play: (T) => {
      T.at(400, () => {
        var _a, _b;
        floaters(T.M, [["loma", "+4🌾 +2🪙"], ["olivar", "+3🌾"], ["plata", "+3🪵"], ["pena", "+3🪙"], ["campina", "+3🌾"], ["robledal", "+3🪵"]].map(([r, h]) => ({ x: R[r].x, y: R[r].y - 70, html: `<span>${h}</span>` })));
        (_b = (_a = SFX).coins) == null ? void 0 : _b.call(_a);
      });
      T.cap(2600);
    }
  },
  {
    t: "2 · A planear en el móvil",
    e: "📱",
    cap: "📱 4 pestañas: <b>Construir · Reclutar · Mover · Plan</b>",
    ph: () => phoneMock("b", `${res()}<div class="ctp-hint">👆 Toca una pestaña</div>`, "75"),
    play: (T) => {
      ["b", "r", "m", "p"].forEach((k, i) => T.at(600 + i * 1100, () => {
        var _a, _b;
        T.tab(k);
        (_b = (_a = SFX).tick) == null ? void 0 : _b.call(_a);
      }));
      T.cap(800);
    }
  },
  {
    t: "3 · Construir",
    e: "🏗️",
    cap: "🏗️ Con tus recursos, <b>tu aldea crece</b> en el mapa",
    ph: () => phoneMock("b", `${res()}<div class="ctp-l"><div class="ctp-it">🌾 Granja <small>+3 🌾 cada ronda</small></div><div class="ctp-it" data-k="mur">🧱 Muralla <small>0🌾 3🪵 2🪙</small></div><div class="ctp-it" data-k="arq">🏹 Arquería <small>0🌾 4🪵 1🪙</small></div></div>`, "68"),
    play: (T) => {
      T.zoom("loma");
      T.at(1200, () => {
        var _a, _b;
        T.press('[data-k="mur"]');
        (_b = (_a = SFX).hammer) == null ? void 0 : _b.call(_a);
      });
      T.at(2600, () => {
        var _a, _b;
        T.press('[data-k="arq"]');
        (_b = (_a = SFX).hammer) == null ? void 0 : _b.call(_a);
      });
      T.at(3400, () => {
        T.apply(3);
        flash(T.M, ["loma"]);
      });
      T.cap(3600);
    }
  },
  {
    t: "4 · Reclutar",
    e: "⚔️",
    cap: "⚔️ Cada soldado cuesta recursos y necesita su edificio",
    ph: () => phoneMock("r", `${res([5, 1, 3])}<div class="ctp-l"><div class="ctp-it" data-k="i">🛡️ Infantería <b class="ctp-n" data-n="i">0</b></div><div class="ctp-it" data-k="a">🏹 Arqueros <b class="ctp-n" data-n="a">0</b></div><div class="ctp-it off">🐎 Jinetes <small>necesita establo</small></div></div>`, "61"),
    play: (T) => {
      T.zoom("loma");
      [["i", 1], ["i", 2], ["i", 3], ["a", 1], ["a", 2]].forEach(([k, n], j) => T.at(900 + j * 600, () => {
        var _a, _b;
        T.press(`[data-k="${k}"]`);
        T.q(`[data-n="${k}"]`).textContent = "+" + n;
        (_b = (_a = SFX).tick) == null ? void 0 : _b.call(_a);
      }));
      T.at(4300, () => {
        var _a, _b;
        T.apply(4);
        (_b = (_a = SFX).drums) == null ? void 0 : _b.call(_a, 2);
      });
      T.cap(4400);
    }
  },
  {
    t: "Quién vence a quién",
    e: "🔺",
    cap: "🛡️ vence a 🐎 · 🐎 vence a 🏹 · 🏹 vence a 🛡️ · 🪨 rompe murallas",
    ph: () => phoneMock("r", `<div class="ctp-hint">🛡️ vence a 🐎<br>🐎 vence a 🏹<br>🏹 vence a 🛡️<br>🪨 rompe 🧱</div>`, "55"),
    ov: () => `<div class="ct2-tri">${[["🛡️", "🐎", "La infantería vence a los jinetes"], ["🐎", "🏹", "Los jinetes vencen a los arqueros"], ["🏹", "🛡️", "Los arqueros vencen a la infantería"], ["🪨", "🧱", "Las catapultas derriban murallas"]].map(([a, b, t], i) => `<div class="ct2-clash" data-c="${i}"><span class="w">${a}</span><i>${i === 3 ? "💥" : "⚔️"}</i><span class="l">${b}</span><small>${t}</small></div>`).join("")}</div>`,
    play: (T) => {
      [0, 1, 2, 3].forEach((i) => T.at(400 + i * 1500, () => {
        var _a, _b, _c;
        (_a = T.ovq(`[data-c="${i}"]`)) == null ? void 0 : _a.classList.add("on");
        (_c = (_b = SFX).clash) == null ? void 0 : _c.call(_b);
      }));
      T.cap(500);
    }
  },
  {
    t: "5 · Mover y atacar",
    e: "🗺️",
    cap: "🗺️ Elige un ejército y una región <b>vecina</b>: si es enemiga, ¡ataque!",
    ph: () => phoneMock("m", `<div class="ctp-hint">1️⃣ Elige un ejército</div><div class="ctp-it sel">🏰 La Loma · 🛡️8 🏹4 🪨1 👑</div><div class="ctp-hint">2️⃣ ¿A dónde vamos?</div><div class="ctp-it atk" data-k="vado">⚔️ Atacar El Vado <small>🛡️3 aldeanos · 🌊 río</small></div><div class="ctp-it">➡️ Mover a Los Olivares</div><div class="ctp-pred" data-k="pred">🟢 Buena idea (quedarían ~4)</div>`, "42"),
    play: (T) => {
      T.zoom("vado");
      T.at(1800, () => {
        var _a, _b;
        T.press('[data-k="vado"]');
        T.q('[data-k="pred"]').classList.add("on");
        marchArrows(T.M, exView(T.x), [{ f: "loma", t: "vado", team: "t0", n: 5, h: 1 }], true);
        T.M.float.innerHTML = "";
        (_b = (_a = SFX).horn) == null ? void 0 : _b.call(_a);
      });
      T.cap(2200);
    }
  },
  {
    t: "6 · ¡Listos!",
    e: "✅",
    cap: "🤫 Todos los reinos planean <b>a la vez y en secreto</b>",
    ph: () => phoneMock("p", `<div class="ctp-l"><div class="ctp-it">🧱 Muralla en La Loma</div><div class="ctp-it">🏹 Arquería en La Loma</div><div class="ctp-it">⚔️ +3 🛡️ +2 🏹</div><div class="ctp-it atk">⚔️ La Loma ➜ El Vado</div></div><div class="ctp-mates"><span data-m="0">👩✍️</span><span data-m="1">👴✍️</span><span data-m="2">🧒✍️</span></div><div class="ctp-ready" data-k="ok">✅ ¡Listos!</div>`, "30"),
    play: (T) => {
      T.at(1400, () => {
        var _a, _b;
        T.press('[data-k="ok"]');
        (_b = (_a = SFX).tick) == null ? void 0 : _b.call(_a);
      });
      [0, 1, 2].forEach((i) => T.at(2e3 + i * 700, () => {
        const m = T.q(`[data-m="${i}"]`);
        m.textContent = m.textContent.replace("✍️", "✅");
        m.classList.add("on");
      }));
      T.cap(2400);
    }
  },
  {
    t: "7 · ¡Que marchen!",
    e: "🥁",
    cap: "🥁 Al acabar el tiempo (o si todos están listos), <b>todos marchan a la vez</b>",
    ph: () => phoneMock("", `<div class="ctp-big">🥁</div><b>¡Los ejércitos marchan!</b><small>Mirad la tele 📺</small>`),
    play: (T) => {
      T.at(400, () => {
        var _a, _b, _c, _d;
        marchArrows(T.M, exView(T.x), [{ f: "loma", t: "vado", team: "t0", n: 5, h: 1 }, { f: "plata", t: "atalaya", team: "t1", n: 4 }, { f: "pena", t: "molinos", team: "t2", n: 4 }, { f: "paso", t: "puente", team: "ai", n: 3 }], false);
        (_b = (_a = SFX).horn) == null ? void 0 : _b.call(_a);
        (_d = (_c = SFX).drums) == null ? void 0 : _d.call(_c, 6, 0.4);
      });
      T.cap(1500);
    }
  },
  {
    t: "8 · La batalla",
    e: "🎲",
    cap: "🎲 Soldados + terreno + murallas… <b>¡y un poco de suerte!</b>",
    ph: () => phoneMock("", `<div class="ctp-big">⚔️</div><b>¡Batalla en El Vado!</b><small>Mirad la tele 📺</small>`),
    play: (T) => {
      T.at(300, () => T.battle());
      T.cap(1200);
    }
  },
  {
    t: "9 · Conquista",
    e: "🚩",
    cap: "🚩 Si ganas, la región <b>cambia al color de tu reino</b>",
    ph: () => phoneMock("", `<div class="ctp-big">🚩</div><b>¡El Vado es nuestro!</b><small>Resumen de la ronda 📜</small>`),
    play: (T) => {
      T.zoom("vado");
      T.at(700, () => {
        var _a, _b;
        T.apply(9);
        flash(T.M, ["vado"]);
        T.pin("vado", "🦅");
        (_b = (_a = SFX).cheer) == null ? void 0 : _b.call(_a);
      });
      T.cap(1600);
    }
  },
  {
    t: "¡Cuidado con la Horda!",
    e: "💀",
    cap: "👁️ «La Horda mira hacia…» ➜ <b>¡refuerza esa región!</b>",
    ph: () => phoneMock("m", `<div class="ctp-warn">👁️ La Horda mira hacia <b>Puente Viejo</b></div><div class="ctp-hint">🛡️ Refuerza tus defensas o construye murallas</div>`, "75"),
    play: (T) => {
      T.zoom("puente");
      T.at(400, () => {
        var _a, _b;
        T.pin("puente", "👁️");
        (_b = (_a = SFX).roar) == null ? void 0 : _b.call(_a);
      });
      T.at(2600, () => {
        var _a, _b;
        marchArrows(T.M, exView(T.x), [{ f: "paso", t: "puente", team: "ai", n: 4 }], false);
        (_b = (_a = SFX).drums) == null ? void 0 : _b.call(_a, 4);
      });
      T.at(5200, () => {
        T.apply(11);
        flash(T.M, ["puente"]);
      });
      T.cap(1e3);
    }
  },
  {
    t: "Cómo se gana",
    e: "🏆",
    cap: null,
    ph: (s) => phoneMock("", s.party.cfg.mode === "alianza" ? `<div class="ctp-big">🤝</div><b>Gran Alianza</b><small>Todos contra la Torre de Ceniza 💀</small>` : `<div class="ctp-big">👑</div><b>Guerra de Reinos</b><small>Gana quien tenga más gloria</small>`),
    ov: (s) => s.party.cfg.mode === "alianza" ? `<div class="ct2-win"><div class="ct2-allies"><span>🦅</span><span>🍃</span><span>🔨</span></div><b>VS</b><div>💀<small>Torre de Ceniza</small></div><p>🤝 Conquistad la <b>Torre de Ceniza</b> antes de la ronda ${s.party.rounds}. Si la sombra 🌑 cubre 14 regiones, gana la Horda.</p></div>` : `<div class="ct2-win"><div class="ct2-glory"><span>🗺️ región <b>+1</b></span><span>🏰 tu capital <b>+2</b></span><span>👑 capital enemiga <b>+3</b></span><span>⚔️ batalla ganada <b>+1</b></span><span>🏛️ maravilla <b>+5</b></span></div><p>👑 Gana quien tenga <b>más gloria</b> al final de la ronda ${s.party.rounds}. ¡La Horda ataca a todos!</p></div>`,
    play: (T) => {
      T.at(300, () => {
        var _a;
        return (_a = T.ovq(".ct2-win")) == null ? void 0 : _a.classList.add("on");
      });
      if (T.s.party.cfg.mode === "alianza") T.zoom("ceniza");
    }
  },
  {
    t: "Vuestro papel",
    e: "👑",
    cap: null,
    ph: () => phoneMock("b", `<div class="ctp-hint">Tu móvil se abre en la pestaña de tu papel… <b>pero todos pueden hacer de todo</b>.</div>`, "75"),
    ov: () => `<div class="ct2-win on"><div class="ct2-roles">${Object.values(ROLES).map((r, i) => `<div style="--i:${i}"><span>${r.e}</span><b>${r.name}</b><small>${r.d}</small></div>`).join("")}</div></div>`,
    play: () => {
    }
  }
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
  over.innerHTML = `<div class="ct-wrap ct2">
    <div class="ct-head"><div><div class="ct-k" id="ct2K">Antes de empezar · una ronda de ejemplo</div><h1 class="title-font gold" id="ct2T">🏰 Reinos de Olivaria</h1></div><div class="ct-btns"><span id="cqIntroCd"></span><button class="btn big" id="cqGo">▶️ ¡Empezar ya!</button></div></div>
    <div class="ct2-body"><div class="ct2-map"><div class="ct2-sc"></div><div class="ct2-ov"></div><div class="ct2-bat cq-battle"></div><div class="ct2-cap"></div></div><div class="ct2-ph"></div></div>
    <div class="ct2-say"><span>🎩</span><p id="ct2Say"></p><div class="ct2-nav"><button class="btn ghost" id="ct2Prev">◀</button><div class="ht-dots" id="ct2Dots"></div><button class="btn" id="ct2Next">Siguiente ▶</button></div></div>
    <div class="ct-foot"><div class="ct-cfgs"><div><small>Modo</small>${cfgBtns("mode")}</div><div><small>Dificultad</small>${cfgBtns("diff")}</div><div><small>Duración</small>${cfgBtns("len")}</div><div><small>Tiempo por ronda</small>${cfgBtns("pace")}</div></div><div class="ct-teams">${teams}<small class="muted">Roles: 👑 Gobernador · ⚔️ General · 🛡️ Capitán · 📜 Consejero (todos pueden hacer de todo)</small></div></div>
  </div>`;
  let tok = 0, stepTimers = [], bat = null;
  const $o = (q) => over.querySelector(q);
  const clearStep = () => {
    stepTimers.forEach(clearTimeout);
    stepTimers = [];
    bat == null ? void 0 : bat.stop();
    bat = null;
  };
  over.querySelector("#cqGo").onclick = () => {
    var _a;
    SFX.unlock();
    ++tok;
    clearStep();
    clearInterval(tutTimer);
    (_a = ctx.stopVoice) == null ? void 0 : _a.call(ctx);
    ctx.act("go");
  };
  over.querySelectorAll(".cq-cfg").forEach((b) => b.onclick = () => ctx.act("cfg", { c: { [b.dataset.k]: b.dataset.v } }));
  const sc = $o(".ct2-sc"), mapBox = $o(".ct2-map");
  const TM2 = mountMap(sc);
  const pins = document.createElement("div");
  pins.className = "ct2-pins";
  sc.append(pins);
  let zoomR = null;
  const fitEx = (anim = false) => {
    const w = mapBox.clientWidth, h = mapBox.clientHeight, k0 = Math.min(w / 1600, h / 900);
    let k = k0, tx = (w - 1600 * k) / 2, ty = (h - 900 * k) / 2;
    if (zoomR) {
      k = k0 * 1.6;
      tx = Math.min(0, Math.max(w - 1600 * k, w / 2 - R[zoomR].x * k));
      ty = Math.min(0, Math.max(h - 900 * k, h / 2 - R[zoomR].y * k));
    }
    sc.style.transition = anim ? "transform 1.1s ease-in-out" : "none";
    sc.style.transform = `translate(${tx}px,${ty}px) scale(${k})`;
  };
  requestAnimationFrame(() => fitEx());
  const T = {
    M: TM2,
    s,
    x: null,
    at: (ms, f) => stepTimers.push(setTimeout(() => {
      try {
        f();
      } catch (e) {
        console.warn("tut", e);
      }
    }, ms)),
    q: (sel) => $o(".ct2-ph").querySelector(sel) || document.createElement("div"),
    ovq: (sel) => $o(".ct2-ov").querySelector(sel),
    press: (sel) => {
      const el = T.q(sel);
      el.classList.remove("press");
      void el.offsetWidth;
      el.classList.add("press", "sel");
    },
    tab: (k) => $o(".ct2-ph").querySelectorAll("[data-tab]").forEach((e) => e.classList.toggle("on", e.dataset.tab === k)),
    apply: (i) => {
      var _a;
      (_a = EXMUT[i]) == null ? void 0 : _a.call(EXMUT, T.x);
      updateMap(TM2, exView(T.x), ctx, false);
    },
    cap: (ms) => T.at(ms, () => $o(".ct2-cap").classList.add("on")),
    pin: (r, e) => {
      const d = document.createElement("div");
      d.className = "ct2-pin";
      d.textContent = e;
      d.style.left = R[r].x + "px";
      d.style.top = R[r].y - 60 + "px";
      pins.append(d);
    },
    zoom: (r) => {
      zoomR = r;
      T.at(250, () => fitEx(true));
    },
    battle: () => {
      const el = $o(".ct2-bat");
      el.classList.add("on");
      bat = playBattle(el, { log: BATTLE_EX, dur: 9500, offset: 0, lite: isLite(), say: null, sideName: (side) => {
        var _a;
        return side === "n" ? "Los aldeanos" : ((_a = FACTIONS[EXF[side]]) == null ? void 0 : _a.name) || "?";
      }, sideFac: (side) => side === "n" ? null : side === "ai" ? "ceniza" : EXF[side] });
    }
  };
  const dots = () => `${TUT.map((_, k) => `<span class="${k === tutStep ? "on" : k < tutStep ? "past" : ""}"></span>`).join("")}`;
  const show = (i, speak = true) => {
    var _a, _b;
    if (i < 0) i = 0;
    if (i >= TUT.length) {
      (_a = $o("#cqGo")) == null ? void 0 : _a.classList.add("pulse");
      return;
    }
    tutStep = i;
    const my = ++tok;
    clearInterval(tutTimer);
    tutTimer = null;
    clearStep();
    const S0 = curS || s, st = TUT[i];
    T.s = S0;
    T.x = exState(i);
    clearFx(TM2);
    updateMap(TM2, exView(T.x), ctx, false);
    zoomR = null;
    fitEx();
    pins.innerHTML = "";
    const ov = $o(".ct2-ov");
    ov.innerHTML = st.ov ? st.ov(S0) : "";
    ov.classList.toggle("on", !!st.ov);
    const b = $o(".ct2-bat");
    b.classList.remove("on");
    b.innerHTML = "";
    const cap = $o(".ct2-cap");
    cap.className = "ct2-cap";
    cap.innerHTML = st.cap || "";
    const ph = $o(".ct2-ph");
    ph.innerHTML = st.ph(S0);
    ph.classList.remove("in");
    void ph.offsetWidth;
    ph.classList.add("in");
    $o("#ct2K").textContent = `Antes de empezar · ronda de ejemplo · paso ${i + 1} de ${TUT.length}`;
    $o("#ct2T").textContent = `${st.e} ${st.t}`;
    $o("#ct2Dots").innerHTML = dots();
    $o("#ct2Prev").disabled = i === 0;
    $o("#ct2Next").textContent = i === TUT.length - 1 ? "¡A jugar! ▶" : "Siguiente ▶";
    const line = tutLine(i, S0);
    const p = $o("#ct2Say");
    p.textContent = line;
    p.classList.remove("in");
    void p.offsetWidth;
    p.classList.add("in");
    requestAnimationFrame(() => {
      try {
        st.play(T);
      } catch (e) {
        console.warn("tut", e);
      }
    });
    if (speak) {
      (_b = ctx.stopVoice) == null ? void 0 : _b.call(ctx);
      ctx.say(line);
    }
    const t0 = Date.now();
    let heard = false;
    const minT = i === 8 ? 9e3 : 0;
    tutTimer = setInterval(() => {
      if (my !== tok || !over.querySelector(".ct2")) {
        clearInterval(tutTimer);
        return;
      }
      const el = Date.now() - t0;
      if (isSpeaking()) heard = true;
      const done = (heard ? !isSpeaking() && el > 1500 : el > (audioPrefs.voice && el < 1500 ? Infinity : tutEst(line))) && el > minT;
      if (done || el > Math.max(minT, tutEst(line) * 2 + 5e3)) {
        clearInterval(tutTimer);
        tutTimer = null;
        setTimeout(() => {
          if (my === tok) show(i + 1);
        }, heard ? 900 : 500);
      }
    }, 250);
  };
  $o("#ct2Prev").onclick = () => {
    var _a, _b;
    (_b = (_a = SFX).tick) == null ? void 0 : _b.call(_a);
    show(tutStep - 1);
  };
  $o("#ct2Next").onclick = () => {
    var _a, _b;
    (_b = (_a = SFX).tick) == null ? void 0 : _b.call(_a);
    if (tutStep >= TUT.length - 1) $o("#cqGo").click();
    else show(tutStep + 1);
  };
  let acc = 0, idx0 = 0;
  const el0 = ctx.now() - G.stageAt;
  while (idx0 < TUT.length - 1 && acc + tutEst(tutLine(idx0, s)) + 900 < el0) {
    acc += tutEst(tutLine(idx0, s)) + 900;
    idx0++;
  }
  show(idx0);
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
