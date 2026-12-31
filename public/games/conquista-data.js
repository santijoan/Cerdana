// Reinos de Olivaria (dades compartides tele / mòbil / servidor): mapa, terrenys, faccions, unitats,
// edificis, esdeveniments, temps i frases fixes del narrador (SAY). Tot inventat (Olivaria no existeix).
export const U = ['i', 'a', 'j', 'c', 'h']; // infantería, arqueros, jinetes, catapultas, héroe
export const RES = ['🌾', '🪵', '🪙'];
export const RES_NAME = ['comida', 'madera', 'oro'];

export const TERR = {
  llanura: { e: '🌾', name: 'Llanura', inc: [3, 0, 0], def: 1 },
  bosque: { e: '🌲', name: 'Bosque', inc: [0, 3, 0], def: 0.85 },
  colina: { e: '⛰️', name: 'Colina', inc: [1, 0, 2], def: 0.85 },
  montana: { e: '🏔️', name: 'Montaña', inc: [0, 0, 3], def: 0.7 },
  rio: { e: '🌊', name: 'Río', inc: [2, 0, 1], def: 1 },
};

// x, y: centre lògic (llenç 1600×900). cap: capital d'aquesta facció
export const REGIONS = [
  { id: 'loma', name: 'Ciudad de la Loma', short: 'La Loma', terr: 'colina', x: 220, y: 450, adj: ['olivar', 'campina', 'vado'], cap: 'loma' },
  { id: 'olivar', name: 'Los Olivares', short: 'Los Olivares', terr: 'llanura', x: 190, y: 220, adj: ['loma', 'robledal'] },
  { id: 'campina', name: 'La Campiña', short: 'La Campiña', terr: 'llanura', x: 230, y: 700, adj: ['loma', 'canteras', 'vado'] },
  { id: 'robledal', name: 'Robledal Viejo', short: 'Robledal', terr: 'bosque', x: 450, y: 170, adj: ['olivar', 'plata', 'atalaya', 'vado'] },
  { id: 'plata', name: 'Bosque de Plata', short: 'Bosque de Plata', terr: 'bosque', x: 700, y: 120, adj: ['robledal', 'atalaya', 'lago'], cap: 'plata' },
  { id: 'lago', name: 'Lago Espejo', short: 'Lago Espejo', terr: 'llanura', x: 940, y: 170, adj: ['plata', 'atalaya', 'puente', 'pantano'] },
  { id: 'atalaya', name: 'La Atalaya', short: 'La Atalaya', terr: 'colina', x: 650, y: 300, adj: ['robledal', 'plata', 'lago', 'vado', 'vega'] },
  { id: 'vado', name: 'El Vado', short: 'El Vado', terr: 'rio', x: 470, y: 440, adj: ['loma', 'robledal', 'atalaya', 'vega', 'molinos', 'campina'] },
  { id: 'vega', name: 'La Vega del Guadalquivir', short: 'La Vega', terr: 'llanura', x: 760, y: 470, adj: ['vado', 'atalaya', 'puente', 'molinos', 'cruce'] },
  { id: 'molinos', name: 'Los Molinos', short: 'Los Molinos', terr: 'rio', x: 590, y: 640, adj: ['vado', 'vega', 'canteras', 'pena', 'cruce'] },
  { id: 'canteras', name: 'Las Canteras', short: 'Las Canteras', terr: 'colina', x: 455, y: 800, adj: ['campina', 'molinos', 'pena'] },
  { id: 'pena', name: 'Peña Honda', short: 'Peña Honda', terr: 'montana', x: 700, y: 790, adj: ['canteras', 'molinos', 'minas', 'cruce'], cap: 'pena' },
  { id: 'minas', name: 'Minas de Cobre', short: 'Minas de Cobre', terr: 'montana', x: 970, y: 790, adj: ['pena', 'cruce', 'yermo'] },
  { id: 'cruce', name: 'Cruce de Caminos', short: 'El Cruce', terr: 'llanura', x: 880, y: 640, adj: ['vega', 'molinos', 'minas', 'puente', 'yermo', 'pena'] },
  { id: 'puente', name: 'Puente Viejo', short: 'Puente Viejo', terr: 'rio', x: 970, y: 410, adj: ['vega', 'lago', 'cruce', 'paso', 'pantano'] },
  { id: 'pantano', name: 'Pantano Negro', short: 'Pantano Negro', terr: 'bosque', x: 1190, y: 240, adj: ['lago', 'puente', 'paso', 'cuevas', 'ceniza'] },
  { id: 'paso', name: 'Paso de la Calavera', short: 'La Calavera', terr: 'montana', x: 1170, y: 430, adj: ['puente', 'pantano', 'ceniza', 'yermo'] },
  { id: 'yermo', name: 'El Yermo', short: 'El Yermo', terr: 'llanura', x: 1200, y: 690, adj: ['cruce', 'minas', 'paso', 'ruinas', 'ceniza'] },
  { id: 'cuevas', name: 'Cuevas de los Trasgos', short: 'Las Cuevas', terr: 'colina', x: 1420, y: 190, adj: ['pantano', 'ceniza'] },
  { id: 'ceniza', name: 'Torre de Ceniza', short: 'Torre de Ceniza', terr: 'montana', x: 1420, y: 460, adj: ['paso', 'cuevas', 'yermo', 'ruinas', 'pantano'], cap: 'ceniza' },
  { id: 'ruinas', name: 'Ruinas Antiguas', short: 'Las Ruinas', terr: 'colina', x: 1410, y: 750, adj: ['yermo', 'ceniza'] },
];
export const R = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
export const RIVER_REGIONS = REGIONS.filter((r) => r.terr === 'rio').map((r) => r.id);

