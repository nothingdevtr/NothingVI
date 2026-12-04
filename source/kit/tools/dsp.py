#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · ortak ses işleme çekirdeği (numpy).

voice.py (seslendirme) ve audio.py (müzik + efekt) bu modülü paylaşır.
Her şey deterministiktir; dışarıdan örnek ses dosyası kullanılmaz.
"""
import math
import os
import shutil
import subprocess
import sys
import wave

import numpy as np

SR = 48000


# ---------------------------------------------------------------- konsol
def utf8_stdout():
    """Windows konsolunda Türkçe karakterler çökmesin."""
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


# ---------------------------------------------------------------- temel
def db2lin(d):
    return 10.0 ** (d / 20.0)


def lin2db(x):
    return 20.0 * math.log10(max(float(x), 1e-12))


def mtof(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def tt(n, sr=SR):
    return np.arange(n) / sr


def nz(n, sd):
    return np.random.RandomState(sd).standard_normal(n)


def fftconv(x, h):
    n = len(x) + len(h) - 1
    m = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:n]


def lp1(x, fc, sr=SR):
    """Tek kutuplu alçak geçiren (üstel çekirdekle FFT evrişimi)."""
    x = np.asarray(x, dtype=np.float64)
    if len(x) == 0:
        return x
    a = math.exp(-2.0 * math.pi * fc / sr)
    L = int(min(len(x), 8.0 / max(1.0 - a, 1e-9))) + 1
    h = (1.0 - a) * a ** np.arange(L)
    return fftconv(x, h)[:len(x)]


def hpf(x, fc, sr=SR):
    return np.asarray(x, dtype=np.float64) - lp1(x, fc, sr)


def bpf(x, lo, hi, sr=SR):
    return lp1(hpf(x, lo, sr), hi, sr)


def svf(x, fc, q=0.5, mode="bp", sr=SR):
    """Zamanla değişen state-variable filtre (kısa efektler için)."""
    f = (2.0 * np.sin(np.pi * np.minimum(fc, sr * 0.2) / sr)).tolist()
    xs = np.asarray(x, dtype=np.float64).tolist()
    out = [0.0] * len(xs)
    low = band = 0.0
    for i, xi in enumerate(xs):
        low += f[i] * band
        high = xi - low - q * band
        band += f[i] * high
        out[i] = band if mode == "bp" else low
    return np.array(out)


try:
    from scipy.signal import lfilter as _lfilter
except Exception:
    _lfilter = None


def _biquad_loop(x, b, a, n=None):
    """Doğrudan form II transpoze (saf python döngüsü)."""
    x = np.asarray(x, dtype=np.float64)
    n = len(x) if n is None else n
    y = np.empty(n)
    z1 = z2 = 0.0
    b0, b1, b2 = b
    a1, a2 = a[1], a[2]
    for i in range(n):
        v = x[i]
        o = b0 * v + z1
        z1 = b1 * v - a1 * o + z2
        z2 = b2 * v - a2 * o
        y[i] = o
    return y


def biquad(x, b, a):
    """Biquad filtre. scipy varsa lfilter, yoksa kesilmiş dürtü yanıtıyla FFT evrişimi.
    (Saf python döngüsü uzun kayıtlarda çok yavaş kalırdı.)"""
    x = np.asarray(x, dtype=np.float64)
    if len(x) == 0:
        return x
    if _lfilter is not None:
        return _lfilter(np.asarray(b, float), np.asarray(a, float), x)
    L = 8192
    if len(x) <= L:
        return _biquad_loop(x, b, a)
    imp = np.zeros(L)
    imp[0] = 1.0
    h = _biquad_loop(imp, b, a)                  # dürtü yanıtı (kararlı EQ'da hızla söner)
    cut = np.where(np.abs(h) > 1e-7)[0]
    if len(cut):
        h = h[:min(L, cut[-1] + 1)]
    return fftconv(x, h)[:len(x)]


def peaking(x, f0, gain_db, q=1.0, sr=SR):
    """Çan EQ (peaking). FFT ile: küçük dosyalarda hızlı ve kararlı."""
    A = 10 ** (gain_db / 40.0)
    w0 = 2 * math.pi * f0 / sr
    al = math.sin(w0) / (2 * q)
    b = [1 + al * A, -2 * math.cos(w0), 1 - al * A]
    a = [1 + al / A, -2 * math.cos(w0), 1 - al / A]
    b = [v / a[0] for v in b]
    a = [1.0, a[1] / a[0], a[2] / a[0]]
    return biquad(x, b, a)


def shelf(x, f0, gain_db, kind="high", q=0.707, sr=SR):
    A = 10 ** (gain_db / 40.0)
    w0 = 2 * math.pi * f0 / sr
    al = math.sin(w0) / (2 * q)
    c = math.cos(w0)
    sq = 2 * math.sqrt(A) * al
    if kind == "high":
        b = [A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq)]
        a = [(A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq]
    else:
        b = [A * ((A + 1) - (A - 1) * c + sq), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sq)]
        a = [(A + 1) + (A - 1) * c + sq, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sq]
    b = [v / a[0] for v in b]
    a = [1.0, a[1] / a[0], a[2] / a[0]]
    return biquad(x, b, a)


def edges(x, att=0.002, rel=0.01, sr=SR):
    x = np.array(x, dtype=np.float64)
    a = min(int(att * sr), len(x) // 2)
    r = min(int(rel * sr), len(x) // 2)
    if a > 0:
        x[:a] *= np.linspace(0, 1, a)
    if r > 0:
        x[-r:] *= np.linspace(1, 0, r)
    return x


def peak_norm(x, p=1.0):
    m = np.abs(x).max()
    return x * (p / m) if m > 1e-12 else x


def put(buf, sig, idx, g=1.0):
    """sig'i buf içine idx örneğinden itibaren ekler (taşmaları kırpar)."""
    if idx >= len(buf) or idx + len(sig) <= 0:
        return
    a = max(0, -idx)
    b = min(len(sig), len(buf) - idx)
    buf[idx + a: idx + b] += sig[a:b] * g


