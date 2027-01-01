// 🎧 DJ / Fiesta (servidor). La tele posa videoclips de YouTube un darrere l'altre, encadenats (fos d'àudio i imatge).
// Qualsevol de la sala (família o invitat, també qui entra a mitja festa) pot demanar cançons des del mòbil:
// les busca a YouTube (o al catàleg, o enganxa un enllaç) i van a la cua. Les peticions passen sempre per davant
// i sonen a l'encadenament següent («en el millor moment»). Si la cua és buida i el mode automàtic està engegat,
// en Coco DJ tria èxits per ballar del catàleg de videoclips (sense repetir a la sessió, i els menys sonats a la sala).
// L'amfitrió (o la tele) pot triar estils (G.genres: rock, pop…): aleshores tria només d'aquests (també les que no són
// «per ballar»); si ja han sonat totes, de tot. Les peticions sempre s'accepten, siguin de l'estil que siguin.
// La tele és qui sap quant dura cada vídeo: quan toca encadenar envia 'advance' (amb la clau de la que sona, perquè
// sigui idempotent) i el servidor decideix quina ve. Si un vídeo no es pot reproduir, la tele envia 'bad'.
// No hi ha rellotge al servidor (st.timer): sense tele, no sona res.
// Compte: el despausat mou tots els camps numèrics acabats en «At» (shiftParty) → només hores hi acaben així.
import { DJ, DANCE, START, YT_ID, cleanTitle, CAT, CAT_BY_YT, GEN, GENRE, cleanGenres, genreText } from '../../public/games/dj-data.js';
import { ok, err } from '../party.js';

export const LIMITS = { min: 0, max: 99 };
export const OPEN = true; // s'hi pot entrar a mitja festa i no cal ser de cap equip

