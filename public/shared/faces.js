// Ninots il·lustrats de la família (SVG fet a mà)
const SKIN = { light: '#f4c9a4', mid: '#e8b48c', warm: '#dba37a' };

const PEOPLE = {
  // igual que a l'altre joc
  joan: { skin: SKIN.mid, hair: '#1f1510', style: 'curlyTop', shirt: '#1d2b4f', bg: '#ffd8a8' },
  // d'en Pau, igual que al joc dels avis
  pau: { skin: SKIN.mid, hair: '#1a110c', style: 'curlyTop', shirt: '#efe8da', bg: '#c4ecc8', beard: true, chain: true, collar: true },
  // la família d'Úbeda (segons la foto de les cosines amb l'àvia)
  abuela: { skin: SKIN.light, hair: '#6e5a4e', style: 'bob', shirt: '#1d1d22', bg: '#ffc2cb', glasses: 'sun', old: true, stripes: '#f2efe8', strap: '#6b1f2a' },
  laura: { skin: SKIN.warm, hair: '#1a110c', style: 'longWavy', shirt: '#2a3550', bg: '#c9d3f5', gingham: true, earrings: true, strap: '#4a2418' },
  barbara: { skin: SKIN.light, hair: '#2a1a10', style: 'longWavy', shirt: '#f4f4f6', bg: '#bfeee6' },
  celia: { skin: SKIN.light, hair: '#3a2416', style: 'longStraight', shirt: '#f2ece2', bg: '#ffd0c8', glasses: 'thin', stripes: '#8e2430', collar: true },
  maria: { skin: SKIN.warm, hair: '#120c08', style: 'longStraight', shirt: '#6a6a70', bg: '#dccff5', chain: true },
  valeria: { skin: SKIN.light, hair: '#4a2a18', style: 'longStraight', shirt: '#1b2440', bg: '#cfe0ff', vneck: true },
  carlos: { skin: SKIN.mid, hair: '#1f1510', style: 'short', shirt: '#2e7d4f', bg: '#bcd7ff' },
  daniel: { skin: SKIN.mid, hair: '#2a1a10', style: 'curlyShort', shirt: '#c0392b', bg: '#d8ecb8', hood: true },
  carmen: { skin: SKIN.light, hair: '#7a2e1a', style: 'longWavy', shirt: '#f2c14e', bg: '#ffd6e4', earrings: true },
};

function curls(cx, cy, w, h, r, color, n) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    const x = cx - Math.cos(a) * w;
    const y = cy - Math.sin(a) * h;
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${color}"/>`;
  }
  return s;
}

