// Dibuixa i endevina (mòbil): escriure, dibuixar amb el dit, endevinar i votar.
// IMPORTANT: mentre algú dibuixa o escriu, view() ha de retornar sempre el mateix HTML (play.js refà la pantalla
// si canvia). Els traços i el text es guarden aquí, a la memòria del mòdul, i bind() els torna a pintar.

const COLORS = ['#1a1a1a', '#e03131', '#f08c00', '#f2c12e', '#2f9e44', '#1c7ed6', '#ae3ec9', '#8d5524'];
const SIZES = [4, 10, 22];
const SIDE = 480;

// memòria local
const M = { task: null, strokes: [], color: COLORS[0], size: 1, eraser: false, text: '', typedAt: 0, sentAt: 0, sentTask: null };
function forTask(id) {
  if (M.task !== id) {
    M.task = id; M.strokes = []; M.text = ''; M.eraser = false; M.sentTask = null; M.sentAt = 0;
    // si s'ha recarregat la pàgina a mig dibuix, es recupera el que hi havia
    try { const o = JSON.parse(sessionStorage.getItem(SKEY) || 'null'); if (o && o.task === id) { M.strokes = o.strokes || []; M.text = o.text || ''; } } catch {}
  }
}
const SKEY = 'dbM:' + location.pathname;
let autoT = 0;           // enviament automàtic quan s'acaba el temps
const AUTO_BEFORE = 1200; // ms abans del final (el servidor encara dona uns segons de marge)
function save() { try { sessionStorage.setItem(SKEY, JSON.stringify({ task: M.task, strokes: M.strokes, text: M.text })); } catch {} }

const cd = (at) => `<span class="cd" data-end="${at}"></span>`;

export function view(S, ctx) {
  const G = S.party, my = ctx.my || {}, T = my.task, esc = ctx.esc;
  const stage = G.stage;
  if (stage === 'write' || stage === 'draw' || stage === 'guess') {
    if (!T) return waitHTML('Un momento…');
    forTask(T.id);
    const n = G.order.length, nd = G.done.length;
    if (T.sent) {
      const what = T.kind === 'draw' ? 'dibujo' : 'respuesta';
      return `<div class="center db-wait">
        <div class="db-big">${T.byMate ? '👍' : '✅'}</div>
        <h2>${T.byMate ? 'Tu compañero ya lo ha enviado ✅' : `${T.kind === 'write' ? '¡Hecho!' : `¡${what[0].toUpperCase() + what.slice(1)} enviad${T.kind === 'draw' ? 'o' : 'a'}!`}`}</h2>
        ${T.mine && T.kind === 'write' ? `<p class="db-mine">«${esc(T.mine)}»</p>` : ''}
        <p class="muted">Esperando a los demás… (${nd}/${n})</p>
        <p class="muted">⏱️ ${cd(G.endsAt)} s</p></div>`;
    }
    if (M.sentTask === T.id && Date.now() - M.sentAt < 6000) return waitHTML('Enviando…');
    const pair = ctx.myTeam && ctx.myTeam.pids.length > 1 ? `<p class="muted db-pair">👫 Lo puede hacer cualquiera ${ctx.myTeam.pids.length > 2 ? 'de vosotros' : 'de los dos'}: cuenta el primero que lo envíe.</p>` : '';
    const head = `<div class="db-head"><span class="db-step">${T.kind === 'write' ? '✍️ Escribe' : T.kind === 'draw' ? '🎨 Dibuja' : '🤔 Adivina'}${G.step ? ` · paso ${G.step}/${G.nSteps}` : (G.rounds || 1) > 1 ? ` · ronda ${G.round}/${G.rounds}` : ''}</span><span class="db-cd">⏱️ ${cd(G.endsAt)}</span></div>`;
    if (T.kind === 'write') {
      return `${head}<div class="panel db-panel">
        <h3>Escribe algo para que lo dibujen los demás</h3>
        <input id="dbText" class="db-input" maxlength="40" autocomplete="off" placeholder="Por ejemplo: un perro con sombrero">
        <div class="db-chips">${(my.sugg || []).map((w) => `<button class="db-chip" data-dbs="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        <button class="btn green" data-db="send">Enviar ✅</button></div>${pair}`;
    }
    if (T.kind === 'draw') {
      return `${head}<div class="db-prompt"><small>Dibuja:</small><b>${esc(T.prompt || '???')}</b></div>
        <div class="db-cwrap"><canvas id="dbCanvas" width="${SIDE}" height="${SIDE}"></canvas></div>
        <div class="db-tools">
          <div class="db-colors">${COLORS.map((c) => `<button class="db-col" data-dbc="${c}" style="--c:${c}" aria-label="color"></button>`).join('')}</div>
          <div class="db-row">${SIZES.map((s, i) => `<button class="db-size" data-dbz="${i}" aria-label="grosor"><i style="width:${6 + i * 7}px;height:${6 + i * 7}px"></i></button>`).join('')}
            <button class="db-tool" data-db="eraser" aria-label="goma">🧽</button>
            <button class="db-tool" data-db="undo" aria-label="deshacer">↩️</button>
            <button class="db-tool" data-db="clear" aria-label="borrar">🗑️</button></div>
        </div>
        <button class="btn green" data-db="send">Enviar el dibujo ✅</button>${pair}`;
    }
    // endevinar
    const key = T.prompt;
    if (key) ctx.getDraws([key]);
    const img = key ? ctx.drawCache[key] : null;
    return `${head}<div class="db-gimg">${!key ? '<div class="db-blank">🫥<br>El dibujo se ha quedado en blanco… ¡invéntatelo!</div>' : img ? `<img src="${img}" alt="dibujo">` : '<div class="db-blank db-load">Cargando el dibujo…</div>'}</div>
      <div class="panel db-panel"><h3>¿Qué es esto?</h3>
        <input id="dbText" class="db-input" maxlength="40" autocomplete="off" placeholder="Escribe lo que ves">
        <button class="btn green" data-db="send">Enviar ✅</button></div>${pair}`;
  }
  if (stage === 'reveal') {
    return `<div class="center db-wait"><div class="db-big db-tv">📺</div><h2>Mira la tele</h2>
      <p class="muted">Ahora se ve qué ha pasado con cada cadena…</p>
      <button class="btn ghost" data-db="next">⏭️ Siguiente</button></div>`;
  }
  if (stage === 'vote' || stage === 'done') {
    const D = [];
    (G.chains || []).forEach((ch, c) => ch.items.forEach((it, i) => { if (it.t === 'draw' && it.v && it.by !== ctx.myTeam?.id) D.push({ id: c + ':' + i, key: it.v }); }));
    for (let i = 0; i < D.length; i += 8) ctx.getDraws(D.slice(i, i + 8).map((d) => d.key));
    const mv = my.myVote;
    if (!D.length) return waitHTML('No hay dibujos para votar 😅');
    return `<div class="db-head"><span class="db-step">🗳️ Vota el dibujo más divertido</span>${G.endsAt ? `<span class="db-cd">⏱️ ${cd(G.endsAt)}</span>` : ''}</div>
      <p class="muted center">${mv ? '¡Voto enviado! Puedes cambiarlo hasta que se acabe el tiempo.' : `Toca el que más te guste (no puedes votar ${(ctx.myTeam?.pids.length || 1) > 1 ? 'los vuestros' : 'el tuyo'}).`}</p>
      <div class="db-grid">${D.map((d) => `<button class="db-thumb ${mv === d.id ? 'on' : ''}" data-dbv="${d.id}">${ctx.drawCache[d.key] ? `<img src="${ctx.drawCache[d.key]}" alt="">` : '<span>…</span>'}${mv === d.id ? '<em>⭐</em>' : ''}</button>`).join('')}</div>`;
  }
  return waitHTML('Mira la tele 📺');
}

