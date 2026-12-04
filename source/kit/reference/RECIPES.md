# NothingVI · tarifler

Kopyala-yapıştır kalıplar. Hepsi `story.js` içinde çalışır; `E`, `X`, `S`, `T` hazırdır.

---

## 1. En kısa story.js

```js
export function build(E) {
  const { S, T } = E;
  E.ground(T.cobble(), 120, 0.5);
  S.street(0, 0, { len: 60 });
  S.building(-6, -8, { w: 6, floors: 3, wall: "#c9a98a", roof: "#9c4a36" });
  E.actor("ben", { skin: "#f6dcc0", shirt: "#3f6fb5", hair: "short" });
}

export function frame(f, E) {
  const { X } = E;
  return {
    cam: { pos: [0, 2.2, 5], look: [0, 1.6, 0], fov: 38 },
    light: "day",
    actors: [{ id: "ben", pos: [0, 0, 0], st: {
      face: "talk", talk: E.talk(f), blink: E.blink(f), ...E.idle(f) } }],
  };
}
```

---

## 2. Sahneleri paragraflara bağlama (önerilen yapı)

`script.txt`'teki her boş satır yeni bir paragraf açar. Sahne sınırlarını cümle
numarasına değil **paragrafa** bağla — metni düzeltince kaymaz.

```js
export function build(E) {
  E.A = E.group(null, [0, 0, 0]);   // sahne 1
  E.B = E.group(null, [0, 0, 0]);   // sahne 2
  E.C = E.group(null, [0, 0, 0]);   // sahne 3
  // ... her sahnenin parçalarını { parent: E.A } vererek kur
}

export function frame(f, E) {
  const s1 = E.B(1), s2 = E.B(2), son = E.frames();     // paragraf sınırları
  const sahne = f < s1 ? "A" : f < s2 ? "B" : "C";
  return {
    cam: ...,
    update: () => { E.A.visible = sahne === "A"; E.B.visible = sahne === "B"; E.C.visible = sahne === "C"; },
    transition: { kind: "ink", t: X.span(f, s1 - 8, s1 + 8), col: "#1d1622" },
  };
}
```

> Her sahne grubunu **`[0,0,0]`'da** tut ve yalnız `visible` ile aç/kapa.
> Grupları uzağa taşıyıp kamerayı unutmak en sık yapılan hatadır (boş kare çıkar).

---

## 3. Kamera hareketleri

```js
// anahtar kareli: 3 duraklı yavaş yaklaşma, hafif süzülme
cam: E.camAt(f, [
  { f: 0,   pos: [0, 3.0, 9], look: [0, 2.0, 0], fov: 42 },
  { f: 90,  pos: [0, 2.4, 5], look: [0, 1.9, 0], fov: 38 },
  { f: 200, pos: [0.6, 2.1, 3], look: [0, 1.8, 0], fov: 34 },
], { creep: 0.1 })

// yörünge: karakterin etrafında 40 derece dön
cam: E.orbit([0, 1.7, 0], 4.5, -20 + 40 * X.smooth(X.span(f, 0, 180)), 2.3, { fov: 36 })

// sert yakınlaşma (vuruş anı)
cam: E.push([0, 1.8, 0], 6, 1.8, X.span(f, 120, 134), { fov0: 42, fov1: 32 })

// elde çekim hissi (her kameraya eklenebilir)
cam: { pos: X.add3([0, 2.2, 5], E.handheld(f, 0.03)), look: [0, 1.7, 0], fov: 38 }
```

---

## 4. Konuşan karakter (tam set)

```js
const i = E.idle(f, 3);
actors: [{
  id: "sinan",
  pos: [0, 0, -1.5],
  yaw: 8,
  st: {
    face: f < E.P(2) ? "think" : "determined",
    view: 0.55,                       // üç çeyrek açı — en doğal duruş
    talk: E.talk(f),                  // sesten gelen ağız açıklığı
    blink: E.blink(f, 3),
    bob: i.bob, tilt: i.tilt, headTilt: i.headTilt,
    arms: "think",
    legs: "stand",
  },
}]
```

İki kişilik diyalog: ikisini de koy, konuşmayanın `talk`'ını 0 bırak, `view`'ını karşıya çevir.