// Faccions. hp/atk: canvis sobre les unitats base. wallMax: nivell màxim de muralla
export const FACTIONS = {
  loma: {
    name: 'Reino de la Loma', people: 'Humanos', subj: 'El Reino de la Loma', color: '#1c7ed6', dark: '#0b3d7a', light: '#a5d8ff', gold: '#f2c12e', emblem: '🦅',
    bonus: 'Legionarios más duros (❤️5 en vez de 4)',
    units: { i: 'Legionario', a: 'Arquero', j: 'Jinete', c: 'Onagro', h: 'Cónsul' }, wonder: 'Coliseo', hp: { i: 5 }, atk: {}, wallMax: 3,
  },
  plata: {
    name: 'Elfos del Bosque de Plata', people: 'Elfos', subj: 'Los Elfos del Bosque de Plata', color: '#2f9e44', dark: '#145225', light: '#b2f2bb', gold: '#e9ecef', emblem: '🍃',
    bonus: 'Arqueros certeros (⚔️3) · más fuertes defendiendo bosques',
    units: { i: 'Guardián élfico', a: 'Arquero élfico', j: 'Jinete del bosque', c: 'Lanzapiedras', h: 'Guardabosques' }, wonder: 'Árbol de Plata', hp: {}, atk: { a: 3 }, forest: 0.8, wallMax: 3,
  },
  pena: {
    name: 'Enanos de Peña Honda', people: 'Enanos', subj: 'Los Enanos de Peña Honda', color: '#e8590c', dark: '#7a2e05', light: '#ffd8a8', gold: '#ffd43b', emblem: '🔨',
    bonus: 'Catapultas demoledoras · murallas hasta nivel 4 · hacheros pagados con oro · fuertes en montaña',
    units: { i: 'Hachero', a: 'Ballestero', j: 'Jinete de carnero', c: 'Catapulta enana', h: 'Rey de la Montaña' }, wonder: 'Gran Forja', hp: {}, atk: {}, cost: { i: [1, 0, 1] }, siege: 4, mountain: 0.8, wallMax: 4,
  },
  ceniza: {
    name: 'La Horda de Ceniza', people: 'Orcos', subj: 'La Horda de Ceniza', color: '#7048e8', dark: '#1a0f33', light: '#d0bfff', gold: '#e03131', emblem: '💀',
    bonus: 'Tropas baratas · orcos resistentes',
    units: { i: 'Orco', a: 'Trasgo arquero', j: 'Jinete de lobo', c: 'Ariete de hueso', h: 'Señor Oscuro' }, wonder: '', hp: { i: 3 }, atk: {}, wallMax: 3,
  },
};
export const HUMAN_FACS = ['loma', 'plata', 'pena'];
export const NEUTRAL = { name: 'Aldeanos', color: '#a08a6a', dark: '#5c4b33' };

