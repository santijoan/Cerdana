// 🎧 DJ / Fiesta: el mòbil. Què sona, la cua i el cercador per demanar cançons (YouTube, catàleg o enllaç).
// Qualsevol de la sala hi pot demanar (també qui entra a mitja festa). L'amfitrió (👑) pot saltar, pujar i treure.
// La pantalla es corregeix sense refer-la (play.js: morph), així el text del cercador no es perd quan canvia la cua.
// 🎚️ Estils: qui mana tria quina música posa el mode automàtic (tothom ho veu); a «🔥 Éxitos» cadascú pot filtrar el
// catàleg (per defecte, i cada cop que Coco DJ canvia d'estil, pels estils que sonen).
import { DJ, DANCE, CAT, CAT_BY_YT, GENRES, inGenres, genreText, parseYtLink, fmtDur, ytThumb, cleanTitle } from './dj-data.js';

export const open = true; // no cal ser de cap equip
const ui = { tab: 'yt', q: '', link: '', res: null, src: '', busy: false, note: '', adding: {}, sugg: null, suggKey: '', shown: null, browse: null, djKey: '', blocked: {} };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const fromCat = (v) => ({ yt: v.yt, title: `${v.artist} - ${v.title}`, show: v.title, ch: v.artist, dur: 0, cat: true, year: v.year });
// cerca al catàleg de videoclips (si YouTube no respon)
function localSearch(q) {
  const w = norm(q).split(' ').filter(Boolean);
  if (!w.length) return [];
  return CAT.map((v) => { const h = norm(v.title + ' ' + v.artist); const n = w.filter((x) => h.includes(x)).length; return { v, n: n + (DANCE[v.id] ? 0.3 : 0) }; })
    .filter((x) => x.n >= Math.max(1, w.length * 0.6)).sort((a, b) => b.n - a.n).slice(0, 15).map((x) => fromCat(x.v));
}
const browseSel = (S) => ui.browse || S.party.genres || [];
function suggestions(S) {
  const sel = browseSel(S), key = sel.join();
  if (!ui.sugg || ui.suggKey !== key) {
    ui.suggKey = key;
    const played = new Set([...(S.party.hist || []).map((h) => h.yt), S.party.cur?.yt]);
    const pool = CAT.filter((v) => (sel.length ? inGenres(v.id, sel) : DANCE[v.id]) && !played.has(v.yt));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    ui.sugg = pool.slice(0, 12).map(fromCat);
  }
  return ui.sugg;
}
async function search(S, ctx) {
  const q = ui.q.trim();
  if (!q) return ctx.toast('Escribe una canción o un artista');
  const id = parseYtLink(q);
  if (id) { ui.link = q; ui.tab = 'link'; return pasteLink(S, ctx); }
  ui.busy = true; ui.note = ''; ctx.rerender();
  let items = null, why = '';
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 9000);
    const r = await fetch(`/api/yt-search?q=${encodeURIComponent(q)}&room=${encodeURIComponent(S.code)}`, { signal: ac.signal });
    clearTimeout(t);
    const j = await r.json().catch(() => null);
    if (j?.ok) items = j.items; else why = j?.error || 'error';
  } catch { why = 'sin conexión'; }
  ui.busy = false;
  if (items && items.length) { ui.res = items; ui.src = 'yt'; }
  else { ui.res = localSearch(q); ui.src = 'cat'; ui.note = items ? 'YouTube no ha encontrado nada; mira en nuestro catálogo:' : 'YouTube no responde ahora mismo. Estos son resultados de nuestro catálogo de videoclips; también puedes pegar un enlace de YouTube (pestaña 🔗).'; }
  ctx.rerender();
}
async function pasteLink(S, ctx) {
  const id = parseYtLink(ui.link);
  if (!id) return ctx.toast('Ese enlace no parece de YouTube');
  const cat = CAT_BY_YT.get(id);
  ui.res = [cat ? fromCat(cat) : { yt: id, title: 'Vídeo de YouTube', ch: '', dur: 0 }]; ui.src = 'link'; ui.note = ''; ctx.rerender();
  if (!cat) { const i = await check(id); if (i?.title) { ui.res = [{ yt: id, title: i.title, ch: i.ch || '', dur: 0 }]; ctx.rerender(); } }
}
// ¿se puede poner en la tele? (oEmbed). Si no se puede comprobar, se deja probar (la tele lo salta si falla)
async function check(id) {
  try { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000); const r = await fetch('/api/yt-ok?v=' + id, { signal: ac.signal }); clearTimeout(t); const j = await r.json(); return j?.ok ? j : null; } catch { return null; }
}
async function add(S, ctx, it) {
  if (ui.adding[it.yt]) return;
  ui.adding[it.yt] = Date.now(); ctx.rerender();
  if (!it.cat) {
    const c = await check(it.yt);
    if (c && c.embeddable === false) { delete ui.adding[it.yt]; ui.blocked[it.yt] = 1; ctx.toast('😕 Ese vídeo no se puede poner en la tele (YouTube no lo deja). Prueba con otro.', 4500); return ctx.rerender(); }
    if (c?.title && (!it.title || it.title === 'Vídeo de YouTube')) it.title = c.title;
  }
  ctx.vib(30);
  ctx.act('add', { yt: it.yt, title: it.title, ch: it.ch, dur: it.dur || 0 });
  setTimeout(() => { delete ui.adding[it.yt]; ctx.rerender(); }, 4000);
}

