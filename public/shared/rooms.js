// Il·lustracions de la casa del poble a la Cerdanya (fetes a partir de les fotos)
import { CARD } from './data.js';

const WALL = '#f2c862', WALL_D = '#ddb04a', CEIL = '#fbf3e4', PARQ = '#c88b4e', PARQ_L = '#b07640';
const parquet = (y, h = 100 - y) => {
  let s = `<rect x="0" y="${y}" width="160" height="${h}" fill="${PARQ}"/>`;
  for (let i = 0; i < 7; i++) s += `<line x1="${i * 26 - 10}" y1="${y}" x2="${i * 26 - 30}" y2="100" stroke="${PARQ_L}" stroke-width=".6"/>`;
  for (let j = y + 6; j < 100; j += 7) s += `<line x1="0" y1="${j}" x2="160" y2="${j}" stroke="${PARQ_L}" stroke-width=".3" opacity=".6"/>`;
  return s;
};
const frame = (x, y, w, h, inner = '#7aa6c2', fr = '#3b2a1e') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fr}" rx=".5"/><rect x="${x + 1.2}" y="${y + 1.2}" width="${w - 2.4}" height="${h - 2.4}" fill="${inner}"/>`;
const windowBlind = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#e9eef2" stroke="#b9c2c9"/><rect x="${x + 2}" y="${y + h * .35}" width="${w - 4}" height="${h * .63}" fill="#9fc7a0"/><rect x="${x + 2}" y="${y + h * .35}" width="${w - 4}" height="${h * .63}" fill="url(#leaf)" opacity=".5"/><rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h * .38}" fill="#fff" stroke="#ddd"/>`;
const defs = `<defs>
  <pattern id="leaf" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#5f9b5a"/><circle cx="5" cy="5" r="1.3" fill="#78b06d"/></pattern>
  <pattern id="flor" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f4ecdc"/><circle cx="2" cy="2" r="1.3" fill="#b5476b"/><circle cx="6" cy="6" r="1" fill="#6d8f6a"/><circle cx="6" cy="2" r=".5" fill="#c07a3a"/></pattern>
  <pattern id="tile" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#d9c8ad" stroke="#c4b292" stroke-width=".5"/></pattern>
  <pattern id="mosaic" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#efe3d2" stroke="#ddcdb6" stroke-width=".3"/></pattern>
  <pattern id="terra" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#c9764a" stroke="#a95c36" stroke-width=".5"/></pattern>
  <pattern id="brick" width="12" height="6" patternUnits="userSpaceOnUse"><rect width="12" height="6" fill="#e2b67e"/><path d="M0 3H12M6 0V3M0 3V6M12 3V6" stroke="#c99a62" stroke-width=".5"/></pattern>
  <pattern id="granit" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#4a4440"/><circle cx="1" cy="1" r=".5" fill="#9a9088"/><circle cx="3" cy="2.5" r=".4" fill="#ddd"/></pattern>
  <radialGradient id="lamp" cx=".5" cy=".2" r=".9"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
</defs>`;
const coco = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="7" ry="4.5" fill="#1d1a1c"/><circle cx="6" cy="-4" r="4" fill="#1d1a1c"/><circle cx="8.5" cy="-1.5" r="2" fill="#1d1a1c"/><rect x="-6" y="2" width="2" height="5" fill="#1d1a1c"/><rect x="3" y="2" width="2" height="5" fill="#1d1a1c"/><circle cx="-7" cy="-2" r="2" fill="#1d1a1c"/><path d="M3 -1.5 L9 -1.5 L7 1 Z" fill="#c8323a"/><circle cx="7" cy="-4.5" r=".6" fill="#fff"/></g>`;

// gossos petits per a les escenes
const gos = (x, y, s, c, ear = '#000') => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="7" ry="4.5" fill="${c}"/><circle cx="6" cy="-4" r="4" fill="${c}"/><ellipse cx="9" cy="-3" rx="2.4" ry="1.6" fill="${c}"/><path d="M4 -7 l1 -3 l2 3z" fill="${ear}"/><rect x="-6" y="2" width="2" height="5" fill="${c}"/><rect x="3" y="2" width="2" height="5" fill="${c}"/><path d="M-7 -1 q-4 -4 -3 -6" stroke="${c}" stroke-width="2" fill="none"/><circle cx="7" cy="-4.5" r=".6" fill="#111"/></g>`;
const rita = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="10" ry="6" fill="#f4efe6"/><ellipse cx="-3" cy="-1" rx="5" ry="4" fill="#8a3e1c"/><circle cx="9" cy="-6" r="5.5" fill="#f4efe6"/><path d="M6 -10 q-3 2 -2 7" stroke="#8a3e1c" stroke-width="3" fill="none"/><circle cx="10" cy="-7" r=".8" fill="#111"/><rect x="-8" y="3" width="3" height="6" fill="#f4efe6"/><rect x="5" y="3" width="3" height="6" fill="#f4efe6"/></g>`;
const beams = (n, col = '#3a2414', y = 0, h = 4) => [...Array(n)].map((_, i) => `<rect x="0" y="${y + i * (h + 5)}" width="160" height="${h}" fill="${col}"/>`).join('');
const stone = `<rect width="160" height="100" fill="#a89a84"/>${[...Array(40)].map((_, i) => `<ellipse cx="${(i * 37) % 160}" cy="${(i * 23) % 100}" rx="${4 + (i % 3)}" ry="${3 + (i % 2)}" fill="${['#bfb19a', '#968874', '#c9b79a', '#8a7c66'][i % 4]}" stroke="#7a6e5c" stroke-width=".4"/>`).join('')}`;
const TILE_R = (y) => `<rect x="0" y="${y}" width="160" height="${100 - y}" fill="#c47448"/>${[...Array(8)].map((_, i) => `<line x1="${i * 24 - 20}" y1="${y}" x2="${i * 30 - 40}" y2="100" stroke="#a85c36" stroke-width=".6"/>`).join('')}${[0, 1, 2, 3].map((j) => `<line x1="0" y1="${y + 4 + j * j * 3}" x2="160" y2="${y + 4 + j * j * 3}" stroke="#a85c36" stroke-width=".6"/>`).join('')}`;
const lampW = (x, y) => `<line x1="${x}" y1="0" x2="${x}" y2="${y}" stroke="#ddd" stroke-width=".6"/><path d="M${x - 7} ${y + 9} Q${x - 6} ${y} ${x} ${y} Q${x + 6} ${y} ${x + 7} ${y + 9}Z" fill="#fff6dc"/>`;
const paper = (x, y, r = 9) => `<line x1="${x}" y1="0" x2="${x}" y2="${y - r}" stroke="#ccc" stroke-width=".5"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f6f0e2"/>${[-.5, 0, .5].map((k) => `<ellipse cx="${x}" cy="${y + k * r}" rx="${r * Math.cos(k)}" ry="1" fill="none" stroke="#e0d6c0" stroke-width=".4"/>`).join('')}`;
const win = (x, y, w, h, view = '#9cc6e8') => `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="#ece6da"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${view}"/><path d="M${x} ${y + h * .65} q${w * .3} -${h * .2} ${w * .6} 0 t${w * .4} -.1 V${y + h} H${x}Z" fill="#7fae6a"/><rect x="${x + w / 2 - .8}" y="${y}" width="1.6" height="${h}" fill="#8a5a30"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#8a5a30" stroke-width="1.6"/>`;