def rms_gated(x, abs_db=-50.0, frame=960, rel_db=None):
    """Sessizlikleri saymayan RMS (konuşma seviyesi ölçümü için)."""
    x = np.atleast_2d(np.asarray(x, dtype=np.float64))
    p = (x ** 2).mean(axis=0)
    nf = len(p) // frame
    if nf == 0:
        return float(math.sqrt(p.mean())) if len(p) else 0.0
    fp = p[:nf * frame].reshape(nf, frame).mean(axis=1)
    thr = 10.0 ** (abs_db / 10.0)
    if rel_db is not None:
        thr = max(thr, fp.max() * 10.0 ** (rel_db / 10.0))
    k = fp[fp >= thr]
    if len(k) == 0:
        return float(math.sqrt(fp.mean()))
    return float(math.sqrt(k.mean()))


def saw(f, n, ph0=0.0, sr=SR):
    return 2.0 * ((ph0 + f * np.arange(n) / sr) % 1.0) - 1.0


def envelope(x, atk=0.005, rel=0.08, sr=SR):
    """Zarf takipçisi (tek kutuplu attack/release)."""
    x = np.abs(np.asarray(x, dtype=np.float64))
    aa = math.exp(-1.0 / max(atk * sr, 1.0))
    ar = math.exp(-1.0 / max(rel * sr, 1.0))
    out = np.empty_like(x)
    e = 0.0
    for i in range(len(x)):
        c = aa if x[i] > e else ar
        e = c * e + (1 - c) * x[i]
        out[i] = e
    return out


