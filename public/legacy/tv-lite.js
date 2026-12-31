const UA = navigator.userAgent || "";
export const SMART_TV = /SMART-?TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|VIDAA|Hisense|Philips|NETTV|AFT[A-Z0-9]|Android TV|GoogleTV|CrKey|Roku|Viera|AQUOS|TV Safari|DTV|Opera TV|OMI\/|Large Screen|\bTV\b/i.test(UA);
export const ANDROID_WV = /; wv\)|Version\/\d+(\.\d+)* Chrome\//.test(UA) && /Android/i.test(UA);
const ANDROID_BIG = /Android/i.test(UA) && !/Mobile/i.test(UA);
const weak = navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2 || navigator.deviceMemory && navigator.deviceMemory <= 2;
const stored = () => {
  try {
    return localStorage.tvLite;
  } catch {
    return void 0;
  }
};
let auto = SMART_TV || ANDROID_WV || ANDROID_BIG || weak;
let on = stored() === "1" || stored() !== "0" && auto;
const subs = /* @__PURE__ */ new Set();
function apply() {
  document.documentElement.classList.toggle("lite", on);
  subs.forEach((f) => {
    try {
      f(on);
    } catch {
    }
  });
}
export const isLite = () => on;
export const onLite = (f) => {
  subs.add(f);
};
export function setLite(v) {
  on = !!v;
  try {
    localStorage.tvLite = on ? "1" : "0";
  } catch {
  }
  apply();
}
apply();
if (stored() === void 0 && !on) {
  let n = 0, slow = 0, last = 0;
  const t0 = performance.now();
  const f = (t) => {
    if (last) {
      n++;
      if (t - last > 40) slow++;
    }
    last = t;
    if (document.hidden) {
      last = 0;
    }
    if (t - t0 < 6e3 && n < 240) return requestAnimationFrame(f);
    if (n > 30 && slow / n > 0.4 && stored() === void 0) {
      auto = true;
      on = true;
      apply();
    }
  };
  setTimeout(() => requestAnimationFrame(f), 2500);
}
