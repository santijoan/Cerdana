// DJ / Fiesta: dades compartides (servidor, tele i mòbil)
// · DANCE: quines cançons del catàleg de videoclips (shared/videos.js) són per ballar, amb una nota 1–3
//   (3 = per fer saltar la pista; 2 = es balla bé). Les que no hi són (baladones, nadales…) no surten mai soles.
// · START: segons on comença cada vídeo (per saltar-se introduccions llargues de videoclip). Per defecte DJ.START_S.
// · SAY_HYPE: frases de Coco DJ (es graven amb la veu entusiasta: tools/voice.py)
// · CAT, GENRES, GEN: catàleg del DJ i estils de música (el filtre del mode automàtic)
import { VIDEOS } from '../shared/videos.js';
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
 equis criminal ginza elperdon dueleelcorazon echamelaculpa amormexicana conaltura beso vivaespana moveit`;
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
 tt_watermelon tt_asitwas tt_unholy sofia mismosol paraiso migrannoche escandalo bidibidi babygorila damecosita allstar`;
export const DANCE = Object.fromEntries([...D2.split(/\s+/).filter(Boolean).map((id) => [id, 2]), ...D3.split(/\s+/).filter(Boolean).map((id) => [id, 3])]);
// vídeos amb una introducció llarga abans de la música (segons)
export const START = { gangnam: 1, despacito: 1, wakawaka: 3, uptown: 4, bailando: 5, badromance: 25, tusa: 3, kuduro: 1, timber: 1, partyrock: 20, blinding: 0, gasolina: 3 };

