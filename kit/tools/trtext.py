#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""NothingVI · Türkçe metin motoru.

Üç iş yapar:
  1) NORMALİZASYON  — rakam, kısaltma, birim, tarih, para, Roma rakamı → okunabilir Türkçe.
  2) TELAFFUZ       — yabancı özel adları Türkçe okunuşuyla yeniden yazar (altyazı aslını korur).
  3) PROZODİ        — metni cümlelere böler, her cümleye bir rol verir (kanca / tırmanış /
                      dönüş / ters köşe) ve rolüne göre hız-perde-duraklama çıkarır.

Seslendirme (voice.py) ve zamanlama (timing.py) bu modülü paylaşır.
Hiçbir dış servise bağlı değildir.
"""
import json
import os
import re
import unicodedata

# ---------------------------------------------------------------- harf işleri
UP = {"i": "İ", "ı": "I", "ğ": "Ğ", "ü": "Ü", "ş": "Ş", "ö": "Ö", "ç": "Ç"}
LO = {"İ": "i", "I": "ı", "Ğ": "ğ", "Ü": "ü", "Ş": "ş", "Ö": "ö", "Ç": "ç"}
VOWELS = "aeıioöuüâîû"
BACK = "aıouâû"
ROUND = "oöuü"
HARD = "pçtkfhsş"


def tr_upper(s):
    return "".join(UP.get(c, c) for c in str(s)).upper()


def tr_lower(s):
    return "".join(LO.get(c, c) for c in str(s)).lower()


def hece_sayisi(w):
    return max(1, sum(1 for c in tr_lower(w) if c in VOWELS))


def hecele(word):
    """Kaba ama güvenilir Türkçe hece bölme (zamanlama ve ağız hareketi için)."""
    w = str(word)
    low = tr_lower(w)
    idx = [i for i, c in enumerate(low) if c in VOWELS]
    if len(idx) <= 1:
        return [w]
    cuts = []
    for k in range(len(idx) - 1):
        a, b = idx[k], idx[k + 1]
        gap = b - a - 1
        cuts.append(b - gap if gap <= 1 else b - 1)
    out, p = [], 0
    for c in cuts:
        out.append(w[p:c])
        p = c
    out.append(w[p:])
    return [s for s in out if s]


def son_unlu(w):
    s = tr_lower(w)
    for c in reversed(s):
        if c in VOWELS:
            return c
    return "a"


def ek(word, tip="DA", kesme=True):
    """Ünlü uyumuna göre ek: ek('Ankara','DA') -> Ankara'da"""
    w = str(word).strip()
    if not w:
        return w
    son = tr_lower(w[-1])
    v = son_unlu(w)
    kalin, yuv = v in BACK, v in ROUND
    sert = son in HARD
    unlu = son in VOWELS
    a = "a" if kalin else "e"
    i = ("u" if yuv else "ı") if kalin else ("ü" if yuv else "i")
    t = tr_upper(tip)
    s = {
        "DA": ("t" if sert else "d") + a,
        "DAN": ("t" if sert else "d") + a + "n",
        "A": ("y" if unlu else "") + a,
        "I": ("y" if unlu else "") + i,
        "IN": ("n" if unlu else "") + i + "n",
        "LA": ("y" if unlu else "") + "l" + a,
        "DIR": ("t" if sert else "d") + i + "r",
        "LAR": "l" + a + "r",
    }.get(t, tip)
    return w + ("'" if kesme else "") + s


# ---------------------------------------------------------------- sayı → yazı
BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"]
ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"]
BASAMAK = ["", "bin", "milyon", "milyar", "trilyon", "katrilyon"]
SIRA = {"bir": "birinci", "iki": "ikinci", "üç": "üçüncü", "dört": "dördüncü", "beş": "beşinci",
        "altı": "altıncı", "yedi": "yedinci", "sekiz": "sekizinci", "dokuz": "dokuzuncu",
        "on": "onuncu", "yirmi": "yirminci", "otuz": "otuzuncu", "kırk": "kırkıncı",
        "elli": "ellinci", "altmış": "altmışıncı", "yetmiş": "yetmişinci", "seksen": "sekseninci",
        "doksan": "doksanıncı", "yüz": "yüzüncü", "bin": "bininci", "milyon": "milyonuncu",
        "milyar": "milyarıncı", "sıfır": "sıfırıncı"}


