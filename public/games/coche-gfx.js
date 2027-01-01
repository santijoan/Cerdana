// Úbeda al volante: gràfics 3D (three.js r162, compatible amb WebGL1 per a teles antigues).
// Tres nivells de qualitat (vegeu QUALITY): la tele antiga comença al 0 (sense postprocessat, poca resolució,
// res de mapes d'ombres) i, si va lenta, encara baixa més la resolució tota sola. Els ordinadors bons
// tenen reflexos, brillantor (bloom), desenfocament de profunditat i de velocitat i gradació de color.
import * as THREE from '/vendor/three.module.min.js';
import { buildCity, roadGraph, SUN, Geo, boxInto } from './coche-city.js';
import * as TX from './coche-tex.js';
import { fwd } from './coche-sim.js';
import { faceSVG } from '../shared/faces.js';

export const QUALITY = [
  { tier: 0, name: 'TV', scale: 0.85, maxW: 1920, tex: 512, ground: 2048, aniso: 4, detail: 0.7, shadowSteps: 3, terrainStep: 3, domeSeg: 10, far: 230, fog: [55, 215], post: 0, traffic: 5, olives: 45, puffs: 14, carMat: 'lambert' },
  { tier: 1, name: 'Media', scale: 0.8, maxW: 1400, tex: 512, ground: 2048, aniso: 2, detail: 0.8, shadowSteps: 5, terrainStep: 1, domeSeg: 14, far: 520, fog: [90, 480], post: 1, traffic: 9, olives: 80, puffs: 40, carMat: 'standard' },
  { tier: 2, name: 'Alta', scale: 1, maxW: 2400, tex: 512, ground: 4096, aniso: 8, detail: 1, shadowSteps: 8, terrainStep: 1, domeSeg: 20, far: 900, fog: [140, 820], post: 2, traffic: 14, olives: 110, puffs: 80, carMat: 'physical' },
];

// Qualitat: es pot forçar a mà amb el botó ⚙️ de la tele (localStorage.ccQ = 0/1/2). Si no, comença al nivell que
// se sap que aguanta (localStorage.ccAuto, après en partides anteriors: vegeu adapt) o, la primera vegada:
//  · teles i caixes Android modernes (WebGL2, GPU no antiga): MITJANA, i baixa sola si no arriba a ~24 fps;
//  · navegadors sense WebGL2, GPU molt antigues o per programari: TV.
const TV_UA = /SmartTV|SMART-TV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|CrKey|Android TV|GoogleTV|VIDAA|Hisense|Roku|PhilipsTV|NETTV|Opera TV|Viera|Aquos|MStar|MIBOX|; TV\b|Linux; U; Android 4|Large Screen/i;
export const isTvUA = () => { const ua = navigator.userAgent || ''; return TV_UA.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua) && !/Tablet|SM-T|iPad/i.test(ua)); };
export const manualTier = () => { const f = localStorage.ccQ; return f === '0' || f === '1' || f === '2' ? +f : null; };
export function detectTier() {
  const f = manualTier();
  if (f !== null) return f;
  const learned = localStorage.ccAuto;
  if (learned === '0' || learned === '1' || learned === '2') return +learned;
  const ua = navigator.userAgent || '';
  const tv = isTvUA();
  if (/Linux; U; Android 4/i.test(ua)) return 0;
  if (navigator.deviceMemory && navigator.deviceMemory <= (tv ? 1 : 2)) return 0;
  try {
    const c = document.createElement('canvas'), gl2 = c.getContext('webgl2'), gl = gl2 || c.getContext('webgl');
    if (!gl || !gl2) return 0; // sense WebGL2: navegador antic → mode tele
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    // a la tele: mitjana llevat de GPU realment antigues (Mali-400/T6xx, SGX, VideoCore) o per programari
    if (tv) return /Mali-[47]\d\d|Mali-T[678]|PowerVR (SGX|GE)|VideoCore|Vivante|GC\d{3,4}|llvmpipe|SwiftShader|Software/i.test(gpu) ? 0 : 1;
    if (/Mali-[47]|Mali-T[678]|Mali-G[35]\d\b|Mali-450|PowerVR (SGX|GE|GX)|PowerVR Rogue G6|Adreno \(TM\) [345]\d\d|VideoCore|Vivante|GC\d{3,4}|llvmpipe|SwiftShader|Software/i.test(gpu)) return 0;
    if ((navigator.hardwareConcurrency || 2) <= 2) return 0;
    if (/Intel.*(HD|UHD) Graphics( [2-6]\d\d)?\b|Mali-G[57]|Adreno \(TM\) 6/i.test(gpu) || (navigator.hardwareConcurrency || 4) <= 4) return 1;
    return 2;
  } catch { return 0; }
}

