var _a;
import { SONG } from "./shared/songs.js";
import { partyView, partyBind } from "./games/party-phone.js";
import { PARTY_INFO } from "./games/common.js";
import { SUSPECTS, ITEMS, ROOMS, CARD, PLAYABLE, SPACE_INFO, KIND_LABEL } from "./shared/data.js";
import { $, $$, esc, connect, avatar, colorOf, cardHTML, spaceLabel, toast, keepAwake, sugText, SUS, voteOpts } from "./shared/client.js";
import { roomSVG } from "./shared/rooms.js";
const code = (_a = (location.pathname.match(/\/p\/([A-Za-z]{4})/) || [])[1]) == null ? void 0 : _a.toUpperCase();
let pid = localStorage.pid;
if (!pid) {
  pid = "p" + Math.random().toString(36).slice(2, 12);
  localStorage.pid = pid;
}
let S = null, photos = {}, net = null, clockOffset = 0;
const ui = { tab: "joc", chosen: null, sel: {}, mode: null, dismissed: localStorage["dis_" + code] || "", num: "" };
let pendingPhoto = null;
const main = $("#main");
const vib = (p) => {
  var _a2, _b;
  try {
    if (((_a2 = navigator.userActivation) == null ? void 0 : _a2.hasBeenActive) !== false) (_b = navigator.vibrate) == null ? void 0 : _b.call(navigator, p);
  } catch {
  }
};
if (!code) {
  main.innerHTML = `<div class="stack center" style="margin-top:18vh"><div class="big-emoji">🕵️</div><h1>Misterio en Úbeda</h1>
    <p class="muted">Escribe el código que sale en la tele</p>
    <input id="c" maxlength="4" autocomplete="off" style="font:700 2em Fredoka;text-transform:uppercase;letter-spacing:.3em;text-align:center;padding:12px;border-radius:14px;border:2px solid var(--line);background:#0006;color:#fff">
    <button class="btn green" id="go">Entrar</button></div>`;
  const go = () => {
    const c = $("#c").value.trim().toUpperCase();
    if (/^[A-Z]{4}$/.test(c)) location.href = "/p/" + c;
    else toast("El código tiene 4 letras");
  };
  $("#go").onclick = go;
  $("#c").onkeydown = (e) => e.key === "Enter" && go();
} else {
  main.innerHTML = '<div class="center muted" style="margin-top:30vh">Conectando…</div>';
  net = connect(code, "player", pid, {
    onState: (s) => {
      if (s.me && s.me.id !== pid) {
        pid = s.me.id;
        try {
          localStorage.pid = pid;
        } catch {
        }
        lastKey = "";
      }
      clockOffset = s.now - Date.now();
      const prev = S;
      S = s;
      render(prev);
    },
    onPhotos: (p) => {
      Object.assign(photos, p);
      if (S) {
        lastKey = "";
        render(S);
      }
    },
    onDraws: (d) => {
      Object.assign(drawCache, d);
      if (S) {
        lastKey = "";
        render(S);
      }
    },
    onStatus: (ok) => {
      $("#conn").classList.toggle("hidden", ok);
      if (!ok) PH._asked.clear();
    },
    onError: (e) => toast(e)
  });
  document.addEventListener("click", () => keepAwake(), { once: true });
}
$("#photoInput").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const img = await createImageBitmap(f);
    const size = 192;
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const s = Math.min(img.width, img.height);
    cv.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    const data = cv.toDataURL("image/jpeg", 0.75);
    if (me()) net.send({ t: "photo", data });
    else {
      pendingPhoto = data;
      lastKey = "";
      render(S);
    }
  } catch {
    toast("No se ha podido usar la foto");
  }
  e.target.value = "";
};
const takePhoto = () => $("#photoInput").click();
const me = () => S == null ? void 0 : S.players.find((p) => p.id === pid);
const sid = () => {
  var _a2;
  return ((_a2 = S == null ? void 0 : S.me) == null ? void 0 : _a2.seat) || pid;
};
const seat = () => (S == null ? void 0 : S.players.find((p) => p.id === sid())) || me();
const gan = (p) => {
  var _a2;
  return ((_a2 = p == null ? void 0 : p.mates) == null ? void 0 : _a2.length) ? "Han" : "Ha";
};
const P = (id) => S.players.find((p) => p.id === id);
const nm = (id) => {
  var _a2, _b, _c;
  return esc(((_a2 = P(id)) == null ? void 0 : _a2.name) || ((_c = (_b = S.gone) == null ? void 0 : _b.find((g) => g.id === id)) == null ? void 0 : _c.name) || "?");
};
const vb = (id, sg, pl) => {
  var _a2, _b;
  return ((_b = (_a2 = P(id)) == null ? void 0 : _a2.mates) == null ? void 0 : _b.length) ? pl : sg;
};
const act = (a, extra) => net.act(a, extra);
const isPublic = (c) => (S.publicCards || []).some((x) => x.card === c);
const isKnown = (c) => S.me && (S.me.hand.includes(c) || S.me.seen[c] || isPublic(c));
const inG = (list, k) => {
  var _a2;
  return ((_a2 = S.inGame) == null ? void 0 : _a2[k]) ? list.filter((c) => S.inGame[k].includes(c.id)) : list;
};
const GS = () => inG(SUSPECTS, "suspects"), GR = () => inG(ROOMS, "rooms"), GI = () => inG(ITEMS, "items");
const KINDS = [["suspect", "🧑 Quién", "sospechosos"], ["room", "🚪 Dónde", "lugares"], ["item", "🔪 Con qué", "objetos"]];
const nmFrom = (f) => f === "tel" ? "el mayordomo (teléfono)" : nm(f);
const mark = (c) => {
  var _a2, _b;
  return ((_b = (_a2 = S.me) == null ? void 0 : _a2.notes) == null ? void 0 : _b[c]) || "";
};
const toRoom = (a) => String(a || "").replace(/^en el /, "al ").replace(/^en /, "a ");
const roomOf = (pos) => {
  var _a2;
  return ((_a2 = S.board[pos]) == null ? void 0 : _a2.type) === "room" ? S.board[pos].room : null;
};
let lastKey = "";
function render(prev) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i;
  const s = S, m = me();
  $("#hdr").classList.toggle("hidden", !m);
  if (m) renderHeader();
  notify(prev);
  buzzTurn(prev);
  if (s.phase === "over" && (prev == null ? void 0 : prev.phase) !== "over") ui.tab = "joc";
  let h;
  if (!m) h = s.phase === "lobby" || s.phase === "party" && ((_a2 = s.party) == null ? void 0 : _a2.kind) === "dj" ? joinView() : reclaimView();
  else if (s.paused && ["turn", "bingo", "quiz", "party"].includes(s.phase)) h = `<div class="center stack" style="margin-top:16vh"><div class="big-emoji">⏸️</div><h2>Partida en pausa</h2><p class="muted">Cuando la tele la vuelva a poner en marcha, seguiréis donde estabais. Podéis bloquear el móvil tranquilamente: todo queda guardado.</p></div>`;
  else if (s.phase === "party" || s.phase === "partyOver") h = partyView(S, PH);
  else if (s.phase === "bingo" || s.phase === "bingoOver") h = bingoView();
  else if (s.phase === "quiz" || s.phase === "quizOver") h = quizView();
  else if (s.phase === "lobby") h = lobbyView();
  else if (s.phase === "intro") h = introView();
  else if (s.phase === "over" && ui.tab === "joc") h = overView();
  else h = { joc: gameView, cartes: handView, llibreta: notesView, historial: historyView }[ui.tab]();
  if (m && s.phase === "turn" && !s.paused && s.turn) h = nowBar() + h;
  const onGameTab = ui.tab === "joc" || ["lobby", "intro", "bingo", "bingoOver", "quiz", "quizOver", "party", "partyOver"].includes(s.phase) || !m;
  const screenKey = onGameTab ? [s.phase, ui.tab, (_b = s.turn) == null ? void 0 : _b.id, (_c = s.turn) == null ? void 0 : _c.step, ((_d = s.turn) == null ? void 0 : _d.pid) === sid()].join("|") : "tab:" + ui.tab;
  if (h !== lastKey) {
    const focused = (_e = document.activeElement) == null ? void 0 : _e.id, y = window.scrollY;
    const soft = s.phase === "party" && (((_f = S.party) == null ? void 0 : _f.kind) === "conquista" && ((_g = main.firstElementChild) == null ? void 0 : _g.classList.contains("cqp")) || ((_h = S.party) == null ? void 0 : _h.kind) === "dj" && ((_i = main.firstElementChild) == null ? void 0 : _i.classList.contains("djp")));
    if (soft) morph(main, h);
    else main.innerHTML = h;
    lastKey = h;
    bind();
    tickCd();
    if (!soft && (!onGameTab || screenKey === ui.screenKey)) window.scrollTo(0, y);
    if (focused === "numIn" || focused === "gname") {
      const n = $("#" + focused);
      if (n) {
        n.focus({ preventScroll: true });
        try {
          if (focused === "gname") n.setSelectionRange(n.value.length, n.value.length);
        } catch {
        }
      }
    }
  }
  if (screenKey !== ui.screenKey) {
    ui.screenKey = screenKey;
    if (onGameTab) window.scrollTo(0, 0);
  }
  renderModal();
  $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === ui.tab));
  $("#tabs").classList.toggle("hidden", !me() || ["lobby", "intro", "bingo", "bingoOver", "quiz", "quizOver", "party", "partyOver"].includes(s.phase));
}
const tabScroll = {};
$$("#tabs button").forEach((b) => b.onclick = () => {
  if (b.dataset.tab === ui.tab) return window.scrollTo({ top: 0, behavior: "smooth" });
  tabScroll[ui.tab] = window.scrollY;
  ui.tab = b.dataset.tab;
  b.classList.remove("dot");
  render(S);
  window.scrollTo(0, ui.tab === "joc" ? 0 : tabScroll[ui.tab] || 0);
});
$("#hdr").addEventListener("click", (e) => {
  var _a2, _b;
  if (!e.target.closest("[data-quit]")) return;
  const m = seat(), duo = ((_a2 = m == null ? void 0 : m.mates) == null ? void 0 : _a2.length) || ((_b = me()) == null ? void 0 : _b.partnerOf);
  if (confirm(`¿Seguro que quieres salir de la partida?${duo ? " Tu pareja seguirá jugando." : S.phase === "turn" ? " Tus cartas se enseñarán a todos." : ""}`)) act("kick");
});
function nowBar() {
  var _a2, _b;
  const T = S.turn, m = seat(), mine = T.pid === sid();
  let t;
  if (T.step === "refute" && ((_a2 = T.refute) == null ? void 0 : _a2.who) === sid()) t = `🤫 <b>Ahora:</b> enséña${vb(T.refute.by, "le", "les")} una carta a ${nm(T.refute.by)}`;
  else if (T.step === "ask" && ((_b = T.ask) == null ? void 0 : _b.who) === sid()) t = `🕯️ <b>Ahora:</b> enséña${vb(T.ask.by, "le", "les")} una carta a ${nm(T.ask.by)}`;
  else if (T.step === "mini") t = "🎮 <b>Ahora:</b> ¡juego para todos! Responde en el móvil";
  else if (mine) {
    t = {
      start: "👉 <b>Ahora:</b> tira el dado 🎲",
      choose: "👉 <b>Ahora:</b> elige a dónde vas",
      suggest: "👉 <b>Ahora:</b> haz tu sospecha: quién y con qué",
      refute: `⏳ Esperando a que ${T.refute ? nm(T.refute.who) : "alguien"} te ${T.refute ? vb(T.refute.who, "enseñe", "enseñen") : "enseñe"} una carta`,
      ask: "⏳ Esperando la carta del interrogatorio",
      lupa: "🔍 <b>Ahora:</b> elige a quién espías",
      interrogate: "🕯️ <b>Ahora:</b> elige a quién interrogas",
      telefono: "☎️ <b>Ahora:</b> pregunta por una carta",
      pickRoom: "🗝️ <b>Ahora:</b> elige una habitación",
      pickPlayer: "🔀 <b>Ahora:</b> elige con quién te cambias",
      accuse: "⚖️ <b>Ahora:</b> elige las 3 cartas de tu acusación",
      end: "✅ <b>Ahora:</b> usa una pista, acusa o acaba tu turno"
    }[T.step] || "👉 Te toca";
  } else t = (m == null ? void 0 : m.out) ? "❌ Eliminado: solo enseñas cartas si te las piden" : `👀 Turno de <b>${nm(T.pid)}</b> · mira la tele y apunta en la 📒 libreta`;
  return `<div class="nowbar ${mine || /Ahora/.test(t) ? "hot" : ""}">${t}</div>`;
}
function renderHeader() {
  var _a2, _b, _c;
  const s = S, m = ["lobby"].includes(s.phase) ? me() : seat();
  const myTurn = s.phase === "turn" && ((_a2 = s.turn) == null ? void 0 : _a2.pid) === sid();
  const h = `${avatar(m, photos)}<div class="grow"><div class="nm">${esc(m.name)}</div>
    <div class="meta">${s.phase === "turn" || s.phase === "over" ? `🔍 ${m.pistas} pista${m.pistas === 1 ? "" : "s"} · 🃏 ${m.handCount}${m.out ? ` · ❌ ${((_b = m.mates) == null ? void 0 : _b.length) ? "eliminados" : "eliminado"}` : ""}` : `Partida ${esc(code)}`}${s.phase !== "lobby" && ((_c = m.mates) == null ? void 0 : _c.length) ? m.mates.length > 1 ? " · 👫 trío" : " · 👫 pareja" : ""}</div></div>
    ${myTurn ? '<span class="turnpill">¡Te toca!</span>' : ""}${s.phase !== "lobby" ? '<button class="hq" data-quit title="Salir de la partida">🚪</button>' : ""}`;
  if ($("#hdr")._h !== h) {
    $("#hdr").innerHTML = h;
    $("#hdr")._h = h;
  }
}
function turnKey(s) {
  var _a2, _b, _c, _d, _e, _f, _g, _h;
  if (!s || s.paused) return "";
  const P2 = s.party, t = (_a2 = s.myParty) == null ? void 0 : _a2.team;
  if (s.phase === "party" && P2 && t) {
    if (P2.kind === "oca" || P2.kind === "parchis") return ((_b = P2.turn) == null ? void 0 : _b.team) === t ? "T" + P2.turn.id : "";
    if (P2.kind === "mimica") return ((_c = P2.turn) == null ? void 0 : _c.actor) === pid && ["ready", "play"].includes(P2.stage) ? "M" + P2.turn.id : "";
    if (P2.kind === "dibuix") return ["write", "draw", "guess"].includes(P2.stage) ? "D" + P2.round + ":" + P2.step : "";
    if (P2.kind === "tanques") return P2.stage === "play" ? "K" + P2.round : "";
    if (P2.kind === "karaoke") return ((_d = P2.step) == null ? void 0 : _d.team) === t && ((_e = P2.step) == null ? void 0 : _e.k) === "choose" ? "S" + P2.step.id : "";
    return "";
  }
  if (s.phase === "quiz") return ((_g = (_f = s.quiz) == null ? void 0 : _f.cur) == null ? void 0 : _g.state) === "ask" ? "Q" + s.quiz.idx : "";
  if (s.phase === "bingo") return ((_h = s.bingo) == null ? void 0 : _h.cur) && s.bingo.idx === 0 ? "B" + s.games : "";
  return "";
}
function buzzTurn(prev) {
  if (!prev || !me()) return;
  const k = turnKey(S);
  if (k && k !== turnKey(prev)) vib([200, 100, 200]);
}
function notify(prev) {
  var _a2, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  const s = S, T = s.turn, PT = prev == null ? void 0 : prev.turn;
  if (!T || s.phase !== "turn") return;
  if (ui.tab !== "joc") tabScroll[ui.tab] = window.scrollY;
  if (T.step === "ask" && ((_a2 = T.ask) == null ? void 0 : _a2.who) === sid() && !((PT == null ? void 0 : PT.step) === "ask" && ((_b = PT.ask) == null ? void 0 : _b.id) === T.ask.id)) {
    vib([200, 80, 200]);
    ui.tab = "joc";
  }
  if (T.pid === sid() && (!PT || PT.id !== T.id)) {
    vib([100, 60, 100]);
    ui.tab = "joc";
    ui.mode = null;
    ui.sel = {};
  }
  if (T.step === "refute" && ((_c = T.refute) == null ? void 0 : _c.who) === sid() && !((PT == null ? void 0 : PT.step) === "refute" && ((_d = PT.refute) == null ? void 0 : _d.id) === T.refute.id)) {
    vib([200, 80, 200]);
    ui.tab = "joc";
  }
  if (T.step === "mini" && (!PT || ((_e = PT.mini) == null ? void 0 : _e.id) !== T.mini.id)) {
    vib(80);
    ui.tab = "joc";
    ui.num = "";
  }
  if (((_f = T.mini) == null ? void 0 : _f.kind) === "reflex" && T.mini.go && !((_g = PT == null ? void 0 : PT.mini) == null ? void 0 : _g.go)) vib(150);
  if (T.step !== (PT == null ? void 0 : PT.step)) {
    if (!["suggest", "accuse"].includes(T.step)) ui.sel = {};
    ui.mode = null;
  }
  if (S.history.length > (((_h = prev == null ? void 0 : prev.history) == null ? void 0 : _h.length) || 0) && ui.tab !== "historial") (_i = $('#tabs [data-tab="historial"]')) == null ? void 0 : _i.classList.add("dot");
  const pc = S.publicCards || [], ppc = (prev == null ? void 0 : prev.publicCards) || [];
  if (prev && pc.length > ppc.length) {
    const nw = pc.slice(ppc.length).map((x) => {
      var _a3;
      return (_a3 = CARD[x.card]) == null ? void 0 : _a3.short;
    }).filter(Boolean);
    toast(`🎩 El mayordomo descarta: ${nw.join(" y ")}`, 4200);
    vib(60);
    if (ui.tab !== "llibreta") (_j = $('#tabs [data-tab="llibreta"]')) == null ? void 0 : _j.classList.add("dot");
  }
}
function joinView() {
  const taken = Object.fromEntries(S.players.map((p) => [p.char, p]));
  const list = SUSPECTS.filter((c) => S.allowed.includes(c.id) && PLAYABLE.includes(c.id));
  const ch = ui.chosen && S.allowed.includes(ui.chosen) && !taken[ui.chosen] ? ui.chosen : null;
  return `<div class="center"><div class="big-emoji">🕵️</div><h1>Misterio en Úbeda</h1><p class="muted">¿Quién eres tú?</p></div>
    <div class="chars">${list.map((c) => `<button class="char ${ch === c.id ? "sel" : ""}" data-char="${c.id}" ${taken[c.id] ? "disabled" : ""} style="--c:${c.color}">
      ${avatar(c.id, photos)}<b>${esc(c.short)}</b>${taken[c.id] ? taken[c.id].connected ? "<small>ya está cogido</small>" : "<small>desconectado</small>" : ""}</button>`).join("")}</div>
    ${list.some((c) => taken[c.id] && !taken[c.id].connected) ? `<p class="muted center" style="margin-top:14px">¿Ya te habías apuntado con otro móvil? Tócalo aquí:</p><div class="row">${list.filter((c) => taken[c.id] && !taken[c.id].connected).map((c) => `<button class="btn ghost sm" data-reclaim="${taken[c.id].id}">Soy ${esc(c.short)}</button>`).join("")}</div>` : ""}
    ${ch ? `<div class="panel" style="margin-top:16px">
      <div class="me-av">${pendingPhoto ? `<span class="av" style="--c:${SUS[ch].color}"><img src="${pendingPhoto}"></span>` : avatar(ch, photos)}</div>
      <div class="stack"><button class="btn ghost" data-act="photo">📸 ${pendingPhoto ? "Repetir la foto" : "Hazte una foto (opcional)"}</button>
      <button class="btn green" data-act="join">¡Entrar como ${esc(SUS[ch].short)}!</button></div></div>` : ""}
    <div class="panel" style="margin-top:16px">${ui.guest ? `<h3 style="margin-top:0">👤 Entrar como invitado</h3>
      <div class="stack"><input id="gname" class="num-in" type="text" maxlength="14" autocomplete="off" placeholder="¿Cómo te llamas?" value="${esc(ui.gname || "")}">
      <button class="btn green" data-act="joinGuest">Entrar</button></div><p class="muted" style="margin-bottom:0">Los invitados juegan a todos los juegos, también al Misterio (como detectives).</p>` : `<button class="btn ghost" data-act="guest">👤 No soy de la familia: entrar como invitado</button>`}</div>`;
}
function reclaimView() {
  const off = S.players.filter((p) => !p.connected);
  const left = (S.gone || []).some((g) => g.id === pid);
  return `<div class="center"><div class="big-emoji">${left ? "🚪" : "🕵️"}</div><h1>${left ? "Has salido de la partida" : "La partida ya ha empezado"}</h1>
    <p class="muted">${left ? "Podrás volver a entrar cuando empiece la próxima, desde la sala." : off.length ? "Si ya jugabas con otro móvil (o has cambiado de móvil), toca tu personaje para continuar:" : "Todos los jugadores están conectados. ¡Espera a la próxima partida!"}</p></div>
    <div class="chars">${off.map((p) => ({ ...p, mates: void 0, name: p.ownName || p.name })).map((p) => `<button class="char" data-reclaim="${p.id}" style="--c:${colorOf(p)}">${avatar(p, photos)}<b>${esc(p.name)}</b><small>¡Soy yo!</small></button>`).join("")}</div>`;
}
function quizView() {
  var _a2, _b, _c;
  const Z = S.quiz;
  if (!Z) return "";
  const rank = S.players.filter((p) => !p.partnerOf).sort((a, b) => (Z.scores[b.id] || 0) - (Z.scores[a.id] || 0));
  const myPts = Z.scores[sid()] || 0, pos = rank.findIndex((p) => p.id === sid()) + 1;
  if (S.phase === "quizOver") return `<div class="center"><div class="big-emoji">${(Z.winners || [Z.winner]).includes(sid()) ? "🏆" : "❓"}</div><h1>${(Z.winners || [Z.winner]).includes(sid()) ? ((_b = (_a2 = P(sid())) == null ? void 0 : _a2.mates) == null ? void 0 : _b.length) ? "¡Habéis ganado el trivial!" : "¡Has ganado el trivial!" : P(Z.winner) ? `¡${gan(P(Z.winner))} ganado ${esc(P(Z.winner).name)}!` : "Fin del trivial"}</h1><p class="muted">Has quedado en el puesto ${pos}º con ${myPts} puntos</p></div>`;
  const c = Z.cur;
  const head = `<div class="panel center" style="padding:8px"><b>❓ Trivial</b> · ${myPts} puntos · ${pos}º</div>`;
  if (!c) return head + '<p class="center muted" style="margin-top:20vh">Mira la tele: ¡empieza enseguida! 📺</p>';
  const mine = S.myQuiz;
  if (c.state === "show") {
    const g = (_c = c.gain) == null ? void 0 : _c[sid()];
    return head + `<div class="center" style="margin-top:12vh"><div class="big-emoji">${g ? "🎉" : mine === void 0 ? "⏰" : "😅"}</div><h2>${g ? `¡+${g} puntos!` : mine === void 0 ? "No has respondido a tiempo" : c.kind === "vote" ? "Esta vez no" : "Respuesta incorrecta"}</h2>${c.kind === "trivia" ? `<p>Era: <b>${esc(c.answer)}</b></p>` : ""}</div>`;
  }
  if (mine !== void 0) return head + `<div class="center" style="margin-top:14vh"><div class="big-emoji">✅</div><h2>Respuesta enviada</h2><p class="muted">Mira la tele 📺</p></div>`;
  if (c.kind === "trivia") return head + `<h2 class="center" style="font-size:19px">${esc(c.q)}</h2><div class="stack">${c.opts.map((o, i) => `<button class="btn qz-ans" data-q="${i}" style="--c:${["#e8505b", "#3d8bfd", "#f5a524", "#22b07d"][i]}"><span class="k">${"ABCD"[i]}</span>${esc(o)}</button>`).join("")}</div>`;
  return head + `<h2 class="center" style="font-size:19px">🗳️ ${esc(c.q)}</h2><div class="chars">${voteOpts(S).map((x) => `<button class="char" data-qv="${x.id}" style="--c:${x.color}">${avatar(x.av, photos)}<b>${esc(x.name)}</b></button>`).join("")}</div>`;
}
function numView(B, my) {
  var _a2;
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) {
    clearTimeout(numView._t);
    numView._t = setTimeout(() => {
      lastKey = "";
      render(S);
    }, my.lock - (Date.now() + clockOffset) + 150);
  }
  const cur = B.cur;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">🔢 Tu cartón</h2>
      ${cur ? `<div class="num-now">Ha salido el <b>${cur.id}</b></div>` : '<p class="muted">Mira la tele: empieza enseguida 🎱</p>'}
      ${B.line ? `<div class="muted">🎉 Línea: ${esc(((_a2 = P(B.line)) == null ? void 0 : _a2.name) || "")}</div>` : '<div class="muted">Fila entera = LÍNEA · Todo = BINGO</div>'}</div>
    ${locked ? '<p class="center" style="color:#ff8a7e"><b>🙈 ¡Ese número no ha salido! Espera 5 segundos…</b></p>' : ""}
    <div class="num-card ${locked ? "locked" : ""}">${my.card.map((n, i) => n === null ? '<span class="ncell blank"></span>' : `<button class="ncell ${my.marks[i] ? "on" : ""}" data-bmark="${i}">${n}</button>`).join("")}</div>
    <p class="center muted" style="margin-top:10px">Últimos: ${B.played.slice(-5).reverse().join(" · ") || "—"}</p>`;
}
function bingoView() {
  var _a2, _b, _c, _d;
  const B = S.bingo, my = S.myBingo;
  if (!B || !my) return `<div class="center" style="margin-top:20vh"><div class="big-emoji">🎵</div><h2>Bingo en marcha</h2><p class="muted">Espera a la próxima partida</p></div>`;
  if (S.phase === "bingoOver") {
    const w = P(B.winner), won = (((_a2 = B.winners) == null ? void 0 : _a2.length) ? B.winners : [B.winner]).includes(sid());
    return `<div class="center"><div class="big-emoji">${won ? "🏆" : "🎶"}</div><h1>${won ? ((_c = (_b = P(sid())) == null ? void 0 : _b.mates) == null ? void 0 : _c.length) ? "¡Habéis ganado el bingo!" : "¡Has ganado el bingo!" : w ? `¡${gan(w)} ganado ${esc(w.name)}!` : "Fin del bingo"}</h1>
      <p class="muted">Has marcado ${my.marks.filter(Boolean).length} de ${B.num ? "15 números" : B.pelis ? "12 películas" : "12 canciones"}</p></div>`;
  }
  if (B.num) return numView(B, my);
  const locked = my.lock > Date.now() + clockOffset;
  if (locked) {
    clearTimeout(bingoView._t);
    bingoView._t = setTimeout(() => {
      lastKey = "";
      render(S);
    }, my.lock - (Date.now() + clockOffset) + 150);
  }
  const cur = B.cur;
  const head = !cur ? B.pelis ? '<p class="center muted">Mira la tele: enseguida empieza la primera película 🍿</p>' : '<p class="center muted">Mira la tele: enseguida empieza la primera canción 🎵</p>' : cur.id ? `<p class="center">${B.pelis ? "Era" : "Ha sonado"}: <b>${SONG[cur.id].emoji} ${esc(SONG[cur.id].title)}</b></p>` : B.pelis ? `<p class="center"><b>🍿 Película ${cur.n}…</b> ¿La tienes en el cartón?</p>` : `<p class="center"><b>🎧 Suena la canción ${cur.n}…</b> ¿La tienes en el cartón?</p>`;
  return `<div class="panel center" style="padding:10px 12px"><h2 style="margin:0">${B.pelis ? "🍿" : "🎵"} Tu cartón</h2>${head}
      ${B.line ? `<div class="muted">🎉 Línea: ${esc(((_d = P(B.line)) == null ? void 0 : _d.name) || "")}</div>` : '<div class="muted">Fila o columna = LÍNEA · Todas = BINGO · ¡Márcalas tú: no se marcan solas!</div>'}</div>
    ${locked ? `<p class="center" style="color:#ff8a7e"><b>🙈 ¡Esa todavía no ${B.pelis ? "había salido" : "había sonado"}! Espera 5 segundos…</b></p>` : ""}
    <div class="bingo-card ${locked ? "locked" : ""}">${my.card.map((id, i) => `<button class="bcell ${my.marks[i] ? "on" : ""}" data-bmark="${i}"><span class="e">${SONG[id].emoji}</span><span class="t${/[^\s(]{11,}/.test(SONG[id].title) ? " lw" : ""}">${esc(SONG[id].title)}</span>${SONG[id].artist ? `<small class="ar">${esc(SONG[id].artist)}</small>` : ""}${my.marks[i] ? '<span class="stamp">✔</span>' : ""}</button>`).join("")}</div>`;
}
function lobbyView() {
  const m = me();
  return `<div class="center stack" style="margin-top:6vh"><div class="me-av">${avatar(m, photos)}</div>
    <h1>¡Hola, ${esc(m.name)}!</h1><p class="muted">Ya estás dentro. Mira la tele 📺</p>
    <button class="btn ghost" data-act="photo">📸 ${photos[m.id] ? "Cambiar mi foto" : "Hazte una foto"}</button>
    <div class="panel"><b>${S.players.length}</b> jugador${S.players.length === 1 ? "" : "es"}: ${S.players.map((p) => esc(p.name)).join(", ")}</div>
    ${S.teamMode === "parelles" && S.mode !== "conquista" ? ((g) => `<div class="panel">👫 <b>Jugáis por parejas.</b> ${g && g.length > 1 ? `Tu pareja: <b>${g.filter((id) => id !== pid).map((id) => {
    var _a2;
    return esc(((_a2 = P(id)) == null ? void 0 : _a2.name) || "");
  }).join(" y ")}</b>` : "Todavía no tienes pareja: se hará al empezar."}<br><small class="muted">La pareja la puedes cambiar desde la tele.</small></div>`)((S.pairs || []).find((x) => x.includes(pid))) : ""}
    ${S.mode === "conquista" ? ((g, k) => `<div class="panel">🏰 <b>${g ? `Vas en el equipo ${k + 1}` : "Los equipos se hacen en la tele"}</b>${g && g.length > 1 ? ` con <b>${g.filter((id) => id !== pid).map((id) => {
    var _a2;
    return esc(((_a2 = P(id)) == null ? void 0 : _a2.name) || "");
  }).join(", ")}</b>` : g ? " (de momento, tú solo)" : ""}.<br><small class="muted">Los equipos se pueden cambiar desde la tele. El reino (humanos, elfos o enanos) se sortea al empezar.</small></div>`)((S.groups || []).find((x) => x.includes(pid)), (S.groups || []).findIndex((x) => x.includes(pid))) : ""}
    <button class="btn" data-act="start" ${S.players.length < ((S.mode || "misteri") === "misteri" ? 2 : 1) ? "disabled" : ""}>🚀 Empezar la partida</button>
    <button class="btn ghost sm" data-act="leave" style="align-self:center">Cambiar de personaje</button></div>
    ${(S.mode || "misteri") === "misteri" ? HOWTO : PARTY_INFO[S.mode] ? `<div class="panel howto"><h2>${PARTY_INFO[S.mode].emoji} ${esc(PARTY_INFO[S.mode].name)}</h2><p>${esc(PARTY_INFO[S.mode].desc)}</p></div>` : ""}`;
}
const HT_SQ = ["lupa", "interrogatorio", "telefono", "mayordomo", "coco", "sospecha", "atajo", "trampa", "suerte"];
const HOWTO = `<div class="panel howto"><h2>📖 Cómo se juega</h2>
  <p class="ht-goal">🎯 Hay que descubrir <b>quién</b> lo hizo, <b>dónde</b> y <b>con qué</b>. Esas 3 cartas están escondidas en el <b>sobre secreto</b> 🔒.</p>
  <ol>
  <li><b>🃏 Mira tus cartas.</b> Las que tienes tú <b>no</b> son la solución: ya salen tachadas en tu <b>📒 Libreta</b>.</li>
  <li><b>🎲 En tu turno, tira el dado</b> y elige a dónde vas. Para entrar en una <b>habitación 🚪</b> no hace falta el número exacto.</li>
  <li><b>💭 En una habitación, haz una sospecha:</b> eliges <b>quién</b> y <b>con qué</b> (el <b>dónde</b> es la habitación en la que estás).<div class="ht-ex">Ejemplo: «Creo que fue <b>Carlos</b>, en la <b>cocina</b>, con el <b>mando</b>».</div></li>
  <li><b>🤫 Te enseñan una carta en secreto.</b> El siguiente que tenga alguna de esas 3 cartas te enseña <b>una</b>, solo en tu móvil. Así sabes que esa no es. Si te toca enseñar a ti, el móvil te avisa y eliges cuál.</li>
  <li><b>✨ Casillas especiales</b> del tablero:<div class="ht-sq">${HT_SQ.map((k) => `<span class="t-${k}"><i>${SPACE_INFO[k].emoji}</i><b>${esc(SPACE_INFO[k].label)}</b> ${esc(SPACE_INFO[k].desc)}</span>`).join("")}<span class="t-trivia"><i>🎮</i><b>Juegos</b> Votación, trivial, reflejos… ¡ganan pistas!</span></div></li>
  <li><b>🔍 Las pistas</b> se ganan en casillas y juegos. Cada pista sirve para <b>mirar en secreto una carta</b> de quien quieras (y eliges si quieres ver un quién, un dónde o un con qué). Hasta 2 por turno.</li>
  <li><b>🎩 El mayordomo</b>, cada pocos turnos, dice delante de todos una carta que <b>no</b> está en el sobre. Se tacha sola en todas las libretas.</li>
  <li><b>⚖️ ¿Lo tienes claro? ¡Acusa!</b> (al empezar o al acabar tu turno). Si aciertas las 3, <b>¡ganas!</b> Si fallas, quedas eliminado… pero sigues enseñando tus cartas.</li>
