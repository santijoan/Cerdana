import { VIDEOS, vTeaser, vHint, vWas } from './videos.js';
import { SONGS } from './songs.js';
import { TRIVIA_GEN } from './trivia-extra.js';
// Frases del narrador, en Joan Anton (ho sap tot i ho mira tot des del seu iMac). La tele les reprodueix amb àudio pregravat (veu catalana)
// i el generador (tools/voice.py) les grava totes a partir d'aquest mateix fitxer.
import { SUSPECTS, ITEMS, ROOMS, CASES, QUESTIONS, TRIVIA, NUMBERS, SUERTE, CARD } from './data.js';

export const hashText = (t) => {
  let h = 5381;
  const s = norm(t);
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
export const norm = (t) => String(t).replace(/<[^>]+>/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

const DE = { rosita: 'de la iaia Rosita', cristina: 'de la Cristina', martina: 'de la Martina', joan: "d'en Joan", mariona: 'de la Mariona', david: "d'en David", bernat: "d'en Bernat", ori: "de l'Ori", rita: 'de la Rita' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const N = {
  welcome: 'Hola, família! Sóc en Joan Anton. Benvinguts a Misteri a la Cerdanya! Escanegeu el codi amb el mòbil i trieu qui sou.',
  howto: [
    "Com es juga? Alguna cosa ha passat a la casa del poble. Heu de descobrir qui ho ha fet, a quina estança, i amb quin objecte. Jo ja ho sé, és clar. La solució és dins d'un sobre secret.",
    'Cadascú té unes cartes secretes al mòbil. Les cartes que teniu vosaltres no poden ser la solució.',
    "Al vostre torn, tireu el dau des del mòbil i moveu-vos per les escales i les tres plantes. Quan entreu en una estança, feu una sospita: qui, i amb què.",
    "Els altres, per ordre, us hauran d'ensenyar en secret una carta de la sospita, si en tenen. Apunteu-ho tot a la llibreta del mòbil.",
    'Compte amb les caselles especials! Cartes de la sort, votacions, preguntes i reflexos. Si guanyeu, aconseguiu pistes per espiar les cartes dels altres.',
    "Quan ho tingueu clar, feu una acusació. Si l'encerteu, guanyeu la partida. Però si falleu, quedeu eliminats!",
  ],
  caseEnd: 'Qui ho ha fet? On? I amb què? Jo ja ho sé. Vosaltres sou els detectius!',
  start: 'Que comenci la investigació!',
  turn: (char) => `Torn ${DE[char] || ''}.`,
  sug: 'Atenció, una sospita!',
  think: 'Crec que ha estat',
  shown: 'Algú ha ensenyat una carta en secret.',
  none: "Ningú no té cap d'aquestes cartes! Molt sospitós…",
  mini: { vote: 'Votació familiar! Tothom al mòbil.', trivia: 'Pregunta de trivial per a tothom!', number: "Qui s'hi acosta més? Escriviu un número al mòbil.", reflex: 'Reflexos! Quan la pantalla es posi verda, premeu el botó!' },
  miniWin: 'guanya una pista!',
  miniNone: 'Aquesta vegada ningú no guanya la pista.',
  answerWas: 'La resposta correcta era…',
  suerte: 'Carta de la sort!',
  coco: 'Un dels gossos ha ensumat una pista!',
  spy: 'Algú està espiant…',
  passage: 'Una drecera secreta!',
  accuse: 'Atenció! Algú farà una acusació…',
  fail: 'Acusació fallada! Queda eliminat.',
  win: (char) => `${cap(CARD[char].art)} ha resolt el misteri! Ho sabia, que ho aconseguiries.`,
  nowin: 'Ningú no ha resolt el misteri! I mira que era fàcil…',
  bingo: {
    intro: 'Benvinguts al bingo musical! Escolteu bé les cançons i, quan en sentiu una del vostre cartró, toqueu-la al mòbil.',
    listen: 'Atenció… escolteu bé. Quina cançó és?',
    hint: 'Una pista:',
    was: 'Era…',
    line: 'Línia! Tenim una línia!',
    win: 'Bingo! Tenim guanyador!',
    videoIntro: 'Benvinguts al bingo de videoclips! Si reconeixeu la cançó, toqueu-la al mòbil. Som-hi!',
    videoMid: 'Uf, aquesta la sap tothom!',
    openers: [
      'Guau! Aquí en Coco DJ!',
      'Apugeu el volum!',
      'Aquesta fa ballar fins a la iaia!',
      'Ui, ui, ui, quina cançó!',
      'A veure qui l\'endevina primer!',
      'Aquesta la canteu a la dutxa!',
      'Que comenci la festa!',
      'Aquesta em porta records!',
      'Preparats, llestos… ja!',
      'Quina joia us porto ara!',
      'Aquesta és per cantar a pulmó!',
      'Se m\'arrissen les orelles!',
      'Avi, desperta\'t, que aquesta t\'agrada!',
      'Mans enlaire!',
      'Aquesta sonava a totes les discoteques!',
      'Aquesta és fàcil… o potser no!',
      'Una de les meves preferides!',
      'Si l\'endevineu, us dono un os!',
      'Alerta musical!',
      'Que tremoli el pis dels avis!',
      'Fins i tot el pessebre balla amb aquesta!',
      'Pareu l\'orella!',
      'Aquesta segur que l\'heu ballada!',
      'Ai, que bona que és aquesta!',
      'Som-hi amb la següent!',
      'Qui l\'encerti s\'emporta un aplaudiment!',
      'Aquesta no s\'oblida mai!',
      'Agafeu el micròfon imaginari!',
      'I ara, una sorpresa!',
      'Guau, guau! Que soni!',
    ],    party: [
      'Va, que no us veig ballar ni cantar!',
      'Tothom dempeus! Aquesta és per ballar!',
      'Més fort, que no us sento!',
      'Avi, iaia, tothom a la pista de ball!',
      'Que no pari la festa!',
      'Moveu aquest cos, família!',
      'Aquí no s\'asseu ningú fins que s\'acabi la cançó!',
      'Fem un trenet pel menjador!',
    ],   numIntro: 'Benvinguts al bingo! Marqueu al mòbil els números que vagin sortint. Línia amb una fila sencera, i bingo amb tot el cartró!',
  },
  culprit: 'I la solució era…',
  again: 'Voleu jugar una altra partida? Jo no em moc de la meva cadira.',
  num: (n) => `Número ${n}.`,
  quizWin: 'Tenim guanyador del trivial! Molt bé!',
  quizIntro: 'Benvinguts al trivial familiar! Responeu des del mòbil: com més ràpid, més punts.',
  name: (id) => CARD[id].art,          // "la iaia Rosita"
  room: (id) => CARD[id].a,            // "a la cuina"
  item: (id) => CARD[id].amb,          // "amb el tornavís d'en Bernat"
};

// Frases que es graven amb to fosc / de misteri
export function darkTexts() {
  return new Set([N.caseEnd, N.sug, N.think, N.none, N.accuse, N.fail, N.culprit, N.nowin, N.spy, N.passage, N.howto[0], ...CASES.map((c) => c.speech)].map(norm));
}
// Frases que es graven amb to entusiasta (presentador del bingo de videoclips)
export function hypeTexts() {
  return new Set([...N.bingo.openers, ...N.bingo.party, N.bingo.videoIntro, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k)))].map(norm));
}
// Totes les frases que es poden dir (per gravar-les)
export function allTexts() {
  const t = [N.welcome, ...N.howto, N.caseEnd, N.start, N.sug, N.think, N.shown, N.none, ...Object.values(N.mini), N.miniWin, N.miniNone, N.answerWas,
    N.suerte, N.coco, ...Object.values(N.bingo), ...SONGS.flatMap((x) => [x.title, x.hint]), ...Array.from({ length: 90 }, (_, i) => N.num(i + 1)), N.quizIntro, N.quizWin, ...VIDEOS.flatMap((v) => [0, 1, 2, 3, 4, 5].map((k) => vTeaser(v, k))), ...N.bingo.openers, ...N.bingo.party, N.spy, N.passage, N.accuse, N.fail, N.nowin, N.culprit, N.again];
  for (const s of SUSPECTS) t.push(N.turn(s.id), N.win(s.id), N.name(s.id));
  for (const r of ROOMS) t.push(N.room(r.id));
  for (const i of ITEMS) t.push(N.item(i.id));
  for (const c of CASES) t.push(c.speech);
  for (const q of QUESTIONS) t.push(q);
  for (const q of [...TRIVIA, ...TRIVIA_GEN]) { t.push(q[0]); t.push(String(q[1])); }
  for (const q of NUMBERS) t.push(q[0]);
  for (const c of SUERTE) t.push(c.text);
  return [...new Set(t.map(norm))].filter(Boolean);
}
