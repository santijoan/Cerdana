import { SUSPECTS, CARD } from "./shared/data.js";
import { voteOpts } from "./shared/client.js";
import { N } from "./shared/narration.js";
import { say } from "./tv-audio.js";
const sideCls = (S) => {
  const n = S.players.filter((p) => !p.partnerOf).length;
  return n > 14 ? "many many2" : n > 8 ? "many" : "";
};
const said = /* @__PURE__ */ new Set();
const once = (k, ...parts) => {
  if (said.has(k)) return;
  said.add(k);
  say(...parts);
};
const COLORS = ["#e8505b", "#3d8bfd", "#f5a524", "#22b07d"];
let overDone = "";
export function renderQuiz(S, H) {
  var _a, _b, _c;
  const { $, esc, avatar, photos, net, clockOffset, playOnce, confetti, SFX } = H;
  const Z = S.quiz;
  if (!Z) return;
  const root = $("#quiz");
  const now = Date.now() + clockOffset();
  const P = (id) => S.players.find((p) => p.id === id);
  const rank = S.players.filter((p) => !p.partnerOf).sort((a, b) => (Z.scores[b.id] || 0) - (Z.scores[a.id] || 0));
  if (S.phase === "quizOver") {
    const k = S.games + "|" + Z.winner;
    if (overDone !== k) {
      overDone = k;
      const ws = (((_a = Z.winners) == null ? void 0 : _a.length) ? Z.winners : Z.winner ? [Z.winner] : []).map(P).filter(Boolean), w = ws[0];
      const plural = ws.length > 1 || ws.some((x) => {
        var _a2;
        return (_a2 = x.mates) == null ? void 0 : _a2.length;
      });
      root.innerHTML = `<div class="bg-over ${rank.length > 8 ? "crowd" : ""}"><div class="bg-big">🏆</div><div class="kick">Fin del trivial</div>
        ${w ? `<div class="qz-wins" style="display:flex;gap:2rem;justify-content:center;flex-wrap:wrap">${ws.map((x) => avatar(x, photos, "bg-win")).join("")}</div><h1 class="title-font gold">¡${esc(ws.map((x) => x.name).join(ws.length > 2 ? ", " : " y "))} ${plural ? "ganan" : "gana"} el trivial!</h1>` : '<h1 class="title-font gold">¡Nadie ha sumado puntos!</h1>'}
        <div class="qz-rank big ${rank.length > 8 ? "two" : ""}">${rank.map((p, i) => `<div class="qz-row">${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${avatar(p, photos)}<b>${esc(p.name)}</b><span>${Z.scores[p.id] || 0} puntos</span></div>`).join("")}</div>
        <button class="btn big" id="qzAgain">🔁 Volver a la sala</button></div>`;
      $("#qzAgain").onclick = () => net.act("restart");
      playOnce("victory");
      confetti();
      if (w) say(N.quizWin);
    }
    return;
  }
  overDone = "";
  const c = Z.cur;
  if (!c) once("qintro" + Z.startAt, N.quizIntro);
  else if (c.state === "ask") once("q" + c.n + c.startAt, c.kind === "vote" ? N.mini.vote : "", c.q);
  else once("a" + c.n + c.startAt, c.kind === "trivia" ? [N.answerWas, c.answer] : "");
  const left = c ? Math.max(0, Math.ceil(((c.state === "ask" ? c.endsAt : 0) - now) / 1e3)) : Math.max(0, Math.ceil((Z.startAt - now) / 1e3));
  let main;
  if (!c) {
    main = `<div class="bg-howto"><div class="bg-big">❓</div><h1 class="title-font gold">¡Trivial familiar!</h1>
      <ol><li>${Z.total} preguntas: de cultura general y votaciones sobre la familia.</li><li>Responded en el móvil antes de que se acabe el tiempo.</li>
      <li>Respuesta correcta: 100 puntos, y hasta 50 más si sois rápidos ⚡</li><li>En las votaciones ganan puntos los que votan al más votado.</li></ol>
      <div class="bg-count">Empieza en ${left}…</div></div>`;
  } else if (c.kind === "trivia") {
    main = `<div class="qz-stage"><div class="bg-num">Pregunta ${c.n} de ${Z.total}</div><h2 class="qz-q">${esc(c.q)}</h2>
      <div class="qz-opts">${c.opts.map((o, i) => `<div class="qz-opt ${c.state === "show" ? i === c.correct ? "ok" : "no" : ""}" style="--c:${COLORS[i]}"><span>${"ABCD"[i]}</span>${esc(o)}
        ${c.state === "show" ? `<em>${Object.entries(c.answers).filter(([, v]) => v === i).map(([pid]) => P(pid) ? avatar(P(pid), photos) : "").join("")}</em>` : ""}</div>`).join("")}</div>
      ${c.state === "ask" ? `<div class="qz-timer"><b>${left}</b> · Han respondido: ${c.answered.map((pid) => P(pid) ? avatar(P(pid), photos) : "").join("")}</div>` : `<div class="qz-timer">✅ ${esc(c.answer)}</div>`}</div>`;
  } else {
    const VO = Object.fromEntries(voteOpts(S).map((o) => [o.id, o])), opts = Object.keys(VO);
    main = `<div class="qz-stage"><div class="bg-num">🗳️ Votación familiar · ${c.n} de ${Z.total}</div><h2 class="qz-q">${esc(c.q)}</h2>
      ${c.state === "ask" ? `<div class="qz-cands">${opts.map((id) => `<div class="qz-cand">${avatar(VO[id].av, photos)}<small>${esc(VO[id].name)}</small></div>`).join("")}</div>
        <div class="qz-timer"><b>${left}</b> · Han votado: ${c.answered.map((pid) => P(pid) ? avatar(P(pid), photos) : "").join("")}</div>` : `<div class="qz-cands">${opts.filter((id) => {
      var _a2;
      return (_a2 = c.counts) == null ? void 0 : _a2[id];
    }).sort((a, b) => c.counts[b] - c.counts[a]).map((id) => {
      var _a2;
      return `<div class="qz-cand ${((_a2 = c.top) == null ? void 0 : _a2.includes(id)) ? "top" : ""}">${avatar(VO[id].av, photos)}<small>${esc(VO[id].name)} · ${c.counts[id]} voto${c.counts[id] > 1 ? "s" : ""}</small></div>`;
    }).join("") || "<p>Nadie ha votado</p>"}</div>`}</div>`;
  }
  const side = `<div class="bg-side ${sideCls(S)}"><h3>Clasificación</h3><div class="qz-rank">${rank.map((p, i) => {
    var _a2;
    return `<div class="qz-row">${i + 1}. ${avatar(p, photos)}<b>${esc(p.name)}</b><span>${Z.scores[p.id] || 0}${(c == null ? void 0 : c.state) === "show" && ((_a2 = c.gain) == null ? void 0 : _a2[p.id]) ? ` <i>+${c.gain[p.id]}</i>` : ""}</span></div>`;
  }).join("")}</div></div>`;
  const sig = [c == null ? void 0 : c.n, c == null ? void 0 : c.state, (_b = c == null ? void 0 : c.answered) == null ? void 0 : _b.length, !!c].join("|");
  if (root._sig !== sig) {
    root._sig = sig;
    root.innerHTML = `<div class="bg-wrap"><div class="bg-main">${main}</div>${side}</div>`;
    const sk = root.querySelector(".bg-main");
    if (c) {
      const b = document.createElement("button");
      b.className = "btn ghost qz-skip";
      b.textContent = c.state === "ask" ? "⏭️ Mostrar respuesta" : "⏭️ Siguiente pregunta";
      b.onclick = () => net.act("qnext");
      sk.appendChild(b);
    }
    if ((c == null ? void 0 : c.state) === "show") (_c = SFX.ding) == null ? void 0 : _c.call(SFX);
  } else {
    const t = root.querySelector(".qz-timer b");
    if (t) t.textContent = left;
    const cc = root.querySelector(".bg-count");
    if (cc) cc.textContent = `Empieza en ${left}…`;
  }
}
