// Dades del joc: "Misteri a la Cerdanya" (en català)
// Casa de poble de pedra de tres plantes. Narrador: en Joan Anton (des del seu iMac, ho sap tot).

// art = com es diu dins una frase ("ho va fer la iaia Rosita")
export const SUSPECTS = [
  { id: 'rosita', name: 'Iaia Rosita', short: 'Rosita', art: 'la iaia Rosita', emoji: '👵', color: '#e8505b' },
  { id: 'cristina', name: 'Cristina', short: 'Cristina', art: 'la Cristina', emoji: '👩', color: '#7e57c2' },
  { id: 'martina', name: 'Martina', short: 'Martina', art: 'la Martina', emoji: '👱‍♀️', color: '#ec407a' },
  { id: 'joan', name: 'Joan', short: 'Joan', art: 'en Joan', emoji: '👨', color: '#fb8c00' },
  { id: 'mariona', name: 'Mariona', short: 'Mariona', art: 'la Mariona', emoji: '👩‍🦱', color: '#26a69a' },
  { id: 'david', name: 'David', short: 'David', art: 'en David', emoji: '🧑‍💻', color: '#1e88e5' },
  { id: 'bernat', name: 'Bernat', short: 'Bernat', art: 'en Bernat', emoji: '🧔', color: '#7cb342' },
  { id: 'ori', name: 'Ori', short: 'Ori', art: "l'Ori", emoji: '👩‍⚕️', color: '#ffb300' },
  { id: 'rita', name: 'Rita (la gossa)', short: 'Rita', art: 'la Rita', emoji: '🐕', color: '#8d4e2a' },
];
// Qui pot jugar: tothom menys els gossos (la Rita és sospitosa però no juga). En Joan Anton és el narrador.
export const PLAYABLE = ['rosita', 'cristina', 'martina', 'joan', 'mariona', 'david', 'bernat', 'ori'];
// Jugadors actius per defecte (els altres es poden activar des de la tele)
export const DEFAULT_ALLOWED = ['rosita', 'cristina', 'martina', 'joan', 'mariona', 'david', 'bernat', 'ori'];

// Els gossos de la casa (surten a les escenes; la Rita també és sospitosa)
// enemics: amb qui no es pot ajuntar mai
export const DOGS = [
  { id: 'rita', name: 'Rita', owner: 'la Cristina', art: 'la Rita' },
  { id: 'beti', name: 'Beti', owner: 'la Cristina', art: 'la Beti' },
  { id: 'coco', name: 'Coco', owner: 'en Joan i la Martina', art: 'en Coco' },
  { id: 'pluto', name: 'Pluto', owner: 'la Mariona i en David', art: 'en Pluto' },
  { id: 'nupi', name: 'Nupi', owner: 'la Mariona i en David', art: 'la Nupi' },
];
export const RITA_ENEMIES = ['coco', 'pluto', 'nupi'];

export const ITEMS = [
  { id: 'tornavis', name: "El tornavís d'en Bernat", short: 'Tornavís', amb: "amb el tornavís d'en Bernat", emoji: '🪛' },
  { id: 'ratoli', name: "El ratolí de l'iMac", short: 'Ratolí', amb: "amb el ratolí de l'iMac", emoji: '🖱️' },
  { id: 'mirallet', name: "El mirallet de dentista de l'Ori", short: 'Mirallet', amb: "amb el mirallet de dentista de l'Ori", emoji: '🦷' },
  { id: 'calculadora', name: 'La calculadora de la Mariona', short: 'Calculadora', amb: 'amb la calculadora de la Mariona', emoji: '🧮' },
  { id: 'cable', name: "El cable USB d'en David", short: 'Cable USB', amb: "amb el cable USB d'en David", emoji: '🔌' },
  { id: 'paella', name: 'La paella de la iaia Rosita', short: 'Paella', amb: 'amb la paella de la iaia Rosita', emoji: '🍳' },
  { id: 'casc', name: 'El casc de la moto', short: 'Casc', amb: 'amb el casc de la moto', emoji: '🪖' },
  { id: 'llenya', name: 'Un tronc de la llar de foc', short: 'Tronc', amb: 'amb un tronc de la llar de foc', emoji: '🪵' },
];