```js
actors: [
  { id: "a", pos: [-1.1, 0, -1.5], yaw: 22,  st: { view: 0.6, flip: false, talk: E.talk(f, E.P(1), E.P(2)), face: "shout", arms: "point" } },
  { id: "b", pos: [ 1.1, 0, -1.5], yaw: -22, st: { view: 0.6, flip: true,  talk: E.talk(f, E.P(2), E.P(3)), face: "nervous", arms: "shrug" } },
]
```

---

## 5. Oturma, yürüme, koşma

```js
// sandalyede / tahtta: oturma pozu gövdeyi 0,275 m yukarı alır
st: { legs: "sit" }, pos: [0, koltukYüksekliği - 0.08, z]

// yürüyüş: phase'i kare ile ilerlet, pozu da kaydır
const yürü = (f - f0) / 30;
{ pos: [-4 + yürü * 1.4, 0, -2], st: { legs: "walk", phase: yürü } }

// koşu + toz
{ st: { legs: "run", phase: (f - f0) / 14 } }
fx: [{ kind: "dust", t: X.span(f, f0, f0 + 40), pos: [x, 0.2, -2], size: 0.8 }]
```

---

## 6. Efektler ve geçişler

```js
fx: [
  { kind: "idea",   t: X.span(f, 120, 160), pos: [0.8, 2.6, -1], size: 0.9 },
  { kind: "anger",  t: X.pulse(f, 200, 206, 230, 240), pos: [0.9, 2.5, -2] },
  { kind: "konfeti", t: X.span(f, 820, 900), pos: [0, 3.4, -1], size: 2.2 },
]

transition: { kind: "circle", t: X.span(f, 300, 318), col: "#0b0910" }
flash: 0.35 * X.pulse(f, 240, 242, 244, 252), flashCol: "#fff2c8"
fade: X.span(f, E.frames() - 24, E.frames())    // sona karart
```

---

## 7. Odak (alan derinliği)

```js
// karakter net, arka plan yumuşak
dof: { focus: [0, 1.7, -1.5], amount: 3.4 }

// odak kaydırma: önce arka plan, sonra karakter
dof: { focus: X.lerp3([0, 2, -14], [0, 1.7, -1.5], X.ease(X.span(f, 150, 180))), amount: 4.0 }
```

`amount` 0 = kapalı, 2 hafif, 4 güçlü, 6 abartılı.

---

## 8. Renk ve ışık

```js
// gündüzden geceye yumuşak geçiş
light: ["day", "night", X.ease(X.span(f, 400, 440))]

// tek karede renk tonu (sonraki kareye sızmaz)
grade: { uSat: 0.7, uCon: 1.18, uWarm: -0.08, uVig: 0.5, bloom: 0.35 }

// geri dönüş / hatıra görüntüsü
grade: { uSat: 0.25, uWarm: 0.22, uGrain: 0.06, uVig: 0.7 }
```

Hazır ışıklar: `day golden night interior dramatic dawn storm snow desert neonCity`

---

## 9. Altyazı stilini değiştirme

`sound.json` yanında `story.js`'ten:

```js
// tüm video için (build içinde)
E.capStyle = E.CAPS.STYLES.grup;

// tek sahnede (frame içinde)
capStyle: E.CAPS.STYLES.vurus,

// bu karede altyazıyı gizle (başlık kartı gösterirken)
caption: false,
overlay: (g, w, h) => E.CAPS.drawTitle(g, "ÜÇ YIL SONRA", { W: w, H: h, t: X.span(f, 300, 320) }),
```

---

## 10. Konuşma balonu

```js
overlay: (g, w, h) => {
  if (f > E.P(3) && f < E.P(4))
    E.bubble(g, [0.4, 2.6, -1.5], "Sabır, efendim.",
             { size: 44, maxW: 420, t: X.span(f, E.P(3), E.P(3) + 8) });
}
```

---

## 11. Parçacıklar (kıvılcım, toz, kar)

