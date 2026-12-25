// Escriu a stdout la llista de frases del narrador (JSON {hash: {t, dark}})
import { allTexts, darkTexts, hashText } from '../public/shared/narration.js';
const dark = darkTexts();
const out = {};
for (const t of allTexts()) out[hashText(t)] = { t, dark: dark.has(t) };
process.stdout.write(JSON.stringify(out));