def _uclu(n, grup):
    s = ""
    y, o, b = n // 100, (n % 100) // 10, n % 10
    if y:
        s += ("" if y == 1 else BIRLER[y] + " ") + "yüz "
    if o:
        s += ONLAR[o] + " "
    if b:
        s += BIRLER[b] + " "
    if grup == 1 and n == 1:
        s = ""                                   # "bin", "bir bin" değil
    return s


_BINLIK = re.compile(r"^-?\d{1,3}(?:[.\s]\d{3})+$")


def _sayiya(s):
    """Türkçe yazımı çözer: '.' ve boşluk binlik ayracı, ',' ondalık ayraç."""
    s = str(s).strip()
    if _BINLIK.match(s):
        s = s.replace(".", "").replace(" ", "")
    else:
        s = s.replace(" ", "")
        if s.count(".") > 1:
            s = s.replace(".", "")
    return float(s.replace(",", "."))


def sayi_yaz(n):
    """1911 -> 'bin dokuz yüz on bir'  ·  2.500 -> 'iki bin beş yüz'"""
    try:
        n = int(round(_sayiya(n)))
    except Exception:
        return str(n)
    if n == 0:
        return "sıfır"
    neg, n = n < 0, abs(n)
    gruplar = []
    while n > 0:
        gruplar.append(n % 1000)
        n //= 1000
    s = ""
    for i in range(len(gruplar) - 1, -1, -1):
        if not gruplar[i]:
            continue
        s += _uclu(gruplar[i], i) + (BASAMAK[i] + " " if BASAMAK[i] else "")
    return (("eksi " if neg else "") + s).strip()


def sira_yaz(n):
    """3 -> 'üçüncü'  ·  19 -> 'on dokuzuncu'"""
    s = sayi_yaz(n)
    parts = s.split()
    if not parts:
        return s
    parts[-1] = SIRA.get(parts[-1], parts[-1] + "inci")
    return " ".join(parts)


def ondalik_yaz(s):
    """'3,5' -> 'üç virgül beş'  ·  '2.500' -> 'iki bin beş yüz'  ·  '0,25' -> 'sıfır virgül yirmi beş'"""
    s = str(s).strip()
    if _BINLIK.match(s):                      # saf binlik gruplaması: ondalık yok
        return sayi_yaz(s)
    a, _, b = s.partition(",")
    if not b:
        return sayi_yaz(a)
    tam = sayi_yaz(a if a else "0")
    kesir = sayi_yaz(b) if not b.startswith("0") else " ".join(sayi_yaz(c) for c in b)
    return tam + " virgül " + kesir


ROMA = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}


def roma_cevir(s):
    s = s.upper()
    if not s or any(c not in ROMA for c in s):
        return None
    t, prev = 0, 0
    for c in reversed(s):
        v = ROMA[c]
        t = t - v if v < prev else t + v
        prev = max(prev, v)
    return t if 0 < t < 4000 else None


