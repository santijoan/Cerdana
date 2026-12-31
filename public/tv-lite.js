// Modo TV ligera: per als navegadors de les Smart TV (poca CPU/GPU). Sense neu ni desenfocaments,
// animacions mínimes i menys fotogrames als jocs de canvas. S'activa sol en una tele o en un aparell lent,
// i es pot forçar amb el botó 🪶 de la barra (es recorda a localStorage.tvLite: '1' sí, '0' no).
const UA = navigator.userAgent || '';
export const SMART_TV = /SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|VIDAA|Hisense|Philips|NETTV|AFT[A-Z0-9]|Android TV|GoogleTV|CrKey|Roku|Viera|AQUOS|TV Safari|DTV|Opera TV|OMI\/|Large Screen|\bTV\b/i.test(UA);
// app d'Android (APK de la tele): el WebView d'Android porta "; wv)" o "Version/4.0 Chrome/…"; i un Android sense "Mobile" és una tele o una tauleta
export const ANDROID_WV = /; wv\)|Version\/\d+(\.\d+)* Chrome\//.test(UA) && /Android/i.test(UA);
const ANDROID_BIG = /Android/i.test(UA) && !/Mobile/i.test(UA);
const weak = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
const stored = () => { try { return localStorage.tvLite; } catch { return undefined; } };
let auto = SMART_TV || ANDROID_WV || ANDROID_BIG || weak;
let on = stored() === '1' || (stored() !== '0' && auto);
const subs = new Set();
function apply() { document.documentElement.classList.toggle('lite', on); subs.forEach((f) => { try { f(on); } catch {} }); }
export const isLite = () => on;
export const onLite = (f) => { subs.add(f); };
export function setLite(v) { on = !!v; try { localStorage.tvLite = on ? '1' : '0'; } catch {} apply(); }
apply();

// si no s'ha triat a mà: es mesura el ritme dels primers segons i, si l'aparell no arriba a ~30 fps, es passa a lleuger
if (stored() === undefined && !on) {
  let n = 0, slow = 0, last = 0;
  const t0 = performance.now();
  const f = (t) => {
    if (last) { n++; if (t - last > 40) slow++; }
    last = t;
    if (document.hidden) { last = 0; }
    if (t - t0 < 6000 && n < 240) return requestAnimationFrame(f);
    if (n > 30 && slow / n > 0.4 && stored() === undefined) { auto = true; on = true; apply(); }
  };
  setTimeout(() => requestAnimationFrame(f), 2500); // després de la càrrega inicial
}
