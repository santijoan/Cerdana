// Datos del juego: "Misterio en Úbeda" (en castellano)
// El piso de la familia en Úbeda: un pasillo largo con las habitaciones a un lado. Coco, el caniche, también es sospechoso (como en casa de los avis).

// art = cómo se dice dentro de una frase ("lo hizo la abuela María")
export const SUSPECTS = [
  { id: 'abuela', name: 'Abuela María', short: 'Abuela', art: 'la abuela María', emoji: '👵', color: '#e8505b' },
  { id: 'laura', name: 'Laura', short: 'Laura', art: 'Laura', emoji: '👩', color: '#3949ab' },
  { id: 'barbara', name: 'Bárbara', short: 'Bárbara', art: 'Bárbara', emoji: '👩‍🦱', color: '#26a69a' },
  { id: 'celia', name: 'Celia', short: 'Celia', art: 'Celia', emoji: '🤓', color: '#c62828' },
  { id: 'maria', name: 'María', short: 'María', art: 'María', emoji: '👧', color: '#7e57c2' },
  { id: 'valeria', name: 'Valeria', short: 'Valeria', art: 'Valeria', emoji: '👱‍♀️', color: '#1e3a8a' },
  { id: 'carlos', name: 'Carlos', short: 'Carlos', art: 'Carlos', emoji: '🧑', color: '#1e88e5' },
  { id: 'daniel', name: 'Daniel', short: 'Daniel', art: 'Daniel', emoji: '👦', color: '#7cb342' },
  { id: 'carmen', name: 'Carmen', short: 'Carmen', art: 'Carmen', emoji: '👩‍🦰', color: '#d81b60' },
  { id: 'pau', name: 'Pau', short: 'Pau', art: 'Pau', emoji: '🧔', color: '#43a047' },
  { id: 'joan', name: 'Joan', short: 'Joan', art: 'Joan', emoji: '👨', color: '#fb8c00' },
  { id: 'coco', name: 'Coco (el caniche)', short: 'Coco', art: 'Coco', emoji: '🐩', color: '#37474f' },
];
// Quién puede jugar: toda la familia (Coco es sospechoso pero no juega)
export const PLAYABLE = SUSPECTS.map((s) => s.id).filter((id) => id !== 'coco');
// Jugadores activos por defecto (los demás se activan desde la tele)
export const DEFAULT_ALLOWED = PLAYABLE.slice();

// El perro de la casa (sale en las escenas y da pistas con su olfato)
export const DOGS = [
  { id: 'coco', name: 'Coco', owner: 'Joan', art: 'Coco' },
];

export const ITEMS = [
  { id: 'abanico', name: 'El abanico de la abuela', short: 'Abanico', amb: 'con el abanico de la abuela', emoji: '🪭' },
  { id: 'aceitera', name: 'La aceitera de aceite de oliva', short: 'Aceitera', amb: 'con la aceitera de aceite de oliva', emoji: '🫒' },
  { id: 'botijo', name: 'El botijo verde de Úbeda', short: 'Botijo', amb: 'con el botijo verde de Úbeda', emoji: '🏺' },
  { id: 'pandereta', name: 'La pandereta de los villancicos', short: 'Pandereta', amb: 'con la pandereta de los villancicos', emoji: '🥁' },
  { id: 'mando', name: 'El mando de la tele', short: 'Mando', amb: 'con el mando de la tele', emoji: '📺' },
  { id: 'hueso', name: 'El hueso de Coco', short: 'Hueso de Coco', amb: 'con el hueso de Coco', emoji: '🦴' },
  { id: 'gafas', name: 'Las gafas de sol de la abuela', short: 'Gafas de sol', amb: 'con las gafas de sol de la abuela', emoji: '🕶️' },
  { id: 'polvorones', name: 'La bandeja de polvorones', short: 'Polvorones', amb: 'con la bandeja de polvorones', emoji: '🍪' },
];