# ---------------------------------------------------------------- kısaltma / birim
BIRIMLER = {
    "km": "kilometre", "m": "metre", "cm": "santimetre", "mm": "milimetre", "mt": "metre",
    "kg": "kilogram", "gr": "gram", "g": "gram", "ton": "ton", "lt": "litre", "l": "litre",
    "sn": "saniye", "dk": "dakika", "sa": "saat", "yy": "yüzyıl",
    "km²": "kilometrekare", "m²": "metrekare", "kmh": "kilometre hızla",
    "tl": "lira", "₺": "lira", "$": "dolar", "€": "avro", "£": "sterlin",
    "°c": "santigrat derece", "°": "derece", "%": "yüzde",
}
KISALTMALAR = {
    "vb.": "ve benzeri", "vs.": "vesaire", "örn.": "örneğin", "yy.": "yüzyıl",
    "m.ö.": "milattan önce", "m.s.": "milattan sonra",
    "bkz.": "bakınız", "yak.": "yaklaşık", "dr.": "doktor", "prof.": "profesör",
    "av.": "avukat", "sn.": "sayın", "no.": "numara", "sf.": "sayfa", "bl.": "bölüm",
    "cad.": "caddesi", "sok.": "sokak", "mah.": "mahallesi", "apt.": "apartmanı",
    "a.ş.": "anonim şirketi", "ltd.": "limited",
}
# Türkçe seslendirmenin yanlış okuduğu yabancı adlar → okunduğu gibi yazım.
# Altyazıda ASIL yazım görünür; sadece seslendirme bu tabloyu kullanır.
TELAFFUZ = {
    "louvre": "Luvr", "mona lisa": "Mona Liza", "vincenzo": "Vinçenzo", "peruggia": "Peruca",
    "picasso": "Pikasso", "da vinci": "da Vinçi", "leonardo": "Leonardo",
    "new york": "Nev York", "washington": "Vaşington", "california": "Kaliforniya",
    "michigan": "Mişigan", "chicago": "Şikago", "seattle": "Siatıl", "houston": "Hiyuston",
    "google": "Gugıl", "youtube": "Yutub", "facebook": "Feysbuk", "twitter": "Tivitır",
    "instagram": "İnstagram", "microsoft": "Maykrosoft", "apple": "Epıl", "amazon": "Amazon",
    "tesla": "Tesla", "netflix": "Netfliks", "spotify": "Spotifay", "tiktok": "Tiktok",
    "shakespeare": "Şekspir", "einstein": "Aynştayn", "newton": "Nivtın", "darwin": "Darvin",
    "edison": "Edisın", "churchill": "Çörçil",
    "napoleon": "Napolyon", "napoléon": "Napolyon", "caesar": "Sezar", "julius": "Yulius",
    "cleopatra": "Kleopatra", "alexander": "Aleksandır", "gutenberg": "Gutenberg",
    "versailles": "Versay", "marseille": "Marsilya", "bordeaux": "Bordo", "cannes": "Kan",
    "champs": "Şanz", "élysées": "Elize", "montmartre": "Monmartr", "seine": "Sen",
    "london": "Landın", "liverpool": "Liverpul", "manchester": "Mençestır",
    "edinburgh": "Edinbıra", "greenwich": "Grinniç", "thames": "Temz",
    "münchen": "Münih", "köln": "Köln", "frankfurt": "Frankfurt", "zürich": "Zürih",
    "geneva": "Cenevre", "venezia": "Venedik", "firenze": "Floransa", "milano": "Milano",
    "barcelona": "Barselona", "madrid": "Madrid", "sevilla": "Sevilya",
    "rio de janeiro": "Riyo dö Janeyro", "buenos aires": "Buenos Ayres",
    "tokyo": "Tokyo", "kyoto": "Kiyoto", "beijing": "Pekin", "shanghai": "Şanghay",
    "bruce": "Brus", "james": "Ceyms", "john": "Con", "george": "Corc", "william": "Vilyım",
    "charles": "Çarlz", "richard": "Riçırd", "robert": "Robırt", "thomas": "Tomıs",
    "michael": "Maykıl", "david": "Deyvid", "steve": "Stiv", "jobs": "Cobs",
    "jeff": "Cef", "bezos": "Bezos", "elon": "İlon", "musk": "Mask",
    "sapiens": "Sapiyens", "homo": "Homo", "titanic": "Titanik", "apollo": "Apollo",
    "nasa": "Nasa", "cern": "Sern", "fbi": "Ef Bi Ay", "cia": "Si Ay Ey",
    "nba": "En Bi Ey", "fifa": "Fifa", "uefa": "Uefa", "ufo": "U F O",
    "wifi": "vayfay", "email": "imeyl", "online": "onlayn", "offline": "oflayn",
    "selfie": "selfi", "laptop": "laptop", "podcast": "podkast", "stream": "istrim",
}
AY = {"ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos",
      "eylül", "ekim", "kasım", "aralık"}


