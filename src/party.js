// Jocs de festa: parxís, oca, karaoke i "dibuixa i endevina".
// Tots es poden jugar individualment o per parelles (equips).
// Cada joc és un mòdul a src/games/<id>.js amb aquesta forma:
//   export const LIMITS = { min, max }            // nombre d'equips permès
//   export function start(st, now)                // prepara st.party (ja hi ha st.party.teams)
//   export function act(st, me, team, msg, now)   // acció d'un jugador → ok() / err('…')
//   export function timer(st, now)                // st.timer amb kind 'party' ha vençut → true si canvia res
//   export function pub(st)                       // vista pública (tele i tothom)
//   export function priv(st, pid)                 // vista privada d'un jugador (opcional)
// Quan s'acaba: st.phase = 'partyOver', st.party.winners = [teamId...] i st.timer = null.
import * as parchis from './games/parchis.js';
import * as oca from './games/oca.js';
import * as karaoke from './games/karaoke.js';
import * as dibuix from './games/dibuix.js';
import * as mimica from './games/mimica.js';
import * as cartas from './games/cartas.js';
import * as tanques from './games/tanques.js';
import * as coche from './games/coche.js';
import * as conquista from './games/conquista.js';
import * as dj from './games/dj.js';

export const GAMES = { dj, parchis, oca, karaoke, dibuix, mimica, cartas, tanques, conquista, coche };
export const PARTY_MODES = Object.keys(GAMES);
export const isParty = (mode) => PARTY_MODES.includes(mode);

const COLORS = ['#e03131', '#f2c12e', '#2f9e44', '#1c7ed6', '#ae3ec9', '#f76707', '#0ca678', '#d6336c', '#5c7cfa', '#74b816'];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const ok = (extra = {}) => ({ ok: true, ...extra });
export const err = (e = 'No se puede hacer') => ({ ok: false, error: e });

// Noms d'un grup: "Ana y Carlos" / "Ana, Carlos y Pau"
export const joinNames = (n) => (n.length > 2 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n.join(' y '));

// Parelles de la sala d'espera (st.pairs: [[pid, pid], ...]). Es mantenen quan entra o surt algú;
// com a molt queda una persona sola, que en començar s'afegeix a l'última parella (trio).
export function syncPairs(st, reshuffle = false) {
  const ids = st.players.map((p) => p.id);
  let g = reshuffle ? [] : (st.pairs || []).map((x) => x.filter((id) => ids.includes(id))).filter((x) => x.length);
  const inG = new Set(g.flat());
  const fresh = ids.filter((id) => !inG.has(id));
  for (const id of reshuffle ? shuffle([...fresh]) : fresh) { const open = g.find((x) => x.length < 2); if (open) open.push(id); else g.push([id]); }
  // ajunta les persones soles entre elles
  const singles = g.filter((x) => x.length === 1);
  g = g.filter((x) => x.length > 1);
  for (let i = 0; i < singles.length; i += 2) g.push(singles.slice(i, i + 2).flat());
  // grups de més de 2 (no hauria de passar a la sala): es parteixen
  st.pairs = g.flatMap((x) => { const out = []; for (let i = 0; i < x.length; i += 2) out.push(x.slice(i, i + 2)); return out; });
  syncGroups(st, reshuffle && st.mode === 'conquista');
  return st.pairs;
}

// Grups grans (Reinos de Olivaria): 1–3 equips equilibrats (±1). st.groupN: 'auto' | 1 | 2 | 3
export function groupCount(st) {
  const n = st.players.length, v = st.groupN || 'auto';
  if (v === 'auto') return n <= 1 ? 1 : n <= 5 ? 2 : 3;
  return Math.max(1, Math.min(Number(v) || 1, Math.max(1, n), 3));
}
export function syncGroups(st, reshuffle = false) {
  const ids = st.players.map((p) => p.id), k = groupCount(st);
  let g = reshuffle ? [] : (st.groups || []).map((x) => x.filter((id) => ids.includes(id)));
  if (reshuffle) { const sh = shuffle([...ids]); g = Array.from({ length: k }, (_, i) => sh.filter((_, j) => j % k === i)); }
  while (g.length < k) g.push([]);
  while (g.length > k) { g.sort((a, b) => b.length - a.length); const x = g.pop(); g[g.length - 1].push(...x); }
  const inG = new Set(g.flat());
  for (const id of ids) if (!inG.has(id)) g.reduce((m, x) => (x.length < m.length ? x : m), g[0]).push(id);
  for (let guard = 0; guard < 20; guard++) { // equilibra: com a molt 1 de diferència
    const big = g.reduce((m, x) => (x.length > m.length ? x : m), g[0]), small = g.reduce((m, x) => (x.length < m.length ? x : m), g[0]);
    if (big.length - small.length <= 1) break;
    small.push(big.pop());
  }
  st.groups = g;
  return g;
}
export function swapGroup(st, a, b) {
  const g = syncGroups(st);
  const fa = g.find((x) => x.includes(a)), fb = g.find((x) => x.includes(b));
  if (!fa || !fb || a === b) return false;
  if (fa === fb) return true;
  fa[fa.indexOf(a)] = b; fb[fb.indexOf(b)] = a;
  return true;
}
// Grups definitius per jugar: si queda algú sol, va a l'última parella
export function finalGroups(st) {
  const g = syncPairs(st).map((x) => x.slice());
  const k = g.findIndex((x) => x.length === 1);
  if (k >= 0 && g.length > 1) { const [id] = g.splice(k, 1)[0]; g[g.length - 1].push(id); }
  return g;
}
export function swapPair(st, a, b) {
  const g = syncPairs(st);
  const fa = g.find((x) => x.includes(a)), fb = g.find((x) => x.includes(b));
  if (!fa || !fb || a === b) return false;
  if (fa === fb) return true;
  fa[fa.indexOf(a)] = b; fb[fb.indexOf(b)] = a;
  return true;
}

