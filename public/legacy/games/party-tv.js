import { PARTY_INFO, overTV, teamChip, teamAvs, teamOf, team, P } from "./common.js";
import * as parchis from "./parchis-tv.js";
import * as oca from "./oca-tv.js";
import * as karaoke from "./karaoke-tv.js";
import * as dibuix from "./dibuix-tv.js";
import * as mimica from "./mimica-tv.js";
import * as tanques from "./tanques-tv.js";
import * as cartas from "./cartas-tv.js";
import * as conquista from "./conquista-tv.js";
export { PARTY_INFO };
import * as coche from "./coche-tv.js";
import * as dj from "./dj-tv.js";
const MODS = { dj, parchis, oca, karaoke, dibuix, mimica, cartas, tanques, conquista, coche };
let lastKind = null;
function ctxFor(s, BH) {
  const asked = BH._askedDraws || (BH._askedDraws = /* @__PURE__ */ new Set());
  return {
    ...BH,
    s,
    P: (id) => P(s, id),
    teamOf: (pid) => teamOf(s, pid),
    team: (id) => team(s, id),
    teamChip: (t, extra) => teamChip(s, t, BH.photos, extra),
    teamAvs: (t, cls) => teamAvs(s, t, BH.photos, cls),
    now: () => Date.now() + BH.clockOffset(),
    act: (op, extra = {}) => BH.net.act("g", { op, ...extra }),
    getDraws: (keys) => {
      const miss = keys.filter((k) => k && !(k in BH.drawCache) && !asked.has(k));
      if (miss.length && BH.net.connected) {
        miss.forEach((k) => asked.add(k));
        BH.net.send({ t: "getDraw", keys: miss });
      }
    }
  };
}
export function renderParty(s, prev, BH, force = false, tick = false) {
  var _a, _b;
  const root = BH.$("#party");
  const M = MODS[(_a = s.party) == null ? void 0 : _a.kind];
  if (!M || !root) return;
  if (lastKind !== s.party.kind + ":" + s.games) {
    const was = MODS[String(lastKind).split(":")[0]];
    if (was && was !== M) (_b = was.stop) == null ? void 0 : _b.call(was);
    root.innerHTML = "";
    root._key = "";
    lastKind = s.party.kind + ":" + s.games;
  }
  const ctx = ctxFor(s, BH);
  if (s.phase === "partyOver") {
    if (tick) return;
    const body = M.overBody ? M.overBody(s, ctx) : "";
    const key = "over:" + s.games + ":" + body.length;
    if (root._key !== key || force) {
      root._key = key;
      root.innerHTML = overTV(s, BH.photos, body);
      root.querySelector("#ptAgain").onclick = () => BH.net.act("restart");
      if (!prev || prev.phase !== "partyOver") {
        BH.SFX.fanfare();
        BH.confetti();
        BH.playOnce("victory");
      }
    }
    return;
  }
  if (tick && !M.tick) return;
  M.render(s, prev, root, ctx, { force, tick });
}
export function partyMusic(s) {
  var _a;
  const M = MODS[(_a = s.party) == null ? void 0 : _a.kind];
  if (s.phase === "partyOver") return "lobby";
  return (M == null ? void 0 : M.music) ? M.music(s) : "ambient";
}
export function stopParty() {
  var _a;
  for (const M of Object.values(MODS)) (_a = M.stop) == null ? void 0 : _a.call(M);
  lastKind = null;
}
