import tempfile, shutil
"""Iguala el volum de tots els clips de veu (nivell de la parla, no de la durada).
Ús: python3 tools/voice_level.py  (també el crida voice.py al final)"""
import glob, json, os, subprocess, numpy as np

DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'voice')
TARGET = -16.5  # dBFS RMS de la parla

def speech_db(path):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '22050', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, '<i2').astype(np.float32) / 32768
    w = 441; f = x[: len(x) // w * w].reshape(-1, w)
    r = np.sqrt((f ** 2).mean(1) + 1e-12); db = 20 * np.log10(r)
    sp = r[db > db.max() - 30]
    return 20 * np.log10(np.sqrt((sp ** 2).mean())), float(np.abs(x).max())

def level(path):
    db, peak = speech_db(path)
    g = TARGET - db
    g = min(g, -20 * np.log10(max(peak, 1e-4)) - 1.2 + 6)  # amb limitador, fins a +6 dB per sobre del pic
    tmp = os.path.join(tempfile.gettempdir(), os.path.basename(path) + '.tmp.mp3')  # fora de public/: el servidor local vigila la carpeta
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-af', f'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.15,areverse,volume={g:.2f}dB,alimiter=limit=0.84:attack=2:release=40', '-ac', '1', '-b:a', '64k', tmp], check=True)
    shutil.move(tmp, path); return g

if __name__ == '__main__':
    n = 0
    for p in sorted(glob.glob(os.path.join(DIR, '*.mp3'))):
        if level(p): n += 1
    print('ajustats', n)