// Les estances de la casa del poble (segons les fotos)
export const ROOMS = [
  { id: 'porxo', name: 'El porxo del jacuzzi', short: 'Porxo', a: 'al porxo del jacuzzi', emoji: '🛁', floor: 0, bg: ['#7c8f6a', '#26301f'], desc: 'Al jardí, sota el porxo: el jacuzzi de fusta, la cadira i l’escala de fusta' },
  { id: 'motos', name: 'La sala de les motos', short: 'Motos', a: 'a la sala de les motos', emoji: '🏍️', floor: 0, bg: ['#9a8a78', '#2e261e'], desc: 'Planta baixa: les motos, els cascos i les eines penjades' },
  { id: 'neveres', name: 'La sala de les neveres', short: 'Neveres', a: 'a la sala de les neveres', emoji: '🧊', floor: 0, bg: ['#a8c0cc', '#2a3a44'], desc: 'Planta baixa: les neveres i els congeladors plens de menjar i cervesa' },
  { id: 'trastos', name: 'La sala dels trastos', short: 'Trastos', a: 'a la sala dels trastos', emoji: '🧰', floor: 0, bg: ['#c9764a', '#4a2414'], desc: 'Planta baixa: volta blanca, rajoles vermelles, el sofà en L, les prestatgeries plenes i l’escala que puja' },
  { id: 'sala', name: 'La sala de la tele', short: 'Sala', a: 'a la sala de la tele', emoji: '📺', floor: 1, bg: ['#a0743e', '#2e1d0e'], desc: 'Bigues fosques, els sofàs grisos, la tele gran, la llar de foc i l’arbre de Nadal' },
  { id: 'menjador', name: 'El menjador', short: 'Menjador', a: 'al menjador', emoji: '🖥️', floor: 1, bg: ['#d8b07a', '#5a3c1c'], desc: 'La taula gran amb bancs i, al costat de la finestra, el lloc d’en Joan Anton amb el seu iMac' },
  { id: 'cuina', name: 'La cuina', short: 'Cuina', a: 'a la cuina', emoji: '🍳', floor: 1, bg: ['#d9b48a', '#5a3a20'], desc: 'Llarga, amb els mobles blancs, el sostre de fusta i el prestatge de metall ple de menjar' },
  { id: 'principal', name: 'Habitació de la Cristina i la Rosita', short: 'Hab. principal', a: "a l'habitació principal", emoji: '🛏️', floor: 1, bg: ['#e0904a', '#5a2c10'], desc: 'Parets taronges, bigues de fusta i el llit amb la manta d’estampat animal' },
  { id: 'hmartina', name: 'Habitació de la Martina i en Joan', short: 'Hab. Martina', a: "a l'habitació de la Martina i en Joan", emoji: '🧸', floor: 2, bg: ['#d8c0a0', '#4a3a28'], desc: 'El llit amb el cor, l’ós de peluix gegant, Nova York de nit i la cabina de Londres' },
  { id: 'hbernat', name: "Habitació d'en Bernat i l'Ori", short: 'Hab. Bernat', a: "a l'habitació d'en Bernat i l'Ori", emoji: '🏹', floor: 2, bg: ['#9fb58f', '#2e3a26'], desc: 'L’edredó verd, les banyes de cérvol, les tres fletxes i la finestra al prat' },
  { id: 'golfes', name: 'Les golfes de la Mariona i en David', short: 'Golfes', a: 'a les golfes', emoji: '🗺️', floor: 2, bg: ['#b07a44', '#3a220e'], desc: 'L’habitació de la Mariona i en David: sostre inclinat de fusta, la claraboia, tres llits i el mapa del món' },
];

export const ALL_CARDS = [
  ...SUSPECTS.map((s) => ({ ...s, kind: 'suspect' })),
  ...ITEMS.map((s) => ({ ...s, kind: 'item' })),
  ...ROOMS.map((s) => ({ ...s, kind: 'room' })),
];
export const CARD = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));
export const KIND_LABEL = { suspect: 'Sospitós', item: 'Objecte', room: 'Lloc' };

