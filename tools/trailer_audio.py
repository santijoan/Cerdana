# Àudio del tràiler: veu d'en Joan Anton (Grau, 3) i la iaia Rosita (Elia, 2) + música del joc
# Ús: MATXA_MODEL=ruta/model.onnx python3 tools/trailer_audio.py  -> trailer/audio.wav
import os, sys, subprocess
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from matxa import synth

SR = 44100
DUR = 36.0
OUT = 'trailer'
# (segon d'inici, veu, text, fosc?)
LINES = [
    (0.7, 3, "Aquest Nadal, a la casa del poble, ha passat una cosa molt estranya.", True),
    (6.6, 3, "Sóc en Joan Anton. Jo ho sé tot.", False),
    (10.3, 3, "Tota la família és sospitosa.", False),
    (16.6, 3, "I els gossos també hi són!", False),
    (20.3, 2, "No fotis!", False),
    (22.1, 3, "Investiga les tres plantes de la casa.", False),
    (26.4, 3, "Qui ho ha fet? On? I amb què?", True),
    (30.6, 3, "Misteri a la Cerdanya. Jo ja sé qui ha estat. I vosaltres?", False),
]
NORMAL = 'highpass=f=60,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80,loudnorm=I=-16:TP=-1.5'
DARK = 'asetrate=22050*0.97,aresample=22050,aecho=0.8:0.5:60:0.08,highpass=f=50,acompressor=threshold=-20dB:ratio=2.5,loudnorm=I=-16:TP=-1.5'
ROSITA = 'asetrate=22050*0.94,aresample=22050,highpass=f=80,acompressor=threshold=-20dB:ratio=3,loudnorm=I=-12:TP=-1.5'

def ff(args, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], input=data, capture_output=True, check=True).stdout

def to_np(raw):
    return np.frombuffer(raw, dtype='<f4').astype(np.float64)

def music(name, gain):
    return to_np(ff(['-i', f'public/audio/music/{name}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])) * gain

def place(track, clip, t):
    i = int(t * SR); n = min(len(clip), len(track) - i)
    if n > 0: track[i:i + n] += clip[:n]

n = int(DUR * SR)
voice = np.zeros(n)
for t, spk, text, dark in LINES:
    a = synth(text, spk, temp=0.5, rate=1.05 if dark else 0.98)
    a = np.concatenate([np.zeros(2000), a])
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    af = ROSITA if spk == 2 else DARK if dark else NORMAL
    clip = to_np(ff(['-f', 's16le', '-ar', '22050', '-ac', '1', '-i', 'pipe:0', '-af', af, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], pcm))
    print(f'{t:5.1f}s  {len(clip) / SR:4.1f}s  {text}')
    if spk == 2: clip = clip * 1.7  # la iaia Rosita ben clara per sobre de la música
    place(voice, clip, t)

# música: intriga (en bucle) fins al títol, cop als 26 s (les cartes) i la de victòria al títol
bed = np.zeros(n)
intr = music('intrigue', .55)
k = 0.0
while k < 31:
    place(bed, intr, k); k += len(intr) / SR
fadeo = np.ones(n); a, b = int(29.8 * SR), int(31.2 * SR); fadeo[a:b] = np.linspace(1, 0, b - a); fadeo[b:] = 0
bed *= fadeo
place(bed, music('sting', .5), 26.2)
place(bed, music('victory', .5), 30.5)
# la música baixa quan parla el narrador (ducking)
env = np.abs(voice)
win = int(.25 * SR)
c = np.concatenate([[0], np.cumsum(env)]); env = np.concatenate([np.zeros(win // 2), (c[win:] - c[:-win]) / win, np.zeros(win - win // 2)])[:n]
duck = 1 - .68 * np.clip(env / (env.max() * .25 + 1e-9), 0, 1)
mix = bed * duck + voice * 1.1
fi = int(.05 * SR); mix[:fi] *= np.linspace(0, 1, fi)  # sense clic a l'inici
fi = np.ones(n); fi[-int(1.2 * SR):] = np.linspace(1, 0, int(1.2 * SR))
mix *= fi
mix /= max(1.0, np.abs(mix).max() / .95)
os.makedirs(OUT, exist_ok=True)
# volum final en dues passades (lineal): sense que la música pugi i baixi
raw = mix.astype('<f4').tobytes(); inp = ['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0']
r1 = subprocess.run(['ffmpeg', '-hide_banner', *inp, '-af', 'loudnorm=I=-15:TP=-1.2:print_format=json', '-f', 'null', '-'], input=raw, capture_output=True, check=True).stderr.decode()
import json as _j; m = _j.loads(r1[r1.rindex('{'):r1.rindex('}') + 1])
lf = f"loudnorm=I=-15:TP=-1.2:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}"
ff([*inp, '-af', lf, '-ar', str(SR), '-ac', '2', f'{OUT}/audio.wav'], raw)
print('fet', f'{OUT}/audio.wav')