def telaffuz_yukle(proj=None):
    """Projedeki telaffuz.json varsa tabloyu genişletir (kullanıcı kendi adlarını ekleyebilir)."""
    tab = dict(TELAFFUZ)
    if not proj:
        return tab
    p = os.path.join(proj, "telaffuz.json")
    if os.path.exists(p):
        try:
            with open(p, encoding="utf-8") as fh:
                for k, v in json.load(fh).items():
                    tab[tr_lower(k)] = v
        except Exception:
            pass
    return tab


# ---------------------------------------------------------------- kesme işareti / ek uyumu
# Ek kalıbı -> ek türü. Rakam yazıya çevrilince ek, yeni kelimeye göre yeniden kurulur:
#   "1911'de" -> "bin dokuz yüz on bir" + DA -> "bin dokuz yüz on birde"
#   "500 TL'ye" -> "beş yüz lira" + A      -> "beş yüz liraya"
_EK_KALIP = [
    (re.compile(r"^(?:n?[ıiuü]n)$"), "IN"),
    (re.compile(r"^[dt][ae]n$"), "DAN"),
    (re.compile(r"^[dt][ae]$"), "DA"),
    (re.compile(r"^[dt][ıiuü]r$"), "DIR"),
    (re.compile(r"^y?l[ae]r$"), "LAR"),
    (re.compile(r"^y?l[ae]$"), "LA"),
    (re.compile(r"^y?[ıiuü]$"), "I"),
    (re.compile(r"^y?[ae]$"), "A"),
]
# Yazıyla yazılmış sayılar kesme almaz; özel adlar alır.
_APOSTROF_RE = re.compile(r"([\wğüşöçıİĞÜŞÖÇâîû]+)'([a-zçğıöşü]{1,4})(?![\wğüşöçıİĞÜŞÖÇ])")


def kesme_duzelt(t):
    """Kesme işaretli ekleri yeni kelimeye göre düzeltir, gereksiz kesmeyi atar."""
    def fix(m):
        kok, son = m.group(1), m.group(2)
        tip = next((v for rx, v in _EK_KALIP if rx.match(son)), None)
        if not tip:
            return m.group(0)
        ozel = kok[:1] == tr_upper(kok[:1]) and not kok[:1].isdigit()
        return ek(kok, tip, kesme=ozel)
    return _APOSTROF_RE.sub(fix, t)


def cumle_bas_buyut(t):
    """Cümle başlarını büyük harfe çevirir (normalizasyon küçültmüş olabilir)."""
    def up(m):
        return m.group(1) + tr_upper(m.group(2)[:1]) + m.group(2)[1:]
    t = re.sub(r"(^|[\.\!\?…]\s+)([a-zçğıöşü])", lambda m: m.group(1) + tr_upper(m.group(2)), t)
    return t


# ---------------------------------------------------------------- normalizasyon
_SAYI_RE = re.compile(r"\d[\d\.\s]*\d|\d")


def _oku_sayi_grubu(m):
    s = m.group(0).replace(".", "").replace(" ", "")
    return sayi_yaz(s)


