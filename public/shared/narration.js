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
  // El narrador del Misteri és el majordom de la casa: formal, misteriós i una mica divertit
  welcome: 'Buenas noches, señoras y señores. Bienvenidos a Misterio en Úbeda. Escaneen el código con el móvil y díganme quiénes son.',
  // Explicació curta (public/tv-explain.js): surt sempre abans de cada partida, mentre la gent es prepara
  // una partida d'exemple simulada, escena a escena (cada escena = una llista de frases)
  explain: [
    ['Señoras y señores, veamos una partida de ejemplo. Juegan Celia, Carlos y la abuela, cada uno con su móvil.'],
    ['Primero, guardo en el sobre secreto un sospechoso, un sitio y un objeto. Esa es la solución que deben descubrir.'],
    ['Las demás cartas se reparten entre los jugadores. Cada uno ve las suyas en el móvil.'],
    ['Las cartas que tiene usted no están en el sobre. Por eso, su libreta de detective las tacha solas.'],
    ['Le toca a Celia. Tira el dado desde el móvil… y saca un cinco.'],
    ['La cocina está a dos casillas. No hace falta el número exacto: Celia entra en la cocina.'],
    ['Dentro de una habitación, se hace una sospecha: quién lo hizo y con qué. El sitio es la habitación donde está.',
      'Celia dice: creo que fue Carlos, en la cocina, con el mando de la tele.'],
    ['Carlos tiene el mando. Se lo enseña en secreto: solo lo ve Celia. Los demás no saben qué carta es.'],
    ['Celia lo tacha en su libreta. Ya sabe que no fue con el mando.'],
    ['Ahora Carlos cae en la lupa. Con la lupa, mira en secreto una carta de quien quiera: elige a la abuela.'],
    ['Cada casilla especial hace algo distinto: el interrogatorio, el teléfono, mis pistas, el olfato de Coco, las trampas, y los juegos para todos, que dan pistas.'],
    ['Y cada pocos turnos, yo mismo les doy una pista a todos: una carta que no está en el sobre. Se tacha sola en todas las libretas.'],
    ['Otro turno. Celia va al salón y sospecha de Pau, en el salón, con el hueso de Coco.',
      'Nadie tiene ninguna de esas cartas. ¡Muy sospechoso! Seguramente están en el sobre.'],
    ['Celia acusa desde el móvil. Abrimos el sobre… ¡Correcto! Celia gana la partida.',
      'Pero cuidado: quien falla la acusación queda eliminado. Eso sí, sigue enseñando sus cartas.'],
    ['Resumen: tiren el dado, sospechen en las habitaciones, tachen en la libreta, y acusen cuando estén seguros. ¡Suerte, detectives!'],
  ],
  // Tutorial de la tele (public/tv-howto.js): una partida de ejemplo, escena a escena (cada escena = una lista de frases)
  tutorial: [
    ['Buenas noches. Soy el mayordomo de la casa, y antes de empezar les enseñaré cómo se juega con una partida de ejemplo.',
      'Ha ocurrido algo en el piso de Úbeda. Ustedes tienen que descubrir tres cosas: quién ha sido, dónde, y con qué.',
      'Yo he guardado en un sobre secreto un sospechoso, un sitio y un objeto. Esa es la solución.'],
    ['Todas las demás cartas se reparten entre los jugadores. Cada uno ve las suyas en su móvil.',
      'Muy importante: si una carta la tiene alguien, esa carta no está en el sobre.'],
    ['En el móvil tienen una libreta de detective.',
      'Celia tiene a Laura, la habitación de la abuela y la aceitera. Esas tres cartas ya salen tachadas solas.'],
    ['Cuando les toque, tiren el dado desde el móvil y avancen por el pasillo.',
      'Celia saca un seis, pero la cocina está a cuatro casillas. No importa: para entrar en una habitación no hace falta el número exacto.'],
    ['Al entrar en una habitación, hacen una sospecha.',
      'Celia dice: creo que fue Carlos, en la cocina, con el mando de la tele.',
      'El sitio de la sospecha es siempre la habitación donde están.'],
    ['Ahora, por orden, el siguiente jugador mira si tiene alguna de esas tres cartas.',
      'Carlos tiene el mando de la tele. Se lo enseña a Celia en secreto, solo a ella.',
      'Los demás solo ven que ha enseñado una carta, pero no cuál.',
      'Celia lo tacha en su libreta. Ya sabe que no fue con el mando.'],
    ['Otro turno. Celia está en el salón y dice: creo que fue Pau, en el salón, con el hueso de Coco.',
      'Nadie tiene ninguna de esas cartas. Eso es muy sospechoso.',
      'Si Celia tampoco las tiene, seguramente son las cartas del sobre.'],
    ['Por el pasillo hay casillas especiales. Con la lupa, miran una carta de quien quieran. En el interrogatorio, alguien les enseña la carta que él elija.',
      'En el teléfono, me preguntan en secreto si una carta está en el sobre. Y en los juegos para todos, se ganan pistas.',
      'Con una pista, espían a quien quieran, y eligen si quieren ver un sospechoso, un sitio o un objeto.'],
    ['Y cada pocos turnos, yo mismo les doy una pista a todos: una carta que no está en el sobre.',
      'Sale en la tele, y se tacha sola en todas las libretas.'],
    ['Cuando lo tengan claro, hagan una acusación desde el móvil, al principio o al final de su turno.',
      'Celia acusa a Pau, en el salón, con el hueso de Coco. Abrimos el sobre… Ha acertado. Celia gana.',
      'Pero cuidado: si fallan, quedan eliminados. Eso sí, siguen enseñando sus cartas a los demás.'],
    ['Resumen: tiren el dado, sospechen, tachen en la libreta y acusen cuando estén seguros.',
      'Ya saben jugar, detectives. Que empiece la investigación.'],
  ],
  // ajudes durant la partida (tv.js stepHints): què toca fer ara
  hint: {
    roll: 'Tire el dado desde el móvil.',
    summoned: 'Puede hacer una sospecha aquí mismo, sin tirar el dado.',
    choose: 'Elija a dónde ir. En las habitaciones se puede hacer una sospecha.',
    suggest: 'Haga su sospecha desde el móvil: quién lo hizo, y con qué.',
    refute: 'Si tiene alguna de estas cartas, enséñesela en secreto desde el móvil.',
    refuteMates: 'Si tienen alguna de estas cartas, enséñensela en secreto desde el móvil.',
    ask: 'Elija qué carta enseña. Solo la verá quien pregunta.',
    end: 'Puede usar una pista, acusar, o terminar el turno.',
  },
  caseEnd: '¿Quién lo ha hecho? ¿Dónde? ¿Y con qué? Ustedes son los detectives.',
  start: 'Señoras y señores, que empiece la investigación.',
  turn: (char) => `Le toca a ${CARD[char].art}.`,
  sug: 'Atención, señores: una sospecha.',
  think: 'Creo que ha sido',
  shown: 'Alguien ha enseñado una carta en secreto.',
  none: 'Nadie tiene ninguna de estas cartas. Muy, muy sospechoso…',
  mini: { vote: 'Votación familiar. Todos al móvil, por favor.', trivia: 'Una pregunta para todos los presentes.', number: '¿Quién se acerca más? Escriban un número en el móvil.', reflex: 'Reflejos. Cuando la pantalla se ponga verde, pulsen el botón.' },
  miniWin: 'se lleva el premio.',
  miniWinMates: 'se llevan el premio.',
  miniVoteWin: 'Quienes han votado como la mayoría ganan una pista.',
  miniNone: 'Esta vez nadie se lleva el premio.',
  answerWas: 'La respuesta correcta era…',
  suerte: 'Una carta de la suerte.',
  coco: 'Coco ha olfateado algo…',
  spy: 'Alguien está espiando…',
  passage: 'Un pasadizo secreto.',
  lupa: 'La lupa del detective. Elija a quién quiere espiar.',
  ask: 'Un interrogatorio. Tendrá que enseñar una carta… la que quiera.',
  phone: 'Ring, ring… Me llaman por teléfono.',
  trap: '¡Cuidado! Una trampa.',
  free: 'Sospecha libre. Puede sospechar de cualquier habitación.',
  key: 'Una llave antigua. Puede ir a la habitación que quiera.',
  butler: 'Señoras y señores, tengo una pista para todos.',
  notSus: 'Les aseguro que no ha sido',
  notRoom: 'Les aseguro que no ocurrió',
  notItem: 'Les aseguro que no se hizo',
  also: 'Y tampoco',
  accuse: 'Silencio, por favor. Alguien va a hacer una acusación…',
  fail: 'Acusación fallida. Queda eliminado.',
  win: (char) => `${cap(CARD[char].art)} ha resuelto el misterio. Mis felicitaciones, detective.`,
  nowin: 'Nadie ha resuelto el misterio. Qué decepción, señores…',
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
  again: '¿Les apetece otra partida?',
  num: (n) => `Número ${n}.`,
  quizWin: '¡Tenemos ganador del trivial! ¡Muy bien!',
  quizIntro: '¡Bienvenidos al trivial familiar! Responded desde el móvil: cuanto más rápido, más puntos.',
  name: (id) => CARD[id].art,          // "la abuela María"
  room: (id) => CARD[id].a,            // "en la cocina"
  item: (id) => CARD[id].amb,          // "con el abanico de la abuela"
  // parelles (o grups) de la família: "la abuela María y Laura"
  group: (chars) => cap(joinNames(chars.map((c) => CARD[c].art))),
  turnGroup: (chars) => `Les toca a ${joinNames(chars.map((c) => CARD[c].art))}.`,
  winGroup: (chars) => `${cap(joinNames(chars.map((c) => CARD[c].art)))} han resuelto el misterio. Mis felicitaciones, detectives.`,
};
function joinNames(n) { return n.length > 2 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n.join(' y '); }
// Totes les frases del tutorial, seguides (es graven com la resta)
N.howto = N.tutorial.flat();

