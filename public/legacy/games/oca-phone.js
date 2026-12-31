import { cellInfo, WELL, OCA_END } from "./oca-data.js";
export function view(S, ctx) {
  var _a, _b;
  const G = S.party, me = ctx.myTeam;
  const mine = G.turn.team === me.id;
  const busy = ctx.now() < G.busyUntilAt;
  const intro = busy && !G.last;
  const cur = ctx.team(G.turn.team);
  const pl = me.pids.length > 1;
  const pos = G.pos[me.id], info = cellInfo(pos);
  const sk = G.skip[me.id] || 0, inWell = sk && G.well === me.id && pos === WELL;
  const L = G.last;
  const partner = pl ? `<p class="muted center">Juegas con ${ctx.esc(me.pids.filter((id) => id !== ctx.pid).map((id) => {
    var _a2;
    return (_a2 = ctx.P(id)) == null ? void 0 : _a2.name;
  }).join(" y "))}: ${me.pids.length > 2 ? "cualquiera de vosotros" : "cualquiera de los dos"} puede tirar.</p>` : "";
  const where = pos === 0 ? "la salida" : pos >= OCA_END ? "el jardín de la oca 🏆" : `la casilla <b>${pos}</b>${info ? ` · ${info.emoji} ${ctx.esc(info.name)}` : ""}`;
  let main;
  if (intro) main = `<div class="panel center"><p><b>¡Empezamos!</b> Mira las reglas en la tele 📺</p><p class="muted">Cuando sea ${pl ? "vuestro" : "tu"} turno, verás el botón para tirar el dado.</p></div>`;
  else if (mine && !busy) main = `<p class="center" style="font-size:1.25em;margin:.6em 0 .3em"><b>${pl ? "¡Os toca!" : "¡Te toca!"}</b></p><button class="btn green big-btn" data-oca="roll">🎲 Tirar el dado</button>${partner}`;
  else main = `<div class="panel center"><p>${mine ? "Moviendo la ficha…" : `Turno de <b>${ctx.esc((cur == null ? void 0 : cur.name) || "")}</b>`}</p><p class="muted">Mira la tele 📺</p></div>`;
  return `<div class="panel center"><h3 style="margin-top:0">🦢 La oca</h3>
      ${ctx.teamChip(me)}
      <p>${pl ? "Estáis" : "Estás"} en ${where}</p>
      ${sk ? `<p class="muted">${inWell ? "🕳️ En el pozo: hasta que otro caiga y " + (pl ? "os" : "te") + " rescate" : `⏳ ${sk} turno${sk > 1 ? "s" : ""} sin tirar`}</p>` : ""}</div>
    ${main}
    ${L ? `<p class="muted center">Última tirada: ${ctx.esc(((_a = ctx.team(L.team)) == null ? void 0 : _a.name) || "")} ${(((_b = ctx.team(L.team)) == null ? void 0 : _b.pids.length) || 1) > 1 ? "han" : "ha"} sacado un ${L.d}${L.events.length ? " · " + ctx.esc(L.events[L.events.length - 1].text) : ""}</p>` : ""}`;
}
export function bind(S, ctx) {
  const b = ctx.$('[data-oca="roll"]');
  if (b) b.onclick = () => {
    ctx.vib(40);
    b.disabled = true;
    ctx.act("roll");
  };
}
