import { KSONG } from "./karaoke-songs.js";
import { LANG_TAG, fmt, starsHTML, songSub } from "./karaoke-data.js";
import { M, micSupported, startMic, stopMic, autoMic, beginSong, setPhase, micScore } from "./karaoke-mic.js";
let mctx = null, mSt = null, liveScore = null, lastUi = 0, lastRelay = 0, lastScoreAt = 0, lastPartial = 0, sentFinal = null;
const MSG = { loud: "😅 ¡Sin gritar, que no es un concurso de gritos!", quiet: "🔊 No te oigo… ¡canta más fuerte!", held: "🎯 ¡Nota aguantada!", voice: "🎶 ¡Te escucho!", "": "🎤 Escuchando…" };
function micTick(fromFrame) {
  var _a, _b;
  const now = performance.now();
  if (M.phase === "sing" && now - lastScoreAt > 1e3) {
    lastScoreAt = now;
    const sc = micScore();
    if (sc != null) liveScore = sc;
  }
  if (M.phase === "sing" && liveScore != null && now - lastPartial > 8e3 && mctx && mSt) {
    lastPartial = now;
    mctx.act("mic", { n: mSt.n, score: liveScore });
  }
  if (M.phase === "sing" && now - lastRelay > 240 && ((_a = mctx == null ? void 0 : mctx.online) == null ? void 0 : _a.call(mctx)) && mSt) {
    lastRelay = now;
    try {
      mctx.send({ t: "kkm", n: mSt.n, l: M.level, s: liveScore != null ? liveScore : 0, v: M.voiced });
    } catch {
    }
  }
  if (fromFrame && now - lastUi < 100) return;
  lastUi = now;
  if (!fromFrame || !document.getElementById("kkpAfi")) {
    if (!fromFrame && mctx) (_b = mctx.rerender) == null ? void 0 : _b.call(mctx);
    return;
  }
  const l = document.getElementById("kkpLvl"), n = document.getElementById("kkpScore"), t = document.getElementById("kkpNote"), m = document.getElementById("kkpMsg");
  if (l) {
    l.style.transform = `scaleX(${Math.max(0.02, M.level / 100).toFixed(2)})`;
    l.classList.toggle("voz", M.voiced);
  }
  if (n) {
    const v = liveScore == null ? "–" : String(liveScore);
    if (n.textContent !== v) n.textContent = v;
  }
  if (t) {
    const v = M.note || "·";
    if (t.textContent !== v) t.textContent = v;
  }
  if (m) {
    const v = M.phase === "cal" ? "🤫 Calibrando… silencio hasta que empiece la música" : MSG[M.msg] || MSG[""];
    if (m.textContent !== v) m.textContent = v;
  }
}
function sendFinal() {
  if (!mSt || sentFinal === mSt.n || !mctx) return;
  const sc = micScore();
  if (sc == null) return;
  sentFinal = mSt.n;
  liveScore = sc;
  mctx.act("mic", { n: mSt.n, score: sc });
}
function micSync(St, ctx, mine) {
  mctx = ctx;
  const active = mine && (St.k === "ready" || St.k === "sing");
  if (active) {
    const key = St.n + ":" + St.song;
    if (M.n !== key) {
      liveScore = null;
      sentFinal = null;
      lastPartial = performance.now();
    }
    mSt = { n: St.n, key, startAt: St.startAt };
    beginSong(key);
    const singing = St.k === "sing" && ctx.now() >= (St.startAt || 0);
    setPhase(singing ? "sing" : "cal");
    if (St.k === "sing" && !singing) setTimeout(() => {
      if ((mSt == null ? void 0 : mSt.n) === St.n && M.phase === "cal") setPhase("sing");
    }, Math.max(0, St.startAt - ctx.now()));
    if (M.state === "off" && M.wanted) setTimeout(() => autoMic(micTick), 0);
    return;
  }
  if (M.state === "on" || M.phase) {
    if (mSt && M.n === mSt.key && mine && ["vote", "applause", "reveal"].includes(St.k)) sendFinal();
    setPhase("");
    stopMic();
  }
}
function micBox(St, plural) {
  if (!micSupported()) return `<p class="kkp-nomic">🎙️ ${window.isSecureContext ? "Este móvil no deja usar el micrófono" : "El afinómetro necesita la dirección segura (https)"}: no pasa nada, ¡cuentan los votos!</p>`;
  if (M.state === "on") {
    return `<div class="kkp-afi" id="kkpAfi"><div class="kkp-afi-h"><span>🎙️ Afinómetro</span><b id="kkpScore">${liveScore != null ? liveScore : "–"}</b></div>
      <div class="kkp-afi-row"><div class="kkp-lvl"><i id="kkpLvl" style="transform:scaleX(${Math.max(0.02, M.level / 100).toFixed(2)})"></i></div><span class="kkp-note" id="kkpNote">${M.note || "·"}</span></div>
      <p class="kkp-afi-msg" id="kkpMsg">${M.phase === "cal" ? "🤫 Calibrando… silencio hasta que empiece la música" : MSG[M.msg] || MSG[""]}</p>
      <small class="muted">${plural ? "Acercad" : "Acerca"} el móvil a la boca. No se graba nada: solo mide si ${plural ? "cantáis" : "cantas"} con ganas, aguantando notas y sin gritar.</small></div>`;
  }
  const why = M.state === "denied" ? '<p class="kkp-nomic">🚫 Sin permiso para el micrófono. Puedes darlo en los ajustes del navegador… o seguir sin él: ¡cuentan los votos!</p>' : M.state === "error" ? '<p class="kkp-nomic">😕 No se ha podido encender el micrófono. ¡Prueba otra vez!</p>' : "";
  return `<div class="kkp-micask">${why}<button class="btn kkp-micbtn" data-kk="mic" ${M.state === "asking" ? "disabled" : ""}>${M.state === "asking" ? "⏳ Encendiendo…" : "🎤 Activar micrófono"}</button>
    <small class="muted">🎙️ <b>Afinómetro:</b> escucha cómo ${plural ? "cantáis" : "cantas"} (no se graba nada) y da puntos extra. Es opcional.</small></div>`;
}
let clapN = 0, clapT = null;
const cd = (end) => `<b class="cd" data-end="${end}"></b>`;
const song = (ctx, id) => {
  const v = KSONG[id];
  return v ? `<div class="kkp-song"><b>${ctx.esc(v.title)}</b><small>${ctx.esc(songSub(v))}</small></div>` : "";
};
export function view(S, ctx) {
  const G = S.party, St = G.step, me = ctx.myTeam;
  const mine = St.team === me.id;
  const t = ctx.team(St.team);
  const plural = me.pids.length > 1;
  const head = `<div class="kkp-head">🎤 Karaoke ${ctx.teamChip(me)}</div>`;
  micSync(St, ctx, mine);
  const wait = (txt, sub = "Mira la tele 📺") => `${head}<div class="panel center kkp-wait"><p>${txt}</p><p class="muted">${sub}</p></div>`;
  switch (St.k) {
    case "intro": {
      const pos = G.queue.findIndex((q) => q.team === me.id);
      return wait(`<span class="kkp-emo">🎶</span>¡Empezamos el karaoke!`, `${plural ? "Cantaréis" : "Cantarás"} en el turno ${pos + 1} de ${G.total}. Mira la tele 📺`);
    }
    case "choose":
      if (!mine) return wait(`<b>${ctx.esc((t == null ? void 0 : t.name) || "")}</b> está eligiendo la canción… 🎶`, "Después os tocará votar ⭐");
      return `${head}<div class="kkp-title">${plural ? "Elegid vuestra canción" : "Elige tu canción"} 🎶</div><p class="center muted">${plural ? "Tenéis" : "Tienes"} ${cd(St.endsAt)} s · si no, elegimos una al azar</p>
        ${St.opts.map((id) => {
        const v = KSONG[id];
        return v ? `<button class="btn kkp-opt" data-kk="pick" data-song="${id}"><span class="kkp-tag ${v.lang}">${LANG_TAG[v.lang] || ""}</span><b>${ctx.esc(v.title)}</b><small>${ctx.esc(songSub(v))}</small></button>` : "";
      }).join("")}
        ${St.rerolled ? "" : '<button class="btn ghost kkp-re" data-kk="reroll">🔀 Otras</button>'}`;
    case "ready":
      if (!mine) return wait(`Ahora canta <b>${ctx.esc((t == null ? void 0 : t.name) || "")}</b> 🎤`, "Escucha bien: después votarás ⭐");
      return `${head}<div class="panel center kkp-sing"><div class="kkp-emo">🎙️</div><h2>${plural ? "¡Preparaos!" : "¡Prepárate!"}</h2>${song(ctx, St.song)}<p class="muted">En la tele saldrá la letra y la música sin voz. ¡${plural ? "Mirad" : "Mira"} la cuenta atrás!</p></div>${micBox(St, plural)}`;
    case "sing":
      if (!mine) return wait(`Está cantando <b>${ctx.esc((t == null ? void 0 : t.name) || "")}</b> 🎤`, "Escucha bien y prepara las estrellas ⭐");
      return `${head}<div class="panel center kkp-sing on"><div class="kkp-emo kkp-bounce">🎤</div><h2>¡${plural ? "Estáis" : "Estás"} cantando!</h2>${song(ctx, St.song)}<p class="muted">${plural ? "Leed" : "Lee"} la letra en la tele 📺</p></div>
        ${micBox(St, plural)}
        <button class="btn green big-btn" data-kk="done">✋ ${plural ? "Ya hemos acabado" : "Ya he acabado"}</button>`;
    case "vote": {
      if (mine) return wait(plural ? "Los demás os están votando… 🤞" : "Los demás te están votando… 🤞", `Quedan ${cd(St.endsAt)} s`);
      const v = ctx.my.vote || 0;
      return `${head}<div class="kkp-title">¿Qué tal lo ha hecho ${ctx.esc((t == null ? void 0 : t.name) || "")}?</div>${song(ctx, St.song)}
        <div class="kkp-stars">${[1, 2, 3, 4, 5].map((n) => `<button class="kkp-star ${v >= n ? "on" : ""}" data-kk="vote" data-n="${n}" aria-label="${n} estrellas">★</button>`).join("")}</div>
        <p class="center kkp-vtxt">${v ? `Has votado <b>${v} ★</b> · puedes cambiarlo` : "Toca las estrellas"}</p><p class="center muted">⏱️ ${cd(St.endsAt)} s</p>`;
    }
    case "applause":
      return `${head}<div class="kkp-title">¡Aplaudid fuerte! 👏</div><button class="btn green kkp-clap" data-kk="clap">👏</button><p class="center muted">Toca el botón tantas veces como puedas · ${cd(St.endsAt)} s</p>`;
    case "reveal": {
      const res = St.applause != null ? `👏 ${St.applause}%` : St.votes ? `${starsHTML(St.avg, "sm")}<br><b class="kkp-avg">${fmt(St.avg)}</b>` : "Nadie ha votado 😴";
      const micr = St.mic != null ? `<p class="kkp-micres">🎙️ Afinómetro: <b>${St.mic}</b>/100 ${St.applause != null ? `(👏 ${St.claps}% + 🎤 ${St.mic})` : `→ +${fmt(St.bonus)} ⭐`}</p>` : "";
      return `${head}<div class="panel center"><p>${mine ? plural ? "Vuestra puntuación" : "Tu puntuación" : `Puntuación de <b>${ctx.esc((t == null ? void 0 : t.name) || "")}</b>`}</p><div class="kkp-res">${res}</div>${micr}
        <p class="muted">${plural ? "Vuestro total" : "Tu total"}: ${fmt(G.score[me.id])} ⭐</p></div>`;
    }
  }
  return wait("Mira la tele 📺", "");
}
export function bind(S, ctx) {
  ctx.$$("[data-kk]").forEach((b) => {
    const op = b.dataset.kk;
    b.onclick = () => {
      ctx.vib(30);
      if (op === "pick") {
        ctx.$$("[data-kk=pick]").forEach((x) => x.disabled = true);
        b.classList.add("chosen");
        ctx.act("pick", { song: b.dataset.song });
      } else if (op === "reroll") {
        b.disabled = true;
        ctx.act("reroll");
      } else if (op === "done") {
        b.disabled = true;
        sendFinal();
        ctx.act("done");
      } else if (op === "mic") {
        b.disabled = true;
        b.textContent = "⏳ Encendiendo…";
        startMic(micTick).then(() => micTick(false));
      } else if (op === "vote") {
        const n = Number(b.dataset.n);
        ctx.$$("[data-kk=vote]").forEach((x) => x.classList.toggle("on", Number(x.dataset.n) <= n));
        ctx.act("vote", { n });
      } else if (op === "clap") {
        clapN++;
        b.classList.remove("hit");
        void b.offsetWidth;
        b.classList.add("hit");
        if (!clapT) clapT = setTimeout(() => {
          ctx.act("clap", { n: Math.min(10, clapN) });
          clapN = 0;
          clapT = null;
        }, 400);
      }
    };
  });
}
