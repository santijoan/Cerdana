// Peces comunes dels jocs de festa (tele i mòbil)
import { avatar, esc, colorOf } from '../shared/client.js';

export const PARTY_INFO = {
  dj: { emoji: '🎧', name: 'DJ / Fiesta', min: 0, max: 99, desc: 'Coco DJ pone videoclips de YouTube y los mezcla. Desde el móvil (QR de la esquina) cualquiera busca canciones en YouTube y las pide: suenan en el siguiente cambio. Si nadie pide nada, pone éxitos para bailar. Funciona solo con la tele, y se puede entrar en cualquier momento.' },
  parchis: { emoji: '🎲', name: 'Parchís', min: 2, max: 4, desc: 'De 2 a 4 jugadores o parejas. Cada pareja comparte color y fichas.' },
  oca: { emoji: '🦢', name: 'La oca', min: 1, max: 8, desc: '¡De oca a oca y tiro porque me toca! Hasta 8 jugadores o parejas.' },
  karaoke: { emoji: '🎤', name: 'Karaoke', min: 1, max: 12, desc: 'Cada jugador o pareja elige una canción y la canta con el karaoke (letra en la tele y música sin voz); los demás la puntúan desde el móvil.' },
  cartas: { emoji: '🃏', name: '¡Última! (cartas)', min: 2, max: 12, desc: 'Juego de cartas: tira del mismo color o número, usa las especiales y quédate sin cartas el primero. ¡Con una carta, pulsa «¡Última!»! Por parejas, la pareja comparte las cartas.' },
  mimica: { emoji: '🤫', name: 'Mímica', min: 2, max: 12, desc: 'Uno hace mímica sin hablar y los demás adivinan. ¡Individual o por parejas!' },
  coche: { emoji: '🚗', name: 'Úbeda al volante', min: 1, max: 12, desc: '¡Conduce por las calles de verdad de Úbeda en 3D, con el móvil de volante! Misiones de taxi para la familia, recados a pie, aceitunas y… ¡encontrar a Coco! Juega uno cada vez y los demás esperan su turno. Por parejas, los dos de la pareja conducen a la vez (pantalla partida) y suman puntos.' },
  tanques: { emoji: '💥', name: 'Batalla de tanques', min: 2, max: 12, desc: '¡Cada uno conduce su tanque desde el móvil! Las balas rebotan en las paredes; gana la ronda el último que queda. Cada ronda, una arena distinta: el salón, la cocina de la abuela, el balcón, el pasillo, el olivar, la plaza Vázquez de Molina, las murallas y Navidad en Úbeda. Por parejas: uno conduce y el otro dispara.' },
  conquista: { emoji: '🏰', name: 'Reinos de Olivaria', min: 1, max: 3, teams: 'groups', desc: 'Estrategia por equipos: construye aldeas y murallas, recluta legiones, arqueros, jinetes y catapultas, y conquista Olivaria… ¡o uníos todos contra el Señor Oscuro!' },
  dibuix: { emoji: '✏️', name: 'Dibuja y adivina', min: 2, max: 12, desc: 'Como el teléfono escacharrado: cada uno escribe algo, otro lo dibuja, el siguiente lo adivina… ¡y al final se ve la cadena!' },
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
  const crowd = (s.party.teams || []).length > 6 ? (s.party.teams.length > 9 ? 'crowd crowd2' : 'crowd') : '';
  return `<div class="pt-over ${crowd}">
    <div class="pt-trophy">🏆</div>
    <h1 class="title-font gold">${w.length ? (several ? 'Han ganado' : 'Ha ganado') : '¡Fin del juego!'}</h1>
    <div class="pt-winners">${w.map((t) => `<div class="pt-win" style="--tc:${t.color}">${teamAvs(s, t, photos, 'big')}<b>${esc(t.name)}</b></div>`).join('')}</div>
    ${body}
    <button class="btn big" id="ptAgain">🔁 Volver a la sala</button></div>`;
}
export function overPhone(s, pid, photos) {
  const w = (s.party.winners || []).map((id) => team(s, id)).filter(Boolean);
  const mt = w.find((t) => t.pids.includes(pid));
  const plural = w.length > 1 || w.some((t) => t.pids.length > 1);
  const names = w.map((t) => t.name);
  return `<div class="center" style="margin-top:12vh"><div class="big-emoji">${mt ? '🏆' : '👏'}</div>
    <h1>${mt ? (mt.pids.length > 1 ? '¡Habéis ganado!' : w.length > 1 ? '¡Has ganado (empate)!' : '¡Has ganado!') : w.length ? `${plural ? 'Han' : 'Ha'} ganado ${esc(names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0])}` : '¡Fin del juego!'}</h1>
    <p class="muted">Mira la tele 📺</p></div>`;
}
export { avatar, esc, colorOf };