function person(id) {
  const p = PEOPLE[id];
  const { skin, hair, shirt } = p;
  const dark = 'rgba(0,0,0,.18)';
  let back = '', front = '', extra = '';

  switch (p.style) {
    case 'longWavy':
      back = `<path d="M27 40 C24 60 20 78 26 96 L74 96 C80 78 76 60 73 40 C70 18 30 18 27 40Z" fill="${hair}"/>
        <path d="M24 70 q-4 8 2 16 M76 70 q4 8 -2 16" stroke="${hair}" stroke-width="6" fill="none"/>`;
      front = `<path d="M30 42 C30 22 48 16 58 20 C70 23 72 34 71 44 C64 34 54 30 46 28 C40 32 34 38 30 42Z" fill="${hair}"/>`;
      break;
    case 'longStraight':
      back = `<path d="M28 38 C26 60 26 80 28 98 L72 98 C74 80 74 60 72 38 C70 16 30 16 28 38Z" fill="${hair}"/>`;
      front = `<path d="M30 44 C29 24 42 18 50 18 C58 18 71 24 70 44 C66 32 56 26 50 25 C44 26 34 32 30 44Z" fill="${hair}"/>
        <path d="M50 19 L50 27" stroke="${dark}" stroke-width="1.2"/>`;
      break;
    case 'short':
      front = `<path d="M31 40 C30 22 44 17 52 18 C64 19 71 27 69 40 C66 32 60 28 50 28 C42 28 35 32 31 40Z" fill="${hair}"/>`;
      break;
    case 'curlyTop':
      front = `<path d="M31 40 C30 26 42 20 50 20 C60 20 70 26 69 40 C64 33 58 30 50 30 C42 30 36 33 31 40Z" fill="${hair}"/>` +
        curls(50, 31, 18, 11, 5.2, hair, 9) + curls(50, 29, 11, 8, 5, hair, 6);
      break;
    case 'curlyShort':
      front = `<path d="M30 46 C28 26 42 19 50 19 C60 19 72 26 70 46 C66 34 58 30 50 30 C42 30 34 34 30 46Z" fill="${hair}"/>` +
        curls(50, 34, 21, 15, 5.5, hair, 11) + curls(50, 31, 13, 10, 5, hair, 7) +
        `<circle cx="29" cy="46" r="5" fill="${hair}"/><circle cx="71" cy="46" r="5" fill="${hair}"/>`;
      break;
    case 'bob':
      back = `<path d="M28 44 C26 58 30 66 36 66 L64 66 C70 66 74 58 72 44 C72 22 28 22 28 44Z" fill="${hair}"/>`;
      front = `<path d="M30 44 C28 24 42 18 52 19 C64 20 72 28 70 44 C66 30 56 27 48 28 C42 30 36 36 30 44Z" fill="${hair}"/>` +
        curls(50, 31, 17, 9, 4.5, hair, 8);
      break;
    case 'bangs':
      back = `<path d="M27 42 C24 58 25 72 30 76 L70 76 C75 72 76 58 73 42 C71 20 29 20 27 42Z" fill="${hair}"/>`;
      front = `<path d="M30 44 C28 24 42 18 50 18 C60 18 72 24 70 44 L70 40 C62 38 40 38 30 42Z" fill="${hair}"/>`;
      break;
    case 'bun':
      // entrades, cabells pentinats enrere i un monyo petit al clatell (es veu just per sobre del cap)
      back = `<ellipse cx="50" cy="21.5" rx="6.5" ry="5" fill="${hair}"/><path d="M45 24 Q50 26.5 55 24" stroke="#3a3530" stroke-width="1.6" fill="none"/>`;
      front = `<path d="M31 46 C30 32 33 27 37 25 C36 31 35 38 34 46Z M69 46 C70 32 67 27 63 25 C64 31 65 38 66 46Z" fill="${hair}"/>
        <path d="M37 25 Q50 21 63 25 Q57 26 50 25.5 Q43 26 37 25Z" fill="${hair}"/>
        <path d="M33 36 Q35 30 39 27 M67 36 Q65 30 61 27" stroke="rgba(255,255,255,.25)" stroke-width="1" fill="none"/>`;
      break;
    case 'bald':
      front = `<ellipse cx="32" cy="40" rx="4.5" ry="9" fill="${hair}" transform="rotate(12 32 40)"/><ellipse cx="68" cy="40" rx="4.5" ry="9" fill="${hair}" transform="rotate(-12 68 40)"/>
        <ellipse cx="44" cy="28" rx="6" ry="2.4" fill="rgba(255,255,255,.22)"/>`;
      break;
  }

  // roba
  let clothes = `<path d="M12 100 C14 84 24 76 38 73 L62 73 C76 76 86 84 88 100Z" fill="${shirt}"/>`;
  if (p.pattern) {
    let dots = '';
    for (let i = 0; i < 16; i++) dots += `<circle cx="${18 + (i * 37) % 66}" cy="${80 + ((i * 13) % 18)}" r="${1.6 + (i % 3) * 0.6}" fill="#e8d7c0" opacity=".85"/>`;
    clothes += dots;
  }
  if (p.stripes || p.gingham) {
    let pat = '';
    if (p.stripes) for (let y = 77; y < 100; y += 5) pat += `<rect x="0" y="${y}" width="100" height="2.3" fill="${p.stripes}"/>`;
    if (p.gingham) for (let i = 0; i < 13; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) pat += `<rect x="${12 + i * 6}" y="${72 + j * 5}" width="6" height="5" fill="#fff" opacity=".7"/>`;
    clothes += `<clipPath id="cl-${id}"><path d="M12 100 C14 84 24 76 38 73 L62 73 C76 76 86 84 88 100Z"/></clipPath><g clip-path="url(#cl-${id})">${pat}</g>`;
  }
  if (p.vneck) clothes += `<path d="M38 73 L50 88 L62 73" stroke="#fff" stroke-width="2.4" fill="none"/>`;
  if (p.hood) clothes += `<path d="M30 76 Q50 90 70 76 Q66 72 50 74 Q34 72 30 76Z" fill="rgba(255,255,255,.08)"/><path d="M42 75 v10 M58 75 v10" stroke="#ddd" stroke-width="1.2"/>`;
  if (p.strap) clothes += `<path d="M66 75 L80 100" stroke="${p.strap}" stroke-width="6"/>`;
  if (p.fleece) { let f = ''; for (let i = 0; i < 22; i++) f += `<circle cx="${16 + (i * 29) % 70}" cy="${79 + ((i * 7) % 20)}" r="2.4" fill="#fff" opacity=".45"/>`; clothes += f; }
  if (p.collar) clothes += `<path d="M40 73 L50 84 L60 73" stroke="rgba(0,0,0,.25)" stroke-width="2" fill="none"/>`;
  if (p.chain) clothes += `<path d="M42 75 Q50 86 58 75" stroke="#d9c27a" stroke-width="1.3" fill="none"/>`;

  // cara
  const eyes = `
    <ellipse cx="42" cy="46" rx="4.4" ry="5" fill="#fff"/><ellipse cx="58" cy="46" rx="4.4" ry="5" fill="#fff"/>
    <circle cx="42.4" cy="46.8" r="2.9" fill="#3b2416"/><circle cx="58.4" cy="46.8" r="2.9" fill="#3b2416"/>
    <circle cx="43.4" cy="45.6" r="1" fill="#fff"/><circle cx="59.4" cy="45.6" r="1" fill="#fff"/>
    <path d="M37 39.5 q5 -3 9 -.5 M54 39 q4 -2.5 9 .5" stroke="${p.style === 'bald' ? '#9b948a' : hair}" stroke-width="${p.manly ? 3.2 : 1.8}" fill="none" stroke-linecap="round"/>`;
  const mouth = `<path d="M42 56 Q50 63 58 56 Q50 59 42 56Z" fill="#fff" stroke="#7a3328" stroke-width="1.2" stroke-linejoin="round"/>`;
  const cheeks = `<circle cx="37" cy="54" r="3" fill="#ff7b7b" opacity=".25"/><circle cx="63" cy="54" r="3" fill="#ff7b7b" opacity=".25"/>`;
  const nose = `<path d="M50 49 q-2.5 4 0 5" stroke="rgba(0,0,0,.25)" stroke-width="1.3" fill="none"/>`;
  if (p.glasses === 'rayban') extra += `<g fill="rgba(40,30,20,.12)" stroke="#111" stroke-width="3"><path d="M33 41 H48 L47 50 Q41 53 35 50Z"/><path d="M52 41 H67 L65 50 Q59 53 53 50Z"/></g><path d="M48 43 h4" stroke="#111" stroke-width="2.4"/><path d="M31 41.5 h3 M66 41.5 h3" stroke="#111" stroke-width="3"/>`;
  else if (p.glasses === 'sun') extra += `<g fill="#141414" stroke="#000" stroke-width="1.5"><path d="M33 41 H48 L47 50 Q41 53 35 50Z"/><path d="M52 41 H67 L65 50 Q59 53 53 50Z"/></g><path d="M48 43 h4" stroke="#000" stroke-width="2"/><path d="M36 43 l4 -1" stroke="rgba(255,255,255,.4)" stroke-width="1.2"/>`;
  else if (p.glasses === 'big') extra += `<g stroke="#111" stroke-width="3" fill="rgba(255,255,255,.12)"><rect x="34" y="40" width="14" height="12" rx="5"/><rect x="52" y="40" width="14" height="12" rx="5"/></g><path d="M48 45 h4" stroke="#111" stroke-width="2.4"/>`;
  else if (p.glasses === 'thin') extra += `<g stroke="#a88a6a" stroke-width="1.1" fill="rgba(255,255,255,.1)"><circle cx="42" cy="46" r="6.6"/><circle cx="58" cy="46" r="6.6"/></g><path d="M48.6 46 h2.8" stroke="#a88a6a" stroke-width="1.1"/>`;
  else if (p.glasses) extra += `<g stroke="#2b2420" stroke-width="1.8" fill="rgba(255,255,255,.12)"><circle cx="42" cy="46" r="6.6"/><circle cx="58" cy="46" r="6.6"/></g><path d="M48.6 46 h2.8" stroke="#2b2420" stroke-width="1.8"/>`;
  if (p.beard) extra += `<path d="M44 60 Q50 70 56 60 Q50 64 44 60Z" fill="${hair}"/><path d="M45 55.5 q5 -2 10 0" stroke="${hair}" stroke-width="1.4" fill="none" opacity=".6"/>`;
  if (p.old) extra += `<path d="M34 50 q2 2 4 1 M66 50 q-2 2 -4 1" stroke="rgba(0,0,0,.18)" stroke-width="1" fill="none"/>`;
  if (p.lips) extra += `<path d="M43 56.5 Q50 61 57 56.5" stroke="#c2284a" stroke-width="1.6" fill="none"/>`;
  if (p.stubble) extra += `<path d="M36 54 Q38 66 50 68 Q62 66 64 54 Q62 62 50 64 Q38 62 36 54Z" fill="${hair}" opacity=".35"/>`;
  if (p.beanie) extra += `<path d="M28 38 C28 14 72 14 72 38Z" fill="${p.beanie}"/><rect x="26" y="33" width="48" height="9" rx="4" fill="${p.beanie}"/><path d="M30 37.5 H70" stroke="rgba(0,0,0,.15)" stroke-width="5" stroke-dasharray="2 2"/>`;
  if (p.earrings) extra += `<circle cx="30.5" cy="56" r="1.6" fill="#e7c76a"/><circle cx="69.5" cy="56" r="1.6" fill="#e7c76a"/>`;

  return `<rect width="100" height="100" fill="${p.bg}"/>${back}${clothes}
    <rect x="${p.neck ? 41 : 44}" y="62" width="${p.neck ? 18 : 12}" height="13" rx="4" fill="${skin}"/><path d="M44 68 q6 4 12 0" stroke="rgba(0,0,0,.12)" stroke-width="3" fill="none"/>
    <ellipse cx="31" cy="49" rx="3.5" ry="5" fill="${skin}"/><ellipse cx="69" cy="49" rx="3.5" ry="5" fill="${skin}"/>
    <ellipse cx="50" cy="45" rx="19" ry="21.5" fill="${skin}"/>${front}${eyes}${nose}${p.manly ? '' : cheeks}${mouth}${extra}`;
}

