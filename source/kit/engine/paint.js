// NothingVI · boyalı dokular (Canvas 2D → THREE.CanvasTexture).
// Düz renk + koyu derz + hafif fırça lekesi; her doku kodla üretilir, dışarıdan görsel yok.
// Hepsi deterministik (ad + parametre → aynı doku) ve önbelleklidir. (c) MIT
import * as THREE from "three";
import { INK, shade, mix } from "./cast.js";
import { trUpper } from "./tr.js";

export const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const CACHE = new Map();
export function ctex(key, w, h, draw, opt = {}) {
  if (CACHE.has(key)) return CACHE.get(key);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, rng(hash(key)), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.image.__key = key;
  CACHE.set(key, t); return t;
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** dokuyu x,y kere tekrarlayan kopyası (orijinali bozmaz) */
export const rep = (t, x, y = x) => { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); return c; };
const jit = (r, hex, k = 0.08) => shade(hex, 1 + (r() - 0.5) * 2 * k);
const blotch = (g, r, w, h, col, n = 40, s = 0.12, a = 0.08) => { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? shade(col, 0.9) : shade(col, 1.08); g.beginPath(); g.ellipse(r() * w, r() * h, s * w * (0.4 + r()), s * h * (0.2 + r() * 0.6), r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
const font = (px, w = 900) => `${w} ${px}px CizgiFont, Nunito, Arial, sans-serif`;
/** metni kutuya sığdır: satır sarar ve küçültür. {x,y,w,h} içine ortalar. */
function fitText(g, text, x, y, w, h, o = {}) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let size = o.size || h * 0.5, lines = [];
  const wrap = (fs) => {
    g.font = font(fs, o.weight || 900);
    const L = []; let cur = "";
    for (const wd of words) {
      const t = cur ? cur + " " + wd : wd;
      if (g.measureText(t).width > w && cur) { L.push(cur); cur = wd; } else cur = t;
    }
    if (cur) L.push(cur);
    return L;
  };
  for (let i = 0; i < 40; i++) {
    lines = wrap(size);
    const tooWide = lines.some((l) => g.measureText(l).width > w);
    if (!tooWide && lines.length * size * 1.12 <= h) break;
    size *= 0.92;
    if (size < 8) break;
  }
  g.textAlign = "center"; g.textBaseline = "middle";
  const total = lines.length * size * 1.12;
  lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 - total / 2 + size * 1.12 * (i + 0.5)));
  return size;
}

