export const RING = 68;
export const GOAL = 71;
export const CORR0 = 64;
export const COLS = [
  { name: "amarillo", pl: "amarillas", hex: "#f2c12e", dark: "#b8860b" },
  { name: "azul", pl: "azules", hex: "#1c7ed6", dark: "#0b4f8a" },
  { name: "rojo", pl: "rojas", hex: "#e03131", dark: "#8f1515" },
  { name: "verde", pl: "verdes", hex: "#2f9e44", dark: "#1b5e28" }
];
export const EXIT = [5, 22, 39, 56];
export const ENTRY = [68, 17, 34, 51];
export const SAFE = /* @__PURE__ */ new Set([5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68]);
export const SAY = [
  "¡Comida! A casa, y veinte casillas de premio.",
  "¡Una ficha llega a la meta! Diez casillas de premio.",
  "¡Tres seises! La ficha vuelve a casa.",
  "¡Tenemos ganador del parchís! ¡Todas las fichas en la meta!"
];
export const ringSq = (c, p) => (EXIT[c] - 1 + p) % RING + 1;
export function cellOf(c, p) {
  if (p < 0) return "h" + c;
  if (p < CORR0) return "r" + ringSq(c, p);
  if (p < GOAL) return "c" + c + "_" + (p - CORR0);
  return "m" + c;
}
export function placeName(c, p) {
  if (p < 0) return "casa";
  if (p < CORR0) return "casilla " + ringSq(c, p);
  if (p < GOAL) return "pasillo " + (p - CORR0 + 1);
  return "🏁 meta";
}
export function assignColors(teams) {
  const used = /* @__PURE__ */ new Set(), out = {};
  const byHex = Object.fromEntries(COLS.map((c, i) => [c.hex.toLowerCase(), i]));
  for (const t of teams) {
    const c = byHex[(t.color || "").toLowerCase()];
    if (c !== void 0 && !used.has(c)) {
      out[t.id] = c;
      used.add(c);
    }
  }
  for (const t of teams) if (out[t.id] === void 0) {
    const c = [0, 2, 1, 3].find((x) => !used.has(x));
    out[t.id] = c;
    used.add(c);
  }
  return out;
}
export function occupancy(col, pcs) {
  const occ = {};
  for (const tid of Object.keys(pcs)) pcs[tid].forEach((p, i) => {
    var _a;
    if (p >= 0 && p < GOAL) (occ[_a = cellOf(col[tid], p)] || (occ[_a] = [])).push({ team: tid, i });
  });
  return occ;
}
const isBarrier = (here) => here && here.length >= 2 && here[0].team === here[1].team;
export function moveOptions(col, pcs, tid, n, roll = null) {
  const c = col[tid], P = pcs[tid], occ = occupancy(col, pcs);
  const out = [];
  if (roll === 5 && P.includes(-1)) {
    const cell = "r" + EXIT[c], here = occ[cell] || [];
    let cap = null, can = true;
    if (here.length >= 2) {
      const foe = here.filter((x) => x.team !== tid);
      if (foe.length) cap = foe[foe.length - 1];
      else can = false;
    }
    if (can) return [{ i: P.indexOf(-1), from: -1, to: 0, path: [cell], cap: cap ? { ...cap, cell } : null, goal: false, exit: true }];
  }
  const seen = /* @__PURE__ */ new Set();
  P.forEach((p, i) => {
    if (p < 0 || p >= GOAL || seen.has(p)) return;
    const q = p + n;
    if (q > GOAL) return;
    const path = [];
    let cap = null;
    for (let k = p + 1; k <= q; k++) {
      const cell = cellOf(c, k);
      path.push(cell);
      if (k === GOAL) break;
      const here = (occ[cell] || []).filter((x) => !(x.team === tid && x.i === i));
      if (k < q) {
        if (isBarrier(here)) return;
        continue;
      }
      if (here.length >= 2) return;
      if (here.length === 1 && here[0].team !== tid) {
        const sq = k < CORR0 ? ringSq(c, k) : null;
        if (sq !== null && !SAFE.has(sq)) cap = { ...here[0], cell };
      }
    }
    seen.add(p);
    out.push({ i, from: p, to: q, path, cap, goal: q === GOAL, exit: false });
  });
  return out;
}
export function bestOption(opts) {
  const score = (o) => (o.exit ? 1e6 : 0) + (o.cap ? 1e5 : 0) + (o.goal ? 1e4 : 0) + o.from;
  return opts.reduce((b, o) => score(o) > score(b) ? o : b, opts[0]);
}
