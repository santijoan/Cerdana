import { VIDEOS, vTeaser, vHint, vWas } from './videos.js';
import { TRIVIA_GEN } from './trivia-extra.js';
// Frases del narrador (neutre, com a casa dels avis). La tele les reprodueix amb àudio pregravat (veu castellana)
// i el generador (tools/voice.py) les grava totes a partir d'aquest mateix fitxer.
import { SUSPECTS, ITEMS, ROOMS, CASES, QUESTIONS, TRIVIA, NUMBERS, SUERTE, CARD, PLAYABLE } from './data.js';

export const hashText = (t) => {
  let h = 5381;
  const s = norm(t);
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
export const norm = (t) => String(t).replace(/<[^>]+>/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const N = {
  welcome: '¡Hola, familia! ¡Bienvenidos a Misterio en Úbeda! Escanead el código con el móvil y elegid quién sois.',
  // Tutorial de la tele (public/tv-howto.js): una partida de ejemplo, escena a escena (cada escena = una lista de frases)
  tutorial: [
    ['¡Hola, familia! Antes de empezar, vamos a ver cómo se juega con una partida de ejemplo.',
      'Ha pasado algo en el piso de Úbeda. Tenéis que descubrir tres cosas: quién ha sido, dónde, y con qué.',
      'La tele esconde en un sobre secreto un sospechoso, un sitio y un objeto. ¡Esa es la solución!'],
    ['Todas las demás cartas se reparten entre los jugadores. Cada uno ve las suyas en su móvil.',
      'Muy importante: si una carta la tiene alguien, esa carta no está en el sobre.'],
    ['En el móvil tenéis una libreta de detective.',
      'Celia tiene a Laura, la habitación de la abuela y la aceitera. Esas tres cartas ya salen tachadas solas.'],
    ['Cuando os toque, tirad el dado desde el móvil y avanzad por el pasillo.',
      'Celia saca un cuatro y entra en la cocina.'],
    ['Al entrar en una habitación, hacéis una sospecha.',
      'Celia dice: creo que fue Carlos, en la cocina, con el mando de la tele.',
      'El sitio de la sospecha es siempre la habitación donde estáis.'],
    ['Ahora, por orden, el siguiente jugador mira si tiene alguna de esas tres cartas.',
      'Carlos tiene el mando de la tele. Se lo enseña a Celia en secreto, solo a ella.',
      'Los demás solo ven que ha enseñado una carta, pero no cuál.',
      'Celia lo tacha en su libreta. ¡Ya sabe que no fue con el mando!'],
    ['Otro turno. Celia está en el salón y dice: creo que fue Pau, en el salón, con el hueso de Coco.',
      '¡Nadie tiene ninguna de esas cartas! Eso es muy sospechoso.',
      'Si Celia tampoco las tiene, ¡seguramente son las cartas del sobre!'],
    ['Por el pasillo hay casillas especiales: suerte, votaciones, trivial, reflejos y el olfato de Coco.',
      'Si ganáis, conseguís pistas. Con una pista podéis espiar una carta de otro jugador.'],
    ['Cuando lo tengáis claro, haced una acusación desde el móvil, al principio o al final de vuestro turno.',
      'Celia acusa a Pau, en el salón, con el hueso de Coco. Abrimos el sobre… ¡Ha acertado! ¡Celia gana!',
      'Pero cuidado: si falláis, quedáis eliminados. Eso sí, seguís enseñando vuestras cartas a los demás.'],
    ['Resumen: tirad el dado, haced sospechas, tachad en la libreta y acusad cuando estéis seguros.',
      '¡Ya sabéis jugar, detectives! ¡Vamos a ello!'],
  ],
  caseEnd: '¿Quién lo ha hecho? ¿Dónde? ¿Y con qué? ¡Vosotros sois los detectives!',
  start: '¡Que empiece la investigación!',
  turn: (char) => `Turno de ${CARD[char].art}.`,
  sug: '¡Atención, una sospecha!',
  think: 'Creo que ha sido',
  shown: 'Alguien ha enseñado una carta en secreto.',
  none: '¡Nadie tiene ninguna de estas cartas! Muy sospechoso…',
  mini: { vote: '¡Votación familiar! Todos al móvil.', trivia: '¡Pregunta de trivial para todos!', number: '¿Quién se acerca más? Escribid un número en el móvil.', reflex: '¡Reflejos! ¡Cuando la pantalla se ponga verde, pulsad el botón!' },
  miniWin: '¡gana una pista!',
  miniWinMates: '¡ganan una pista!',
  miniNone: 'Esta vez nadie gana la pista.',
  answerWas: 'La respuesta correcta era…',
  suerte: '¡Carta de la suerte!',
  coco: '¡Coco ha olfateado una pista!',
  spy: 'Alguien está espiando…',
  passage: '¡Un atajo secreto!',
  accuse: '¡Atención! Alguien va a hacer una acusación…',
  fail: '¡Acusación fallida! Queda eliminado.',
  win: (char) => `¡${cap(CARD[char].art)} ha resuelto el misterio! ¡Enhorabuena, detective!`,
  nowin: '¡Nadie ha resuelto el misterio! Y mira que era fácil…',
  bingo: {
    intro: '¡Bienvenidos al bingo musical! Escuchad bien las canciones y, cuando oigáis una de vuestro cartón, tocadla en el móvil.',
    listen: 'Atención… escuchad bien. ¿Qué canción es?',
    hint: 'Una pista:',
    was: 'Era…',
    line: '¡Línea! ¡Tenemos una línea!',
    win: '¡Bingo! ¡Tenemos ganador!',
    videoIntro: '¡Bienvenidos al bingo de videoclips! Si reconocéis la canción, tocadla en el móvil. ¡Vamos allá!',
    videoMid: '¡Uf, esta se la sabe todo el mundo!',
    openers: [
      '¡Guau! ¡Aquí Coco DJ!',
      '¡Subid el volumen!',
      '¡Esta hace bailar hasta a la abuela!',
      '¡Uy, uy, uy, qué canción!',
      '¡A ver quién la adivina primero!',
      '¡Esta la cantáis en la ducha!',
      '¡Que empiece la fiesta!',
      '¡Esta me trae recuerdos!',
      'Preparados, listos… ¡ya!',
      '¡Menuda joya os traigo ahora!',
      '¡Esta es para cantarla a pleno pulmón!',
      '¡Se me rizan las orejas!',
      '¡Abuela, despierta, que esta te gusta!',
      '¡Manos arriba!',
      '¡Esta sonaba en todas las discotecas!',
      'Esta es fácil… ¡o a lo mejor no!',
      '¡Una de mis favoritas!',
      '¡Si la adivináis, os doy un hueso!',
      '¡Alerta musical!',
      '¡Que tiemble el piso de Úbeda!',
      '¡Hasta el belén baila con esta!',
      '¡Poned la oreja!',
      '¡Esta seguro que la habéis bailado!',
      '¡Ay, qué buena es esta!',
      '¡Vamos con la siguiente!',
      '¡Quien la acierte se lleva un aplauso!',
      '¡Esta no se olvida nunca!',
      '¡Coged el micrófono imaginario!',
      '¡Y ahora, una sorpresa!',
      '¡Guau, guau! ¡Que suene!',
      '¡Primas, esta es para vosotras!',
    ],
    party: [
      '¡Venga, que no os veo bailar ni cantar!',
      '¡Todos de pie! ¡Esta es para bailar!',
      '¡Más fuerte, que no os oigo!',
      '¡Abuela, primos, todos a la pista de baile!',
      '¡Que no pare la fiesta!',
      '¡Mueve ese cuerpo, familia!',
      '¡Aquí no se sienta nadie hasta que acabe la canción!',
      '¡Hagamos un trenecito por el pasillo!',
    ],
    numIntro: '¡Bienvenidos al bingo! Marcad en el móvil los números que vayan saliendo. ¡Línea con una fila entera, y bingo con todo el cartón!',
  },
  culprit: 'Y la solución era…',
  again: '¿Queréis jugar otra partida?',
  num: (n) => `Número ${n}.`,
  quizWin: '¡Tenemos ganador del trivial! ¡Muy bien!',
  quizIntro: '¡Bienvenidos al trivial familiar! Responded desde el móvil: cuanto más rápido, más puntos.',
  name: (id) => CARD[id].art,          // "la abuela María"
  room: (id) => CARD[id].a,            // "en la cocina"
  item: (id) => CARD[id].amb,          // "con el abanico de la abuela"
  // parelles (o grups) de la família: "la abuela María y Laura"
  group: (chars) => cap(joinNames(chars.map((c) => CARD[c].art))),
  turnGroup: (chars) => `Turno de ${joinNames(chars.map((c) => CARD[c].art))}.`,
  winGroup: (chars) => `¡${cap(joinNames(chars.map((c) => CARD[c].art)))} han resuelto el misterio! ¡Muy bien, detectives!`,
};
function joinNames(n) { return n.length > 2 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n.join(' y '); }
// Totes les frases del tutorial, seguides (es graven com la resta)
N.howto = N.tutorial.flat();

// Frases que es graven amb to fosc / de misteri
export function darkTexts() {
  return new Set([N.caseEnd, N.sug, N.think, N.none, N.accuse, N.fail, N.culprit, N.nowin, N.spy, N.passage, N.howto[1], ...CASES.map((c) => c.speech)].map(norm));
}
// Frases que es graven amb to entusiasta (presentador del bingo de videoclips)
export function hypeTexts() {
  return new Set([...N.bingo.openers, ...N.bingo.party, N.bingo.videoIntro, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k)))].map(norm));
}
// Totes les frases que es poden dir (per gravar-les)
export function allTexts() {
  const t = [N.welcome, ...N.howto, N.caseEnd, N.start, N.sug, N.think, N.shown, N.none, ...Object.values(N.mini), N.miniWin, N.miniNone, N.answerWas,
    N.miniWinMates, N.suerte, N.coco, ...Object.values(N.bingo).flat(), ...Array.from({ length: 90 }, (_, i) => N.num(i + 1)), N.quizIntro, N.quizWin, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k))), ...N.bingo.openers, ...N.bingo.party, N.spy, N.passage, N.accuse, N.fail, N.nowin, N.culprit, N.again];
  for (const s of SUSPECTS) t.push(N.turn(s.id), N.win(s.id), N.name(s.id));
  for (const a of PLAYABLE) for (const b of PLAYABLE) if (a !== b) t.push(N.group([a, b]), N.turnGroup([a, b]), N.winGroup([a, b]));
  for (const r of ROOMS) t.push(N.room(r.id));
  for (const i of ITEMS) t.push(N.item(i.id));
  for (const c of CASES) t.push(c.speech);
  for (const q of QUESTIONS) t.push(q);
  for (const q of [...TRIVIA, ...TRIVIA_GEN]) { t.push(q[0]); t.push(String(q[1])); }
  for (const q of NUMBERS) t.push(q[0]);
  for (const c of SUERTE) t.push(c.text);
  return [...new Set(t.map(norm))].filter(Boolean);
}
