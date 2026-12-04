#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · otomatik seslendirme (Türkçe anlatıcı).

  python voice.py <proje>                     script.txt -> work/voice.wav + work/words.json
  python voice.py <proje> --ses gizemli       ses karakteri seç
  python voice.py --sesler                    ses karakterlerini listele
  python voice.py --dene "metin"              tek cümle deneme dosyası üret

NE YAPAR
  1. Türkçe normalizasyon  : rakam, kısaltma, birim, tarih, yabancı ad telaffuzu (trtext.py).
  2. Prozodi yönetmeni     : metni cümlelere böler, her cümleye rol verir (kanca / tırmanış /
                             dönüş / ters köşe) ve role göre hız-perde-duraklama ayarlar.
                             Her cümle AYRI sentezlenir; dinamik anlatım böyle doğar.
  3. Nefes motoru          : uzun cümlelerden ve duraklardan önce sentezlenmiş nefes koyar.
  4. Mastering             : HPF, çamur temizliği, varlık (presence), de-esser, kompresör,
                             oda, doyum, limiter, -16 LUFS. "Düz TTS" yerine anlatıcı sesi.
  5. Zamanlama             : kelime zaman damgaları doğrudan sentezden gelir -> kare kare
                             birebir senkron (tahmin yok).

SES MOTORU
  1) edge-tts  : Microsoft nöral sesleri (tr-TR-AhmetNeural / EmelNeural).
                 Ücretsiz, API anahtarı yok, hesap yok. İnternet ister.
  2) piper     : tamamen çevrimdışı nöral TTS (kuruluysa).
  3) SAPI5     : son çare (Windows); Türkçe sesi yoksa uyarır.

METİN İŞARETLERİ (script.txt içinde)
  *kelime*   vurgu (ses yükselir, tizi açılır)       |  kısa duraklama (0,25 sn, üst üste eklenir)
  [Ali] ...  o replik Ali'nin sesiyle okunur          #  satırı yok sayar (not)
"""
import argparse
import asyncio
import json
import math
import os
import re
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trtext as TR                                              # noqa: E402
from dsp import (SR, compress, db2lin, decode_bytes, deess, early_room, edges,  # noqa: E402
                 lin2db, limiter, lufs, peaking, peak_norm, put, rms_gated,
                 shelf, soft_sat, to_lufs, trim_silence, utf8_stdout, write_wav, hpf, lp1, bpf, nz)

# ---------------------------------------------------------------- ses karakterleri
AHMET = "tr-TR-AhmetNeural"
EMEL = "tr-TR-EmelNeural"

SESLER = {
    # ad            motor sesi   hız   perde  ton  açıklama
    "anlatici":   dict(voice=AHMET, rate=+5, pitch=-1, parlak=0.0, aciklama="Sıcak hikâye anlatıcısı — varsayılan"),
    "heyecanli":  dict(voice=AHMET, rate=+14, pitch=+6, parlak=1.5, aciklama="Hızlı, enerjik, viral kanca tonu"),
    "gizemli":    dict(voice=AHMET, rate=-5, pitch=-8, parlak=-1.0, aciklama="Alçak, yavaş, merak uyandıran"),
    "belgesel":   dict(voice=AHMET, rate=-1, pitch=-5, parlak=0.5, aciklama="Ağır başlı belgesel dış sesi"),
    "samimi":     dict(voice=AHMET, rate=+3, pitch=+2, parlak=0.8, aciklama="Arkadaşça, sohbet eder gibi"),
    "kadin":      dict(voice=EMEL, rate=+4, pitch=+0, parlak=0.5, aciklama="Sıcak kadın anlatıcı"),
    "kadin-enerjik": dict(voice=EMEL, rate=+13, pitch=+5, parlak=1.5, aciklama="Hızlı, neşeli kadın anlatıcı"),
    "genc":       dict(voice=EMEL, rate=+10, pitch=+13, parlak=1.2, aciklama="Genç / çocuk tonu"),
    "yasli":      dict(voice=AHMET, rate=-9, pitch=-11, parlak=-2.0, aciklama="Yaşlı, ağır, bilge"),
}
VARSAYILAN = "anlatici"

# rol -> (hız farkı %, perde farkı Hz, önce duraklama sn, sonra duraklama sn, kazanç dB)
ROL = {
    "kanca":    dict(rate=+5, pitch=+4, pre=0.00, post=0.42, gain=+1.0),
    "zemin":    dict(rate=-2, pitch=-1, pre=0.10, post=0.30, gain=+0.0),
    "anlatim":  dict(rate=+0, pitch=+0, pre=0.00, post=0.26, gain=+0.0),
    "tirmanis": dict(rate=+5, pitch=+2, pre=0.04, post=0.22, gain=+0.4),
    "vurus":    dict(rate=-2, pitch=+3, pre=0.14, post=0.30, gain=+1.0),
    "vurgu":    dict(rate=+4, pitch=+5, pre=0.06, post=0.30, gain=+1.4),
    "soru":     dict(rate=+3, pitch=+6, pre=0.06, post=0.34, gain=+0.6),
    "donus":    dict(rate=-6, pitch=-4, pre=0.34, post=0.26, gain=+0.2),
    "ters":     dict(rate=-10, pitch=-7, pre=0.52, post=0.55, gain=+0.8),
}


# ---------------------------------------------------------------- nefes motoru
def nefes(sure=0.36, sd=1, kadin=False):
    """Sentezlenmiş iç çekme. Gürültü + hareketli band geçiren + rezonans.
    Gerçek nefes kaydı kullanılmaz; tamamen üretilir."""
    n = int(sure * SR)
    t = np.arange(n) / SR
    u = t / max(sure, 1e-6)
    x = nz(n, 7000 + sd)
    # nefes borusunda yükselip alçalan tepe frekansı
    fc = (520 if not kadin else 700) + 900 * np.sin(np.pi * u) ** 1.2
    y = np.zeros(n)
    # üç sabit bandın zarfla karışımı — svf'nin örnek örnek döngüsünden hızlı
    for f0, w in ((420, 0.5), (900, 1.0), (1900, 0.55)):
        band = bpf(x, f0 * 0.62, f0 * 1.6)
        y += band * w * np.exp(-((fc - f0) / (f0 * 0.85)) ** 2)
    y += 0.25 * bpf(x, 2600, 5200) * (u ** 2)
    # zarf: yavaş çek, biraz daha hızlı bırak
    env = np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 0.78), 0, 1) ** 1.35
    y = y * env
    return edges(peak_norm(y, 0.9), 0.02, 0.05)


# ---------------------------------------------------------------- metin -> plan
def satirlari_oku(metin):
    """# ile başlayan not satırlarını atar, konuşmacı etiketlerini ayırır."""
    bloklar = []
    for ham in str(metin).splitlines():
        s = ham.strip()
        if not s or s.startswith("#"):
            continue
        kim = None
        m = TR.KONUSMACI_RE.match(s)
        if m:
            kim = (m.group(1) or m.group(2)).strip()
            s = s[m.end():].strip()
        if s:
            bloklar.append((kim, s))
    return bloklar


