// Escriu a stdout la llista de frases del narrador (JSON {hash: {t, dark, hype}})
// Inclou també les frases fixes dels jocs de festa (export SAY a public/games/*-data.js)
import { readdirSync } from 'node:fs';
import { allTexts, darkTexts, hypeTexts, hashText } from '../public/shared/narration.js';
const dark = darkTexts(), hype = hypeTexts();
const extra = [];
for (const f of readdirSync(new URL('../public/games/', import.meta.url))) {
  if (!f.endsWith('-data.js')) continue;
  const m = await import(new URL('../public/games/' + f, import.meta.url));
  if (Array.isArray(m.SAY)) extra.push(...m.SAY);
  if (Array.isArray(m.SAY_HYPE)) for (const t of m.SAY_HYPE) { extra.push(t); hype.add(t); } // (veu de Coco DJ)
}
const out = {};
for (const t of [...allTexts(), ...extra]) out[hashText(t)] = { t, dark: dark.has(t), hype: hype.has(t) };
process.stdout.write(JSON.stringify(out));
