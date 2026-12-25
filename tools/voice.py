# Grava totes les frases del narrador amb Matxa-TTS v2 (BSC, català central, veu "Grau")
# Model: https://huggingface.co/BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes (ús no comercial)
# Ús: python3 tools/voice.py [--force]
import json, subprocess, sys, os, re, io, wave
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from matxa import synth
from voice_level import level

SPK = 3  # Grau (central, masculí)
U = ['zero', 'un', 'dos', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu', 'onze', 'dotze', 'tretze', 'catorze', 'quinze', 'setze', 'disset', 'divuit', 'dinou']
D = {2: 'vint', 3: 'trenta', 4: 'quaranta', 5: 'cinquanta', 6: 'seixanta', 7: 'setanta', 8: 'vuitanta', 9: 'noranta'}
def ca(n):
    if n < 20: return U[n]
    if n < 100:
        d, u = divmod(n, 10)
        return D[d] if u == 0 else D[d] + ('-i-' if d == 2 else '-') + U[u]
    if n < 1000:
        c, r = divmod(n, 100)
        h = 'cent' if c == 1 else U[c] + '-cents'
        return h if r == 0 else h + ' ' + ca(r)
    if n < 1000000:
        m, r = divmod(n, 1000)
        h = 'mil' if m == 1 else ca(m) + ' mil'
        return h if r == 0 else h + ' ' + ca(r)
    return str(n)
def normnum(t):
    t = re.sub(r'(\d)\.(\d{3})\b', r'\1\2', t)
    t = re.sub(r"\bL'(\d)", lambda m: "L'" + m.group(1), t)
    return re.sub(r'\d+', lambda m: ca(int(m.group())), t)

force = '--force' in sys.argv
texts = json.loads(subprocess.check_output(['node', 'tools/texts.mjs']))
out = 'public/audio/voice'; os.makedirs(out, exist_ok=True)
if force:
    for f in os.listdir(out):
        if f.endswith('.mp3'): os.remove(os.path.join(out, f))
NORMAL = 'highpass=f=60,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.12'
HYPE = 'asetrate=22050*1.03,aresample=22050,highpass=f=80,equalizer=f=3000:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=3'
DARK = 'asetrate=22050*0.97,aresample=22050,aecho=0.8:0.5:60:0.08,highpass=f=50,acompressor=threshold=-20dB:ratio=2.5,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.2'
done = 0
for h, o in texts.items():
    mp3 = f'{out}/{h}.mp3'
    if os.path.exists(mp3): continue
    t = normnum(o['t'])
    if o.get('hype'):  # en Coco DJ: una altra veu, més viva i ràpida
        a = synth(t, 12, temp=0.6, rate=0.92)
    else:
        a = synth(t, SPK, temp=0.5, rate=1.08 if o['dark'] else 1.0)
    a = np.concatenate([np.zeros(3000), a])  # silenci inicial: evita que es mengi la primera síl·laba
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '22050', '-ac', '1', '-i', 'pipe:0', '-af', DARK if o['dark'] else (HYPE if o.get('hype') else NORMAL), '-ac', '1', '-b:a', '64k', mp3], input=pcm, check=True)
    level(mp3)  # iguala el volum de la parla entre clips
    done += 1
    if done % 20 == 0: print(done, flush=True)
json.dump(sorted(texts.keys()), open(f'{out}/manifest.json', 'w'))
for f in os.listdir(out):  # esborra clips que ja no es fan servir
    if f.endswith('.mp3') and f[:-4] not in texts: os.remove(f'{out}/{f}')
print('fets', done, 'total', len(texts))
