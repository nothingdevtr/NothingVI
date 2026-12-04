// NothingVI · altyazı motoru. Dikey (9:16) Short için okunur, ritmik, %100 Türkçe uyumlu altyazı.
// Kelime zamanları voice.py'den gelir (work/words.json) — tahmin yok, sentezin kendi zaman damgaları.
// Türkçe: büyük harfe çevirirken i→İ, ı→I doğru çalışır; tireleme yok, kelime bütünlüğü korunur.
// (c) Burak Özer · MIT

const UP = { i: "İ", ı: "I", ş: "Ş", ğ: "Ğ", ü: "Ü", ö: "Ö", ç: "Ç" };
export const trUpper = (s) => String(s).replace(/[iışğüöç]/g, (c) => UP[c]).toUpperCase();

/** Hazır görünüm ön ayarları. capStyle ile üzerine yazılabilir. */
export const STYLES = {
  // tek kelime, kalın beyaz, siyah kontur — klasik Short altyazısı
  pop: { mode: "word", size: 92, y: 0.70, fill: "#ffffff", stroke: "#1d1622", strokeW: 16, upper: false, anim: "pop", emFill: "#ffd84a" },
  // üçerli grup, aktif kelime sarı — en okunaklısı, uzun anlatımlar için
  grup: { mode: "group", group: 3, size: 74, y: 0.70, fill: "#ffffff", dim: "#cfc8d8", active: "#ffd84a", stroke: "#1d1622", strokeW: 13, anim: "pop", emFill: "#ff8a3c" },
  // koyu kutu içinde — karmaşık arka planlarda bile okunur
  kutu: { mode: "group", group: 4, size: 64, y: 0.72, fill: "#ffffff", active: "#ffd84a", stroke: null, box: "rgba(16,12,22,.82)", pad: 26, radius: 22, anim: "slide", emFill: "#ff8a3c" },
  // sarı-siyah vurgulu tek kelime — tepki / şok anları
  vurus: { mode: "word", size: 118, y: 0.66, fill: "#ffd84a", stroke: "#1d1622", strokeW: 20, upper: true, anim: "punch", emFill: "#ff5d3c" },
  // neon kenarlı — gece / gizem sahneleri
  neon: { mode: "group", group: 3, size: 76, y: 0.70, fill: "#ffffff", active: "#6ff0ff", stroke: "#0b1430", strokeW: 12, glow: "#39d8ff", anim: "pop", emFill: "#ff6ff0" },
  // alt şerit — belgesel tonu
  serit: { mode: "line", size: 56, y: 0.80, fill: "#ffffff", active: "#ffd84a", stroke: null, box: "rgba(10,10,14,.72)", pad: 22, radius: 10, anim: "none", emFill: "#ffd84a" },
};

const EASE = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

