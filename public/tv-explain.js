// Explicació curta del Misteri (surt SEMPRE abans de cada partida, mentre la gent mira les cartes al mòbil).
// 9 passos animats (només CSS: transform i opacity, perquè vagi fi a les Smart TV) llegits pel majordom (N.explain).
// «Empezar ya» la salta; «Tutorial completo» obre la partida d'exemple llarga (tv-howto.js).
import { CARD, SPACE_INFO } from './shared/data.js';
import { esc, avatar, cardHTML } from './shared/client.js';
import { N } from './shared/narration.js';
import { say, stopVoice, isSpeaking, audioPrefs } from './tv-audio.js';

const card = (id, cls = '') => cardHTML(id, { cls });
const back = (lab = '', cls = '') => `<div class="xb-back ${cls}"><span>?</span>${lab ? `<small>${lab}</small>` : ''}</div>`;
const SQ = ['lupa', 'interrogatorio', 'telefono', 'mayordomo', 'coco', 'sospecha', 'atajo', 'trampa'];
const STEPS = [
  { t: 'El mayordomo', e: '🎩', d: 'os explica el juego', h: () => `<div class="xs xs-butler"><div class="xb-hat">🎩</div><div class="xb-bow">Señoras y señores…</div></div>` },
  { t: 'El sobre secreto', e: '✉️', d: '¿Quién? ¿Dónde? ¿Con qué?', h: () => `<div class="xs xs-env"><div class="xb-cards">${back('¿Quién?', 'c1')}${back('¿Dónde?', 'c2')}${back('¿Con qué?', 'c3')}</div><div class="xb-env"><b>🔒 SOBRE SECRETO</b></div></div>` },
  { t: 'Tus cartas', e: '🃏', d: 'no están en el sobre', h: () => `<div class="xs xs-hand"><div class="xb-phone"><div class="xb-ph-t">📱 Tu móvil</div><div class="xb-ph-c">${['laura', 'cocina', 'botijo'].map((c) => `<div class="xb-hc">${card(c, 'mini')}<i>✗</i></div>`).join('')}</div></div><div class="xb-note">✋ Lo que tienes tú<br><b>NO</b> es la solución</div></div>` },
  { t: 'Tira el dado', e: '🎲', d: 'y entra en una habitación', h: () => `<div class="xs xs-dice"><div class="xb-die">⚅</div><div class="xb-strip"><span class="q t-lupa">${SPACE_INFO.lupa.emoji}</span><span class="q t-suerte">${SPACE_INFO.suerte.emoji}</span><span class="q t-trivia">${SPACE_INFO.trivia.emoji}</span><span class="q room">🍳<small>Cocina</small></span><span class="q t-coco">${SPACE_INFO.coco.emoji}</span><span class="q t-mayordomo">${SPACE_INFO.mayordomo.emoji}</span><div class="xb-pawn">${avatar('celia')}</div></div><div class="xb-tag">Sacas un 6 y la cocina está a 4: <b>¡entras igual!</b></div></div>` },
  { t: 'Sospecha', e: '🤔', d: 'te enseñan una carta en secreto', h: () => `<div class="xs xs-sug"><div class="xb-say">${avatar('celia')}<div class="xb-bub">«Creo que fue <b>Carlos</b>, en la <b>cocina</b>, con el <b>mando</b>»</div></div><div class="xb-trio">${['carlos', 'cocina', 'mando'].map((c) => card(c, 'mini')).join('')}</div><div class="xb-show">${avatar('carlos')}<div class="xb-fly">${card('mando', 'mini')}</div><span>🤫 solo lo ve Celia</span></div></div>` },
  { t: 'Casillas especiales', e: '✨', d: 'lupa, interrogatorio, teléfono…', h: () => `<div class="xs xs-sq">${SQ.map((k, i) => `<div class="xb-sq t-${k}" style="--i:${i}"><span>${SPACE_INFO[k].emoji}</span><b>${esc(SPACE_INFO[k].label)}</b><small>${esc(SPACE_INFO[k].desc)}</small></div>`).join('')}</div>` },
  { t: 'Las pistas', e: '🔍', d: 'mira en secreto una carta', h: () => `<div class="xs xs-clue xs-pista"><div class="xb-say">${avatar('laura')}</div><div class="xb-flip"><div class="f">${back()}</div><div class="b">${card('salon', 'mini')}</div></div><div class="xb-tag">🔍 <b>1 pista</b> = mirar en secreto<br>una carta de otro jugador<br><small>Se ganan en casillas 🔍 🎩 🐩 y en los juegos 🎮 · hasta 2 por turno</small></div></div>` },
  { t: 'Pistas del mayordomo', e: '🎩', d: 'cada pocos turnos, para todos', h: () => `<div class="xs xs-clue"><div class="xb-hat sm">🎩</div><div class="xb-flip"><div class="f">${back()}</div><div class="b">${card('pau', 'mini')}<i class="x">✗</i></div></div><div class="xb-tag">«Les aseguro que <b>no ha sido Pau</b>»<br><small>Se tacha sola en todas las libretas 📒</small></div></div>` },
  { t: 'Acusa', e: '⚖️', d: 'si aciertas, ¡ganas!', h: () => `<div class="xs xs-acc"><div class="xb-env open"><b>⚖️</b></div><div class="xb-out">${['pau', 'salon', 'hueso'].map((c, i) => `<div style="--i:${i}">${card(c, 'mini')}</div>`).join('')}</div><div class="xb-res"><span class="ok">✅ ¡Aciertas y ganas!</span><span class="ko">❌ Si fallas, quedas eliminado</span></div></div>` },
];

