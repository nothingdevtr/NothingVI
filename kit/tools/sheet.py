#!/usr/bin/env python3
"""NothingVI · kontak sayfası.  python sheet.py <kare_klasörü> <çıktı.jpg> [sütun=6]"""
import sys, os, glob
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
fs = sorted(sum((glob.glob(os.path.join(src, "*" + e)) for e in (".jpg", ".jpeg", ".png")), []))
hedef = os.path.abspath(out)
fs = [f for f in fs if os.path.abspath(f) != hedef]          # kendi çıktısını içine alma
if not fs: sys.exit("kare yok: " + os.path.abspath(src))
W, H = 270, 480; rows = (len(fs) + cols - 1) // cols
im = Image.new("RGB", (cols * W, rows * H), "#111")
d = ImageDraw.Draw(im)
for i, f in enumerate(fs):
    x, y = (i % cols) * W, (i // cols) * H
    im.paste(Image.open(f).convert("RGB").resize((W, H)), (x, y))
    d.rectangle([x, y, x + 70, y + 22], fill="#000"); d.text((x + 4, y + 4), os.path.splitext(os.path.basename(f))[0][1:].lstrip("0") or "0", fill="#ff0")
im.save(out, quality=85); print("->", out, f"({len(fs)} kare)")
