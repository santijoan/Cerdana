import { COLS, GOAL, placeName } from "./parchis-data.js";
export function view(S, ctx) {
  const G = S.party, me = ctx.myTeam, T = G.turn;
  const c = G.col[me.id], col = COLS[c], P = G.pcs[me.id];
  const mine = T.team === me.id && !G.winners.length;
  const intro = T.phase === "intro";
  const cur = ctx.team(T.team);
  const home = P.filter((p) => p < 0).length, goal = P.filter((p) => p === GOAL).length;
  const pl = me.pids.length > 1;
  const partner = me.pids.length > 1 ? `<p class="muted center">Juegas con ${ctx.esc(me.pids.filter((id) => id !== ctx.pid).map((id) => {
    var _a;
    return (_a = ctx.P(id)) == null ? void 0 : _a.name;
  }).join(" y "))}: cualquiera puede tirar y mover.</p>` : "";
  const head = `<div class="panel center pqp-me" style="--pc:${col.hex}"><h3>🎲 Parchís</h3>${ctx.teamChip(me)}
    <p style="margin:10px 0 0"><span class="pqp-col"></span>${pl ? "Sois" : "Eres"} las fichas <b>${col.pl}</b></p>
    <div class="pqp-pcs">${P.map((p, i) => `<span>${i + 1}: ${placeName(c, p)}</span>`).join("")}</div>
    <p class="muted" style="margin:8px 0 0">🏠 ${home} en casa · 🏁 ${goal}/4 en la meta</p></div>`;
  let body;
  if (intro) body = `<div class="panel center"><p>La partida empieza ahora mismo…</p><p class="muted">Mira la tele 📺</p></div>`;
  else if (mine && T.phase === "roll") body = `${T.sixes ? `<p class="pqp-roll">${pl ? "¡Habéis sacado un 6: volved a tirar!" : "¡Has sacado un 6: vuelve a tirar!"}</p>` : ""}<button class="btn green big-btn" data-pq="roll">🎲 Tirar el dado</button>${partner}`;
  else if (mine && T.phase === "pick") {
    const lbl = T.bonusN ? `¡Premio! ${pl ? "Avanzad" : "Avanza"} <b>${T.bonusN}</b> casillas con una ficha:` : `${pl ? "Habéis" : "Has"} sacado un <b>${T.d}</b>${T.v !== T.d ? " (cuenta 7)" : ""}. ¿Qué ficha ${pl ? "movéis" : "mueves"}?`;
    body = `<p class="pqp-roll">${lbl}</p>${T.opts.map((o, k) => `<button class="btn pqp-mv" style="--pc:${col.hex}" data-pqmv="${k}"><i>${o.i + 1}</i><span>${o.exit ? "Sacar una ficha de casa" : `Ficha ${o.i + 1}: ${placeName(c, o.from)} → ${placeName(c, o.to)}`}${o.cap ? "<small>🍴 ¡Se come una ficha! +20</small>" : o.goal ? "<small>🏁 ¡Llega a la meta! +10</small>" : o.exit && o.cap ? "" : ""}</span></button>`).join("")}
      ${T.opts.length === 1 ? '<p class="muted center">Solo hay un movimiento: se hace solo.</p>' : ""}`;
  } else body = `<div class="panel center"><p>${mine ? "Moviendo…" : `Turno de <b>${ctx.esc((cur == null ? void 0 : cur.name) || "")}</b>`}</p><p class="muted">Mira la tele 📺</p></div>`;
  const L = G.last;
  return `${head}${body}${L ? `<p class="muted center pqp-last">${ctx.esc(L.text)}</p>` : ""}`;
}
export function bind(S, ctx) {
  const T = S.party.turn;
  const b = ctx.$('[data-pq="roll"]');
  if (b) b.onclick = () => {
    ctx.vib(40);
    b.disabled = true;
    ctx.act("roll");
  };
  (ctx.$$ ? ctx.$$("[data-pqmv]") : []).forEach((el) => {
    el.onclick = () => {
      ctx.vib(30);
      ctx.$$("[data-pqmv]").forEach((x) => x.disabled = true);
      ctx.act("move", { k: +el.dataset.pqmv, tid: T.id });
    };
  });
}
