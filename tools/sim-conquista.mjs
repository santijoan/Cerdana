// Simulació de Reinos de Olivaria: centenars de partides amb bots, per equilibrar i comprovar invariants.
// Ús: node tools/sim-conquista.mjs [partides=300] [--det] [--server]
import * as X from '../public/games/conquista-rules.js';
import { HUMAN_FACS, ROUNDS, sum5, FACTIONS, EVENTS } from '../public/games/conquista-data.js';

const N = Number(process.argv[2]) || 300;
const STYLES = ['greedy', 'greedy', 'turtle', 'random'];
function newGame(nT, mode, diff, seed, len = 'normal') {
  const G = { teams: [], seed, rngN: 0, cfg: { mode, diff, len, pace: 'normal' }, rounds: ROUNDS[len], round: 0, ev: [] };
  for (let k = 0; k < nT; k++) G.teams.push({ id: 't' + k, pids: ['p' + k] });
  const facs = X.shuffleR(G, HUMAN_FACS.slice());
  G.fac = {}; G.teams.forEach((t, k) => (G.fac[t.id] = facs[k]));
  X.setupBoard(G); G.deck = X.newDeck(G);
  return G;
}
function invariants(G) {
  const errs = [];
  for (const s of Object.keys(G.treas)) if (G.treas[s].some((v) => v < 0 || !Number.isInteger(v))) errs.push('treas ' + s + ' ' + G.treas[s]);
  for (const r of X.IDS) {
    const a = G.army[r];
    if (a.some((v) => v < 0 || !Number.isInteger(v))) errs.push('army ' + r + ' ' + a);
  }
  // un heroi per equip com a màxim
  for (const s of [...X.humans(G), 'ai']) {
    const h = X.regionsOf(G, s).reduce((n, r) => n + G.army[r][4], 0);
    if (h > 1) errs.push('heroes ' + s + ' ' + h);
    if (h === 0 && !G.heroOut[s] && X.regionsOf(G, s).length && s !== 'ai') errs.push('hero lost ' + s);
  }
  for (const r of X.IDS) if (G.army[r][4] && G.own[r] === 'n') errs.push('hero on neutral ' + r);
  const js = JSON.stringify(G).length;
  if (js > 25000) errs.push('state ' + js);
  return errs;
}
function play(nT, mode, diff, seed, styles, len = 'normal') {
  const G = newGame(nT, mode, diff, seed, len);
  const out = { battles: 0, rounds: 0, cine: 0, errs: [], maxState: 0 };
  while (true) {
    G.round++;
    G.event = G.round >= 2 ? { id: X.drawEvent(G) } : null;
    X.harvest(G);
    const ai = X.aiPlan(G);
    const orders = { ai: ai.ord };
    for (const t of G.teams) orders[t.id] = X.botPlan(G, t.id, styles[t.id] || 'greedy');
    const res = X.resolveRound(G, orders);
    out.battles += res.battles.length; out.rounds++;
    out.cine += Math.min(36, res.battles.slice(0, 4).reduce((s, b) => s + (b.big ? 10.5 : 4.6), 0));
    out.errs.push(...invariants(G).map((e) => `r${G.round} ${e}`));
    out.maxState = Math.max(out.maxState, JSON.stringify(G).length);
    const end = X.checkEnd(G);
    if (end) { out.end = end; break; }
  }
  out.winners = X.winnersOf(G); out.G = G;
  return out;
}
if (process.argv.includes('--det')) {
  const a = play(3, 'reinos', 'normal', 1234, {}), b = play(3, 'reinos', 'normal', 1234, {});
  console.log('determinisme:', JSON.stringify(a.G) === JSON.stringify(b.G) ? 'OK' : 'FALLA');
}
const tot = { errs: 0 };
for (const mode of ['alianza', 'reinos']) for (const diff of ['facil', 'normal', 'dificil']) for (const nT of [1, 2, 3]) {
  if (mode === 'reinos' && nT === 1) continue;
  let wins = 0, horde = 0, rounds = 0, battles = 0, cine = 0, maxS = 0, fw = {}, fp = {};
  for (let g = 0; g < N; g++) {
    const styles = {}; for (let k = 0; k < nT; k++) styles['t' + k] = g % 5 === 4 ? STYLES[(g + k) % 4] : 'greedy';
    const r = play(nT, mode, diff, 1000 + g * 7919 + nT * 13 + diff.length, styles);
    if (r.errs.length && tot.errs < 10) { console.log('ERR', mode, diff, nT, g, r.errs.slice(0, 3)); }
    tot.errs += r.errs.length;
    rounds += r.rounds; battles += r.battles; cine += r.cine; maxS = Math.max(maxS, r.maxState);
    if (mode === 'alianza') { if (r.end.win) wins++; }
    else {
      if (!r.winners.length) horde++;
      for (const t of r.G.teams) { const f = r.G.fac[t.id]; fp[f] = (fp[f] || 0) + 1; if (r.winners.includes(t.id) && styles[t.id] === 'greedy') fw[f] = (fw[f] || 0) + 1 / r.winners.length; }
    }
  }
  const pct = (v) => (100 * v / N).toFixed(0) + '%';
  const facs = Object.keys(fp).map((f) => `${f} ${(100 * (fw[f] || 0) / fp[f]).toFixed(0)}%`).join(' ');
  console.log(`${mode.padEnd(8)} ${diff.padEnd(8)} ${nT}eq  ${mode === 'alianza' ? 'victòria ' + pct(wins) : 'horda ' + pct(horde) + '  ' + facs}  rondes ${(rounds / N).toFixed(1)}  batalles/ronda ${(battles / rounds).toFixed(1)}  cine ${(cine / rounds).toFixed(0)}s  estat ${(maxS / 1024).toFixed(1)}KB`);
}
console.log('errors d\'invariants:', tot.errs);

