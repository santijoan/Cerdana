// Dibuja y adivina: palabras de sugerencia y frases fijas del narrador
export const WORDS = [
  'un regalo', 'una bicicleta', 'un turrón', 'un perro con sombrero', 'un muñeco de nieve', 'Papá Noel', 'un árbol de Navidad', 'un belén',
  'una zambomba', 'un camello', 'los Reyes Magos', 'una estrella', 'un roscón de Reyes', 'un polvorón', 'un gato durmiendo', 'un caniche marrón',
  'un olivo', 'una aceituna', 'un calcetín colgado', 'una campana', 'un esquiador', 'un trineo', 'un reno', 'una bufanda',
  'la abuela cocinando', 'el abuelo dormido en el sofá', 'una cena familiar', 'una foto de familia', 'un niño llorando', 'una bailaora de flamenco', 'una tarta', 'una vela',
  'un caballo', 'un cerdo', 'una gallina', 'un pato', 'un elefante', 'una jirafa', 'un pez', 'un pulpo', 'un cocodrilo', 'una mariposa',
  'una araña', 'un dinosaurio', 'un dragón', 'un unicornio', 'un robot', 'un fantasma', 'un pirata', 'una sirena', 'un astronauta',
  'un coche', 'un tren', 'un avión', 'un barco', 'un globo', 'un paraguas', 'unas gafas', 'un móvil', 'una tele', 'una guitarra',
  'un piano', 'una pelota', 'un zapato', 'un reloj', 'una llave', 'una taza de chocolate con churros', 'una pizza', 'un plátano', 'una manzana',
  'un helado', 'una hamburguesa', 'el sol con gafas', 'la luna', 'una nube lloviendo', 'un rayo', 'una paella', 'un castillo',
  'una princesa', 'un mago', 'un superhéroe', 'un perro jugando al fútbol', 'un gato en la luna', 'una tortuga en patines', 'un oso polar',
  'un torero', 'un abanico', 'una plaza de pueblo', 'un nazareno de Semana Santa', 'una caseta de feria', 'unas torrijas', 'una botella de aceite de oliva', 'un sombrero cordobés',
];

export const SAY = [
  '¡Escribid algo para que lo dibujen los demás!',
  '¡A dibujar!',
  '¡Ahora toca adivinar qué es!',
  '¡Vamos a ver qué ha pasado con esta cadena!',
  'Uy, uy, uy…',
  '¡Increíble! ¡Ha llegado entera!',
  '¡Qué lío más divertido!',
  '¡Ahora votad el dibujo más divertido!',
  'Y el dibujo ganador es…',
];

export const pick = (arr, n) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
// per comparar si una cadena ha arribat igual: sense articles, accents ni majúscules
export const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(un|una|uns|unes|unos|unas|el|la|els|les|los|las|lo|l|en|na)\b/g, ' ').replace(/\s+/g, ' ').trim();
