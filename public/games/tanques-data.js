// Batalla de tanques: dades compartides (servidor, tele i mòbil)
// El món fa 1600 × 1000 unitats. Rectangles: [x, y, amplada, alçada, tipus]
export const W = 1600, H = 1000;
export const WINS = 2;        // rondes guanyades per endur-se la batalla
export const MAX_ROUNDS = 4;  // com a molt
export const INTRO_MS = 30000; // instruccions + pràctica abans de la ronda 1
export const ROUND_MS = 75000; // límit d'una ronda a la tele (la mort sobtada arriba als 45 s)
export const SUDDEN_MS = 45000;
export const COUNT_MS = 3200;  // 3, 2, 1… a la tele abans de cada ronda
export const BETWEEN_MS = 6500; // marcador entre rondes
export const LIVES = 3;

// Colors dels tanquis (12 ben diferents); el del tanc és el de l'equip a la llista
export const TANK_COLORS = ['#e03131', '#1c7ed6', '#f2c12e', '#2f9e44', '#ae3ec9', '#f76707', '#15aabf', '#d6336c', '#82c91e', '#7950f2', '#a5734a', '#e9ecef'];
export const TANK_NAMES = ['rojo', 'azul', 'amarillo', 'verde', 'morado', 'naranja', 'turquesa', 'rosa', 'lima', 'violeta', 'marrón', 'blanco'];
export const tankIdx = (s, teamId) => Math.max(0, (s.party?.teams || []).findIndex((t) => t.id === teamId));

export const ARENAS = [
  {
    id: 'salon', name: 'El salón del piso', emoji: '🛋️', floor: 'parquet',
    walls: [[600, 150, 400, 80, 'sofa'], [700, 440, 200, 120, 'mesa'], [600, 790, 400, 60, 'mueble'], [270, 330, 40, 340, 'estante'], [1290, 330, 40, 340, 'estante'], [175, 160, 70, 70, 'maceta'], [1355, 770, 70, 70, 'maceta']],
    crates: [[450, 220], [1090, 220], [450, 720], [1090, 720], [560, 470], [980, 470], [770, 320], [770, 620]],
  },
  {
    id: 'olivar', name: 'El olivar', emoji: '🫒', floor: 'tierra',
    walls: [[368, 218, 64, 64, 'olivo'], [768, 188, 64, 64, 'olivo'], [1168, 218, 64, 64, 'olivo'], [368, 718, 64, 64, 'olivo'], [768, 748, 64, 64, 'olivo'], [1168, 718, 64, 64, 'olivo'], [568, 468, 64, 64, 'olivo'], [968, 468, 64, 64, 'olivo'], [250, 470, 120, 40, 'piedra'], [1230, 470, 120, 40, 'piedra']],
    crates: [[540, 330], [1000, 330], [540, 610], [1000, 610], [770, 470], [180, 300], [1360, 640]],
  },
  {
    id: 'plaza', name: 'La plaza Vázquez de Molina', emoji: '⛲', floor: 'piedra',
    walls: [[720, 420, 160, 160, 'fuente'], [395, 235, 50, 50, 'columna'], [1155, 235, 50, 50, 'columna'], [395, 665, 50, 50, 'columna'], [1155, 665, 50, 50, 'columna'], [560, 180, 160, 40, 'banco'], [880, 180, 160, 40, 'banco'], [560, 780, 160, 40, 'banco'], [880, 780, 160, 40, 'banco']],
    crates: [[220, 300], [1320, 300], [220, 640], [1320, 640], [770, 280], [770, 660]],
  },
  {
    id: 'cocina', name: 'La cocina de la abuela', emoji: '🍳', floor: 'baldosa',
    walls: [[180, 160, 340, 70, 'encimera'], [1080, 160, 200, 70, 'fogones'], [1340, 160, 90, 110, 'nevera'], [640, 400, 320, 200, 'mesaCocina'], [575, 470, 50, 60, 'silla'], [975, 470, 50, 60, 'silla'], [300, 780, 260, 60, 'alacena'], [1040, 780, 260, 60, 'alacena']],
    crates: [[450, 320], [1090, 320], [450, 620], [1090, 620], [770, 260], [770, 680]],
  },
  {
    id: 'balcon', name: 'El balcón', emoji: '🪴', floor: 'terrazo',
    walls: [[300, 240, 40, 200, 'jardinera'], [1260, 560, 40, 200, 'jardinera'], [560, 150, 480, 24, 'tendedero'], [560, 826, 480, 24, 'tendedero'], [740, 440, 120, 120, 'mesita'], [960, 300, 40, 140, 'barandilla'], [600, 560, 40, 140, 'barandilla'], [430, 700, 70, 70, 'maceta'], [1100, 230, 70, 70, 'maceta']],
    crates: [[180, 600], [1360, 340], [660, 380], [880, 560], [1040, 700], [500, 240]],
  },
  {
    id: 'navidad', name: 'Navidad en Úbeda', emoji: '🎄', floor: 'nieve',
    walls: [[740, 410, 120, 120, 'arbol'], [640, 160, 320, 60, 'belen'], [250, 230, 60, 60, 'munyeco'], [1290, 710, 60, 60, 'munyeco'], [260, 700, 40, 40, 'farola'], [1300, 260, 40, 40, 'farola']],
    crates: [[420, 300], [1120, 300], [420, 640], [1120, 640], [600, 480], [940, 480], [770, 280], [770, 660]],
  },
  {
    id: 'murallas', name: 'Las murallas de Úbeda', emoji: '🏰', floor: 'empedrado',
    walls: [[330, 180, 50, 260, 'muralla'], [330, 560, 50, 260, 'muralla'], [1220, 180, 50, 260, 'muralla'], [1220, 560, 50, 260, 'muralla'], [740, 200, 120, 120, 'torre'], [740, 680, 120, 120, 'torre'], [560, 480, 160, 40, 'muralla'], [880, 480, 160, 40, 'muralla']],
    crates: [[520, 320], [1020, 320], [520, 620], [1020, 620], [160, 300], [1380, 640]],
  },
  {
    id: 'pasillo', name: 'El pasillo del piso', emoji: '🚪', floor: 'pasillo',
    walls: [[160, 300, 560, 40, 'tabique'], [880, 300, 560, 40, 'tabique'], [160, 660, 560, 40, 'tabique'], [880, 660, 560, 40, 'tabique'], [560, 470, 80, 60, 'zapatero'], [960, 470, 60, 60, 'perchero'], [500, 90, 200, 140, 'cama'], [1000, 60, 160, 70, 'armario'], [900, 770, 200, 140, 'cama'], [440, 880, 160, 70, 'armario']],
    crates: [[300, 150], [1260, 150], [300, 790], [1260, 790], [760, 470], [300, 470], [1240, 470]],
  },
];
export const CRATE = 60;
export const arenaById = (id) => ARENAS.find((a) => a.id === id) || ARENAS[0];
// arena de la ronda n (1, 2…) segons l'ordre a l'atzar de la partida (G.order); sense ordre, per torns
export const arenaFor = (round, order) => (order?.[round - 1] ? arenaById(order[round - 1]) : ARENAS[(Math.max(1, round) - 1) % ARENAS.length]);

