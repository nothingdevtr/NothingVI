# NothingVI · API başvurusu

Her şey `story.js` içinden `E` (Engine) üzerinden erişilir.

---

## `E` — motor

### Dünya kurma (yalnız `build()` içinde)

| Çağrı | Açıklama |
|---|---|
| `E.group(parent, [x,y,z], rotY)` | Boş grup. Sahneleri gruplayıp `visible` ile aç/kapa. |
| `E.box(w,h,d, mat, [x,y,z], o)` | Kutu. `y` **tabandır** (`o.center:true` ile merkez). `o.texel` ile metre başına doku tekrarı. |
| `E.cyl(rÜst, rAlt, h, mat, pos, o)` | Silindir. `o.seg` kenar sayısı. |
| `E.sphere(r, mat, pos, o)` | Küre. `o.scale:[x,y,z]`. |
| `E.cone(r, h, mat, pos, o)` | Koni. |
| `E.plane(w, h, mat, pos, o)` | Düzlem. `o.rot`, `o.noShadow`, `o.noink`. |
| `E.ground(tex, size, perM, pos, {parent})` | Zemin düzlemi, metre başına tekrarlı. |
| `E.label(tex, w, h, pos, o)` | Metinli düzlem (tabela/poster). `o.lit:false` → ışıktan etkilenmez. |
| `E.cloud(x,y,z,s,seed,parent)` | Billboard bulut. |
| `E.mat(renk, o)` | Toon malzeme (önbellekli). `o.map`, `o.emissive`, `o.glow`, `o.transparent`, `o.opacity`, `o.side`. |
| `E.flat(renk, o)` | Işıksız malzeme (önbellekli). |
| `E.add(mesh, parent)` | Hazır bir `THREE.Mesh`'i sahneye ekler. |
| `E.actor(id, spec, {h, wide})` | Karakter kartı tanımlar. `spec` → `cast.js`. |
| `E.particles(id, {n, tex, tint, fog})` | Billboard parçacık havuzu. |

`E.S` = `sets.js` parçaları · `E.T` = `paint.js` dokuları · `E.PAINT.rep(tex, x, y)` = tekrar
`E.THREE` = three.js · `E.X` = matematik yardımcıları · `E.CAPS` = altyazı modülü · `E.TR` = Türkçe modülü

### Her karede (`frame()` içinde)

| Çağrı | Açıklama |
|---|---|
| `E.camAt(f, keys, o)` | Anahtar kareli kamera. `keys = [{f, pos, look, fov, roll}]`, `o.creep` süzülme, `o.ease`. |
| `E.orbit(merkez, r, derece, y, o)` | Merkez etrafında yörünge. |
| `E.push(merkez, uzak, yakın, t, o)` | Düz yakınlaşma. |
| `E.handheld(f, amp, seed)` | `[dx,dy,dz]` elde çekim titremesi. |
| `E.shake(f, f0, amp, dur)` | Darbe sarsıntısı. |
| `E.idle(f, seed)` | `{bob, tilt, headTilt}`. |
| `E.blink(f, seed)` | 0/1 göz kırpma. |
| `E.talk(f, from, to)` | Ağız açıklığı 0–1 (seslendirmeden). |
| `E.B(n)` / `E.P(n)` / `E.W(n)` / `E.at(metin, k)` | Paragraf / cümle / kelime / metin karesi. |
| `E.frames(tail)` | Toplam kare. |
| `E.project([x,y,z])` | `[px, py, görünür]`. |
| `E.bubble(g, [x,y,z], metin, o)` | 2D katmanda 3B noktaya yapışan konuşma balonu. |
| `E.transition(g, {kind, t, col})` | Geçiş. `fade wipeUp wipeDown wipeL wipeR circle blinds ink`. |
| `E.warn(metin)` | Uyarıyı render çıktısında göster. |

### `frame()` dönüş nesnesi

```js
{
  cam:      { pos, look, fov, roll },    // zorunlu
  light:    "day" | ["day","night",t] | {özel},
  focusPt:  [x,y,z],                     // güneş + gölge kamerası merkezi
  actors:   [{ id, pos, st, yaw, scale, flip, roll, tint, alpha, blob }],
  fx:       [{ kind, t, pos, size, rot, opt }],
  dof:      { focus: [x,y,z] | sayı, amount, range },
  grade:    { uSat, uCon, uWarm, uVig, uInk, uGrain, uChroma, bloom },
  flash:    0..1,  flashCol: "#fff",
  fade:     0..1,
  transition: { kind, t, col },
  caption:  false,                       // bu karede altyazı gizle
  capStyle: {...},                       // bu karede stil değiştir
  bloomThr: 0.72,
  shadowRadius: 12,                      // gölge kamerası yarıçapı (otomatik hesaplanır)
  overlay:  (g, w, h, scale) => {},      // serbest 2D çizim
  update:   () => {},                    // görünürlük / animasyon
}
```