// ---------- catàleg del DJ ----------
// = videoclips del bingo (shared/videos.js) + aquests (cançons infantils i nadales, només per al DJ; comprovats amb oEmbed)
export const DJ_EXTRA = [
  { id: 'hakuna', yt: 'LYdG2w8jbws', title: 'Hakuna Matata', artist: 'El Rey León', year: 1994, lang: 'es' },
  { id: 'reyleon', yt: 'tXgIhN_fph4', alt: 'ZZnSLrZ4JbQ', title: 'Voy a ser el rey león', artist: 'El Rey León', year: 1994, lang: 'es' },
  { id: 'letitgo', yt: 'YVVTZgwYwVo', alt: 'L0MK7qz13bU', title: 'Let It Go', artist: 'Idina Menzel (Frozen)', year: 2013, lang: 'en' },
  { id: 'denada', yt: 'MAoEWjzxfvw', alt: '8yEgIilI_o0', title: 'De nada', artist: 'Vaiana', year: 2016, lang: 'es' },
  { id: 'recuerdame', yt: 'cfzmjgpx-VE', title: 'Recuérdame', artist: 'Carlos Rivera (Coco)', year: 2017, lang: 'es' },
  { id: 'gominola', yt: 'w7w59Zp8bEM', title: 'Osito Gominola', artist: 'Gummibär', year: 2007, lang: 'es' },
  { id: 'damecosita', yt: 'FzG4uDgje3M', alt: 'FMN3AtsXqA0', title: 'Dame tu cosita', artist: 'El Chombo', year: 2018, lang: 'es' },
  { id: 'babygorila', yt: '90avMgG5NAM', alt: 'iaT-o-3aulg', title: 'El baile del gorila', artist: 'Melody', year: 2001, lang: 'es' },
  { id: 'moveit', yt: 'vuo8kD5zF5I', alt: 'hdcTmpvDO0I', title: 'I Like to Move It', artist: 'Reel 2 Real', year: 1993, lang: 'en' },
  { id: 'believersm', yt: '0mYBSayCsH0', title: 'I\'m a Believer', artist: 'Smash Mouth', year: 2001, lang: 'en' },
  { id: 'allstar', yt: 'L_jWHffIx5E', title: 'All Star', artist: 'Smash Mouth', year: 1999, lang: 'en' },
  { id: 'lifehighway', yt: '5tXh_MfrMe0', title: 'Life Is a Highway', artist: 'Rascal Flatts', year: 2006, lang: 'en' },
  { id: 'chuchuwa', yt: '8_RWPLfo8Xg', alt: 'NJo1Dwom1TM', title: 'Chuchuwá', artist: 'CantaJuego', year: 2004, lang: 'es' },
  { id: 'juanpequeno', yt: 'gGwWZfGCgi8', title: 'Juan Pequeño baila', artist: 'CantaJuego', year: 2004, lang: 'es' },
  { id: 'picanariz', yt: 'Xa7Gnv7QLB4', title: 'Cómo me pica la nariz', artist: 'CantaJuego', year: 2007, lang: 'es' },
  { id: 'turuleca', yt: 'P4j4omS50vU', alt: 'qh5_CB3Z1Qs', title: 'La gallina Turuleca', artist: 'Los Payasos de la Tele', year: 1973, lang: 'es' },
  { id: 'cumpleanos', yt: 'tznBgIGSi98', alt: 'Gv4EFvYFL84', title: 'Cumpleaños feliz', artist: 'Parchís', year: 1981, lang: 'es' },
  { id: 'veoveo', yt: 'S1yaXh6SKLA', alt: 'kBYtFhxtDEk', title: 'Veo veo', artist: 'Teresa Rabal', year: 1982, lang: 'es' },
  { id: 'pitufos', yt: 'vqOY3XQOZwA', title: 'Ring ring', artist: 'Padre Abraham y los Pitufos', year: 1982, lang: 'es' },
  { id: 'ninomalito', yt: 'ELQCIkZerv4', title: 'El niño está malito', artist: 'Pica-Pica', year: 2015, lang: 'es' },
  { id: 'rockinaround', yt: 'TFsZy9t-qDc', alt: '1qYz7rfgLWE', title: 'Rockin\' Around the Christmas Tree', artist: 'Brenda Lee', year: 1958, lang: 'en' },
  { id: 'jinglebellrock', yt: 'ZnDmmiiFSUU', title: 'Jingle Bell Rock', artist: 'Bobby Helms', year: 1957, lang: 'en' },
  { id: 'merryeveryone', yt: 'N-PyWfVkjZc', alt: 'ZeyHl1tQeaQ', title: 'Merry Christmas Everyone', artist: 'Shakin\' Stevens', year: 1985, lang: 'en' },
  { id: 'stepinto', yt: 'IbRtGMm96F8', alt: 'Jay_-l6NaC8', title: 'Step Into Christmas', artist: 'Elton John', year: 1973, lang: 'en' },
  { id: 'wonderfulxmas', yt: '94Ye-3C1FC8', title: 'Wonderful Christmastime', artist: 'Paul McCartney', year: 1979, lang: 'en' },
  { id: 'hollyjolly', yt: 'Dkq3LD-4pmM', alt: 'FXtPpXbrNkQ', title: 'Holly Jolly Christmas', artist: 'Michael Bublé', year: 2011, lang: 'en' },
  { id: 'letitsnow', yt: 'Mk6ZzzWWJ1A', alt: 'VcetObMdVyM', title: 'Let It Snow!', artist: 'Michael Bublé', year: 2003, lang: 'en' },
  { id: 'underneath', yt: 'EM2Fnp_qnE8', alt: 'YfF10ow4YEo', title: 'Underneath the Tree', artist: 'Kelly Clarkson', year: 2013, lang: 'en' },
  { id: 'santacomin', yt: 'OsyxFkYZ-aU', alt: 'nrMzfiTQcTk', title: 'Santa Claus Is Comin\' to Town', artist: 'Mariah Carey', year: 1994, lang: 'en' },
  { id: 'jackson5santa', yt: 'HhiUOCo8LYQ', title: 'Santa Claus Is Coming to Town', artist: 'The Jackson 5', year: 1970, lang: 'en' },
  { id: 'whitechristmas', yt: 'v5ryZdpEHqM', title: 'White Christmas', artist: 'Bing Crosby', year: 1942, lang: 'en' },
  { id: 'merryxmasslade', yt: 'PTslBTBl1X8', alt: 'WM7M7zSMJcw', title: 'Merry Xmas Everybody', artist: 'Slade', year: 1973, lang: 'en' },
  { id: 'venamicasa', yt: 'QTdzjSPZv8g', alt: 'ise8sieNKro', title: 'Ven a mi casa esta Navidad', artist: 'Luis Aguilé', year: 1973, lang: 'es' },
  { id: 'burrito', yt: 'cbgCFy8YR7E', alt: 'lJawRaON8h0', title: 'El burrito sabanero', artist: 'David Bisbal', year: 2009, lang: 'es' },
  { id: 'pecesrio', yt: 'yfpBMrJZt1Q', alt: 'goZ6wIKE58Q', title: 'Los peces en el río', artist: 'Villancico', year: 0, lang: 'es' },
  { id: 'campana', yt: 'IhO3Y1unYGE', alt: 'c1QVf4ywHrY', title: 'Campana sobre campana', artist: 'Villancico', year: 0, lang: 'es' },
];
export const CAT = [...VIDEOS, ...DJ_EXTRA];
export const CAT_BY_YT = new Map(CAT.flatMap((v) => [[v.yt, v], ...(v.alt ? [[v.alt, v]] : [])]));