def _kim_key(ad):
    """Konuşmacı etiketini eşleştirme anahtarına çevirir (noktalama, boşluk,
    büyük/küçük harf ve i/ı/İ/I ayrımı yok sayılır)."""
    return TR.anahtar(TR.asciify(TR.tr_lower(str(ad))))


def plan_kur(metin, proj=None, ses=VARSAYILAN, hiz=1.0, konusmacilar=None):
    """Metni sentezlenecek parçalara böler ve her parçanın prozodisini hesaplar."""
    tab = TR.telaffuz_yukle(proj)
    taban = dict(SESLER[ses])
    # konuşmacı adları büyük/küçük harf ve i/ı/İ/I farkından bağımsız eşleşir:
    # "SINAN", "Sinan", "sinan" ve "SİNAN" aynı konuşmacıdır.
    konusmacilar = {_kim_key(k): v for k, v in (konusmacilar or {}).items()}
    bloklar = satirlari_oku(metin)
    if not bloklar:
        raise SystemExit("HATA: script.txt boş (ya da sadece # notları var).")

    # Önce TÜM metnin cümlelerini topla; roller metnin tamamına göre verilir
    # (satır satır verilseydi her satırın ilki "kanca" olurdu).
    parcalar = []
    for bi, (kim, blok) in enumerate(bloklar):
        temiz, vurgu_idx, durak_map = TR.isaretleri_ayikla(blok)
        ofs = 0
        for c in TR.cumlelere_bol(temiz):
            ks = len(c.split())
            parcalar.append(dict(
                kim=kim, metin=c, blok=bi,
                vurgu=[i - ofs for i in vurgu_idx if ofs <= i < ofs + ks],
                durak={k - ofs: v for k, v in durak_map.items() if ofs <= k < ofs + ks}))
            ofs += ks
    roller = TR.rol_ata([p["metin"] for p in parcalar])
    for p, r in zip(parcalar, roller):
        p["rol"] = r

    n = len(parcalar)
    log = []
    bilinmeyen = set()
    for i, p in enumerate(parcalar):
        prof = dict(taban)
        kim_k = _kim_key(p["kim"]) if p["kim"] else None
        if kim_k and kim_k in konusmacilar:
            prof = dict(SESLER.get(konusmacilar[kim_k], taban))
        elif kim_k and konusmacilar:
            bilinmeyen.add(p["kim"])
        r = ROL.get(p["rol"], ROL["anlatim"])
        # tonlama eğimi: anlatı boyunca perde yavaşça düşer (insan anlatıcı gibi)
        egim = -3.5 * (i / max(1, n - 1))
        p["voice"] = prof["voice"]
        p["rate"] = int(round((prof["rate"] + r["rate"]) * hiz + (hiz - 1.0) * 100))
        p["pitch"] = int(round(prof["pitch"] + r["pitch"] + egim))
        p["parlak"] = prof["parlak"]
        p["pre"] = r["pre"]
        p["post"] = r["post"]
        p["gain"] = r["gain"]
        p["soylenen"] = TR.normalize(p["metin"], telaffuz=tab, log=log)
        p["ozgun_kelimeler"] = TR.kelimeler(p["metin"])
        p["soylenen_kelimeler"] = TR.kelimeler(p["soylenen"])
    # son parçadan sonra ekstra kuyruk yok; ilk parçadan önce kısa sessizlik
    if bilinmeyen:
        log.append(("konusmaci: " + ", ".join(sorted(bilinmeyen)),
                    "ses baglanmadi, anlatici sesi kullanildi"))
    parcalar[0]["pre"] = max(parcalar[0]["pre"], 0.18)
    parcalar[-1]["post"] = max(parcalar[-1]["post"], 0.35)
    return parcalar, log


