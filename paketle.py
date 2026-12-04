#!/usr/bin/env python3
"""NothingVI · Claude Skill paketleyici.

Depodaki SKILL.md + kit/ + LICENSE.txt dosyalarını, Claude'a doğrudan yüklenebilecek
bir .zip hâline getirir. Zip'in kökünde tek bir `nothing/` klasörü olur; bu, hem
claude.ai yüklemesinin hem de `~/.claude/skills/` altına açmanın beklediği yapıdır.

Kullanım:
    python paketle.py                     -> ../release/nothing-skill-v<sürüm>.zip
    python paketle.py --cikti <klasör>    -> başka bir klasöre yaz
    python paketle.py --surum 1.1.0       -> sürüm etiketini değiştir

Çıktı deterministiktir: aynı kaynaktan her zaman aynı bayt dizisi üretilir
(dosya zaman damgaları sabitlenir, yollar ileri eğik çizgiyle yazılır).
"""
import argparse
import hashlib
import os
import sys
import zipfile

SURUM = "1.0.0"
AD = "nothing"                                  # SKILL.md içindeki `name:` ile aynı olmalı
ICERIK = ["SKILL.md", "LICENSE.txt", "kit"]     # zip'e girecek kök öğeler
ATLA = {"__pycache__", ".git", ".DS_Store", "Thumbs.db", "desktop.ini"}
ATLA_UZANTI = {".pyc", ".pyo", ".swp"}
# Proje çıktıları skill'e girmez (kit/example yalnızca kaynak dosyaları taşır).
ATLA_KLASOR = {"work", "frames", "stills", "out", "onizleme", "dinleme"}
ZAMAN = (2025, 1, 1, 0, 0, 0)                   # deterministik zaman damgası


def dosyalari_topla(kok):
    """(diskteki_yol, zip_içi_yol) çiftlerini sıralı olarak döndürür."""
    out = []
    for oge in ICERIK:
        p = os.path.join(kok, oge)
        if not os.path.exists(p):
            sys.exit("HATA: bulunamadı: %s" % p)
        if os.path.isfile(p):
            out.append((p, "%s/%s" % (AD, oge)))
            continue
        for dirpath, dirnames, filenames in os.walk(p):
            dirnames[:] = sorted(d for d in dirnames if d not in ATLA and d not in ATLA_KLASOR)
            for fn in sorted(filenames):
                if fn in ATLA or os.path.splitext(fn)[1] in ATLA_UZANTI:
                    continue
                tam = os.path.join(dirpath, fn)
                bagil = os.path.relpath(tam, kok).replace(os.sep, "/")
                out.append((tam, "%s/%s" % (AD, bagil)))
    return out


def paketle(kok, hedef_klasor, surum):
    dosyalar = dosyalari_topla(kok)
    os.makedirs(hedef_klasor, exist_ok=True)
    hedef = os.path.join(hedef_klasor, "%s-skill-v%s.zip" % (AD, surum))

    with zipfile.ZipFile(hedef, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for tam, ic in dosyalar:
            bilgi = zipfile.ZipInfo(ic, date_time=ZAMAN)
            bilgi.compress_type = zipfile.ZIP_DEFLATED
            bilgi.external_attr = 0o644 << 16
            with open(tam, "rb") as fh:
                z.writestr(bilgi, fh.read())

    boyut = os.path.getsize(hedef)
    with open(hedef, "rb") as fh:
        ozet = hashlib.sha256(fh.read()).hexdigest()

    print("paket : %s" % hedef)
    print("dosya : %d" % len(dosyalar))
    print("boyut : %.2f MB" % (boyut / 1e6))
    print("sha256: %s" % ozet)
    return hedef, ozet


def main():
    ap = argparse.ArgumentParser(description="NothingVI Claude Skill paketleyici")
    ap.add_argument("--cikti", default=None, help="hedef klasör (varsayılan: ../release)")
    ap.add_argument("--surum", default=SURUM, help="sürüm etiketi (varsayılan: %s)" % SURUM)
    a = ap.parse_args()

    kok = os.path.dirname(os.path.abspath(__file__))
    hedef = a.cikti or os.path.join(os.path.dirname(kok), "release")
    paketle(kok, os.path.abspath(hedef), a.surum)


if __name__ == "__main__":
    main()