const POOL = CAT.filter((v) => DANCE[v.id]); // (sense filtre: només les de ballar)
const clip = (s, n) => String(s ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const nameOf = (st, pid) => st.players.find((p) => p.id === pid)?.name || st.gone?.find((g) => g.id === pid)?.name || '?';

export function start(st, now) {
  const G = st.party;
  Object.assign(G, { auto: true, genres: [], cur: null, queue: [], next: null, played: [], hist: [], bad: [], n: 0, ev: null, skips: [], host: st.players.find((p) => !p.guest)?.id || st.players[0]?.id || null });
  st.timer = null;
  G.next = pickAuto(st);
  advance(st, now);
}

// ---------- tria automàtica ----------
function pickAuto(st) {
  const G = st.party;
  const room = st.djUsed || [];
  const recentArtists = [G.cur, ...G.hist.slice(-3)].filter(Boolean).map((x) => (x.artist || '').toLowerCase());
  const avoid = new Set([...G.played, ...G.bad, G.cur?.yt, ...G.queue.map((q) => q.yt)].filter(Boolean));
  const sel = G.genres?.length ? G.genres : null;
  const base = sel ? CAT.filter((v) => sel.some((k) => GEN[k].has(v.id))) : POOL;
  const okv = (v) => !avoid.has(v.id) && !avoid.has(v.yt);
  let pool = base.filter(okv), fb = false;
  if (!pool.length && sel) { pool = POOL.filter(okv); fb = true; } // (ja han sonat totes les d'aquests estils: de tot)
  if (!pool.length) { G.played = []; fb = false; pool = base.filter((v) => !G.bad.includes(v.yt) && v.yt !== G.cur?.yt); } // (ja han sonat totes: es torna a començar)
  if (!pool.length) return null;
  // primer les que fa més temps que no sonen a la sala (la memòria es guarda de la més antiga a la més recent)
  const fresh = pool.filter((v) => !room.includes(v.id));
  if (fresh.length >= 8) pool = fresh;
  else { const age = (v) => room.indexOf(v.id); pool = [...fresh, ...pool.filter((v) => room.includes(v.id)).sort((a, b) => age(a) - age(b)).slice(0, 30)]; }
  const w = (v) => (DANCE[v.id] || 1.2) ** 2 * (v.tiktok ? 1.6 : 1) * (v.year >= 2015 ? 1.3 : v.year >= 2000 ? 1.1 : 1) * (v.lang === 'es' ? 1.25 : 1) * (recentArtists.includes(v.artist.toLowerCase()) ? 0.05 : 1);
  let sum = 0; for (const v of pool) sum += w(v);
  let r = Math.random() * sum, v = pool[pool.length - 1];
  for (const x of pool) { r -= w(x); if (r <= 0) { v = x; break; } }
  return track(G, { yt: v.yt, alt: v.alt || null, title: v.title, artist: v.artist, id: v.id, start: START[v.id] ?? DJ.START_S, by: null, ...(fb ? { fb: true } : {}) });
}
// la tria automàtica que ve encaixa amb els estils triats?
const fits = (G, t) => !!t && !t.fb && (!G.genres?.length || G.genres.some((k) => GEN[k].has(t.id)));
const track = (G, t) => ({ key: 'k' + ++G.n, ...t });
const SKIP_GUARD_MS = 1500; // una cançó que acaba de començar no es pot tornar a saltar fins al cap d'1,5 s

// ---------- encadenament ----------
// passa a la següent: primer la cua de peticions, després la tria automàtica (si està engegada)
function advance(st, now, why = 'next') {
  const G = st.party;
  if (G.cur) { G.hist = [...G.hist, { title: G.cur.title, artist: G.cur.artist, by: G.cur.by, byName: G.cur.byName || null, yt: G.cur.yt }].slice(-8); }
  let nx = null;
  if (G.queue.length) nx = G.queue.shift();
  else if (G.auto) { nx = G.next && !G.bad.includes(G.next.yt) ? G.next : pickAuto(st); G.next = null; }
  G.cur = nx ? { ...nx, startAt: now, why } : null;
  G.skips = [];
  if (nx?.id) { G.played.push(nx.id); st.djUsed = [...(st.djUsed || []).filter((x) => x !== nx.id), nx.id].slice(-300); }
  if (G.auto && !G.next) G.next = pickAuto(st);
  return ok();
}
// ordre de la cua: les fixades (⬆️ de l'amfitrió) primer; després, per torns entre persones (la 1a de cadascú, la 2a…)
function sortQueue(G) {
  const nth = {};
  const rank = G.queue.map((q, i) => { const k = q.by || '-'; nth[k] = (nth[k] || 0) + 1; return { q, i, r: q.pin ? -1e9 + q.pin : nth[k] }; });
  rank.sort((a, b) => a.r - b.r || a.i - b.i);
  G.queue = rank.map((x) => x.q);
}
// l'amfitrió (pot saltar, reordenar, treure i canviar el mode automàtic): el primer de la família que hi és; si se'n va, el següent
function ensureHost(st) {
  const G = st.party;
  const h = G.host && st.players.find((p) => p.id === G.host);
  if (h && h.connected !== false) return G.host;
  // (si el mòbil de qui mana s'ha desconnectat, mana el següent que hi és; si no hi ha ningú, es queda com estava)
  const on = st.players.filter((p) => p.connected !== false);
  G.host = (on.find((p) => !p.guest) || on[0] || h || st.players.find((p) => !p.guest) || st.players[0])?.id || null;
  return G.host;
}
const isHost = (st, me) => !!me && ensureHost(st) === me.id;

function add(st, me, msg, now) {
  const G = st.party;
  const yt = String(msg.yt || '');
  if (!YT_ID.test(yt)) return err('Ese vídeo no es válido');
  if (G.bad.includes(yt)) return err('Ese vídeo no se puede poner en la tele');
  if (G.cur?.yt === yt) return err('¡Ya está sonando!');
  if (G.queue.some((q) => q.yt === yt)) return err('Ya está en la cola');
  if (G.queue.filter((q) => q.by === me.id).length >= DJ.MAX_PENDING) return err(`Como mucho ${DJ.MAX_PENDING} canciones pendientes por persona: espera a que suene alguna`);
  if (G.queue.length >= DJ.MAX_QUEUE) return err('La cola está llena');
  const dur = Math.max(0, Math.round(Number(msg.dur) || 0));
  if (dur > DJ.MAX_DUR_S) return err('Es demasiado largo (más de 12 minutos): busca el videoclip');
  const cat = CAT_BY_YT.get(yt);
  // «Artista - Cançó (Video Oficial)» → títol «Cançó» i artista «Artista»
  let ti = cleanTitle(clip(msg.title, 140)) || 'Vídeo de YouTube', ar = clip(msg.ch, 60).replace(/\s*-\s*Topic$|VEVO$/i, '').trim();
  const m = ti.match(/^(.{2,48}?)\s+[-–—]\s+(.{2,})$/);
  if (m) { // normalment «Artista - Cançó»; si el canal coincideix amb la segona part, és «Cançó - Artista»
    const n = (x) => x.toLowerCase().replace(/vevo$|official|oficial|music|[^a-z0-9ñáéíóúü]/g, '');
    const a = m[1].trim(), b = m[2].trim(), c = n(ar);
    const swap = c.length > 2 && (n(b).includes(c) || c.includes(n(b))) && !(n(a).includes(c) || c.includes(n(a)));
    ar = swap ? b : a; ti = swap ? a : b;
  }
  const item = track(G, {
    yt, title: cat ? cat.title : ti, artist: cat ? cat.artist : ar,
    id: cat?.id || null, start: cat ? START[cat.id] ?? 0 : 0, dur: dur || null, by: me.id, byName: me.ownName || me.name, likes: [], addedAt: now,
  });
  G.queue.push(item);
  sortQueue(G);
  G.ev = { id: G.n, k: 'add', text: `${item.byName} ha pedido «${item.title}»`, by: me.id };
  if (!G.cur) advance(st, now, 'req'); // no sonava res: comença ara mateix
  return ok({ key: item.key });
}

export function act(st, me, team, msg, now) {
  const G = st.party;
  ensureHost(st);
  switch (msg.op) {
    case 'add': return add(st, me, msg, now);
    case 'del': {
      const q = G.queue.find((x) => x.key === msg.key);
      if (!q) return err('Esa canción ya no está en la cola');
      if (q.by !== me.id && !isHost(st, me)) return err('Solo puedes quitar tus canciones');
      G.queue = G.queue.filter((x) => x !== q);
      return ok();
    }
    case 'top': {
      if (!isHost(st, me)) return err('Solo el que manda (o la tele) puede reordenar');
      const q = G.queue.find((x) => x.key === msg.key); if (!q) return err();
      q.pin = -(++G.n); sortQueue(G); return ok();
    }
    case 'like': {
      const q = G.cur?.key === msg.key ? G.cur : G.queue.find((x) => x.key === msg.key); if (!q) return err();
      q.likes = q.likes || [];
      q.likes = q.likes.includes(me.id) ? q.likes.filter((x) => x !== me.id) : [...q.likes, me.id];
      return ok();
    }
    case 'skip': {
      if (!G.cur) return err();
      if (now - (G.cur.startAt || 0) < SKIP_GUARD_MS) return ok(); // (doble toc: no se salta també la següent)
      if (isHost(st, me) || G.cur.by === me.id) { G.ev = { id: ++G.n, k: 'skip', text: `${me.name} ha pasado a la siguiente` }; return advance(st, now, 'skip'); }
      if (!G.skips.includes(me.id)) G.skips.push(me.id);
      const need = skipNeed(st);
      if (G.skips.length >= need) { G.ev = { id: ++G.n, k: 'skip', text: 'Votación: ¡a la siguiente!' }; return advance(st, now, 'skip'); }
      return ok();
    }
    case 'auto': {
      if (!isHost(st, me)) return err('Solo el que manda (o la tele) puede cambiarlo');
      return setAuto(st, !!msg.on, now);
    }
    case 'genres': {
      if (!isHost(st, me)) return err('Solo el que manda (o la tele) puede elegir el estilo');
      return setGenres(st, msg.g, me.ownName || me.name);
    }
  }
  return err();
}
// votos para saltar: la mitad de los móviles conectados (como mínimo 2)
export const skipNeed = (st) => Math.max(2, Math.ceil(st.players.filter((p) => p.connected !== false).length / 2));

function setAuto(st, on, now) {
  const G = st.party;
  G.auto = on;
  if (on && !G.next) G.next = pickAuto(st);
  if (!on) G.next = null;
  if (on && !G.cur) advance(st, now, 'auto');
  return ok();
}

// estils de música del mode automàtic ([] = de tot). La que sona continua; la que ve es torna a triar si no hi encaixa.
function setGenres(st, g, by = '') {
  const G = st.party;
  const nw = cleanGenres(g);
  if (nw.join() === (G.genres || []).join()) return ok();
  G.genres = nw;
  if (G.auto && !fits(G, G.next)) G.next = pickAuto(st);
  const txt = nw.length ? `${nw.map((k) => GENRE[k].e).join('')} Coco DJ pone ahora: ${genreText(nw)}` : '🎶 Coco DJ vuelve a poner de todo';
  G.ev = { id: ++G.n, k: 'genre', text: by ? `${txt} (lo ha elegido ${by})` : txt };
  return ok();
}

// accions de la tele
export function tvAct(st, msg, now) {
  const G = st.party;
  switch (msg.op) {
    case 'advance': { // ha arribat el moment d'encadenar (o s'ha acabat el vídeo)
      if (!G.cur && !msg.from) return advance(st, now, 'auto');
      if (!G.cur || G.cur.key !== msg.from) return ok(); // (ja s'ha fet: una altra tele, o un salt)
      return advance(st, now, 'next');
    }
    case 'skip': if (!G.cur) return err(); if (now - (G.cur.startAt || 0) < SKIP_GUARD_MS) return ok(); G.ev = { id: ++G.n, k: 'skip', text: '⏭️ ¡La siguiente!' }; return advance(st, now, 'skip');
    case 'auto': return setAuto(st, !!msg.on, now);
    case 'genres': return setGenres(st, msg.g);
    case 'del': G.queue = G.queue.filter((x) => x.key !== msg.key); return ok();
    case 'top': { const q = G.queue.find((x) => x.key === msg.key); if (!q) return err(); q.pin = -(++G.n); sortQueue(G); return ok(); }
    case 'bad': { // aquest vídeo no va a la tele (no es pot incrustar, no existeix, s'encalla…)
      const yt = String(msg.yt || '');
      if (YT_ID.test(yt) && !G.bad.includes(yt)) G.bad = [...G.bad, yt].slice(-60);
      const who = G.cur?.key === msg.key ? G.cur : G.queue.find((x) => x.key === msg.key) || (G.next?.key === msg.key ? G.next : null);
      if (!who) return ok();
      const txt = `«${who.title}» no se puede poner${who.byName ? ` (lo había pedido ${who.byName})` : ''}: pasamos a otra`;
      G.ev = { id: ++G.n, k: 'bad', text: txt, by: who.by || null };
      if (who === G.cur) return advance(st, now, 'bad');
      if (who === G.next) { G.next = pickAuto(st); return ok(); }
      G.queue = G.queue.filter((x) => x !== who);
      return ok();
    }
    case 'dur': { // la tele ja sap quant dura el vídeo que sona (per a la barra dels mòbils)
      if (G.cur?.key === msg.key && Number(msg.dur) > 0) { G.cur.dur = Math.round(Number(msg.dur)); G.cur.from = Math.max(0, Math.round(Number(msg.t0) || 0)); G.cur.playAt = now - Math.round((Number(msg.pos) || 0) * 1000); }
      return ok();
    }
  }
  return err();
}

export function timer() { return false; }

export function pub(st) {
  const G = st.party;
  ensureHost(st);
  const slim = (q) => q && { key: q.key, yt: q.yt, alt: q.alt || null, title: q.title, artist: q.artist, id: q.id || null, start: q.start || 0, dur: q.dur || null, by: q.by || null, byName: q.byName || null, likes: (q.likes || []).length, likedBy: q.likes || [], pin: !!q.pin };
  return {
    auto: G.auto, genres: G.genres || [], host: G.host, cur: G.cur && { ...slim(G.cur), startAt: G.cur.startAt, playAt: G.cur.playAt || null, why: G.cur.why },
    queue: G.queue.slice(0, 30).map(slim), qlen: G.queue.length, next: G.next && { ...slim(G.next), fb: !!G.next.fb }, hist: G.hist.slice(-6),
    ev: G.ev, skips: G.skips.length, skipNeed: skipNeed(st), bad: G.bad.slice(-30),
  };
}