def normalize(text, telaffuz=None, log=None):
    """Metni seslendirilebilir Türkçeye çevirir. log listesine yapılan değişiklikleri yazar."""
    tab = telaffuz if telaffuz is not None else TELAFFUZ
    t = unicodedata.normalize("NFC", str(text))
    note = log.append if log is not None else (lambda *a: None)

    def rep(pat, fn, flags=0):
        nonlocal t
        def wrap(m):
            out = fn(m)
            if out != m.group(0):
                note((m.group(0), out))
            return out
        t = re.sub(pat, wrap, t, flags=flags)

    # 1) telaffuz tablosu (önce iki kelimelikler)
    for k in sorted(tab, key=len, reverse=True):
        if not k.strip():
            continue
        pat = r"(?<![\wğüşöçıİĞÜŞÖÇ])" + re.escape(k) + r"(?![\wğüşöçıİĞÜŞÖÇ])"
        rep(pat, lambda m, v=tab[k]: v, re.IGNORECASE)

    # 2) kısaltmalar (hem başta hem sonda sınır: "msn" gibi kelimeler bozulmasın)
    for k, v in sorted(KISALTMALAR.items(), key=lambda kv: -len(kv[0])):
        rep(r"(?<![\wğüşöçıİĞÜŞÖÇ])" + re.escape(k) + r"(?![\wğüşöçıİĞÜŞÖÇ])",
            lambda m, v=v: v, re.IGNORECASE)

    # 3) saat  14:30 -> on dört otuz
    rep(r"\b([01]?\d|2[0-3]):([0-5]\d)\b",
        lambda m: sayi_yaz(m.group(1)) + (" " + sayi_yaz(m.group(2)) if m.group(2) != "00" else ""))

    # 4) yüzde  %40 -> yüzde kırk   ·   40% -> yüzde kırk
    rep(r"%\s*(\d+(?:[.,]\d+)?)", lambda m: "yüzde " + ondalik_yaz(m.group(1)))
    rep(r"(\d+(?:[.,]\d+)?)\s*%", lambda m: "yüzde " + ondalik_yaz(m.group(1)))

    # 5) para  ₺500 / 500₺ / $5 / 5 TL
    rep(r"([₺$€£])\s*(\d[\d.,]*)", lambda m: ondalik_yaz(m.group(2)) + " " + BIRIMLER[m.group(1)])
    rep(r"(\d[\d.,]*)\s*([₺$€£])", lambda m: ondalik_yaz(m.group(1)) + " " + BIRIMLER[m.group(2)])
    rep(r"(\d[\d.,]*)\s*(TL|tl)\b", lambda m: ondalik_yaz(m.group(1)) + " lira")

    # 6) Roma rakamı + nokta (II. Mahmut, XV. yüzyıl)
    def _roma(m):
        v = roma_cevir(m.group(1))
        return (tr_upper(sira_yaz(v)[:1]) + sira_yaz(v)[1:] + " ") if v else m.group(0)
    rep(r"\b([IVXLCDM]{1,7})\.\s*(?=[A-ZÇĞİÖŞÜa-zçğıöşü])", _roma)

    # 7) sıra sayısı  3. -> üçüncü   (cümle sonu noktasıyla karışmasın: ardında küçük harf/kelime olmalı)
    rep(r"\b(\d{1,4})\.\s*(?=[a-zçğıöşüA-ZÇĞİÖŞÜ])", lambda m: sira_yaz(m.group(1)) + " ")

    # 8) tarih  23 Ağustos 1911
    def _tarih(m):
        g, a, y = m.group(1), m.group(2), m.group(3)
        return "%s %s %s" % (sayi_yaz(g), a, sayi_yaz(y))
    rep(r"\b(\d{1,2})\s+([A-ZÇĞİÖŞÜa-zçğıöşü]+)\s+(\d{3,4})\b",
        lambda m: _tarih(m) if tr_lower(m.group(2)) in AY else m.group(0))

    # 9) aralık  1914-1918 -> ... ile ...
    rep(r"\b(\d{3,4})\s*[-–]\s*(\d{3,4})\b",
        lambda m: sayi_yaz(m.group(1)) + " ile " + sayi_yaz(m.group(2)))

    # 10) birimli sayı  12 km -> on iki kilometre
    rep(r"\b(\d[\d.,]*)\s*(km²|m²|km|cm|mm|kg|gr|lt|sn|dk|sa|yy|m|g|l)\b",
        lambda m: ondalik_yaz(m.group(1)) + " " + BIRIMLER[tr_lower(m.group(2))])
    rep(r"(\d[\d.,]*)\s*°\s*C\b", lambda m: ondalik_yaz(m.group(1)) + " santigrat derece")

    # 11) binlik gruplaması  2.500 -> iki bin beş yüz   (Türkçede '.' binlik ayracıdır)
    rep(r"\b\d{1,3}(?:\.\d{3})+\b", lambda m: sayi_yaz(m.group(0)))

    # 12) ondalık  3,5 -> üç virgül beş   (ondalık ayraç yalnızca virgül)
    rep(r"\b\d+,\d+\b", lambda m: ondalik_yaz(m.group(0)))

    # 13) kesme işaretli sayı  1911'de -> bin dokuz yüz on bir'de
    rep(r"\b(\d+)('[\wğüşöçıİĞÜŞÖÇ]+)", lambda m: sayi_yaz(m.group(1)) + m.group(2))

    # 14) kalan tüm sayılar (binlik ayracı nokta/boşluk dahil)
    rep(r"\b\d[\d\. ]*\d\b|\b\d+\b", _oku_sayi_grubu)

    # 15) kesme işaretli ekleri yeni köke göre yeniden kur (lira'ye -> liraya, bir'de -> birde)
    yeni = kesme_duzelt(t)
    if yeni != t:
        note(("kesme/ek uyumu", "düzeltildi"))
        t = yeni

    # 16) seslendirmeyi bozan işaretler
    t = t.replace("…", "...").replace("—", " – ").replace("–", " – ")
    t = re.sub(r"[\"“”«»]", "", t)
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\s+([,;:\.\!\?])", r"\1", t)
    return cumle_bas_buyut(t.strip())


