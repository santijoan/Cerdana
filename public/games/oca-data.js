// Joc de l'oca: 63 caselles (la 0 és la sortida). Compartit per la tele, el mòbil i el servidor.
export const OCA_END = 63;
export const OQUES = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];
// Caselles especials: to = on vas a parar · again = tornes a tirar · skip = torns sense tirar
export const SPECIAL = {
  6: { emoji: '🌉', name: 'Puente', to: 12, again: true, say: '¡De puente a puente y tiro porque me lleva la corriente!' },
  12: { emoji: '🌉', name: 'Puente', to: 6, again: true, say: '¡De puente a puente y tiro porque me lleva la corriente!' },
  19: { emoji: '🏨', name: 'Posada', skip: 1, say: '¡A la posada! Un turno sin tirar.' },
  26: { emoji: '🎲', name: 'Dados', to: 53, again: true, say: '¡De dado a dado y tiro porque me ha tocado!' },
  53: { emoji: '🎲', name: 'Dados', to: 26, again: true, say: '¡De dado a dado y tiro porque me ha tocado!' },
  31: { emoji: '🕳️', name: 'Pozo', skip: 2, say: '¡Al pozo! Dos turnos sin tirar.' },
  42: { emoji: '🌀', name: 'Laberinto', to: 30, say: '¡El laberinto! Vuelves a la casilla 30.' },
  52: { emoji: '⛓️', name: 'Cárcel', skip: 3, say: '¡A la cárcel! Tres turnos sin tirar.' },
  58: { emoji: '💀', name: 'Calavera', to: 0, say: '¡La calavera! Vuelves a empezar.' },
};
export const OCA = { emoji: '🪿', name: 'Oca', say: '¡De oca a oca y tiro porque me toca!' };
export function cellInfo(n) {
  if (n === 0) return { emoji: '🏁', name: 'Salida' };
  if (n === OCA_END) return { emoji: '🏆', name: 'Jardín de la oca' };
  if (OQUES.includes(n)) return OCA;
  return SPECIAL[n] || null;
}

// Mou una fitxa des de `from` amb el dau `d`. Retorna el camí casella a casella i els efectes.
// steps: caselles per on passa (per animar) · end: casella final · events: textos · again / skip / win
export function ocaMove(from, d) {
  // camina casella a casella; si arriba a la 63 abans d'acabar, rebota cap enrere
  const steps = [];
  let p = from, dir = 1;
  for (let i = 0; i < d; i++) { if (p === OCA_END) dir = -1; p += dir; steps.push(p); }
  const back = from + d > OCA_END;
  const events = [];
  if (back) events.push({ kind: 'back', text: `Se ha pasado y rebota hasta la ${p}` });
  let again = false, skip = 0, jumps = [];
  if (OQUES.includes(p)) {
    const next = OQUES.find((o) => o > p) ?? OCA_END;
    events.push({ kind: 'oca', text: OCA.say });
    jumps.push(next); p = next; again = p !== OCA_END;
  } else if (SPECIAL[p]) {
    const sp = SPECIAL[p];
    events.push({ kind: sp.name.toLowerCase(), text: sp.say });
    if (sp.to !== undefined) { jumps.push(sp.to); p = sp.to; }
    if (sp.again) again = true;
    if (sp.skip) skip = sp.skip;
  }
  const win = p === OCA_END;
  if (win) { again = false; events.push({ kind: 'win', text: '¡Ha llegado al jardín de la oca!' }); }
  return { steps, jumps, end: p, events, again, skip, win };
}

// Frases fixes del narrador (es graven amb tools/voice.py)
export const SAY = [...new Set([OCA.say, ...Object.values(SPECIAL).map((x) => x.say), '¡Ha llegado al jardín de la oca!'])];
