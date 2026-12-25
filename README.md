# Misteri a la Cerdanya 🕵️🏔️

Joc de detectius per a tota la família (qui ho ha fet, on i amb què?) ambientat a la casa del poble de la Cerdanya: tres plantes de pedra, el jacuzzi del porxo i La Trapa al costat.
El narrador és **en Joan Anton**, que ho veu tot des del seu iMac al costat de la finestra… i ja sap qui ha estat.
La **tele** (un ordinador connectat) mostra el tauler, el plànol del pis, les escenes animades, la música i el narrador.
Cada jugador fa servir el seu **mòbil**. Tot s'actualitza a l'instant per WebSocket.

## Com es juga
1. Obre la pàgina principal a l'ordinador de la tele i prem **Crear una partida**.
2. Tria el cas i qui juga (toca un personatge per activar-lo o desactivar-lo).
3. Cada persona escaneja el QR amb el mòbil (o entra al web i escriu el codi de 4 lletres) i tria qui és.
4. **Començar la investigació**: primer surten les instruccions a la tele i als mòbils.

**Pausa i continuar un altre dia:** botó ⏸️ a la tele. Tot queda guardat al servidor durant 60 dies.
Per continuar, obre la mateixa adreça `/tv/CODI` (la pàgina principal també ho recorda).
Si algú canvia de mòbil, entra al codi i toca el seu personatge ("Sóc jo!").

## Estructura
- `src/game.js`: regles del joc (pures, es poden provar amb node)
- `src/index.js`: Worker de Cloudflare + Durable Object (una partida = un objecte, WebSockets i estat guardat)
- `public/`: `tv.html` (tele), `play.html` (mòbil), `index.html` (inici), `shared/` (dades, cares, habitacions, narrador)
- `public/audio/`: música (generada amb `tools/music.py`) i veu del narrador (generada amb `tools/voice.py`)
- `trailer/trailer.mp4`: tràiler (`trailer/trailer.html` + `tools/trailer_audio.py` + `tools/trailer_render.mjs`)
- `NOTAS.md` i `referencia/`: tot el que ens ha explicat la família (personatges, gossos, casa, fotos i plànols)

## Desenvolupament
```
npm install
npx wrangler dev          # http://localhost:8787
npx wrangler deploy       # publica a Cloudflare
```
Veu: Matxa-TTS v2 del BSC (`BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes`, ús no comercial).
`MATXA_MODEL=ruta/model.onnx python3 tools/voice.py --force`

## Tràiler
```
MATXA_MODEL=ruta/model.onnx python3 tools/trailer_audio.py     # veu d'en Joan Anton i la iaia Rosita + música
python3 -m http.server 8811 &                                   # des de l'arrel del repo
node tools/trailer_render.mjs http://localhost:8811/trailer/trailer.html
```

## Publicació (Cloudflare)
Els fitxers de `public/` es desen al bucket R2 `misteri-cerdanya` i el Worker els serveix d'allà.
```
CLOUDFLARE_ACCOUNT_ID=... npm run upload     # puja public/ a R2
npx wrangler deploy -c wrangler.prod.jsonc   # publica el Worker
```
Adreça: https://misteri-cerdanya.jsantisteban.workers.dev/tv
