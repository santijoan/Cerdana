# Genera la música del joc per síntesi (sense mostres externes, tot original
# o melodies tradicionals de domini públic: Jingle Bells, Deck the Halls).
#
# Ús:
#   python3 tools/music.py                 -> totes les músiques de fons (variants)
#   python3 tools/music.py lobby-rumba ... -> només aquestes
#   python3 tools/music.py oneshots        -> torna a fer victory/sting/fail (codi antic)
#   python3 tools/music.py check           -> analitza els mp3 ja generats
# Requereix: numpy, scipy, pyloudnorm, ffmpeg.
#
# Cada variant és un bucle perfecte: la cua (notes llargues + reverb) es
# torna a sumar al principi, i el limitador treballa en mode circular.
# Totes es normalitzen a -18 LUFS amb pics < -1 dBFS.
import numpy as np, subprocess, os, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR = 44100
OUT = os.environ.get('MUSIC_OUT', 'public/audio/music')
BITRATE = '112k'
TARGET_LUFS = -18.0
PEAK_DB = -2.0  # límit de mostra abans de l'mp3 (deixa marge per al true-peak)
rng = np.random.default_rng(2024)

# ---------------------------------------------------------------- utilitats
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6,
        'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
def hz(n): return 440.0 * 2 ** ((n - 69) / 12)
def m(name):  # 'D4' -> midi
    return 12 * (int(name[-1]) + 1) + NOTE[name[:-1]]
def T(n): return np.arange(n) / SR

def _sos(kind, cut, order=2):
    if kind == 'band':
        lo, hi = cut; return butter(order, [max(20, lo), min(hi, SR * 0.45)], 'band', fs=SR, output='sos')
    return butter(order, min(max(cut, 20), SR * 0.45), kind, fs=SR, output='sos')
def lp(x, cut, order=2): return sosfilt(_sos('low', cut, order), x)
def hp(x, cut, order=2): return sosfilt(_sos('high', cut, order), x)
def bp(x, lo, hi, order=2): return sosfilt(_sos('band', (lo, hi), order), x)

def ar(n, a=0.005, r=0.01):  # rampa d'entrada/sortida (evita clics)
    e = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, min(na, n))[:n] if na <= n else np.linspace(0, 1, n)
    if nr < n: e[-nr:] *= np.linspace(1, 0, nr)
    return e

def release(t, dur, rel):  # 1 fins a dur, i després baixa en 'rel' segons
    return np.clip(1 - (t - dur) / max(rel, 1e-3), 0, 1)

def saw(f, t, ph=0.0): return 2 * ((f * t + ph) % 1) - 1

# ---------------------------------------------------------------- instruments
def ks(f, dur, bright=0.5, t60=1.5, rel=0.06):
    """Corda pinçada Karplus-Strong (guitarra, pizzicato, contrabaix)."""
    n = int((dur + rel) * SR) + 1
    N = max(2, int(SR / f - 0.5)); fe = SR / (N + 0.5); k = f / fe
    L = int(n * k) + 4
    exc = rng.uniform(-1, 1, N)
    exc = lp(np.concatenate([exc, exc]), 400 + bright * 9000, 1)[N:]
    exc -= exc.mean(); exc /= (np.abs(exc).max() + 1e-9)
    g = 10 ** (-3 / (t60 * fe))
    y = np.zeros(L + 1); y[1:N + 1] = exc
    i = N + 1
    while i < L + 1:
        j = min(i + N, L + 1)
        y[i:j] = g * 0.5 * (y[i - N:j - N] + y[i - N - 1:j - N - 1]); i = j
    y = y[1:]
    out = np.interp(np.arange(n) * k, np.arange(len(y)), y)
    t = T(n)
    return out * release(t, dur, rel) * ar(n, 0.001, 0.003)

def ep(f, dur, vel=0.7, rel=0.3):
    """Piano elèctric tipus Rhodes (FM)."""
    n = int((dur + rel) * SR); t = T(n)
    I = (0.3 + 1.4 * vel) * np.exp(-t * 3.5) + 0.12
    x = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t))
    if f * 7 < 16000: x += 0.12 * vel * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t * 30)
    e = np.exp(-t * (0.7 + f / 900)) * release(t, dur, rel)
    return x * e * (0.5 + 0.5 * vel) * ar(n, 0.002, 0.01)

def piano(f, dur, vel=0.6, rel=0.35):
    n = int((dur + rel) * SR); t = T(n); x = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0003 * k * k)
        if fk > 15000: break
        x += (vel ** (0.25 * k)) / k ** 1.1 * np.sin(2 * np.pi * fk * t + rng.random() * 6) * np.exp(-t * (0.5 + f / 700) * (1 + 0.45 * (k - 1)))
    x += 0.05 * vel * bp(rng.standard_normal(n), 800, 4000) * np.exp(-t * 90)
    return x * release(t, dur, rel) * ar(n, 0.002, 0.01) * 0.8

def glock(f, dur=1.6):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for p, a, d in ((1, 1, 1.6), (2.756, 0.35, 5), (5.404, 0.15, 10), (8.933, 0.06, 16)):
        if f * p < 18000: x += a * np.sin(2 * np.pi * f * p * t) * np.exp(-t * d)
    return x * ar(n, 0.001, 0.05)

def celesta(f, dur=1.4):
    n = int(dur * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4) + 0.3 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t * 7) + 0.1 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 10)
    return x * ar(n, 0.002, 0.05)

def vibes(f, dur, rel=0.6):
    n = int((dur + rel) * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 6) + 0.08 * np.sin(2 * np.pi * f * 10 * t) * np.exp(-t * 20)
    trem = 1 - 0.25 * (0.5 + 0.5 * np.sin(2 * np.pi * 5.2 * t))
    return x * trem * np.exp(-t * 0.9) * release(t, dur, rel) * ar(n, 0.002, 0.02)

def flute(f, dur, vel=0.7, rel=0.12):
    n = int((dur + rel) * SR); t = T(n)
    vib = 1 + 0.005 * np.sin(2 * np.pi * 5.0 * t) * np.clip((t - 0.2) / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.sin(ph) + 0.16 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)
    x += 0.05 * bp(rng.standard_normal(n), f * 0.9, min(f * 3, 15000))
    e = np.clip(t / 0.06, 0, 1) * (0.85 + 0.15 * np.exp(-t * 3)) * release(t, dur, rel)
    return x * e * vel

def clarinet(f, dur, vel=0.7, rel=0.08):
    n = int((dur + rel) * SR); t = T(n)
    vib = 1 + 0.003 * np.sin(2 * np.pi * 4.8 * t) * np.clip((t - 0.3) / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.sin(ph) + 0.4 * np.sin(3 * ph) + 0.18 * np.sin(5 * ph) + 0.07 * np.sin(7 * ph)
    x = lp(x, 3000)
    e = np.clip(t / 0.03, 0, 1) * (0.8 + 0.2 * np.exp(-t * 4)) * release(t, dur, rel)
    return x * e * vel * 0.7

def theremin(f, dur, rel=0.4):
    n = int((dur + rel) * SR); t = T(n)
    vib = 1 + 0.008 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.6, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = np.sin(ph) + 0.1 * np.sin(2 * ph)
    return x * np.clip(t / 0.25, 0, 1) * release(t, dur, rel)

def brass(f, dur, rel=0.12, bright=2500):
    n = int((dur + rel) * SR); t = T(n)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.3, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    x = sum(np.sin(k * ph) / k ** 1.2 for k in range(1, 9) if f * k < 15000)
    x = lp(x, bright)
    e = np.clip(t / 0.03, 0, 1) * (0.75 + 0.25 * np.exp(-t * 8)) * release(t, dur, rel)
    return x * e * 0.6

def strings(freqs, dur, cut=2200, att=0.5, rel=0.8, trem=0.0):
    n = int((dur + rel) * SR); t = T(n); x = np.zeros(n)
    for f in freqs:
        for c in (-8, -3, 0, 4, 9):
            ff = f * 2 ** (c / 1200)
            x += saw(ff * (1 + 0.002 * np.sin(2 * np.pi * (4.5 + rng.random()) * t)), t, rng.random())
    x = hp(lp(x, cut, 2), 110) / (len(freqs) * 5) * 1.6
    if trem: x *= 1 - trem * (0.5 + 0.5 * np.sin(2 * np.pi * 8.5 * t))
    e = np.clip(t / att, 0, 1) * release(t, dur, rel)
    return x * e

def spicc(f, dur=0.16, bright=1800):
    n = int((dur + 0.08) * SR); t = T(n)
    x = sum(saw(f * 2 ** (c / 1200), t, rng.random()) for c in (-6, 0, 6)) / 3
    x = lp(x, bright)
    return x * np.clip(t / 0.008, 0, 1) * np.exp(-t * 9) * release(t, dur, 0.08)

def synth_pluck(f, dur, cut=1200, rel=0.05):
    n = int((dur + rel) * SR); t = T(n)
    x = (saw(f, t, 0) + saw(f * 1.004, t, 0.3)) / 2
    x = lp(x, cut, 2) * 0.7 + lp(x, cut * 3, 2) * 0.3 * np.exp(-t * 25)
    return x * np.exp(-t * 6) * release(t, dur, rel) * ar(n, 0.002, 0.005)

def clav(f, dur=0.12, vel=0.8):
    n = int((dur + 0.03) * SR); t = T(n)
    x = (((f * t) % 1) < 0.28).astype(float); x -= 0.28
    x = hp(lp(x, 3500), 250) * 2.5
    return x * np.exp(-t * 11) * release(t, dur, 0.03) * vel * ar(n, 0.001, 0.003)

def bass_finger(f, dur, vel=0.8, rel=0.05, pop=False):
    n = int((dur + rel) * SR); t = T(n)
    s = saw(f, t)
    x = lp(s, f * 3, 2) * 0.8 + lp(s, f * (14 if pop else 8), 2) * np.exp(-t * (6 if pop else 10)) * (0.7 if pop else 0.4)
    x += 0.6 * np.sin(2 * np.pi * f * t)
    x = np.tanh(1.3 * x) / np.tanh(1.3)
    e = (0.75 + 0.25 * np.exp(-t * 6)) * release(t, dur, rel)
    return x * e * vel * ar(n, 0.003, 0.01)

def bass_sub(f, dur, vel=0.8, rel=0.08):
    n = int((dur + rel) * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    x = np.tanh(1.2 * x) / np.tanh(1.2)
    return x * (0.7 + 0.3 * np.exp(-t * 4)) * release(t, dur, rel) * vel * ar(n, 0.006, 0.01)

def bass_upright(f, dur, vel=0.8):
    x = ks(f, dur, bright=0.25, t60=1.4, rel=0.08)
    n = len(x); t = T(n)
    x = x * 0.8 + 0.5 * np.sin(2 * np.pi * f * t) * np.exp(-t * 3) * release(t, dur, 0.08)
    return lp(x, 1500) * vel

def drone(f, dur, cut=400):
    n = int(dur * SR); t = T(n)
    x = sum(saw(f * 2 ** (c / 1200), t, rng.random()) for c in (-7, 0, 7)) / 3
    x = lp(x, cut, 2) + 0.4 * np.sin(2 * np.pi * f * t)
    return x

# ---- percussió
def kick(vel=1.0, soft=False):
    n = int(0.42 * SR); t = T(n)
    f = (110 if soft else 140) * np.exp(-t * (22 if soft else 28)) + (45 if soft else 48)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (8 if soft else 6.5))
    x += (0.08 if soft else 0.18) * hp(rng.standard_normal(n), 2000) * np.exp(-t * 200)
    if soft: x = lp(x, 1800)
    return x * vel * ar(n, 0.0005, 0.02)

def snare(vel=1.0, tone=190, soft=False):
    n = int(0.3 * SR); t = T(n)
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t * 28)
    nz = bp(rng.standard_normal(n), 1200, 9000) * np.exp(-t * (24 if soft else 18))
    x = 0.6 * body + 0.7 * nz
    if soft: x = lp(x, 4500)
    return x * vel * ar(n, 0.0005, 0.02)