// Unitats base: cost [🌾,🪵,🪙], atac, vida
export const UNITS = {
  i: { e: '🛡️', name: 'Infantería', plural: 'Infantería', cost: [2, 0, 0], atk: 2, hp: 4, build: 'cuartel', tip: 'Fuerte contra jinetes 🐎' },
  a: { e: '🏹', name: 'Arquero', plural: 'Arqueros', cost: [1, 2, 0], atk: 2, hp: 2, build: 'arq', tip: 'Disparan primero · fuertes contra infantería 🛡️' },
  j: { e: '🐎', name: 'Jinete', plural: 'Jinetes', cost: [3, 0, 1], atk: 3, hp: 4, build: 'establo', tip: 'Cargan en llanura · fuertes contra arqueros 🏹' },
  c: { e: '🪨', name: 'Catapulta', plural: 'Catapultas', cost: [0, 4, 2], atk: 1, hp: 3, build: 'taller', tip: 'Derriban murallas 🧱' },
  h: { e: '👑', name: 'Héroe', plural: 'Héroe', cost: [0, 0, 0], atk: 4, hp: 99, tip: '+20% de ataque a su ejército · nunca muere' },
};
// multiplicador del dany de x contra y
export const CM = {
  i: { i: 1, a: 0.75, j: 1.5, c: 1.25 },
  a: { i: 1.5, a: 1, j: 0.75, c: 1.25 },
  j: { i: 0.75, a: 1.5, j: 1, c: 1.25 },
  c: { i: 1, a: 1, j: 1, c: 1.25 },
  h: { i: 1, a: 1, j: 1, c: 1.25 },
};
export const DICE = [0.7, 0.85, 1, 1, 1.15, 1.3];

// Edificis. lvl: nivells (cost per nivell). only: terrenys on es pot. cap: només a la capital
export const BUILD = {
  granja: { e: '🌾', name: 'Granja', cost: [[0, 3, 0]], tip: '+3 🌾 cada ronda' },
  aserr: { e: '🪓', name: 'Aserradero', cost: [[2, 0, 1]], tip: '+3 🪵 cada ronda' },
  mina: { e: '⛏️', name: 'Mina', cost: [[1, 3, 0]], tip: '+3 🪙 cada ronda', only: ['colina', 'montana'] },
  cuartel: { e: '🛡️', name: 'Cuartel', cost: [[0, 4, 0]], tip: 'Recluta infantería aquí' },
  arq: { e: '🏹', name: 'Arquería', cost: [[0, 4, 1]], tip: 'Recluta arqueros aquí' },
  establo: { e: '🐎', name: 'Establo', cost: [[3, 3, 0]], tip: 'Recluta jinetes aquí' },
  taller: { e: '⚙️', name: 'Taller de asedio', cost: [[0, 5, 3]], tip: 'Construye catapultas aquí' },
  muralla: { e: '🧱', name: 'Muralla', cost: [[0, 3, 2], [0, 3, 4], [0, 4, 6], [0, 5, 8]], tip: 'Protege de los ataques (cada nivel más)' },
  torre: { e: '🗼', name: 'Torre', cost: [[0, 3, 3], [0, 3, 3]], tip: 'Dispara a los atacantes en cada asalto' },
  maravilla: { e: '🏛️', name: 'Maravilla', cost: [[4, 8, 8]], tip: '', cap: true },
};
export const BUILD_KEYS = Object.keys(BUILD);
export const ECO = ['granja', 'aserr', 'mina'];