// botons d'estils («Todo» + GENRES); attr: data-djbr (filtre del catàleg) o data-djgs (el que posa Coco DJ)
const chips = (sel, attr) => `<button class="djp-chip ${sel.length ? '' : 'on'}" data-${attr}="">🎶 Todo</button>`
  + GENRES.map((g) => `<button class="djp-chip ${sel.includes(g.k) ? 'on' : ''}" data-${attr}="${g.k}">${g.e} ${g.s}</button>`).join('');
const toggle = (sel, k) => (!k ? [] : sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k]);
const who = (S, ctx, it, cls = 'sm') => {
  if (!it?.by) return '';
  const p = ctx.P(it.by) || { id: it.by, name: it.byName || '?', guest: true, char: 'guest' };
  return `<span class="djp-by">${ctx.avatar(p, ctx.photos, cls)}${ctx.esc(it.byName || p.name)}</span>`;
};

export function view(S, ctx) {
  const G = S.party, esc = ctx.esc, me = ctx.pid, host = G.host === me, c = G.cur;
  const dk = (G.genres || []).join(); if (dk !== ui.djKey) { ui.djKey = dk; ui.browse = null; } // (Coco DJ canvia d'estil: «Éxitos» el segueix)
  const inQ = new Set([...(G.queue || []).map((q) => q.yt), c?.yt].filter(Boolean));
  const mine = (G.queue || []).filter((q) => q.by === me).length;
  const now = c ? `<div class="panel djp-now"><img src="${ytThumb(c.yt)}" alt=""><div class="djp-nt"><small>${c.by ? '🙋 Petición' : '🎶 Suena ahora'}</small><b>${esc(c.title)}</b><span>${esc(c.artist || '')}</span>${who(S, ctx, c)}</div>
      <div class="djp-na"><button class="djp-like ${(c.likedBy || []).includes(me) ? 'on' : ''}" data-djlike="${c.key}">❤️${c.likes ? ' ' + c.likes : ''}</button>
      <button class="btn ghost sm" data-djskip>${host || c.by === me ? '⏭️ Siguiente' : `⏭️ Saltar (${G.skips}/${G.skipNeed})`}</button></div></div>`
    : `<div class="panel center djp-now0">🔇 Ahora no suena nada. ¡Pide una canción!</div>`;
  const tabs = [['yt', '🔎 Buscar'], ['dance', '🔥 Éxitos'], ['link', '🔗 Enlace']].map(([k, t]) => `<button class="djp-tab ${ui.tab === k ? 'on' : ''}" data-djtab="${k}">${t}</button>`).join('');
  let box = '', list = null;
  if (ui.tab === 'yt') { box = `<div class="djp-sbox"><input id="djq" type="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="Canción o artista…" value="${esc(ui.q)}"><button class="btn green sm" data-djgo ${ui.busy ? 'disabled' : ''}>${ui.busy ? '⏳' : '🔎'}</button></div>`; list = ui.src === 'link' ? null : ui.res; }
  else if (ui.tab === 'dance') {
    const sel = browseSel(S);
    box = `<div class="djp-chips">${chips(sel, 'djbr')}</div><p class="muted djp-hint">${sel.length ? 'Éxitos de nuestro catálogo' : 'Éxitos para bailar de nuestro catálogo'} <button class="djp-mini" data-djshuffle>🔀 Otras</button></p>`;
    list = ui.shown = suggestions(S);
  }
  else { box = `<div class="djp-sbox"><input id="djlink" type="url" autocomplete="off" placeholder="Pega aquí el enlace de YouTube" value="${esc(ui.link)}"><button class="btn green sm" data-djlinkgo>OK</button></div><p class="muted djp-hint">En YouTube: Compartir → Copiar enlace, y pégalo aquí.</p>`; list = ui.src === 'link' ? ui.res : null; }
  const full = mine >= DJ.MAX_PENDING;
  const rows = (list || []).map((it, k) => {
    const st = inQ.has(it.yt) ? '<span class="djp-ok">✔ En la cola</span>' : ui.blocked[it.yt] ? '<span class="djp-no">🚫 No se puede</span>' : ui.adding[it.yt] ? '<span class="djp-ok">⏳</span>' : `<button class="btn green sm" data-djadd="${k}" ${full ? 'disabled' : ''}>➕</button>`;
    return `<div class="djp-r"><img src="${ytThumb(it.yt)}" alt="" loading="lazy"><div class="djp-rt"><b>${esc(it.show || cleanTitle(it.title))}</b><small>${esc(it.ch || '')}${it.dur ? ' · ' + fmtDur(it.dur) : ''}${it.year ? ' · ' + it.year : ''}${it.views ? ' · ' + esc(it.views) : ''}</small></div>${st}</div>`;
  }).join('');
  const res = ui.busy ? '<p class="center muted">Buscando en YouTube…</p>' : (ui.note ? `<p class="djp-note">${esc(ui.note)}</p>` : '') + (list ? rows || '<p class="center muted">No hay resultados</p>' : '');
  const q = G.queue || [];
  const qrows = q.map((it, k) => `<div class="djp-q ${it.by === me ? 'me' : ''}"><em>${k + 1}</em><img src="${ytThumb(it.yt)}" alt=""><div class="djp-rt"><b>${esc(it.title)}</b><small>${esc(it.artist || '')}</small>${who(S, ctx, it)}</div>
      <span class="djp-qa">${host && k ? `<button class="djp-mini" data-djtop="${it.key}">⬆️</button>` : ''}${host || it.by === me ? `<button class="djp-mini" data-djdel="${it.key}">🗑️</button>` : ''}</span></div>`).join('')
    + (G.next && G.auto ? `<div class="djp-q auto"><em>🤖</em><img src="${ytThumb(G.next.yt)}" alt=""><div class="djp-rt"><b>${esc(G.next.title)}</b><small>${esc(G.next.artist || '')} · si nadie pide nada${G.next.fb ? ' (ya han sonado todas las del estilo)' : ''}</small></div></div>` : '');
  return `<div class="djp">
    <h2 class="djp-h">🎧 Coco DJ <small>${G.auto ? '🤖 automático' : '🙋 solo peticiones'}</small><small class="djp-style">🎚️ ${esc(genreText(G.genres))}</small></h2>
    ${now}
    <div class="panel djp-add"><h3>🙋 Pide una canción <small>${mine}/${DJ.MAX_PENDING}</small></h3>
      ${full ? `<p class="djp-note">Ya tienes ${DJ.MAX_PENDING} canciones esperando: cuando suene alguna podrás pedir otra.</p>` : ''}
      <div class="djp-tabs">${tabs}</div>${box}<div class="djp-res">${res}</div></div>
    <div class="panel djp-cola"><h3>⏭️ A continuación <small>${q.length ? q.length + ' en la cola' : 'cola vacía'}</small></h3>${qrows || '<p class="muted center">Nadie ha pedido nada todavía.</p>'}</div>
    ${host ? `<div class="panel djp-host"><b>👑 Mandas tú</b><span class="muted">Puedes saltar, subir y quitar canciones.</span><button class="btn ${G.auto ? 'green' : 'ghost'} sm" data-djauto>🤖 Automático: ${G.auto ? 'SÍ' : 'NO'}</button>
      <b>🎚️ ¿Qué música pone Coco DJ?</b><div class="djp-chips">${chips(G.genres || [], 'djgs')}</div><small>Puedes elegir varios. Lo que se pide suena siempre.</small></div>` : ''}
  </div>`;
}

