// Batalla de tanques (mòbil): comandament amb dos joysticks tàctils.
// Esquerra: moure el tanc. Dreta: arrossegar per apuntar i deixar anar per disparar (un toc dispara recte).
// Per parelles: si els dos mòbils hi són, un condueix i l'altre dispara.
// Els mandos s'envien a la tele ({t:'tk'}) com a molt ~16 cops per segon i només quan canvien.
import { TANK_COLORS, TANK_NAMES, LIVES, WINS, MAX_ROUNDS, rolesFor, arenaFor } from './tanques-data.js';

const SEND_MS = 60, MAXR = 58;
let C = null;            // ctx de l'últim bind
let myTeam = null, hp = null, lastSent = 0, sendT = 0, beatT = 0, sentKey = '';
const inp = { mx: 0, my: 0, ax: 0, ay: 0, f: 0 };

function send(force = false, extra = null) {
  if (!C || !C.online?.()) return;
  const now = Date.now();
  const key = [inp.mx, inp.my, inp.ax, inp.ay, inp.f].join();
  if (!force && key === sentKey) return;
  if (!force && now - lastSent < SEND_MS) { if (!sendT) sendT = setTimeout(() => { sendT = 0; send(); }, SEND_MS - (now - lastSent)); return; }
  clearTimeout(sendT); sendT = 0;
  lastSent = now; sentKey = key;
  C.send({ t: 'tk', mx: inp.mx, my: inp.my, ax: inp.ax, ay: inp.ay, f: inp.f, ...(extra || {}) });
}
// mentre es manté el dit quiet, s'envia un batec cada segon (així la tele sap que el mòbil hi és)
setInterval(() => { if (C && (inp.mx || inp.my || inp.ax || inp.ay) && Date.now() - lastSent > 900) send(true); }, 300);
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') { inp.mx = inp.my = inp.ax = inp.ay = 0; send(true); } });
// quan es surt del joc, es desbloqueja el desplaçament de la pàgina
setInterval(() => { if (!document.querySelector('.tkp') && document.documentElement.classList.contains('tk-lock')) document.documentElement.classList.remove('tk-lock'); }, 500);

const r2 = (v) => Math.round(v * 100) / 100;
const miniTank = (c) => `<svg viewBox="0 0 64 48" class="tk-mini"><rect x="2" y="2" width="60" height="12" rx="5" fill="#222"/><rect x="2" y="34" width="60" height="12" rx="5" fill="#222"/><rect x="6" y="8" width="52" height="32" rx="8" fill="${c}"/><circle cx="30" cy="24" r="11" fill="#0004"/><rect x="34" y="20" width="28" height="8" rx="3" fill="#333"/></svg>`;
const names = (ctx, ids) => { const n = ids.map((id) => ctx.esc(ctx.P(id)?.name || '?')); return n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0] || ''; };

function roleLine(S, ctx, role) {
  const me = ctx.myTeam;
  if (me.pids.length < 2) return '';
  const others = me.pids.filter((id) => id !== ctx.pid);
  const roles = rolesFor(me, S.players);
  if (role === 'drive') return `🚗 <b>Tú conduces.</b> Dispara ${names(ctx, others.filter((id) => roles[id] === 'gun'))}.`;
  if (role === 'gun') return `🎯 <b>Tú disparas.</b> Conduce ${names(ctx, others.filter((id) => roles[id] === 'drive'))}.`;
  return '📵 Tu pareja no está conectada: <b>¡lo haces todo tú!</b>';
}

export function view(S, ctx) {
  const G = S.party, me = ctx.myTeam;
  const i = G.teams.indexOf(G.teams.find((t) => t.id === me.id));
  const color = TANK_COLORS[i % TANK_COLORS.length], cname = TANK_NAMES[i % TANK_NAMES.length];
  const role = rolesFor(me, S.players)[ctx.pid] || 'all';
  const head = `<div class="tkp-top" style="--tc:${color}">${miniTank(color)}<div class="tkp-who"><b>Tanque ${cname}</b><small>${G.stage === 'intro' ? 'Práctica' : `Ronda ${G.round} de ${MAX_ROUNDS}`} · ★ ${G.wins[me.id] || 0}/${WINS}</small></div>${G.stage === 'intro' || G.stage === 'play' ? `<span class="tkp-hp" id="tkHp">${'❤️'.repeat(LIVES)}</span>` : ''}<button class="tkp-quit" data-tkquit title="Salir de la partida">🚪</button></div>`;
  if (G.stage === 'intro' || G.stage === 'play') {
    const rl = roleLine(S, ctx, role);
    const move = `<div class="tkp-stick move" data-stick="move"><div class="tkp-base"><div class="tkp-knob"></div></div><span class="tkp-lbl">🕹️ Mover</span></div>`;
    const aim = `<div class="tkp-stick aim" data-stick="aim"><div class="tkp-base"><div class="tkp-knob"></div></div><span class="tkp-lbl">🎯 Apunta y <b>suelta</b> para disparar</span></div>`;
    return `<div class="tkp" style="--tc:${color}">${head}
      <div class="tkp-msg" id="tkMsg">${G.stage === 'intro' ? '🎯 <b>Práctica:</b> los disparos aún no hacen daño. ¡Busca tu tanque en la tele!' : '¡Preparados! Mira la tele 📺'}</div>
      ${rl ? `<div class="tkp-role">${rl}</div>` : ''}
      <div class="tkp-pad ${role}">${role === 'gun' ? '' : move}${role === 'drive' ? '' : aim}</div>
    </div>`;
  }
  // entre rondes / final
  const L = G.last, w = L?.w && ctx.team(L.w);
  const mine = w && w.id === me.id;
  const rank = [...G.teams].sort((a, b) => (G.wins[b.id] - G.wins[a.id]) || (G.kills[b.id] - G.kills[a.id]));
  return `<div class="tkp-between" style="--tc:${color}">${head}
    <div class="panel center"><div class="big-emoji">${mine ? '🏆' : w ? '💥' : '🤝'}</div>
      <h2 style="margin:.2em 0">${mine ? (me.pids.length > 1 ? '¡Habéis ganado la ronda!' : '¡Has ganado la ronda!') : w ? `Ronda para ${ctx.esc(w.name)}` : '¡Empate en esta ronda!'}</h2>
      <p class="muted">${G.stage === 'final' ? '¡Se acabó la batalla! Mira la tele 📺' : `Siguiente arena: ${arenaFor(G.round + 1, G.order).emoji} ${ctx.esc(arenaFor(G.round + 1, G.order).name)}`}</p></div>
    <div class="tkp-rank">${rank.map((t) => `<div class="${t.id === me.id ? 'me' : ''}" style="--tc:${TANK_COLORS[G.teams.indexOf(t) % 12]}"><b>${ctx.esc(t.name)}</b><span>${'★'.repeat(G.wins[t.id] || 0) || '—'}</span><em>💥 ${G.kills[t.id] || 0}</em></div>`).join('')}</div>
  </div>`;
}