// Esdeveniments (un per ronda des de la 2a)
export const EVENTS = {
  cosecha: { e: '🌾', name: 'Buena cosecha', d: 'Esta ronda, +50 % de comida para todos', say: '¡Buena cosecha! Los graneros se llenan.' },
  tormenta: { e: '⛈️', name: 'Tormenta en el río', d: 'Nadie puede entrar en El Vado, Los Molinos ni el Puente Viejo', say: 'Una tormenta desborda el río. Nadie podrá cruzarlo esta ronda.' },
  niebla: { e: '🌫️', name: 'Niebla espesa', d: 'Los arqueros apenas ven: disparan a la mitad', say: 'Una niebla espesa cubre Olivaria. Los arqueros no ven a sus enemigos.' },
  feria: { e: '🐎', name: 'Feria de caballos', d: 'Los jinetes cuestan la mitad', say: 'Feria de caballos: los jinetes, a mitad de precio.' },
  mercader: { e: '🧳', name: 'Mercader ambulante', d: 'El reino más pequeño recibe 5 🪙', say: 'Un mercader ambulante ayuda al reino más pequeño.' },
  canteros: { e: '🧱', name: 'Maestros canteros', d: 'Las murallas cuestan la mitad', say: 'Llegan los maestros canteros: las murallas, a mitad de precio.' },
  fiesta: { e: '🎉', name: 'Fiesta en la aldea', d: 'Cada capital recibe 2 soldados voluntarios', say: '¡Fiesta en la aldea! Se alistan voluntarios en cada capital.' },
  herreros: { e: '⚒️', name: 'Herreros', d: 'La infantería ataca más fuerte (+1)', say: 'Los herreros afilan las espadas. La infantería golpea más fuerte.' },
  vetas: { e: '💰', name: 'Vetas de oro', d: 'Cada montaña da 3 🪙 extra', say: '¡Vetas de oro en las montañas!' },
  tregua: { e: '🕊️', name: 'Tregua', d: 'Los reinos no pueden atacarse entre ellos (solo a la Horda y aldeas)', say: 'Tregua entre los reinos. Esta ronda, solo se puede luchar contra la Horda.', reinos: true },
  mercenarios: { e: '🗡️', name: 'Mercenarios', d: 'Cada reino recibe 2 jinetes en su capital', say: 'Llegan mercenarios a caballo. Cada reino recibe dos jinetes.' },
  tambores: { e: '🥁', name: 'Tambores de guerra', d: 'La Horda recibe refuerzos ahora mismo', say: 'Tambores de guerra. La Horda recibe refuerzos.', minRound: 4 },
  viento: { e: '🌬️', name: 'Viento a favor', d: 'La primera lluvia de flechas de cada batalla hace +50 %', say: 'Sopla el viento a favor de las flechas.' },
  luna: { e: '🌕', name: 'Luna llena', d: 'La Horda ataca un 10 % más fuerte', say: 'Luna llena. Los orcos aúllan con más fuerza.' },
};

