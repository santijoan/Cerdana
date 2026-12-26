// Karaoke: versions KARAOKE de YouTube (instrumental sense la veu principal + lletra a la pantalla).
// Cada id s'ha comprovat amb l'oEmbed de YouTube i la pàgina /embed (es pot incrustar) i el títol diu karaoke/instrumental;
// com a principal (yt) va, quan s'ha pogut, el que s'ha vist reproduir-se en un reproductor incrustat de debò.
// yt: vídeo principal · alt: vídeo de recanvi (un altre canal) si el primer falla · lang: es, ca, en · tag: nadal | disney
// Els vídeos de karaoke tenen compte enrere al principi: es reprodueixen des del segon 0.
export const KSONGS = [
  { id: 'hijodelaluna', yt: 'CxtHYMMMk_M', alt: 'VjNhDWjZnVY', title: 'Hijo de la luna', artist: 'Mecano', year: 1986, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'cruzdenavajas', yt: 'POLSB7DVZ5g', alt: 'KhILVTl5PsU', title: 'Cruz de navajas', artist: 'Mecano', year: 1986, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'mujercontramujer', yt: 'k4cngzwxr4M', alt: 'nHvBq_cW8ns', title: 'Mujer contra mujer', artist: 'Mecano', year: 1988, lang: 'es' },  // KaraokeMedia
  { id: 'rosas', yt: '456YNhABfhI', alt: 'v1f9nZMlco0', title: 'Rosas', artist: 'La Oreja de Van Gogh', year: 2003, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'puedescontar', yt: 'D0RaHqXGwFg', alt: 'ulbQUEjKUMw', title: 'Puedes contar conmigo', artist: 'La Oreja de Van Gogh', year: 2003, lang: 'es' },  // KaraokeMedia
  { id: 'corazonpartio', yt: 'LYiI-QCFIoQ', alt: '61RIAnruNOk', title: 'Corazón partío', artist: 'Alejandro Sanz', year: 1997, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'laflaca', yt: 'j4oQdoL8mQc', alt: 'Xkxkm_GV6Cg', title: 'La flaca', artist: 'Jarabe de Palo', year: 1996, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'vacaciones', yt: '2JgzhmsjRRM', alt: 'ejWTHAws-C8', title: 'Vacaciones', artist: 'Estopa', year: 2001, lang: 'es' },  // KaraokeMedia
  { id: 'tucalorro', yt: 'qFgt474GC9U', alt: 'tSVxxFKZfuk', title: 'Tu calorro', artist: 'Estopa', year: 1999, lang: 'es' },  // KaraokeMedia
  { id: 'camisanegra', yt: 'BimPHAx5-Vk', alt: 'xjNdiI35JmU', title: 'La camisa negra', artist: 'Juanes', year: 2004, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'escandalo', yt: '9P7ist6vkrA', alt: 'jJEY7aSRzoE', title: 'Escándalo', artist: 'Raphael', year: 1992, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'vivirasi', yt: 'FR6uwEDZnrs', alt: 'OMWahyEJooY', title: 'Vivir así es morir de amor', artist: 'Camilo Sesto', year: 1978, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'zapatillas', yt: '0xXBwwaTzqc', alt: 'xTgwr79tW_o', title: 'Zapatillas', artist: 'El Canto del Loco', year: 2005, lang: 'es' },  // KaraokeMedia
  { id: 'solamentetu', yt: 'XztAEoeh8Zo', alt: 's3OEsd-I_r8', title: 'Solamente tú', artist: 'Pablo Alborán', year: 2011, lang: 'es' },  // KaraokeMedia
  { id: 'despacito', yt: 'QThJlC1W5hQ', alt: 'hVW2G5CzrrI', title: 'Despacito', artist: 'Luis Fonsi i Daddy Yankee', year: 2017, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'malamente', yt: 'HFxkQLdI8WI', alt: 'aAqlY_ds514', title: 'Malamente', artist: 'Rosalía', year: 2018, lang: 'es' },  // KaraokeMedia
  { id: 'vivirmivida', yt: '7JixobgHhYA', alt: 'fw4_SrQCUYQ', title: 'Vivir mi vida', artist: 'Marc Anthony', year: 2013, lang: 'es' },  // KaraokeMedia
  { id: 'gasolina', yt: '8B-3OqgP2Uo', alt: '3RlxPnj4SPY', title: 'Gasolina', artist: 'Daddy Yankee', year: 2004, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'bailando', yt: 'UyvOHwQIcso', alt: 'mgPf4mYE-fw', title: 'Bailando', artist: 'Enrique Iglesias', year: 2014, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'macarena', yt: 'OxXJFw0gaac', alt: 'rzt4Y430w2k', title: 'Macarena', artist: 'Los del Río', year: 1993, lang: 'es' },  // Stingray Karaoke
  { id: 'sofia', yt: 'RSNgSSrE2AM', alt: 'QdjyR7norFs', title: 'Sofia', artist: 'Álvaro Soler', year: 2016, lang: 'es' },  // Karaoke Academy
  { id: 'robarte', yt: 'smgLCk7MhKg', alt: 'igcWtQtK02o', title: 'Robarte un beso', artist: 'Carlos Vives i Sebastián Yatra', year: 2017, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'chiquilla', yt: 'pz1FtkffFd8', alt: '8m50FiopexY', title: 'Chiquilla', artist: 'Seguridad Social', year: 1993, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'insurreccion', yt: 'LzOcH0rdO7s', alt: 'J4cejED1IvQ', title: 'Insurrección', artist: 'El Último de la Fila', year: 1987, lang: 'es' },  // Movida Musical Karaoke
  { id: 'contigo', yt: 'dcy6DnkFbww', alt: 'pvb7JwbCBUU', title: 'Contigo', artist: 'Joaquín Sabina', year: 1996, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'ella', yt: '2d97dlBDS8s', alt: '7HRi6P2SwyY', title: 'Ella', artist: 'Bebe', year: 2004, lang: 'es' },  // Karaoke Instrumental
  { id: 'mariposas', yt: 'ipuEvTWfdms', alt: 'kMVEvy0j9cY', title: 'Mariposas', artist: 'Sangiovanni i Aitana', year: 2021, lang: 'es' },  // Karaoke Ultra
  { id: 'incondicional', yt: '8t7i55m1F8M', alt: 'aUI5fhL89xg', title: 'La incondicional', artist: 'Luis Miguel', year: 1989, lang: 'es' },  // Karaoke Instrumental
  { id: 'torero', yt: 'zCWtkQPa6Tk', alt: 'DeBuHxF0rFA', title: 'Torero', artist: 'Chayanne', year: 2002, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'resistire', yt: 'P9F-YhEJd9s', alt: 'w_fNa783Smo', title: 'Resistiré', artist: 'Dúo Dinámico', year: 1988, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'sindocumentos', yt: 'opDNeGKLW6I', alt: 'v3aVN9tXcfA', title: 'Sin documentos', artist: 'Los Rodríguez', year: 1993, lang: 'es' },  // KaraokeMedia
  { id: 'aquienleimporta', yt: 'jqCyfmpMmO8', alt: 'PD3in5baNDA', title: 'A quién le importa', artist: 'Alaska y Dinarama', year: 1986, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'bailarpegados', yt: 'R32tR0AnPq0', alt: 't-uNIabFVOU', title: 'Bailar pegados', artist: 'Sergio Dalma', year: 1991, lang: 'es' },  // KaraokeMedia
  { id: 'soldadito', yt: 'VmyxJilvHuc', alt: '7IKmSiyqcrg', title: 'Soldadito marinero', artist: 'Fito & Fitipaldis', year: 2003, lang: 'es' },  // KaraokeMedia
  { id: 'mediterraneo', yt: 'sGrSpE9bhSs', alt: 'dMyHzRjXRek', title: 'Mediterráneo', artist: 'Joan Manuel Serrat', year: 1971, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'wakawaka', yt: '3h8SMu6lPzI', alt: 'FDaE9SgBtB4', title: 'Waka Waka (Esto es África)', artist: 'Shakira', year: 2010, lang: 'es' },  // KaraokeMedia
  { id: 'amigos', yt: '-1iEOi59cvI', alt: 'k-PVrlqOqMU', title: 'Amigos para siempre', artist: 'Los Manolos', year: 1992, lang: 'es' },  // KaraokeMedia
  { id: 'fiesta', yt: 'jzUN4ZFl2E4', alt: 'i7c3PQuRx6A', title: 'Fiesta', artist: 'Raffaella Carrà', year: 1977, lang: 'es' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'luchagigantes', yt: 'aJ2khzyz8Hs', alt: 'pP-IAIlS560', title: 'Lucha de gigantes', artist: 'Nacha Pop', year: 1987, lang: 'es' },  // Karaoke All Stars
  { id: 'dancingqueen', yt: 'a3vO3thiYV4', alt: 'qjMSGIfB1j8', title: 'Dancing Queen', artist: 'ABBA', year: 1976, lang: 'en' },  // Zoom Karaoke Official
  { id: 'mammamia', yt: 'xh7zsIFQ6Wc', alt: 'PBRqCYfGhWo', title: 'Mamma Mia', artist: 'ABBA', year: 1975, lang: 'en' },  // PARTY TYME KARAOKE CHANNEL
  { id: 'bohemian', yt: 'yvEcMrstp80', alt: 'o21EmahSfSc', title: 'Bohemian Rhapsody', artist: 'Queen', year: 1975, lang: 'en' },  // Zoom Karaoke Official
  { id: 'dontstopme', yt: '5yebPm09eM0', alt: 'dvJpS17g9ns', title: "Don't Stop Me Now", artist: 'Queen', year: 1979, lang: 'en' },  // Zoom Karaoke Official
  { id: 'livin', yt: 'hzScwAhJY7s', alt: 'rK5T5gAhqpM', title: "Livin' on a Prayer", artist: 'Bon Jovi', year: 1986, lang: 'en' },  // Stingray Karaoke
  { id: 'billiejean', yt: 'tTHl-RjJb7w', alt: 'zJgMZ_123zI', title: 'Billie Jean', artist: 'Michael Jackson', year: 1983, lang: 'en' },  // Atomic Karaoke... 
  { id: 'iwannadance', yt: '6Ixtluu1mA0', alt: 'QMmc5ed_cgY', title: 'I Wanna Dance with Somebody', artist: 'Whitney Houston', year: 1987, lang: 'en' },  // Stingray Karaoke
  { id: 'someonelikeyou', yt: 'ziLic4haqaw', alt: 'rMSQwIp4Jg8', title: 'Someone Like You', artist: 'Adele', year: 2011, lang: 'en' },  // Musisi Karaoke
  { id: 'rolling', yt: 'kFwtiM8m8QY', alt: 'SRn4Fh47kok', title: 'Rolling in the Deep', artist: 'Adele', year: 2010, lang: 'en' },  // Zoom Karaoke Official
  { id: 'perfect', yt: '5QBn1B-6cPc', alt: 'Z-njOmb1-mo', title: 'Perfect', artist: 'Ed Sheeran', year: 2017, lang: 'en' },  // Zoom Karaoke Official
  { id: 'shapeofyou', yt: 'Sykj3KRNV7U', alt: 'Mbt6nFx4irU', title: 'Shape of You', artist: 'Ed Sheeran', year: 2017, lang: 'en' },  // Zoom Karaoke Official
  { id: 'sweetcaroline', yt: '4Vgstvv3u1M', alt: 'J-_L_ZF39z0', title: 'Sweet Caroline', artist: 'Neil Diamond', year: 1969, lang: 'en' },  // Zoom Karaoke Official
  { id: 'iwillsurvive', yt: 'ehqhfZvaPNM', alt: 'HwzIjdiNlhM', title: 'I Will Survive', artist: 'Gloria Gaynor', year: 1978, lang: 'en' },  // Zoom Karaoke Official
  { id: 'dontstopbelievin', yt: 'gzsSSqAN-jI', alt: 'H9jyacXmVTQ', title: "Don't Stop Believin'", artist: 'Journey', year: 1981, lang: 'en' },  // Zoom Karaoke Official
  { id: 'girlsjust', yt: 'n55fjqx4f9A', alt: 'Wg5CgpX8mMk', title: 'Girls Just Want to Have Fun', artist: 'Cyndi Lauper', year: 1983, lang: 'en' },  // PARTY TYME KARAOKE CHANNEL
  { id: 'yellowsub', yt: '1ANevHinhpc', alt: 'TuTnkCt6hxQ', title: 'Yellow Submarine', artist: 'The Beatles', year: 1966, lang: 'en' },  // Zoom Karaoke Official
  { id: 'heyjude', yt: 'wiC8gC3NYo0', alt: 'Pex4LTVjFow', title: 'Hey Jude', artist: 'The Beatles', year: 1968, lang: 'en' },  // Zoom Karaoke Official
  { id: 'letitbe', yt: '8MeGHWRQyag', alt: 'SswjdoAAJb8', title: 'Let It Be', artist: 'The Beatles', year: 1970, lang: 'en' },  // Zoom Karaoke Official
  { id: 'wonderwall', yt: 'LA6VwQ0HXdE', alt: 'I4RwbQ9zUEU', title: 'Wonderwall', artist: 'Oasis', year: 1995, lang: 'en' },  // Zoom Karaoke Official
  { id: 'shallow', yt: 'I0aWp60IQj0', alt: 'pOp3ZwUhLjU', title: 'Shallow', artist: 'Lady Gaga i Bradley Cooper', year: 2018, lang: 'en' },  // Zoom Karaoke Official
  { id: 'uptown', yt: 'qWst8V-P9qw', alt: 'F3R6eJKAz4M', title: 'Uptown Funk', artist: 'Mark Ronson i Bruno Mars', year: 2014, lang: 'en' },  // PARTY TYME KARAOKE CHANNEL
  { id: 'happy', yt: 'E6lXTnY5bBo', alt: '76vLNqL7-8w', title: 'Happy', artist: 'Pharrell Williams', year: 2013, lang: 'en' },  // Stingray Karaoke
  { id: 'mrbrightside', yt: 'NvZyU7ij_bs', alt: 'rxbWx2d3bYM', title: 'Mr. Brightside', artist: 'The Killers', year: 2004, lang: 'en' },  // Zoom Karaoke Official
  { id: 'totaleclipse', yt: 'UbCSjfFBO5c', alt: 'pnJRZU4oAi8', title: 'Total Eclipse of the Heart', artist: 'Bonnie Tyler', year: 1983, lang: 'en' },  // Stingray Karaoke
  { id: 'grease', yt: 'XLXMaz6iwiE', alt: 'HbhNweeXUsU', title: "You're the One That I Want", artist: 'Grease (John Travolta i Olivia Newton-John)', year: 1978, lang: 'en' },  // Zoom Karaoke Official
  { id: 'ymca', yt: 'wwQCD7Youiw', alt: 'H4uqkAYmerw', title: 'Y.M.C.A.', artist: 'Village People', year: 1978, lang: 'en' },  // Zoom Karaoke Official
  { id: 'takeonme', yt: '3HumYo7H6k8', alt: 'B5j-PnzNYlA', title: 'Take On Me', artist: 'a-ha', year: 1985, lang: 'en' },  // Zoom Karaoke Official
  { id: 'countryroads', yt: 'NzLTH93B620', alt: 'ps8vopZaouw', title: 'Take Me Home, Country Roads', artist: 'John Denver', year: 1971, lang: 'en' },  // Zoom Karaoke Official
  { id: 'hipsdontlie', yt: '2BR-F0Zs-kc', alt: 'uQeW4wYhQUo', title: "Hips Don't Lie", artist: 'Shakira', year: 2006, lang: 'en' },  // Zoom Karaoke Official
  { id: 'labamba', yt: 'GQRoSBP-VmI', alt: 'rXyR_4Am8FI', title: 'La Bamba', artist: 'Ritchie Valens', year: 1958, lang: 'es' },  // Zoom Karaoke Official
  { id: 'boigpertu', yt: 'ykA70lES0-U', alt: 'EqJfvpgQX6k', title: 'Boig per tu', artist: 'Sau', year: 1990, lang: 'ca' },  // KaraokeMedia
  { id: 'emporda', yt: 'iH98NttozeQ', alt: 'uRvpYmd7Rag', title: "L'Empordà", artist: 'Sopa de Cabra', year: 1989, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'camins', yt: '2Ry3v2WBNho', alt: 'RlbMD9jemLY', title: 'Camins', artist: 'Sopa de Cabra', year: 1993, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'bondia', yt: 'Q6D5G9t3_GQ', alt: 'Cr3iY1XOE94', title: 'Bon dia', artist: 'Els Pets', year: 1994, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'llunaaigua', yt: 'HTXgjR9GeyQ', alt: '1t2JYADY8MQ', title: "Una lluna a l'aigua", artist: 'Txarango', year: 2012, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'almar', yt: 'xrIeiEfJK5Q', alt: 'OJHBHwHRfxA', title: 'Al mar!', artist: 'Manel', year: 2011, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'llencat', yt: 'E_Yfl5vPIQQ', alt: 'QltKwj9vHpM', title: "Llença't", artist: "Lax'n'Busto", year: 1995, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'gentqueestimo', yt: 'A9D0bRgWjs0', alt: 'eGo8aD4j6Gw', title: 'La gent que estimo', artist: 'Oques Grasses i Rita Payés', year: 2021, lang: 'ca' },  // KaraokeMedia
  { id: 'caminemlluny', yt: 'wPkiZCdJRuo', alt: 'iK0X6Ttv94Y', title: 'Caminem lluny', artist: 'Doctor Prats', year: 2018, lang: 'ca' },  // Doctor Prats
  { id: 'estaca', yt: 'aUfRh2hYST4', alt: 'sjrP5B-rJA4', title: "L'estaca", artist: 'Lluís Llach', year: 1968, lang: 'ca' },  // Discmedi Blau
  { id: 'quetinguemsort', yt: 'eV3OcU79jWg', alt: '37GLRgA-DWQ', title: 'Que tinguem sort', artist: 'Lluís Llach', year: 1974, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'vullestar', yt: 'X9Z1iCQzfBg', alt: '2MprVqXRoDU', title: 'Vull estar amb tu', artist: 'Els Catarres', year: 2012, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'elmeuavi', yt: '4LCHNtM_f0M', alt: 'E1H4Wh3eWtM', title: 'El meu avi', artist: "Els Pescadors de l'Escala", year: 1970, lang: 'ca' },  // XEVIKARAOKAT
  { id: 'fumfumfum', yt: 'bRDUz-9isxw', alt: 'Tba5_RVuhjc', title: 'Fum, fum, fum', artist: 'Nadala popular', year: null, lang: 'ca', tag: 'nadal' },  // XEVIKARAOKAT
  { id: 'allwant', yt: 'l3iEnBThkIc', alt: 'p7xsd0dHtlI', title: 'All I Want for Christmas Is You', artist: 'Mariah Carey', year: 1994, lang: 'en', tag: 'nadal' },  // Zoom Karaoke Official
  { id: 'lastchristmas', yt: 'JRNs1yGfbsU', alt: 'LAvaaQO2L_o', title: 'Last Christmas', artist: 'Wham!', year: 1984, lang: 'en', tag: 'nadal' },  // WhamVEVO
  { id: 'jinglebell', yt: '3hxgiRpcn-w', alt: 'NZMZ57DSUd4', title: 'Jingle Bell Rock', artist: 'Bobby Helms', year: 1957, lang: 'en', tag: 'nadal' },  // Stingray Karaoke
  { id: 'feliznavidad', yt: 'HTsgWtUP5lU', alt: 'eWTgTeedLCM', title: 'Feliz Navidad', artist: 'José Feliciano', year: 1970, lang: 'es', tag: 'nadal' },  // Zoom Karaoke Official
  { id: 'peces', yt: 'U5pzX-jOpSs', alt: 'sXizyGRq3y4', title: 'Los peces en el río', artist: 'Nadala popular', year: null, lang: 'es', tag: 'nadal' },  // KaraokeMedia
  { id: 'sueltalo', yt: 'bFdAy-DAkEo', alt: '9mS5cg_vLiQ', title: '¡Suéltalo!', artist: 'Frozen', year: 2013, lang: 'es', tag: 'disney' },  // KaraokeMedia
  { id: 'hakuna', yt: 'xReHOPMGZMY', alt: 'iB07RhSGVRg', title: 'Hakuna Matata', artist: 'El rei lleó', year: 1994, lang: 'es', tag: 'disney' },  // Kar@ke
  { id: 'bajoelmar', yt: 'Evk9xgINpG0', alt: 'BkPjpNDDQ5o', title: 'Bajo el mar', artist: 'La Sireneta', year: 1989, lang: 'es', tag: 'disney' },  // PARTY TYME KARAOKE EN ESPAÑOL
  { id: 'bruno', yt: '8oG5U0ZlMAM', alt: 'ewm4ezx6vWY', title: 'No se habla de Bruno', artist: 'Encanto', year: 2021, lang: 'es', tag: 'disney' },  // Miss Disney
  { id: 'amigoenmi', yt: 'xnOWVfPdc6g', alt: 'TQMT0E4s94U', title: 'Hay un amigo en mí', artist: 'Toy Story', year: 1995, lang: 'es', tag: 'disney' },  // GrishuYT
];
export const KSONG = Object.fromEntries(KSONGS.map((s) => [s.id, s]));
