# NothingVI · Türkçe kuralları

NothingVI'nin tamamı Türkçe için yazıldı: metin normalleştirme, seslendirme, altyazı
bölme, büyük/küçük harf ve ek uyumu. Bu dosya hangi kuralın nerede uygulandığını anlatır.

---

## 1. `script.txt` yazım biçimi

```
# Bu satır nottur, okunmaz.

Bir usta vardı. Adı Sinan'dı.
O gün *hiç kimse* ne olduğunu anlamadı.

Padişah: Kubbe neden hâlâ yükselmiyor?
[Sinan] Sabır, efendim. | Taş kendi vaktini bilir.
```

| İşaret | Etkisi |
|---|---|
| `# ...` satırı | Hiç okunmaz, nottur. |
| **Boş satır** | Paragraf (blok) ayırır → `story.js` içinde `E.B(n)` sahne sınırı. |
| `*kelime*` | O kelime vurgulanır: perde + hız + kazanç artar, altyazıda parlar (`words.json` → `em:1`). |
| `BÜYÜK KELİME` | 2 harften uzunsa otomatik vurgu sayılır; altyazıda normal yazımla görünür. Kısaltmalar (`TDV`, `MÖ`) sayı/kısaltma olarak korunur. |
| `\|` | 0,25 sn ek duraklama. `\|\|` → 0,50 sn, `\|\|\|` → 0,75 sn. |
| `Ad:` veya `[Ad]` satır başı | O satır o konuşmacının sesiyle okunur (`--konusmaci Ad=kadin`). |

Vurgu ve durak işaretleri **altyazıya ve ses dosyasına girmez**; sadece prozodi için okunur.

---

## 2. Metin → söylenen metin (`trtext.normalize`)

Altyazıda **yazdığın metin** görünür, seslendirme ise normalleştirilmiş metni okur.
İkisi `hizala()` ile kelime kelime eşleştirilir, böylece zamanlama asıl yazıma oturur.

### Sayılar
| Yazım | Okunuş |
|---|---|
| `1557` | bin beş yüz elli yedi |
| `2.500` | iki bin beş yüz (nokta = binlik ayırıcı) |
| `3,5` | üç virgül beş (virgül = ondalık) |
| `1. kubbe` | birinci kubbe (sıra sayısı) |
| `%12` | yüzde on iki |
| `12 m`, `40 kg`, `3 sn` | on iki metre, kırk kilogram, üç saniye |
| `XVI. yüzyıl` | on altıncı yüzyıl (Roma sayıları çevrilir) |
| `1557'de` | bin beş yüz elli yedide (ek, okunuşa göre uyumlanır) |

### Kısaltmalar
`vb. vs. örn. yy. m.ö. m.s. bkz. yak. dr. prof. av. sn. no. sf. bl. cad. sok. mah. apt. a.ş. ltd.`
açık hâliyle okunur. Nokta cümle sonu sayılmaz.

### Yabancı adlar
Yerleşik bir okunuş tablosu vardır (`Louvre → Luvr`, `Shakespeare → Şekspir`,
`Google → Gugıl`, `New York → Nev York`, ~110 kayıt). **Altyazıda asıl yazım kalır.**

Kendi adlarını eklemek için proje klasörüne `telaffuz.json`:

```json
{
  "Nişanyan": "Nişanyan",
  "Çengelköy": "Çengelköy",
  "Jean-Luc": "Jan Lük"
}
```

`python tools/voice.py . ` çalıştırınca hangi kelimelerin değiştirildiği `NOT:` satırlarında raporlanır.

---

## 3. Büyük/küçük harf

Türkçe'de `i → İ` ve `I → ı`. Python'un `.upper()/.lower()`'ı bunu yanlış yapar, bu yüzden
her yerde `tr_upper` / `tr_lower` kullanılır (`trtext.py` ve tarayıcı tarafında `tr.js`).

```
"İstanbul".lower()    → "i̇stanbul"   ✗  (Python)
tr_lower("İstanbul")  → "istanbul"    ✓
tr_upper("ılık")      → "ILIK"        ✓
```

Altyazılar `trUpper` ile büyütülür — `kiraz → KİRAZ`, `ılık → ILIK`.

---

