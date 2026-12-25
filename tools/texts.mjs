// Escriu a stdout la llista de frases del narrador (JSON {hash: {t, dark, hype}})
import { allTexts, darkTexts, hypeTexts, hashText } from '../public/shared/narration.js';
const dark = darkTexts(), hype = hypeTexts();
const out = {};
for (const t of allTexts()) out[hashText(t)] = { t, dark: dark.has(t), hype: hype.has(t) };
process.stdout.write(JSON.stringify(out));
