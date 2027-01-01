// Úbeda al volante (tele): la tele fa d'amfitriona. Carrega el mapa i three.js NOMÉS quan es juga
// a aquest joc (els altres jocs no en noten res), simula el cotxe (o els dos cotxes, per parelles)
// amb els mandos que arriben dels mòbils ({t:'cc'}), dibuixa la ciutat en 3D i, en acabar el torn,
// envia els punts al servidor ('turn'). Als mòbils els diu la velocitat, la missió i el temps ({t:'cch'}).
import { CAR_COLORS, COUNT_MS, SAY, DESTS } from './coche-data.js';
import { N } from '../shared/narration.js';

let cur = null;            // { s, ctx }
let built = '', gfx = null, gfxP = null, map = null, sim = null, simKey = '', raf = 0, lastT = 0, acc = 0;
let loadErr = '', loadK = 0, said = new Set(), lastSay = 0, reported = -1, lastCch = 0, hudKey = '', ovKey = '';
let pinfo = null, pinfoS = null;
let recentStarts = [];      // sortides dels últims torns (no es repeteixen)
let appliedDest = {};       // passeig lliure: pid → clau del destí ja aplicat
let places = null;          // carrers amb nom (graella) per al rètol «📍 Estás en…»
let GM = null, STEP = 1 / 50, createSim = null, flash = 0, endShownAt = 0;
const inputs = {};          // pid → { x, y, g, b, h, k, e, j, ch, at }
const lastCheer = {};
const $ = (id) => document.getElementById(id);
// rellotge de la partida: en pausa es queda aturat (el servidor endarrereix els *At en reprendre)
let pauseAt = 0;
const tnow = () => { if (cur.s.paused) return (pauseAt ||= cur.ctx.now()); pauseAt = 0; return cur.ctx.now(); };

// ---------- entrada dels mòbils ----------
window.addEventListener('netmsg', (e) => {
  const m = e.detail;
  if (!m || m.t !== 'cc' || !m.p) return;
  const prevCh = inputs[m.p]?.ch;
  inputs[m.p] = { x: m.x || 0, y: m.y || 0, g: m.g || 0, b: m.b || 0, h: m.h || 0, k: m.k || 0, e: m.e || 0, j: m.j || 0, ch: m.ch || 0, at: performance.now() };
  // ànims de qui espera: emojis que pugen per la pantalla
  if (prevCh !== undefined && m.ch !== prevCh && m.cw && /^(👏|🔥|😂|📣|🫒|❤️)$/u.test(m.cw)) {
    const now = performance.now(); if (now - (lastCheer[m.p] || 0) < 250) return; lastCheer[m.p] = now;
    floatEmoji(m.cw, m.p);
  }
});
function floatEmoji(e, pid) {
  const hud = $('ccHud'); if (!hud) return;
  const d = document.createElement('div'); d.className = 'cct-float';
  const p = cur?.s.players.find((x) => x.id === pid);
  d.textContent = e; d.title = p?.name || '';
  d.style.left = (8 + Math.random() * 84) + '%'; d.style.bottom = '8%';
  hud.appendChild(d); setTimeout(() => d.remove(), 2300);
  if (e === '📣') SND.horn(0.25);
}

// ---------- so (WebAudio sintetitzat: motor, derrapades, clàxon, cops, Coco) ----------
let AC = null, master = null, noiseBuf = null;
const sndOn = () => localStorage.tvSound !== '0';
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.7; master.connect(AC.destination); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return AC;
}
document.addEventListener('pointerdown', () => { if (AC && AC.state === 'suspended') AC.resume().catch(() => {}); });
function tone(f0, f1, dur, type = 'sine', vol = 0.2, when = 0) {
  const a = ac(); if (!a || !sndOn()) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(dur, vol, f0, f1, type = 'lowpass', when = 0, q = 0.8) {
  const a = ac(); if (!a || !sndOn()) return;
  const t = a.currentTime + when, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noiseBuf; src.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
const SND = {
  crash: (v) => { hiss(0.5, Math.min(0.7, 0.2 + v * 0.04), 2200, 80, 'lowpass', 0, 0.7); tone(120, 40, 0.35, 'square', 0.12); tone(900, 300, 0.12, 'triangle', 0.08, 0.03); },
  bump: () => { hiss(0.15, 0.25, 900, 120, 'lowpass'); tone(160, 70, 0.12, 'sine', 0.2); },
  olive: () => [988, 1319].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.12, i * 0.07)),
  ring: () => [784, 988, 1175].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.13, i * 0.06)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.22, 'triangle', 0.14, i * 0.09)),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, f, 0.25, 'square', 0.07, i * 0.15)),
  door: () => { tone(300, 120, 0.08, 'square', 0.12); hiss(0.08, 0.2, 1500, 400, 'bandpass', 0.02, 2); },
  bark: () => { tone(700, 380, 0.09, 'sawtooth', 0.12); tone(650, 350, 0.1, 'sawtooth', 0.12, 0.16); },
  horn: (v = 0.5) => { tone(415, 415, 0.35, 'square', 0.06 * v * 2); tone(523, 523, 0.35, 'square', 0.05 * v * 2); },
  beep: (hi) => tone(hi ? 1046 : 523, hi ? 1046 : 523, hi ? 0.5 : 0.18, 'square', 0.1),
  jump: () => tone(300, 700, 0.15, 'sine', 0.12),
  drift: () => [660, 880].forEach((f, i) => tone(f, f, 0.1, 'triangle', 0.1, i * 0.07)),
};
// veu del motor per a cada pilot (oscil·ladors continus)
const engines = new Map();
function engineFor(pid, pan) {
  const a = ac(); if (!a) return null;
  let E = engines.get(pid);
  if (!E) {
    const o1 = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner ? a.createStereoPanner() : null;
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 2; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); if (p) { g.connect(p).connect(master); p.pan.value = pan; } else g.connect(master);
    const sq = a.createBufferSource(), sf = a.createBiquadFilter(), sg = a.createGain(); sq.buffer = noiseBuf; sq.loop = true; sf.type = 'bandpass'; sf.frequency.value = 1800; sf.Q.value = 3; sg.gain.value = 0; sq.connect(sf).connect(sg).connect(p || master);
    const h1 = a.createOscillator(), h2 = a.createOscillator(), hg = a.createGain(); h1.type = h2.type = 'square'; h1.frequency.value = 415; h2.frequency.value = 523; hg.gain.value = 0; h1.connect(hg); h2.connect(hg); hg.connect(p || master);
    o1.start(); o2.start(); sq.start(); h1.start(); h2.start();
    E = { o1, o2, f, g, sg, hg, nodes: [o1, o2, sq, h1, h2] };
    engines.set(pid, E);
  }
  return E;
}
function engineTick(sim, active) {
  if (!AC) return;
  const t = AC.currentTime;
  sim?.players.forEach((pl, i) => {
    const E = engineFor(pl.pid, sim.players.length > 1 ? (i ? 0.6 : -0.6) : 0); if (!E) return;
    const v = !pl.mode ? sim.vehicles[pl.veh] : null, on = active && v && sndOn();
    const sp = v ? Math.abs(v.spd) : 0, gear = Math.min(4, Math.floor(sp / 7.5)), rpm = (sp - gear * 7.5) / 7.5;
    const inp = inputs[pl.pid];
    const f = 48 + rpm * 62 + gear * 9 + (inp?.g ? 8 : 0);
    E.o1.frequency.setTargetAtTime(f, t, 0.05); E.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    E.f.frequency.setTargetAtTime(300 + (inp?.g ? 900 : 300) + sp * 25, t, 0.08);
    E.g.gain.setTargetAtTime(on ? 0.05 + (inp?.g ? 0.05 : 0) + sp * 0.0015 : 0, t, 0.1);
    E.sg.gain.setTargetAtTime(on ? v.skid * 0.12 : 0, t, 0.05);
    E.hg.gain.setTargetAtTime(on && v.horn ? 0.05 : 0, t, 0.02);
  });
}
function stopEngines() { for (const E of engines.values()) { try { E.nodes.forEach((n) => n.stop()); } catch {} } engines.clear(); }

