#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · kareleri render eder (Playwright + Chromium).

Kullanım:
  python render.py <proje>                     tüm kareler -> <proje>/frames/f00000.jpg
  python render.py <proje> frames 0-299        aralık
  python render.py <proje> stills 10,60,140    tek kareler -> <proje>/stills/
  python render.py <proje> --probe             sahneyi yükler, 5 kare dener, rapor verir

Seçenekler:
  --scale 0.75     çözünürlük çarpanı (hızlı önizleme)
  --workers 4      paralel tarayıcı işlemi (çok çekirdekte 3-4x hız)
  --cpu            GPU yoksa SwiftShader
  --resume         var olan kareleri atla
  --png            JPEG yerine PNG (kayıpsız, büyük)
  --out klasor     çıktı klasörü
"""
import sys, os, time, base64, threading, functools, http.server, argparse, platform, subprocess, json, math

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def serve(root):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def end_headers(self):
            self.send_header("Cache-Control", "no-store"); super().end_headers()
    Q.extensions_map.update({".js": "text/javascript", ".mjs": "text/javascript", ".ttf": "font/ttf", ".json": "application/json"})
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def find_chrome():
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    for p in [r"C:\Program Files\Google\Chrome\Application\chrome.exe",
              r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
              "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]:
        if os.path.exists(p):
            return p
    return None  # Playwright'ın kendi Chromium'u


def parse_list(s, n):
    out = []
    for part in str(s).split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part.lstrip("-"):
            a, b = part.split("-", 1)
            out += list(range(max(0, int(a)), min(int(b), n - 1) + 1))
        else:
            out.append(min(int(part), n - 1))
    return out


def gpu_args(cpu):
    args = ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-dev-shm-usage", "--no-sandbox",
            "--disable-background-timer-throttling", "--disable-renderer-backgrounding"]
    linux = platform.system() == "Linux"
    if cpu or (linux and not os.environ.get("NOTHINGVI_GPU")):
        args += ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-gl=angle"]
    elif platform.system() == "Windows":
        args += ["--use-angle=d3d11"]
    return args


def open_page(p, root, scale, cpu):
    args = gpu_args(cpu)
    exe = find_chrome()
    b = p.chromium.launch(executable_path=exe, args=args) if exe else p.chromium.launch(args=args)
    pg = b.new_page(viewport={"width": 540, "height": 960})
    errs, notlar = [], []
    pg.on("pageerror", lambda e: errs.append(str(e)))   # sadece JS istisnaları ölümcül
    pg.on("console", lambda m: notlar.append(m.text) if m.type == "error" else None)
    pg.on("requestfailed", lambda r: notlar.append("istek başarısız: " + r.url))
    srv = serve(root)
    pg.goto("http://127.0.0.1:%d/engine/index.html?scale=%s" % (srv.server_port, scale))
    pg.wait_for_function("window.ready === true", timeout=240000)
    err = pg.evaluate("window.__error || null")
    if err:
        raise RuntimeError("sahne hatası: " + str(err) + ("\n  " + "\n  ".join(errs[:6]) if errs else ""))
    meta = pg.evaluate("window.META")
    warns = pg.evaluate("window.__warnings || []")
    return b, pg, meta, warns, errs, ("CPU" if "--use-angle=swiftshader" in args else "GPU"), notlar


def render_slice(proj, out, scale, cpu, todo, png, quiet=False):
    from playwright.sync_api import sync_playwright
    ext = "png" if png else "jpg"
    fn = "window.renderFramePNG" if png else "window.renderFrame"
    done = 0
    with sync_playwright() as p:
        b, pg, meta, warns, errs, mode, notlar = open_page(p, proj, scale, cpu)
        t0 = time.time()
        for i, f in enumerate(todo):
            url = pg.evaluate("%s(%d)" % (fn, f))
            with open(os.path.join(out, "f%05d.%s" % (f, ext)), "wb") as fh:
                fh.write(base64.b64decode(url.split(",", 1)[1]))
            done += 1
            if errs:
                b.close()
                raise RuntimeError("kare %d: %s" % (f, errs[-1]))
            if not quiet and ((i + 1) % 30 == 0 or i + 1 == len(todo)):
                el = time.time() - t0
                per = el / (i + 1)
                print("  %d/%d kare · %.2f sn/kare · kalan ~%.1f dk" % (i + 1, len(todo), per, per * (len(todo) - i - 1) / 60), flush=True)
        b.close()
    return done


def main():
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument("proj")
    ap.add_argument("mode", nargs="?", default="frames", choices=["frames", "stills"])
    ap.add_argument("which", nargs="?", default=None)
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--cpu", action="store_true")
    ap.add_argument("--resume", action="store_true")
    ap.add_argument("--png", action="store_true")
    ap.add_argument("--probe", action="store_true")
    ap.add_argument("--out", default=None)
    ap.add_argument("--_slice", default=None, help=argparse.SUPPRESS)
    ap.add_argument("-h", "--help", action="store_true")
    a = ap.parse_args()
    if a.help:
        print(__doc__); return

    root = os.path.abspath(a.proj)
    if not os.path.exists(os.path.join(root, "story.js")):
        sys.exit("HATA: %s içinde story.js yok. Önce: python tools/new_project.py <klasör>" % root)
    out = os.path.abspath(a.out or os.path.join(root, "frames" if a.mode == "frames" else "stills"))
    os.makedirs(out, exist_ok=True)
    ext = "png" if a.png else "jpg"

    # --- çocuk işlem: sadece kendi dilimini render eder
    if a._slice:
        k, n = (int(x) for x in a._slice.split("/"))
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b, pg, meta, warns, errs, mode, notlar = open_page(p, root, a.scale, a.cpu)
            b.close()
        total = meta["frames"]
        todo = parse_list(a.which, total) if a.which else list(range(total))
        if a.resume:
            todo = [f for f in todo if not os.path.exists(os.path.join(out, "f%05d.%s" % (f, ext)))]
        mine = todo[k::n]
        render_slice(root, out, a.scale, a.cpu, mine, a.png, quiet=False)
        return

    # --- sahneyi bir kez aç: meta + uyarılar
    from playwright.sync_api import sync_playwright
    t_open = time.time()
    with sync_playwright() as p:
        try:
            b, pg, meta, warns, errs, mode, notlar = open_page(p, root, a.scale, a.cpu)
        except Exception as e:
            sys.exit("HATA: sahne yüklenemedi.\n  " + str(e))
        n = meta["frames"]
        print("proje : %s" % root)
        print("kare  : %d (%.2f sn @ %d fps) · %dx%d · %s · yükleme %.1f sn"
              % (n, n / meta["fps"], meta["fps"], meta["w"], meta["h"], mode, time.time() - t_open))
        if not meta.get("words"):
            print("UYARI : seslendirme kelimesi yok (work/words.json). Altyazı ve ağız hareketi boş kalır.")
        for w in warns:
            print("UYARI : " + str(w))
        for nt in [x for x in notlar if "favicon" not in str(x).lower()][:5]:
            print("NOT   : " + str(nt))
        if a.probe:
            picks = sorted(set([0, n // 4, n // 2, (3 * n) // 4, max(0, n - 1)]))
            os.makedirs(os.path.join(root, "stills"), exist_ok=True)
            t0 = time.time()
            for f in picks:
                url = pg.evaluate("window.renderFrame(%d)" % f)
                with open(os.path.join(root, "stills", "probe_f%05d.jpg" % f), "wb") as fh:
                    fh.write(base64.b64decode(url.split(",", 1)[1]))
            per = (time.time() - t0) / len(picks)
            b.close()
            print("deneme: %d kare · %.2f sn/kare → tamamı ~%.1f dk" % (len(picks), per, per * n / 60))
            print("tamam -> %s/stills/probe_*.jpg" % root)
            return
        b.close()

    todo = parse_list(a.which, n) if a.which else list(range(n))
    if a.resume:
        todo = [f for f in todo if not os.path.exists(os.path.join(out, "f%05d.%s" % (f, ext)))]
    if not todo:
        print("yapılacak kare yok (hepsi hazır)."); return

    t0 = time.time()
    if a.workers > 1 and len(todo) > a.workers * 4:
        print("paralel: %d işlem" % a.workers)
        procs = []
        base = [sys.executable, os.path.abspath(__file__), root, a.mode]
        if a.which:
            base.append(a.which)
        for k in range(a.workers):
            cmd = base + ["--scale", str(a.scale), "--_slice", "%d/%d" % (k, a.workers), "--out", out]
            if a.cpu: cmd.append("--cpu")
            if a.resume: cmd.append("--resume")
            if a.png: cmd.append("--png")
            procs.append(subprocess.Popen(cmd, stdout=subprocess.DEVNULL if k else None))
        codes = [pr.wait() for pr in procs]
        if any(codes):
            sys.exit("HATA: bir render işlemi başarısız oldu (%s)" % codes)
    else:
        render_slice(root, out, a.scale, a.cpu, todo, a.png)

    got = len([f for f in todo if os.path.exists(os.path.join(out, "f%05d.%s" % (f, ext)))])
    el = time.time() - t0
    print("tamam -> %s  (%d/%d kare, %.1f dk, %.2f sn/kare)" % (out, got, len(todo), el / 60, el / max(1, got)))
    if got < len(todo):
        print("UYARI : %d kare eksik. --resume ile tekrar çalıştır." % (len(todo) - got))


if __name__ == "__main__":
    main()