// ---------- Gossos ----------
// cos genèric: pelatge, taques, orelles (caigudes / punxegudes), morro i collar
const DOGP = {
};
function dog(id) {
  const d = DOGP[id];
  const earsL = d.ears === 'drop'
    ? `<path d="M30 30 C18 34 16 58 24 66 C30 66 34 52 36 40Z" fill="${d.earC}"/>` : d.ears === 'semi'
    ? `<path d="M32 28 L22 18 C18 30 22 44 30 46Z" fill="${d.earC}"/>` : `<path d="M34 34 L22 4 L44 26Z" fill="${d.earC}"/><path d="M33 30 L25 12 L40 26Z" fill="#e8a8a0" opacity=".6"/>`;
  const earsR = earsL.replace(/(-?\d+\.?\d*) (-?\d+\.?\d*)/g, (m, x, y) => `${100 - +x} ${y}`);
  const headRx = d.small ? 18 : d.big ? 24 : 21, headRy = d.small ? 18 : d.big ? 23 : 22;
  return `<rect width="100" height="100" fill="${d.bg}"/>
    <path d="M18 100 C20 80 34 72 50 72 C66 72 80 80 82 100Z" fill="${d.fur}"/>
    ${d.patch ? `<path d="M18 100 C20 84 28 78 38 76 L40 100Z M82 100 C80 84 72 78 62 76 L60 100Z" fill="${d.patch}"/>` : ''}
    ${earsL}${earsR}
    <ellipse cx="50" cy="44" rx="${headRx}" ry="${headRy}" fill="${d.fur}"/>
    ${d.patch ? `<path d="M28 40 C28 22 44 20 47 26 L46 50 C38 52 30 50 28 40Z M72 40 C72 22 56 20 53 26 L54 50 C62 52 70 50 72 40Z" fill="${d.patch}"/>` : ''}
    ${d.mask ? `<path d="M34 42 q6 -6 12 0 M54 42 q6 -6 12 0" stroke="#3a1a0a" stroke-width="4" fill="none" opacity=".5"/>` : ''}
    ${d.tan ? `<circle cx="40" cy="38" r="2.4" fill="${d.muzzle}"/><circle cx="60" cy="38" r="2.4" fill="${d.muzzle}"/><path d="M30 78 Q50 88 70 78 L66 96 L34 96Z" fill="${d.muzzle}" opacity=".7"/>` : ''}
    <ellipse cx="50" cy="${d.small ? 54 : 56}" rx="${d.thin ? 9 : 12}" ry="${d.thin ? 11 : 9}" fill="${d.muzzle}"/>
    <circle cx="41" cy="44" r="${d.eyesBig ? 5 : 3.8}" fill="${d.eyesC || '#1a0f0a'}"/><circle cx="59" cy="44" r="${d.eyesBig ? 5 : 3.8}" fill="${d.eyesC || '#1a0f0a'}"/>
    <circle cx="42.2" cy="42.6" r="1.3" fill="#fff"/><circle cx="60.2" cy="42.6" r="1.3" fill="#fff"/>
    ${d.eyesC ? `<circle cx="41" cy="44" r="1.6" fill="#1a0f0a"/><circle cx="59" cy="44" r="1.6" fill="#1a0f0a"/>` : ''}
    <ellipse cx="50" cy="${d.small ? 50 : 52}" rx="4.6" ry="3.4" fill="${d.nose}"/>
    <path d="M45 ${d.small ? 57 : 60} q5 4 10 0" stroke="${d.nose}" stroke-width="1.4" fill="none"/>
    ${d.tongue ? `<path d="M46 62 q4 12 8 0Z" fill="#ff6b8a"/>` : ''}
    <path d="M30 80 Q50 90 70 80" stroke="${d.collar}" stroke-width="6" fill="none"/><circle cx="50" cy="88" r="3.2" fill="#e7c76a"/>`;
}