export function bind(S, ctx) {
  const $ = ctx.$, $$ = ctx.$$;
  const q = $('#djq');
  if (q) { q.oninput = () => (ui.q = q.value); q.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); q.blur(); search(S, ctx); } }; }
  const l = $('#djlink');
  if (l) { l.oninput = () => (ui.link = l.value); l.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); pasteLink(S, ctx); } }; l.onpaste = () => setTimeout(() => { ui.link = l.value; if (parseYtLink(ui.link)) pasteLink(S, ctx); }, 50); }
  const go = $('[data-djgo]'); if (go) go.onclick = () => { if (q) ui.q = q.value; search(S, ctx); };
  const lg = $('[data-djlinkgo]'); if (lg) lg.onclick = () => { if (l) ui.link = l.value; pasteLink(S, ctx); };
  $$('[data-djtab]').forEach((b) => (b.onclick = () => { ui.tab = b.dataset.djtab; if (ui.tab !== 'link' && ui.src === 'link') { ui.res = null; ui.src = ''; } ctx.rerender(); if (ui.tab === 'yt') setTimeout(() => $('#djq')?.focus(), 30); }));
  $$('[data-djbr]').forEach((b) => (b.onclick = () => { ui.browse = toggle(browseSel(S), b.dataset.djbr); ui.sugg = null; ctx.rerender(); }));
  $$('[data-djgs]').forEach((b) => (b.onclick = () => {
    const base = ui.optG && Date.now() - ui.optAt < 1500 ? ui.optG : S.party.genres || []; // (tocs ràpids seguits)
    ui.optG = toggle(base, b.dataset.djgs); ui.optAt = Date.now();
    ctx.vib(15); ctx.act('genres', { g: ui.optG });
  }));
  const sh = $('[data-djshuffle]'); if (sh) sh.onclick = () => { ui.sugg = null; ctx.rerender(); };
  $$('[data-djadd]').forEach((b) => (b.onclick = () => {
    const list = ui.tab === 'dance' ? ui.shown : ui.res; // (la llista que es veu, encara que hagi canviat l'estil)
    const it = list?.[Number(b.dataset.djadd)];
    if (it) add(S, ctx, it);
  }));
  $$('[data-djdel]').forEach((b) => (b.onclick = () => ctx.act('del', { key: b.dataset.djdel })));
  $$('[data-djtop]').forEach((b) => (b.onclick = () => ctx.act('top', { key: b.dataset.djtop })));
  $$('[data-djlike]').forEach((b) => (b.onclick = () => { ctx.vib(20); ctx.act('like', { key: b.dataset.djlike }); }));
  const sk = $('[data-djskip]'); if (sk) sk.onclick = () => ctx.act('skip');
  const au = $('[data-djauto]'); if (au) au.onclick = () => ctx.act('auto', { on: !S.party.auto });
}