export function runExplain({ box, then, tutorial, isActive = () => true, SFX = {}, caseTitle = '', pairs = false, quick = true }) {
  let alive = true, idx = -1, timers = [], tok = 0, cdEnd = 0;
  const at = (ms, fn) => { const t = setTimeout(() => { if (alive) fn(); }, ms); timers.push(t); };
  box.classList.remove('hidden');
  box.innerHTML = `<div class="xp">
    <div class="xp-head"><div><div class="xp-kick">Antes de empezar · ${esc(caseTitle)}</div><h1 class="title-font gold">🕵️ Cómo se juega</h1></div>
      <div class="xp-btns"><span class="xp-cd" id="xpCd"></span><button class="btn ghost" id="xpTut">📖 Tutorial completo</button><button class="btn big" id="xpGo">▶️ Empezar ya</button></div></div>
    <div class="xp-body"><div class="xp-stage" id="xpStage"></div>
      <ol class="xp-list">${STEPS.map((s, i) => `<li data-k="${i}"><span class="e">${s.e}</span><div><b>${s.t}</b><small>${s.d}</small></div></li>`).join('')}</ol></div>
    <div class="xp-foot"><div class="xp-mic">🎩</div><p id="xpText"></p><div class="xp-phone">📱 Mientras, mirad <b>vuestras cartas</b> en el móvil${pairs ? ' (por parejas: <b>mismas cartas</b>)' : ''}${quick ? ' · ⚡ Partida rápida' : ''}</div></div></div>`;
  const $ = (s) => box.querySelector(s);
  const finish = (fn) => {
    if (!alive) return;
    alive = false; tok++; timers.forEach(clearTimeout); clearInterval(cdTick); stopVoice();
    box.classList.add('hidden'); box.innerHTML = '';
    fn();
  };
  $('#xpGo').onclick = () => { SFX.ding?.(); finish(then); };
  $('#xpTut').onclick = () => finish(tutorial);
  const cdTick = setInterval(() => {
    if (!alive) return;
    if (!isActive()) return finish(() => {});
    if (!cdEnd) return;
    const left = Math.max(0, Math.ceil((cdEnd - Date.now()) / 1000));
    $('#xpCd').textContent = `Empezamos en ${left} s`;
    if (left <= 0) finish(then);
  }, 500);
  const est = (t) => 1200 + t.length * 62;
  function step(k) {
    if (!alive) return;
    if (k >= STEPS.length) { // fi: compte enrere i «Empezar ya» que batega
      $('#xpGo').classList.add('pulse');
      cdEnd = Date.now() + 15000;
      return;
    }
    idx = k;
    const my = ++tok;
    box.querySelectorAll('.xp-list li').forEach((li, i) => { li.classList.toggle('on', i === k); li.classList.toggle('past', i < k); });
    const stg = $('#xpStage');
    stg.innerHTML = STEPS[k].h();
    stg.firstElementChild?.classList.add('go');
    try { SFX.blip?.(); } catch {}
    const line = N.explain[k] || '';
    const tx = $('#xpText');
    tx.textContent = line; tx.classList.remove('in'); void tx.offsetWidth; tx.classList.add('in');
    if (audioPrefs.voice) say(line);
    const t0 = Date.now();
    let heard = false;
    const poll = () => {
      if (!alive || my !== tok) return;
      const el = Date.now() - t0;
      if (isSpeaking()) heard = true;
      const done = heard ? !isSpeaking() && el > 1500 : el > (audioPrefs.voice && el < 900 ? Infinity : est(line));
      if (done || el > est(line) * 2 + 5000) return at(heard ? 900 : 400, () => step(k + 1));
      at(250, poll);
    };
    at(300, poll);
  }
  stopVoice();
  step(0);
  return { finish: () => finish(then) };
}