// Frases que es graven amb to fosc / de misteri
export function darkTexts() {
  return new Set([N.caseEnd, N.sug, N.think, N.none, N.accuse, N.fail, N.culprit, N.nowin, N.spy, N.passage, N.trap, N.butler, N.howto[1], N.explain[1][0], N.explain[12][1], ...CASES.map((c) => c.speech)].map(norm));
}
// Frases que es graven amb to entusiasta (presentador del bingo de videoclips)
export function hypeTexts() {
  return new Set([...N.bingo.openers, ...N.bingo.party, N.bingo.videoIntro, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k)))].map(norm));
}
// Totes les frases que es poden dir (per gravar-les)
export function allTexts() {
  const t = [N.welcome, ...N.howto, ...N.explain.flat(), ...Object.values(N.hint), N.caseEnd, N.start, N.sug, N.think, N.shown, N.none, ...Object.values(N.mini), N.miniWin, N.miniNone, N.answerWas,
    N.miniWinMates, N.miniVoteWin, N.suerte, N.coco, N.lupa, N.ask, N.phone, N.trap, N.free, N.key, N.butler, N.notSus, N.notRoom, N.notItem, N.also, ...Object.values(N.bingo).flat(), ...Array.from({ length: 90 }, (_, i) => N.num(i + 1)), N.quizIntro, N.quizWin, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k))), ...N.bingo.openers, ...N.bingo.party, N.spy, N.passage, N.accuse, N.fail, N.nowin, N.culprit, N.again];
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
