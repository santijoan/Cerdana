// Karaoke al mòbil: triar cançó, "estàs cantant", votar amb estrelles i aplaudir
import { KSONG } from './karaoke-songs.js';
import { LANG_TAG, fmt, starsHTML, songSub } from './karaoke-data.js';

let clapN = 0, clapT = null;
const cd = (end) => `<b class="cd" data-end="${end}"></b>`;
const song = (ctx, id) => { const v = KSONG[id]; return v ? `<div class="kkp-song"><b>${ctx.esc(v.title)}</b><small>${ctx.esc(songSub(v))}</small></div>` : ''; };

export function view(S, ctx) {
  const G = S.party, St = G.step, me = ctx.myTeam;
  const mine = St.team === me.id;
  const t = ctx.team(St.team);
  const plural = me.pids.length > 1;
  const head = `<div class="kkp-head">🎤 Karaoke ${ctx.teamChip(me)}</div>`;
  const wait = (txt, sub = 'Mira la tele 📺') => `${head}<div class="panel center kkp-wait"><p>${txt}</p><p class="muted">${sub}</p></div>`;
  switch (St.k) {
    case 'intro': {
      const pos = G.queue.findIndex((q) => q.team === me.id);
      return wait(`<span class="kkp-emo">🎶</span>Ara comencem el karaoke!`, `${plural ? 'Cantareu' : 'Cantaràs'} en el torn ${pos + 1} de ${G.total}. Mira la tele 📺`);
    }
    case 'choose':
      if (!mine) return wait(`<b>${ctx.esc(t?.name || '')}</b> està triant la cançó… 🎶`, 'Després us tocarà votar ⭐');
      return `${head}<div class="kkp-title">${plural ? 'Trieu la vostra cançó' : 'Tria la teva cançó'} 🎶</div><p class="center muted">${plural ? 'Teniu' : 'Tens'} ${cd(St.endsAt)} s · si no, en triem una a l'atzar</p>
        ${St.opts.map((id) => { const v = KSONG[id]; return v ? `<button class="btn kkp-opt" data-kk="pick" data-song="${id}"><span class="kkp-tag ${v.lang}">${LANG_TAG[v.lang] || ''}</span><b>${ctx.esc(v.title)}</b><small>${ctx.esc(songSub(v))}</small></button>` : ''; }).join('')}
        ${St.rerolled ? '' : '<button class="btn ghost kkp-re" data-kk="reroll">🔀 Unes altres</button>'}`;
    case 'ready':
      if (!mine) return wait(`Ara canta <b>${ctx.esc(t?.name || '')}</b> 🎤`, 'Escolta bé: després votaràs ⭐');
      return `${head}<div class="panel center kkp-sing"><div class="kkp-emo">🎙️</div><h2>${plural ? 'Prepareu-vos!' : 'Prepara\'t!'}</h2>${song(ctx, St.song)}<p class="muted">A la tele sortirà la lletra i la música sense veu. ${plural ? 'Mireu' : 'Mira'} el compte enrere!</p></div>`;
    case 'sing':
      if (!mine) return wait(`Està cantant <b>${ctx.esc(t?.name || '')}</b> 🎤`, 'Escolta bé i prepara les estrelles ⭐');
      return `${head}<div class="panel center kkp-sing on"><div class="kkp-emo kkp-bounce">🎤</div><h2>${plural ? 'Esteu' : 'Estàs'} cantant!</h2>${song(ctx, St.song)}<p class="muted">${plural ? 'Llegiu' : 'Llegeix'} la lletra a la tele 📺</p></div>
        <button class="btn green big-btn" data-kk="done">✋ ${plural ? 'Ja hem acabat' : 'Ja he acabat'}</button>`;
    case 'vote': {
      if (mine) return wait(plural ? 'Els altres us estan votant… 🤞' : "Els altres t'estan votant… 🤞", `Falten ${cd(St.endsAt)} s`);
      const v = ctx.my.vote || 0;
      return `${head}<div class="kkp-title">Com ho ha fet ${ctx.esc(t?.name || '')}?</div>${song(ctx, St.song)}
        <div class="kkp-stars">${[1, 2, 3, 4, 5].map((n) => `<button class="kkp-star ${v >= n ? 'on' : ''}" data-kk="vote" data-n="${n}" aria-label="${n} estrelles">★</button>`).join('')}</div>
        <p class="center kkp-vtxt">${v ? `Has votat <b>${v} ★</b> · pots canviar-ho` : 'Toca les estrelles'}</p><p class="center muted">⏱️ ${cd(St.endsAt)} s</p>`;
    }
    case 'applause':
      return `${head}<div class="kkp-title">Aplaudiu fort! 👏</div><button class="btn green kkp-clap" data-kk="clap">👏</button><p class="center muted">Toca el botó tantes vegades com puguis · ${cd(St.endsAt)} s</p>`;
    case 'reveal': {
      const res = St.applause != null ? `👏 ${St.applause}%` : St.votes ? `${starsHTML(St.avg, 'sm')}<br><b class="kkp-avg">${fmt(St.avg)}</b>` : 'Ningú ha votat 😴';
      return `${head}<div class="panel center"><p>${mine ? (plural ? 'La vostra puntuació' : 'La teva puntuació') : `Puntuació de <b>${ctx.esc(t?.name || '')}</b>`}</p><div class="kkp-res">${res}</div>
        <p class="muted">${plural ? 'El vostre total' : 'El teu total'}: ${fmt(G.score[me.id])} ⭐</p></div>`;
    }
  }
  return wait('Mira la tele 📺', '');
}

export function bind(S, ctx) {
  ctx.$$('[data-kk]').forEach((b) => {
    const op = b.dataset.kk;
    b.onclick = () => {
      ctx.vib(30);
      if (op === 'pick') { ctx.$$('[data-kk=pick]').forEach((x) => (x.disabled = true)); b.classList.add('chosen'); ctx.act('pick', { song: b.dataset.song }); }
      else if (op === 'reroll') { b.disabled = true; ctx.act('reroll'); }
      else if (op === 'done') { b.disabled = true; ctx.act('done'); }
      else if (op === 'vote') {
        const n = Number(b.dataset.n);
        ctx.$$('[data-kk=vote]').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= n));
        ctx.act('vote', { n });
      } else if (op === 'clap') {
        clapN++; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
        if (!clapT) clapT = setTimeout(() => { ctx.act('clap', { n: Math.min(10, clapN) }); clapN = 0; clapT = null; }, 400);
      }
    };
  });
}