// ---------- Casos (cada partida en toca un) ----------
export const CASES = [
  {
    id: 'imac', emoji: '🖥️', title: "Qui ha tocat l'iMac d'en Joan Anton?",
    crime: "ha tocat l'iMac d'en Joan Anton",
    intro: [
      'Sóc en <b>Joan Anton</b>. Des del meu lloc al costat de la finestra ho veig tot… i ho sé tot.',
      "Doncs bé: algú ha tocat el meu <b>iMac</b>. Hi ha una tassa al costat del teclat i el fons de pantalla és una foto d'un gos!",
      'Jo ja sé qui ha estat. Però vull veure si vosaltres sou capaços de descobrir-ho. 😏',
    ],
    speech: "Sóc en Joan Anton. Des del meu lloc al costat de la finestra ho sé tot. Algú ha tocat el meu iMac. Jo ja sé qui ha estat. I vosaltres?",
  },
  {
    id: 'canelons', emoji: '🥘', title: 'Els canelons de la iaia Rosita',
    crime: "s'ha menjat els canelons de la iaia Rosita",
    intro: [
      'La iaia <b>Rosita</b> cuina com ningú. Ha passat tot el matí fent els seus famosos <b>canelons</b>.',
      'Els ha deixat refredant a la cuina cinc minuts… i quan ha tornat, <b>la safata era buida!</b> 😱',
      '«<b>No fotis!</b>», ha cridat la iaia. Algú té la panxa massa plena.',
    ],
    speech: 'La iaia Rosita ha fet els seus famosos canelons. Els ha deixat refredant cinc minuts i la safata era buida. No fotis!',
  },
  {
    id: 'pintallavis', emoji: '💄', title: 'El pintallavis desaparegut',
    crime: 'ha amagat el pintallavis de la iaia Rosita',
    intro: [
      'La iaia Rosita és <b>molt presumida</b>: no surt mai de casa sense pintar-se els llavis.',
      'Avui volia anar a fer el vermut a <b>La Trapa</b>… però el seu pintallavis preferit <b>ha desaparegut!</b> 😱',
      'Sense pintallavis la iaia no es mou de casa. Cal trobar el culpable, i ràpid!',
    ],
    speech: 'La iaia Rosita volia anar a La Trapa, però el seu pintallavis preferit ha desaparegut. Sense pintallavis, la iaia no es mou de casa.',
  },
  {
    id: 'rita', emoji: '🐕', title: 'Qui ha ajuntat la Rita amb els altres gossos?',
    crime: 'ha deixat la porta oberta i ha ajuntat la Rita amb els altres gossos',
    intro: [
      'A casa tothom sap la norma: la <b>Rita</b> només es pot ajuntar amb la Beti. En Coco, en Pluto i la Nupi, sempre a una altra planta.',
      'Però aquesta nit algú ha deixat <b>una porta oberta</b>… i s\'ha armat un merder de lladrucs per tota la casa! 😱',
      'Per sort ningú no ha pres mal. Però qui ha estat el despistat?',
    ],
    speech: 'La Rita només es pot ajuntar amb la Beti. Però aquesta nit algú ha deixat una porta oberta i s\'ha armat un merder de lladrucs per tota la casa.',
  },
  {
    id: 'jacuzzi', emoji: '🛁', title: 'El misteri del jacuzzi',
    crime: 'ha deixat el jacuzzi engegat tota la nit',
    intro: [
      'Al jardí, sota el porxo, hi ha el <b>jacuzzi</b>. És el millor que hi ha després d\'un dia de neu.',
      'Però aquest matí estava <b>engegat, ple d\'escuma i amb un ànec de goma</b> que no és de ningú. 😱',
      'La factura de la llum farà por. Qui ha estat?',
    ],
    speech: 'Aquest matí el jacuzzi estava engegat, ple d\'escuma i amb un ànec de goma que no és de ningú. Qui ha estat?',
  },
  {
    id: 'trapa', emoji: '🍺', title: 'El compte de La Trapa',
    crime: 'ha deixat un compte pendent a La Trapa',
    intro: [
      'Al costat de casa hi ha <b>La Trapa</b>, el bar preferit de la família.',
      'Avui el cambrer ha vingut a casa amb un tiquet: algú de la família hi ha deixat <b>un compte pendent</b> de sis cerveses i tres racions de braves. 😱',
      'Ningú no en sap res, és clar. Però algú menteix…',
    ],
    speech: 'El cambrer de La Trapa ha vingut amb un tiquet: algú de la família hi ha deixat un compte pendent. Ningú no en sap res, és clar.',
  },
];