export const T = {
  // ---------------- ahşap / taş / zemin ----------------
  planks: (col = "#b9824f", n = 6) => ctex("planks" + col + n, 512, 512, (g, r, w, h) => {
    const ph = h / n;
    for (let i = 0; i < n; i++) { g.fillStyle = jit(r, col, 0.1); g.fillRect(0, i * ph, w, ph); g.fillStyle = shade(col, 0.62); g.fillRect(0, i * ph, w, 4); const x = r() * w; g.fillRect(x, i * ph, 4, ph); for (let k = 0; k < 2; k++) { g.fillStyle = shade(col, 0.82); g.fillRect(r() * w, i * ph + ph * (0.3 + 0.4 * r()), 40 + r() * 80, 2); } }
    blotch(g, r, w, h, col);
  }),
  wood: (col = "#8a5a36") => T.planks(col, 3),
  parke: (col = "#b9824f") => ctex("parke" + col, 512, 512, (g, r, w, h) => {
    const s = w / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const vert = (x + y) % 2;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = jit(r, col, 0.11);
        if (vert) g.fillRect(x * s + i * s / 4 + 2, y * s + 2, s / 4 - 4, s - 4);
        else g.fillRect(x * s + 2, y * s + i * s / 4 + 2, s - 4, s / 4 - 4);
      }
    }
  }),
  stone: (col = "#cdbfa5") => ctex("stone" + col, 512, 512, (g, r, w, h) => {
    g.fillStyle = shade(col, 0.68); g.fillRect(0, 0, w, h);
    const rows = 6, rh = h / rows;
    for (let y = 0; y < rows; y++) { let x = -r() * 60; while (x < w) { const bw = 70 + r() * 70; g.fillStyle = jit(r, col, 0.09); g.beginPath(); g.roundRect(x + 4, y * rh + 4, bw - 8, rh - 8, 10); g.fill(); x += bw; } }
    blotch(g, r, w, h, col, 30, 0.1, 0.06);
  }),
  cobble: (col = "#b7ab95") => ctex("cobble" + col, 512, 512, (g, r, w, h) => {
    g.fillStyle = shade(col, 0.62); g.fillRect(0, 0, w, h);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { g.fillStyle = jit(r, col, 0.1); g.beginPath(); g.ellipse((x + (y % 2) * 0.5) * w / 10 + 3, y * h / 10 + 25, 20 + r() * 4, 18 + r() * 4, r(), 0, 7); g.fill(); }
  }),
  grass: (col = "#7fb35a") => ctex("grass" + col, 512, 512, (g, r, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, col, 60, 0.1, 0.12);
    g.strokeStyle = shade(col, 0.78); g.lineWidth = 3; for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y - 10 - r() * 8); g.stroke(); }
  }),
  dirt: (col = "#c9a87a") => ctex("dirt" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, col, 80, 0.08, 0.14); g.fillStyle = shade(col, 0.75); for (let i = 0; i < 120; i++) g.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 4); }),
  sand: (col = "#e9cf94") => T.dirt(col),
  snow: (col = "#f2f6ff") => ctex("snow" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, "#dfe7f7", 70, 0.16, 0.2); g.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 300; i++) { g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.4, 0, 7); g.fill(); } }),
  ice: (col = "#bfe4f2") => ctex("ice" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 120; g.lineTo(x, y); } g.stroke(); } }),
  asphalt: (col = "#4b4e55", line = "#e8d26a") => ctex("asph" + col + line, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, col, 90, 0.07, 0.2); g.fillStyle = line; for (let y = 24; y < h; y += 170) g.fillRect(w / 2 - 9, y, 18, 90); }),
  lava: (col = "#e0501f") => ctex("lava" + col, 512, 512, (g, r, w, h) => { g.fillStyle = "#2a1410"; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? col : "#f7b23a"; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 70, 14 + r() * 40, r() * 3, 0, 7); g.fill(); } blotch(g, r, w, h, col, 40, 0.12, 0.25); }),

  // ---------------- duvar / bina ----------------
  brick: (col = "#b65a45") => ctex("brick" + col, 512, 512, (g, r, w, h) => {
    g.fillStyle = "#d9cbb3"; g.fillRect(0, 0, w, h);
    const rows = 16, rh = h / rows, bw = w / 6;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 7; x++) { g.fillStyle = jit(r, col, 0.1); g.fillRect(x * bw + (y % 2) * bw / 2 + 3, y * rh + 3, bw - 6, rh - 6); }
  }),
  plaster: (col = "#f1e3c6") => ctex("plaster" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, col, 50, 0.14, 0.07); }),
  concrete: (col = "#b9b6ae") => ctex("conc" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); blotch(g, r, w, h, col, 70, 0.2, 0.1); g.strokeStyle = shade(col, 0.82); g.lineWidth = 4; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, i * h / 3); g.lineTo(w, i * h / 3); g.stroke(); } }),
  roof: (col = "#c4553f") => ctex("roof" + col, 512, 512, (g, r, w, h) => {
    g.fillStyle = shade(col, 0.6); g.fillRect(0, 0, w, h);
    const rows = 10, rh = h / rows, tw = w / 8;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 9; x++) { g.fillStyle = jit(r, col, 0.08); g.beginPath(); g.roundRect(x * tw + (y % 2) * tw / 2 + 2, y * rh + 2, tw - 4, rh - 2, [0, 0, 18, 18]); g.fill(); }
  }),
  thatch: (col = "#c9a24a") => ctex("thatch" + col, 512, 512, (g, r, w, h) => { g.fillStyle = shade(col, 0.72); g.fillRect(0, 0, w, h); g.lineWidth = 5; g.lineCap = "round"; for (let i = 0; i < 420; i++) { g.strokeStyle = jit(r, col, 0.16); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 10, y + 26 + r() * 18); g.stroke(); } }),
  tiles: (a = "#f1efe8", b = "#3d8a8a", n = 8) => ctex("tiles" + a + b + n, 512, 512, (g, r, w, h) => { const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? b : a; g.fillRect(x * s, y * s, s, s); } g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } }),
  /** Osmanlı / İznik çinisi: beyaz zemin, lacivert–turkuaz rumî desen */
  cini: (a = "#f4f1e6", b = "#2f5fa8", c = "#2f9a9a") => ctex("cini" + a + b + c, 512, 512, (g, r, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    const unit = w / 2;
    for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
      const cx = gx * unit + unit / 2, cy = gy * unit + unit / 2;
      g.strokeStyle = b; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, unit * 0.33, 0, 7); g.stroke();
      g.fillStyle = c; for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; g.save(); g.translate(cx + Math.cos(an) * unit * 0.33, cy + Math.sin(an) * unit * 0.33); g.rotate(an); g.beginPath(); g.ellipse(0, 0, unit * 0.11, unit * 0.045, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = b; g.beginPath(); g.arc(cx, cy, unit * 0.09, 0, 7); g.fill();
      g.strokeStyle = c; g.lineWidth = 4;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(cx + sx * unit * 0.5, cy + sy * unit * 0.5, unit * 0.18, 0, 7); g.stroke(); }
    }
  }),
  /** kilim / halı dokusu — Anadolu motifi */
  kilim: (a = "#9c2f2a", b = "#e8d7a8", c = "#2f4f7a") => ctex("kilim" + a + b + c, 512, 512, (g, r, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    const band = h / 8;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? b : c; g.globalAlpha = i % 2 ? 1 : 0.9;
      for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x + 32, i * band + 6); g.lineTo(x + 58, i * band + band / 2); g.lineTo(x + 32, i * band + band - 6); g.lineTo(x + 6, i * band + band / 2); g.fill(); }
      g.globalAlpha = 1;
    }
    g.strokeStyle = b; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  }, { clamp: true }),
  wallpaper: (a = "#f3d9a8", b = "#e9c58a", kind = "stripe") => ctex("wp" + a + b + kind, 512, 512, (g, r, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
    if (kind === "stripe") for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h);
    else if (kind === "dots") for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 * 32; x < w; x += 64) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    else if (kind === "diamond") for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x + 32, y + 8); g.lineTo(x + 56, y + 32); g.lineTo(x + 32, y + 56); g.lineTo(x + 8, y + 32); g.fill(); }
    else if (kind === "floral") for (let y = 0; y < h; y += 86) for (let x = (y / 86) % 2 * 43; x < w; x += 86) { for (let i = 0; i < 5; i++) { const an = (i / 5) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(an) * 13, y + Math.sin(an) * 13, 10, 6, an, 0, 7); g.fill(); } }
    g.fillStyle = shade(a, 0.8); g.fillRect(0, h - 70, w, 70); g.fillStyle = shade(a, 0.65); g.fillRect(0, h - 74, w, 6);
  }),
  carpet: (col = "#a8343e", border = "#e9c25a") => ctex("carpet" + col + border, 512, 512, (g, r, w, h) => { g.fillStyle = border; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(28, 28, w - 56, h - 56); g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(60, 60, w - 120, h - 120); g.beginPath(); g.ellipse(w / 2, h / 2, 90, 60, 0, 0, 7); g.stroke(); }, { clamp: true }),
  marble: (col = "#eeeae2") => ctex("marble" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = shade(col, 0.82); g.lineWidth = 2; for (let i = 0; i < 14; i++) { g.beginPath(); let x = r() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (r() - 0.5) * 50; y += 30; g.lineTo(x, y); } g.stroke(); } g.strokeStyle = "rgba(0,0,0,.15)"; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }),
  metal: (col = "#8d97a6") => ctex("metal" + col, 256, 256, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = shade(col, 0.8); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(20 + i * 64, 20 + k * 64, 4, 0, 7); g.fill(); } }),
  rust: (col = "#8a4a2a") => ctex("rust" + col, 256, 256, (g, r, w, h) => { g.fillStyle = "#6f7378"; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = jit(r, col, 0.2); g.globalAlpha = 0.5 + r() * 0.5; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 34, 6 + r() * 24, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; }),
  gold: (col = "#e8bf52") => ctex("gold" + col, 256, 256, (g, r, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, shade(col, 1.25)); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, 0.72)); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(r() * w, 0); g.lineTo(r() * w, h); g.stroke(); } }),
  water: (col = "#3f8fd0") => ctex("water" + col, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = shade(col, 1.35); g.lineWidth = 4; g.lineCap = "round"; for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 15, y - 6, x + 30, y); g.stroke(); } }),
  bamboo: (col = "#8fae4a") => ctex("bamboo" + col, 256, 512, (g, r, w, h) => { g.fillStyle = shade(col, 0.7); g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = jit(r, col, 0.1); g.fillRect(x + 4, 0, 56, h); g.fillStyle = shade(col, 0.6); for (let y = 40; y < h; y += 120) g.fillRect(x + 4, y, 56, 7); } }),
  field: (col = "#cfa84a", row = "#a8863a") => ctex("field" + col + row, 512, 512, (g, r, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = row; g.lineWidth = 7; for (let y = 10; y < h; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 3); g.stroke(); } blotch(g, r, w, h, col, 40, 0.14, 0.1); }),

  // ---------------- yüzey yazıları ----------------
  /** bina cephesi: pencereler + panjur + kapı (floors × cols) */
  facade: (o) => {
    const { wall = "#f1e3c6", win = "#6fa8d8", shutter = "#3f7a5a", floors = 3, cols = 3, door = true, trim = "#ffffff", brick = false, shop = null, lit = 0 } = o;
    const key = "fac" + JSON.stringify(o);
    return ctex(key, 512, Math.max(256, Math.round(512 * floors / 2)), (g, r, w, h) => {
      if (brick) { const b = T.brick(wall).image; for (let y = 0; y < h; y += 512) g.drawImage(b, 0, y); } else { g.fillStyle = wall; g.fillRect(0, 0, w, h); blotch(g, r, w, h, wall, 30, 0.14, 0.06); }
      const fh = h / floors, cw = w / cols;
      for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
        const ground = f === floors - 1;
        const x = c * cw + cw * 0.28, y = f * fh + fh * 0.22, ww = cw * 0.44, wh = fh * 0.5;
        if (ground && door && c === Math.floor(cols / 2)) { g.fillStyle = shade(shutter || "#6b4428", 0.8); g.fillRect(c * cw + cw * 0.3, f * fh + fh * 0.25, cw * 0.4, fh * 0.75); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(c * cw + cw * 0.3, f * fh + fh * 0.25, cw * 0.4, fh * 0.75); g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(c * cw + cw * 0.62, f * fh + fh * 0.65, 6, 0, 7); g.fill(); continue; }
        if (ground && shop) { g.fillStyle = win; g.fillRect(c * cw + 8, f * fh + fh * 0.25, cw - 16, fh * 0.6); g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(c * cw + 8, f * fh + fh * 0.25, cw - 16, fh * 0.6); continue; }
        g.fillStyle = trim; g.fillRect(x - 6, y - 6, ww + 12, wh + 16);
        const on = lit > 0 && r() < lit;
        const base = on ? "#ffd98a" : win;
        const gr = g.createLinearGradient(x, y, x + ww, y + wh); gr.addColorStop(0, shade(base, 1.25)); gr.addColorStop(1, shade(base, on ? 0.95 : 0.75)); g.fillStyle = gr; g.fillRect(x, y, ww, wh);
        g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(x, y, ww, wh); g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + wh); g.moveTo(x, y + wh * 0.45); g.lineTo(x + ww, y + wh * 0.45); g.stroke();
        if (shutter) { g.fillStyle = shutter; g.fillRect(x - ww * 0.42, y, ww * 0.36, wh); g.fillRect(x + ww * 1.06, y, ww * 0.36, wh); g.strokeRect(x - ww * 0.42, y, ww * 0.36, wh); g.strokeRect(x + ww * 1.06, y, ww * 0.36, wh); }
        g.fillStyle = shade(wall, 0.72); g.fillRect(x - 10, y + wh + 8, ww + 20, 10);
      }
      g.fillStyle = shade(wall, 0.7); for (let f = 1; f < floors; f++) g.fillRect(0, f * fh - 6, w, 10);
      if (shop) { g.fillStyle = shop.bg || "#2f5f6a"; g.fillRect(0, (floors - 1) * fh + 4, w, fh * 0.18); g.fillStyle = shop.fg || "#fff6dc"; g.font = font(Math.round(fh * 0.12)); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(shop.text || "", w / 2, (floors - 1) * fh + 4 + fh * 0.09); }
    });
  },
  /** tabela / poster / levha: metin kutuya otomatik sığar, satır sarar */
  sign: (text, o = {}) => {
    const { bg = "#fbf3dc", fg = INK, w = 1024, h = 384, size = 150, border = INK, sub = null, subSize = 60, pad = 0.09, upper = false, weight = 900 } = o;
    return ctex("sign" + text + JSON.stringify(o), w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (border) { g.strokeStyle = border; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); }
      g.fillStyle = fg;
      const txt = upper ? trUpper(text) : String(text);
      const bodyH = sub ? h * (1 - pad * 2) * 0.68 : h * (1 - pad * 2);
      fitText(g, txt, w * pad, h * pad, w * (1 - pad * 2), bodyH, { size, weight });
      if (sub) { g.font = font(subSize, 700); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(upper ? trUpper(sub) : sub, w / 2, h * pad + bodyH + (h * (1 - pad * 2) - bodyH) / 2); }
    }, { clamp: true });
  },
  /** gazete ön sayfası */
  newspaper: (head, o = {}) => ctex("np" + head + JSON.stringify(o) + (o.key || ""), 768, 1024, (g, r, w, h) => {
    g.fillStyle = o.paperCol || "#f3eedf"; g.fillRect(0, 0, w, h);
    g.fillStyle = INK; g.textAlign = "center"; g.font = font(54, 800); g.fillText(trUpper(o.paper || "GAZETE"), w / 2, 70);
    g.fillRect(40, 96, w - 80, 6); g.font = font(24, 700); g.fillText(o.date || "", w / 2, 128);
    g.fillStyle = o.col || INK;
    const hh = fitText(g, head, 45, 170, w - 90, 230, { size: 96 });
    const y0 = 420;
    if (o.pic !== false) { g.fillStyle = "#c9c2ad"; g.fillRect(70, y0, w - 140, 300); g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(70, y0, w - 140, 300); if (o.picDraw) o.picDraw(g, 70, y0, w - 140, 300); }
    g.fillStyle = "#9b968a"; for (let i = 0; i < 7; i++) { g.fillRect(70, y0 + 340 + i * 36, (w - 160) / 2 - 10, 14); g.fillRect(w / 2 + 10, y0 + 340 + i * 36, (w - 160) / 2 - 10, 14); }
  }, { clamp: true }),
  /** kara tahta / yazı tahtası */
  chalkboard: (text = "", o = {}) => ctex("chalk" + text + JSON.stringify(o), 1024, 640, (g, r, w, h) => {
    g.fillStyle = o.bg || "#2c4038"; g.fillRect(0, 0, w, h); blotch(g, r, w, h, "#2c4038", 60, 0.2, 0.14);
    g.strokeStyle = "#8a6a3a"; g.lineWidth = 28; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = o.fg || "#eef4ea"; fitText(g, text, 80, 80, w - 160, h - 160, { size: 120, weight: 700 });
  }, { clamp: true }),
  /** ekran arayüzü (telefon / bilgisayar / TV) */
  screen: (text = "", o = {}) => ctex("scr" + text + JSON.stringify(o), 768, 512, (g, r, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, o.bg || "#13213a"); gr.addColorStop(1, shade(o.bg || "#13213a", 1.4)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = o.bar || "#0b1526"; g.fillRect(0, 0, w, 54);
    g.fillStyle = "#e85b4f"; g.beginPath(); g.arc(34, 27, 12, 0, 7); g.fill();
    g.fillStyle = "#f0c14a"; g.beginPath(); g.arc(70, 27, 12, 0, 7); g.fill();
    g.fillStyle = "#58c07a"; g.beginPath(); g.arc(106, 27, 12, 0, 7); g.fill();
    g.fillStyle = o.fg || "#9fe8ff"; fitText(g, text, 50, 90, w - 100, h - 150, { size: 96 });
    if (o.bars !== false) { g.fillStyle = "rgba(255,255,255,.22)"; for (let i = 0; i < 5; i++) g.fillRect(60, h - 70 + i * 0, 0, 0); }
  }, { clamp: true }),
  /** bayrak / sancak bezi */
  flag: (o = {}) => ctex("flag" + JSON.stringify(o), 512, 341, (g, r, w, h) => {
    g.fillStyle = o.bg || "#c62b33"; g.fillRect(0, 0, w, h);
    if (o.kind === "stripes") { g.fillStyle = o.fg || "#f4f1e6"; for (let i = 0; i < 4; i++) g.fillRect(0, h * (0.14 + i * 0.22), w, h * 0.1); }
    else if (o.kind === "cross") { g.fillStyle = o.fg || "#f4f1e6"; g.fillRect(w * 0.42, 0, w * 0.16, h); g.fillRect(0, h * 0.42, w, h * 0.16); }
    else if (o.kind === "star") { g.fillStyle = o.fg || "#f4f1e6"; g.beginPath(); g.arc(w * 0.36, h / 2, h * 0.26, 0, 7); g.fill(); g.fillStyle = o.bg || "#c62b33"; g.beginPath(); g.arc(w * 0.42, h / 2, h * 0.21, 0, 7); g.fill(); g.fillStyle = o.fg || "#f4f1e6"; const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? h * 0.06 : h * 0.14; pts.push([w * 0.58 + rr * Math.cos(a), h / 2 + rr * Math.sin(a)]); } g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); }
    else if (o.text) { g.fillStyle = o.fg || "#f4f1e6"; fitText(g, o.text, 30, 30, w - 60, h - 60, { size: 140 }); }
    g.strokeStyle = "rgba(0,0,0,.22)"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  }, { clamp: true }),
  /** harita / plan kâğıdı */
  map: (o = {}) => ctex("map" + JSON.stringify(o), 640, 480, (g, r, w, h) => {
    g.fillStyle = o.bg || "#efe2bf"; g.fillRect(0, 0, w, h); blotch(g, r, w, h, "#efe2bf", 40, 0.18, 0.1);
    g.strokeStyle = "#9a8a62"; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (r() - 0.5) * 90; y += 40; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = "#b8262e"; g.setLineDash([14, 12]); g.lineWidth = 6; g.beginPath(); g.moveTo(60, h - 70); g.quadraticCurveTo(w * 0.4, h * 0.3, w - 90, 80); g.stroke(); g.setLineDash([]);
    g.strokeStyle = "#b8262e"; g.lineWidth = 10; g.beginPath(); g.moveTo(w - 120, 50); g.lineTo(w - 60, 110); g.moveTo(w - 60, 50); g.lineTo(w - 120, 110); g.stroke();
  }, { clamp: true }),
  /** yıldızlı gökyüzü (uzay sahnesi) */
  stars: (o = {}) => ctex("starsky" + JSON.stringify(o), 1024, 1024, (g, r, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, o.top || "#05070f"); gr.addColorStop(1, o.bot || "#131c3a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const s = r(); g.fillStyle = `rgba(255,255,255,${0.25 + s * 0.75})`; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + s * 2.4, 0, 7); g.fill(); }
  }),
  cloud: (seed = 1, lit = "#fbf8f1", dark = "#d6dcef") => ctex("cloud" + seed + lit + dark, 512, 256, (g, r, w, h) => {
    const blobs = []; for (let i = 0; i < 7; i++) blobs.push([90 + r() * 330, 150 - r() * 50, 50 + r() * 50]);
    g.fillStyle = INK; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x, y, s + 5, 0, 7); g.fill(); }
    g.fillRect(70, 150, 380, 45);
    g.fillStyle = dark; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); } g.fillRect(75, 150, 370, 40);
    g.fillStyle = lit; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x - s * 0.15, y - s * 0.18, s * 0.85, 0, 7); g.fill(); }
  }, { clamp: true }),
  blob: () => ctex("blob", 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(20,10,30,.55)"); gr.addColorStop(1, "rgba(20,10,30,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, { clamp: true }),
  /** yumuşak yuvarlak leke (parçacık, duman, ışık hüzmesi) */
  puffDot: (col = "#ffffff") => ctex("puffdot" + col, 128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62); gr.addColorStop(0, col); gr.addColorStop(0.45, col); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); }, { clamp: true }),
  /** kâğıt grenli üst katman (film dokusu) */
  paperGrain: () => ctex("grain", 512, 512, (g, r, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + r() * 24; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }),
  /** tablo / resim içi */
  painting: (kind = "landscape", o = {}) => ctex("paint" + kind + JSON.stringify(o), 512, 384, (g, r, w, h) => {
    if (kind === "portrait") { g.fillStyle = o.bg || "#3a4a5a"; g.fillRect(0, 0, w, h); g.fillStyle = "#f6dcc0"; g.beginPath(); g.arc(w / 2, h * 0.42, 70, 0, 7); g.fill(); g.fillStyle = "#2b2633"; g.fillRect(w / 2 - 90, h * 0.62, 180, h * 0.4); }
    else if (kind === "abstract") { for (let i = 0; i < 14; i++) { g.fillStyle = ["#e0484f", "#2f6fb5", "#f0c24a", "#3f9a6a", "#7b5ac9"][i % 5]; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 90, 20 + r() * 70, r() * 3, 0, 7); g.fill(); } }
    else if (kind === "sea") { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#9fd0f0"); gr.addColorStop(0.55, "#dcecf6"); gr.addColorStop(1, "#2f6fa8"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "#f4efe4"; g.beginPath(); g.moveTo(w * 0.55, h * 0.55); g.lineTo(w * 0.75, h * 0.55); g.lineTo(w * 0.68, h * 0.3); g.fill(); }
    else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#8ec5f0"); gr.addColorStop(1, "#f6e3b4"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "#6fa860"; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.3, h * 0.45, w * 0.6, h * 0.75); g.quadraticCurveTo(w * 0.8, h * 0.55, w, h * 0.7); g.lineTo(w, h); g.fill(); }
  }, { clamp: true }),
  /** şehir silueti (uzak arka plan panosu) */
  skyline: (o = {}) => ctex("skyline" + JSON.stringify(o), 1024, 512, (g, r, w, h) => {
    g.clearRect(0, 0, w, h);
    const col = o.col || "#5a6a8a";
    let x = 0;
    while (x < w) { const bw = 40 + r() * 90, bh = 120 + r() * 330; g.fillStyle = shade(col, 0.85 + r() * 0.3); g.fillRect(x, h - bh, bw, bh); g.fillStyle = "rgba(255,230,160,.65)"; if (o.lit !== false) for (let yy = h - bh + 18; yy < h - 20; yy += 34) for (let xx = x + 10; xx < x + bw - 14; xx += 26) if (r() < 0.45) g.fillRect(xx, yy, 11, 15); x += bw + 6; }
  }, { clamp: true }),
};

export { fitText };