`grade` **her karede sıfırlanır**; bir karede verdiğin değer sonraki karelere sızmaz.

---

## `cast.js` — karakterler

### `spec` (karakterin kimliği, değişmez)

```js
{ skin, shirt, pants, shoes, jacket, tie, dress, apron,
  hat, hatCol, hatBand, hair, hairCol, moustache, beard, beardStyle,
  glasses, build, seed, belly }
```

`build`: `adult kid stout tall thin elder`
`hair`: `short part long bun spiky afro curly pony braid mohawk bob bald wavy`
`hat`: `tophat bowler fedora cap beret crown helmet chef hardhat fez police turban kavuk beanie
kalpak basortu graduation wizard pirate cowboy santa laurel miner headphones bandana`

### `st` (durum, her kare değişir)

```js
{ face, talk, blink, bob, tilt, headTilt, arms, legs, phase, view, prop, hold, flip }
```

`view`: `0` ön · `0.55` üç çeyrek · `1` profil (burun çıkar, uzak göz kaybolur, kulak belirir)

**38 yüz:** `neutral smug happy laugh grin shock angry sad nervous sly think sleep determined wow
talk scared cry sob confused suspicious disgust bored proud shy love dizzy pain shout evil relief
panic cool starstruck worried pleased skeptic yawn whistle`

**43 kol:** `hang hip up shrug point wave hold holdR chin whisper cheer present facepalm cross think
reach count pointUp pointDown pray fist fists salute pocket carry lift push pull type
binocular dig throw catch scratch cover open offer behind one hush measure hold2 weigh`

**Bacak:** `stand walk run sit jump kneel crouch tiptoe fall lie skid`

**Obje (`st.prop = {kind, text}`):** `paper money bag phone cup key coin briefcase letter sign
magnifier pen scroll laptop ticket book sword torch hammer broom umbrella flag basket bottle camera
mic candle lantern shovel scales gavel test crown2 clock box bread fish telescope guitar phone2`

**Efekt (`fx[].kind`) — 35 tür:** `puff dust smoke sparkle shine stars hearts anger sweat tears
idea question exclaim note confetti lightning flames snow rain lines burst halo skull zzz snore
think money target arrow check cross countdown crack text bubble`

Türkçe eşadları da çalışır: `duman` (smoke) · `ates` (flames) · `parilti` (sparkle) · `simsek`
(lightning) · `konfeti` (confetti) · `kar` (snow) · `yagmur` (rain) · `gozyasi` (tears) ·
`dusunce` (think) · `hedef` (target) · `catlak` (crack) · `yazi` (text) · `balon` (bubble) ·
`nota` (note) · `ok` (arrow) · `geri` (cross) · `hale` (halo) · `horultu` (snore)

---

## `paint.js` — dokular (`E.T`)

`planks wood parke stone cobble grass dirt sand snow ice asphalt lava brick plaster concrete roof
thatch tiles cini kilim wallpaper carpet marble metal rust gold water bamboo field facade sign
newspaper chalkboard screen flag map stars cloud blob puffDot paperGrain painting skyline`

Hepsi önbelleklidir (aynı argüman = aynı doku nesnesi). `E.PAINT.rep(tex, x, y)` ile tekrar verilir.
`E.PAINT.fitText(g, metin, x, y, w, h, o)` satır kaydırma + otomatik küçültme yapar.

---

## `captions.js`

```js
import { drawCaption, drawTitle, drawBadge, drawProgress, STYLES, trUpper } from "./captions.js";
```

`overlay` içinden elle çağırabilirsin:

```js
overlay: (g, w, h, k) => {
  E.CAPS.drawTitle(g, "SON", { W: w, H: h, t: X.span(f, 800, 820), y: 0.35 });
  E.CAPS.drawBadge(g, "kaynak: TDV İslam Ansiklopedisi", { W: w, H: h });
  E.CAPS.drawProgress(g, f / E.frames(), { W: w, H: h });
}
```

---

## `tr.js` — tarayıcı tarafı Türkçe

`trUpper trLower trTitle heceSayisi hecele sayiYaz sayilariYaz ek(kelime, tip, kesme) temiz anahtar asciify`

`ek` tipleri: `I A DA DAN IN LA LAR DIR` — ünlü uyumu ve ünsüz sertleşmesi uygulanır.

```js
TR.ek("kitap", "DAN")      // "kitaptan"
TR.ek("göz", "I")          // "gözü"
TR.ek("Ankara", "A", true) // "Ankara'ya"
TR.sayiYaz(2500)           // "iki bin beş yüz"
```
