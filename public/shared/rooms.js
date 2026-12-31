// Il·lustracions del pis d'Úbeda (reaprofitades del pis dels avis)
// del pis dels avis (fetes a partir de les fotos i del plànol)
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

const SCENES = {
  salon: () => `<rect width="160" height="100" fill="${WALL}"/>${parquet(70)}
    <rect x="20" y="78" width="110" height="20" fill="#7d7468" opacity=".8"/>
    <rect x="8" y="20" width="30" height="52" fill="#9a5b2c"/><rect x="11" y="23" width="11" height="27" fill="#d6dde0"/><rect x="24" y="23" width="11" height="27" fill="#d6dde0"/><rect x="10" y="53" width="26" height="17" fill="#8a4f24"/>
    <rect x="38" y="30" width="28" height="2" fill="#8a4f24"/><rect x="38" y="38" width="28" height="2" fill="#8a4f24"/><circle cx="44" cy="27" r="2" fill="#6a8fb0"/><circle cx="52" cy="27" r="2.4" fill="#e8e0d0"/><circle cx="60" cy="35" r="2" fill="#c0392b"/>
    <rect x="40" y="46" width="22" height="14" fill="#111"/><rect x="41" y="47" width="20" height="12" fill="#2b5a8a"/><rect x="38" y="60" width="28" height="12" fill="#9a5b2c"/>
    <rect x="66" y="40" width="12" height="32" fill="#9a5b2c"/><rect x="68" y="42" width="8" height="14" fill="#d6dde0"/>
    <rect x="96" y="14" width="34" height="56" fill="#dfe8ec"/><rect x="99" y="30" width="28" height="38" fill="#b9732f"/><rect x="99" y="30" width="28" height="38" fill="url(#leaf)" opacity=".5"/><rect x="92" y="12" width="7" height="60" fill="#f4ead8"/><rect x="127" y="12" width="7" height="60" fill="#f4ead8"/>
    <polygon points="86,12 72,70 100,70" fill="#2f6b3a"/><polygon points="86,22 76,50 96,50" fill="#3d8048"/><rect x="84" y="70" width="4" height="5" fill="#5a3a1a"/><polygon points="86,8 87.5,12 84.5,12" fill="#f7c948"/>
    <circle cx="80" cy="45" r="1.6" fill="#f7c948"/><circle cx="90" cy="38" r="1.6" fill="#e8e8e8"/><circle cx="84" cy="58" r="1.8" fill="#c0392b"/><circle cx="93" cy="60" r="1.6" fill="#f7c948"/><circle cx="79" cy="63" r="1.6" fill="#e8e8e8"/><circle cx="88" cy="28" r="1.4" fill="#c0392b"/>
    <path d="M76 40 Q86 46 96 40 M74 55 Q86 62 98 54" stroke="#f7c948" stroke-width=".8" fill="none"/>
    <rect x="112" y="62" width="46" height="18" rx="3" fill="#6f6862"/><rect x="112" y="54" width="46" height="10" rx="3" fill="#857d76"/><rect x="104" y="60" width="10" height="20" rx="3" fill="#857d76"/>
    <circle cx="140" cy="54" r="4.5" fill="#e3b58f"/><path d="M135.5 53 A4.5 4.5 0 0 1 144.5 53" fill="none" stroke="#aaa" stroke-width="1.2"/><rect x="128" y="58" width="22" height="7" rx="3" fill="#2d3a56"/>
    <rect x="58" y="74" width="34" height="5" fill="#9a5b2c"/><rect x="60" y="79" width="3" height="7" fill="#7a4520"/><rect x="87" y="79" width="3" height="7" fill="#7a4520"/>
    ${coco(48, 88, .9)}
    ${frame(140, 20, 12, 10)}${frame(146, 34, 9, 12, '#8aa')}
    <rect width="160" height="100" fill="url(#lamp)"/>`,
  cocina: () => `<rect width="160" height="100" fill="#f1ece2"/>
    <polygon points="0,100 60,62 100,62 160,100" fill="#e5d8c2"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${60 - i * 12}" y1="${62 + i * 7.5}" x2="${100 + i * 12}" y2="${62 + i * 7.5}" stroke="#d1c2a8" stroke-width=".5"/>`).join('')}
    <rect x="66" y="22" width="28" height="40" fill="#fff"/><rect x="69" y="25" width="22" height="36" fill="#cfe3ec"/><path d="M69 25 Q76 40 74 61 M91 25 Q84 40 86 61" stroke="#f1d0b0" stroke-width="3" fill="none"/><circle cx="102" cy="28" r="4" fill="#fff" stroke="#333" stroke-width=".7"/><line x1="102" y1="28" x2="102" y2="25.5" stroke="#333" stroke-width=".5"/><line x1="102" y1="28" x2="104" y2="28" stroke="#333" stroke-width=".5"/>
    <polygon points="0,10 60,32 60,46 0,40" fill="#b9733e"/><polygon points="0,50 60,52 60,62 0,70" fill="url(#granit)"/><polygon points="0,70 60,62 60,64 0,100" fill="#a8652f"/>
    <polygon points="8,40 30,44 30,49 8,49" fill="#cfd4d8"/><polygon points="14,30 28,33 30,44 8,40" fill="#b8bec3"/>
    <ellipse cx="18" cy="52" rx="7" ry="2.5" fill="#a8232c"/><rect x="11" y="44" width="14" height="8" fill="#c0303a"/><ellipse cx="18" cy="44" rx="7" ry="2" fill="#d84a52"/>
    <ellipse cx="40" cy="56" rx="6" ry="1.8" fill="#9aa"/><rect x="33" y="52" width="2" height="4" fill="#ddd"/>
    <polygon points="160,8 100,32 100,64 160,100" fill="#b9733e"/><polygon points="112,40 128,36 128,82 112,72" fill="#f4f4f4"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${114 + (i % 3) * 4}" y="${42 + Math.floor(i / 3) * 6 + (i % 2)}" width="3" height="3" fill="${['#c0392b', '#2b6cb0', '#f7c948', '#3a9d5d'][i % 4]}"/>`).join('')}
    <rect x="72" y="52" width="10" height="9" fill="#ddd"/><circle cx="85" cy="55" r="3" fill="#c55"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".6"/>`,
  hab1: () => `<rect width="160" height="100" fill="${WALL}"/><polygon points="120,0 160,0 160,100 120,74" fill="${WALL_D}"/>${parquet(74)}
    ${windowBlind(18, 12, 46, 36)}
    <rect x="26" y="52" width="30" height="16" fill="#f4f4f4"/>${[...Array(9)].map((_, i) => `<line x1="${28 + i * 3.2}" y1="52" x2="${28 + i * 3.2}" y2="68" stroke="#ccc" stroke-width=".6"/>`).join('')}
    <ellipse cx="132" cy="26" rx="4.5" ry="8" fill="#5a3a20"/><ellipse cx="132" cy="26" rx="3" ry="6" fill="#c8a46a"/>
    <rect x="84" y="40" width="42" height="26" fill="#a86a3a"/>
    <polygon points="70,58 132,58 150,92 50,92" fill="url(#flor)"/><polygon points="50,92 150,92 150,97 50,97" fill="#e4d6bc"/><polygon points="72,56 128,56 132,62 68,62" fill="#f8f2e6"/>
    <rect x="72" y="54" width="10" height="10" fill="#a86a3a"/><rect x="73" y="51" width="5" height="3" fill="#333"/>
    <polygon points="4,82 52,82 44,100 0,100" fill="#7d1f2c"/><polygon points="8,85 48,85 42,97 4,97" fill="none" stroke="#c9a24a" stroke-width=".7"/>
    <path d="M108 70 l8 -1 l2 5 l-9 1z" fill="#2d3a56"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".5"/>`,
  hab2: () => `<rect width="160" height="100" fill="${CEIL}"/><polygon points="0,0 60,24 60,72 0,100" fill="${WALL}"/><polygon points="160,0 104,24 104,72 160,100" fill="#f4f1ea"/><rect x="60" y="24" width="44" height="48" fill="${WALL}"/>
    <polygon points="0,100 60,72 104,72 160,100" fill="${PARQ}"/>
    <rect x="72" y="30" width="20" height="22" fill="#fff"/><rect x="74" y="34" width="16" height="16" fill="#8fb98a"/><rect x="74" y="34" width="16" height="9" fill="#5e636b"/><path d="M70 28 q4 10 -1 14 M94 28 q-4 10 1 14" stroke="#fff" stroke-width="3" fill="none"/>
    <polygon points="80,58 104,58 104,72 80,72" fill="#9ccaa0"/><rect x="88" y="55" width="12" height="5" rx="2" fill="#f2f2f2"/>
    <polygon points="60,56 82,56 82,60 60,62" fill="#e8dcc6"/><rect x="62" y="62" width="10" height="12" fill="#2a2a2a"/>
    <polygon points="104,24 160,0 160,100 104,72" fill="#f7f5f0"/>${[0, 1, 2].map((i) => `<line x1="${112 + i * 16}" y1="${21 - i * 7}" x2="${112 + i * 16}" y2="${75 + i * 8}" stroke="#d8d4ca"/>`).join('')}<polygon points="104,44 160,36 160,40 104,47" fill="#e3ded2"/>
    ${[0, 1, 2].map((i) => `<rect x="${12 + i * 14}" y="${30 + i * 3}" width="10" height="${14 - i * 2}" fill="#222"/><rect x="${13 + i * 14}" y="${31 + i * 3}" width="8" height="${12 - i * 2}" fill="${['#7a8fa8', '#c9a26a', '#8a6a5a'][i]}"/>`).join('')}
    <circle cx="62" cy="88" r="7" fill="#333"/><rect x="56" y="74" width="12" height="12" rx="2" fill="#444"/>${[0, 1, 2, 3].map((i) => `<line x1="62" y1="95" x2="${54 + i * 5}" y2="99" stroke="#999"/>`).join('')}
    <rect width="160" height="100" fill="url(#lamp)" opacity=".5"/>`,
  hab3: () => `<rect width="160" height="100" fill="${WALL}"/>${parquet(76)}
    ${frame(30, 10, 24, 20, '#7aa06a')}${frame(58, 12, 14, 16, '#e0b0a0')}${frame(76, 10, 16, 20, '#c0584a')}${frame(76, 34, 16, 22, '#6a9ac0')}${frame(56, 34, 16, 10, '#a890c0')}
    <circle cx="84" cy="44" r="2.5" fill="#f4f0ea"/><rect x="82" y="46" width="4" height="7" fill="#f4f0ea"/>
    <rect x="102" y="16" width="26" height="34" fill="#c8ccd0"/><rect x="105" y="22" width="20" height="26" fill="#9fc79a"/><rect x="105" y="19" width="20" height="10" fill="#5e636b"/><rect x="100" y="12" width="30" height="6" fill="#fff"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="146" cy="${12 + i * 12}" r="${5.5 - i * .4}" fill="#f0e8d8" stroke="#8a6a4a" stroke-width=".8"/><circle cx="146" cy="${12 + i * 12}" r="${3 - i * .2}" fill="${['#c08a4a', '#4a7a4a', '#4a6a8a', '#a89070', '#8a4a4a', '#6a6a6a'][i]}"/>`).join('')}
    <polygon points="70,60 128,56 136,64 74,70" fill="#e6dccb" stroke="#8a7a60" stroke-width=".7"/><path d="M80 63 q10 -4 20 0 t20 -2" stroke="#b08a5a" stroke-width=".6" fill="none"/><rect x="74" y="70" width="4" height="10" fill="#d8c8a8"/><rect x="128" y="64" width="4" height="12" fill="#d8c8a8"/>
    <rect x="104" y="48" width="3" height="10" fill="#222"/><polygon points="100,46 110,46 106,42" fill="#222"/>
    <rect x="6" y="20" width="4" height="78" fill="#e8dcc0"/><rect x="40" y="20" width="4" height="78" fill="#e8dcc0"/><rect x="6" y="38" width="38" height="6" fill="#a59885"/><rect x="6" y="72" width="38" height="6" fill="#6d5a48"/><rect x="8" y="32" width="30" height="7" rx="3" fill="#ece4d6"/><rect x="8" y="64" width="30" height="8" rx="3" fill="#7a5a44"/>
    <circle cx="16" cy="30" r="4" fill="#b8864e"/><circle cx="13" cy="27" r="1.6" fill="#b8864e"/><circle cx="19" cy="27" r="1.6" fill="#b8864e"/><rect x="22" y="30" width="12" height="6" fill="#2aa0a8"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".5"/>`,
  bano1: () => `<rect width="160" height="100" fill="url(#tile)"/><rect y="52" width="160" height="7" fill="#8a7d70"/><polygon points="0,86 160,80 160,100 0,100" fill="#8f9092"/>
    <rect x="10" y="10" width="46" height="2.5" fill="#bbb"/>${[0, 1, 2].map((i) => `<circle cx="${14 + i * 19}" cy="9" r="3.4" fill="#fffbe6" stroke="#ccc" stroke-width=".5"/>`).join('')}
    <rect x="12" y="14" width="42" height="34" fill="#9aa6ae"/><rect x="14" y="16" width="38" height="30" fill="#b9c6cc"/><rect x="18" y="20" width="10" height="24" fill="#7a5a3a" opacity=".6"/>
    <rect x="6" y="56" width="56" height="8" rx="1" fill="#efe4cf"/><ellipse cx="32" cy="60" rx="13" ry="3.5" fill="#fff"/><rect x="31" y="53" width="2" height="5" fill="#bbb"/>
    <rect x="8" y="64" width="52" height="28" fill="#3a2a24"/><line x1="34" y1="64" x2="34" y2="92" stroke="#221814"/><rect x="38" y="70" width="5" height="1" fill="#ccc"/><rect x="28" y="70" width="5" height="1" fill="#ccc"/>
    <path d="M68 72 h14 v10 q-7 8 -14 0z" fill="#fff"/>
    <rect x="88" y="68" width="70" height="16" fill="#f4f0ea"/><rect x="88" y="18" width="70" height="1.6" fill="#ddd"/>${[...Array(12)].map((_, i) => `<circle cx="${90 + i * 6}" cy="19" r="1" fill="none" stroke="#bbb" stroke-width=".5"/>`).join('')}
    <path d="M90 20 Q96 50 92 82 L150 80 Q154 50 156 20 Z" fill="#ecdcc4"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${98 + i * 10} 20 q-2 30 1 60" stroke="#d8c4a4" stroke-width=".8" fill="none"/>`).join('')}
    <rect x="96" y="66" width="22" height="5" fill="#e8d47a"/>`,
  bano2: () => `<rect width="160" height="100" fill="url(#mosaic)"/><polygon points="0,84 160,82 160,100 0,100" fill="#e8e0d4"/>${[0, 1, 2, 3].map((i) => `<line x1="${i * 45}" y1="84" x2="${i * 45 - 10}" y2="100" stroke="#d4cabb"/>`).join('')}
    <rect x="8" y="10" width="50" height="76" fill="#dfe9ee" opacity=".55" stroke="#aab4ba" stroke-width="1.5"/><line x1="33" y1="10" x2="33" y2="86" stroke="#aab4ba" stroke-width="1.5"/><rect x="34" y="40" width="22" height="30" fill="#fff" opacity=".6"/><path d="M20 20 q6 -4 8 4" stroke="#999" fill="none" stroke-width="1.2"/>
    <rect x="14" y="30" width="10" height="3" fill="#bbb"/><rect x="15" y="24" width="3" height="6" fill="#3a9ad8"/><rect x="19" y="25" width="3" height="5" fill="#fff"/>
    <rect x="4" y="44" width="5" height="38" fill="#7a2a6a"/>
    <rect x="66" y="56" width="18" height="12" rx="2" fill="#fff" stroke="#ddd"/><path d="M64 70 h22 q0 8 -11 9 q-11 -1 -11 -9z" fill="#fff" stroke="#ddd"/><rect x="70" y="78" width="10" height="7" fill="#fff"/>
    <rect x="100" y="22" width="30" height="28" fill="#c89a5a"/><rect x="102" y="24" width="26" height="24" fill="#a9bcc8"/><rect x="98" y="18" width="40" height="3" fill="#fffbe0"/>
    <path d="M100 58 h30 q0 10 -15 12 q-15 -2 -15 -12z" fill="#fff" stroke="#ddd"/><rect x="111" y="68" width="8" height="16" fill="#fff" stroke="#ddd"/><rect x="113" y="54" width="2" height="5" fill="#bbb"/>
    <polygon points="142,0 160,0 160,100 142,92" fill="#b07a48"/>`,
  entrada: () => `<rect width="160" height="100" fill="#f3e6cf"/><polygon points="0,0 56,24 56,76 0,100" fill="${WALL}"/><polygon points="160,0 104,24 104,76 160,100" fill="${WALL_D}"/><rect x="56" y="24" width="48" height="52" fill="#f5dc9a"/>
    <polygon points="0,100 56,76 104,76 160,100" fill="#a06a3c"/>
    <rect x="66" y="28" width="28" height="48" fill="#b8723e" stroke="#8a5028" stroke-width="1.2"/><circle cx="90" cy="54" r="1.2" fill="#ddd"/><rect x="85" y="40" width="6" height="3" fill="#222"/>
    <path d="M78 32 v12 q0 4 -4 4 h-2 q-2 -3 1 -5 v-11z" fill="#c62a3a"/><rect x="74" y="30" width="6" height="3" fill="#fff"/><polygon points="76,36 78,40 74,40" fill="#2a7a3a"/>
    <polygon points="30,54 46,52 46,82 30,86" fill="#d9b07a"/>${[0, 1].map((i) => `<rect x="${14 + i * 12}" y="${30 + i * 2}" width="8" height="8" fill="#2a2a2a"/><rect x="${15 + i * 12}" y="${31 + i * 2}" width="6" height="6" fill="${i ? '#6a9a6a' : '#8aaa8a'}"/>`).join('')}
    <rect x="40" y="38" width="6" height="9" rx="1" fill="#f4f4f4" stroke="#bbb"/>
    <rect x="14" y="74" width="9" height="18" rx="2" fill="#f4f4f4"/><path d="M16 74 q2 -14 4 -16 M20 74 q4 -12 1 -16" stroke="#5a3a2a" stroke-width="1.2" fill="none"/>
    ${[...Array(6)].map((_, i) => `<path d="M142 30 l${Math.cos(i * 1.05) * 10} ${Math.sin(i * 1.05) * 10} l3 2z" fill="#d8202e"/>`).join('')}<circle cx="142" cy="30" r="3" fill="#f0d070"/>
    <path d="M110 90 q4 -14 10 -18 q2 10 -4 18z" fill="#4f7f45"/><path d="M114 90 h10 l-2 8 h-6z" fill="#7a5a3a"/>
    <rect width="160" height="100" fill="url(#lamp)" opacity=".6"/>`,
  // el balcó (reaprofitat de la terrassa dels avis)
  balcon: () => `<rect width="160" height="100" fill="#8fc3ea"/><rect y="38" width="70" height="20" fill="#c99e78"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${i * 12}" y="${30 + (i % 3) * 4}" width="9" height="${22 - (i % 3) * 4}" fill="${['#d18a62', '#e0a77e', '#b9765a'][i % 3]}"/>`).join('')}
    <ellipse cx="20" cy="56" rx="26" ry="10" fill="#a0764a"/><ellipse cx="50" cy="58" rx="22" ry="8" fill="#8f6a3f"/>
    <polygon points="0,0 160,0 160,12 0,26" fill="#7a5a3a"/><polygon points="0,26 160,12 160,16 0,30" fill="#c9a26a"/>
    <polygon points="80,10 160,4 160,100 100,100" fill="url(#brick)"/><rect x="108" y="30" width="44" height="60" fill="#dfe6ea" stroke="#999"/><rect x="111" y="33" width="38" height="54" fill="#9db7b4" opacity=".7"/>
    <polygon points="0,62 100,62 130,100 0,100" fill="url(#terra)"/>
    <rect x="0" y="50" width="70" height="1.5" fill="#bbb"/>${[...Array(18)].map((_, i) => `<line x1="${i * 4}" y1="51" x2="${i * 4}" y2="66" stroke="#bbb" stroke-width=".6"/>`).join('')}
    ${[[10, 66], [26, 64], [42, 63]].map(([x, y]) => `<path d="M${x - 5} ${y} h10 l-2 8 h-6z" fill="#c4683a"/><ellipse cx="${x}" cy="${y - 4}" rx="7" ry="6" fill="#4f8f45"/><path d="M${x - 6} ${y - 2} l-3 -8 M${x + 4} ${y - 4} l5 -7" stroke="#3b7a36" stroke-width="1.5"/>`).join('')}
    <rect x="56" y="44" width="22" height="2" fill="#ddd"/><path d="M58 46 v14 M64 46 v16 M70 46 v13 M76 46 v15" stroke="#eee" stroke-width=".7"/><rect x="60" y="46" width="12" height="16" fill="#555b63"/>
    <path d="M84 84 h9 l-2 8 h-5z" fill="#2c7fc5"/><path d="M93 86 l6 -3" stroke="#2c7fc5" stroke-width="1.5"/>
    <rect x="96" y="40" width="2" height="52" fill="#c9ccd0"/><rect x="104" y="40" width="2" height="52" fill="#c9ccd0"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="96" y="${46 + i * 9}" width="10" height="1.5" fill="#c9ccd0"/>`).join('')}
    <path d="M118 94 h20 l-3 6 h-14z" fill="#fff"/>${[...Array(8)].map((_, i) => `<path d="M128 90 l${Math.cos(i * .8) * 11} ${Math.sin(i * .8) * 6 - 3} l2 2z" fill="#d8202e"/>`).join('')}<circle cx="128" cy="88" r="5" fill="#c51a28"/><circle cx="128" cy="88" r="1.2" fill="#f7c948"/>`,
  // habitació 4: com la 1 però amb parets blaves i edredó de quadres
  hab4: () => SCENES.hab1().replace(/#f2c862/g, '#a9c6e0').replace(/#ddb04a/g, '#8fb0cc').replace(/url\(#flor\)/g, 'url(#tile)'),
};