export const CFG = {
  mode: { reinos: '⚔️ Guerra de Reinos', alianza: '🤝 La Gran Alianza' },
  diff: { facil: '🙂 Fácil', normal: '😐 Normal', dificil: '😈 Difícil' },
  len: { corta: '⚡ Corta (9) ~20 min', normal: '⏳ Normal (12) ~25-30 min', epica: '🏰 Épica (16) ~35-40 min' },
  pace: { rapido: '🐇 60 s', normal: '⏱️ 75 s', calma: '🐢 100 s' },
};
export const ROUNDS = { corta: 9, normal: 12, epica: 16 };
export const PACE = { rapido: 60, normal: 75, calma: 100 };
export const DIFF = { facil: { inc: 0.8, agg: 1.6, wave: 0.7, cap: 0.8 }, normal: { inc: 1, agg: 1.3, wave: 1, cap: 1 }, dificil: { inc: 1.25, agg: 1.15, wave: 1.3, cap: 1.18 } };
export const ROLES = {
  gob: { e: '👑', name: 'Gobernador', tab: 'b', d: 'Construye granjas, minas y murallas' },
  gen: { e: '⚔️', name: 'General', tab: 'm', d: 'Mueve los ejércitos y ataca' },
  cap: { e: '🛡️', name: 'Capitán', tab: 'r', d: 'Recluta soldados' },
  con: { e: '📜', name: 'Consejero', tab: 'p', d: 'Revisa el plan y pide sugerencias' },
};
export const ROLE_ORDER = ['gob', 'gen', 'cap', 'con'];

// temps (ms)
export const T = { intro: 180000, event: 6500, harvest: 4500, march: 4200, summary: 6500, final: 7000, firstPlan: 120000, battleMax: 36000, big: 10500, small: 4600, gap: 600 };

