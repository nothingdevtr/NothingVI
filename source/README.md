<div align="center">

# NothingVI

### Tek bir Türkçe metinden, tek komutla, bitmiş bir animasyonlu Short.

**Kamera yok. Mikrofon yok. Blender yok. Kurgu programı yok. Ücretli API yok.**
Karakterler, 3B dünya, seslendirme, müzik, ses efektleri ve altyazı — hepsi koddan üretilir.

[![Lisans](https://img.shields.io/badge/lisans-MIT-22c55e?style=flat-square)](LICENSE.txt)
[![Python](https://img.shields.io/badge/python-3.9%2B-3776ab?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![three.js](https://img.shields.io/badge/three.js-r160-000000?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![Türkçe](https://img.shields.io/badge/T%C3%BCrk%C3%A7e-%25100-e30a17?style=flat-square)](kit/reference/TURKCE.md)
[![API ücreti](https://img.shields.io/badge/API%20%C3%BCcreti-0%20%E2%82%BA-0ea5e9?style=flat-square)](#seslendirme--işin-kalbi)
[![Claude Skill](https://img.shields.io/badge/Claude-Skill-d97757?style=flat-square)](#claude-skill-olarak-kurulum)

<img src="docs/hero.jpg" alt="NothingVI ile üretilmiş kareler" width="100%">

<sub>Yukarıdaki karelerin hepsi — binalar, kubbeler, çini duvar, karakterler, gölgeler, altyazılar —
hiçbir görsel varlık kullanılmadan, yalnızca kodla üretildi.</sub>

</div>

---

## Ne yapar?

`script.txt` dosyasına Türkçe bir hikâye yazarsın. Tek komut çalıştırırsın. Elinde
**YouTube Shorts / Reels / TikTok'a yüklenmeye hazır, 1080×1920, altyazılı, müzikli,
seslendirilmiş bir MP4** olur.

```
script.txt  ──▶  python tools/uret.py . "Video Başlığı"  ──▶  out/Video_Basligi.mp4
                                                                out/Video_Basligi.srt
                                                                out/kapak.jpg
```

Aradaki her şeyi NothingVI yapar:

<table>
<tr><td width="33%" valign="top">

### 🎙️ Seslendirir
Metni Türkçe prozodi kurallarıyla analiz eder, her cümleye anlatı rolü atar,
nefes efekti ekler, stüdyo zinciriyle masterlar.

</td><td width="33%" valign="top">

### 🎬 Sahneyi kurar
82 hazır sahne parçası, 38 yüz ifadesi, 43 kol pozu, 43 prosedürel doku ile
3B dünyayı kurar ve kare kare render eder.

</td><td width="33%" valign="top">

### 🎵 Müziği besteler
11 müzik stili (hicaz, kürdi makamları dahil) ve 45 ses efekti —
hepsi sentezlenir, örnek dosya yok.

</td></tr>
</table>

---

## 60 saniyede başla

```bash
# 1 · Gereksinimler
pip install numpy scipy edge-tts aiohttp playwright pillow imageio-ffmpeg
python -m playwright install chromium

# 2 · Ortam kontrolü (eksik varsa tek satırlık kurulum komutunu söyler)
python kit/tools/doctor.py

# 3 · Yeni proje (çalışan örnekle birlikte gelir)
python kit/tools/new_project.py benim-videom
cd benim-videom

# 4 · script.txt'i kendi hikâyenle değiştir, sonra:
python tools/uret.py . "Benim Videom"
```

Bitti. `out/` klasöründe MP4, SRT, VTT, kapak görseli ve kalite kontrol sayfası seni bekliyor.

---

## Üretim hattı

```mermaid
flowchart LR
    A["script.txt<br/>Türkçe senaryo"] --> B["voice.py<br/>seslendirme"]
    B --> C["words.json<br/>phrases.json"]
    B --> D["voice.wav"]
    C --> E["story.js<br/>sahne · kamera · oyuncular"]
    D --> F["audio.py<br/>müzik + SFX + ducking"]
    E --> G["render.py<br/>paralel · headless Chromium"]
    F --> H["mix.wav"]
    G --> I["frames/*.jpg"]
    H --> J["finish.py"]
    I --> J
    J --> K["MP4 + SRT + VTT<br/>kapak + QA sayfası"]
```

Zamanlamanın tamamı **seslendirmeden** gelir. `voice.py` her kelimenin başlangıç ve bitiş
saniyesini ölçer; `story.js` sahneleri bu zamanlara bağlar. Yani senaryoyu düzenlediğinde
sahne geçişleri, ağız hareketleri ve altyazılar kendiliğinden yerine oturur.

---

## Seslendirme — işin kalbi

Çoğu "metinden video" aracı ya ücretli bir API'ye bağlanır ya da o tanıdık, düz, robot
sesini kullanır. NothingVI üçüncü bir yol izler: **ücretsiz nöral sesi alır ve etrafına
gerçek bir anlatıcı mühendisliği kurar.**

| Katman | Ne yapar |
|---|---|
| **Türkçe normalleştirme** | `2.500` → "iki bin beş yüz" · `XVI. yy.` → "on altıncı yüzyıl" · `%12` → "yüzde on iki" · `1557'de` → "bin beş yüz elli yedide" · `Louvre` → "Luvr" (altyazıda özgün yazım kalır) |
| **Prozodi yönetmeni** | Her cümleye anlatı rolü atar — `kanca`, `zemin`, `anlatım`, `tırmanış`, `dönüş`, `ters`, `vuruş`, `soru`, `vurgu` — ve role göre hızı, perdeyi, öncesi/sonrası sessizliği ayarlar |
| **Perde düşüşü** | İnsan anlatıcıların doğal *declination*'ı: metin ilerledikçe perde kademeli iner |
| **Nefes motoru** | Uzun duraklamalara **sentezlenmiş nefes** koyar — filtrelenmiş gürültü + hareketli formant tepesi + zarf, kadın/erkek için ayrı tını |
| **Cümle bazlı sentez** | Her cümle ayrı istekle sentezlenir → her cümlenin kendi hızı ve perdesi olur. Tek parça sentezde bu imkânsızdır |
| **Vurgu** | `*kelime*` yazdığın kelime +2,2 dB kazanır, 3,1 kHz tepe filtresinden geçer, 25 ms çapraz geçişle yerleştirilir ve altyazıda farklı renkle parlar |
| **Mastering** | HPF 78 Hz → çamur/burunsuluk EQ → varlık + hava → de-esser → iki kademeli kompresör → tüp doyumu → erken yansımalar → −16 LUFS → −1,5 dB limiter |
| **Hizalama** | Kelime zaman damgaları **ölçülür, tahmin edilmez** (`WordBoundary`) — altyazı sese milimetrik oturur |

```bash
python tools/voice.py . --ses belgesel --hedef-sure 32
python tools/voice.py . --karsilastir    # düz TTS ↔ NothingVI zinciri: yan yana dinle
python tools/voice.py --sesler           # 9 anlatıcı karakteri
```

**Çok sesli anlatım** — senaryoda satır başına `Padişah:` ya da `[Sinan]` yaz, sonra bağla:

```bash
python tools/voice.py . --konusmaci Padisah=yasli --konusmaci Sinan=belgesel
```

> Motor sırası: `edge-tts` (Microsoft nöral, ücretsiz, anahtarsız) → `piper` (yerel) → Windows SAPI.
> Hiçbiri yoksa açıkça söyler, sessizce bozulmaz.

---

## Görsel sistem

Hiçbir model, doku ya da sprite dosyası yok. Her şey çalışma anında üretilir.

### 38 yüz ifadesi
<img src="docs/yuzler.jpg" alt="38 yüz ifadesi" width="100%">

### 43 kol pozu
<img src="docs/kollar.jpg" alt="43 kol pozu" width="100%">

### 25 şapka · 13 saç · 6 vücut tipi · 40 obje
<img src="docs/sapkalar.jpg" alt="Şapkalar" width="100%">
<img src="docs/objeler.jpg" alt="Elde tutulan objeler" width="100%">

Üstüne **11 bacak pozu** (yürüme, koşma, oturma, diz çökme, düşme…), **35 çizgi film efekti**
(duman, kıvılcım, şimşek, konfeti, kalp, yıldız…) ve `st.view` ile sürekli **ön → üç çeyrek →
profil** dönüşü. Profilde burun çıkar, uzak göz kaybolur, kulak belirir.

### Render hattı

Her kare, başsız Chromium içinde şu aşamalardan geçer:

```
renk (MSAA 4×) → normal + derinlik → mürekkep kenar + renk düzeltme (ACES)
  → bloom (parlak geçiş + ¼ çözünürlükte ayrılabilir bulanıklık)
  → alan derinliği (40 örnekli altın açı)
  → 2B katman (altyazı, balon, geçiş)
```

`renderFrame(f)` **saf bir fonksiyondur** — aynı kare numarası her zaman aynı görüntüyü verir.
Bu sayede render, ayrı işlemlere bölünerek paralelleştirilebilir:

```bash
python tools/render.py . frames --workers 4         # 4 paralel işlem
python tools/render.py . frames --resume            # yarıda kalanı tamamla
python tools/render.py . stills "0,120,300" --png   # hızlı önizleme kareleri
```

### Altyazı
6 hazır stil: `pop` · `grup` · `kutu` · `vurus` · `neon` · `serit`. Hepsi Türkçe hece sayısına
göre bölünür, kelimeyi ortadan kesmez, `i→İ` / `ı→I` kurallarını doğru uygular ve vurgulu
kelimeleri ayrı renkle çizer.

---

## Ses tasarımı

Müziğin tamamı kodla sentezlenir — örnek kütüphanesi, telif sorusu, indirme yok.

| | |
|---|---|
| **11 stil** | `anadolu` (hicaz makamı, bağlama tezenesi, darbuka) · `halay` · `mystery` · `epic` · `tense` · `happy` · `march` · `mischief` · `lofi` · `comedy` · `sad` |
| **45 efekt** | whoosh, çarpma, zil, para, kâğıt, kapı, ayak sesi, cam, alkış, siren, kalp atışı, gök gürültüsü… |
| **Ducking** | Kontrol hızında (200 Hz) asimetrik zarf takibi ile müzik konuşmanın altına iner, konuşma biter bitmez geri yükselir |
| **Bölümler** | Anlatının ritmine göre müzik seviyesi zamanla değişir |
| **Ölçüm** | K-ağırlıklı LUFS (ITU-R BS.1770), gerçek tepe limitleme, Shorts için −14 LUFS hedefi |

```bash
python tools/audio.py --demo dinleme   # tüm stiller + tüm efektler, dinlenebilir dosyalar
```

---

## Türkçe desteği

Bu proje Türkçe için yazıldı, Türkçeye çevrilmedi.

```js
TR.ek("kitap", "DAN")        // kitaptan     — ünsüz sertleşmesi
TR.ek("göz", "I")            // gözü         — yuvarlak ince ünlü uyumu
TR.ek("kapı", "A")           // kapıya       — kaynaştırma harfi
TR.ek("Ankara", "A", true)   // Ankara'ya    — özel adda kesme işareti
TR.sayiYaz(2500)             // iki bin beş yüz
trUpper("ılık")              // ILIK         — Python/JS'in yanlış yaptığı yer
```

- **Harf:** `i↔İ`, `ı↔I` her yerde doğru. Ham `toUpperCase()` hiçbir yerde çağrılmaz.
- **Sayı:** `.` binlik, `,` ondalık ayracı — Türkçe yazım kuralına göre.
- **Ek:** ünlü uyumu (kalın/ince/yuvarlak) + ünsüz sertleşmesi (*fıstıkçı şahap*).
- **Yazı tipi:** Nunito, `ş ğ ı İ ö ü ç` tam destekli; altyazı genişliği Türkçe harflere göre ölçülür.
- **Telaffuz sözlüğü:** `telaffuz.json` ile kendi özel adlarını ekle — altyazıda özgün yazım korunur.

Ayrıntı: [`kit/reference/TURKCE.md`](kit/reference/TURKCE.md)

---

## Senaryo işaretleri

```
# Bu satır nottur, okunmaz.

Bin beş yüz elli yedi yılında *tek bir* usta vardı.
Onun sırrı | sabırdı. Bugün bile 2.500 taş yerinde duruyor.

Padişah: Peki bu nasıl olmuş olabilir?
[Sinan] Sabır, efendim. || Taş kendi vaktini bilir.
```

| İşaret | Etkisi |
|---|---|
| **Boş satır** | Paragraf ayırır → `story.js` içinde `E.B(n)` sahne sınırı |
| `*kelime*` | Vurgu: perde + hız + kazanç artar, altyazıda parlar |
| `BÜYÜK KELİME` | Otomatik vurgu (altyazıda normal yazımla görünür) |
| `\|` | 0,25 sn duraklama · `\|\|` 0,50 sn · `\|\|\|` 0,75 sn |
| `Ad:` / `[Ad]` | O satırı başka bir sesle okutur |
| `# ...` | Not satırı, hiç okunmaz |

---

## Sahne yazımı

```js
export const meta = { fps: 30, tail: 0.9, capPreset: "grup" };

export async function build(E) {
  const { S, T } = E;
  const A = E.group(null, [0, 0, 0]);                       // sahne grubu
  E.ground(T.cobble(), 160, 0.4, [0, 0, 0], { parent: A });
  S.mosque(0, -12, { w: 14, parent: A });
  S.hills({ z: -90, parent: A });
  E.actor("sinan", { skin: "#edc9a0", shirt: "#4a6b8a",
                     beard: "#4a3828", hat: "kavuk" }, { h: 2.2 });
  E.sahneA = A;
}

export function frame(f, E) {
  const { X } = E;
  const i = E.idle(f, 1);
  return {
    light: "golden",
    cam: E.camAt(f, [
      { f: 0,       pos: [0, 3.0, 9], look: [0, 2.0, 0], fov: 42 },
      { f: E.B(1),  pos: [0, 2.3, 4], look: [0, 1.8, 0], fov: 36 },
    ], { creep: 0.1 }),
    actors: [{ id: "sinan", pos: [0, 0, -1.5], st: {
      face: "determined", view: 0.55, arms: "think",
      talk: E.talk(f), blink: E.blink(f, 1), ...i } }],
    dof: { focus: [0, 1.7, -1.5], amount: 3.4 },
    fx: [{ kind: "parilti", t: X.span(f, 90, 140), pos: [0.8, 2.6, -1], size: 0.9 }],
    transition: { kind: "ink", t: X.span(f, E.B(1) - 8, E.B(1) + 8) },
    update: () => { E.sahneA.visible = f < E.B(1); },
  };
}
```

`frame(f, E)` saf olmalı — aynı `f` her zaman aynı kareyi vermeli. Paralel render buna dayanır.

📖 Tam API: [`kit/reference/API.md`](kit/reference/API.md) · 14 hazır tarif: [`kit/reference/RECIPES.md`](kit/reference/RECIPES.md)

---

## Örnek proje

Depo, çalışan ve bitmiş bir projeyle geliyor: **"Süleymaniye'nin Sabrı"** — 7 paragraf,
4 sahne, 3 oyuncu, 30,9 saniye.

<img src="docs/kareler.jpg" alt="Örnek videonun kare dökümü" width="100%">

```
927 kare · 30,90 sn · 1080×1920 · 30 fps · 37,6 MB
ses: −13,9 LUFS · gerçek tepe −1,7 dBFS · donma yok · siyah kare yok
altyazı: SRT + VTT, 60 kelime
```

Anlatımı: [`kit/example/README.md`](kit/example/README.md)

---

## Komut başvurusu

| Komut | İş |
|---|---|
| `doctor.py` | Ortam denetimi; eksik varsa kurulum komutunu verir |
| `new_project.py <klasör>` | Yeni proje (`--bos` ile boş iskelet) |
| `voice.py <proje>` | Seslendirme + kelime zamanları + rapor |
| `audio.py <proje>` | Müzik + efekt + ducking + miks |
| `render.py <proje> frames` | Kareleri render eder (`--workers`, `--resume`, `--scale`) |
| `render.py <proje> stills "0,120"` | Tek tek önizleme kareleri |
| `finish.py <proje> "Başlık"` | MP4 + SRT + VTT + kapak + QA sayfası |
| `uret.py <proje> "Başlık"` | Hepsi, tek komutta (`--atla`, `--scale`, `--ses`…) |
| `sheet.py <klasör> <çıktı.jpg>` | Kontak sayfası |
| `timing.py <proje>` | Dışarıdan gelen bir seslendirmeyi kelime kelime hizalar |

Her komut `--help` kabul eder.

---

## Proje yapısı

```
kit/
├── engine/
│   ├── engine.js      Render hattı, 10 ışık ön ayarı, kamera, parçacık, geçiş
│   ├── cast.js        Karakter çizimi: 38 yüz, 43 kol, 25 şapka, 40 obje
│   ├── sets.js        82 hazır sahne parçası
│   ├── paint.js       43 prosedürel doku (çini, kilim, tuğla, mermer, kar…)
│   ├── captions.js    Altyazı motoru, 6 stil
│   ├── tr.js          Tarayıcı tarafı Türkçe
│   └── index.html     Render sayfası
├── tools/             10 Python aracı (yukarıdaki tablo)
├── example/           Çalışan örnek proje
├── reference/         API.md · RECIPES.md · TURKCE.md
├── fonts/             Nunito (OFL)
└── vendor/            three.js r160 (MIT)
```

---

## Claude Skill olarak kurulum

NothingVI aynı zamanda bir **Claude Skill**'dir. Kurduktan sonra Claude'a
`/nothing` yazarak ya da sadece "animasyon short yap" diyerek kullanabilirsin —
senaryoyu da Claude yazar.

**Claude.ai** — hazır paketi yükle:
*Ayarlar → Capabilities → Skills → Upload skill* → `nothing-skill-v1.0.0.zip`

**Claude Code** — kişisel skill klasörüne aç:

```bash
unzip -o nothing-skill-v1.0.0.zip -d ~/.claude/skills      # macOS / Linux
```
```powershell
Expand-Archive nothing-skill-v1.0.0.zip "$env:USERPROFILE\.claude\skills" -Force
```

Paketi kaynaktan kendin kurmak istersen:

```bash
python paketle.py        # -> ../release/nothing-skill-v1.0.0.zip
```

---

## Gereksinimler

| | |
|---|---|
| **Zorunlu** | Python 3.9+ · `numpy` · `edge-tts` · `aiohttp` · `playwright` (+ chromium) · `ffmpeg` |
| **İsteğe bağlı** | `scipy` (yoksa DSP FFT'ye düşer) · `pillow` (yoksa QA sayfası atlanır) · `imageio-ffmpeg` (sistemde ffmpeg varsa gerekmez) |
| **Platform** | Windows · macOS · Linux |
| **GPU** | Gerekmez; varsa render hızlanır (`--cpu` ile zorla yazılım render) |

---

## Sık karşılaşılanlar

| Belirti | Çözüm |
|---|---|
| Altyazı yok, ağız oynamıyor | `work/words.json` yok → `voice.py` çalıştır |
| Sahne boş, kamera boşluğa bakıyor | `focusPt` ve `cam.look` aynı sahnede mi; grup `visible` mi |
| Nesne yanlış sahnede görünüyor | Parçaya `parent:` vermeyi unutmuşsun — sahnenin kökünde kaldı |
| Kare eksik | `render.py <proje> --resume` |
| Ses çok kısık / gür | `finish.py --lufs -14` (Shorts standardı) |
| `E.at()` uyarısı | Senaryoda o kelime yok; `E.B(n)` / `E.P(n)` kullan |

---

## Teşekkür

NothingVI, **Burak Özer (@burakozerweb)**'in geliştirdiği **cizgi-short** projesi temel
alınarak genişletildi. Motorun çekirdek fikri — karakterleri
Canvas-2B kart, dünyayı toon gölgeli three.js sahnesi olarak kurup başsız tarayıcıda kare kare
render etmek — onun eseridir. Teşekkürler.

Bu sürümün eklediği başlıca şeyler: tamamen otomatik Türkçe seslendirme hattı (prozodi
yönetmeni, nefes motoru, mastering, kelime hizalama), 82 parçalık sahne kütüphanesi, 6 altyazı
stili, 11 müzik stili + 45 efektli ses motoru, paralel render, kalite kontrol araçları ve
Türkçe dil katmanı.

## Lisans

MIT — bkz. [LICENSE.txt](LICENSE.txt). Krediyi koruyun.
Üçüncü taraf: three.js r160 (MIT) · Nunito (SIL OFL 1.1).

Seslendirme `edge-tts` üzerinden Microsoft Azure nöral seslerini kullanır (ücretsiz, anahtarsız).

---

<div align="center">

### In English

**NothingVI** turns a single Turkish text file into a finished vertical (9:16) animated short —
narration, characters, 3D scenes, music, sound effects and word-level captions, all generated
from code. No video-generation AI, no Blender, no video editor, no microphone, no paid API.

Characters are Canvas-2D "cardboard cards" in a toon-shaded three.js world, rendered frame by
frame in headless Chromium. Narration uses free Microsoft neural voices wrapped in a prosody
director, a breath synthesiser and a full mastering chain, with ground-truth word timestamps
driving lip-sync, captions and scene cuts. Music is synthesised from scratch across 11 styles,
including Turkish *hicaz* and *kürdi* modes.

Everything — including the Turkish linguistics (vowel harmony, consonant hardening, i/ı casing,
number-to-word conversion) — is written for Turkish from the ground up.

```bash
python kit/tools/new_project.py my-video && cd my-video
python tools/uret.py . "My Video"
```

</div>
