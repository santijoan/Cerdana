# Graba todas las frases del narrador (neutro) y de Coco DJ con Piper TTS en castellano
# Voces: https://huggingface.co/rhasspy/piper-voices (es_ES-davefx-medium y es_ES-sharvard-medium)
# Uso: PIPER_VOICES=carpeta python3 tools/voice.py [--force]
import json, subprocess, sys, os, wave, io
sys.path.insert(0, os.path.dirname(__file__))
from piper import PiperVoice, SynthesisConfig
from voice_level import level

VD = os.environ.get('PIPER_VOICES', 'voices')
NARR = PiperVoice.load(os.path.join(VD, 'es_ES-davefx-medium.onnx'))     # el mayordomo (narrador)
HYPE = PiperVoice.load(os.path.join(VD, 'es_ES-sharvard-medium.onnx'))   # Coco DJ (más vivo)

def synth(voice, text, **cfg):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        voice.synthesize_wav(text, w, syn_config=SynthesisConfig(**cfg))
    buf.seek(0)
    with wave.open(buf) as r:
        return r.readframes(r.getnframes()), r.getframerate()

# Pronunciació: Piper llegeix literalment. Només canvia el text que es sintetitza (el hash/clau no canvia).
import re
SUBS = [
    (r'\bDJ\b', 'diyéi'), (r'\b1 pista\b', 'una pista'), (r'\s*°C\b', ' grados'), (r'9¾', 'nueve y tres cuartos'),
    (r'\bH2O\b', 'hache dos o'), (r'^Au$', 'a, u'), (r'\bABBA\b', 'Aba'), (r'\bHab\.', 'habitación'), (r'\bkm\b', 'kilómetros'),
    (r'\bJoan\b', 'Yoán'), (r'WALL·E', 'Gual i'), (r'\bE\.T\.', 'Ití'), (r'\bIce Age\b', 'Ais Eich'), (r'\bGrease\b', 'Gris'),
    (r'\bToy Story\b', 'Toi Estori'), (r'\bRatatouille\b', 'Ratatui'), (r'\bMamma Mia\b', 'Mamma Mía'), (r'\bTadeo Jones\b', 'Tadeo Yons'),
    (r'\bBohemian Rhapsody\b', 'Bohemian Rápsodi'), (r'\bGoonies\b', 'Gunis'), (r'\bMister Marshall\b', 'Míster Márshal'),
    (r'\bHarry Potter\b', 'Jarri Póter'), (r'\bNotting Hill\b', 'Nóting Jil'), (r'\bPeter Pan\b', 'Píter Pan'), (r'\bForrest Gump\b', 'Fórrest Gamp'),
    (r'\bDirty Dancing\b', 'Dérti Dánsin'), (r'\bJumanji\b', 'Yumanyi'), (r'\bshow\b', 'chou'), (r'\bshowman\b', 'chóuman'),
    (r'\bBarbie\b', 'Barbi'), (r'\bSpider-Man\b', 'Espáiderman'), (r'\bGeorge Washington\b', 'Yorch Guásinton'), (r'\bMichael Jackson\b', 'Máikel Yákson'),
    (r'\bFreddie Mercury\b', 'Fredi Mércuri'), (r'\bRaphael\b', 'Rafael'), (r'\bWoody\b', 'Gudi'), (r'\bHogwarts\b', 'Jógguarts'),
    (r'\bDarth Vader\b', 'Dart Véider'), (r'\bHomer\b', 'Jómer'), (r'\bJoker\b', 'Yóker'), (r'\bColdplay\b', 'Coldpléi'), (r'\bWimbledon\b', 'Uímbledon'),
    (r'\bRudolph\b', 'Rúdolf'), (r'\bEbenezer Scrooge\b', 'Ebenézer Escrúch'), (r'\bEinstein\b', 'Áinstain'), (r'\bDarwin\b', 'Dárguin'),
    (r'\bBeethoven\b', 'Betóven'), (r'\bDancing Queen\b', 'Dánsin Cuín'), (r'\bYellow\b', 'Iélou'), (r'\bDragon Ball\b', 'Dragon Bol'),
    (r'\bLuke Skywalker\b', 'Luc Escaiguóker'), (r'\bTour de Francia\b', 'Tur de Francia'), (r'\bWaterloo\b', 'Guaterlú'), (r'\bwifi\b', 'güifi'),
    (r'\bTikTok\b', 'Tic Toc'),
]
def spoken(t):
    for a, b in SUBS: t = re.sub(a, b, t)
    return t

force = '--force' in sys.argv
texts = json.loads(subprocess.check_output(['node', 'tools/texts.mjs']))
out = 'public/audio/voice'; os.makedirs(out, exist_ok=True)
if force:
    for f in os.listdir(out):
        if f.endswith('.mp3'): os.remove(os.path.join(out, f))
# El mayordomo: veu greu, una mica més lenta i amb ressò de casa gran
NORMAL = 'asetrate=22050*0.84,aresample=22050,atempo=1.06,equalizer=f=140:t=q:w=1:g=4,equalizer=f=3500:t=q:w=1.5:g=-3,aecho=0.85:0.6:45|90:0.18|0.08,acompressor=threshold=-20dB:ratio=2.5,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.15'
HYPEF = 'highpass=f=80,equalizer=f=3000:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3,apad=pad_dur=0.1'
DARK = 'asetrate=22050*0.80,aresample=22050,atempo=1.04,equalizer=f=120:t=q:w=1:g=5,lowpass=f=6000,aecho=0.8:0.7:60|120:0.25|0.12,acompressor=threshold=-20dB:ratio=3,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.25'
# text realment sintetitzat de cada clip: si una substitució el canvia, es torna a gravar
SPOK = os.path.join(os.path.dirname(__file__), 'voice-spoken.json')
said = json.load(open(SPOK)) if os.path.exists(SPOK) and not force else {}
done = 0
for h, o in texts.items():
    mp3 = f'{out}/{h}.mp3'
    t = spoken(o['t'])
    if os.path.exists(mp3) and said.get(h, o['t']) == t: continue
    if o.get('hype'):
        pcm, sr = synth(HYPE, t, speaker_id=0, length_scale=0.9, noise_scale=0.75)
        af = HYPEF
    else:
        pcm, sr = synth(NARR, t, length_scale=1.15 if o['dark'] else 1.08, noise_scale=0.6)
        af = DARK if o['dark'] else NORMAL
    pcm = b'\x00\x00' * 2000 + pcm  # silencio inicial: no se come la primera sílaba
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', '-af', af, '-ar', '22050', '-ac', '1', '-b:a', '64k', mp3], input=pcm, check=True)
    level(mp3)  # iguala el volumen de la voz entre clips
    said[h] = t
    done += 1
    if done % 100 == 0: print(done, flush=True)
json.dump(sorted(texts.keys()), open(f'{out}/manifest.json', 'w'))
json.dump({h: said.get(h, texts[h]['t']) for h in sorted(texts)}, open(SPOK, 'w'), ensure_ascii=False, indent=0)
for f in os.listdir(out):  # borra clips que ya no se usan
    if f.endswith('.mp3') and f[:-4] not in texts: os.remove(f'{out}/{f}')
print('hechos', done, 'total', len(texts))