const cache = {};
export function roomSVG(id, cls = 'room-svg') {
  if (!SCENES[id]) return '';
  if (!cache[id]) cache[id] = `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${defs.replace(/id="(\w+)"/g, `id="$1-${id}"`)}${SCENES[id]().replace(/url\(#(\w+)\)/g, `url(#$1-${id})`)}</svg>`;
  return cache[id].replace('<svg ', `<svg class="${cls}" `);
}

// La mateixa il·lustració però com a imatge (<img> amb un blob SVG fet una sola vegada): a la tele, un SVG en línia
// són centenars de nodes que es tornen a pintar a cada fotograma; una imatge es rasteritza una vegada i prou.
const urls = {};
export function roomURL(id) {
  if (!SCENES[id]) return '';
  if (!urls[id]) {
    const svg = roomSVG(id, 'r');
    try { urls[id] = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); } catch { urls[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  }
  return urls[id];
}
export function roomImg(id, cls = '') {
  const u = roomURL(id);
  return u ? `<img class="room-img${cls ? ' ' + cls : ''}" src="${u}" alt="" draggable="false">` : '';
}

// ---------- Plano del piso (el dibujo de la familia, girado para que quepa en la tele) ----------
// El pasillo va por arriba: la entrada a la izquierda y el salón al fondo, a la derecha.
// Debajo del pasillo, en fila: hab. de los primos, hab. de José, la cocina, el aseo y el baño con la hab. de la abuela, y la hab. de las primas. El balcón, a la derecha del salón y de la hab. de las primas.
export const PLAN = {
  entrada: [20, 20, 210, 200],
  hab1: [20, 240, 220, 500],
  hab2: [250, 240, 220, 500],
  cocina: [480, 240, 220, 500],
  bano2: [710, 240, 330, 150],
  bano1: [710, 400, 330, 150],
  hab3: [710, 560, 330, 180],
  salon: [1050, 20, 210, 380],
  hab4: [1050, 410, 210, 330],
  balcon: [1270, 20, 90, 720],
};
const CORRIDOR = [240, 20, 800, 200];
export function planSVG({ highlight = [], marks = {}, labels = true, uid = 'm', off = [] } = {}) {
  const u = uid + '_';
  // etiquetes grans (es veuen bé a la tele); a les estances baixes, emoji i nom en una sola línia; el balcó (estret), en vertical
  const floor = (id, [x, y, w, h]) => {
    const on = highlight.includes(id);
    const fill = id.startsWith('bano') || id === 'cocina' ? `url(#${u}ptile)` : id === 'balcon' ? `url(#${u}pterra)` : `url(#${u}pparq)`;
    const nm = CARD[id].short, em = CARD[id].emoji;
    let lab = '';
    if (labels) {
      if (w < 150) {
        const fs = Math.min(w * 0.62, (h * 0.5) / (nm.length * 0.6));
        const cy = y + 92 + (nm.length * 0.6 * fs) / 2;
        lab = `<text x="${x + w / 2}" y="${y + 58}" text-anchor="middle" class="pl-t" font-size="${Math.min(44, w * 0.6).toFixed(1)}">${em}</text><text transform="translate(${x + w / 2 + fs * 0.36} ${cy}) rotate(-90)" text-anchor="middle" class="pl-n" font-size="${fs.toFixed(1)}">${nm}</text>`;
      } else if (h < 200) {
        const fs = Math.min(54, (w - 24) / ((nm.length + 1.7) * 0.58));
        lab = `<text x="${x + w / 2}" y="${y + fs + 10}" text-anchor="middle" class="pl-n" font-size="${fs.toFixed(1)}">${em} ${nm}</text>`;
      } else {
        const fs = Math.min(58, (w - 24) / (nm.length * 0.58));
        lab = `<text x="${x + w / 2}" y="${y + 56}" text-anchor="middle" class="pl-t" font-size="44">${em}</text><text x="${x + w / 2}" y="${y + 68 + fs}" text-anchor="middle" class="pl-n" font-size="${fs.toFixed(1)}">${nm}</text>`;
      }
    }
    const shut = off.includes(id); // estància que no surt en aquesta partida
    return `<g class="pr ${on ? 'on' : ''} ${shut ? 'off' : ''}" data-room="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${on ? '#ffd76a55' : shut ? '#000000a8' : 'transparent'}" stroke="#2a1a10" stroke-width="12"/>${lab}</g>`;
  };
  // espai que ocupa l'etiqueta a dalt de cada estància (les fitxes van a sota)
  const labelH = (id, [, , w, h]) => (!labels ? 10 : w < 150 ? h * 0.62 : h < 200 ? 72 : 140);
  let s = `<svg class="plan" viewBox="-20 -20 1400 780" xmlns="http://www.w3.org/2000/svg"><defs>
    <pattern id="${u}pparq" width="40" height="14" patternUnits="userSpaceOnUse"><rect width="40" height="14" fill="#d79a5a"/><path d="M0 14H40M20 0V14" stroke="#b97a3e" stroke-width="2"/></pattern>
    <pattern id="${u}ptile" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#e9dfcd" stroke="#cbbda3" stroke-width="2"/></pattern>
    <pattern id="${u}pterra" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cf7d4f" stroke="#a95c36" stroke-width="2"/></pattern>
    <pattern id="${u}pcorr" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="#efe6d4" stroke="#d6c8ae" stroke-width="2"/></pattern>
  </defs>
  <rect x="0" y="0" width="1380" height="760" fill="#2a1a10"/>`;
  const [cx, cy, cw, ch] = CORRIDOR;
  s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="url(#${u}pcorr)"/><text x="${cx + cw / 2}" y="${cy + 40}" text-anchor="middle" class="pl-n" fill="#6a5440" font-size="34">pasillo</text>`;
  for (const [id, r] of Object.entries(PLAN)) s += floor(id, r);
  // la puerta de la calle (el cuarto de círculo del dibujo) y las ventanas a la calle
  s += `<path d="M30 30 h70 a70 70 0 0 1 -70 70 z" fill="#f6e7c8" opacity=".6" stroke="#8a5a30" stroke-width="3"/><rect x="0" y="24" width="12" height="76" fill="#8a5a30"/>`;
  s += [20, 250, 480, 710].map((x, i) => `<rect x="${x + 40}" y="736" width="${[140, 140, 140, 250][i]}" height="12" fill="#bfe3f5"/>`).join('') + `<rect x="1364" y="60" width="10" height="640" fill="#9a9a9a"/><rect x="1080" y="736" width="150" height="12" fill="#bfe3f5"/>`;
  // fichas
  const put = (x, y, w, h, list, reserve = 96) => list.slice(0, 12).map((html, i) => {
    const n = Math.min(list.length, 12), cols = w < 150 ? 1 : Math.min(n, w > h * 1.6 ? 6 : 3), k = i % cols, r = Math.floor(i / cols);
    const sz = Math.max(16, Math.min(120, w / cols - 6, (h - reserve - 8) / Math.ceil(n / cols)));
    return `<foreignObject x="${x + w / 2 - (cols * sz) / 2 + k * sz}" y="${y + h - sz - 8 - r * sz}" width="${sz}" height="${sz}"><div xmlns="http://www.w3.org/1999/xhtml" class="pm">${html}</div></foreignObject>`;
  }).join('');
  for (const [id, list] of Object.entries(marks)) {
    if (id === 'passadis') s += put(cx + 10, cy + 50, cw - 20, ch - 50, list, 0);
    else if (PLAN[id]) { const [x, y, w, h] = PLAN[id]; s += put(x, y, w, h, list, labelH(id, PLAN[id])); }
  }
  return s + '</svg>';
}
