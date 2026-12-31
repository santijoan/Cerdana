// Còpia "antiga" de ./public a ./public/legacy per als navegadors vells (Smart TV Samsung Tizen 6 = Chrome 76,
// iPads vells…). Els fonts fan servir ?. ?? ||= (Chrome 80/85) i CSS modern (gap a flex, inset, color-mix,
// aspect-ratio, clamp/min/max…). En aquests navegadors un sol SyntaxError trencaria tota la pàgina.
// tv.html i play.html proven la sintaxi moderna i, si falla, carreguen /legacy/… (JS i CSS).
//   node tools/legacy.mjs        (ho fa sol tools/upload.sh abans de pujar; en local, torna-ho a executar si canvies JS/CSS)
import * as esbuild from 'esbuild';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUB = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const OUT = join(PUB, 'legacy');
const SKIP = new Set(['legacy', 'vendor', 'audio', 'emoji']);
const TARGET = 'chrome76';

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (!(d === PUB && SKIP.has(f))) walk(p); }
    else if (/\.(m?js|css)$/.test(f)) files.push(p);
  }
})(PUB);

// ---------- CSS ----------
const NAMED = { transparent: [0, 0, 0, 0], white: [255, 255, 255, 1], black: [0, 0, 0, 1], red: [255, 0, 0, 1], gold: [255, 215, 0, 1] };
function parseColor(c) {
  c = c.trim().toLowerCase();
  if (NAMED[c]) return NAMED[c];
  let m = c.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p[3] ?? 1]; }
  return null;
}
// divideix per comes del primer nivell
function splitTop(s) {
  const out = []; let d = 0, cur = '';
  for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur);
  return out.map((x) => x.trim());
}
// troba crides fn( … ) amb parèntesis equilibrats i les substitueix
function replaceFn(src, name, f) {
  let i = 0, out = '';
  const re = new RegExp('(^|[^-\\w])' + name + '\\(', 'g');
  let m;
  while ((m = re.exec(src))) {
    const start = m.index + m[1].length, open = start + name.length;
    let d = 0, j = open;
    for (; j < src.length; j++) { if (src[j] === '(') d++; else if (src[j] === ')') { d--; if (!d) break; } }
    out += src.slice(i, start) + f(src.slice(open + 1, j));
    i = j + 1; re.lastIndex = i;
  }
  return out + src.slice(i);
}
function colorMix(args) {
  const parts = splitTop(args);
  if (parts.length < 3) return parts[1] || 'transparent';
  const comp = parts.slice(1).map((p) => { const m = p.match(/^(.*?)\s+([\d.]+)%$/); return m ? { c: m[1].trim(), w: +m[2] } : { c: p, w: null }; });
  const [a, b] = comp;
  if (a.w == null && b.w == null) a.w = b.w = 50; else if (a.w == null) a.w = 100 - b.w; else if (b.w == null) b.w = 100 - a.w;
  const ca = parseColor(a.c), cb = parseColor(b.c);
  if (ca && cb) {
    const t = a.w / (a.w + b.w);
    const al = ca[3] * t + cb[3] * (1 - t);
    const ch = (k) => (al ? Math.round((ca[k] * ca[3] * t + cb[k] * cb[3] * (1 - t)) / al) : 0);
    return `rgba(${ch(0)},${ch(1)},${ch(2)},${+al.toFixed(3)})`;
  }
  // amb var(): no es pot calcular; es queda el color que pesa més
  const dom = a.w >= b.w ? a : b;
  return dom.c;
}
const tidy = (v) => v.trim();
function fixValue(prop, v) {
  if (/color-mix\(/.test(v)) v = replaceFn(v, 'color-mix', colorMix);
  if (/clamp\(/.test(v)) v = replaceFn(v, 'clamp', (x) => splitTop(x)[1] || x);
  if (/(^|[^-\w])min\(/.test(v)) v = replaceFn(v, 'min', (x) => splitTop(x)[0]);
  if (/(^|[^-\w])max\(/.test(v)) v = replaceFn(v, 'max', (x) => splitTop(x).slice(-1)[0]);
  v = v.replace(/(\d)(dvh|svh|lvh)\b/g, '$1vh').replace(/(\d)(dvw|svw|lvw)\b/g, '$1vw');
  return v;
}
function decls(body) {
  // declaracions d'una regla simple (sense blocs niats)
  const out = []; let d = 0, cur = '';
  for (const ch of body) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ';' && !d) { out.push(cur); cur = ''; } else cur += ch; }
  if (cur.trim()) out.push(cur);
  return out.map((x) => { const k = x.indexOf(':'); return k < 0 ? null : { p: x.slice(0, k).trim().toLowerCase(), v: x.slice(k + 1).trim() }; }).filter((x) => x && x.p);
}
const box4 = (v) => { const p = v.split(/\s+/); return [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]]; };
const TRANSFORM_PROPS = { translate: (v) => `translate(${v.split(/\s+/).join(',')})`, scale: (v) => `scale(${v.split(/\s+/).join(',')})`, rotate: (v) => `rotate(${v})` };
let gridSel = new Set();
const unknownGap = new Set(); // contenidors amb gap dels quals no se sap el display (no s'hi fan les correccions de gapFixups)
function fixRule(sel, body, inKeyframes) {
  const ds = decls(body);
  const out = [];
  const extra = [];
  const tf = [];
  const display = ds.filter((d) => d.p === 'display').map((d) => d.v).pop() || '';
  // un modificador (.ctv-box.ul, .cp-hand.sm) que només canvia el gap hereta display/direcció de la regla base
  const base = display ? null : sel.split(',').map((s) => baseInfo(s.trim())).find(Boolean);
  const isGrid = /grid/.test(display) || ds.some((d) => /^grid-template/.test(d.p)) || sel.split(',').some((s) => gridSel.has(s.trim())) || /grid/.test(base?.display || '');
  const dir = (ds.filter((d) => d.p === 'flex-direction' || d.p === 'flex-flow').map((d) => d.v).pop() || base?.dir || '');
  const wrapV = ds.filter((d) => d.p === 'flex-wrap' || d.p === 'flex-flow').map((d) => d.v).join(' ') || base?.wrap || '';
  const wrap = /wrap/.test(wrapV) && !/nowrap/.test(wrapV);
  for (const d of ds) {
    let { p, v } = d;
    if (p.startsWith('--')) { out.push(`${p}:${v}`); continue; }
    v = fixValue(p, v);
    if (p === 'inset') { const [t, r, b, l] = box4(v.replace(/\s*!important/, '')); const imp = /!important/.test(v) ? ' !important' : ''; out.push(`top:${t}${imp}`, `right:${r}${imp}`, `bottom:${b}${imp}`, `left:${l}${imp}`); continue; }
    if (TRANSFORM_PROPS[p] && !/^(none|0)$/.test(v)) { tf.push(TRANSFORM_PROPS[p](v)); continue; }
    if ((p === 'gap' || p === 'row-gap' || p === 'column-gap') && !isGrid && !inKeyframes) {
      // flex gap (Chrome 84): s'imita amb marges als fills
      const g = v.split(/\s+/);
      const rg = p === 'column-gap' ? '0px' : g[0], cg = p === 'row-gap' ? '0px' : g[1] ?? g[0];
      const kids = (q) => sel.split(',').map((s) => s.trim()).filter((s) => !/::|:(before|after)\b/.test(s)).map((s) => s + q).join(',');
      const k1 = kids(' > * + *'), k2 = kids(' > *');
      if (!display && !base && !dir) { sel.split(',').forEach((x) => unknownGap.add(x.trim())); if (process.env.LEGACY_DEBUG) console.error('gap sense display:', sel); }
      if (k1) {
        if (/column/.test(dir)) { if (rg !== '0px' && rg !== '0') extra.push(`${k1}{margin-top:${rg}}`); }
        else if (wrap) extra.push(`${k2}{margin:calc(${rg} / 2) calc(${cg} / 2)}`);
        else if (cg !== '0px' && cg !== '0') extra.push(`${k1}{margin-left:${cg}}`);
      }
      continue;
    }
    if (p === 'aspect-ratio') {
      const w = ds.find((x) => x.p === 'width'), h = ds.find((x) => x.p === 'height');
      const r = v.split('/').map((x) => parseFloat(x));
      const ratio = r.length > 1 ? r[0] / r[1] : r[0];
      if (w && !h && /^[\d.]+(px|rem|em|vw|vh)$/.test(w.v) && ratio) { const m = w.v.match(/^([\d.]+)(.*)$/); out.push(`height:${+(m[1] / ratio).toFixed(3)}${m[2]}`); }
      else if (h && !w && /^[\d.]+(px|rem|em|vw|vh)$/.test(h.v) && ratio) { const m = h.v.match(/^([\d.]+)(.*)$/); out.push(`width:${+(m[1] * ratio).toFixed(3)}${m[2]}`); }
      continue;
    }
    out.push(`${p}:${v}`);
  }
  if (tf.length) {
    const t = out.findIndex((x) => x.startsWith('transform:'));
    if (t >= 0) out[t] = out[t].replace(/^transform:\s*none/, 'transform:') + ' ' + tf.join(' ');
    else out.push('transform:' + tf.join(' '));
  }
  return `${sel}{${out.join(';')}}` + extra.join('');
}
// passada ràpida: selectors amb display:grid (per no imitar gap en graelles)
// i, per selector, display / flex-direction / flex-wrap (per als modificadors que només porten gap)
const layoutSel = new Map();
function collectGrid(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/display\s*:\s*(inline-)?grid/.test(m[2])) m[1].split(',').forEach((s) => gridSel.add(s.trim()));
    const g = (re) => (m[2].match(re) || [])[1] || '';
    const display = g(/(?:^|;)\s*display\s*:\s*([^;]+)/), dir = g(/(?:^|;)\s*flex-(?:direction|flow)\s*:\s*([^;]+)/), wrap = g(/(?:^|;)\s*flex-(?:wrap|flow)\s*:\s*([^;]+)/);
    if (display || dir || wrap) m[1].split(',').forEach((s) => { const k = s.trim(), o = layoutSel.get(k) || {}; layoutSel.set(k, { display: display || o.display || '', dir: dir || o.dir || '', wrap: wrap || o.wrap || '' }); });
  }
}
// on és definit el display d'un selector que només porta gap: «.a.b:hover» → «.a.b» → «.a», i també sense part del context
// del davant («#s-lobby .lobby.fit1 .slots» → «.lobby.fit1 .slots» → «.slots», «.x .y .z» → «.x .z») i sense :has()/:not()
function baseInfo(s) {
  const strip = (x) => x.replace(/(?<=[^\s>+~])(\.[\w-]+|:[\w-]+(\([^)]*\))?|\[[^\]]*\])$/, '');
  const ok = (k) => { const o = layoutSel.get(k); return o && (o.display || o.dir) ? o : null; };
  const ctx = [s.trim()];
  const noPs = s.replace(/:(has|not|is|where)\((?:[^()]|\([^()]*\))*\)/g, '').trim();
  if (noPs !== ctx[0] && noPs) ctx.push(noPs);
  for (const c of ctx.slice()) {
    const parts = c.split(/\s*[\s>+~]\s*/), last = parts.pop(), n = parts.length;
    if (n > 5) continue;
    const subs = [];
    for (let mask = (1 << n) - 2; mask >= 0; mask--) subs.push(parts.filter((_, k) => mask & (1 << k)).concat(last).join(' '));
    subs.sort((a, b) => b.length - a.length).forEach((x) => ctx.push(x));
  }
  for (const c of ctx) {
    let cur = c, o = ok(cur);
    if (o) return o;
    for (;;) { const nx = strip(cur); if (nx === cur || !nx.trim()) break; cur = nx; if ((o = ok(cur))) return o; }
  }
  return null;
}
function fixCSS(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  function block(inKf) {
    let out = '';
    while (i < css.length) {
      const open = css.indexOf('{', i), close = css.indexOf('}', i);
      if (close >= 0 && (open < 0 || close < open)) { out += css.slice(i, close).trim() ? '' : ''; i = close + 1; return out; }
      if (open < 0) { out += css.slice(i); i = css.length; return out; }
      // sentències @import/@charset sense bloc abans del {
      let pre = css.slice(i, open);
      const semi = pre.lastIndexOf(';');
      if (semi >= 0 && /@/.test(pre.slice(0, semi + 1))) { out += pre.slice(0, semi + 1).trim() + '\n'; pre = pre.slice(semi + 1); }
      const head = pre.trim();
      i = open + 1;
      if (head.startsWith('@media') || head.startsWith('@supports') || head.startsWith('@layer') || head.startsWith('@container')) {
        const inner = block(false);
        if (head.startsWith('@container')) continue; // no existeix a Chrome 76
        out += `${head}{${inner}}\n`;
      } else if (/^@(-webkit-)?keyframes/.test(head)) {
        out += `${head}{${block(true)}}\n`;
      } else {
        const end = css.indexOf('}', i);
        const body = css.slice(i, end);
        i = end + 1;
        out += head.startsWith('@') ? `${head}{${body}}\n` : fixRule(head, body, inKf) + '\n';
      }
    }
    return out;
  }
  return gapFixups(block(false));
}
// el marge que imita el gap (".x > * + *", especificitat de .x) perd contra els reset dels fills amb més especificitat
// (".x p { margin: 0 }", ".x .btn { margin: 0 }"): per a aquests, al final del fitxer, ".x > * + p { margin-top: <gap> }"
// (mateixa especificitat que el reset i després). Només regles de primer nivell i quan el costat del reset és 0.
function gapFixups(css) {
  const top = []; let d = 0, st = 0;
  for (let k = 0; k < css.length; k++) {
    const c = css[k];
    if (c === '{') { if (d === 0) top.push({ s: css.slice(st, k).trim(), b0: k + 1, nested: false }); else if (top.length) top[top.length - 1].nested = true; d++; }
    else if (c === '}') { d--; if (d === 0) { const t = top[top.length - 1]; t.b = css.slice(t.b0, k); st = k + 1; } }
  }
  const rules = top.filter((t) => !t.nested && t.b !== undefined && !t.s.startsWith('@'));
  const gens = [];
  for (const r of rules) {
    const m = r.b.match(/^margin-(left|top):([^;]+)$/);
    if (!m) continue;
    for (const s of r.s.split(',').map((x) => x.trim())) if (/ > \* \+ \*$/.test(s) && !unknownGap.has(s.replace(/ > \* \+ \*$/, ''))) gens.push({ cont: s.replace(/ > \* \+ \*$/, ''), side: m[1], v: m[2].trim() });
  }
  if (!gens.length) return css;
  const zero = (v) => /^0(px|rem|em|%)?$/.test(v);
  const sideOf = (body, side) => { let v = null; for (const x of decls(body)) { if (x.p === 'margin') { const b = box4(x.v.replace(/\s*!important/, '')); v = side === 'top' ? b[0] : b[3]; } else if (x.p === 'margin-' + side) v = x.v; } return v; };
  const add = [];
  for (const g of gens) for (const r of rules) for (const s of r.s.split(',').map((x) => x.trim())) {
    if (!s.startsWith(g.cont + ' ')) continue;
    const rest = s.slice(g.cont.length).trim().replace(/^>\s*/, '');
    if (!rest || /[\s>+~*]|::?(before|after)/.test(rest)) continue;
    const v = sideOf(r.b, g.side);
    if (v !== null && zero(v.trim())) add.push(`${g.cont} > * + ${rest}{margin-${g.side}:${g.v}}`);
  }
  return add.length ? css + [...new Set(add)].join('\n') + '\n' : css;
}

