// Joc de l'oca al mòbil: botó de tirar quan és el torn del teu equip
import { cellInfo } from './oca-data.js';

export function view(S, ctx) {
  const G = S.party, me = ctx.myTeam;
  const mine = G.turn.team === me.id;
  const busy = ctx.now() < G.busyUntilAt;
  const cur = ctx.team(G.turn.team);
  const pos = G.pos[me.id], info = cellInfo(pos);
  const L = G.last;
  const partner = me.pids.length > 1 ? `<p class="muted center">Juegas con ${ctx.esc(me.pids.filter((id) => id !== ctx.pid).map((id) => ctx.P(id)?.name).join(' y '))}: ${me.pids.length > 2 ? 'cualquiera de vosotros' : 'cualquiera de los dos'} puede tirar.</p>` : '';
  return `<div class="panel center"><h3 style="margin-top:0">🪿 La oca</h3>
      ${ctx.teamChip(me)}
      <p>${me.pids.length > 1 ? 'Estáis' : 'Estás'} en la <b>${pos === 0 ? 'salida' : 'casilla ' + pos}</b> ${info ? info.emoji : ''}${G.skip[me.id] ? ` · ⏳ ${G.skip[me.id]} turno${G.skip[me.id] > 1 ? 's' : ''} sin tirar` : ''}</p></div>
    ${mine && !busy ? `<button class="btn green big-btn" data-oca="roll">🎲 Tirar el dado</button>${partner}`
      : `<div class="panel center"><p>${mine ? 'Espera a que acabe la tirada…' : `Turno de <b>${ctx.esc(cur?.name || '')}</b>`}</p><p class="muted">Mira la tele 📺</p></div>`}
    ${L ? `<p class="muted center">Última tirada: ${ctx.esc(ctx.team(L.team)?.name || '')} ${(ctx.team(L.team)?.pids.length || 1) > 1 ? 'han' : 'ha'} sacado un ${L.d}${L.events.length ? ' · ' + ctx.esc(L.events[L.events.length - 1].text) : ''}</p>` : ''}`;
}
export function bind(S, ctx) {
  const b = ctx.$('[data-oca="roll"]');
  if (b) b.onclick = () => { ctx.vib(40); b.disabled = true; ctx.act('roll'); };
}
