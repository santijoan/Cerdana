// Dibuixa i endevina: paraules de suggeriment i frases fixes del narrador
export const WORDS = [
  'un regal', 'una bicicleta', 'el tió', 'un gos amb barret', 'un ninot de neu', 'el pare Noel', 'un arbre de Nadal', 'un pessebre',
  'el caganer', 'un camell', 'els tres reis', 'una estrella', 'un torró', 'una neula', 'un gat dormint', 'una vaca a la neu',
  'una casa a la muntanya', 'una xemeneia', 'un mitjó penjat', 'una campana', 'un esquiador', 'un trineu', 'un ren', 'una bufanda',
  "l'àvia cuinant", "l'avi dormint al sofà", 'un sopar de família', 'una foto de família', 'un nen plorant', 'un ball', 'un pastís', 'una espelma',
  'un cavall', 'un porc', 'una gallina', 'un ànec', 'un elefant', 'una girafa', 'un peix', 'un pop', 'un cocodril', 'una papallona',
  'una aranya', 'un dinosaure', 'un drac', 'un unicorn', 'un robot', 'un fantasma', 'un pirata', 'una sirena', 'un astronauta',
  'un cotxe', 'un tren', 'un avió', 'un vaixell', 'un globus', 'un paraigua', 'unes ulleres', 'un mòbil', 'una tele', 'una guitarra',
  'un piano', 'una pilota', 'una sabata', 'un rellotge', 'una clau', 'una tassa de xocolata', 'una pizza', 'un plàtan', 'una poma',
  'un gelat', 'una hamburguesa', 'el sol amb ulleres', 'la lluna', 'un núvol plovent', 'un llamp', 'una muntanya nevada', 'un castell',
  'una princesa', 'un mag', 'un superheroi', 'un gos jugant a futbol', 'un gat a la lluna', 'una tortuga amb patins', 'un ós polar',
];

export const SAY = [
  'Escriviu una cosa perquè la dibuixin els altres!',
  'A dibuixar!',
  'Ara toca endevinar què és!',
  'Mirem què ha passat amb aquesta cadena!',
  'Ui, ui, ui…',
  'Increïble! Ha arribat sencera!',
  'Quin embolic més divertit!',
  'Ara voteu el dibuix més divertit!',
  'I el dibuix guanyador és…',
];

export const pick = (arr, n) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
// per comparar si una cadena ha arribat igual: sense articles, accents ni majúscules
export const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(un|una|uns|unes|el|la|els|les|l|en|na)\b/g, ' ').replace(/\s+/g, ' ').trim();