// ---------- JS ----------
async function fixJS(src, file) {
  const r = await esbuild.transform(src, { loader: 'js', target: TARGET, charset: 'utf8', legalComments: 'none', sourcefile: file });
  // imports absoluts cap a la còpia antiga (menys /vendor, que ja és compatible)
  return r.code.replace(/(\bfrom\s*|\bimport\s*\(\s*)(['"])\/(?!vendor\/|legacy\/)/g, '$1$2/legacy/');
}

const cssFiles = files.filter((f) => f.endsWith('.css'));
for (const f of cssFiles) collectGrid(readFileSync(f, 'utf8'));
let n = 0;
for (const f of files) {
  const rel = relative(PUB, f), dst = join(OUT, rel);
  mkdirSync(dirname(dst), { recursive: true });
  const src = readFileSync(f, 'utf8');
  const out = f.endsWith('.css') ? fixCSS(src) : await fixJS(src, rel);
  let old = null; try { old = readFileSync(dst, 'utf8'); } catch {}
  if (old !== out) writeFileSync(dst, out);
  n++;
}
// fitxers vells que ja no existeixen als fonts
const want = new Set(files.map((f) => join(OUT, relative(PUB, f))));
(function prune(d) { let l = []; try { l = readdirSync(d); } catch { return; } for (const f of l) { const p = join(d, f); if (statSync(p).isDirectory()) prune(p); else if (!want.has(p)) rmSync(p); } })(OUT);
console.log(`legacy: ${n} fitxers → public/legacy (${TARGET})`);