# ---------------------------------------------------------------- işaretler
VURGU_RE = re.compile(r"\*([^*]+)\*")
DURAK_RE = re.compile(r"\|+")
KONUSMACI_RE = re.compile(r"^\s*(?:\[([^\]]{1,24})\]|([A-ZÇĞİÖŞÜ][\wğüşöçıİĞÜŞÖÇ]{1,20})\s*:)\s*")


def isaretleri_ayikla(s):
    """'*kelime*' vurgusunu ve '|' duraklarını metinden ayırır.
    döner: (temiz_metin, vurgulu_kelime_indeksleri, {kelime_indeksi: ek_duraklama_sn})"""
    duraklar = {}
    vurgular = set()
    out_words = []
    # önce durakları kelime sınırına taşı
    parcalar = re.split(r"(\|+)", s)
    bekleyen = 0.0
    for p in parcalar:
        if not p:
            continue
        if set(p) == {"|"}:
            bekleyen += 0.25 * len(p)
            continue
        for w in p.split():
            if bekleyen > 0 and out_words:
                duraklar[len(out_words) - 1] = duraklar.get(len(out_words) - 1, 0) + bekleyen
                bekleyen = 0.0
            elif bekleyen > 0:
                bekleyen = 0.0
            m = VURGU_RE.fullmatch(w)
            if m:
                vurgular.add(len(out_words))
                out_words.append(m.group(1))
                continue
            if "*" in w:
                w2 = w.replace("*", "")
                if w2:
                    vurgular.add(len(out_words))
                    out_words.append(w2)
                continue
            # tamamı BÜYÜK yazılan kelime de vurgudur (kısaltmalar hariç)
            core = re.sub(r"[^\wğüşöçıİĞÜŞÖÇ]", "", w)
            if len(core) > 2 and core == tr_upper(core) and not core.isdigit():
                vurgular.add(len(out_words))
                out_words.append(w[0] + tr_lower(w[1:]) if len(w) > 1 else w)
                continue
            out_words.append(w)
    return " ".join(out_words), sorted(vurgular), duraklar


# ---------------------------------------------------------------- cümleye bölme
_SON = re.compile(r"(?<=[\.\!\?…])\s+")
DONUS_BAS = ("ama", "fakat", "ancak", "oysa", "çünkü", "lakin", "halbuki", "gelgelelim", "derken")
TIRMANIS_BAS = ("sonra", "derken", "birden", "aniden", "tam o sırada", "ertesi", "kısa süre sonra")