def brush(vel=1.0, swish=False):
    n = int((0.35 if swish else 0.15) * SR); t = T(n)
    x = bp(rng.standard_normal(n), 1800, 7000)
    e = (np.clip(t / 0.06, 0, 1) * np.exp(-t * 9)) if swish else np.exp(-t * 30)
    return x * e * vel * ar(n, 0.001, 0.02)

HATF = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]
def hat(vel=1.0, open_=False, dark=False):
    n = int((0.35 if open_ else 0.07) * SR); t = T(n)
    x = sum(np.sign(np.sin(2 * np.pi * f * 1.7 * t + rng.random() * 6)) for f in HATF)
    x = hp(bp(x, 6000, 14000), 6500) + 0.3 * hp(rng.standard_normal(n), 8000)
    if dark: x = lp(x, 7000) * 1.8
    return x * np.exp(-t * (9 if open_ else 55)) * vel * 0.5 * ar(n, 0.0005, 0.01)

def ride(vel=1.0):
    n = int(1.2 * SR); t = T(n)
    x = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) * a for f, a in ((3150, 1), (4270, 0.7), (5180, 0.5), (6630, 0.35), (2420, 0.4)))
    x += 0.3 * hp(rng.standard_normal(n), 6000) * np.exp(-t * 40)
    return x * np.exp(-t * 3.2) * vel * 0.25 * ar(n, 0.0005, 0.05)

def shaker(vel=1.0):
    n = int(0.09 * SR); t = T(n)
    x = bp(rng.standard_normal(n), 4000, 11000)
    return x * np.clip(t / 0.015, 0, 1) * np.exp(-t * 45) * vel

def clap(vel=1.0, bright=True):
    n = int(0.25 * SR); t = T(n); x = np.zeros(n)
    nz = bp(rng.standard_normal(n), 1100 if bright else 700, 6000 if bright else 2500)
    for k, d in enumerate((0, 0.009, 0.019)):
        i = int(d * SR); tt = T(n - i)
        x[i:] += nz[i:] * np.exp(-tt * (140 if k < 2 else 22))
    return x * vel * ar(n, 0.0005, 0.02)

def cajon(vel=1.0, low=True):
    n = int(0.3 * SR); t = T(n)
    if low:
        f = 95 * np.exp(-t * 18) + 62
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) + 0.15 * lp(rng.standard_normal(n), 900) * np.exp(-t * 40)
    else:
        x = 0.5 * np.sin(2 * np.pi * 240 * t) * np.exp(-t * 35) + 0.8 * bp(rng.standard_normal(n), 900, 6000) * np.exp(-t * 32)
    return x * vel * ar(n, 0.0005, 0.02)

def woodblock(f=1100, vel=1.0):
    n = int(0.12 * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 50) + 0.3 * np.sin(2 * np.pi * f * 2.7 * t) * np.exp(-t * 80)
    return x * vel * ar(n, 0.0005, 0.01)

def tick(vel=1.0, f=3200):
    n = int(0.03 * SR); t = T(n)
    return bp(rng.standard_normal(n), f * 0.7, f * 1.6) * np.exp(-t * 220) * vel + 0.4 * vel * np.sin(2 * np.pi * f * t) * np.exp(-t * 300)

def timpani(f, dur=1.6, vel=1.0):
    n = int(dur * SR); t = T(n)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4) + 0.45 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 4) + 0.2 * np.sin(2 * np.pi * f * 1.99 * t) * np.exp(-t * 5)
    x += 0.25 * lp(rng.standard_normal(n), 600) * np.exp(-t * 25)
    return x * vel * ar(n, 0.001, 0.1)

def boom(vel=1.0):  # cop greu cinematogràfic
    n = int(2.5 * SR); t = T(n)
    f = 70 * np.exp(-t * 3) + 32
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6) + 0.2 * lp(rng.standard_normal(n), 300) * np.exp(-t * 4)
    return x * vel * ar(n, 0.002, 0.2)

def _sleigh():
    n = int(0.3 * SR); t = T(n); x = np.zeros(n)
    for _ in range(4):
        on = int(rng.uniform(0, 0.014) * SR); tt = T(n - on); y = np.zeros(n - on)
        for _ in range(5):
            y += np.sin(2 * np.pi * rng.uniform(3800, 9500) * tt + rng.random() * 6) * np.exp(-tt * rng.uniform(18, 40))
        x[on:] += y
    x += 0.4 * hp(rng.standard_normal(n), 7000) * np.exp(-t * 35)
    return x / np.abs(x).max() * ar(n, 0.0005, 0.02)
SLEIGH = None
def sleigh(vel=1.0):
    global SLEIGH
    if SLEIGH is None: SLEIGH = [_sleigh() for _ in range(6)]
    return SLEIGH[rng.integers(len(SLEIGH))] * vel

def vinyl(secs):
    n = int(secs * SR)
    x = 0.006 * lp(rng.standard_normal(n), 5000)
    idx = rng.integers(0, n - 200, int(secs * 7))
    imp = np.zeros(n); imp[idx] = rng.uniform(-1, 1, len(idx)) ** 3
    x += 0.35 * hp(imp, 1500)
    return x

# ---------------------------------------------------------------- harmonia
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
        'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], '9': [0, 4, 7, 10, 14], 'sus4': [0, 5, 7],
        'dim': [0, 3, 6], 'm7b5': [0, 3, 6, 10], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], 'add9': [0, 4, 7, 14],
        '7b9': [0, 4, 7, 10, 13], '7sus4': [0, 5, 7, 10]}
def parse_chord(sym):
    bass = None
    if '/' in sym: sym, bass = sym.split('/')
    r = sym[:2] if len(sym) > 1 and sym[1] in '#b' else sym[:1]
    q = sym[len(r):]
    root = NOTE[r]
    return root, QUAL[q], (NOTE[bass] if bass else root)
def voicing(sym, center=60, drop_root=False):
    root, iv, _ = parse_chord(sym)
    pcs = [(root + i) % 12 for i in iv]
    if drop_root and len(pcs) >= 4: pcs = pcs[1:]
    out = sorted(set(center - 6 + ((pc - (center - 6)) % 12) for pc in pcs))
    return out
def bass_note(sym, lo=28):
    _, _, b = parse_chord(sym)
    return lo + ((b - lo) % 12)
def chord_tones(sym):
    root, iv, _ = parse_chord(sym); return root, iv

def parse_mel(s):
    out = []
    for tok in s.split():
        if tok == '|': continue
        n, d = tok.split('/')
        out.append((None if n == 'r' else m(n), float(d)))
    return out
def mel_bars(s, beats=4):
    """'E5/1 E5/1 E5/2 | ...' -> llista per compàs de (pos, midi, durada); comprova que cada compàs suma bé."""
    bars = []
    for chunk in s.split('|'):
        notes = parse_mel(chunk); tot = sum(d for _, d in notes)
        assert abs(tot - beats) < 1e-6, f'compàs de {tot} temps: {chunk}'
        p = 0.0; bar = []
        for n, d in notes:
            if n is not None: bar.append((p, n, d))
            p += d
        bars.append(bar)
    return bars

def swing(p, amt):  # p en temps; desplaça les corxeres parelles
    i, f = divmod(p, 1.0)
    if abs(f - 0.5) < 1e-6: f = amt
    return i + f
def swing16(p, amt):
    i, f = divmod(p, 0.5)
    if abs(f - 0.25) < 1e-6: f = 0.5 * amt
    return i * 0.5 + f

# ---------------------------------------------------------------- mescla
class Song:
    def __init__(self, bpm, bars, beats=4, tail=7.0):
        self.b = 60.0 / bpm; self.beats = beats; self.bars = bars
        self.secs = bars * beats * self.b
        self.n = int(round(self.secs * SR))
        N = self.n + int(tail * SR)
        self.dry = np.zeros((2, N)); self.wet = np.zeros((2, N)); self.tags = {}
    def bar(self, i): return i * self.beats * self.b
    def add(self, at, x, g=1.0, pan=0.0, rev=0.2, tag='misc', human=0.0):
        if human: at += rng.normal(0, human)
        if at < 0: at += self.secs  # bucle: el que cau abans de l'inici va al final
        i = int(round(at * SR))
        N = self.dry.shape[1]
        if i >= N or len(x) == 0: return
        x = x[:N - i] * g
        th = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        l, r = np.cos(th) * np.sqrt(2), np.sin(th) * np.sqrt(2)
        j = i + len(x)
        self.dry[0, i:j] += x * l; self.dry[1, i:j] += x * r
        if rev:
            self.wet[0, i:j] += x * l * rev; self.wet[1, i:j] += x * r * rev
        if tag not in self.tags: self.tags[tag] = np.zeros(N)
        self.tags[tag][i:j] += x

IRS = {}
def make_ir(secs, seed):
    key = (secs, seed)
    if key in IRS: return IRS[key]
    r = np.random.default_rng(seed); n = int(secs * SR); t = T(n)
    lo = lp(r.standard_normal(n), 2500) * np.exp(-t * 6.9 / secs)
    hi = hp(r.standard_normal(n), 2500) * np.exp(-t * 6.9 / (secs * 0.4))
    ir = lo + 0.6 * hi
    pre = int(0.018 * SR); ir[:pre] = 0
    ir[pre:pre + int(0.03 * SR)] *= np.linspace(0, 1, int(0.03 * SR))
    for _ in range(10): ir[int(r.uniform(0.006, 0.08) * SR)] += r.uniform(-0.6, 0.6) * np.sqrt((ir ** 2).sum() / 400)
    ir /= np.sqrt((ir ** 2).sum())
    IRS[key] = ir; return ir

def loudness(st):
    import pyloudnorm as pyln
    return pyln.Meter(SR).integrated_loudness(st.T)

def limiter(st, thr_db):
    thr = 10 ** (thr_db / 20)
    pk = np.abs(st).max(0)
    g = np.minimum(1.0, thr / np.maximum(pk, 1e-9))
    w = int(0.008 * SR)
    g = minimum_filter1d(g, size=2 * w + 1, mode='wrap')
    g = uniform_filter1d(g, size=2 * w + 1, mode='wrap')
    g = np.minimum(g, thr / np.maximum(pk, 1e-9))  # seguretat
    return st * g