function showHp(h, ph) {
  const el = document.getElementById('tkHp'), msg = document.getElementById('tkMsg');
  if (!el || !h) return;
  const [n, alive, shield] = h;
  el.textContent = alive ? '❤️'.repeat(Math.max(0, n)) + (shield ? '🛡️' : '') : '💥';
  if (!msg) return;
  let t = '';
  if (ph === 'practice') t = '🎯 <b>Práctica:</b> los disparos aún no hacen daño. ¡Busca tu tanque en la tele!';
  else if (ph === 'count') t = '⏳ ¡Preparados…! La ronda empieza ya';
  else if (!alive) t = '💥 <b>¡Te han eliminado!</b> Espera a la siguiente ronda y mira la tele 📺';
  else if (ph === 'fight') t = n === 1 ? '⚠️ ¡Te queda <b>una vida</b>! Cuidado…' : '🔥 ¡A luchar! Mira tu tanque en la tele';
  else if (ph === 'end') t = '🏁 ¡Fin de la ronda!';
  if (t && msg._t !== t) { msg._t = t; msg.innerHTML = t; msg.classList.toggle('dead', !alive && ph !== 'practice'); }
  document.querySelector('.tkp-pad')?.classList.toggle('dead', !alive && ph !== 'practice');
}
window.addEventListener('netmsg', (e) => {
  const m = e.detail;
  if (!m || m.t !== 'tkh' || !myTeam || !m.h) return;
  const h = m.h[myTeam];
  if (!h) return;
  const prev = hp;
  hp = { h, ph: m.ph, r: m.r };
  if (prev && prev.r === m.r && m.ph !== 'practice') {
    if (h[0] < prev.h[0] && h[1]) C?.vib(120);
    if (!h[1] && prev.h[1]) C?.vib([220, 90, 220]);
  }
  showHp(h, m.ph);
});

function stick(el, kind) {
  const base = el.querySelector('.tkp-base'), knob = el.querySelector('.tkp-knob');
  let id = null, ox = 0, oy = 0, dx = 0, dy = 0, moved = false;
  const home = () => { base.style.left = ''; base.style.top = ''; knob.style.transform = ''; el.classList.remove('on'); };
  const upd = (e) => {
    dx = e.clientX - ox; dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    if (d > 12) moved = true;
    const k = d > MAXR ? MAXR / d : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const m = Math.min(1, d / MAXR), a = Math.atan2(dy, dx);
    const dead = d < 8;
    if (kind === 'move') { inp.mx = dead ? 0 : r2(Math.cos(a) * m); inp.my = dead ? 0 : r2(Math.sin(a) * m); }
    else if (moved) { inp.ax = r2(Math.cos(a)); inp.ay = r2(Math.sin(a)); }
    send();
  };
  el.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault();
    id = e.pointerId; moved = false;
    try { el.setPointerCapture(id); } catch {}
    const r = el.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY;
    base.style.left = (ox - r.left) + 'px'; base.style.top = (oy - r.top) + 'px';
    el.classList.add('on');
    upd(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { e.preventDefault(); upd(e); } });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    if (kind === 'move') { inp.mx = inp.my = 0; send(true); }
    else {
      const fa = moved ? Math.atan2(dy, dx) : null;
      inp.ax = inp.ay = 0; inp.f++;
      send(true, fa === null ? null : { fa: Math.round(fa * 1000) / 1000 });
      C?.vib(18);
    }
    home();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', (e) => { if (e.pointerId !== id) return; id = null; if (kind === 'move') inp.mx = inp.my = 0; else inp.ax = inp.ay = 0; send(true); home(); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function bind(S, ctx) {
  C = ctx;
  myTeam = ctx.myTeam?.id || null;
  // la pantalla s'ha redibuixat: els dits d'abans ja no compten
  inp.mx = inp.my = inp.ax = inp.ay = 0;
  // el mando tapa la capçalera del mòbil: el botó «Salir» (🚪) va dins del mando i fa servir el de la capçalera
  const q = ctx.$('[data-tkquit]'); if (q) q.onclick = () => document.querySelector('#hdr [data-quit]')?.click();
  const pad = ctx.$('.tkp-pad');
  if (!pad) return;
  document.documentElement.classList.add('tk-lock');
  ctx.$$('[data-stick]').forEach((el) => stick(el, el.dataset.stick));
  ctx.$('.tkp')?.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  sentKey = ''; send(true); // la tele aprèn el comptador de trets
  if (hp && hp.r === (S.party.round || 0)) showHp(hp.h, hp.ph);
}
