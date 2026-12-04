// NothingVI · Türkçe metin yardımcıları (tarayıcı tarafı).
// Büyük/küçük harf, sayı → yazı, hece bölme, kısaltma, ek uyumu.
// Tamamen bağımsız: dışarıdan veri yok. (c) MIT

// ---------------- büyük / küçük harf (i/ı ve İ/I doğru) ----------------
const UP = { i: "İ", ı: "I", ğ: "Ğ", ü: "Ü", ş: "Ş", ö: "Ö", ç: "Ç" };
const LO = { İ: "i", I: "ı", Ğ: "ğ", Ü: "ü", Ş: "ş", Ö: "ö", Ç: "ç" };
export const trUpper = (s) => String(s).replace(/[iığüşöç]/g, (c) => UP[c]).toUpperCase();
export const trLower = (s) => String(s).replace(/[İIĞÜŞÖÇ]/g, (c) => LO[c]).toLowerCase();
export const trTitle = (s) => String(s).split(/(\s+)/).map((w) => (w.trim() ? trUpper(w[0]) + trLower(w.slice(1)) : w)).join("");

// ---------------- harf sınıfları ----------------
export const VOWELS = "aeıioöuüâîû";
export const BACK = "aıouâû";       // kalın ünlüler
export const FRONT = "eiöüî";       // ince ünlüler
export const ROUND = "oöuü";        // yuvarlak
export const HARD = "pçtkfhsş";     // sert ünsüzler (fıstıkçı şahap)
export const isVowel = (c) => VOWELS.includes(trLower(c));
export const lastVowel = (w) => { const s = trLower(w); for (let i = s.length - 1; i >= 0; i--) if (VOWELS.includes(s[i])) return s[i]; return "a"; };

/** basit hece sayısı (Türkçede hece = ünlü sayısı) */
export const heceSayisi = (w) => Math.max(1, [...trLower(String(w))].filter((c) => VOWELS.includes(c)).length);

/** Türkçe hece bölme — altyazıyı kırmak ve konuşma ağzı için yeterli doğrulukta */
export function hecele(word) {
  const w = String(word);
  const low = trLower(w);
  const idx = [];
  for (let i = 0; i < low.length; i++) if (VOWELS.includes(low[i])) idx.push(i);
  if (idx.length <= 1) return [w];
  const cuts = [];
  for (let k = 0; k < idx.length - 1; k++) {
    const a = idx[k], b = idx[k + 1], gap = b - a - 1;       // iki ünlü arası ünsüz sayısı
    cuts.push(gap <= 1 ? b - gap : b - 1);                    // V-CV, VC-CV, VCC-CV
  }
  const out = []; let p = 0;
  for (const c of cuts) { out.push(w.slice(p, c)); p = c; }
  out.push(w.slice(p));
  return out.filter(Boolean);
}

// ---------------- sayı → yazı ----------------
const BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const BASAMAK = ["", "bin", "milyon", "milyar", "trilyon"];
function uclu(n, grup) {
  let s = "";
  const y = Math.floor(n / 100), o = Math.floor((n % 100) / 10), b = n % 10;
  if (y) s += (y === 1 ? "" : BIRLER[y] + " ") + "yüz ";
  if (o) s += ONLAR[o] + " ";
  if (b) s += BIRLER[b] + " ";
  if (grup === 1 && n === 1) s = "";                           // "bin", "bir bin" değil
  return s;
}
/** 1911 → "bin dokuz yüz on bir" (seslendirme ve altyazı için) */
export function sayiYaz(n) {
  n = Math.round(Number(n));
  if (!isFinite(n)) return String(n);
  if (n === 0) return "sıfır";
  const neg = n < 0; n = Math.abs(n);
  const gruplar = [];
  while (n > 0) { gruplar.push(n % 1000); n = Math.floor(n / 1000); }
  let s = "";
  for (let i = gruplar.length - 1; i >= 0; i--) {
    if (!gruplar[i]) continue;
    s += uclu(gruplar[i], i) + (BASAMAK[i] ? BASAMAK[i] + " " : "");
  }
  return (neg ? "eksi " : "") + s.trim().replace(/\s+/g, " ");
}
/** metindeki tüm rakamları yazıya çevirir ("1911'de" → "bin dokuz yüz on bir'de") */
export const sayilariYaz = (s) => String(s).replace(/\d+/g, (m) => sayiYaz(m));

// ---------------- ek uyumu (tabela / kart metinleri için) ----------------
/** "Ankara" + "DA" → "Ankara'da" · tip: DA, DAN, A, I, IN, LA, DIR */
export function ek(word, tip = "DA", kesme = true) {
  const w = String(word).trim();
  const son = trLower(w.slice(-1));
  const v = lastVowel(w);
  const kalin = BACK.includes(v), yuv = ROUND.includes(v);
  const sert = HARD.includes(son);
  const unlu = VOWELS.includes(son);
  const a = kalin ? "a" : "e";
  const i = kalin ? (yuv ? "u" : "ı") : (yuv ? "ü" : "i");
  let s = "";
  switch (trUpper(tip)) {
    case "DA": s = (sert ? "t" : "d") + a; break;
    case "DAN": s = (sert ? "t" : "d") + a + "n"; break;
    case "A": s = (unlu ? "y" : "") + a; break;
    case "I": s = (unlu ? "y" : "") + i; break;
    case "IN": s = (unlu ? "n" : "") + i + "n"; break;
    case "LA": s = (unlu ? "y" : "") + "l" + a; break;
    case "DIR": s = (sert ? "t" : "d") + i + "r"; break;
    case "LAR": s = "l" + a + "r"; break;
    default: s = tip;
  }
  return w + (kesme ? "'" : "") + s;
}

// ---------------- metin temizleme ----------------
/** altyazıda göstermeden önce baş/son noktalamayı at (tire ve kesme kalır) */
export const temiz = (s) => String(s).replace(/^[^\p{L}\p{N}]+/gu, "").replace(/[,;:."'!?…»«)\]]+$/gu, "");
/** eşleştirme için sadeleştir: küçük harf + noktalama yok */
export const anahtar = (s) => trLower(String(s)).replace(/[^\p{L}\p{N}]/gu, "");
/** Türkçe karakterleri ASCII'ye indir (dosya adı için) */
export const asciify = (s) => String(s).replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", Ç: "C", Ğ: "G", İ: "I", Ö: "O", Ş: "S", Ü: "U" }[c]));

export default { trUpper, trLower, trTitle, hecele, heceSayisi, sayiYaz, sayilariYaz, ek, temiz, anahtar, asciify, isVowel, lastVowel };