// Punts de sortida (els mateixos a totes les arenes); s'omplen en aquest ordre
export const SPAWNS = [[80, 80], [1520, 920], [1520, 80], [80, 920], [800, 70], [800, 930], [80, 500], [1520, 500], [430, 500], [1170, 500], [420, 90], [1180, 910]];

// A la pràctica (instruccions a dalt i a baix de la pantalla) els tancs surten a la franja del mig del saló
export const PRACTICE_SPAWNS = [[130, 400], [1470, 600], [1470, 400], [130, 600], [430, 380], [1170, 620], [1170, 380], [430, 620], [430, 500], [1170, 500], [650, 300], [950, 700]];

// En parelles: si hi ha dos (o tres) mòbils connectats, el primer condueix i els altres disparen.
// Si només en queda un de connectat, aquest ho fa tot.
export function rolesFor(team, players) {
  const on = team.pids.filter((id) => players.find((p) => p.id === id)?.connected !== false);
  const live = on.length ? on : team.pids.slice(0, 1);
  const r = {};
  if (live.length < 2) { for (const id of team.pids) r[id] = 'all'; return r; }
  for (const id of team.pids) r[id] = id === live[0] ? 'drive' : live.includes(id) ? 'gun' : 'all';
  return r;
}

// frases fixes del narrador (es graven amb tools/voice.py)
export const SAY = [
  '¡Bienvenidos a la batalla de tanques! Cada uno conduce su tanque desde el móvil.',
  'Con el mando de la izquierda os movéis. Con el de la derecha apuntáis, y al soltar… ¡disparáis!',
  'Las balas rebotan en las paredes. ¡Cuidado con vuestros propios disparos!',
  'Por parejas: uno conduce y el otro dispara. ¡Tenéis que entenderos!',
  'Ahora podéis practicar: los disparos todavía no hacen daño.',
  'Tres, dos, uno… ¡a luchar!',
  '¡Muerte súbita! ¡Un solo toque y fuera!',
  '¡Fin de la ronda!',
  '¡Empate! Nadie se lleva esta ronda.',
  '¡Bum! ¡Tanque fuera de combate!',
  '¡Última ronda! ¡Todo o nada!',
  '¡Se acabó la batalla! ¡Vamos a ver quién ha ganado!',
  'Siguiente arena: el salón del piso.',
  'Siguiente arena: el olivar.',
  'Siguiente arena: la plaza Vázquez de Molina.',
  '¡Qué puntería!',
  'Siguiente arena: la cocina de la abuela.',
  'Siguiente arena: el balcón.',
  'Siguiente arena: Navidad en Úbeda.',
  'Siguiente arena: las murallas de Úbeda.',
  'Siguiente arena: el pasillo del piso.',
];
export const ARENA_SAY = { salon: SAY[12], olivar: SAY[13], plaza: SAY[14], cocina: SAY[16], balcon: SAY[17], navidad: SAY[18], murallas: SAY[19], pasillo: SAY[20] };