// ---------- estils de música (filtre del mode automàtic) ----------
// Cada cançó en pot tenir uns quants. Llistes a mà (rock, llatí, rumba, dance, infantil, Nadal) i la resta es calcula:
// clàssics espanyols = en castellà, d'artistes d'Espanya, fins al 2000 · internacional = no en castellà, d'abans del 2000 ·
// actual = del 2015 ençà o èxit de TikTok · pop = tot el que no és a NOT_POP (rock dur, reguetó pur, rumba, copla, eurodance…).
// Les nadales només surten amb el filtre de Nadal.
export const GENRES = [
  { k: 'clasicos', e: '🇪🇸', t: 'Clásicos españoles', s: 'Clásicos ES', say: 'clásicos españoles' },
  { k: 'pop', e: '🎤', t: 'Pop', s: 'Pop', say: 'pop' },
  { k: 'rock', e: '🎸', t: 'Rock', s: 'Rock', say: 'rock' },
  { k: 'latino', e: '🔥', t: 'Reguetón y latino', s: 'Reguetón/Latino', say: 'reguetón y música latina' },
  { k: 'actual', e: '📱', t: 'Actual / TikTok', s: 'Actual/TikTok', say: 'los éxitos del momento' },
  { k: 'intl', e: '🌍', t: 'Internacional 60s-90s', s: 'Internac. 60-90', say: 'clásicos internacionales' },
  { k: 'dance', e: '🪩', t: 'Dance y disco', s: 'Dance/Disco', say: 'dance y música disco' },
  { k: 'rumba', e: '💃', t: 'Rumba y flamenco', s: 'Rumba/Flamenco', say: 'rumba y flamenco' },
  { k: 'infantil', e: '🧸', t: 'Infantil', s: 'Infantil', say: 'canciones para los peques' },
  { k: 'navidad', e: '🎄', t: 'Navidad', s: 'Navidad', say: 'villancicos y canciones de Navidad' },
];
export const GENRE = Object.fromEntries(GENRES.map((g) => [g.k, g]));
const TAGS = {
  rock: `bohemian prayer dontstop teenspirit sweetchild africa vivalavida sevennation brightside wonderwall dontlookback yellow fixyou
 paradise letitbe imagine radioactive believer thunder wewillrock bitesdust breakfree champions radiogaga underpressure eyetiger
 finalcountdown walkoflife withorwithout everybreath itsmylife novemberrain thunderstruck windchange summer69 intheend
 californication zombie losingreligion song2 heyjude yellowsub herecomessun beautifulday complicated usesomebody nothingelse
 bittersweet savetonight dontspeak tubthumping shutup good4u ironic torn stillstanding totaleclipse dontyou rulethworld canthelp
 labamba thebest footloose laflaca zapatillas devuelveme venecia marcapasos soldadito bocapez sinti universo enalgunlugar
 entredostierras malditoduende escuelacalor cadillac 20abril insurreccion sindocumentos carolina fiestapagana dejame camaron
 tucalorro rajafalda vinotinto 19dias nosdieronlas10 believersm allstar lifehighway`,
  latino: `despacito wakawaka bailando kuduro hips vidaloca vivirmivida tusa quevedo gozadera despecha chantaje bicicleta migente takitaki
 concalma dakiti shakirabzrp camisanegra tt_labachata tt_titi tt_pepas tt_tacones tt_gataonly tt_columbia tt_ojitos tt_mamiii
 tt_chanel conaltura monamour traicionera parejaano megustastu estoyaqui latortura adioslepido dueleelcorazon copavida maria
 colgando elperdon felices4 hawai gasolina bilirrubina mitierra torero yyosigo comoteatreves vidarico yanoquiero pasoluna
 meportobonito provenza tododeti ellabailasola echamelaculpa bamboleo labamba medellin siantes lala tqg whenever bidibidi
 suavemente ojosasi loca loba gotafria obsesion propuesta dartebeso ginza callaita perreosola dtmf baileinolvidable bichota equis
 dura limbo criminal robartebeso valiopena carnaval vuelve amormexicana burbujas soltera beso ahoramarchar sofia mismosol slomo
 amoreterno damecosita macarena asereje`,
  rumba: `macarena asereje buleria camaron tucalorro rajafalda vinotinto vivaespana malamente dimin piensomira tumedejaste comounaola
 serompio marineroluces zarpaamor mequedo locamente bandido borriquito bamboleo sondeamores malo siempremequedara tombola despecha
 avemaria lalola`,
  dance: `gangnam uptown blinding badromance dancingqueen ymca stayinalive september barbiegirl blue whatislove cheapthrills takitaki
 tt_jerusalema tt_levitating hungup believe iwillsurvive rasputin daddycool gimme celebration weliketoparty nolimit allshewants
 partyrock igotta avicii titanium giveme timber onthefloor dontstartnow wefoundlove cantgetyou getlucky murder dancethenight
 eurphoria tattoo rhythmdancer rhythmnight saturdaynight betteroff lovegeneration justdance pokerface heybrother ratherbe leanon
 coldheart gowest enjoysilence sweetdreams takeonme vogue abracadabra skyfullstars closer cantstop flashdance moveit tt_dancemonkey
 newrules chiringuito macarena mambo5`,
  infantil: `amigoenmi bruno bajoelmar mundoideal soyunataza donpepito babyshark suseltalo golden cantstop happy ghostbusters yellowsub
 barbiegirl hakuna reyleon letitgo denada recuerdame gominola damecosita babygorila moveit believersm allstar lifehighway chuchuwa
 juanpequeno picanariz turuleca cumpleanos veoveo pitufos ninomalito`,
  navidad: `bandaid happyxmas santatellme lookchristmas drivinghome mistletoe lastchristmas alliwant tamborilero feliznavidad rockinaround
 jinglebellrock merryeveryone stepinto wonderfulxmas hollyjolly letitsnow underneath santacomin jackson5santa whitechristmas
 merryxmasslade venamicasa burrito pecesrio campana`,
};
const NOT_POP = `teenspirit sweetchild thunderstruck novemberrain nothingelse intheend wewillrock champions bohemian sevennation entredostierras
 malditoduende insurreccion cadillac fiestapagana 20abril sindocumentos 19dias nosdieronlas10 tt_titi tt_pepas tt_gataonly
 tt_columbia tt_chanel quevedo dakiti ginza callaita perreosola dtmf bichota equis dura limbo criminal gasolina concalma medellin
 lala ellabailasola tt_mamiii yanoquiero meportobonito provenza tododeti siantes baileinolvidable bilirrubina mitierra carnaval
 gotafria obsesion propuesta dartebeso valiopena burbujas vivirmivida gozadera amoreterno bidibidi vivaespana comounaola serompio
 marineroluces mequedo locamente borriquito tombola tumedejaste piensomira dimin zarpaamor camaron tucalorro rajafalda vinotinto
 malamente buleria sondeamores bamboleo rasputin daddycool nolimit rhythmdancer rhythmnight betteroff weliketoparty gowest
 enjoysilence iwillsurvive stayinalive september celebration ymca labamba canthelp imagine letitbe heyjude herecomessun yellowsub
 prayer dontstop wonderwall dontlookback bitesdust breakfree underpressure eyetiger finalcountdown walkoflife withorwithout
 everybreath itsmylife summer69 windchange californication zombie losingreligion song2 beautifulday usesomebody bittersweet
 savetonight tubthumping footloose laflaca soldadito bocapez enalgunlugar carolina dejame sinti universo brightside radioactive
 believer thunder zapatillas marcapasos venecia devuelveme escuelacalor radiogaga thebest totaleclipse africa migrannoche
 yosoyaquel vidasigueigual meolvidevivir truhan besoflor libre erestu lalala vivocantando mediterraneo camilo gatalluvia`;
