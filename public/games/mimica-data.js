// Mímica: paraules i frases per fer mímica (en català) i frases fixes del narrador.
// Cada paraula: { t: text secret, cat: categoria, emoji }. La tele només ensenya la categoria, mai el text.

export const CATS = {
  peli: { name: 'Pel·lícules', emoji: '🎬' },
  animal: { name: 'Animals', emoji: '🐾' },
  ofici: { name: 'Oficis', emoji: '👷' },
  accio: { name: 'Accions', emoji: '🏃' },
  esport: { name: 'Esports', emoji: '⚽' },
  objecte: { name: 'Objectes', emoji: '🧸' },
  nadal: { name: 'Nadal', emoji: '🎄' },
  famos: { name: 'Famosos i cançons', emoji: '🎤' },
  familia: { name: 'La família a la Cerdanya', emoji: '🏡' },
};

const L = (cat, list) => list.map(([t, emoji]) => ({ t, cat, emoji }));

export const WORDS = [
  ...L('peli', [
    ['Titanic', '🚢'], ['El rei lleó', '🦁'], ['Harry Potter', '🧙'], ['Star Wars', '⚔️'], ['Frozen', '❄️'],
    ['Avatar', '🔵'], ['Jurassic Park', '🦖'], ['Spiderman', '🕷️'], ['Superman', '🦸'], ['Batman', '🦇'],
    ['Pinotxo', '🤥'], ['La Ventafocs', '👠'], ['La Blancaneu', '🍎'], ['La bella i la bèstia', '🌹'], ['Aladdin', '🧞'],
    ['Peter Pan', '🧚'], ['Mary Poppins', '☂️'], ['Toy Story', '🤠'], ['Buscant en Nemo', '🐠'], ['Shrek', '🧌'],
    ['El llibre de la selva', '🐻'], ['E.T.', '👽'], ['King Kong', '🦍'], ['Indiana Jones', '🤠'], ['Els Barrufets', '🍄'],
    ['Mamma Mia!', '💃'], ['Grease', '🕺'], ['Rocky', '🥊'], ['Tarzan', '🌴'], ['El senyor dels anells', '💍'],
    ['Pirates del Carib', '🏴‍☠️'], ['Mazinger Z', '🤖'], ['Ratatouille', '🐀'], ['Up', '🎈'], ['Els Increïbles', '🦸‍♂️'],
    ['Cars', '🏎️'], ['Dumbo', '🐘'], ['La sireneta', '🧜‍♀️'], ['Mulan', '🏯'], ['Sol a casa', '🏠'],
    ['Mr. Bean', '🧸'], ['Els Minions', '🍌'], ['Super Mario', '🍄'], ['Els caçafantasmes', '👻'], ['Matrix', '🕶️'],
  ]),
  ...L('animal', [
    ['Un elefant', '🐘'], ['Una girafa', '🦒'], ['Un mico', '🐒'], ['Un cangur', '🦘'], ['Un pingüí', '🐧'],
    ['Una gallina', '🐔'], ['Una serp', '🐍'], ['Un cocodril', '🐊'], ['Un conill', '🐇'], ['Un gat', '🐈'],
    ['Un gos que mou la cua', '🐕'], ['Un cavall', '🐎'], ['Una vaca', '🐄'], ['Un porc', '🐖'], ['Un ós', '🐻'],
    ['Un lleó', '🦁'], ['Una granota', '🐸'], ['Un pop', '🐙'], ['Un cranc', '🦀'], ['Una papallona', '🦋'],
    ['Una abella', '🐝'], ['Un mosquit', '🦟'], ['Un dofí', '🐬'], ['Una tortuga', '🐢'], ['Un goril·la', '🦍'],
    ['Un ànec', '🦆'], ['Un mussol', '🦉'], ['Un cargol', '🐌'], ['Una aranya', '🕷️'], ['Un tauró', '🦈'],
    ['Un flamenc', '🦩'], ['Un dinosaure', '🦖'], ['Un esquirol', '🐿️'], ['Un ratolí', '🐭'], ['Una foca', '🦭'],
    ['Un camell', '🐪'], ['Un gall cantant al matí', '🐓'], ['Un isard de la Cerdanya', '🐐'], ['Una ovella', '🐑'], ['Una balena', '🐋'],
  ]),
  ...L('ofici', [
    ['Metge', '🩺'], ['Dentista', '🦷'], ['Bomber', '🚒'], ['Policia', '👮'], ['Cuiner', '👨‍🍳'],
    ['Perruquera', '💇'], ['Pilot d\'avió', '✈️'], ['Astronauta', '👨‍🚀'], ['Pagès', '🚜'], ['Pescador', '🎣'],
    ['Cambrer', '🍽️'], ['Mestre', '👩‍🏫'], ['Fotògraf', '📸'], ['Pintor de parets', '🖌️'], ['Músic d\'orquestra', '🎻'],
    ['Director d\'orquestra', '🎼'], ['Mag', '🎩'], ['Pallasso', '🤡'], ['Carter', '📬'], ['Taxista', '🚕'],
    ['Paleta', '🧱'], ['Fuster', '🪚'], ['Mecànic', '🔧'], ['Jardiner', '🌷'], ['Socorrista', '🛟'],
    ['Pastor d\'ovelles', '🐑'], ['Infermera', '💉'], ['Veterinari', '🐾'], ['Monitor d\'esquí', '⛷️'], ['Caixera del súper', '🛒'],
    ['Pirata', '🏴‍☠️'], ['Cantant d\'òpera', '🎶'], ['Escombriaire', '🗑️'], ['Fornera fent pa', '🥖'], ['Guàrdia de trànsit', '🚦'],
  ]),
  ...L('accio', [
    ['Rentar-se les dents', '🪥'], ['Fer castells', '🏰'], ['Fer un pastís', '🍰'], ['Dutxar-se', '🚿'], ['Cordar-se les sabates', '👟'],
    ['Fer una truita', '🍳'], ['Tallar ceba i plorar', '🧅'], ['Planxar la roba', '👔'], ['Estendre la roba', '👕'], ['Escombrar', '🧹'],
    ['Fer un selfie', '🤳'], ['Conduir un cotxe', '🚗'], ['Anar en bicicleta', '🚲'], ['Muntar a cavall', '🐎'], ['Fer bombolles de sabó', '🫧'],
    ['Pujar una muntanya', '⛰️'], ['Fer un ninot de neu', '⛄'], ['Llançar boles de neu', '❄️'], ['Saltar a corda', '🪢'], ['Bufar les espelmes', '🎂'],
    ['Inflar un globus', '🎈'], ['Menjar espaguetis', '🍝'], ['Menjar un gelat que es desfà', '🍦'], ['Obrir un regal', '🎁'], ['Dormir i roncar', '😴'],
    ['Despertar-se tard', '⏰'], ['Maquillar-se', '💄'], ['Afaitar-se', '🪒'], ['Ballar sardanes', '💃'], ['Tocar la guitarra', '🎸'],
    ['Tocar el piano', '🎹'], ['Tocar la bateria', '🥁'], ['Fer volar un estel', '🪁'], ['Fer pipí al bosc', '🌲'], ['Encendre la llar de foc', '🔥'],
    ['Tallar llenya', '🪓'], ['Fer jogging', '🏃'], ['Fer ioga', '🧘'], ['Pintar un quadre', '🎨'], ['Fer malabars', '🤹'],
    ['Fer pa amb tomàquet', '🍅'], ['Beure en porró', '🍷'], ['Posar-se un jersei que va petit', '🧶'], ['Caure en una bassa', '💦'], ['Collir bolets', '🍄'],
  ]),
  ...L('esport', [
    ['Futbol', '⚽'], ['Bàsquet', '🏀'], ['Tennis', '🎾'], ['Natació', '🏊'], ['Boxa', '🥊'],
    ['Golf', '⛳'], ['Surf', '🏄'], ['Snowboard', '🏂'], ['Hoquei sobre gel', '🏒'], ['Ciclisme', '🚴'],
    ['Esgrima', '🤺'], ['Halterofília', '🏋️'], ['Salt de llargada', '🏃'], ['Tir amb arc', '🏹'], ['Bitlles', '🎳'],
    ['Petanca', '🥎'], ['Ping-pong', '🏓'], ['Voleibol', '🏐'], ['Karate', '🥋'], ['Gimnàstica rítmica', '🎀'],
    ['Escalada', '🧗'], ['Rem', '🚣'], ['Waterpolo', '🤽'], ['Patinatge artístic', '⛸️'], ['Curses de motos', '🏍️'],
    ['Pàdel', '🎾'], ['Bàdminton', '🏸'], ['Salt de trampolí', '🤸'], ['Lluita lliure', '🤼'], ['Raquetes de neu', '🥾'],
  ]),
  ...L('objecte', [
    ['Un paraigua', '☂️'], ['Unes tisores', '✂️'], ['Un martell', '🔨'], ['Un telèfon antic', '☎️'], ['Una aspiradora', '🧹'],
    ['Un assecador de cabells', '💨'], ['Una rentadora', '🫧'], ['Un ascensor', '🛗'], ['Una cremallera', '🤐'], ['Un rellotge despertador', '⏰'],
    ['Un ventilador', '🌀'], ['Una escala', '🪜'], ['Un trepant', '🪛'], ['Unes ulleres', '👓'], ['Una motxilla', '🎒'],
    ['Un llibre', '📖'], ['Un extintor', '🧯'], ['Una tassa de cafè calent', '☕'], ['Una cadira que balla', '🪑'], ['Un mirall', '🪞'],
    ['Un tovalló', '🧻'], ['Una bufanda', '🧣'], ['Un barret', '🎩'], ['Una pilota de platja', '🏖️'], ['Un tobogan', '🛝'],
    ['Una màquina de fotos', '📷'], ['Un patinet', '🛴'], ['Una tirita', '🩹'], ['Una pastanaga', '🥕'], ['Un plàtan', '🍌'],
  ]),
  ...L('nadal', [
    ['El tió', '🪵'], ['Fer cagar el tió', '🎶'], ['El caganer', '💩'], ['Els Reis d\'Orient', '👑'], ['Fer el pessebre', '🐑'],
    ['Torrons', '🍫'], ['El Pare Noel', '🎅'], ['Un ren', '🦌'], ['Guarnir l\'arbre de Nadal', '🎄'], ['Les dotze campanades', '🔔'],
    ['Menjar el raïm de Cap d\'Any', '🍇'], ['Brindar amb cava', '🥂'], ['Escudella i carn d\'olla', '🍲'], ['Els canelons de Sant Esteve', '🍝'], ['Cantar nadales', '🎤'],
    ['Escriure la carta als Reis', '✉️'], ['La cavalcada de Reis', '🐫'], ['Un àngel', '👼'], ['El bou i la mula', '🐂'], ['Un pastoret', '🧑‍🌾'],
    ['Embolicar regals', '🎁'], ['Menjar neules', '🧇'], ['El tortell de Reis', '🥯'], ['Trobar la fava del tortell', '🫘'], ['Una estrella fugaç', '🌠'],
    ['Penjar el mitjó', '🧦'], ['Rebre carbó', '⚫'], ['El patge reial', '🤴'], ['Els Pastorets', '😈'], ['Un trineu', '🛷'],
  ]),
  ...L('famos', [
    ['Michael Jackson fent el moonwalk', '🕺'], ['La Macarena', '💃'], ['Paquito el chocolatero', '🎺'], ['YMCA', '🙆'], ['Gangnam Style', '🐎'],
    ['Elvis Presley', '🎸'], ['Charlie Chaplin', '🎩'], ['Freddie Mercury', '🎤'], ['Shakira movent els malucs', '💃'], ['Leo Messi celebrant un gol', '⚽'],
    ['Rafa Nadal mossegant el trofeu', '🏆'], ['Usain Bolt', '⚡'], ['La Rosalía', '💅'], ['Cristòfor Colom', '⛵'], ['Napoleó', '🎖️'],
    ['La Mona Lisa', '🖼️'], ['Els Beatles', '🎸'], ['Bob Esponja', '🧽'], ['Mickey Mouse', '🐭'], ['Els Teletubbies', '📺'],
    ['La Pantera Rosa', '🐆'], ['La cançó del Cola Cao', '🥛'], ['El Rei fent el discurs de Nadal', '🤴'], ['Aserejé', '🎶'], ['El Pollito Pío', '🐥'],
  ]),
  ...L('familia', [
    ['La iaia Rosita cuinant', '👵'], ['La iaia Rosita fent la paella', '🥘'], ['En Bernat arreglant una cosa', '🪛'], ['Anar al jacuzzi', '🛁'], ['Anar a La Trapa', '🍽️'],
    ['Passejar els gossos', '🐕'], ['L\'Ori de dentista', '🦷'], ['En David arreglant l\'ordinador', '💻'], ['La Mariona fent comptes', '🧮'], ['En Joan pujant a la moto', '🏍️'],
    ['La Rita demanant menjar', '🐶'], ['La Martina fent fotos', '📸'], ['La Cristina posant ordre a la casa', '🧹'], ['Fer el vermut a la terrassa', '🫒'], ['Anar a buscar cervesa a la nevera', '🍺'],
    ['Arribar a la Cerdanya i obrir la casa', '🔑'], ['Sortir del jacuzzi amb fred', '🥶'], ['Una partida de cartes a la sobretaula', '🃏'], ['Fer la migdiada al sofà', '🛋️'], ['Anar a esquiar a La Molina', '⛷️'],
    ['Anar a Puigcerdà a comprar', '🛍️'], ['Passejar per l\'estany de Puigcerdà', '🦆'], ['Treure la neu del cotxe', '🚗'], ['Posar les cadenes al cotxe', '⛓️'], ['El cotxe que no arrenca de fred', '🥶'],
    ['Pelar castanyes calentes', '🌰'], ['Fer una foto de família i que algú tanqui els ulls', '😑'], ['Buscar el comandament de la tele', '📺'], ['La Rita robant un mitjó', '🧦'], ['Cantar el Cumpleaños feliz', '🎂'],
  ]),
];

// frases fixes que diu el narrador (es graven)
export const SAY = [
  'Benvinguts a la mímica! Qui fa mímica no pot parlar ni fer sorolls!',
  'Preparats…',
  'Silenci! Comença la mímica!',
  "S'ha acabat el temps!",
  'Increïble! Quina màquina!',
  'No hi és… passem al següent!',
  "S'ha acabat la mímica! Mirem qui ha guanyat!",
];

export const roundsFor = (nTeams) => (nTeams <= 4 ? 3 : nTeams <= 8 ? 2 : 1);
