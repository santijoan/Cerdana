import { DurableObject } from 'cloudflare:workers';
import { newState, handle, onTimer, publicView, playerView } from './game.js';
import { ytApi } from './yt.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/yt-')) return ytApi(req, url, ctx); // cercador del DJ
    if (url.pathname === '/api/new' && req.method === 'POST') {
      // busca un código libre
      for (let k = 0; k < 10; k++) {
        let code = '';
        for (let i = 0; i < 4; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
        const stub = env.GAME.get(env.GAME.idFromName(code));
        const r = await stub.fetch(`https://do/init?code=${code}`, { method: 'POST' });
        if (r.ok) return Response.json({ code });
      }
      return Response.json({ error: 'No quedan códigos libres' }, { status: 500 });
    }
    const m = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Hacía falta un WebSocket', { status: 426 });
      const stub = env.GAME.get(env.GAME.idFromName(m[1]));
      return stub.fetch(req);
    }
    // /p/ABCD → página del móvil ; /tv/ABCD → página de la tele
    if (/^\/p(\/[A-Za-z]{4})?\/?$/.test(url.pathname)) return serveStatic(env, req, '/play');
    if (/^\/tv(\/[A-Za-z]{4})?\/?$/.test(url.pathname)) return serveStatic(env, req, '/tv');
    return serveStatic(env, req, url.pathname);
  },
};

