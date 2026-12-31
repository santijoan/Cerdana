// DJ / Fiesta: dades compartides (servidor, tele i mòbil)
// · DANCE: quines cançons del catàleg de videoclips (shared/videos.js) són per ballar, amb una nota 1–3
//   (3 = per fer saltar la pista; 2 = es balla bé). Les que no hi són (baladones, nadales…) no surten mai soles.
// · START: segons on comença cada vídeo (per saltar-se introduccions llargues de videoclip). Per defecte DJ.START_S.
// · SAY_HYPE: frases de Coco DJ (es graven amb la veu entusiasta: tools/voice.py)
export const DJ = {
  XF_S: 7, // segons de fos encadenat entre cançons
  XF_LITE_S: 5, // (tele lenta: més curt, hi ha dos vídeos alhora)
  SKIP_XF_S: 2.5, // en saltar una cançó
  END_GAP_S: 8, // s'encadena com a tard 8 s abans que acabi el vídeo
  MAX_PLAY_S: 210, // i com a molt després de 3:30 (perquè no decaigui la festa)
  START_S: 2, // les del catàleg comencen al segon 2 (logos, silenci)
  MAX_PENDING: 3, // peticions pendents per persona
  MAX_QUEUE: 40,
  MAX_DUR_S: 12 * 60, // vídeos de més de 12 minuts (recopilatoris, directes): no
  LOAD_TIMEOUT_S: 15,
  STALL_S: 12,
};

const D3 = `despacito gangnam uptown happy wakawaka bailando kuduro macarena blinding dancingqueen ymca dontstop hips vidaloca vivirmivida
 tusa gozadera asereje despecha quevedo malamente mecolefiesta tt_dancemonkey tt_savagelove tt_jerusalema tt_flowers tt_espresso tt_apt
 tt_levitating tt_pepas tt_titi tt_gataonly tt_labachata tt_mamiii tt_columbia migente takitaki concalma gasolina september stayinalive
 iwillsurvive rasputin gimme celebration weliketoparty partyrock igotta timber onthefloor giveme cantstop getlucky shutup murder
 dontstartnow newrules cheapthrills chantaje bicicleta lalola suavemente carnaval loca whenever shakirabzrp tqg meportobonito provenza
 bichota callaita perreosola baileinolvidable dura limbo copavida maria torero vidarico pasoluna yanoquiero monamour telefono slomo
 lala medellin tododeti tt_ojitos tt_chanel tt_tacones tt_calmdown tt_cupid tt_makeba girlsfun toxic babyonemore pokerface badromance
 justdance singleladies crazyinlove shakeitoff lastfriday everybody byebyebye barbiegirl blue mambo5 whatislove rhythmdancer rhythmnight
 saturdaynight betteroff nolimit lovegeneration wefoundlove cantgetyou heyya timeofmylife footloose wannadance believe hungup daddycool
 waterloo mammamia billiejean beatit wewillrock movesjagger lockedout avicii titanium leanon coldheart abracadabra golden dynamite
 gowest sweetpsycho hollaback bamboleo labamba chiringuito borriquito bandido sobrevivire mitierra bilirrubina gotafria suseltalo soltera
 equis criminal ginza elperdon dueleelcorazon echamelaculpa amormexicana conaltura beso vivaespana`;
const D2 = `shapeofyou wakemeup sorry umbrella roar firework hotncold callmemaybe allshewants maneater flashdance ghostbusters howwillknow vogue
 materialgirl stillstanding walkoflife bad blackwhite smoothcriminal rememberthetime bitesdust breakfree takeonme rickroll sweetdreams
 eyetiger finalcountdown prayer itsmylife summer69 brightside sevennation sugar heybrother ratherbe allaboutbass cantholdus greedy
 pinkpony howyoulike song2 tubthumping umbrellaella badguy countingstars believer thunder heatwaves stay good4u bruno allnightlong
 letsdance couldyoube thebest mibsong feellikewoman genie sincebeengone tattoo eurphoria runningup bloodymary dancethenight badhabits
 cruznavajas hawaiibombay nitunadie aquienleimporta devuelveme marcapasos venecia camaron tucalorro rajafalda vinotinto zapatillas
 caminando bocapez soldadito carolina 20abril escuelacalor echamossuertes amoresbarra sabordeamor amantebandido lalala vivocantando
 tombola evamaria rayosol mequedo locamente fiestapagana burbujas vuelve valiopena ojosasi loba latortura camisanegra megustastu
 cuandotuvas avemaria buleria piensomira robartebeso parejaano tumedejaste puertavioleta dakiti obsesion propuesta dartebeso resistire
 sondeamores zarpaamor desesperada colgando yyosigo hawai felices4 ellabailasola siantes tt_paintthetown tt_oldtownroad tt_senorita
 tt_watermelon tt_asitwas tt_unholy sofia mismosol paraiso migrannoche escandalo bidibidi`;
export const DANCE = Object.fromEntries([...D2.split(/\s+/).filter(Boolean).map((id) => [id, 2]), ...D3.split(/\s+/).filter(Boolean).map((id) => [id, 3])]);
// vídeos amb una introducció llarga abans de la música (segons)
export const START = { gangnam: 1, despacito: 1, wakawaka: 3, uptown: 4, bailando: 5, badromance: 25, tusa: 3, kuduro: 1, timber: 1, partyrock: 20, blinding: 0, gasolina: 3 };

export const DJ_LINES = {
  intro: '¡Bienvenidos a la fiesta! Soy Coco DJ y esta noche mando yo en la pista. Escanead el código de la esquina y pedidme vuestras canciones.',
  request: ['¡Petición del público! Esta va para quien la ha pedido.', '¡Marchando una petición! Gracias por pedirla.', '¡Esta la habéis pedido vosotros! A bailar.', '¡Otra petición! Me encanta que me pidáis canciones.'],
  auto: ['¡Que no pare la música!', '¡Esta es para bailar! Venga, todos a la pista.', '¡Subimos el ritmo!', '¡Manos arriba!', '¡Atención, que esta os la sabéis!', '¡Coco DJ al mando! Seguimos.', '¡Esto es una fiesta! ¿Quién se anima a bailar?', 'Si queréis otra canción, pedídmela con el móvil.'],
  empty: 'La cola está vacía. ¡Pedidme canciones con el móvil!',
  skip: '¡Venga, la siguiente!',
  error: 'Uy, este vídeo no funciona. ¡Pasamos a la siguiente!',
};
export const SAY_HYPE = [DJ_LINES.intro, ...DJ_LINES.request, ...DJ_LINES.auto, DJ_LINES.empty, DJ_LINES.skip, DJ_LINES.error];

export const YT_ID = /^[A-Za-z0-9_-]{11}$/;
// enllaç de YouTube (youtu.be/…, watch?v=…, shorts/…, embed/…, music.youtube.com) o id sol → id de 11 caràcters
export function parseYtLink(s) {
  s = String(s || '').trim();
  if (YT_ID.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : null;
}
export const fmtDur = (s) => { s = Math.max(0, Math.round(Number(s) || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
// títols de YouTube: treu «(Official Video)», «[4K]», «| Un Verano Sin Ti»… perquè a la tele es llegeixi bé
export function cleanTitle(t) {
  return String(t || '').replace(/\s*[([][^)\]]*(official|oficial|video|vídeo|clip|lyric|letra|audio|visualizer|4k|hd|remaster)[^)\]]*[)\]]/gi, '')
    .replace(/\s*\|.*$/, '').replace(/\s+/g, ' ').trim().slice(0, 90) || String(t || '').slice(0, 90);
}