## 4. Ekler (`ek()` / `TR.ek()`)

Ünlü uyumu (kalın/ince), yuvarlaklık ve ünsüz sertleşmesi (`fıstıkçı şahap`) uygulanır.

```js
TR.ek("kitap", "DAN")        // kitaptan     (p → t sertleşmesi yok, ek sertleşir)
TR.ek("göz", "I")            // gözü         (yuvarlak ince)
TR.ek("kapı", "A")           // kapıya       (ünlü çakışması → y kaynaştırma)
TR.ek("Ankara", "A", true)   // Ankara'ya    (özel ad → kesme işareti)
TR.ek("ev", "LAR")           // evler
TR.ek("yol", "DA")           // yolda
```

Tipler: `I A DA DAN IN LA LAR DIR`.

---

## 5. Cümleye bölme ve rol atama

`cumlelere_bol()` metni `.` `!` `?` `…` sonrasından böler; **çok uzun cümleleri** virgülden
nefes alınabilir parçalara ayırır (her parça ayrı sentezlenir → doğal prozodi).

`rol_ata()` her parçaya bir anlatı rolü verir, prozodi buna göre değişir:

| Rol | Nerede | Ton |
|---|---|---|
| `kanca` | İlk cümle | Hızlı, tiz, sonrası uzun duraklama |
| `zemin` | Kurulum | Hafif ağır |
| `anlatim` | Gövde | Nötr |
| `tirmanis` | "sonra, derken, birden, aniden" ile başlayan | Hızlanır, tizleşir |
| `donus` | "ama, fakat, ancak, oysa, çünkü" ile başlayan | Yavaşlar, öncesinde duraklar |
| `ters` | Sondan bir önceki ters dönüş | En uzun duraklama, en ağır |
| `vurus` | Son cümle | Ağır, tiz, yüksek |
| `soru` | `?` ile biten | Sonu yükselen |
| `vurgu` | İçinde `*...*` olan | Daha yüksek ve tiz |

Ayrıca anlatı boyunca perde yavaşça **−3,5 Hz**'e düşer; insan anlatıcıların doğal eğimi budur.

---

## 6. Nefes ve sessizlik

Her parçanın öncesine/sonrasına role göre sessizlik eklenir, uzun duraklamaların
içine **sentezlenmiş nefes** konur (filtrelenmiş gürültü + zarf; kadın/erkek için ayrı tınlar).
`--nefes 0` ile kapatılır.

---

## 7. Altyazı bölme

`captions.js` → `öbekle(words, stil)` kelime listesini öbeklere ayırır:

- `mode:"word"` → her kelime tek başına (stil `pop`, `vurus`).
- `mode:"group"` → `group` kadar kelime (stil `grup` 3, `kutu` 4, `neon` 3).
- `mode:"line"` → `maxWords` (varsayılan 9) kelimeye kadar tek satır (stil `serit`).

Öbek, sınıra gelmeden de kapanır:
- kelime `.` `!` `?` `…` ile bitiyorsa **her zaman**,
- kelime `,` `;` `:` ile bitiyorsa ve öbek neredeyse dolmuşsa.

Böylece cümle ortasında kopmayan, noktalama ile hizalı öbekler çıkar.
`satirla()` öbeği ölçülen piksel genişliğine göre satırlara böler — kelime asla ortadan
kesilmez. Vurgulu kelimeler (`words.json` içinde `em:1`) stilin `emFill` rengiyle çizilir.
Stilde `upper:true` varsa `trUpper` ile büyütülür (`kiraz → KİRAZ`, `ılık → ILIK`).

---

## 8. Türkçe kontrol listesi

- [ ] `script.txt` **UTF-8** kaydedildi mi? (Windows Not Defteri'nde "UTF-8" seç)
- [ ] Özel adların okunuşu `telaffuz.json`'a eklendi mi?
- [ ] Binlik ayırıcı nokta, ondalık virgül mü? (`2.500` ve `3,5`)
- [ ] Kesme işareti düz (`'`) mü, kıvrık (`’`) mı? İkisi de çalışır, `kesme_duzelt()` normalleştirir.
- [ ] `python tools/voice.py . --karsilastir` ile okunuş raporu bakıldı mı?
