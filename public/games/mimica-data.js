// Mímica: paraules i frases per fer mímica (en castellà) i frases fixes del narrador.
// Cada paraula: { t: text secret, cat: categoria, emoji }. La tele només ensenya la categoria, mai el text.

export const CATS = {
  peli: { name: 'Películas', emoji: '🎬' },
  animal: { name: 'Animales', emoji: '🐾' },
  ofici: { name: 'Oficios', emoji: '👷' },
  accio: { name: 'Acciones', emoji: '🏃' },
  esport: { name: 'Deportes', emoji: '⚽' },
  objecte: { name: 'Objetos', emoji: '🧸' },
  nadal: { name: 'Navidad', emoji: '🎄' },
  famos: { name: 'Famosos y canciones', emoji: '🎤' },
  familia: { name: 'La familia en Úbeda', emoji: '🏡' },
};

const L = (cat, list) => list.map(([t, emoji]) => ({ t, cat, emoji }));

export const WORDS = [
  ...L('peli', [
    ['Titanic', '🚢'], ['El rey león', '🦁'], ['Harry Potter', '🧙'], ['Star Wars', '⚔️'], ['Frozen', '❄️'],
    ['Avatar', '🔵'], ['Jurassic Park', '🦖'], ['Spiderman', '🕷️'], ['Superman', '🦸'], ['Batman', '🦇'],
    ['Pinocho', '🤥'], ['La Cenicienta', '👠'], ['Blancanieves', '🍎'], ['La bella y la bestia', '🌹'], ['Aladdín', '🧞'],
    ['Peter Pan', '🧚'], ['Mary Poppins', '☂️'], ['Toy Story', '🤠'], ['Buscando a Nemo', '🐠'], ['Shrek', '🧌'],
    ['El libro de la selva', '🐻'], ['E.T.', '👽'], ['King Kong', '🦍'], ['Indiana Jones', '🤠'], ['Los Pitufos', '🍄'],
    ['Mamma Mia!', '💃'], ['Grease', '🕺'], ['Rocky', '🥊'], ['Tarzán', '🌴'], ['El señor de los anillos', '💍'],
    ['Piratas del Caribe', '🏴‍☠️'], ['Mazinger Z', '🤖'], ['Ratatouille', '🐀'], ['Up', '🎈'], ['Los Increíbles', '🦸‍♂️'],
    ['Cars', '🏎️'], ['Dumbo', '🐘'], ['La sirenita', '🧜‍♀️'], ['Mulán', '🏯'], ['Solo en casa', '🏠'],
    ['Mr. Bean', '🧸'], ['Los Minions', '🍌'], ['Super Mario', '🍄'], ['Cazafantasmas', '👻'], ['Matrix', '🕶️'],
  ]),
  ...L('animal', [
    ['Un elefante', '🐘'], ['Una jirafa', '🦒'], ['Un mono', '🐒'], ['Un canguro', '🦘'], ['Un pingüino', '🐧'],
    ['Una gallina', '🐔'], ['Una serpiente', '🐍'], ['Un cocodrilo', '🐊'], ['Un conejo', '🐇'], ['Un gato', '🐈'],
    ['Un perro moviendo la cola', '🐕'], ['Un caballo', '🐎'], ['Una vaca', '🐄'], ['Un cerdo', '🐖'], ['Un oso', '🐻'],
    ['Un león', '🦁'], ['Una rana', '🐸'], ['Un pulpo', '🐙'], ['Un cangrejo', '🦀'], ['Una mariposa', '🦋'],
    ['Una abeja', '🐝'], ['Un mosquito', '🦟'], ['Un delfín', '🐬'], ['Una tortuga', '🐢'], ['Un gorila', '🦍'],
    ['Un pato', '🦆'], ['Un búho', '🦉'], ['Un caracol', '🐌'], ['Una araña', '🕷️'], ['Un tiburón', '🦈'],
    ['Un flamenco', '🦩'], ['Un dinosaurio', '🦖'], ['Una ardilla', '🐿️'], ['Un ratón', '🐭'], ['Una foca', '🦭'],
    ['Un camello', '🐪'], ['Un gallo cantando por la mañana', '🐓'], ['Un toro bravo', '🐂'], ['Una oveja', '🐑'], ['Una ballena', '🐋'],
  ]),
  ...L('ofici', [
    ['Médico', '🩺'], ['Dentista', '🦷'], ['Bombero', '🚒'], ['Policía', '👮'], ['Cocinero', '👨‍🍳'],
    ['Peluquera', '💇'], ['Piloto de avión', '✈️'], ['Astronauta', '👨‍🚀'], ['Agricultor', '🚜'], ['Pescador', '🎣'],
    ['Camarero', '🍽️'], ['Maestro', '👩‍🏫'], ['Fotógrafo', '📸'], ['Pintor de brocha gorda', '🖌️'], ['Músico de orquesta', '🎻'],
    ['Director de orquesta', '🎼'], ['Mago', '🎩'], ['Payaso', '🤡'], ['Cartero', '📬'], ['Taxista', '🚕'],
    ['Albañil', '🧱'], ['Carpintero', '🪚'], ['Mecánico', '🔧'], ['Jardinero', '🌷'], ['Socorrista', '🛟'],
    ['Pastor de ovejas', '🐑'], ['Enfermera', '💉'], ['Veterinario', '🐾'], ['Torero', '🐂'], ['Cajera del súper', '🛒'],
    ['Pirata', '🏴‍☠️'], ['Cantante de ópera', '🎶'], ['Barrendero', '🗑️'], ['Panadera haciendo pan', '🥖'], ['Guardia de tráfico', '🚦'],
  ]),
  ...L('accio', [
    ['Lavarse los dientes', '🪥'], ['Bailar sevillanas', '💃'], ['Hacer una tarta', '🍰'], ['Ducharse', '🚿'], ['Atarse los cordones', '👟'],
    ['Hacer una tortilla de patatas', '🍳'], ['Cortar cebolla y llorar', '🧅'], ['Planchar la ropa', '👔'], ['Tender la ropa', '👕'], ['Barrer', '🧹'],
    ['Hacerse un selfie', '🤳'], ['Conducir un coche', '🚗'], ['Montar en bici', '🚲'], ['Montar a caballo', '🐎'], ['Hacer pompas de jabón', '🫧'],
    ['Subir una montaña', '⛰️'], ['Hacer un muñeco de nieve', '⛄'], ['Tirar bolas de nieve', '❄️'], ['Saltar a la comba', '🪢'], ['Soplar las velas', '🎂'],
    ['Inflar un globo', '🎈'], ['Comer espaguetis', '🍝'], ['Comer un helado que se derrite', '🍦'], ['Abrir un regalo', '🎁'], ['Dormir y roncar', '😴'],
    ['Despertarse tarde', '⏰'], ['Maquillarse', '💄'], ['Afeitarse', '🪒'], ['Tocar las palmas por bulerías', '👏'], ['Tocar la guitarra', '🎸'],
    ['Tocar el piano', '🎹'], ['Tocar la batería', '🥁'], ['Volar una cometa', '🪁'], ['Recoger aceitunas', '🫒'], ['Encender la chimenea', '🔥'],
    ['Cortar leña', '🪓'], ['Salir a correr', '🏃'], ['Hacer yoga', '🧘'], ['Pintar un cuadro', '🎨'], ['Hacer malabares', '🤹'],
    ['Untar pan con aceite', '🍞'], ['Beber en botijo', '🏺'], ['Ponerse un jersey que se ha quedado pequeño', '🧶'], ['Caer en un charco', '💦'], ['Hacer churros', '🥖'],
  ]),
  ...L('esport', [
    ['Fútbol', '⚽'], ['Baloncesto', '🏀'], ['Tenis', '🎾'], ['Natación', '🏊'], ['Boxeo', '🥊'],
    ['Golf', '⛳'], ['Surf', '🏄'], ['Snowboard', '🏂'], ['Hockey sobre hielo', '🏒'], ['Ciclismo', '🚴'],
    ['Esgrima', '🤺'], ['Halterofilia', '🏋️'], ['Salto de longitud', '🏃'], ['Tiro con arco', '🏹'], ['Bolos', '🎳'],
    ['Petanca', '🥎'], ['Ping-pong', '🏓'], ['Voleibol', '🏐'], ['Kárate', '🥋'], ['Gimnasia rítmica', '🎀'],
    ['Escalada', '🧗'], ['Remo', '🚣'], ['Waterpolo', '🤽'], ['Patinaje artístico', '⛸️'], ['Carreras de motos', '🏍️'],
    ['Pádel', '🎾'], ['Bádminton', '🏸'], ['Salto de trampolín', '🤸'], ['Lucha libre', '🤼'], ['Esquí', '⛷️'],
  ]),
  ...L('objecte', [
    ['Un paraguas', '☂️'], ['Unas tijeras', '✂️'], ['Un martillo', '🔨'], ['Un teléfono antiguo', '☎️'], ['Una aspiradora', '🧹'],
    ['Un secador de pelo', '💨'], ['Una lavadora', '🫧'], ['Un ascensor', '🛗'], ['Una cremallera', '🤐'], ['Un despertador', '⏰'],
    ['Un ventilador', '🌀'], ['Una escalera', '🪜'], ['Un taladro', '🪛'], ['Unas gafas', '👓'], ['Una mochila', '🎒'],
    ['Un libro', '📖'], ['Un extintor', '🧯'], ['Una taza de café caliente', '☕'], ['Una silla que baila', '🪑'], ['Un espejo', '🪞'],
    ['Una servilleta', '🧻'], ['Una bufanda', '🧣'], ['Un sombrero', '🎩'], ['Una pelota de playa', '🏖️'], ['Un tobogán', '🛝'],
    ['Una cámara de fotos', '📷'], ['Un patinete', '🛴'], ['Una tirita', '🩹'], ['Una zanahoria', '🥕'], ['Un abanico', '🪭'],
  ]),
  ...L('nadal', [
    ['Los Reyes Magos', '👑'], ['Tocar la zambomba', '🥁'], ['Montar el belén', '🐑'], ['El roscón de Reyes', '🥯'], ['Encontrar el haba del roscón', '🫘'],
    ['Turrón', '🍫'], ['Papá Noel', '🎅'], ['Un reno', '🦌'], ['Decorar el árbol de Navidad', '🎄'], ['Las doce campanadas', '🔔'],
    ['Comerse las uvas en Nochevieja', '🍇'], ['Brindar con champán', '🥂'], ['Pavo de Nochebuena', '🍗'], ['Comer polvorones', '🍪'], ['Cantar villancicos', '🎤'],
    ['Escribir la carta a los Reyes', '✉️'], ['La cabalgata de Reyes', '🐫'], ['Un ángel', '👼'], ['El buey y la mula', '🐂'], ['Un pastorcillo', '🧑‍🌾'],
    ['Envolver regalos', '🎁'], ['Comer mazapán', '🍬'], ['La lotería de Navidad', '🎟️'], ['Cantar el Gordo de la lotería', '💰'], ['Una estrella fugaz', '🌠'],
    ['Colgar el calcetín', '🧦'], ['Recibir carbón', '⚫'], ['El paje real', '🤴'], ['Pedir caramelos en la cabalgata', '🍬'], ['Un trineo', '🛷'],
  ]),
  ...L('famos', [
    ['Michael Jackson haciendo el moonwalk', '🕺'], ['La Macarena', '💃'], ['Paquito el chocolatero', '🎺'], ['YMCA', '🙆'], ['Gangnam Style', '🐎'],
    ['Elvis Presley', '🎸'], ['Charlie Chaplin', '🎩'], ['Freddie Mercury', '🎤'], ['Shakira moviendo las caderas', '💃'], ['Leo Messi celebrando un gol', '⚽'],
    ['Rafa Nadal mordiendo el trofeo', '🏆'], ['Usain Bolt', '⚡'], ['Rosalía', '💅'], ['Cristóbal Colón', '⛵'], ['Napoleón', '🎖️'],
    ['La Mona Lisa', '🖼️'], ['Los Beatles', '🎸'], ['Bob Esponja', '🧽'], ['Mickey Mouse', '🐭'], ['Los Teletubbies', '📺'],
    ['La Pantera Rosa', '🐆'], ['La canción del Cola Cao', '🥛'], ['El Rey dando el discurso de Navidad', '🤴'], ['Aserejé', '🎶'], ['El Pollito Pío', '🐥'],
  ]),
  ...L('familia', [
    ['La abuela María cocinando', '👵'], ['La abuela María haciendo unos andrajos', '🥘'], ['Coco pidiendo comida', '🐩'], ['Coco robando un calcetín', '🧦'], ['Pasear a Coco por el centro', '🐕'],
    ['Joan bañando a Coco', '🛁'], ['Pau contando un chiste', '🤣'], ['Carlos y Daniel jugando a la consola', '🎮'], ['Las primas haciéndose un selfie', '🤳'],
    ['Laura, Bárbara y Celia bailando sevillanas', '💃'], ['Valeria y María cantando en el coche', '🎤'], ['Tomar el aperitivo en una terraza', '🫒'], ['Ir a por cerveza a la nevera', '🍺'], ['Pasear por la plaza Vázquez de Molina', '🏛️'],
    ['Llegar a Úbeda y abrir el piso', '🔑'], ['Pedir unas tapas en el bar', '🍤'], ['Una partida de cartas en la sobremesa', '🃏'], ['Echarse la siesta en el sofá', '🛋️'], ['Recoger aceitunas en el olivar', '🫒'],
    ['Ir de compras a Jaén', '🛍️'], ['Ver una procesión de Semana Santa', '⛪'], ['Mojar pan en aceite de oliva', '🍞'], ['Buscar sitio para aparcar en el centro', '🚗'], ['Pasar calor en agosto', '🥵'],
    ['Comer pipas en el banco del paseo', '🌻'], ['Hacer una foto de familia y que alguien cierre los ojos', '😑'], ['Buscar el mando de la tele', '📺'], ['Hablar todos a la vez en la comida', '🗣️'], ['Cantar el Cumpleaños feliz', '🎂'],
  ]),
];

// frases fixes que diu el narrador (es graven)
export const SAY = [
  '¡Bienvenidos a la mímica! ¡Quien hace mímica no puede hablar ni hacer ruidos!',
  'Preparados…',
  '¡Silencio! ¡Empieza la mímica!',
  '¡Se acabó el tiempo!',
  '¡Increíble! ¡Qué máquina!',
  'No está… ¡pasamos al siguiente!',
  '¡Se acabó la mímica! ¡Vamos a ver quién ha ganado!',
];

export const roundsFor = (nTeams) => (nTeams <= 4 ? 3 : nTeams <= 8 ? 2 : 1);