const waitHTML = (t) => `<div class="center db-wait"><div class="db-big">✏️</div><h2>${t}</h2></div>`;

// ---------- dibuix ----------
function paint(cv) {
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE);
  let from = 0;
  M.strokes.forEach((s, i) => { if (s.clear) from = i + 1; });
  for (let i = from; i < M.strokes.length; i++) strokePath(g, M.strokes[i]);
}
function strokePath(g, s) {
  const p = s.pts;
  if (!p.length) return;
  g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w; g.lineCap = 'round'; g.lineJoin = 'round';
  if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], s.w / 2, 0, Math.PI * 2); g.fill(); return; }
  g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    g.quadraticCurveTo(p[i][0], p[i][1], mx, my);
  }
  const l = p[p.length - 1]; g.lineTo(l[0], l[1]); g.stroke();
}
function exportImg(cv) {
  let q = 0.6, url = cv.toDataURL('image/jpeg', q);
  while (url.length > 190000 && q > 0.2) { q -= 0.15; url = cv.toDataURL('image/jpeg', q); }
  return url;
}
const hasInk = () => { let from = 0; M.strokes.forEach((s, i) => { if (s.clear) from = i + 1; }); return M.strokes.length > from; };

function bindCanvas(ctx) {
  const cv = ctx.$('#dbCanvas');
  if (!cv) return;
  paint(cv);
  const g = cv.getContext('2d');
  let cur = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * SIDE * 10) / 10, Math.round((e.clientY - r.top) / r.height * SIDE * 10) / 10]; };
  cv.onpointerdown = (e) => {
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch {}
    cur = { c: M.eraser ? '#ffffff' : M.color, w: M.eraser ? SIZES[2] * 1.4 : SIZES[M.size], pts: [pos(e)] };
    M.strokes.push(cur);
    strokePath(g, cur);
  };
  cv.onpointermove = (e) => {
    if (!cur) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) {
      const p = pos(ev), l = cur.pts[cur.pts.length - 1];
      if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < 1.5) continue;
      cur.pts.push(p);
    }
    // es repinta només el traç actual sobre el que hi havia (prou ràpid i suau)
    const n = cur.pts.length;
    if (n >= 3) {
      const a = cur.pts[n - 3], b = cur.pts[n - 2], c = cur.pts[n - 1];
      g.strokeStyle = cur.c; g.lineWidth = cur.w; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); g.stroke();
    } else if (n === 2) { g.strokeStyle = cur.c; g.lineWidth = cur.w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cur.pts[0][0], cur.pts[0][1]); g.lineTo((cur.pts[0][0] + cur.pts[1][0]) / 2, (cur.pts[0][1] + cur.pts[1][1]) / 2); g.stroke(); }
  };
  const end = () => { if (cur) { cur = null; paint(cv); save(); } };
  cv.onpointerup = end; cv.onpointercancel = end; cv.onlostpointercapture = end;

  const sync = () => {
    ctx.$$('[data-dbc]').forEach((b) => b.classList.toggle('on', !M.eraser && b.dataset.dbc === M.color));
    ctx.$$('[data-dbz]').forEach((b) => { b.classList.toggle('on', !M.eraser && +b.dataset.dbz === M.size); b.querySelector('i').style.background = M.color; });
    ctx.$('[data-db="eraser"]')?.classList.toggle('on', M.eraser);
  };
  ctx.$$('[data-dbc]').forEach((b) => (b.onclick = () => { M.color = b.dataset.dbc; M.eraser = false; sync(); }));
  ctx.$$('[data-dbz]').forEach((b) => (b.onclick = () => { M.size = +b.dataset.dbz; M.eraser = false; sync(); }));
  const er = ctx.$('[data-db="eraser"]'); if (er) er.onclick = () => { M.eraser = !M.eraser; sync(); };
  const un = ctx.$('[data-db="undo"]'); if (un) un.onclick = () => { M.strokes.pop(); paint(cv); save(); ctx.vib(15); };
  const cl = ctx.$('[data-db="clear"]'); if (cl) cl.onclick = () => { if (hasInk()) { M.strokes.push({ clear: true, pts: [] }); paint(cv); save(); ctx.vib(30); } };
  sync();
}

