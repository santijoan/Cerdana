# Graba todas las frases del narrador (Coco) con Piper TTS en castellano
# Voces: https://huggingface.co/rhasspy/piper-voices (es_ES-davefx-medium y es_ES-sharvard-medium)
# Uso: PIPER_VOICES=carpeta python3 tools/voice.py [--force]
import json, subprocess, sys, os, wave, io
sys.path.insert(0, os.path.dirname(__file__))
from piper import PiperVoice, SynthesisConfig
from voice_level import level

VD = os.environ.get('PIPER_VOICES', 'voices')
NARR = PiperVoice.load(os.path.join(VD, 'es_ES-davefx-medium.onnx'))     # Coco narrador
HYPE = PiperVoice.load(os.path.join(VD, 'es_ES-sharvard-medium.onnx'))   # Coco DJ (más vivo)

def synth(voice, text, **cfg):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        voice.synthesize_wav(text, w, syn_config=SynthesisConfig(**cfg))
    buf.seek(0)
    with wave.open(buf) as r:
        return r.readframes(r.getnframes()), r.getframerate()

force = '--force' in sys.argv
texts = json.loads(subprocess.check_output(['node', 'tools/texts.mjs']))
out = 'public/audio/voice'; os.makedirs(out, exist_ok=True)
if force:
    for f in os.listdir(out):
        if f.endswith('.mp3'): os.remove(os.path.join(out, f))
NORMAL = 'highpass=f=60,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.12'
HYPEF = 'highpass=f=80,equalizer=f=3000:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3,apad=pad_dur=0.1'
DARK = 'asetrate=22050*0.97,aresample=22050,aecho=0.8:0.5:60:0.08,highpass=f=50,acompressor=threshold=-20dB:ratio=2.5,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.2'
done = 0
for h, o in texts.items():
    mp3 = f'{out}/{h}.mp3'
    if os.path.exists(mp3): continue
    t = o['t']
    if o.get('hype'):
        pcm, sr = synth(HYPE, t, speaker_id=0, length_scale=0.9, noise_scale=0.75)
        af = HYPEF
    else:
        pcm, sr = synth(NARR, t, length_scale=1.08 if o['dark'] else 1.0)
        af = DARK if o['dark'] else NORMAL
    pcm = b'\x00\x00' * 2000 + pcm  # silencio inicial: no se come la primera sílaba
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', '-af', af, '-ar', '22050', '-ac', '1', '-b:a', '64k', mp3], input=pcm, check=True)
    level(mp3)  # iguala el volumen de la voz entre clips
    done += 1
    if done % 100 == 0: print(done, flush=True)
json.dump(sorted(texts.keys()), open(f'{out}/manifest.json', 'w'))
for f in os.listdir(out):  # borra clips que ya no se usan
    if f.endswith('.mp3') and f[:-4] not in texts: os.remove(f'{out}/{f}')
print('hechos', done, 'total', len(texts))
