import { CARD, SPACE_INFO } from "./shared/data.js";
import { esc, avatar, cardHTML } from "./shared/client.js";
import { faceSVG } from "./shared/faces.js";
import { roomImg } from "./shared/rooms.js";
import { N } from "./shared/narration.js";
import { runScenes } from "./tv-howto.js";
const PL = ["celia", "carlos", "abuela"];
const HAND = { celia: ["laura", "hab3", "aceitera"], carlos: ["mando", "joan", "hab1"], abuela: ["barbara", "botijo", "hab2"] };
const SOL = ["pau", "salon", "hueso"];
const NB = ["carlos", "pau", "laura", "cocina", "salon", "hab3", "mando", "hueso", "aceitera", "abanico"];
const COLS = 7, ROWS = 5;
const BOARD = ["cocina", "suerte", "interrogatorio", "trivia", "telefono", "mayordomo", "salon", "coco", "reflejos", "trampa", "hab1", "sospecha", "pregunta", "atajo", "lupa", "numero", "entrada", "telefono", "suerte", "interrogatorio"];
const START = { celia: 18, carlos: 12, abuela: 8 };
const SQ_SHORT = { interrogatorio: "Interrogar", pregunta: "Votación", sospecha: "Sospecha libre", coco: "Olfato de Coco", atajo: "Atajo secreto" };
const MINI = ["pregunta", "trivia", "reflejos", "numero"];
function coord(i) {
  if (i < COLS) return [0, i];
  if (i < COLS + ROWS - 2) return [i - COLS + 1, COLS - 1];
  if (i < 2 * COLS + ROWS - 2) return [ROWS - 1, COLS - 1 - (i - (COLS + ROWS - 2))];
  return [ROWS - 2 - (i - (2 * COLS + ROWS - 2)), 0];
}
const nm = (id) => {
  var _a;
  return ((_a = CARD[id]) == null ? void 0 : _a.short) || id;
};
const card = (id, cls = "") => cardHTML(id, { cls });
const back = (cls = "") => `<div class="tback ${cls}"><span>?</span></div>`;
const av = (id) => avatar(id, null);
const pips = (v) => {
  const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v];
  return `<div class="tdie">${Array.from({ length: 9 }, (_, i) => `<i class="${P.includes(i + 1) ? "on" : ""}"></i>`).join("")}</div>`;
};
const icon = (id) => CARD[id].kind === "suspect" ? `<span class="nb-f">${faceSVG(id)}</span>` : `<span class="nb-e">${CARD[id].emoji}</span>`;
const row = (id, x) => `<div class="nb-i ${x ? "x" : ""}" data-nb="${id}">${icon(id)}<span class="nb-n">${esc(nm(id))}</span></div>`;
const envelope = (cls = "") => `<div class="tenv ${cls}"><div class="tenv-back"></div><div class="tenv-in">${[0, 1, 2].map((i) => back("e" + i)).join("")}</div><div class="tenv-front"><i class="lock">🔒</i>SOBRE SECRETO</div></div>`;
const flip = (id, cls = "", attrs = "") => `<div class="xg-flip ${cls}" ${attrs}><div class="f-b">${back()}</div><div class="f-f">${card(id, "mini")}</div></div>`;
const PH = {
  hello: (p) => `<div class="xg-hello">${av(p)}<b>${esc(nm(p))}</b><small>Su móvil 📱</small></div>`,
  slots: (p) => `<div class="xg-t">🃏 Mis cartas</div><div class="xg-hand">${HAND[p].map((c) => `<div class="xg-slot" data-slot="${p}-${c}">${card(c, "micro")}</div>`).join("")}</div><small class="xg-more">+ 3 más</small>`,
  hand: (p) => `<div class="xg-t">🃏 Mis cartas</div><div class="xg-hand">${HAND[p].map((c) => `<div class="xg-slot in">${card(c, "micro")}</div>`).join("")}</div><small class="xg-more on">+ 3 más</small>`,
  nb: (x = []) => `<div class="xg-t">📒 Mi libreta</div><div class="nb xg-nb">${NB.map((c) => row(c, x.includes(c))).join("")}</div>`,
  wait: (t = "Mira la tele 📺") => `<div class="xg-w">⏳<small>${t}</small></div>`
};
function scene(d) {
  return {
    title: d.title,
    emoji: d.emoji,
    render: () => `<div class="xg">
      <div class="board-wrap xg-bw"><div class="board b-rapida xg-board">${BOARD.map((t, i) => {
      var _a;
      const [r, c] = coord(i);
      const pos = `grid-row:${r + 1};grid-column:${c + 1}`;
      if (((_a = CARD[t]) == null ? void 0 : _a.kind) === "room") return `<div class="sp room" data-i="${i}" style="${pos}"><div class="rbg">${roomImg(t)}</div><div class="l"><span class="re">${CARD[t].emoji}</span> ${esc(CARD[t].short)}</div><div class="guests"></div></div>`;
      const I = SPACE_INFO[t], lab = SQ_SHORT[t] || I.label;
      return `<div class="sp t-${t}${MINI.includes(t) ? " mg" : ""}" data-i="${i}" style="${pos}">${MINI.includes(t) ? '<span class="mgt">JUEGO</span>' : ""}<div class="e">${I.emoji}</div><div class="l${Math.max(...lab.split(" ").map((w) => w.length)) >= 9 ? " lw" : ""}">${esc(lab)}</div></div>`;
    }).join("")}
        <div class="xg-mid"><div class="xg-mid-in">${d.mid || ""}</div>${d.cap ? `<div class="xg-cap" data-cap>${d.cap}</div>` : ""}</div></div>
        ${PL.map((p) => `<div class="tpawn ${(d.hide || []).includes(p) ? "off" : ""}" data-p="${p}" style="--c:${CARD[p].color}">${av(p)}</div>`).join("")}</div>
      <div class="xg-phs">${PL.map((p) => `<div class="tph xg-ph ${d.on === p ? "on" : ""}" data-ph="${p}" style="--c:${CARD[p].color}"><div class="tph-top">${av(p)}<b>${esc(nm(p))}</b><i class="tph-ic">📱</i></div><div class="tph-scr">${d.ph && d.ph[p] || PH.wait()}</div></div>`).join("")}</div>
    </div>`,
    place: (F) => {
      F.pos = { ...START, ...d.pawns || {} };
      placeAll(F, true);
      try {
        const bw = F.$(".xg-bw"), ro = new ResizeObserver(() => {
          if (bw.isConnected) placeAll(F, true);
          else ro.disconnect();
        });
        ro.observe(bw);
      } catch {
      }
    },
    cues: d.cues || []
  };
}
function placeAll(F, instant = false) {
  var _a;
  const board = F.$(".xg-board");
  if (!board.offsetParent) return;
  const groups = {};
  for (const p of PL) (groups[F.pos[p]] = groups[F.pos[p]] || []).push(p);
  for (const p of PL) {
    const sq = F.$(`.sp[data-i="${F.pos[p]}"]`), pw = F.$(`.tpawn[data-p="${p}"]`);
    if (!sq.offsetParent) continue;
    const w = sq.offsetWidth, h = sq.offsetHeight, g = groups[F.pos[p]], k = g.indexOf(p);
    const dx = (k - (g.length - 1) / 2) * w * 0.42;
    pw.style.transition = instant ? "none" : "";
    pw.style.left = board.offsetLeft + board.clientLeft + sq.offsetLeft + w / 2 + dx + "px";
    pw.style.top = board.offsetTop + board.clientTop + sq.offsetTop + h * (((_a = CARD[BOARD[F.pos[p]]]) == null ? void 0 : _a.kind) === "room" ? 0.66 : 0.42) + "px";
    if (instant) {
      void pw.offsetWidth;
      pw.style.transition = "";
    }
  }
}
function walk(F, p, path, t0 = 0, step = 520) {
  path.forEach((k, i) => F.at(t0 + i * step, () => {
    F.pos[p] = k;
    placeAll(F);
    const pw = F.$(`.tpawn[data-p="${p}"]`);
    pw.classList.remove("hop");
    void pw.offsetWidth;
    pw.classList.add("hop");
    F.sfx("tick");
  }));
  return t0 + path.length * step;
}
const phone = (F, p) => F.$(`[data-ph="${p}"]`);
const scr = (F, p, html) => {
  const el = F.$(`[data-ph="${p}"] .tph-scr`);
  el.innerHTML = html;
  el.classList.remove("xg-in");
  void el.offsetWidth;
  el.classList.add("xg-in");
};
const lightPh = (F, p) => PL.forEach((q) => phone(F, q).classList.toggle("on", q === p));
const SCENES = [
  scene({
    title: "Una partida de ejemplo",
    emoji: "🕵️",
    hide: PL,
    mid: `<div class="xg-trio">${PL.map((p) => `<div class="xg-who" data-who="${p}">${av(p)}<b>${esc(nm(p))}</b></div>`).join("")}</div><div class="xg-sub">Cada uno juega con <b>su móvil</b> 📱</div>`,
    ph: { celia: PH.hello("celia"), carlos: PH.hello("carlos"), abuela: PH.hello("abuela") },
    cap: "🎲 El tablero · 📱 los móviles de cada uno",
    cues: [(F) => {
      PL.forEach((p, i) => F.at(400 + i * 900, () => {
        F.$(`.tpawn[data-p="${p}"]`).classList.remove("off");
        F.$(`[data-who="${p}"]`).classList.add("on");
        phone(F, p).classList.add("on");
        F.sfx("blip");
      }));
      F.at(3600, () => {
        PL.forEach((p) => phone(F, p).classList.remove("on"));
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "El sobre secreto",
    emoji: "✉️",
    mid: `<div class="xg-env1"><div class="xg-piles">${[["¿Quién?", "pile-s"], ["¿Dónde?", "pile-r"], ["¿Con qué?", "pile-i"]].map(([l, c], i) => `<div class="xg-pile ${c}"><small>${l}</small><div class="xg-pc" data-pc="${i}">${back("mini")}</div></div>`).join("")}</div><span class="xg-ar">➜</span>${envelope()}</div>`,
    cap: "🔒 La solución: <b>1 sospechoso + 1 sitio + 1 objeto</b>",
    cues: [(F) => {
      F.flash(".xg-pile small", 300);
      [0, 1, 2].forEach((i) => F.at(1600 + i * 900, () => {
        const el = F.$(`[data-pc="${i}"] .tback`);
        F.sfx("whoosh");
        F.flyEl(el, F.$(".tenv-in .e" + i), { dur: 900, scale: 0.6, rot: (i - 1) * 8 }).finished.then(() => {
          el.style.visibility = "hidden";
          F.$(".tenv-in .e" + i).classList.add("on");
        }).catch(() => {
        });
      }));
      F.at(4700, () => {
        F.$(".tenv").classList.add("shut");
        F.sfx("magic");
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "Se reparten las cartas",
    emoji: "🃏",
    mid: `<div class="xg-deal">${envelope("shut full xg-envs")}<div class="xg-deck">${back("mini d1")}${back("mini d2")}${back("mini d3")}<small>Las demás cartas</small></div></div>`,
    ph: { celia: PH.slots("celia"), carlos: PH.slots("carlos"), abuela: PH.slots("abuela") },
    cap: "📱 Cada uno ve <b>sus cartas</b> en el móvil",
    cues: [(F) => {
      const order = [0, 1, 2].flatMap((k) => PL.map((p) => `${p}-${HAND[p][k]}`));
      order.forEach((key, i) => F.at(300 + i * 420, () => {
        const slot = F.$(`[data-slot="${key}"]`);
        F.sfx("tick");
        F.flyHTML(back(), F.$(".xg-deck .d3"), slot, { dur: 650 }).finished.then(() => slot.classList.add("in")).catch(() => {
        });
      }));
      F.at(300 + order.length * 420 + 400, () => {
        F.$$(".xg-more").forEach((m) => m.classList.add("on"));
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "La libreta de detective",
    emoji: "📒",
    on: "celia",
    mid: `<div class="xg-lib"><div class="xg-row3">${HAND.celia.map((c) => `<div data-hc="${c}">${card(c, "mini")}</div>`).join("")}</div><div class="xg-sub">Las cartas de Celia <b>no</b> están en el sobre ➜ 📒 <b>tachadas</b></div></div>`,
    ph: { celia: PH.nb(), carlos: PH.hand("carlos"), abuela: PH.hand("abuela") },
    cap: "✋ Lo que tienes tú <b>NO</b> es la solución",
    cues: [(F) => {
      HAND.celia.forEach((c, i) => F.at(1200 + i * 1100, () => {
        F.$(`[data-hc="${c}"]`).classList.add("xg-x");
        F.$(`[data-ph="celia"] [data-nb="${c}"]`).classList.add("x");
        F.sfx("blip");
      }));
      F.at(4600, () => F.show("[data-cap]"));
    }]
  }),
  scene({
    title: "Tira el dado",
    emoji: "🎲",
    on: "celia",
    mid: `<div class="xg-roll"><div class="xg-turn">${av("celia")}<b>Le toca a Celia</b></div><div class="s4-die xg-die">${pips(5)}</div><div class="xg-sub" data-got>¡Ha sacado un <b>5</b>!</div></div>`,
    ph: { celia: `<div class="xg-t">¡Te toca! 🎲</div><button class="xg-btn" data-roll>🎲 Tirar el dado</button><small class="xg-mut">Tócalo en tu móvil</small>` },
    cap: "🎲 Se tira el dado <b>desde el móvil</b>",
    cues: [(F) => {
      F.at(900, () => F.point(F.$("[data-roll]"), "Toca aquí"));
      F.at(2600, () => {
        F.unpoint();
        F.$("[data-roll]").classList.add("press");
        F.$(".xg-die").classList.add("roll");
        F.sfx("dice");
      });
      F.at(3700, () => {
        F.$(".xg-die").classList.add("done");
        F.show("[data-got]");
        F.sfx("ding");
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "Muévete por el pasillo",
    emoji: "🚶",
    on: "celia",
    mid: `<div class="xg-move"><div class="s4-die xg-die done sm">${pips(5)}</div><div class="xg-sub">Con un 5, Celia puede llegar a…</div><div class="xg-opts"><span class="o room">🍳 Cocina <small>2 ➡️</small></span><span class="o room">🚪 Entrada <small>2 ⬅️</small></span><span class="o">🗝️ Atajo <small>5 ⬅️</small></span></div></div>`,
    ph: { celia: `<div class="xg-t">¿A dónde vas?</div><div class="xg-ch" data-ch="cocina">🚪 Cocina</div><div class="xg-ch">🚪 Entrada</div><div class="xg-ch g">🗝️ Atajo secreto</div>` },
    cap: "🚪 Para entrar en una habitación <b>no hace falta el número exacto</b>",
    cues: [(F) => {
      F.at(300, () => {
        [0, 16, 13].forEach((i) => F.$(`.sp[data-i="${i}"]`).classList.add("opt"));
        F.$(".xg-board").classList.add("choosing");
        F.sfx("blip");
      });
      F.at(2400, () => {
        F.$('[data-ch="cocina"]').classList.add("sel");
        F.sfx("ding");
      });
      F.at(3e3, () => {
        F.$$(".sp.opt").forEach((e) => e.classList.remove("opt"));
        F.$(".xg-board").classList.remove("choosing");
        walk(F, "celia", [19, 0], 0, 650);
      });
      F.at(4500, () => {
        F.$('.sp[data-i="0"]').classList.add("xg-hl");
        F.sfx("magic");
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "La sospecha",
    emoji: "🤔",
    on: "celia",
    pawns: { celia: 0 },
    mid: `<div class="xg-sug"><div class="xg-rbg">${roomImg("cocina")}</div><div class="xg-tag">📍 Celia está en la cocina</div>
      <div class="tsay">${av("celia")}<div class="tsay-b">«Creo que fue <b>Carlos</b>, en <b>la cocina</b>, con <b>el mando</b>»</div></div>
      <div class="xg-row3">${[["carlos", "¿Quién?"], ["cocina", "¿Dónde?"], ["mando", "¿Con qué?"]].map(([c, l]) => `<div class="xg-tri" data-tri="${c}"><small>${l}</small>${card(c, "mini")}</div>`).join("")}</div></div>`,
    ph: { celia: `<div class="xg-t">💭 Tu sospecha</div><div class="xg-pick"><small>¿Quién?</small><span data-pk="carlos">${icon("carlos")} Carlos</span><small>¿Con qué?</small><span data-pk="mando">${icon("mando")} Mando</span></div><button class="xg-btn g" data-sug>💭 Sospecho</button>` },
    cap: "📍 El sitio es siempre <b>la habitación donde estás</b>",
    cues: [
      (F) => {
        F.show(".xg-tag", 200);
        F.at(300, () => F.$('.sp[data-i="0"]').classList.add("xg-hl"));
      },
      (F) => {
        F.show(".tsay");
        [["carlos", 900], ["cocina", 1800], ["mando", 2700]].forEach(([c, t]) => F.at(t, () => {
          F.show(`[data-tri="${c}"]`);
          F.$(`[data-pk="${c}"]`).classList.add("on");
          F.sfx("blip");
        }));
        F.at(3600, () => {
          F.$("[data-sug]").classList.add("press");
          F.$('[data-tri="cocina"]').classList.add("flash");
          F.show("[data-cap]");
          F.sfx("ding");
        });
      }
    ]
  }),
  scene({
    title: "Enseñar una carta en secreto",
    emoji: "🤫",
    on: "carlos",
    pawns: { celia: 0 },
    mid: `<div class="xg-show"><div class="xg-sug1">${["carlos", "cocina", "mando"].map((c) => card(c, "micro")).join("")}</div><div class="xg-flow">${av("carlos")}<span class="xg-fl" data-fl>${back("mini")}</span>${av("celia")}</div><div class="xg-sub">🤫 Los demás solo ven <b>que</b> ha enseñado una carta, no <b>cuál</b></div></div>`,
    ph: {
      celia: `<div class="xg-t">Esperando…</div><div class="xg-recv" data-recv></div>`,
      carlos: `<div class="xg-t">¿Qué carta le enseñas a Celia?</div><div class="xg-hand">${["carlos", "cocina", "mando"].map((c) => `<div class="xg-pk ${HAND.carlos.includes(c) ? "has" : "no"}" data-pkc="${c}">${card(c, "micro")}${HAND.carlos.includes(c) ? "" : "<em>No la tienes</em>"}</div>`).join("")}</div>`,
      abuela: `<div class="xg-t">Carlos le enseña una carta a Celia</div><div class="xg-recv">${back("mini")}</div><small class="xg-mut">¿Cuál? ¡Secreto! 🤫</small>`
    },
    cap: "🤫 Solo lo ve <b>quien ha hecho la sospecha</b>",
    cues: [(F) => {
      F.at(700, () => F.point(F.$('[data-pkc="mando"]'), "La tiene"));
      F.at(2300, () => {
        F.unpoint();
        F.$('[data-pkc="mando"]').classList.add("sent");
        F.sfx("secret");
        F.$("[data-fl]").classList.add("go");
        F.flyHTML(card("mando", "micro"), F.$('[data-pkc="mando"] .card'), F.$("[data-recv]"), { dur: 1300 }).finished.then(() => {
          F.$("[data-recv]").innerHTML = card("mando", "mini");
          F.$('[data-ph="celia"] .xg-t').textContent = "🤫 Carlos te enseña:";
          lightPh(F, "celia");
        }).catch(() => {
        });
      });
      F.at(4300, () => {
        phone(F, "abuela").classList.add("on");
        F.show("[data-cap]");
        F.sfx("whoosh");
      });
    }]
  }),
  scene({
    title: "Táchalo en la libreta",
    emoji: "✏️",
    on: "celia",
    pawns: { celia: 0 },
    mid: `<div class="xg-lib"><div class="xg-row3"><div data-hc="mando">${card("mando", "mini")}</div></div><div class="xg-sub">Ya sabe que <b>no</b> fue con el mando ✏️</div></div>`,
    ph: { celia: PH.nb(HAND.celia), carlos: PH.hand("carlos"), abuela: PH.hand("abuela") },
    cap: "📒 Lo que te enseñan, <b>táchalo</b>",
    cues: [(F) => {
      F.at(900, () => {
        F.$('[data-hc="mando"]').classList.add("xg-x");
        F.$('[data-ph="celia"] [data-nb="mando"]').classList.add("x", "flash");
        F.sfx("ding");
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "La lupa",
    emoji: "🔍",
    on: "carlos",
    pawns: { celia: 0 },
    mid: `<div class="xg-lupa t-lupa"><div class="xg-bigsq">🔍<b>Lupa</b></div><div class="xg-flow">${av("carlos")}<span class="xg-lens">🔍</span>${av("abuela")}</div>${flip("botijo", "", "data-spy")}</div>`,
    ph: {
      carlos: `<div class="xg-t">🔍 ¿A quién espías?</div><div class="xg-ch">${av("celia")} Celia</div><div class="xg-ch" data-sp="abuela">${av("abuela")} Abuela</div><div class="xg-recv" data-recv2></div>`
    },
    cap: "🔍 Lupa: miras <b>una carta</b> de quien quieras",
    cues: [(F) => {
      const t = walk(F, "carlos", [13, 14], 400, 650);
      F.at(t + 200, () => {
        F.$('.sp[data-i="14"]').classList.add("xg-hl");
        F.sfx("magic");
      });
      F.at(t + 1500, () => {
        F.$('[data-sp="abuela"]').classList.add("sel");
        F.sfx("blip");
      });
      F.at(t + 2600, () => {
        F.$("[data-spy]").classList.add("on");
        F.$("[data-recv2]").innerHTML = card("botijo", "micro");
        F.sfx("secret");
        F.show("[data-cap]");
      });
    }]
  }),
  scene({
    title: "Casillas especiales",
    emoji: "✨",
    pawns: { celia: 0, carlos: 14 },
    mid: `<div class="xg-sqs">${[["interrogatorio", 2], ["telefono", 4], ["mayordomo", 5], ["coco", 7], ["sospecha", 11], ["atajo", 13], ["trampa", 9], ["trivia", 3]].map(([k, i], n) => `<div class="xg-sq t-${k}" data-sqk="${i}" style="--i:${n}"><span>${SPACE_INFO[k].emoji}</span><b>${esc(k === "trivia" ? "Juegos 🎮" : SPACE_INFO[k].label)}</b><small>${esc(k === "trivia" ? "Para todos: ganan pistas" : SPACE_INFO[k].desc)}</small></div>`).join("")}</div>`,
    cap: "✨ Cada casilla dice <b>qué pasa</b> al caer en ella",
    cues: [(F) => {
      F.$$(".xg-sq").forEach((el, n) => F.at(300 + n * 900, () => {
        F.$$(".xg-sq.on").forEach((e) => e.classList.remove("on"));
        F.$$(".sp.xg-hl").forEach((e) => e.classList.remove("xg-hl"));
        el.classList.add("on");
        F.$(`.sp[data-i="${el.dataset.sqk}"]`).classList.add("xg-hl");
        F.sfx("tick");
      }));
      F.at(300 + 8 * 900, () => F.show("[data-cap]"));
    }]
  }),
  scene({
    title: "La pista del mayordomo",
    emoji: "🎩",
    pawns: { celia: 0, carlos: 14 },
    mid: `<div class="xg-butler"><div class="xg-hat">🎩</div>${flip("abanico", "", "data-bt")}<div class="tsay-b xg-bq" data-bq>«Les aseguro que <b>no se hizo con el abanico</b>»</div></div>`,
    ph: Object.fromEntries(PL.map((p) => [p, `<div class="xg-t">📒 Libreta</div><div class="nb xg-nb">${["hueso", "abanico", "mando", "botijo"].map((c) => row(c, p === "celia" && c === "mando")).join("")}</div>`])),
    cap: "🎩 Para todos: una carta que <b>NO</b> está en el sobre",
    cues: [(F) => {
      F.at(500, () => {
        F.$("[data-bt]").classList.add("on");
        F.sfx("magic");
      });
      F.show("[data-bq]", 1400);
      PL.forEach((p, i) => F.at(3e3 + i * 500, () => {
        F.$(`[data-ph="${p}"] [data-nb="abanico"]`).classList.add("x", "flash");
        phone(F, p).classList.add("on");
        F.sfx("ding");
      }));
      F.at(4800, () => F.show("[data-cap]"));
    }]
  }),
  scene({
    title: "¿Y si nadie tiene ninguna?",
    emoji: "😮",
    pawns: { celia: 0, carlos: 14 },
    on: "celia",
    mid: `<div class="xg-sug"><div class="xg-rbg">${roomImg("salon")}</div><div class="xg-tag">📍 Celia está en el salón</div>
      <div class="tsay">${av("celia")}<div class="tsay-b">«Creo que fue <b>Pau</b>, en <b>el salón</b>, con <b>el hueso de Coco</b>»</div></div>
      <div class="xg-row3">${SOL.map((c) => `<div class="xg-tri" data-tri="${c}">${card(c, "mini")}</div>`).join("")}</div><div class="stamp xg-stamp" data-stamp>¡MUY SOSPECHOSO!</div></div>`,
    ph: { carlos: `<div class="xg-no" data-no="carlos">✋<b>No tengo ninguna</b></div>`, abuela: `<div class="xg-no" data-no="abuela">✋<b>No tengo ninguna</b></div>` },
    cap: "🤔 ¿Nadie las tiene? <b>¡Seguro que están en el sobre!</b>",
    cues: [
      (F) => {
        F.$(".xg-tag").classList.remove("on");
        const t = walk(F, "celia", [1, 2, 3, 4, 5, 6], 200, 430);
        F.at(t, () => {
          F.$('.sp[data-i="6"]').classList.add("xg-hl");
          F.show(".xg-tag");
          F.show(".tsay");
          F.sfx("magic");
        });
        SOL.forEach((c, i) => F.at(t + 900 + i * 700, () => {
          F.show(`[data-tri="${c}"]`);
          F.sfx("blip");
        }));
      },
      (F) => {
        lightPh(F, null);
        F.at(300, () => {
          F.show('[data-no="carlos"]');
          phone(F, "carlos").classList.add("on");
          F.sfx("fail");
        });
        F.at(1300, () => {
          F.show('[data-no="abuela"]');
          phone(F, "abuela").classList.add("on");
          F.sfx("fail");
        });
        F.at(2400, () => {
          F.show("[data-stamp]");
          F.sfx("slam");
        });
        F.at(4200, () => {
          F.hide("[data-stamp]");
          F.$$(".xg-tri").forEach((t) => t.classList.add("glow"));
          F.show("[data-cap]");
        });
      }
    ]
  }),
  scene({
    title: "La acusación",
    emoji: "⚖️",
    pawns: { celia: 6, carlos: 14 },
    on: "celia",
    mid: `<div class="xg-acc"><div class="xg-accr">${envelope("shut full xg-enva")}<div class="xg-out">${SOL.map((c, i) => flip(c, "", `data-oc="${i}"`)).join("")}</div></div><div class="xg-win" data-win>✅ ¡CORRECTO! <b>Celia gana</b> 🏆</div><div class="xg-lose" data-lose>❌ Si fallas, quedas <b>eliminado</b> <small>(pero sigues enseñando tus cartas)</small></div></div>`,
    ph: { celia: `<div class="xg-t">⚖️ Acusar</div><div class="xg-pick">${SOL.map((c) => `<span data-ap="${c}">${icon(c)} ${esc(nm(c))}</span>`).join("")}</div><button class="xg-btn r" data-acc>⚖️ ¡Acuso!</button>` },
    cap: "⚖️ Acusa <b>solo cuando estés seguro</b>",
    cues: [
      (F) => {
        SOL.forEach((c, i) => F.at(400 + i * 600, () => {
          F.$(`[data-ap="${c}"]`).classList.add("on");
          F.sfx("blip");
        }));
        F.at(2400, () => {
          F.$("[data-acc]").classList.add("press");
          F.sfx("drum");
          F.$(".xg-enva").classList.add("open");
        });
        F.at(3200, () => F.$(".xg-enva").classList.remove("full"));
        SOL.forEach((c, i) => F.at(3300 + i * 600, () => {
          F.$(`[data-oc="${i}"]`).classList.add("out");
          F.sfx("whoosh");
        }));
        SOL.forEach((c, i) => F.at(5200 + i * 300, () => F.$(`[data-oc="${i}"]`).classList.add("on")));
        F.at(6300, () => {
          F.show("[data-win]");
          F.sfx("fanfare");
          F.confetti();
        });
      },
      (F) => {
        F.show("[data-lose]", 200);
        F.at(400, () => F.sfx("fail"));
        F.show("[data-cap]", 1500);
      }
    ]
  }),
  scene({
    title: "¡Ya saben jugar!",
    emoji: "🏁",
    pawns: { celia: 6, carlos: 14 },
    mid: `<div class="xg-sum">${[["🎲", "Tira el dado"], ["🤔", "Sospecha"], ["📒", "Tacha"], ["⚖️", "Acusa"]].map(([e, t], i) => `<div class="xg-st" data-st="${i}"><b class="n">${i + 1}</b><span>${e}</span><b>${t}</b></div>`).join("")}</div>`,
    ph: Object.fromEntries(PL.map((p) => [p, `<div class="xg-hello">${av(p)}<b>¡A jugar!</b><small>🔍</small></div>`])),
    cues: [(F) => {
      [0, 1, 2, 3].forEach((k, i) => F.at(500 + i * 1300, () => {
        F.show(`[data-st="${k}"]`);
        F.sfx("blip");
      }));
    }]
  })
];
export function runExplain({ box, then, tutorial, isActive = () => true, SFX = {}, caseTitle = "", pairs = false, quick = true, confetti = () => {
} }) {
  return runScenes({
    box,
    then,
    isActive,
    SFX,
    confetti,
    scenes: SCENES,
    lines: N.explain,
    cls: "xgbox",
    btnsTop: true,
    kick: (n, L) => `🕵️ Cómo se juega · ${caseTitle} · Paso ${n + 1} de ${L}`,
    skipLabel: "▶️ Empezar ya",
    extra: tutorial ? { label: "📖 Tutorial completo", fn: tutorial } : null,
    endWait: 12e3,
    note: `📱 Mientras, miren <b>sus cartas</b> en el móvil${pairs ? " (por parejas: <b>mismas cartas</b>)" : ""}${quick ? " · ⚡ Partida rápida" : ""}`
  });
}
export const EXPLAIN_STEPS = SCENES.length;
