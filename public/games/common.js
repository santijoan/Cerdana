// Peces comunes dels jocs de festa (tele i mòbil)
import { avatar, esc, colorOf } from '../shared/client.js';

export const PARTY_INFO = {
  parchis: { emoji: '🎲', name: 'Parxís', min: 2, max: 4, desc: 'De 2 a 4 jugadors o parelles. Cada parella comparteix color i fitxes.' },
  oca: { emoji: '🪿', name: "L'oca", min: 1, max: 8, desc: "D'oca a oca i tiro perquè em toca! Fins a 8 jugadors o parelles." },
  karaoke: { emoji: '🎤', name: 'Karaoke', min: 1, max: 12, desc: 'Cada jugador o parella tria una cançó i la canta amb el karaoke (lletra a la tele i música sense veu); els altres el puntuen des del mòbil.' },
  mimica: { emoji: '🤫', name: 'Mímica', min: 2, max: 12, desc: 'Un fa mímica sense parlar i els altres endevinen. Individual o per parelles!' },
  dibuix: { emoji: '✏️', name: 'Dibuixa i endevina', min: 2, max: 12, desc: "Com el telèfon: cadascú escriu una cosa, l'altre la dibuixa, el següent l'endevina… i al final es veu la cadena!" },
};

export const P = (s, id) => s.players.find((p) => p.id === id);
export const teamOf = (s, pid) => s.party?.teams.find((t) => t.pids.includes(pid)) || null;
export const team = (s, id) => s.party?.teams.find((t) => t.id === id) || null;

// Avatars dels membres d'un equip (1 o 2) i el nom
export function teamAvs(s, t, photos, cls = '') {
  if (!t) return '';
  return `<span class="tavs">${t.pids.map((id) => P(s, id)).filter(Boolean).map((p) => avatar(p, photos, cls)).join('')}</span>`;
}
export function teamChip(s, t, photos, extra = '') {
  if (!t) return '';
  return `<span class="tchip" style="--tc:${t.color}">${teamAvs(s, t, photos)}<b>${esc(t.name)}</b>${extra}</span>`;
}
export const teamName = (t) => (t ? t.name : '?');

// Pantalla final comuna (tele): podi i botó per tornar a la sala
export function overTV(s, photos, body = '') {
  const w = (s.party.winners || []).map((id) => team(s, id)).filter(Boolean);
  const several = w.length > 1 || w.some((t) => t.pids.length > 1);
  return `<div class="pt-over">
    <div class="pt-trophy">🏆</div>
    <h1 class="title-font gold">${w.length ? (several ? 'Han guanyat' : 'Ha guanyat') : 'Fi del joc!'}</h1>
    <div class="pt-winners">${w.map((t) => `<div class="pt-win" style="--tc:${t.color}">${teamAvs(s, t, photos, 'big')}<b>${esc(t.name)}</b></div>`).join('')}</div>
    ${body}
    <button class="btn big" id="ptAgain">🔁 Tornar a la sala</button></div>`;
}
export function overPhone(s, pid, photos) {
  const w = (s.party.winners || []).map((id) => team(s, id)).filter(Boolean);
  const mine = w.some((t) => t.pids.includes(pid));
  return `<div class="center" style="margin-top:12vh"><div class="big-emoji">${mine ? '🏆' : '👏'}</div>
    <h1>${mine ? 'Heu guanyat!' : w.length ? `Ha guanyat ${esc(w.map((t) => t.name).join(', '))}` : 'Fi del joc!'}</h1>
    <p class="muted">Mira la tele 📺</p></div>`;
}
export { avatar, esc, colorOf };
