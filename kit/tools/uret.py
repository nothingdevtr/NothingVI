#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · tek komutla bitmiş video: seslendirme → müzik/efekt → kare → MP4.

  python uret.py <proje> "Başlık"
  python uret.py <proje> "Başlık" --ses anlatici --workers 4 --scale 1.0
  python uret.py <proje> "Başlık" --atla ses        (seslendirmeyi yeniden üretme)

Adımlar ve atlama adları: ses, miks, kare, mp4
"""
import sys, os, time, subprocess, argparse, json

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

TOOLS = os.path.dirname(os.path.abspath(__file__))


def adim(no, toplam, ad):
    print("\n" + "=" * 62)
    print("[%d/%d] %s" % (no, toplam, ad))
    print("=" * 62, flush=True)


def calistir(args, ad):
    t0 = time.time()
    r = subprocess.run([sys.executable] + args)
    if r.returncode != 0:
        sys.exit("\nDURDU: %s adımı başarısız (çıkış kodu %d)." % (ad, r.returncode))
    return time.time() - t0


def main():
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument("proj"); ap.add_argument("title", nargs="?", default="NothingVI")
    ap.add_argument("--ses", default=None, help="seslendirme karakteri (voice.py --ses)")
    ap.add_argument("--hedef-sure", type=float, default=None)
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--cpu", action="store_true")
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--crf", type=int, default=17)
    ap.add_argument("--atla", default="", help="virgülle: ses,miks,kare,mp4")
    ap.add_argument("-h", "--help", action="store_true")
    a = ap.parse_args()
    if a.help:
        print(__doc__); return

    proj = os.path.abspath(a.proj)
    if not os.path.isdir(proj):
        sys.exit("HATA: proje klasörü yok: " + proj)
    atla = {s.strip() for s in a.atla.split(",") if s.strip()}
    sure = {}
    t_all = time.time()

    if "ses" not in atla:
        adim(1, 4, "Seslendirme (edge-tts · Microsoft Neural · ücretsiz)")
        args = [os.path.join(TOOLS, "voice.py"), proj]
        if a.ses: args += ["--ses", a.ses]
        if a.hedef_sure: args += ["--hedef-sure", str(a.hedef_sure)]
        sure["ses"] = calistir(args, "seslendirme")
    else:
        print("[1/4] seslendirme atlandı")

    if "miks" not in atla:
        adim(2, 4, "Müzik + efekt + miks")
        if os.path.exists(os.path.join(proj, "sound.json")):
            sure["miks"] = calistir([os.path.join(TOOLS, "audio.py"), proj], "miks")
        else:
            print("sound.json yok — müzik ve efekt atlandı, sadece seslendirme kullanılacak.")
    else:
        print("[2/4] miks atlandı")

    if "kare" not in atla:
        adim(3, 4, "Kare render (Chromium)")
        args = [os.path.join(TOOLS, "render.py"), proj, "frames", "--scale", str(a.scale), "--resume"]
        if a.workers > 1: args += ["--workers", str(a.workers)]
        if a.cpu: args.append("--cpu")
        sure["kare"] = calistir(args, "render")
    else:
        print("[3/4] kare atlandı")

    if "mp4" not in atla:
        adim(4, 4, "MP4 + altyazı + kapak")
        sure["mp4"] = calistir([os.path.join(TOOLS, "finish.py"), proj, a.title,
                                "--lufs", str(a.lufs), "--crf", str(a.crf)], "finish")
    else:
        print("[4/4] mp4 atlandı")

    print("\n" + "=" * 62)
    print("BİTTİ · toplam %.1f dk" % ((time.time() - t_all) / 60))
    for k, v in sure.items():
        print("  %-5s %6.1f sn" % (k, v))
    out = os.path.join(proj, "out")
    if os.path.isdir(out):
        for n in sorted(os.listdir(out)):
            if n.endswith((".mp4", ".srt", ".vtt")):
                print("  → %s" % os.path.join(out, n))


if __name__ == "__main__":
    main()
