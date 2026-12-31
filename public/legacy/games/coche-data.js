export const INTRO_MS = 35e3;
export const READY_MS = 15e3;
export const COUNT_MS = 3500;
export const RESULT_MS = 9e3;
export const turnMs = (nTeams) => nTeams <= 2 ? 18e4 : nTeams <= 4 ? 15e4 : 12e4;
export const turnsEach = (nTeams) => nTeams <= 2 ? 2 : 1;
export const CAR_COLORS = ["#d7263d", "#1b6ec2", "#f4c430", "#2f9e44", "#7a3cff", "#ff7a00", "#0fb5ae", "#e64980", "#f1f3f5", "#3b3b46", "#a5734a", "#82c91e"];
export const CAR_NAMES = ["rojo", "azul", "amarillo", "verde", "morado", "naranja", "turquesa", "rosa", "blanco", "negro", "marrón", "lima"];
export const PTS = { mission: 100, perSecLeft: 2, olive: 10, drift: 1, crash: -15, coco: 150 };
export const MISSION_KINDS = ["taxi", "taxi", "recado", "coco", "taxi", "carrera"];
export const SAY = [
  "¡Bienvenidos a Úbeda al volante! Vais a conducir por las calles de verdad de Úbeda.",
  "Con el móvil: a la derecha, acelerar y frenar. A la izquierda, el volante.",
  "Con el botón de la puerta te bajas del coche y vas a pie. ¡Hay sitios donde el coche no cabe!",
  "Haced misiones: llevad a la familia a su destino, haced recados y coged aceitunas por el camino.",
  "Juega uno cada vez. Los demás, a esperar vuestro turno… ¡y a animar!",
  "Por parejas, conducís los dos a la vez y sumáis los puntos.",
  "Tres, dos, uno… ¡en marcha!",
  "¡Misión cumplida!",
  "¡Se acabó el tiempo!",
  "¡Cuidado con el coche!",
  "¡Coco se ha escapado! ¡Encontradlo antes de que se pierda por Úbeda!",
  "¡Has atrapado a Coco!",
  "¡Último turno!",
  "¡Se acabó el paseo por Úbeda! ¡Vamos a ver quién ha ganado!",
  "¡Qué derrape!",
  "Nueva misión.",
  "¡Quedan treinta segundos!",
  "Ahora le toca a otro piloto. Pasad el móvil… ¡o coged el vuestro!"
];
