import { CARD, SUSPECTS, SPACE_INFO, KIND_LABEL, solText } from './data.js';
import { faceImg } from './faces.js';
import { roomImg } from './rooms.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SUS = Object.fromEntries(SUSPECTS.map((s) => [s.id, s]));

// Connexió amb reconnexió automàtica
export function connect(code, role, pid, handlers) {
  let ws, alive = false, timer, retry = 0, closedByUs = false, lastIn = 0, probeT = 0;
  // connexió morta sense avís (la wifi de la tele cau i torna): si no arriba res (ni el pong) en un temps, se'n obre una de nova
  const revive = () => {
    if (closedByUs) return;
    const old = ws; if (old) { old.onclose = null; old.onmessage = null; try { old.close(); } catch {} }
    ws = null; alive = false; clearInterval(timer); handlers.onStatus?.(false);
    open();
  };
  const probe = (ms) => { if (!alive || probeT) return; const t0 = Date.now(); try { ws.send('{"t":"ping"}'); } catch {} probeT = setTimeout(() => { probeT = 0; if (alive && lastIn < t0) revive(); }, ms); };
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const api = {
    send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); else handlers.onError?.('Sin conexión… reconectando'); },
    act(a, extra = {}) { api.send({ t: 'act', a, ...extra }); },
    get connected() { return alive; },
    close() { closedByUs = true; ws?.close(); },
  };
  function open() {
    if (ws && ws.readyState <= 1) return;
    ws = new WebSocket(`${proto}://${location.host}/ws/${code}`);
    ws.onopen = () => {
      alive = true; retry = 0;
      ws.send(JSON.stringify({ t: 'hello', role, pid }));
      handlers.onStatus?.(true);
      clearInterval(timer);
      lastIn = Date.now();
      timer = setInterval(() => { if (Date.now() - lastIn > 35000) return revive(); try { ws.send('{"t":"ping"}'); } catch {} }, 20000);
    };
    ws.onmessage = (e) => {
      lastIn = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === 'state') handlers.onState?.(m.s);
      else if (m.t === 'photos') handlers.onPhotos?.(m.photos);
      else if (m.t === 'draws') handlers.onDraws?.(m.draws);
      else if (m.t === 'error') handlers.onError?.(m.error);
      else if (m.t === 'gone') { closedByUs = true; handlers.onGone?.(); }
      else window.dispatchEvent(new CustomEvent('netmsg', { detail: m })); // missatges propis d'un joc (p. ex. els tanquis)
    };
    ws.onclose = () => {
      alive = false; clearInterval(timer);
      handlers.onStatus?.(false);
      if (closedByUs) return;
      retry++;
      setTimeout(open, Math.min(4000, 300 * retry));
    };
  }
  open();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !closedByUs) { open(); probe(4000); }
  });
  window.addEventListener('online', () => { if (!closedByUs) { open(); probe(4000); } });
  return api;
}

export const colorOf = (p) => (typeof p === 'object' && p?.color) || SUS[typeof p === 'string' ? p : p?.char]?.color || '#555';
// Seients de joc: en parelles (Misteri, bingos, trivial) només compta el primer de cada parella
export const seats = (s) => s.players.filter((p) => !p.partnerOf);
export function avatar(p, photos, cls = '') {
  if (typeof p === 'object' && p?.mates?.length) { // parella: les cares partides dins del mateix cercle
    const all = [{ ...p, mates: undefined }, ...p.mates];
    const n = all.length;
    return `<span class="av duo ${cls}" style="--c:${colorOf(p)};--n:${n}">${all.map((x) => `<span class="h">${avatar(x, photos)}</span>`).join('')}</span>`;
  }
  const charId = typeof p === 'string' ? p : p.char;
  const photo = typeof p === 'object' && photos?.[p.id];
  const style = `--c:${colorOf(p)}`;
  if (photo) return `<span class="av ${cls}" style="${style}"><img src="${photo}" alt=""></span>`;
  if (typeof p === 'object' && p.guest) { // invitat: inicial del nom sobre el seu color
    const ini = esc((p.ownName || p.name || '?').trim().charAt(0).toUpperCase());
    return `<span class="av ${cls}" style="${style}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${colorOf(p)}"/><text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Fredoka, sans-serif" font-weight="700" font-size="52" fill="#fff">${ini}</text></svg></span>`;
  }
  return `<span class="av ${cls}" style="${style}">${faceImg(charId)}</span>`;
}

export function cardHTML(id, opts = {}) {
  const c = CARD[id];
  if (!c) return '';
  const pl = opts.players?.find((p) => p.char === id);
  const photo = pl && opts.photos?.[pl.id];
  let pic;
  if (c.kind === 'suspect') pic = photo ? `<img src="${photo}" alt="">` : `<span class="face">${faceImg(id)}</span>`;
  else if (c.kind === 'room') pic = `<span class="rimg">${roomImg(id)}</span>`;
  else pic = `<span class="emo">${c.emoji}</span>`;
  return `<div class="card k-${c.kind} ${opts.cls || ''}" data-card="${id}" ${opts.attrs || ''}>
    <div class="card-kind">${KIND_LABEL[c.kind]}</div><div class="card-pic">${pic}</div><div class="card-name">${esc(c.name)}</div>${opts.extra || ''}</div>`;
}

export function spaceLabel(board, i) {
  const sp = board[i];
  if (sp.type === 'room') return { emoji: CARD[sp.room].emoji, label: CARD[sp.room].name, room: true, desc: '¡Aquí puedes hacer una sospecha!' };
  const info = SPACE_INFO[sp.type];
  return { emoji: info.emoji, label: info.label, room: false, desc: info.desc };
}

export function toast(msg, ms = 2600) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}

let lock = null;
export async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !lock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => (lock = null));
    }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && lock === null) keepAwake(); });

export const sugText = solText;
// opcions de les votacions familiars: la família i també els invitats que juguen
export function voteOpts(s) {
  const one = (p) => ({ ...p, mates: undefined, name: p.ownName || p.name });
  const fam = SUSPECTS.map((c) => { const pl = s.players.find((p) => p.char === c.id && !p.guest); return { id: c.id, name: c.short, color: c.color, av: pl ? one(pl) : c.id }; });
  return [...fam, ...s.players.filter((p) => p.guest).map((p) => ({ id: p.id, name: p.ownName || p.name, color: p.color, av: one(p) }))];
}
