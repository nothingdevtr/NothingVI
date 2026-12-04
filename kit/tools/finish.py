#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · kareleri + sesi MP4'e çevirir, -14 LUFS'a ayarlar, altyazı dosyası ve kapak üretir.

Kullanım:
  python finish.py <proje> "Başlık"
  python finish.py <proje> "Başlık" --lufs -14 --crf 17 --fps 30

Çıktılar: out/<başlık>.mp4 · out/<başlık>.srt · out/<başlık>.vtt · out/kapak.jpg · out/qa_sheet.jpg
"""
import sys, os, re, json, glob, shutil, subprocess, argparse

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def ff():
    f = shutil.which("ffmpeg")
    if f:
        return f
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit("HATA: ffmpeg bulunamadı (PATH veya 'pip install imageio-ffmpeg').")


def jload(p, default=None):
    try:
        with open(p, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return default


def ts(t, comma=True):
    if t < 0:
        t = 0
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return "%02d:%02d:%06.3f" % (h, m, s) if not comma else "%02d:%02d:%06.3f" % (h, m, s)


def srt_time(t):
    return ts(t).replace(".", ",")


def grupla(words, n=5, maxdur=3.2):
    """Kelimeleri altyazı satırlarına böler: cümle sonunda veya n kelimede kapanır."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        son = re.search(r"[.!?…]$", w["w"]) is not None
        uzun = cur[-1]["e"] - cur[0]["s"] >= maxdur
        if len(cur) >= n or son or uzun:
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return out


def write_subs(words, base):
    if not words:
        return None, None
    gs = grupla(words)
    srt, vtt = [], ["WEBVTT", ""]
    for i, g in enumerate(gs, 1):
        a, b = g[0]["s"], max(g[-1]["e"], g[0]["s"] + 0.4)
        txt = " ".join(x["w"] for x in g).strip()
        srt += [str(i), "%s --> %s" % (srt_time(a), srt_time(b)), txt, ""]
        vtt += ["%s --> %s" % (ts(a), ts(b)), txt, ""]
    with open(base + ".srt", "w", encoding="utf-8") as fh:
        fh.write("\n".join(srt))
    with open(base + ".vtt", "w", encoding="utf-8") as fh:
        fh.write("\n".join(vtt))
    return base + ".srt", base + ".vtt"


