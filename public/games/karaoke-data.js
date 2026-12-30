// Karaoke: frases fixes del narrador i ajudes comunes (tele i mòbil)
export const SAY = [
  '¡Vamos allá! ¡Que empiece el karaoke!',
  'Calentad la voz…',
  '¡Ahora toca votar!',
  '¡Menuda actuación!',
  '¡Cantamos sin vídeo!',
  '¡Fuertes esos aplausos!',
];
export const LANGS = { es: 'Español', en: 'Inglés', ko: 'Coreano' };
export const LANG_TAG = { ca: 'CAT', es: 'ESP', en: 'ENG', ko: 'KOR' };
export const fmt = (x) => (Math.round(x * 10) / 10).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const starsHTML = (v, cls = '') => [1, 2, 3, 4, 5].map((i) => `<span class="kk-st ${cls} ${v >= i - 0.25 ? 'on' : v >= i - 0.75 ? 'half' : ''}">★</span>`).join('');
// "Artista · any" (les nadales populars no tenen any)
export const songSub = (v) => (v ? [v.artist, v.year].filter(Boolean).join(' · ') : '');