def master(song, name, revsecs=2.4, seed=1, verbose=True):
    wet = song.wet
    irl, irr = make_ir(revsecs, seed), make_ir(revsecs, seed + 100)
    N = song.dry.shape[1]
    x = song.dry.copy()
    x[0] += fftconvolve(wet[0], irl)[:N]; x[1] += fftconvolve(wet[1], irr)[:N]
    # filtres de màster (lineals, abans d'embolcallar perquè el bucle quedi continu)
    sos_h = _sos('high', 32, 2); sos_l = _sos('low', 15500, 2)
    x = np.stack([sosfilt(sos_l, sosfilt(sos_h, c)) for c in x])
    # embolcalla la cua sobre el principi -> bucle perfecte
    n = song.n; y = x[:, :n].copy(); k = n
    while k < N:
        seg = x[:, k:k + n]; y[:, :seg.shape[1]] += seg; k += n
    # sonoritat i pics
    for _ in range(3):
        y *= 10 ** ((TARGET_LUFS - loudness(y)) / 20)
        if np.abs(y).max() <= 10 ** (PEAK_DB / 20): break
        y = limiter(y, PEAK_DB)
    y = limiter(y, PEAK_DB)
    seam = np.abs(y[:, 0] - y[:, -1]).max(); typ = np.abs(np.diff(np.concatenate([y[:, -400:], y[:, :400]], 1)[:, list(range(399)) + list(range(400, 799))], axis=1)).max()
    pcm = (np.clip(y, -1, 1).T * 32767).astype('<i2').tobytes()
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0',
                    '-codec:a', 'libmp3lame', '-b:a', BITRATE, f'{OUT}/{name}.mp3'], input=pcm, check=True)
    if verbose:  # sonoritat de cada grup (LU respecte a la mescla seca): comprova l'equilibri
        ref = loudness(song.dry[:, :n])
        lv = {k: loudness(np.stack([v[:n], v[:n]])) - ref for k, v in song.tags.items()}
        mix = ' '.join(f'{k}:{v:.0f}' for k, v in sorted(lv.items(), key=lambda kv: -kv[1]))
        print(f'{name:22s} {song.secs:6.1f}s  LUFS {loudness(y):.1f}  peak {20 * np.log10(np.abs(y).max()):.1f} dB  seam jump {seam:.3f} (max local step {typ:.3f})  [{mix}]')

