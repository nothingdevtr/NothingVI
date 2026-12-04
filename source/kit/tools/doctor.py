#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · ortam denetimi. Eksikleri ve tam kurulum komutunu söyler.

  python doctor.py            ortamı denetler
  python doctor.py <proje>    ortam + proje dosyalarını denetler
  python doctor.py --ses      ayrıca edge-tts'e canlı bağlanıp deneme yapar
"""
import sys, os, shutil, subprocess, json, importlib

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

OK, NO, UY = "[tamam]", "[EKSİK]", "[uyarı]"
sorun = []


def say(d, ad, bilgi=""):
    print("%s %-22s %s" % (d, ad, bilgi))


def paket(ad, imp=None, zorunlu=True, kur=None):
    try:
        m = importlib.import_module(imp or ad)
        v = getattr(m, "__version__", "")
        say(OK, ad, str(v))
        return m
    except Exception:
        say(NO if zorunlu else UY, ad, "pip install " + (kur or ad))
        if zorunlu:
            sorun.append("pip install " + (kur or ad))
        return None


def main():
    proj = next((a for a in sys.argv[1:] if not a.startswith("--")), None)
    canli = "--ses" in sys.argv

    print("== NothingVI ortam denetimi ==")
    print("python                 %s" % sys.version.split()[0])
    if sys.version_info < (3, 9):
        sorun.append("Python 3.9+ gerekli")
        say(NO, "python sürümü", "3.9+ gerekli")

    paket("numpy")
    paket("scipy", zorunlu=False, kur="scipy")          # yoksa dsp.py FFT'ye düşer
    paket("edge_tts", imp="edge_tts", kur="edge-tts")
    paket("aiohttp")
    paket("playwright")
    paket("PIL", imp="PIL", zorunlu=False, kur="pillow")

    # ffmpeg
    f = shutil.which("ffmpeg")
    if not f:
        try:
            import imageio_ffmpeg
            f = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            f = None
    if f:
        try:
            v = subprocess.run([f, "-version"], capture_output=True, text=True, encoding="utf-8", errors="replace").stdout.split("\n")[0]
        except Exception:
            v = f
        say(OK, "ffmpeg", v[:60])
    else:
        say(NO, "ffmpeg", "PATH'e ekle veya: pip install imageio-ffmpeg")
        sorun.append("pip install imageio-ffmpeg")

    # Chromium
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            try:
                b = p.chromium.launch(args=["--no-sandbox"])
                ver = b.version
                b.close()
                say(OK, "chromium", ver)
            except Exception as e:
                say(NO, "chromium", "python -m playwright install chromium")
                sorun.append("python -m playwright install chromium")
    except Exception:
        pass

    # kit dosyaları
    kit = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    gerek = ["engine/engine.js", "engine/cast.js", "engine/paint.js", "engine/sets.js",
             "engine/captions.js", "engine/tr.js", "engine/index.html",
             "vendor/three.module.min.js", "fonts/Nunito.ttf",
             "tools/voice.py", "tools/audio.py", "tools/render.py", "tools/finish.py", "tools/dsp.py", "tools/trtext.py"]
    eksik = [g for g in gerek if not os.path.exists(os.path.join(kit, g))]
    say(OK if not eksik else NO, "kit dosyaları", "%d/%d" % (len(gerek) - len(eksik), len(gerek)) + ("  eksik: " + ", ".join(eksik) if eksik else ""))
    if eksik:
        sorun.append("kit eksik: " + ", ".join(eksik))

    # canlı TTS denemesi
    if canli:
        print("\n== seslendirme bağlantı denemesi ==")
        try:
            sys.path.insert(0, os.path.join(kit, "tools"))
            import asyncio, edge_tts, aiohttp
            async def dene():
                conn = aiohttp.TCPConnector(resolver=aiohttp.resolver.ThreadedResolver(), ssl=True)
                c = edge_tts.Communicate("Merhaba, bu bir deneme.", "tr-TR-AhmetNeural", connector=conn)
                n = 0
                async for ch in c.stream():
                    if ch["type"] == "audio":
                        n += len(ch["data"])
                return n
            n = asyncio.run(dene())
            say(OK if n > 1000 else NO, "edge-tts (tr-TR)", "%d bayt ses alındı" % n)
        except Exception as e:
            say(NO, "edge-tts (tr-TR)", str(e)[:90])
            sorun.append("edge-tts bağlantısı: internet / güncelleme (pip install -U edge-tts)")

    # proje denetimi
    if proj:
        print("\n== proje: %s ==" % os.path.abspath(proj))
        p = os.path.abspath(proj)
        for n, zor in (("story.js", True), ("script.txt", False), ("sound.json", False)):
            say(OK if os.path.exists(os.path.join(p, n)) else (NO if zor else UY), n)
        w = os.path.join(p, "work")
        for n in ("voice.wav", "words.json", "phrases.json"):
            say(OK if os.path.exists(os.path.join(w, n)) else UY, "work/" + n, "" if os.path.exists(os.path.join(w, n)) else "python tools/voice.py " + proj)
        wj = os.path.join(w, "words.json")
        if os.path.exists(wj):
            try:
                ws = json.load(open(wj, encoding="utf-8"))
                say(OK, "kelime sayısı", "%d · %.2f sn" % (len(ws), ws[-1]["e"] if ws else 0))
            except Exception as e:
                say(NO, "words.json", "okunamadı: %s" % e)
        fr = os.path.join(p, "frames")
        if os.path.isdir(fr):
            k = len([x for x in os.listdir(fr) if x.startswith("f")])
            say(OK if k else UY, "frames/", "%d kare" % k)

    print("")
    if sorun:
        print("EKSİK VAR. Tek komutla kur:")
        pips = sorted({s for s in sorun if s.startswith("pip install")})
        others = [s for s in sorun if not s.startswith("pip install")]
        if pips:
            mods = " ".join(sorted({s.split("pip install ", 1)[1] for s in pips}))
            print("  pip install -U " + mods)
        for o in others:
            print("  " + o)
        sys.exit(1)
    print("Her şey hazır. Sıradaki: python tools/uret.py <proje> \"Başlık\"")


if __name__ == "__main__":
    main()
