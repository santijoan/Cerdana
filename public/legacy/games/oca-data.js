export const OCA_END = 63;
export const OQUES = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];
export const WELL = 31;
export const WELL_MAX = 3;
export const SPECIAL = {
  6: { emoji: "🌉", name: "Puente", to: 12, again: true, say: "¡De puente a puente y tiro porque me lleva la corriente!" },
  12: { emoji: "🌉", name: "Puente", to: 6, again: true, say: "¡De puente a puente y tiro porque me lleva la corriente!" },
  19: { emoji: "🏨", name: "Posada", skip: 1, say: "¡A la posada! Un turno sin tirar." },
  26: { emoji: "🎲", name: "Dados", to: 53, again: true, say: "¡De dado a dado y tiro porque me ha tocado!" },
  53: { emoji: "🎲", name: "Dados", to: 26, again: true, say: "¡De dado a dado y tiro porque me ha tocado!" },
  31: { emoji: "🕳️", name: "Pozo", skip: WELL_MAX, well: true, say: "¡Al pozo! No sales hasta que otro te rescate." },
  42: { emoji: "🌀", name: "Laberinto", to: 30, say: "¡El laberinto! Vuelves a la casilla 30." },
  52: { emoji: "🔒", name: "Cárcel", skip: 2, say: "¡A la cárcel! Dos turnos sin tirar." },
  58: { emoji: "💀", name: "Calavera", to: 1, say: "¡La calavera! Vuelves a la casilla 1." }
};
export const OCA = { emoji: "🦢", name: "Oca", say: "¡De oca a oca y tiro porque me toca!" };
export const SAY_RESCUE = "¡Rescatado del pozo!";
export const SAY_WIN = "¡Ha llegado al jardín de la oca!";
export function cellInfo(n) {
  if (n === 0) return { emoji: "🚩", name: "Salida" };
  if (n === OCA_END) return { emoji: "🏆", name: "Jardín de la oca" };
  if (OQUES.includes(n)) return OCA;
  return SPECIAL[n] || null;
}
export function ocaMove(from, d) {
  var _a;
  const steps = [];
  let p = from, dir = 1;
  for (let i = 0; i < d; i++) {
    if (p === OCA_END) dir = -1;
    p += dir;
    steps.push(p);
  }
  const back = from + d > OCA_END;
  const events = [];
  if (back) events.push({ kind: "back", text: `Se ha pasado y rebota hasta la ${p}` });
  let again = false, skip = 0, well = false;
  const jumps = [];
  if (OQUES.includes(p)) {
    const next = (_a = OQUES.find((o) => o > p)) != null ? _a : OCA_END;
    events.push({ kind: "oca", text: OCA.say });
    jumps.push(next);
    p = next;
    again = p !== OCA_END;
  } else if (SPECIAL[p]) {
    const sp = SPECIAL[p];
    events.push({ kind: sp.name.toLowerCase(), text: sp.say });
    if (sp.to !== void 0) {
      jumps.push(sp.to);
      p = sp.to;
    }
    if (sp.again) again = true;
    if (sp.skip) skip = sp.skip;
    if (sp.well) well = true;
  }
  const win = p === OCA_END;
  if (win) {
    again = false;
    events.push({ kind: "win", text: SAY_WIN });
  }
  return { steps, jumps, end: p, events, again, skip, well, win };
}
export const SAY = [.../* @__PURE__ */ new Set([
  OCA.say,
  ...Object.values(SPECIAL).map((x) => x.say),
  SAY_WIN,
  SAY_RESCUE,
  "¡Bienvenidos al juego de la oca! Tirad el dado desde el móvil y llegad los primeros al jardín de la oca.",
  "Hay que llegar justo a la casilla 63. Si te pasas, rebotas hacia atrás."
])];