// Las estancias del piso (según el plano: habitaciones a un lado del pasillo, el salón al fondo)
export const ROOMS = [
  { id: 'entrada', name: 'La entrada', short: 'Entrada', a: 'en la entrada', emoji: '🚪', bg: ['#c48a52', '#4a2c14'], desc: 'La puerta de la calle, al principio del pasillo, con el perchero y el paragüero' },
  { id: 'hab1', name: 'Habitación de los primos', short: 'Primos', a: 'en la habitación de los primos', emoji: '🎮', bg: ['#e6b84a', '#6b4a12'], desc: 'La primera del pasillo: paredes amarillas, la cama grande con la colcha de flores' },
  { id: 'hab2', name: 'Habitación de José', short: 'José', a: 'en la habitación de José', emoji: '🛌', bg: ['#d8c06a', '#5b4a18'], desc: 'Una cama bajo la ventana y los armarios blancos' },
  { id: 'cocina', name: 'La cocina', short: 'Cocina', a: 'en la cocina', emoji: '🍳', bg: ['#d9a066', '#5a3418'], desc: 'Los fogones, la aceitera siempre llena y el olor a comida de la abuela' },
  { id: 'hab3', name: 'Habitación de la abuela María', short: 'Hab. abuela', a: 'en la habitación de la abuela María', emoji: '👵', bg: ['#d8c0a0', '#4a3a28'], desc: 'Junto al baño y al aseo: los cuadros, los platos en la pared y el mapa antiguo' },
  { id: 'bano1', name: 'El baño', short: 'Baño', a: 'en el baño', emoji: '🛁', bg: ['#b8a58a', '#4a3e30'], desc: 'La bañera con la cortina y el espejo con tres luces' },
  { id: 'bano2', name: 'El aseo', short: 'Aseo', a: 'en el aseo', emoji: '🚿', bg: ['#cdbba0', '#55483a'], desc: 'La ducha de cristal y los azulejos de mosaico' },
  { id: 'hab4', name: 'Habitación de las primas', short: 'Primas', a: 'en la habitación de las primas', emoji: '💅', bg: ['#7a9cc0', '#22344a'], desc: 'Al final, junto al salón y al balcón: paredes azules, la cama y la ventana a la calle' },
  { id: 'balcon', name: 'El balcón', short: 'Balcón', a: 'en el balcón', emoji: '🪴', bg: ['#e8955a', '#6b3420'], desc: 'A la derecha del salón y de la habitación de las primas: las macetas, la flor de Pascua y el tendedero' },
  { id: 'salon', name: 'El salón', short: 'Salón', a: 'en el salón', emoji: '🎄', bg: ['#c98a3c', '#4a2a10'], desc: 'Al fondo del piso: el sofá, la tele, el árbol de Navidad y el belén' },
];

export const ALL_CARDS = [
  ...SUSPECTS.map((s) => ({ ...s, kind: 'suspect' })),
  ...ITEMS.map((s) => ({ ...s, kind: 'item' })),
  ...ROOMS.map((s) => ({ ...s, kind: 'room' })),
];
export const CARD = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));
export const KIND_LABEL = { suspect: 'Sospechoso', item: 'Objeto', room: 'Lugar' };