// ---------- Tauler ----------
export const BOARD_COLS = 13;
export const BOARD_ROWS = 11;
export const BOARD_SIZE = 44;
export const ROOM_SLOTS = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40];
// Passadissos secrets entre posicions oposades
export const PASSAGE_POS = { 0: 24, 24: 0, 12: 36, 36: 12 };
export const SPACE_POOL = { suerte: 10, pregunta: 6, trivia: 6, reflejos: 4, pista: 4, numero: 3 };
export const SPACE_INFO = {
  suerte: { label: 'Sort', emoji: '🎁', desc: 'Carta de la sort' },
  pregunta: { label: 'Qui?', emoji: '🗳️', desc: 'Votació familiar' },
  trivia: { label: 'Trivial', emoji: '❓', desc: 'Pregunta per a tothom' },
  reflejos: { label: 'Reflexos', emoji: '⚡', desc: 'El més ràpid guanya!' },
  pista: { label: 'Olfacte', emoji: '🐾', desc: 'Un gos et dona una pista' },
  numero: { label: 'Més a prop', emoji: '🔢', desc: 'Qui s\'acosta més guanya' },
};

// Tauler per defecte (el joc en genera un de nou a cada partida)
export function makeBoard(rand = Math.random) {
  const sh = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rooms = sh(ROOMS.map((r) => r.id));
  let events = [];
  for (const [k, n] of Object.entries(SPACE_POOL)) for (let i = 0; i < n; i++) events.push(k);
  // evita dues caselles iguals seguides
  for (let tries = 0; tries < 50; tries++) {
    events = sh(events);
    let okk = true;
    for (let i = 1; i < events.length; i++) if (events[i] === events[i - 1] && i % 3 !== 0) okk = false;
    if (okk) break;
  }
  const b = [];
  let e = 0, r = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (ROOM_SLOTS.includes(i)) b.push({ i, type: 'room', room: rooms[r++] });
    else b.push({ i, type: events[e++] });
  }
  return b;
}
export const roomPos = (board) => Object.fromEntries(board.filter((s) => s.type === 'room').map((s) => [s.room, s.i]));

// Coordenades a la quadrícula (sentit horari des de dalt a l'esquerra)
export function spaceCoord(i) {
  const C = BOARD_COLS, R = BOARD_ROWS;
  if (i < C) return { r: 0, c: i };
  i -= C;
  if (i < R - 2) return { r: i + 1, c: C - 1 };
  i -= R - 2;
  if (i < C) return { r: R - 1, c: C - 1 - i };
  i -= C;
  return { r: R - 2 - i, c: 0 };
}
export const START_POS = [2, 10, 18, 26, 34, 42, 6, 14, 22];

// ---------- Votacions familiars ----------
export const QUESTIONS = [
  'Qui diu més vegades «No fotis!»?',
  "Qui és el primer a proposar d'anar a La Trapa?",
  'Qui arregla abans una cosa espatllada?',
  "Qui tarda més a arreglar-se per sortir?",
  'Qui es queda més estona al jacuzzi?',
  'Qui ronca més fort a la migdiada?',
  'Qui està més enganxat al mòbil?',
  'Qui explica els pitjors acudits?',
  'A qui estima més la Rita?',
  'Qui seria capaç de deixar una porta oberta i ajuntar la Rita amb en Coco?',
  'Qui arriba sempre tard?',
  'Qui és el primer a adormir-se al sofà de la sala mirant una peli?',
  'Qui faria trampes jugant a cartes?',
  'Qui és el millor cuiner o cuinera de la família (sense comptar la iaia)?',
  'Qui canta pitjor les nadales?',
  'Qui guanyaria un concurs de ball?',
  'Qui mana de veritat en aquesta casa?',
  'Qui seria el millor detectiu?',
  'Qui plora més amb les pel·lícules?',
  'Qui menja més ràpid?',
  'Qui guarda més coses a la planta baixa "per si de cas"?',
  'Qui és el més fredolic de la família?',
  'Qui té més paciència amb els gossos?',
  'Qui és el més tossut?',
  'Qui demana postres encara que digui que està ple?',
  'Qui és el més despistat?',
  'Qui riu més fort?',
  'Qui perd més sovint les claus de casa?',
  'Qui seria el primer a apuntar-se a un viatge improvisat?',
  'Qui deixa més plats per rentar?',
  'Qui puja més de pressa les escales fins a les golfes?',
  'Qui faria més bé de Rei Mag?',
  'Qui ha dit més vegades "jo ja ho deia"?',
  "Qui demana abans ajuda a en David amb l'ordinador?",
  'Qui és més presumit o presumida (a part de la iaia)?',
  'Qui seria el primer a sortir amb la moto encara que nevi?',
];

