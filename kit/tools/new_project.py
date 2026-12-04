#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · yeni proje kurar.

  python new_project.py <hedef_klasör> [--bos]

Kiti (engine, three.js, font, araçlar) kopyalar; story.js, script.txt, sound.json başlatır.
İnternet yalnızca seslendirme (voice.py) için gerekir; kurulum tamamen yereldir.
"""
import sys, os, shutil, json

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOS_STORY = """// NothingVI · story.js — sahne burada kurulur, her kare saf fonksiyondur.
export const meta = { fps: 30, tail: 0.7, capPreset: "grup" };

export async function build(E) {
  const S = E.S, T = E.T;
  E.ground(T.grass(), 160, 0.25);
  S.hills({ z: -70 });
  S.clouds({ n: 6 });
  E.actor("ben", { skin: "#f6dcc0", shirt: "#3f6fb5", pants: "#3b3f52", hair: "short", hairCol: "#3a2a20" });
}

export function frame(f, E) {
  const X = E.X, t = f / E.fps;
  const idle = E.idle(f, 1);
  return {
    light: "day",
    cam: E.camAt(f, [
      { f: 0,   pos: [0, 2.2, 7.5], look: [0, 1.5, 0], fov: 42 },
      { f: 300, pos: [0, 2.0, 5.2], look: [0, 1.4, 0], fov: 38 },
    ]),
    actors: [{ id: "ben", pos: [0, 0, 0], st: { face: "talk", talk: E.talk(f), blink: E.blink(f, 1), bob: idle.bob, headTilt: idle.headTilt, arms: "hip" } }],
    dof: { focus: [0, 1.4, 0], amount: 2.2 },
  };
}
"""


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    bos = "--bos" in sys.argv
    dst = os.path.abspath([a for a in sys.argv[1:] if not a.startswith("--")][0])
    os.makedirs(dst, exist_ok=True)
    for d in ("engine", "vendor", "fonts", "tools"):
        shutil.copytree(os.path.join(KIT, d), os.path.join(dst, d), dirs_exist_ok=True)
    for d in ("work", "frames", "stills", "out"):
        os.makedirs(os.path.join(dst, d), exist_ok=True)

    ex = os.path.join(KIT, "example")
    story = os.path.join(dst, "story.js")
    if not os.path.exists(story):
        src = os.path.join(ex, "story.js")
        if bos or not os.path.exists(src):
            with open(story, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(BOS_STORY)
        else:
            shutil.copy(src, story)
    for name, fallback in (("script.txt", "ANLATICI: Buraya Türkçe senaryo metni gelir.\n"),
                           ("sound.json", json.dumps({"voice": "work/voice.wav",
                                                      "music": {"style": "mischief", "level_db": -16, "sting": True},
                                                      "duck": {"depth_db": -9},
                                                      "sfx": []}, ensure_ascii=False, indent=1) + "\n")):
        p = os.path.join(dst, name)
        if not os.path.exists(p):
            src = os.path.join(ex, name)
            if os.path.exists(src) and not bos:
                shutil.copy(src, p)
            else:
                with open(p, "w", encoding="utf-8", newline="\n") as fh:
                    fh.write(fallback)
    tp = os.path.join(dst, "telaffuz.json")
    if not os.path.exists(tp):
        with open(tp, "w", encoding="utf-8", newline="\n") as fh:
            json.dump({"_aciklama": "Yabancı/özel sözcüklerin okunuşu. Altyazıda özgün yazım korunur.",
                       "ornek": "örnek"}, fh, ensure_ascii=False, indent=1)

    print("proje hazır: %s" % dst)
    print("")
    print("  1) script.txt içine Türkçe senaryoyu yaz")
    print("  2) python tools/voice.py \"%s\"      → otomatik seslendirme + kelime zamanları" % dst)
    print("  3) story.js içinde sahneyi kur")
    print("  4) python tools/audio.py \"%s\"      → müzik + efekt + miks" % dst)
    print("  5) python tools/render.py \"%s\"     → kareler" % dst)
    print("  6) python tools/finish.py \"%s\" \"Başlık\"  → MP4" % dst)
    print("")
    print("  ya da tek komut:  python tools/uret.py \"%s\" \"Başlık\"" % dst)


if __name__ == "__main__":
    main()