def envelope_fast(x, atk=0.005, rel=0.08, sr=SR, hop=64):
    """Zarf takipçisi — blok tabanlı (uzun kayıtlarda ~100x hızlı)."""
    x = np.abs(np.asarray(x, dtype=np.float64))
    n = len(x) // hop
    if n < 2:
        return envelope(x, atk, rel, sr)
    blocks = x[:n * hop].reshape(n, hop).max(axis=1)
    aa = math.exp(-hop / max(atk * sr, 1.0))
    ar = math.exp(-hop / max(rel * sr, 1.0))
    e = 0.0
    out = np.empty(n)
    for i in range(n):
        c = aa if blocks[i] > e else ar
        e = c * e + (1 - c) * blocks[i]
        out[i] = e
    full = np.interp(np.arange(len(x)), np.arange(n) * hop + hop / 2, out)
    return full


# ---------------------------------------------------------------- reverb
def comb(x, D, g):
    y = x.copy()
    for s in range(D, len(x), D):
        e = min(s + D, len(x))
        y[s:e] += g * y[s - D:e - D]
    return y


def allpass(x, D, g):
    y = np.zeros_like(x)
    for s in range(0, len(x), D):
        e = min(s + D, len(x))
        if s == 0:
            y[0:e] = -g * x[0:e]
        else:
            y[s:e] = -g * x[s:e] + x[s - D:e - D] + g * y[s - D:e - D]
    return y


_COMB_D = (1215, 1293, 1390, 1476, 1548, 1623)


def reverb(L, R, wet=0.2, rt=1.4):
    """Schroeder reverb: 6 comb + 2 allpass, stereo. wet = yaş/kuru RMS oranı."""
    outs = []
    for ch, x in enumerate((L, R)):
        x = np.asarray(x, dtype=np.float64)
        sp = 23 * ch
        pre = int(0.02 * SR)
        xin = np.concatenate([np.zeros(pre), x])[:len(x)]
        acc = np.zeros(len(x))
        for D in _COMB_D:
            g = 10.0 ** (-3.0 * (D + sp) / SR / rt)
            acc += comb(xin, D + sp, g)
        acc /= len(_COMB_D)
        acc = allpass(acc, 556 + sp, 0.5)
        acc = allpass(acc, 441 + sp, 0.5)
        acc = lp1(acc, 3200)
        outs.append(acc)
    ref = math.sqrt((np.asarray(L, dtype=np.float64) ** 2).mean() + (np.asarray(R, dtype=np.float64) ** 2).mean()) + 1e-12
    wr = math.sqrt((outs[0] ** 2).mean() + (outs[1] ** 2).mean()) + 1e-12
    k = wet * ref / wr
    return np.asarray(L) + outs[0] * k, np.asarray(R) + outs[1] * k


def early_room(x, size=0.32, wet=0.14, seed=3):
    """Kısa erken yansımalar: 'odada kaydedilmiş' hissi. Kuyruk yok, netlik bozulmaz."""
    x = np.asarray(x, dtype=np.float64)
    r = np.random.RandomState(seed)
    taps = []
    for i in range(9):
        d = (0.007 + 0.045 * size * (i / 8.0) ** 0.8) * (1 + 0.25 * r.rand())
        g = (0.72 ** (i + 1)) * (1 + 0.3 * (r.rand() - 0.5))
        taps.append((int(d * SR), g))
    acc = np.zeros(len(x) + int(0.08 * SR))
    for d, g in taps:
        put(acc, x, d, g)
    acc = lp1(acc[:len(x)], 5200)
    a = rms_gated(acc) + 1e-12
    b = rms_gated(x) + 1e-12
    return x + acc * (wet * b / a)