</ol></div>`;
function introView() {
  const G = S.inGame;
  return `<h1>Tus cartas secretas</h1>
    ${G ? `<div class="panel" style="padding:10px 12px">${S.length === "completa" ? "🏰 Partida completa" : "⚡ Partida rápida"}: <b>${G.suspects.length}</b> sospechosos, <b>${G.rooms.length}</b> habitaciones y <b>${G.items.length}</b> objetos.</div>` : ""}
    <p>Estas cartas las tienes <b>tú</b>, así que <b>NO</b> pueden ser la solución. Ya están tachadas en tu libreta 📒.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join("")}</div>
    <p class="muted center">🤫 ¡Que no te las vean!</p>
    <p class="muted center">📺 Mirad la tele: cuando acabe la historia, empezará la partida.</p>
    <div style="margin-top:16px">${HOWTO}</div>`;
}
function handView() {
  return `<h2>🃏 Mis cartas</h2><p class="muted">Si alguien sospecha de una de estas, se la tendrás que enseñar.</p>
    <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: S.players, photos })).join("")}</div>`;
}
function pickGrid(kind, list, selKey) {
  return `<div class="pick">${list.map((c) => {
    var _a2, _b;
    const known = isKnown(c.id), mk = mark(c.id);
    const pl = S.players.find((p) => p.char === c.id);
    const pic = kind === "suspect" ? avatar(pl ? { ...pl, mates: void 0 } : c.id, photos) : kind === "room" ? `<span class="rpic">${roomSVG(c.id)}</span>` : `<span class="e">${c.emoji}</span>`;
    const sure = (_b = (_a2 = S.me) == null ? void 0 : _a2.sure) == null ? void 0 : _b[c.id];
    return `<button class="pk k-${kind} ${ui.sel[selKey] === c.id ? "sel" : ""} ${sure ? "yes" : known || mk === "❌" ? "known" : mk === "❓" ? "maybe" : mk === "✅" ? "yes" : ""}" data-sel="${selKey}" data-v="${c.id}">${pic}${esc(c.short || c.name)}</button>`;
  }).join("")}</div>`;
}
const roomHead = (room, title) => `<div class="room-head">${roomSVG(room)}<div class="rh-t"><h2>${title}</h2><small>${esc(CARD[room].desc || "")}</small></div></div>`;
function targetPicker(attr, withKind) {
  const others = S.players.filter((p) => !p.partnerOf && p.id !== sid() && p.handCount > 0);
  const kind = ui.sel.kind || "";
  return `${withKind ? `<h3>¿Qué quieres ver?</h3><div class="row kinds">${[["", "🎲 Cualquiera"], ...KINDS].map(([k, t]) => `<button class="btn ${kind === k ? "" : "ghost"} sm" data-kind="${k}">${t}</button>`).join("")}</div>` : ""}
    <h3>¿A quién?</h3><div class="stack">${others.map((p) => `<button class="btn ghost dir-btn" data-${attr}="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${p.handCount} cartas${S.me.priv.filter((r) => r.from === p.id && r.card).length ? ` · ya has visto ${new Set(S.me.priv.filter((r) => r.from === p.id && r.card).map((r) => r.card)).size}` : ""}</small></span></button>`).join("")}</div>`;
}
const tip = (h) => `<div class="tip">${h}</div>`;
const endCd = (T) => T.endsAt ? `<p class="center muted" style="margin:8px 0 0">⏱️ El turno pasa solo en <b class="cd" data-end="${T.endsAt}"></b> s</p>` : "";
function gameView() {
  var _a2, _b, _c, _d;
  const s = S, T = s.turn, m = seat();
  const myTurn = T.pid === sid();
  const cur = P(T.pid);
  const room = roomOf(m.pos);
  const G = { s: GS(), r: GR(), i: GI() };
  if (T.step === "refute" && T.refute.who === sid()) {
    const R = T.refute;
    return `<div class="panel hot"><h2>🤫 ¡Tienes que enseñar${vb(R.by, "le", "les")} una carta a ${nm(R.by)}!</h2>
      <p>${nm(R.by)} ${vb(R.by, "sospecha", "sospechan")}: <b>${esc(sugText(R.sug))}</b></p><p>Tienes ${R.matches.length === 1 ? "esta carta" : "estas cartas"}. Elige cuál ${vb(R.by, "le", "les")} enseñas (solo la ${vb(R.by, "verá", "verán")} en su móvil):</p>
      <div class="hand">${R.matches.map((c) => cardHTML(c, { players: s.players, photos, attrs: `data-refute="${c}" role="button"` })).join("")}</div></div>`;
  }
  if (T.step === "ask" && ((_a2 = T.ask) == null ? void 0 : _a2.who) === sid()) {
    const shownTo = new Set((S.me.shown || []).filter((x) => x.to === T.ask.by).map((x) => x.card));
    return `<div class="panel hot"><h2>🕯️ ¡${nm(T.ask.by)} te ${vb(T.ask.by, "interroga", "interrogan")}!</h2>
      <p>Tienes que enseñarle <b>una de tus cartas</b>: elige tú cuál (solo la verá en su móvil). 💡 Si ya le habías enseñado alguna, enséñale esa otra vez.</p>
      <p class="center muted">⏱️ <b class="cd" data-end="${T.ask.endsAt}"></b> s</p>
      <div class="hand">${S.me.hand.map((c) => cardHTML(c, { players: s.players, photos, cls: shownTo.has(c) ? "was" : "", attrs: `data-show="${c}" role="button"`, extra: shownTo.has(c) ? '<span class="was-t">ya se la enseñaste</span>' : "" })).join("")}</div></div>`;
  }
  if (T.step === "mini") return miniView(T.mini);
  if (!myTurn) {
    let what = "";
    switch (T.step) {
      case "start":
        what = "Está a punto de tirar el dado 🎲";
        break;
      case "choose":
        what = `Ha sacado un ${T.roll.v} y elige hacia dónde va`;
        break;
      case "suggest":
        what = T.free ? "💭 Sospecha libre: está pensando su sospecha" : "Está pensando su sospecha 🤔";
        break;
      case "refute":
        what = `${nm(T.refute.who)} ${vb(T.refute.who, "está", "están")} eligiendo qué carta ${vb(T.refute.who, "enseña", "enseñan")} 🤫`;
        break;
      case "ask":
        what = `🕯️ Interroga a ${nm(T.ask.who)}, que elige qué carta le enseña`;
        break;
      case "lupa":
        what = "🔍 Tiene la lupa: está eligiendo a quién espiar";
        break;
      case "interrogate":
        what = "🕯️ Está eligiendo a quién interrogar";
        break;
      case "telefono":
        what = "☎️ Está llamando al mayordomo…";
        break;
      case "accuse":
        what = "⚖️ ¡Está haciendo una ACUSACIÓN!";
        break;
      case "pickRoom":
      case "pickPlayer":
        what = "Está decidiendo…";
        break;
      case "end":
        what = "Está acabando su turno";
        break;
    }
    if (((_b = cur.mates) == null ? void 0 : _b.length) && !["refute", "ask"].includes(T.step)) what = what.replace(/(^|\s|¡)(Está|está|Ha|Tiene|Interroga|elige)(?=\s)/g, (_, sp, w) => sp + { Está: "Están", está: "están", Ha: "Han", Tiene: "Tienen", Interroga: "Interrogan", elige: "eligen" }[w]);
    const pc = S.publicCards || [];
    return `<div class="panel center"><div class="me-av">${avatar(cur, photos)}</div><h2>Turno de ${esc(cur.name)}</h2><p class="muted">${what}</p></div>
      ${m.out ? '<div class="panel">❌ Te has equivocado en la acusación: ya no puedes ganar, pero sigues enseñando cartas cuando te las pidan.</div>' : ""}
      ${pc.length ? `<div class="panel butler-p">🎩 <b>Pista del mayordomo:</b> ${esc(CARD[pc[pc.length - 1].card].name)} no está en el sobre.<br><small class="muted">Ya está tachado en tu libreta.</small></div>` : ""}
      ${m.out ? "" : tip(`💡 <b>Mientras esperas:</b> mira la tele 📺 y apunta en la 📒 <b>Libreta</b> lo que vayas descubriendo. Si alguien sospecha de una carta que tienes, el móvil te avisará para que se la enseñes.`)}`;
  }
  const leftPistas = 2 - (T.pistaN || 0);
  if (ui.mode === "pista") {
    return `<h2>🔍 Usar una pista</h2><p>Elige qué tipo de carta quieres ver y a quién espías. Verás en secreto una de sus cartas (si puede ser, una que no hayas visto). Si no tiene ninguna de ese tipo, también te lo diré.</p>
      ${targetPicker("pista", true)}<div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="cancelMode">Volver</button></div>`;
  }
  if (T.step === "accuse") {
    const ok = ui.sel.as && ui.sel.ai && ui.sel.ar;
    return `<div class="panel hot"><h2>⚖️ Acusación final</h2><p>Si aciertas, <b>¡ganas!</b> Si fallas, quedas eliminado. Piénsatelo bien…</p></div>
      ${tip("💡 Elige las 3 cartas que crees que hay en el sobre. Las <b>tachadas</b> seguro que no son: mira tu 📒 Libreta.")}
      <h3>¿Quién?</h3>${pickGrid("suspect", G.s, "as")}
      <h3>¿Dónde?</h3>${pickGrid("room", G.r, "ar")}
      <h3>¿Con qué?</h3>${pickGrid("item", G.i, "ai")}
      <div class="stack" style="margin-top:16px"><button class="btn red" data-act="accuse" ${ok ? "" : "disabled"}>⚖️ ¡Acuso!</button>
      <button class="btn ghost" data-act="accuseCancel">Mejor no, volver</button></div>`;
  }
  const extra = () => `<div class="row" style="margin-top:12px">
      ${leftPistas > 0 && m.pistas > 0 ? `<button class="btn ghost" data-act="pistaMode">🔍 Usar una pista (${m.pistas})</button>` : ""}
      ${!m.out ? '<button class="btn ghost" data-act="accuseOpen">⚖️ Acusar</button>' : ""}</div>`;
  const sqHead = (type, txt) => {
    const I = SPACE_INFO[type];
    return `<div class="panel center sqp t-${type}"><div class="big-emoji">${I.emoji}</div><h2>${esc(I.label)}</h2><p>${txt}</p></div>`;
  };
  switch (T.step) {
    case "start": {
      const pt = (_c = S.passages) == null ? void 0 : _c[m.pos];
      const passTo = room && pt !== void 0 ? roomOf(pt) : null;
      const hints = [
        m.summoned && room ? `💭 Te han traído ${esc(toRoom(CARD[room].a))}: puedes <b>sospechar aquí</b> sin tirar el dado, o tirar y moverte.` : `👉 <b>Tira el dado</b> y elige a dónde ir. Lo mejor es <b>entrar en una habitación 🚪</b>: allí podrás hacer una sospecha.`,
        passTo ? `🗝️ Desde aquí hay un <b>pasadizo secreto</b>: te lleva directo ${esc(toRoom(CARD[passTo].a))} sin tirar.` : "",
        m.pistas > 0 && leftPistas > 0 ? `🔍 Tienes <b>${m.pistas} pista${m.pistas === 1 ? "" : "s"}</b>: cada una sirve para mirar en secreto una carta de otro jugador.` : "",
        ((_d = m.mates) == null ? void 0 : _d.length) ? "👫 Jugáis en pareja: decididlo juntos, cualquiera de los dos móviles puede jugar." : ""
      ].filter(Boolean);
      return `${room ? roomHead(room, `Estás ${esc(CARD[room].a)}`) : ""}
        <div class="stack"><button class="btn" data-act="roll">🎲 Tirar el dado</button>
        ${m.summoned && room ? `<button class="btn green" data-act="suggestHere">💭 Sospechar aquí (${esc(CARD[room].short)})</button>` : ""}
        ${passTo ? `<button class="btn ghost" data-act="passage">🚪 Pasadizo secreto ${esc(toRoom(CARD[passTo].a))}</button>` : ""}</div>${extra()}
        <div style="margin-top:14px">${tip(hints.join("<br>"))}</div>`;
    }
    case "choose":
      return `<div class="panel center"><div class="big-emoji">🎲</div><h2>¡Has sacado un ${T.roll.v}!</h2><p class="muted">¿Hacia dónde vas?</p></div>
        ${tip("👉 <b>Elige una casilla.</b> Las <b>verdes</b> son habitaciones 🚪: allí harás una sospecha (no hace falta el número exacto). Debajo de cada una pone qué pasa si caes ahí.")}
        <div class="stack">${T.options.map((o, i) => {
        const L = spaceLabel(s.board, o.to);
        const r = roomOf(o.to);
        return `<button class="btn ${r ? "green" : "ghost"} dir-btn" data-choose="${i}"><span class="e">${o.dir === "cw" ? "➡️" : "⬅️"}</span>${r ? `<span class="rpic">${roomSVG(r)}</span>` : `<span class="e">${L.emoji}</span>`}<span>${esc(L.label)}<small>${o.steps < T.roll.v ? `🚪 Entras a ${o.steps} casilla${o.steps === 1 ? "" : "s"} · ` : ""}${esc(L.desc || "")}</small></span></button>`;
      }).join("")}</div>`;
    case "suggest": {
      const free = !!T.free;
      const ok = ui.sel.ss && ui.sel.si && (!free || ui.sel.sr);
      return `${free ? sqHead("sospecha", "Puedes sospechar de <b>cualquier habitación</b> sin moverte.") : roomHead(room, `💭 Estás ${esc(CARD[room].a)}`)}${tip(`👉 <b>Haz tu sospecha:</b> toca <b>quién</b>${free ? ", <b>dónde</b>" : ""} y <b>con qué</b>. Mejor elige cartas que <b>no</b> estén tachadas (las tachadas ya sabes que no son). Si alguien tiene una, te la enseñará en secreto.`)}
        <h3>¿Quién lo ha hecho?</h3>${pickGrid("suspect", G.s, "ss")}
        ${free ? `<h3>¿Dónde?</h3>${pickGrid("room", G.r, "sr")}` : ""}
        <h3>¿Con qué?</h3>${pickGrid("item", G.i, "si")}
        <div class="stack" style="margin-top:16px"><button class="btn green" data-act="suggest" ${ok ? "" : "disabled"}>💭 ${ok ? `Sospecho de ${esc(CARD[ui.sel.ss].short)}${free ? ` ${esc(CARD[ui.sel.sr].a)}` : ""} ${esc(CARD[ui.sel.si].amb)}` : free ? "Elige quién, dónde y con qué" : "Elige quién y con qué"}</button>
        <button class="btn ghost sm" data-act="skipSuggest" style="align-self:center">Esta vez no sospecho</button></div>`;
    }
    case "refute":
      return `<div class="panel center"><h2>⏳ Esperando…</h2><p>${nm(T.refute.who)} ${vb(T.refute.who, "está", "están")} eligiendo qué carta te ${vb(T.refute.who, "enseña", "enseñan")} 🤫</p></div>`;
    case "ask":
      return `<div class="panel center"><h2>🕯️ Interrogatorio</h2><p>${nm(T.ask.who)} ${vb(T.ask.who, "está", "están")} eligiendo qué carta te ${vb(T.ask.who, "enseña", "enseñan")} 🤫</p><p class="muted">⏱️ <b class="cd" data-end="${T.ask.endsAt}"></b> s</p></div>`;
    case "lupa":
      return `${sqHead("lupa", "Elige qué tipo de carta quieres ver y a quién espías.")}${targetPicker("lupa", true)}`;
    case "interrogate":
      return `${sqHead("interrogatorio", "Elige a quién interrogas: te tendrá que enseñar una carta (la que él quiera).")}${targetPicker("ask", false)}`;
    case "telefono": {
      const c = ui.sel.tel;
      return `${sqHead("telefono", "Elige una carta y el mayordomo te dirá, <b>solo a ti</b>, si está en el sobre.")}
        <h3>¿Quién?</h3>${pickGrid("suspect", G.s, "tel")}<h3>¿Dónde?</h3>${pickGrid("room", G.r, "tel")}<h3>¿Con qué?</h3>${pickGrid("item", G.i, "tel")}
        <div class="stack" style="margin-top:14px"><button class="btn green" data-act="telefono" ${c ? "" : "disabled"}>☎️ ${c ? `¿Está ${esc(CARD[c].short)} en el sobre?` : "Elige una carta"}</button></div>`;
    }
    case "pickRoom":
      return `<h2>🗝️ ¿A qué habitación quieres ir?</h2><p class="muted">Allí harás una sospecha.</p>${pickGrid("room", G.r, "pr")}<div style="margin-top:14px"><button class="btn green" data-act="pickRoom" ${ui.sel.pr ? "" : "disabled"}>Ir allí</button></div>`;
    case "pickPlayer":
      return `<h2>🔀 ¿Con quién te cambias de sitio?</h2><div class="stack">${s.players.filter((p) => !p.partnerOf && p.id !== sid()).map((p) => `<button class="btn ghost dir-btn" data-swap="${p.id}">${avatar(p, photos)}<span>${esc(p.name)}<small>${esc(spaceLabel(s.board, p.pos).label)}</small></span></button>`).join("")}</div>`;
    case "end": {
      const what = T.suerte ? `<div class="panel center sqp sm t-suerte"><div class="big-emoji">${T.suerte.emoji || "🎁"}</div><h3 style="margin:2px 0">Carta de la suerte</h3><p>${esc(T.suerte.text)}</p></div>` : T.space && SPACE_INFO[T.space] && !["suerte", "lupa", "interrogatorio", "telefono", "pregunta", "trivia", "reflejos", "numero"].includes(T.space) && !T.refute ? sqHead(T.space, esc(SPACE_INFO[T.space].long || SPACE_INFO[T.space].desc)).replace("sqp ", "sqp sm ") : "";
      return `${what}${what ? "" : '<div class="panel center" style="padding:12px"><h2 style="margin:0">✅ ¿Nada más?</h2></div>'}
        <div class="stack"><button class="btn green" data-act="endTurn">👉 Acabar mi turno</button></div>${extra()}${endCd(T)}
        <div style="margin-top:14px">${tip(`💡 ${m.pistas > 0 && leftPistas > 0 ? `🔍 <b>Usa ${leftPistas < 2 ? "otra" : "una"} pista</b> para mirar una carta de otro jugador, ` : ""}⚖️ <b>acusa</b> si ya sabes la solución, o 👉 <b>acaba tu turno</b>.`)}</div>`;
    }
  }
  return "";
}
function miniView(M) {
  var _a2;
  const end = M.endsAt ? `<p class="center muted">⏱️ <b class="cd" data-end="${M.endsAt}"></b> s</p>` : "";
  const mine = S.me.miniAnswer;
  if (M.kind === "vote") {
    return `<div class="panel"><h3 style="margin-top:0">🗳️ Votación familiar</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="pick">${voteOpts(S).map((c) => `<button class="pk ${mine === c.id ? "sel" : ""}" data-vote="${c.id}">${avatar(c.av, photos)}${esc(c.name)}</button>`).join("")}</div>
      <p class="muted center">${mine ? "✅ Voto enviado (lo puedes cambiar)" : "Toca a quien elijas"}</p>`;
  }
  if (M.kind === "trivia") {
    return `<div class="panel"><h3 style="margin-top:0">❓ Trivial · ¡el más rápido gana!</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack">${M.opts.map((o, i) => `<button class="btn ${mine === i ? "" : "ghost"} ans" data-trivia="${i}" ${mine !== void 0 ? "disabled" : ""}><span class="k">${"ABCD"[i]}</span>${esc(o)}</button>`).join("")}</div>
      ${mine !== void 0 ? '<p class="center muted">✅ Respuesta enviada. ¡Mira la tele!</p>' : ""}`;
  }
  if (M.kind === "number") {
    if (mine !== void 0) return `<div class="panel center"><h3 style="margin-top:0">🔢 Más cerca</h3><h2>${esc(M.q)}</h2><p>Has dicho: <b>${Number(mine).toLocaleString("es")}</b></p><p class="muted">✅ ¡Mira la tele!</p>${end}</div>`;
    return `<div class="panel"><h3 style="margin-top:0">🔢 Más cerca · gana quien más se acerque</h3><h2>${esc(M.q)}</h2>${end}</div>
      <div class="stack"><input id="numIn" class="num-in" type="number" inputmode="decimal" placeholder="Escribe un número" value="${esc(ui.num)}">
      <button class="btn green" data-act="number">Enviar</button></div>`;
  }
  if (M.kind === "reflex") {
    if ((_a2 = M.early) == null ? void 0 : _a2[sid()]) return `<div class="panel center"><div class="big-emoji">🙈</div><h2>¡Te has adelantado!</h2><p class="muted">Esta vez te quedas fuera</p></div>`;
    return `<div class="center"><h2>${M.go ? "¡¡YA!! ¡PULSA!" : "⚡ Espera al verde…"}</h2></div>
      <button class="tapbtn ${M.go ? "go" : ""}" data-act="tap">${M.go ? "¡PULSA!" : "Espera…"}</button>`;
  }
  return "";
}
function notesView() {
  const sec = (title, list) => {
    const left = list.filter((c) => !isKnown(c.id) && mark(c.id) !== "❌").length;
    const sureOne = list.find((c) => {
      var _a2;
      return (_a2 = S.me.sure) == null ? void 0 : _a2[c.id];
    });
    return `<div class="sec-h"><h3>${title}</h3><span>${sureOne ? "✅ ¡resuelto!" : left === 1 ? "¡solo queda 1!" : `${left} posibles`}</span></div>${list.map((c) => {
      var _a2, _b, _c;
      const inHand = S.me.hand.includes(c.id), seenFrom = S.me.seen[c.id], pub = isPublic(c.id), sure = (_a2 = S.me.sure) == null ? void 0 : _a2[c.id];
      const known = inHand || seenFrom || pub;
      const mk = mark(c.id);
      const why = inHand ? ((_c = (_b = seat()) == null ? void 0 : _b.mates) == null ? void 0 : _c.length) ? "🃏 La tenéis vosotros" : "🃏 La tienes tú" : seenFrom === "tel" ? "☎️ El mayordomo: no está en el sobre" : seenFrom ? `👁️ La tiene ${nm(seenFrom)}` : pub ? "🎩 Descartada por el mayordomo" : "";
      const MK = { "❌": ["m-no", "❌ No"], "❓": ["m-q", "❓ Duda"], "✅": ["m-yes", "✅ ¡Es!"] }[mk] || ["m-0", "Toca"];
      const tap = !sure && !known;
      return `<div class="note ${sure ? "sure" : known || mk === "❌" ? "known" : ""} ${tap ? "tap " + MK[0] : ""}" ${tap ? `data-mark="${c.id}" role="button"` : ""}>${CARD[c.id].kind === "suspect" ? avatar(c.id, photos) : `<span class="e">${c.emoji}</span>`}<div class="n"><span class="nn">${esc(c.name)}</span>
        ${sure ? '<div class="s">☎️ ¡Está en el sobre!</div>' : known ? `<div class="s">${why}</div>` : ""}</div>
        ${sure ? '<span class="tagm ok">✅ en el sobre</span>' : known ? '<span class="tagm">✗ descartada</span>' : `<span class="mk ${MK[0]}">${MK[1]}</span>`}</div>`;
    }).join("")}`;
  };
  const G = S.inGame;
  return `<h2>📒 Mi libreta de detective</h2>
    <div class="nb-help"><p>✔️ Lo que sabes <b>seguro</b> se tacha <b>solo</b>: tus cartas, las que te enseñan y las pistas del mayordomo 🎩.</p>
    <p>👆 Para tus sospechas, <b>toca una fila</b> y va cambiando: <span class="mk m-no">❌ No</span> <span class="mk m-q">❓ Duda</span> <span class="mk m-yes">✅ ¡Es!</span></p>
    ${G ? `<p class="muted">En esta partida hay <b>${G.suspects.length}</b> sospechosos, <b>${G.rooms.length}</b> habitaciones y <b>${G.items.length}</b> objetos: solo salen esos.</p>` : ""}</div>
    ${sec("¿Quién?", GS())}${sec("¿Dónde?", GR())}${sec("¿Con qué?", GI())}`;
}
const KL = { suspect: "sospechosos", room: "lugares", item: "objetos" };
function privLine(r) {
  if (r.why === "nokind") return `🙅 <b>${nm(r.from)}</b> no tiene ninguna carta de ${KL[r.kind] || "?"}`;
  if (r.why === "telefono") return `☎️ ${CARD[r.card].emoji} <b>${esc(CARD[r.card].name)}</b> — ${r.inEnv ? '<b style="color:#6fe0a5">¡está en el sobre!</b>' : "no está en el sobre"}`;
  if (!r.card || !CARD[r.card]) return "";
  const how = { pista: "🔍", lupa: "🔍", interrogatorio: "🕯️", coco: "🐩", imac: "📸", xafarderia: "🤫" }[r.why] || "👁️";
  return `${how} ${CARD[r.card].emoji} <b>${esc(CARD[r.card].name)}</b> — la tiene ${nm(r.from)}`;
}
function historyView() {
  const H = S.history.slice().reverse();
  const spied = S.me.priv.filter((r) => r.why !== "refute");
  const pc = S.publicCards || [];
  const spiedHTML = spied.length ? `<h3>🔍 Cosas que has descubierto</h3>${spied.slice().reverse().map((r) => `<div class="hist">${privLine(r)}</div>`).join("")}` : "";
  const butHTML = pc.length ? `<h3>🎩 Pistas del mayordomo (para todos)</h3><div class="hist">${pc.map((x) => `${CARD[x.card].emoji} ${esc(CARD[x.card].name)}`).join(" · ")}<div class="r">No están en el sobre.</div></div>` : "";
  if (!H.length) return `<h2>📜 Historial</h2><p class="muted">Todavía no ha habido ninguna sospecha.</p>${butHTML}${spiedHTML}`;
  return `<h2>📜 Historial de sospechas</h2><p class="muted">Fíjate en quién enseña cartas y quién no: ¡da muchas pistas!</p>${H.map((h) => {
    const mineReveal = h.by === sid() && h.shownBy ? S.me.priv.find((r) => r.why === "refute" && r.from === h.shownBy && [h.suspect, h.item, h.room].includes(r.card)) : null;
    return `<div class="hist"><b>${nm(h.by)}</b> sospechó: ${esc(CARD[h.suspect].short)} · ${CARD[h.room].emoji} ${esc(CARD[h.room].short)} · ${CARD[h.item].emoji} ${esc(CARD[h.item].short)}
      <div class="r">${h.passed.length ? `No tenían ninguna: ${h.passed.map(nm).join(", ")}. ` : ""}${h.shownBy ? `🤫 <b>${nm(h.shownBy)}</b> enseñó una carta.` : "😱 ¡Nadie enseñó nada!"}
      ${mineReveal ? `<span class="mine">Te ha enseñado: ${esc(CARD[mineReveal.card].name)}</span>` : ""}</div></div>`;
  }).join("")}${butHTML}${spiedHTML}`;
}
function overView() {
  const s = S, w = s.winner && P(s.winner), sol = s.solution;
  return `<div class="center stack" style="margin-top:4vh">
    <div class="big-emoji">${s.winner === sid() ? "🏆" : w ? "👑" : "🤷"}</div>
    <h1>${s.winner === sid() ? "¡Has ganado!" : w ? `¡${gan(w)} ganado ${esc(w.name)}!` : "Nadie lo ha resuelto"}</h1>
    <p>Lo hizo <b>${esc(sugText(sol))}</b>.</p>
    <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: s.players, photos })).join("")}</div>
    <button class="btn" data-act="restart">🔁 Jugar otra partida</button></div>`;
}
function renderModal() {
  var _a2;
  const r = (_a2 = S.me) == null ? void 0 : _a2.reveal;
  if (!r || r.id === ui.dismissed) {
    $("#modal").classList.add("hidden");
    return;
  }
  let h;
  if (r.why === "wrong") {
    const sol = r.solution;
    h = `<div class="big-emoji">❌</div><h1>¡Te has equivocado!</h1><p>En secreto, la solución es:</p>
      <div class="cards-row">${[sol.suspect, sol.room, sol.item].map((c) => cardHTML(c, { players: S.players, photos })).join("")}</div>
      <p class="muted">¡No digas nada! Sigues jugando para enseñar cartas cuando te las pidan.</p>`;
  } else {
    const why = { refute: `${nm(r.from)} te ${vb(r.from, "enseña", "enseñan")} en secreto…`, pista: `Has espiado a ${nm(r.from)} y tiene…`, lupa: `🔍 Con la lupa ves que ${nm(r.from)} tiene…`, interrogatorio: `🕯️ ${nm(r.from)} te ${vb(r.from, "enseña", "enseñan")}…`, coco: `🐩 Coco te chiva que ${nm(r.from)} tiene…`, imac: `📸 Has descubierto que ${nm(r.from)} tiene…`, xafarderia: `Cotilleo: ${nm(r.from)} tiene…` }[r.why] || "";
    if (r.why === "nokind") h = `<div class="big-emoji">🙅</div><h2>${nm(r.from)} no tiene ninguna carta de ${KL[r.kind] || "?"}</h2><p class="muted">¡Eso también es una pista! Lo tienes en el historial 📜</p>`;
    else if (r.why === "telefono") h = `<h2>☎️ El mayordomo te dice al oído…</h2>${cardHTML(r.card, { players: S.players, photos })}<h2 style="color:${r.inEnv ? "#6fe0a5" : "#ff8a7e"}">${r.inEnv ? "✅ ¡Está en el sobre!" : "❌ No está en el sobre"}</h2><p class="muted">Ya lo he apuntado en tu libreta 📒 ¡No digas nada!</p>`;
    else h = `<h2>🤫 ${why}</h2>${cardHTML(r.card, { players: S.players, photos })}<p class="muted">Ya lo he apuntado en tu libreta 📒</p>`;
  }
  const box = $("#modalBox");
  const html = h + '<button class="btn" id="ackBtn">Entendido</button>';
  if (box._h !== html) {
    box.innerHTML = html;
    box._h = html;
    vib(120);
  }
  $("#modal").classList.remove("hidden");
  $("#ackBtn").onclick = () => {
    ui.dismissed = r.id;
    localStorage["dis_" + code] = r.id;
    $("#modal").classList.add("hidden");
    act("ack");
  };
}
const drawCache = {};
const PH = {
  now: () => Date.now() + clockOffset,
  $,
  $$,
  esc,
  avatar,
  colorOf,
  toast,
  vib: (p) => vib(p),
  get pid() {
    return pid;
  },
  get photos() {
    return photos;
  },
  drawCache,
  act: (op, extra = {}) => act("g", { op, ...extra }),
  send: (o) => net.send(o),
  online: () => !!(net == null ? void 0 : net.connected),
  getDraws: (keys) => {
    const miss = keys.filter((k) => k && !(k in drawCache) && !PH._asked.has(k));
    if (miss.length && net.connected) {
      miss.forEach((k) => PH._asked.add(k));
      net.send({ t: "getDraw", keys: miss });
    }
  },
  _asked: /* @__PURE__ */ new Set(),
  rerender: () => {
    lastKey = "";
    render(S);
  },
  restart: () => act("restart")
};
function bind() {
  if (S && (S.phase === "party" || S.phase === "partyOver")) partyBind(S, PH);
  $$("[data-bmark]").forEach((b) => b.onclick = () => {
    vib(30);
    act("bmark", { i: +b.dataset.bmark });
  });
  $$("[data-q]").forEach((b) => b.onclick = () => {
    vib(30);
    act("qanswer", { v: +b.dataset.q });
  });
  $$("[data-qv]").forEach((b) => b.onclick = () => {
    vib(30);
    act("qanswer", { v: b.dataset.qv });
  });
  $$("[data-char]").forEach((b) => b.onclick = () => {
    ui.chosen = b.dataset.char;
    lastKey = "";
    render(S);
    setTimeout(() => {
      var _a2;
      return (_a2 = $("[data-act=join]")) == null ? void 0 : _a2.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  });
  $$("[data-reclaim]").forEach((b) => b.onclick = () => act("reclaim", { target: b.dataset.reclaim }));
  $$("[data-sel]").forEach((b) => b.onclick = () => {
    ui.sel[b.dataset.sel] = b.dataset.v;
    lastKey = "";
    render(S);
  });
  $$("[data-choose]").forEach((b) => b.onclick = () => act("choose", { i: Number(b.dataset.choose) }));
  $$("[data-refute]").forEach((b) => b.onclick = () => act("refute", { card: b.dataset.refute }));
  $$("[data-pista]").forEach((b) => b.onclick = () => {
    act("pista", { target: b.dataset.pista, kind: ui.sel.kind || void 0 });
    ui.mode = null;
    delete ui.sel.kind;
    lastKey = "";
    render(S);
  });
  $$("[data-lupa]").forEach((b) => b.onclick = () => act("lupa", { target: b.dataset.lupa, kind: ui.sel.kind || void 0 }));
  $$("[data-ask]").forEach((b) => b.onclick = () => act("interrogate", { target: b.dataset.ask }));
  $$("[data-show]").forEach((b) => b.onclick = () => {
    vib(30);
    act("showCard", { card: b.dataset.show });
  });
  $$("[data-kind]").forEach((b) => b.onclick = () => {
    ui.sel.kind = b.dataset.kind;
    lastKey = "";
    render(S);
  });
  $$("[data-swap]").forEach((b) => b.onclick = () => act("pickPlayer", { target: b.dataset.swap }));
  $$("[data-vote]").forEach((b) => b.onclick = () => {
    act("vote", { v: b.dataset.vote });
    vib(30);
  });
  $$("[data-trivia]").forEach((b) => b.onclick = () => {
    act("trivia", { i: Number(b.dataset.trivia) });
    vib(30);
  });
  const gn = $("#gname");
  if (gn) {
    gn.oninput = () => ui.gname = gn.value;
    gn.onkeydown = (e) => {
      var _a2;
      if (e.key === "Enter") (_a2 = $('[data-act="joinGuest"]')) == null ? void 0 : _a2.click();
    };
  }
  const ni = $("#numIn");
  if (ni) {
    ni.oninput = () => ui.num = ni.value;
    ni.onkeydown = (e) => e.key === "Enter" && sendNumber();
  }
  $$("[data-mark]").forEach((b) => b.onclick = () => {
    const order = ["", "❌", "❓", "✅"];
    const c = b.dataset.mark;
    const next = order[(order.indexOf(mark(c)) + 1) % order.length];
    S.me.notes[c] = next;
    if (!next) delete S.me.notes[c];
    act("note", { card: c, mark: next });
    lastKey = "";
    render(S);
  });
  $$("[data-act]").forEach((b) => b.onclick = () => {
    var _a2, _b;
    const a = b.dataset.act;
    switch (a) {
      case "photo":
        return takePhoto();
      case "join":
        act("join", { char: ui.chosen });
        if (pendingPhoto) setTimeout(() => {
          net.send({ t: "photo", data: pendingPhoto });
          pendingPhoto = null;
        }, 500);
        return;
      case "guest":
        ui.guest = true;
        lastKey = "";
        render(S);
        return setTimeout(() => {
          var _a3;
          return (_a3 = $("#gname")) == null ? void 0 : _a3.focus();
        }, 50);
      case "joinGuest": {
        const n = (((_a2 = $("#gname")) == null ? void 0 : _a2.value) || "").trim();
        if (!n) return toast("Escribe tu nombre");
        return act("joinGuest", { name: n });
      }
      case "leave":
        ui.chosen = null;
        return act("leave");
      case "pistaMode":
        ui.mode = "pista";
        delete ui.sel.kind;
        lastKey = "";
        render(S);
        return window.scrollTo(0, 0);
      case "cancelMode":
        ui.mode = null;
        lastKey = "";
        return render(S);
      case "suggest":
        return act("suggest", { suspect: ui.sel.ss, item: ui.sel.si, room: ((_b = S.turn) == null ? void 0 : _b.free) ? ui.sel.sr : void 0 });
      case "telefono":
        return act("telefono", { card: ui.sel.tel });
      case "accuse":
        if (!confirm(`¿Seguro? Acusas ${("a " + CARD[ui.sel.as].art).replace(/^a el /, "al ")}, ${CARD[ui.sel.ar].a}, ${CARD[ui.sel.ai].amb}`)) return;
        return act("accuse", { suspect: ui.sel.as, item: ui.sel.ai, room: ui.sel.ar });
      case "accuseOpen":
        ui.sel = {};
        return act("accuseOpen");
      case "pickRoom":
        return act("pickRoom", { room: ui.sel.pr });
      case "number":
        return sendNumber();
      case "tap":
        vib(40);
        return act("tap");
      default:
        return act(a);
    }
  });
}
function sendNumber() {
  var _a2, _b;
  const v = String((_b = (_a2 = $("#numIn")) == null ? void 0 : _a2.value) != null ? _b : ui.num).replace(",", ".").trim();
  if (v === "" || !Number.isFinite(Number(v))) return toast("Escribe un número");
  act("number", { v: Number(v) });
  vib(30);
}
function tickCd() {
  $$(".cd[data-end]").forEach((t) => {
    const v = String(Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1e3)));
    if (t.textContent !== v) t.textContent = v;
  });
}
function morph(root, html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  if (window.twemoji && document.documentElement.classList.contains("emoji-img")) {
    const d = document.createElement("div");
    d.appendChild(tpl.content);
    try {
      window.twemoji.parse(d, { base: "/", folder: "emoji", ext: ".svg" });
    } catch {
    }
    return patchKids(root, d);
  }
  patchKids(root, tpl.content);
}
function patchKids(a, b) {
  const an = Array.from(a.childNodes), bn = Array.from(b.childNodes);
  for (let i = 0; i < bn.length; i++) {
    const x = an[i], y = bn[i];
    if (!x) {
      a.appendChild(y);
      continue;
    }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) {
      a.replaceChild(y, x);
      continue;
    }
    if (x.nodeType !== 1) {
      if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
      continue;
    }
    if (x.classList.contains("cd") && y.classList.contains("cd") && x.getAttribute("data-end") === y.getAttribute("data-end")) continue;
    for (const at of Array.from(x.attributes)) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
    for (const at of Array.from(y.attributes)) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
    if ("disabled" in x && x.disabled !== y.hasAttribute("disabled")) x.disabled = y.hasAttribute("disabled");
    if (x.tagName === "INPUT" || x.tagName === "TEXTAREA") {
      if (document.activeElement !== x && x.value !== y.value) x.value = y.value;
      continue;
    }
    patchKids(x, y);
  }
  for (let i = an.length - 1; i >= bn.length; i--) a.removeChild(an[i]);
}
setInterval(tickCd, 250);
