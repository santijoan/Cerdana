var _a, _b, _c;
import { SUSPECTS, CARD, CASES, PLAYABLE, spaceCoord, SPACE_INFO, LENGTHS, solText } from "./shared/data.js";
import { $, $$, esc, connect, avatar, colorOf, cardHTML, spaceLabel, toast, keepAwake, SUS, seats, voteOpts } from "./shared/client.js";
import { faceSVG } from "./shared/faces.js";
import { roomImg, planSVG } from "./shared/rooms.js";
import { N } from "./shared/narration.js";
import { renderBingo, stopBingoAudio } from "./tv-bingo.js";
import { renderQuiz } from "./tv-quiz.js";
import { runTutorial } from "./tv-howto.js";
import { runExplain } from "./tv-explain.js";
import { renderParty, partyMusic, PARTY_INFO, stopParty } from "./games/party-tv.js";
import { say, sayNow, sayHint, stopVoice, playLoop, playOnce, unlockAudio, setMusic, setVoice, audioPrefs, setPaused } from "./tv-audio.js";
import { isLite, setLite, onLite } from "./tv-lite.js";
const code = (_a = (location.pathname.match(/\/tv\/([A-Za-z]{4})/) || [])[1]) == null ? void 0 : _a.toUpperCase();
let S = null;
const drawCache = {};
let prevParty = null;
let photos = {};
let clockOffset = 0;
const prefs = { sound: localStorage.tvSound !== "0" };
const P = (id) => S.players.find((p) => p.id === id);
const nm = (id) => {
  var _a2, _b2, _c2;
  return esc(((_a2 = P(id)) == null ? void 0 : _a2.name) || ((_c2 = (_b2 = S.gone) == null ? void 0 : _b2.find((g) => g.id === id)) == null ? void 0 : _c2.name) || "?");
};
const CASE = () => CASES.find((c) => c.id === S.caseId) || CASES[0];
const solo = (p) => {
  var _a2;
  return p && !p.guest && !((_a2 = p.mates) == null ? void 0 : _a2.length) && CARD[p.char];
};
const famGroup = (p) => {
  var _a2;
  return p && !p.guest && ((_a2 = p.mates) == null ? void 0 : _a2.length) && CARD[p.char] && p.mates.every((m) => !m.guest && CARD[m.char]) ? [p.char, ...p.mates.map((m) => m.char)] : null;
};
const sayName = (p) => !p ? "" : solo(p) ? N.name(p.char) : famGroup(p) ? N.group(famGroup(p)) : p.name;
const sayTurn = (p) => {
  var _a2;
  return !p ? "" : solo(p) ? N.turn(p.char) : famGroup(p) ? N.turnGroup(famGroup(p)) : `${((_a2 = p.mates) == null ? void 0 : _a2.length) ? "Les" : "Le"} toca a ${p.name}.`;
};
const sayWin = (p) => {
  var _a2, _b2;
  return solo(p) ? N.win(p.char) : famGroup(p) ? N.winGroup(famGroup(p)) : `${p.name} ${((_a2 = p.mates) == null ? void 0 : _a2.length) ? "han" : "ha"} resuelto el misterio. Mis felicitaciones, detective${((_b2 = p.mates) == null ? void 0 : _b2.length) ? "s" : ""}.`;
};
let pairSel = null;
const face = (p) => p && p.mates ? { ...p, mates: void 0, name: p.ownName || p.name } : p;
let AC = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
    }
  }
  if (AC && AC.state === "suspended") AC.resume();
  return AC;
}
document.addEventListener("pointerdown", () => {
  audio();
  unlockAudio();
});
function tone(freq, dur = 0.12, type = "sine", vol = 0.18, when = 0) {
  if (!prefs.sound) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
const SFX = {
  blip: () => tone(660, 0.07, "square", 0.05),
  dice: () => {
    for (let i = 0; i < 9; i++) tone(200 + Math.random() * 500, 0.04, "square", 0.05, i * 0.08);
  },
  ding: () => {
    tone(880, 0.3, "sine", 0.2);
    tone(1320, 0.4, "sine", 0.12, 0.08);
  },
  join: () => {
    tone(523, 0.12);
    tone(784, 0.2, "sine", 0.18, 0.1);
  },
  magic: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, "triangle", 0.12, i * 0.07)),
  fail: () => {
    tone(220, 0.35, "sawtooth", 0.12);
    tone(165, 0.6, "sawtooth", 0.12, 0.3);
  },
  fanfare: () => [[523, 0], [523, 0.15], [523, 0.3], [659, 0.45], [784, 0.75], [659, 1], [784, 1.15], [1046, 1.4]].forEach(([f, w]) => tone(f, 0.35, "triangle", 0.16, w)),
  drum: () => {
    for (let i = 0; i < 24; i++) tone(90 + Math.random() * 30, 0.06, "triangle", 0.2 * (i / 24), i * 0.07);
  },
  go: () => tone(1046, 0.4, "square", 0.15),
  tick: () => tone(1200, 0.03, "square", 0.04),
  secret: () => {
    tone(392, 0.2, "sine", 0.15);
    tone(311, 0.4, "sine", 0.15, 0.18);
  },
  whoosh: () => {
    for (let i = 0; i < 10; i++) tone(300 + i * 80, 0.05, "sine", 0.05, i * 0.03);
  },
  bark: () => {
    tone(520, 0.08, "square", 0.12);
    tone(420, 0.1, "square", 0.12, 0.12);
  },
  slam: () => {
    tone(80, 0.5, "sawtooth", 0.25);
    tone(60, 0.6, "square", 0.15, 0.05);
  }
};
const setBtn = () => {
  $("#bLite").classList.toggle("off", !isLite());
  $("#bSound").classList.toggle("off", !prefs.sound);
  $("#bVoice").classList.toggle("off", !audioPrefs.voice);
  $("#bMusic").classList.toggle("off", !audioPrefs.music);
};
$("#bSound").onclick = () => {
  prefs.sound = !prefs.sound;
  localStorage.tvSound = prefs.sound ? "1" : "0";
  setBtn();
};
$("#bVoice").onclick = () => {
  setVoice(!audioPrefs.voice);
  setBtn();
};
$("#bMusic").onclick = () => {
  setMusic(!audioPrefs.music);
  setBtn();
  if (S) musicFor();
};
$("#bLite").onclick = () => {
  setLite(!isLite());
  toast(isLite() ? "🪶 Modo TV ligera: menos efectos para que vaya fluido" : "✨ Modo normal: todos los efectos");
};
onLite(() => setBtn());
$("#bFull").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {
});
$("#bSkip").onclick = () => {
  if (["party", "bingo", "quiz"].includes(S == null ? void 0 : S.phase) && confirm("¿Quieres terminar este juego y volver a la sala?")) return net.act("restart", { force: true });
  if ((S == null ? void 0 : S.phase) === "turn" && confirm("¿Quieres saltar el turno actual? (solo si alguien se ha quedado colgado)")) net.act("forceSkip");
};
$("#bPause").onclick = () => {
  if (["turn", "bingo", "quiz", "party"].includes(S == null ? void 0 : S.phase)) net.act("pause");
};
$("#bResume").onclick = () => {
  audio();
  if (S == null ? void 0 : S.paused) net.act("pause");
};
setBtn();
const show = (id) => $$(".screen").forEach((s) => s.classList.toggle("hidden", s.id !== id));
let net = null, photoVer = 0;
if (!code) {
  show("s-start");
  $("#bCreate").onclick = async () => {
    const r = await fetch("/api/new", { method: "POST" }).then((r2) => r2.json()).catch(() => ({}));
    if (r.code) location.href = "/tv/" + r.code;
    else toast("No se ha podido crear la partida");
  };
} else {
  $("#tapToStart").classList.remove("hidden");
  $("#tapToStart").onclick = () => {
    var _a2, _b2;
    audio();
    unlockAudio();
    SFX.ding();
    if ((S == null ? void 0 : S.phase) === "lobby") say(N.welcome);
    keepAwake();
    $("#tapToStart").classList.add("hidden");
    (_b2 = (_a2 = document.documentElement).requestFullscreen) == null ? void 0 : _b2.call(_a2).catch(() => {
    });
  };
  try {
    localStorage.lastTv = code;
  } catch {
  }
  net = connect(code, "tv", null, {
    onState: (s) => {
      clockOffset = s.now - Date.now();
      const prev = S;
      S = s;
      render(prev);
    },
    onPhotos: (p) => {
      Object.assign(photos, p);
      photoVer++;
      if (S) render(S, true);
    },
    onDraws: (d) => {
      Object.assign(drawCache, d);
      if (S && (S.phase === "party" || S.phase === "partyOver")) renderParty(S, prevParty, BH, true);
    },
    onStatus: (ok) => {
      var _a2;
      $("#conn").classList.toggle("hidden", ok);
      if (!ok) (_a2 = BH._askedDraws) == null ? void 0 : _a2.clear();
    },
    onError: (e) => toast(e)
  });
}
let overTimer = null;
function render(prev, force = false) {
  var _a2, _b2, _c2, _d, _e, _f;
  const s = S;
  $("#pauseOv").classList.toggle("hidden", !(s.paused && ["turn", "bingo", "quiz", "party"].includes(s.phase)));
  if (s.paused) renderKick();
  if (s.phase !== "party" && s.phase !== "partyOver") stopParty();
  if (s.phase !== "bingo" && s.phase !== "bingoOver") stopBingoAudio();
  $("#bPause").textContent = s.paused ? "▶️" : "⏸️";
  setPaused(s.paused);
  if (s.phase !== "over") {
    clearTimeout(overTimer);
    overTimer = null;
  }
  if (s.phase === "lobby") {
    show("s-lobby");
    renderLobby(prev);
  } else if (s.phase === "intro") {
    show("s-intro");
    renderIntro(prev);
  } else if (s.phase === "turn") {
    show("s-game");
    renderGame(prev, force);
  } else if (s.phase === "bingo" || s.phase === "bingoOver") {
    show("s-bingo");
    renderBingo(s, BH);
    if ((_b2 = (_a2 = s.bingo) == null ? void 0 : _a2.pelUsed) == null ? void 0 : _b2.length) keepSeen("pelisSeen", s.bingo.pelUsed);
    if ((_d = (_c2 = s.bingo) == null ? void 0 : _c2.vidUsed) == null ? void 0 : _d.length) keepSeen("vidSeen", s.bingo.vidUsed);
  } else if (s.phase === "quiz" || s.phase === "quizOver") {
    show("s-quiz");
    renderQuiz(s, BH);
    if ((_f = (_e = s.quiz) == null ? void 0 : _e.seen) == null ? void 0 : _f.length) try {
      localStorage.quizSeen = JSON.stringify(s.quiz.seen);
    } catch {
    }
  } else if (s.phase === "party" || s.phase === "partyOver") {
    show("s-party");
    renderParty(s, prev, BH);
    prevParty = s;
  } else if (s.phase === "over") {
    if (prev && prev.phase === "turn") {
      renderGame(prev, force);
      if (!overTimer) overTimer = setTimeout(() => {
        show("s-over");
        renderOver();
      }, 600);
    } else if (!overTimer) {
      show("s-over");
      renderOver();
    }
  }
  if (prev && prev.players.length < s.players.length && s.phase === "lobby") SFX.join();
  musicFor();
}
function renderKick() {
  let box = $("#kickBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "kickBox";
    box.className = "kickbox";
    $("#bResume").after(box);
  }
  const h = `<div class="kb-t">🚪 ¿Se ha ido alguien? Quítalo de la partida:</div><div class="kb-l">${S.players.map((p) => {
    const one = { ...p, mates: void 0, name: p.ownName || p.name };
    return `<button class="kb-p" data-kickp="${p.id}" style="--c:${colorOf(p)}">${avatar(one, photos)}<span>${esc(one.name)}</span><b>✕</b></button>`;
  }).join("")}</div>`;
  if (box._h === h) return;
  box._h = h;
  box.innerHTML = h;
  $$("[data-kickp]", box).forEach((b) => b.onclick = () => {
    var _a2;
    const p = P(b.dataset.kickp);
    if (!p) return;
    const nmx = p.ownName || p.name;
    const extra = S.phase === "turn" ? p.partnerOf || ((_a2 = p.mates) == null ? void 0 : _a2.length) ? " Su pareja sigue jugando con las mismas cartas." : " Sus cartas se enseñarán a todos (no están en el sobre)." : "";
    if (confirm(`¿Quitar a ${nmx} de la partida?${extra}`)) net.act("kick", { pid: p.id });
  });
}
function musicFor() {
  var _a2, _b2;
  const s = S;
  if (!s) return;
  if (s.phase === "party" || s.phase === "partyOver") return playLoop(partyMusic(s));
  if (s.phase === "quiz") return playLoop("ambient");
  if (s.phase === "quizOver") return playLoop("lobby");
  if (s.phase === "bingo") return playLoop(((_a2 = s.bingo) == null ? void 0 : _a2.num) ? "ambient" : null);
  if (s.phase === "bingoOver") return playLoop("lobby");
  if (s.phase === "lobby") return playLoop("lobby");
  if (s.phase === "intro" || s.paused) return playLoop("ambient");
  if (s.phase === "over") return playLoop(null);
  const st = (_b2 = s.turn) == null ? void 0 : _b2.step;
  const tense = st === "refute" || st === "accuse" || st === "mini" && s.turn.mini && !s.turn.mini.done;
  playLoop(tense ? "intrigue" : "ambient");
}
let qrDone = false;
let overShown = null, introShown = null;
function renderLobby() {
  var _a2, _b2, _c2;
  const s = S;
  overShown = null;
  introShown = null;
  stageKey = "";
  seenBanners = new Set((s.banners || []).map((b) => b.id));
  (_a2 = $(".envelope")) == null ? void 0 : _a2.classList.remove("go");
  if (!qrDone) {
    const url = `${location.origin}/p/${code}`;
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    $("#qr").innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    $("#qrUrl").textContent = url.replace(/^https?:\/\//, "");
    $("#qrCode").textContent = code;
    qrDone = true;
  }
  $("#modes").innerHTML = [["dj", "🎧", "DJ / Fiesta"], ["misteri", "🕵️", "Misterio en Úbeda"], ["videos", "🎬", "Bingo de videoclips"], ["pelis", "🍿", "Bingo de películas"], ["numeros", "🔢", "Bingo de números"], ["trivial", "❓", "Trivial familiar"], ...Object.entries(PARTY_INFO).filter(([id]) => id !== "dj").map(([id, x]) => [id, x.emoji, x.name])].map(([id, e, t]) => `<button class="mode ${(s.mode || "misteri") === id ? "on" : ""}" data-mode="${id}"><span>${e}</span>${t}</button>`).join("");
  $$("#modes [data-mode]").forEach((b) => b.onclick = () => {
    let seen;
    try {
      seen = JSON.parse(localStorage[b.dataset.mode === "pelis" ? "pelisSeen" : "vidSeen"] || "[]");
    } catch {
    }
    net.act("setMode", { mode: b.dataset.mode, ...["videos", "pelis"].includes(b.dataset.mode) && (seen == null ? void 0 : seen.length) ? { seen } : {} });
  });
  const party = PARTY_INFO[s.mode];
  const mode = s.mode || "misteri", tmode = s.teamMode || "solo";
  const PAIR_DESC = { misteri: "Cada pareja es un solo detective: mismas cartas, mismo turno, y cualquiera de los dos móviles puede jugar.", trivial: "Cada pareja responde junta y comparte los puntos." };
  const pdesc = PAIR_DESC[mode] || (["videos", "pelis", "numeros", "bingo"].includes(mode) ? "Cada pareja comparte un cartón: cualquiera de los dos lo puede marcar." : "");
  if (!(s.pairs || []).flat().includes(pairSel)) pairSel = null;
  const pairsHTML = tmode === "parelles" && s.players.length ? `<div class="pairs">${(s.pairs || []).map((g, k) => `<span class="pair ${g.length < 2 ? "lone" : ""}"><em>${k + 1}</em>${g.map((id) => P(id)).filter(Boolean).map((p) => `<button class="pp ${pairSel === p.id ? "sel" : ""}" data-pp="${p.id}" title="Toca a dos personas para cambiarlas de pareja">${avatar(p, photos)}<b>${esc(p.name)}</b></button>`).join("")}${g.length < 2 ? "<small>sin pareja: irá en un trío</small>" : ""}</span>`).join("")}
    <button class="tm sm" id="pShuffle" title="Hacer otras parejas al azar">🔀 Mezclar</button></div>` : "";
  $("#teams").classList.remove("hidden");
  $("#teams").innerHTML = `<span>¿Cómo jugáis?</span>${[["solo", "🙋 Individual"], ["parelles", "👫 Por parejas"]].map(([v, t]) => `<button class="tm ${tmode === v ? "on" : ""}" data-tm="${v}">${t}</button>`).join("")}<small>${esc(tmode === "parelles" ? (party ? party.desc : pdesc) + (s.players.length > 1 ? " Toca a dos personas para cambiarlas de pareja." : "") : party ? party.desc : "Cada uno juega por su cuenta.")}</small>${pairsHTML}`;
  $$("#teams [data-tm]").forEach((b) => b.onclick = () => net.act("setTeams", { v: b.dataset.tm }));
  (_b2 = $("#pShuffle")) == null ? void 0 : _b2.addEventListener("click", () => {
    pairSel = null;
    net.act("shufflePairs");
  });
  $$("#teams [data-pp]").forEach((b) => b.onclick = () => {
    const id = b.dataset.pp;
    if (!pairSel || pairSel === id) {
      pairSel = pairSel === id ? null : id;
      return renderLobby();
    }
    const a = pairSel;
    pairSel = null;
    net.act("swapPair", { p1: a, p2: id });
  });
  if ((party == null ? void 0 : party.teams) === "groups") groupsLobby(s);
  $("#cases").classList.toggle("hidden", ["bingo", "videos", "pelis", "numeros", "trivial"].includes(s.mode) || !!PARTY_INFO[s.mode]);
  $("#bStart").textContent = s.mode === "bingo" ? "🎵 Empezar el bingo" : s.mode === "numeros" ? "🔢 Empezar el bingo" : s.mode === "videos" ? "🎬 Empezar el bingo" : s.mode === "pelis" ? "🍿 Empezar el bingo" : s.mode === "trivial" ? "❓ Empezar el trivial" : PARTY_INFO[s.mode] ? `${PARTY_INFO[s.mode].emoji} Empezar: ${PARTY_INFO[s.mode].name}` : "Empezar la investigación";
  const len = s.length || "rapida";
  $("#cases").innerHTML = `<div class="lens">${Object.entries(LENGTHS).map(([id, L]) => `<button class="case len ${len === id ? "on" : ""}" data-len="${id}"><span class="e">${L.emoji}</span><span><b>${esc(L.label)}</b><small>${esc(L.desc)}</small></span></button>`).join("")}</div>` + [{ id: "random", emoji: "🎲", title: "Al azar" }, ...CASES].map((c) => `<button class="case ${s.caseChoice === c.id ? "on" : ""}" data-case="${c.id}"><span class="e">${c.emoji}</span>${esc(c.title)}</button>`).join("");
  $$("#cases [data-case]").forEach((b) => b.onclick = () => net.act("setCase", { c: b.dataset.case }));
  $$("#cases [data-len]").forEach((b) => b.onclick = () => net.act("setLength", { v: b.dataset.len }));
  $("#slots").innerHTML = SUSPECTS.filter((c) => PLAYABLE.includes(c.id)).map((c) => {
    const p = s.players.find((x) => x.char === c.id);
    const allowed = s.allowed.includes(c.id);
    const st = p ? p.connected ? "¡Listo para jugar!" : "Desconectado" : allowed ? "Esperando…" : "No juega";
    return `<div class="slot ${p ? "in" : ""} ${!allowed ? "disabled" : ""}" data-toggle="${c.id}" style="--c:${c.color}">
      ${avatar(p || c.id, photos)}<div><div class="nm">${esc(c.short)}</div><div class="sst ${p && !p.connected ? "off" : ""}">${st}</div></div>${p ? `<button class="gx" data-kick="${p.id}" title="Quitar a ${esc(c.short)}">✕</button>` : ""}</div>`;
  }).join("");
  const guests = s.players.filter((p) => p.guest);
  $("#slots").classList.toggle("many", guests.length > 1 || s.players.length > 9);
  $("#slots").insertAdjacentHTML("beforeend", guests.map((p) => `<div class="slot in guest" style="--c:${colorOf(p)}">${avatar(p, photos)}<div><div class="nm">${esc(p.name)}</div><div class="sst ${!p.connected ? "off" : ""}">${p.connected ? "Invitado · ¡listo!" : "Desconectado"}</div></div><button class="gx" data-kick="${p.id}" title="Quitar">✕</button></div>`).join(""));
  $$("#slots [data-toggle]").forEach((b) => b.onclick = () => net.act("toggleChar", { char: b.dataset.toggle }));
  $$("#slots [data-kick]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    net.act("leave", { pid: b.dataset.kick });
  });
  $("#lobbyGuest").textContent = "";
  $(".lobby").classList.toggle("crowd", s.players.length > 10 || tmode === "parelles" && s.players.length > 5);
  $(".lobby").classList.toggle("crowd2", s.players.length > 14 && tmode === "parelles");
  const n = s.players.length, duo = tmode === "parelles";
  const minP = mode === "misteri" ? duo ? 4 : 2 : PARTY_INFO[s.mode] ? PARTY_INFO[s.mode].min === 1 ? 1 : PARTY_INFO[s.mode].min * (duo ? 2 : 1) : 1;
  const maxT = (_c2 = PARTY_INFO[s.mode]) == null ? void 0 : _c2.max, nT = duo ? Math.max(1, Math.floor(n / 2)) : n;
  $("#bStart").disabled = n < minP;
  const ready = duo && n > 1 ? `${n} jugadores · ${Math.max(1, Math.floor(n / 2))} equipo${Math.floor(n / 2) === 1 ? "" : "s"} listos` : `${n} jugador${n === 1 ? "" : "es"} listo${n === 1 ? "" : "s"}`;
  $("#lobbyHint").textContent = n < minP ? minP === 1 ? "Hace falta al menos 1 jugador" : `Hacen falta al menos ${minP} jugadores${duo ? " (por parejas)" : ""}` : maxT && nT > maxT ? `⚠️ Como mucho ${maxT} ${duo ? "parejas" : "jugadores"} en este juego${duo ? "" : ": ¡probad por parejas!"}` : mode === "misteri" && !duo && n >= 7 ? `${ready} · 💡 Sois muchos: por parejas irá más rápido` : ready;
  if (mode === "dj") $("#lobbyHint").textContent = "🎧 Puede sonar solo con la tele: los móviles pueden entrar cuando quieran a pedir canciones";
  if ((party == null ? void 0 : party.teams) === "groups" && n >= 1) {
    const ng = (s.groups || []).filter((g) => g.length).length || 1;
    $("#lobbyHint").textContent = `${n} jugador${n === 1 ? "" : "es"} · ${ng} equipo${ng === 1 ? "" : "s"}`;
  }
  fitLobby();
}
let grpSel = null;
function groupsLobby(s) {
  var _a2;
  const g = s.groups || [], gn = s.groupN || "auto";
  if (!g.flat().includes(grpSel)) grpSel = null;
  const col = ["#1c7ed6", "#2f9e44", "#e8590c"];
  $("#teams").innerHTML = `<div class="cqg"><span>¿Cuántos equipos?</span>${[["auto", "🪄 Auto"], ["1", "🤝 1 (todos juntos)"], ["2", "2"], ["3", "3"]].map(([v, t]) => `<button class="tm ${String(gn) === v ? "on" : ""}" data-gn="${v}" ${v !== "auto" && Number(v) > Math.max(1, s.players.length) ? "disabled" : ""}>${t}</button>`).join("")}<button class="tm sm" id="gShuffle" title="Hacer otros equipos al azar">🔀 Mezclar</button>
    <div class="cqg-row">${g.map((x, k) => `<span class="cqg-t" style="--gc:${col[k % 3]}"><em>${k + 1}</em>${x.map((id) => P(id)).filter(Boolean).map((p) => `<button class="pp ${grpSel === p.id ? "sel" : ""}" data-gp="${p.id}" title="Toca a dos personas para cambiarlas de equipo">${avatar(p, photos)}<b>${esc(p.name)}</b></button>`).join("") || "<small>vacío</small>"}</span>`).join("")}</div>
    <small>${esc(PARTY_INFO.conquista.desc)} Toca a dos personas para cambiarlas de equipo.</small></div>`;
  $$("#teams [data-gn]").forEach((b) => b.onclick = () => net.act("setGroups", { v: b.dataset.gn }));
  (_a2 = $("#gShuffle")) == null ? void 0 : _a2.addEventListener("click", () => {
    grpSel = null;
    net.act("shuffleGroups");
  });
  $$("#teams [data-gp]").forEach((b) => b.onclick = () => {
    const id = b.dataset.gp;
    if (!grpSel || grpSel === id) {
      grpSel = grpSel === id ? null : id;
      return renderLobby();
    }
    const a = grpSel;
    grpSel = null;
    net.act("swapGroup", { p1: a, p2: id });
  });
}
function fitLobby() {
  const L = $(".lobby"), left = $(".lobby-left");
  if (!L || $("#s-lobby").classList.contains("hidden")) return;
  L.classList.remove("fit1", "fit2", "fit3");
  for (const k of ["fit1", "fit2", "fit3"]) {
    if (left.scrollHeight <= left.clientHeight + 2) break;
    L.classList.add(k);
  }
}
window.addEventListener("resize", () => {
  if ((S == null ? void 0 : S.phase) === "lobby") fitLobby();
});
(_c = (_b = document.fonts) == null ? void 0 : _b.ready) == null ? void 0 : _c.then(() => {
  if ((S == null ? void 0 : S.phase) === "lobby") fitLobby();
});
function keepSeen(k, srv) {
  try {
    const old = JSON.parse(localStorage[k] || "[]"), inSrv = new Set(srv);
    const m = [...old.filter((id) => !inSrv.has(id)), ...srv].slice(-600);
    const j = JSON.stringify(m);
    if (localStorage[k] !== j) localStorage[k] = j;
  } catch {
  }
}
$("#bStart").onclick = () => {
  audio();
  SFX.magic();
  let seen = [];
  try {
    seen = JSON.parse(localStorage.quizSeen || "[]");
  } catch {
  }
  let pel = [];
  try {
    pel = JSON.parse(localStorage.pelisSeen || "[]");
  } catch {
  }
  let vid = [];
  try {
    vid = JSON.parse(localStorage.vidSeen || "[]");
  } catch {
  }
  net.act("start", (S == null ? void 0 : S.mode) === "trivial" ? { seen } : (S == null ? void 0 : S.mode) === "pelis" ? { seen: pel } : (S == null ? void 0 : S.mode) === "videos" ? { seen: vid } : {});
};
let howtoTimers = [];
function renderIntro() {
  if (introShown === S.games) return;
  introShown = S.games;
  showExplain(storyIntro);
}
function showExplain(then) {
  runExplain({ box: $("#howto"), then, tutorial: () => showHowto(then), isActive: () => S.phase === "intro", SFX, confetti: () => confetti(), caseTitle: `Caso ${S.games}: ${CASE().title}`, pairs: S.players.some((p) => p.partnerOf), quick: S.length !== "completa" });
}
function showHowto(then) {
  runTutorial({ box: $("#howto"), then, isActive: () => S.phase === "intro", SFX, confetti: () => confetti(), onDone: () => {
    sessionStorage["howto_" + code] = "1";
  } });
}
function storyIntro() {
  const c = CASE();
  $("#caseKicker").textContent = `Caso ${S.games}: ${c.title}`;
  $("#caseEmoji").textContent = c.emoji;
  const lines = [
    ...c.intro,
    "Alguien de la familia " + c.crime + ". Vosotros sois los detectives.",
    '<span class="big">¿Quién ha sido? ¿Dónde? ¿Con qué?</span>',
    "La solución está dentro de este sobre secreto. Mirad vuestras cartas en el móvil: <b>lo que tenéis vosotros no puede ser la solución.</b>"
  ];
  $("#introText").innerHTML = lines.map((t) => `<p>${t}</p>`).join("");
  $(".envelope").classList.remove("go");
  const ps = $$("#introText p");
  ps.forEach((p, i) => setTimeout(() => {
    p.classList.add("on");
    SFX.blip();
  }, 500 + i * 2300));
  setTimeout(() => {
    $(".envelope").classList.add("go");
    SFX.magic();
  }, 500 + 4 * 2300);
  say(c.speech, N.caseEnd);
}
$("#bIntro").onclick = () => {
  audio();
  stopVoice();
  net.act("introDone");
};
const SQ_SHORT = { interrogatorio: "Interrogar", pregunta: "Votación", sospecha: "Sospecha libre", coco: "Olfato de Coco", atajo: "Atajo secreto" };
const MINI_SQ = ["pregunta", "trivia", "reflejos", "numero"];
const SQ_ORDER = ["lupa", "interrogatorio", "telefono", "mayordomo", "coco", "sospecha", "atajo", "suerte", "trampa", "pregunta", "trivia", "reflejos", "numero", "pista"];
let boardSig = "";
function buildBoard() {
  var _a2;
  const D = S.dims || { cols: 13, rows: 11 }, PS = S.passages || {};
  const sig = D.cols + "x" + D.rows + ":" + S.board.map((b2) => b2.room || b2.type).join(",");
  if (sig === boardSig) return;
  boardSig = sig;
  const b = $("#board");
  b.style.gridTemplateColumns = `repeat(${D.cols}, minmax(0, 1fr))`;
  b.style.gridTemplateRows = `repeat(${D.rows}, minmax(0, 1fr))`;
  b.classList.toggle("b-rapida", D.cols < 13);
  $("#stageWrap").style.gridArea = `2 / 2 / ${D.rows} / ${D.cols}`;
  $$(".sp", b).forEach((e) => e.remove());
  const frag = document.createDocumentFragment();
  for (const sp of S.board) {
    const { r, c } = spaceCoord(sp.i, D.cols, D.rows);
    const el = document.createElement("div");
    el.className = "sp " + (sp.type === "room" ? "room" + (PS[sp.i] !== void 0 ? " haspass" : "") : "t-" + sp.type) + (MINI_SQ.includes(sp.type) ? " mg" : "");
    el.dataset.i = sp.i;
    el.style.gridRow = r + 1;
    el.style.gridColumn = c + 1;
    if (sp.type === "room") {
      const R2 = CARD[sp.room];
      const pass = PS[sp.i] !== void 0 ? (_a2 = S.board[PS[sp.i]]) == null ? void 0 : _a2.room : null;
      el.innerHTML = `<div class="rbg">${roomImg(R2.id)}</div><div class="l${R2.short.length > 9 ? " lw" : ""}"><span class="re">${R2.emoji}</span> ${esc(R2.short)}</div><div class="guests"></div>${pass ? `<span class="pass2" title="Pasadizo secreto: desde aquí se va directo a ${esc(CARD[pass].name)}">🗝️ ➜ ${esc(CARD[pass].short)}</span>` : ""}`;
    } else {
      const I = SPACE_INFO[sp.type] || SPACE_INFO.suerte;
      const lab = SQ_SHORT[sp.type] || I.label;
      el.innerHTML = `${MINI_SQ.includes(sp.type) ? '<span class="mgt">JUEGO</span>' : ""}<div class="e">${I.emoji}</div><div class="l${Math.max(...lab.split(" ").map((w) => w.length)) >= 9 ? " lw" : ""}">${esc(lab)}</div>`;
    }
    frag.appendChild(el);
  }
  b.appendChild(frag);
  Object.keys(shownPos).forEach((k) => delete shownPos[k]);
  cellCache = {};
  b._opt = b._here = void 0;
}
window.addEventListener("resize", () => {
  cellCache = {};
  remPx = 0;
  if ((S == null ? void 0 : S.phase) === "turn") placePawns();
});
const shownPos = {};
const walking = {};
let lastMoveId = null;
let cellCache = {}, remPx = 0;
function cellCenter(i) {
  if (cellCache[i]) return cellCache[i];
  const el = $(`.sp[data-i="${i}"]`);
  const wrap = $(".board-wrap").getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (!r.width) return { x: 0, y: 0, w: 0, h: 0 };
  return cellCache[i] = { x: r.left - wrap.left + r.width / 2, y: r.top - wrap.top + r.height / 2, w: r.width, h: r.height };
}
let pawnsStale = false;
function placePawns() {
  var _a2, _b2;
  const s = S;
  if ($("#s-game").classList.contains("under-scene")) {
    pawnsStale = true;
    return;
  }
  if (!remPx) remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const layer = $("#pawns");
  const groups = {};
  const D = seats(s);
  D.forEach((p) => {
    var _a3;
    const pos = (_a3 = shownPos[p.id]) != null ? _a3 : p.pos;
    (groups[pos] = groups[pos] || []).push(p.id);
  });
  const centers = {};
  for (const pos of Object.keys(groups)) centers[pos] = cellCenter(+pos);
  for (const p of D) {
    let el = layer.querySelector(`[data-p="${p.id}"]`);
    if (!el) {
      el = document.createElement("div");
      el.className = "pawn";
      el.dataset.p = p.id;
      layer.appendChild(el);
    }
    const html = avatar(p, photos);
    if (el._h !== html) {
      el.innerHTML = html;
      el._h = html;
    }
    const pos = (_a2 = shownPos[p.id]) != null ? _a2 : p.pos;
    const g = groups[pos], k = g.indexOf(p.id), n = g.length;
    const c = centers[pos];
    let dx = 0, dy = 0;
    const m = Math.min(c.w, c.h, remPx * 7), size = m * (n === 1 ? 0.6 : n === 2 ? 0.48 : n <= 4 ? 0.4 : 0.3);
    const ps = Math.round(size) + "px";
    if (el._ps !== ps) {
      el.style.setProperty("--ps", ps);
      el._ps = ps;
    }
    if (n > 1) {
      const cols = Math.min(n, n <= 4 ? 2 : 3), rows = Math.ceil(n / cols);
      const col = k % cols, row = Math.floor(k / cols);
      dx = (col - (cols - 1) / 2) * size * 1.04;
      dy = (row - (rows - 1) / 2) * size * 0.92;
    }
    const isRoom = S.board[pos].type === "room";
    const x = c.x + dx, y = c.y + dy + (isRoom ? c.h * (n > 4 ? 0.06 : 0.08) : -c.h * (n > 2 ? 0.08 : 0.15));
    const tf = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    if (el._tf !== tf) {
      el.style.transform = tf;
      el._tf = tf;
    }
    el.classList.toggle("cur", ((_b2 = s.turn) == null ? void 0 : _b2.pid) === p.id);
    el.classList.toggle("out", !!p.out);
  }
  $$(".pawn", layer).forEach((el) => {
    if (!D.find((p) => p.id === el.dataset.p)) el.remove();
  });
}
function animateMoves() {
  const lm = S.lastMove;
  for (const p of seats(S)) {
    if (walking[p.id]) continue;
    const from = shownPos[p.id];
    if (from === void 0 || from === p.pos) {
      shownPos[p.id] = p.pos;
      continue;
    }
    if (lm && lm.id !== lastMoveId && lm.pid === p.id && lm.steps && !lm.jump) {
      const dir = Math.sign(lm.steps);
      let cur = from, left = Math.abs(lm.steps);
      walking[p.id] = true;
      const stepFn = () => {
        var _a2;
        cur = (cur + dir + S.board.length) % S.board.length;
        left--;
        shownPos[p.id] = cur;
        SFX.blip();
        const el = $(`.pawn[data-p="${p.id}"]`);
        if (el) {
          const odd = el.classList.contains("hop");
          el.classList.toggle("hop", !odd);
          el.classList.toggle("hop2", odd);
        }
        placePawns();
        const target = (_a2 = S.players.find((x) => x.id === p.id)) == null ? void 0 : _a2.pos;
        if (left > 0 && cur !== target) setTimeout(stepFn, 260);
        else {
          shownPos[p.id] = target;
          walking[p.id] = false;
          placePawns();
        }
      };
      setTimeout(stepFn, 200);
    } else {
      shownPos[p.id] = p.pos;
      SFX.whoosh();
    }
  }
  if (lm) lastMoveId = lm.id;
}
function renderGame(prev, force) {
  var _a2, _b2, _c2;
  const s = S;
  buildBoard();
  $("#codeChip").textContent = code;
  $("#caseTitle").textContent = `${CASE().emoji} ${CASE().title}`;
  const optSig = ((_a2 = s.turn) == null ? void 0 : _a2.step) === "choose" ? s.turn.id + ":" + s.turn.options.map((o) => o.to).join(",") : "";
  const board = $("#board");
  if (board._opt !== optSig) {
    board._opt = optSig;
    $$(".sp.opt", board).forEach((e) => {
      e.classList.remove("opt", "optroom");
      delete e.dataset.dir;
    });
    board.classList.toggle("choosing", !!optSig);
    if (optSig) s.turn.options.forEach((o) => {
      const e = $(`.sp[data-i="${o.to}"]`);
      if (!e) return;
      e.classList.add("opt");
      e.classList.toggle("optroom", !!o.room);
      e.dataset.dir = `${o.dir === "cw" ? "➡️" : "⬅️"} ${o.steps}`;
    });
  }
  const cur = P((_b2 = s.turn) == null ? void 0 : _b2.pid), herePos = cur ? String(cur.pos) : "";
  if (board._here !== herePos) {
    board._here = herePos;
    $$(".sp.here", board).forEach((e) => e.classList.remove("here"));
    if (herePos) (_c2 = $(`.sp[data-i="${herePos}"]`)) == null ? void 0 : _c2.classList.add("here");
  }
  $$(".sp.room").forEach((e) => {
    const room = s.board[e.dataset.i].room;
    const g = Object.entries(s.npcPos || {}).filter(([, r]) => r === room).map(([id]) => avatar(id, photos)).join("");
    const its = Object.entries(s.npcItems || {}).filter(([, r]) => r === room).map(([id]) => `<span class="it">${CARD[id].emoji}</span>`).join("");
    const box = e.querySelector(".guests");
    if (box._h !== g + its) {
      box.innerHTML = g + its;
      box._h = g + its;
    }
  });
  animateMoves();
  requestAnimationFrame(() => placePawns());
  renderPlayers();
  renderMap();
  renderButler();
  renderLog();
  renderStage(prev, force);
  handleBanners();
  turnEffects(prev);
}
function renderPlayers() {
  const s = S, D = seats(s);
  const h = D.map((p) => {
    var _a2, _b2;
    return `
    <div class="pl ${((_a2 = s.turn) == null ? void 0 : _a2.pid) === p.id ? "cur" : ""} ${p.out ? "out" : ""}" style="--c:${colorOf(p)}">
      ${avatar(p, photos)}${(p.mates ? p.seatOn : p.connected) ? "" : '<span class="offl" title="Desconectado">📵</span>'}
      <div class="info"><div class="nm">${esc(p.name)} ${((_b2 = s.turn) == null ? void 0 : _b2.pid) === p.id ? "🎲" : ""}</div>
      <div class="meta"><span>🔍 ${p.pistas} pista${p.pistas === 1 ? "" : "s"}</span><span>🃏 ${p.handCount}</span></div></div>
      ${p.out ? '<span class="tag">Eliminado</span>' : p.skip ? '<span class="tag y">Pierde turno</span>' : ""}
    </div>`;
  }).join("");
  const el = $("#plist");
  el.classList.toggle("many", D.length > 5);
  el.classList.toggle("lots", D.length > 6);
  el.classList.toggle("tons", D.length > 10);
  if (el._h !== h) {
    el.innerHTML = h;
    el._h = h;
  }
}
let mapKey = "";
function renderMap() {
  var _a2, _b2, _c2, _d, _e;
  const cur0 = P((_a2 = S.turn) == null ? void 0 : _a2.pid), G0 = (_b2 = S.inGame) == null ? void 0 : _b2.rooms;
  const key = seats(S).map((p) => {
    var _a3;
    return p.id + ":" + ((_a3 = shownPos[p.id]) != null ? _a3 : p.pos) + ":" + (p.out ? 1 : 0) + ":" + (p.char || "") + ":" + p.name + ":" + (p.color || "") + ":" + (p.mates || []).map((m) => m.id + (m.char || "")).join("+");
  }).join(",") + "|" + (cur0 ? cur0.pos : "") + "|" + (G0 || []).join(",") + "|" + photoVer;
  if (key === mapKey) return;
  mapKey = key;
  const marks = {};
  for (const p of seats(S)) {
    const sp = S.board[(_c2 = shownPos[p.id]) != null ? _c2 : p.pos];
    const k = sp.type === "room" ? sp.room : "passadis";
    (marks[k] = marks[k] || []).push(avatar(p, photos));
  }
  const cur = P((_d = S.turn) == null ? void 0 : _d.pid);
  const hl = cur && S.board[cur.pos].type === "room" ? [S.board[cur.pos].room] : [];
  const G = (_e = S.inGame) == null ? void 0 : _e.rooms;
  const h = planSVG({ highlight: hl, marks, labels: true, off: G ? Object.keys(CARD).filter((id) => CARD[id].kind === "room" && !G.includes(id)) : [] });
  const el = $("#minimap");
  if (el._h !== h) {
    el.innerHTML = h;
    el._h = h;
  }
}
function renderButler() {
  let el = $("#butlerbox");
  if (!el) {
    el = document.createElement("div");
    el.id = "butlerbox";
    el.className = "butlerbox";
    $("#minimap").after(el);
  }
  const pc = S.publicCards || [];
  const last = pc.length ? pc[pc.length - 1].n : -1;
  const h = `<div class="bt">🎩 Descartado por el mayordomo</div>${pc.length ? `<div class="bc">${pc.map((x) => `<span class="${x.n === last ? "new" : ""}">${CARD[x.card].emoji} ${esc(CARD[x.card].short)}</span>`).join("")}</div>` : '<div class="bn">Cada pocos turnos, el mayordomo da una pista a todos</div>'}`;
  if (el._h !== h) {
    el.innerHTML = h;
    el._h = h;
  }
}
function renderLog() {
  const h = S.log.slice(-16).reverse().map((l) => `<div class="k-${l.kind}">${esc(l.text)}</div>`).join("");
  const el = $("#log");
  if (el._h !== h) {
    el.innerHTML = h;
    el._h = h;
  }
}
let stageKey = "";
function setStageBg(room) {
  const bg = $("#stageBg");
  const key = room || "none";
  if (bg._k === key) return;
  bg._k = key;
  if (room) {
    bg.style.background = "";
    bg.innerHTML = `<div class="room-ill">${roomImg(room)}</div><div class="room-name">${CARD[room].emoji} ${esc(CARD[room].name)}</div>`;
  } else {
    bg.style.background = "";
    bg.innerHTML = "";
  }
}
const toRoomA = (a) => String(a || "").replace(/^en el /, "al ").replace(/^en /, "a ");
function legendHTML() {
  const types = [...new Set(S.board.filter((b) => b.type !== "room").map((b) => b.type))].sort((a, b) => SQ_ORDER.indexOf(a) - SQ_ORDER.indexOf(b));
  return `<div class="legend"><div class="lg-t">Casillas del tablero</div><div class="lg-g">${types.map((t) => {
    const I = SPACE_INFO[t] || SPACE_INFO.suerte;
    return `<div class="lg t-${t}"><span class="le">${I.emoji}</span><span><b>${esc(SQ_SHORT[t] || I.label)}</b><small>${esc(I.desc)}</small></span></div>`;
  }).join("")}<div class="lg room"><span class="le">🚪</span><span><b>Habitación</b><small>Entra y haz una sospecha</small></span></div>${Object.keys(S.passages || {}).length ? '<div class="lg room"><span class="le">🗝️</span><span><b>Pasadizo secreto</b><small>De esa habitación a otra, sin dado</small></span></div>' : ""}</div></div>`;
}
function renderStage(prev, force) {
  var _a2, _b2, _c2, _d, _e, _f, _g, _h, _i, _j;
  const s = S, T = s.turn;
  if (!T) return;
  const M = T.mini;
  const key = [T.id, T.step, (_a2 = T.roll) == null ? void 0 : _a2.id, M == null ? void 0 : M.id, M == null ? void 0 : M.done, M == null ? void 0 : M.go, ((M == null ? void 0 : M.answered) || []).length, (_b2 = T.refute) == null ? void 0 : _b2.id, (_c2 = T.refute) == null ? void 0 : _c2.done, (_d = T.ask) == null ? void 0 : _d.id, (_e = T.ask) == null ? void 0 : _e.done, (_f = T.suerte) == null ? void 0 : _f.uid, T.pistaN, force ? Math.random() : ""].join("|");
  if (key === stageKey) return;
  stageKey = key;
  const me = P(T.pid);
  const room = s.board[me.pos].type === "room" ? CARD[s.board[me.pos].room] : null;
  setStageBg(T.step === "mini" ? null : room == null ? void 0 : room.id);
  const who = (txt) => `<div class="who">${avatar(me, photos)}<div style="text-align:left"><h2>${esc(me.name)}</h2>${txt ? `<div class="sub">${txt}</div>` : ""}</div></div>`;
  const sq2 = (type, txt) => {
    const I = SPACE_INFO[type] || SPACE_INFO.suerte;
    return `<div class="t-${type}" style="display:flex;flex-direction:column;align-items:center"><div class="sqbig">${I.emoji}</div><div class="sqlab">${esc(I.label)}</div></div>${who("")}<div class="sub">${txt}</div>`;
  };
  const tlim = (end, txt) => end ? `<div class="tlim">${txt} <b class="timer-in" data-end="${end}"></b> s</div>` : "";
  let h = "";
  switch (T.step) {
    case "start": {
      const pt = (_g = s.passages) == null ? void 0 : _g[me.pos], passTo = room && pt !== void 0 && ((_h = s.board[pt]) == null ? void 0 : _h.type) === "room" ? CARD[s.board[pt].room] : null;
      h = `<div class="turnin"><div class="kick">Turno ${T.n}</div>${who(`🔍 ${me.pistas} pista${me.pistas === 1 ? "" : "s"}`)}
        <div class="sub">${me.summoned && room ? `Le han traído ${esc(room.a)} ${room.emoji}: puede hacer una sospecha sin tirar el dado.` : "🎲 Tira el dado desde el móvil"}</div>
        ${passTo ? `<div class="passhint">🗝️ Desde aquí hay un <b>pasadizo secreto</b> ${esc(toRoomA(passTo.a))} ${passTo.emoji}</div>` : ""}</div>${legendHTML()}`;
      break;
    }
    case "choose": {
      const v = T.roll.v;
      const o = T.options.map((op) => {
        const sp = s.board[op.to], L = spaceLabel(s.board, op.to);
        const t = sp.type === "room" ? "room" : sp.type, I = SPACE_INFO[sp.type];
        return `<div class="ocard ${sp.type === "room" ? "room" : "t-" + t}"><span class="od">${op.dir === "cw" ? "➡️" : "⬅️"} ${op.steps}</span><span class="oe">${L.emoji}</span><b>${esc(sp.type === "room" ? CARD[sp.room].short : SQ_SHORT[t] || I.label)}</b><small>${esc(sp.type === "room" ? "🚪 Entra y sospecha" : I.desc)}</small></div>`;
      }).join("");
      h = `<div class="chooserow">${who("")}<div class="dice rolling" id="dice">${dicePips(1 + Math.floor(Math.random() * 6))}</div></div><div class="sub" id="diceTxt">&nbsp;</div><div class="ocards">${o}</div>`;
      setTimeout(() => {
        const d = $("#dice");
        if (d) {
          d.classList.remove("rolling");
          d.classList.add("land");
          d.innerHTML = dicePips(v);
          $("#diceTxt").textContent = `¡Ha sacado un ${v}! ¿Hacia dónde irá?`;
          SFX.ding();
        }
      }, 1100);
      SFX.dice();
      break;
    }
    case "suggest":
      h = T.free ? sq2("sospecha", "Puede sospechar de <b>cualquier habitación</b> sin moverse… 💭") : `${who(room ? `está ${esc(room.a)} ${room.emoji}` : "")}<div class="sub">Pensando su sospecha… 🤔</div><div class="muted" style="margin-top:1rem">¿Quién ha sido y con qué?</div>`;
      break;
    case "lupa":
      h = sq2("lupa", "Elige a quién espiar y qué tipo de carta quiere ver… 🔍");
      break;
    case "interrogate":
      h = sq2("interrogatorio", "Elige a quién interrogar… 🕯️");
      break;
    case "telefono":
      h = sq2("telefono", "Llama al mayordomo para preguntarle, en secreto, si una carta está en el sobre… ☎️");
      break;
    case "ask": {
      const A = T.ask;
      h = `<div class="t-interrogatorio" style="display:flex;flex-direction:column;align-items:center"><div class="sqbig">🕯️</div><div class="sqlab">Interrogatorio</div></div>
        <div class="row-c" style="display:flex;gap:2rem;align-items:center;margin:1rem 0">${avatar(P(A.by), photos)}<span style="font-size:3rem">➜</span>${avatar(P(A.who), photos)}</div>
        <div class="sub"><b>${nm(A.who)}</b> elige qué carta le enseña a <b>${nm(A.by)}</b>… 🤫</div>${tlim(A.endsAt, "Si no elige, se enseña una al azar en")}`;
      break;
    }
    case "refute": {
      const R2 = T.refute;
      h = `<div class="kick">Sospecha de ${nm(R2.by)}</div><div class="cards">${[R2.sug.suspect, R2.sug.room, R2.sug.item].map((c) => cardHTML(c, { players: s.players, photos })).join("")}</div>
        <div class="sub">Esperando a que <b>${nm(R2.who)}</b> elija qué carta enseña… 🤫</div>
        ${R2.passed.length ? `<div class="chips">${R2.passed.map((id) => {
        var _a3, _b3;
        return `<span class="chip no">${avatar(P(id), photos)} ${nm(id)}: ${((_b3 = (_a3 = P(id)) == null ? void 0 : _a3.mates) == null ? void 0 : _b3.length) ? "no tienen" : "no tiene"} ninguna</span>`;
      }).join("")}</div>` : ""}`;
      break;
    }
    case "mini":
      h = miniStage(M);
      break;
    case "pickRoom":
      h = sq2(T.space === "atajo" ? "atajo" : "suerte", "Está eligiendo a qué habitación ir… 🗝️");
      break;
    case "pickPlayer":
      h = `${who("")}<div class="sub">Está eligiendo con quién cambiarse de sitio… 🔀</div>`;
      break;
    case "accuse":
      h = `<div class="kick">⚖️ Momento decisivo</div>${who("")}<h2 style="color:#ff8a7e">¡Va a hacer una ACUSACIÓN!</h2><div class="sub">Si acierta, gana la partida. Si falla… queda eliminado.</div>`;
      playOnce("sting");
      say(N.accuse);
      break;
    case "end": {
      let body;
      if (M && M.done) body = miniStage(M);
      else if ((_i = T.refute) == null ? void 0 : _i.done) {
        const R2 = T.refute;
        body = `<div class="kick">Sospecha de ${nm(R2.by)}</div><div class="cards">${[R2.sug.suspect, R2.sug.room, R2.sug.item].map((c) => cardHTML(c, { players: s.players, photos })).join("")}</div>
          <div class="sub">${R2.shown ? `🤫 <b>${nm(R2.who)}</b> le ha enseñado una carta en secreto` : "😱 ¡Nadie ha podido enseñar ninguna carta!"}</div>`;
      } else if ((_j = T.ask) == null ? void 0 : _j.done) body = `<div class="t-interrogatorio" style="display:flex;flex-direction:column;align-items:center"><div class="sqbig">🕯️</div><div class="sqlab">Interrogatorio</div></div><div class="sub">🤫 <b>${nm(T.ask.who)}</b> le ha enseñado una carta en secreto a <b>${nm(T.ask.by)}</b></div>`;
      else if (T.suerte) body = `<div style="font-size:6rem">${T.suerte.emoji}</div><div class="sub" style="max-width:50rem">${esc(T.suerte.text)}</div>`;
      else if (T.space && SPACE_INFO[T.space] && T.space !== "suerte") body = sq2(T.space, esc(SPACE_INFO[T.space].long || SPACE_INFO[T.space].desc));
      else body = who("");
      h = `${body}<div class="muted" style="margin-top:1rem">${nm(T.pid)} puede usar una pista 🔍, acusar ⚖️ o terminar el turno</div>${tlim(T.endsAt, "El turno pasa solo en")}`;
      break;
    }
  }
  $("#stage").innerHTML = h;
}
function dicePips(v) {
  const map = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return Array.from({ length: 9 }, (_, i) => `<b style="visibility:${map[v].includes(i) ? "visible" : "hidden"}"></b>`).join("");
}
function miniStage(M) {
  var _a2, _b2, _c2, _d, _e;
  const s = S;
  const chips = () => `<div class="chips ${seats(s).length > 10 ? "tight" : ""}">${seats(s).map((p) => `<span class="chip ${(M.answered || []).includes(p.id) ? "done" : ""}">${avatar(p, photos)} ${(M.answered || []).includes(p.id) ? "✅" : "…"}</span>`).join("")}</div>`;
  const timer = M.endsAt && !M.done ? `<div class="timer" data-end="${M.endsAt}"></div>` : "";
  const gains = () => {
    const g = Object.entries(M.gains || {}).filter(([id]) => P(id)).sort((a, b) => b[1] - a[1]);
    return g.length ? `<div class="rewards">${g.map(([id, n]) => `<span>${avatar(P(id), photos)} ${nm(id)} <b>+${n} 🔍</b></span>`).join("")}</div>` : "";
  };
  if (M.kind === "vote") {
    if (!M.done) return `${timer}<div class="kick">🗳️ Votación familiar · todo el mundo vota en el móvil</div><div class="q-text">${esc(M.q)}</div>${chips()}`;
    const max = Math.max(1, ...Object.values(M.counts || {}));
    let vo = voteOpts(s);
    if (vo.length > 13) vo = vo.filter((c) => M.counts[c.id]);
    const bars = vo.map((c) => {
      const n = M.counts[c.id] || 0;
      return `<div class="vbar ${M.top.includes(c.id) ? "top" : ""}"><div class="n">${n || ""}</div><div class="bar" style="height:${n / max * 70}%"></div>${avatar(c.av, photos)}<div class="nm">${esc(c.name)}</div></div>`;
    }).join("");
    const tp = P(s.turn.pid);
    return `<div class="kick">🗳️ Resultado</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="vote-grid" style="grid-template-columns:repeat(${Math.max(6, vo.length)}, minmax(0, 1fr))">${bars}</div>
      <div class="sub">${((_a2 = M.agree) == null ? void 0 : _a2.length) ? "🎉 Quien ha votado como la mayoría gana 1 pista" : "Nadie ha coincidido con la mayoría"}</div>${gains()}`;
  }
  if (M.kind === "trivia") {
    const opts = M.opts.map((o, i) => `<div class="opt-b ${M.done ? i === M.correct ? "right" : "wrong" : ""}"><span class="k">${"ABCD"[i]}</span>${esc(o)}</div>`).join("");
    if (!M.done) return `${timer}<div class="kick">❓ Trivial · el más rápido gana 2 pistas · los demás que acierten, 1</div><div class="q-text">${esc(M.q)}</div><div class="opts">${opts}</div>${chips()}`;
    return `<div class="kick">❓ Trivial</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="opts">${opts}</div>
      <div class="sub">${M.winner ? `⚡ ¡${nm(M.winner)} ${((_c2 = (_b2 = P(M.winner)) == null ? void 0 : _b2.mates) == null ? void 0 : _c2.length) ? "han acertado" : "ha acertado"} antes que nadie!` : "Nadie lo ha acertado 😅"}</div>${gains()}`;
  }
  if (M.kind === "number") {
    if (!M.done) return `${timer}<div class="kick">🔢 Más cerca · el más cercano gana 2 pistas, el segundo 1</div><div class="q-text">${esc(M.q)}</div><div class="sub">Escribid un número en el móvil</div>${chips()}`;
    return `<div class="kick">🔢 Más cerca</div><div class="q-text" style="font-size:2.1rem">${esc(M.q)}</div><div class="answer-big">${M.answer.toLocaleString("es")} ${esc(M.unit)}</div>
      <div class="rank ${(M.ranking || []).length > 5 ? "many" : ""}">${(M.ranking || []).map((r) => {
      var _a3;
      return `<div>${avatar(P(r.id), photos)} ${nm(r.id)} <b>${Number(r.v).toLocaleString("es")}</b>${((_a3 = M.gains) == null ? void 0 : _a3[r.id]) ? ` <span style="color:#6fe0a5">+${M.gains[r.id]} 🔍</span>` : ""}</div>`;
    }).join("")}</div>`;
  }
  if (M.kind === "reflex") {
    if (M.done) return `<div class="kick">⚡ Reflejos</div>${M.winner ? `<div class="who">${avatar(P(M.winner), photos)}<div style="text-align:left"><h2>${nm(M.winner)}</h2><div class="sub">¡${M.time} milisegundos! ${((_e = (_d = P(M.winner)) == null ? void 0 : _d.mates) == null ? void 0 : _e.length) ? "Ganan" : "Gana"} 2 pistas 🔍🔍</div></div></div>` : "<h2>Nadie ha pulsado a tiempo</h2>"}`;
    if (!M.go) return `<div class="reflex wait"><div><div style="font-size:3rem">⚡ REFLEJOS ⚡</div><div style="font-size:2rem;font-weight:500;margin-top:1rem">Todo el mundo con el dedo preparado…<br>Cuando se ponga <b style="color:#6fe0a5">VERDE</b>, ¡pulsad el botón del móvil!<br><span style="font-size:1.4rem;color:#ffb3ab">Si pulsáis antes, quedáis fuera</span></div></div></div>`;
    return `<div class="reflex go">¡¡YA!!</div>`;
  }
  return "";
}
setInterval(() => {
  $$(".timer-in[data-end]").forEach((t) => {
    const left = String(Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1e3)));
    if (t.textContent !== left) t.textContent = left;
  });
  $$(".timer[data-end]").forEach((t) => {
    const left = Math.max(0, Math.ceil((Number(t.dataset.end) - (Date.now() + clockOffset)) / 1e3));
    if (t.textContent !== String(left)) {
      t.textContent = left;
      if (left <= 5 && left > 0) SFX.tick();
    }
    t.classList.toggle("low", left <= 5);
  });
}, 250);
function lowerThird(p, txt, sub) {
  const el = $("#lower");
  el.innerHTML = `${avatar(p, photos)}<div>${esc(txt)}${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
  el.classList.add("on");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("on"), 3200);
}
function turnEffects(prev) {
  var _a2, _b2, _c2;
  const T = S.turn, PT = prev == null ? void 0 : prev.turn;
  if (!T) return;
  if (!PT || PT.id !== T.id) {
    const p = P(T.pid);
    SFX.ding();
    if (T.n === 1 && !PT) say(N.start);
    say(sayTurn(p));
  }
  if (T.step === "mini" && T.mini) {
    const pm = PT == null ? void 0 : PT.mini;
    if (!pm || pm.id !== T.mini.id) {
      const k = T.mini.kind;
      const t = { vote: ["🗳️", "¡Votación familiar!"], trivia: ["❓", "¡Trivial!"], reflex: ["⚡", "¡Reflejos!"], number: ["🔢", "¡Más cerca!"] }[k];
      queueScene({ kind: "mini", emoji: t[0], title: t[1], id: "mini" + T.mini.id, ts: Date.now() + clockOffset });
      say(N.mini[k], k === "reflex" ? null : T.mini.q);
    }
    if (T.mini.kind === "reflex" && T.mini.go && !(pm == null ? void 0 : pm.go)) SFX.go();
  }
  if (((_a2 = T.mini) == null ? void 0 : _a2.done) && (PT == null ? void 0 : PT.mini) && !PT.mini.done) {
    SFX.fanfare();
    const M = T.mini;
    const wp = M.kind !== "vote" && M.winner && P(M.winner);
    if (M.kind === "trivia") say(N.answerWas, M.opts[M.correct]);
    if (M.kind === "vote") say(((_b2 = M.agree) == null ? void 0 : _b2.length) ? N.miniVoteWin : N.miniNone);
    else say(wp ? [sayName(wp), ((_c2 = wp.mates) == null ? void 0 : _c2.length) ? N.miniWinMates : N.miniWin] : N.miniNone);
  }
  if (T.step !== (PT == null ? void 0 : PT.step) || T.id !== (PT == null ? void 0 : PT.id)) {
    const SQS = { lupa: ["lupa", N.lupa], interrogate: ["interrogatorio", N.ask], telefono: ["telefono", N.phone] };
    let k = SQS[T.step];
    if (!k && T.step === "suggest" && T.free) k = ["sospecha", N.free];
    if (!k && T.step === "pickRoom" && T.space === "atajo") k = ["atajo", N.key];
    if (k) {
      queueScene({ kind: "square", type: k[0], pid: T.pid, id: "sq" + T.id + T.step, ts: Date.now() + clockOffset });
      say(k[1]);
    }
  }
  stepHints(T, PT);
}
function stepHints(T, PT) {
  var _a2, _b2, _c2, _d, _e, _f;
  if (S.paused || !T) return;
  const same = (step, extra = () => true) => () => {
    var _a3;
    return ((_a3 = S.turn) == null ? void 0 : _a3.id) === T.id && S.turn.step === step && extra();
  };
  const o = { busy: () => sceneOn, wait: 2e4 };
  const late = (key, parts, step) => sayHint(key + "Late", parts, { ...o, still: same(step), delay: 45e3, first: 0, gap: 12e4 });
  const ch = T.step !== (PT == null ? void 0 : PT.step) || T.id !== (PT == null ? void 0 : PT.id);
  if (ch && T.step === "start") {
    const p = P(T.pid), here = p && ((_a2 = S.board[p.pos]) == null ? void 0 : _a2.type) === "room";
    if ((p == null ? void 0 : p.summoned) && here) sayHint("summoned", N.hint.summoned, { ...o, still: same("start"), first: 2 });
    else sayHint("roll", N.hint.roll, { ...o, still: same("start"), first: 3, gap: 18e4, delay: 300 });
    late("roll", [sayName(p), N.hint.roll], "start");
  }
  if (ch && T.step === "choose") {
    sayHint("choose", N.hint.choose, { ...o, still: same("choose"), first: 2, gap: 24e4, delay: 1600 });
    late("choose", [sayName(P(T.pid)), N.hint.choose], "choose");
  }
  if (ch && T.step === "lupa") late("lupa", [sayName(P(T.pid)), N.lupa], "lupa");
  if (ch && T.step === "suggest" && !T.free) {
    sayHint("suggest", N.hint.suggest, { ...o, still: same("suggest"), first: 2, gap: 2e5 });
    late("suggest", [sayName(P(T.pid)), N.hint.suggest], "suggest");
  }
  if (T.step === "refute" && T.refute && (((_b2 = PT == null ? void 0 : PT.refute) == null ? void 0 : _b2.id) !== T.refute.id || ((_c2 = PT == null ? void 0 : PT.refute) == null ? void 0 : _c2.who) !== T.refute.who) && !T.refute.done) {
    const R2 = T.refute, w = P(R2.who);
    if (w && !((_d = R2.passed) == null ? void 0 : _d.length)) sayHint("refute", [sayName(w), ((_e = w.mates) == null ? void 0 : _e.length) ? N.hint.refuteMates : N.hint.refute], { ...o, still: same("refute", () => {
      var _a3;
      return ((_a3 = S.turn.refute) == null ? void 0 : _a3.id) === R2.id && S.turn.refute.who === R2.who;
    }), first: 3, gap: 15e4, wait: 12e3 });
  }
  if (T.step === "ask" && T.ask && ((_f = PT == null ? void 0 : PT.ask) == null ? void 0 : _f.id) !== T.ask.id) {
    const w = P(T.ask.who);
    if (w) sayHint("ask", [sayName(w), N.hint.ask], { ...o, still: same("ask"), first: 2, gap: 24e4 });
  }
  if (ch && T.step === "end" && !T.mini) sayHint("end", N.hint.end, { ...o, still: same("end"), first: 2, gap: 3e5, delay: 2500 });
}
let seenBanners = /* @__PURE__ */ new Set();
const sq = [];
let sceneOn = false;
function handleBanners() {
  for (const b of S.banners || []) {
    if (seenBanners.has(b.id)) continue;
    seenBanners.add(b.id);
    if (Date.now() + clockOffset - b.ts > 25e3) continue;
    if (b.kind === "win") continue;
    queueScene(b);
  }
}
function queueScene(b) {
  sq.push(b);
  if (!sceneOn) nextScene();
}
const R = (a, b) => a + Math.random() * (b - a);
function nextScene() {
  if ((S == null ? void 0 : S.paused) || (S == null ? void 0 : S.phase) === "over") sq.length = 0;
  while (sq.length && Date.now() + clockOffset - (sq[0].ts || 0) > 15e3) sq.shift();
  const b = sq.shift();
  const el = $("#scene");
  if (!b) {
    sceneOn = false;
    coverGame(false);
    el.classList.add("out");
    setTimeout(() => {
      if (!sceneOn) el.classList.add("hidden");
    }, 380);
    return;
  }
  sceneOn = true;
  el.classList.remove("hidden", "out");
  const hurry = sq.length >= 2 ? 0.6 : 1;
  const [html, ms] = buildScene(b);
  el.innerHTML = html;
  coverGame(true);
  setTimeout(nextScene, ms * hurry);
}
let underT = 0;
function coverGame(on) {
  clearTimeout(underT);
  const g = $("#s-game");
  if (!on) {
    g.classList.remove("under-scene");
    if (pawnsStale && (S == null ? void 0 : S.turn)) {
      pawnsStale = false;
      placePawns();
    }
    return;
  }
  const sc = $("#scene .sc");
  const opaque = sc && getComputedStyle(sc).backgroundImage !== "none";
  if (!opaque) g.classList.remove("under-scene");
  else if (!g.classList.contains("under-scene")) underT = setTimeout(() => {
    if (sceneOn) g.classList.add("under-scene");
  }, 450);
}
const cardsOf = (sug) => `<div class="cards">${[sug.suspect, sug.room, sug.item].map((c) => cardHTML(c, { players: S.players, photos })).join("")}</div>`;
const pAv = (id, cls = "") => P(id) ? avatar(P(id), photos, cls) : "";
function roomVars(room) {
  const r = CARD[room];
  return (r == null ? void 0 : r.bg) ? `--a:${r.bg[0]};--b:${r.bg[1]}` : "";
}
function buildScene(b) {
  switch (b.kind) {
    case "sug": {
      const s = b.sug, sus = CARD[s.suspect], it = CARD[s.item], rm = CARD[s.room];
      const pl = S.players.find((p) => p.char === s.suspect);
      SFX.secret();
      setTimeout(SFX.whoosh, 300);
      setTimeout(SFX.whoosh, 800);
      say(N.sug, N.think, N.name(s.suspect), N.room(s.room), N.item(s.item));
      return [`<div class="sc" style="${roomVars(s.room)}"><div class="sc-room">${roomImg(s.room)}</div><div class="spot"></div>
        <div class="sc-kick">🔍 ${esc(b.title)}</div>
        <div class="row-c" style="margin:1.4rem 0">
          <div class="in-l">${avatar(face(pl) || s.suspect, photos)}</div>
          <div class="prop spin d2">${it.emoji}</div>
        </div>
        <div class="sc-title" style="font-size:3.6rem">“Creo que ha sido ${esc(sus.art)}, ${esc(rm.a)}, ${esc(it.amb)}”</div>
        ${cardsOf(s)}</div>`, 7600];
    }
    case "shown":
      SFX.secret();
      setTimeout(SFX.whoosh, 900);
      say(N.shown);
      return [`<div class="sc"><div class="sc-big">🤫</div>
        <div class="sc-kick">Carta secreta</div>
        <div class="fly-wrap"><div class="in-l">${pAv(b.who)}</div><div class="cardback">?</div><div class="in-r">${pAv(b.by)}</div></div>
        <div class="sc-title" style="font-size:3.8rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4800];
    case "none":
      playOnce("sting");
      say(N.none);
      return [`<div class="sc" style="--a:#3a0d0d;--b:#0a0303"><div class="spot"></div><div class="sc-big">😱</div>
        <div class="prop in-d">😱</div><div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div>${b.sug ? cardsOf(b.sug) : ""}</div>`, 5600];
    case "suerte": {
      SFX.magic();
      say(N.suerte, b.text);
      return [`<div class="sc" style="--a:#5a1d45;--b:#12051a">${sceneExtras(b.scene, b.pid, b)}
        <div class="flip3d"><div class="inner"><div class="face-b">🎁</div><div class="face-f"><div class="e">${b.dog ? `<span class="cdog">${avatar(b.dog, photos)}</span>` : b.emoji}</div><h3>Carta de la suerte</h3><p>${esc(b.text)}</p></div></div></div></div>`, 7200];
    }
    case "coco": {
      SFX.bark();
      setTimeout(SFX.bark, 700);
      say(N.coco);
      let paws = "";
      for (let i = 0; i < 10; i++) paws += `<span style="left:${6 + i * 9}%;bottom:${i % 2 ? 0 : 1.4}rem;animation-delay:${0.3 + i * 0.3}s">🐾</span>`;
      return [`<div class="sc" style="--a:#5b3b1d;--b:#140b04"><div class="paws">${paws}</div><div class="runner">${avatar(b.dog || "coco", photos)}</div>
        <div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4600];
    }
    case "spy":
      SFX.secret();
      say(N.spy);
      return [`<div class="sc" style="--a:#1d3b5b;--b:#040b14"><div class="spot"></div>
        <div class="row-c"><div class="in-l">${pAv(b.by, "sm")}</div><div style="position:relative">${pAv(b.who)}<div class="lupa" style="left:2rem;top:3rem">🔍</div></div></div>
        <div class="sc-title" style="font-size:3.8rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4400];
    case "passage":
      SFX.whoosh();
      say(N.passage);
      return [`<div class="sc" style="${roomVars(b.room)}"><div class="sc-room">${roomImg(b.room)}</div>
        <div class="door-frame"><div class="door"></div>${pAv(b.pid)}</div>
        <div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4400];
    case "fail": {
      setTimeout(SFX.slam, 1200);
      playOnce("fail");
      say(N.fail);
      return [`<div class="sc" style="--a:#4a0f0f;--b:#0d0202">
        <div style="position:relative;display:grid;place-items:center">${pAv(b.by)}<div class="bars"></div><div class="stamp">¡FALLO!</div></div>
        <div class="sc-title shake">${esc(b.title)}</div>${b.acc ? cardsOf(b.acc) : ""}<div class="sc-text">${esc(b.text)}</div></div>`, 8e3];
    }
    case "butler": {
      SFX.secret();
      setTimeout(SFX.magic, 1400);
      const cs = b.cards || [];
      if (cs.length) {
        const neg = { suspect: N.notSus, room: N.notRoom, item: N.notItem }[b.ck] || N.notSus;
        const nm1 = (c) => b.ck === "room" ? N.room(c) : b.ck === "item" ? N.item(c) : N.name(c);
        say(N.butler, neg, nm1(cs[0]), ...cs[1] ? [N.also, nm1(cs[1])] : []);
      }
      return [`<div class="sc" style="--a:#3b2a14;--b:#0d0803"><div class="spot"></div><div class="bt-hat">🎩</div>
        <div class="sc-kick">${esc(b.title || "El mayordomo")}</div>
        ${cs.length ? `<div class="bt-cards">${cs.map((c) => cardHTML(c, { players: S.players, photos })).join("")}</div><div class="sc-title" style="font-size:3.4rem">«${esc(b.text)}»</div><div class="bt-note">📒 Tachado en todas las libretas</div>` : `<div class="sc-text">${esc(b.text || "")}</div>`}</div>`, cs.length ? 7400 : 3800];
    }
    case "ask":
      SFX.secret();
      return [`<div class="sc" style="--a:#5a3210;--b:#140902"><div class="spot"></div><div class="sq-big">🕯️</div>
        <div class="row-c" style="display:flex;gap:2rem;align-items:center">${pAv(b.by, "sm")}<span style="font-size:3rem">➜</span>${pAv(b.who)}</div>
        <div class="sc-title" style="font-size:3.6rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4200];
    case "phone":
      SFX.blip();
      setTimeout(SFX.blip, 350);
      setTimeout(SFX.blip, 1100);
      setTimeout(SFX.blip, 1450);
      return [`<div class="sc" style="--a:#143b22;--b:#030d06"><div class="sq-big shake">☎️</div>
        <div class="sc-title" style="font-size:3.6rem">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 4200];
    case "trap":
      SFX.fail();
      say(N.trap);
      return [`<div class="sc" style="--a:#4a0f0f;--b:#0d0202"><div class="sq-big shake">🕸️</div>
        <div class="sc-title">${esc(b.title)}</div><div class="sc-text">${esc(b.text)}</div></div>`, 3800];
    case "square": {
      const I = SPACE_INFO[b.type] || SPACE_INFO.suerte;
      SFX.magic();
      return [`<div class="sc t-${b.type}" style="--a:var(--sc2, #2b3480);--b:#05071a"><div class="sq-big">${I.emoji}</div>
        <div class="sc-kick">${pAv(b.pid, "sm")} ${nm(b.pid)}</div><div class="sc-title">${esc(I.label)}</div><div class="sq-desc">${esc(I.long || I.desc)}</div></div>`, 3400];
    }
    case "mini":
      SFX.magic();
      return [`<div class="sc" style="--a:#24306e;--b:#05071a">
        <div class="mini-splash">${b.emoji}</div><div class="sc-title">${esc(b.title)}</div><div class="sc-text">¡Todos al móvil! 📱</div></div>`, 2300];
  }
  return [`<div class="sc"><div class="sc-title">${esc(b.title || "")}</div><div class="sc-text">${esc(b.text || "")}</div></div>`, 4e3];
}
function sceneExtras(kind, pid, b) {
  const me = pid ? P(pid) : null;
  switch (kind) {
    case "coco":
      return `<div class="runner">${avatar("coco", photos)}</div>`;
    // la Rita i els altres gossos: un per cada costat, que no es trobin mai!
    case "dog":
      return `<div class="runner">${avatar("coco", photos)}</div>`;
    case "car":
      return `<div class="runner" style="font-size:12rem">🚗💨</div>`;
    case "walk":
      return `<div class="runner rev">${me ? avatar(me, photos) : "🚶"}</div>`;
    case "sleep":
      return [0, 1, 2].map((i) => `<div class="zz" style="left:${8 + i * 6}%;top:78%;animation-delay:${i * 0.8}s">Z</div>`).join("");
    case "gift":
    case "spy":
    case "door": {
      const em = { gift: ["🎁", "✨", "⭐", "🎉"], spy: ["👀", "🔍", "❓"], door: ["🚪", "✨"] }[kind];
      let h = "";
      for (let i = 0; i < 14; i++) h += `<div class="spark" style="left:${R(5, 95)}%;top:${R(10, 90)}%;animation-delay:${R(0, 1.6)}s">${em[i % em.length]}</div>`;
      return h;
    }
    case "all":
      return seats(S).map((p, i) => `<div class="runner" style="animation-delay:${i * 0.35}s;bottom:${3 + i % 3 * 7}vh">${avatar(p, photos)}</div>`).join("");
  }
  return "";
}
const WALK_LINES = {
  coco: ["¡Guau! 🐾", "Yo ya sé quién ha sido…", "Lo huelo todo desde debajo de la mesa", "Frío, frío… ¡caliente, caliente!", "No os lo pienso decir", "¿Alguien tiene un hueso?", "Yo no he sido, que no tengo dedos"],
  abuela: ["¿Dónde están mis gafas de sol?", "¡A comer, que se enfría!", "¿Habéis comido bien?", "Esto en mis tiempos no pasaba"],
  laura: ["Yo lo he visto todo…", "¿Nos hacemos una foto?", "Esto es muy sospechoso"],
  barbara: ["¡Qué misterio!", "Yo no sé nada…", "¿Quién ha sido?"],
  celia: ["Elemental, querida prima", "Lo tengo todo apuntado", "Mmm… no me cuadra"],
  maria: ["¡Yo no he sido!", "Esto huele a trampa", "¿Vamos a dar una vuelta?"],
  valeria: ["Lo tengo clarísimo", "¿Alguien ha visto mi móvil?", "¡Qué fuerte!"],
  carlos: ["Esto lo resuelvo yo", "Sospecho de todos", "¿Qué hay de cenar?"],
  daniel: ["Yo estaba en el salón", "¡Qué misterio!", "Lo tengo casi"],
  pau: ["Qué misterio…", "¡Lo tengo claro!", "¿Quién ha sido?"],
  joan: ["¡Elemental!", "Coco, ¿tú qué sabes?", "Esto lo resolvemos hoy"]
};
function walkerTick() {
  var _a2;
  setTimeout(walkerTick, R(28e3, 5e4));
  if (!S || S.phase !== "turn" || sceneOn || document.hidden) return;
  if (isLite() || !["suggest", "refute", "ask", "lupa", "interrogate", "telefono", "pickRoom", "pickPlayer"].includes((_a2 = S.turn) == null ? void 0 : _a2.step)) return;
  const pool = [.../* @__PURE__ */ new Set(["coco", "coco", ...SUSPECTS.map((x) => x.id).filter((id2) => !S.players.find((p) => p.char === id2))])];
  const id = pool[Math.floor(Math.random() * pool.length)];
  const lines = WALK_LINES[id] || ["Hmm…"];
  const w = $("#walker");
  w.className = "walker";
  void w.offsetWidth;
  w.innerHTML = `<div class="bubble">${esc(lines[Math.floor(Math.random() * lines.length)])}</div>${avatar(id, photos)}`;
  w.className = "walker go" + (Math.random() < 0.5 ? " rev" : "");
  if (id === "coco") setTimeout(SFX.bark, 6e3);
}
setTimeout(walkerTick, 2e4);
function renderOver() {
  var _a2;
  const s = S;
  const k = s.games + "|" + s.winner;
  if (overShown === k) return;
  overShown = k;
  const w = s.winner && P(s.winner);
  const sol = s.solution;
  const culprit = CARD[sol.suspect], room = CARD[sol.room], item = CARD[sol.item];
  const cpl = s.players.find((p) => p.char === sol.suspect);
  $("#over").innerHTML = `
    ${w ? `<div class="crown">👑</div>${avatar(w, photos)}<h1 class="title-font gold">¡${esc(w.name)} ${((_a2 = w.mates) == null ? void 0 : _a2.length) ? "han" : "ha"} resuelto el misterio!</h1>` : `<div style="font-size:8rem">🤷</div><h1 class="title-font gold">¡Nadie ha resuelto el misterio!</h1>`}
    <div class="story">${esc(CASE().title)}: ¡lo hizo <b>${esc(culprit.art)}</b>, ${esc(room.a)}, ${esc(item.amb)}!</div>
    <div class="cards">${[sol.suspect, sol.room, sol.item].map((c, i) => cardHTML(c, { players: s.players, photos, cls: "flip", attrs: `style="animation-delay:${0.6 + i * 0.7}s"` })).join("")}</div>
    <div style="position:relative;display:flex;align-items:center;gap:1.4rem;font-size:1.6rem" class="culprit">${avatar(face(cpl) || sol.suspect, photos)}<span>¡El culpable!</span></div>
    <button class="btn big" id="bAgain">🔁 Jugar otra partida</button>`;
  $("#bAgain").onclick = () => net.act("restart");
  stopVoice();
  playOnce("sting");
  setTimeout(() => {
    playOnce(w ? "victory" : "fail");
    if (w) confetti();
  }, 1800);
  say(w ? sayWin(w) : N.nowin, N.culprit, N.name(sol.suspect), N.room(sol.room), N.item(sol.item));
  setTimeout(() => {
    if (S.phase === "over") playLoop("lobby");
  }, 12e3);
}
const BH = { $, esc, avatar, colorOf, say, sayNow, stopVoice, playLoop, dicePips: (v) => dicePips(v), drawCache, get photos() {
  return photos;
}, get net() {
  return net;
}, clockOffset: () => clockOffset, playOnce, confetti: () => confetti(), SFX, musicOn: () => audioPrefs.music };
setInterval(() => {
  if (S && S.phase === "bingo") renderBingo(S, BH);
  if (S && S.phase === "quiz") renderQuiz(S, BH);
  if (S && S.phase === "party") renderParty(S, null, BH, false, true);
}, 500);
function confetti() {
  if (document.hidden) return;
  const lite = isLite();
  const cv = $("#confetti"), ctx = cv.getContext("2d");
  const K = lite ? 0.5 : 1;
  cv.width = Math.round(innerWidth * K);
  cv.height = Math.round(innerHeight * K);
  const cols = ["#f5c451", "#e2463f", "#3fbf7f", "#4f6bd8", "#ffffff", "#ec407a"];
  const ps = Array.from({ length: lite ? 70 : 260 }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - 0.5) * 3 * K, vy: (2 + Math.random() * 4) * K, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3, s: (6 + Math.random() * 8) * K, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  let last = t0;
  (function f(t) {
    const dt = Math.min(3, (t - last) / 16.7);
    last = t;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const p of ps) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (t - t0 < (lite ? 4500 : 7e3)) requestAnimationFrame(f);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  })(t0);
}
(function snow() {
  const cv = $("#snow"), ctx = cv.getContext("2d"), K = 0.5;
  const fl = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.5, v: 4e-4 + Math.random() * 12e-4, d: Math.random() * 6 }));
  const rs = () => {
    cv.width = Math.round(innerWidth * K);
    cv.height = Math.round(innerHeight * K);
  };
  rs();
  addEventListener("resize", rs);
  const off = () => {
    var _a2;
    return document.hidden || isLite() || !!document.querySelector("#ytwrap.on, #djwrap.on") || (S == null ? void 0 : S.phase) === "party" && ((_a2 = S.party) == null ? void 0 : _a2.kind) === "tanques";
  };
  let last = 0, idle = false;
  (function f(t) {
    if (off()) {
      if (!idle) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        idle = true;
      }
      last = 0;
      setTimeout(() => requestAnimationFrame(f), 700);
      return;
    }
    idle = false;
    requestAnimationFrame(f);
    if (last && t - last < 31) return;
    const dt = last ? Math.min(3, (t - last) / 16.7) : 1;
    last = t;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#ffffff55";
    for (const p of fl) {
      p.y += p.v * dt;
      p.d += 0.01 * dt;
      if (p.y > 1) p.y = -0.02;
      ctx.beginPath();
      ctx.arc((p.x + Math.sin(p.d) * 0.01) * cv.width, p.y * cv.height, p.r * K * 1.2, 0, 6.28);
      ctx.fill();
    }
  })(0);
})();