// ---------- carrega (three.js + mapa, només aquí) ----------
async function ensureGfx(s, ctx) {
  if (gfx || gfxP) return gfxP;
  const host = $('ccView');
  gfxP = (async () => {
    try {
      const [G, S, M] = await Promise.all([import('./coche-gfx.js'), import('./coche-sim.js'), map ? map : fetch('/games/coche-map.json').then((r) => { if (!r.ok) throw new Error('mapa'); return r.json(); })]);
      GM = G; map = M; createSim = S.createSim; STEP = S.STEP; buildPlaces();
      const g = await G.createGfx({ el: host, map, onProg: (k) => { loadK = k; const b = $('ccLoadBar'); if (b) b.style.width = Math.round(k * 100) + '%'; } });
      if (!host.isConnected) { g.dispose(); return null; }
      gfx = g;
      $('ccLoad')?.remove();
      window.__coche = { get gfx() { return gfx; }, get sim() { return sim; }, get starts() { return window.__ccStarts || []; }, placeAt: (x, z) => placeAt(x, z), endTurn: () => { if (sim && cur?.s.party?.stage === 'play') endTurn(); }, get stage() { return cur?.s.party?.stage; }, get turn() { return cur?.s.party?.turn; }, get poi() { return map?.poi || []; }, inputs, setInput: (pid, o) => { inputs[pid] = { x: 0, y: 0, g: 0, b: 0, h: 0, k: 0, e: 0, j: 0, ch: 0, ...(inputs[pid] || {}), ...o, at: performance.now() }; } };
      if (!raf) { lastT = 0; raf = requestAnimationFrame(loop); }
      if (cur) render(cur.s, null, document.getElementById('party'), cur.ctx);
    } catch (e) {
      console.error('coche', e);
      loadErr = e?.message === 'webgl' ? 'Esta tele no puede dibujar en 3D (WebGL). Probad con otro navegador u ordenador.' : 'No se ha podido cargar el mapa de Úbeda. Comprobad la conexión.';
      const l = $('ccLoad'); if (l) { l.innerHTML = `<div style="font-size:4rem">😕</div><div>${loadErr}</div><button class="btn" id="ccRetry">🔁 Reintentar</button>`; l.querySelector('#ccRetry').onclick = () => { loadErr = ''; l.innerHTML = '<div style="font-size:5rem">🚗</div><div>Preparando las calles de Úbeda…</div><div class="bar"><i id="ccLoadBar"></i></div>'; ensureGfx(cur.s, cur.ctx); }; }
    } finally { gfxP = null; }
    return gfx;
  })();
  return gfxP;
}

// ---------- equips i pilots ----------
const teamById = (s, id) => s.party.teams.find((t) => t.id === id);
function driversFor(s, tid) {
  const t = teamById(s, tid); if (!t) return [];
  const ti = s.party.teams.indexOf(t);
  return t.pids.slice(0, 2).map((pid, k) => {
    const p = s.players.find((x) => x.id === pid) || {};
    return { pid, tid, name: p.name || '?', char: p.guest ? null : p.char, color: CAR_COLORS[(ti * 2 + k) % CAR_COLORS.length] };
  });
}
const playersInfo = (s) => Object.fromEntries(s.players.map((p) => [p.id, p]));
// equips que condueixen ara (missions: un; passeig lliure: fins a dos, un cotxe per persona; com a molt dos cotxes)
// passeig lliure amb un sol grup de pilots: sense rellotge (no es mira turnEndsAt, que la pausa desplaça)
const freeNoLimit = (G) => !!G.free && (G.slots?.length || 0) < 2;
const curTeams = (G) => (G.curs?.length ? G.curs : G.cur ? [G.cur] : []);

function makeSim(s, tids, practice, key) {
  if (!gfx || !createSim) return;
  gfx.clearDynamic(); stopEngines();
  const G = s.party;
  const drivers = tids.flatMap((tid) => driversFor(s, tid)).slice(0, 2);
  // cada torn surt d'un lloc diferent (la pràctica, del de sempre); les missions es trien a partir d'allà
  sim = createSim({ city: gfx.city, graph: gfx.graph, map, drivers, practice, free: !!G.free && !practice, randomStart: !practice, avoid: recentStarts.slice(-3), seed: (G.seed || 1) + (G.turn + 2) * 7919, Q: gfx.Q });
  if (!practice) { recentStarts.push(sim.start); if (recentStarts.length > 8) recentStarts.shift(); (window.__ccStarts ||= []).push({ turn: G.turn, free: !!G.free, ...sim.start }); }
  appliedDest = {};
  simKey = key; acc = 0; gfx.resetCams(); hudKey = ''; endShownAt = 0;
  for (const d of drivers) { const i = inputs[d.pid]; if (i) { i.g = i.b = i.x = i.y = i.h = 0; } }
}

// ---------- bucle ----------
function loop(t) {
  raf = 0;
  if (!gfx || !cur || !$('ccView')?.isConnected) {
    // s'ha acabat (pantalla final) o s'ha canviat de joc: s'allibera la GPU i el so de seguida
    if (gfx && !$('ccView')?.isConnected) { gfx.dispose(); gfx = null; sim = null; simKey = ''; built = ''; stopEngines(); }
    return;
  }
  const dtMs = lastT ? Math.min(250, t - lastT) : 16; lastT = t;
  const dt = Math.min(0.1, dtMs / 1000);
  const s = cur.s, G = s.party;
  const now = tnow();
  let running = false, views = [], flyover = false;
  if (sim) {
    const counting = G.stage === 'play' && now < G.playAt + COUNT_MS;
    running = !s.paused && ((G.stage === 'play' && !counting && (now < G.turnEndsAt || freeNoLimit(G))) || G.stage === 'intro');
    if (running) {
      acc += dt; let n = 0;
      const cy = {}; sim.players.forEach((pl, i) => (cy[pl.pid] = gfx.camYaw(i)));
      while (acc >= STEP && n < 5) { sim.step(STEP, inputs, cy); acc -= STEP; n++; }
      if (n === 5) acc = 0;
      handleEvents();
    }
    views = sim.players.map((pl) => ({ pl }));
    // a les instruccions, vol d'ocell fins que el primer pilot toca els mandos
    if (G.stage === 'intro') flyover = !sim.players.some((pl) => { const i = inputs[pl.pid]; return i && (i.g || i.b || Math.abs(i.x) > 0.1) ; }) && !sim.touched;
    if (G.stage === 'intro' && !flyover) sim.touched = true;
    if (G.stage === 'play' && !G.free && !counting && !s.paused && now >= G.turnEndsAt) endTurn();
  }
  flash = Math.max(0, flash - dt * 2);
  if (sim && views.length) {
    // fora de la partida (resultat, final) es dibuixa a poc a poc per no escalfar la tele
    const idle = G.stage === 'result' || G.stage === 'final' || s.paused;
    // (sense límit de fotogrames: la qualitat s'adapta sola a la tele; vegeu gfx.adapt)
    const minGap = idle ? 400 : 0;
    const gap = t - (loop.lastDraw || 0);
    if (gap >= minGap) {
      loop.lastDraw = t;
      if (pinfoS !== s) { pinfoS = s; pinfo = playersInfo(s); }
      gfx.frame(sim, flyover ? [views[0]] : views, { dt: idle ? 0.016 : Math.min(0.1, gap / 1000), time: t / 1000, photos: cur.ctx.photos, playersInfo: pinfo, flyover, tiltShift: flyover ? 0.9 : 0, flash });
      if (!idle && !flyover) gfx.adapt(Math.min(250, gap));
    }
  }
  engineTick(sim, running && G.stage === 'play');
  hud(flyover);
  if (sim && !flyover && (G.stage === 'play' || G.stage === 'ready') && t - (loop.lastMm || 0) >= (gfx.Q.tier === 0 ? 66 : 33)) {
    const mdt = Math.min(0.2, (t - (loop.lastMm || t)) / 1000); loop.lastMm = t;
    sim.players.forEach((pl, i) => minimap($('ccMm' + i), pl, i, mdt));
  }
  sendState();
  raf = requestAnimationFrame(loop);
}

