---
name: nothing
description: NothingVI — seslendirmesi de tamamen otomatik, dikey (9:16) animasyonlu çizgi film Short'u üretir (YouTube Shorts, Reels, TikTok). Türkçe senaryoyu kendisi yazar, ElevenLabs ayarında nefes efektli anlatıcı sesiyle kendisi seslendirir, altyazıyı kelime kelime hizalar, müziği ve ses efektlerini koddan üretir, bitmiş MP4 verir. Karakterler, 3B dünya, müzik ve efektlerin hepsi koddur; video üretici yapay zekâ, Blender, kurgu programı, mikrofon veya ücretli API gerekmez. "Animasyon short yap", "çizgi film videosu", "hikâye animasyonu", "shorts üret", "/nothing" isteklerinde kullan.
license: MIT
---

# NothingVI

Dikey, seslendirmeli, altyazılı animasyon Short üretir. **Hiçbir şey dışarıdan gelmez:** senaryoyu
sen yazarsın, sesi `edge-tts` (Microsoft Neural, ücretsiz, anahtarsız) söyler, müziği ve efektleri
`audio.py` sentezler, görüntüyü `three.js` + Canvas 2D üretir, `ffmpeg` MP4'e çevirir.

> **Mikrofon yok. Ücretli API yok. Ses dosyası yüklemek yok.**
> Tek dış gereksinim: seslendirme anında internet bağlantısı (Microsoft'un ücretsiz nöral sesleri).

---

## Hızlı başlangıç

```bash
python kit/tools/doctor.py                      # ortam denetimi (ne eksikse söyler)
python kit/tools/new_project.py ~/short01       # proje kur
#  → ~/short01/script.txt içine Türkçe senaryoyu yaz
#  → ~/short01/story.js içinde sahneyi kur
python kit/tools/uret.py ~/short01 "Başlık"     # ses → müzik → kare → MP4 (tek komut)
```

Adım adım çalıştırmak istersen:

```bash
python tools/voice.py  <proje>            # seslendirme + kelime zamanları
python tools/audio.py  <proje>            # müzik + efekt + ducking + miks
python tools/render.py <proje> --probe    # 5 deneme karesi + süre tahmini
python tools/render.py <proje> --workers 4
python tools/finish.py <proje> "Başlık"   # MP4 + .srt + .vtt + kapak + QA sayfası
```

---

## Çalışma akışı (kullanıcıdan ne iste, ne yap)

1. **Fikir.** Kullanıcı konu verdiyse ondan git; vermediyse **10 özgün hikâye fikri** sun
   (her biri tek cümlelik kanca + neden viral olacağı). Seçmesini bekle.
2. **Senaryo.** `script.txt` yaz. Viral Short kalıbı:
   - **0–3 sn kanca:** merak boşluğu ya da iddia. Soru sorma, iddia et.
   - **3–8 sn zemin:** kim, nerede, ne.
   - **8–20 sn tırmanış:** iki üç adımda yükselt.
   - **20–26 sn ters köşe:** beklentiyi kır ("Ama …").
   - **26–35 sn ders + kapanış:** tek cümlelik çıkarım.
   Paragraflar (boş satırla ayrılmış bloklar) **sahne sınırlarıdır** — `E.B(n)` ile kod bunları okur.
3. **Seslendirme.** `voice.py`. Kullanıcıya hiçbir şey kaydettirme.
4. **Sahne.** `story.js`. Zamanlamayı `E.B(n)` / `E.P(n)` / `E.at("kelime")` ile seslendirmeye bağla.
5. **Ses.** `sound.json` → müzik stili, bölümler, efekt işaretleri.
6. **Kontrol.** `render.py --probe`, sonra `sheet.py` ile kontak sayfasına bak. Gördüğünü düzelt.
7. **Üretim.** `render.py --workers N` → `finish.py`.

---

## Seslendirme — `tools/voice.py`

```bash
python tools/voice.py <proje>
python tools/voice.py <proje> --ses belgesel --hedef-sure 32
python tools/voice.py <proje> --karsilastir      # work/karsilastirma.wav: düz TTS ↔ NothingVI zinciri
python tools/voice.py --sesler                   # karakter listesi
python tools/voice.py --dene "Deneme cümlesi."   # work/deneme.wav
```

**Çok sesli anlatım.** `script.txt`'te satır başına `Ad:` ya da `[Ad]` yaz, sonra o adı bir
karaktere bağla:

```bash
python tools/voice.py <proje> --ses anlatici \
  --konusmaci Padisah=yasli --konusmaci Sinan=belgesel --konusmaci Kadin=kadin
```

Ad eşleşmesi büyük/küçük harf ve `i`/`ı` farkını yok sayar (`SINAN`, `Sinan`, `sinan` aynıdır).
Bağlanmamış bir etiket kalırsa anlatıcı sesi kullanılır ve raporda uyarı çıkar.

`script.txt` → `work/voice.wav`, `work/words.json`, `work/phrases.json`, `work/voice_report.md`.

**Ne yapıyor (ve neden robot gibi değil):**

| Katman | İş |
|---|---|
| `trtext.py` | Türkçe normalleştirme: sayı→yazı, kısaltma, tarih, saat, para, Roma rakamı, yüzde, ünite, kesme işareti düzeltme (`lira'ye` → `liraya`), yabancı ad telaffuzu (`Louvre` → `Luvr`) |
| Prozodi yönetmeni | Her cümleye **rol** verir (kanca / zemin / anlatım / tırmanış / vuruş / soru / dönüş / ters) ve role göre hız, perde, öncesi-sonrası sessizlik ayarlar |
| Perde düşüşü | Anlatım boyunca doğal `declination`: metnin sonuna doğru perde kademeli iner |
| Nefes motoru | Uzun ve rol taşıyan cümlelerden önce **sentezlenmiş nefes** (gürültü + hareketli formant tepesi + zarf), −24 dB |
| Cümle bazlı sentez | Her cümle ayrı istekle sentezlenir → hız/perde cümleye özel olur (tek parça sentezde mümkün değil) |
| Vurgu | `*kelime*` → +2.2 dB + 3.1 kHz tepe filtresi, 25 ms çapraz geçişle |
| Mastering | HPF 78 Hz → çamur/burunsuluk EQ → varlık + hava → de-esser → iki kademeli kompresör → tüp doyumu → erken yansımalar → −16 LUFS → −1.5 dB limiter |
| Hizalama | `WordBoundary` zaman damgaları **gerçek** — tahmin yok. Altyazıda özgün yazım korunur (`Louvre` yazılır, "Luvr" okunur) |

**Karakterler:** `anlatici` (varsayılan), `heyecanli`, `gizemli`, `belgesel`, `samimi`, `kadin`,
`kadin-enerjik`, `genc`, `yasli`.

**Senaryo işaretleri:**

```
ANLATICI: Konuşmacı etiketi (isteğe bağlı).
Bu kelimeyi *vurgula*.
Burada | kısa bir duraklama olsun.
BÜYÜK HARF yazılan kelime de vurgulanır.
# satır başındaki diye başlayan satırlar nottur, okunmaz
```

**Telaffuz sözlüğü:** proje kökünde `telaffuz.json` → `{"Louvre": "Luvr", "Nietzsche": "Niçe"}`.
Altyazı özgün yazımı gösterir.

**Motor sırası:** `edge-tts` → `piper` (yerel, kuruluysa) → Windows SAPI. Hiçbiri yoksa açıkça söyler.

---

## Sahne — `story.js`

İki dışa aktarım gerekir:

```js
export const meta = { fps: 30, tail: 0.9, capPreset: "grup" };
export async function build(E) { /* dünyayı bir kez kur */ }
export function frame(f, E) { /* f. kare için durum döndür */ }
```

`frame(f, E)` **saf** olmalı: aynı `f` hep aynı kareyi vermeli (paralel render buna dayanır).

```js
return {
  light: "golden",                        // veya ["golden","day",t] karışım
  cam: { pos:[x,y,z], look:[x,y,z], fov:40, roll:0 },
  focusPt: [x,y,z],                       // güneş + gölge kamerası buraya ortalanır
  actors: [{ id:"ali", pos:[0,0,0], st:{ face:"happy", talk:E.talk(f), arms:"wave", view:0.55 } }],
  fx: [{ kind:"puff", t:0.4, pos:[1,1.6,0], size:1.2 }],
  dof: { focus:[0,1.5,0], amount:3.0 },
  grade: { uSat:1.2, uVig:0.4, bloom:0.3 },   // SADECE bu kareyi etkiler, sızmaz
  flash: 0.2, flashCol: "#fff",
  transition: { kind:"ink", t:0.5 },
  fade: 1,
  update: () => { /* her karede çalışır: görünürlük, parçacık, animasyon */ },
};
```

### Seslendirmeye bağlanma

| Çağrı | Döndürdüğü |
|---|---|
| `E.B(n)` | `script.txt`'teki **n. paragrafın** başladığı kare — sahne sınırları için en sağlamı |
| `E.P(n)` | n. cümlenin başladığı kare |
| `E.at("deprem")` | Bu kelimenin geçtiği kare (bulamazsa −1 ve uyarı) |
| `E.W(n)` | n. kelimenin karesi |
| `E.talk(f)` | Ağız açıklığı 0–1 |
| `E.blink(f, seed)` | Göz kırpma |
| `E.idle(f, seed)` | `{bob, tilt, headTilt}` duruş canlılığı |
| `E.frames(tail)` | Toplam kare sayısı |

### Kamera

`E.camAt(f, keys, {creep, ease})` · `E.orbit(center, r, derece, y)` · `E.push(center, from, to, t)`
`E.handheld(f, amp)` · `E.shake(f, f0, amp, dur)` · `E.project([x,y,z]) → [px, py, görünür]`

### Yardımcılar (`E.X`)

`clamp lerp smooth ease easeIn easeOut easeInOut back spring bounce span pulse keyed noise
lerp3 add3 mul3`

`span(f, f0, f1)` → 0–1 ilerleme · `pulse(f, f0, f1, f2, f3)` → yükselip inen 0–1
`lerp3(a, b, t)` → iki 3B nokta arası · `add3(a, b)` → 3B toplama (kamera + `handheld`)

---

## Modüller

| Dosya | İçerik |
|---|---|
| `engine/engine.js` | Render hattı, ışık ön ayarları (10), kamera, parçacık, balon, geçiş |
| `engine/cast.js` | Karakter çizimi: **38 yüz**, 43 kol pozu, 13 saç, 25 şapka, 40 obje, 6 yapı, yan/profil bakış (`st.view` 0→1) |
| `engine/paint.js` | 43 prosedürel doku: çini, kilim, parke, tuğla, kar, buz, lav, asfalt, mermer, altın, pas, bambu, tarla, gazete, ekran, kara tahta, bayrak, harita, yıldız, şehir silueti |
| `engine/sets.js` | 82 hazır sahne parçası (aşağıda) |
| `engine/captions.js` | Altyazı motoru: 6 hazır stil, karaoke vurgu, Türkçe büyük harf, kutu/kontur/neon |
| `engine/tr.js` | Tarayıcı tarafı Türkçe: `trUpper/trLower/trTitle`, hece, `sayiYaz`, ek çekimi (ünlü uyumu + ünsüz sertleşmesi) |

### `sets.js` — sahne parçaları (82 adet)

Üç imza vardır; karıştırma, aksi hâlde parça sahnenin kökünde kalır.

**`S.ad(x, z, {seçenekler})` — 67 parça** (konumu sen verirsin):
`arch barrel bars bed bench blackboard boat bridge building bush campfire car castle cave chair
cliff column computer counter crate curtain desk dome door factory flagpole fountain frame fridge
hangLamp lab lamp lighthouse minaret mosque paper pedestal pier plant podium poster pyramid rocks
rug sack schoolDesk shelf signpost sink sofa stage stairs stall statue stove table tent throne
tower trafficLight train tree tv wardrobe well windmill window`

**`S.ad({seçenekler})` — 13 parça** (kendi yerleşimini yapan geniş alanlar; konum `x`/`z`
seçeneğiyle verilir):
`bazaar clouds crops forest hills library mountains rails road room skyline street water`

**`S.ad(x0, x1, z, {seçenekler})` — 2 parça** (iki nokta arasını dolduran diziler):
`row fence`

Hepsi bir `THREE.Group` döndürür ve hepsi `parent` seçeneği alır. Sahne gruplarına bağla —
geçişlerde tek `visible` ile kapatabilmek için bu şart:

```js
const A = E.group(null, [0, 0, 0]);
S.mosque(0, -12, { w: 14, parent: A });     // (x, z, o)
S.hills({ z: -90, parent: A });              // (o)
S.fence(-8, 8, -3, { parent: A });           // (x0, x1, z, o)
E.ground(T.cobble(), 160, 0.4, [0, 0, 0], { parent: A });
```

### Işık ön ayarları

`day golden night interior dramatic dawn storm snow desert neonCity`
Karışım: `light: ["night", "dawn", 0.4]`

### Altyazı stilleri (`meta.capPreset`)

| Stil | Kullanım |
|---|---|
| `pop` | Tek kelime, kalın beyaz — klasik Short |
| `grup` | Üçerli grup, aktif kelime sarı — **en okunaklısı, varsayılan** |
| `kutu` | Koyu kutu içinde — karmaşık arka planda |
| `vurus` | Büyük sarı tek kelime — şok anları |
| `neon` | Neon kenarlı — gece / gizem |
| `serit` | Alt şerit — belgesel tonu |

`meta.capStyle` ile üzerine yaz (`size`, `y`, `fill`, `active`, `emFill`, `box`, `upper`…).
`*yıldızlı*` kelimeler `emFill` rengiyle çizilir.

---

## Ses — `sound.json`

```json
{
  "voice": "work/voice.wav",
  "music": { "style": "anadolu", "level_db": -15, "sting": false,
             "sections": [ {"t":0,"db":-15}, {"t":15,"db":-19}, {"t":26,"db":-12} ] },
  "duck":  { "depth_db": -10, "thr_db": -38, "attack": 0.05, "release": 0.38 },
  "sfx":   [ {"t": 0.08, "kind": "riser", "gain_db": -6} ]
}
```

**Müzik stilleri:** `mischief march mystery happy tense epic anadolu halay lofi comedy sad`
(`anadolu` hicaz makamı + bağlama tezenesi + darbuka; `halay` davul vurgulu kutlama)

**Efektler (45):** `whoosh swish pop boing thud stamp impact crash ding bell cash coin paper click
tick door footsteps splash glass magic buzz success riser sting drumroll zip typing heartbeat clock
wind rain thunder applause camera alarm siren bubble squeak slide scratch chime engine phone record gulp`

**Ducking** varsayılan açıktır: müzik konuşmanın altına iner, konuşma bitince geri yükselir.
`"duck": false` ile kapatılır.

Dinleme dosyası: `python tools/audio.py --demo <klasör>` → her stil + tüm efektler.

---

## Türkçe

- **Harf:** `i↔İ`, `ı↔I` her yerde doğru. `toUpperCase()` asla doğrudan çağrılmaz.
- **Sayı:** `.` binlik, `,` ondalık ayracıdır. `2.500` → "iki bin beş yüz", `2,5` → "iki virgül beş".
- **Ek:** ünlü uyumu (kalın/ince/yuvarlak) + ünsüz sertleşmesi (*fıstıkçı şahap*).
  `ek("kitap","DAN")` → `kitaptan`, `ek("göz","I")` → `gözü`.
- **Kesme:** özel adda korunur (`Ankara'ya`), yazıyla açılmış sayıda düşer (`bir'de` → `birde`).
- **Yazı tipi:** Nunito, `ş ğ ı İ ö ü ç` tam destekli; altyazı ölçümü Türkçe harflere göre yapılır.

---

## Hata ayıklama

| Belirti | Bak |
|---|---|
| Altyazı yok, ağız oynamıyor | `work/words.json` yok → `voice.py` çalıştır |
| "sahne yüklenemedi" | `render.py` çıktısındaki `HATA:` satırı — `story.js`'teki JS istisnası |
| Kare eksik | `render.py <proje> --resume` |
| Sahne boş / kamera boşluğa bakıyor | `focusPt` ve `cam.look` aynı sahnede mi; grup `visible` mi |
| Nesne yanlış sahnede görünüyor | Parçayı `parent:` ile o sahnenin grubuna bağla |
| Ses çok kısık/gür | `finish.py --lufs -14` (Shorts standardı) |
| `E.at()` uyarısı | Senaryoda o kelime yok; `E.B(n)` / `E.P(n)` kullan |

Her araç `--help` kabul eder. `doctor.py` eksikleri ve tek satırlık kurulum komutunu verir.

---

## Daha fazlası

| Dosya | İçerik |
|---|---|
| `kit/reference/API.md` | Tam API başvurusu: `E`, `cast.js`, `paint.js`, `captions.js`, `tr.js` |
| `kit/reference/RECIPES.md` | 14 kopyala-yapıştır tarif: kamera, konuşma, oturma, efekt, odak, ses |
| `kit/reference/TURKCE.md` | Türkçe kuralları: senaryo işaretleri, normalleştirme, ek çekimi, altyazı bölme |
| `kit/example/README.md` | Çalışan örnek projenin anlatımı, adım adım |

Yeni bir video yazmadan önce `kit/example/` projesini bir kez üret — tüm zincir 5 dakikada görünür.

---

## Gereksinimler

```
pip install numpy scipy edge-tts aiohttp playwright pillow imageio-ffmpeg
python -m playwright install chromium
```

`scipy` ve `pillow` isteğe bağlıdır (yoksa DSP FFT'ye, QA sayfası atlamaya düşer).
Sistemde `ffmpeg` varsa `imageio-ffmpeg` gerekmez.

MIT · üçüncü taraf lisansları `kit/vendor/` ve `kit/fonts/` içinde.