function coco() {
  const fur = '#241a16';
  let blobs = '';
  const pts = [[50, 22, 13], [36, 28, 11], [64, 28, 11], [28, 42, 10], [72, 42, 10], [24, 58, 11], [76, 58, 11], [42, 18, 9], [58, 18, 9], [30, 74, 10], [70, 74, 10]];
  pts.forEach(([x, y, r]) => (blobs += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fur}"/>`));
  let hl = '';
  pts.forEach(([x, y, r]) => (hl += `<circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#3d2e28"/>`));
  let check = '';
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) check += `<rect x="${28 + i * 6.3}" y="${80 + j * 5}" width="6.3" height="5" fill="#fff" opacity=".75"/>`;
  return `<rect width="100" height="100" fill="#ffe3b8"/>
    ${blobs}${hl}
    <ellipse cx="50" cy="52" rx="20" ry="22" fill="${fur}"/>
    <circle cx="40" cy="42" r="6" fill="#3a2c26"/><circle cx="60" cy="42" r="6" fill="#3a2c26"/>
    <circle cx="42" cy="49" r="4.2" fill="#120c0a"/><circle cx="58" cy="49" r="4.2" fill="#120c0a"/>
    <circle cx="43.3" cy="47.6" r="1.4" fill="#fff"/><circle cx="59.3" cy="47.6" r="1.4" fill="#fff"/>
    <ellipse cx="50" cy="61" rx="10" ry="8" fill="#33261f"/>
    <ellipse cx="50" cy="57.5" rx="4" ry="3" fill="#0b0706"/>
    <path d="M46 64 q4 3 8 0" stroke="#0b0706" stroke-width="1.3" fill="none"/>
    <path d="M47 65 q3 9 6 0Z" fill="#ff6b8a"/>
    <path d="M26 78 L74 78 L50 97Z" fill="#d22f2f"/>
    <clipPath id="cb"><path d="M26 78 L74 78 L50 97Z"/></clipPath><g clip-path="url(#cb)">${check}</g>`;
}

const cache = {};
export function faceSVG(id) {
  if (cache[id]) return cache[id];
  const inner = id === 'coco' ? coco() : DOGP[id] ? dog(id) : PEOPLE[id] ? person(id) : '<rect width="100" height="100" fill="#666"/>';
  return (cache[id] = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`);
}
// La cara com a imatge (blob SVG fet una sola vegada): a la tele, cada cara en línia eren 20-50 nodes SVG que es
// tornaven a calcular i pintar cada cop que canviava el lateral, l'escenari o el plànol; una <img> és un sol node.
const urls = {};
export function faceURL(id) {
  if (!urls[id]) {
    const svg = faceSVG(id);
    try { urls[id] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); } catch { urls[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  }
  return urls[id];
}
export const faceImg = (id) => `<img class="face-img" src="${faceURL(id)}" alt="" draggable="false">`;