export function bind(S, ctx) {
  const T = ctx.my?.task;
  bindCanvas(ctx);
  const inp = ctx.$('#dbText');
  if (inp) {
    inp.value = M.text;
    inp.oninput = () => { M.text = inp.value; M.typedAt = Date.now(); save(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') ctx.$('[data-db="send"]')?.click(); };
    if (Date.now() - M.typedAt < 4000) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch {} }
  }
  ctx.$$('[data-dbs]').forEach((b) => (b.onclick = () => { M.text = b.dataset.dbs; if (inp) inp.value = M.text; save(); ctx.vib(15); }));
  const send = ctx.$('[data-db="send"]');
  if (send && T) send.onclick = () => {
    if (T.kind === 'draw') {
      const cv = ctx.$('#dbCanvas');
      if (!hasInk()) return ctx.toast('¡Dibuja algo primero! ✏️');
      paint(cv);
      ctx.act('draw', { img: exportImg(cv) });
    } else {
      const v = (inp?.value || M.text).trim();
      if (!v) return ctx.toast(T.kind === 'write' ? 'Escribe algo (o elige una sugerencia)' : '¡Escribe qué crees que es!');
      ctx.act(T.kind, { text: v.slice(0, 40) });
    }
    ctx.vib(40);
    M.sentTask = T.id; M.sentAt = Date.now();
    ctx.rerender();
    setTimeout(() => { if (M.sentTask === T.id) ctx.rerender(); }, 6500);
  };
  // s'acaba el temps sense haver premut «Enviar»: s'envia sol el que hi hagi (dibuix o text), una mica abans del final.
  // Si no hi ha res, el servidor hi posa el de sempre (en blanc / una paraula a l'atzar).
  clearTimeout(autoT);
  const G = S.party;
  if (send && T && !T.sent && G.endsAt) {
    const ms = G.endsAt - ctx.now() - AUTO_BEFORE;
    if (ms > -AUTO_BEFORE) autoT = setTimeout(() => {
      if (M.task !== T.id || M.sentTask === T.id) return;
      const b = ctx.$('[data-db="send"]'); if (!b) return;
      const has = T.kind === 'draw' ? hasInk() : !!(ctx.$('#dbText')?.value || M.text).trim();
      if (has) { b.click(); ctx.toast('⏱️ ¡Se acabó el tiempo! Enviado lo que tenías'); }
    }, Math.max(0, ms));
  }
  const nx = ctx.$('[data-db="next"]');
  if (nx) nx.onclick = () => { ctx.vib(20); ctx.act('next'); };
  ctx.$$('[data-dbv]').forEach((b) => (b.onclick = () => { ctx.vib(30); ctx.act('vote', { v: b.dataset.dbv }); }));
}