// ---------- Trivial: [pregunta, correcta, ...incorrectes] ----------
export const TRIVIA = [
  // la família
  ['Quina frase diu sempre la iaia Rosita?', 'No fotis!', 'Mare de Déu!', 'Ostres, tu!', 'Au, va!'],
  ['On treballa en Bernat?', 'A Ricardo Bofill', 'A Film Factory', 'En una clínica dental', 'A La Trapa'],
  ['Quina és la feina de l\'Ori?', 'Odontòloga', 'Arquitecta', 'Comptable', 'Informàtica'],
  ['On treballa la Mariona?', 'A Film Factory', 'A Ricardo Bofill', 'A La Trapa', 'A un banc'],
  ['Quina és la feina de la Mariona?', 'Comptable', 'Dentista', 'Dissenyadora', 'Cuinera'],
  ['Qui és l\'informàtic que soluciona tots els problemes d\'ordinador?', 'En David', 'En Bernat', 'En Joan', "L'Ori"],
  ['Qui és el manetes que ho arregla tot?', 'En Bernat', 'En David', 'En Joan', 'La Rosita'],
  ['Quines dues treballen juntes?', 'La Cristina i la Martina', 'La Mariona i l\'Ori', 'La Rosita i la Mariona', 'La Martina i l\'Ori'],
  ['Amb quin gos es pot ajuntar la Rita?', 'Amb la Beti', 'Amb en Coco', 'Amb en Pluto', 'Amb la Nupi'],
  ['A quin gos va mossegar la Rita una vegada?', 'En Coco', 'La Beti', 'En Pluto', 'La Nupi'],
  ['De qui són en Pluto i la Nupi?', 'De la Mariona i en David', 'De la Cristina', 'D\'en Joan i la Martina', 'D\'en Bernat i l\'Ori'],
  ['De qui és en Coco?', 'D\'en Joan i la Martina', 'De la Cristina', 'De la Mariona i en David', 'De la iaia Rosita'],
  ['Com es deia el gos petit i blanc de la Cristina que ja no hi és?', 'En Leo', 'En Toby', 'En Max', 'En Rocky'],
  ['Com es diu el bar del costat de casa?', 'La Trapa', 'La Cova', 'El Racó', 'Cal Pep'],
  ['Quin ordinador feia servir en Joan Anton?', 'Un iMac', 'Un portàtil vell', 'Una tauleta', 'Cap, no en tenia'],
  ['On s\'asseia en Joan Anton?', 'A la taula gran, al costat de la finestra', 'Al sofà de la sala', 'A la cuina', 'Al porxo'],
  ['Què hi ha sota el porxo del jardí?', 'Un jacuzzi', 'Una piscina', 'Una barbacoa', 'Un gimnàs'],
  ['On es guarden les motos?', 'A la planta baixa', 'Al porxo', 'A les golfes', 'Al carrer'],
  ['Qui dorm a les golfes?', 'La Mariona i en David', 'En Bernat i l\'Ori', 'La Martina i en Joan', 'La Rosita'],
  ['Qui dorm a l\'habitació de les fletxes?', 'En Bernat i l\'Ori', 'La Mariona i en David', 'La Cristina', 'La Martina i en Joan'],
  ['Què hi ha damunt del llit de la Martina?', 'Un ós de peluix gegant', 'Un gat', 'Una guitarra', 'Un mapa'],
  ['De quin color són les parets de l\'habitació principal?', 'Taronja', 'Blaves', 'Verdes', 'Grogues'],
  ['Quantes plantes té la casa?', '3', '2', '4', '5'],
  ['En què és molt bona la iaia Rosita?', 'Cuinant', 'Jugant a futbol', 'Arreglant motos', 'Fent de DJ'],
  ['Quin quadre hi ha damunt de la tele?', 'Un trineu tirat per gossos', 'Un vaixell', 'La Sagrada Família', 'Un retrat de la iaia'],
  // la Cerdanya
  ['Quina és la capital de la Cerdanya?', 'Puigcerdà', 'Bellver de Cerdanya', 'La Seu d\'Urgell', 'Ripoll'],
  ['Quin riu travessa la Cerdanya?', 'El Segre', 'El Ter', 'El Llobregat', "L'Ebre"],
  ['Llívia és un poble de l\'Estat espanyol envoltat de…', 'França', 'Andorra', 'Itàlia', 'Portugal'],
  ['Com es diu l\'estany que hi ha a Puigcerdà?', "L'Estany de Puigcerdà", "L'Estany de Banyoles", "L'Estany de Sant Maurici", "L'Estany Gento"],
  // Nadal i cultura general
  ['Quin dia es mengen tradicionalment els canelons a Catalunya?', 'Sant Esteve', 'Nit de Nadal', 'Reis', 'Cap d\'Any'],
  ['Quants grans de raïm es mengen per Cap d\'Any?', '12', '10', '7', '24'],
  ['Quina figura del pessebre català està fent les seves necessitats?', 'El caganer', 'El pastor', "L'àngel", 'El bou'],
  ['Què se li fa al Tió perquè cagui regals?', 'Picar-lo amb un bastó cantant', 'Regar-lo', 'Encendre-li una espelma', 'Fer-li un petó'],
  ['Quina és la capital de Portugal?', 'Lisboa', 'Porto', 'Coïmbra', 'Faro'],
  ['Quantes potes té una aranya?', '8', '6', '10', '12'],
  ['Quin planeta és conegut com el planeta vermell?', 'Mart', 'Júpiter', 'Venus', 'Saturn'],
  ["En quin any l'ésser humà va trepitjar la Lluna?", '1969', '1959', '1975', '1981'],
  ['Qui va pintar "La Gioconda"?', 'Leonardo da Vinci', 'Picasso', 'Velázquez', 'Miquel Àngel'],
  ['Qui va dissenyar la Sagrada Família?', 'Gaudí', 'Domènech i Montaner', 'Calatrava', 'Dalí'],
  ["Quin és l'oceà més gran?", 'Pacífic', 'Atlàntic', 'Índic', 'Àrtic'],
  ['Quants dies té un any de traspàs?', '366', '365', '364', '367'],
  ['Quin dia arriben els Reis Mags?', 'El 6 de gener', "L'1 de gener", 'El 25 de desembre', 'El 31 de desembre'],
  ['Quin és l\'os més llarg del cos humà?', 'El fèmur', 'La tíbia', "L'húmer", 'El radi'],
  ['Quantes dents té una persona adulta (amb els queixals del seny)?', '32', '28', '30', '36'],
  ['Com es diu la muntanya amb un monestir i la Moreneta?', 'Montserrat', 'El Montseny', 'El Canigó', 'El Tibidabo'],
  ['Quina d\'aquestes és una dansa tradicional catalana?', 'La sardana', 'El flamenc', 'La jota', 'La muñeira'],
  ['Quin pintor català tenia uns bigotis famosos?', 'Salvador Dalí', 'Joan Miró', 'Ramon Casas', 'Antoni Tàpies'],
  ['Quin és el gos de Tintín?', 'Milú', 'Snoopy', 'Pluto', 'Scooby'],
  ['Com es diu el gos de Mickey Mouse?', 'Pluto', 'Goofy', 'Milú', 'Rex'],
  ['Quina és la capital d\'Itàlia?', 'Roma', 'Milà', 'Venècia', 'Florència'],
];

