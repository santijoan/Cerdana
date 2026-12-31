// ¡Última! — joc de cartes per descartar-se (tele, mòbil i servidor).
// Colors d'Úbeda: verd oliva, blau de rajola (azulejo), terracota i or (la pedra daurada al sol).
// Cada carta: { id, c: 'o'|'a'|'t'|'g'|null (comodins), v: '0'..'9'|'skip'|'rev'|'d2'|'w'|'w4' }

export const COLORS = {
  o: { name: 'Verde oliva', short: 'Verde', emoji: '🫒', hex: '#6f9a2a', dark: '#3f5c12' },
  a: { name: 'Azul azulejo', short: 'Azul', emoji: '💠', hex: '#2366b8', dark: '#123a70' },
  t: { name: 'Rojo terracota', short: 'Rojo', emoji: '🏺', hex: '#cf4f2e', dark: '#7c2814' },
  g: { name: 'Amarillo oro', short: 'Amarillo', emoji: '☀️', hex: '#e9ad1c', dark: '#8a5e00' },
};
export const COLOR_IDS = ['o', 'a', 't', 'g'];

export const VALUES = {
  skip: { name: 'Salta turno', sym: '⦸', pts: 20 },
  rev: { name: 'Cambio de sentido', sym: '⇄', pts: 20 },
  d2: { name: 'Roba 2', sym: '+2', pts: 20 },
  w: { name: 'Comodín', sym: '★', pts: 50 },
  w4: { name: 'Comodín Roba 4', sym: '+4', pts: 50 },
};
export const isWild = (card) => !card.c;
export const cardPts = (card) => (VALUES[card.v] ? VALUES[card.v].pts : Number(card.v));
export const cardName = (card) => (VALUES[card.v] ? VALUES[card.v].name : card.v) + (card.c ? ' ' + COLORS[card.c].short.toLowerCase() : '');

export const DECK_SIZE = 108;
export function makeDeck() {
  const d = [];
  let id = 0;
  for (const c of COLOR_IDS) {
    d.push({ id: id++, c, v: '0' });
    for (let k = 0; k < 2; k++) {
      for (let n = 1; n <= 9; n++) d.push({ id: id++, c, v: String(n) });
      for (const v of ['skip', 'rev', 'd2']) d.push({ id: id++, c, v });
    }
  }
  for (let k = 0; k < 4; k++) { d.push({ id: id++, c: null, v: 'w' }); d.push({ id: id++, c: null, v: 'w4' }); }
  return d;
}

// Es pot tirar si és un comodí, o coincideix el color actual o el número/símbol de la carta de dalt
export const canPlay = (card, top, color) => !card.c || card.c === color || (!!top && card.v === top.v);

// Ordre a la mà: per colors, i dins el color per número; els comodins al final
const VORD = { skip: 10, rev: 11, d2: 12, w: 20, w4: 21 };
export const sortHand = (h) => [...h].sort((a, b) => (COLOR_IDS.indexOf(a.c) + (a.c ? 0 : 9)) - (COLOR_IDS.indexOf(b.c) + (b.c ? 0 : 9)) || (VORD[a.v] ?? Number(a.v)) - (VORD[b.v] ?? Number(b.v)) || a.id - b.id);

// Dibuix d'una carta (HTML). size: classe extra (p. ex. 'big', 'mini')
export function cardHTML(card, cls = '', chosen = null) {
  if (!card) return `<div class="ct-card back ${cls}"><div class="ct-in"><span class="ct-logo">¡Última!</span></div></div>`;
  const col = card.c ? COLORS[card.c] : chosen ? COLORS[chosen] : null;
  const V = VALUES[card.v];
  const sym = V ? V.sym : card.v;
  const wild = !card.c;
  const style = col ? `--cc:${col.hex};--cd:${col.dark}` : '';
  const center = wild
    ? `<div class="ct-wheel">${COLOR_IDS.map((c) => `<i style="--q:${COLORS[c].hex}"></i>`).join('')}<b>${card.v === 'w4' ? '+4' : '★'}</b></div>`
    : `<b class="ct-big ${V ? 'sym ' + card.v : ''}">${sym}</b>`;
  return `<div class="ct-card ${wild ? 'wild' : ''} ${chosen ? 'chosen' : ''} ${cls}" style="${style}" data-v="${card.v}"><div class="ct-in">
    <span class="ct-c tl">${sym}</span>${center}<span class="ct-c br">${sym}</span>${V ? `<span class="ct-lab">${card.v === 'w4' ? 'Comodín +4' : V.name}</span>` : ''}
  </div></div>`;
}

export const TURN_MS = 30000;     // temps per torn
export const DRAWN_MS = 12000;    // després de robar una carta que es pot tirar: temps per decidir
export const CATCH_GRACE_MS = 1500; // marge per prémer «¡Última!» abans que et puguin pillar
export const INTRO_MS = 40000;

// Frases fixes del narrador (es graven amb tools/voice.py)
export const SAY = [
  '¡Bienvenidos a Última! El juego de cartas de la familia.',
  'Tira una carta del mismo color o del mismo número. Si no puedes, roba una.',
  'Cuando te quede una sola carta, pulsa el botón Última. ¡Si te pillan, robas dos!',
  '¡Repartimos las cartas!',
  '¡Empieza la partida!',
  '¡Salta turno!',
  '¡Cambio de sentido!',
  '¡Roba dos!',
  '¡Comodín! Cambio de color.',
  '¡Comodín roba cuatro! ¡Uf!',
  '¡Última carta!',
  '¡Pillado! Roba dos cartas.',
  '¡Se acabó el tiempo! Roba una carta.',
  '¡Ronda terminada!',
  '¡Siguiente ronda!',
  '¡Se ha quedado sin cartas! ¡Victoria!',
  '¡Cambiamos a verde!',
  '¡Cambiamos a azul!',
  '¡Cambiamos a rojo!',
  '¡Cambiamos a amarillo!',
  'Barajamos las cartas del montón.',
  'Si tienes varias cartas iguales, puedes tirarlas juntas. Y siempre puedes robar en vez de tirar.',
  '¡Doble jugada!',
  '¡Triple jugada!',
  '¡Cuádruple jugada! ¡Increíble!',
  '¡Saltan dos turnos!',
  '¡Saltan varios turnos!',
  '¡Doble cambio de sentido! Todo sigue igual.',
  '¡Roba cuatro!',
  '¡Roba seis!',
  '¡Roba ocho! ¡Uf!',
  '¡Roba diez! ¡Madre mía!',
  '¡Roba doce! ¡Madre mía!',
  '¡Roba catorce! ¡Madre mía!',
  '¡Roba dieciséis! ¡Madre mía!',
];
export const SAY_MULTI = { 2: '¡Doble jugada!', 3: '¡Triple jugada!', 4: '¡Cuádruple jugada! ¡Increíble!' };
export const SAY_DRAW = { 4: '¡Roba cuatro!', 6: '¡Roba seis!', 8: '¡Roba ocho! ¡Uf!', 10: '¡Roba diez! ¡Madre mía!', 14: '¡Roba catorce! ¡Madre mía!', 12: '¡Roba doce! ¡Madre mía!', 16: '¡Roba dieciséis! ¡Madre mía!' };
export const SAY_COLOR = { o: '¡Cambiamos a verde!', a: '¡Cambiamos a azul!', t: '¡Cambiamos a rojo!', g: '¡Cambiamos a amarillo!' };
