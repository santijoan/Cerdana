# Genera la música del joc per síntesi (sense mostres externes)
# Ús: python3 tools/music.py  -> public/audio/music/*.mp3
import numpy as np, subprocess, os

SR = 44100
OUT = os.environ.get('MUSIC_OUT', 'public/audio/music')
os.makedirs(OUT, exist_ok=True)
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

if __name__ == '__main__':
    for f in (lobby, ambient, intrigue, victory, sting, fail): f()
