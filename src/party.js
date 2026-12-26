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

export const GAMES = { parchis, oca, karaoke, dibuix, mimica };
export const PARTY_MODES = Object.keys(GAMES);
export const isParty = (mode) => PARTY_MODES.includes(mode);

const COLORS = ['#e03131', '#f2c12e', '#2f9e44', '#1c7ed6', '#ae3ec9', '#f76707', '#0ca678', '#d6336c', '#5c7cfa', '#74b816'];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const ok = (extra = {}) => ({ ok: true, ...extra });
export const err = (e = 'No es pot fer') => ({ ok: false, error: e });

// Equips: individual (1 persona per equip) o parelles a l'atzar (si sobra algú, l'última parella és de 3)
export function makeTeams(st) {
  const ids = st.players.map((p) => p.id);
  let groups;
  if (st.teamMode === 'parelles' && ids.length >= 2) {
    const s = shuffle([...ids]);
    groups = [];
    for (let i = 0; i < s.length; i += 2) groups.push(s.slice(i, i + 2));
    if (groups.length > 1 && groups[groups.length - 1].length === 1) groups[groups.length - 2].push(groups.pop()[0]);
  } else groups = ids.map((id) => [id]);
  return groups.map((pids, k) => ({ id: 't' + k, pids, color: COLORS[k % COLORS.length], name: ((n) => n.length > 2 ? n.slice(0, -1).join(', ') + ' i ' + n[n.length - 1] : n.join(' i '))(pids.map((id) => st.players.find((p) => p.id === id).name)) }));
}

export function teamCount(st) {
  const n = st.players.length;
  return st.teamMode === 'parelles' ? Math.max(1, Math.floor(n / 2)) : n;
}

export function startParty(st, now) {
  const G = GAMES[st.mode];
  const n = teamCount(st);
  if (n < G.LIMITS.min) return err(G.LIMITS.min === 2 ? (st.teamMode === 'parelles' ? 'Calen almenys 2 parelles (4 persones)' : 'Calen almenys 2 jugadors') : `Calen almenys ${G.LIMITS.min} ${st.teamMode === 'parelles' ? 'parelles' : 'jugadors'}`);
  if (n > G.LIMITS.max) return err(`Com a molt ${G.LIMITS.max} ${st.teamMode === 'parelles' ? 'parelles' : 'jugadors'} en aquest joc${st.teamMode === 'parelles' ? '' : ': proveu per parelles!'}`);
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
  if (!team) return err('No jugues en aquesta partida');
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