# ---------------------------------------------------------------- ajudants de composició
def per_beat(chords_bar, beats=4):
    s = chords_bar.split(); return [s[min(len(s) - 1, k * len(s) // beats)] for k in range(beats)]

def play_mel(song, bar0, bars, fn, g, pan=0.0, rev=0.25, tag='mel', transp=0, sw=None, human=0.004, **kw):
    b = song.b
    for i, bar in enumerate(bars):
        for p, n, d in bar:
            pp = sw(p) if sw else p
            song.add(song.bar(bar0 + i) + pp * b, fn(hz(n + transp), d * b * 0.95, **kw), g, pan, rev, tag, human)

# ================================================================ PEÇES
# ---------- SALA D'ESPERA 1: Nadal (Do major, 132 bpm). Jingle Bells + Deck the Halls (tradicionals, domini públic)
def lobby_navidad():
    s = Song(132, 48); b = s.b
    intro = ['C', 'Am', 'F', 'G7']
    jb = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C']
    deck = ['C', 'F C', 'Dm C', 'G7 C'] * 2
    outro = ['C', 'Am', 'Dm', 'G7']
    plan = [('intro', c) for c in intro] + [('jb1', c) for c in jb] + [('deck', c) for c in deck] + [('jb2', c) for c in jb] + [('out', c) for c in outro]
    JB = mel_bars('E5/1 E5/1 E5/2 | E5/1 E5/1 E5/2 | E5/1 G5/1 C5/1.5 D5/0.5 | E5/4 | F5/1 F5/1 F5/1.5 F5/0.5 | F5/1 E5/1 E5/1 E5/0.5 E5/0.5 |'
                  'E5/1 D5/1 D5/1 E5/1 | D5/2 G5/2 | E5/1 E5/1 E5/2 | E5/1 E5/1 E5/2 | E5/1 G5/1 C5/1.5 D5/0.5 | E5/4 |'
                  'F5/1 F5/1 F5/1.5 F5/0.5 | F5/1 E5/1 E5/1 E5/0.5 E5/0.5 | G5/1 G5/1 F5/1 D5/1 | C5/4')
    DECK = mel_bars('G5/1.5 F5/0.5 E5/1 D5/1 | C5/1 D5/1 E5/1 C5/1 | D5/0.5 E5/0.5 F5/0.5 D5/0.5 E5/1.5 D5/0.5 | C5/1 B4/1 C5/2 |'
                    'G5/1.5 F5/0.5 E5/1 D5/1 | C5/1 D5/1 E5/1 C5/1 | D5/0.5 E5/0.5 F5/0.5 D5/0.5 E5/1.5 D5/0.5 | C5/1 B4/1 C5/2')
    sec_start = {}
    for i, (sec, ch) in enumerate(plan):
        sec_start.setdefault(sec, i)
        t0 = s.bar(i); cb = per_beat(ch)
        # cascavells
        for k in range(8):
            if sec == 'deck' and k % 2: continue
            s.add(t0 + k * b / 2, sleigh(), 0.24 if k % 2 == 0 else 0.15, 0.35, 0.15, 'bells', 0.003)
        # baix
        if sec in ('jb1', 'deck', 'intro', 'out'):
            for k in range(0, 4, 2 if sec in ('deck', 'intro') else 1):
                r = bass_note(cb[k], 36); nn = r if k % 2 == 0 else r + 7
                s.add(t0 + k * b, bass_finger(hz(nn), b * (1.9 if sec in ('deck', 'intro') else 0.9), 0.8), 0.42, 0, 0.03, 'bass')
        else:  # walking a la segona passada
            nxt = plan[(i + 1) % len(plan)][1].split()[0]
            r = bass_note(cb[0], 36); _, iv = chord_tones(cb[0])
            line = [r, r + iv[1], r + 7, bass_note(nxt, 36) + (1 if rng.random() < 0.5 else -1)]
            for k, nn in enumerate(line):
                s.add(t0 + k * b, bass_finger(hz(nn), b * 0.9, 0.8), 0.42, 0, 0.03, 'bass')
        # acords
        if sec in ('jb1', 'jb2'):
            for k in (1, 3):
                for nn in voicing(cb[k], 64):
                    s.add(t0 + k * b, piano(hz(nn), b * 0.6, 0.55), 0.13, -0.25, 0.2, 'piano', 0.002)
            if sec == 'jb2':
                if i % 2 == 0: s.add(t0, strings([hz(x) for x in voicing(cb[0], 67)], 8 * b, 2500, 0.6, 0.6), 0.10, -0.3, 0.35, 'str')
        elif sec == 'deck':
            for k in range(8):
                vc = voicing(cb[k // 2], 62)
                nn = vc[[0, 1, 2, 1, 0, 2, 1, 2][k] % len(vc)]
                s.add(t0 + k * b / 2, piano(hz(nn), b * 0.9, 0.45), 0.13, -0.3, 0.3, 'piano')
            if i % 2 == 0: s.add(t0, strings([hz(x) for x in voicing(cb[0], 60)], 8 * b, 1800, 0.8, 0.8), 0.11, 0.3, 0.4, 'str')
        else:  # intro / outro: arpegi de glockenspiel
            vc = voicing(cb[0], 76)
            for k in range(8):
                s.add(t0 + k * b / 2, glock(hz(vc[[0, 1, 2, 1, 2, 0, 1, 2][k] % len(vc)]), 1.2), 0.11, 0.4, 0.35, 'glock')
            for nn in voicing(cb[0], 62): s.add(t0, piano(hz(nn), 3 * b, 0.5), 0.12, -0.2, 0.3, 'piano')
        # bateria
        if sec in ('jb1', 'jb2', 'out'):
            s.add(t0, kick(0.9), 0.55, 0, 0.02, 'drums')
            s.add(t0 + 2 * b, kick(0.8), 0.5, 0, 0.02, 'drums')
            if sec == 'jb2': s.add(t0 + 2.5 * b, kick(0.6), 0.4, 0, 0.02, 'drums')
            for k in (1, 3): s.add(t0 + k * b, snare(0.8, soft=True), 0.30, 0.05, 0.15, 'drums', 0.002)
        elif sec == 'deck':
            for k in (1, 3): s.add(t0 + k * b, brush(0.9), 0.22, 0.05, 0.2, 'drums')
    # melodies
    play_mel(s, sec_start['jb1'], JB, flute, 0.30, 0.1, 0.25, 'mel')
    play_mel(s, sec_start['jb1'], JB, glock, 0.16, -0.15, 0.3, 'mel', transp=12)
    play_mel(s, sec_start['deck'], DECK, flute, 0.30, 0.05, 0.3, 'mel')
    play_mel(s, sec_start['deck'] + 4, DECK[4:], celesta, 0.18, -0.3, 0.3, 'mel', transp=12)
    play_mel(s, sec_start['jb2'], JB, brass, 0.26, 0.15, 0.25, 'mel', transp=-12)
    play_mel(s, sec_start['jb2'], JB, glock, 0.16, -0.2, 0.3, 'mel', transp=12)
    master(s, 'lobby-navidad', 2.0, 11)

# ---------- SALA D'ESPERA 2: rumba andalusa (La frigi / cadència andalusa, 116 bpm)
GUIT = {'Am': ['A2', 'E3', 'A3', 'C4', 'E4'], 'G': ['G2', 'B2', 'D3', 'G3', 'B3', 'G4'], 'F': ['F2', 'C3', 'F3', 'A3', 'C4', 'F4'],
        'E': ['E2', 'B2', 'E3', 'G#3', 'B3', 'E4'], 'Dm': ['D3', 'A3', 'D4', 'F4'], 'G7': ['G2', 'B2', 'D3', 'G3', 'B3', 'F4'],
        'C': ['C3', 'E3', 'G3', 'C4', 'E4'], 'E7': ['E2', 'B2', 'D3', 'G#3', 'B3', 'E4']}
def strum(s, at, sym, vel, down=True, dur=0.3, muted=False, tag='guit', pan=-0.2, spread=0.011, top=None):
    notes = [m(x) for x in GUIT[sym]]
    if top: notes = notes[-top:]
    order = notes if down else notes[::-1]
    for k, nn in enumerate(order):
        if muted:
            x = ks(hz(nn), 0.05, 0.5, 0.08, 0.02)
        else:
            x = ks(hz(nn), dur, 0.45 + 0.25 * vel, 2.2, 0.06)
        s.add(at + k * spread * (0.6 if muted else 1), x, vel * 0.16 * (1.0 if k else 1.1), pan + 0.06 * k, 0.18, tag, 0.0015)
    if muted:
        n = int(0.05 * SR); s.add(at, bp(rng.standard_normal(n), 900, 5000) * np.exp(-T(n) * 90), vel * 0.18, pan, 0.1, tag)

def lobby_rumba():
    s = Song(116, 48); b = s.b
    A = ['Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E']
    B = ['Dm', 'G7', 'C', 'F', 'Dm', 'Am', 'E', 'E7']
    plan = [('intro', c) for c in ['Am', 'G', 'F', 'E']] + [('A1', c) for c in A] + [('A2', c) for c in A] + [('B1', c) for c in B] + \
           [('A3', c) for c in A] + [('B2', c) for c in B] + [('tag', c) for c in ['Am', 'G', 'F', 'E']]
    MA = mel_bars('E5/0.5 A5/0.5 G5/0.5 F5/0.5 E5/1 C5/1 | D5/0.5 E5/0.5 D5/0.5 C5/0.5 B4/2 | C5/0.5 D5/0.5 C5/0.5 B4/0.5 A4/1 F4/1 |'
                  'G#4/0.5 A4/0.5 B4/0.5 C5/0.5 B4/1 r/1 | E5/1 E5/0.5 F5/0.5 E5/0.5 D5/0.5 C5/1 | B4/0.5 C5/0.5 D5/1 G4/2 |'
                  'A4/0.5 B4/0.5 C5/0.5 D5/0.5 C5/0.5 B4/0.5 A4/1 | G#4/1 F4/0.5 G#4/0.5 E4/2')
    MB = mel_bars('F5/1 E5/0.5 D5/0.5 A4/2 | B4/0.5 C5/0.5 D5/0.5 F5/0.5 E5/1 D5/1 | E5/1.5 D5/0.5 C5/1 G4/1 | A4/0.5 C5/0.5 F5/1 E5/1 C5/1 |'
                  'D5/1 F5/1 A5/1 G5/0.5 F5/0.5 | E5/1 C5/1 A4/2 | B4/0.5 C5/0.5 B4/0.5 A4/0.5 G#4/1 B4/1 | E5/2 r/2')
    starts = {}
    pat = [('D', 1.0), ('u', 0.45), ('X', 0.8), ('u', 0.5), ('D', 0.8), ('u', 0.5), ('X', 0.85), ('u', 0.55)]
    for i, (sec, ch) in enumerate(plan):
        starts.setdefault(sec, i); t0 = s.bar(i)
        last = (i + 1 == len(plan)) or plan[i + 1][0] != sec
        # guitarra rítmica
        for k, (kind, v) in enumerate(pat):
            at = t0 + k * b / 2 + (0.012 if k % 2 else 0)
            if last and k >= 4 and sec != 'tag':
                continue
            if kind == 'D': strum(s, at, ch, v, True, b * 0.5)
            elif kind == 'u': strum(s, at, ch, v, False, b * 0.45, top=4)
            else: strum(s, at, ch, v, True, muted=True)
        if last and sec != 'tag':  # rasgueado de remat
            for k in range(6): strum(s, t0 + 2 * b + k * b / 6, ch, 0.55 + 0.07 * k, k % 2 == 0, b / 6 + 0.05, spread=0.006)
            strum(s, t0 + 3 * b, ch, 1.0, True, b * 0.9)
        # baix
        r = bass_note(ch, 33)
        for p, nn, d in ((0, r, 1.2), (1.5, r, 0.4), (2, r + 7, 1.0), (3.5, r + 12 if ch != 'E' else r + 10, 0.45)):
            s.add(t0 + p * b, bass_finger(hz(nn), d * b, 0.85), 0.40, 0, 0.03, 'bass', 0.002)
        # palmes i caixó
        if sec != 'intro' or i >= 2:
            for k in (1, 3): s.add(t0 + k * b, clap(1.0), 0.20, 0.25, 0.25, 'palmas', 0.004); s.add(t0 + k * b + 0.006, clap(0.8), 0.14, -0.3, 0.25, 'palmas', 0.004)
            for k in (0.5, 1.5, 2.5, 3.5): s.add(t0 + k * b, clap(0.6, bright=False), 0.09, 0.0, 0.2, 'palmas', 0.006)
        if sec not in ('intro',):
            for p in (0, 2.75): s.add(t0 + p * b, cajon(1.0, True), 0.55, 0, 0.05, 'cajon')
            for p in (1, 3): s.add(t0 + p * b, cajon(0.9, False), 0.30, 0.05, 0.12, 'cajon')
            for p in (1.75, 3.25, 3.75): s.add(t0 + p * b, cajon(0.35, False), 0.18, 0.05, 0.1, 'cajon', 0.003)
            if sec in ('A2', 'A3', 'B2'):
                for k in range(8): s.add(t0 + k * b / 2, shaker(0.8 if k % 2 else 0.5), 0.10, -0.45, 0.1, 'shaker', 0.003)
    lead = dict(bright=0.75, t60=1.6, rel=0.08)
    play_mel(s, starts['A1'], MA, ks, 0.30, 0.25, 0.28, 'lead', **lead)
    play_mel(s, starts['A2'], MA, ks, 0.28, 0.25, 0.28, 'lead', **lead)
    play_mel(s, starts['A2'], MA, flute, 0.16, -0.35, 0.3, 'lead', transp=12)
    play_mel(s, starts['B1'], MB, ks, 0.30, 0.25, 0.28, 'lead', **lead)
    play_mel(s, starts['A3'], MA, ks, 0.28, 0.25, 0.28, 'lead', **lead)
    play_mel(s, starts['A3'], MA, ks, 0.16, -0.3, 0.28, 'lead', transp=-12, **lead)
    play_mel(s, starts['B2'], MB, ks, 0.28, 0.25, 0.28, 'lead', **lead)
    play_mel(s, starts['B2'], MB, flute, 0.15, -0.35, 0.3, 'lead', transp=12)
    master(s, 'lobby-rumba', 1.6, 21)

# ---------- SALA D'ESPERA 3: lo-fi tranquil (Fa major, 80 bpm, swing)
def lobby_lofi():
    s = Song(80, 32); b = s.b
    A = ['Bbmaj9', 'Am7', 'Dm9', 'C9']; B = ['Gm9', 'Am7', 'Bbmaj7', 'C7sus4 C7']
    plan = [('intro', c) for c in A] + [('A', c) for c in A * 2] + [('B', c) for c in B * 2] + [('A2', c) for c in A * 2] + [('out', c) for c in A]
    MA = mel_bars('r/1 D5/0.5 F5/0.5 A5/1.5 G5/0.5 | E5/1 C5/1 r/2 | r/0.5 A4/0.5 C5/0.5 D5/0.5 E5/1 F5/1 | E5/1.5 D5/0.5 C5/2 |'
                  'F5/1 G5/0.5 A5/0.5 C6/1 A5/1 | G5/1 E5/1 C5/1 r/1 | D5/0.5 E5/0.5 F5/1 A5/1 G5/1 | E5/3 r/1')
    MB = mel_bars('Bb4/1 D5/1 F5/1 A5/1 | G5/1.5 E5/0.5 C5/2 | D5/0.5 F5/0.5 A5/0.5 F5/0.5 D5/1 C5/1 | Bb4/1 C5/1 E5/2 |'
                  'r/1 A5/1 Bb5/1 A5/1 | G5/2 E5/2 | F5/1 D5/1 A4/1 C5/1 | C5/4')
    sw = lambda p: swing16(p, 0.6)
    s.add(0, vinyl(s.secs + 1), 1.6, 0, 0.0, 'vinyl')
    starts = {}
    for i, (sec, ch) in enumerate(plan):
        starts.setdefault(sec, i); t0 = s.bar(i); cb = per_beat(ch)
        # acords de Rhodes
        for p, d, v in ((0, 2.3, 0.6), (2.5, 1.4, 0.45)):
            vc = voicing(cb[int(p)], 60, drop_root=True)
            for k, nn in enumerate(vc):
                s.add(t0 + p * b + k * 0.018, ep(hz(nn), d * b, v), 0.15, -0.2 + 0.12 * k, 0.3, 'ep', 0.003)
        # baix
        r = bass_note(cb[0], 36)
        bl = [(0, r, 1.4), (1.5, r, 0.4), (2.5, bass_note(cb[2], 36) + 7, 0.9), (3.5, bass_note(cb[3], 36) + 12, 0.4)]
        if sec in ('intro', 'out'): bl = [(0, r, 3.5)]
        for p, nn, d in bl: s.add(t0 + sw(p) * b, bass_sub(hz(nn), d * b, 0.9), 0.30, 0, 0.0, 'bass')
        # bateria lo-fi
        if sec not in ('intro', 'out'):
            for p in (0, 1.75, 2.5): s.add(t0 + sw(p) * b, kick(0.9, soft=True), 0.6, 0, 0.02, 'drums')
            for p in (1, 3): s.add(t0 + p * b + 0.015, snare(0.9, 180, soft=True), 0.30, 0.05, 0.3, 'drums', 0.003)
            for k in range(8):
                p = k * 0.5
                s.add(t0 + swing(p, 0.62) * b, hat(0.9 if k % 2 == 0 else 0.6, dark=True), 0.45, 0.3, 0.1, 'hats', 0.004)
            if i % 4 == 3: s.add(t0 + 3.75 * b, hat(0.5, dark=True), 0.35, 0.3, 0.1, 'hats')
        else:
            for k in range(4): s.add(t0 + k * b, shaker(0.6), 0.08, 0.3, 0.2, 'hats', 0.004)
    play_mel(s, starts['B'], MB, vibes, 0.24, 0.25, 0.35, 'mel', sw=sw)
    play_mel(s, starts['A2'], MA, vibes, 0.24, 0.25, 0.35, 'mel', sw=sw)
    play_mel(s, starts['A2'] + 4, MA[4:], glock, 0.07, -0.4, 0.4, 'mel', transp=12, sw=sw)
    master(s, 'lobby-lofi', 2.2, 31)

# ---------- SALA D'ESPERA 4: funky (Mi dòric, 110 bpm)
def lobby_funky():
    s = Song(110, 40); b = s.b; q = b / 4
    A = ['Em7', 'Em7', 'A9', 'A9']; B = ['Cmaj7', 'Bm7', 'Am7', 'D9']
    plan = [('intro', c) for c in A] + [('A1', c) for c in A * 2] + [('A2', c) for c in A * 2] + [('B', c) for c in B * 2] + \
           [('A3', c) for c in A * 2] + [('brk', c) for c in A]
    RIFF = mel_bars('E5/0.75 G5/0.25 r/0.5 A5/0.5 B5/0.5 A5/0.5 G5/0.5 E5/0.5 | D5/0.5 E5/1 r/1.5 B4/0.5 D5/0.5 |'
                    'E5/0.5 F#5/0.5 G5/0.5 A5/0.5 C#6/0.5 B5/0.5 A5/1 | G5/0.5 F#5/0.5 E5/1 r/2')
    BL = mel_bars('G5/2 B5/2 | A5/2 F#5/2 | E5/2 G5/2 | F#5/1 E5/1 D5/2')
    starts = {}
    for i, (sec, ch) in enumerate(plan):
        starts.setdefault(sec, i); t0 = s.bar(i)
        r = bass_note(ch, 28)
        # baix
        for st, iv, ln in ((0, 0, 3), (3, 12, 1), (6, 0, 2), (8, 7, 2), (10, 0, 1), (11, 12, 1), (13, 10, 1), (14, 7, 2)):
            s.add(t0 + st * q, bass_finger(hz(r + iv), ln * q * 0.9, 0.9, pop=(iv == 12)), 0.42, 0, 0.02, 'bass', 0.002)
        # bateria
        if sec != 'intro' or i >= 2:
            for st in (0, 6, 10): s.add(t0 + st * q, kick(1.0), 0.6, 0, 0.02, 'drums')
            for st in (4, 12): s.add(t0 + st * q, snare(1.0, 200), 0.36, 0.0, 0.15, 'drums')
            for st in (7, 15): s.add(t0 + st * q, snare(0.3, 200), 0.14, 0.0, 0.1, 'drums', 0.003)
        for st in range(16):
            if sec == 'brk' and st % 2: continue
            if st == 14 and i % 2 == 1: s.add(t0 + st * q, hat(0.8, open_=True), 0.22, 0.3, 0.1, 'hats'); continue
            s.add(t0 + st * q, hat(1.0 if st % 4 == 0 else (0.75 if st % 2 == 0 else 0.45)), 0.36, 0.3, 0.05, 'hats', 0.002)
        # clavinet
        if sec not in ('intro', 'brk'):
            vc = voicing(ch, 64, drop_root=True)
            for st in (2, 3, 6, 9, 10, 14):
                for nn in vc: s.add(t0 + st * q, clav(hz(nn), q * 0.8, 0.9 if st % 4 == 2 else 0.6), 0.08, -0.35, 0.1, 'clav', 0.002)
        # vents i corda a la secció B
        if sec == 'B':
            vc = voicing(ch, 67)
            for nn in vc: s.add(t0 + 14 * q, brass(hz(nn), q * 1.2), 0.07, 0.2, 0.2, 'brass')
            if i % 2 == 0:
                for nn in voicing(ch, 62): s.add(t0, strings([hz(nn)], 8 * b, 2600, 0.3, 0.5), 0.05, -0.2, 0.35, 'str')
        if sec in ('A2', 'A3') and i % 4 == 3:
            for nn in voicing('A9', 67): s.add(t0 + 3.5 * b, brass(hz(nn), q * 1.5), 0.07, 0.2, 0.2, 'brass')
    def lead(f, d):
        a = synth_pluck(f, d, 2600, 0.08); fl = flute(f, d, 0.7, 0.08)
        k = min(len(a), len(fl)); return a[:k] + 0.5 * fl[:k]
    play_mel(s, starts['A2'], RIFF * 2, lead, 0.20, 0.15, 0.22, 'lead')
    play_mel(s, starts['B'], BL * 2, brass, 0.18, -0.1, 0.3, 'lead')
    play_mel(s, starts['A3'], RIFF * 2, lead, 0.20, 0.15, 0.22, 'lead')
    play_mel(s, starts['A3'], RIFF * 2, lead, 0.08, -0.4, 0.22, 'lead', transp=12)
    master(s, 'lobby-funky', 1.4, 41)

# ---------- AMBIENT 1: jazz de detectiu tranquil (Re menor, 88 bpm swing)
def ambient_pistas():
    s = Song(88, 32); b = s.b
    A = ['Dm9', 'Bbmaj7', 'Gm9', 'A7']; B = ['Fmaj7', 'Bbmaj7', 'Em7b5', 'A7b9']
    plan = A * 2 + A * 2 + B + A + B + A
    has_mel = [False] * 8 + [True] * 8 + [True] * 8 + [False] * 4 + [True] * 4
    M1 = mel_bars('A4/1 D5/0.5 E5/0.5 F5/2 | D5/1 F5/0.5 A5/0.5 G5/2 | F5/1 D5/1 Bb4/1 A4/1 | C#5/2 E5/1 r/1')
    M2 = mel_bars('F5/1.5 E5/0.5 D5/1 A4/1 | Bb4/1 D5/1 F5/2 | A5/1 G5/0.5 F5/0.5 E5/1 D5/1 | C#5/1 A4/1 r/2')
    MB = mel_bars('C5/1 E5/1 A5/2 | F5/1 D5/1 r/2 | G5/1 Bb5/1 G5/0.5 E5/0.5 D5/1 | C#5/1 Bb4/1 A4/2')
    sw = lambda p: swing(p, 0.64)
    mel_plan = {8: M1, 12: M2, 16: MB, 20: M1, 28: M2}
    for i, ch in enumerate(plan):
        t0 = s.bar(i)
        nxt = plan[(i + 1) % len(plan)]
        # contrabaix walking
        r = bass_note(ch, 33); _, iv = chord_tones(ch)
        tgt = bass_note(nxt, 33)
        line = [r, r + iv[2] if rng.random() < 0.5 else r + iv[1], r + iv[2] if rng.random() < 0.5 else r + 12, tgt + (1 if rng.random() < 0.5 else -1)]
        if i < 4: line = [r, None, r + iv[2], None]
        for k, nn in enumerate(line):
            if nn is not None: s.add(t0 + k * b, bass_upright(hz(nn), b * (0.95 if i >= 4 else 1.9), 0.9), 0.5, 0.05, 0.1, 'bass', 0.004)
        # Rhodes
        for p, d, v in ((0, 1.3, 0.45), (2.5, 1.2, 0.35)) if i % 2 == 0 else ((0.5, 1.0, 0.35), (3, 0.9, 0.3)):
            for k, nn in enumerate(voicing(ch, 61, drop_root=True)):
                s.add(t0 + sw(p) * b + k * 0.012, ep(hz(nn), d * b, v), 0.13, -0.25 + 0.1 * k, 0.3, 'ep', 0.003)
        # escombretes + ride suau
        for k in range(4):
            s.add(t0 + k * b, brush(0.5, swish=True), 0.12, -0.1, 0.2, 'drums', 0.004)
        for p in (1, 3): s.add(t0 + p * b, brush(0.9), 0.13, 0.1, 0.2, 'drums', 0.003)
        if i >= 8:
            for p in (0, 1, 1.5, 2, 3, 3.5): s.add(t0 + sw(p) * b, ride(0.8 if p % 1 == 0 else 0.5), 0.10, 0.35, 0.2, 'ride', 0.003)
    for bar0, mel in mel_plan.items():
        play_mel(s, bar0, mel, vibes, 0.13, 0.2, 0.35, 'mel', sw=sw)
    master(s, 'ambient-pistas', 2.4, 51)

# ---------- AMBIENT 2: calma (Mi menor / Sol, 70 bpm, sense bateria)
def ambient_calma():
    s = Song(70, 32); b = s.b
    P = ['Em9', 'Cmaj9', 'G', 'D', 'Am7', 'C', 'Em7', 'Dsus4 D']
    plan = P * 4
    M = mel_bars('B4/2 D5/1 F#5/1 | G5/3 E5/1 | D5/2 B4/2 | A4/3 r/1 | C5/1 E5/1 G5/2 | E5/2 D5/1 C5/1 | B4/4 | A4/2 r/2')
    for i, ch in enumerate(plan):
        t0 = s.bar(i); cb = per_beat(ch); cyc = i // 8
        # piano arpegiat
        vc = voicing(cb[0], 62)
        low = bass_note(cb[0], 40)
        pat = [low, vc[0], vc[1 % len(vc)], vc[2 % len(vc)], vc[-1] + (12 if len(vc) < 4 else 0), vc[2 % len(vc)], vc[1 % len(vc)], vc[0]]
        for k, nn in enumerate(pat):
            if cyc == 2 and k % 2: continue
            s.add(t0 + k * b / 2, piano(hz(nn), b * 1.6, 0.38 if k else 0.5), 0.20, -0.15 + 0.04 * k, 0.4, 'piano', 0.006)
        if cb[2] != cb[0]:
            for nn in voicing(cb[2], 62): s.add(t0 + 2 * b, piano(hz(nn), b * 1.8, 0.3), 0.07, 0.1, 0.4, 'piano')
        # corda de fons
        s.add(t0, strings([hz(x) for x in voicing(cb[0], 55)], 4 * b + 0.2, 1500, 1.2, 1.2), 0.10, 0.25, 0.5, 'str')
        s.add(t0, bass_sub(hz(bass_note(cb[0], 28)), 3.6 * b, 0.6, 0.4), 0.30, 0, 0.05, 'bass')
        # guitarra suau al 2n i 4t cicle
        if cyc in (1, 3):
            for k, nn in enumerate([vc[-1] + 12, vc[1 % len(vc)] + 12]):
                s.add(t0 + (1.5 + 2 * k) * b, ks(hz(nn), b * 1.5, 0.35, 2.5), 0.26, 0.45, 0.4, 'guit')
        if cyc == 3:
            for k in range(4): s.add(t0 + k * b + b / 2, shaker(0.5), 0.05, 0.3, 0.2, 'shaker', 0.005)
    play_mel(s, 8, M, flute, 0.24, 0.15, 0.4, 'mel', human=0.006)
    play_mel(s, 24, M, vibes, 0.16, -0.2, 0.45, 'mel', transp=12)
    master(s, 'ambient-calma', 3.0, 61)

# ---------- AMBIENT 3: passeig sigil·lós (Sol menor, 96 bpm, pizzicato)
def ambient_paseo():
    s = Song(96, 32); b = s.b
    P = ['Gm', 'Gm', 'Cm6', 'D7', 'Gm', 'Eb', 'Am7b5', 'D7']
    plan = P * 4
    M = mel_bars('D5/0.5 r/0.5 Bb4/0.5 r/0.5 G4/1 A4/0.5 Bb4/0.5 | C5/1 Bb4/1 A4/1 r/1 | Eb5/0.5 r/0.5 C5/0.5 r/0.5 A4/1 G4/0.5 A4/0.5 |'
                 'F#4/1 A4/1 D5/1 r/1 | D5/0.5 Eb5/0.5 D5/0.5 C5/0.5 Bb4/1 G4/1 | G4/0.5 Bb4/0.5 Eb5/1 D5/1 C5/1 |'
                 'C5/1 Eb5/1 A4/1 G4/0.5 A4/0.5 | F#4/2 D4/1 r/1')
    pz = dict(bright=0.45, t60=0.45, rel=0.05)
    for i, ch in enumerate(plan):
        t0 = s.bar(i); cyc = i // 8
        r = bass_note(ch, 31)
        for p, nn in ((0, r), (2, r + 7)):
            s.add(t0 + p * b, ks(hz(nn), b * 0.8, 0.3, 0.6), 0.30, 0, 0.12, 'bass', 0.003)
            s.add(t0 + p * b, bass_sub(hz(nn), b * 0.5, 0.6, 0.1), 0.12, 0, 0.0, 'bass')
        vc = voicing(ch, 62)
        for p in (1, 3) if cyc != 3 else (1, 1.5, 3, 3.5):
            for k, nn in enumerate(vc): s.add(t0 + p * b + k * 0.006, ks(hz(nn), b * 0.3, **pz), 0.14, -0.35 + 0.15 * k, 0.25, 'pizz', 0.003)
        if cyc >= 1:
            for k in range(8): s.add(t0 + k * b / 2, woodblock(1250 if k % 2 == 0 else 1600, 0.7 if k % 4 == 0 else 0.4), 0.11, 0.45, 0.2, 'wood', 0.003)
        if cyc == 2 and i % 2 == 0:
            s.add(t0, strings([hz(x) for x in voicing(ch, 58)], 8 * b, 1300, 1.0, 1.0), 0.09, 0.2, 0.5, 'str')
        if cyc == 0 and i % 2 == 0:
            s.add(t0, celesta(hz(vc[-1] + 12), 2.0), 0.10, 0.4, 0.4, 'cel')
    play_mel(s, 8, M, clarinet, 0.16, 0.15, 0.3, 'mel')
    play_mel(s, 16, M, clarinet, 0.15, 0.15, 0.3, 'mel')
    play_mel(s, 16, M, celesta, 0.14, -0.3, 0.35, 'mel', transp=12)
    play_mel(s, 24, M, celesta, 0.16, -0.2, 0.35, 'mel', transp=12)
    master(s, 'ambient-paseo', 2.2, 71)

# ---------- INTRIGA 1: ombres (Mi menor, 96 bpm)
def intrigue_sombras():
    s = Song(96, 32); b = s.b
    P = ['Em', 'Em', 'C', 'C', 'Am', 'Am', 'B7', 'B7']
    plan = P * 4
    motif = {'Em': ('B5', 'C6'), 'C': ('G5', 'Ab5'), 'Am': ('E6', 'F6'), 'B7': ('F#5', 'G5')}
    for i, ch in enumerate(plan):
        t0 = s.bar(i); sec = i // 8
        r = bass_note(ch, 28)
        # ostinato de corda
        og = 0.20 if sec in (1, 2) else 0.13
        for k, iv in enumerate([0, 0, 12, 0, 1 if ch == 'Em' else 0, 0, 12, 7]):
            s.add(t0 + k * b / 2, spicc(hz(r + 12 + iv), b * 0.4, 1600), og * (1.2 if k % 4 == 0 else 1), -0.1, 0.2, 'ost', 0.002)
        # rellotge
        for k in range(4): s.add(t0 + k * b, tick(0.9 if k % 2 == 0 else 0.6, 3000 if k % 2 == 0 else 2400), 0.16, 0.4 if k % 2 else -0.4, 0.25, 'tick')
        # dron
        if i % 2 == 0: s.add(t0, drone(hz(r), 8 * b + 0.5, 350) * ar(int((8 * b + 0.5) * SR), 0.4, 0.5), 0.11, 0, 0.3, 'drone')
        if sec in (1, 2) and i % 2 == 0:
            s.add(t0, strings([hz(x) for x in voicing(ch, 64)], 8 * b, 2000, 0.6, 0.8, trem=0.5), 0.12, 0.25, 0.45, 'str')
            s.add(t0, timpani(hz(r + 12), 2.0), 0.11, 0, 0.3, 'timp')
        if sec == 1 and i % 2 == 1:
            for k in range(4): s.add(t0 + 3 * b + k * b / 4, timpani(hz(r + 12), 0.5, 0.5 + 0.12 * k), 0.07, 0, 0.3, 'timp')
        if sec == 2 and i % 4 == 0: s.add(t0, boom(), 0.12, 0, 0.4, 'boom')
        if sec in (2, 3) and i % 2 == 0:
            a, c = motif[ch]
            for p, nn in ((0, a), (0.75, c), (1.5, a), (3, c)):
                s.add(t0 + p * b, piano(hz(m(nn)), b * 1.2, 0.35), 0.075, 0.3, 0.5, 'piano', 0.003)
        if sec == 3 and i % 2 == 0:
            s.add(t0, strings([hz(r + 24), hz(r + 31)], 8 * b, 1400, 1.0, 1.0), 0.08, -0.3, 0.5, 'str')
    master(s, 'intrigue-sombras', 2.8, 81)

# ---------- INTRIGA 2: compte enrere (Do menor, 120 bpm, pulsació de sintetitzador)
def intrigue_reloj():
    s = Song(120, 40); b = s.b; q = b / 4
    A = ['Cm', 'Cm', 'Ab', 'Ab', 'Fm', 'Fm', 'G', 'G']; B = ['Cm', 'Cm', 'Db', 'Db', 'Cm', 'Cm', 'G7', 'G7']
    plan = [(0, c) for c in A] + [(1, c) for c in A] + [(2, c) for c in B] + [(3, c) for c in A] + [(4, c) for c in A]
    LEAD = mel_bars('G5/4 | Eb5/2 D5/2 | Eb5/4 | C5/4 | F5/4 | Ab5/2 G5/2 | G5/4 | F5/2 D5/2')
    cuts = {0: 700, 1: 1300, 2: 2000, 3: 2400, 4: 800}
    for i, (sec, ch) in enumerate(plan):
        t0 = s.bar(i)
        root, iv = chord_tones(ch)
        r3 = 48 + (root - 48) % 12
        tones = [r3 + iv[0], r3 + iv[1], r3 + iv[2], r3 + 12]
        cut = cuts[sec] + (i % 8) * (60 if sec in (1, 3) else 0)
        for st in range(16):
            nn = tones[[0, 1, 2, 3, 2, 1, 0, 2][st % 8]] + (12 if st in (11, 15) and sec in (2, 3) else 0)
            s.add(t0 + st * q, synth_pluck(hz(nn), q * 0.8, cut), 0.30 if st % 4 else 0.38, (-0.3 if st % 2 else 0.3), 0.15, 'arp')
        rb = bass_note(ch, 24 + 12)
        s.add(t0, bass_sub(hz(rb), 4 * b * 0.95, 0.8, 0.1), 0.24 if sec != 4 else 0.17, 0, 0.0, 'bass')
        # cor que batega
        for k in range(4 if sec in (1, 2, 3) else 2):
            s.add(t0 + k * b * (1 if sec in (1, 2, 3) else 2), kick(0.9, soft=True), 0.5, 0, 0.05, 'drums')
            s.add(t0 + k * b * (1 if sec in (1, 2, 3) else 2) + q, kick(0.5, soft=True), 0.3, 0, 0.05, 'drums')
        if sec in (1, 2, 3):
            for st in range(0, 16, 1 if sec == 2 else 2):
                s.add(t0 + st * q, hat(0.8 if st % 4 == 2 else 0.5, dark=True), 0.40, 0.35, 0.1, 'hats', 0.002)
        if sec in (2, 3):
            for k in (1, 3): s.add(t0 + k * b, snare(0.6, 170, soft=True), 0.15, 0, 0.35, 'drums')
        if sec in (0, 4):
            for k in range(4): s.add(t0 + k * b, tick(0.8, 2800), 0.25, 0.3, 0.3, 'tick')
        if sec == 2 and i % 2 == 0:
            for nn in voicing(ch, 60): s.add(t0, spicc(hz(nn), b * 0.6, 2500), 0.16, -0.1, 0.3, 'str')
            s.add(t0, timpani(hz(rb + 12), 1.5), 0.18, 0, 0.3, 'timp')
        if sec == 3 and i % 2 == 0:
            s.add(t0, strings([hz(x) for x in voicing(ch, 60)], 8 * b, 1800, 0.8, 0.8), 0.10, -0.2, 0.4, 'str')
        if sec == 0 and i % 2 == 0:
            s.add(t0, drone(hz(rb + 12), 8 * b + 0.4, 300) * ar(int((8 * b + 0.4) * SR), 0.5, 0.5), 0.10, 0, 0.3, 'drone')
    play_mel(s, 24, LEAD, theremin, 0.09, 0.15, 0.5, 'lead')
    master(s, 'intrigue-reloj', 2.2, 91)

# ---------- INTRIGA 3: misteri andalús (Mi frigi, 100 bpm, trèmolo de guitarra)
def intrigue_andaluz():
    s = Song(100, 32); b = s.b
    A = ['Am', 'Am', 'G', 'G', 'F', 'F', 'E', 'E']; B = ['Dm', 'Dm', 'E', 'E', 'F', 'F', 'E', 'E']
    plan = [(0, c) for c in A] + [(1, c) for c in A] + [(2, c) for c in B] + [(3, c) for c in A]
    MA = mel_bars('E5/4 | F5/2 E5/2 | D5/4 | C5/2 D5/2 | C5/4 | B4/2 A4/2 | G#4/4 | B4/4')
    MB = mel_bars('F5/4 | A5/2 F5/2 | G#5/4 | F5/2 E5/2 | A5/4 | G5/2 F5/2 | E5/4 | E5/4')
    for i, (sec, ch) in enumerate(plan):
        t0 = s.bar(i)
        gv = [m(x) for x in GUIT[ch]]
        # arpegi del polze + acord
        arp = [gv[0], gv[2], gv[3], gv[2], gv[1], gv[2], gv[3], gv[2]] if len(gv) >= 4 else gv * 2
        for k, nn in enumerate(arp):
            s.add(t0 + k * b / 2, ks(hz(nn), b * 0.9, 0.28, 2.0), 0.20 if k % 4 == 0 else 0.13, -0.25, 0.3, 'guit', 0.004)
        # dron greu
        if i % 2 == 0: s.add(t0, strings([hz(bass_note(ch, 28) + 12)], 8 * b, 700, 1.0, 1.0), 0.11, 0, 0.3, 'drone')
        # caixó escàs
        s.add(t0, cajon(0.9, True), 0.3, 0, 0.15, 'cajon')
        if sec >= 1: s.add(t0 + 2.5 * b, cajon(0.6, True), 0.3, 0, 0.15, 'cajon')
        if sec >= 1: s.add(t0 + 3 * b, cajon(0.6, False), 0.18, 0.05, 0.2, 'cajon')
        if sec == 2:
            for k in (1, 3): s.add(t0 + k * b, clap(0.6, bright=False), 0.12, 0.2, 0.35, 'palmas', 0.004)
            if i % 2 == 0: s.add(t0, strings([hz(x) for x in voicing(ch, 60)], 8 * b, 1600, 0.8, 1.0, trem=0.4), 0.10, 0.3, 0.45, 'str')
        if i % 8 == 0 and sec >= 1: s.add(t0, timpani(hz(bass_note(ch, 40)), 2.0), 0.12, 0, 0.35, 'timp')
    # trèmolo: cada nota de la melodia es repeteix en semicorxeres
    def trem(f, d, **kw):
        n = int((d + 0.1) * SR); out = np.zeros(n); step = s.b / 4; k = 0
        while k * step < d:
            x = ks(f, step * 1.3, 0.45, 1.0, 0.04) * (1.0 if k % 4 == 0 else 0.7)
            i = int(k * step * SR); out[i:i + len(x)] += x[:n - i]; k += 1
        return out
    play_mel(s, 8, MA, trem, 0.17, 0.25, 0.3, 'lead', human=0.0)
    play_mel(s, 16, MB, trem, 0.17, 0.25, 0.3, 'lead', human=0.0)
    play_mel(s, 24, MA, trem, 0.15, 0.25, 0.3, 'lead', human=0.0)
    master(s, 'intrigue-andaluz', 2.4, 101)

# ---------- REINOS DE OLIVARIA (estratègia): marxa, campament, batalla, ombra + cuerno i fanfàrria
def war_marcha():  # Re menor, 100 bpm: ostinato de corda, timbales, tema de trompes
    s = Song(100, 32); b = s.b
    P = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A']
    plan = P * 4
    horn = [[(0, 62, 1.5), (1.5, 65, 0.5), (2, 69, 2)], [(0, 67, 1), (1, 65, 1), (2, 64, 2)], [(0, 62, 1.5), (1.5, 65, 0.5), (2, 70, 2)], [(0, 69, 3), (3, 67, 1)],
            [(0, 67, 1.5), (1.5, 70, 0.5), (2, 74, 2)], [(0, 72, 1), (1, 70, 1), (2, 69, 2)], [(0, 67, 1), (1, 65, 1), (2, 64, 1), (3, 62, 1)], [(0, 61, 2), (2, 64, 2)]]
    for i, ch in enumerate(plan):
        t0 = s.bar(i); sec = i // 8; r = bass_note(ch, 26)
        for k in range(8):
            iv = [0, 12, 7, 12, 0, 12, 7, 10][k]
            s.add(t0 + k * b / 2, spicc(hz(r + 24 + iv), b * 0.4, 1700), 0.15 if sec else 0.11, -0.2, 0.2, 'ost', 0.002)
        s.add(t0, timpani(hz(r + 12), 1.4), 0.2, 0, 0.3, 'timp')
        s.add(t0 + 2 * b, timpani(hz(r + 12), 1.0, 0.7), 0.15, 0, 0.3, 'timp')
        if sec >= 1:
            for k in (3, 3.5): s.add(t0 + k * b, snare(0.5, 200, True), 0.09, 0.3, 0.25, 'sn')
        if i % 2 == 0: s.add(t0, strings([hz(x) for x in voicing(ch, 57)], 8 * b, 1800, 0.4, 0.8), 0.10 if sec < 2 else 0.14, 0.2, 0.4, 'str')
        if sec in (1, 3): play_mel(s, i, [horn[i % 8]], brass, 0.15, -0.1, 0.35, 'horn', 0, None, 0.003)
        if sec == 2: play_mel(s, i, [horn[i % 8]], brass, 0.12, 0.25, 0.35, 'horn', 12, None, 0.003)
        if sec == 2 and i % 4 == 0: s.add(t0, boom(), 0.12, 0, 0.4, 'boom')
    master(s, 'war-marcha', 2.6, 91)

def war_campamento():  # La menor dòric, 84 bpm: llaüt pinçat, flauta, tambor de marc, dron
    s = Song(84, 32); b = s.b
    P = ['Am', 'G', 'Am', 'Em', 'F', 'G', 'Am', 'Am']
    mel = [[(0, 76, 1.5), (1.5, 74, 0.5), (2, 72, 1), (3, 74, 1)], [(0, 71, 2), (2, 67, 2)], [(0, 69, 1), (1, 72, 1), (2, 76, 2)], [(0, 74, 3), (3, 71, 1)],
           [(0, 72, 1.5), (1.5, 74, 0.5), (2, 76, 2)], [(0, 74, 1), (1, 71, 1), (2, 67, 2)], [(0, 69, 2), (2, 71, 1), (3, 72, 1)], [(0, 69, 4)]]
    for i in range(32):
        ch = P[i % 8]; t0 = s.bar(i); sec = i // 8; r = bass_note(ch, 33)
        tones = voicing(ch, 60)
        for k in range(8):
            nn = tones[[0, 1, 2, 1, 0, 2, 1, 2][k] % len(tones)]
            s.add(t0 + k * b / 2, ks(hz(nn), b * 0.9, 0.45, 1.2), 0.12, -0.25, 0.25, 'lute', 0.004)
        s.add(t0, ks(hz(r), b * 2, 0.3, 2.0), 0.16, 0, 0.2, 'bass')
        if i % 4 == 0: s.add(t0, drone(hz(45), 16 * b + 0.5, 300) * ar(int((16 * b + 0.5) * SR), 0.6, 0.8), 0.07, 0, 0.3, 'drone')
        for k, v in ((0, 1.0), (1.5, 0.5), (2, 0.8), (3, 0.6)): s.add(t0 + k * b, cajon(v, k in (0, 2)), 0.12, 0.15, 0.2, 'drum')
        if sec in (1, 3): play_mel(s, i, [mel[i % 8]], flute, 0.12, 0.2, 0.4, 'flute', 0, None, 0.005)
        if sec == 2 and i % 2 == 0: s.add(t0, strings([hz(x) for x in voicing(ch, 64)], 8 * b, 1500, 0.8, 1.0), 0.07, 0.3, 0.45, 'str')
    master(s, 'war-campamento', 2.4, 92)

def war_batalla():  # Do menor, 140 bpm: ostinato ràpid, timbales i cops greus, metalls
    s = Song(140, 32); b = s.b
    P = ['Cm', 'Cm', 'Ab', 'Bb', 'Cm', 'Cm', 'Ab', 'G']
    for i in range(32):
        ch = P[i % 8]; t0 = s.bar(i); sec = i // 8; r = bass_note(ch, 24)
        for k in range(16):
            iv = [0, 0, 12, 0, 7, 0, 12, 0, 3, 0, 12, 0, 7, 0, 10, 0][k]
            s.add(t0 + k * b / 4, spicc(hz(r + 24 + iv), b * 0.22, 2000), 0.12 + 0.03 * (k % 4 == 0), -0.15, 0.18, 'ost', 0.002)
        for k in (0, 1.5, 2, 3, 3.5): s.add(t0 + k * b, timpani(hz(r + 12), 0.8, 1.0 if k in (0, 2) else 0.6), 0.17, 0, 0.25, 'timp')
        for k in range(4): s.add(t0 + k * b + b / 2, snare(0.6 if k % 2 else 0.4, 210), 0.07, 0.25, 0.2, 'sn')
        if i % 4 == 0: s.add(t0, boom(), 0.16, 0, 0.35, 'boom')
        if sec >= 1:
            stab = voicing(ch, 60)
            for k in (0, 1.5) if sec != 2 else (0, 0.75, 1.5, 3):
                for nn in stab: s.add(t0 + k * b, brass(hz(nn), b * 0.45, 0.08, 3000), 0.07, 0.1, 0.3, 'brass')
        if sec == 3 and i % 2 == 0:
            play_mel(s, i, [[(0, 72, 1.5), (1.5, 75, 0.5), (2, 79, 2)] if i % 4 == 0 else [(0, 77, 1), (1, 75, 1), (2, 74, 2)]], brass, 0.13, -0.2, 0.35, 'horn', 0, None, 0.002)
        if sec == 2 and i % 2 == 0: s.add(t0, strings([hz(r + 36), hz(r + 43), hz(r + 48)], 8 * b, 2400, 0.3, 0.6, trem=0.6), 0.09, 0.3, 0.35, 'str')
    master(s, 'war-batalla', 2.2, 93)

def war_sombra():  # Si bemoll menor, 70 bpm: dron fosc, cor greu, tambors lents
    s = Song(70, 24); b = s.b
    P = ['Bbm', 'Bbm', 'Gb', 'F']
    for i in range(24):
        ch = P[i % 4]; t0 = s.bar(i); sec = i // 8; r = bass_note(ch, 22)
        if i % 2 == 0: s.add(t0, drone(hz(r), 8 * b + 0.6, 320) * ar(int((8 * b + 0.6) * SR), 0.5, 0.6), 0.13, 0, 0.3, 'drone')
        s.add(t0, strings([hz(x) for x in voicing(ch, 50)], 4 * b, 1100, 1.2, 1.2), 0.11, -0.2, 0.5, 'low')
        if sec >= 1: s.add(t0, strings([hz(r + 36), hz(r + 39 + (1 if ch == 'F' else 0))], 4 * b, 2200, 1.5, 1.4), 0.06, 0.3, 0.6, 'choir')
        s.add(t0, timpani(hz(r + 12), 2.0), 0.16, 0, 0.35, 'timp')
        s.add(t0 + 2.5 * b, timpani(hz(r + 12), 1.0, 0.5), 0.1, 0, 0.35, 'timp')
        if i % 4 == 3: s.add(t0 + 3 * b, boom(0.8), 0.14, 0, 0.45, 'boom')
        if sec == 2 and i % 2 == 0: play_mel(s, i, [[(0, 65, 2), (2, 66, 1), (3, 65, 1)] if i % 4 == 0 else [(0, 61, 3), (3, 60, 1)]], brass, 0.08, 0.1, 0.45, 'horn', 0, None, 0.003)
    master(s, 'war-sombra', 3.2, 94)

def master_shot(song, name, revsecs=2.4, seed=1):  # peça curta (no és bucle): reverb, sonoritat i fosa final
    wet = song.wet; N = song.dry.shape[1]
    x = song.dry.copy()
    x[0] += fftconvolve(wet[0], make_ir(revsecs, seed))[:N]; x[1] += fftconvolve(wet[1], make_ir(revsecs, seed + 100))[:N]
    y = x[:, :song.n + int(revsecs * SR)]
    y *= np.linspace(1, 0, y.shape[1]) ** 0.3
    y *= 10 ** ((TARGET_LUFS + 4 - loudness(y)) / 20)
    y = limiter(y, PEAK_DB)
    pcm = (np.clip(y, -1, 1).T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', BITRATE, f'{OUT}/{name}.mp3'], input=pcm, check=True)
    print(f'{name:22s} {y.shape[1] / SR:5.1f}s (one-shot)')

def war_cuerno():  # crida de corn de guerra
    s = Song(80, 3, tail=4.0); b = s.b
    for at, nn, d in ((0, 50, 1.2), (1.3, 50, 0.4), (1.8, 57, 2.6), (5.0, 50, 3.2)):
        s.add(at * b, brass(hz(nn), d * b, 0.5, 1400), 0.35, -0.1, 0.5, 'horn')
        s.add(at * b, brass(hz(nn - 12), d * b, 0.5, 900), 0.25, 0.1, 0.5, 'horn')
    s.add(0, timpani(hz(38), 2.5), 0.3, 0, 0.4, 'timp'); s.add(5.0 * b, boom(), 0.3, 0, 0.5, 'boom')
    master_shot(s, 'war-cuerno', 3.0, 95)

def war_fanfarria():  # fanfàrria de victòria
    s = Song(112, 4, tail=4.0); b = s.b
    seq = [(0, [60, 64, 67], 0.5), (0.5, [60, 64, 67], 0.5), (1, [60, 64, 67], 0.5), (1.5, [65, 69, 72], 1.5), (3, [67, 71, 74], 0.5), (3.5, [67, 71, 74], 0.5), (4, [72, 76, 79], 3.5)]
    for at, ch, d in seq:
        for nn in ch: s.add(at * b, brass(hz(nn), d * b, 0.3, 3200), 0.16, (nn - 67) / 20, 0.4, 'brass')
        s.add(at * b, timpani(hz(48 if at < 4 else 43), 1.2, 0.8), 0.2, 0, 0.35, 'timp')
    s.add(4 * b, strings([hz(x) for x in (60, 64, 67, 72)], 4 * b, 3000, 0.2, 2.0), 0.16, 0, 0.5, 'str')
    s.add(4 * b, boom(), 0.25, 0, 0.5, 'boom')
    for k in range(8): s.add(4 * b + k * b / 4, snare(0.4 + 0.07 * k, 210), 0.06, 0.2, 0.3, 'sn')
    master_shot(s, 'war-fanfarria', 2.8, 96)

LOOPS = {'lobby-navidad': lobby_navidad, 'lobby-rumba': lobby_rumba, 'lobby-lofi': lobby_lofi, 'lobby-funky': lobby_funky,
         'ambient-pistas': ambient_pistas, 'ambient-calma': ambient_calma, 'ambient-paseo': ambient_paseo,
         'intrigue-sombras': intrigue_sombras, 'intrigue-reloj': intrigue_reloj, 'intrigue-andaluz': intrigue_andaluz,
         'war-marcha': war_marcha, 'war-campamento': war_campamento, 'war-batalla': war_batalla, 'war-sombra': war_sombra, 'war-cuerno': war_cuerno, 'war-fanfarria': war_fanfarria}

# ---------------------------------------------------------------- anàlisi objectiva dels mp3
def check(names):
    for name in names:
        p = f'{OUT}/{name}.mp3'
        if not os.path.exists(p): print(name, 'NO EXISTEIX'); continue
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 's16le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, '<i2').reshape(-1, 2).T / 32768.0
        mono = x.mean(0)
        # RMS per finestres de 3 s
        w = 3 * SR; rms = [20 * np.log10(np.sqrt((mono[k:k + w] ** 2).mean()) + 1e-9) for k in range(0, len(mono) - w, w)]
        # espectre: proporció d'energia > 5 kHz (asprositat)
        F = np.abs(np.fft.rfft(mono[: (len(mono) // 2) * 2])) ** 2; fr = np.fft.rfftfreq((len(mono) // 2) * 2, 1 / SR)
        hi = F[fr > 5000].sum() / F.sum(); mid = F[(fr > 2000) & (fr <= 5000)].sum() / F.sum(); low = F[fr < 150].sum() / F.sum()
        out = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = [l for l in out.splitlines() if l.strip().startswith('I:')][-1].split()[1]
        tp = [l for l in out.splitlines() if l.strip().startswith('Peak:')][-1].split()[1]
        print(f'{name:22s} {len(mono) / SR:6.1f}s {os.path.getsize(p) / 1e6:5.2f}MB  I={I} LUFS  TP={tp} dBFS  '
              f'RMS3s min/max {min(rms):.1f}/{max(rms):.1f}  <150Hz {low * 100:.0f}%  2-5k {mid * 100:.1f}%  >5k {hi * 100:.1f}%')

# ================================================================ codi antic (one-shots i bucles curts originals)
# Es conserva tal qual per poder regenerar victory/sting/fail (i els antics lobby/ambient/intrigue).
def legacy(which):
    rng = np.random.default_rng(7)
    
    def hz(n): return 440.0 * 2 ** ((n - 69) / 12)
    NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
    def m(name):  # 'D4' -> midi
        n, o = name[:-1], int(name[-1]); return 12 * (o + 1) + NOTE[n]
    
    def env(n, a=0.01, d=0.1, s=0.7, r=0.2):
        t = np.arange(n) / SR; dur = n / SR
        e = np.ones(n) * s
        ai = t < a; e[ai] = t[ai] / a
        di = (t >= a) & (t < a + d); e[di] = 1 - (1 - s) * (t[di] - a) / d
        ri = t > dur - r; e[ri] *= np.clip((dur - t[ri]) / r, 0, 1)
        return e
    
    def lowpass(x, cut):
        a = np.exp(-2 * np.pi * cut / SR); y = np.zeros_like(x); acc = 0.0
        # vectorised-ish one pole via lfilter equivalent
        from itertools import accumulate
        y = np.array(list(accumulate(x * (1 - a), lambda p, v: p * a + v)))
        return y
    
    def pluck(f, dur, bright=0.5):
        n = int(dur * SR); t = np.arange(n) / SR
        x = sum((bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (3 + k * 2.5)) for k in range(6))
        return x * np.minimum(1, t / 0.003)
    
    def celesta(f, dur):
        n = int(dur * SR); t = np.arange(n) / SR
        x = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.35 * np.sin(2 * np.pi * f * 4.01 * t) * np.exp(-t * 6) + 0.15 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 9)
        return x * np.minimum(1, t / 0.002)
    
    def pad(freqs, dur, cut=1400):
        n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
        for f in freqs:
            for det in (-0.12, 0.0, 0.13):
                ff = f * 2 ** (det / 12)
                ph = rng.random()
                x += 2 * ((t * ff + ph) % 1) - 1
        x /= len(freqs) * 3
        x = lowpass(x, cut)
        return x * env(n, a=min(0.8, dur / 3), d=0.3, s=0.85, r=min(0.9, dur / 3))
    
    def bass(f, dur):
        n = int(dur * SR); t = np.arange(n) / SR
        x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
        return x * env(n, 0.005, 0.15, 0.6, 0.08)
    
    def brass(f, dur):
        n = int(dur * SR); t = np.arange(n) / SR
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3)
        x = sum(np.sin(2 * np.pi * f * k * np.cumsum(vib) / SR) / k ** 1.2 for k in range(1, 8))
        return lowpass(x, 2500) * env(n, 0.04, 0.1, 0.8, 0.15)
    
    def noise_hit(dur, decay, cut=8000, hp=True):
        n = int(dur * SR); t = np.arange(n) / SR
        x = rng.standard_normal(n)
        if hp: x = x - lowpass(x, 3000)
        else: x = lowpass(x, cut)
        return x * np.exp(-t * decay)
    
    def kick(dur=0.4):
        n = int(dur * SR); t = np.arange(n) / SR
        f = 120 * np.exp(-t * 18) + 42
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    
    def timpani(f, dur=1.5):
        n = int(dur * SR); t = np.arange(n) / SR
        x = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.5) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 4) + 0.3 * noise_hit(dur, 30, hp=False)
        return x
    
    def reverb(x, secs=2.2, mix=0.25):
        n = int(secs * SR); t = np.arange(n) / SR
        ir = rng.standard_normal(n) * np.exp(-t * 6.9 / secs)
        ir = lowpass(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
        L = len(x) + n
        N2 = 1 << int(np.ceil(np.log2(L)))
        y = np.fft.irfft(np.fft.rfft(x, N2) * np.fft.rfft(ir, N2), N2)[:L]
        out = np.zeros(L); out[:len(x)] = x
        return out * (1 - mix) + y * mix * 3
    
    class Track:
        def __init__(self, secs): self.buf = np.zeros(int(secs * SR) + SR * 4)
        def add(self, at, x, g=1.0):
            i = int(at * SR); self.buf[i:i + len(x)] += x[:len(self.buf) - i] * g
    
    def finish(tr, secs, name, loop=True, rev=0.25, revsecs=2.2):
        x = reverb(tr.buf, revsecs, rev)
        n = int(secs * SR)
        if loop:  # embolcalla la cua al principi perquè el bucle sigui continu
            y = x[:n].copy(); tail = x[n:]
            y[:len(tail)] += tail[:n]
            x = y
        else:
            x = x[:n + int(revsecs * SR)]
        x = x / (np.abs(x).max() + 1e-9) * 0.89
        st = np.stack([x, np.roll(x, 90) * 0.97], 1)
        pcm = (st * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', '-b:a', '128k', f'{OUT}/{name}.mp3'], input=pcm, check=True)
        print(name, round(len(x) / SR, 1), 's')
    
    # ---------- 1) Sala d'espera: misteri juganer (La menor, 104 bpm) ----------
    def lobby():
        bpm = 104; b = 60 / bpm; bars = 16; secs = bars * 4 * b; tr = Track(secs)
        prog = [['A2', 'A3', 'C4', 'E4'], ['F2', 'F3', 'A3', 'C4'], ['C3', 'G3', 'C4', 'E4'], ['E2', 'E3', 'G#3', 'B3']]
        mel = ['E5', None, 'C5', 'D5', 'E5', None, 'A4', None, 'F5', 'E5', 'D5', 'C5', 'A4', None, None, None,
               'G5', None, 'E5', 'C5', 'D5', 'E5', 'G5', None, 'B4', 'C5', 'D5', 'B4', 'G#4', None, None, None]
        for bar in range(bars):
            ch = prog[bar % 4]; t0 = bar * 4 * b
            for beat in range(4):  # baix pizzicato
                tr.add(t0 + beat * b, pluck(hz(m(ch[0])) * (1 if beat % 2 == 0 else 1.5), b * 0.9, 0.35), 0.55)
            for k in range(8):  # arpegi
                nn = ch[1:][[0, 1, 2, 1][k % 4]]
                tr.add(t0 + k * b / 2, pluck(hz(m(nn)) * 2, b, 0.55), 0.18)
            tr.add(t0, pad([hz(m(x)) for x in ch[1:]], 4 * b, 900), 0.22)
            for k in range(8):  # cascavells
                tr.add(t0 + k * b / 2 + (b / 4 if k % 2 else 0), noise_hit(0.08, 60), 0.05 if k % 2 else 0.08)
            if bar >= 4:
                half = (bar % 8) // 4
                for k in range(8):
                    nn = mel[(bar % 4 // 2) * 16 + (bar % 2) * 8 + k] if half == 0 else mel[16 + (bar % 2) * 8 + k]
                    if nn: tr.add(t0 + k * b / 2, celesta(hz(m(nn)), 1.2), 0.32)
        finish(tr, secs, 'lobby')
    
    # ---------- 2) Investigació: ambient misteriós (Re menor, 80 bpm) ----------
    def ambient():
        bpm = 80; b = 60 / bpm; bars = 16; secs = bars * 4 * b; tr = Track(secs)
        prog = [['D2', 'D3', 'F3', 'A3'], ['Bb1', 'Bb2', 'D3', 'F3'], ['G1', 'G2', 'Bb2', 'D3'], ['A1', 'A2', 'C#3', 'E3']]
        mel = [['A4', 'D5', 'F5', 'E5'], ['D5', 'F5', 'D5', 'Bb4'], ['G4', 'Bb4', 'D5', 'C5'], ['C#5', 'E5', 'A4', None]]
        for bar in range(bars):
            ch = prog[bar % 4]; t0 = bar * 4 * b
            tr.add(t0, pad([hz(m(x)) for x in ch[1:]], 4 * b + 0.3, 700), 0.35)
            tr.add(t0, bass(hz(m(ch[0])), 4 * b * 0.95), 0.35)
            for k in range(8):
                nn = ch[1:][[0, 1, 2, 1, 0, 2, 1, 2][k]]
                tr.add(t0 + k * b / 2, pluck(hz(m(nn)) * 2, b * 1.2, 0.4), 0.14 + (0.04 if k == 0 else 0))
            if bar % 8 >= 4 or bar >= 8:
                for k, nn in enumerate(mel[bar % 4]):
                    if nn and (bar < 8 or k % 2 == 0 or bar >= 12): tr.add(t0 + k * b + (b / 2 if (bar + k) % 3 == 0 else 0), celesta(hz(m(nn)), 2.0), 0.26)
            if bar % 2 == 0: tr.add(t0, noise_hit(1.5, 3, hp=False, cut=400), 0.05)
        finish(tr, secs, 'ambient', rev=0.35, revsecs=3)
    
    # ---------- 3) Intriga: tensió (Mi menor, 116 bpm) ----------
    def intrigue():
        bpm = 116; b = 60 / bpm; bars = 8; secs = bars * 4 * b; tr = Track(secs)
        roots = ['E2', 'E2', 'F2', 'E2', 'E2', 'E2', 'G2', 'F#2']
        for bar in range(bars):
            t0 = bar * 4 * b; r = m(roots[bar])
            for k in range(16):
                nn = r + [0, 0, 12, 0, 0, 7, 0, 12, 0, 0, 12, 0, 1, 0, 12, 7][k]
                tr.add(t0 + k * b / 4, pluck(hz(nn), b / 3, 0.6), 0.3 if k % 4 == 0 else 0.18)
            tr.add(t0, pad([hz(r + 12), hz(r + 15), hz(r + 19), hz(r + 22 if bar % 2 else r + 18)], 4 * b + 0.2, 1100), 0.28)
            for k in range(4):
                tr.add(t0 + k * b, noise_hit(0.05, 80), 0.12)  # tic-tac
                tr.add(t0 + k * b + b / 2, noise_hit(0.03, 120), 0.06)
            tr.add(t0, timpani(hz(r - 0), 1.5), 0.6)
            if bar % 2 == 1: tr.add(t0 + 3.5 * b, timpani(hz(r), 0.8), 0.35)
            if bar >= 4:
                for k, nn in enumerate([r + 24, r + 27, r + 31, r + 30]): tr.add(t0 + k * b, celesta(hz(nn), 0.8), 0.16)
        finish(tr, secs, 'intrigue', rev=0.22)
    
    # ---------- 4) Victòria (Do major) ----------
    def victory():
        secs = 7.5; tr = Track(secs); b = 0.16
        seq = [('G4', 0, 1), ('C5', 1, 1), ('E5', 2, 1), ('G5', 3, 3), ('E5', 6, 1), ('G5', 7, 5)]
        for nn, at, l in seq:
            tr.add(at * b, brass(hz(m(nn)), l * b + 0.12), 0.35); tr.add(at * b, brass(hz(m(nn)) / 2, l * b + 0.12), 0.18)
        t = 12 * b
        for nn in ['C4', 'E4', 'G4', 'C5', 'E5']: tr.add(t, brass(hz(m(nn)), 3.0), 0.16)
        tr.add(t, timpani(hz(m('C2')), 2), 0.8)
        for k, nn in enumerate(['C6', 'E6', 'G6', 'C7', 'G6', 'E6', 'C7']): tr.add(t + 0.15 * k, celesta(hz(m(nn)), 1.5), 0.25)
        for k in range(12): tr.add(t + k * 0.12, noise_hit(0.1, 40), 0.07)
        tr.add(0, timpani(hz(m('G2')), 0.6), 0.4)
        finish(tr, secs, 'victory', loop=False, rev=0.3)
    
    # ---------- 5) Cop de suspens ----------
    def sting():
        secs = 3.5; tr = Track(secs)
        tr.add(0, timpani(hz(m('D2')), 2.5), 1.0); tr.add(0, kick(0.6), 0.8)
        tr.add(0.05, pad([hz(m(x)) for x in ['D3', 'Eb3', 'A3', 'C#4', 'D4']], 3.0, 2000), 0.6)
        tr.add(0, noise_hit(2.5, 2, hp=False, cut=800), 0.2)
        finish(tr, secs, 'sting', loop=False, rev=0.35, revsecs=2.5)
    
    # ---------- 6) Fracàs ----------
    def fail():
        secs = 3; tr = Track(secs)
        for k, nn in enumerate(['G3', 'F#3', 'F3', 'E3']): tr.add(k * 0.45, brass(hz(m(nn)), 0.5 if k < 3 else 1.6), 0.4)
        tr.add(1.35, timpani(hz(m('E2')), 1.6), 0.6)
        finish(tr, secs, 'fail', loop=False, rev=0.3)
    fns = {'lobby': lobby, 'ambient': ambient, 'intrigue': intrigue, 'victory': victory, 'sting': sting, 'fail': fail}
    for w in which: fns[w]()

if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['check']:
        check(args[1:] or list(LOOPS))
    elif args[:1] == ['oneshots']:
        legacy(['victory', 'sting', 'fail'])
    elif args[:1] == ['legacy']:
        legacy(args[1:] or ['lobby', 'ambient', 'intrigue'])
    else:
        for name in (args or list(LOOPS)): LOOPS[name]()