def cumlelere_bol(text):
    """Metni cümlelere böler; uzun cümleleri virgülden nefes alınabilir parçalara ayırır."""
    ham = [s.strip() for s in _SON.split(text.strip()) if s.strip()]
    out = []
    for c in ham:
        if len(c.split()) <= 16:
            out.append(c)
            continue
        # uzun cümleyi virgülden böl ama parçaları 4 kelimeden kısa bırakma
        parts = re.split(r"(?<=,)\s+", c)
        buf = ""
        for p in parts:
            buf = (buf + " " + p).strip() if buf else p
            if len(buf.split()) >= 7:
                out.append(buf)
                buf = ""
        if buf:
            if out and len(buf.split()) < 4:
                out[-1] += " " + buf
            else:
                out.append(buf)
    return out


def rol_ata(cumleler):
    """Her cümleye anlatım rolü verir. Rol → hız/perde/duraklama (voice.py kullanır)."""
    n = len(cumleler)
    roller = []
    for i, c in enumerate(cumleler):
        low = tr_lower(c)
        kelime = len(c.split())
        rol = "anlatim"
        if i == 0:
            rol = "kanca"
        elif i == n - 1 and n > 2:
            rol = "ters"
        elif i == 1 and n > 4:
            rol = "zemin"
        elif c.rstrip().endswith("?"):
            rol = "soru"
        elif c.rstrip().endswith("!"):
            rol = "vurgu"
        elif any(low.startswith(k) for k in DONUS_BAS):
            rol = "donus"
        elif kelime <= 4:
            rol = "vurus"
        elif any(low.startswith(k) for k in TIRMANIS_BAS):
            rol = "tirmanis"
        elif i >= n * 0.6:
            rol = "tirmanis"
        roller.append(rol)
    # son cümleden hemen önceki kısa cümle de "vurus" kalsın, ters köşe tek olsun
    return roller


def ozet(cumleler, roller):
    return "\n".join("  %2d  %-9s  %s" % (i, r, c) for i, (c, r) in enumerate(zip(cumleler, roller)))


# ---------------------------------------------------------------- yardımcı
def kelimeler(text):
    return [w for w in re.split(r"\s+", str(text).strip()) if w]


def anahtar(s):
    return re.sub(r"[^\wğüşöçıİĞÜŞÖÇ]", "", tr_lower(str(s)))


def altyazi_temiz(w):
    """Altyazıda gösterilecek hâl: baştaki/sondaki noktalama atılır, kesme korunur."""
    w = re.sub(r"^[^\wğüşöçıİĞÜŞÖÇ]+", "", str(w))
    w = re.sub(r"[,;:\.\!\?…»«\)\]\"]+$", "", w)
    return w


def asciify(s):
    tab = {"ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u",
           "Ç": "C", "Ğ": "G", "İ": "I", "Ö": "O", "Ş": "S", "Ü": "U", "â": "a", "î": "i", "û": "u"}
    return "".join(tab.get(c, c) for c in str(s))


def slug(s, n=60):
    s = asciify(str(s))
    s = re.sub(r"[^\w\-]+", "_", s).strip("_")
    return s[:n] or "video"


if __name__ == "__main__":
    import sys
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    demo = ("Louvre'da 1911'de bir hırsızlık oldu. %40 ihtimalle II. Mahmut döneminden kalma, "
            "3,5 kg ağırlığında ve 23 Ağustos 1911 tarihli bir belge. Saat 14:30'da 500 TL'ye satıldı. "
            "Picasso bile sorgulandı! Ama en tuhafı şuydu: 1914-1918 arası kayıptı.")
    log = []
    print("GİRDİ :", demo)
    print("ÇIKTI :", normalize(demo, log=log))
    print("\nDeğişenler:")
    for a, b in log[:40]:
        print("   %-22s -> %s" % (a, b))
    cs = cumlelere_bol(normalize(demo))
    print("\nCümleler ve roller:")
    print(ozet(cs, rol_ata(cs)))