// ---------- esdeveniments de la simulació: sons, rètols i narrador ----------
function sayLimited(text, gap = 6000) { const n = performance.now(); if (n - lastSay < gap) return; lastSay = n; cur.ctx.say(text); }
function toast(text, half = -1, cls = '') {
  const hud = $('ccHud'); if (!hud) return;
  const d = document.createElement('div'); d.className = 'cct-toast' + (cls ? ' ' + cls : '') + (half >= 0 && sim?.players.length > 1 ? ' half' + half : '');
  d.textContent = text; hud.appendChild(d); setTimeout(() => d.remove(), 2500);
}
function handleEvents() {
  const ev = sim.events; if (!ev.length) return;
  sim.events = [];
  const half = (pid) => sim.players.findIndex((p) => p.pid === pid);
  for (const e of ev) {
    const h = half(e.pid);
    switch (e.k) {
      case 'olive': SND.olive(); gfx.puff(e.x, gfx.city.H(e.x, e.z) + 1, e.z, '#b2d235', 1, 0.6, 1.5); if (sim.free) toast(`🫒 ${sim.players[Math.max(0, h)]?.olives || ''}`, h); else if (!sim.practice) toast('🫒 +10', h); break;
      case 'arrived': SND.win(); flash = 0.3; toast(`🎉 ¡Has llegado a ${e.name.replace(/\s*\(.*\)$/, '')}!`, h); sayLimited(SAY[20], 3000); break;
      case 'crash': SND.crash(e.v); gfx.shake(Math.max(0, h), Math.min(1.2, e.v * 0.1)); for (let i = 0; i < 5; i++) gfx.puff(e.x, gfx.city.H(e.x, e.z) + 0.8, e.z, '#cfc2a8', 1.4, 0.8, 1.2); if (e.v > 9) sayLimited(SAY[9], 15000); break;
      case 'penalty': toast(`💥 ${e.pts}`, h); break;
      case 'bump': SND.bump(); break;
      case 'scrape': if (Math.random() < 0.3) SND.bump(); break;
      case 'out': case 'in': SND.door(); break;
      case 'steal': SND.door(); toast('😎 ¡Coche nuevo!', h); break;
      case 'noCar': toast('🚗 Acércate a un coche', h); break;
      case 'jump': SND.jump(); break;
      case 'bark': SND.bark(); break;
      case 'drift': SND.drift(); toast(`🔥 ¡Derrape! +${e.pts}`, h); if (e.pts > 25) sayLimited(SAY[14], 12000); break;
      case 'ring': SND.ring(); toast(`🏁 +${e.pts}`, h); break;
      case 'board': SND.ring(); toast(`🚕 ¡${e.who} se sube!`, h); break;
      case 'pickup': SND.ring(); toast('🛍️ ¡Recado hecho! Vuelve al coche', h); break;
      case 'newMission': toast(e.text, h); break;
      case 'time': toast(`⏱️ +${e.s} s`, h, 'tm'); break;
      case 'missionDone': SND.win(); flash = 0.35; toast(`✅ ¡Misión cumplida! +${e.pts}`, h); sayLimited(e.kind === 'coco' ? SAY[11] : SAY[7], 3000); break;
      case 'missionFail': SND.fail(); toast('⌛ ¡Demasiado tarde! Otra misión…', h); break;
      case 'cocoStart': SND.bark(); sayLimited(SAY[10], 2000); break;
    }
  }
}

function endTurn() {
  const G = cur.s.party;
  if (reported === G.turn) return;
  reported = G.turn;
  const pts = sim.players.reduce((a, p) => a + p.pts, 0), m = sim.players.reduce((a, p) => a + p.missions, 0), o = sim.players.reduce((a, p) => a + p.olives, 0), c = sim.players.some((p) => p.coco);
  SND.beep(true); cur.ctx.say(SAY[8]);
  cur.ctx.act('turn', { r: G.turn, pts, m, o, c });
  // si el servidor no ho rep (connexió), es torna a enviar
  const retry = () => { if (cur && cur.s.party?.stage === 'play' && cur.s.party.turn === G.turn) { if (!cur.s.paused) cur.ctx.act('turn', { r: G.turn, pts, m, o, c }); setTimeout(retry, 3000); } };
  setTimeout(retry, 3000);
}

// ---------- estat cap als mòbils (4 cops per segon) ----------
function sendState() {
  const n = performance.now(); if (n - lastCch < 250 || !sim || !cur.ctx.net?.connected) return;
  lastCch = n;
  const G = cur.s.party, now = tnow();
  const secs = G.stage === 'play' && !freeNoLimit(G) ? Math.max(0, Math.ceil((G.turnEndsAt - Math.max(now, G.playAt + COUNT_MS)) / 1000)) : -1;
  const d = {};
  for (const pl of sim.players) {
    const v = sim.vehicles[pl.veh], m = pl.mission;
    const mt = sim.free ? (m ? m.text : `📍 ${locOf(pl).street || 'Úbeda'}`) : m ? (m.hint && Math.hypot(sim.posOf(pl).x - m.tx, sim.posOf(pl).z - m.tz) < 14 ? m.hint : m.text) + (m ? ` · ⏱️ ${sim.timeLeft(pl)} s` : '') : sim.practice ? '🧪 Práctica libre' : '';
    d[pl.pid] = [pl.mode, pl.mode ? 0 : Math.abs(v.spd) * 3.6, sim.free ? pl.olives : pl.pts, secs, mt.slice(0, 90), Math.round(v.dmg)];
  }
  cur.ctx.net.send({ t: 'cch', r: G.turn, d });
}

