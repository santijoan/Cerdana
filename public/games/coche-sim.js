// Úbeda al volante: simulació (física arcade del cotxe, anar a peu, trànsit i missions).
// No dibuixa res: coche-gfx.js en llegeix l'estat. Pas fix de 1/50 s (barat per a la tele antiga).
import { PTS } from './coche-data.js';
import { SUSPECTS } from '../shared/data.js';

export const STEP = 1 / 50;
const CAR_R = 0.92, CAR_OFF = 1.15;   // dos cercles per cotxe (davant i darrere)
const PED_R = 0.35;
const VMAX = 20, ACC = 7.5, BRAKE = 16, REV_MAX = 7, REV_ACC = 5;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angWrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const fwd = (a) => [Math.sin(a), Math.cos(a)];

function rngOf(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const TIME_SPD = 4.5; // m/s de mitjana que es dona per arribar (una família que no corre gaire, amb algun cop)
const RECADOS = ['el pan', 'los churros', 'el aceite de oliva', 'el periódico', 'unas flores para la abuela', 'el botijo', 'las gafas de la abuela', 'el hueso de Coco', 'unos pestiños', 'la lotería'];

// opts: { city, graph, map, drivers: [{ pid, tid, color, name, char }], practice, seed, Q }
export function createSim(opts) {
  const { city, graph, map, drivers, practice, Q } = opts;
  const R = rngOf(opts.seed || 1);
  const H = city.H;
  const sim = { t: 0, vehicles: [], players: [], olives: [], events: [], coco: null, practice: !!practice, free: !!opts.free, ended: false, R };

  // Sortida a l'atzar: un node del graf principal i, a partir d'ell, una cadena de trams gairebé rectes de
  // com a mínim 45 m, prou amples (≥ 5,5 m útils), sense parets a menys d'1,2 m del carril ni cotxes aparcats;
  // lluny de les vores del mapa, amb llocs coneguts a 120–650 m (missions justes) i lluny de les sortides recents.
  function pickStart(G, avoid) {
    const N = G.nodes, parked = map.parked || [], POIs = (map.poi || []).filter((p) => Number.isFinite(p.rx));
    const driveOK = (e) => e[2] >= 5.5 && e[3] !== 'ped' && G.main[e[0]];
    for (let tries = 0; tries < 600; tries++) {
      const a = Math.floor(R() * N.length); if (!G.main[a]) continue;
      const n0 = N[a];
      if (n0.x < city.minX + 80 || n0.x > city.maxX - 80 || n0.z < city.minZ + 80 || n0.z > city.maxZ - 80) continue;
      if (avoid.some((q) => Math.hypot(q.x - n0.x, q.z - n0.z) < (tries < 400 ? 160 : 60))) continue;
      const es = n0.e.filter(driveOK); if (!es.length) continue;
      let e = es[Math.floor(R() * es.length)], prev = a, cur = e[0];
      const h0 = Math.atan2(N[cur].x - n0.x, N[cur].z - n0.z);
      const pts = [[n0.x, n0.z]]; let L = 0, ok = true;
      while (ok) {
        L += Math.hypot(N[cur].x - N[prev].x, N[cur].z - N[prev].z); pts.push([N[cur].x, N[cur].z]);
        if (L >= 45) break;
        let best = null, bd = 0.3;
        for (const f of N[cur].e) { if (f[0] === prev || !driveOK(f)) continue; const d = Math.abs(angWrap(Math.atan2(N[f[0]].x - N[cur].x, N[f[0]].z - N[cur].z) - h0)); if (d < bd) { bd = d; best = f; } }
        if (!best) ok = false; else { prev = cur; cur = best[0]; }
      }
      if (!ok) continue;
      // carril lliure: el tram desplaçat 1,2 m a banda i banda no talla cap paret
      for (let i = 1; i < pts.length && ok; i++) {
        const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
        for (const o of [-1.2, 0, 1.2]) if (city.blocked(x0 + nx * o, z0 + nz * o, x1 + nx * o, z1 + nz * o) < 0.999) { ok = false; break; }
        if (ok && parked.some((p) => { const t = clamp(((p.x - x0) * (x1 - x0) + (p.z - z0) * (z1 - z0)) / (l * l), 0, 1); return Math.hypot(p.x - x0 - (x1 - x0) * t, p.z - z0 - (z1 - z0) * t) < 3.2; })) ok = false;
      }
      if (!ok) continue;
      const dP = POIs.map((p) => Math.hypot(p.rx - n0.x, p.rz - n0.z));
      if (dP.filter((d) => d > 100 && d < 650).length < 6 || dP.filter((d) => d > 60 && d < 300).length < 2) continue;
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const at = (s) => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
      const [x, z] = at(11), [lx, lz] = at(24);
      return { x, z, a: Math.atan2(lx - x, lz - z), chain: pts, at, node: a };
    }
    return null;
  }

  // ---- vehicles ----
  const addVeh = (x, z, a, color, kind) => {
    const v = { id: sim.vehicles.length, x, z, a, vx: 0, vz: 0, w: 0, steer: 0, spd: 0, lat: 0, wheel: 0, y: H(x, z), pitch: 0, roll: 0, color, kind, driver: null, dmg: 0, ai: null, horn: 0, brake: 0, smoke: 0, skid: 0, crashT: 0, stopT: 0 };
    sim.vehicles.push(v); return v;
  };
  const PARKED_COLORS = ['#f1f3f5', '#adb5bd', '#3b3b46', '#8d2b2b', '#2b4c8d', '#e9ecef', '#5c4033', '#c2a878', '#495057', '#1f5f3f'];
  // punt de sortida: el de sempre (pràctica) o un tram de carrer ample i recte triat a l'atzar (vegeu pickStart)
  const start = (opts.randomStart && pickStart(graph, opts.avoid || [])) || { x: map.spawn.x, z: map.spawn.z, a: map.spawn.a, chain: null };
  const sp = start;
  sim.start = { x: start.x, z: start.z, a: start.a };
  drivers.forEach((d, i) => {
    let x, z, a = start.a;
    if (start.chain) { [x, z] = start.at(i ? 3 : 11); } // per parelles, el segon cotxe surt just darrere (al mateix carril)
    else { const [fx, fz] = fwd(sp.a), side = i ? 3.2 : 0; x = sp.x + fz * side - fx * i * 2; z = sp.z - fx * side - fz * i * 2; }
    const v = addVeh(x, z, a, d.color, 'player');
    v.driver = d.pid;
    sim.players.push({ ...d, veh: v.id, own: v.id, ped: { x: v.x, z: v.z, a: v.a, y: v.y, vy: 0, jump: 0, walk: 0, spd: 0 }, mode: 0, pts: 0, missions: 0, olives: 0, visited: 0, coco: false, mission: null, drift: 0, lastE: null, lastJ: null, lastIn: null, msg: '', crashes: 0 });
  });
  for (const p of map.parked || []) if (!start.chain || Math.hypot(p.x - start.x, p.z - start.z) > 9) addVeh(p.x, p.z, p.a, PARKED_COLORS[Math.floor(R() * PARKED_COLORS.length)], 'parked');
  // trànsit: cotxes que van pels carrers del graf
  const G = graph;
  const mainNodes = G.nodes.map((_, i) => i).filter((i) => G.main[i] && G.nodes[i].e.length);
  const trafficOk = (e) => e[2] >= 5 && e[3] !== 'ped' && G.main[e[0]];
  const laneOf = (e) => Math.max(0, Math.min(1.4, e[2] / 2 - 1.1));
  let trafficTries = 0;
  for (let k = 0; k < Q.traffic && mainNodes.length; k++) {
    let a = mainNodes[Math.floor(R() * mainNodes.length)];
    for (let tries = 0; tries < 20 && Math.hypot(G.nodes[a].x - sp.x, G.nodes[a].z - sp.z) < 60; tries++) a = mainNodes[Math.floor(R() * mainNodes.length)];
    const okE = G.nodes[a].e.filter(trafficOk);
    if (!okE.length) { k--; if (++trafficTries > 400) break; continue; }
    const e = okE[Math.floor(R() * okE.length)];
    const v = addVeh(G.nodes[a].x, G.nodes[a].z, 0, PARKED_COLORS[Math.floor(R() * PARKED_COLORS.length)], 'ai');
    v.ai = { from: a, to: e[0], t: 0, wait: 0, stuck: 0, lane: laneOf(e) };
  }

  // ---- olives (es recullen passant-hi per sobre) ----
  const drv = (map.roads || []).filter((r) => r.t !== 'track' && r.t !== 'foot' && r.t !== 'steps');
  for (let tries = 0; sim.olives.length < 70 && tries < 2100; tries++) {
    const rd = drv[Math.floor(R() * drv.length)], k = Math.floor(R() * (rd.p.length / 2 - 1)) * 2, t = R();
    const x = rd.p[k] + (rd.p[k + 2] - rd.p[k]) * t, z = rd.p[k + 1] + (rd.p[k + 3] - rd.p[k + 1]) * t;
    if (Math.hypot(x - sp.x, z - sp.z) < 25) continue;
    if (sim.olives.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 30 * 30)) continue;
    sim.olives.push({ x, z, y: H(x, z), on: true, t: R() * 6 });
  }

  // ---- missions ----
  const POI = (map.poi || []).filter((p) => Number.isFinite(p.rx));
  const pedSpots = (map.roads || []).filter((r) => r.t === 'ped' || r.t === 'foot' || r.t === 'steps');
  const pathLen = (ax, az, bx, bz) => { const pth = G.path(G.nearest(ax, az), G.nearest(bx, bz)); if (!pth) return Math.hypot(bx - ax, bz - az) * 1.4; let L = 0; for (let i = 1; i < pth.length; i++) L += Math.hypot(G.nodes[pth[i]].x - G.nodes[pth[i - 1]].x, G.nodes[pth[i]].z - G.nodes[pth[i - 1]].z); return L; };
  // lloc conegut a min–max m en línia recta; d'entre uns quants, el primer que no faci una volta exagerada pels
  // carrers (ruta ≤ 2× max); si no n'hi ha cap a la distància demanada, els més pròxims a aquesta distància
  const pickPoi = (x, z, min, max, not) => {
    const dist = (p) => Math.hypot(p.rx - x, p.rz - z);
    let c = POI.filter((p) => p !== not && dist(p) > min && dist(p) < max);
    if (!c.length) c = POI.filter((p) => p !== not).sort((a, b) => Math.abs(dist(a) - (min + max) / 2) - Math.abs(dist(b) - (min + max) / 2)).slice(0, 3);
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    let best = c[0], bl = Infinity;
    for (const p of c.slice(0, 5)) { const L = pathLen(x, z, p.rx, p.rz); if (L <= max * 2) return p; if (L < bl) { bl = L; best = p; } }
    return best;
  };
  // l'ordre de les missions canvia a cada partida i a cada torn (la llavor hi és)
  let kindIx = 0;
  const KINDS = ['taxi', 'recado', 'taxi', 'carrera', 'taxi', 'coco'];
  for (let i = KINDS.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [KINDS[i], KINDS[j]] = [KINDS[j], KINDS[i]]; }
  if (KINDS[0] === 'coco') [KINDS[0], KINDS[1]] = [KINDS[1], KINDS[0]]; // Coco no surt d'entrada
  function newMission(pl) {
    const pos = posOf(pl);
    let kind = KINDS[kindIx++ % KINDS.length];
    if (kind === 'coco' && (sim.coco || drivers.length > 1 && sim.players.some((o) => o !== pl && o.mission?.kind === 'coco'))) kind = 'taxi';
    const m = { kind, step: 0, t0: sim.t };
    if (kind === 'taxi') {
      const fam = SUSPECTS.filter((s) => s.id !== 'coco' && s.id !== pl.char);
      const who = fam[Math.floor(R() * fam.length)];
      const A = pickPoi(pos.x, pos.z, 60, 260), B = pickPoi(A.rx, A.rz, 150, 450, A);
      Object.assign(m, { who: who.id, whoName: who.name, A, B, tx: A.rx, tz: A.rz });
      // temps per tram: ara només fins a recollir-la; en pujar-hi se'n suma per al segon tram (vegeu addTime)
      m.budget = pathLen(pos.x, pos.z, A.rx, A.rz) / TIME_SPD + 30;
      m.text = `🚕 Recoge a ${who.name} en ${A.n}`;
    } else if (kind === 'recado') {
      const thing = RECADOS[Math.floor(R() * RECADOS.length)];
      // un carrer de vianants (on el cotxe no cap bé) a prop d'un lloc conegut
      const A = pickPoi(pos.x, pos.z, 100, 450);
      let best = null, bd = 1e9;
      // carrers de vianants/escales (on el cotxe no cap) a 15–80 m del punt on es pot aparcar, lluny de les parets
      const clear = (x, z) => { let ok = true; city.near(x, z, 1, (x1, z1, x2, z2) => { const ex = x2 - x1, ez = z2 - z1, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - x1) * ex + (z - z1) * ez) / L2)); if (Math.hypot(x - x1 - ex * t, z - z1 - ez * t) < 1) ok = false; }); return ok; };
      for (const rd of pedSpots) {
        if (rd.t !== 'foot' && rd.t !== 'steps' && rd.w >= 3) continue;
        for (let i = 0; i < rd.p.length; i += 2) { const d = Math.hypot(rd.p[i] - A.rx, rd.p[i + 1] - A.rz); const sc = Math.abs(d - 40); if (d > 15 && d < 80 && sc < bd && clear(rd.p[i], rd.p[i + 1])) { bd = sc; best = [rd.p[i], rd.p[i + 1]]; } }
      }
      if (!best) for (const rd of pedSpots) for (let i = 0; i < rd.p.length; i += 2) { const d = Math.hypot(rd.p[i] - A.rx, rd.p[i + 1] - A.rz); if (d > 12 && d < bd + 40 && d < 150 && clear(rd.p[i], rd.p[i + 1])) { bd = d - 40; best = [rd.p[i], rd.p[i + 1]]; } }
      const [tx, tz] = best || [A.rx + 6, A.rz];
      Object.assign(m, { thing, A, tx, tz, foot: true });
      m.budget = pathLen(pos.x, pos.z, A.rx, A.rz) / TIME_SPD + Math.hypot(tx - A.rx, tz - A.rz) / 1.8 + 50;
      m.text = `🛍️ Ve a pie a por ${thing} (cerca de ${A.n})`;
    } else if (kind === 'carrera') {
      const B = pickPoi(pos.x, pos.z, 380, 850);
      const pth = G.path(G.nearest(pos.x, pos.z), G.nearest(B.rx, B.rz)) || [];
      const cps = [];
      let acc = 0;
      for (let i = 1; i < pth.length; i++) { acc += Math.hypot(G.nodes[pth[i]].x - G.nodes[pth[i - 1]].x, G.nodes[pth[i]].z - G.nodes[pth[i - 1]].z); if (acc > 110) { cps.push([G.nodes[pth[i]].x, G.nodes[pth[i]].z]); acc = 0; } }
      cps.push([B.rx, B.rz]);
      const list = cps.slice(-6);
      Object.assign(m, { B, cps: list, tx: list[0][0], tz: list[0][1] });
      m.budget = pathLen(pos.x, pos.z, list[0][0], list[0][1]) / TIME_SPD + 25; // cada aro en suma més
      m.text = `🏁 Carrera hasta ${B.n}: ¡pasa por los aros!`;
    } else {
      // Coco s'escapa: surt a un node a 120–260 m
      const cand = mainNodes.filter((i) => { const d = Math.hypot(G.nodes[i].x - pos.x, G.nodes[i].z - pos.z); return d > 120 && d < 260; });
      const n0 = cand.length ? cand[Math.floor(R() * cand.length)] : mainNodes[0];
      sim.coco = { x: G.nodes[n0].x, z: G.nodes[n0].z, a: 0, from: n0, to: G.nodes[n0].e[0][0], t: 0, spd: 3, y: 0, owner: pl.pid, bark: 0 };
      Object.assign(m, { tx: sim.coco.x, tz: sim.coco.z });
      m.budget = 95;
      m.text = '🐩 ¡Coco se ha escapado! ¡Atrápalo!';
      sim.events.push({ k: 'cocoStart', pid: pl.pid });
    }
    m.budget = Math.round(clamp(m.budget, 40, 200));
    pl.mission = m;
    pl.route = null; pl.routeT = -9; pl.nav = null;
    sim.events.push({ k: 'newMission', pid: pl.pid, text: m.text });
  }
  const posOf = (pl) => (pl.mode ? pl.ped : sim.vehicles[pl.veh]);
  // en arribar a cada punt (recollir, aro, encàrrec fet) es dona temps per al tram següent
  function addTime(pl, sec) {
    const m = pl.mission, add = Math.round(clamp(sec, 10, 150));
    m.budget = Math.min(m.budget + add, sim.t - m.t0 + 240);
    sim.events.push({ k: 'time', pid: pl.pid, s: add });
  }

  function finishMission(pl, ok, extra = 0) {
    const m = pl.mission;
    if (ok) {
      const left = Math.max(0, m.budget - (sim.t - m.t0));
      const pts = (m.kind === 'coco' ? PTS.coco : PTS.mission) + Math.round(left * PTS.perSecLeft) + extra;
      pl.pts += pts; pl.missions++;
      if (m.kind === 'coco') pl.coco = true;
      sim.events.push({ k: 'missionDone', pid: pl.pid, pts, kind: m.kind, who: m.whoName });
    } else sim.events.push({ k: 'missionFail', pid: pl.pid, kind: m.kind });
    if (m.kind === 'coco') sim.coco = null;
    pl.mission = null;
    pl.nextMissionAt = sim.t + 1.6;
  }

  // passeig lliure: el pilot tria un destí al mòbil; en arribar-hi, es queda sense destí (no hi ha res a perdre)
  sim.setDest = (pid, poi) => {
    const pl = sim.players.find((p) => p.pid === pid); if (!pl) return;
    pl.mission = poi ? { kind: 'dest', step: 0, t0: sim.t, budget: 1e9, tx: poi.rx, tz: poi.rz, poi, text: `📍 Ve a ${poi.n}` } : null;
    pl.route = null; pl.routeT = -9; pl.nav = null;
  };
  function missionStep(pl) {
    if (sim.practice) return;
    if (sim.free) {
      const m = pl.mission; if (!m) return;
      const pos = posOf(pl);
      if (Math.hypot(pos.x - m.tx, pos.z - m.tz) < 14) { pl.visited++; sim.events.push({ k: 'arrived', pid: pl.pid, name: m.poi.n }); pl.mission = null; pl.nav = null; }
      return;
    }
    if (!pl.mission) { if (sim.t >= (pl.nextMissionAt || 0)) newMission(pl); return; }
    const m = pl.mission, pos = posOf(pl);
    const inCar = !pl.mode, veh = inCar ? sim.vehicles[pl.veh] : null, spd = veh ? Math.hypot(veh.vx, veh.vz) : 0;
    const d = Math.hypot(pos.x - m.tx, pos.z - m.tz);
    m.hint = '';
    if (sim.t - m.t0 > m.budget) return finishMission(pl, false);
    if (m.kind === 'taxi') {
      if (d < 11 && inCar && spd < 4) {
        if (m.step === 0) { m.step = 1; addTime(pl, pathLen(m.A.rx, m.A.rz, m.B.rx, m.B.rz) / TIME_SPD + 20); m.tx = m.B.rx; m.tz = m.B.rz; m.text = `🚕 Lleva a ${m.whoName} a ${m.B.n}`; pl.route = null; sim.events.push({ k: 'board', pid: pl.pid, who: m.whoName }); }
        else finishMission(pl, true);
      } else if (d < 11 && !inCar && m.step === 0) m.hint = '¡Sube al coche para recogerla!';
    } else if (m.kind === 'recado') {
      if (m.step === 0 && d < 3.2 && !inCar) { m.step = 1; const own = sim.vehicles[pl.own]; addTime(pl, Math.hypot(own.x - pos.x, own.z - pos.z) / 1.8 + 15); m.tx = own.x; m.tz = own.z; m.text = `🛍️ ¡Ya tienes ${m.thing}! Vuelve a un coche`; pl.route = null; sim.events.push({ k: 'pickup', pid: pl.pid }); }
      else if (m.step === 0 && d < 12 && inCar) m.hint = '🚪 ¡Bájate del coche! Esto se hace a pie';
      else if (m.step === 1) { if (inCar) finishMission(pl, true); else { const own = sim.vehicles[pl.own]; m.tx = own.x; m.tz = own.z; } }
    } else if (m.kind === 'carrera') {
      if (inCar && d < 12) {
        pl.pts += 30; sim.events.push({ k: 'ring', pid: pl.pid, pts: 30 });
        m.step++;
        if (m.step >= m.cps.length) finishMission(pl, true);
        else { addTime(pl, pathLen(m.tx, m.tz, m.cps[m.step][0], m.cps[m.step][1]) / TIME_SPD + 10); m.tx = m.cps[m.step][0]; m.tz = m.cps[m.step][1]; pl.route = null; }
      }
    } else if (m.kind === 'coco' && sim.coco) {
      m.tx = sim.coco.x; m.tz = sim.coco.z;
      if (d < (inCar ? 5.5 : 2.8)) finishMission(pl, true);
    }
  }

  // ---- Coco corre pels carrers, fugint del pilot ----
  function cocoStep(dt) {
    const c = sim.coco; if (!c) return;
    const owner = sim.players.find((p) => p.pid === c.owner); if (!owner) return;
    const pos = posOf(owner), d = Math.hypot(pos.x - c.x, pos.z - c.z);
    const young = owner.mission && sim.t - owner.mission.t0 < 10; // els primers 10 s, Coco va més a poc a poc
    const target = d < 35 ? (young ? 4 : 6) : d < 80 ? 4.2 : 2.2;
    c.spd += (target - c.spd) * Math.min(1, dt * 2);
    const A = G.nodes[c.from], B = G.nodes[c.to], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
    c.t += c.spd * dt / L;
    if (c.t >= 1) {
      // tria el carrer que l'allunya més del pilot (amb una mica d'atzar)
      let best = null, bs = -1e9;
      for (const [n, , w] of B.e) { if ((n === c.from || w < 4) && B.e.length > 1) continue; const N = G.nodes[n]; const s = Math.hypot(N.x - pos.x, N.z - pos.z) + R() * 25; if (s > bs) { bs = s; best = n; } }
      c.from = c.to; c.to = best ?? c.from; c.t = 0;
    }
    const A2 = G.nodes[c.from], B2 = G.nodes[c.to];
    c.x = A2.x + (B2.x - A2.x) * c.t; c.z = A2.z + (B2.z - A2.z) * c.t; c.y = H(c.x, c.z);
    c.a = Math.atan2(B2.x - A2.x, B2.z - A2.z);
    c.bark -= dt; if (d < 30 && c.bark < 0) { c.bark = 1.5 + R() * 2; sim.events.push({ k: 'bark', x: c.x, z: c.z }); }
  }

  // ---- física ----
  function collideWalls(o, r, onHit) {
    city.near(o.x, o.z, r + 0.5, (x1, z1, x2, z2) => {
      const ex = x2 - x1, ez = z2 - z1, L2 = ex * ex + ez * ez || 1;
      const t = clamp(((o.x - x1) * ex + (o.z - z1) * ez) / L2, 0, 1);
      const cx = x1 + ex * t, cz = z1 + ez * t, dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return;
      const d = Math.sqrt(d2) || 1e-4, nx = d2 > 1e-8 ? dx / d : -ez / Math.sqrt(L2), nz = d2 > 1e-8 ? dz / d : ex / Math.sqrt(L2);
      o.x += nx * (r - d); o.z += nz * (r - d);
      onHit?.(nx, nz);
    });
    // límits del mapa
    const m = 4;
    if (o.x < city.minX + m) { o.x = city.minX + m; onHit?.(1, 0); }
    if (o.x > city.maxX - m) { o.x = city.maxX - m; onHit?.(-1, 0); }
    if (o.z < city.minZ + m) { o.z = city.minZ + m; onHit?.(0, 1); }
    if (o.z > city.maxZ - m) { o.z = city.maxZ - m; onHit?.(0, -1); }
  }

  function vehStep(v, inp, dt) {
    const [fx, fz] = fwd(v.a), rx = fz, rz = -fx;
    let vf = v.vx * fx + v.vz * fz, vr = v.vx * rx + v.vz * rz;
    const surf = city.surfaceAt(v.x, v.z);
    const rough = surf === 'dirt' ? 1 : surf === 'cobble' ? 0.35 : 0;
    const g = inp ? inp.g : 0, b = inp ? inp.b : 0, hb = inp ? inp.h : 0;
    const dmgK = 1 - v.dmg / 260;
    // motor i fre
    if (g > 0) vf += ACC * g * dmgK * (1 - Math.max(0, vf) / (VMAX * (1 - rough * 0.25))) * dt * (vf < -0.5 ? 2.2 : 1);
    if (b > 0) { if (vf > 0.6) vf -= BRAKE * b * dt; else vf = Math.max(-REV_MAX, vf - REV_ACC * b * dt); }
    v.brake = b > 0 && vf > 0.6 ? 1 : 0;
    // fregament, resistència i pendent (Úbeda és un turó!)
    vf -= vf * (0.08 + rough * 0.35) * dt + Math.sign(vf) * Math.min(Math.abs(vf), (g || b ? 0.3 : 1.6) * dt);
    const e = 1.6, slope = (H(v.x + fx * e, v.z + fz * e) - H(v.x - fx * e, v.z - fz * e)) / (2 * e);
    vf -= 9.8 * slope * 1.0 * dt; // les costes d'Úbeda es noten
    if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);
    // adherència lateral: amb el fre de mà, derrapa
    const grip = hb ? 1.6 : (surf === 'dirt' ? 4.5 : surf === 'cobble' ? 7 : 9);
    vr *= Math.exp(-grip * dt);
    // direcció: com més de pressa, menys gira (i al revés si va enrere)
    //  · corba de resposta segons la velocitat: de pressa, els tocs petits del dit giren menys (el volant
    //    sencer continua sent tot el gir); a poc a poc, resposta lineal per maniobrar als carrerons
    //  · el volant torna al centre més de pressa que no gira (no es queda "enganxat" en deixar-lo anar)
    //  · gir limitat per l'adherència (~1 g): a 70 km/h ja no fa una corba de 10 m que fa trompar el cotxe
    const sp = Math.abs(vf);
    let target = inp ? clamp(inp.x, -1, 1) : 0;
    target = Math.sign(target) * Math.pow(Math.abs(target), 1 + 0.7 * Math.min(1, sp / 18));
    const back = Math.abs(target) < Math.abs(v.steer) || target * v.steer < 0;
    v.steer += (target - v.steer) * Math.min(1, dt * (back ? 14 : 10));
    const steerMax = 0.62 / (1 + sp / 14);
    let yawRate = -(vf / 2.6) * Math.tan(v.steer * steerMax) * (hb ? 1.35 : 1); // a creix cap a l'esquerra
    const wLim = (hb ? 16 : rough > 0.9 ? 7.5 : 10) / Math.max(2.5, sp);
    yawRate = clamp(yawRate, -wLim, wLim);
    v.w += (yawRate - v.w) * Math.min(1, dt * (hb ? 4 : 10));
    v.a = angWrap(v.a + v.w * dt);
    // derrapada: part de la velocitat de gir es converteix en lliscament
    vr += -v.w * vf * (hb ? 0.09 : 0.02) * dt * 10;
    const [fx2, fz2] = fwd(v.a);
    v.vx = fx2 * vf + fz2 * vr; v.vz = fz2 * vf - fx2 * vr;
    v.x += v.vx * dt; v.z += v.vz * dt;
    v.spd = vf; v.lat = vr;
    v.wheel += vf * dt / 0.33;
    v.skid = Math.abs(vr) > 2.6 && sp > 5 ? Math.min(1, (Math.abs(vr) - 2.6) / 4) : (b > 0 && sp > 12 ? 0.5 : 0);
    v.rough = rough;
  }

  function vehCollide(v) {
    const [fx, fz] = fwd(v.a);
    let impact = 0;
    for (const s of [CAR_OFF, -CAR_OFF]) {
      const o = { x: v.x + fx * s, z: v.z + fz * s };
      collideWalls(o, CAR_R, (nx, nz) => {
        const vn = v.vx * nx + v.vz * nz;
        if (vn < 0) { v.vx -= 1.3 * vn * nx; v.vz -= 1.3 * vn * nz; v.vx *= 0.9; v.vz *= 0.9; impact = Math.max(impact, -vn); v.w += (s > 0 ? 1 : -1) * (fx * nz - fz * nx) * -vn * 0.08; }
      });
      v.x = o.x - fx * s; v.z = o.z - fz * s;
    }
    return impact;
  }

  function vehVeh() {
    const V = sim.vehicles;
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const a = V[i], b = V[j];
      const dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > 36) continue;
      const [afx, afz] = fwd(a.a), [bfx, bfz] = fwd(b.a);
      for (const sa of [CAR_OFF, -CAR_OFF]) for (const sb of [CAR_OFF, -CAR_OFF]) {
        const ax = a.x + afx * sa, az = a.z + afz * sa, bx = b.x + bfx * sb, bz = b.z + bfz * sb;
        const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), min = CAR_R * 2;
        if (d >= min || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, pen = min - d;
        const ma = a.ai ? 6 : a.kind === 'parked' ? 2 : 1, mb = b.ai ? 6 : b.kind === 'parked' ? 2 : 1, ta = mb / (ma + mb), tb = ma / (ma + mb);
        if (!a.ai) { a.x -= nx * pen * ta; a.z -= nz * pen * ta; }
        if (!b.ai) { b.x += nx * pen * tb; b.z += nz * pen * tb; }
        const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (rv < 0) {
          const jimp = -1.25 * rv / (1 / ma + 1 / mb);
          if (!a.ai) { a.vx -= jimp / ma * nx; a.vz -= jimp / ma * nz; }
          if (!b.ai) { b.vx += jimp / mb * nx; b.vz += jimp / mb * nz; }
          if (a.ai) a.ai.wait = 2.5; if (b.ai) b.ai.wait = 2.5;
          const hit = -rv;
          if (hit > 3) sim.events.push({ k: 'bump', x: (ax + bx) / 2, z: (az + bz) / 2, v: hit, pid: a.driver || b.driver });
          if (hit > 5) { for (const c of [a, b]) if (c.driver) crash(c, hit); }
        }
      }
    }
  }

  function crash(v, imp) {
    const pl = sim.players.find((p) => p.pid === v.driver);
    if (v.crashT > 0) return;
    v.crashT = 0.6;
    v.dmg = Math.min(100, v.dmg + imp * 1.6);
    sim.events.push({ k: 'crash', pid: v.driver, v: imp, x: v.x, z: v.z });
    if (pl && !sim.practice && !sim.free && imp > 6.5) { pl.pts = Math.max(0, pl.pts + PTS.crash); pl.crashes++; sim.events.push({ k: 'penalty', pid: pl.pid, pts: PTS.crash }); }
  }

  // trànsit: segueix el graf a velocitat de ciutat, es para davant dels jugadors
  function aiStep(v, dt) {
    const ai = v.ai, A = G.nodes[ai.from], B = G.nodes[ai.to];
    const L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
    let target = 7;
    if (ai.wait > 0) { ai.wait -= dt; target = 0; }
    // encallat més de 4 s (cara a cara amb algú): fa mitja volta
    if (v.spd < 0.3) ai.stuck += dt; else ai.stuck = 0;
    if (ai.stuck > 4) { ai.stuck = 0; ai.wait = 0; [ai.from, ai.to] = [ai.to, ai.from]; ai.t = 1 - ai.t; } // el gir es fa a poc a poc
    const [fx, fz] = fwd(v.a);
    for (const o of sim.vehicles) { if (o === v) continue; const dx = o.x - v.x, dz = o.z - v.z, d = Math.hypot(dx, dz); if (d < 9 && (dx * fx + dz * fz) / (d || 1) > 0.75) { target = 0; if (o.driver && d < 7) v.horn = 0.4; } }
    for (const pl of sim.players) if (pl.mode) { const dx = pl.ped.x - v.x, dz = pl.ped.z - v.z, d = Math.hypot(dx, dz); if (d < 8 && (dx * fx + dz * fz) / (d || 1) > 0.6) target = 0; }
    v.spd += (target - v.spd) * Math.min(1, dt * (target < v.spd ? 3 : 1));
    ai.t += v.spd * dt / L;
    if (ai.t >= 1) {
      const opts = B.e.filter((e) => e[0] !== ai.from && trafficOk(e));
      const e = opts.length ? opts[Math.floor(R() * opts.length)] : B.e.find((x) => x[0] === ai.from) || B.e[0];
      ai.from = ai.to; ai.to = e[0]; ai.t = 0; ai.lane = laneOf(e);
    }
    const A2 = G.nodes[ai.from], B2 = G.nodes[ai.to], L2 = Math.hypot(B2.x - A2.x, B2.z - A2.z) || 1;
    const dx = (B2.x - A2.x) / L2, dz = (B2.z - A2.z) / L2;
    const tx = A2.x + (B2.x - A2.x) * ai.t + dz * ai.lane, tz = A2.z + (B2.z - A2.z) * ai.t - dx * ai.lane;
    const ta = Math.atan2(dx, dz);
    v.a = angWrap(v.a + angWrap(ta - v.a) * Math.min(1, dt * 5));
    v.vx = Math.sin(v.a) * v.spd; v.vz = Math.cos(v.a) * v.spd; // velocitat real (per als xocs), sense salts
    v.x += (tx - v.x) * Math.min(1, dt * 3); v.z += (tz - v.z) * Math.min(1, dt * 3);
    v.wheel += v.spd * dt / 0.33;
    v.horn = Math.max(0, v.horn - dt);
  }

  function pedStep(pl, inp, dt, camYaw) {
    const p = pl.ped;
    const ix = inp ? inp.x : 0, iy = inp ? inp.y : 0, run = inp && inp.g > 0;
    const m = Math.min(1, Math.hypot(ix, iy));
    // el joystick és relatiu a la càmera: amunt = endavant
    const ca = camYaw, sx = Math.sin(ca), cz = Math.cos(ca);
    const wx = -iy * sx - ix * cz, wz = -iy * cz + ix * sx; // dreta de la càmera = (-cos, sin)
    const spd = m * (run ? 6.2 : 2.6);
    if (m > 0.05) { const ta = Math.atan2(wx, wz); p.a = angWrap(p.a + angWrap(ta - p.a) * Math.min(1, dt * 12)); }
    const nl = Math.hypot(wx, wz) || 1;
    p.x += wx / nl * spd * dt; p.z += wz / nl * spd * dt; p.spd = spd;
    p.walk += spd * dt * 2.2;
    collideWalls(p, PED_R);
    for (const v of sim.vehicles) for (const s of [CAR_OFF, -CAR_OFF]) { const [fx, fz] = fwd(v.a); const cx = v.x + fx * s, cz2 = v.z + fz * s, dx = p.x - cx, dz = p.z - cz2, d = Math.hypot(dx, dz), min = CAR_R + PED_R; if (d < min && d > 1e-4) { p.x = cx + dx / d * min; p.z = cz2 + dz / d * min; } }
    // salt
    const g0 = H(p.x, p.z);
    if (p.jump > 0 || p.y > g0 + 0.01) { p.vy -= 22 * dt; p.y += p.vy * dt; if (p.y <= g0) { p.y = g0; p.vy = 0; p.jump = 0; } }
    else p.y = g0;
  }

  // porta: baixar o pujar (al cotxe més proper que no condueixi ningú)
  function door(pl) {
    if (!pl.mode) {
      const v = sim.vehicles[pl.veh];
      if (Math.hypot(v.vx, v.vz) > 3) { pl.wantOut = true; return; } // primer frena i després baixa
      const [fx, fz] = fwd(v.a);
      for (const s of [1, -1]) {
        const x = v.x - fz * 1.7 * s, z = v.z + fx * 1.7 * s;
        if (city.blocked(v.x, v.z, x, z) < 1) continue;
        pl.ped.x = x; pl.ped.z = z; pl.ped.a = v.a; pl.ped.y = H(x, z); pl.ped.vy = 0;
        pl.mode = 1; v.driver = null; v.kind = 'parked'; v.ai = null;
        sim.events.push({ k: 'out', pid: pl.pid });
        return;
      }
      pl.ped.x = v.x; pl.ped.z = v.z; pl.ped.a = v.a; pl.ped.y = H(v.x, v.z) + 1.6; pl.ped.vy = 2; pl.ped.jump = 1; pl.mode = 1; // surt pel sostre v.driver = null; v.kind = 'parked'; sim.events.push({ k: 'out', pid: pl.pid });
    } else {
      let best = null, bd = 3.6;
      for (const v of sim.vehicles) { if (v.driver) continue; const d = Math.hypot(v.x - pl.ped.x, v.z - pl.ped.z); if (d < bd) { bd = d; best = v; } }
      if (!best) { sim.events.push({ k: 'noCar', pid: pl.pid }); return; }
      if (best.ai) { best.ai = null; sim.events.push({ k: 'steal', pid: pl.pid }); }
      best.driver = pl.pid; best.kind = 'player'; pl.veh = best.id; pl.own = best.id; pl.mode = 0;
      sim.events.push({ k: 'in', pid: pl.pid });
    }
  }

  // ---- pas de simulació ----
  // inputs: pid → { x, y, g, b, h, k, e, j, at }; camYaw: pid → angle de la càmera
  sim.step = (dt, inputs, camYaw) => {
    sim.t += dt;
    for (const pl of sim.players) {
      const inp = inputs[pl.pid];
      const fresh = inp && performance.now() - inp.at < 2500 ? inp : null; // si el mòbil calla, no es queda accelerant
      if (inp) {
        if (pl.lastE === null) pl.lastE = inp.e; else if (inp.e !== pl.lastE) { pl.lastE = inp.e; door(pl); }
        if (pl.lastJ === null) pl.lastJ = inp.j; else if (inp.j !== pl.lastJ) { pl.lastJ = inp.j; if (pl.mode && pl.ped.jump === 0) { pl.ped.jump = 1; pl.ped.vy = 7; sim.events.push({ k: 'jump', pid: pl.pid }); } }
      }
      if (!pl.mode) {
        const v = sim.vehicles[pl.veh];
        if (pl.wantOut) { if (Math.hypot(v.vx, v.vz) < 3) { pl.wantOut = false; door(pl); continue; } }
        vehStep(v, pl.wantOut ? { x: fresh?.x || 0, g: 0, b: 1, h: 0 } : fresh, dt);
        v.horn = fresh && fresh.k ? 1 : 0;
        const imp = vehCollide(v);
        if (imp > 5) crash(v, imp); else if (imp > 2) sim.events.push({ k: 'scrape', pid: pl.pid, v: imp });
        v.crashT = Math.max(0, v.crashT - dt);
        pl.ped.x = v.x; pl.ped.z = v.z;
        // derrapada → punts
        if (!sim.practice && !sim.free) {
          if (v.skid > 0.4 && Math.abs(v.spd) > 7) pl.drift += dt;
          else if (pl.drift > 0) { if (pl.drift > 0.9) { const n = Math.round(pl.drift * 12) * PTS.drift; pl.pts += n; sim.events.push({ k: 'drift', pid: pl.pid, pts: n }); } pl.drift = 0; }
        }
      } else pedStep(pl, fresh, dt, camYaw?.[pl.pid] ?? pl.ped.a);
      // olives
      const pos = posOf(pl), rr = pl.mode ? 1.6 : 2.6;
      for (const o of sim.olives) if (o.on && Math.abs(o.x - pos.x) < rr && Math.abs(o.z - pos.z) < rr) { o.on = false; o.back = sim.t + 45; if (!sim.practice) { if (!sim.free) pl.pts += PTS.olive; pl.olives++; } sim.events.push({ k: 'olive', pid: pl.pid, x: o.x, z: o.z }); }
      missionStep(pl);
    }
    for (const o of sim.olives) if (!o.on && sim.t > o.back) o.on = true;
    // vehicles sense pilot: van frenant (i els aparcats que s'empenyen)
    for (const v of sim.vehicles) {
      if (v.ai) { aiStep(v, dt); continue; }
      if (v.driver) continue;
      const k = Math.exp(-(v.kind === 'parked' ? 3 : 1.2) * dt); v.vx *= k; v.vz *= k; v.w *= k;
      v.x += v.vx * dt; v.z += v.vz * dt; v.a = angWrap(v.a + v.w * dt);
      if (Math.abs(v.vx) + Math.abs(v.vz) > 0.05) vehCollide(v);
      v.spd = Math.hypot(v.vx, v.vz); v.skid = 0; v.brake = 0;
    }
    vehVeh();
    cocoStep(dt);
  };

  // posició i inclinació visual dels vehicles (s'interpola amb el relleu; només per dibuixar)
  sim.pose = (v, dt) => {
    const [fx, fz] = fwd(v.a), rx = fz, rz = -fx;
    const hf = H(v.x + fx * 1.3, v.z + fz * 1.3), hb = H(v.x - fx * 1.3, v.z - fz * 1.3), hl = H(v.x - rx * 0.8, v.z - rz * 0.8), hr = H(v.x + rx * 0.8, v.z + rz * 0.8);
    const k = Math.min(1, dt * 12);
    v.y += ((hf + hb + hl + hr) / 4 - v.y) * k;
    v.pitch += (Math.atan2(hf - hb, 2.6) - v.pitch) * k;
    v.roll += (Math.atan2(hr - hl, 1.6) + clamp(-(v.lat || 0) * 0.012 - (v.w || 0) * Math.abs(v.spd || 0) * 0.004, -0.08, 0.08) - v.roll) * k;
  };

  // ---- GPS ----
  // La ruta surt del tram de carrer on és el cotxe (tenint en compte cap on mira: fer mitja volta costa) i
  // arriba al tram de l'objectiu. Es recalcula només si l'objectiu es mou, si et surts de la ruta (>14 m)
  // o, per a Coco, cada mig segon. Cada fotograma es projecta la posició sobre la ruta: d'aquí surten
  // el punt cap on apunta la fletxa, el proper gir (direcció i distància) i els metres que falten.
  const headingOf = (pl) => (pl.mode ? pl.ped.a : sim.vehicles[pl.veh].a);
  const visible = (x, z, px, pz) => city.blocked(x, z, px, pz) > 0.98;
  function planRoute(pl) {
    const pos = posOf(pl), m = pl.mission, tx = m.tx, tz = m.tz;
    const v = pl.mode ? null : sim.vehicles[pl.veh], moving = v && Math.abs(v.spd) > 1.5;
    const [hx, hz] = fwd(headingOf(pl));
    // fins a 3 trams de sortida (els que es veuen des del cotxe, sense parets pel mig)
    let starts = (G.nearestEdges ? G.nearestEdges(pos.x, pos.z, 40) : []).filter((e) => e.d < 6 || visible(pos.x, pos.z, e.px, e.pz)).slice(0, 3);
    const goalsE = (G.nearestEdges ? G.nearestEdges(tx, tz, 60) : []).slice(0, 2);
    const seeds = [], goals = [];
    for (const e of starts) {
      const off = e.d * 1.5;
      for (const [n, along] of [[e.a, e.t * e.L], [e.b, (1 - e.t) * e.L]]) {
        const N = G.nodes[n], dx = N.x - e.px, dz = N.z - e.pz, dl = Math.hypot(dx, dz);
        // anar cap enrere vol dir fer mitja volta: penalització (més si va de pressa)
        const back = dl > 0.5 && (dx * hx + dz * hz) / dl < -0.3 ? (moving ? 30 + Math.abs(v.spd) * 2 : 12) : 0;
        seeds.push([n, along + off + back, e]);
      }
    }
    for (const e of goalsE) { const tail = Math.hypot(tx - e.px, tz - e.pz); goals.push([e.a, e.t * e.L + tail, e], [e.b, (1 - e.t) * e.L + tail, e]); }
    let res = null;
    if (seeds.length && goals.length && G.pathMulti) res = G.pathMulti(seeds.map(([n, c]) => [n, c]), goals.map(([n, c]) => [n, c]), tx, tz);
    else { const a = G.nearest(pos.x, pos.z), b = G.nearest(tx, tz), p2 = G.path(a, b); if (p2) res = { nodes: p2, cost: 0 }; }
    const pts = [[pos.x, pos.z]];
    if (res && res.nodes.length) {
      const n0 = res.nodes[0], s = seeds.find(([n]) => n === n0);
      if (s) pts.push([s[2].px, s[2].pz]);
      for (const n of res.nodes) pts.push([G.nodes[n].x, G.nodes[n].z]);
      const nl = res.nodes[res.nodes.length - 1], g = goals.filter(([n]) => n === nl).sort((p, q) => p[1] - q[1])[0];
      if (g) pts.push([g[2].px, g[2].pz]);
      // mateix tram (o el tram del costat) que l'objectiu i a la vista: directe
      const direct = Math.hypot(tx - pos.x, tz - pos.z);
      if (direct < 35 && visible(pos.x, pos.z, tx, tz) && res.cost > direct * 1.6) pts.length = 1;
    }
    pts.push([tx, tz]);
    // treu punts repetits i fa la taula de distàncies acumulades
    const P = [pts[0]]; for (let i = 1; i < pts.length; i++) { const q = P[P.length - 1]; if (Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]) > 0.3) P.push(pts[i]); }
    if (P.length === 1) P.push([tx + 0.01, tz]);
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    pl.nav = { pts: P, cum, seg: 1, tx, tz, t: sim.t, offT: null, s: 0, L: cum[cum.length - 1] };
    pl.route = P;
    pl.routeT = sim.t;
    return pl.nav;
  }
  // punt a la distància s de la ruta
  const atS = (N, s) => {
    const { pts, cum } = N; if (s <= 0) return pts[0]; if (s >= N.L) return pts[pts.length - 1];
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  };
  const bear = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  // estat del GPS per a un jugador (es pot cridar cada fotograma; barat)
  sim.nav = (pl) => {
    const m = pl.mission; if (!m || sim.practice) { pl.nav = null; return null; }
    const pos = posOf(pl);
    let N = pl.nav;
    const moved = N && Math.hypot(N.tx - m.tx, N.tz - m.tz) > (m.kind === 'coco' ? 4 : 1);
    if (!N || moved && (m.kind !== 'coco' || sim.t - N.t > 0.5) || N.offT != null && sim.t - N.offT > 0.6 && sim.t - N.t > 1) N = planRoute(pl);
    if (N.calcT === sim.t && N.calcX === pos.x && N.calcZ === pos.z) return N;
    N.calcT = sim.t; N.calcX = pos.x; N.calcZ = pos.z;
    // projecció sobre la ruta (finestra al voltant del tram actual)
    const { pts, cum } = N;
    let best = 1e9, bs = N.s, bseg = N.seg;
    const i0 = Math.max(1, N.seg - 1), i1 = Math.min(pts.length - 1, N.seg + 12);
    for (let i = i0; i <= i1; i++) {
      const A = pts[i - 1], B = pts[i], ex = B[0] - A[0], ez = B[1] - A[1], L2 = ex * ex + ez * ez || 1e-9;
      const t = Math.max(0, Math.min(1, ((pos.x - A[0]) * ex + (pos.z - A[1]) * ez) / L2));
      const d = Math.hypot(pos.x - A[0] - ex * t, pos.z - A[1] - ez * t);
      if (d < best - 0.01) { best = d; bs = cum[i - 1] + Math.sqrt(L2) * t; bseg = i; }
    }
    N.seg = bseg; N.s = Math.max(N.s - 2, bs); N.dist = best;
    if (best > 14) { if (N.offT == null) N.offT = sim.t; } else N.offT = null;
    N.remain = Math.max(0, N.L - N.s) + Math.min(best, 30);
    const spd = pl.mode ? 0 : Math.abs(sim.vehicles[pl.veh].spd);
    // fletxa: cap a un punt de la ruta uns metres endavant (més lluny com més de pressa)
    const la = Math.min(30, 10 + spd * 0.7);
    N.look = atS(N, N.s + la);
    const hd = headingOf(pl);
    N.rel = angWrap(Math.atan2(N.look[0] - pos.x, N.look[1] - pos.z) - hd); // + = esquerra
    // proper gir: primer vèrtex on la ruta canvia de direcció més de 35° (mirant 8 m abans i després)
    N.turn = null;
    for (let i = Math.max(1, N.seg); i < pts.length - 1; i++) {
      const sv = cum[i]; if (sv < N.s + 2) continue;
      if (sv - N.s > 400) break;
      const ang = angWrap(bear(pts[i], atS(N, sv + 8)) - bear(atS(N, sv - 8), pts[i]));
      if (Math.abs(ang) > 0.61) { N.turn = { d: sv - N.s, ang }; break; }
    }
    N.toTarget = Math.hypot(m.tx - pos.x, m.tz - pos.z);
    return N;
  };
  sim.routeFor = (pl) => { const N = sim.nav(pl); return N ? N.pts.slice(Math.max(0, N.seg - 1)) : null; };
  sim.posOf = posOf;
  sim.timeLeft = (pl) => (pl.mission ? Math.max(0, Math.ceil(pl.mission.budget - (sim.t - pl.mission.t0))) : 0);
  return sim;
}