# ---------------------------------------------------------------- dinamik
def compress(x, thr_db=-18.0, ratio=3.0, atk=0.008, rel=0.13, knee_db=6.0, makeup=True):
    """Yumuşak dizli kompresör; konuşma seviyesini oturtur."""
    x = np.asarray(x, dtype=np.float64)
    env = envelope_fast(x, atk, rel)
    e_db = 20 * np.log10(np.maximum(env, 1e-9))
    over = e_db - thr_db
    gr = np.zeros_like(over)
    half = knee_db / 2.0
    soft = np.abs(over) <= half
    hard = over > half
    gr[soft] = (1 / ratio - 1) * (over[soft] + half) ** 2 / (2 * knee_db)
    gr[hard] = (1 / ratio - 1) * over[hard]
    y = x * (10 ** (gr / 20.0))
    if makeup:
        a = rms_gated(x) + 1e-12
        b = rms_gated(y) + 1e-12
        y *= a / b
    return y


def deess(x, f=6200, thr_db=-30.0, amount_db=7.0, sr=SR):
    """Dinamik tiz bastırma: sadece 's/ş' patladığında tizden kısar."""
    x = np.asarray(x, dtype=np.float64)
    s = hpf(x, f, sr)
    env = envelope_fast(s, 0.002, 0.045)
    e_db = 20 * np.log10(np.maximum(env, 1e-9))
    over = np.maximum(e_db - thr_db, 0.0)
    red = np.minimum(over, amount_db)
    return x - s * (1 - 10 ** (-red / 20.0))


def limiter(x, ceil_db=-1.0, lookahead=0.004, rel=0.05):
    """Tepe sınırlayıcı (ön bakışlı). Bozulma yapmadan tavanı tutar."""
    x = np.asarray(x, dtype=np.float64)
    ceil = db2lin(ceil_db)
    la = int(lookahead * SR)
    pad = np.concatenate([x, np.zeros(la)])
    env = envelope_fast(pad, 0.0005, rel)
    g = np.minimum(1.0, ceil / np.maximum(env, 1e-9))
    g = lp1(g, 1.0 / max(rel, 0.005))
    g = np.minimum(g, 1.0)
    y = pad * g
    y = y[la:la + len(x)] if la else y[:len(x)]
    m = np.abs(y).max()
    if m > ceil:
        y *= ceil / m
    return y


def soft_sat(x, drive=1.25):
    return np.tanh(drive * x) / np.tanh(drive)


# ---------------------------------------------------------------- LUFS
_K_B = None


def _k_weight(x):
    """ITU-R BS.1770 K-ağırlıklama (shelf + high-pass)."""
    y = shelf(x, 1681.97, 3.999, "high", 0.7071)
    return hpf(y, 38.0)


