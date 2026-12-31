// Cercador de YouTube per al DJ (des del Worker: el mòbil no pot llegir youtube.com directament per CORS)
//   GET /api/yt-search?q=…&room=ABCD → { ok, items: [{ yt, title, ch, dur, thumb }] }
//   GET /api/yt-ok?v=ID              → { ok, embeddable, title, ch }   (oEmbed: 401/403/404 = no es pot incrustar)
// Es llegeix la pàgina de resultats (només vídeos: sp=EgIQAQ==) i se'n treu ytInitialData. Amb galetes de consentiment
// (SOCS/CONSENT) perquè des d'Europa no surti el mur de «Antes de ir a YouTube». Resultats a la memòria cau 30 min
// i, com a molt, 20 cerques per minut per sala (per instància del Worker).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const HDRS = { 'user-agent': UA, 'accept-language': 'es-ES,es;q=0.9,en;q=0.6', accept: 'text/html,application/xhtml+xml', cookie: 'SOCS=CAI; CONSENT=YES+1; PREF=hl=es&gl=ES' };
const rate = new Map(); // sala → [hores de les cerques]
// YouTube pot tardar molt o no contestar: es talla abans que el mòbil es cansi d'esperar (el mòbil espera 9 s)
const timeout = (ms) => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

// "4:51" / "1:02:03" → segons
export const toSecs = (t) => String(t || '').split(':').reduce((a, x) => a * 60 + (Number(x) || 0), 0);
const runs = (o) => (o?.runs ? o.runs.map((r) => r.text).join('') : o?.simpleText || '');

// treu el JSON que hi ha just després de «marker» (comptant claus; les cometes i les barres s'han de saltar)
export function jsonAfter(html, marker) {
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const s = html.indexOf('{', i + marker.length);
  if (s < 0) return null;
  let d = 0, inStr = false, esc = false;
  for (let k = s; k < html.length; k++) {
    const c = html[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{') d++;
    else if (c === '}') { d--; if (!d) { try { return JSON.parse(html.slice(s, k + 1)); } catch { return null; } } }
  }
  return null;
}

// pàgina de resultats de YouTube → llista de vídeos (sense directes ni vídeos sense durada)
export function parseResults(html, max = 20) {
  const data = jsonAfter(html, 'var ytInitialData =') || jsonAfter(html, 'window["ytInitialData"] =') || jsonAfter(html, 'ytInitialData =');
  if (!data) return null;
  const out = [], seen = new Set();
  (function walk(o, depth) {
    if (!o || typeof o !== 'object' || depth > 40 || out.length >= max) return;
    const v = o.videoRenderer;
    if (v && v.videoId) {
      const len = runs(v.lengthText);
      const live = (v.badges || []).some((b) => /LIVE/.test(b?.metadataBadgeRenderer?.style || '')) || (v.thumbnailOverlays || []).some((x) => x?.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE');
      if (len && !live && !seen.has(v.videoId)) {
        seen.add(v.videoId);
        out.push({ yt: v.videoId, title: runs(v.title).slice(0, 140), ch: runs(v.ownerText || v.longBylineText || v.shortBylineText).slice(0, 60), dur: toSecs(len), thumb: `https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`, views: runs(v.shortViewCountText || v.viewCountText).slice(0, 30) });
      }
      return;
    }
    if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
    for (const k in o) walk(o[k], depth + 1);
  })(data, 0);
  return out;
}

export async function ytApi(req, url, ctx) {
  if (url.pathname === '/api/yt-search') {
    const q = String(url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!q) return json({ ok: false, error: 'Escribe qué quieres buscar' }, 400);
    const room = String(url.searchParams.get('room') || '-').toUpperCase().slice(0, 4);
    const now = Date.now(), list = (rate.get(room) || []).filter((t) => now - t < 60000);
    if (list.length >= 20) return json({ ok: false, error: 'Demasiadas búsquedas seguidas: espera un poquito', rate: true }, 429);
    list.push(now); rate.set(room, list);
    if (rate.size > 500) rate.clear();
    const cacheKey = new Request('https://cache.local/yt-search?q=' + encodeURIComponent(q.toLowerCase()));
    const cache = globalThis.caches?.default;
    try { const hit = await cache?.match(cacheKey); if (hit) return hit; } catch {}
    let items = null, why = '';
    try {
      const r = await fetch('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAQ%253D%253D&hl=es&gl=ES', { headers: HDRS, redirect: 'follow', signal: timeout(5000) });
      if (!r.ok) why = 'HTTP ' + r.status;
      else if (/consent\.(youtube|google)\.com/.test(r.url)) why = 'consent';
      else items = parseResults(await withTimeout(r.text(), 3000));
      if (!items && !why) why = 'parse';
    } catch (e) { why = 'fetch'; }
    if (!items) return json({ ok: false, error: 'YouTube no responde ahora mismo', why }, 502);
    const res = json({ ok: true, items }, 200, { 'cache-control': 'public, max-age=1800' });
    try { if (items.length && cache) ctx?.waitUntil?.(cache.put(cacheKey, res.clone())); } catch {}
    return res;
  }
  if (url.pathname === '/api/yt-ok') {
    const v = String(url.searchParams.get('v') || '');
    if (!/^[A-Za-z0-9_-]{11}$/.test(v)) return json({ ok: false, error: 'Vídeo no válido' }, 400);
    try {
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v), { headers: { 'user-agent': UA, 'accept-language': 'es-ES' }, signal: timeout(4000) });
      if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) return json({ ok: true, embeddable: false, status: r.status });
      if (!r.ok) return json({ ok: false, error: 'YouTube no responde', status: r.status }, 502);
      const j = await r.json();
      return json({ ok: true, embeddable: true, title: String(j.title || '').slice(0, 140), ch: String(j.author_name || '').slice(0, 60) }, 200, { 'cache-control': 'public, max-age=3600' });
    } catch { return json({ ok: false, error: 'YouTube no responde' }, 502); }
  }
  return json({ ok: false, error: 'No encontrado' }, 404);
}