// Narrador: frases fixes (gravades amb tools/voice.py)
export const SAY_TUT = [
  'Señoras y señores, bienvenidos a los Reinos de Olivaria. Cada equipo gobierna un reino: humanos, elfos o enanos. Y al este, acecha la Horda de Ceniza. Veamos una ronda de ejemplo.',
  'Cada ronda empieza con la cosecha. Las llanuras dan comida, los bosques madera, y las colinas y montañas, oro.',
  'Después, tienen un tiempo para planear desde el móvil. Hay cuatro pestañas: construir, reclutar, mover, y el plan.',
  'En construir, gastan sus recursos. La Loma levanta una muralla y una arquería: miren cómo crece su ciudad en el mapa.',
  'En reclutar, compran soldados. La Loma recluta tres de infantería y dos arqueros. Los nuevos aparecen al final de la ronda.',
  'Recuerden: la infantería vence a los jinetes, los jinetes a los arqueros, y los arqueros a la infantería. Las catapultas derriban murallas.',
  'En mover, eligen un ejército y una región vecina. Si es enemiga, atacan. La Loma ataca El Vado, y el móvil le dice que es buena idea.',
  'En el plan ven todo lo decidido. Cuando el equipo está de acuerdo, pulsan listos. Todos los reinos planean a la vez y en secreto.',
  'Cuando se acaba el tiempo, o todos están listos, los ejércitos marchan a la vez.',
  'Las batallas se ven aquí, en la tele. Cuentan los soldados, el terreno, las murallas, y un poco de suerte con los dados.',
  'La Loma gana: El Vado cambia al color de su reino. Cada región conquistada da más recursos y más gloria.',
  'Cuidado con la Horda de Ceniza. Cuando oigan que la Horda mira hacia una región, refuercen sus defensas: atacará muy pronto.',
];
export const SAY_MODE = {
  reinos: 'En la Guerra de Reinos, cada reino lucha por la gloria, y la Horda de Ceniza ataca a todos. Gana quien tenga más gloria al final.',
  alianza: 'En la Gran Alianza, humanos, elfos y enanos se unen contra el Señor Oscuro. Conquisten la Torre de Ceniza antes de que la sombra lo cubra todo.',
};
export const SAY_ROLES = 'Cada uno tiene un papel: gobernador, general, capitán o consejero. Pero todos pueden hacerlo todo. ¡Que empiece la guerra!';
export const SAY_ROUND = '¡Comienza una nueva estación!';
export const SAY_FIXED = {
  harvest: '¡Recojan la cosecha!', plan: 'Planeen su estrategia.', ten: 'Quedan diez segundos.', allReady: '¡Todos los reinos están listos!',
  march: '¡Que marchen los ejércitos!', horns: '¡Que suenen los cuernos!', conq: '¡Conquistada!', hold: '¡Resisten tras sus murallas!',
  wall: '¡La muralla se derrumba!', volley: '¡Lluvia de flechas!', charge: '¡Carga de caballería!', joint: '¡Ataque conjunto de la Alianza!',
  drums: '¡Tambores en la Torre de Ceniza! Se acerca una gran oleada.', wake: '¡El Señor Oscuro despierta!', last: '¡Última ronda!', fallen: '¡La Torre de Ceniza ha caído!',
  shadow: 'La sombra cubre Olivaria…', rumor: 'La Horda mira hacia', battle: '¡Batalla en', calm: 'Esta ronda no hay batallas. Los reinos se preparan.',
  hordeWins: '¡Ha ganado el Señor Oscuro!', allyWin: '¡La Alianza ha vencido! Olivaria es libre.', retreat: '¡Retirada!', skirm: 'Y hay más escaramuzas por todo el reino.',
  first: 'Primera ronda. ¡Construyan y recluten!', end: 'Se acaba la guerra. Contemos la gloria.', welcome: 'Bienvenidos, señoras y señores, a los Reinos de Olivaria.',
  // passos de cada ronda (el narrador els va dient: veure conquista-tv.js)
  fifteen: 'Quedan quince segundos. Cuando lo tengan, pulsen listos.', sum: 'Así queda el reino después de esta ronda.',
};
// «Tienen dos minutos para planear…»: segons el temps de la ronda (60, 75, 100 o 120 s)
export const SAY_PLAN = {
  60: 'Tienen un minuto para planear: construyan, recluten y muevan sus ejércitos desde el móvil.',
  75: 'Tienen un minuto y cuarto para planear: construyan, recluten y muevan sus ejércitos desde el móvil.',
  100: 'Tienen cien segundos para planear: construyan, recluten y muevan sus ejércitos desde el móvil.',
  120: 'Tienen dos minutos para planear: construyan, recluten y muevan sus ejércitos desde el móvil.',
};
// "El Reino de la Loma conquista" + "El Vado."
export const SAY_CONQ = { loma: 'El Reino de la Loma conquista', plata: 'Los Elfos del Bosque de Plata conquistan', pena: 'Los Enanos de Peña Honda conquistan', ceniza: 'La Horda de Ceniza conquista' };
export const SAY_DEF = { loma: 'El Reino de la Loma resiste en', plata: 'Los Elfos del Bosque de Plata resisten en', pena: 'Los Enanos de Peña Honda resisten en', ceniza: 'La Horda de Ceniza resiste en', n: 'Los aldeanos resisten en' };
export const regionSay = (id) => R[id].name + '.';

export const SAY = [
  ...SAY_TUT, ...Object.values(SAY_MODE), SAY_ROLES, SAY_ROUND, ...Object.values(SAY_FIXED), ...Object.values(SAY_PLAN),
  ...Object.values(SAY_CONQ), ...Object.values(SAY_DEF), ...REGIONS.map((r) => regionSay(r.id)),
  ...Object.values(EVENTS).map((e) => e.say),
];

// ---------- utilitats de càlcul compartides ----------
export const sum5 = (u) => (u ? u[0] + u[1] + u[2] + u[3] : 0); // sense l'heroi
export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const fits = (have, cost) => have[0] >= cost[0] && have[1] >= cost[1] && have[2] >= cost[2];
export const costTxt = (c) => c.map((v, i) => (v ? `${v}${RES[i]}` : '')).filter(Boolean).join(' ') || 'gratis';
export const unitName = (fac, u) => FACTIONS[fac]?.units[u] || UNITS[u].name;
export const armyTxt = (a) => (a ? U.slice(0, 4).map((u, k) => (a[k] ? `${UNITS[u].e}${a[k]}` : '')).filter(Boolean).join(' ') + (a[4] ? ' 👑' : '') : '') || '—';