// ---------- HUD (DOM, s'actualitza ~10 cops per segon) ----------
let hudT = 0;
const esc = (x) => cur.ctx.esc(x);
function gauge(kmh) {
  const k = Math.min(1, kmh / 120), L = 2 * Math.PI * 42 * 0.75;
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#0d1230cc" stroke="#fff3" stroke-width="2"/><circle cx="50" cy="50" r="42" fill="none" stroke="#ffffff22" stroke-width="7" stroke-dasharray="${L} 999" transform="rotate(135 50 50)" stroke-linecap="round"/><circle cx="50" cy="50" r="42" fill="none" stroke="${k > 0.75 ? '#ff6b6b' : '#ffd43b'}" stroke-width="7" stroke-dasharray="${L * k} 999" transform="rotate(135 50 50)" stroke-linecap="round"/><text x="50" y="56" text-anchor="middle" font-size="26" font-weight="700" fill="#fff" font-family="Fredoka, sans-serif">${Math.round(kmh)}</text><text x="50" y="72" text-anchor="middle" font-size="10" fill="#fffb" font-family="sans-serif">km/h</text></svg>`;
}
function hud(flyover) {
  const n = performance.now(); if (n - hudT < 100) return; hudT = n;
  const s = cur.s, G = s.party, now = tnow();
  const clock = $('ccClock');
  if (clock) {
    let txt = '';
    if (G.stage === 'intro') txt = `⏳ ${Math.max(0, Math.ceil((G.introEndsAt - now) / 1000))} s`;
    else if (G.stage === 'ready') txt = `⏳ ${Math.max(0, Math.ceil((G.readyEndsAt - now) / 1000))} s`;
    else if (G.stage === 'play' && G.free) { const sec = !freeNoLimit(G) ? Math.max(0, Math.ceil((G.turnEndsAt - Math.max(now, G.playAt + COUNT_MS)) / 1000)) : -1; txt = sec < 0 ? '🚗 Paseo libre' : `🔄 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; clock.classList.remove('hot'); }
    else if (G.stage === 'play') { const sec = Math.max(0, Math.ceil((G.turnEndsAt - Math.max(now, G.playAt + COUNT_MS)) / 1000)); txt = `⏱️ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; clock.classList.toggle('hot', sec <= 30); if (sec === 30 && !said.has('30:' + G.turn)) { said.add('30:' + G.turn); cur.ctx.say(SAY[16]); } if (sec <= 5 && sec > 0 && !said.has('b' + sec + ':' + G.turn)) { said.add('b' + sec + ':' + G.turn); SND.beep(false); } }
    if (clock._t !== txt) { clock._t = txt; clock.textContent = txt; }
  }
  // compte enrere
  const ov = $('ccOv');
  if (G.stage === 'play' && ov && now < G.playAt + COUNT_MS) {
    const left = Math.ceil((G.playAt + COUNT_MS - now) / 1000);
    const txt = left > 3 ? '' : left > 0 ? String(left) : '¡YA!';
    const k = 'count:' + txt;
    if (ovKey !== k) { ovKey = k; ov.innerHTML = txt ? `<div class="cct-count">${txt}</div>` : ''; if (txt) SND.beep(txt === '¡YA!'); if (left === 3 && !said.has('go' + G.turn)) { said.add('go' + G.turn); cur.ctx.say(SAY[6]); } }
  } else if (G.stage === 'play' && ovKey.startsWith('count:')) { ovKey = 'play'; ov.innerHTML = ''; }
  // targetes dels pilots, missió, velocímetre i minimapa
  const P = $('ccPlayers'); if (!P || !sim) return;
  const show = !flyover && (G.stage === 'play' || G.stage === 'ready'); // a les instruccions, el rètol ocupa la part de baix
  const split = sim.players.length > 1;
  const key = [G.stage, G.turn, sim.players.length, show, s.players.map((p) => p.photoV || 0).join()].join('|');
  if (key !== hudKey) {
    hudKey = key;
    P.innerHTML = show ? sim.players.map((pl, i) => `<div class="cct-p p${i} ${split ? '' : 'solo'}" style="--tc:${pl.color}"><div class="cct-card">${cur.ctx.teamAvs({ pids: [pl.pid] })}<b>${esc(pl.name)}</b><span class="cct-pts" id="ccPts${i}"></span></div><div class="cct-mis" id="ccMis${i}"></div></div>
      <div class="cct-spd s${split ? i : 0} ${split && i === 0 ? 'half0' : ''}" id="ccSpd${i}"></div>
      <div class="cct-mm m${i} ${split ? '' : 'solo'}"><canvas id="ccMm${i}" width="${split ? (gfx.Q.tier ? 320 : 260) : gfx.Q.tier ? 420 : 340}" height="${split ? (gfx.Q.tier ? 320 : 260) : gfx.Q.tier ? 420 : 340}"></canvas></div>
      <div class="cct-nav n${split ? i : 's'} hidden" id="ccNav${i}"></div>
      <div class="cct-loc l${split ? i : 's'}" id="ccLoc${i}"></div>`).join('') + (split ? '<div class="cct-split"></div>' : '') : '';
  }
  if (!show) return;
  sim.players.forEach((pl, i) => {
    const v = sim.vehicles[pl.veh], m = pl.mission;
    const pe = $('ccPts' + i); if (pe) { const t = sim.practice ? '🧪' : sim.free ? `🫒 ${pl.olives}` : `⭐ ${pl.pts}`; if (pe._t !== t) { pe._t = t; pe.textContent = t; } }
    const me = $('ccMis' + i);
    if (me) {
      const near = m && Math.hypot(sim.posOf(pl).x - m.tx, sim.posOf(pl).z - m.tz) < 14 && m.hint;
      const t = sim.free ? (m ? `${esc(m.text)}<small>📍 ${fmtM(Math.hypot(sim.posOf(pl).x - m.tx, sim.posOf(pl).z - m.tz))}${pl.mode ? ' · 🚶 a pie' : ''}</small>` : `🚗 Paseo libre<small>📱 Elige un destino en el móvil · 🫒 coge aceitunas</small>`) : sim.practice ? '🧪 Práctica: prueba a acelerar, girar, derrapar con 🅿️ y bajarte con 🚪' : m ? `${esc(near ? m.hint : m.text)}<small>⏱️ ${sim.timeLeft(pl)} s · 📍 ${Math.round(Math.hypot(sim.posOf(pl).x - m.tx, sim.posOf(pl).z - m.tz))} m${pl.mode ? ' · 🚶 a pie' : ''}</small>` : G.stage === 'play' ? 'Buscando misión…' : '';
      if (me._t !== t) { me._t = t; me.innerHTML = t; }
    }
    const sp = $('ccSpd' + i); if (sp) { const kmh = pl.mode ? 0 : Math.abs(v.spd) * 3.6; const r = Math.round(kmh / 2) * 2; if (sp._v !== r) { sp._v = r; sp.innerHTML = pl.mode ? '' : gauge(r); } }
    navPanel($('ccNav' + i), pl);
    const lc = $('ccLoc' + i);
    if (lc && n - (lc._at || 0) > 400) { lc._at = n; const L = { ...locOf(pl) }; if (L.street && L.poi && sameWords(L.street, L.poi)) L.street = null; const t = L.street || L.poi ? `📍 ${esc(L.street || L.poi)}${L.poi && L.street && L.poi !== L.street ? ` <span>· 🏛️ ${esc(L.poi)}</span>` : ''}` : ''; if (lc._t !== t) { lc._t = t; lc.innerHTML = t; lc.classList.toggle('hidden', !t); } }
  });
}
// ---------- on sóc: carrer més proper amb nom (graella de trams) i monument a prop ----------
function buildPlaces() {
  const C = 30, grid = new Map();
  for (const r of map.roads || []) {
    if (!r.n) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x0 = r.p[i], z0 = r.p[i + 1], x1 = r.p[i + 2], z1 = r.p[i + 3];
      for (let gx = Math.floor(Math.min(x0, x1) / C); gx <= Math.floor(Math.max(x0, x1) / C); gx++) for (let gz = Math.floor(Math.min(z0, z1) / C); gz <= Math.floor(Math.max(z0, z1) / C); gz++) { const k = gx + ',' + gz; (grid.get(k) || grid.set(k, []).get(k)).push([x0, z0, x1, z1, r.n]); }
    }
  }
  places = { C, grid, poi: (map.poi || []).map((p) => ({ n: p.n.replace(/\s*\(.*\)$/, ''), x: p.x, z: p.z, rx: p.rx ?? p.x, rz: p.rz ?? p.z })) };
}
function placeAt(x, z) {
  if (!places) return {};
  const { C, grid } = places; let best = null, bd = 14;
  for (let gx = Math.floor((x - 14) / C); gx <= Math.floor((x + 14) / C); gx++) for (let gz = Math.floor((z - 14) / C); gz <= Math.floor((z + 14) / C); gz++) for (const [x0, z0, x1, z1, n] of grid.get(gx + ',' + gz) || []) {
    const ex = x1 - x0, ez = z1 - z0, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / L2)), d = Math.hypot(x - x0 - ex * t, z - z0 - ez * t);
    if (d < bd) { bd = d; best = n; }
  }
  let poi = null, pd = 55;
  for (const p of places.poi) { const d = Math.min(Math.hypot(p.x - x, p.z - z), Math.hypot(p.rx - x, p.rz - z)); if (d < pd) { pd = d; poi = p.n; } }
  return { street: best, poi };
}
// «Plaza Primero de Mayo» i «Plaza 1º de Mayo» són el mateix lloc: no es repeteix
const sigW = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !/^(plaza|calle|iglesia|palacio|real|santa|santo|puerta|casa)$/.test(w));
const sameWords = (a, b) => { const A = sigW(a); return sigW(b).some((w) => A.includes(w)); };
const locCache = new Map();
function locOf(pl) { const p = sim.posOf(pl), c = locCache.get(pl.pid); if (c && Math.abs(c.x - p.x) + Math.abs(c.z - p.z) < 3) return c.r; const r = placeAt(p.x, p.z); locCache.set(pl.pid, { x: p.x, z: p.z, r }); return r; }
// passeig lliure: destí triat al mòbil (el servidor el desa a G.dest)
function applyDest(s) {
  const G = s.party; if (!sim || !sim.free || !G.dest) return;
  for (const pl of sim.players) {
    const d = G.dest[pl.pid]; const k = G.turn + ':' + (d?.n || 0);
    if (appliedDest[pl.pid] === k) continue;
    appliedDest[pl.pid] = k; if (!d) continue;
    const id = d.i >= 0 ? DESTS[d.i]?.[0] : null, poi = id ? (map.poi || []).find((p) => p.id === id) : null;
    sim.setDest(pl.pid, poi || null);
    const h = sim.players.indexOf(pl);
    if (poi) { toast(`📍 Rumbo a ${poi.n.replace(/\s*\(.*\)$/, '')}`, h); sayLimited(SAY[22], 4000); } else toast('🚗 Sin destino: ¡a pasear!', h);
  }
}
// ---------- GPS: proper gir (fletxa + metres) i distància que falta ----------
const fmtM = (d) => (d >= 1000 ? (Math.round(d / 100) / 10).toString().replace('.', ',') + ' km' : (d >= 100 ? Math.round(d / 10) * 10 : Math.max(0, Math.round(d))) + ' m');
// icona del gir: tija cap amunt i, a dalt, el gir (ang en radians, + = esquerra)
function turnIcon(ang) {
  const a = Math.max(-2.6, Math.min(2.6, ang)), u = Math.abs(ang) > 2.6;
  if (u) return `<svg viewBox="0 0 100 100"><path d="M62 88 V40 A16 16 0 0 0 30 40 V58" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 52 L30 76 L46 52Z" fill="#fff"/></svg>`;
  const L = 30, ex = 50 - Math.sin(a) * L, ey = 46 - Math.cos(a) * L, hx = Math.sin(a), hy = Math.cos(a);
  const tip = [ex - hx * 14, ey - hy * 14], b1 = [ex + hy * 13, ey - hx * 13], b2 = [ex - hy * 13, ey + hx * 13];
  return `<svg viewBox="0 0 100 100"><path d="M50 92 V54 Q50 46 ${50 - Math.sin(a) * 8} ${46 - Math.cos(a) * 8} L${ex} ${ey}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M${tip[0]} ${tip[1]} L${b1[0]} ${b1[1]} L${b2[0]} ${b2[1]}Z" fill="#fff"/></svg>`;
}
function turnText(ang) {
  const d = ang * 180 / Math.PI, s = d > 0 ? 'izquierda' : 'derecha', ad = Math.abs(d);
  return ad > 150 ? 'Da la vuelta' : ad > 110 ? `Gira muy a la ${s}` : ad > 55 ? `Gira a la ${s}` : `Ligeramente a la ${s}`;
}
function navPanel(el, pl) {
  if (!el) return;
  const N = !sim.practice && pl.mission ? sim.nav(pl) : null;
  let h = '';
  if (N) {
    const near = N.toTarget < 30 || N.remain < 30;
    const back = !pl.mode && Math.abs(N.rel) > 2.3 && N.toTarget > 25; // mira al revés de la ruta
    const T = N.turn;
    let icon, big, txt;
    if (near) { icon = '<div class="cct-nav-pin">📍</div>'; big = fmtM(N.toTarget); txt = '¡Ya casi estás!'; }
    else if (back) { icon = turnIcon(Math.PI); big = ''; txt = 'Da la vuelta'; }
    else if (T && T.d < 220) { icon = turnIcon(T.ang); big = fmtM(T.d); txt = turnText(T.ang); }
    else { icon = turnIcon(0); big = fmtM(T ? T.d : N.remain); txt = 'Sigue recto'; }
    h = `<div class="cct-nav-ic">${icon}</div><div class="cct-nav-t"><b>${big}</b><span>${txt}</span></div><div class="cct-nav-d">🏁 ${fmtM(N.remain)}</div>`;
  }
  el.classList.toggle('hidden', !h);
  if (el._t !== h) { el._t = h; el.innerHTML = h; }
}
// Minimapa: el plànol (pintat un cop en carregar) gira amb el cotxe (amunt = endavant), el zoom s'obre amb
// la velocitat i tot es suavitza; s'hi dibuixa la ruta, l'objectiu (si és fora, una agulla a la vora que
// n'indica la direcció i els metres), les olives a prop, l'altre cotxe, el nord i el meu cotxe.
const mmState = [{}, {}];
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function minimap(cv, pl, i, dt) {
  if (!cv || !gfx) return;
  const g = cv.getContext('2d'), S = cv.width, C = gfx.city, mm = C.minimap, k = C.mmk, st = mmState[i] || (mmState[i] = {});
  const pos = sim.posOf(pl), a = pl.mode ? pl.ped.a : sim.vehicles[pl.veh].a;
  const spd = pl.mode ? 0 : Math.abs(sim.vehicles[pl.veh].spd);
  if (st.pl !== pl || st.a === undefined) { st.pl = pl; st.a = a; st.r = 110; }
  st.a += wrapA(a - st.a) * Math.min(1, dt * 7);
  st.r += ((pl.mode ? 55 : 100 + spd * 3) - st.r) * Math.min(1, dt * 1.5);
  const R = S / 2, cx = R, cy = R + S * 0.16, z = R / st.r; // px de canvas per metre
  const th = Math.PI + st.a, cs = Math.cos(th), sn = Math.sin(th);
  const toC = (x, zz) => { const dx = (x - pos.x) * z, dz = (zz - pos.z) * z; return [cx + dx * cs - dz * sn, cy + dx * sn + dz * cs]; };
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#d9cdb2'; g.fillRect(0, 0, S, S);
  g.save();
  g.translate(cx, cy); g.rotate(th); g.scale(z / k, z / k);
  g.translate(-(pos.x - C.minX) * k, -(pos.z - C.minZ) * k);
  g.drawImage(mm, 0, 0);
  g.restore();
  // noms dels monuments i places a prop (drets, encara que el plànol giri): ajuden a situar-se
  {
    const near = (map?.poi || []).map((p) => [p, Math.hypot(p.x - pos.x, p.z - pos.z)]).filter(([, d]) => d < st.r * 1.05).sort((a, b) => a[1] - b[1]).slice(0, 5);
    if (near.length) {
      const fs = Math.round(S * 0.056); g.font = `700 ${fs}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const boxes = [];
      for (const [p] of near) {
        const [X, Y] = toC(p.x, p.z); if (Math.hypot(X - R, Y - R) > R * 0.86) continue;
        const t = p.n.replace(/\s*\(.*\)$/, '').replace(/^(Iglesia|Real Monasterio|Sacra Capilla) de(l| la| los)? /, (m) => m.startsWith('Sacra') ? 'Capilla del ' : '').replace(/^Las Cadenas$/, 'Ayuntamiento');
        const tw = g.measureText(t).width / 2 + 3, ty = Y - fs * 0.85; // sense trepitjar-se: si xoca amb un nom ja escrit, no es posa
        if (boxes.some(([bx, by, bw]) => Math.abs(bx - X) < bw + tw && Math.abs(by - ty) < fs)) continue;
        boxes.push([X, ty, tw]);
        g.fillStyle = '#a8732a'; g.beginPath(); g.arc(X, Y, S * 0.014, 0, 7); g.fill();
        g.lineWidth = fs * 0.28; g.strokeStyle = '#fffaf0e8'; g.strokeText(t, X, Y - fs * 0.85); g.fillStyle = '#5a3a12'; g.fillText(t, X, Y - fs * 0.85);
      }
    }
  }
  g.lineJoin = 'round'; g.lineCap = 'round';
  // ruta del GPS (des d'on és el cotxe)
  const N = !sim.practice && pl.mission ? sim.nav(pl) : null;
  if (N) {
    const P = N.pts, from = Math.max(1, N.seg);
    const line = () => { g.beginPath(); const [x0, y0] = toC(pos.x, pos.z); g.moveTo(x0, y0); for (let j = from; j < P.length; j++) { const [X, Y] = toC(P[j][0], P[j][1]); g.lineTo(X, Y); } };
    line(); g.strokeStyle = '#0d1230cc'; g.lineWidth = S * 0.045; g.stroke();
    line(); g.strokeStyle = pl.mission.kind === 'coco' ? '#ff8787' : pl.color; g.lineWidth = S * 0.026; g.stroke();
  }
  // olives a prop
  g.fillStyle = '#7fae1f';
  for (const o of sim.olives) if (o.on && Math.abs(o.x - pos.x) < st.r * 1.5 && Math.abs(o.z - pos.z) < st.r * 1.5) { const [X, Y] = toC(o.x, o.z); g.beginPath(); g.arc(X, Y, S * 0.011, 0, 7); g.fill(); }
  // altres pilots
  for (const o of sim.players) if (o !== pl) { const q = sim.posOf(o); const [X, Y] = toC(q.x, q.z); g.fillStyle = o.color; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, S * 0.025, 0, 7); g.fill(); g.stroke(); }
  // objectiu: agulla; si cau fora del cercle, a la vora, amb fletxa i metres
  if (pl.mission) {
    let [X, Y] = toC(pl.mission.tx, pl.mission.tz);
    const dx = X - R, dy = Y - R, dd = Math.hypot(dx, dy), lim = R * 0.8, out = dd > lim;
    if (out) { X = R + dx / dd * lim; Y = R + dy / dd * lim; }
    const col = pl.mission.kind === 'coco' ? '#ff8787' : '#e03131';
    if (out) { g.save(); g.translate(X, Y); g.rotate(Math.atan2(dy, dx)); g.fillStyle = col; g.beginPath(); g.moveTo(S * 0.075, 0); g.lineTo(S * 0.035, -S * 0.03); g.lineTo(S * 0.035, S * 0.03); g.closePath(); g.fill(); g.restore(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, S * 0.04, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(X, Y, S * 0.028, 0, 7); g.fill();
    if (out && N) { g.font = `700 ${Math.round(S * 0.06)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const ty = Y + (Y > R ? -S * 0.08 : S * 0.08); g.lineWidth = 4; g.strokeStyle = '#0d1230'; g.strokeText(fmtM(N.remain), X, ty); g.fillStyle = '#fff'; g.fillText(fmtM(N.remain), X, ty); }
  }
  // nord (el món té el nord a -z)
  { const [nx, ny] = toC(pos.x, pos.z - 1); const vx = nx - cx, vy = ny - cy, l = Math.hypot(vx, vy) || 1, X = R + vx / l * R * 0.84, Y = R + vy / l * R * 0.84;
    g.fillStyle = '#0d1230cc'; g.beginPath(); g.arc(X, Y, S * 0.055, 0, 7); g.fill(); g.fillStyle = '#ff6b6b'; g.font = `700 ${Math.round(S * 0.065)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', X, Y + 1); }
  // el meu cotxe (fletxa al centre, sempre amunt; si el mapa encara està girant, la diferència)
  g.save(); g.translate(cx, cy); g.rotate(-(a - st.a));
  const u = S / 220;
  g.fillStyle = pl.color; g.strokeStyle = '#fff'; g.lineWidth = 2.5 * u;
  g.beginPath(); g.moveTo(0, -12 * u); g.lineTo(9 * u, 10 * u); g.lineTo(0, 5 * u); g.lineTo(-9 * u, 10 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------- rètols grans (instruccions, torn, resultat) ----------
const PHONE = `<svg viewBox="0 0 220 110" style="width:8rem;flex-shrink:0"><rect x="4" y="4" width="212" height="102" rx="16" fill="#1d2140" stroke="#fff6" stroke-width="3"/><circle cx="62" cy="56" r="30" fill="none" stroke="#fff" stroke-width="6"/><circle cx="62" cy="56" r="7" fill="#fff"/><rect x="128" y="18" width="34" height="56" rx="8" fill="#37b24d"/><rect x="170" y="30" width="34" height="44" rx="8" fill="#f03e3e"/><text x="62" y="102" fill="#fff" font-size="11" text-anchor="middle" font-family="sans-serif">volante</text><text x="166" y="96" fill="#fff" font-size="11" text-anchor="middle" font-family="sans-serif">gas · freno</text></svg>`;
function overlay(s) {
  const G = s.party, ov = $('ccOv'); if (!ov) return;
  if (G.stage === 'play') return; // el compte enrere el porta hud()
  const ctx = cur.ctx;
  let key = G.stage + ':' + G.turn, h = '';
  const curTeam = G.cur && teamById(s, G.cur);
  const rank = () => `<div class="cct-rank">${[...G.teams].sort((a, b) => G.scores[b.id] - G.scores[a.id]).map((t) => `<div class="${t.id === G.cur ? 'cur' : ''}" style="--tc:${t.color}">${ctx.teamAvs(t)}<b>${esc(t.name)}</b><em>${G.scores[t.id]} pts</em></div>`).join('')}</div>`;
  key += ':' + (G.free ? 'f' : 'm');
  const modes = `<div class="cct-modes"><button class="${G.free ? '' : 'sel'}" data-ccmode="0">🏁 Misiones<small>Por turnos, con puntos y tiempo</small></button><button class="${G.free ? 'sel' : ''}" data-ccmode="1">🚗 Paseo libre<small>Sin puntos ni prisas · destinos en el móvil</small></button></div>`;
  if (G.stage === 'intro' && G.free) {
    const first = teamById(s, G.queue[0]), n = G.slots?.length || 1;
    h = `<div class="cct-intro"><div class="cct-ih"><h2 class="title-font gold">🚗 Úbeda al volante</h2>${modes}</div>
      <div class="cct-rules">
        <div>${PHONE}<p>El móvil es el <b>volante</b>: izquierda para girar, derecha <b>gas</b> y <b>freno</b>.</p></div>
        <div><span>📍</span><p>Elige un <b>destino</b> en el móvil (el Salvador, la Torre del Reloj…) y sigue el <b>GPS</b>.</p></div>
        <div><span>🫒</span><p>Sin reloj ni puntos: pasea, coge <b>aceitunas</b> y bájate a pie con 🚪.</p></div>
        <div><span>👫</span><p>Conducen <b>dos a la vez</b> (pantalla partida).${n > 1 ? ` Se cambia de pilotos cada <b>4 min</b> (o con 🔄).` : ''}</p></div>
      </div>
      <p style="margin:.6rem 0 0;font-size:1.2rem">🧪 ${first ? `<b>${esc(first.name)}</b> puede probar ya los mandos.` : ''} Para terminar: <b>🏠 Volver a la sala</b>.</p></div>`;
  } else if (G.stage === 'intro') {
    const first = teamById(s, G.queue[0]);
    h = `<div class="cct-intro"><div class="cct-ih"><h2 class="title-font gold">🚗 Úbeda al volante</h2>${modes}</div>
      <div class="cct-rules">
        <div>${PHONE}<p>El móvil es el <b>volante</b>: izquierda para girar, derecha <b>gas</b> y <b>freno</b>. 🅿️ derrapa.</p></div>
        <div><span>🚕</span><p><b>Misiones:</b> lleva a la familia, haz recados <b>a pie</b> (🚪), carreras… ¡y atrapa a Coco! 🐩</p></div>
        <div><span>🫒</span><p>Aceitunas <b>+10</b>, derrapes y misiones rápidas suman. ¡Los choques restan!</p></div>
        <div><span>${G.teamMode === 'parelles' ? '👫' : '⏳'}</span><p>${G.teamMode === 'parelles' ? 'Por parejas: <b>los dos conducen a la vez</b> y suman.' : 'Conduce <b>uno cada vez</b>. Los demás esperan… ¡y animan desde el móvil!'}</p></div>
      </div>
      <p style="margin:.6rem 0 0;font-size:1.2rem">🧪 ${first ? `<b>${esc(first.name)}</b> puede probar ya los mandos (sin puntos).` : ''} Turnos de <b>${Math.round(G.turnMs / 60000 * 10) / 10} min</b>.</p></div>`;
  } else if (G.stage === 'ready' && G.free) {
    const ts = curTeams(G).map((id) => teamById(s, id)).filter(Boolean);
    h = `<div class="cct-box"><div class="cct-kick">🚗 Paseo libre${G.turn ? ' · cambio de pilotos' : ''}</div>
      <div class="cct-who">${ts.map((t) => `<span style="--tc:${t.color}">${ctx.teamAvs(t, 'big')}</span>`).join('')}</div>
      <h2>¡Conducen <b>${esc(ts.map((t) => t.name).join(' y '))}</b>!</h2><p>📱 Coged el móvil y pulsad <b>«¡Listo!»</b> · 📍 elegid un destino cuando queráis</p></div>`;
  } else if (G.stage === 'ready' && curTeam) {
    const nTurn = G.turn + 1;
    h = `<div class="cct-box"><div class="cct-kick">Turno ${nTurn} de ${G.queue.length}${nTurn === G.queue.length ? ' · ¡el último!' : ''}</div>
      <div class="cct-who" style="--tc:${curTeam.color}">${ctx.teamAvs(curTeam, 'big')}</div>
      <h2>¡Le toca a <b>${esc(curTeam.name)}</b>!</h2><p>📱 Coge el móvil y pulsa <b>«¡Listo!»</b></p>${rank()}</div>`;
  } else if (G.stage === 'result' && G.last) {
    const L = G.last, t = teamById(s, L.tid);
    h = `<div class="cct-box"><div class="cct-kick">Fin del turno</div>
      <h2>${L.absent ? `📵 ${esc(t?.name || '')} no estaba` : `${esc(t?.name || '')}: <b>${L.pts} puntos</b>`}</h2>
      ${L.absent ? '' : `<p>🎯 ${L.m} misi${L.m === 1 ? 'ón' : 'ones'} · 🫒 ${L.o} aceitunas${L.c ? ' · 🐩 ¡atrapó a Coco!' : ''}</p>`}${rank()}</div>`;
  } else if (G.stage === 'final') {
    h = `<div class="cct-box"><div class="cct-kick">Fin del paseo por Úbeda</div><h2>🏆 ¡Vamos a ver quién ha ganado!</h2>${rank()}</div>`;
  }
  if (key !== ovKey) { ovKey = key; ov.innerHTML = h; ov.querySelectorAll('[data-ccmode]').forEach((b) => (b.onclick = () => cur.ctx.act('mode', { free: b.dataset.ccmode === '1' }))); }
}

// "Turno de Laura." (frases ja gravades); amb convidats, en veu del navegador
function turnPhrase(s, tid) {
  const ts = (Array.isArray(tid) ? tid : [tid]).map((id) => teamById(s, id)).filter(Boolean); if (!ts.length) return '';
  const ps = ts.flatMap((t) => t.pids.slice(0, Array.isArray(tid) ? 2 : 99)).map((id) => s.players.find((p) => p.id === id)).filter(Boolean);
  if (ps.length && ps.every((p) => !p.guest && p.char)) return ps.length > 1 ? N.turnGroup(ps.map((p) => p.char)) : N.turn(ps[0].char);
  return `Turno de ${ts.map((t) => t.name).join(' y ')}.`;
}
function sayOnce(key, ...parts) { if (said.has(key)) return; said.add(key); cur.ctx.say(...parts); }

function shell() {
  return `<div class="cct">
    <div class="cct-view" id="ccView"><div class="cct-load" id="ccLoad"><div style="font-size:5rem">🚗</div><div>Preparando las calles de Úbeda…</div><div class="bar"><i id="ccLoadBar"></i></div><small style="opacity:.6">Mapa: © OpenStreetMap</small></div></div>
    <div class="cct-vig"></div>
    <div class="cct-hud" id="ccHud">
      <div class="cct-top"><span class="cct-title">🚗 Úbeda al volante</span><button class="btn ghost cct-go hidden" id="ccGo">▶️ ¡Empezar ya!</button><button class="btn ghost cct-go hidden" id="ccNext">🔄 Cambiar pilotos</button><button class="btn ghost cct-go hidden" id="ccEnd">🏠 Volver a la sala</button><button class="cct-q" id="ccQ" title="Calidad de los gráficos"></button><span class="cct-clock" id="ccClock"></span></div>
      <div id="ccPlayers"></div>
      <div class="cct-ov" id="ccOv"></div>
      <div class="cct-attr">© OpenStreetMap contributors</div>
    </div>
  </div>`;
}

const Q_NAMES = { auto: '⚙️ Auto', 0: '⚙️ TV', 1: '⚙️ Media', 2: '⚙️ Alta' };
// refà la ciutat amb un altre nivell de qualitat (botó ⚙️ o la qualitat automàtica, entre torns)
function rebuildGfx(msg) {
  if (gfx) { gfx.dispose(); gfx = null; } sim = null; simKey = '';
  const v = $('ccView'); if (v) v.innerHTML = `<div class="cct-load" id="ccLoad"><div style="font-size:5rem">🚗</div><div>${msg}</div><div class="bar"><i id="ccLoadBar"></i></div></div>`;
  ensureGfx(cur.s, cur.ctx); qLabel();
}
function qLabel() { const f = localStorage.ccQ; const b = $('ccQ'); if (b) b.textContent = (Q_NAMES[f] || Q_NAMES.auto) + (gfx ? ` (${gfx.Q.name})` : ''); }

export function render(s, prev, root, ctx) {
  cur = { s, ctx };
  const G = s.party;
  const key = 'cc:' + s.games;
  if (built !== key || !root.querySelector('#ccView')) {
    if (gfx) { gfx.dispose(); gfx = null; }
    sim = null; simKey = ''; ovKey = ''; hudKey = ''; reported = -1;
    root.innerHTML = shell(); built = key;
    root.querySelector('#ccGo').onclick = () => cur.ctx.act(cur.s.party.stage === 'ready' ? 'start' : 'go');
    root.querySelector('#ccNext').onclick = () => cur.ctx.act('next');
    root.querySelector('#ccEnd').onclick = () => { if (cur.s.party?.free) { cur.ctx.say(SAY[23]); cur.ctx.net.act('restart', { force: true }); } };
    root.querySelector('#ccQ').onclick = () => {
      if (gfxP) return; // encara carregant
      if (cur.s.party.stage === 'play') { toast('⚙️ La calidad se cambia entre turnos'); return; }
      const order = ['auto', '0', '1', '2'], c = localStorage.ccQ || 'auto', nx = order[(order.indexOf(c) + 1) % order.length];
      if (nx === 'auto') delete localStorage.ccQ; else localStorage.ccQ = nx;
      rebuildGfx('Cambiando la calidad…');
    };
    if (!render.rz) { render.rz = 1; addEventListener('resize', () => gfx?.resize()); }
  }
  qLabel();
  if (!gfx) { if (!loadErr) ensureGfx(s, ctx); overlay(s); return; }
  // qualitat automàtica: si al nivell actual no hi ha manera d'anar fluid (o va sobrat), es canvia de nivell
  // entre torns (cal refer la ciutat uns segons) i es recorda per a la propera partida
  if (gfx.want && !gfxP && !localStorage.ccQ && (G.stage === 'result' || (G.free && G.stage === 'ready'))) {
    // (després de baixar d'un nivell, ja no es torna a pujar sol per sobre: així no va amunt i avall a cada torn)
    const cap = Math.min(GM?.isTvUA?.() ? 1 : 2, localStorage.ccAutoCap ? +localStorage.ccAutoCap : 2);
    const nt = Math.max(0, Math.min(cap, gfx.tier + gfx.want));
    if (gfx.want < 0) localStorage.ccAutoCap = String(nt);
    if (nt !== gfx.tier) { localStorage.ccAuto = String(nt); console.info('coche: calidad automática', gfx.tier, '→', nt); rebuildGfx('Ajustando la calidad de la imagen…'); overlay(s); return; }
  }
  // quina simulació toca
  if (G.stage === 'intro') {
    if (simKey !== s.games + ':p') makeSim(s, [G.queue[0]], true, s.games + ':p');
    sayOnce(s.games + ':intro', SAY[0], SAY[1], SAY[2], SAY[3], G.teamMode === 'parelles' ? SAY[5] : SAY[4]);
    if (G.free) sayOnce(s.games + ':freeIntro', SAY[18], SAY[19]);
  } else if (G.stage === 'ready' || G.stage === 'play') {
    if (simKey !== s.games + ':' + G.turn) {
      makeSim(s, curTeams(G), false, s.games + ':' + G.turn);
      if (G.stage === 'ready' && G.turn > 0) sayOnce(s.games + ':rdy' + G.turn, G.free ? SAY[21] : G.turn === G.queue.length - 1 ? SAY[12] : SAY[17]);
      if (G.turn === 0) ctx.stopVoice?.();
    }
    if (G.stage === 'ready') sayOnce(s.games + ':who' + G.turn, turnPhrase(s, G.free ? curTeams(G) : G.cur));
    applyDest(s);
  } else if (G.stage === 'result' || G.stage === 'final') {
    if (!sim && G.last) makeSim(s, [G.last.tid], false, s.games + ':' + G.turn);
    if (G.stage === 'final') sayOnce(s.games + ':final', SAY[13]);
    else if (G.last?.absent) sayOnce(s.games + ':abs' + G.turn, `${teamById(s, G.last.tid)?.name || ''} no estaba.`);
  }
  const go = root.querySelector('#ccGo');
  go.classList.toggle('hidden', !(G.stage === 'intro' || G.stage === 'ready'));
  go.textContent = G.stage === 'ready' ? '▶️ Empezar el turno' : '▶️ ¡Empezar ya!';
  root.querySelector('#ccNext').classList.toggle('hidden', !(G.free && (G.slots?.length || 0) > 1 && (G.stage === 'ready' || G.stage === 'play')));
  root.querySelector('#ccEnd').classList.toggle('hidden', !(G.free && (G.stage === 'ready' || G.stage === 'play')));
  overlay(s);
  if (!raf) { lastT = 0; raf = requestAnimationFrame(loop); }
}

export function tick(s, ctx) { if (cur) { cur = { s, ctx }; overlay(s); } }
export function music(s) { const st = s.party?.stage; return st === 'play' ? 'ambient' : 'lobby'; }
export function stop() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  if (gfx) { gfx.dispose(); gfx = null; }
  stopEngines();
  sim = null; simKey = ''; built = ''; cur = null; said = new Set(); reported = -1; recentStarts = []; appliedDest = {}; locCache.clear();
  delete window.__coche;
}
export function overBody(s, ctx) {
  const G = s.party;
  const rank = [...G.teams].sort((a, b) => G.scores[b.id] - G.scores[a.id]);
  return `<div class="pt-rank">${rank.map((t, i) => `<div style="--tc:${t.color}"><span>${i + 1}</span>${ctx.teamAvs(t)}<b>${ctx.esc(t.name)}</b><em>⭐ ${G.scores[t.id]} pts · mejor turno ${G.best[t.id]}</em></div>`).join('')}</div>`;
}
