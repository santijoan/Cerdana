import { SUSPECTS, ITEMS, ROOMS, CARD, SPACE_INFO, SPACE_ORDER } from "./shared/data.js";
import { esc, avatar, cardHTML } from "./shared/client.js";
import { faceSVG } from "./shared/faces.js";
import { roomImg } from "./shared/rooms.js";
import { N } from "./shared/narration.js";
import { say, stopVoice, isSpeaking, audioPrefs } from "./tv-audio.js";
const CELIA = "celia", CARLOS = "carlos", ABUELA = "abuela";
const HANDS = { celia: ["laura", "hab3", "aceitera"], carlos: ["mando", "joan", "hab1"], abuela: ["barbara", "botijo", "hab2"] };
const SOL = ["pau", "salon", "hueso"];
const nm = (id) => {
  var _a;
  return ((_a = CARD[id]) == null ? void 0 : _a.short) || id;
};
const EX_GAME = ["celia", "carlos", "abuela", "laura", "pau", "coco", "joan", "barbara", "hab3", "cocina", "salon", "hab1", "hab2", "entrada", "aceitera", "mando", "hueso", "botijo", "abanico", "gafas"];
const card = (id, cls = "") => cardHTML(id, { cls });
const back = (cls = "") => `<div class="tback ${cls}"><span>?</span></div>`;
const av = (id, cls = "") => avatar(id, null, cls);
const pips = (v) => {
  const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v];
  return `<div class="tdie">${Array.from({ length: 9 }, (_, i) => `<i class="${P.includes(i + 1) ? "on" : ""}"></i>`).join("")}</div>`;
};
const phone = (who, inner, cls = "") => `<div class="tph ${cls}" style="--c:${CARD[who].color}"><div class="tph-top">${av(who)}<b>${esc(nm(who))}</b><i class="tph-ic">📱</i></div><div class="tph-scr">${inner}</div></div>`;
const envelope = (cls = "") => `<div class="tenv ${cls}"><div class="tenv-back"></div><div class="tenv-in">${[0, 1, 2].map((i) => back("e" + i)).join("")}</div><div class="tenv-front"><i class="lock">🔒</i>SOBRE SECRETO</div></div>`;
const nbIcon = (id) => CARD[id].kind === "suspect" ? `<span class="nb-f">${faceSVG(id)}</span>` : `<span class="nb-e">${CARD[id].emoji}</span>`;
const nbRow = (id, cls = "") => `<div class="nb-i ${cls}" data-nb="${id}">${nbIcon(id)}<span class="nb-n">${esc(nm(id))}</span></div>`;
const bubble = (who, html, cls = "") => `<div class="tsay ${cls}">${av(who)}<div class="tsay-b">${html}</div></div>`;
const SCENES = [
  {
    title: "¿Qué ha pasado?",
    emoji: "🕵️",
    render: () => `<div class="s1">
      <div class="s1-piles">${[["suspect", "¿Quién?", ["abuela", "pau", "laura"], "p-sus"], ["room", "¿Dónde?", ["cocina", "salon", "hab1"], "p-room"], ["item", "¿Con qué?", ["abanico", "hueso", "mando"], "p-item"]].map(([k, lab, ids, c]) => `
        <div class="pile ${c}" data-k="${k}"><div class="pile-l">${lab}</div><div class="pile-c">${ids.map((id, i) => `<div class="pc pc${i}">${card(id)}</div>`).join("")}<div class="pc-top">${back()}</div></div></div>`).join("")}</div>
      <div class="s1-arrow">➜</div>
      <div class="s1-env">${envelope()}<div class="s1-q">¿?</div></div>
      <div class="tcap" data-cap>🎯 El objetivo: adivinar las <b>3 cartas</b> del sobre</div></div>`,
    cues: [
      (F) => {
        F.show(".pile", 250);
      },
      (F) => {
        F.flash(".pile-l", 400);
      },
      (F) => {
        F.$$(".pc-top").forEach((el, i) => {
          F.at(200 + i * 300, () => {
            el.classList.add("on");
            F.sfx("blip");
          });
          F.at(1500 + i * 900, () => {
            F.sfx("whoosh");
            F.flyEl(el, F.$(".tenv-in .e" + i), { dur: 1e3, scale: 0.6, rot: (i - 1) * 8 }).finished.then(() => {
              el.style.visibility = "hidden";
              F.$(".tenv-in .e" + i).classList.add("on");
            }).catch(() => {
            });
          });
        });
        F.at(4500, () => {
          F.$(".tenv").classList.add("shut");
          F.sfx("magic");
          F.$(".s1-q").classList.add("on");
        });
        F.at(5200, () => F.show("[data-cap]"));
      }
    ]
  },
  {
    title: "Se reparten las cartas",
    emoji: "🃏",
    render: () => `<div class="s2">
      <div class="s2-top"><div class="s2-env">${envelope("shut mini full")}<small>Solución escondida</small></div><div class="s2-deck">${back("d1")}${back("d2")}${back("d3")}<small>Las demás cartas</small></div></div>
      <div class="s2-phones">${[CELIA, CARLOS, ABUELA].map((p) => phone(p, `<div class="hand">${HANDS[p].map((c) => `<div class="slotc" data-slot="${p}-${c}">${card(c, "mini")}</div>`).join("")}<div class="more">+5 más</div></div>`)).join("")}</div>
      <div class="tcap" data-cap>✋ Si una carta la tiene alguien, <b>NO está en el sobre</b></div></div>`,
    cues: [
      (F) => {
        const order = [0, 1, 2].flatMap((k) => [CELIA, CARLOS, ABUELA].map((p) => `${p}-${HANDS[p][k]}`));
        order.forEach((key, i) => F.at(300 + i * 380, () => {
          const slot = F.$(`[data-slot="${key}"]`);
          F.sfx("tick");
          F.flyHTML(back(), F.$(".s2-deck .d3"), slot, { dur: 650 }).finished.then(() => {
            slot.classList.add("in");
          }).catch(() => {
          });
        }));
        F.at(300 + order.length * 380 + 500, () => F.$$(".more").forEach((m) => m.classList.add("on")));
      },
      (F) => {
        F.show("[data-cap]");
        F.at(700, () => {
          const s = F.$('[data-slot="carlos-mando"]');
          s.classList.add("nope");
          F.sfx("ding");
        });
      }
    ]
  },
  {
    title: "Tu libreta de detective",
    emoji: "📒",
    render: () => `<div class="s3">
      <div class="s3-hand"><div class="s3-l">Las cartas de Celia</div>${HANDS.celia.map((c) => `<div class="s3-c" data-hc="${c}">${card(c, "mini")}</div>`).join("")}</div>
      ${phone(CELIA, `<div class="nb"><div class="nb-h"><span>📒 Mi libreta de detective</span></div><div class="nb-cols">${[["¿Quién?", SUSPECTS.filter((x) => EX_GAME.includes(x.id))], ["¿Dónde?", ROOMS.filter((x) => EX_GAME.includes(x.id))], ["¿Con qué?", ITEMS.filter((x) => EX_GAME.includes(x.id))]].map(([t, L]) => `<div class="nb-col"><div class="nb-t">${t}</div>${L.map((x) => nbRow(x.id)).join("")}</div>`).join("")}</div></div>`, "wide")}
      <div class="tcap" data-cap>✏️ Lo que ya sabes sale <b>tachado</b></div></div>`,
    cues: [
      (F) => {
        F.show(".tph", 200);
        F.at(600, () => F.point(F.$(".nb-h span"), "En tu móvil", "right"));
      },
      (F) => {
        F.unpoint();
        HANDS.celia.forEach((c, i) => F.at(1e3 + i * 1300, () => {
          F.$(`[data-hc="${c}"]`).classList.add("hl");
          F.$(`[data-nb="${c}"]`).classList.add("x");
          F.sfx("blip");
        }));
        F.at(1e3 + 3 * 1300, () => F.show("[data-cap]"));
      }
    ]
  },
  {
    title: "Tu turno: tira el dado",
    emoji: "🎲",
    render: () => {
      const sq = ["pregunta", "suerte", "trivia", "reflejos"];
      return `<div class="s4">
        ${phone(CELIA, `<div class="s4-scr"><div class="s4-t">¡Te toca!</div><div class="s4-die">${pips(6)}</div><button class="s4-btn">🎲 Tirar el dado</button></div>`)}
        <div class="s4-board"><div class="strip">
          <div class="sq start" data-sq="0"><span class="e">🚶</span><span class="l">Salida</span></div>
          ${sq.map((t, i) => `<div class="sq t-${t}" data-sq="${i + 1}"><span class="e">${SPACE_INFO[t].emoji}</span><span class="l">${esc(SPACE_INFO[t].label)}</span><b class="n">${i + 1}</b></div>`).join("")}
          <div class="sq room" data-sq="5"><div class="sq-img">${roomImg("cocina")}</div><span class="l">🍳 Cocina</span><b class="n">4</b></div>
        </div><div class="tpawn" style="--c:${CARD.celia.color}">${av(CELIA)}</div></div>
        <div class="tcap" data-cap>🎲 Sacas un 6 y la cocina está a 4 ➜ <b>¡entras igual!</b></div></div>`;
    },
    cues: [
      (F) => {
        F.pawnTo(0, true);
        F.at(1200, () => F.point(F.$(".s4-btn"), "Toca aquí"));
        F.at(2600, () => {
          F.unpoint();
          F.$(".s4-btn").classList.add("press");
          F.$(".s4-die").classList.add("roll");
          F.sfx("dice");
        });
        F.at(3700, () => {
          F.$(".s4-die").classList.add("done");
          F.sfx("ding");
        });
      },
      (F) => {
        [1, 2, 3, 5].forEach((k, i) => F.at(200 + i * 600, () => {
          F.pawnTo(k);
          F.sfx("tick");
        }));
        F.at(200 + 4 * 600 + 200, () => {
          F.$(".sq.room").classList.add("on");
          F.sfx("magic");
          F.show("[data-cap]");
        });
      }
    ]
  },
  {
    title: "La sospecha",
    emoji: "🤔",
    render: () => `<div class="s5 roomscene"><div class="rs-bg">${roomImg("cocina")}</div><div class="rs-tag">📍 Celia está en la cocina</div>
      ${bubble(CELIA, "«Creo que fue <b>Carlos</b>, en <b>la cocina</b>, con <b>el mando de la tele</b>»", "big")}
      <div class="trio">${[["carlos", "¿Quién?"], ["cocina", "¿Dónde?"], ["mando", "¿Con qué?"]].map(([c, l]) => `<div class="tri" data-tri="${c}"><div class="tri-l">${l}</div>${card(c)}</div>`).join("")}</div>
      <div class="tcap" data-cap>📍 El sitio es siempre <b>la habitación donde estás</b></div></div>`,
    cues: [
      (F) => {
        F.show(".rs-tag", 200);
      },
      (F) => {
        F.show(".tsay");
        ["carlos", "cocina", "mando"].forEach((c, i) => F.at(1200 + i * 1100, () => {
          F.show(`[data-tri="${c}"]`);
          F.sfx("blip");
        }));
      },
      (F) => {
        F.show("[data-cap]");
        F.at(400, () => {
          F.$('[data-tri="cocina"]').classList.add("hl", "flash");
          F.sfx("ding");
        });
      }
    ]
  },
  {
    title: "Enseñar una carta en secreto",
    emoji: "🤫",
    render: () => `<div class="s6">
      <div class="s6-order"><span class="o">${av(CELIA)} Celia</span><i>➜</i><span class="o" data-o="carlos">${av(CARLOS)} Carlos</span><i>➜</i><span class="o" data-o="abuela">${av(ABUELA)} Abuela</span>
        <span class="s6-sug">${["carlos", "cocina", "mando"].map((c) => card(c, "micro")).join("")}</span></div>
      <div class="s6-row">
        ${phone(CELIA, `<div class="s6-recv"><div class="s6-wait">Esperando…</div><div class="s6-slot" data-recv></div><div class="nb mini">${["carlos", "cocina", "mando"].map((c) => nbRow(c)).join("")}</div></div>`, "p-celia")}
        ${phone(CARLOS, `<div class="s6-pick"><div class="s6-q">¿Qué carta le enseñas a Celia?</div><div class="s6-cards">${["carlos", "cocina", "mando"].map((c) => `<div class="pk ${HANDS.carlos.includes(c) ? "has" : "no"}" data-pk="${c}">${card(c, "mini")}${HANDS.carlos.includes(c) ? "" : "<em>No la tienes</em>"}</div>`).join("")}</div></div>`, "p-carlos")}
        <div class="s6-others">${phone(ABUELA, `<div class="s6-see"><div>Carlos le ha enseñado<br>una carta a Celia</div>${back("mid")}<small>¿Cuál? ¡Secreto! 🤫</small></div>`, "p-abu")}</div>
      </div>
      <div class="tcap" data-cap>🤫 Solo lo ve <b>quien ha hecho la sospecha</b></div></div>`,
    cues: [
      (F) => {
        F.at(300, () => {
          F.$('[data-o="carlos"]').classList.add("on");
          F.point(F.$('[data-o="carlos"]'));
          F.sfx("blip");
        });
      },
      (F) => {
        F.unpoint();
        F.$(".p-carlos").classList.add("on");
        F.at(1500, () => F.point(F.$('[data-pk="mando"]'), "La tiene"));
        F.at(3200, () => {
          F.unpoint();
          F.$('[data-pk="mando"]').classList.add("sent");
          F.sfx("secret");
          F.flyHTML(card("mando", "mini"), F.$('[data-pk="mando"] .card'), F.$("[data-recv]"), { dur: 1300 }).finished.then(() => {
            F.$("[data-recv]").innerHTML = card("mando", "mini");
            F.$(".s6-wait").textContent = "🤫 Carlos te enseña:";
            F.$(".p-celia").classList.add("on");
          }).catch(() => {
          });
        });
      },
      (F) => {
        F.$(".p-abu").classList.add("on");
        F.show(".s6-see");
        F.sfx("whoosh");
        F.show("[data-cap]", 1200);
      },
      (F) => {
        F.at(600, () => {
          F.$('.s6-recv [data-nb="mando"]').classList.add("x");
          F.sfx("ding");
          F.$('.s6-recv [data-nb="mando"]').classList.add("flash");
        });
      }
    ]
  },
  {
    title: "¿Y si nadie tiene ninguna?",
    emoji: "😮",
    render: () => `<div class="s7 roomscene"><div class="rs-bg">${roomImg("salon")}</div><div class="rs-tag on">📍 Celia está en el salón</div>
      ${bubble(CELIA, "«Creo que fue <b>Pau</b>, en <b>el salón</b>, con <b>el hueso de Coco</b>»")}
      <div class="trio">${SOL.map((c) => `<div class="tri" data-tri="${c}">${card(c)}</div>`).join("")}</div>
      <div class="s7-no">${[CARLOS, ABUELA].map((p) => `<div class="s7-n" data-no="${p}">${av(p)}<b class="lbl">✋ No tengo ninguna</b></div>`).join("")}</div>
      <div class="stamp" data-stamp>¡MUY SOSPECHOSO!</div>
      <div class="tcap" data-cap>🤔 ¿Estarán en el sobre? <b>¡Seguramente sí!</b></div></div>`,
    cues: [
      (F) => {
        F.show(".tsay", 300);
        SOL.forEach((c, i) => F.at(1600 + i * 900, () => {
          F.show(`[data-tri="${c}"]`);
          F.sfx("blip");
        }));
      },
      (F) => {
        F.at(200, () => {
          F.show('[data-no="carlos"]');
          F.sfx("fail");
        });
        F.at(1300, () => {
          F.show('[data-no="abuela"]');
          F.sfx("fail");
        });
        F.at(2500, () => {
          F.show("[data-stamp]");
          F.sfx("slam");
          F.$$(".s7 .tri").forEach((t) => t.classList.add("glow"));
        });
      },
      (F) => {
        F.hide("[data-stamp]");
        F.show("[data-cap]", 200);
      }
    ]
  },
  {
    title: "Casillas especiales y pistas",
    emoji: "✨",
    render: () => `<div class="s8">
      <div class="s8-sq">${SPACE_ORDER.map((k) => `<div class="sq big t-${k}" data-sp="${k}"><span class="e">${SPACE_INFO[k].emoji}</span><span class="l">${esc(SPACE_INFO[k].label)}</span><small>${esc(SPACE_INFO[k].desc)}</small></div>`).join("")}</div>
      <div class="s8-flow">
        <div class="fl" data-fl="1"><i class="big">🔍</i>Consigues una pista</div><i data-fl="2">➜</i>
        <div class="fl" data-fl="3"><i class="big">🧑🚪🔪</i>Eliges: ¿quién, dónde o con qué?</div><i data-fl="4">➜</i>
        <div class="fl spy" data-fl="5">${av(CELIA)}<i class="lupa">🔍</i><div class="s8-flip"><div class="f-b">${back("mini")}</div><div class="f-f">${card("botijo", "mini")}</div></div><small>Espías un objeto de la Abuela</small></div>
      </div></div>`,
    cues: [
      (F) => {
        SPACE_ORDER.slice(0, 4).forEach((k, i) => F.at(200 + i * 500, () => {
          F.show(`[data-sp="${k}"]`);
          F.sfx("blip");
        }));
        F.at(800, () => F.point(F.$('[data-sp="lupa"]'), "Lupa"));
        F.at(3200, () => F.point(F.$('[data-sp="interrogatorio"]'), "Interrogatorio"));
      },
      (F) => {
        F.unpoint();
        SPACE_ORDER.slice(4).forEach((k, i) => F.at(200 + i * 300, () => {
          F.show(`[data-sp="${k}"]`);
          F.sfx("tick");
        }));
        F.at(900, () => F.point(F.$('[data-sp="telefono"]'), "¿Está en el sobre?"));
      },
      (F) => {
        F.unpoint();
        [1, 2, 3, 4, 5].forEach((k, i) => F.at(200 + i * 500, () => F.show(`[data-fl="${k}"]`)));
        F.at(3e3, () => {
          F.$(".s8-flip").classList.add("on");
          F.sfx("secret");
        });
      }
    ]
  },
  {
    title: "Las pistas del mayordomo",
    emoji: "🎩",
    render: () => `<div class="s8b">
      <div class="s8b-top"><div class="s8b-hat">🎩</div><div class="s8b-card"><div class="f-b">${back()}</div><div class="f-f">${card("abanico")}</div></div><div class="s8b-say">«Les aseguro que <b>no se hizo con el abanico</b>»</div></div>
      <div class="s8b-phones">${[CELIA, CARLOS, ABUELA].map((p) => phone(p, `<div class="nb mini">${["hueso", "abanico", "mando"].map((c) => nbRow(c)).join("")}</div>`)).join("")}</div>
      <div class="tcap" data-cap>🎩 Una carta que <b>NO</b> está en el sobre, <b>para todos</b></div></div>`,
    cues: [
      (F) => {
        F.at(400, () => {
          F.$(".s8b-card").classList.add("on");
          F.sfx("magic");
        });
        F.show(".s8b-say", 1400);
      },
      (F) => {
        F.$$('[data-nb="abanico"]').forEach((el, i) => F.at(300 + i * 350, () => {
          el.classList.add("x", "flash");
          F.sfx("ding");
        }));
        F.show("[data-cap]", 1600);
      }
    ]
  },
  {
    title: "La acusación",
    emoji: "⚖️",
    render: () => `<div class="s9">
      ${phone(CELIA, `<div class="s9-acc"><div class="s9-t">⚖️ Acusar</div>${SOL.map((c) => `<div class="s9-p" data-ap="${c}">${nbIcon(c)}<b>${esc(nm(c))}</b><i class="ok">✔</i></div>`).join("")}<button class="s9-go">¡Acuso!</button></div>`)}
      <div class="s9-mid">${envelope("shut big full")}<div class="s9-out">${SOL.map((c) => `<div class="s9-c" data-oc="${c}"><div class="f-b">${back()}</div><div class="f-f">${card(c)}</div></div>`).join("")}</div>
        <div class="s9-win" data-win>✅ ¡CORRECTO! <b>Celia gana</b> 🏆</div></div>
      <div class="s9-lose" data-lose><div class="s9-x">❌</div><b>Si fallas…</b><span>quedas <b>eliminado</b></span><small>pero sigues enseñando tus cartas a los demás</small></div>
    </div>`,
    cues: [
      (F) => {
        F.at(800, () => F.point(F.$(".s9-t"), "Desde el móvil", "right"));
      },
      (F) => {
        F.unpoint();
        SOL.forEach((c, i) => F.at(300 + i * 700, () => {
          F.$(`[data-ap="${c}"]`).classList.add("on");
          F.sfx("blip");
        }));
        F.at(2600, () => {
          F.$(".s9-go").classList.add("press");
          F.sfx("drum");
          F.$(".tenv").classList.add("open");
        });
        F.at(3500, () => F.$(".tenv").classList.remove("full"));
        SOL.forEach((c, i) => F.at(3600 + i * 700, () => {
          F.$(`[data-oc="${c}"]`).classList.add("out");
          F.sfx("whoosh");
        }));
        SOL.forEach((c, i) => F.at(5900 + i * 300, () => F.$(`[data-oc="${c}"]`).classList.add("flip")));
        F.at(6900, () => {
          F.show("[data-win]");
          F.sfx("fanfare");
          F.confetti();
        });
      },
      (F) => {
        F.show("[data-lose]", 300);
        F.at(500, () => F.sfx("fail"));
      }
    ]
  },
  {
    title: "¡Ya sabéis jugar!",
    emoji: "🏁",
    render: () => `<div class="s10">
      <div class="s10-q"><span class="q-sus">¿Quién?</span>·<span class="q-room">¿Dónde?</span>·<span class="q-item">¿Con qué?</span></div>
      <div class="s10-steps">${[["🎲", "Tira el dado", "y entra en una habitación"], ["🤔", "Sospecha", "quién, dónde y con qué"], ["📒", "Tacha", "lo que te enseñan"], ["⚖️", "Acusa", "cuando estés seguro"]].map(([e, t, d], i) => `<div class="st" data-st="${i}"><b class="num">${i + 1}</b><span class="e">${e}</span><b>${t}</b><small>${d}</small></div>`).join("")}</div>
      <button class="btn big s10-go" data-go>¡A jugar! 🔍</button></div>`,
    cues: [
      (F) => {
        [0, 1, 2, 3].forEach((k, i) => F.at(400 + i * 1200, () => {
          F.show(`[data-st="${k}"]`);
          F.sfx("blip");
        }));
      },
      (F) => {
        F.show("[data-go]", 300);
        F.at(400, () => F.sfx("magic"));
      }
    ]
  }
];
export function runTutorial({ box, then, isActive = () => true, SFX = {}, confetti = () => {
}, onDone = () => {
} }) {
  return runScenes({ box, then, isActive, SFX, confetti, onDone, scenes: SCENES, lines: N.tutorial, kick: (n, L) => `📖 Cómo se juega · Paso ${n + 1} de ${L}` });
}
export function runScenes({ box, then, isActive = () => true, SFX = {}, confetti = () => {
}, onDone = () => {
}, scenes: SCENES2, lines: LINES, kick = (n, L) => `Paso ${n + 1} de ${L}`, skipLabel = "Saltar las instrucciones ⏭️", extra = null, note = "", endWait = 6e3, cls = "", onClose = () => {
}, btnsTop = false }) {
  let idx = 0, timers = [], alive = true, lineTok = 0, endAt = 0, cdTimer = null;
  const clear = () => {
    timers.forEach(clearTimeout);
    timers = [];
    lineTok++;
    endAt = 0;
  };
  const at = (ms, fn) => {
    endAt = Math.max(endAt, Date.now() + ms);
    const t = setTimeout(() => {
      if (alive) try {
        fn();
      } catch (e) {
        console.warn("tutorial", e);
      }
    }, ms);
    timers.push(t);
  };
  box.classList.remove("hidden");
  box.classList.add("tut");
  if (cls) box.classList.add(...cls.split(" "));
  const side = `${extra ? `<button class="btn ghost" id="tutExtra">${extra.label}</button>` : ""}<button class="btn ${btnsTop ? "" : "ghost"}" id="htSkip">${skipLabel}</button>`;
  box.innerHTML = `<div class="tut-head"><div class="tut-ht"><div class="ht-kick" id="tutKick"></div><h1 class="title-font gold" id="tutTitle"></h1></div>${btnsTop ? `<div class="tut-hb">${side}</div>` : ""}</div>
    <div class="tut-stage" id="tutStage"></div>
    <div class="tut-foot">
      <div class="tut-say"><div class="tut-mic">🎩</div><p id="tutText"></p>${note ? `<div class="tut-note">${note}</div>` : ""}</div>
      <div class="tut-nav"><button class="btn ghost" id="tutPrev">◀ Anterior</button><div class="ht-dots" id="tutDots"></div><button class="btn" id="tutNext">Siguiente ▶</button>${btnsTop ? "" : side}</div>
    </div><div class="tut-fx" id="tutFx"></div>`;
  const $ = (s) => box.querySelector(s);
  const stage = $("#tutStage"), fx = $("#tutFx");
  const rel = (el) => {
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  let pointer = null;
  const F = {
    at,
    rel,
    stage,
    box,
    $: (s) => stage.querySelector(s) || document.createElement("div"),
    $$: (s) => [...stage.querySelectorAll(s)],
    sfx: (n) => {
      var _a;
      try {
        (_a = SFX[n]) == null ? void 0 : _a.call(SFX);
      } catch {
      }
    },
    confetti: () => {
      try {
        confetti();
      } catch {
      }
    },
    show: (s, delay = 0) => at(delay, () => stage.querySelectorAll(s).forEach((e) => e.classList.add("on"))),
    hide: (s) => stage.querySelectorAll(s).forEach((e) => e.classList.remove("on")),
    flash: (s, delay = 0) => at(delay, () => stage.querySelectorAll(s).forEach((e, i) => setTimeout(() => e.classList.add("flash"), i * 500))),
    // mou un element fins a un altre (Web Animations)
    flyEl(el, to, { dur = 900, scale = 1, rot = 0 } = {}) {
      const a = rel(el), b = rel(to);
      const dx = b.x + b.w / 2 - (a.x + a.w / 2), dy = b.y + b.h / 2 - (a.y + a.h / 2);
      return el.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy - 60}px) scale(${(1 + scale) / 2}) rotate(${rot / 2}deg)`, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${rot}deg)`, opacity: 0.9 }], { duration: dur, easing: "ease-in-out", fill: "forwards" });
    },
    // crea una còpia que vola d'un element a un altre
    flyHTML(html, from, to, { dur = 800 } = {}) {
      const a = rel(from), b = rel(to);
      const d = document.createElement("div");
      d.className = "tfly";
      d.innerHTML = html;
      Object.assign(d.style, { left: a.x + "px", top: a.y + "px", width: a.w + "px", height: a.h + "px" });
      fx.append(d);
      const s = b.w / a.w, dx = b.x + b.w / 2 - (a.x + a.w / 2), dy = b.y + b.h / 2 - (a.y + a.h / 2);
      const an = d.animate([{ transform: "none" }, { transform: `translate(${dx / 2}px, ${dy / 2 - 80}px) scale(${(1 + s) / 2 * 1.1}) rotate(-6deg)` }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: dur, easing: "ease-in-out", fill: "forwards" });
      an.finished.then(() => d.remove()).catch(() => d.remove());
      return an;
    },
    point(el, label = "", side2 = "") {
      F.unpoint();
      if (!el || !el.isConnected) return;
      const r = rel(el);
      pointer = document.createElement("div");
      pointer.className = "tpoint";
      if (side2 === "right") {
        pointer.classList.add("side");
        pointer.innerHTML = `<span class="h">👈</span>${label ? `<span class="t">${esc(label)}</span>` : ""}`;
        Object.assign(pointer.style, { left: r.x + r.w + 8 + "px", top: r.y + r.h / 2 + "px" });
        fx.append(pointer);
        return;
      }
      pointer.innerHTML = `<span class="h">👆</span>${label ? `<span class="t">${esc(label)}</span>` : ""}`;
      const low = r.y + r.h > box.clientHeight * 0.62;
      if (low) {
        pointer.classList.add("up");
        pointer.innerHTML = `${label ? `<span class="t">${esc(label)}</span>` : ""}<span class="h">👇</span>`;
      }
      Object.assign(pointer.style, { left: r.x + r.w / 2 + "px", top: (low ? r.y : r.y + r.h) + "px" });
      fx.append(pointer);
    },
    unpoint() {
      pointer == null ? void 0 : pointer.remove();
      pointer = null;
    },
    pawnTo(k, instant = false) {
      const sq = stage.querySelector(`[data-sq="${k}"]`), pw = stage.querySelector(".tpawn"), bd = stage.querySelector(".s4-board");
      if (!sq || !pw || !bd) return;
      const a = sq.getBoundingClientRect(), b = bd.getBoundingClientRect();
      pw.style.transition = instant ? "none" : "";
      pw.style.left = a.left - b.left + a.width / 2 + "px";
      pw.style.top = a.top - b.top + a.height / 2 + "px";
      pw.classList.remove("hop");
      void pw.offsetWidth;
      if (!instant) pw.classList.add("hop");
    }
  };
  const close = (fn) => {
    if (!alive) return;
    alive = false;
    clear();
    F.unpoint();
    stopVoice();
    clearInterval(cdTimer);
    clearInterval(watch);
    document.removeEventListener("keydown", onKey);
    box.classList.add("hidden");
    box.classList.remove("tut");
    if (cls) box.classList.remove(...cls.split(" "));
    box.innerHTML = "";
    fn();
  };
  const finish = () => close(() => {
    onDone();
    then();
  });
  const watch = setInterval(() => {
    if (alive && !isActive()) close(onClose);
  }, 1e3);
  const onKey = (e) => {
    if (e.key === "ArrowRight") go(idx + 1);
    else if (e.key === "ArrowLeft") go(idx - 1);
    else if (e.key === "Escape") finish();
  };
  document.addEventListener("keydown", onKey);
  $("#htSkip").onclick = () => {
    F.sfx("ding");
    finish();
  };
  if (extra) $("#tutExtra").onclick = () => close(extra.fn);
  $("#tutPrev").onclick = () => go(idx - 1);
  $("#tutNext").onclick = () => go(idx + 1);
  const est = (t) => 1100 + t.length * 60;
  function speakLines(lines, cues, done) {
    const tok = lineTok;
    let k = 0;
    const next = () => {
      var _a;
      if (!alive || tok !== lineTok) return;
      if (k >= lines.length) return done();
      const t = lines[k], i = k++;
      $("#tutText").innerHTML = esc(t);
      $("#tutText").classList.remove("in");
      void $("#tutText").offsetWidth;
      $("#tutText").classList.add("in");
      try {
        (_a = cues[i]) == null ? void 0 : _a.call(cues, F);
      } catch (e) {
        console.warn("tutorial", e);
      }
      const t0 = Date.now(), min = Math.min(est(t) * 0.5, 2500), max = est(t) * 2.2 + 4e3;
      let heard = false;
      if (audioPrefs.voice) say(t);
      const poll = () => {
        if (!alive || tok !== lineTok) return;
        const el = Date.now() - t0;
        if (isSpeaking()) heard = true;
        const fin = heard ? !isSpeaking() && el > min : el > (audioPrefs.voice && el < 900 ? Infinity : est(t));
        if (fin || el > max) return void at(heard ? 450 : 200, next);
        at(200, poll);
      };
      at(250, poll);
    };
    next();
  }
  function go(n) {
    var _a, _b;
    if (!alive) return;
    if (!isActive()) return finish();
    if (n < 0) n = 0;
    if (n >= SCENES2.length) return finish();
    clear();
    F.unpoint();
    stopVoice();
    fx.innerHTML = "";
    clearInterval(cdTimer);
    $("#htSkip").classList.remove("pulse");
    idx = n;
    const sc = SCENES2[n];
    $("#tutKick").textContent = kick(n, SCENES2.length);
    $("#tutTitle").textContent = `${sc.emoji} ${sc.title}`;
    $("#tutDots").innerHTML = SCENES2.map((_, k) => `<span class="${k === n ? "on" : k < n ? "past" : ""}"></span>`).join("");
    $("#tutPrev").disabled = n === 0;
    $("#tutNext").textContent = n === SCENES2.length - 1 ? "¡A jugar! ▶" : "Siguiente ▶";
    stage.className = "tut-stage sc" + (n + 1);
    stage.innerHTML = sc.render();
    (_a = stage.querySelector("[data-go]")) == null ? void 0 : _a.addEventListener("click", finish);
    F.sfx("blip");
    const lines = LINES[n] || [];
    try {
      (_b = sc.setup) == null ? void 0 : _b.call(sc, F);
    } catch (e) {
      console.warn("tutorial", e);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      var _a2;
      if (!alive || idx !== n) return;
      try {
        (_a2 = sc.place) == null ? void 0 : _a2.call(sc, F);
      } catch (e) {
        console.warn("tutorial", e);
      }
      speakLines(lines, sc.cues || [], () => {
        const last = n === SCENES2.length - 1;
        if (!last) return at(Math.max(1800, endAt - Date.now() + 1500), () => go(n + 1));
        const end = Date.now() + Math.max(endWait, endAt - Date.now() + 1500);
        $("#htSkip").classList.add("pulse");
        const lab = $("#tutNext");
        const upd = () => {
          const l = Math.ceil((end - Date.now()) / 1e3);
          lab.textContent = `¡A jugar! (${Math.max(0, l)}) ▶`;
          if (l <= 0) finish();
        };
        upd();
        cdTimer = setInterval(() => {
          if (alive && idx === n) upd();
          else clearInterval(cdTimer);
        }, 500);
      });
    }));
  }
  stopVoice();
  go(0);
  return { finish, go: (n) => go(n) };
}