def loudnorm_pass1(f, src, I, TP, LRA):
    r = subprocess.run([f, "-hide_banner", "-i", src, "-af",
                        "loudnorm=I=%s:TP=%s:LRA=%s:print_format=json" % (I, TP, LRA), "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    txt = r.stderr or ""
    i, j = txt.rfind("{"), txt.rfind("}")
    if i < 0 or j < 0:
        return None
    try:
        m = json.loads(txt[i:j + 1])
        for k in ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset"):
            if k not in m or m[k] in ("-inf", "inf", "nan"):
                return None
        return m
    except Exception:
        return None


def main():
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument("proj"); ap.add_argument("title", nargs="?", default="NothingVI")
    ap.add_argument("--lufs", type=float, default=-14.0)
    ap.add_argument("--crf", type=int, default=17)
    ap.add_argument("--fps", type=float, default=None)
    ap.add_argument("--no-qa", action="store_true")
    ap.add_argument("-h", "--help", action="store_true")
    a = ap.parse_args()
    if a.help:
        print(__doc__); return

    F = ff()
    proj = os.path.abspath(a.proj)
    title = a.title
    slug = re.sub(r"[^\w\-]+", "_", title, flags=re.UNICODE).strip("_")[:60] or "video"
    out = os.path.join(proj, "out"); os.makedirs(out, exist_ok=True)

    frames = sorted(glob.glob(os.path.join(proj, "frames", "f*.jpg"))) or sorted(glob.glob(os.path.join(proj, "frames", "f*.png")))
    if not frames:
        sys.exit("frames/ boş: önce 'python tools/render.py %s' çalıştır" % proj)
    ext = os.path.splitext(frames[0])[1]
    n = len(frames)
    last = int(os.path.basename(frames[-1])[1:6])
    if last + 1 != n:
        eksik = sorted(set(range(last + 1)) - {int(os.path.basename(p)[1:6]) for p in frames})
        sys.exit("HATA: %d kare eksik (ilk eksik: f%05d). 'render.py %s --resume' ile tamamla."
                 % (len(eksik), eksik[0], proj))

    # fps: meta → voice_meta → argüman → 30
    fps = a.fps
    if fps is None:
        vm = jload(os.path.join(proj, "work", "voice_meta.json"), {}) or {}
        fps = float(vm.get("fps") or 0) or None
    if fps is None:
        m = re.search(r"fps\s*:\s*([0-9.]+)", open(os.path.join(proj, "story.js"), encoding="utf-8").read()) if os.path.exists(os.path.join(proj, "story.js")) else None
        fps = float(m.group(1)) if m else 30.0

    mix = os.path.join(out, "mix.wav")
    if not os.path.exists(mix):
        cand = sorted(glob.glob(os.path.join(proj, "work", "voice.*")))
        if not cand:
            sys.exit("HATA: ne out/mix.wav ne work/voice.wav var. Önce: python tools/voice.py %s" % proj)
        mix = cand[0]
        print("UYARI: out/mix.wav yok, sadece seslendirme kullanılıyor (müzik/efekt için audio.py çalıştır).")

    # 1) ses: iki geçiş loudnorm, tek doğrusal kazanç
    m = loudnorm_pass1(F, mix, a.lufs, -1.0, 11)
    if m:
        af = ("loudnorm=I=%s:TP=-1:LRA=11:measured_I=%s:measured_TP=%s:measured_LRA=%s:"
              "measured_thresh=%s:offset=%s:linear=true" % (a.lufs, m["input_i"], m["input_tp"], m["input_lra"], m["input_thresh"], m["target_offset"]))
    else:
        print("UYARI: loudnorm ölçümü okunamadı, tek geçiş kullanılıyor.")
        af = "loudnorm=I=%s:TP=-1:LRA=11" % a.lufs

    dst = os.path.join(out, slug + ".mp4")
    cmd = [F, "-v", "error", "-y",
           "-framerate", "%g" % fps, "-i", os.path.join(proj, "frames", "f%05d" + ext),
           "-i", mix,
           "-af", af, "-ar", "48000",
           "-c:v", "libx264", "-preset", "slow", "-crf", str(a.crf),
           "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1",
           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-x264-params", "keyint=%d:min-keyint=%d:scenecut=0" % (int(fps * 2), int(fps)),
           "-vsync", "cfr", "-r", "%g" % fps,
           "-movflags", "+faststart", "-c:a", "aac", "-b:a", "192k", "-shortest", dst]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        sys.exit("HATA: ffmpeg kodlama başarısız:\n" + (r.stderr or "")[-1500:])

    # 2) altyazı dosyaları
    words = jload(os.path.join(proj, "work", "words.json"), []) or []
    srt, vtt = write_subs(words, os.path.join(out, slug))

    # 3) kapak: en çok hareketli ilk 3 saniyeden bir kare (basitçe 12. kare)
    thumb = os.path.join(out, "kapak.jpg")
    kf = frames[min(len(frames) - 1, int(fps * 0.6))]
    subprocess.run([F, "-v", "error", "-y", "-i", kf, "-q:v", "3", thumb], capture_output=True)

    # 4) kalite kontrol
    q = subprocess.run([F, "-hide_banner", "-i", dst, "-vf",
                        "freezedetect=n=0.002:d=0.5,blackdetect=d=0.1:pix_th=0.06", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace").stderr or ""
    fr = re.findall(r"freeze_start: ([\d.]+)", q)
    bl = re.findall(r"black_start:([\d.]+)", q)
    I = re.findall(r"I:\s+(-?[\d.]+) LUFS", q)
    TP = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", q)
    size = os.path.getsize(dst) / 1e6

    print("video : %s" % dst)
    print("        %d kare · %.2f sn @ %g fps · %.1f MB" % (n, n / fps, fps, size))
    print("ses   : %s LUFS · tepe %s dBFS (hedef %g LUFS)" % (I[-1] if I else "?", TP[-1] if TP else "?", a.lufs))
    print("donma : %s" % (", ".join(fr) if fr else "yok"))
    print("siyah : %s" % (", ".join(bl) if bl else "yok"))
    if srt:
        print("altyazı: %s + .vtt (%d kelime)" % (os.path.basename(srt), len(words)))
    print("kapak : out/kapak.jpg")

    # 5) QA kontak sayfası
    if not a.no_qa:
        try:
            from PIL import Image
            step = max(1, int(round(fps)))
            pick = frames[::step][:48]
            W, H, c = 180, 320, 8
            rows = (len(pick) + c - 1) // c
            im = Image.new("RGB", (c * W, rows * H), "#111")
            for i, f in enumerate(pick):
                im.paste(Image.open(f).resize((W, H)), ((i % c) * W, (i // c) * H))
            im.save(os.path.join(out, "qa_sheet.jpg"), quality=82)
            print("QA    : out/qa_sheet.jpg (%d kare)" % len(pick))
        except Exception as e:
            print("QA    : atlandı (%s)" % e)


if __name__ == "__main__":
    main()