// ---------- Més a prop: [pregunta, resposta numèrica, unitat] ----------
export const NUMBERS = [
  ['Quants gossos surten a la foto de família?', 6, ''],
  ['Quantes persones surten a la foto de família?', 9, ''],
  ['Quantes habitacions per dormir té la casa?', 4, ''],
  ['Quants llits hi ha a les golfes?', 3, ''],
  ['Quantes fletxes hi ha penjades a l\'habitació d\'en Bernat?', 3, ''],
  ['Quants ossos té el cos humà adult?', 206, ''],
  ['Quants quilòmetres fa la Marató?', 42, 'km'],
  ['Quantes tecles té un piano?', 88, ''],
  ['A quants graus bull l\'aigua (a nivell del mar)?', 100, '°C'],
  ['Quantes dents té una persona adulta?', 32, ''],
  ['En quin any es van fer els Jocs Olímpics de Barcelona?', 1992, ''],
  ['Quantes setmanes té un any?', 52, ''],
  ['Quants habitants té Catalunya (en milions, aprox.)?', 8, 'milions'],
  ['Quants països hi ha a la Unió Europea?', 27, ''],
  ['Quantes hores té una setmana?', 168, 'h'],
  ['En quin any va començar la construcció de la Sagrada Família?', 1882, ''],
];

