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
    if abs(g) < .7: return 0
    g = min(g, -20 * np.log10(max(peak, 1e-4)) - 1.2 + 6)  # amb limitador, fins a +6 dB per sobre del pic
    tmp = path + '.tmp.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-af', f'volume={g:.2f}dB,alimiter=limit=0.89:attack=2:release=40', '-ac', '1', '-b:a', '64k', tmp], check=True)
    os.replace(tmp, path); return g

if __name__ == '__main__':
    man = json.load(open(os.path.join(DIR, 'manifest.json')))
    keep = set(v if isinstance(v, str) else v.get('f', '') for v in (man.values() if isinstance(man, dict) else man))
    n = 0
    for p in sorted(glob.glob(os.path.join(DIR, '*.mp3'))):
        if level(p): n += 1
    print('ajustats', n)