const NOT_ES = 'estoyaqui copavida maria bilirrubina mitierra bamboleo labamba ahoramarchar bidibidi suavemente ojosasi gotafria carnaval vuelve amormexicana burbujas yyosigo'; // (en castellà però no d'Espanya)
const POP_KIDS = 'happy cantstop golden barbiegirl ghostbusters believersm allstar lifehighway letitgo'; // (infantils que també són pop)
const NOT_NOW = 'babyshark mundoideal denada recuerdame ninomalito'; // (infantils recents que no són «actual»)
const words = (x) => new Set(x.split(/\s+/).filter(Boolean));
// GEN.rock = Set d'ids del catàleg
export const GEN = (() => {
  const G = Object.fromEntries(GENRES.map((g) => [g.k, new Set()]));
  for (const k in TAGS) for (const id of words(TAGS[k])) G[k].add(id);
  const kids = G.infantil, xmas = G.navidad, np = words(NOT_POP), nes = words(NOT_ES), pk = words(POP_KIDS), nn = words(NOT_NOW);
  for (const v of CAT) {
    const kx = kids.has(v.id) || xmas.has(v.id);
    if (!kx && v.lang === 'es' && v.year && v.year <= 2000 && !nes.has(v.id)) G.clasicos.add(v.id);
    if (!kx && v.lang !== 'es' && v.year && v.year < 2000) G.intl.add(v.id);
    if (!nn.has(v.id) && (v.year >= 2015 || v.tiktok)) G.actual.add(v.id);
    if (!np.has(v.id) && (!kids.has(v.id) || pk.has(v.id))) G.pop.add(v.id);
  }
  for (const k in G) if (k !== 'navidad') for (const id of xmas) G[k].delete(id);
  return G;
})();
export const genresOf = (id) => GENRES.filter((g) => GEN[g.k].has(id)).map((g) => g.k);
// llista d'estils vàlida (sense repetits, en l'ordre de GENRES); [] = de tot
export const cleanGenres = (a) => (Array.isArray(a) ? GENRES.map((g) => g.k).filter((k) => a.includes(k)) : []);
export const inGenres = (id, a) => !a?.length || a.some((k) => GEN[k]?.has(id));
export const genreText = (a) => (a?.length ? a.map((k) => GENRE[k]?.s).filter(Boolean).join(' · ') : 'De todo');