// ---------- Casos (en cada partida toca uno) ----------
export const CASES = [
  {
    id: 'turron', emoji: '🍫', title: '¿Quién se ha comido el turrón de la abuela?',
    crime: 'se ha comido el turrón de la abuela María',
    intro: [
      'Es Navidad en el piso de Úbeda. Toda la familia ha cenado, ha cantado villancicos… y <b>Coco</b> duerme debajo de la mesa.',
      'La <b>abuela María</b> tenía guardada su tableta de <b>turrón</b> preferida para después de la cena.',
      'Pero esta mañana… <b>¡solo quedaba el papel!</b> 😱',
    ],
    speech: 'Es Navidad en el piso de Úbeda. La abuela María tenía guardado su turrón preferido, y esta mañana solo quedaba el papel.',
  },
  {
    id: 'aceite', emoji: '🫒', title: 'El aceite desaparecido',
    crime: 'ha escondido la garrafa de aceite de oliva',
    intro: [
      'En Úbeda el <b>aceite de oliva</b> es sagrado. En la cocina siempre hay una garrafa de aceite del bueno.',
      'Hoy tocaba tostadas con aceite para desayunar… pero <b>la garrafa ha desaparecido</b>. 😱',
      'Sin aceite no hay desayuno. ¡Hay que encontrar al culpable, y rápido!',
    ],
    speech: 'En Úbeda el aceite de oliva es sagrado. Hoy tocaban tostadas con aceite, pero la garrafa ha desaparecido. Sin aceite no hay desayuno.',
  },
  {
    id: 'gafas', emoji: '🕶️', title: 'Las gafas de sol de la abuela',
    crime: 'ha escondido las gafas de sol de la abuela María',
    intro: [
      'La abuela María no sale nunca a pasear sin sus <b>gafas de sol</b>. Salen en todas las fotos.',
      'Hoy quería ir a dar una vuelta por la <b>plaza Vázquez de Molina</b> con las primas… pero <b>las gafas no están</b>. 😱',
      'Sin gafas, la abuela no se mueve de casa. ¿Quién las tiene?',
    ],
    speech: 'La abuela María nunca sale sin sus gafas de sol. Hoy quería pasear con las primas, pero las gafas no están. Sin gafas, la abuela no se mueve de casa.',
  },
  {
    id: 'mando', emoji: '📺', title: 'El mando de las campanadas',
    crime: 'ha escondido el mando de la tele',
    intro: [
      'Faltan cinco minutos para las <b>campanadas</b>. Las uvas están listas, todos en el salón…',
      '…y de repente: <b>¡el mando de la tele ha desaparecido!</b> 😱 Y la tele está puesta en el canal de dibujos.',
      'Alguien lo ha escondido. ¡Que no se nos atraganten las uvas!',
    ],
    speech: 'Faltan cinco minutos para las campanadas, las uvas están listas, y el mando de la tele ha desaparecido. Alguien lo ha escondido.',
  },
  {
    id: 'puerta', emoji: '🐩', title: '¿Quién ha dejado escapar a Coco?',
    crime: 'ha dejado la puerta abierta y Coco se ha escapado',
    intro: [
      'Alguien dejó <b>la puerta de la entrada abierta</b>… y <b>Coco</b> se fue de paseo por Úbeda. 🐾',
      'Lo encontraron dos horas después en la <b>Sacra Capilla del Salvador</b>, oliendo a turistas.',
      '¿Quién fue el despistado que dejó la puerta abierta?',
    ],
    speech: 'Alguien dejó la puerta abierta y Coco se fue de paseo por Úbeda. Lo encontraron dos horas después. ¿Quién fue el despistado?',
  },
  {
    id: 'foto', emoji: '📸', title: 'La foto de las primas',
    crime: 'ha borrado del móvil la foto de las primas con la abuela',
    intro: [
      'Había una foto preciosa: <b>Laura, Bárbara, Celia, la abuela María, María y Valeria</b>, todas juntas.',
      'Pero hoy alguien ha cogido el móvil y… <b>¡la foto ha desaparecido!</b> 😱',
      'Alguien la ha borrado. ¿Habrá sido Coco pisando la pantalla? 🐾'
    ],
    speech: 'Había una foto preciosa de las primas con la abuela, todas juntas. Pero alguien ha cogido el móvil, y la foto ha desaparecido.',
  },
];

