// Joc de l'oca: 63 caselles (la 0 és la sortida). Compartit per la tele, el mòbil i el servidor.
export const OCA_END = 63;
export const OQUES = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];
// Caselles especials: to = on vas a parar · again = tornes a tirar · skip = torns sense tirar
export const SPECIAL = {
  6: { emoji: '🌉', name: 'Pont', to: 12, again: true, say: "De pont a pont i tiro perquè em porta el corrent!" },
  12: { emoji: '🌉', name: 'Pont', to: 6, again: true, say: "De pont a pont i tiro perquè em porta el corrent!" },
  19: { emoji: '🏨', name: 'Posada', skip: 1, say: 'A la posada! Un torn sense tirar.' },
  26: { emoji: '🎲', name: 'Daus', to: 53, again: true, say: 'De dau a dau i tiro perquè em toca!' },
  53: { emoji: '🎲', name: 'Daus', to: 26, again: true, say: 'De dau a dau i tiro perquè em toca!' },
  31: { emoji: '🕳️', name: 'Pou', skip: 2, say: 'Al pou! Dos torns sense tirar.' },
  42: { emoji: '🌀', name: 'Laberint', to: 30, say: 'El laberint! Tornes a la casella 30.' },
  52: { emoji: '⛓️', name: 'Presó', skip: 3, say: 'A la presó! Tres torns sense tirar.' },
  58: { emoji: '💀', name: 'Calavera', to: 0, say: 'La calavera! Tornes a començar.' },
};
export const OCA = { emoji: '🪿', name: 'Oca', say: "D'oca a oca i tiro perquè em toca!" };
export function cellInfo(n) {
  if (n === 0) return { emoji: '🏁', name: 'Sortida' };
  if (n === OCA_END) return { emoji: '🏆', name: 'Jardí de l\'oca' };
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
  if (back) events.push({ kind: 'back', text: `Se n'ha passat i rebota fins a la ${p}` });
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
  if (win) { again = false; events.push({ kind: 'win', text: "Ha arribat al jardí de l'oca!" }); }
  return { steps, jumps, end: p, events, again, skip, win };
}

// Frases fixes del narrador (es graven amb tools/voice.py)
export const SAY = [...new Set([OCA.say, ...Object.values(SPECIAL).map((x) => x.say), "Ha arribat al jardí de l'oca!"])];
