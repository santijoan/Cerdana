# Inferència mínima de Matxa-TTS v2 (grafemes) en ONNX
import numpy as np, onnxruntime as ort, re, sys, wave, os
_pad = "_"; _punct = ';:,.!?¡¿—…"«»“”()- '
_letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
_ipa = "ɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ"
_acc = "àáèéìíòóùú·üïöñ’#´"
SYM = [_pad] + list(_punct) + list(_letters) + list(_ipa) + list(_acc)
ID = {}
for i, s in enumerate(SYM): ID.setdefault(s, i)
_sess = None
def seq(text):
    t = text.lower().replace("'", "’").replace('ç', 'ç')
    t = re.sub(r'\s+', ' ', t).strip()
    ids = [ID[c] for c in t if c in ID]
    out = [0] * (len(ids) * 2 + 1); out[1::2] = ids
    return out
def synth(text, spk=3, temp=0.667, rate=1.0):
    global _sess
    if _sess is None: _sess = ort.InferenceSession(os.environ.get('MATXA_MODEL', 'matxa_v2.onnx'), providers=['CPUExecutionProvider'])
    x = np.array([seq(text)], dtype=np.int64)
    o = _sess.run(None, {'x': x, 'x_lengths': np.array([x.shape[1]], dtype=np.int64), 'scales': np.array([temp, rate], dtype=np.float32), 'spks': np.array([spk], dtype=np.int64)})
    lens, wav = o[0], o[1]
    return wav[0][: int(lens[0]) * 256] if wav.ndim == 2 else wav.squeeze()
def save(path, a, sr=22050):
    a = np.clip(a, -1, 1); 
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a * 32767).astype('<i2').tobytes())
if __name__ == '__main__':
    import time
    for spk in (2, 3, 11, 12):
        t = time.time(); a = synth("Aquest Nadal, a la casa del poble, ha passat una cosa terrible. Qui ho ha fet? On? I amb què?", spk)
        save(f'test_{spk}.wav', a); print(spk, len(a) / 22050, 's', round(time.time() - t, 1), 's calc', float(np.abs(a).max()))