def lufs(x):
    """Entegre LUFS (gated, mono/stereo)."""
    a = np.atleast_2d(np.asarray(x, dtype=np.float64))
    pw = None
    for ch in a:
        k = _k_weight(ch)
        p = k ** 2
        pw = p if pw is None else pw + p
    blk = int(0.4 * SR)
    hop = int(0.1 * SR)
    n = max(0, (len(pw) - blk) // hop + 1)
    if n <= 0:
        return -70.0
    vals = np.array([pw[i * hop:i * hop + blk].mean() for i in range(n)])
    l = -0.691 + 10 * np.log10(np.maximum(vals, 1e-12))
    k1 = l > -70.0
    if not k1.any():
        return -70.0
    absthr = -0.691 + 10 * np.log10(vals[k1].mean())
    k2 = k1 & (l > absthr - 10.0)
    if not k2.any():
        return float(absthr)
    return float(-0.691 + 10 * np.log10(vals[k2].mean()))


def to_lufs(x, target=-16.0):
    cur = lufs(x)
    if cur <= -69:
        return x, 0.0
    g = db2lin(target - cur)
    return x * g, target - cur


# ---------------------------------------------------------------- G/Ç
def find_ffmpeg():
    p = shutil.which("ffmpeg")
    if p:
        return p
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def decode_audio(path, ch=2, sr=SR):
    """Herhangi bir ses dosyasını (mp3/wav/m4a/ogg) float dizisine çözer -> (ch, n).

    DİKKAT: ffmpeg'in '-ac 1' stereo->mono indirgemesi +3 dB kazanç uygular
    (L ve R, 1/sqrt(2) ile toplanır). Bu sessizce seviyeyi bozar. Bu yüzden her
    zaman 2 kanal istenir ve mono'ya numpy ile ortalama alınarak inilir.
    """
    ff = find_ffmpeg()
    if not ff:
        raise SystemExit("HATA: ffmpeg bulunamadı. Kur:  pip install imageio-ffmpeg")
    if not os.path.exists(path):
        raise SystemExit("HATA: ses dosyası yok: " + path)
    cmd = [ff, "-v", "error", "-i", path, "-f", "f32le", "-acodec", "pcm_f32le",
           "-ac", "2", "-ar", str(sr), "-"]
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0 or not r.stdout:
        raise SystemExit("HATA: ffmpeg çözemedi: " + r.stderr.decode("utf-8", "replace")[:300])
    a = np.frombuffer(r.stdout, dtype="<f4")
    a = a[:len(a) // 2 * 2].reshape(-1, 2).T.astype(np.float64)
    if ch == 1:
        a = a.mean(axis=0)[None, :]
    return np.nan_to_num(a)


def decode_bytes(data, ext="mp3", ch=1, sr=SR):
    """Bellekteki ses baytlarını çözer (geçici dosya kullanmadan, boru ile)."""
    ff = find_ffmpeg()
    if not ff:
        raise SystemExit("HATA: ffmpeg bulunamadı. Kur:  pip install imageio-ffmpeg")
    cmd = [ff, "-v", "error", "-f", ext, "-i", "pipe:0", "-f", "f32le", "-acodec", "pcm_f32le",
           "-ac", "2", "-ar", str(sr), "pipe:1"]
    r = subprocess.run(cmd, input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0 or not r.stdout:
        raise RuntimeError("ffmpeg çözemedi: " + r.stderr.decode("utf-8", "replace")[:200])
    a = np.frombuffer(r.stdout, dtype="<f4")
    a = a[:len(a) // 2 * 2].reshape(-1, 2).T.astype(np.float64)   # '-ac 1' +3 dB verir, kullanma
    if ch == 1:
        a = a.mean(axis=0)
    return np.nan_to_num(np.asarray(a, dtype=np.float64))


def write_wav(path, a, sr=SR):
    """float dizi -> 16 bit PCM wav. a: (n,) mono veya (ch, n)."""
    a = np.nan_to_num(np.asarray(a, dtype=np.float64))
    if a.ndim == 1:
        a = np.stack([a, a])
    d = os.path.dirname(os.path.abspath(path))
    if d:
        os.makedirs(d, exist_ok=True)
    pcm = (np.clip(a.T, -1, 1) * 32767.0).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(a.shape[0])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def trim_silence(x, thr_db=-42.0, pad=0.012, sr=SR):
    """Baş/son sessizliği kırpar; (kırpılmış, bas_offset_sn) döner."""
    x = np.asarray(x, dtype=np.float64)
    if len(x) == 0:
        return x, 0.0
    hop = 128
    n = len(x) // hop
    if n < 2:
        return x, 0.0
    e = np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)
    thr = max(db2lin(thr_db) * e.max(), 1e-5)
    on = np.where(e > thr)[0]
    if len(on) == 0:
        return x, 0.0
    a = max(0, int(on[0] * hop - pad * sr))
    b = min(len(x), int((on[-1] + 1) * hop + pad * sr))
    return x[a:b], a / sr


def fade_ends(X, fin=0.0, fout=0.0, start=0, end=None, sr=SR):
    X = np.atleast_2d(X)
    end = X.shape[1] if end is None else end
    if fin > 0:
        n = min(int(fin * sr), end - start)
        if n > 0:
            X[:, start:start + n] *= np.linspace(0, 1, n)
    if fout > 0:
        n = min(int(fout * sr), end - start)
        if n > 0:
            X[:, end - n:end] *= np.linspace(1, 0, n)
    return X