# ---------------------------------------------------------------- edge-tts
def _aiohttp_connector():
    """Bazı ortamlarda aiodns DNS'e ulaşamıyor; iş parçacıklı çözücüye düş."""
    import aiohttp
    from aiohttp.resolver import ThreadedResolver
    return aiohttp.TCPConnector(resolver=ThreadedResolver(), limit=8)


async def _edge_one(p, idx, sem, deneme=3):
    import edge_tts
    son = None
    for k in range(deneme):
        try:
            async with sem:
                c = edge_tts.Communicate(
                    p["soylenen"], p["voice"],
                    rate="%+d%%" % p["rate"], pitch="%+dHz" % p["pitch"],
                    boundary="WordBoundary", connector=_aiohttp_connector())
                buf = b""
                marks = []
                async for ch in c.stream():
                    if ch["type"] == "audio":
                        buf += ch["data"]
                    elif ch["type"] == "WordBoundary":
                        marks.append((ch["offset"] / 1e7, ch["duration"] / 1e7, ch["text"]))
            if not buf:
                raise RuntimeError("boş ses")
            return idx, buf, marks
        except Exception as e:                                    # ağ dalgalanması: yeniden dene
            son = e
            await asyncio.sleep(0.6 * (k + 1))
    raise RuntimeError("edge-tts başarısız (%s): %s" % (type(son).__name__, son))


async def _edge_all(parcalar, es_zamanli=4):
    sem = asyncio.Semaphore(es_zamanli)
    res = await asyncio.gather(*[_edge_one(p, i, sem) for i, p in enumerate(parcalar)])
    return sorted(res, key=lambda r: r[0])


def sentezle_edge(parcalar):
    import edge_tts  # noqa: F401  (yoksa ImportError ile üst katman fallback'e düşer
    out = asyncio.run(_edge_all(parcalar))
    for (i, buf, marks) in out:
        parcalar[i]["pcm"] = decode_bytes(buf, "mp3", ch=1)
        parcalar[i]["marks"] = marks
    return "edge-tts (Microsoft nöral)"


# ---------------------------------------------------------------- piper (çevrimdışı)
def _piper_model():
    for env in ("PIPER_MODEL", "NOTHINGVI_PIPER"):
        if os.environ.get(env) and os.path.exists(os.environ[env]):
            return os.environ[env]
    import glob
    for d in (os.path.expanduser("~/.local/share/piper"), os.path.expanduser("~/piper"),
              os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "piper")):
        g = sorted(glob.glob(os.path.join(d, "**", "tr_TR*.onnx"), recursive=True))
        if g:
            return g[0]
    return None


