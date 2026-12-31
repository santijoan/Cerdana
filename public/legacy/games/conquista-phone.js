import { GEO } from "./conquista-geo.js";
import { REGIONS, R, FACTIONS, NEUTRAL, U, UNITS, BUILD, BUILD_KEYS, EVENTS, ROLES, TERR, RES, CFG, costTxt, sum5, fits } from "./conquista-data.js";
import { buildWhyNot, buildCost, unitCost, canRecruit, predict, allied, isHuman, capOf } from "./conquista-rules.js";
let tab = null, selR = null, mv = null, lastGame = "", lastStage = "", vibKey = "", mapCache = { k: "", h: "" };
const cd = (at) => `<span class="cd" data-end="${at}"></span>`;
const colOf = (G, side) => {
  var _a;
  return side === "n" ? NEUTRAL.color : side === "ai" ? FACTIONS.ceniza.color : ((_a = FACTIONS[G.fac[side]]) == null ? void 0 : _a.color) || "#888";
};
const nameOf = (G, side) => {
  var _a;
  return side === "n" ? "Aldeanos" : side === "ai" ? "La Horda" : ((_a = FACTIONS[G.fac[side]]) == null ? void 0 : _a.name) || "?";
};
const mix = (a) => U.slice(0, 4).map((u, k) => a[k] ? `${UNITS[u].e}${a[k]}` : "").filter(Boolean).join(" ") + (a[4] ? " 👑" : "") || "vacía";
const plw = (w) => /[aeiouáéó]$/i.test(w) ? w + "s" : /án$/.test(w) ? w.slice(0, -2) + "anes" : /ón$/.test(w) ? w.slice(0, -2) + "ones" : w + "es";
const plural = (name) => {
  let stop = false;
  return name.split(" ").map((w) => {
    if (stop || /^(de|del|la|el)$/.test(w)) {
      stop = true;
      return w;
    }
    return plw(w);
  }).join(" ");
};
const unitNm = (fac, u, n = 2) => {
  var _a;
  const b = ((_a = FACTIONS[fac]) == null ? void 0 : _a.units[u]) || UNITS[u].name;
  return n === 1 || u === "h" ? b : plural(b);
};
function header(S, ctx) {
  var _a, _b, _c;
  const G = S.party, my = ctx.my, me = ctx.myTeam, F = FACTIONS[my.fac] || FACTIONS.loma;
  const rdy = ((_a = G.ready) == null ? void 0 : _a[me.id]) || [];
  const mates = me.pids.map((pid) => {
    const p = ctx.P(pid);
    return p ? `<span class="cqp-mate ${rdy.includes(pid) ? "ok" : ""}">${ctx.avatar(p, ctx.photos)}${G.stage === "plan" ? `<i>${rdy.includes(pid) ? "✅" : "✍️"}</i>` : ""}</span>` : "";
  }).join("");
  const left = my.left || [0, 0, 0];
  const ev = G.event && EVENTS[G.event.id];
  return `<div class="cqp-h" style="--tc:${F.color};--td:${F.dark}">
    <div class="cqp-h1"><span class="cqp-emb">${F.emblem}</span><div class="cqp-hn"><b>${F.name}</b><small>${((_b = ROLES[my.role]) == null ? void 0 : _b.e) || ""} ${((_c = ROLES[my.role]) == null ? void 0 : _c.name) || ""} · Ronda ${Math.max(1, G.round)}/${G.rounds}</small></div>${G.stage === "plan" ? `<b class="cqp-cd">⏱️ ${cd(G.endsAt)}</b>` : ""}</div>
    <div class="cqp-h2"><span class="cqp-res">🌾<b>${left[0]}</b></span><span class="cqp-res">🪵<b>${left[1]}</b></span><span class="cqp-res">🪙<b>${left[2]}</b></span>${my.cap ? `<span class="cqp-res" title="Ejército">⚔️<b>${my.cap.used}/${my.cap.max}</b></span>` : ""}<span class="cqp-mates">${mates}</span></div>
    ${ev ? `<div class="cqp-ev">${ev.e} <b>${ev.name}:</b> ${ev.d}</div>` : ""}
  </div>${nowBar(G, my)}`;
}
function nowBar(G, my) {
  const T = { b: "elegid qué construir 🏗️", r: "reclutad soldados ⚔️", m: "elegid un ejército y a dónde va 🗺️", p: "revisad el plan y pulsad ✅ ¡Listos!" };
  const t = G.stage === "plan" ? my.ready ? "✅ Listos. Esperando a los demás… (si cambiáis algo, volved a pulsar)" : `👉 <b>Ahora:</b> ${T[tab] || T.p}` : { intro: "📺 <b>Ahora:</b> mirad la explicación en la tele", event: "📜 Noticias del reino: mirad la tele", harvest: "🌾 Cosecha: enseguida podréis planear", march: "📺 <b>Ahora:</b> mirad cómo marchan los ejércitos", battle: "📺 <b>Ahora:</b> mirad las batallas en la tele", summary: "📜 Resumen de la ronda: mirad la tele", final: "🏆 Fin de la guerra: mirad la tele" }[G.stage] || "📺 Mirad la tele";
  return `<div class="nowbar ${G.stage === "plan" && !my.ready ? "hot" : ""} cqp-now">${t}</div>`;
}
function miniMap(S, ctx, mode) {
  const G = S.party, me = ctx.myTeam.id;
  const nb = mode === "m" && (mv == null ? void 0 : mv.f) ? R[mv.f].adj : [];
  const k = JSON.stringify([G.own, G.army, selR, mode, mv == null ? void 0 : mv.f, mv == null ? void 0 : mv.t]);
  if (mapCache.k === k) return mapCache.h;
  const paths = REGIONS.map((r) => {
    const side = G.own[r.id], mine = side === me;
    const cls = [mine ? "mine" : "", r.id === selR || r.id === (mv == null ? void 0 : mv.f) ? "sel" : "", nb.includes(r.id) ? "nb" : "", r.id === (mv == null ? void 0 : mv.t) ? "tgt" : ""].join(" ");
    return `<path d="${GEO.mini[r.id]}" fill="${colOf(G, side)}" class="${cls}" data-cqr="${r.id}"/>`;
  }).join("");
  const labels = REGIONS.map((r) => {
    const n = sum5(G.army[r.id]);
    return `<g class="lb ${G.own[r.id] === me ? "mine" : ""}" data-cqr="${r.id}"><circle cx="${r.x}" cy="${r.y}" r="${R[r.id].cap ? 34 : 28}" fill="${colOf(G, G.own[r.id])}"/><text x="${r.x}" y="${r.y + 12}">${G.army[r.id][4] ? "👑" : ""}${n}</text></g>`;
  }).join("");
  const h = `<svg class="cqp-map" viewBox="0 0 1600 900"><path d="${GEO.coastMini}" class="coast"/>${paths}${labels}</svg>`;
  mapCache = { k, h };
  return h;
}
function regionBtn(S, ctx, r, extra = "", data = "data-cqsel") {
  const G = S.party;
  return `<button class="cqp-rb ${selR === r ? "on" : ""}" ${data}="${r}" style="--rc:${colOf(G, G.own[r])}"><span>${R[r].cap ? "🏰" : TERR[R[r].terr].e}</span><b>${R[r].short}</b><small>${mix(G.army[r])}</small>${extra}</button>`;
}
function tabBuild(S, ctx) {
  const G = S.party, me = ctx.myTeam.id, my = ctx.my;
  const mine = REGIONS.filter((r) => G.own[r.id] === me).map((r) => r.id);
  if (!mine.includes(selR)) selR = mine.includes(capOf(G, me)) ? capOf(G, me) : mine[0];
  if (!selR) return '<p class="muted">No tenéis tierras… ¡reconquistad alguna!</p>';
  const cur = (my.plan || []).find((o) => o.k === "b" && o.r === selR);
  const b = G.bld[selR] || {};
  const have = BUILD_KEYS.filter((k) => b[k]).map((k) => `${BUILD[k].e}${k === "muralla" || k === "torre" ? b[k] : ""}`).join(" ") || "—";
  const leftNoCur = cur ? (my.left || [0, 0, 0]).map((v, k) => {
    var _a;
    return v + (((_a = buildCost(G, me, selR, cur.b)) == null ? void 0 : _a[k]) || 0);
  }) : my.left || [0, 0, 0];
  const list = BUILD_KEYS.map((k) => {
    var _a;
    const why = buildWhyNot(G, me, selR, k);
    if (why === "Ya está construido" || why === "Solo en vuestra capital" || why === "Ya tenéis maravilla" || why === "Solo en colina o montaña") return "";
    const c = buildCost(G, me, selR, k);
    const poor = c && !fits(leftNoCur, c);
    const lv = (b[k] || 0) + 1;
    const nm = k === "muralla" || k === "torre" ? `${BUILD[k].name} nivel ${lv}` : k === "maravilla" ? `${BUILD[k].name}: ${(_a = FACTIONS[my.fac]) == null ? void 0 : _a.wonder}` : BUILD[k].name;
    const tip = k === "maravilla" ? G.cfg.mode === "reinos" ? "+5 de gloria" : "Vuestros ejércitos atacan +10 %" : BUILD[k].tip;
    const on = (cur == null ? void 0 : cur.b) === k;
    return `<button class="cqp-bi ${on ? "on" : ""}" data-cqb="${k}" ${why || poor && !on ? "disabled" : ""}><span class="e">${BUILD[k].e}</span><div><b>${nm}</b><small>${tip}</small>${why ? `<small class="why">${why}</small>` : ""}</div><em>${on ? "✅" : c ? costTxt(c) : ""}</em></button>`;
  }).join("");
  return `<h3 class="cqp-t">🏗️ ¿Qué construimos?</h3>${miniMap(S, ctx, "b")}
    <div class="cqp-rs">${mine.map((r) => regionBtn(S, ctx, r, (my.plan || []).some((o) => o.k === "b" && o.r === r) ? "<i>🔨</i>" : "")).join("")}</div>
    <div class="cqp-sel"><b>${R[selR].name}</b> <small>${TERR[R[selR].terr].e} ${TERR[R[selR].terr].name} · edificios: ${have}</small></div>
    <p class="cqp-hint">Una obra por región y ronda. Se termina al acabar la ronda.</p>
    ${cur ? `<div class="cqp-cur">🔨 En obras: <b>${BUILD[cur.b].e} ${BUILD[cur.b].name}</b><button class="cqp-x" data-cqun="${cur.id}">✖️</button></div>` : ""}
    <div class="cqp-list">${list}</div>`;
}
function tabRecruit(S, ctx) {
  const G = S.party, me = ctx.myTeam.id, my = ctx.my;
  const mine = REGIONS.filter((r) => G.own[r.id] === me).map((r) => r.id);
  const places = mine.filter((r) => ["i", "a", "j", "c"].some((u) => canRecruit(G, me, r, u)));
  if (!places.length) return `<h3 class="cqp-t">⚔️ Reclutar</h3><p class="muted">Necesitáis un 🛡️ cuartel, 🏹 arquería, 🐎 establo o ⚙️ taller. Construidlos en la pestaña 🏗️.</p>`;
  if (!places.includes(selR)) selR = places[0];
  const full = my.cap && my.cap.used >= my.cap.max;
  const rows = ["i", "a", "j", "c"].map((u) => {
    var _a;
    const ok = canRecruit(G, me, selR, u);
    const cur = ((_a = (my.plan || []).find((o) => o.k === "r" && o.r === selR && o.u === u)) == null ? void 0 : _a.n) || 0;
    const c = unitCost(G, me, u);
    const can = ok && fits(my.left || [0, 0, 0], c) && !full;
    return `<div class="cqp-ur ${ok ? "" : "off"}"><span class="e">${UNITS[u].e}</span><div><b>${unitNm(my.fac, u)}</b><small>${ok ? `${costTxt(c)} · ⚔️${UNITS[u].atk} ❤️${UNITS[u].hp} · ${UNITS[u].tip}` : `Hace falta ${BUILD[UNITS[u].build].e} ${BUILD[UNITS[u].build].name.toLowerCase()} aquí`}</small></div>
      ${ok ? `<div class="cqp-step"><button data-cqr-u="${u}" data-d="-1" ${cur ? "" : "disabled"}>−</button><b>${cur}</b><button data-cqr-u="${u}" data-d="1" ${can ? "" : "disabled"}>+</button></div>` : ""}</div>`;
  }).join("");
  return `<h3 class="cqp-t">⚔️ Reclutar soldados</h3>
    <div class="cqp-rs">${places.map((r) => regionBtn(S, ctx, r, (my.plan || []).some((o) => o.k === "r" && o.r === r) ? "<i>➕</i>" : "")).join("")}</div>
    <div class="cqp-sel"><b>${R[selR].name}</b> <small>ahora: ${mix(G.army[selR])}</small></div>
    ${full ? `<p class="cqp-warn">⚠️ Ejército al máximo (${my.cap.max}). Conquistad más tierras para tener más soldados.</p>` : ""}
    <div class="cqp-list">${rows}</div>
    <p class="cqp-hint">🛡️ vence a 🐎 · 🐎 vence a 🏹 · 🏹 vence a 🛡️ · 🪨 rompe murallas. Los nuevos aparecen al final de la ronda (no pueden moverse hasta la siguiente).</p>`;
}
function tabMove(S, ctx) {
  var _a;
  const G = S.party, me = ctx.myTeam.id, my = ctx.my;
  const out = my.out || {};
  const mine = REGIONS.filter((r) => G.own[r.id] === me && sum5(G.army[r.id]) + G.army[r.id][4] > 0).map((r) => r.id);
  if (mv && !mine.includes(mv.f)) mv = null;
  const moves = (my.plan || []).filter((o) => o.k === "m");
  const planned = moves.length ? `<div class="cqp-mvs">${moves.map((o) => `<div class="cqp-mvo ${G.own[o.t] === me ? "" : "atk"}">${G.own[o.t] === me ? "➡️" : "⚔️"} <b>${R[o.f].short} → ${R[o.t].short}</b> <small>${mix(o.n)}</small><button class="cqp-x" data-cqun="${o.id}">✖️</button></div>`).join("")}</div>` : "";
  if (!mv) {
    return `<h3 class="cqp-t">🗺️ Mover y atacar</h3>${miniMap(S, ctx, "m")}${planned}
      <p class="cqp-hint">1️⃣ Elige un ejército (toca el mapa o un botón):</p>
      <div class="cqp-rs">${mine.map((r) => regionBtn(S, ctx, r, out[r] ? `<i>🚶${sum5(out[r]) + out[r][4]}</i>` : "", "data-cqf")).join("") || '<p class="muted">No tenéis soldados.</p>'}</div>`;
  }
  const f = mv.f;
  const avail = G.army[f].map((v, k) => {
    var _a2, _b;
    return v - (((_a2 = out[f]) == null ? void 0 : _a2[k]) || 0) + (mv.t ? ((_b = moves.find((o) => o.f === f && o.t === mv.t)) == null ? void 0 : _b.n[k]) || 0 : 0);
  });
  if (!mv.t) {
    const nbs = R[f].adj.map((t2) => {
      var _a2;
      const o = G.own[t2], own2 = o === me, ally = !own2 && allied(G, me, o);
      const ev = (_a2 = G.event) == null ? void 0 : _a2.id;
      const blocked = ally ? "Es de un aliado" : ev === "tormenta" && TERR[R[t2].terr] && R[t2].terr === "rio" ? "Tormenta en el río" : ev === "tregua" && isHuman(G, o) && !own2 ? "Tregua" : "";
      const b = G.bld[t2] || {};
      const info = own2 ? `ahora: ${mix(G.army[t2])}` : `${o === "n" ? "🏘️ " : ""}${mix(G.army[t2])} · ${TERR[R[t2].terr].e} ${TERR[R[t2].terr].name}${b.muralla ? ` · 🧱${b.muralla}` : ""}${b.torre ? ` · 🗼${b.torre}` : ""}`;
      return `<button class="cqp-nb ${own2 ? "mv" : "atk"}" data-cqt="${t2}" ${blocked ? "disabled" : ""} style="--rc:${colOf(G, o)}"><b>${own2 ? "➡️ Mover a" : "⚔️ Atacar"} ${R[t2].short}</b><small>${own2 ? "" : nameOf(G, o) + " · "}${info}${blocked ? ` · 🚫 ${blocked}` : ""}</small></button>`;
    }).join("");
    return `<h3 class="cqp-t">🗺️ Desde ${R[f].name}</h3>${miniMap(S, ctx, "m")}
      <div class="cqp-sel">Ejército: <b>${mix(avail)}</b> <button class="cqp-back" data-cqback="1">↩️ Otro</button></div>
      <p class="cqp-hint">2️⃣ ¿A dónde vamos?</p><div class="cqp-list">${nbs}</div>`;
  }
  const t = mv.t, own = G.own[t] === me;
  const n = mv.n.map((v, k) => Math.max(0, Math.min(v, avail[k])));
  mv.n = n;
  let badge = "";
  if (!own && sum5(n)) {
    const p = predict(G, me, n, t);
    badge = p.empty ? '<div class="cqp-pred g">🟢 Está vacía: ¡se ocupa sin luchar!</div>' : p.win ? p.left >= Math.max(2, p.start * 0.45) ? `<div class="cqp-pred g">🟢 Buena idea (quedarían ~${p.left})</div>` : `<div class="cqp-pred y">🟡 Muy igualado (quedarían ~${p.left})</div>` : `<div class="cqp-pred r">🔴 Muy difícil (resistirían ~${p.defLeft})</div>`;
    if (G.cfg.mode === "alianza") badge += '<p class="cqp-hint">🤝 Si un aliado ataca el mismo sitio, ¡atacáis juntos!</p>';
  }
  const rows = U.map((u, k) => avail[k] ? `<div class="cqp-ur"><span class="e">${UNITS[u].e}</span><div><b>${unitNm(my.fac, u)}</b><small>hay ${avail[k]}</small></div><div class="cqp-step"><button data-cqn="${k}" data-d="-1" ${n[k] ? "" : "disabled"}>−</button><b>${n[k]}</b><button data-cqn="${k}" data-d="1" ${n[k] < avail[k] ? "" : "disabled"}>+</button></div></div>` : "").join("");
  return `<h3 class="cqp-t">${own ? "➡️ Mover" : "⚔️ Atacar"}: ${R[f].short} → ${R[t].short}</h3>
    ${own ? "" : `<div class="cqp-sel">Defienden: <b>${mix(G.army[t])}</b> <small>${TERR[R[t].terr].e} ${TERR[R[t].terr].name}${((_a = G.bld[t]) == null ? void 0 : _a.muralla) ? ` · 🧱 muralla ${G.bld[t].muralla}` : ""}</small></div>`}
    <div class="cqp-qk"><button data-cqall="1">Todos</button><button data-cqall="0.5">La mitad</button><button data-cqall="0">Ninguno</button></div>
    <div class="cqp-list">${rows}</div>${badge}
    <div class="cqp-ok"><button class="btn ghost" data-cqback="2">↩️ Atrás</button><button class="btn green" data-cqgo="1" ${sum5(n) + n[4] ? "" : "disabled"}>✅ ${own ? "Mover" : "¡Atacar!"} (${sum5(n)}${n[4] ? "+👑" : ""})</button></div>`;
}
function tabPlan(S, ctx) {
  const G = S.party, my = ctx.my, me = ctx.myTeam.id;
  const ord = my.plan || [];
  const who = (pid) => {
    if (pid === "auto") return "🤖";
    const p = ctx.P(pid);
    return p ? ctx.avatar(p, ctx.photos) : "❔";
  };
  const txt = (o) => o.k === "b" ? `${BUILD[o.b].e} Construir <b>${BUILD[o.b].name}</b> en ${R[o.r].short}` : o.k === "r" ? `${UNITS[o.u].e} Reclutar <b>${o.n} ${unitNm(my.fac, o.u, o.n)}</b> en ${R[o.r].short}` : o.k === "m" ? `${G.own[o.t] === me ? "➡️ Mover" : "⚔️ Atacar"} <b>${R[o.f].short} → ${R[o.t].short}</b> <small>${mix(o.n)}</small>` : `🎁 Regalo a <b>${nameOf(G, o.to)}</b>: ${costTxt(o.res)}`;
  const gifts = G.cfg.mode === "alianza" && G.teams.length > 1 ? `<div class="cqp-gift"><b>🎁 Regalar a un aliado</b>${G.teams.filter((t) => t.id !== me).map((t) => {
    var _a;
    const cur = ((_a = ord.find((o) => o.k === "g" && o.to === t.id)) == null ? void 0 : _a.res) || [0, 0, 0];
    return `<div class="cqp-gr" style="--rc:${colOf(G, t.id)}"><span>${FACTIONS[G.fac[t.id]].emblem}</span>${[0, 1, 2].map((k) => `<button data-cqgift="${t.id}" data-k="${k}">+2${RES[k]}</button>`).join("")}<small>${cur.some((v) => v) ? costTxt(cur) : ""}</small></div>`;
  }).join("")}</div>` : "";
  return `<h3 class="cqp-t">📜 Plan del reino (${ord.length})</h3>
    ${ord.length ? `<div class="cqp-ords">${ord.map((o) => `<div class="cqp-ord ${o.k === "m" && G.own[o.t] !== me ? "atk" : ""}"><span class="cqp-by">${who(o.by)}</span><div>${txt(o)}</div><button class="cqp-x" data-cqun="${o.id}">✖️</button></div>`).join("")}</div>` : '<p class="muted">Todavía no hay órdenes. Usad las pestañas de abajo o pedid una sugerencia.</p>'}
    <button class="btn cqp-sug" data-cqsug="all">🪄 Sugerencia del consejero</button>
    ${gifts}
    <p class="cqp-hint">Todo el equipo ve y cambia el mismo plan. Cuando estéis de acuerdo, pulsad <b>✅ ¡Listos!</b> (si alguien cambia algo, hay que volver a pulsarlo).</p>`;
}
function waitView(S, ctx) {
  var _a;
  const G = S.party, me = ctx.myTeam, F = FACTIONS[ctx.my.fac] || FACTIONS.loma, role = ROLES[ctx.my.role];
  if (G.stage === "intro") {
    return `<div class="cqp-wait"><div class="cqp-big" style="--tc:${F.color}">${F.emblem}</div><h2>${F.name}</h2><p class="cqp-bon">${F.bonus}</p>
      <div class="cqp-role" style="--tc:${F.color}"><span>${role == null ? void 0 : role.e}</span><div><b>Eres el ${role == null ? void 0 : role.name}</b><small>${role == null ? void 0 : role.d}. Pero todos pueden hacer de todo.</small></div></div>
      <div class="cqp-roles">${me.pids.filter((pid) => pid !== ctx.pid).map((pid) => {
      var _a2, _b;
      const p = ctx.P(pid);
      return p ? `<span>${ctx.avatar(p, ctx.photos)}<b>${ctx.esc(p.name)}</b><small>${(_a2 = ROLES[G.roles[pid]]) == null ? void 0 : _a2.e} ${(_b = ROLES[G.roles[pid]]) == null ? void 0 : _b.name}</small></span>` : "";
    }).join("")}</div>
      <div class="cqp-how"><p>1️⃣ Cada ronda os dan 🌾 🪵 🪙.</p><p>2️⃣ En el móvil: 🏗️ construid, ⚔️ reclutad y 🗺️ mandad ejércitos.</p><p>3️⃣ Pulsad <b>✅ ¡Listos!</b> y mirad las batallas en la tele.</p><p>🎯 ${G.cfg.mode === "alianza" ? "¡Todos juntos contra la Torre de Ceniza!" : "Gana el reino con más gloria 👑."}</p></div>
      <p class="muted">📺 Mirad la explicación en la tele · empieza en ${cd(G.introEndsAt)} s</p></div>`;
  }
  const res = G.res;
  const mine = (b) => b.att.some((a) => a.team === me.id) || b.def.team === me.id;
  if (G.stage === "event") {
    const ev = EVENTS[G.event.id];
    return `<div class="cqp-wait"><div class="cqp-evc"><div>${ev.e}</div><h2>${ev.name}</h2><p>${ev.d}</p></div><p class="muted">📺 Mira la tele</p></div>`;
  }
  if (G.stage === "harvest") {
    const inc = ((_a = G.inc) == null ? void 0 : _a[me.id]) || [0, 0, 0];
    return `<div class="cqp-wait"><div class="cqp-big">🌾</div><h2>¡Cosecha!</h2><p class="cqp-inc">+${inc[0]} 🌾 · +${inc[1]} 🪵 · +${inc[2]} 🪙</p><p class="muted">Enseguida podréis planear… 📺</p></div>`;
  }
  if (G.stage === "march" || G.stage === "battle") {
    const bs = ((res == null ? void 0 : res.battles) || []).filter(mine);
    return `<div class="cqp-wait"><div class="cqp-big">📺</div><h2>¡Mira la tele!</h2>${bs.length ? `<p>Tus batallas:</p><div class="cqp-bl">${bs.map((b) => `<div>⚔️ <b>${R[b.r].name}</b></div>`).join("")}</div>` : "<p>Tus ejércitos no luchan esta ronda.</p>"}</div>`;
  }
  if (G.stage === "summary" || G.stage === "final") {
    const won = ((res == null ? void 0 : res.conquered) || []).filter((c) => c.to === me.id && !c.exile), lost = ((res == null ? void 0 : res.conquered) || []).filter((c) => c.from === me.id);
    const bs = ((res == null ? void 0 : res.battles) || []).filter(mine);
    const wins = bs.filter((b) => b.win === "A" === b.att.some((a) => a.team === me.id)).length;
    return `<div class="cqp-wait"><div class="cqp-big">📜</div><h2>${G.stage === "final" ? "Fin de la guerra" : `Ronda ${G.round}`}</h2>
      ${won.length ? `<p class="cqp-good">🎉 Conquistáis: <b>${won.map((c) => R[c.r].short).join(", ")}</b></p>` : ""}${lost.length ? `<p class="cqp-bad">😱 Perdéis: <b>${lost.map((c) => R[c.r].short).join(", ")}</b></p>` : ""}
      ${bs.length ? `<p>⚔️ Batallas: ${bs.length} · ganadas: ${wins}</p>` : ""}${!won.length && !lost.length && !bs.length ? "<p>Ronda tranquila.</p>" : ""}
      <p>${G.cfg.mode === "reinos" ? "👑 Gloria" : "⭐ Méritos"}: <b>${G.glory[me.id] || 0}</b></p><p class="muted">📺 Mira la tele</p></div>`;
  }
  return '<div class="cqp-wait"><h2>📺 ¡Mira la tele!</h2></div>';
}
export function view(S, ctx) {
  var _a, _b, _c, _d, _e;
  const G = S.party, my = ctx.my || {};
  if (lastGame !== String(S.games)) {
    lastGame = String(S.games);
    tab = null;
    selR = null;
    mv = null;
    mapCache = { k: "", h: "" };
  }
  if (!ctx.myTeam) return "";
  if (G.stage !== lastStage) {
    if (G.stage === "plan") mv = null;
    lastStage = G.stage;
  }
  const vk = G.stage + G.round;
  if (vk !== vibKey) {
    vibKey = vk;
    if (G.stage === "plan") (_a = ctx.vib) == null ? void 0 : _a.call(ctx, [120, 60, 120]);
    if (G.stage === "battle" && (((_b = G.res) == null ? void 0 : _b.battles) || []).some((b) => b.att.some((a) => a.team === ctx.myTeam.id) || b.def.team === ctx.myTeam.id)) (_c = ctx.vib) == null ? void 0 : _c.call(ctx, [200, 80, 200, 80, 300]);
  }
  if (!tab) tab = ((_d = ROLES[my.role]) == null ? void 0 : _d.tab) || "p";
  const F = FACTIONS[my.fac] || FACTIONS.loma;
  if (G.stage !== "plan") return `<div class="cqp" style="--tc:${F.color};--td:${F.dark}">${header(S, ctx)}${waitView(S, ctx)}</div>`;
  const body = tab === "b" ? tabBuild(S, ctx) : tab === "r" ? tabRecruit(S, ctx) : tab === "m" ? tabMove(S, ctx) : tabPlan(S, ctx);
  const n = (my.plan || []).length;
  const me = ctx.myTeam, rdy = ((_e = G.ready) == null ? void 0 : _e[me.id]) || [];
  const wait = me.pids.filter((pid) => {
    var _a2;
    return !rdy.includes(pid) && ((_a2 = ctx.P(pid)) == null ? void 0 : _a2.connected) !== false && pid !== ctx.pid;
  }).map((pid) => {
    var _a2;
    return ctx.esc(((_a2 = ctx.P(pid)) == null ? void 0 : _a2.name) || "");
  });
  const ready = `<div class="cqp-rdy">${my.ready ? `<button class="btn ghost" data-cqready="0">✅ ¡Listos! ${wait.length ? `<small>esperando a ${wait.join(", ")}…</small>` : "<small>esperando a los demás reinos…</small>"}</button>` : `<button class="btn green" data-cqready="1">✅ ¡Listos! <small>(${n} ${n === 1 ? "orden" : "órdenes"})</small></button>`}</div>`;
  const tabs = [["b", "🏗️", "Construir"], ["r", "⚔️", "Reclutar"], ["m", "🗺️", "Mover"], ["p", "📜", `Plan (${n})`]];
  return `<div class="cqp plan" style="--tc:${F.color};--td:${F.dark}">${header(S, ctx)}${my.auto ? '<div class="cqp-auto">🤖 El piloto automático ha hecho un plan. Podéis cambiarlo.</div>' : ""}<div class="cqp-body">${body}</div>${ready}
    <nav class="cqp-tabs">${tabs.map(([k, e, t]) => `<button class="${tab === k ? "on" : ""}" data-cqtab="${k}"><span>${e}</span>${t}</button>`).join("")}</nav></div>`;
}
export function bind(S, ctx) {
  var _a;
  const G = S.party, me = (_a = ctx.myTeam) == null ? void 0 : _a.id, my = ctx.my || {};
  if (!me) return;
  const $$ = (q) => document.querySelectorAll(q);
  const re = (top) => {
    ctx.rerender();
    if (top) window.scrollTo(0, 0);
  };
  $$("[data-cqtab]").forEach((b) => b.onclick = () => {
    var _a2;
    tab = b.dataset.cqtab;
    mv = null;
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 10);
    re(true);
  });
  $$("[data-cqsel]").forEach((b) => b.onclick = () => {
    selR = b.dataset.cqsel;
    re();
  });
  $$("[data-cqr]").forEach((b) => b.onclick = () => {
    const r = b.dataset.cqr;
    if (tab === "m") {
      if (!mv && G.own[r] === me) {
        mv = { f: r, t: null, n: [0, 0, 0, 0, 0] };
      } else if (mv && !mv.t && R[mv.f].adj.includes(r)) {
        mv.t = r;
        mv.n = (G.army[mv.f] || []).map((v, k) => {
          var _a2, _b;
          return v - (((_b = (_a2 = my.out) == null ? void 0 : _a2[mv.f]) == null ? void 0 : _b[k]) || 0);
        });
      } else if (G.own[r] === me) mv = { f: r, t: null, n: [0, 0, 0, 0, 0] };
      re();
      return;
    }
    if (G.own[r] === me) {
      selR = r;
      re();
    }
  });
  $$("[data-cqb]").forEach((b) => b.onclick = () => {
    var _a2;
    const cur = (my.plan || []).find((o) => o.k === "b" && o.r === selR);
    if ((cur == null ? void 0 : cur.b) === b.dataset.cqb) ctx.act("unorder", { id: cur.id });
    else ctx.act("order", { o: { k: "b", r: selR, b: b.dataset.cqb } });
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 20);
  });
  $$("[data-cqun]").forEach((b) => b.onclick = (e) => {
    var _a2;
    e.stopPropagation();
    ctx.act("unorder", { id: b.dataset.cqun });
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 15);
  });
  $$("[data-cqr-u]").forEach((b) => b.onclick = () => {
    var _a2, _b;
    const u = b.dataset.cqrU, cur = ((_a2 = (my.plan || []).find((o) => o.k === "r" && o.r === selR && o.u === u)) == null ? void 0 : _a2.n) || 0;
    ctx.act("order", { o: { k: "r", r: selR, u, n: Math.max(0, cur + Number(b.dataset.d)) } });
    (_b = ctx.vib) == null ? void 0 : _b.call(ctx, 12);
  });
  $$("[data-cqf]").forEach((b) => b.onclick = () => {
    mv = { f: b.dataset.cqf, t: null, n: [0, 0, 0, 0, 0] };
    re(true);
  });
  $$("[data-cqt]").forEach((b) => b.onclick = () => {
    const t = b.dataset.cqt, ex = (my.plan || []).find((o) => o.k === "m" && o.f === mv.f && o.t === t);
    mv.t = t;
    const avail = G.army[mv.f].map((v, k) => {
      var _a2, _b;
      return v - (((_b = (_a2 = my.out) == null ? void 0 : _a2[mv.f]) == null ? void 0 : _b[k]) || 0) + ((ex == null ? void 0 : ex.n[k]) || 0);
    });
    mv.n = ex ? ex.n.slice() : avail;
    re(true);
  });
  $$("[data-cqback]").forEach((b) => b.onclick = () => {
    if (b.dataset.cqback === "2") mv.t = null;
    else mv = null;
    re(true);
  });
  $$("[data-cqn]").forEach((b) => b.onclick = () => {
    var _a2;
    const k = +b.dataset.cqn;
    mv.n[k] = Math.max(0, mv.n[k] + Number(b.dataset.d));
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 8);
    re();
  });
  $$("[data-cqall]").forEach((b) => b.onclick = () => {
    const ex = (my.plan || []).find((o) => o.k === "m" && o.f === mv.f && o.t === mv.t);
    const avail = G.army[mv.f].map((v, k) => {
      var _a2, _b;
      return v - (((_b = (_a2 = my.out) == null ? void 0 : _a2[mv.f]) == null ? void 0 : _b[k]) || 0) + ((ex == null ? void 0 : ex.n[k]) || 0);
    });
    const f = Number(b.dataset.cqall);
    mv.n = avail.map((v, k) => k === 4 ? f >= 1 ? v : 0 : f === 0.5 ? Math.ceil(v / 2) : Math.round(v * f));
    re();
  });
  $$("[data-cqgo]").forEach((b) => b.onclick = () => {
    var _a2;
    ctx.act("order", { o: { k: "m", f: mv.f, t: mv.t, n: mv.n } });
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 30);
    mv = null;
    re(true);
  });
  $$("[data-cqsug]").forEach((b) => b.onclick = () => {
    var _a2;
    ctx.act("suggest", { tab: null });
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 20);
  });
  $$("[data-cqgift]").forEach((b) => b.onclick = () => {
    var _a2;
    const to = b.dataset.cqgift, k = +b.dataset.k;
    const cur = (((_a2 = (my.plan || []).find((o) => o.k === "g" && o.to === to)) == null ? void 0 : _a2.res) || [0, 0, 0]).slice();
    cur[k] += 2;
    ctx.act("order", { o: { k: "g", to, res: cur } });
  });
  $$("[data-cqready]").forEach((b) => b.onclick = () => {
    var _a2;
    ctx.act("ready", { v: b.dataset.cqready === "1" });
    (_a2 = ctx.vib) == null ? void 0 : _a2.call(ctx, 40);
  });
}
