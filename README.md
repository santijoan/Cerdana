# Misterio en Úbeda 🕵️🫒

Juego de detectives para toda la familia (¿quién lo ha hecho, dónde y con qué?) ambientado en el piso de Úbeda.
Coco, el caniche, también es sospechoso.
La **tele** (un ordenador conectado) muestra el tablero, el plano del piso, las escenas, la música y el narrador.
Cada jugador usa su **móvil**. Todo se actualiza al instante por WebSocket.

Además del misterio: bingo de videoclips (con canciones de TikTok), bingo de películas, bingo de números, trivial familiar, parchís, la oca, karaoke, mímica y dibuja y adivina.

## Cómo se juega
1. Abre la página principal en el ordenador de la tele y pulsa **Crear una partida**.
2. Elige el juego, el caso y quién juega.
3. Cada persona escanea el QR con el móvil (o entra en la web y escribe el código de 4 letras) y elige quién es. Los invitados entran con su nombre.
4. **Empezar**: primero salen las instrucciones en la tele.

**Pausa y continuar otro día:** botón ⏸️ en la tele. Todo queda guardado 60 días; para continuar, abre la misma dirección `/tv/CÓDIGO`.

## Estructura
- `src/game.js`: reglas del juego · `src/index.js`: Worker de Cloudflare + Durable Object · `src/party.js`, `src/games/`: juegos de fiesta
- `public/`: `tv.html` (tele), `play.html` (móvil), `index.html` (inicio), `shared/` (datos, caras, habitaciones, narrador)
- `public/audio/`: música (`tools/music.py`) y voz del narrador (`tools/voice.py`)
- `NOTAS.md` y `referencia/`: la familia y el plano de la casa

## Desarrollo
```
npm install
npx wrangler dev          # http://localhost:8787
```
Voz (Piper TTS, voces de https://huggingface.co/rhasspy/piper-voices):
```
pip install piper-tts
PIPER_VOICES=carpeta_con_las_voces python3 tools/voice.py --force
```

## Publicación (Cloudflare)
Los ficheros de `public/` se guardan en el bucket R2 `misterio-ubeda` y el Worker los sirve desde allí.
```
CLOUDFLARE_ACCOUNT_ID=... npm run upload     # sube public/ a R2
npx wrangler deploy -c wrangler.prod.jsonc   # publica el Worker
```
Dirección: https://misterio-ubeda.jsantisteban.workers.dev/