export const DJ_LINES = {
  intro: '¡Bienvenidos a la fiesta! Soy Coco DJ y esta noche mando yo en la pista. Escanead el código de la esquina y pedidme vuestras canciones.',
  request: ['¡Petición del público! Esta va para quien la ha pedido.', '¡Marchando una petición! Gracias por pedirla.', '¡Esta la habéis pedido vosotros! A bailar.', '¡Otra petición! Me encanta que me pidáis canciones.'],
  auto: ['¡Que no pare la música!', '¡Esta es para bailar! Venga, todos a la pista.', '¡Subimos el ritmo!', '¡Manos arriba!', '¡Atención, que esta os la sabéis!', '¡Coco DJ al mando! Seguimos.', '¡Esto es una fiesta! ¿Quién se anima a bailar?', 'Si queréis otra canción, pedídmela con el móvil.'],
  empty: 'La cola está vacía. ¡Pedidme canciones con el móvil!',
  skip: '¡Venga, la siguiente!',
  error: 'Uy, este vídeo no funciona. ¡Pasamos a la siguiente!',
  // en canviar el filtre d'estils (una sola frase encara que es toquin uns quants botons seguits)
  genre: Object.fromEntries(GENRES.map((g) => [g.k, `¡Cambiamos de estilo! Ahora toca ${g.say}.`])),
  genreMix: '¡Cambiamos de estilo! Os pongo la mezcla que habéis elegido.',
  genreAll: '¡Volvemos a poner de todo! Que no pare la fiesta.',
};
export const SAY_HYPE = [DJ_LINES.intro, ...DJ_LINES.request, ...DJ_LINES.auto, DJ_LINES.empty, DJ_LINES.skip, DJ_LINES.error, ...Object.values(DJ_LINES.genre), DJ_LINES.genreMix, DJ_LINES.genreAll];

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