const SCENES = {
  // Jardí: porxo de pedra amb el jacuzzi, la cadira i l'escala de fusta
  porxo: () => `<rect width="160" height="100" fill="#8fbde6"/><path d="M0 26 Q40 18 80 24 T160 20 V40 H0Z" fill="#c9d6e0"/>
    <polygon points="0,0 160,0 160,14 0,22" fill="#4a4a50"/><polygon points="0,22 160,14 160,18 0,26" fill="#6a4a2a"/>
    <rect x="10" y="24" width="140" height="62" fill="#5a5048"/>${[...Array(26)].map((_, i) => `<ellipse cx="${14 + (i * 41) % 132}" cy="${28 + (i * 17) % 54}" rx="4" ry="2.6" fill="${['#6a6058', '#4e463f', '#726658'][i % 3]}"/>`).join('')}
    <rect x="4" y="22" width="8" height="70" fill="#6b4a2a"/><rect x="148" y="18" width="8" height="74" fill="#6b4a2a"/>
    <rect x="0" y="84" width="160" height="16" fill="#cfc6b6"/><path d="M0 92 Q40 88 80 94 T160 90 V100 H0Z" fill="#8aa86a"/>
    <rect x="58" y="58" width="52" height="24" rx="2" fill="#9a6a3e"/>${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${62 + i * 9}" y1="58" x2="${62 + i * 9}" y2="82" stroke="#7a4e2a" stroke-width="1"/>`).join('')}<rect x="56" y="54" width="56" height="6" rx="2" fill="#b8865a"/>
    <ellipse cx="84" cy="55" rx="24" ry="2.6" fill="#7fd0e8"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M${68 + i * 8} 50 q2 -6 0 -10" stroke="#fff" stroke-width="1" fill="none" opacity=".6"/>`).join('')}
    <path d="M28 82 l4 -18 h10 l-2 10 h8 v8" stroke="#7a7a80" stroke-width="2.4" fill="none"/><path d="M30 64 l-2 -12 h8 l4 12" fill="#8a8a90"/>
    <rect x="122" y="36" width="2" height="50" fill="#9a7048"/><rect x="132" y="36" width="2" height="50" fill="#9a7048"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="122" y="${42 + i * 9}" width="12" height="1.6" fill="#9a7048"/>`).join('')}<path d="M136 44 q4 8 0 18" stroke="#ddd" stroke-width="3" fill="none"/>
    <path d="M100 92 q6 -4 12 0" stroke="#e0c020" stroke-width="2" fill="none"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".25"/>`,
  // Planta baixa: volta blanca, rajola vermella, sofà en L, prestatges, eines, motos i neveres
  trastos: () => `<rect width="160" height="100" fill="#ece6dc"/><path d="M0 0 H160 V24 Q120 34 80 30 Q40 34 0 24Z" fill="#f6f2ea"/>${[0, 1, 2].map((i) => `<path d="M${i * 56} 24 Q${28 + i * 56} 6 ${56 + i * 56} 24" stroke="#ddd5c8" stroke-width="1" fill="none"/>`).join('')}
    ${TILE_R(66)}
    <rect x="70" y="30" width="58" height="38" fill="#e2dccf"/>${[0, 1, 2].map((i) => `<rect x="${72 + i * 19}" y="30" width="2" height="38" fill="#c49a5a"/>`).join('')}<rect x="128" y="30" width="2" height="38" fill="#c49a5a"/>${[0, 1, 2].map((j) => `<rect x="70" y="${40 + j * 10}" width="60" height="1.6" fill="#c49a5a"/>`).join('')}
    ${[[76, 35, '#c0392b'], [84, 36, '#2a6ab0'], [96, 46, '#f7c948'], [104, 34, '#fff'], [114, 35, '#222'], [80, 56, '#3a9d5d'], [110, 55, '#777'], [120, 45, '#c06a2a']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="6" height="5" rx="1" fill="${c}"/>`).join('')}<circle cx="106" cy="33" r="3.4" fill="#fff" stroke="#333" stroke-width=".6"/><circle cx="118" cy="33" r="3.4" fill="#f2f2f2" stroke="#333" stroke-width=".6"/>
    <rect x="36" y="64" width="40" height="12" rx="2" fill="#4a4440"/><rect x="38" y="60" width="36" height="6" rx="2" fill="#cfd4d6"/><rect x="62" y="64" width="16" height="16" rx="2" fill="#4a4440"/><rect x="64" y="61" width="12" height="6" rx="2" fill="#cfd4d6"/>
    <ellipse cx="54" cy="86" rx="3" ry="1.4" fill="#ff5aa0"/><ellipse cx="60" cy="88" rx="3" ry="1.4" fill="#ff5aa0"/>
    <g transform="translate(124 74)"><circle cx="-8" cy="12" r="8" fill="none" stroke="#222" stroke-width="3.4"/><circle cx="14" cy="12" r="8" fill="none" stroke="#222" stroke-width="3.4"/><path d="M-8 12 L2 0 L12 0 L14 12 M2 0 L4 -6 M12 0 L14 -6" stroke="#333" stroke-width="2" fill="none"/><rect x="0" y="-8" width="8" height="2" rx="1" fill="#222"/></g>
    <rect x="140" y="40" width="20" height="40" fill="#f6f2ea"/><rect x="146" y="40" width="14" height="60" fill="#d8d0c2"/>${[0, 1, 2, 3].map((i) => `<rect x="146" y="${48 + i * 12}" width="14" height="2" fill="#bdb3a2"/>`).join('')}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".5"/>`,
  // Motos: les motos, els cascos i les eines penjades
  motos: () => `<rect width="160" height="100" fill="#e6e0d6"/><rect x="0" y="0" width="160" height="14" fill="#f2eee6"/>${TILE_R(70).replace(/#c47448/g, '#9a9088').replace(/#a85c36/g, '#7e746c')}
    <rect x="10" y="20" width="60" height="30" fill="#c8a070"/>${[...Array(10)].map((_, i) => `<circle cx="${14 + (i % 5) * 12}" cy="${26 + Math.floor(i / 5) * 14}" r="1" fill="#555"/>`).join('')}
    <path d="M16 26 v12 M28 26 l2 12 M40 26 v10 M52 26 l-2 12 M64 26 v8 M16 40 h6 M40 40 l4 6" stroke="#444" stroke-width="2"/><circle cx="52" cy="44" r="3" fill="none" stroke="#c0392b" stroke-width="1.6"/>
    ${[[96, 24, '#fff'], [112, 24, '#222'], [128, 24, '#c0392b']].map(([x, y, c]) => `<path d="M${x - 6} ${y + 6} q0 -10 6 -10 q6 0 6 10z" fill="${c}" stroke="#333" stroke-width=".5"/><rect x="${x - 5}" y="${y + 1}" width="7" height="3" fill="#2a3a4a" opacity=".7"/>`).join('')}<rect x="86" y="30" width="54" height="2" fill="#8a6a40"/>
    ${[[38, 82, '#c0392b'], [104, 84, '#1e5aa0']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><circle cx="-18" cy="6" r="9" fill="#1a1a1a"/><circle cx="-18" cy="6" r="3.4" fill="#999"/><circle cx="20" cy="6" r="9" fill="#1a1a1a"/><circle cx="20" cy="6" r="3.4" fill="#999"/><path d="M-18 6 L-6 -8 L12 -8 L20 6" stroke="${c}" stroke-width="5" fill="none"/><path d="M-8 -10 h18 q4 0 4 4 h-24z" fill="${c}"/><rect x="-2" y="-14" width="12" height="4" rx="2" fill="#222"/><path d="M14 -10 l8 -10 M18 -20 h8" stroke="#444" stroke-width="2.4"/><circle cx="24" cy="-14" r="2.4" fill="#ffe8a0"/></g>`).join('')}
    <rect x="140" y="40" width="20" height="40" fill="#5a4030"/><rect x="142" y="42" width="16" height="36" fill="#6a4a36"/><circle cx="144" cy="60" r="1" fill="#ddd"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".5"/>`,
  // Neveres: neveres i congeladors plens
  neveres: () => `<rect width="160" height="100" fill="#ece8e0"/><rect x="0" y="0" width="160" height="12" fill="#f6f2ea"/>${TILE_R(74)}
    ${[[10, 26, 28, 50], [42, 22, 30, 54], [76, 30, 26, 46]].map(([x, y, w, h], k) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${k === 1 ? '#d8dcde' : '#f4f4f4'}" stroke="#c4c8ca"/><rect x="${x}" y="${y + h * .38}" width="${w}" height="1" fill="#c4c8ca"/><rect x="${x + w - 4}" y="${y + 4}" width="1.4" height="${h * .25}" fill="#999"/><rect x="${x + w - 4}" y="${y + h * .45}" width="1.4" height="${h * .3}" fill="#999"/>`).join('')}
    <rect x="44" y="24" width="10" height="7" fill="#f7c948" opacity=".7"/><rect x="56" y="26" width="6" height="6" fill="#c0392b" opacity=".7"/>
    <rect x="108" y="56" width="46" height="20" rx="2" fill="#f4f4f4" stroke="#c4c8ca"/><rect x="108" y="54" width="46" height="4" rx="1" fill="#e2e6e8"/><rect x="128" y="60" width="8" height="1.4" fill="#999"/>
    <rect x="110" y="36" width="14" height="18" fill="#c89a5a"/><path d="M110 40 h14 M110 46 h14" stroke="#a07040" stroke-width=".8"/>${[0, 1, 2, 3].map((i) => `<rect x="${128 + i * 6}" y="44" width="4" height="10" rx="1" fill="#2a6a3a"/><rect x="${128.8 + i * 6}" y="41" width="2.4" height="4" fill="#2a6a3a"/>`).join('')}
    <path d="M20 90 h16 l-2 6 h-12z" fill="#2a5aa0"/>${[0, 1, 2].map((i) => `<rect x="${22 + i * 5}" y="84" width="3" height="6" rx="1" fill="#c8a020"/>`).join('')}
    ${gos(70, 90, 1, '#a39a90', '#8d847a')}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".45"/>`,
  // Sala: bigues fosques, sofàs grisos, tele, llar de foc i arbre de Nadal
  sala: () => `<rect width="160" height="100" fill="#ece8e0"/>${beams(3, '#3a2414', 0, 4)}<rect x="0" y="0" width="160" height="3" fill="#2a1a0e"/>
    <rect x="0" y="70" width="160" height="30" fill="#c8a678"/>${[...Array(9)].map((_, i) => `<line x1="0" y1="${72 + i * 3.4}" x2="160" y2="${72 + i * 3.4}" stroke="#b89462" stroke-width=".4"/>`).join('')}
    <rect x="46" y="22" width="30" height="14" fill="#5a3a20"/><rect x="47.5" y="23.5" width="27" height="11" fill="#1e2a40"/>${[...Array(7)].map((_, i) => `<circle cx="${52 + i * 3}" cy="31" r="1" fill="#e8e8e8"/>`).join('')}<rect x="60" y="28" width="4" height="4" fill="#eee"/>
    <rect x="44" y="40" width="34" height="20" fill="#0c0c0e"/><rect x="45" y="41" width="32" height="18" fill="#1a2230"/><rect x="44" y="60" width="34" height="10" fill="#2a2a2c"/><rect x="46" y="62" width="30" height="6" fill="none" stroke="#444" stroke-width=".6"/>
    <circle cx="50" cy="59" r="1.2" fill="#f7a838"/><circle cx="70" cy="59" r="1.2" fill="#f7a838"/><path d="M58 59 l2 -4 l2 4z" fill="#c0392b"/>
    <rect x="22" y="30" width="14" height="40" fill="#f2efe8"/><rect x="18" y="16" width="2" height="12" fill="#222"/>
    <rect x="4" y="38" width="16" height="12" fill="#e8e2d6"/><rect x="6" y="40" width="12" height="8" fill="#b9d4e0"/>
    <rect x="104" y="30" width="34" height="8" fill="#4a3424"/><polygon points="108,38 134,38 130,58 112,58" fill="#3a3a3c"/><rect x="110" y="58" width="22" height="12" fill="#7a7a7c"/><path d="M114 66 q4 -8 7 -2 q3 -8 6 2Z" fill="#f7a838"/><path d="M117 66 q3 -5 4 -1 q2 -5 4 1Z" fill="#ffd56a"/>
    ${[0, 1, 2].map((i) => `<rect x="${138}" y="${78 + i * 5}" width="18" height="4" rx="2" fill="#8a5a30"/>`).join('')}
    <polygon points="150,20 140,58 160,58" fill="#2f6b3a"/><polygon points="150,30 143,46 157,46" fill="#3d8048"/><circle cx="146" cy="44" r="1.3" fill="#f7c948"/><circle cx="154" cy="52" r="1.3" fill="#c0392b"/><circle cx="149" cy="36" r="1.2" fill="#fff"/>
    <rect x="0" y="64" width="44" height="18" rx="4" fill="#5e636a"/><rect x="0" y="58" width="40" height="10" rx="3" fill="#6e747c"/><rect x="30" y="60" width="10" height="5" rx="2" fill="#dcdcdc"/>
    <rect x="60" y="80" width="66" height="20" rx="4" fill="#5e636a"/><rect x="58" y="76" width="70" height="8" rx="3" fill="#6e747c"/>
    <rect x="66" y="72" width="26" height="2" fill="#c88a4a"/><rect x="68" y="74" width="2" height="5" fill="#a06a30"/><rect x="88" y="74" width="2" height="5" fill="#a06a30"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".55"/>`,
  // Menjador: taula gran amb bancs, estovalles de quadres, aparador, i el lloc d'en Joan Anton amb l'iMac
  menjador: () => `<rect width="160" height="100" fill="#eef0ee"/><rect x="0" y="0" width="160" height="10" fill="#f6f6f4"/>
    <rect x="0" y="72" width="160" height="28" fill="#b98a52"/>${[...Array(10)].map((_, i) => `<line x1="${i * 18}" y1="72" x2="${i * 18 - 8}" y2="100" stroke="#a07440" stroke-width=".5"/>`).join('')}
    ${win(10, 22, 26, 30)}<rect x="36" y="22" width="5" height="30" fill="#c8823a"/>
    <rect x="92" y="18" width="34" height="22" fill="#222"/><rect x="94" y="20" width="30" height="18" fill="#f4f4f4"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${98 + i * 5}" y="30" width="2" height="4" fill="#333"/>`).join('')}<path d="M92 18 q17 6 34 0" stroke="#a02a2a" stroke-width=".8" fill="none"/>
    <rect x="86" y="44" width="54" height="22" fill="#b5793e"/>${[0, 1, 2].map((i) => `<rect x="${88 + i * 17}" y="47" width="15" height="7" fill="#a06a32" stroke="#8a5828" stroke-width=".5"/>`).join('')}<rect x="98" y="38" width="3" height="6" fill="#6a4020"/><rect x="104" y="40" width="5" height="4" fill="#5a9a4a"/><rect x="118" y="37" width="2" height="7" fill="#c8a020"/>
    ${lampW(80, 24)}
    <polygon points="20,62 124,58 140,74 30,80" fill="#c08850"/><polygon points="34,62 112,59 126,72 44,76" fill="#b8202a"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="${38 + i * 12}" y1="62" x2="${46 + i * 12}" y2="76" stroke="#1f6a3a" stroke-width="2.4" opacity=".7"/>`).join('')}<polygon points="56,64 100,62 106,70 60,72" fill="#f4eee2" opacity=".9"/>
    ${[[50, 66], [70, 64], [92, 63], [62, 72], [84, 70]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="1.6" fill="#fff" stroke="#ccc" stroke-width=".4"/><rect x="${x + 5}" y="${y - 5}" width="1.2" height="4" fill="#dfe8ee"/>`).join('')}
    <polygon points="26,80 136,76 140,82 28,88" fill="#a87440"/><rect x="30" y="86" width="4" height="10" fill="#8a5a30"/><rect x="132" y="80" width="4" height="12" fill="#8a5a30"/>
    <rect x="14" y="50" width="20" height="14" rx="1.4" fill="#d8dadc"/><rect x="15.5" y="51.5" width="17" height="10" fill="#2a6ab0"/><rect x="15.5" y="51.5" width="17" height="10" fill="url(#leaf)" opacity=".3"/><polygon points="22,64 26,64 27,68 21,68" fill="#c8cacc"/><rect x="16" y="68" width="14" height="1.6" rx=".8" fill="#eee"/><ellipse cx="33" cy="68.6" rx="1.6" ry="1" fill="#eee"/>
    <rect x="140" y="50" width="12" height="2" fill="#b0702a"/><path d="M141 52 l-1 18 M151 52 l1 18" stroke="#c0c0c0" stroke-width="1"/><path d="M140 50 q6 -12 12 0" fill="#b0702a"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".3"/>`,
  // Cuina: llarga, mobles blancs amb poms de fusta, sostre de fusta i prestatge de metall
  cuina: () => `<rect width="160" height="100" fill="#ecebe6"/><polygon points="0,0 160,0 160,14 0,8" fill="#7a4e2a"/>${[...Array(10)].map((_, i) => `<line x1="${i * 18}" y1="0" x2="${i * 18}" y2="${8 + i * .6}" stroke="#5a361a" stroke-width=".6"/>`).join('')}<rect x="100" y="8" width="40" height="3" rx="1.4" fill="#fffbe6"/>
    ${[...Array(12)].map((_, i) => `<line x1="0" y1="${30 + i * 4}" x2="110" y2="${30 + i * 4}" stroke="#dcdad2" stroke-width=".4"/>`).join('')}
    <polygon points="0,100 50,74 110,74 160,100" fill="#e2c8a8"/>${[0, 1, 2, 3].map((i) => `<line x1="${50 - i * 14}" y1="${74 + i * 7}" x2="${110 + i * 14}" y2="${74 + i * 7}" stroke="#cdb08c" stroke-width=".5"/>`).join('')}
    <polygon points="0,12 70,16 70,34 0,36" fill="#f2efe6" stroke="#d8d2c2" stroke-width=".6"/>${[0, 1, 2, 3].map((i) => `<line x1="${i * 18}" y1="${12.5 + i}" x2="${i * 18}" y2="35.5" stroke="#d8d2c2"/><circle cx="${i * 18 + 15}" cy="30" r="1" fill="#b07a40"/>`).join('')}
    <polygon points="0,52 74,50 74,54 0,58" fill="#7a7a80"/><polygon points="0,58 74,54 74,76 0,100" fill="#f2efe6"/>${[0, 1, 2].map((i) => `<line x1="${i * 24}" y1="${58 - i * 1.4}" x2="${i * 24}" y2="${100 - i * 8}" stroke="#d8d2c2"/><circle cx="${i * 24 + 20}" cy="${66 - i}" r="1" fill="#b07a40"/>`).join('')}
    <rect x="44" y="58" width="14" height="14" fill="#1a1a1a"/><rect x="46" y="60" width="10" height="9" fill="#2a2a2a"/>
    <rect x="30" y="42" width="10" height="9" rx="1" fill="#c8ccd0"/><ellipse cx="35" cy="42" rx="5" ry="1.4" fill="#e0e4e8"/><rect x="10" y="44" width="5" height="7" fill="#d0d4d8"/><rect x="18" y="44" width="2" height="8" fill="#4a2a1a"/>
    <path d="M118 20 V90 M146 20 V90" stroke="#a8acb0" stroke-width="1.4"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="118" y="${26 + i * 15}" width="28" height="1.4" fill="#a8acb0"/>`).join('')}
    ${[[122, 20, '#f7c948'], [132, 21, '#c0392b'], [122, 35, '#e8d8a0'], [136, 35, '#3a7ac0'], [124, 50, '#ddd'], [134, 50, '#a0522d'], [126, 65, '#e8e8e8']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="8" height="6" fill="${c}"/>`).join('')}
    <path d="M86 86 q4 -10 10 -4 q6 -6 8 4Z" fill="#1aa07a"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".35"/>`,
  // Habitació principal: parets taronges, bigues, llit amb manta d'estampat animal
  principal: () => `<rect width="160" height="100" fill="#e08a48"/><polygon points="0,0 160,0 160,18 0,18" fill="#6a4426"/>${beams(2, '#4a2e18', 14, 4)}
    <rect x="0" y="74" width="160" height="26" fill="#cfa874"/>${[...Array(8)].map((_, i) => `<line x1="0" y1="${76 + i * 3.4}" x2="160" y2="${76 + i * 3.4}" stroke="#bb9460" stroke-width=".4"/>`).join('')}
    <rect x="18" y="30" width="12" height="12" fill="#6a4426"/><rect x="20" y="32" width="8" height="8" fill="#ece0c8"/>
    ${lampW(80, 18)}
    <rect x="44" y="52" width="12" height="14" fill="#b07a40"/><rect x="45" y="56" width="10" height="3" fill="#8a5a28"/><rect x="104" y="52" width="12" height="14" fill="#b07a40"/><rect x="105" y="56" width="10" height="3" fill="#8a5a28"/><rect x="108" y="46" width="3" height="6" fill="#ddd"/>
    <polygon points="58,58 102,58 120,84 40,84" fill="#5a4030"/>${[...Array(18)].map((_, i) => `<ellipse cx="${48 + (i * 13) % 66}" cy="${62 + (i * 7) % 20}" rx="3" ry="1.6" fill="${i % 2 ? '#2a1a10' : '#c89a5a'}"/>`).join('')}
    <rect x="62" y="54" width="14" height="5" rx="2" fill="#f4eee2"/><rect x="84" y="54" width="14" height="5" rx="2" fill="#f4eee2"/>
    <rect x="46" y="84" width="68" height="4" fill="#8a6a40"/><rect x="48" y="88" width="2" height="8" fill="#6a4a28"/><rect x="110" y="88" width="2" height="8" fill="#6a4a28"/><rect x="60" y="80" width="12" height="5" fill="#222"/><rect x="80" y="79" width="14" height="6" rx="1" fill="#d8c090"/>
    <path d="M146 30 q6 20 0 50 q-6 10 -10 0 q4 -26 4 -50Z" fill="#f2eee6"/>
    ${rita(26, 86, .9)}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".45"/>`,
  // Habitació de la Martina i en Joan: llit amb cor, ós de peluix, Nova York de nit i cabina de Londres
  hmartina: () => `<rect width="160" height="100" fill="#f2efea"/><polygon points="110,0 160,0 160,100 110,80" fill="#e6e2da"/>
    <rect x="0" y="80" width="160" height="20" fill="#a06a3c"/>${[...Array(8)].map((_, i) => `<line x1="${i * 22}" y1="80" x2="${i * 22 - 10}" y2="100" stroke="#8a5a30" stroke-width=".5"/>`).join('')}
    ${paper(80, 14, 10)}
    <rect x="24" y="26" width="34" height="24" fill="#111"/><rect x="26" y="28" width="30" height="20" fill="#1a2030"/>${[...Array(8)].map((_, i) => `<rect x="${28 + i * 3.4}" y="${36 - (i % 3) * 3}" width="2.6" height="${12 + (i % 3) * 3}" fill="#3a4258"/>`).join('')}<rect x="38" y="30" width="2" height="18" fill="#5a6278"/><rect x="42" y="30" width="2" height="18" fill="#5a6278"/>
    <rect x="120" y="22" width="22" height="22" fill="#7a5a3a"/><rect x="122" y="24" width="18" height="18" fill="#e8e4dc"/><path d="M127 36 l4 -6 l4 6 M131 30 l-3 -4 M131 30 l3 -4" stroke="#666" stroke-width="1.2" fill="none"/>
    <path d="M60 60 q0 -14 20 -12 q20 -2 20 12Z" fill="#c08a50"/><path d="M76 52 q4 -4 8 0 q-4 6 -4 6 q0 0 -4 -6Z" fill="#a06a30"/>
    <rect x="50" y="62" width="72" height="20" fill="#d8d6d0"/>${[...Array(12)].map((_, i) => `<path d="M${54 + i * 6} 64 q2 4 0 8 q-2 4 0 8" stroke="#a8a49c" stroke-width=".6" fill="none"/>`).join('')}<rect x="50" y="58" width="72" height="6" rx="2" fill="#eae8e2"/>
    <circle cx="96" cy="52" r="6" fill="#f6f0e2"/><circle cx="92" cy="47" r="2.2" fill="#f6f0e2"/><circle cx="100" cy="47" r="2.2" fill="#f6f0e2"/><ellipse cx="96" cy="60" rx="7" ry="6" fill="#f6f0e2"/><circle cx="94" cy="51" r=".8" fill="#222"/><circle cx="98" cy="51" r=".8" fill="#222"/><path d="M93 56 h6" stroke="#7a3a2a" stroke-width="1.4"/>
    <rect x="74" y="58" width="16" height="6" rx="1.4" fill="#fff"/><text x="82" y="62.6" font-size="3.4" text-anchor="middle" fill="#c2185b" font-family="Fredoka, sans-serif" font-weight="700">MARTINA</text>
    <rect x="38" y="62" width="12" height="12" fill="#b07a40"/><rect x="42" y="54" width="5" height="8" fill="#c8202a"/><rect x="43" y="55.5" width="3" height="3" fill="#ffe8a0" opacity=".6"/>
    <rect x="6" y="36" width="16" height="50" fill="#c8a070"/><rect x="8" y="38" width="12" height="46" fill="#d8e0e4" opacity=".8"/><circle cx="14" cy="90" r="5" fill="#c8945a"/>
    <rect x="50" y="80" width="72" height="4" fill="#b07a40"/>${gos(140, 90, .9, '#241a16', '#241a16')}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".3"/>`,
  // Habitació d'en Bernat i l'Ori: edredó verd, banyes de cérvol, fletxes, finestra al prat
  hbernat: () => `<rect width="160" height="100" fill="#f4f2ee"/><polygon points="120,0 160,0 160,100 120,82" fill="#e8e6e0"/>
    <rect x="0" y="82" width="160" height="18" fill="#9a5a2e"/>${[...Array(9)].map((_, i) => `<line x1="${i * 20}" y1="82" x2="${i * 20 - 6}" y2="100" stroke="#7a4220" stroke-width=".6"/>`).join('')}
    ${win(56, 26, 22, 26, '#a8cce8')}
    ${paper(98, 16, 8)}
    <path d="M10 22 q6 -14 18 -18 M18 14 l-6 -8 M22 10 l2 -8" stroke="#6a4426" stroke-width="2.4" fill="none"/><ellipse cx="12" cy="26" rx="6" ry="7" fill="#4a2a18"/><path d="M20 16 q4 4 2 8" stroke="#3a7a3a" stroke-width="2" fill="none"/>
    ${[0, 1, 2].map((i) => `<line x1="112" y1="${38 + i * 6}" x2="140" y2="${40 + i * 6}" stroke="#2a2a2a" stroke-width="1"/><polygon points="140,${38 + i * 6} 144,${40.5 + i * 6} 140,${42 + i * 6}" fill="#2a2a2a"/><path d="M112 ${37 + i * 6} l-3 1.6 l3 1.6" fill="#555"/>`).join('')}
    <rect x="70" y="56" width="58" height="26" rx="4" fill="#9cb48c"/><path d="M72 62 q14 -4 26 2 t28 -2" stroke="#86a076" stroke-width="1.2" fill="none"/><path d="M76 72 q16 4 30 -2 t20 2" stroke="#86a076" stroke-width="1.2" fill="none"/>
    <rect x="112" y="50" width="16" height="8" rx="2" fill="#eee8d8"/><rect x="126" y="46" width="2" height="32" fill="#c8945a"/>
    <rect x="30" y="64" width="16" height="2" fill="#c8945a"/><rect x="31" y="66" width="2" height="16" fill="#c8945a"/><rect x="43" y="66" width="2" height="16" fill="#c8945a"/><rect x="32" y="58" width="12" height="6" fill="#bdbdc4"/>
    <rect x="34" y="84" width="26" height="10" fill="#f2efe6"/>${[0, 1, 2].map((i) => `<line x1="${38 + i * 8}" y1="84" x2="${38 + i * 8}" y2="94" stroke="#8a9a7a" stroke-width="1"/>`).join('')}<rect x="96" y="86" width="26" height="10" fill="#f2efe6"/>${[0, 1, 2].map((i) => `<line x1="${100 + i * 8}" y1="86" x2="${100 + i * 8}" y2="96" stroke="#8a9a7a" stroke-width="1"/>`).join('')}
    <ellipse cx="136" cy="90" rx="6" ry="2.6" fill="#22262e"/><ellipse cx="146" cy="92" rx="6" ry="2.6" fill="#22262e"/>
    <rect x="140" y="64" width="10" height="16" rx="2" fill="#c8945a"/><circle cx="145" cy="60" r="3" fill="#fff8e0"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".25"/>`,
  // Golfes: sostre inclinat de fusta, claraboia, tres llits, mapa del món
  golfes: () => `<rect width="160" height="100" fill="#ece4d8"/>
    <polygon points="0,0 80,0 80,40 0,70" fill="#b07a44"/><polygon points="160,0 80,0 80,40 160,70" fill="#a06c38"/>${[...Array(10)].map((_, i) => `<line x1="0" y1="${i * 7}" x2="80" y2="${i * 3}" stroke="#8a5a2a" stroke-width=".5"/><line x1="160" y1="${i * 7}" x2="80" y2="${i * 3}" stroke="#7a4e22" stroke-width=".5"/>`).join('')}
    <polygon points="70,0 90,0 84,44 76,44" fill="#3a2414"/>
    <polygon points="18,24 42,14 46,24 22,34" fill="#f8e8b0"/><polygon points="20,25 41,16 44,23 23,32" fill="#cfe6f6"/>
    <rect x="62" y="44" width="36" height="22" fill="#5a3a20"/><rect x="64" y="46" width="32" height="18" fill="#2a3a5a"/><path d="M67 52 q4 -4 8 0 t4 6 M82 50 q6 -2 10 4 q-4 4 -8 2" fill="#d8a040"/><path d="M70 58 q4 2 6 0 M86 58 q2 4 6 2" fill="#c03a2a" stroke="#c03a2a"/>
    ${lampW(80, 40)}
    <polygon points="0,100 0,74 160,74 160,100" fill="#8a6a48"/>${[...Array(10)].map((_, i) => `<line x1="${i * 18}" y1="74" x2="${i * 18 - 12}" y2="100" stroke="#6e5236" stroke-width=".6"/>`).join('')}
    ${[[6, 66, 30], [58, 66, 44], [116, 66, 40]].map(([x, y, w], k) => `<path d="M${x + 4} ${y} q${w / 2 - 4} -12 ${w - 8} 0" fill="#c8904a"/>${[0, 1, 2, 3].map((i) => `<line x1="${x + w / 2}" y1="${y}" x2="${x + 6 + i * (w - 12) / 3}" y2="${y - 7 + Math.abs(i - 1.5) * 3}" stroke="#a06a30" stroke-width=".8"/>`).join('')}<rect x="${x}" y="${y}" width="${w}" height="16" rx="2" fill="${k === 1 ? '#3e4462' : '#eeeae2'}"/>${k === 1 ? [...Array(10)].map((_, i) => `<path d="M${x + 4 + i * 4} ${y + 6} q2 -3 4 0 t4 0" stroke="#f2f2f2" stroke-width="1" fill="none"/>`).join('') : [...Array(6)].map((_, i) => `<text x="${x + 4 + i * (w / 6)}" y="${y + 10}" font-size="3" fill="#888" font-family="serif">${'ABCXYZ'[i]}</text>`).join('')}`).join('')}
    <rect x="128" y="70" width="18" height="12" rx="1.4" fill="#2a2e3a"/><rect x="132" y="68" width="10" height="3" fill="#2a2e3a"/>
    <ellipse cx="96" cy="94" rx="5" ry="2.4" fill="#1c1c1c"/>
    ${gos(32, 92, 1, '#c8955a', '#9a6a3a')}${gos(46, 94, .7, '#1c1614', '#1c1614')}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".4"/>`,
};

const cache = {};
export function roomSVG(id, cls = 'room-svg') {
  if (!SCENES[id]) return '';
  if (!cache[id]) cache[id] = `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${defs.replace(/id="(\w+)"/g, `id="$1-${id}"`)}${SCENES[id]().replace(/url\(#(\w+)\)/g, `url(#$1-${id})`)}</svg>`;
  return cache[id].replace('<svg ', `<svg class="${cls}" `);
}

// ---------- Plànol de la casa: les tres plantes, una al costat de l'altra ----------
// x,y,w,h en unitats del plànol
export const PLAN = {
  // Planta baixa: motos, neveres i trastos (amb l'escala); el jacuzzi fora
  motos: [20, 60, 380, 180],
  neveres: [20, 250, 380, 150],
  trastos: [20, 410, 380, 180],
  porxo: [230, 610, 170, 130],
  // Primera planta: la taula (menjador) i la cuina a dalt, la sala de la tele al mig, l'habitació i el bany a la dreta
  menjador: [460, 60, 230, 230],
  cuina: [700, 60, 180, 200],
  sala: [460, 300, 270, 300],
  principal: [740, 270, 140, 200],
  // Segona planta: Martina i Bernat a l'esquerra, passadís al mig, el bany i la Mariona a la dreta
  hmartina: [940, 60, 170, 250],
  hbernat: [940, 320, 170, 250],
  golfes: [1170, 190, 160, 380],
};
const FLOORS = [['Planta baixa', 210], ['Primera planta', 670], ['Segona planta', 1135]];
const CORRIDOR = [460, 610, 270, 130]; // l'escala de la primera planta: on són els que van pel passadís
export function planSVG({ highlight = [], marks = {}, labels = true, uid = 'm' } = {}) {
  const u = uid + '_'; // ids propis per a cada plànol de la pàgina
  const floor = (id, [x, y, w, h]) => {
    const on = highlight.includes(id);
    const fill = id === 'porxo' ? `url(#${u}pgrass)` : ['trastos', 'motos', 'neveres'].includes(id) ? `url(#${u}pred)` : id === 'cuina' ? `url(#${u}ptile)` : `url(#${u}pparq)`;
    return `<g class="pr ${on ? 'on' : ''}" data-room="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${on ? '#ffd76a55' : 'transparent'}" stroke="#2a1a10" stroke-width="12"/>
      ${labels ? (() => { const nm = CARD[id].short, fs = Math.min(w < 200 ? 32 : 40, (w - 18) / (nm.length * .56)); return `<text x="${x + w / 2}" y="${y + 46}" text-anchor="middle" class="pl-t" font-size="${w < 200 ? 32 : 40}">${CARD[id].emoji}</text><text x="${x + w / 2}" y="${y + 56 + fs}" text-anchor="middle" class="pl-n" font-size="${fs.toFixed(1)}">${nm}</text>`; })() : ''}</g>`;
  };
  const stairs = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#6b5a4d"/>${[...Array(Math.floor(w / 40))].map((_, i) => `<line x1="${x + 20 + i * 40}" y1="${y + 14}" x2="${x + 20 + i * 40}" y2="${y + h - 14}" stroke="#8a7868" stroke-width="5"/>`).join('')}`;
  let s = `<svg class="plan" viewBox="-20 -20 1370 780" xmlns="http://www.w3.org/2000/svg"><defs>
    <pattern id="${u}pparq" width="40" height="14" patternUnits="userSpaceOnUse"><rect width="40" height="14" fill="#d79a5a"/><path d="M0 14H40M20 0V14" stroke="#b97a3e" stroke-width="2"/></pattern>
    <pattern id="${u}ptile" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#e9dfcd" stroke="#cbbda3" stroke-width="2"/></pattern>
    <pattern id="${u}pred" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cf7d4f" stroke="#a95c36" stroke-width="2"/></pattern>
    <pattern id="${u}pgrass" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#6f9a52"/><path d="M5 25 l3 -8 M15 22 l2 -7 M24 27 l3 -9" stroke="#86b064" stroke-width="2"/></pattern>
    <pattern id="${u}pstone" width="36" height="24" patternUnits="userSpaceOnUse"><rect width="36" height="24" fill="#8f8270"/><ellipse cx="9" cy="6" rx="8" ry="5" fill="#a89a84"/><ellipse cx="27" cy="18" rx="8" ry="5" fill="#9a8c76"/></pattern>
  </defs>`;
  // murs de pedra de cada planta
  s += `<rect x="0" y="50" width="420" height="560" fill="url(#${u}pstone)"/><rect x="440" y="50" width="460" height="710" fill="url(#${u}pstone)"/><rect x="920" y="50" width="430" height="640" fill="url(#${u}pstone)"/>`;
  s += FLOORS.map(([t, x]) => `<text x="${x}" y="30" text-anchor="middle" class="pl-n" font-size="34">${t}</text>`).join('');
  const lbl = (x, y, t, c = '#fff') => `<text x="${x}" y="${y}" text-anchor="middle" class="pl-n" fill="${c}" font-size="26">${t}</text>`;
  const tileBox = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${u}ptile)" stroke="#2a1a10" stroke-width="8"/>`;
  // espais que no són casella: escales, passadís, banys i jardí
  s += stairs(20, 600, 200, 60) + lbl(120, 640, '↑ escala');
  s += `<rect x="20" y="670" width="200" height="70" fill="url(#${u}pgrass)" stroke="#2a1a10" stroke-width="8"/>` + lbl(120, 712, '🍺 La Trapa →', '#fff');
  s += stairs(CORRIDOR[0], CORRIDOR[1], CORRIDOR[2], CORRIDOR[3]) + lbl(CORRIDOR[0] + CORRIDOR[2] / 2, CORRIDOR[1] + 30, 'escales');
  s += tileBox(740, 480, 140, 160) + lbl(810, 568, '🛁 bany', '#5a4a3a');
  s += `<rect x="1112" y="60" width="56" height="620" fill="#7a6250"/>` + `<text x="1140" y="380" text-anchor="middle" fill="#e8dccb" font-size="22" transform="rotate(-90 1140 380)">passadís</text>`;
  s += tileBox(1170, 60, 160, 120) + lbl(1250, 128, '🛁 bany', '#5a4a3a');
  s += stairs(940, 580, 170, 90) + lbl(1025, 612, 'escales');
  for (const [id, r] of Object.entries(PLAN)) s += floor(id, r);

  // fitxes
  const put = (x, y, w, h, list, reserve = 104) => list.slice(0, 9).map((html, i) => {
    const n = Math.min(list.length, 9), cols = Math.min(n, 3), k = i % cols, r = Math.floor(i / cols);
    const sz = Math.max(16, Math.min(130, w / cols - 6, (h - reserve) / Math.ceil(n / cols)));
    return `<foreignObject x="${x + w / 2 - (cols * sz) / 2 + k * sz}" y="${y + h - sz - 8 - r * sz}" width="${sz}" height="${sz}"><div xmlns="http://www.w3.org/1999/xhtml" class="pm">${html}</div></foreignObject>`;
  }).join('');
  for (const [id, list] of Object.entries(marks)) {
    if (id === 'passadis') s += put(CORRIDOR[0] + 10, CORRIDOR[1] + 30, CORRIDOR[2] - 20, CORRIDOR[3] - 30, list.slice(0, 9), 0);
    else if (PLAN[id]) { const [x, y, w, h] = PLAN[id]; s += put(x, y, w, h, list); }
  }
  return s + '</svg>';
}
