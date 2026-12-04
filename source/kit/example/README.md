# Örnek proje — "Süleymaniye'nin Sabrı"

Çalışan, bitmiş bir NothingVI projesi. Kendi videonu yazmadan önce bunu bir kez üret:
komutların, dosyaların ve zamanlamanın nasıl birbirine bağlandığını 5 dakikada görürsün.

---

## Çalıştırma

```
python tools/new_project.py benim-videom
cd benim-videom
python tools/uret.py . "Süleymaniye'nin Sabrı"
```

`new_project.py` varsayılan olarak **bu örneği** kopyalar. Boş bir iskelet istiyorsan
`--bos` ekle.

veya mevcut klasörde adım adım:

```
python tools/voice.py  . --ses anlatici
python tools/audio.py  .
python tools/render.py . frames --workers 4
python tools/finish.py . "Süleymaniye'nin Sabrı"
```

Çıktı: `out/Süleymaniye_nin_Sabrı.mp4` + `.srt` + `.vtt` + `kapak.jpg` + `qa_sheet.jpg`

Ölçülen sonuç: **927 kare · 30,9 sn · 1080×1920 · 30 fps · −13,9 LUFS · tepe −1,7 dBFS**

---

## Dosyalar

| Dosya | Ne yapar |
|---|---|
| `script.txt` | 7 paragraflık Türkçe anlatım. `*vurgu*` ve `\|` durak işaretleri içerir. |
| `story.js` | 4 sahne grubu (A cami · B inşaat · C saray · D gece), 3 oyuncu, kamera, efektler. |
| `sound.json` | `anadolu` müzik stili, 5 bölüm, ducking ayarı, 11 ses efekti işareti. |

Üretim sırasında oluşanlar:

| Dosya | İçerik |
|---|---|
| `work/voice.wav` | Seslendirme (mastering uygulanmış). |
| `work/words.json` | Kelime kelime zaman damgası + vurgu bayrağı (`em`). |
| `work/phrases.json` | Cümle parçaları: süre, rol, paragraf numarası (`blok`). |
| `work/voice_report.md` | Hangi kelime nasıl okundu, hangi düzeltmeler yapıldı. |
| `work/music.wav`, `work/sfx.wav` | Koddan üretilen müzik ve efekt katmanları. |
| `out/mix.wav` | Ducking'li son miks. |
| `frames/f00000.jpg …` | Render edilen kareler. |

---

## `story.js` nasıl kurulmuş

### 1. Sahneler paragraflara bağlı

Dört sahne grubu da **`[0,0,0]`** konumunda durur; aynı anda yalnız biri `visible`:

```js
const c1 = E.B(1), c2 = E.B(2), c3 = E.B(3), c5 = E.B(5), c6 = E.B(6);
const sahne = f < c1 ? 0 : f < c2 ? 1 : f < c3 ? 2 : f < c5 ? 3 : f < c6 ? 4 : 5;

update: () => {
  göster(E.sahneA, sahne === 0 || sahne >= 4);   // açılış ve final aynı camide
  göster(E.sahneB, sahne === 1);
  göster(E.sahneC, sahne === 2);
  göster(E.sahneD, sahne === 3);
},
```

| Paragraf | Sahne | İçerik |
|---|---|---|
| 0 | A | Süleymaniye Camii — açılış kancası |
| 1 | B | İnşaat alanı, Sinan temeli atıyor |
| 2 | C | Saray, öfkeli padişah |
| 3–4 | D | Gece, temelin başında bekleyiş |
| 5–6 | A | Yeniden cami — kapanış vuruşu |

`E.B(n)` paragraf numarasından kare verdiği için `script.txt`'i düzenleyince sahne sınırları
kendiliğinden kayar. Cümle numarasına (`E.P`) bağlasaydın bir cümle eklediğinde her şey bozulurdu.

### 2. Her sahne parçası bir gruba bağlı

```js
const D = E.group(null, [0, 0, 0]);
E.ground(T.dirt("#9a8a6a"), 200, 0.18, [0, 0, 0], { parent: D });
S.campfire(1.9, 1.1, { s: 1.15, parent: D });
S.hills({ z: -120, y: -2, col: "#3d4664", n: 7, parent: D });
```

`parent` vermeyi unutursan parça sahnenin kökünde kalır ve **tüm sahnelerde görünür** —
arka plan sızıntısının tek sebebi budur.

### 3. Oyuncular

| id | Kim | Öne çıkan özellik |
|---|---|---|
| `sinan` | Mimar Sinan | `hat: "kavuk"`, sakal, `view: 0.55` üç çeyrek duruş |
| `padisah` | Padişah | `build: "stout"`, `legs: "sit"` (tahtta oturur), `face: "angry"` |
| `usta` | Taş ustası | `moustache`, `hat: "fez"`, `flip: true` ile karşıya dönük |

### 4. Zamanlama

```js
const konus = (a, b) => E.talk(f, a, b);   // yalnız bu kare aralığındaki kelimelerde ağız oynar
```

Her oyuncunun `talk` değeri kendi konuşma aralığına kısıtlanır; böylece sahnedeki ikinci kişi
diğeri konuşurken ağzını oynatmaz.

---

## Kendi videona çevirmek

1. `script.txt`'i baştan yaz. Paragraf sayısını değiştirirsen `story.js`'teki `E.B(…)`
   numaralarını da güncelle.
2. `python tools/voice.py . --ses <karakter>` çalıştır; çıktıdaki `P00 … Pnn` listesi
   (her cümlenin saniyesi, karesi ve rolü) çekim planının iskeletidir.
3. `story.js`'te sahneleri kur. Her büyük değişiklikten sonra:

   ```
   python tools/render.py . stills "0,120,300,600,900" --png --out onizleme
   python tools/sheet.py onizleme kontak.jpg 5
   ```

4. `sound.json`'daki efekt saniyelerini anlatıma göre kaydır.
5. `python tools/uret.py . "Başlık"`.

Ayrıntı için: `../reference/API.md`, `../reference/RECIPES.md`, `../reference/TURKCE.md`.