// ---------- Cartes de la sort ----------
export const SUERTE = [
  { id: 'rosita', text: 'La iaia Rosita et necessita a la cuina: «No fotis, que es cremen els canelons!» Vés a la Cuina.', fx: 'gotoRoom', room: 'cuina', emoji: '👵', scene: 'walk' },
  { id: 'trapa', text: 'Fas un vermut a La Trapa i el cambrer t\'explica una xafarderia: guanyes 1 pista!', fx: 'pista', n: 1, emoji: '🍺', scene: 'gift' },
  { id: 'trapa2', text: "T'has quedat massa estona a La Trapa. Perds el proper torn.", fx: 'skip', emoji: '🍻', scene: 'sleep' },
  { id: 'trapatots', text: 'Tothom a La Trapa a fer el vermut! Brindis familiar: tots els jugadors guanyen 1 pista.', fx: 'allPista', emoji: '🥂', scene: 'gift' },
  { id: 'rita', text: 'La Rita s\'ha creuat amb en Coco a l\'escala! Corres a separar-los i tornes 3 caselles enrere.', fx: 'back', n: 3, emoji: '🐕', scene: 'dog' },
  { id: 'porta', text: 'Has deixat una porta oberta i la Rita ha vist en Pluto! Perds el proper torn separant gossos.', fx: 'skip', emoji: '🚪', dog: 'rita', dog2: 'pluto', scene: 'dog' },
  { id: 'beti', text: 'La Beti ha trobat alguna cosa entre els coixins del sofà. Guanyes 1 pista!', fx: 'pista', n: 1, emoji: '🐾', scene: 'dog' },
  { id: 'nupi', text: "La Nupi s'ha menjat una de les teves pistes!", fx: 'losePista', emoji: '🐶', dog: 'nupi', scene: 'dog' },
  { id: 'passeig', text: 'Treus en Pluto i la Nupi a passejar pel prat. Torna a tirar el dau!', fx: 'rollAgain', emoji: '🦮', dog: 'pluto', dog2: 'nupi', scene: 'dog' },
  { id: 'coco', text: 'En Coco vol jugar i t\'embolica: canvia\'t de lloc amb el jugador que triïs.', fx: 'swap', emoji: '🔀', scene: 'dog' },
  { id: 'leo', text: 'Has trobat una foto d\'en Leo, el petitó de la casa. T\'emociones i en Joan Anton et dona 2 pistes.', fx: 'pista', n: 2, emoji: '🤍', scene: 'gift' },
  { id: 'imac', text: "En Joan Anton t'ensenya una cosa a l'iMac: mires en secret una carta d'un altre jugador.", fx: 'peekRandom', emoji: '🖥️', scene: 'spy' },
  { id: 'joananton', text: 'En Joan Anton ho sap tot… i avui està de bon humor: guanyes 1 pista!', fx: 'pista', n: 1, emoji: '😏', scene: 'spy' },
  { id: 'david', text: "S'ha penjat l'ordinador i en David l'arregla en un minut. Com a agraïment, avances 3 caselles.", fx: 'forward', n: 3, emoji: '🧑‍💻', scene: 'walk' },
  { id: 'wifi', text: "S'ha anat el wifi i tothom et mira a tu. Tornes 2 caselles enrere fins que en David l'arregli.", fx: 'back', n: 2, emoji: '📶', scene: 'walk' },
  { id: 'bernat', text: 'En Bernat ha arreglat la porta dels trastos i ha trobat un passadís secret! Vés a l\'estança que vulguis.', fx: 'anyRoom', emoji: '🪛', scene: 'door' },
  { id: 'ori', text: "L'Ori et fa una revisió de les dents. Obre la boca… i perds el proper torn.", fx: 'skip', emoji: '🦷', scene: 'sleep' },
  { id: 'mariona', text: 'La Mariona ha quadrat els comptes de La Trapa: el jugador de la teva esquerra t\'ensenya una carta.', fx: 'peekLeft', emoji: '🧮', scene: 'spy' },
  { id: 'feina', text: 'La Cristina i la Martina tenen una reunió de feina i et deixen el cotxe: vés a l\'estança que vulguis.', fx: 'anyRoom', emoji: '🚗', scene: 'car' },
  { id: 'jacuzzi', text: 'Hora de jacuzzi! Vés al Porxo del jacuzzi.', fx: 'gotoRoom', room: 'porxo', emoji: '🛁', scene: 'walk' },
  { id: 'moto', text: 'Agafes la moto per anar a buscar el pa. Vés a la sala de les Motos a buscar el casc.', fx: 'gotoRoom', room: 'motos', emoji: '🏍️', scene: 'car' },
  { id: 'neveres', text: 'A les neveres de la planta baixa hi ha cervesa fresca per a tothom! Tots els jugadors van a la sala de les Neveres.', fx: 'allToRoom', room: 'neveres', emoji: '🧊', scene: 'all' },
  { id: 'sopar', text: 'A sopar! Tothom al Menjador, a la taula gran.', fx: 'allToRoom', room: 'menjador', emoji: '🍽️', scene: 'all' },
  { id: 'trastos', text: 'Busques el tornavís d\'en Bernat entre els trastos de la planta baixa. Vés a la sala dels Trastos!', fx: 'gotoRoom', room: 'trastos', emoji: '🧰', scene: 'walk' },
  { id: 'golfes', text: 'T\'amagues a les golfes, darrere les maletes, i ningú no et troba. Vés a les Golfes!', fx: 'gotoRoom', room: 'golfes', emoji: '🧳', scene: 'walk' },
  { id: 'banyera', text: "Algú s'ha deixat l'aixeta de la banyera oberta! Corres al bany i tornes 2 caselles enrere.", fx: 'back', n: 2, emoji: '🛁', scene: 'walk' },
  { id: 'escala', text: "Puges les escales de dues en dues fins a dalt de tot. Avances 3 caselles.", fx: 'forward', n: 3, emoji: '🪜', scene: 'walk' },
  { id: 'migdiada', text: 'Migdiada al sofà en L de la sala dels trastos. Perds el proper torn.', fx: 'skip', emoji: '😴', scene: 'sleep' },
  { id: 'plats', text: "T'ha tocat rentar els plats. Perds el proper torn.", fx: 'skip', emoji: '🍽️', scene: 'sleep' },
  { id: 'xemeneia', text: 'Encens la llar de foc i entre la llenya hi ha una nota secreta… Guanyes 1 pista!', fx: 'pista', n: 1, emoji: '🔥', scene: 'gift' },
  { id: 'presumida', text: 'La iaia Rosita s\'està pintant i ocupa el bany mitja hora. Perds el proper torn esperant.', fx: 'skip', emoji: '💄', scene: 'sleep' },
  { id: 'tio', text: 'Caga Tió! El Tió t\'ha deixat 2 pistes.', fx: 'pista', n: 2, emoji: '🪵', scene: 'gift' },
  { id: 'lupa', text: 'Has trobat la lupa del detectiu! Torna a tirar el dau.', fx: 'rollAgain', emoji: '🔍', scene: 'spy' },
];

// Text "Ho va fer X, a Y, amb Z"
export const solText = (s) => `${CARD[s.suspect].art}, ${CARD[s.room].a}, ${CARD[s.item].amb}`;