// ---------- Tauler ----------
export const BOARD_COLS = 13;
export const BOARD_ROWS = 11;
export const BOARD_SIZE = 44;
export const ROOM_SLOTS = [0, 4, 9, 13, 18, 22, 26, 31, 35, 40];
// Passadissos secrets entre posicions oposades
export const PASSAGE_POS = { 0: 22, 22: 0, 9: 31, 31: 9 };
export const SPACE_POOL = { suerte: 11, pregunta: 6, trivia: 6, reflejos: 4, pista: 4, numero: 3 };
export const SPACE_INFO = {
  suerte: { label: 'Suerte', emoji: '🎁', desc: 'Carta de la suerte' },
  pregunta: { label: '¿Quién?', emoji: '🗳️', desc: 'Votación familiar' },
  trivia: { label: 'Trivial', emoji: '❓', desc: 'Pregunta para todos' },
  reflejos: { label: 'Reflejos', emoji: '⚡', desc: '¡El más rápido gana!' },
  pista: { label: 'Olfato', emoji: '🐾', desc: 'Coco te da una pista' },
  numero: { label: 'Más cerca', emoji: '🔢', desc: 'Quien más se acerque gana' },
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
export const START_POS = [2, 7, 11, 16, 20, 24, 29, 33, 38, 42, 15, 37];

// ---------- Votaciones familiares ----------
export const QUESTIONS = [
  '¿Quién tarda más en el baño (y eso que hay dos)?',
  '¿Quién se hace más selfies?',
  '¿Quién sale siempre con los ojos cerrados en las fotos?',
  '¿Quién es el ojito derecho de la abuela?',
  '¿Quién se ríe más fuerte?',
  '¿Quién está más enganchado al móvil?',
  '¿Quién se sabe más bailes de TikTok?',
  '¿Quién cuenta los peores chistes?',
  '¿A quién quiere más Coco?',
  '¿Quién sería capaz de dejar la puerta abierta y que se escape Coco?',
  '¿Quién llega siempre tarde?',
  '¿Quién es el primero en quedarse dormido en el sofá viendo una peli?',
  '¿Quién haría trampas jugando a las cartas?',
  '¿Quién cocina mejor (sin contar a la abuela)?',
  '¿Quién canta peor los villancicos?',
  '¿Quién ganaría un concurso de baile?',
  '¿Quién manda de verdad en esta casa?',
  '¿Quién sería el mejor detective?',
  '¿Quién llora más con las películas?',
  '¿Quién come más rápido?',
  '¿Quién echa más aceite a la tostada?',
  '¿Quién es el más friolero de la familia?',
  '¿Quién es el más cabezota?',
  '¿Quién pide postre aunque diga que está lleno?',
  '¿Quién es el más despistado?',
  '¿Quién pierde más a menudo las llaves?',
  '¿Quién se apuntaría el primero a un viaje improvisado?',
  '¿Quién deja más platos sin fregar?',
  '¿Quién haría mejor de Rey Mago?',
  '¿Quién ha dicho más veces «ya te lo dije»?',
  '¿Quién se arregla más para salir a dar una vuelta por Úbeda?',
  '¿Quién se pasaría todo el día en la cama si pudiera?',
  '¿Quién se come las uvas más rápido en las campanadas?',
  '¿Quién tiene más ropa en el armario?',
  '¿Quién se pone más nervioso jugando a este juego?',
  '¿Quién hace mejor las fotos de grupo?',
];

// ---------- Trivial: [pregunta, correcta, ...incorrectas] ----------
export const TRIVIA = [
  // la familia
  ['¿Quién está a la izquierda del todo en la foto de las primas con la abuela?', 'Laura', 'Valeria', 'Celia', 'María'],
  ['¿Quién está a la derecha del todo en la foto de las primas con la abuela?', 'Valeria', 'Laura', 'Bárbara', 'Celia'],
  ['En la foto de las primas, ¿quién va con un jersey de rayas como la abuela?', 'Celia', 'Valeria', 'Laura', 'Bárbara'],
  ['En la foto de las primas, ¿quién lleva gafas graduadas?', 'Celia', 'Bárbara', 'María', 'Valeria'],
  ['En la foto de las primas, ¿qué lleva puesto la abuela en los ojos?', 'Gafas de sol', 'Nada', 'Gafas de leer', 'Un antifaz'],
  ['En la foto de las primas, ¿quién está justo entre Laura y Celia?', 'Bárbara', 'María', 'Valeria', 'La abuela'],
  ['En la foto de las primas, ¿quién está entre la abuela y Valeria?', 'María', 'Celia', 'Bárbara', 'Laura'],
  ['¿Cuántas primas salen en la foto con la abuela?', '5', '4', '6', '3'],
  ['¿Qué tipo de perro es Coco?', 'Un caniche', 'Un chihuahua', 'Un pastor alemán', 'Un labrador'],
  ['¿De quién es Coco?', 'De Joan', 'De la abuela María', 'De Carlos', 'De Valeria'],
  ['¿Qué tiene el piso además del baño?', 'Un aseo', 'Una piscina', 'Un garaje', 'Una bodega'],
  ['¿Cuántas habitaciones para dormir tiene el piso?', '4', '3', '5', '2'],
  ['¿Qué estancia está al fondo del pasillo?', 'El salón', 'La cocina', 'La habitación de los primos', 'El baño'],
  ['¿Qué habitación está pegada al baño y al aseo?', 'La de la abuela María', 'La de los primos', 'La de José', 'La de las primas'],
  ['¿Qué hay justo entre la habitación de José y la de la abuela María?', 'La cocina', 'El salón', 'El balcón', 'La entrada'],
  ['¿Qué hay a la derecha del salón y de la habitación de las primas?', 'El balcón', 'La cocina', 'El aseo', 'La entrada'],
  ['¿Quién duerme en la habitación de las primas?', 'Las primas', 'Los primos', 'José', 'La abuela María'],
  // Navidad
  ['¿Cuántas uvas se comen en Nochevieja?', '12', '10', '7', '24'],
  ['¿Qué día traen los regalos los Reyes Magos?', 'El 6 de enero', 'El 1 de enero', 'El 25 de diciembre', 'El 31 de diciembre'],
  ['¿Qué se esconde dentro del roscón de Reyes?', 'Una figurita y un haba', 'Una moneda y un anillo', 'Un caramelo y un clavo', 'Una almendra y un dado'],
  ['¿Desde dónde se retransmiten las campanadas más famosas de España?', 'La Puerta del Sol', 'La plaza Mayor de Salamanca', 'La Giralda', 'La Alhambra'],
  ['¿Cómo se llama el sorteo de lotería del 22 de diciembre?', 'El Gordo de Navidad', 'El Niño', 'La Primitiva', 'El Euromillón'],
  ['¿Cómo se llaman los tres Reyes Magos?', 'Melchor, Gaspar y Baltasar', 'Melchor, José y Baltasar', 'Gaspar, Pedro y Baltasar', 'Melchor, Gaspar y Juan'],
  ['¿Qué dulce navideño se deshace en la boca y es típico de Andalucía?', 'El polvorón', 'El turrón duro', 'El roscón de Reyes', 'El mazapán'],
  ['¿Qué botella se rasca con una cuchara para acompañar los villancicos?', 'La botella de anís', 'La botella de aceite', 'La botella de vino', 'La botella de agua'],
  // cultura general
  ['¿Cuántas patas tiene una araña?', '8', '6', '10', '12'],
  ['¿Qué planeta es conocido como el planeta rojo?', 'Marte', 'Júpiter', 'Venus', 'Saturno'],
  ['¿En qué año pisó el ser humano la Luna?', '1969', '1959', '1975', '1981'],
  ['¿Quién pintó «Las Meninas»?', 'Velázquez', 'Goya', 'Picasso', 'El Greco'],
  ['¿Cuál es el océano más grande?', 'El Pacífico', 'El Atlántico', 'El Índico', 'El Ártico'],
  ['¿Cuántos días tiene un año bisiesto?', '366', '365', '364', '367'],
  ['¿Cuál es el hueso más largo del cuerpo humano?', 'El fémur', 'La tibia', 'El húmero', 'El radio'],
  ['¿Cómo se llama el perro de Tintín?', 'Milú', 'Snoopy', 'Pluto', 'Scooby'],
  ['¿Cuál es la capital de Portugal?', 'Lisboa', 'Oporto', 'Coímbra', 'Faro'],
  ['¿Cuál es la capital de Italia?', 'Roma', 'Milán', 'Venecia', 'Florencia'],
];

// ---------- Más cerca: [pregunta, respuesta numérica, unidad] ----------
export const NUMBERS = [
  ['¿Cuántas personas salen en la foto de las primas con la abuela?', 6, ''],
  ['¿Cuántas personas de la familia juegan a este juego (si están todas)?', 11, ''],
  ['¿En qué año declaró la UNESCO Úbeda y Baeza Patrimonio de la Humanidad?', 2003, ''],
  ['¿En qué año nació Joaquín Sabina en Úbeda?', 1949, ''],
  ['¿En qué año murió San Juan de la Cruz en Úbeda?', 1591, ''],
  ['¿Cuántos huesos tiene el cuerpo humano adulto?', 206, ''],
  ['¿Cuántos kilómetros tiene un maratón?', 42, 'km'],
  ['¿Cuántas teclas tiene un piano?', 88, ''],
  ['¿A cuántos grados hierve el agua (a nivel del mar)?', 100, '°C'],
  ['¿Cuántos dientes tiene una persona adulta?', 32, ''],
  ['¿En qué año fue la Expo de Sevilla?', 1992, ''],
  ['¿Cuántas semanas tiene un año?', 52, ''],
  ['¿Cuántas provincias tiene Andalucía?', 8, ''],
  ['¿Cuántos países hay en la Unión Europea?', 27, ''],
  ['¿Cuántas horas tiene una semana?', 168, 'h'],
  ['¿En qué año ganó España el Mundial de fútbol?', 2010, ''],
];

// ---------- Cartas de la suerte ----------
export const SUERTE = [
  { id: 'abuela', text: 'La abuela María te llama desde la cocina: «¡Ven, que esto se enfría!». Ve a la Cocina.', fx: 'gotoRoom', room: 'cocina', emoji: '👵', scene: 'walk' },
  { id: 'ochio', text: 'Te comes un ochío recién hecho de la panadería y se te aclaran las ideas: ¡ganas 1 pista!', fx: 'pista', n: 1, emoji: '🥯', scene: 'gift' },
  { id: 'siesta', text: 'Siesta andaluza en el sofá del salón. Pierdes el próximo turno.', fx: 'skip', emoji: '😴', scene: 'sleep' },
  { id: 'brindis', text: '¡Brindis familiar en el salón! Todos los jugadores ganan 1 pista.', fx: 'allPista', emoji: '🥂', scene: 'gift' },
  { id: 'coco', text: 'Coco quiere jugar y te lía: cámbiate de sitio con el jugador que elijas.', fx: 'swap', emoji: '🔀', scene: 'dog' },
  { id: 'cocohueso', text: 'Coco te trae su hueso… y debajo había una nota secreta. ¡Ganas 1 pista!', fx: 'pista', n: 1, emoji: '🦴', scene: 'dog' },
  { id: 'cocopista', text: 'Coco se ha comido una de tus pistas. ¡Guau!', fx: 'losePista', emoji: '🐩', scene: 'dog' },
  { id: 'paseo', text: 'Sacas a Coco a pasear por la plaza Vázquez de Molina. ¡Vuelve a tirar el dado!', fx: 'rollAgain', emoji: '🦮', scene: 'dog' },
  { id: 'escapa', text: '¡Coco se ha escapado por la puerta! Corres a buscarlo y retrocedes 3 casillas.', fx: 'back', n: 3, emoji: '🐾', scene: 'dog' },
  { id: 'foto', text: 'Miras la foto de las primas en el móvil y descubres un detalle: ves en secreto una carta de otro jugador.', fx: 'peekRandom', emoji: '📸', scene: 'spy' },
  { id: 'coconarrador', text: 'Coco te mira fijamente y mueve la cola hacia una pista: ¡ganas 1 pista!', fx: 'pista', n: 1, emoji: '😏', scene: 'spy' },
  { id: 'salvador', text: 'Visitas la Sacra Capilla del Salvador y te sientes inspirado. Avanzas 3 casillas.', fx: 'forward', n: 3, emoji: '⛪', scene: 'walk' },
  { id: 'wifi', text: 'Se ha ido el wifi y todos te miran a ti. Retrocedes 2 casillas.', fx: 'back', n: 2, emoji: '📶', scene: 'walk' },
  { id: 'llave', text: 'Encuentras una llave antigua de un palacio renacentista: ve a la estancia que quieras.', fx: 'anyRoom', emoji: '🗝️', scene: 'door' },
  { id: 'gafas', text: 'La abuela no encuentra sus gafas de sol y te toca ayudarla a buscarlas. Pierdes el próximo turno.', fx: 'skip', emoji: '🕶️', scene: 'sleep' },
  { id: 'cotilleo', text: 'Las primas te cuentan un cotilleo: el jugador de tu izquierda te enseña una carta.', fx: 'peekLeft', emoji: '🤫', scene: 'spy' },
  { id: 'coche', text: 'Pau te lleva en coche a dar una vuelta por Úbeda: ve a la estancia que quieras.', fx: 'anyRoom', emoji: '🚗', scene: 'car' },
  { id: 'aseo', text: '¡Te toca lavarte las manos! Ve al Aseo.', fx: 'gotoRoom', room: 'bano2', emoji: '🚿', scene: 'walk' },
  { id: 'banera', text: 'Alguien ha dejado el grifo de la bañera abierto. Corre al Baño.', fx: 'gotoRoom', room: 'bano1', emoji: '🛁', scene: 'walk' },
  { id: 'timbre', text: '¡Ding, dong! Llaman a la puerta. Ve a la Entrada a abrir.', fx: 'gotoRoom', room: 'entrada', emoji: '🔔', scene: 'walk' },
  { id: 'cena', text: '¡A cenar! Todos al Salón.', fx: 'allToRoom', room: 'salon', emoji: '🍽️', scene: 'all' },
  { id: 'andrajos', text: 'Huele a andrajos recién hechos… ¡Todos los jugadores corren a la Cocina!', fx: 'allToRoom', room: 'cocina', emoji: '🥘', scene: 'all' },
  { id: 'libro', text: 'Te escondes en la habitación de las primas y nadie te encuentra. ¡Ve allí!', fx: 'gotoRoom', room: 'hab4', emoji: '📚', scene: 'walk' },
  { id: 'pasillo', text: 'Recorres el pasillo de punta a punta corriendo en calcetines. Avanzas 3 casillas.', fx: 'forward', n: 3, emoji: '🧦', scene: 'walk' },
  { id: 'cola', text: 'Hay cola para el baño (¡y eso que hay dos!). Pierdes el próximo turno esperando.', fx: 'skip', emoji: '🚽', scene: 'sleep' },
  { id: 'platos', text: 'Te ha tocado fregar los platos. Pierdes el próximo turno.', fx: 'skip', emoji: '🍽️', scene: 'sleep' },
  { id: 'botijo', text: 'Bebes agua fresquita del botijo verde de Úbeda y se te despeja la mente: ¡ganas 1 pista!', fx: 'pista', n: 1, emoji: '🏺', scene: 'gift' },
  { id: 'sabina', text: 'Suena Sabina en la radio («¡que es de Úbeda!», grita alguien) y todos cantan. Ganas 2 pistas.', fx: 'pista', n: 2, emoji: '🎤', scene: 'gift' },
  { id: 'tiktok', text: 'Grabas un baile de TikTok con las primas y se hace viral. Avanzas 2 casillas.', fx: 'forward', n: 2, emoji: '📱', scene: 'walk' },
  { id: 'reyes', text: '¡Los Reyes Magos te han dejado 2 pistas en el zapato!', fx: 'pista', n: 2, emoji: '👑', scene: 'gift' },
  { id: 'lupa', text: '¡Has encontrado la lupa del detective! Vuelve a tirar el dado.', fx: 'rollAgain', emoji: '🔍', scene: 'spy' },
];

// Texto "Lo hizo X, en Y, con Z"
export const solText = (s) => `${CARD[s.suspect].art}, ${CARD[s.room].a}, ${CARD[s.item].amb}`;
