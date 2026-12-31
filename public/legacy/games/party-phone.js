import { overPhone, teamChip, teamAvs, teamOf, team, P } from "./common.js";
import * as parchis from "./parchis-phone.js";
import * as oca from "./oca-phone.js";
import * as karaoke from "./karaoke-phone.js";
import * as dibuix from "./dibuix-phone.js";
import * as mimica from "./mimica-phone.js";
import * as tanques from "./tanques-phone.js";
import * as cartas from "./cartas-phone.js";
import * as conquista from "./conquista-phone.js";
import * as coche from "./coche-phone.js";
import * as dj from "./dj-phone.js";
const MODS = { dj, parchis, oca, karaoke, dibuix, mimica, cartas, tanques, conquista, coche };
function ctxFor(S, PH) {
  const pid = PH.pid;
  return {
    ...PH,
    s: S,
    pid,
    me: P(S, pid),
    my: S.myParty || {},
    myTeam: teamOf(S, pid),
    P: (id) => P(S, id),
    teamOf: (id) => teamOf(S, id),
    team: (id) => team(S, id),
    teamChip: (t, extra) => teamChip(S, t, PH.photos, extra),
    teamAvs: (t, cls) => teamAvs(S, t, PH.photos, cls)
  };
}
export function partyView(S, PH) {
  var _a;
  const M = MODS[(_a = S.party) == null ? void 0 : _a.kind];
  if (!M) return "";
  if (S.phase === "partyOver") return overPhone(S, PH.pid, PH.photos);
  if (!teamOf(S, PH.pid) && !M.open) return '<div class="center muted" style="margin-top:25vh">Esta partida ya ha empezado sin ti. ¡Mira la tele! 📺</div>';
  return M.view(S, ctxFor(S, PH));
}
export function partyBind(S, PH) {
  var _a, _b;
  const M = MODS[(_a = S.party) == null ? void 0 : _a.kind];
  if (!M || S.phase !== "party" || !teamOf(S, PH.pid) && !M.open) return;
  (_b = M.bind) == null ? void 0 : _b.call(M, S, ctxFor(S, PH));
}