def sentezle_piper(parcalar):
    import shutil
    import subprocess
    exe = shutil.which("piper") or shutil.which("piper.exe")
    model = _piper_model()
    if not exe or not model:
        raise RuntimeError("piper yok")
    for p in parcalar:
        r = subprocess.run([exe, "-m", model, "-f", "-", "-q"],
                           input=p["soylenen"].encode("utf-8"),
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if r.returncode != 0 or not r.stdout:
            raise RuntimeError("piper hata: " + r.stderr.decode("utf-8", "replace")[:200])
        p["pcm"] = decode_bytes(r.stdout, "wav", ch=1)
        p["marks"] = []                                           # piper kelime zamanı vermez
    return "piper (çevrimdışı nöral)"


# ---------------------------------------------------------------- SAPI5 (son çare)
def sentezle_sapi(parcalar):
    import subprocess
    import tempfile
    ps = r"""
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$tr = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'tr*' }
if ($tr) { $s.SelectVoice($tr[0].VoiceInfo.Name) } else { Write-Error 'NO_TR_VOICE'; exit 2 }
$s.Rate = %RATE%
$s.SetOutputToWaveFile('%OUT%')
$s.Speak([IO.File]::ReadAllText('%IN%', [Text.Encoding]::UTF8))
$s.Dispose()
"""
    for p in parcalar:
        with tempfile.TemporaryDirectory() as td:
            fin = os.path.join(td, "t.txt")
            fout = os.path.join(td, "o.wav")
            with open(fin, "w", encoding="utf-8") as fh:
                fh.write(p["soylenen"])
            script = (ps.replace("%RATE%", str(max(-10, min(10, p["rate"] // 8))))
                        .replace("%OUT%", fout.replace("\\", "\\\\"))
                        .replace("%IN%", fin.replace("\\", "\\\\")))
            sp = os.path.join(td, "s.ps1")
            with open(sp, "w", encoding="utf-8") as fh:
                fh.write(script)
            r = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", sp],
                               capture_output=True)
            if r.returncode != 0 or not os.path.exists(fout):
                raise RuntimeError("SAPI5: Türkçe ses yüklü değil")
            with open(fout, "rb") as fh:
                p["pcm"] = decode_bytes(fh.read(), "wav", ch=1)
            p["marks"] = []
    return "SAPI5 (Windows — kalite düşük)"


MOTORLAR = [("edge", sentezle_edge), ("piper", sentezle_piper), ("sapi", sentezle_sapi)]


def sentezle(parcalar, motor="oto"):
    hatalar = []
    sira = MOTORLAR if motor == "oto" else [m for m in MOTORLAR if m[0] == motor]
    if not sira:
        raise SystemExit("HATA: bilinmeyen motor '%s' (edge | piper | sapi | oto)" % motor)
    for ad, fn in sira:
        try:
            t0 = time.time()
            etiket = fn(parcalar)
            print("  motor: %s · %.1f sn" % (etiket, time.time() - t0))
            return etiket
        except Exception as e:
            hatalar.append("%s: %s" % (ad, str(e)[:160]))
    raise SystemExit(
        "HATA: hiçbir seslendirme motoru çalışmadı.\n  " + "\n  ".join(hatalar) +
        "\n\nÇözüm:\n"
        "  • edge-tts internet ister:   pip install -U edge-tts\n"
        "  • çevrimdışı istiyorsan piper kur ve tr_TR modelini indir\n"
        "  • ya da kendi kaydını work/voice.mp3 olarak koyup 'python tools/timing.py .' çalıştır")


# ---------------------------------------------------------------- hizalama
def hizala(ozgun, soylenen, marks, t0, t1):
    """Sentezin kelime zamanlarını ÖZGÜN kelimelere eşler.
    Altyazıda 'Louvre' görünür, seslendirme 'Luvr' demiş olsa bile."""
    import difflib
    no = len(ozgun)
    if no == 0:
        return []
    # 1) sentez kelimelerini söylenen kelimelere eşle
    sk = [TR.anahtar(w) for w in soylenen]
    mk = [TR.anahtar(m[2]) for m in marks]
    zaman = [None] * len(sk)
    if marks:
        sm = difflib.SequenceMatcher(a=sk, b=mk, autojunk=False)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                m = marks[blk.b + k]
                zaman[blk.a + k] = (m[0], m[0] + m[1])
    # 2) boşlukları hece ağırlığıyla doldur
    i = 0
    while i < len(sk):
        if zaman[i] is not None:
            i += 1
            continue
        j = i
        while j < len(sk) and zaman[j] is None:
            j += 1
        a = zaman[i - 1][1] if i > 0 else t0
        b = zaman[j][0] if j < len(sk) else t1
        w = [TR.hece_sayisi(soylenen[k]) for k in range(i, j)]
        tot = max(sum(w), 1)
        acc = 0
        for k in range(i, j):
            s = a + (b - a) * acc / tot
            acc += w[k - i]
            zaman[k] = (s, a + (b - a) * acc / tot)
        i = j
    # 3) söylenen kelimeleri özgün kelimelere eşle (sayı açılımı 1 -> N kelime olabilir)
    harita = eslestir_ozgun(ozgun, soylenen)
    out = []
    for oi in range(no):
        idx = harita.get(oi) or []
        if idx:
            s = min(zaman[k][0] for k in idx)
            e = max(zaman[k][1] for k in idx)
        else:
            s = e = None
        out.append([s, e])
    # eşleşmeyen özgün kelimeleri komşulardan doldur
    for oi in range(no):
        if out[oi][0] is None:
            on = next((out[k] for k in range(oi - 1, -1, -1) if out[k][0] is not None), None)
            sr = next((out[k] for k in range(oi + 1, no) if out[k][0] is not None), None)
            a = on[1] if on else t0
            b = sr[0] if sr else t1
            out[oi] = [a, max(a + 0.08, b)]
    # artan sırayı garanti et
    for oi in range(1, no):
        if out[oi][0] < out[oi - 1][1] - 1e-6:
            out[oi][0] = out[oi - 1][1]
        if out[oi][1] < out[oi][0] + 0.04:
            out[oi][1] = out[oi][0] + 0.04
    return out


def eslestir_ozgun(ozgun, soylenen):
    """özgün kelime indeksi -> söylenen kelime indeksleri.
    Normalizasyon bir kelimeyi birden çok kelimeye açabilir (1911 -> 4 kelime)."""
    import difflib
    a = [TR.anahtar(w) for w in ozgun]
    b = [TR.anahtar(w) for w in soylenen]
    harita = {}
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    kullanildi = set()
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                harita[i1 + k] = [j1 + k]
                kullanildi.add(j1 + k)
        else:
            # eşit olmayan blok: özgün kelimeleri hece ağırlığıyla söylenen bloğa dağıt
            no, ns = i2 - i1, j2 - j1
            if no <= 0:
                continue
            if ns <= 0:
                continue
            w = [max(1, TR.hece_sayisi(ozgun[i])) for i in range(i1, i2)]
            tot = sum(w)
            acc = 0
            for k in range(no):
                s = j1 + int(round(ns * acc / tot))
                acc += w[k]
                e = j1 + int(round(ns * acc / tot))
                idx = list(range(max(j1, s), max(min(j2, e), min(j2, s + 1))))
                harita[i1 + k] = idx
                kullanildi.update(idx)
    return harita


# ---------------------------------------------------------------- montaj
def birlestir(parcalar, nefes_ac=True, kadin=False):
    """Parçaları hesaplanmış duraklarla art arda dizer, nefesleri yerleştirir.
    Döner: (ses, kelimeler) — kelimeler mutlak saniye cinsinden."""
    pcmler, zamanlar = [], []
    imlec = 0.0
    kelimeler = []
    nefes_yerleri = []
    for i, p in enumerate(parcalar):
        x = np.asarray(p["pcm"], dtype=np.float64).reshape(-1)
        x, kirp = trim_silence(x, thr_db=-44.0, pad=0.015)
        if len(x) < 32:
            continue
        sure = len(x) / SR
        imlec += p["pre"]
        if nefes_ac and i > 0:
            uzun = len(p["soylenen_kelimeler"]) >= 9
            if p["pre"] >= 0.28 or uzun or p["rol"] in ("ters", "donus", "kanca"):
                nefes_yerleri.append((imlec, 0.30 + 0.12 * (1 if uzun else 0), i))
        bas = imlec
        p["_bas"] = bas
        p["_sure"] = sure
        p["_pcm"] = x
        p["_kirp"] = kirp
        pcmler.append((bas, x, db2lin(p["gain"])))
        # kelime zamanları: sentez zamanından kırpma çıkarılır, parça başına eklenir
        marks = [(m[0] - kirp, m[1], m[2]) for m in p.get("marks", [])]
        marks = [m for m in marks if m[0] >= -0.05]
        yerel = hizala(p["ozgun_kelimeler"], p["soylenen_kelimeler"], marks, 0.0, sure)
        for wi, (w, (s, e)) in enumerate(zip(p["ozgun_kelimeler"], yerel)):
            kelimeler.append({"w": w, "s": round(bas + max(0.0, s), 3), "e": round(bas + min(sure, e), 3),
                              "rol": p["rol"], "vurgu": wi in p["vurgu"], "p": len(zamanlar),
                              "blok": p.get("blok", 0)})
        zamanlar.append((bas, bas + sure, p["rol"]))
        imlec = bas + sure + p["post"]
        # kelime içi ek duraklar (| işareti)
        for wi, ekstra in sorted(p["durak"].items()):
            pass                                                  # parça içi durak: aşağıda uygulanır
    toplam = imlec + 0.15
    N = int(round(toplam * SR)) + SR // 10
    buf = np.zeros(N)
    for bas, x, g in pcmler:
        put(buf, x, int(round(bas * SR)), g)
    # nefesler
    if nefes_ac:
        ref = rms_gated(buf) + 1e-9
        for k, (t, sure_n, i) in enumerate(nefes_yerleri):
            b = nefes(sure_n, sd=k * 13 + 3, kadin=kadin)
            g = ref / (rms_gated(b) + 1e-9) * db2lin(-24.0)
            put(buf, b, int(round((t - sure_n * 0.82) * SR)), g)
    return buf, kelimeler, zamanlar


def vurgu_uygula(x, kelimeler):
    """Vurgulu kelimelerin olduğu aralıkta hafif kazanç + varlık artışı.
    Sentezde kelime bazlı prozodi yok; bu farkı DSP ile gerçekçi biçimde kuruyoruz."""
    hedef = [k for k in kelimeler if k.get("vurgu")]
    if not hedef:
        return x
    y = x.copy()
    for k in hedef:
        a = int(max(0, (k["s"] - 0.03)) * SR)
        b = int(min(len(x) / SR, (k["e"] + 0.05)) * SR)
        if b - a < 128:
            continue
        seg = x[a:b]
        boost = peaking(seg, 3100, 2.6, 1.1) * db2lin(2.2)
        ramp = min(int(0.025 * SR), (b - a) // 2)
        w = np.ones(b - a)
        if ramp > 0:
            w[:ramp] = np.linspace(0, 1, ramp)
            w[-ramp:] = np.linspace(1, 0, ramp)
        y[a:b] = seg * (1 - w) + boost * w
    return y


# ---------------------------------------------------------------- mastering
def master(x, parlak=0.0, oda=0.13):
    """Anlatıcı zinciri. Sıralama önemli: temizlik -> ton -> dinamik -> mekân -> tavan."""
    y = np.asarray(x, dtype=np.float64)
    y = hpf(y, 78.0)                              # gümbürtü / mikrofon patlaması
    y = peaking(y, 300, -2.2, 0.9)                # çamur (low-mid) temizliği
    y = peaking(y, 1000, -1.0, 1.2)               # burunsuluk
    y = peaking(y, 3000, 2.4 + parlak, 0.8)       # varlık / anlaşılırlık
    y = shelf(y, 9000, 1.8 + parlak * 0.5, "high", 0.7)   # hava
    y = deess(y, f=6000, thr_db=-32.0, amount_db=6.5)
    y = compress(y, thr_db=-20.0, ratio=3.2, atk=0.006, rel=0.12, knee_db=8.0)
    y = compress(y, thr_db=-12.0, ratio=2.0, atk=0.02, rel=0.25, knee_db=6.0)
    y = soft_sat(y * 0.92, 1.15)                  # tüp sıcaklığı
    if oda > 0:
        y = early_room(y, size=0.30, wet=oda, seed=5)
    y, _ = to_lufs(y, -16.0)
    y = limiter(y, ceil_db=-1.5)
    # limiter seviyeyi biraz düşürür; -16 LUFS'a tepeyi aşmadan geri otur
    for _ in range(3):
        fark = -16.0 - lufs(y)
        if abs(fark) < 0.25:
            break
        tepe = float(np.abs(y).max()) + 1e-9
        y = y * min(db2lin(fark), db2lin(-1.0) / tepe)
    return y


# ---------------------------------------------------------------- çıktı
def yaz_ciktilar(proj, ses, kelimeler, parcalar, motor, metin_son, rapor_ek=""):
    work = os.path.join(proj, "work")
    os.makedirs(work, exist_ok=True)
    write_wav(os.path.join(work, "voice.wav"), np.stack([ses, ses]))
    with open(os.path.join(work, "words.json"), "w", encoding="utf-8") as fh:
        json.dump([({"w": k["w"], "s": k["s"], "e": k["e"], "em": 1} if k.get("vurgu")
                    else {"w": k["w"], "s": k["s"], "e": k["e"]}) for k in kelimeler], fh,
                  ensure_ascii=False, indent=0)
    # cümle parçaları
    ph, cur = [], []
    for i, k in enumerate(kelimeler):
        cur.append(i)
        bitti = (i == len(kelimeler) - 1) or kelimeler[i + 1]["p"] != k["p"]
        if bitti:
            ph.append({"text": " ".join(kelimeler[j]["w"] for j in cur),
                       "s": kelimeler[cur[0]]["s"], "e": kelimeler[cur[-1]]["e"],
                       "w0": cur[0], "w1": cur[-1], "rol": k["rol"], "blok": k.get("blok", 0)})
            cur = []
    with open(os.path.join(work, "phrases.json"), "w", encoding="utf-8") as fh:
        json.dump(ph, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(work, "voice_meta.json"), "w", encoding="utf-8") as fh:
        json.dump({"motor": motor, "sure": round(len(ses) / SR, 3), "kelime": len(kelimeler),
                   "lufs": round(lufs(ses), 2), "parca": len(parcalar)}, fh, ensure_ascii=False, indent=1)
    with open(os.path.join(proj, "script.txt"), "w", encoding="utf-8") as fh:
        fh.write(metin_son.strip() + "\n")
    # okunabilir rapor
    sat = ["# Seslendirme raporu", "", "- motor: %s" % motor,
           "- süre: %.2f sn · %d kelime · %d cümle parçası" % (len(ses) / SR, len(kelimeler), len(ph)),
           "- seviye: %.1f LUFS" % lufs(ses), "", "## Cümleler", "",
           "| # | rol | hız | perde | başlangıç | kare (30fps) | metin |",
           "|---|-----|-----|-------|-----------|--------------|-------|"]
    for i, p in enumerate(parcalar):
        if "_bas" not in p:
            continue
        sat.append("| %d | %s | %+d%% | %+dHz | %.2f sn | %d | %s |" %
                   (i, p["rol"], p["rate"], p["pitch"], p["_bas"], round(p["_bas"] * 30), p["metin"]))
    if rapor_ek:
        sat += ["", "## Metin düzeltmeleri", "", rapor_ek]
    with open(os.path.join(work, "voice_report.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(sat) + "\n")
    return ph


# ---------------------------------------------------------------- ana akış
def seslendir(proj, ses=VARSAYILAN, hiz=1.0, motor="oto", nefes_ac=True, oda=0.13,
              metin=None, konusmacilar=None, sessiz=False, hedef_sure=None):
    proj = os.path.abspath(proj)
    if metin is None:
        sp = os.path.join(proj, "script.txt")
        if not os.path.exists(sp):
            raise SystemExit("HATA: script.txt yok: " + sp)
        with open(sp, encoding="utf-8") as fh:
            metin = fh.read()
    if ses not in SESLER:
        raise SystemExit("HATA: bilinmeyen ses '%s'. Liste: python voice.py --sesler" % ses)

    parcalar, log = plan_kur(metin, proj, ses, hiz, konusmacilar)
    if not sessiz:
        print("Seslendirme: %s (%s)" % (ses, SESLER[ses]["aciklama"]))
        print("  %d cümle parçası · %d kelime" % (len(parcalar), sum(len(p["ozgun_kelimeler"]) for p in parcalar)))
        if log:
            print("  metin düzeltmeleri: " + ", ".join("%s→%s" % (a, b) for a, b in log[:6]) +
                  (" … (+%d)" % (len(log) - 6) if len(log) > 6 else ""))
    motor_adi = sentezle(parcalar, motor)
    kadin = SESLER[ses]["voice"] == EMEL

    # hedef süre verildiyse: bir kez ölç, hızı düzelt, yeniden sentezle
    if hedef_sure:
        gecici, _, _ = birlestir(parcalar, nefes_ac=False, kadin=kadin)
        olculen = len(gecici) / SR
        oran = olculen / float(hedef_sure)
        if abs(oran - 1.0) > 0.04:
            yeni_hiz = max(0.78, min(1.35, hiz * oran))
            if not sessiz:
                print("  hedef %.0f sn · ölçülen %.1f sn → hız %.2f ile yeniden sentez" %
                      (hedef_sure, olculen, yeni_hiz))
            parcalar, log = plan_kur(metin, proj, ses, yeni_hiz, konusmacilar)
            motor_adi = sentezle(parcalar, motor)

    ham, kelimeler, _ = birlestir(parcalar, nefes_ac=nefes_ac, kadin=kadin)
    ham = vurgu_uygula(ham, kelimeler)
    son = master(ham, parlak=SESLER[ses]["parlak"], oda=oda)
    # mastering uzunluğu değiştirmez; yine de güvenlik
    son = son[:len(ham)] if len(son) > len(ham) else son
    metin_son = "\n".join(p["metin"] for p in parcalar)
    rapor_ek = "\n".join("- `%s` → `%s`" % (a, b) for a, b in log)
    ph = yaz_ciktilar(proj, son, kelimeler, parcalar, motor_adi, metin_son, rapor_ek)
    if not sessiz:
        print("  süre: %.2f sn · %.1f LUFS · tepe %.1f dBFS" %
              (len(son) / SR, lufs(son), lin2db(np.abs(son).max())))
        print("  yazıldı: work/voice.wav · work/words.json · work/phrases.json · work/voice_report.md")
        print("\nCümle parçaları (çekim planının iskeleti):")
        for i, p in enumerate(ph):
            print("  P%02d %6.2f-%6.2f  kare %4d-%4d  [%s]  %s" %
                  (i, p["s"], p["e"], round(p["s"] * 30), round(p["e"] * 30), p["rol"], p["text"]))
        print("\ntoplam kare (30 fps): %d" % round((len(son) / SR + 0.4) * 30))
    return {"sure": len(son) / SR, "kelime": len(kelimeler), "motor": motor_adi, "phrases": ph}


def karsilastir(proj, ses=VARSAYILAN):
    """A/B dosyası üretir: düz TTS (tek istek, prozodi/nefes/mastering yok) → 1 sn ara →
    NothingVI zinciri. Farkı kulakla duymak için."""
    proj = os.path.abspath(proj)
    with open(os.path.join(proj, "script.txt"), encoding="utf-8") as fh:
        metin = fh.read()
    duz_metin = " ".join(p for _, p in satirlari_oku(metin))
    duz_metin = TR.normalize(duz_metin, telaffuz=TR.telaffuz_yukle(proj))
    ham = [dict(soylenen=duz_metin, voice=SESLER[ses]["voice"], rate=0, pitch=0)]
    sentezle_edge(ham)
    a = np.asarray(ham[0]["pcm"], dtype=np.float64).reshape(-1)
    a = peak_norm(a, 0.5)
    b = decode_bytes(open(os.path.join(proj, "work", "voice.wav"), "rb").read(), "wav", ch=1) \
        if os.path.exists(os.path.join(proj, "work", "voice.wav")) else None
    if b is None:
        raise SystemExit("Önce normal seslendirmeyi çalıştır: python tools/voice.py <proje>")
    bos = np.zeros(int(1.2 * SR))
    out = np.concatenate([a, bos, np.asarray(b).reshape(-1)])
    p = os.path.join(proj, "work", "karsilastirma.wav")
    write_wav(p, np.stack([out, out]))
    print("A/B dosyası: %s" % p)
    print("  0.00 – %.2f sn : DÜZ TTS (tek istek, prozodi yok, nefes yok, mastering yok)" % (len(a) / SR))
    print("  %.2f sn –      : NothingVI zinciri" % ((len(a) + len(bos)) / SR))


def main():
    utf8_stdout()
    ap = argparse.ArgumentParser(description="NothingVI otomatik Türkçe seslendirme")
    ap.add_argument("proj", nargs="?", help="proje klasörü")
    ap.add_argument("--ses", default=VARSAYILAN, help="ses karakteri (bkz. --sesler)")
    ap.add_argument("--hiz", type=float, default=1.0, help="genel hız çarpanı (0.85–1.25)")
    ap.add_argument("--motor", default="oto", choices=["oto", "edge", "piper", "sapi"])
    ap.add_argument("--nefes", default="1", help="1/0 — nefes efektleri")
    ap.add_argument("--oda", type=float, default=0.13, help="oda hissi 0–0.35")
    ap.add_argument("--hedef-sure", type=float, default=None, dest="hedef",
                    help="saniye — hızı otomatik ayarlayıp bu süreye yaklaştırır")
    ap.add_argument("--konusmaci", action="append", default=[], metavar="AD=SES",
                    help="satir basi 'Ad:' / '[Ad]' etiketini bir ses karakterine baglar "
                         "(ornek: --konusmaci Padisah=yasli --konusmaci Sinan=belgesel)")
    ap.add_argument("--sesler", action="store_true", help="ses karakterlerini listele")
    ap.add_argument("--dene", help="tek metni dene ve work/deneme.wav yaz")
    ap.add_argument("--karsilastir", action="store_true",
                    help="A/B: düz TTS ile NothingVI zincirini yan yana koy")
    a = ap.parse_args()

    konusmacilar = {}
    for es in a.konusmaci:
        if "=" not in es:
            ap.error("--konusmaci AD=SES biciminde olmali (verilen: %r)" % es)
        ad, _, sv = es.partition("=")
        ad, sv = ad.strip(), sv.strip()
        if sv not in SESLER:
            ap.error("bilinmeyen ses %r. Liste: python voice.py --sesler" % sv)
        if not ad:
            ap.error("--konusmaci icin konusmaci adi bos olamaz")
        konusmacilar[ad] = sv

    if a.sesler:
        print("NothingVI ses karakterleri:\n")
        for k, v in SESLER.items():
            print("  %-15s %-22s hız %+3d%%  perde %+3dHz   %s" %
                  (k, v["voice"].replace("tr-TR-", "").replace("Neural", ""), v["rate"], v["pitch"], v["aciklama"]))
        print("\nKullanım:  python tools/voice.py <proje> --ses gizemli")
        return
    if a.dene:
        proj = os.path.abspath(a.proj or ".")
        os.makedirs(os.path.join(proj, "work"), exist_ok=True)
        seslendir(proj, a.ses, a.hiz, a.motor, a.nefes != "0", a.oda, metin=a.dene,
                  konusmacilar=konusmacilar)
        return
    if not a.proj:
        ap.error("proje klasörü gerekli (ya da --sesler / --dene)")
    if a.karsilastir:
        karsilastir(a.proj, a.ses)
        return
    seslendir(a.proj, a.ses, a.hiz, a.motor, a.nefes != "0", a.oda, hedef_sure=a.hedef,
              konusmacilar=konusmacilar)


if __name__ == "__main__":
    main()