```js
// build içinde
E.parcacik = E.particles("kivilcim", { n: 90, tex: T.puffDot("#ffb347"), tint: "#ffd27a" });

// frame içinde
update: () => {
  // geri dönen nesne: { pos, size, alpha, col?, rot? } — false dönerse o parçacık gizlenir
  E.parcacik.update((i) => {
    const t = ((f * 0.6 + i * 7) % 90) / 90;
    return {
      pos: [1.9 + Math.sin(i) * 0.4, 1.1 + t * 2.4, 1.1 + Math.cos(i) * 0.4],
      size: 0.08 * (1 - t),
      alpha: 1 - t,
    };
  });
}
```

---

## 12. Ses: müzik + efekt yerleştirme (`sound.json`)

```json
{
  "voice": "work/voice.wav",
  "music": {
    "style": "anadolu",
    "start": 0.0,
    "sting": false,
    "level_db": -15,
    "sections": [
      { "t": 0.0,  "db": -15 },
      { "t": 6.0,  "db": -19 },
      { "t": 15.0, "db": -17 },
      { "t": 21.0, "db": -13 },
      { "t": 30.0, "db": -11 }
    ]
  },
  "duck": { "depth_db": -10, "thr_db": -38, "attack": 0.05, "release": 0.38 },
  "sfx": [
    { "t": 0.08, "kind": "riser",  "gain_db": -6 },
    { "t": 7.00, "kind": "swish",  "gain_db": -4 },
    { "t": 8.40, "kind": "thud",   "gain_db": -6 },
    { "t": 30.2, "kind": "ding",   "gain_db": -5 }
  ]
}
```

| Alan | Anlamı |
|---|---|
| `music.style` | Müzik stili (aşağıdaki listeden). |
| `music.level_db` | Temel müzik seviyesi; `sections` bunun üstüne zaman zaman farklı seviye verir. |
| `music.sections[].t` | Saniye. O andan itibaren müzik `db` seviyesine yumuşak geçer. |
| `music.sting` | `true` ise sonda kapanış vuruşu. |
| `duck.depth_db` | Konuşma varken müziğin ne kadar ineceği (−6 hafif, −12 belirgin). |
| `duck.thr_db` / `attack` / `release` | Ducking eşiği ve zaman sabitleri. |
| `sfx[].t` / `kind` / `gain_db` | Efektin saniyesi, adı ve seviyesi. |

**Müzik stilleri (11):**
`mischief` `march` `mystery` `happy` `tense` `epic` `anadolu` `halay` `lofi` `comedy` `sad`

**Ses efektleri (45):**
`whoosh swish pop boing thud stamp impact crash ding bell cash coin paper click tick door
footsteps splash glass magic buzz success riser sting drumroll zip typing heartbeat clock
wind rain thunder applause camera alarm siren bubble squeak slide scratch chime engine
phone record gulp`

Hepsini dinlemek için:

```
python tools/audio.py --demo dinleme
```

---

## 13. Tek komutla üretim

```
python tools/uret.py <proje> "Video Başlığı"
```

Aşamalar: `ses → miks → kare → mp4`.

| Seçenek | İşlevi |
|---|---|
| `--ses gizemli` | Ses karakteri. |
| `--hedef-sure 32` | Anlatımı bu süreye yaklaştırır (hızı otomatik ayarlar). |
| `--workers 4` | Paralel render işlemi sayısı. |
| `--scale 0.5` | Yarı çözünürlükte hızlı önizleme. |
| `--cpu` | GPU yoksa yazılım render. |
| `--lufs -14` | Hedef ses yüksekliği. |
| `--crf 18` | Video kalitesi (küçük = kaliteli). |
| `--atla ses,miks` | Bu aşamaları atlar (`ses`, `miks`, `kare`, `mp4`). |

Aşamaları tek tek çalıştırmak:

```
python tools/voice.py  <proje> --ses anlatici
python tools/audio.py  <proje>
python tools/render.py <proje> frames --workers 4
python tools/finish.py <proje> "Video Başlığı"
```

---

## 14. Hızlı kontrol döngüsü (önerilen)

```
python tools/render.py <proje> stills "0,120,300,600,900" --png --out onizleme
python tools/sheet.py onizleme kontak.jpg 5
```

Bunu her büyük değişiklikten sonra çalıştır: 30 saniyede tüm videonun iskeletini görürsün.