// Fitxers estàtics: en local (wrangler dev) des de ./public; publicat, des del bucket R2 "misteri-cerdanya"
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', mp3: 'audio/mpeg', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', ico: 'image/x-icon', webmanifest: 'application/manifest+json', mp4: 'video/mp4' };
async function serveStatic(env, req, path) {
  if (env.ASSETS) return env.ASSETS.fetch(new Request(new URL(path, req.url), req));
  let key = decodeURIComponent(path).replace(/^\/+/, '');
  if (key === '' || key.endsWith('/')) key += 'index.html';
  if (!key.includes('.')) key += '.html';
  if (key.includes('..')) return new Response('No encontrado', { status: 404 });
  const range = req.headers.get('range');
  const obj = await env.FILES.get(key, range ? { range: req.headers } : undefined);
  if (!obj) return new Response('No encontrado', { status: 404 });
  const ext = key.split('.').pop();
  const long = /^(audio|emoji|vendor|shared\/fonts)\//.test(key);
  const headers = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': long ? 'public, max-age=604800' : 'no-cache', etag: obj.httpEtag, 'accept-ranges': 'bytes' };
  // peticions parcials (Safari/iPad les necessita per reproduir àudio)
  if (range && obj.range && obj.body) {
    const off = obj.range.offset ?? (obj.size - obj.range.suffix), len = obj.range.length ?? (obj.size - off);
    return new Response(obj.body, { status: 206, headers: { ...headers, 'content-range': `bytes ${off}-${off + len - 1}/${obj.size}`, 'content-length': String(len) } });
  }
  return new Response(obj.body, { headers });
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.st = null;
    ctx.blockConcurrencyWhile(async () => {
      this.st = (await ctx.storage.get('state')) || null;
    });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.st && Date.now() - (this.st.updatedAt || this.st.createdAt) < 1000 * 60 * 60 * 24 * 60) return new Response('ocupat', { status: 409 });
      // limpia partidas antiguas
      await this.ctx.storage.deleteAll();
      this.st = newState(url.searchParams.get('code'));
      await this.save();
      return new Response('ok');
    }
    if (!this.st) return new Response('La partida no existe', { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: null, pid: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  async save() {
    this.st.seq++;
    this.st.updatedAt = Date.now();
    await this.ctx.storage.put('state', this.st);
    if (this.st.timer) await this.ctx.storage.setAlarm(this.st.timer.at);
    else await this.ctx.storage.deleteAlarm();
  }

  send(ws, obj) {
    try { ws.send(JSON.stringify(obj)); } catch {}
  }

  viewFor(att) {
    return att.role === 'player' ? playerView(this.st, att.pid) : publicView(this.st);
  }

  broadcast(exceptPid) {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() || {};
      if (!att.role) continue;
      this.send(ws, { t: 'state', s: this.viewFor(att) });
    }
  }

  refreshConnected(exclude) {
    const online = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      const att = ws.deserializeAttachment() || {};
      if (att.role === 'player') online.add(att.pid);
    }
    let changed = false;
    for (const p of this.st.players) {
      const c = online.has(p.id);
      if (!!p.connected !== c) { p.connected = c; changed = true; }
    }
    return changed;
  }

  async photosFor(ids) {
    const out = {};
    const keys = ids.map((id) => 'photo:' + id);
    const got = await this.ctx.storage.get(keys);
    for (const [k, v] of got) out[k.slice(6)] = v;
    return out;
  }

  async webSocketMessage(ws, raw) {
    if (!this.st) return;
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const att = ws.deserializeAttachment() || {};
    // xarxa de seguretat: si l'alarma s'ha perdut (p. ex. el servidor s'ha reiniciat) i el rellotge ja ha vençut,
    // qualsevol missatge (els mòbils i la tele fan ping cada 20 s) fa avançar la partida
    if (this.st.timer && Date.now() > this.st.timer.at + 1500) await this.alarm();

    if (msg.t === 'hello') {
      const role = msg.role === 'tv' ? 'tv' : 'player';
      const dev = role === 'player' ? String(msg.pid || '').slice(0, 40) : null;
      // un mòbil nou pot haver ocupat el lloc d'un jugador (alias dispositiu -> jugador)
      const pid = dev ? (this.st.alias?.[dev] || dev) : null;
      ws.serializeAttachment({ role, pid, dev });
      this.refreshConnected();
      this.send(ws, { t: 'photos', photos: await this.photosFor(this.st.players.map((p) => p.id)) });
      await this.save();
      this.broadcast();
      return;
    }
    if (msg.t === 'ping') return this.send(ws, { t: 'pong' });
    if (!att.role) return;

    // Karaoke: el nivell del micròfon del mòbil de qui canta va directe a la tele (afinòmetre en directe). No es desa res.
    if (msg.t === 'kkm') {
      if (att.role !== 'player' || this.st.phase !== 'party' || this.st.party?.kind !== 'karaoke' || this.st.party.step?.k !== 'sing') return;
      if (!this.st.party.teams.find((t) => t.id === this.st.party.step.team)?.pids.includes(att.pid)) return; // només qui canta
      const c = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0);
      const txt = JSON.stringify({ t: 'kkm', p: att.pid, n: Number(msg.n) || 0, l: c(msg.l), s: c(msg.s), v: msg.v ? 1 : 0 });
      for (const s of this.ctx.getWebSockets()) if ((s.deserializeAttachment() || {}).role === 'tv') { try { s.send(txt); } catch {} }
      return;
    }
    // Batalla de tanques: els mandos del mòbil van directes a la tele (i la tele avisa els mòbils de vides i rondes).
    // No es desa res: és un simple repetidor, perquè la simulació la fa la tele.
    // Úbeda al volante: igual, mandos {t:'cc'} cap a la tele i estat {t:'cch'} cap als mòbils
    if (msg.t === 'cc' || msg.t === 'cch') {
      if (this.st.phase !== 'party' || this.st.party?.kind !== 'coche' || raw.length > 3000) return;
      const n = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, Math.round(v * 100) / 100)) : 0);
      const c = (v) => Math.floor(Number(v) || 0) % 1e6;
      let out, to;
      if (msg.t === 'cc' && att.role === 'player') { out = { t: 'cc', p: att.pid, x: n(msg.x), y: n(msg.y), g: n(msg.g), b: n(msg.b), h: msg.h ? 1 : 0, k: msg.k ? 1 : 0, e: c(msg.e), j: c(msg.j), ch: c(msg.ch), cw: String(msg.cw || '').slice(0, 4) }; to = 'tv'; }
      else if (msg.t === 'cch' && att.role === 'tv' && msg.d && typeof msg.d === 'object') { out = { t: 'cch', r: Number(msg.r) || 0, d: msg.d }; to = 'player'; }
      if (!out) return;
      const txt = JSON.stringify(out);
      for (const s of this.ctx.getWebSockets()) if ((s.deserializeAttachment() || {}).role === to) { try { s.send(txt); } catch {} }
      return;
    }
    if (msg.t === 'tk' || msg.t === 'tkh') {
      if (this.st.phase !== 'party' || this.st.party?.kind !== 'tanques') return;
      const n = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, Math.round(v * 100) / 100)) : 0);
      let out, to;
      if (msg.t === 'tk' && att.role === 'player') { out = { t: 'tk', p: att.pid, mx: n(msg.mx), my: n(msg.my), ax: n(msg.ax), ay: n(msg.ay), f: Math.floor(Number(msg.f) || 0) % 1e6, fa: Number.isFinite(msg.fa) ? Math.round(msg.fa * 1000) / 1000 : null }; to = 'tv'; }
      else if (msg.t === 'tkh' && att.role === 'tv' && msg.h && typeof msg.h === 'object' && raw.length < 4000) { out = { t: 'tkh', r: Number(msg.r) || 0, ph: String(msg.ph || '').slice(0, 10), h: msg.h }; to = 'player'; }
      if (!out) return;
      const txt = JSON.stringify(out);
      for (const s of this.ctx.getWebSockets()) if ((s.deserializeAttachment() || {}).role === to) { try { s.send(txt); } catch {} }
      return;
    }

    // Dibuixos del joc "dibuixa i endevina": es guarden a part (no viatgen amb l'estat) i es demanen quan calen
    if (msg.t === 'getDraw') {
      const keys = (Array.isArray(msg.keys) ? msg.keys : []).filter((k) => typeof k === 'string' && k.startsWith('draw:')).slice(0, 60);
      if (!keys.length) return;
      const got = await this.ctx.storage.get(keys);
      const draws = {};
      for (const [k, v] of got) draws[k] = v;
      return this.send(ws, { t: 'draws', draws });
    }
    if (msg.t === 'act' && msg.a === 'g' && msg.img !== undefined) {
      if (att.role !== 'player' || typeof msg.img !== 'string' || msg.img.length > 250000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(msg.img)) return this.send(ws, { t: 'error', error: 'No se ha podido enviar el dibujo' });
      if (this.st.phase !== 'party' || this.st.party?.stage !== 'draw' || this.st.paused) return this.send(ws, { t: 'error', error: this.st.paused ? 'La partida está en pausa' : 'Ya hemos pasado a otra cosa' });
      const tm = this.st.party.teams.find((t) => t.pids.includes(att.pid));
      if (!tm || this.st.party.done?.[tm.id]) return; // ja l'havien enviat (doble toc): no cal desar-lo
      const key = 'draw:' + (this.st.games || 0) + ':' + Math.random().toString(36).slice(2, 10);
      await this.ctx.storage.put(key, msg.img);
      msg.img = key;
    }

    if (msg.t === 'photo' && att.role === 'player') {
      const p = this.st.players.find((x) => x.id === att.pid);
      if (!p || typeof msg.data !== 'string' || msg.data.length > 200000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(msg.data)) return;
      await this.ctx.storage.put('photo:' + p.id, msg.data);
      p.photoV = (p.photoV || 0) + 1;
      for (const s of this.ctx.getWebSockets()) this.send(s, { t: 'photos', photos: { [p.id]: msg.data } });
      await this.save();
      this.broadcast();
      return;
    }

    if (msg.t === 'act' && msg.a === 'reclaim' && att.role === 'player') {
      // Continuar des d'un altre mòbil: ocupar un jugador que no està connectat
      const target = this.st.players.find((p) => p.id === msg.target);
      const mine = this.st.players.find((p) => p.id === att.pid);
      const busy = target && this.ctx.getWebSockets().some((s) => s !== ws && (s.deserializeAttachment() || {}).pid === target.id);
      if (!target || mine || busy) return this.send(ws, { t: 'error', error: busy ? 'Este jugador está conectado en otro móvil' : 'No se puede' });
      this.st.alias = { ...(this.st.alias || {}), [att.dev || att.pid]: target.id };
      ws.serializeAttachment({ ...att, pid: target.id });
      this.refreshConnected();
      this.send(ws, { t: 'photos', photos: await this.photosFor(this.st.players.map((p) => p.id)) });
      await this.save();
      this.broadcast();
      return;
    }
    if (msg.t === 'act') {
      let res;
      try { res = handle(this.st, att, msg, Date.now()); } catch (e) {
        console.error('handle', e);
        this.st = (await this.ctx.storage.get('state')) || this.st; // torna a l'últim estat bo
        return this.send(ws, { t: 'error', error: 'Error inesperado' });
      }
      if (!res.ok) {
        this.send(ws, { t: 'error', error: res.error });
        return;
      }
      this.refreshConnected();
      if ((msg.a === 'leave' || msg.a === 'kick') && att.role === 'tv') await this.ctx.storage.delete('photo:' + msg.pid);
      if (msg.a === 'start' || msg.a === 'restart') { // esborra els dibuixos de partides anteriors
        const old = [...(await this.ctx.storage.list({ prefix: 'draw:' })).keys()].filter((k) => !k.startsWith('draw:' + (this.st.games || 0) + ':') || msg.a === 'restart');
        for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
      }
      await this.save();
      if (res.silentFor) {
        // sólo cambia algo privado de este jugador
        for (const s of this.ctx.getWebSockets()) {
          const a = s.deserializeAttachment() || {};
          if (a.role === 'player' && [].concat(res.silentFor).includes(a.pid)) this.send(s, { t: 'state', s: this.viewFor(a) });
        }
      } else this.broadcast();
    }
  }

  async alarm() {
    if (!this.st) return;
    if (onTimer(this.st, Date.now())) {
      await this.save();
      this.broadcast();
    } else if (this.st.timer) {
      await this.ctx.storage.setAlarm(this.st.timer.at);
    }
  }

  async webSocketClose(ws) {
    try { ws.close(); } catch {}
    if (!this.st) return;
    if (this.refreshConnected(ws)) {
      await this.save();
      this.broadcast();
    }
  }

  async webSocketError(ws) {
    return this.webSocketClose(ws);
  }
}