// ---------- shaders del postprocessat (una sola passada final; blur a 1/4 de resolució) ----------
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DOWN = `uniform sampler2D tSrc; uniform vec2 px; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv + px * vec2(-1.0,-1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0,-1.0)).rgb + texture2D(tSrc, vUv + px * vec2(-1.0,1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0,1.0)).rgb; gl_FragColor = vec4(c * 0.25, 1.0); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.227; c += (texture2D(tSrc, vUv + dir * 1.385).rgb + texture2D(tSrc, vUv - dir * 1.385).rgb) * 0.316; c += (texture2D(tSrc, vUv + dir * 3.23).rgb + texture2D(tSrc, vUv - dir * 3.23).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }`;
const COMP = (full) => `uniform sampler2D tCol; uniform sampler2D tBlur; ${full ? 'uniform sampler2D tDepth; uniform float cNear; uniform float cFar;' : ''}
uniform float split; uniform vec2 spd; uniform float tilt; uniform float bloomK; uniform float expo; uniform float flash; varying vec2 vUv;
${full ? 'float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * cNear * cFar / (cFar + cNear - z * (cFar - cNear)); }' : ''}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  // quina meitat de la pantalla (pantalla partida): centre de la vista i velocitat del seu cotxe
  float hv = split > 0.5 ? step(0.5, vUv.x) : 0.0;
  vec2 lo = split > 0.5 ? vec2(hv * 0.5, 0.0) : vec2(0.0);
  vec2 sz = split > 0.5 ? vec2(0.5, 1.0) : vec2(1.0);
  vec2 lv = (vUv - lo) / sz;                       // coordenades dins de la vista
  vec2 c = lo + sz * vec2(0.5, 0.42);
  float sp = mix(spd.x, spd.y, hv);
  vec3 col = texture2D(tCol, vUv).rgb;
  // desenfocament radial de velocitat
  vec2 dv = (vUv - c) * sp * smoothstep(0.08, 0.55, length((lv - vec2(0.5, 0.42)) * vec2(1.6, 1.0)));
  if (sp > 0.002) { ${full ? 'for (int i = 1; i <= 5; i++) col += texture2D(tCol, vUv - dv * float(i) / 5.0).rgb; col /= 6.0;' : 'col = (col + texture2D(tCol, vUv - dv * 0.5).rgb + texture2D(tCol, vUv - dv).rgb) / 3.0;'} }
  vec3 bl = texture2D(tBlur, vUv).rgb;
  // desenfocament: lluny (profunditat real) o, a la qualitat mitjana, segons l'alçada a la pantalla (tilt-shift)
  ${full ? 'float dist = lin(texture2D(tDepth, vUv).x); float f = smoothstep(cFar * 0.22, cFar * 0.75, dist) * 0.85;' : 'float f = smoothstep(0.6, 0.95, lv.y) * 0.7;'}
  f = max(f, tilt * smoothstep(0.12, 0.42, abs(lv.y - 0.45)));
  col = mix(col, bl, f);
  // brillantor (bloom) a partir del blur
  col += max(bl - 0.8, 0.0) * bloomK;
  col *= expo;
  col = aces(col);
  // gradació: ombres una mica fredes, llums càlides, més saturació
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.12);
  col *= mix(vec3(0.96, 0.98, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.2, 0.8, l));
  // vinyeta per vista
  vec2 q = lv - 0.5; col *= 1.0 - 0.38 * pow(clamp(length(q * vec2(1.0, 1.15)) * 1.25, 0.0, 1.0), 2.4);
  col = mix(col, vec3(1.0, 0.95, 0.85), flash);
  col = pow(col, vec3(1.0 / 2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

// cel: degradat + sol + núvols que es mouen
const SKY_VS = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }';
const SKY_FS = (clouds) => `uniform vec3 sunDir; uniform vec3 zen; uniform vec3 hor; uniform vec3 haze; uniform float time; uniform float hdr; ${clouds ? 'uniform sampler2D tClouds;' : ''} varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(hor, zen, pow(max(h, 0.0), 0.55));
  col = mix(col, haze, smoothstep(0.12, -0.05, h));
  // per sota de l'horitzó (més enllà del pla llunyà): la vall d'oliverars esvaïda, no un buit blanc
  col = mix(col, mix(haze, vec3(0.3, 0.3, 0.17), 0.55), smoothstep(-0.005, -0.1, d.y));
  float s = max(dot(d, sunDir), 0.0);
  col += vec3(1.0, 0.75, 0.45) * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.6) ;
  col += vec3(1.0, 0.95, 0.85) * smoothstep(0.9993, 0.99975, s) * hdr;
  ${clouds ? `if (h > 0.0) { vec2 cu = vec2(atan(d.x, d.z) / 6.2832 + time * 0.002, h * 1.7); float cl = texture2D(tClouds, cu).a * smoothstep(0.0, 0.12, h); vec3 cc = mix(vec3(1.0, 0.86, 0.72), vec3(1.0), h) * (1.0 + pow(s, 8.0) * 0.8); col = mix(col, cc, cl * 0.9); }` : ''}
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export async function createGfx({ el, map, players, onProg, tier: forcedTier }) {
  let tier = forcedTier ?? detectTier();
  const Q = { ...QUALITY[tier] };
  const canvas = document.createElement('canvas');
  el.appendChild(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.post === 0 && tier > 0, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  } catch (e) { throw new Error('webgl'); }
  const isGL2 = renderer.capabilities.isWebGL2;
  if (renderer.capabilities.maxTextureSize < Q.ground) Q.ground = Math.min(2048, renderer.capabilities.maxTextureSize);
  // l'atles de façanes fa 8 blocs d'alt: ha de cabre a la mida màxima de textura de la GPU
  while (Q.tex > 64 && Q.tex * 8 > renderer.capabilities.maxTextureSize) Q.tex /= 2;
  // WebGL1 sense les extensions necessàries: sense postprocessat (o sense profunditat) i sense PMREM
  const ext = (n) => !!renderer.extensions.get(n);
  const halfOK = isGL2 || (ext('OES_texture_half_float') && ext('EXT_color_buffer_half_float'));
  if (!isGL2 && !halfOK && Q.post) Q.post = ext('OES_texture_float') ? 1 : 0;
  if (!isGL2 && Q.post === 2 && !ext('WEBGL_depth_texture')) Q.post = 1;
  Q.pmrem = tier >= 1 && halfOK;
  if (!halfOK) Q.carMat = 'lambert'; // three convertiria l'envMap amb PMREM (half float) i fallaria
  Q.aniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = Q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setPixelRatio(1);

  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#e4cfae');
  scene.fog = new THREE.Fog(FOG, Q.fog[0], Q.fog[1]);
  scene.background = FOG;

  // ---- llums: sol de tarda + cel ----
  const hemi = new THREE.HemisphereLight('#c9dcff', '#8a7350', 1.15);
  const sun = new THREE.DirectionalLight('#ffe0b0', 2.6);
  sun.position.copy(SUN).multiplyScalar(100);
  scene.add(hemi, sun, sun.target);

  // ---- ciutat ----
  let city;
  try { city = await buildCity(map, Q, (k) => onProg?.(k * 0.85)); } catch (e) { renderer.dispose(); try { renderer.forceContextLoss(); } catch {} canvas.remove(); throw e; }
  scene.add(city.group);
  const graph = await roadGraph(map, city);
  onProg?.(0.88);

  // ---- cel, muntanyes i oliverars fins a l'horitzó ----
  const R = Q.far * 0.92;
  const skyU = { sunDir: { value: SUN.clone() }, zen: { value: new THREE.Color('#3f74c9') }, hor: { value: new THREE.Color('#f3d9b2') }, haze: { value: FOG.clone() }, time: { value: 0 }, hdr: { value: Q.post ? 6 : 1.2 } };
  if (Q.post) skyU.tClouds = { value: (() => { const t = new THREE.CanvasTexture(TX.clouds(512)); t.wrapS = THREE.RepeatWrapping; return t; })() };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 12), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS(!!Q.post), side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  const mtex = new THREE.CanvasTexture(TX.mountains(tier ? 2048 : 1024)); mtex.colorSpace = THREE.SRGBColorSpace; mtex.wrapS = THREE.RepeatWrapping;
  const mts = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, R * 0.96, R * 0.48, 48, 1, true), new THREE.MeshBasicMaterial({ map: mtex, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide, color: '#f3e6d6' }));
  mts.renderOrder = -9; mts.frustumCulled = false; scene.add(mts);
  // pla d'oliverar fora del mapa
  const oc = document.createElement('canvas'); oc.width = oc.height = 128; const og = oc.getContext('2d'); og.fillStyle = '#a3906a'; og.fillRect(0, 0, 128, 128);
  // fileres d'oliveres (marc de ~7 m), copes irregulars
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = 16 + x * 32 + ((x * 7 + y * 3) % 5) - 2, cy = 16 + y * 32 + ((x * 5 + y * 11) % 5) - 2; og.fillStyle = '#4a5530'; og.beginPath(); og.arc(cx + 2, cy + 2, 10, 0, 7); og.fill(); og.fillStyle = ['#5d6a3c', '#66743f', '#56633a'][(x + y) % 3]; og.beginPath(); og.arc(cx, cy, 9, 0, 7); og.fill(); }
  const otex = new THREE.CanvasTexture(oc); otex.wrapS = otex.wrapT = THREE.RepeatWrapping; otex.repeat.set(R / 28, R / 28); otex.colorSpace = THREE.SRGBColorSpace;
  const edgeH = (() => { let s = 0, n = 0; for (let x = city.minX; x <= city.maxX; x += 50) { s += city.H(x, city.minZ) + city.H(x, city.maxZ); n += 2; } return s / n; })();
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.2, R * 2.2), new THREE.MeshLambertMaterial({ map: otex }));
  // el pla d'oliverar va a l'alçada de la vora més baixa del mapa (si no, tapava la vall que es veu des dels miradors)
  const lowH = (() => { let m = Infinity; for (let x = city.minX; x <= city.maxX; x += 25) m = Math.min(m, city.H(x, city.minZ), city.H(x, city.maxZ)); for (let z = city.minZ; z <= city.maxZ; z += 25) m = Math.min(m, city.H(city.minX, z), city.H(city.maxX, z)); return m; })();
  outer.rotation.x = -Math.PI / 2; outer.position.y = Math.min(edgeH - 6, lowH - 1.5); outer.renderOrder = -1; scene.add(outer);

  // ---- reflexos: mapa d'entorn del cel (una sola vegada) ----
  const envRT = new THREE.WebGLCubeRenderTarget(tier ? 128 : 32, { type: THREE.UnsignedByteType });
  const cubeCam = new THREE.CubeCamera(1, R * 1.1, envRT);
  const spP = map.spawn;
  cubeCam.position.set(spP.x, city.H(spP.x, spP.z) + 3, spP.z);
  scene.add(cubeCam);
  // només el cel i les muntanyes (capa 1): no cal pintar tota la ciutat sis vegades d'una tirada (la tele antiga es penjava)
  sky.layers.enable(1); mts.layers.enable(1);
  cubeCam.children.forEach((c) => c.layers.set(1));
  cubeCam.update(renderer, scene);
  let envMap = envRT.texture;
  if (Q.pmrem) { const pm = new THREE.PMREMGenerator(renderer); envMap = pm.fromCubemap(envRT.texture).texture; pm.dispose(); }
  onProg?.(0.93);

  // ---- models ----
  const carCache = new Map();
  const paintMat = (color) => {
    // pintura: poc metàl·lica (el cel clar reflectit la feia rosada i pàl·lida) i amb vernís
    if (Q.carMat === 'physical') return new THREE.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08, envMap, envMapIntensity: 0.9 });
    if (Q.carMat === 'standard') return new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.4, envMap, envMapIntensity: 0.85 });
    return new THREE.MeshLambertMaterial({ color, envMap, reflectivity: 0.12, combine: THREE.MixOperation });
  };
  const glassMat = Q.carMat === 'lambert' ? new THREE.MeshLambertMaterial({ color: '#0b1016', envMap, reflectivity: 0.07, combine: THREE.MixOperation }) : new THREE.MeshStandardMaterial({ color: '#0d1620', metalness: 0.9, roughness: 0.05, envMap, envMapIntensity: 1.6 });
  const darkMat = new THREE.MeshLambertMaterial({ color: '#1d1d20' });
  const tyreMat = new THREE.MeshLambertMaterial({ color: '#141414' });
  const hubMat = new THREE.MeshLambertMaterial({ color: '#b9bec4', envMap, reflectivity: 0.5, combine: THREE.MixOperation });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff6d8' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#b01515' });
  const tailOn = new THREE.MeshBasicMaterial({ color: '#ff2a2a' });
  // perfil lateral del cotxe (x endavant, y amunt) extrudit en amplada
  const prof = (pts, w, bev) => {
    const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: tier ? 2 : 1, curveSegments: 4 });
    g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); // x del perfil → z (endavant) del món
    return g;
  };
  const BODY = [[-2.02, 0.32], [-2.06, 0.82], [-1.78, 0.98], [1.08, 1.0], [1.96, 0.86], [2.06, 0.52], [1.98, 0.3], [1.5, 0.28], [1.42, 0.5], [0.95, 0.52], [0.86, 0.3], [-0.86, 0.3], [-0.95, 0.52], [-1.42, 0.5], [-1.5, 0.28]];
  const CABIN = [[-1.62, 0.97], [-1.12, 1.4], [0.38, 1.42], [1.04, 0.99]];
  const ROOF = [[-1.14, 1.37], [0.36, 1.39], [0.33, 1.46], [-1.1, 1.45]];
  const gBody = prof(BODY, 1.76, 0.07), gCabin = prof(CABIN, 1.6, 0.04), gRoof = prof(ROOF, 1.5, 0.03);
  const gWheel = new THREE.CylinderGeometry(0.34, 0.34, 0.24, tier ? 14 : 9); gWheel.rotateZ(Math.PI / 2);
  const gHub = new THREE.CylinderGeometry(0.2, 0.2, 0.26, tier ? 10 : 6); gHub.rotateZ(Math.PI / 2);
  const gLamp = new THREE.BoxGeometry(0.36, 0.14, 0.08), gBump = new THREE.BoxGeometry(1.7, 0.16, 0.1);
  const WHEELS = [[0.84, 1.18], [-0.84, 1.18], [0.84, -1.18], [-0.84, -1.18]];
  const gPlate = new THREE.BoxGeometry(0.52, 0.12, 0.02), gGrille = new THREE.BoxGeometry(0.8, 0.14, 0.04), gMirror = new THREE.BoxGeometry(0.16, 0.1, 0.12), gSkirt = new THREE.BoxGeometry(0.06, 0.1, 1.5);
  const plateMat = new THREE.MeshBasicMaterial({ color: '#f1f1ea' });
  function makeCar(color, detailed) {
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const paint = paintMat(color);
    body.add(new THREE.Mesh(gBody, paint), new THREE.Mesh(gCabin, glassMat), new THREE.Mesh(gRoof, paint));
    g.userData.paint = paint; g.userData.base = paint.color.clone();
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(gLamp, headMat); h.position.set(s * 0.6, 0.72, 2.12); body.add(h);
      const t = new THREE.Mesh(gLamp, tailMat); t.position.set(s * 0.6, 0.78, -2.12); body.add(t); (g.userData.tails ||= []).push(t);
    }
    const bump = new THREE.Mesh(gBump, darkMat); bump.position.set(0, 0.36, 2.12); body.add(bump);
    const bump2 = bump.clone(); bump2.position.z = -2.12; body.add(bump2);
    // matrícules, graella, retrovisors i faldons foscos (detalls barats: caixes)
    for (const z of [2.17, -2.17]) { const pl = new THREE.Mesh(gPlate, plateMat); pl.position.set(0, 0.5, z); body.add(pl); }
    const gr = new THREE.Mesh(gGrille, darkMat); gr.position.set(0, 0.66, 2.1); body.add(gr);
    for (const s of [-1, 1]) { const mi = new THREE.Mesh(gMirror, paint); mi.position.set(s * 0.95, 1.0, 0.95); body.add(mi); const sk = new THREE.Mesh(gSkirt, darkMat); sk.position.set(s * 0.86, 0.36, 0); body.add(sk); }
    const wheels = [];
    for (const [x, z] of WHEELS) { const w = new THREE.Group(); w.position.set(x, 0.34, z); const t = new THREE.Mesh(gWheel, tyreMat); t.add(new THREE.Mesh(gHub, hubMat)); w.add(t); g.add(w); wheels.push(w); }
    g.userData.wheels = wheels; g.userData.body = body;
    // ombra
    const sh = new THREE.Mesh(blobGeo, blobMat); sh.scale.set(2.3, 1, 4.6); sh.position.y = 0.05; sh.renderOrder = 2; g.add(sh); g.userData.shadow = sh;
    void detailed;
    return g;
  }
  // cotxes aparcats i del trànsit: una sola malla (una crida de dibuix) per cotxe
  function makeSimpleCar(color) {
    if (!carCache.has(color)) {
      const parts = [[gBody, color], [gCabin, '#1b2633'], [gRoof, color]];
      const geos = [];
      for (const [g, c] of parts) { const q = g.clone(); const col = new THREE.Color(c); const n = q.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; } q.setAttribute('color', new THREE.BufferAttribute(arr, 3)); q.deleteAttribute('uv'); geos.push(q.index ? q.toNonIndexed() : q); }
      for (const [x, z] of WHEELS) { const q = gWheel.clone(); q.translate(x, 0.34, z); const n = q.attributes.position.count, arr = new Float32Array(n * 3).fill(0.08); q.setAttribute('color', new THREE.BufferAttribute(arr, 3)); q.deleteAttribute('uv'); geos.push(q.index ? q.toNonIndexed() : q); }
      carCache.set(color, mergeGeos(geos));
    }
    const m = new THREE.Mesh(carCache.get(color), simpleCarMat);
    const g = new THREE.Group(); g.add(m);
    const sh = new THREE.Mesh(blobGeo, blobMat); sh.scale.set(2.3, 1, 4.6); sh.position.y = 0.05; sh.renderOrder = 2; g.add(sh);
    g.userData.body = m;
    return g;
  }
  const simpleCarMat = Q.carMat === 'lambert' ? new THREE.MeshLambertMaterial({ vertexColors: true, envMap, reflectivity: 0.18, combine: THREE.MixOperation }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.4, envMap });
  const blobTex = new THREE.CanvasTexture(TX.blob(64));
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4, fog: false });
  const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);

  // persones (el jugador a peu i els passatgers): cos senzill i la cara (foto o dibuix) en un sprite
  const faceTex = new Map();
  function faceTexture(p, photos) {
    const key = p ? p.id + ':' + (photos?.[p.id] ? 'ph' + (p.photoV || 0) : p.char || p.guest) : 'x';
    if (faceTex.has(key)) return faceTex.get(key);
    let src = null;
    if (p && photos?.[p.id]) src = photos[p.id];
    else if (p?.char) src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(faceSVG(p.char));
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const g = c.getContext('2d');
    const draw = (img) => { g.clearRect(0, 0, 128, 128); g.save(); g.beginPath(); g.arc(64, 64, 60, 0, 7); g.clip(); if (img) g.drawImage(img, 0, 0, 128, 128); else { g.fillStyle = p?.color || '#888'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = '700 70px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(((p?.ownName || p?.name || '?').trim()[0] || '?').toUpperCase(), 64, 68); } g.restore(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.stroke(); t.needsUpdate = true; };
    draw(null);
    if (src) { const img = new Image(); img.onload = () => draw(img); img.src = src; }
    faceTex.set(key, t);
    return t;
  }
  const personMats = new Map();
  const pm = (c) => { if (!personMats.has(c)) personMats.set(c, new THREE.MeshLambertMaterial({ color: c })); return personMats.get(c); };
  const gLeg = new THREE.BoxGeometry(0.16, 0.8, 0.18); gLeg.translate(0, -0.4, 0);
  const gArm = new THREE.BoxGeometry(0.13, 0.66, 0.14); gArm.translate(0, -0.3, 0);
  const gTorso = new THREE.BoxGeometry(0.48, 0.66, 0.28);
  function makePerson(color, tex) {
    const g = new THREE.Group();
    const legs = [], arms = [];
    for (const s of [-1, 1]) { const l = new THREE.Mesh(gLeg, pm('#2d3a5a')); l.position.set(s * 0.12, 0.82, 0); g.add(l); legs.push(l); const a = new THREE.Mesh(gArm, pm(color)); a.position.set(s * 0.32, 1.44, 0); g.add(a); arms.push(a); }
    const t = new THREE.Mesh(gTorso, pm(color)); t.position.y = 1.17; g.add(t);
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: true })); head.position.y = 1.78; head.scale.set(0.62, 0.62, 1); g.add(head);
    const sh = new THREE.Mesh(blobGeo, blobMat); sh.scale.set(0.9, 1, 0.9); sh.position.y = 0.04; g.add(sh);
    g.userData = { legs, arms, head };
    return g;
  }
  // Coco, el caniche (boles blanques arrissades)
  function makeCoco() {
    const g = new THREE.Group(), w = new THREE.MeshLambertMaterial({ color: '#f8f4ee' }), dk = new THREE.MeshLambertMaterial({ color: '#222' });
    const ball = (r, x, y, z, m = w) => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); s.position.set(x, y, z); g.add(s); return s; };
    ball(0.28, 0, 0.55, 0); ball(0.24, 0, 0.62, 0.3); ball(0.2, 0, 0.88, 0.42); ball(0.13, 0, 0.84, 0.62); ball(0.12, 0, 1.06, 0.4);
    ball(0.1, -0.17, 0.85, 0.36); ball(0.1, 0.17, 0.85, 0.36); ball(0.04, -0.07, 0.92, 0.58, dk); ball(0.04, 0.07, 0.92, 0.58, dk); ball(0.045, 0, 0.84, 0.75, dk);
    ball(0.14, 0, 0.78, -0.34);
    const legs = [];
    for (const [x, z] of [[0.13, 0.25], [-0.13, 0.25], [0.13, -0.2], [-0.13, -0.2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 5), w); l.position.set(x, 0.25, z); g.add(l); legs.push(l); }
    const sh = new THREE.Mesh(blobGeo, blobMat); sh.scale.set(0.9, 1, 1.2); sh.position.y = 0.04; g.add(sh);
    const tag = labelSprite('🐩 Coco', { border: '#ff8787' }); tag.position.y = 1.9; tag.scale.multiplyScalar(0.8); g.add(tag);
    g.userData.legs = legs;
    return g;
  }
  function labelSprite(text, o) {
    const c = TX.label(text, o), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true }));
    s.scale.set(c.width / c.height * 0.9, 0.9, 1); s.renderOrder = 20;
    return s;
  }

  // olives: una sola InstancedMesh
  const oliveGeo = new THREE.SphereGeometry(0.42, tier ? 12 : 7, tier ? 8 : 5); oliveGeo.scale(0.78, 1, 0.78);
  const oliveMat = Q.carMat === 'lambert' ? new THREE.MeshLambertMaterial({ color: '#6f8f1f', emissive: '#203000', envMap, reflectivity: 0.3, combine: THREE.MixOperation }) : new THREE.MeshStandardMaterial({ color: '#7a9a22', emissive: '#253a00', roughness: 0.18, metalness: 0.1, envMap });
  let olives = null;

  // balisa de missió: feix de llum + anell
  const beamTex = new THREE.CanvasTexture(TX.beam(64));
  function makeBeacon(color) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 70, 16, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.85 }));
    m.position.y = 35; g.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.2, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15; g.add(ring);
    g.userData = { ring, beam: m };
    return g;
  }
  // fletxa del GPS sobre el cotxe
  function makeArrow(color) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.9); sh.lineTo(0.62, 0); sh.lineTo(0.22, 0); sh.lineTo(0.22, -0.7); sh.lineTo(-0.22, -0.7); sh.lineTo(-0.22, 0); sh.lineTo(-0.62, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    // ARROW_FWD: després de rotateX la punta queda a -Z; es gira perquè apunti a +Z, que és el "endavant" del
    // món (fwd(a) = (sin a, cos a), igual que el cotxe). Abans apuntava just al revés (error de 180°).
    g.rotateY(Math.PI); g.translate(0, 0, -0.1);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false, fog: false });
    const m = new THREE.Mesh(g, mat); m.renderOrder = 15;
    // vora blanca (la mateixa fletxa una mica més gran, al darrere) perquè es vegi sobre qualsevol fons
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false, fog: false })); o.scale.setScalar(1.18); o.position.y = -0.03; o.renderOrder = 14; o.userData.own = true; m.add(o);
    m.userData.own = true; m.userData.yaw = null;
    return m;
  }
  // ruta del GPS pintada a terra: una cinta amb fletxes (chevrons) que avancen, des del cotxe fins a ~150 m
  const chevTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const q = c.getContext('2d');
    q.fillStyle = 'rgba(255,255,255,0.55)'; q.fillRect(0, 0, 64, 64);
    q.fillStyle = '#fff'; q.beginPath(); q.moveTo(8, 50); q.lineTo(32, 18); q.lineTo(56, 50); q.lineTo(44, 50); q.lineTo(32, 34); q.lineTo(20, 50); q.closePath(); q.fill();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q.aniso; return t;
  })();
  const RIB_N = 70;
  function makeRibbon(color) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RIB_N * 2 * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(RIB_N * 2 * 2), 2));
    const idx = []; for (let i = 0; i < RIB_N - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    geo.setIndex(idx); geo.setDrawRange(0, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: chevTex, color, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 3; m.userData.own = true;
    return m;
  }
  function updateRibbon(rb, N, time) {
    const P = rb.geometry.attributes.position, U = rb.geometry.attributes.uv;
    const { pts, cum } = N, s0 = N.s + 3, s1 = Math.min(N.L, N.s + 150);
    let n = 0, i = 1;
    const put = (x, z, dx, dz, s) => {
      const l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.9, nz = dx / l * 0.9, y = city.Hm(x, z) + 0.12;
      P.setXYZ(n * 2, x + nx, Math.max(y, city.Hm(x + nx, z + nz) + 0.12), z + nz); P.setXYZ(n * 2 + 1, x - nx, Math.max(y, city.Hm(x - nx, z - nz) + 0.12), z - nz);
      U.setXY(n * 2, 0, s / 2.2 - time * 1.5); U.setXY(n * 2 + 1, 1, s / 2.2 - time * 1.5); n++;
    };
    for (let s = s0; s <= s1 && n < RIB_N; s += 2.5) {
      while (i < cum.length - 1 && cum[i] < s) i++;
      const A = pts[i - 1], B = pts[i], k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      put(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, B[0] - A[0], B[1] - A[1], s);
    }
    P.needsUpdate = true; U.needsUpdate = true;
    rb.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
  }
  // fum i pols (sprites reciclats)
  const puffTex = new THREE.CanvasTexture(TX.puff(64));
  const puffs = [];
  for (let i = 0; i < Q.puffs; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, color: '#d8cdb8' })); s.visible = false; scene.add(s); puffs.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, g: 0 }); }
  let puffI = 0;
  const puff = (x, y, z, col, size = 1.2, life = 0.9, vy = 0.8) => { const p = puffs[puffI++ % puffs.length]; if (!p) return; p.s.position.set(x, y, z); p.s.material.color.set(col); p.life = p.max = life; p.size = size; p.vx = (Math.random() - 0.5) * 0.8; p.vz = (Math.random() - 0.5) * 0.8; p.vy = vy; p.s.visible = true; };

  // rètols dels monuments (noms reals): sempre drets i per sobre de tot (es veuen encara que hi hagi cases pel
  // mig), de mida constant a la pantalla (més grans com més lluny), esvaint-se de lluny; com a molt 3 alhora,
  // els més propers davant de la càmera i sense trepitjar-se. Textures fetes un sol cop.
  const poiLabels = (map.poi || []).map((p) => {
    const l = labelSprite('🏛️ ' + (p.n.length > 34 ? p.n.slice(0, 32) + '…' : p.n), { border: '#c9a66b', size: 40 });
    l.material.depthTest = false; l.material.depthWrite = false; l.renderOrder = 18;
    l.userData.y = city.H(p.x, p.z) + 6; l.userData.asp = l.scale.x / l.scale.y;
    l.position.set(p.x, l.userData.y, p.z); l.visible = false; scene.add(l); return l;
  });
  const LV = new THREE.Vector3();
  function poiLabelsFrame(views, sim, opts) {
    for (const l of poiLabels) l.visible = false;
    if (opts.flyover || !views.length) return;
    const cam = cams[0], c0 = sim.posOf(views[0].pl), c1 = views[1] ? sim.posOf(views[1].pl) : c0;
    const cand = [];
    for (const l of poiLabels) { const d = Math.min(Math.hypot(l.position.x - c0.x, l.position.z - c0.z), Math.hypot(l.position.x - c1.x, l.position.z - c1.z)); if (d > 18 && d < 240) cand.push([l, d]); }
    cand.sort((a, b) => a[1] - b[1]);
    const shown = [], aspect = cam.aspect;
    for (const [l, d] of cand) {
      if (shown.length >= 3) break;
      const h = Math.max(2, d * 0.046); // ~4 % de l'alçada de la pantalla
      l.position.y = l.userData.y + Math.min(6, d * 0.02);
      LV.copy(l.position).applyMatrix4(cam.matrixWorldInverse); const depth = -LV.z; if (depth < 1) continue;
      LV.copy(l.position).project(cam);
      const hh = h / (depth * Math.tan(cam.fov * Math.PI / 360)), hw = hh * l.userData.asp / aspect; // mida a la pantalla (NDC)
      if (LV.z > 1 || LV.z < -1 || Math.abs(LV.x) + hw / 2 > 1 || LV.y + hh / 2 > 0.8) continue; // (dins de la pantalla i per sota del GPS)
      if (shown.some((q) => Math.abs(q[0] - LV.x) < (q[2] + hw) / 2 && Math.abs(q[1] - LV.y) < (q[3] + hh) / 2)) continue;
      shown.push([LV.x, LV.y, hw, hh, d]);
      l.scale.set(h * l.userData.asp, h, 1);
      l.material.opacity = 1 - Math.max(0, Math.min(1, (d - 150) / 90)) * 0.55;
      l.visible = true;
    }
  }

  // ---- post ----
  const post = { on: false };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function setupPost(w, h) {
    disposePost();
    if (!Q.post) { post.on = false; return; }
    const half = halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType;
    post.main = new THREE.WebGLRenderTarget(w, h, { type: Q.post === 2 ? half : THREE.UnsignedByteType, depthBuffer: true });
    if (Q.post === 2) { post.main.depthTexture = new THREE.DepthTexture(w, h); post.main.depthTexture.type = THREE.UnsignedIntType; }
    const bw = Math.max(8, w >> 2), bh = Math.max(8, h >> 2);
    post.a = new THREE.WebGLRenderTarget(bw, bh, { type: half, depthBuffer: false });
    post.b = new THREE.WebGLRenderTarget(bw, bh, { type: half, depthBuffer: false });
    post.down = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: post.main.texture }, px: { value: new THREE.Vector2(1.5 / w, 1.5 / h) } }, vertexShader: VS, fragmentShader: DOWN, depthTest: false, depthWrite: false });
    post.blur = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: BLUR, depthTest: false, depthWrite: false });
    const cu = { tCol: { value: post.main.texture }, tBlur: { value: post.a.texture }, split: { value: 0 }, spd: { value: new THREE.Vector2() }, tilt: { value: 0 }, bloomK: { value: Q.post === 2 ? 1.1 : 0.8 }, expo: { value: 1.0 }, flash: { value: 0 } };
    if (Q.post === 2) Object.assign(cu, { tDepth: { value: post.main.depthTexture }, cNear: { value: 0.3 }, cFar: { value: Q.far } });
    post.comp = new THREE.ShaderMaterial({ uniforms: cu, vertexShader: VS, fragmentShader: COMP(Q.post === 2), depthTest: false, depthWrite: false });
    post.bw = bw; post.bh = bh; post.on = true;
  }
  function disposePost() { for (const k of ['main', 'a', 'b', 'down', 'blur', 'comp']) post[k]?.dispose?.(); if (post.main?.depthTexture) post.main.depthTexture.dispose(); post.main = post.a = post.b = null; post.on = false; }
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); };

  // ---- càmeres ----
  let baseFar = Q.far;
  const cams = [0, 1].map(() => { const c = new THREE.PerspectiveCamera(60, 1, 0.3, Q.far); c.userData = { yaw: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), shake: 0, fov: 60, init: false }; return c; });

  // ---- mida i resolució adaptativa ----
  let W = 0, Hh = 0, scale = Q.scale, splitN = 1;
  let box = el.getBoundingClientRect();
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { box = el.getBoundingClientRect(); }) : null;
  ro?.observe(el);
  function resize(force) {
    if (!ro || force) box = el.getBoundingClientRect(); // sense ResizeObserver, es mesura sempre (navegadors molt antics)
    const r = box, w = Math.max(64, Math.round(r.width)), h = Math.max(64, Math.round(r.height));
    const k = Math.min(scale * Math.min(1.5, window.devicePixelRatio || 1), Q.maxW / w);
    const rw = Math.round(w * k), rh = Math.round(h * k);
    if (!force && rw === W && rh === Hh) return;
    W = rw; Hh = rh;
    renderer.setSize(W, Hh, false);
    setupPost(W, Hh);
  }
  // Qualitat adaptativa (es mesura el ritme real mentre es condueix):
  //  · per sota de ~24 fps durant 2,5 s: primer una mica la resolució (fins al 85 % de la del nivell), després
  //    els efectes (postprocessat), després més resolució (fins al 60 %) i, al final, la distància de dibuix;
  //  · per sobre de ~45 fps durant 6 s: es recupera el que s'havia tret (al revés), sense passar del nivell;
  //  · si al nivell més baixat encara va lent (o sobrat al màxim), demana canviar de nivell: la tele ho fa
  //    entre torns (cal refer la ciutat) i ho recorda per a la propera vegada (localStorage.ccAuto).
  const perf = { ema: 16, slowT: 0, fastT: 0, frames: 0, lastDrop: 0, lastUp: 0, upLock: 0, want: 0, wantT: 0, hist: [] };
  const base = { scale: Q.scale, post: Q.post, far: Q.far };
  const minScale = Math.max(0.5, Q.scale * 0.6), s1 = Math.max(minScale, Q.scale * 0.85);
  function adapt(dtMs) {
    perf.ema += (dtMs - perf.ema) * 0.05; perf.frames++;
    if (perf.frames < 90 || localStorage.ccNoAdapt) return;
    const now = performance.now();
    if (perf.ema > 41.7) perf.slowT += dtMs; else perf.slowT = Math.max(0, perf.slowT - dtMs * 0.5);
    if (perf.ema < 22) perf.fastT += dtMs; else perf.fastT = 0;
    if (perf.slowT > 2500 && now - perf.lastDrop > 3000) {
      perf.slowT = 0; perf.fastT = 0; perf.lastDrop = now;
      if (now - perf.lastUp < 10000) perf.upLock = now + 60000; // acaba de pujar i ja no aguanta: un minut sense pujar
      const s0 = scale;
      if (scale > s1 + 0.01) { scale = Math.max(s1, scale * 0.9); resize(true); }
      else if (Q.post === 2) { Q.post = 1; setupPost(W, Hh); }
      else if (Q.post === 1) { setPost(0); }
      else if (scale > minScale + 0.01) { scale = Math.max(minScale, scale * 0.88); resize(true); }
      else if (cams[0].far > 170) { camFar(Math.max(160, cams[0].far * 0.85)); }
      else { perf.wantT += 1; if (perf.wantT >= 2 && tier > 0) perf.want = -1; } // res més a treure: un nivell avall
      if (perf.hist.length > 30) perf.hist.splice(0, 10);
      perf.hist.push(['down', Math.round(1000 / perf.ema), +s0.toFixed(2), +scale.toFixed(2), Q.post, Math.round(cams[0].far)]);
    } else if (perf.fastT > 6000 && now - perf.lastDrop > 8000 && now > perf.upLock) {
      perf.fastT = 0; perf.lastUp = now;
      const s0 = scale;
      if (cams[0].far < base.far - 1) camFar(Math.min(base.far, cams[0].far / 0.85));
      else if (scale < s1 - 0.01) { scale = Math.min(s1, scale / 0.88); resize(true); }
      else if (Q.post < base.post && Q.post === 0) setPost(1);
      else if (Q.post < base.post) { Q.post = 2; setupPost(W, Hh); }
      else if (scale < base.scale - 0.01) { scale = Math.min(base.scale, scale / 0.9); resize(true); }
      else if (tier < 2 && perf.frames > 1200) { perf.want = 1; } // tot al màxim i encara sobrat: un nivell amunt
      perf.hist.push(['up', Math.round(1000 / perf.ema), +s0.toFixed(2), +scale.toFixed(2), Q.post, Math.round(cams[0].far)]);
    }
  }
  function setPost(v) {
    Q.post = v;
    renderer.toneMapping = v ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    if (v) setupPost(W, Hh); else disposePost();
    city.mats && Object.values(city.mats).forEach((m) => (m.needsUpdate = true));
  }
  const fog0 = [...Q.fog];
  function camFar(f) { baseFar = f; for (const c of cams) { c.far = f; c.updateProjectionMatrix(); } Q.fog = [Math.min(fog0[0], f * 0.3), Math.min(fog0[1], f * 0.95)]; }

  // ---- objectes dinàmics ----
  const vehObjs = new Map(); // id → group
  const persons = new Map(); // pid → group
  const beacons = new Map(); // pid → group
  const arrows = new Map();  // pid → mesh
  const ribbons = new Map(); // pid → cinta de la ruta
  const passengers = new Map(); // pid → person group (esperant)
  let coco = null;
  const labels = new Map();

  function syncVehicles(sim) {
    for (const v of sim.vehicles) {
      let o = vehObjs.get(v.id);
      if (!o) { o = v.kind === 'player' ? makeCar(v.color, true) : makeSimpleCar(v.color); o.userData.kind = v.kind; scene.add(o); vehObjs.set(v.id, o); }
      // un cotxe aparcat que ara condueix algú: passa a tenir rodes que giren i reflexos
      if (v.driver && o.userData.kind !== 'player' && !o.userData.wheels) { scene.remove(o); o = makeCar(v.color, true); o.userData.kind = 'player'; scene.add(o); vehObjs.set(v.id, o); }
    }
  }

  function initOlives(sim) {
    if (olives) { scene.remove(olives); olives.dispose(); }
    olives = new THREE.InstancedMesh(oliveGeo, oliveMat, Math.max(1, sim.olives.length));
    olives.frustumCulled = false; scene.add(olives);
  }
  const AX = new THREE.Vector3(), AY = new THREE.Vector3(), AZ = new THREE.Vector3(), AUP = new THREE.Vector3(), AM = new THREE.Matrix4();
  const M4 = new THREE.Matrix4(), Qt = new THREE.Quaternion(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(), E = new THREE.Euler();

  // ---- dibuixar un fotograma ----
  // views: [{ pl, color }] (1 o 2); opts: { time, dt, photos, playersInfo, tiltShift, flash, flyover }
  function frame(sim, views, opts) {
    resize(false);
    const dt = opts.dt;
    syncVehicles(sim);
    // vehicles
    for (const v of sim.vehicles) {
      const o = vehObjs.get(v.id);
      sim.pose(v, dt);
      o.position.set(v.x, v.y, v.z);
      E.set(-v.pitch, v.a, v.roll, 'YXZ'); o.quaternion.setFromEuler(E);
      const W4 = o.userData.wheels;
      if (W4) { for (let i = 0; i < 4; i++) { W4[i].children[0].rotation.x = v.wheel; if (i < 2) W4[i].rotation.y = -v.steer * 0.5; } }
      if (o.userData.tails) for (const t of o.userData.tails) t.material = v.brake ? tailOn : tailMat;
      // a l'ombra dels edificis el cotxe es veu més fosc (ombra cuita llegida a la CPU)
      if (o.userData.paint && v.driver) { const sh = city.shadowAt(v.x, v.z); o.userData.dim = (o.userData.dim ?? 1) + ((1 - sh * 0.45) - (o.userData.dim ?? 1)) * Math.min(1, dt * 6); o.userData.paint.color.copy(o.userData.base).multiplyScalar(o.userData.dim); }
      // fum de les rodes i pols
      if (v.skid > 0.3 && Math.random() < v.skid * dt * 30) { const [fx, fz] = fwd(v.a); puff(v.x - fx * 1.4 + (Math.random() - 0.5) * 1.5, v.y + 0.3, v.z - fz * 1.4, v.rough > 0.9 ? '#b8a27a' : '#e8e4dc', 1.4, 1.1, 0.6); }
      if (v.dmg > 70 && v.driver && Math.random() < dt * 8) { const [fx, fz] = fwd(v.a); puff(v.x + fx * 1.6, v.y + 1, v.z + fz * 1.6, '#555', 1.2, 1.4, 1.5); }
      if (v.driver && v.rough > 0.9 && Math.abs(v.spd) > 6 && Math.random() < dt * 14) { const [fx, fz] = fwd(v.a); puff(v.x - fx * 2, v.y + 0.2, v.z - fz * 2, '#c2ad84', 1.6, 1.2, 0.4); }
    }
    // gent a peu
    for (const pl of sim.players) {
      let o = persons.get(pl.pid);
      if (!o) { o = makePerson(pl.color, faceTexture(opts.playersInfo[pl.pid], opts.photos)); scene.add(o); persons.set(pl.pid, o); }
      o.visible = !!pl.mode;
      if (pl.mode) {
        const p = pl.ped; o.position.set(p.x, p.y, p.z); o.rotation.y = p.a;
        const sw = Math.sin(p.walk) * Math.min(1, p.spd / 3) * 0.7;
        o.userData.legs[0].rotation.x = sw; o.userData.legs[1].rotation.x = -sw; o.userData.arms[0].rotation.x = -sw; o.userData.arms[1].rotation.x = sw;
      }
      // missió: balisa, passatger i fletxa
      const m = pl.mission;
      let b = beacons.get(pl.pid);
      if (!b) { b = makeBeacon(pl.color); scene.add(b); beacons.set(pl.pid, b); }
      b.visible = !!m && !sim.practice;
      if (m) {
        b.position.set(m.tx, city.H(m.tx, m.tz), m.tz);
        const k = 1 + Math.sin(opts.time * 4) * 0.12; b.userData.ring.scale.set(k, k, k);
        b.userData.beam.material.color.set(m.kind === 'coco' ? '#ff8787' : m.foot ? '#69db7c' : m.step ? '#ffd43b' : pl.color);
        b.userData.beam.visible = m.kind !== 'coco';
      }
      // passatger esperant (taxi)
      let ps = passengers.get(pl.pid);
      const want = m && m.kind === 'taxi' && m.step === 0 ? m.who : null;
      if (ps && ps.userData.who !== want) { scene.remove(ps); disposeObj(ps); passengers.delete(pl.pid); ps = null; }
      if (!ps && want) { const info = { id: 'fam:' + want, char: want, name: m.whoName }; ps = makePerson('#8d6e63', faceTexture(info, null)); ps.userData.who = want; const tag = labelSprite(m.whoName, { border: pl.color }); tag.position.y = 2.6; ps.add(tag); scene.add(ps); passengers.set(pl.pid, ps); }
      if (ps) { ps.position.set(m.tx + 2.5, city.H(m.tx + 2.5, m.tz), m.tz); ps.rotation.y = opts.time; const wave = Math.sin(opts.time * 8) * 0.8; ps.userData.arms[1].rotation.x = -2.6 + wave * 0.3; ps.userData.arms[1].rotation.z = 0.2; }
      // fletxa del GPS (cap al punt de la ruta que hi ha uns metres endavant) i ruta pintada a terra
      let ar = arrows.get(pl.pid);
      if (!ar) { ar = makeArrow(pl.color); scene.add(ar); arrows.set(pl.pid, ar); }
      let rb = ribbons.get(pl.pid);
      if (!rb) { rb = makeRibbon(pl.color); scene.add(rb); ribbons.set(pl.pid, rb); }
      const N = !sim.practice && m ? sim.nav(pl) : null;
      ar.visible = ar.userData.on = !!N && !opts.flyover; rb.visible = !!N && !opts.flyover;
      if (N) {
        const pos = sim.posOf(pl), hd = pl.mode ? pl.ped.a : sim.vehicles[pl.veh].a;
        // quan ja s'és a prop i es veu l'objectiu, apunta directament a l'objectiu
        const yaw = N.toTarget < 25 ? Math.atan2(m.tx - pos.x, m.tz - pos.z) : hd + N.rel;
        if (ar.userData.yaw === null) ar.userData.yaw = yaw;
        ar.userData.yaw += Math.atan2(Math.sin(yaw - ar.userData.yaw), Math.cos(yaw - ar.userData.yaw)) * Math.min(1, dt * 10);
        ar.position.set(pos.x, (pl.mode ? pl.ped.y : sim.vehicles[pl.veh].y) + (pl.mode ? 2.6 : 3.0) + Math.sin(opts.time * 3) * 0.08, pos.z);
        // la placa de la fletxa mira cap a la càmera (així, quan apunta de costat, no es veu de cantell) però
        // conserva la direcció: la punta és la direcció de la ruta projectada en aquest pla
        const cam = cams[Math.max(0, views.findIndex((vw) => vw.pl === pl))];
        const yw = ar.userData.yaw, dx = Math.sin(yw), dz = Math.cos(yw);
        AY.copy(cam.position).sub(ar.position).normalize().multiplyScalar(0.75).add(AUP.set(0, 0.25, 0)).normalize(); // normal de la placa
        AZ.set(dx, 0, dz); AZ.addScaledVector(AY, -AZ.dot(AY)).normalize();
        AX.crossVectors(AY, AZ);
        ar.quaternion.setFromRotationMatrix(AM.makeBasis(AX, AY, AZ));
        ar.scale.setScalar(pl.mode ? 0.55 : 1);
        updateRibbon(rb, N, opts.time);
        rb.material.color.set(m.kind === 'coco' ? '#ff8787' : m.foot ? '#69db7c' : pl.color);
      }
    }
    // Coco
    if (sim.coco) {
      if (!coco) { coco = makeCoco(); scene.add(coco); }
      coco.visible = true; coco.position.set(sim.coco.x, sim.coco.y, sim.coco.z); coco.rotation.y = sim.coco.a;
      const s = Math.sin(opts.time * 18) * Math.min(1, sim.coco.spd / 3) * 0.6; coco.userData.legs.forEach((l, i) => (l.rotation.x = i % 3 ? s : -s)); coco.position.y += Math.abs(Math.sin(opts.time * 9)) * 0.08 * Math.min(1, sim.coco.spd / 3);
    } else if (coco) coco.visible = false;
    // olives
    if (!olives || olives.count !== Math.max(1, sim.olives.length)) initOlives(sim);
    for (let i = 0; i < sim.olives.length; i++) {
      const o = sim.olives[i];
      if (!o.on) { S3.set(0, 0, 0); } else S3.set(1, 1, 1);
      Qt.setFromEuler(E.set(0.3, opts.time * 2 + o.t, 0)); V3.set(o.x, o.y + 0.9 + Math.sin(opts.time * 3 + o.t) * 0.15, o.z);
      M4.compose(V3, Qt, S3); olives.setMatrixAt(i, M4);
    }
    olives.instanceMatrix.needsUpdate = true;
    // partícules
    for (const p of puffs) { if (!p.s.visible) continue; p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; } const k = p.life / p.max; p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt; p.s.material.opacity = k * 0.55; const sz = p.size * (1.8 - k); p.s.scale.set(sz, sz, 1); }
    skyU.time.value = opts.time;
    // càmeres i render
    const fogK = opts.flyover ? 2.2 : 1;
    scene.fog.near = Q.fog[0] * fogK; scene.fog.far = Math.min(Q.fog[1] * fogK, cams[0].far * 0.98 * fogK);
    if (opts.flyover && cams[0].far < Q.far * 1.6) { cams[0].far = Q.far * 1.6; cams[0].updateProjectionMatrix(); } else if (!opts.flyover && cams[0].far > Q.far) { cams[0].far = baseFar; cams[0].updateProjectionMatrix(); }
    splitN = views.length;
    const vw = splitN > 1 ? Math.floor(W / 2) : W;
    views.forEach((vw2, i) => updateCam(cams[i], sim, vw2.pl, dt, opts, vw / Hh));
    poiLabelsFrame(views, sim, opts);
    // el cel i les muntanyes segueixen la càmera
    const renderView = (i, target) => {
      const c = cams[i];
      sky.position.copy(c.position); mts.position.set(c.position.x, edgeH - R * 0.04, c.position.z); outer.position.x = c.position.x; outer.position.z = c.position.z;
      otex.offset.set(c.position.x / (R * 2.2) * otex.repeat.x, -c.position.z / (R * 2.2) * otex.repeat.y);
      const x = splitN > 1 ? i * vw : 0;
      if (target) target.viewport.set(x, 0, vw, Hh), target.scissor.set(x, 0, vw, Hh), target.scissorTest = splitN > 1;
      else { renderer.setViewport(x, 0, vw, Hh); renderer.setScissor(x, 0, vw, Hh); renderer.setScissorTest(splitN > 1); }
      // a la pantalla partida, cada vista només veu la seva fletxa (es dibuixa per sobre de tot)
      if (splitN > 1) for (const [pid, ar] of arrows) ar.visible = ar.userData.on && views[i].pl.pid === pid;
      renderer.setRenderTarget(target || null);
      renderer.render(scene, c);
    };
    if (post.on) {
      for (let i = 0; i < splitN; i++) renderView(i, post.main);
      post.main.scissorTest = false; post.main.viewport.set(0, 0, W, Hh);
      renderer.setScissorTest(false);
      pass(post.down, post.a);
      post.blur.uniforms.tSrc.value = post.a.texture; post.blur.uniforms.dir.value.set(1.4 / post.bw, 0); pass(post.blur, post.b);
      post.blur.uniforms.tSrc.value = post.b.texture; post.blur.uniforms.dir.value.set(0, 1.4 / post.bh); pass(post.blur, post.a);
      const u = post.comp.uniforms;
      u.split.value = splitN > 1 ? 1 : 0;
      const sp = (i) => { const pl = views[i]?.pl; if (!pl || pl.mode) return 0; const v = sim.vehicles[pl.veh]; return Math.max(0, (Math.abs(v.spd) - 12) / 18) * (Q.post === 2 ? 0.05 : 0.035); };
      u.spd.value.set(sp(0), sp(1));
      u.tilt.value = opts.tiltShift || 0; u.flash.value = opts.flash || 0;
      renderer.setViewport(0, 0, W, Hh);
      pass(post.comp, null);
    } else {
      for (let i = 0; i < splitN; i++) renderView(i, null);
      renderer.setScissorTest(false);
    }
  }

  // graella d'arbres per a la càmera: fracció lliure del segment cotxe→càmera abans de topar amb una copa
  const TG = new Map(), TC = 10;
  for (let i = 0; i < (city.trees || []).length; i += 2) { const k = Math.floor(city.trees[i] / TC) + ',' + Math.floor(city.trees[i + 1] / TC); (TG.get(k) || TG.set(k, []).get(k)).push(city.trees[i], city.trees[i + 1]); }
  function treeFree(ax, az, bx, bz) {
    let hit = 1; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    for (let gx = Math.floor((Math.min(ax, bx) - 3) / TC); gx <= Math.floor((Math.max(ax, bx) + 3) / TC); gx++) for (let gz = Math.floor((Math.min(az, bz) - 3) / TC); gz <= Math.floor((Math.max(az, bz) + 3) / TC); gz++) {
      const L = TG.get(gx + ',' + gz); if (!L) continue;
      for (let i = 0; i < L.length; i += 2) { const t = Math.max(0, Math.min(1, ((L[i] - ax) * dx + (L[i + 1] - az) * dz) / L2)); if (t < 0.25) continue; const d = Math.hypot(ax + dx * t - L[i], az + dz * t - L[i + 1]); if (d < 2.6 && t < hit) hit = t; }
    }
    return hit;
  }
  // càmera de persecució (amb molla), més oberta com més de pressa; no travessa parets
  function updateCam(cam, sim, pl, dt, opts, aspect) {
    const U = cam.userData;
    if (cam.aspect !== aspect) { cam.aspect = aspect; cam.updateProjectionMatrix(); }
    if (opts.flyover) { // vol d'ocell sobre Úbeda (instruccions)
      const t = opts.time * 0.06, cx = 230, cz = 60, gy = city.H(cx, cz);
      cam.position.set(cx + Math.cos(t) * 230, gy + 120, cz + Math.sin(t) * 190);
      cam.lookAt(cx + Math.cos(t + 1.2) * 40, gy, cz + Math.sin(t + 1.2) * 40);
      if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
      U.init = false;
      return;
    }
    const car = !pl.mode ? sim.vehicles[pl.veh] : null;
    const tx = car ? car.x : pl.ped.x, tz = car ? car.z : pl.ped.z, ty = car ? car.y : pl.ped.y;
    const spd = car ? Math.hypot(car.vx, car.vz) : 0;
    // la càmera mira cap on va el cotxe (si va enrere, no gira de cop)
    let ta = car ? car.a : pl.ped.a;
    // derrapant, la càmera s'inclina una mica cap on es mou el cotxe de debò
    if (car && spd > 4 && car.spd > 0) { const va = Math.atan2(car.vx, car.vz), dd = ((va - ta + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(dd) < 1.2) ta += dd * 0.35; }
    let d = ((ta - U.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (!U.init) { U.yaw = ta; d = 0; }
    U.yaw += d * Math.min(1, dt * (car ? 3.2 : 2.4));
    const dist = car ? 7.2 + spd * 0.11 : 4.4, hgt = car ? 2.7 + spd * 0.03 : 2.1;
    const [fx, fz] = fwd(U.yaw);
    let cx = tx - fx * dist, cz = tz - fz * dist;
    let free = city.blocked(tx, tz, cx, cz);
    // els arbres tampoc: si la càmera quedaria dins d'una copa, s'acosta al cotxe (abans es veia tot verd)
    if (car) { const ft = treeFree(tx, tz, cx, cz); if (ft < free) free = Math.max(0.35, ft); }
    if (free < 1) { const k = Math.max(0.12, free - 0.7 / dist); cx = tx + (cx - tx) * k; cz = tz + (cz - tz) * k; }
    const cy = Math.max(city.H(cx, cz) + 1.2, ty + hgt + (free < 1 ? (1 - free) * 2.5 : 0) + (free < 0.5 ? 2 : 0));
    if (!U.init) { U.pos.set(cx, cy, cz); U.init = true; }
    const k = Math.min(1, dt * 7);
    U.pos.x += (cx - U.pos.x) * k; U.pos.y += (cy - U.pos.y) * k; U.pos.z += (cz - U.pos.z) * k;
    cam.position.copy(U.pos);
    if (U.shake > 0) { U.shake = Math.max(0, U.shake - dt * 2); cam.position.x += (Math.random() - 0.5) * U.shake; cam.position.y += (Math.random() - 0.5) * U.shake; }
    if (car && car.rough > 0.3 && spd > 5) cam.position.y += (Math.random() - 0.5) * 0.04 * car.rough * Math.min(1, spd / 15);
    cam.lookAt(tx + fx * (car ? 3 : 1), ty + (car ? 1.2 : 1.4), tz + fz * (car ? 3 : 1));
    const fov = car ? 60 + Math.min(16, Math.max(0, spd - 8) * 0.6) : 58;
    U.fov += (fov - U.fov) * Math.min(1, dt * 3);
    if (Math.abs(cam.fov - U.fov) > 0.05) { cam.fov = U.fov; cam.updateProjectionMatrix(); }
    U.camYaw = U.yaw;
  }

  // allibera el que és propi de cada objecte (pintura, rètols); les geometries i materials compartits es queden
  const shared = new Set([glassMat, darkMat, tyreMat, hubMat, headMat, tailMat, tailOn, simpleCarMat, blobMat, oliveMat, plateMat]);
  function disposeObj(o) { o.traverse((x) => { const m = x.material; if (!m || shared.has(m) || personMats.has?.(m)) return; if (x.isSprite && m.map && !faceTexSet().has(m.map)) m.map.dispose(); if (x.isSprite || m === o.userData.paint || x.userData.own) m.dispose(); if (x.userData.own && x.geometry) x.geometry.dispose(); }); }
  const faceTexSet = () => new Set(faceTex.values());
  function dispose() {
    ro?.disconnect();
    disposePost();
    scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); });
    city.textures.forEach((t) => t.dispose());
    envRT.dispose(); envMap.dispose?.();
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch {}
    canvas.remove();
  }
  resize(true);
  // pujada a la GPU a tandes, darrere la pantalla de càrrega: el primer fotograma ja no bloqueja la tele
  {
    const ms = city.meshes, cam = cams[0];
    cam.position.set(spP.x, city.H(spP.x, spP.z) + 3, spP.z); cam.updateMatrixWorld();
    ms.forEach((m) => { m.visible = false; m.frustumCulled = false; });
    renderer.setViewport(0, 0, 1, 1);
    for (let i = 0; i < ms.length; i += 10) {
      for (let k = i; k < Math.min(ms.length, i + 10); k++) ms[k].visible = true;
      renderer.render(scene, cam);
      onProg?.(0.94 + 0.06 * i / ms.length);
      await new Promise((r) => setTimeout(r, 0));
    }
    ms.forEach((m) => { m.frustumCulled = true; });
    renderer.setViewport(0, 0, W, Hh);
  }
  onProg?.(1);
  return {
    Q, tier, city, graph, scene, frame, adapt, dispose, cams, puff, resize: () => resize(true),
    shake: (i, v) => { const c = cams[i]; if (c) c.userData.shake = Math.max(c.userData.shake, v); },
    camYaw: (i) => cams[i]?.userData.camYaw ?? 0,
    resetCams: () => cams.forEach((c) => (c.userData.init = false)),
    clearDynamic: () => { for (const m of [vehObjs, persons, beacons, arrows, ribbons, passengers]) { for (const o of m.values()) { scene.remove(o); disposeObj(o); } m.clear(); } if (coco) { scene.remove(coco); coco = null; } if (olives) { scene.remove(olives); olives = null; } },
    dbg: { arrows, ribbons, cams, THREE, labels: () => poiLabels.filter((l) => l.visible).map((l) => [l.position.x, l.position.z, l.scale.x, l.scale.y]) }, // per a les proves
    info: () => ({ tier, post: Q.post, scale, W, H: Hh, ms: perf.ema, fps: Math.round(1000 / perf.ema), far: Math.round(cams[0].far), want: perf.want, hist: perf.hist, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, gl2: isGL2 }),
    get want() { return perf.want; },
  };
}

function mergeGeos(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3));
  G.computeBoundingSphere();
  return G;
}
void Geo; void boxInto; void THREE.REVISION;
