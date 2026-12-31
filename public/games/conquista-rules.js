// Reinos de Olivaria: motor de regles PUR i determinista (servidor, simulació i previsions del mòbil).
// G = st.party. Costats: 't0'…'t2' (equips humans), 'ai' (la Horda), 'n' (aldeans neutrals).
// L'atzar ve de rnd(G): un hash de (G.seed, ++G.rngN) → mateixa llavor i mateixes ordres = mateixa partida.
import { U, REGIONS, R, TERR, FACTIONS, UNITS, CM, DICE, BUILD, ECO, EVENTS, DIFF, ROUNDS, RIVER_REGIONS, sum5, fits } from './conquista-data.js';

export const IDS = REGIONS.map((r) => r.id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const Z = () => [0, 0, 0, 0, 0];

// ---------- atzar ----------
export function rndAt(seed, n) {
  let t = (seed + Math.imul(n, 0x6d2b79f5)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rnd = (G) => rndAt(G.seed, (G.rngN = (G.rngN || 0) + 1));
export function shuffleR(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- consultes ----------
export const humans = (G) => G.teams.map((t) => t.id);
export const facOf = (G, side) => (side === 'ai' ? 'ceniza' : side === 'n' ? null : G.fac[side]);
export const regionsOf = (G, side) => IDS.filter((r) => G.own[r] === side);
export const isHuman = (G, side) => !!G.fac[side];
export const allied = (G, a, b) => a === b || (G.cfg.mode === 'alianza' && isHuman(G, a) && isHuman(G, b));
export const capOf = (G, side) => (side === 'ai' ? 'ceniza' : G.fac[side]);
export const armyCap = (G, side) => (side === 'ai' ? Math.round((AI.cap0 + 3 * regionsOf(G, side).length) * aiScale(G)) : 12 + 3 * regionsOf(G, side).length);
// mida de la Horda segons dificultat i nombre de reinos
export const aiScale = (G) => DIFF[G.cfg.diff].cap * (G.cfg.mode === 'alianza' ? AI.sA[G.teams.length] || 1 : AI.sR0 + AI.sR * G.teams.length);
export const armyUsed = (G, side) => regionsOf(G, side).reduce((s, r) => s + sum5(G.army[r]), 0);
const lvl = (G, r, b) => (G.bld[r] && G.bld[r][b]) || 0;
export const bldCount = (G, r) => Object.values(G.bld[r] || {}).reduce((s, v) => s + (v ? 1 : 0), 0);
export const slotsOf = (r) => (R[r].cap ? 5 : 3);
const usedSlots = (G, r) => Object.keys(G.bld[r] || {}).filter((b) => G.bld[r][b] && b !== 'muralla' && b !== 'torre' && b !== 'maravilla').length; // muralles, torres i la maravilla no ocupen solar
export const wallMax = (fac) => FACTIONS[fac]?.wallMax || 3;

export function atkOf(fac, u, ev) {
  let a = FACTIONS[fac]?.atk?.[u] ?? UNITS[u].atk;
  if (u === 'i' && ev === 'herreros') a += 1;
  return a;
}
export const hpOf = (fac, u) => FACTIONS[fac]?.hp?.[u] ?? UNITS[u].hp;

// cost d'un edifici al nivell següent per a un equip (amb descomptes i esdeveniment)
export function buildCost(G, side, r, b) {
  const B = BUILD[b], L = lvl(G, r, b), fac = facOf(G, side);
  if (!B || L >= B.cost.length) return null;
  let c = B.cost[L].slice();
  if (b === 'muralla') {
    if (FACTIONS[fac]?.wallDisc) c[1] = Math.max(0, c[1] - FACTIONS[fac].wallDisc);
    if (G.event?.id === 'canteros') c = c.map((v) => Math.ceil(v / 2));
  }
  return c;
}
// per què no es pot construir (o null si sí)
export function buildWhyNot(G, side, r, b) {
  const B = BUILD[b], fac = facOf(G, side), L = lvl(G, r, b);
  if (G.own[r] !== side) return 'No es vuestra';
  if (!B) return 'No existe';
  if (B.only && !B.only.includes(R[r].terr)) return 'Solo en colina o montaña';
  if (B.cap && r !== capOf(G, side)) return 'Solo en vuestra capital';
  if (b === 'maravilla' && IDS.some((x) => G.own[x] === side && lvl(G, x, 'maravilla'))) return 'Ya tenéis maravilla';
  if (b === 'muralla' && L >= wallMax(fac)) return 'Nivel máximo';
  if (b === 'torre' && L >= 2) return 'Nivel máximo';
  if (b !== 'muralla' && b !== 'torre' && L) return 'Ya está construido';
  if (b !== 'muralla' && b !== 'torre' && b !== 'maravilla' && usedSlots(G, r) >= slotsOf(r)) return 'No queda sitio';
  return null;
}
export function unitCost(G, side, u) {
  let c = (FACTIONS[facOf(G, side)]?.cost?.[u] || UNITS[u].cost).slice();
  if (u === 'j' && G.event?.id === 'feria') c = c.map((v) => Math.ceil(v / 2));
  return c;
}
export const canRecruit = (G, side, r, u) => G.own[r] === side && u !== 'h' && !!lvl(G, r, UNITS[u].build);

// ---------- ingressos ----------
export function income(G, side) {
  const inc = [0, 0, 0];
  const mine = regionsOf(G, side);
  for (const r of mine) {
    const t = TERR[R[r].terr];
    for (let k = 0; k < 3; k++) inc[k] += t.inc[k];
    if (r === capOf(G, side)) for (let k = 0; k < 3; k++) inc[k] += 2;
    if (lvl(G, r, 'granja')) inc[0] += 3;
    if (lvl(G, r, 'aserr')) inc[1] += 3;
    if (lvl(G, r, 'mina')) inc[2] += 3;
    if (G.event?.id === 'vetas' && R[r].terr === 'montana') inc[2] += 3;
  }
  if (G.event?.id === 'cosecha') inc[0] = Math.ceil(inc[0] * 1.5);
  // ajuda al que va pitjor: el reino amb menys regions +20 %
  const hs = humans(G);
  if (hs.length > 1) {
    const min = Math.min(...hs.map((h) => regionsOf(G, h).length));
    const max = Math.max(...hs.map((h) => regionsOf(G, h).length));
    if (mine.length === min && max > min) for (let k = 0; k < 3; k++) inc[k] = Math.ceil(inc[k] * 1.2);
  }
  return inc;
}

// ---------- batalla ----------
// att: { side, u:[5], parts?:[{side,u}] }  def: { side, u:[5], wall, tower }  env: { terr, river, ev, predict, field }
export function battle(G, att, def, env, rndf) {
  const fa = att.fac !== undefined ? att.fac : facOf(G, att.side), fd = def.fac !== undefined ? def.fac : facOf(G, def.side);
  const A = att.u.slice(), D = def.u.slice();
  const A0 = A.slice(), D0 = D.slice();
  const L0 = env.field ? 0 : def.wall || 0;
  let wallHP = 6 * L0;
  const T0 = env.field ? 0 : def.tower || 0;
  const carry = { A: [0, 0, 0, 0], D: [0, 0, 0, 0] };
  const rounds = [];
  const terr = env.terr, ev = env.ev;
  const roll = (hero) => {
    if (env.predict) return 1;
    let k = Math.floor(rndf() * 6);
    if (k === 0 && hero) k = Math.floor(rndf() * 6);
    return DICE[k];
  };
  const siege = FACTIONS[fa]?.siege || 3;
  // dany de X (unitats xs, tipus `types`) a Y; retorna dany per tipus de Y
  function dmgTo(X, Y, fx, fy, types, isAtt, r, die, Lnow, volley) {
    const out = [0, 0, 0, 0];
    const N = Y[0] + Y[1] + Y[2] + Y[3];
    if (!N) return out;
    const heroMul = X[4] ? 1.2 : 1;
    for (const u of types) {
      const k = U.indexOf(u), n = X[k];
      if (!n) continue;
      let base = n * atkOf(fx, u, ev) * die * heroMul;
      if (u === 'j' && isAtt) {
        if (r === 1 && terr === 'llanura' && !Lnow) base *= 1.5;
        if (terr === 'bosque' || terr === 'montana') base *= 0.5;
      }
      if (u === 'a' && ev === 'niebla') base *= 0.5;
      if (u === 'a' && volley && ev === 'viento') base *= 1.5;
      if (fx === 'ceniza' && ev === 'luna') base *= 1.1;
      // multiplicadors de la defensa (només si qui rep és el defensor)
      let m = 1;
      if (isAtt) {
        m *= TERR[terr].def;
        if (terr === 'bosque' && FACTIONS[fy]?.forest) m *= FACTIONS[fy].forest;
        if (terr === 'montana' && FACTIONS[fy]?.mountain) m *= FACTIONS[fy].mountain;
        if (Lnow) m *= u === 'a' ? 1 - 0.08 * Lnow : u === 'c' ? 1 : 1 - 0.15 * Lnow;
        if (env.river && r === 1) m *= 0.8;
        m = Math.max(0.35, m);
      }
      base *= m;
      for (let y = 0; y < 4; y++) if (Y[y]) out[y] += base * (Y[y] / N) * CM[u][U[y]];
    }
    return out;
  }
  function kill(Y, fy, dmg, c) {
    const k = [0, 0, 0, 0];
    for (let y = 0; y < 4; y++) {
      if (!Y[y]) { c[y] = 0; continue; }
      const hp = hpOf(fy, U[y]), tot = dmg[y] + c[y];
      k[y] = Math.min(Y[y], Math.floor(tot / hp + 1e-9));
      c[y] = k[y] === Y[y] ? 0 : tot - k[y] * hp;
    }
    return k;
  }
  const apply = (Y, k) => { for (let y = 0; y < 4; y++) Y[y] -= k[y]; };
  const alive = (X) => X[0] + X[1] + X[2] + X[3] > 0;
  for (let r = 1; r <= 3; r++) {
    if (!alive(A) || !alive(D)) break;
    const da = roll(A[4]), dd = roll(D[4]);
    const wallBefore = Math.ceil(wallHP / 6);
    const R0 = { d: [da, dd], w: [wallBefore, wallBefore], t: null, v: null, m: null };
    // setge
    if (A[3] && wallHP > 0) wallHP = Math.max(0, wallHP - A[3] * siege * da);
    const Lnow = Math.ceil(wallHP / 6);
    R0.w[1] = Lnow;
    // torres
    if (T0) {
      const dmg = [0, 0, 0, 0], N = A[0] + A[1] + A[2] + A[3];
      for (let y = 0; y < 4; y++) if (A[y]) dmg[y] = 3 * T0 * dd * (A[y] / N);
      const k = kill(A, fa, dmg, carry.A); apply(A, k); R0.t = k;
    }
    if (r === 1) {
      const dA = dmgTo(A, D, fa, fd, ['a'], true, r, da, Lnow, true), dD = dmgTo(D, A, fd, fa, ['a'], false, r, dd, Lnow, true);
      if (A[1] || D[1]) { const kD = kill(D, fd, dA, carry.D), kA = kill(A, fa, dD, carry.A); apply(D, kD); apply(A, kA); R0.v = [kA, kD]; }
      const mA = dmgTo(A, D, fa, fd, ['i', 'j', 'c', 'h'], true, r, da, Lnow, false), mD = dmgTo(D, A, fd, fa, ['i', 'j', 'c', 'h'], false, r, dd, Lnow, false);
      const kD = kill(D, fd, mA, carry.D), kA = kill(A, fa, mD, carry.A); apply(D, kD); apply(A, kA); R0.m = [kA, kD];
    } else {
      const mA = dmgTo(A, D, fa, fd, U, true, r, da, Lnow, false), mD = dmgTo(D, A, fd, fa, U, false, r, dd, Lnow, false);
      const kD = kill(D, fd, mA, carry.D), kA = kill(A, fa, mD, carry.A); apply(D, kD); apply(A, kA); R0.m = [kA, kD];
    }
    rounds.push(R0);
  }
  const win = !alive(D) && alive(A) ? 'A' : 'D';
  return { A0, D0, A, D, rounds, win, wallAfter: Math.ceil(wallHP / 6), wall0: L0 };
}

// previsió per al mòbil: daus neutres
export function predict(G, side, u, t, ev = G.event?.id) {
  const def = { side: G.own[t], u: G.army[t] || Z(), wall: lvl(G, t, 'muralla'), tower: lvl(G, t, 'torre') };
  if (!sum5(def.u)) return { win: true, left: sum5(u), empty: true };
  const b = battle(G, { side, u }, def, { terr: R[t].terr, river: R[t].terr === 'rio', ev, predict: true }, () => 0.5);
  return { win: b.win === 'A', left: sum5(b.A), defLeft: sum5(b.D), start: sum5(u) };
}

// força aproximada (per a la IA i els bots)
export function power(G, side, u) {
  const fac = facOf(G, side);
  let p = 0;
  for (let k = 0; k < 4; k++) p += u[k] * atkOf(fac, U[k]) * hpOf(fac, U[k]);
  return p * (u[4] ? 1.2 : 1);
}
export function defMul(G, r) { // quant es redueix el dany que rep qui defensa r
  const L = lvl(G, r, 'muralla');
  return Math.max(0.35, TERR[R[r].terr].def * (1 - 0.14 * L)) / (1 + 0.15 * lvl(G, r, 'torre'));
}

// ---------- validació d'un pla (ordres d'un equip) ----------
// Retorna { ok:[ordres vàlides], bad:[{o,why}], left:[3], used, cap, out:{r:[5]} }
export function checkPlan(G, side, ord) {
  const left = (G.treas[side] || [0, 0, 0]).slice();
  const out = {}, built = {}, okk = [], bad = [];
  let used = armyUsed(G, side);
  const cap = armyCap(G, side);
  const ev = G.event?.id;
  for (const o of ord) {
    const why = checkOne(o);
    if (why) bad.push({ o, why }); else okk.push(o);
  }
  function checkOne(o) {
    if (o.k === 'b') {
      if (built[o.r]) return 'Ya hay una obra en esa región';
      const w = buildWhyNot(G, side, o.r, o.b); if (w) return w;
      const c = buildCost(G, side, o.r, o.b);
      if (!fits(left, c)) return 'No hay recursos suficientes';
      for (let k = 0; k < 3; k++) left[k] -= c[k];
      built[o.r] = o.b; return null;
    }
    if (o.k === 'r') {
      if (!UNITS[o.u] || o.u === 'h') return 'No existe';
      if (!canRecruit(G, side, o.r, o.u)) return `Hace falta ${BUILD[UNITS[o.u].build].name.toLowerCase()} ahí`;
      const n = Math.max(0, Math.min(30, o.n | 0)); if (!n) return 'Cero';
      if (used + n > cap) return `Máximo de ejército (${cap})`;
      const c = unitCost(G, side, o.u);
      if (!fits(left, c.map((v) => v * n))) return 'No hay recursos suficientes';
      for (let k = 0; k < 3; k++) left[k] -= c[k] * n;
      used += n; return null;
    }
    if (o.k === 'm') {
      if (G.own[o.f] !== side) return 'Ese ejército no es vuestro';
      if (!R[o.f]?.adj.includes(o.t)) return 'Esa región no está al lado';
      if (ev === 'tormenta' && RIVER_REGIONS.includes(o.t)) return 'La tormenta no deja cruzar el río';
      const tgt = G.own[o.t];
      if (tgt !== side && allied(G, side, tgt)) return 'Es de un aliado';
      if (ev === 'tregua' && isHuman(G, tgt) && tgt !== side) return 'Hay tregua entre los reinos';
      const n = o.n.map((v) => Math.max(0, v | 0));
      const o0 = out[o.f] || Z(), have = G.army[o.f] || Z();
      for (let k = 0; k < 5; k++) if (o0[k] + n[k] > have[k]) return 'No hay tantos soldados';
      if (!n.some((v) => v)) return 'Ningún soldado';
      out[o.f] = o0.map((v, k) => v + n[k]);
      return null;
    }
    if (o.k === 'g') {
      if (G.cfg.mode !== 'alianza' || !isHuman(G, o.to) || o.to === side) return 'Solo a aliados';
      const res = (o.res || []).map((v) => Math.max(0, v | 0));
      if (!fits(left, res)) return 'No hay tanto';
      for (let k = 0; k < 3; k++) left[k] -= res[k];
      return null;
    }
    return 'Orden desconocida';
  }
  return { ok: okk, bad, left, used, cap, out };
}

// ---------- resolució d'una ronda ----------
// orders: { t0:[…], t1:[…], ai:[…] } (ordres de la IA: k 'r' sense cost, pagades amb G.aiPts)
export function resolveRound(G, orders) {
  const rf = () => rnd(G);
  const ev = G.event?.id;
  const res = { round: G.round, moves: [], battles: [], built: [], recruited: [], conquered: [], gifts: [], returns: [], heroes: [] };
  const hs = humans(G);
  const sides = [...hs, 'ai'];
  // 1. obres i reclutes (pressupost validat de nou)
  const valid = {};
  for (const s of hs) valid[s] = checkPlan(G, s, orders[s] || []).ok;
  valid.ai = (orders.ai || []).filter((o) => o.k === 'm' ? G.own[o.f] === 'ai' && R[o.f].adj.includes(o.t) : o.k === 'r' && G.own[o.r] === 'ai');
  for (const s of hs) {
    for (const o of valid[s]) {
      if (o.k === 'b') {
        const c = buildCost(G, s, o.r, o.b);
        pay(s, c);
        (G.bld[o.r] ||= {})[o.b] = (G.bld[o.r][o.b] || 0) + 1;
        res.built.push({ r: o.r, b: o.b, team: s, lv: G.bld[o.r][o.b] });
        if (o.b === 'maravilla') res.wonder = s;
      }
    }
  }
  for (const s of sides) {
    for (const o of valid[s]) {
      if (o.k !== 'r') continue;
      const k = U.indexOf(o.u);
      if (s === 'ai') {
        const n = o.n | 0; if (!n) continue;
        G.army[o.r][k] += n; res.recruited.push({ r: o.r, team: s, u: o.u, n });
      } else {
        const c = unitCost(G, s, o.u);
        pay(s, c.map((v) => v * o.n));
        G.army[o.r][k] += o.n; res.recruited.push({ r: o.r, team: s, u: o.u, n: o.n });
      }
    }
  }
  // 2. regals (aliança)
  for (const s of hs) for (const o of valid[s]) if (o.k === 'g') {
    const v = o.res.map((x) => Math.max(0, x | 0)); pay(s, v);
    G.treas[o.to] = G.treas[o.to].map((x, k) => x + v[k]); res.gifts.push({ from: s, to: o.to, res: v });
  }
  function pay(s, c) { G.treas[s] = G.treas[s].map((v, k) => Math.max(0, v - c[k])); }

  // 3. moviments: es fusionen per (costat, origen, destí); es retallen al que hi havia a l'inici
  const own0 = { ...G.own };
  const groups = [];
  const outBy = {};
  for (const s of sides) for (const o of valid[s]) {
    if (o.k !== 'm') continue;
    if (own0[o.f] !== s) continue;
    if (ev === 'tormenta' && RIVER_REGIONS.includes(o.t)) continue;
    const have = G.army[o.f], prev = outBy[o.f] || Z();
    const n = o.n.map((v, k) => Math.max(0, Math.min(v | 0, have[k] - prev[k] - (k < 4 ? freshIn(o.f, k) : 0))));
    if (!n.some((v) => v)) continue;
    outBy[o.f] = prev.map((v, k) => v + n[k]);
    let g = groups.find((x) => x.side === s && x.f === o.f && x.t === o.t);
    if (!g) groups.push((g = { side: s, f: o.f, t: o.t, u: Z() }));
    g.u = g.u.map((v, k) => v + n[k]);
  }
  function freshIn(r, k) { return res.recruited.filter((x) => x.r === r && U.indexOf(x.u) === k).reduce((a, x) => a + x.n, 0); }
  for (const g of groups) { G.army[g.f] = G.army[g.f].map((v, k) => v - g.u[k]); res.moves.push({ f: g.f, t: g.t, team: g.side, n: sum5(g.u), h: g.u[4] }); }
  const returns = [];
  const backHome = (side, f, u) => { if (u.some((v) => v)) returns.push({ side, f, u }); };
  // a. cap a una regió pròpia: arriben
  const hostile = [];
  for (const g of groups) {
    if (own0[g.t] === g.side) G.army[g.t] = G.army[g.t].map((v, k) => v + g.u[k]);
    else hostile.push(g);
  }
  // b. creuaments: A→B i B→A al mateix temps: batalla en camp obert
  for (const g of hostile) {
    if (g.done) continue;
    const h = hostile.find((x) => !x.done && x !== g && x.f === g.t && x.t === g.f && x.side === own0[g.t] && g.side === own0[g.f]);
    if (!h) continue;
    const [A, D] = sum5(g.u) >= sum5(h.u) ? [g, h] : [h, g];
    const b = battle(G, { side: A.side, u: A.u }, { side: D.side, u: D.u }, { terr: 'llanura', ev, field: true }, rf);
    const log = logOf(b, [{ team: A.side, u: A.u }], D.side, A.t, true);
    A.u = b.A; D.u = b.D;
    if (b.win === 'A') { D.done = true; backHome(D.side, D.f, D.u); log.win = 'A'; }
    else if (sum5(b.A) && sum5(b.D)) { A.done = D.done = true; backHome(A.side, A.f, A.u); backHome(D.side, D.f, D.u); }
    else { A.done = true; backHome(A.side, A.f, A.u); }
    res.battles.push(log);
    statWin(b.win === 'A' ? A.side : D.side);
    if (A.u[4] && b.win !== 'A') heroLost(A.side, A); if (D.u[4] && b.win === 'A') heroLost(D.side, D);
  }
  function heroLost(side, grp) { if (grp.u[4]) { grp.u[4] = 0; G.heroOut[side] = G.round + 1; res.heroes.push({ team: side, out: true }); } }
  // c. atacs per destí
  const targets = [...new Set(hostile.filter((g) => !g.done).map((g) => g.t))];
  shuffleR(G, targets);
  for (const t of targets) {
    let att = hostile.filter((g) => !g.done && g.t === t && sum5(g.u) + g.u[4] > 0);
    // per costat (en aliança, els humans junts)
    const bySide = {};
    for (const g of att) {
      const key = G.cfg.mode === 'alianza' && isHuman(G, g.side) ? 'H' : g.side;
      (bySide[key] ||= []).push(g);
    }
    const waves = Object.values(bySide).map((gs) => ({ gs, n: gs.reduce((s, g) => s + sum5(g.u), 0), r: rf() })).sort((a, b) => b.n - a.n || a.r - b.r);
    for (const w of waves) {
      const defSide = G.own[t];
      const gs = w.gs.filter((g) => !allied(G, g.side, defSide));
      if (!gs.length) { for (const g of w.gs) backHome(g.side, g.f, g.u); continue; } // ara és d'un aliat
      const u = gs.reduce((s, g) => s.map((v, k) => v + g.u[k]), Z());
      const teamsIn = [...new Set(gs.map((g) => g.side))];
      const lead = teamsIn.length === 1 ? teamsIn[0] : teamsIn.map((s) => [s, gs.filter((g) => g.side === s).reduce((a, g) => a + sum5(g.u), 0)]).sort((a, b) => b[1] - a[1])[0][0];
      const defU = G.army[t];
      if (!sum5(defU)) { // buida: s'ocupa sense lluitar
        if (defU[4] && defSide !== 'n') { G.heroOut[defSide] = G.round + 1; res.heroes.push({ team: defSide, out: true }); }
        conquer(t, lead, defSide, gs, null);
        continue;
      }
      const L = lvl(G, t, 'muralla');
      const b = battle(G, { side: lead, fac: facOf(G, lead), u }, { side: defSide, u: defU.slice(), wall: L, tower: lvl(G, t, 'torre') }, { terr: R[t].terr, river: R[t].terr === 'rio', ev }, rf);
      const log = logOf(b, teamsIn.map((s) => ({ team: s, u: gs.filter((g) => g.side === s).reduce((a, g) => a.map((v, k) => v + g.u[k]), Z()) })), defSide, t, false);
      log.wall = [b.wall0, b.wallAfter]; log.tower = lvl(G, t, 'torre');
      if (teamsIn.length > 1) log.joint = true;
      res.battles.push(log);
      // repartir les baixes entre els grups atacants
      split(gs, u, b.A);
      G.army[t] = b.D.slice();
      if (L) G.bld[t].muralla = b.wallAfter;
      if (b.win === 'A') {
        statWin(lead);
        if (defU[4] && defSide !== 'n') { G.army[t][4] = 0; G.heroOut[defSide] = G.round + 1; res.heroes.push({ team: defSide, out: true }); }
        if (G.bld[t]?.muralla) G.bld[t].muralla = Math.min(G.bld[t].muralla, Math.max(0, L - 1));
        conquer(t, lead, defSide, gs, log);
      } else {
        if (defSide !== 'n') statWin(defSide);
        for (const g of gs) { if (g.u[4]) heroLost(g.side, g); backHome(g.side, g.f, g.u); }
        if (sum5(b.A)) log.retreat = true;
      }
    }
  }
  function split(gs, tot, left) { // left per tipus repartit proporcionalment a cada grup
    for (let k = 0; k < 4; k++) {
      let rem = left[k];
      const share = gs.map((g) => (tot[k] ? (g.u[k] * left[k]) / tot[k] : 0));
      gs.forEach((g, i) => { const v = Math.floor(share[i]); g.nu = g.nu || g.u.slice(); g.nu[k] = v; rem -= v; });
      const ord = gs.map((g, i) => [share[i] - Math.floor(share[i]), i]).sort((a, b) => b[0] - a[0]);
      for (const [, i] of ord) { if (rem <= 0) break; gs[i].nu[k]++; rem--; }
    }
    for (const g of gs) { g.nu[4] = g.u[4]; g.u = g.nu; delete g.nu; }
  }
  function conquer(t, lead, from, gs, log) {
    G.own[t] = lead;
    const mine = gs.filter((g) => g.side === lead);
    G.army[t] = mine.reduce((s, g) => s.map((v, k) => v + g.u[k]), Z());
    for (const g of gs) if (g.side !== lead) backHome(g.side, g.f, g.u); // els aliats tornen a casa
    for (const g of gs) g.done = true;
    if (R[t].cap && isHuman(G, lead)) G.treas[lead][2] += 5;
    res.conquered.push({ r: t, from, to: lead });
    if (log) log.conq = true;
  }
  function statWin(side) {
    if (side === 'n') return;
    G.stats.bwR = G.stats.bwR || {};
    G.stats.bwR[side] = (G.stats.bwR[side] || 0) + 1;
  }
  function logOf(b, att, defSide, t, field) {
    const tot = sum5(b.A0) + sum5(b.D0);
    return { id: 'b' + G.round + '_' + res.battles.length, r: t, terr: field ? 'llanura' : R[t].terr, field: !!field, att, aside: att[0].team, def: { team: defSide, u: b.D0 }, A: b.A, D: b.D, rounds: b.rounds, win: b.win, conq: false, big: tot >= 8 || !!R[t].cap };
  }
  // 4. tornades, herois, capitals, exili
  for (const x of returns) {
    let to = G.own[x.f] === x.side ? x.f : R[x.f].adj.find((r) => G.own[r] === x.side) || nearestOwn(x.side, x.f);
    if (!to) { if (x.u[4] && x.side !== 'n') { G.heroOut[x.side] = G.round + 1; res.heroes.push({ team: x.side, out: true }); } continue; }
    G.army[to] = G.army[to].map((v, k) => v + x.u[k]);
    res.returns.push({ f: x.f, t: to, team: x.side, n: sum5(x.u) });
  }
  function nearestOwn(side, from) {
    const seen = new Set([from]); let q = [from];
    while (q.length) { const nq = []; for (const r of q) for (const a of R[r].adj) if (!seen.has(a)) { if (G.own[a] === side) return a; seen.add(a); nq.push(a); } q = nq; }
    return null;
  }
  // exili: un equip sense terres renaix (en una aldea neutral o, si no n'hi ha, aixecant una revolta)
  for (const s of hs) {
    if (regionsOf(G, s).length) continue;
    const free = IDS.filter((r) => G.own[r] === 'n').sort((a, b) => sum5(G.army[a]) - sum5(G.army[b]));
    const r = free[0] || IDS.filter((x) => !R[x].cap && G.own[x] !== 'ai' && G.own[x] !== s && !G.army[x][4]).sort((a, b) => sum5(G.army[a]) - sum5(G.army[b]))[0];
    if (!r) continue;
    const prev = G.own[r];
    G.own[r] = s; G.army[r] = [3, 1, 0, 0, 0];
    G.heroOut[s] = Math.min(G.heroOut[s] || G.round, G.round);
    res.conquered.push({ r, from: prev, to: s, exile: true });
  }
  // els herois que eren fora tornen a la capital (o a la regió amb més exèrcit)
  for (const s of sides) {
    const out = G.heroOut[s];
    if (out && out <= G.round) {
      const home = G.own[capOf(G, s)] === s ? capOf(G, s) : regionsOf(G, s).sort((a, b) => sum5(G.army[b]) - sum5(G.army[a]))[0];
      if (home) { G.army[home][4] = 1; delete G.heroOut[s]; res.heroes.push({ team: s, back: home }); }
    }
  }
  // capitals: voluntaris
  for (const s of hs) {
    const c = capOf(G, s);
    if (G.own[c] !== s) continue;
    const room = armyCap(G, s) - armyUsed(G, s);
    const add = Math.min(room, sum5(G.army[c]) < 3 ? 2 : 1);
    if (add > 0) G.army[c][0] += add;
  }
  // la Horda sense la Torre (Guerra de Reinos) s'esfondra
  if (G.cfg.mode === 'reinos' && G.own.ceniza !== 'ai' && !G.hordeDown) {
    G.hordeDown = G.own.ceniza;
    for (const r of IDS) if (G.own[r] === 'ai') { G.own[r] = 'n'; G.army[r] = [1, 0, 0, 0, 0]; }
    res.hordeDown = G.own.ceniza;
  }
  // glòria de batalles (com a molt 3 per ronda)
  for (const s of sides) G.stats.bw[s] = (G.stats.bw[s] || 0) + Math.min(s === 'ai' ? 2 : 3, G.stats.bwR?.[s] || 0);
  G.stats.bwR = {};
  // cap exèrcit en terres que no són seves; recomptes enters
  for (const r of IDS) G.army[r] = G.army[r].map((v) => Math.max(0, Math.floor(v)));
  G.glory = glory(G);
  G.res = res;
  return res;
}

// ---------- glòria ----------
export function glory(G) {
  const out = {};
  for (const s of [...humans(G), 'ai']) {
    const mine = regionsOf(G, s);
    let g = mine.length;
    for (const r of mine) {
      if (!R[r].cap) continue;
      g += r === capOf(G, s) ? 2 : 3;
    }
    g += G.stats.bw[s] || 0;
    if (isHuman(G, s)) {
      if (mine.some((r) => lvl(G, r, 'maravilla') && r === capOf(G, s))) g += 5;
      if (G.hordeDown === s) g += 6;
    }
    out[s] = g;
  }
  return out;
}

// ---------- preparació ----------
export function setupBoard(G) {
  const hs = humans(G);
  G.own = {}; G.army = {}; G.bld = {}; G.treas = {}; G.heroOut = {}; G.stats = { bw: {}, conq: {} };
  for (const r of IDS) { G.own[r] = 'n'; G.army[r] = [2, 0, 0, 0, 0]; }
  G.army.vega = [3, 0, 0, 0, 0];
  const second = { loma: 'olivar', plata: 'lago', pena: 'minas' };
  for (const s of hs) {
    const c = G.fac[s];
    G.own[c] = s; G.own[second[c]] = s;
    G.army[c] = [4, c === 'plata' ? 3 : 2, 1, 0, 1]; G.army[second[c]] = c === 'plata' ? [2, 1, 0, 0, 0] : [1, 0, 0, 0, 0];
    G.bld[c] = { cuartel: 1, arq: 1, muralla: 1, ...(c === 'pena' ? { aserr: 1 } : c === 'plata' ? { granja: 1 } : {}) };
    G.treas[s] = [10, 8, 4];
  }
  // capitals sense equip: ciutats lliures
  for (const f of ['loma', 'plata', 'pena']) if (!Object.values(G.fac).includes(f)) { G.army[f] = [5, 2, 0, 0, 0]; G.bld[f] = { muralla: 1 }; }
  // la Horda
  const al = G.cfg.mode === 'alianza';
  for (const r of ['ceniza', 'cuevas', 'paso', 'ruinas']) { G.own[r] = 'ai'; G.army[r] = [3, 1, 0, 0, 0]; }
  const nT = hs.length;
  G.army.ceniza = al ? [4 + 2 * nT, 1 + nT, nT > 1 ? 2 : 1, 0, 1] : [7, 3, 1, 0, 1];
  G.bld.ceniza = { muralla: 3, torre: 2 };
  G.aiPts = 0;
  G.glory = glory(G);
}

// ---------- esdeveniments ----------
export function newDeck(G) {
  const ids = Object.keys(EVENTS).filter((k) => !(EVENTS[k].reinos && G.cfg.mode !== 'reinos'));
  return shuffleR(G, ids);
}
export function drawEvent(G) {
  let tries = 0;
  while (tries++ < 20) {
    if (!G.deck.length) G.deck = newDeck(G);
    const id = G.deck.shift();
    if (EVENTS[id].minRound && G.round < EVENTS[id].minRound) { G.deck.push(id); continue; }
    return id;
  }
  return null;
}
// efectes de l'esdeveniment que passen a la collita (es criden des de harvest)
export function harvest(G) {
  const hs = humans(G), inc = {};
  const ev = G.event?.id;
  for (const s of hs) {
    if (!regionsOf(G, s).length) { inc[s] = [0, 0, 0]; continue; }
    inc[s] = income(G, s);
    if (ev === 'mercader') { const mn = Math.min(...hs.map((h) => regionsOf(G, h).length)); if (regionsOf(G, s).length === mn) inc[s][2] += 5; }
    G.treas[s] = G.treas[s].map((v, k) => Math.min(99, v + inc[s][k]));
    const c = capOf(G, s);
    if (G.own[c] === s) {
      const room = () => armyCap(G, s) - armyUsed(G, s);
      if (ev === 'fiesta') G.army[c][0] += Math.max(0, Math.min(2, room()));
      if (ev === 'mercenarios') G.army[c][2] += Math.max(0, Math.min(2, room()));
    }
    // el reino que va pitjor rep un soldat
    const mn = Math.min(...hs.map((h) => regionsOf(G, h).length)), mx = Math.max(...hs.map((h) => regionsOf(G, h).length));
    if (hs.length > 1 && regionsOf(G, s).length === mn && mx > mn && G.own[c] === s && armyCap(G, s) > armyUsed(G, s)) G.army[c][0] += 1;
  }
  // la Horda
  if (G.own.ceniza === 'ai' || regionsOf(G, 'ai').length) {
    const D = DIFF[G.cfg.diff];
    const nT = hs.length;
    const k = G.cfg.mode === 'alianza' ? AI.kA0 + AI.kA * nT : AI.kR0 + AI.kR * nT;
    const pts = (AI.base + AI.perRegion * regionsOf(G, 'ai').length) * D.inc * k * (ev === 'luna' ? 1.1 : 1);
    G.aiPts = (G.aiPts || 0) + pts;
    inc.ai = Math.round(pts);
    // onades
    const waveNow = (G.round % 3 === 0) || ev === 'tambores';
    if (waveNow && G.own.ceniza === 'ai') {
      const n = Math.ceil(((2 + G.round) * nT / 1.5) * D.wave * AI.wave);
      G.army.ceniza[0] += n; inc.wave = n;
    }
  }
  G.inc = inc;
  return inc;
}
export const AI = { base: 5, perRegion: 0.8, wave: 0.8, kA0: 0.5, kA: 0.35, kR0: 0.6, kR: 0.2, cap0: 15, sA: [0, 0.52, 0.86, 1.14], sR0: 0.8, sR: 0.15, cost: { i: 1.5, a: 2.25, j: 3, c: 4.5 } };
export const waveNext = (G) => (G.round + 1) % 3 === 0 && G.round + 1 <= G.rounds;

// ---------- intel·ligència: la Horda ----------
function bfsPath(G, from, to, pass) {
  const prev = { [from]: null }; let q = [from];
  while (q.length) {
    const nq = [];
    for (const r of q) for (const a of R[r].adj) if (!(a in prev) && (a === to || pass(a))) { prev[a] = r; if (a === to) { const p = [a]; let c = r; while (c && c !== from) { p.unshift(c); c = prev[c]; } return p; } nq.push(a); }
    q = nq;
  }
  return null;
}
export function aiPlan(G) {
  const ord = [];
  const D = DIFF[G.cfg.diff];
  const hs = humans(G);
  const mine = regionsOf(G, 'ai');
  if (!mine.length) return { ord, target: null };
  const leader = G.cfg.mode === 'reinos' ? hs.slice().sort((a, b) => (G.glory[b] || 0) - (G.glory[a] || 0))[0] : null;
  const keepCap = Math.round((G.cfg.mode === 'alianza' ? 2 + 1.5 * hs.length : 6) * DIFF[G.cfg.diff].cap + G.round / 2);
  const avail = {};
  for (const r of mine) {
    const a = G.army[r].slice();
    let keep = [0, 0, 0, 0, 0];
    if (r === 'ceniza') { keep[0] = Math.min(a[0], keepCap); keep[1] = Math.min(a[1], 2); if (!(G.cfg.mode === 'alianza' && G.round >= wakeRound(G))) keep[4] = a[4]; }
    else { const k = a[0] ? 0 : a[1] ? 1 : 2; keep[k] = Math.min(a[k], 1); }
    avail[r] = a.map((v, k) => Math.max(0, v - keep[k]));
  }
  // objectius
  const cands = [];
  for (const f of mine) for (const t of R[f].adj) {
    const o = G.own[t];
    if (o === 'ai') continue;
    let val = R[t].cap ? 10 : (G.bld[t]?.maravilla ? 6 : 3);
    if (o === 'n') val = 2;
    if (leader && o === leader) val *= 1.5;
    if (isHuman(G, o) && regionsOf(G, o).length <= 2) val *= 0.4;
    const defP = power(G, o, G.army[t]) / defMul(G, t);
    cands.push({ f, t, val, defP });
  }
  cands.sort((a, b) => b.val / (b.defP + 1) - a.val / (a.defP + 1));
  const usedT = new Set();
  let target = null;
  for (const c of cands) {
    if (usedT.has(c.t)) continue;
    // sumar l'exèrcit disponible de totes les regions veïnes del destí
    const from = mine.filter((r) => R[r].adj.includes(c.t) && sum5(avail[r]));
    const tot = from.reduce((s, r) => s.map((v, k) => v + avail[r][k]), Z());
    if (!sum5(tot)) continue;
    const ratio = power(G, 'ai', tot) / (c.defP + 0.1);
    if (ratio < D.agg) continue;
    const pr = predict(G, 'ai', tot, c.t);
    if (!pr.win) continue;
    usedT.add(c.t);
    target = target || c.t;
    for (const r of from) { ord.push({ k: 'm', f: r, t: c.t, n: avail[r] }); avail[r] = Z(); }
  }
  // el Senyor Fosc (aliança) baixa cap a la capital humana més feble
  if (G.cfg.mode === 'alianza' && G.round >= wakeRound(G)) {
    const hr = mine.find((r) => G.army[r][4]);
    const caps = hs.map((s) => capOf(G, s)).filter((c) => G.own[c] !== 'ai');
    if (hr && caps.length && !ord.some((o) => o.f === hr)) {
      const goal = caps.sort((a, b) => power(G, G.own[a], G.army[a]) / defMul(G, a) - power(G, G.own[b], G.army[b]) / defMul(G, b))[0];
      const path = bfsPath(G, hr, goal, () => true);
      if (path && path.length) {
        const step = path[0], mv = avail[hr];
        const mine2 = G.own[step] === 'ai';
        if (mine2 || (sum5(mv) && predict(G, 'ai', mv, step).win)) { ord.push({ k: 'm', f: hr, t: step, n: mv }); avail[hr] = Z(); target = target || step; }
      }
    }
  }
  // regions interiors: les tropes avancen cap al front
  for (const r of mine) {
    if (!sum5(avail[r]) || ord.some((o) => o.f === r)) continue;
    if (R[r].adj.some((a) => G.own[a] !== 'ai')) continue;
    const front = mine.filter((x) => R[x].adj.some((a) => G.own[a] !== 'ai'));
    let best = null, bd = 99;
    for (const f of front) { const p = bfsPath(G, r, f, (x) => G.own[x] === 'ai'); if (p && p.length < bd) { bd = p.length; best = p[0]; } }
    if (best) { const n = avail[r].slice(); if (r === 'ceniza') n[4] = 0; if (sum5(n)) ord.push({ k: 'm', f: r, t: best, n }); }
  }
  // reclutes amb els punts
  const front = mine.filter((x) => R[x].adj.some((a) => G.own[a] !== 'ai'));
  const place = [];
  if (G.own.ceniza === 'ai' && sum5(G.army.ceniza) < keepCap + 2) place.push('ceniza');
  const threat = (r) => R[r].adj.reduce((s, a) => s + (G.own[a] !== 'ai' && G.own[a] !== 'n' ? power(G, G.own[a], G.army[a]) : 0), 0);
  place.push(...front.sort((a, b) => threat(b) - threat(a)));
  if (!place.length) place.push(...mine);
  const wantC = cands.some((c) => (G.bld[c.t]?.muralla || 0) >= 2) ? 1 : 0;
  let pts = G.aiPts || 0, k = 0, cCount = 0, room = armyCap(G, 'ai') - armyUsed(G, 'ai');
  const mix = ['i', 'i', 'a', 'i', 'j', 'i', 'a', 'i', 'i', 'a', 'j', 'i'];
  const add = {};
  while (k < 60 && room > 0) {
    room--;
    let u = mix[(G.round * 3 + k) % mix.length];
    if (wantC && cCount < 2 && k % 5 === 4) u = 'c';
    const c = AI.cost[u];
    if (pts < c) { if (pts < AI.cost.i) break; u = 'i'; }
    pts -= AI.cost[u];
    if (u === 'c') cCount++;
    const r = place[Math.min(place.length - 1, Math.floor(k / 3) % place.length)];
    (add[r] ||= Z())[U.indexOf(u)]++;
    k++;
  }
  G.aiPts = pts;
  for (const [r, a] of Object.entries(add)) U.slice(0, 4).forEach((u, i) => { if (a[i]) ord.push({ k: 'r', r, u, n: a[i] }); });
  return { ord, target };
}
export const wakeRound = (G) => Math.ceil(G.rounds * 0.5);

// ---------- bots humans (pilot automàtic, botó 🪄 i simulació) ----------
// style: 'greedy' | 'turtle' | 'random'. only: 'b' | 'r' | 'm' (per rol) o null
export function botPlan(G, side, style = 'greedy', only = null, base = [], rf = () => rnd(G)) {
  const ord = base.slice();
  const st = () => checkPlan(G, side, ord);
  const mine = regionsOf(G, side);
  if (!mine.length) return ord;
  const enemyP = (r) => R[r].adj.reduce((s, a) => s + (!allied(G, side, G.own[a]) && G.own[a] !== 'n' ? power(G, G.own[a], G.army[a]) : 0), 0);
  const myP = (r) => power(G, side, G.army[r]) / defMul(G, r);
  const tryAdd = (o) => { ord.push(o); const c = st(); if (c.bad.some((b) => b.o === o)) { ord.pop(); return false; } return true; };
  const has = (o) => ord.some((x) => x.k === o.k && x.r === o.r);
  if (style === 'random') {
    for (let k = 0; k < 8; k++) {
      const r = mine[Math.floor(rf() * mine.length)], kind = rf();
      if (kind < 0.3) tryAdd({ k: 'b', r, b: Object.keys(BUILD)[Math.floor(rf() * 10)] });
      else if (kind < 0.6) tryAdd({ k: 'r', r, u: U[Math.floor(rf() * 4)], n: 1 + Math.floor(rf() * 3) });
      else { const t = R[r].adj[Math.floor(rf() * R[r].adj.length)], a = G.army[r]; tryAdd({ k: 'm', f: r, t, n: a.map((v) => Math.floor(v * rf())) }); }
    }
    return ord;
  }
  const turtle = style === 'turtle';
  // 1. obres
  if (!only || only === 'b') {
    const cap = capOf(G, side);
    const order = mine.slice().sort((a, b) => (b === cap) - (a === cap) || enemyP(b) - enemyP(a));
    for (const r of order) {
      if (has({ k: 'b', r })) continue;
      const left = st().left;
      const danger = enemyP(r) > myP(r) * 0.8;
      const opts = [];
      if (G.cfg.mode === 'alianza' && r === cap && G.round >= 3 && !lvl(G, r, 'taller')) opts.push('taller');
      if (danger && (r === cap || turtle)) opts.push('muralla', 'torre');
      if (G.cfg.mode === 'reinos' && r === cap && G.round >= 3) opts.push('maravilla');
      if (G.cfg.mode === 'alianza' && r === cap && G.round >= 5) opts.push('maravilla');
      const low = left.indexOf(Math.min(...left));
      const eco = [['granja', 'aserr', 'mina'][low], 'granja', 'aserr', 'mina'];
      opts.push(...eco);
      if (r === cap) opts.push(G.cfg.mode === 'alianza' && G.round >= 3 ? 'taller' : G.round >= 2 ? 'establo' : 'granja', 'taller', 'establo', 'muralla');
      else if (danger) opts.push('muralla');
      if (turtle) opts.unshift('muralla');
      if (!R[r].cap && !lvl(G, r, 'cuartel') && mine.length >= 3 && enemyP(r) > 0) opts.push('cuartel');
      for (const b of opts) if (tryAdd({ k: 'b', r, b })) break;
    }
  }
  // 2. reclutes
  if (!only || only === 'r') {
    const places = mine.filter((r) => ['cuartel', 'arq', 'establo', 'taller'].some((b) => lvl(G, r, b))).sort((a, b) => enemyP(b) - enemyP(a));
    const wantCat = G.round >= 3 && (G.cfg.mode === 'alianza' || IDS.some((t) => (G.bld[t]?.muralla || 0) >= 2 && !allied(G, side, G.own[t]) && R[t].adj.some((a) => G.own[a] === side)));
    const cats = mine.reduce((a, r) => a + G.army[r][3], 0);
    const mix = wantCat && cats < 5 ? ['c', 'i', 'c', 'a', 'i', 'j', 'i', 'a'] : ['i', 'a', 'i', 'j', 'i', 'a', 'i'];
    let k = 0, fails = 0;
    while (places.length && fails < 10 && k < 40) {
      const u = mix[k % mix.length], r = places.find((p) => canRecruit(G, side, p, u)) || null;
      k++;
      if (!r) { fails++; continue; }
      const ex = ord.find((o) => o.k === 'r' && o.r === r && o.u === u);
      if (ex) { ex.n++; if (st().bad.some((b) => b.o === ex)) { ex.n--; fails++; } }
      else if (!tryAdd({ k: 'r', r, u, n: 1 })) fails++;
    }
  }
  // 3. moviments
  if (!only || only === 'm') {
    const thr = turtle ? 2.2 : 1.35;
    const used = new Set();
    const cands = [];
    for (const f of mine) {
      const a = G.army[f];
      if (!sum5(a)) continue;
      for (const t of R[f].adj) {
        const o = G.own[t];
        if (allied(G, side, o)) continue;
        if (G.event?.id === 'tregua' && isHuman(G, o)) continue;
        if (G.event?.id === 'tormenta' && RIVER_REGIONS.includes(t)) continue;
        let val = R[t].cap ? (o === 'ai' ? 12 : 8) : o === 'n' ? 3 : 4;
        if (G.cfg.mode === 'alianza' && o === 'ai') val += 2;
        cands.push({ f, t, val, defP: power(G, o, G.army[t]) / defMul(G, t) });
      }
    }
    cands.sort((a, b) => b.val / (b.defP + 2) - a.val / (a.defP + 2));
    const movable = (f) => {
      const a = G.army[f], cap = capOf(G, G.own[f]);
      const keepN = f === cap ? (enemyP(f) > 0 ? 3 : 1) : enemyP(f) > myP(f) ? 2 : 0;
      const n = a.slice(); let k2 = keepN;
      for (const i of [1, 0, 3, 2]) { const take = Math.min(n[i], k2); n[i] -= take; k2 -= take; }
      return n;
    };
    for (const c of cands) {
      if (used.has(c.f)) continue;
      const n = movable(c.f);
      if (!sum5(n)) continue;
      // aliança: compten també els exèrcits aliats veïns del mateix objectiu (atac conjunt)
      let tot = n.slice();
      if (G.cfg.mode === 'alianza') for (const r of R[c.t].adj) if (r !== c.f && isHuman(G, G.own[r])) { const m = movable(r); tot = tot.map((v, k) => v + m[k]); }
      if (power(G, side, tot) / (c.defP + 0.1) < (c.t === 'ceniza' && G.cfg.mode === 'alianza' ? 1.1 : thr)) continue;
      const pr = predict(G, side, tot, c.t);
      if (!pr.win) continue;
      if (tryAdd({ k: 'm', f: c.f, t: c.t, n })) used.add(c.f);
    }
    // aliança: els exèrcits grans van de dret cap a la Torre de Ceniza (pel camí més curt)
    if (G.cfg.mode === 'alianza' && G.round >= 3 && G.own.ceniza === 'ai') {
      for (const f of mine) {
        if (used.has(f)) continue;
        const n = movable(f); if (sum5(n) < 5) continue;
        const p = bfsPath(G, f, 'ceniza', (x) => !isHuman(G, G.own[x]) || G.own[x] === side);
        if (!p || !p.length) continue;
        const step = p[0];
        if (G.own[step] === side) { if (tryAdd({ k: 'm', f, t: step, n })) used.add(f); continue; }
        if (isHuman(G, G.own[step])) continue;
        let tot = n.slice();
        for (const r of R[step].adj) if (r !== f && isHuman(G, G.own[r])) { const m = movable(r); tot = tot.map((v, k) => v + m[k]); }
        if (predict(G, side, tot, step).win && tryAdd({ k: 'm', f, t: step, n })) used.add(f);
      }
    }
    // interior: cap al front
    for (const f of mine) {
      if (used.has(f) || !sum5(G.army[f]) || f === capOf(G, side)) continue;
      if (R[f].adj.some((a) => !allied(G, side, G.own[a]))) continue;
      const to = R[f].adj.find((a) => G.own[a] === side && R[a].adj.some((b) => !allied(G, side, G.own[b])));
      if (to) { const n = G.army[f].slice(); tryAdd({ k: 'm', f, t: to, n }); used.add(f); }
    }
  }
  return ord;
}

// ---------- final ----------
// alianza: 'win' | 'lose' | null.  reinos: només al final de l'última ronda
export function checkEnd(G) {
  const hs = humans(G);
  if (G.cfg.mode === 'alianza') {
    if (G.own.ceniza !== 'ai') return { end: true, win: true, why: 'tower' };
    if (hs.every((s) => G.own[capOf(G, s)] === 'ai')) return { end: true, win: false, why: 'caps' };
    if (regionsOf(G, 'ai').length >= 14) return { end: true, win: false, why: 'shadow' };
    if (G.round >= G.rounds) return { end: true, win: false, why: 'time' };
    return null;
  }
  if (G.round >= G.rounds) return { end: true };
  return null;
}
export function winnersOf(G) {
  const hs = humans(G);
  if (G.cfg.mode === 'alianza') return checkEnd(G)?.win ? hs.slice() : [];
  const gl = G.glory;
  const best = Math.max(...hs.map((s) => gl[s]));
  if ((gl.ai || 0) > best) return [];
  const top = hs.filter((s) => gl[s] === best);
  if (top.length === 1) return top;
  const reg = (s) => regionsOf(G, s).length;
  const mr = Math.max(...top.map(reg));
  const t2 = top.filter((s) => reg(s) === mr);
  const bw = (s) => G.stats.bw[s] || 0;
  const mb = Math.max(...t2.map(bw));
  return t2.filter((s) => bw(s) === mb);
}
export { clone, Z };