/** Noktalama temizliği — altyazıda nokta/virgül göstermeyiz, soru ve ünlem kalır. */
const temizle = (w) => String(w).replace(/^[^\p{L}\p{N}"'(]+/u, "").replace(/[.,;:]+$/u, "");

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

/**
 * Kelimeleri gösterim öbeklerine böler.
 * mode "word"  → her kelime tek başına
 * mode "group" → n kelimelik öbekler; cümle sonunda (. ! ?) öbek kapanır
 * mode "line"  → cümlenin tamamı (en çok maxWords kelime)
 */
export function öbekle(words, st) {
  const mode = st.mode || "word", n = Math.max(1, st.group || 3), maxW = st.maxWords || 9;
  if (mode === "word") return words.map((w, i) => ({ items: [w], i0: i, s: w.s, e: w.e }));
  const out = []; let cur = [];
  const kapat = () => { if (!cur.length) return; out.push({ items: cur.slice(), i0: cur[0].__i, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  words.forEach((w, i) => {
    w.__i = i; cur.push(w);
    const son = /[.!?…]$/.test(w.w) || /[,;:]$/.test(w.w) && cur.length >= n - 1;
    if (cur.length >= (mode === "line" ? maxW : n) || son) kapat();
  });
  kapat();
  return out;
}

/** Bir öbeği satırlara böler (genişlik taşarsa). Kelime bölmez. */
function satirla(g, items, maxW, upper) {
  const lines = [[]]; let w = 0;
  const sp = g.measureText(" ").width;
  for (const it of items) {
    const t = upper ? trUpper(temizle(it.w)) : temizle(it.w);
    const tw = g.measureText(t).width;
    if (lines[lines.length - 1].length && w + sp + tw > maxW) { lines.push([]); w = 0; }
    lines[lines.length - 1].push({ it, t, tw });
    w += (lines[lines.length - 1].length > 1 ? sp : 0) + tw;
  }
  return lines;
}

/**
 * Altyazıyı 2D katmana çizer.
 * @param g   2D context (çıktı tuvali)
 * @param t   saniye
 * @param words  [{w, s, e, em?}]
 * @param o   { W, H, style, scale }
 */
export function drawCaption(g, t, words, o = {}) {
  if (!words || !words.length) return;
  const W = o.W, H = o.H, k = W / 1080;   // W zaten ölçeklenmiş genişlik (rw)
  const st = { ...STYLES.pop, ...(o.style || {}) };
  const groups = o.__cache && o.__cacheKey === st.mode + st.group ? o.__cache : öbekle(words, st);
  if (o.__cacheSet) o.__cacheSet(groups, st.mode + st.group);

  // hangi öbek ekranda? (öbek bitişinden sonra kısa bir nefes payı)
  let gi = -1;
  for (let i = 0; i < groups.length; i++) {
    const G = groups[i], nx = groups[i + 1];
    const end = nx ? Math.min(nx.s, G.e + 0.42) : G.e + 0.5;
    if (t >= G.s - 0.04 && t < end) { gi = i; break; }
  }
  if (gi < 0) return;
  const G = groups[gi], age = t - G.s;

  const size = st.size * k, fw = st.weight || 900;
  g.save();
  g.font = `${fw} ${size}px CizgiFont, Nunito, Arial, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.miterLimit = 2;

  const safe = W * (st.safe ?? 0.86);
  const lines = satirla(g, G.items, safe, st.upper);
  const lh = size * 1.14;
  const yMid = H * st.y;
  const y0 = yMid - ((lines.length - 1) * lh) / 2;

  // giriş animasyonu
  let sc = 1, dy = 0, al = 1;
  if (st.anim === "pop") sc = 1 + 0.2 * Math.exp(-age * 17) * Math.cos(age * 28);
  else if (st.anim === "punch") { sc = 1 + 0.45 * Math.exp(-age * 13); al = EASE(age * 14); }
  else if (st.anim === "slide") { dy = (1 - EASE(age * 7)) * size * 0.55; al = EASE(age * 9); }
  g.globalAlpha = Math.max(0, Math.min(1, al));

  // arka kutu
  if (st.box) {
    let maxw = 0; for (const L of lines) maxw = Math.max(maxw, L.reduce((a, c, i) => a + c.tw + (i ? g.measureText(" ").width : 0), 0));
    const pad = (st.pad || 24) * k, bw = maxw + pad * 2, bh = lines.length * lh + pad * 1.3;
    g.save(); g.translate(W / 2, y0 + ((lines.length - 1) * lh) / 2 + dy); g.scale(sc, sc);
    g.fillStyle = st.box; roundRect(g, -bw / 2, -bh / 2, bw, bh, (st.radius ?? 18) * k); g.fill();
    g.restore();
  }

  lines.forEach((L, li) => {
    const sp = g.measureText(" ").width;
    const total = L.reduce((a, c, i) => a + c.tw + (i ? sp : 0), 0);
    let x = -total / 2;
    g.save(); g.translate(W / 2, y0 + li * lh + dy); g.scale(sc, sc);
    for (const { it, t: txt, tw } of L) {
      const cx = x + tw / 2;
      const aktif = t >= it.s - 0.02 && t < it.e + 0.12;
      const vurgu = !!(it.em || it.vurgu);
      let fill = st.fill;
      if (st.mode !== "word") fill = aktif ? (st.active || st.fill) : (st.dim || st.fill);
      if (vurgu && st.emFill) fill = st.emFill;
      // aktif kelime hafifçe büyür (karaoke)
      const ks = st.mode === "word" ? 1 : aktif ? 1 + 0.07 * Math.exp(-(t - it.s) * 16) : 1;
      g.save(); g.translate(cx, 0); g.scale(ks, ks);
      if (st.glow) { g.shadowColor = st.glow; g.shadowBlur = 26 * k; }
      if (st.stroke) { g.lineWidth = (st.strokeW || 14) * k; g.strokeStyle = st.stroke; g.strokeText(txt, 0, 0); }
      g.shadowBlur = 0;
      if (st.shadow !== false && !st.box) { g.shadowColor = "rgba(0,0,0,.45)"; g.shadowOffsetY = 5 * k; g.shadowBlur = 10 * k; }
      g.fillStyle = fill; g.fillText(txt, 0, 0);
      g.shadowColor = "transparent"; g.shadowOffsetY = 0; g.shadowBlur = 0;
      g.restore();
      x += tw + sp;
    }
    g.restore();
  });
  g.restore();
}

/** Başlık kartı (hook'un ilk saniyeleri için büyük metin). */
export function drawTitle(g, text, o = {}) {
  const W = o.W, H = o.H, k = W / 1080;   // W zaten ölçeklenmiş genişlik (rw)
  const t = o.t ?? 1, size = (o.size || 112) * k;
  g.save();
  g.font = `900 ${size}px CizgiFont, Nunito, Arial, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  const words = String(o.upper === false ? text : trUpper(text)).split(/\s+/);
  const maxW = W * 0.84, lines = [[]];
  for (const w of words) {
    const cand = [...lines[lines.length - 1], w].join(" ");
    if (lines[lines.length - 1].length && g.measureText(cand).width > maxW) lines.push([w]); else lines[lines.length - 1].push(w);
  }
  const lh = size * 1.1, y0 = H * (o.y ?? 0.3) - ((lines.length - 1) * lh) / 2;
  g.globalAlpha = Math.max(0, Math.min(1, t));
  lines.forEach((L, i) => {
    const s = L.join(" "), y = y0 + i * lh;
    g.lineWidth = 20 * k; g.strokeStyle = o.stroke || "#1d1622"; g.strokeText(s, W / 2, y);
    g.fillStyle = o.fill || "#ffd84a"; g.fillText(s, W / 2, y);
  });
  g.restore();
}

/** Alt köşe rozeti / kaynak notu. */
export function drawBadge(g, text, o = {}) {
  const W = o.W, H = o.H, k = W / 1080;   // W zaten ölçeklenmiş genişlik (rw)
  const size = (o.size || 34) * k;
  g.save();
  g.font = `700 ${size}px CizgiFont, Nunito, Arial, sans-serif`;
  g.textBaseline = "middle"; g.textAlign = "left";
  const pad = 16 * k, tw = g.measureText(text).width;
  const x = o.x ?? W * 0.055, y = o.y ?? H * 0.93;
  g.globalAlpha = o.alpha ?? 0.9;
  g.fillStyle = o.bg || "rgba(16,12,22,.72)";
  roundRect(g, x - pad, y - size * 0.8, tw + pad * 2, size * 1.6, 10 * k); g.fill();
  g.fillStyle = o.fill || "#f4efe4"; g.fillText(text, x, y);
  g.restore();
}

/** İlerleme çubuğu (üstte ince şerit) — izleyiciyi tutar. */
export function drawProgress(g, p, o = {}) {
  const W = o.W, H = o.H, k = W / 1080;   // W zaten ölçeklenmiş genişlik (rw)
  const h = (o.h || 7) * k, y = o.y ?? 0;
  g.save();
  g.fillStyle = o.bg || "rgba(255,255,255,.18)"; g.fillRect(0, y, W, h);
  g.fillStyle = o.fill || "#ffd84a"; g.fillRect(0, y, W * Math.max(0, Math.min(1, p)), h);
  g.restore();
}