// ---------- mòdul del servidor amb rellotge fals: etapes, accions, pilot automàtic, sortides i pausa ----------
if (process.argv.includes('--server')) {
  const S = await import('../src/games/conquista.js');
  const { startParty, partyAct, partyTvAct, partyTimer, shiftParty, partyPublic, partyPrivate, syncGroups } = await import('../src/party.js');
  let fails = 0;
  const ok = (c, m) => { if (!c) { fails++; console.log('✗', m); } };
  for (const [nP, mode] of [[1, 'alianza'], [4, 'reinos'], [6, 'alianza'], [7, 'reinos']]) {
    const st = { mode: 'conquista', players: Array.from({ length: nP }, (_, i) => ({ id: 'p' + i, name: 'J' + i, connected: true })), groupN: 'auto' };
    syncGroups(st, true);
    let now = 1e6;
    ok(startParty(st, now).ok, 'start');
    const G = st.party;
    ok(G.teams.length === (nP <= 1 ? 1 : nP <= 5 ? 2 : 3), 'nombre d\'equips ' + G.teams.length);
    const sizes = G.teams.map((t) => t.pids.length); ok(Math.max(...sizes) - Math.min(...sizes) <= 1, 'equilibri');
    partyTvAct(st, { op: 'cfg', c: { mode, len: 'corta' } }, now);
    ok(G.cfg.mode === (G.teams.length === 1 ? 'alianza' : mode), 'mode');
    partyTvAct(st, { op: 'go' }, now);
    let guard = 0, kicked = false, paused = false, maxPub = 0;
    while (st.phase === 'party' && guard++ < 500) {
      if (G.stage === 'plan') {
        // un equip sencer desconnectat a la ronda 2 (pilot automàtic); un jugador expulsat a la 3
        if (G.round === 2 && G.teams.length > 1) for (const pid of G.teams[1].pids) st.players.find((p) => p.id === pid).connected = false;
        if (G.round === 3 && !kicked && nP > 3) { kicked = true; const id = G.teams[0].pids[0]; st.players = st.players.filter((p) => p.id !== id); for (const t of G.teams) t.pids = t.pids.filter((x) => x !== id); }
        if (G.round === 4 && !paused) { paused = true; const at0 = G.endsAt; shiftParty(st, 60000); ok(G.endsAt === at0 + 60000, 'pausa desplaça endsAt'); now += 60000; st.timer.at += 60000; }
        for (const t of G.teams) for (const pid of t.pids) {
          const me = st.players.find((p) => p.id === pid);
          if (!me || me.connected === false) continue;
          const r = partyAct(st, me, { op: 'suggest' }, now);
          const r2 = partyAct(st, me, { op: 'order', o: { k: 'm', f: 'loma', t: 'ceniza', n: [1, 0, 0, 0, 0] } }, now);
          ok(!r2.ok, 'moviment no adjacent rebutjat');
          if (G.stage !== 'plan') break;
          partyAct(st, me, { op: 'ready', v: true }, now);
          if (G.stage !== 'plan') break;
        }
        if (G.stage === 'plan') { now += 21000; st.timer && (st.timer.at = Math.min(st.timer.at, now)); }
      } else now = Math.max(now, st.timer?.at || now);
      if (st.timer && now >= st.timer.at) { st.timer = null; partyTimer(st, now); }
      maxPub = Math.max(maxPub, JSON.stringify(partyPublic(st)).length);
      for (const p of st.players) JSON.stringify(partyPrivate(st, p.id));
      if (G.stage === 'plan' && G.round === 2 && G.teams.length > 1) ok(true, '');
    }
    ok(st.phase === 'partyOver', 'acaba (' + G.stage + ')');
    const auto2 = G.teams.length > 1;
    console.log(`servidor ${nP} jugadors ${G.cfg.mode}: rondes ${G.round}/${G.rounds}, guanyadors ${JSON.stringify(G.winners)}, pub màx ${(maxPub / 1024).toFixed(1)} KB, estat ${(JSON.stringify(G).length / 1024).toFixed(1)} KB`);
    ok(maxPub < 12 * 1024, 'pub < 12 KB');
  }
  console.log('proves del servidor:', fails ? fails + ' FALLADES' : 'OK');
}