// Equips: individual (1 persona per equip) o les parelles de la sala (si sobra algú, l'última parella és de 3)
export function makeTeams(st) {
  const ids = st.players.map((p) => p.id);
  const groups = st.teamMode === 'parelles' && ids.length >= 2 ? finalGroups(st) : ids.map((id) => [id]);
  return groups.map((pids, k) => ({ id: 't' + k, pids, color: COLORS[k % COLORS.length], name: joinNames(pids.map((id) => st.players.find((p) => p.id === id).name)) }));
}

export function teamCount(st) {
  const n = st.players.length;
  return st.teamMode === 'parelles' ? Math.max(1, Math.floor(n / 2)) : n;
}

export function startParty(st, now) {
  const G = GAMES[st.mode];
  if (G.TEAMS === 'groups') { // equips grans fets a la sala (st.groups)
    if (!st.players.length) return err('Hace falta al menos 1 jugador');
    const g = syncGroups(st).filter((x) => x.length);
    Object.assign(st, { phase: 'party', games: (st.games || 0) + 1, log: [], timer: null });
    st.party = { kind: st.mode, teamMode: 'groups', teams: G.formTeams(st, g).map((t, k) => ({ ...t, name: joinNames(t.pids.map((id) => st.players.find((p) => p.id === id).name)) })), winners: [], startAt: now };
    G.start(st, now);
    return ok();
  }
  const n = teamCount(st);
  if (n < G.LIMITS.min) return err(G.LIMITS.min === 2 ? (st.teamMode === 'parelles' ? 'Hacen falta al menos 2 parejas (4 personas)' : 'Hacen falta al menos 2 jugadores') : `Hacen falta al menos ${G.LIMITS.min} ${st.teamMode === 'parelles' ? 'parejas' : 'jugadores'}`);
  if (n > G.LIMITS.max) return err(`Como mucho ${G.LIMITS.max} ${st.teamMode === 'parelles' ? 'parejas' : 'jugadores'} en este juego${st.teamMode === 'parelles' ? '' : ': ¡probad por parejas!'}`);
  st.phase = 'party';
  st.games = (st.games || 0) + 1;
  st.log = [];
  st.timer = null;
  st.party = { kind: st.mode, teamMode: st.teamMode || 'solo', teams: makeTeams(st), winners: [], startAt: now };
  G.start(st, now);
  return ok();
}

export const teamOf = (st, pid) => st.party?.teams.find((t) => t.pids.includes(pid)) || null;

export function partyAct(st, me, msg, now) {
  if (!st.party || st.phase !== 'party' || !me) return err();
  const team = teamOf(st, me.id);
  if (!team && !GAMES[st.party.kind].OPEN) return err('No juegas en esta partida'); // (DJ: tothom pot demanar cançons)
  return GAMES[st.party.kind].act(st, me, team, msg, now);
}

// Accions de la tele (p. ex. botó ⏭️): només si el joc exporta tvAct
export function partyTvAct(st, msg, now) {
  if (!st.party || st.phase !== 'party') return err();
  const G = GAMES[st.party.kind];
  return G.tvAct ? G.tvAct(st, msg, now) : err();
}

export function partyTimer(st, now) {
  if (!st.party || st.phase !== 'party') return false;
  return GAMES[st.party.kind].timer(st, now);
}

// En sortir de la pausa, tots els rellotges del joc (camps acabats en "At") s'endarrereixen
export function shiftParty(st, d) {
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) {
      if (typeof o[k] === 'number' && /At$/.test(k)) o[k] += d;
      else if (o[k] && typeof o[k] === 'object') walk(o[k]);
    }
  };
  walk(st.party);
}

export function partyPublic(st) {
  if (!st.party) return null;
  const G = GAMES[st.party.kind];
  return { kind: st.party.kind, teamMode: st.party.teamMode, teams: st.party.teams, winners: st.party.winners || [], startAt: st.party.startAt, ...G.pub(st) };
}
export function partyPrivate(st, pid) {
  if (!st.party) return null;
  const G = GAMES[st.party.kind];
  const t = teamOf(st, pid);
  return { team: t?.id || null, ...(G.priv ? G.priv(st, pid, t) : {}) };
}
