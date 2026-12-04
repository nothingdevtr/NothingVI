// NothingVI · karakter çizimi (Canvas 2D). Tasarım alanı 600 x 1000 birim, tabanlar y = 975.
// Büyük yuvarlak kafa + küçük fasulye gövde + tek çizgi kollar/bacaklar + mürekkep kontur.
// Cepheden, üç çeyrek ve profilden çizebilir (st.view). Tamamen kod ile çizilir; dışarıdan görsel yok.
// (c) MIT
export const INK = "#1d1622";
export const SKINS = ["#fbf5ea", "#f6dcc0", "#e9c3a0", "#c98f66", "#8d5a3b"];
const MOUTH = "#5b1d2a", TONGUE = "#e86f7a", WHITE = "#ffffff";

const rad = (d) => (d * Math.PI) / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => clamp(Math.round(v * k), 0, 255).toString(16).padStart(2, "0");
  return "#" + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255);
};
export const mix = (a, b, t) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return "#" + c(16) + c(8) + c(0);
};
const rnd = (seed, k) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- çizim yardımcıları ----------
class Pen {
  constructor(g) { this.g = g; this.ol = 9; }
  path(pts, close) { const g = this.g; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); }
  poly(pts, fill, ol = this.ol) {
    const g = this.g; this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (ol) { g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx, cy, rx, ry, fill, ol = this.ol, rot = 0) { this.poly(ellPts(cx, cy, rx, ry, rot), fill, ol); }
  stroke(pts, w, col = INK) { const g = this.g; g.lineCap = "round"; g.lineJoin = "round"; this.path(pts, false); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
  limb(pts, col, w) { this.stroke(pts, w + 2 * this.ol * 0.8, INK); this.stroke(pts, w, col); }
  arc(cx, cy, rx, ry, a0, a1, w, col = INK) {
    const p = []; for (let i = 0; i <= 20; i++) { const a = rad(a0 + ((a1 - a0) * i) / 20); p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    this.stroke(p, w, col);
  }
  dot(x, y, r, col = INK) { const g = this.g; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); }
  clip(pts, fn) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  // ışık sol üstten: karşı tarafa yumuşak gölge hilali
  crescent(pts, base, dark, cx, cy, R) {
    const g = this.g, gr = g.createRadialGradient(cx - 0.42 * R, cy - 0.5 * R, 0.1 * R, cx - 0.42 * R, cy - 0.5 * R, 1.75 * R);
    gr.addColorStop(0, base); gr.addColorStop(0.62, base); gr.addColorStop(1, dark);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  text(s, x, y, size, col = INK, weight = 900, align = "center") {
    const g = this.g; g.font = `${weight} ${size}px CizgiFont, Nunito, Arial, sans-serif`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(s, x, y);
  }
}
const ellPts = (cx, cy, rx, ry, rot = 0, n = 48) => {
  const r = rad(rot), out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = rx * Math.cos(a), y = ry * Math.sin(a); out.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]); }
  return out;
};
const rrect = (x0, y0, x1, y1, r, n = 6) => {
  const p = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) p.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return p;
};
// süper elips kafa (üst biraz sivri, çene dolgun), tohumla hafif asimetri.
// view (0..1) arttıkça sağ tarafa burun çıkıntısı ve çene hattı belirir -> profil.
const headPts = (cx, cy, a, b, seed, n = 96, view = 0) => {
  const out = [], bulge = (rnd(seed, 3) - 0.5) * 0.06;
  const burunT = 0.34, burunW = 0.30;                        // burnun açısal yeri ve genişliği
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const e = s < 0 ? 2.15 : 2.5;
    let x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), y = b * Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
    x *= 1 + bulge * c; if (s > 0) x *= 1 - 0.06 * s;
    if (view > 0.02) {
      const bump = (merkez, genislik, siddet) => {
        let d = t - merkez;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        x += view * a * siddet * Math.exp(-((d / genislik) ** 2));
      };
      bump(0.62, 0.95, 0.11);   // yüz ön hattı — burun ile çene arasını doldurur (keskin çentik olmaz)
      bump(0.30, 0.26, 0.20);   // burun
      bump(1.15, 0.45, 0.05);   // çene ucu
      bump(Math.PI, 0.60, 0.05);// ense hafif düzleşir
    }
    out.push([cx + x, cy + y]);
  }
  return out;
};
const taper = (p, a, b, wa, wb, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2], [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------- yüz ifadeleri ----------
// göz türleri: dot lid happy shock squint closed angry sad wide line cry star dizzy heart
export const FACES = {
  neutral: { eye: "dot", brow: [0, 0], mouth: "dash" },
  smug: { eye: "lid", brow: [2, -4], mouth: "smirk" },
  happy: { eye: "happy", brow: [-4, -4], mouth: "smile" },
  laugh: { eye: "closed", brow: [-6, -6], mouth: "laugh" },
  grin: { eye: "happy", brow: [-3, -3], mouth: "grin" },
  shock: { eye: "shock", brow: [-10, -9], mouth: "O" },
  angry: { eye: "angry", brow: [7, -5], mouth: "frown" },
  sad: { eye: "sad", brow: [-6, 5], mouth: "frown" },
  nervous: { eye: "dot", brow: [-6, 4], mouth: "wave" },
  sly: { eye: "lid", brow: [4, -6], mouth: "smirk" },
  think: { eye: "dot", brow: [-5, 2], mouth: "side", look: 0.6 },
  sleep: { eye: "closed", brow: [0, 0], mouth: "o" },
  determined: { eye: "lid", brow: [6, -3], mouth: "dash" },
  wow: { eye: "wide", brow: [-9, -9], mouth: "smileOpen" },
  talk: { eye: "dot", brow: [-2, -2], mouth: "talk" },
  scared: { eye: "shock", brow: [-8, 6], mouth: "wave" },
  // --- NothingVI eklenenler ---
  cry: { eye: "cry", brow: [-7, 7], mouth: "cryOpen" },
  sob: { eye: "closed", brow: [-8, 8], mouth: "cryOpen" },
  confused: { eye: "dot", brow: [-8, 3], mouth: "wave", look: 0.35 },
  suspicious: { eye: "squint", brow: [5, -2], mouth: "side" },
  disgust: { eye: "squint", brow: [3, 4], mouth: "ugh" },
  bored: { eye: "lid", brow: [-1, 3], mouth: "flat" },
  proud: { eye: "closed", brow: [-2, -6], mouth: "smile" },
  shy: { eye: "happy", brow: [-5, 3], mouth: "tiny" },
  love: { eye: "heart", brow: [-6, -5], mouth: "smile" },
  dizzy: { eye: "dizzy", brow: [-3, 3], mouth: "wave" },
  pain: { eye: "squint", brow: [6, 6], mouth: "grit" },
  shout: { eye: "angry", brow: [8, -6], mouth: "shout" },
  evil: { eye: "lid", brow: [8, -8], mouth: "grinWide" },
  relief: { eye: "closed", brow: [-4, 1], mouth: "smile" },
  panic: { eye: "wide", brow: [-10, 8], mouth: "shout" },
  cool: { eye: "lid", brow: [1, -3], mouth: "smirk" },
  starstruck: { eye: "star", brow: [-8, -8], mouth: "smileOpen" },
  worried: { eye: "dot", brow: [-9, 5], mouth: "frown" },
  pleased: { eye: "happy", brow: [-2, -3], mouth: "smirk" },
  skeptic: { eye: "lid", brow: [-9, -1], mouth: "side" },
  yawn: { eye: "closed", brow: [-2, 2], mouth: "O" },
  whistle: { eye: "happy", brow: [-3, -3], mouth: "o" },
};

const drawEye = (p, kind, x, y, u, side, look, blink) => {
  const lx = x + look * 4 * u, w = 3.6 * u;
  if (blink >= 0.85 && kind !== "happy" && kind !== "closed") kind = "line";
  switch (kind) {
    case "dot": p.ell(lx, y, 4.6 * u, 6.4 * u, INK, 0); p.dot(lx - 1.3 * u, y - 2.4 * u, 1.3 * u, WHITE); break;
    case "wide": p.ell(lx, y, 5.6 * u, 7.6 * u, INK, 0); p.dot(lx - 1.6 * u, y - 3 * u, 1.6 * u, WHITE); break;
    case "lid": p.ell(lx, y + u, 5.2 * u, 4.6 * u, INK, 0); p.stroke([[x - 8 * u, y - 1.6 * u], [x + 8 * u, y - 1.6 * u]], w); break;
    case "happy": p.arc(x, y + 3 * u, 7 * u, 6 * u, 200, 340, w); break;
    case "closed": p.arc(x, y - 1 * u, 7 * u, 5 * u, 20, 160, w); break;
    case "line": p.stroke([[x - 7 * u, y], [x + 7 * u, y]], w); break;
    case "shock": p.ell(x, y, 8.5 * u, 9.5 * u, WHITE, 2.6 * u); p.dot(lx * 0.5 + x * 0.5, y + u, 2.6 * u); break;
    case "angry": p.ell(lx, y + 1.5 * u, 4.4 * u, 5 * u, INK, 0); break;
    case "sad": p.ell(lx, y + u, 4.4 * u, 5.8 * u, INK, 0); p.dot(lx - 1.2 * u, y - 1.5 * u, 1.2 * u, WHITE); break;
    case "squint": p.stroke([[x - 7 * u, y - 2.5 * u], [x + 7 * u, y], [x - 7 * u, y + 2.5 * u]], w * 0.9); break;
    case "cry": {
      p.ell(lx, y + u, 4.6 * u, 6 * u, INK, 0); p.dot(lx - 1.3 * u, y - 2 * u, 1.3 * u, WHITE);
      p.poly([[x - 3 * u, y + 6 * u], [x + 3 * u, y + 6 * u], [x + 2 * u, y + 20 * u], [x - 2 * u, y + 20 * u]], "#8fd0ff", 2 * u);
      break;
    }
    case "star": {
      const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? 3.2 * u : 8 * u; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
      p.poly(pts, "#ffe066", 2.2 * u); break;
    }
    case "heart": {
      const r = 8 * u, pts = [];
      for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; pts.push([x + r * 0.062 * 16 * Math.pow(Math.sin(t), 3), y - r * 0.062 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
      p.poly(pts, "#ff5d7a", 2 * u); break;
    }
    case "dizzy": {
      const pts = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 4, rr = 1.2 * u + (i / 28) * 7 * u; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
      p.stroke(pts, 2.4 * u); break;
    }
  }
};
const drawMouth = (p, kind, mx, my, u, talk) => {
  const w = 3.4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 6 * u, my], [mx + 6 * u, my - 0.6 * u]], w); break;
    case "smirk": p.arc(mx + 2 * u, my - 4 * u, 8 * u, 5 * u, 15, 140, w); break;
    case "smile": p.arc(mx, my - 5 * u, 10 * u, 6 * u, 20, 160, w); break;
    case "frown": p.arc(mx, my + 5 * u, 8 * u, 4.5 * u, 205, 335, w); break;
    case "side": p.stroke([[mx + 2 * u, my], [mx + 11 * u, my - 2 * u]], w); break;
    case "o": p.ell(mx, my, 3.4 * u, 4 * u, MOUTH, 2.4 * u); break;
    case "O": p.ell(mx, my + 2 * u, 8 * u, 10 * u, MOUTH, 3 * u); p.ell(mx, my + 7 * u, 4.6 * u, 3 * u, TONGUE, 0); break;
    case "wave": { const s = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u + i * 1.5 * u, my + 1.6 * u * Math.sin(i * 1.4)]); p.stroke(s, 2.8 * u); break; }
    case "grin": case "laugh": case "smileOpen": {
      const W = kind === "laugh" ? 15 : kind === "grin" ? 12 : 11, H = kind === "laugh" ? 13 : kind === "grin" ? 8 : 9;
      const pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); pts.push([mx + W * u * Math.cos(a), my - 2 * u + H * u * Math.sin(a)]); }
      p.poly(pts, kind === "grin" ? WHITE : MOUTH, 2.8 * u);
      if (kind !== "grin") p.clip(pts, () => p.ell(mx, my + H * u * 0.85, W * 0.55 * u, H * 0.45 * u, TONGUE, 0));
      else p.stroke([[mx - W * u, my + 2 * u], [mx + W * u, my + 2 * u]], 1.6 * u);
      break;
    }
    case "talk": {
      const o = clamp(talk, 0, 1);
      if (o < 0.15) { p.stroke([[mx - 6 * u, my], [mx + 6 * u, my]], w); break; }
      p.ell(mx, my + 1.5 * u, (5 + 3 * o) * u, (2.5 + 7 * o) * u, MOUTH, 2.8 * u);
      break;
    }
    // --- NothingVI eklenenler ---
    case "flat": p.stroke([[mx - 8 * u, my], [mx + 8 * u, my]], w * 0.9); break;
    case "tiny": p.arc(mx, my - 2 * u, 4.5 * u, 3 * u, 20, 160, w * 0.8); break;
    case "ugh": { const s = []; for (let i = 0; i <= 10; i++) s.push([mx - 8 * u + i * 1.6 * u, my + 2.4 * u * Math.sin(i * 1.9)]); p.stroke(s, 3 * u); break; }
    case "grit": {
      p.poly(rrect(mx - 11 * u, my - 5 * u, mx + 11 * u, my + 5 * u, 2 * u), WHITE, 2.6 * u);
      for (let i = -2; i <= 2; i++) p.stroke([[mx + i * 4.4 * u, my - 5 * u], [mx + i * 4.4 * u, my + 5 * u]], 1.6 * u);
      break;
    }
    case "shout": {
      const pts = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18); pts.push([mx + 11 * u * Math.cos(a), my - 3 * u + 16 * u * Math.sin(a)]); }
      p.poly(pts, MOUTH, 3 * u);
      p.clip(pts, () => p.ell(mx, my + 12 * u, 6 * u, 4 * u, TONGUE, 0));
      break;
    }
    case "cryOpen": {
      const pts = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18); pts.push([mx + 9 * u * Math.cos(a), my - 1 * u + 11 * u * Math.sin(a)]); }
      p.poly(pts, MOUTH, 2.8 * u);
      break;
    }
    case "grinWide": {
      const pts = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (i / 18); pts.push([mx + 15 * u * Math.cos(a), my - 2 * u + 9 * u * Math.sin(a)]); }
      p.poly(pts, WHITE, 2.8 * u);
      p.stroke([[mx - 15 * u, my + 1 * u], [mx + 15 * u, my + 1 * u]], 1.6 * u);
      for (let i = -3; i <= 3; i++) p.stroke([[mx + i * 4.2 * u, my - 2 * u], [mx + i * 4.2 * u, my + 6 * u]], 1.3 * u);
      break;
    }
  }
};

// ---------- kol pozları: [üst kol açısı, ön kol açısı] (derece, 0 = aşağı, + = dışa) ----------
export const ARMS = {
  hang: [[10, 4], [10, 4]], hip: [[42, -118], [42, -118]], up: [[132, 18], [132, 18]], shrug: [[58, -72], [58, -72]],
  point: [[10, 4], [88, 2]], wave: [[10, 4], [140, 30]], hold: [[18, 92], [18, 92]], holdR: [[10, 4], [20, 95]],
  chin: [[10, 4], [28, 148]], whisper: [[10, 4], [36, 150]], cheer: [[124, -34], [124, -34]], present: [[10, 4], [62, 40]],
  facepalm: [[10, 4], [30, 160]], cross: "cross", think: [[42, -118], [28, 148]], reach: [[70, 10], [70, 10]], count: [[10, 4], [35, 120]],
  // --- NothingVI eklenenler ---
  pointL: [[88, 2], [10, 4]], pointUp: [[10, 4], [150, 8]], pointDown: [[10, 4], [24, -18]],
  pray: [[34, 118], [34, 118]], fist: [[10, 4], [64, -34]], fists: [[64, -34], [64, -34]],
  salute: [[10, 4], [118, 62]], pocket: [[26, -46], [26, -46]], carry: [[26, 86], [26, 86]],
  lift: [[150, 10], [150, 10]], push: [[74, -8], [74, -8]], pull: [[52, 54], [52, 54]],
  type: [[30, 76], [30, 76]], binocular: [[96, 70], [96, 70]], dig: [[42, 60], [66, 30]],
  throw: [[10, 4], [148, -24]], catch: [[84, 46], [84, 46]], scratch: [[10, 4], [136, 54]],
  cover: [[112, 72], [112, 72]], open: [[66, -22], [66, -22]], offer: [[10, 4], [54, 26]],
  behind: [[-14, 120], [-14, 120]], one: [[10, 4], [128, 16]], hush: [[10, 4], [124, 48]],
  measure: [[58, 18], [58, 18]], hold2: [[22, 88], [22, 88]], weigh: [[52, -8], [52, -8]],
};

/** bacak pozları — faz (0..1) yürüyüş/koşu döngüsünü sürer */
export const LEGS = new Set(["stand", "walk", "run", "sit", "jump", "kneel", "crouch", "tiptoe", "fall", "lie", "skid"]);

// ---------- şapka / saç ----------
const drawHair = (p, s, cx, crown, hc, a, b, u) => {
  const col = s.hairCol || "#3a2a20";
  if (s.hair === "short" || s.hair === "part") {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = Math.PI + (Math.PI * i) / 24; pts.push([cx + a * 1.02 * Math.cos(t), hc + b * 1.02 * Math.sin(t) * 1.0]); }
    const cut = hc - b * 0.42;
    const body = pts.map(([x, y]) => [x, Math.min(y, cut + (s.hair === "part" ? (x < cx ? 8 * u : -4 * u) : 0))]);
    body.push([cx + a * 0.98, cut + 6 * u]); body.unshift([cx - a * 0.98, cut + 6 * u]);
    p.poly(body, col, p.ol);
  } else if (s.hair === "long") {
    const pts = []; for (let i = 0; i <= 28; i++) { const t = Math.PI * 0.92 + (Math.PI * 1.16 * i) / 28; pts.push([cx + a * 1.1 * Math.cos(t), hc + b * 1.08 * Math.sin(t)]); }
    pts.push([cx + a * 1.08, hc + b * 0.9]); pts.push([cx + a * 0.8, hc + b * 0.95]); pts.push([cx + a * 0.78, hc - b * 0.2]);
    pts.push([cx, hc - b * 0.55]); pts.push([cx - a * 0.78, hc - b * 0.2]); pts.push([cx - a * 0.8, hc + b * 0.95]); pts.push([cx - a * 1.08, hc + b * 0.9]);
    p.poly(pts, col, p.ol);
  } else if (s.hair === "bun") {
    p.ell(cx, crown - 14 * u, 22 * u, 18 * u, col);
    drawHair(p, { ...s, hair: "short" }, cx, crown, hc, a, b, u);
  } else if (s.hair === "spiky") {
    const pts = [[cx - a * 0.95, hc - b * 0.3]];
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = cx - a * 0.95 + 1.9 * a * t; pts.push([x, hc - b * (i % 2 ? 1.25 : 0.82) - 4 * u]); }
    pts.push([cx + a * 0.95, hc - b * 0.3]); pts.push([cx, hc - b * 0.5]);
    p.poly(pts, col, p.ol);
  } else if (s.hair === "afro") {
    for (let i = 0; i < 11; i++) { const t = Math.PI + (Math.PI * i) / 10; p.ell(cx + a * 1.04 * Math.cos(t), hc - b * 0.18 + b * 1.02 * Math.sin(t), 30 * u, 30 * u, col, p.ol * 0.7); }
    p.ell(cx, hc - b * 0.5, a * 1.02, b * 0.72, col, 0);
  } else if (s.hair === "curly") {
    for (let i = 0; i < 9; i++) { const t = Math.PI + (Math.PI * i) / 8; p.ell(cx + a * 0.98 * Math.cos(t), hc - b * 0.3 + b * 0.86 * Math.sin(t), 22 * u, 20 * u, col, p.ol * 0.6); }
  } else if (s.hair === "pony" || s.hair === "ponytail") {
    p.ell(cx + a * 1.18, hc - b * 0.1, 20 * u, 46 * u, col, p.ol, 16);
    drawHair(p, { ...s, hair: "short" }, cx, crown, hc, a, b, u);
  } else if (s.hair === "braid" || s.hair === "orgu") {
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) p.ell(cx + side * a * 1.02, hc + b * 0.1 + i * 26 * u, 15 * u, 15 * u, col, p.ol * 0.7);
    drawHair(p, { ...s, hair: "short" }, cx, crown, hc, a, b, u);
  } else if (s.hair === "mohawk") {
    drawHair(p, { ...s, hair: "bald" }, cx, crown, hc, a, b, u);
    const pts = [[cx - a * 0.46, hc - b * 0.76]];
    for (let i = 0; i <= 8; i++) {
      const q = i / 8, x = cx + a * (q - 0.5) * 0.92;
      pts.push([x, hc - b * (0.98 + 0.42 * Math.sin(Math.PI * q)) - (i % 2 ? 0 : 16 * u)]);
    }
    pts.push([cx + a * 0.46, hc - b * 0.76]);
    p.poly(pts, col, p.ol);
  } else if (s.hair === "bob") {
    const pts = []; for (let i = 0; i <= 26; i++) { const t = Math.PI * 0.95 + (Math.PI * 1.1 * i) / 26; pts.push([cx + a * 1.07 * Math.cos(t), hc + b * 1.04 * Math.sin(t)]); }
    pts.push([cx + a * 1.05, hc + b * 0.45]); pts.push([cx + a * 0.76, hc + b * 0.5]); pts.push([cx + a * 0.74, hc - b * 0.25]);
    pts.push([cx, hc - b * 0.58]); pts.push([cx - a * 0.74, hc - b * 0.25]); pts.push([cx - a * 0.76, hc + b * 0.5]); pts.push([cx - a * 1.05, hc + b * 0.45]);
    p.poly(pts, col, p.ol);
  } else if (s.hair === "bald" || s.hair === "kel") {
    for (const side of [-1, 1]) p.arc(cx + side * a * 0.6, hc - b * 0.28, a * 0.42, b * 0.3, side < 0 ? 150 : 30, side < 0 ? 210 : -30, 7 * u, col);
  } else if (s.hair === "wavy") {
    const pts = []; for (let i = 0; i <= 24; i++) { const t = Math.PI + (Math.PI * i) / 24; pts.push([cx + a * (1.03 + 0.05 * Math.sin(i * 1.7)) * Math.cos(t), hc + b * 1.03 * Math.sin(t)]); }
    const cut = hc - b * 0.36;
    const body = pts.map(([x, y]) => [x, Math.min(y, cut)]);
    body.push([cx + a * 1.0, cut + 8 * u]); body.unshift([cx - a * 1.0, cut + 8 * u]);
    p.poly(body, col, p.ol);
  }
};
const drawHat = (p, s, cx, crown, hc, a, b, u) => {
  const col = s.hatCol || "#2b2633", band = s.hatBand || "#9b2c3a";
  switch (s.hat) {
    case "tophat": {
      p.poly(rrect(cx - 42 * u, crown - 78 * u, cx + 42 * u, crown + 10 * u, 6 * u), col);
      p.poly(rrect(cx - 42 * u, crown - 8 * u, cx + 42 * u, crown + 6 * u, 2 * u), band, 0);
      p.poly(rrect(cx - 66 * u, crown + 4 * u, cx + 66 * u, crown + 16 * u, 6 * u), col);
      break;
    }
    case "bowler": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + 48 * u * Math.cos(t), crown + 14 * u + 52 * u * Math.sin(t)]); }
      p.poly(pts, col); p.poly(rrect(cx - 62 * u, crown + 8 * u, cx + 62 * u, crown + 20 * u, 6 * u), col);
      p.poly(rrect(cx - 47 * u, crown + 2 * u, cx + 47 * u, crown + 9 * u, 2 * u), band, 0);
      break;
    }
    case "fedora": {
      p.poly([[cx - 46 * u, crown + 10 * u], [cx - 40 * u, crown - 40 * u], [cx - 8 * u, crown - 30 * u], [cx, crown - 44 * u], [cx + 8 * u, crown - 30 * u], [cx + 40 * u, crown - 40 * u], [cx + 46 * u, crown + 10 * u]], col);
      p.poly(rrect(cx - 46 * u, crown - 4 * u, cx + 46 * u, crown + 6 * u, 2 * u), band, 0);
      p.poly([[cx - 80 * u, crown + 18 * u], [cx - 60 * u, crown + 4 * u], [cx + 60 * u, crown + 4 * u], [cx + 80 * u, crown + 18 * u], [cx + 50 * u, crown + 22 * u], [cx - 50 * u, crown + 22 * u]], col);
      break;
    }
    case "cap": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + a * 0.98 * Math.cos(t), hc - b * 0.28 + b * 0.82 * Math.sin(t)]); }
      p.poly(pts, col); p.poly([[cx - 10 * u, hc - b * 0.32], [cx + a * 1.35, hc - b * 0.3], [cx + a * 1.3, hc - b * 0.18], [cx - 10 * u, hc - b * 0.2]], col);
      p.dot(cx, crown + 4 * u, 5 * u, shade(col, 0.7));
      break;
    }
    case "beret": p.ell(cx - 6 * u, crown + 6 * u, a * 0.95, 26 * u, col, p.ol, -8); p.dot(cx - 4 * u, crown - 20 * u, 5 * u, INK); break;
    case "crown": {
      const y0 = crown + 14 * u, pts = [[cx - 44 * u, y0], [cx - 48 * u, y0 - 50 * u], [cx - 24 * u, y0 - 26 * u], [cx, y0 - 58 * u], [cx + 24 * u, y0 - 26 * u], [cx + 48 * u, y0 - 50 * u], [cx + 44 * u, y0]];
      p.poly(pts, s.hatCol || "#f2c23a"); for (const x of [-48, 0, 48]) p.dot(cx + x * u, y0 - (x ? 50 : 58) * u, 6 * u, "#e04848");
      break;
    }
    case "helmet": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + a * 1.06 * Math.cos(t), hc - b * 0.12 + b * 0.95 * Math.sin(t)]); }
      p.poly(pts, s.hatCol || "#5d6b3a"); p.poly(rrect(cx - a * 1.18, hc - b * 0.2, cx + a * 1.18, hc - b * 0.08, 5 * u), s.hatCol || "#5d6b3a");
      break;
    }
    case "chef": {
      for (const [dx, dy, r] of [[-26, -40, 26], [0, -54, 30], [26, -40, 26]]) p.ell(cx + dx * u, crown + dy * u, r * u, r * u, WHITE);
      p.poly(rrect(cx - 40 * u, crown - 30 * u, cx + 40 * u, crown + 12 * u, 4 * u), WHITE);
      break;
    }
    case "hardhat": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + a * 0.92 * Math.cos(t), crown + 26 * u + 58 * u * Math.sin(t)]); }
      p.poly(pts, s.hatCol || "#f4b62c"); p.poly(rrect(cx - a * 1.1, crown + 18 * u, cx + a * 1.1, crown + 30 * u, 5 * u), s.hatCol || "#f4b62c");
      break;
    }
    case "fez": p.poly([[cx - 30 * u, crown + 12 * u], [cx - 24 * u, crown - 46 * u], [cx + 24 * u, crown - 46 * u], [cx + 30 * u, crown + 12 * u]], s.hatCol || "#b8262e"); p.stroke([[cx, crown - 46 * u], [cx + 20 * u, crown - 10 * u]], 3 * u); break;
    case "turban": {
      const c = s.hatCol || "#f4efe4";
      // sarma kütlesi: alın hizasından yukarı kubbelenen gövde
      const pts = [];
      for (let i = 0; i <= 28; i++) { const t = Math.PI + (Math.PI * i) / 28; pts.push([cx + 72 * u * Math.cos(t), crown + 14 * u + 46 * u * Math.sin(t)]); }
      pts.push([cx + 70 * u, crown + 26 * u]); pts.push([cx - 70 * u, crown + 26 * u]);
      p.poly(pts, c, p.ol);
      // sarma katları
      for (let i = 0; i < 4; i++) p.arc(cx, crown - 8 * u + i * 12 * u, 68 * u - i * 5 * u, 26 * u, 196, 344, 3.2 * u, shade(c, 0.80));
      // ön taş / tuğ
      p.dot(cx, crown + 8 * u, 8 * u, s.hatBand || "#b8262e");
      break;
    }
    case "kavuk": {
      // Osmanlı kavuğu: başa oturan yuvarlak gövde + sarık katları
      const c = s.hatCol || "#f4efe4", top = crown - 56 * u;
      const pts = [];
      for (let i = 0; i <= 26; i++) { const t = Math.PI + (Math.PI * i) / 26; pts.push([cx + 50 * u * Math.cos(t), top + 34 * u + 40 * u * Math.sin(t)]); }
      pts.push([cx + 52 * u, crown + 16 * u]); pts.push([cx - 52 * u, crown + 16 * u]);
      p.poly(pts, c, p.ol);
      for (let i = 0; i < 3; i++) p.arc(cx, top + 28 * u + i * 22 * u, 48 * u - i * 3 * u, 26 * u, 196, 344, 3.4 * u, shade(c, 0.82));
      p.poly(rrect(cx - 54 * u, crown + 2 * u, cx + 54 * u, crown + 20 * u, 8 * u), s.hatBand || "#c9a24a");
      break;
    }
    case "police": {
      p.poly(rrect(cx - 50 * u, crown - 34 * u, cx + 50 * u, crown + 10 * u, 10 * u), s.hatCol || "#22305a");
      p.poly([[cx - 44 * u, crown + 6 * u], [cx + 44 * u, crown + 6 * u], [cx + 56 * u, crown + 20 * u], [cx - 56 * u, crown + 20 * u]], INK, 0);
      p.dot(cx, crown - 12 * u, 8 * u, "#e8c45a");
      break;
    }
    // --- NothingVI eklenenler ---
    case "beanie": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + a * 0.99 * Math.cos(t), hc - b * 0.2 + b * 0.88 * Math.sin(t)]); }
      p.poly(pts, s.hatCol || "#b8434a");
      p.poly(rrect(cx - a * 1.02, hc - b * 0.3, cx + a * 1.02, hc - b * 0.08, 8 * u), shade(s.hatCol || "#b8434a", 0.82));
      p.dot(cx, crown - 6 * u, 11 * u, s.hatBand || "#f4efe4");
      break;
    }
    case "kalpak": {
      p.poly(rrect(cx - 48 * u, crown - 58 * u, cx + 48 * u, crown + 16 * u, 18 * u), s.hatCol || "#3a2a20");
      for (let i = 0; i < 16; i++) p.dot(cx - 44 * u + i * 6 * u, crown - 52 * u + 8 * u * Math.sin(i * 2.1), 5 * u, shade(s.hatCol || "#3a2a20", 1.25));
      break;
    }
    case "basortu": case "scarf": {
      const c = s.hatCol || "#c2576a";
      // 1) omuza inen örtü — üst kenarı çene altında kalsın ki ağız görünsün
      p.poly([[cx - a * 0.94, hc + b * 0.14], [cx - a * 1.00, hc + b * 1.02], [cx - a * 0.54, hc + b * 1.22],
              [cx + a * 0.54, hc + b * 1.22], [cx + a * 1.00, hc + b * 1.02], [cx + a * 0.94, hc + b * 0.14],
              [cx + a * 0.56, hc + b * 0.94], [cx - a * 0.56, hc + b * 0.94]],
             shade(c, 0.88), p.ol);
      // 2) yüzü çerçeveleyen bant — dış kavisten gidip iç kavisten dönülür, yüz açıkta kalır
      const A0 = Math.PI * 0.74, A1 = Math.PI * 2.26, N = 30, pts = [];
      for (let i = 0; i <= N; i++) { const t = A0 + ((A1 - A0) * i) / N; pts.push([cx + a * 1.11 * Math.cos(t), hc - b * 0.05 + b * 1.11 * Math.sin(t)]); }
      for (let i = N; i >= 0; i--) { const t = A0 + ((A1 - A0) * i) / N; pts.push([cx + a * 0.88 * Math.cos(t), hc - b * 0.02 + b * 0.90 * Math.sin(t)]); }
      p.poly(pts, c, p.ol);
      // 3) çene altı düğümü
      p.ell(cx + a * 0.28, hc + b * 0.98, 13 * u, 10 * u, shade(c, 1.1), p.ol * 0.8);
      break;
    }
    case "graduation": case "kep": {
      p.poly(rrect(cx - 36 * u, crown - 16 * u, cx + 36 * u, crown + 14 * u, 4 * u), s.hatCol || "#20232e");
      p.poly([[cx - 76 * u, crown - 16 * u], [cx + 76 * u, crown - 16 * u], [cx + 50 * u, crown - 34 * u], [cx - 50 * u, crown - 34 * u]], s.hatCol || "#20232e");
      p.limb([[cx + 10 * u, crown - 25 * u], [cx + 62 * u, crown - 20 * u], [cx + 66 * u, crown + 18 * u]], s.hatBand || "#e8c45a", 4 * u);
      break;
    }
    case "wizard": case "sihirbaz": {
      p.poly([[cx - 52 * u, crown + 16 * u], [cx, crown - 118 * u], [cx + 52 * u, crown + 16 * u]], s.hatCol || "#3b3480");
      p.poly(rrect(cx - 74 * u, crown + 10 * u, cx + 74 * u, crown + 24 * u, 7 * u), s.hatCol || "#3b3480");
      for (const [dx, dy] of [[-14, -40], [12, -66], [0, -92]]) { const pts = []; for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? 4 * u : 9 * u; pts.push([cx + dx * u + rr * Math.cos(an), crown + dy * u + rr * Math.sin(an)]); } p.poly(pts, "#ffe066", 0); }
      break;
    }
    case "pirate": case "korsan": {
      p.poly([[cx - 74 * u, crown + 14 * u], [cx - 46 * u, crown - 40 * u], [cx + 46 * u, crown - 40 * u], [cx + 74 * u, crown + 14 * u], [cx + 40 * u, crown + 6 * u], [cx - 40 * u, crown + 6 * u]], s.hatCol || "#20232e");
      p.dot(cx, crown - 18 * u, 11 * u, "#f4efe4");
      break;
    }
    case "cowboy": case "kovboy": {
      p.poly([[cx - 44 * u, crown + 8 * u], [cx - 36 * u, crown - 46 * u], [cx + 36 * u, crown - 46 * u], [cx + 44 * u, crown + 8 * u]], s.hatCol || "#8a6a3a");
      p.poly([[cx - 88 * u, crown + 10 * u], [cx - 56 * u, crown + 2 * u], [cx + 56 * u, crown + 2 * u], [cx + 88 * u, crown + 10 * u], [cx + 56 * u, crown + 22 * u], [cx - 56 * u, crown + 22 * u]], s.hatCol || "#8a6a3a");
      p.poly(rrect(cx - 40 * u, crown - 6 * u, cx + 40 * u, crown + 4 * u, 2 * u), s.hatBand || "#4a3020", 0);
      break;
    }
    case "santa": case "noel": {
      const c = s.hatCol || "#c62b33";
      p.poly([[cx - 48 * u, crown + 14 * u], [cx - 20 * u, crown - 76 * u], [cx + 50 * u, crown - 52 * u], [cx + 48 * u, crown + 14 * u]], c);
      p.poly(rrect(cx - 56 * u, crown + 6 * u, cx + 56 * u, crown + 26 * u, 10 * u), "#f4f4f4");
      p.dot(cx + 54 * u, crown - 54 * u, 15 * u, "#f4f4f4");
      break;
    }
    case "laurel": case "defne": {
      const col = s.hatCol || "#5f9e4a";
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const t = rad(192 + i * 14);                       // yandan tepeye doğru
          const px = cx + side * a * 1.03 * Math.abs(Math.cos(t));
          const py = hc + b * 1.03 * Math.sin(t);
          p.ell(px, py, 15 * u, 7 * u, shade(col, i % 2 ? 1.08 : 0.92), 2.8 * u, side * (82 - i * 15));
        }
      }
      break;
    }
    case "miner": case "madenci": {
      const pts = []; for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; pts.push([cx + a * 0.92 * Math.cos(t), crown + 26 * u + 58 * u * Math.sin(t)]); }
      p.poly(pts, s.hatCol || "#3a4a5a");
      p.poly(rrect(cx - a * 1.1, crown + 18 * u, cx + a * 1.1, crown + 30 * u, 5 * u), s.hatCol || "#3a4a5a");
      p.ell(cx, crown - 14 * u, 13 * u, 13 * u, "#ffe066", 3 * u);
      break;
    }
    case "headphones": case "kulaklik": {
      p.arc(cx, hc - b * 0.5, a * 1.05, b * 0.6, 185, 355, 9 * u, s.hatCol || "#2b2f3a");
      for (const side of [-1, 1]) p.poly(rrect(cx + side * a * 1.02 - 13 * u, hc - 18 * u, cx + side * a * 1.02 + 13 * u, hc + 22 * u, 10 * u), s.hatCol || "#2b2f3a");
      break;
    }
    case "bandana": {
      const c = s.hatCol || "#b8434a";
      p.poly([[cx - a * 1.0, hc - b * 0.28], [cx + a * 1.0, hc - b * 0.28], [cx + a * 0.98, hc - b * 0.62], [cx - a * 0.98, hc - b * 0.62]], c, p.ol);
      p.poly([[cx + a * 0.95, hc - b * 0.5], [cx + a * 1.35, hc - b * 0.3], [cx + a * 1.3, hc - b * 0.62]], c, p.ol);
      break;
    }
  }
};

// ---------- elde tutulan obje ----------
export const drawProp = (p, kind, x, y, u, opt = {}) => {
  switch (kind) {
    case "paper": { p.poly(rrect(x - 26 * u, y - 34 * u, x + 26 * u, y + 34 * u, 2 * u), "#fbf8ef", 3 * u); for (let i = 0; i < 5; i++) p.stroke([[x - 17 * u, y - 20 * u + i * 9 * u], [x + (i === 4 ? 4 : 17) * u, y - 20 * u + i * 9 * u]], 2.2 * u, "#9aa0b0"); if (opt.stamp) p.ell(x + 8 * u, y + 20 * u, 9 * u, 9 * u, null, 3 * u); break; }
    case "money": { for (let i = 2; i >= 0; i--) { p.poly(rrect(x - 32 * u + i * 3 * u, y - 16 * u - i * 5 * u, x + 32 * u + i * 3 * u, y + 16 * u - i * 5 * u, 3 * u), "#6fb46a", 3 * u); } p.ell(x + 6 * u, y - 10 * u, 8 * u, 8 * u, "#9fd59a", 2.4 * u); p.poly(rrect(x - 4 * u, y - 26 * u, x + 4 * u, y + 6 * u, 1), "#f0e3a8", 0); break; }
    case "bag": { if (opt.gold) for (const [dx, dy] of [[-10, -30], [8, -34], [0, -40]]) p.ell(x + dx * u, y + dy * u, 11 * u, 11 * u, "#f2c23a", 2.6 * u); p.poly([[x - 30 * u, y + 34 * u], [x - 34 * u, y - 4 * u], [x - 12 * u, y - 24 * u], [x + 12 * u, y - 24 * u], [x + 34 * u, y - 4 * u], [x + 30 * u, y + 34 * u]], opt.col || "#c79a5b", 3.2 * u); p.stroke([[x - 14 * u, y - 22 * u], [x + 14 * u, y - 22 * u]], 5 * u, opt.tie || INK); if (opt.text !== "") p.text(opt.text || "$", x, y + 10 * u, 34 * u, INK); break; }
    case "phone": p.poly(rrect(x - 14 * u, y - 26 * u, x + 14 * u, y + 26 * u, 5 * u), "#2b2f3a", 3 * u); p.poly(rrect(x - 10 * u, y - 20 * u, x + 10 * u, y + 18 * u, 2 * u), "#8fd0ff", 0); break;
    case "cup": p.poly([[x - 16 * u, y - 18 * u], [x + 16 * u, y - 18 * u], [x + 12 * u, y + 20 * u], [x - 12 * u, y + 20 * u]], opt.col || WHITE, 3 * u); p.arc(x + 18 * u, y - 2 * u, 8 * u, 9 * u, -80, 80, 3 * u); break;
    case "key": p.ell(x, y - 18 * u, 11 * u, 11 * u, "#f2c23a", 3 * u); p.limb([[x, y - 7 * u], [x, y + 26 * u]], "#f2c23a", 6 * u); p.limb([[x, y + 18 * u], [x + 9 * u, y + 18 * u]], "#f2c23a", 5 * u); break;
    case "coin": p.ell(x, y, 16 * u, 16 * u, "#f2c23a", 3 * u); p.ell(x, y, 10 * u, 10 * u, null, 2 * u); break;
    case "briefcase": p.poly(rrect(x - 36 * u, y - 14 * u, x + 36 * u, y + 30 * u, 5 * u), "#6b4428", 3 * u); p.poly(rrect(x - 12 * u, y - 24 * u, x + 12 * u, y - 12 * u, 3 * u), null, 3 * u); break;
    case "letter": p.poly(rrect(x - 32 * u, y - 20 * u, x + 32 * u, y + 20 * u, 2 * u), "#f4ecd6", 3 * u); p.stroke([[x - 32 * u, y - 20 * u], [x, y + 4 * u], [x + 32 * u, y - 20 * u]], 2.6 * u); p.dot(x, y + 4 * u, 6 * u, "#b8262e"); break;
    case "sign": {
      p.limb([[x, y + 10 * u], [x, y + 120 * u]], "#8a6a46", 7 * u);
      p.poly(rrect(x - 70 * u, y - 46 * u, x + 70 * u, y + 20 * u, 6 * u), opt.col || "#fbf3dc", 3.4 * u);
      if (opt.text) p.text(opt.text, x, y - 13 * u, (opt.size || 26) * u, opt.ink || INK);
      break;
    }
    case "magnifier": p.ell(x, y - 12 * u, 18 * u, 18 * u, "#cfe9ff", 4 * u); p.limb([[x + 12 * u, y + 2 * u], [x + 30 * u, y + 30 * u]], "#6b4428", 6 * u); break;
    case "pen": p.limb([[x - 4 * u, y + 20 * u], [x + 6 * u, y - 24 * u]], "#2f5fb0", 5 * u); break;
    case "scroll": p.poly(rrect(x - 22 * u, y - 36 * u, x + 22 * u, y + 36 * u, 3 * u), "#f2e2b8", 3 * u); p.ell(x, y - 36 * u, 26 * u, 6 * u, "#e2cc96", 3 * u); p.ell(x, y + 36 * u, 26 * u, 6 * u, "#e2cc96", 3 * u); break;
    case "laptop": p.poly([[x - 40 * u, y + 8 * u], [x + 40 * u, y + 8 * u], [x + 48 * u, y + 18 * u], [x - 48 * u, y + 18 * u]], "#9aa3b2", 3 * u); p.poly(rrect(x - 36 * u, y - 40 * u, x + 36 * u, y + 8 * u, 3 * u), "#2b2f3a", 3 * u); p.poly(rrect(x - 31 * u, y - 35 * u, x + 31 * u, y + 3 * u, 2 * u), opt.col || "#7cc4ff", 0); break;
    case "ticket": p.poly(rrect(x - 30 * u, y - 16 * u, x + 30 * u, y + 16 * u, 3 * u), opt.col || "#f6d36b", 3 * u); if (opt.text) p.text(opt.text, x, y, 14 * u, INK); break;
    // --- NothingVI eklenenler ---
    case "book": case "kitap":
      p.poly(rrect(x - 26 * u, y - 32 * u, x + 26 * u, y + 32 * u, 3 * u), opt.col || "#8a3a3a", 3 * u);
      p.poly(rrect(x - 20 * u, y - 27 * u, x + 24 * u, y + 27 * u, 2 * u), "#f4efe0", 2 * u);
      p.stroke([[x, y - 30 * u], [x, y + 30 * u]], 3 * u);
      if (opt.text) p.text(opt.text, x, y, 13 * u, INK);
      break;
    case "sword": case "kilic":
      p.limb([[x - 4 * u, y + 34 * u], [x + 4 * u, y - 44 * u]], "#c9d2dc", 9 * u);
      p.limb([[x - 14 * u, y + 24 * u], [x + 14 * u, y + 20 * u]], "#8a6a3a", 7 * u);
      p.limb([[x - 6 * u, y + 30 * u], [x - 10 * u, y + 44 * u]], "#6b4428", 8 * u);
      break;
    case "torch": case "mesale":
      p.limb([[x, y + 36 * u], [x, y - 10 * u]], "#6b4428", 8 * u);
      p.poly([[x - 16 * u, y - 10 * u], [x, y - 48 * u], [x + 16 * u, y - 10 * u]], "#f0962c", 3 * u);
      p.poly([[x - 8 * u, y - 12 * u], [x, y - 36 * u], [x + 8 * u, y - 12 * u]], "#ffe066", 0);
      break;
    case "hammer": case "cekic":
      p.limb([[x, y + 36 * u], [x, y - 18 * u]], "#8a6a3a", 7 * u);
      p.poly(rrect(x - 22 * u, y - 32 * u, x + 22 * u, y - 14 * u, 3 * u), "#8d97a6", 3 * u);
      break;
    case "broom": case "supurge":
      p.limb([[x, y - 42 * u], [x, y + 26 * u]], "#9a7a4a", 6 * u);
      p.poly([[x - 16 * u, y + 24 * u], [x + 16 * u, y + 24 * u], [x + 20 * u, y + 52 * u], [x - 20 * u, y + 52 * u]], "#c9a24a", 3 * u);
      break;
    case "umbrella": case "semsiye":
      p.limb([[x, y - 24 * u], [x, y + 44 * u]], "#3a2a20", 5 * u);
      p.arc(x, y - 24 * u, 38 * u, 30 * u, 180, 360, 5 * u, opt.col || "#2f6fb5");
      p.poly([[x - 38 * u, y - 24 * u], [x - 19 * u, y - 44 * u], [x, y - 24 * u], [x + 19 * u, y - 44 * u], [x + 38 * u, y - 24 * u]], opt.col || "#2f6fb5", 3 * u);
      break;
    case "flag": case "bayrak":
      p.limb([[x, y - 52 * u], [x, y + 46 * u]], "#8a6a3a", 5 * u);
      p.poly([[x + 2 * u, y - 50 * u], [x + 54 * u, y - 38 * u], [x + 2 * u, y - 14 * u]], opt.col || "#c62b33", 3 * u);
      break;
    case "basket": case "sepet":
      p.poly([[x - 30 * u, y - 8 * u], [x + 30 * u, y - 8 * u], [x + 23 * u, y + 32 * u], [x - 23 * u, y + 32 * u]], "#c9a24a", 3.2 * u);
      p.arc(x, y - 8 * u, 26 * u, 24 * u, 180, 360, 4 * u, "#9a7a3a");
      break;
    case "bottle": case "sise":
      p.poly(rrect(x - 13 * u, y - 10 * u, x + 13 * u, y + 34 * u, 5 * u), opt.col || "#3f8a4a", 3 * u);
      p.poly(rrect(x - 5 * u, y - 32 * u, x + 5 * u, y - 8 * u, 2 * u), opt.col || "#3f8a4a", 3 * u);
      p.poly(rrect(x - 6 * u, y - 38 * u, x + 6 * u, y - 30 * u, 2 * u), "#8a6a3a", 0);
      break;
    case "camera": case "kamera":
      p.poly(rrect(x - 30 * u, y - 18 * u, x + 30 * u, y + 20 * u, 5 * u), "#2b2f3a", 3 * u);
      p.ell(x + 4 * u, y + 2 * u, 15 * u, 15 * u, "#6fa8d8", 3 * u);
      p.poly(rrect(x - 26 * u, y - 26 * u, x - 8 * u, y - 16 * u, 2 * u), "#2b2f3a", 0);
      break;
    case "mic": case "mikrofon":
      p.ell(x, y - 18 * u, 14 * u, 17 * u, "#4a4f5a", 3 * u);
      p.limb([[x, y - 2 * u], [x, y + 34 * u]], "#2b2f3a", 7 * u);
      break;
    case "candle": case "mum":
      p.poly(rrect(x - 9 * u, y - 14 * u, x + 9 * u, y + 30 * u, 3 * u), "#f4efe0", 3 * u);
      p.poly([[x - 6 * u, y - 16 * u], [x, y - 38 * u], [x + 6 * u, y - 16 * u]], "#ffcf4a", 2.4 * u);
      break;
    case "lantern": case "fener":
      p.poly(rrect(x - 16 * u, y - 18 * u, x + 16 * u, y + 20 * u, 3 * u), "#ffe9a8", 3 * u);
      p.poly(rrect(x - 19 * u, y - 24 * u, x + 19 * u, y - 16 * u, 2 * u), "#4a4f5a", 0);
      p.arc(x, y - 26 * u, 13 * u, 13 * u, 180, 360, 3.4 * u);
      break;
    case "shovel": case "kurek":
      p.limb([[x, y - 40 * u], [x, y + 20 * u]], "#9a7a4a", 6 * u);
      p.poly([[x - 16 * u, y + 18 * u], [x + 16 * u, y + 18 * u], [x + 12 * u, y + 48 * u], [x - 12 * u, y + 48 * u]], "#8d97a6", 3 * u);
      break;
    case "scales": case "terazi":
      p.limb([[x, y - 34 * u], [x, y + 28 * u]], "#c9a24a", 5 * u);
      p.limb([[x - 30 * u, y - 30 * u], [x + 30 * u, y - 30 * u]], "#c9a24a", 4 * u);
      for (const sx of [-30, 30]) p.arc(x + sx * u, y - 16 * u, 13 * u, 10 * u, 0, 180, 3.4 * u, "#c9a24a");
      break;
    case "gavel": case "tokmak":
      p.limb([[x - 16 * u, y + 24 * u], [x + 14 * u, y - 12 * u]], "#8a6a3a", 6 * u);
      p.poly(rrect(x + 4 * u, y - 32 * u, x + 36 * u, y - 6 * u, 5 * u), "#6b4428", 3 * u);
      break;
    case "test": case "tup":
      p.poly(rrect(x - 9 * u, y - 32 * u, x + 9 * u, y + 30 * u, 9 * u), "#d8f0ff", 3 * u);
      p.poly(rrect(x - 7 * u, y + 2 * u, x + 7 * u, y + 28 * u, 7 * u), opt.col || "#5fcf7a", 0);
      break;
    case "crown2": case "tac":
      p.poly([[x - 26 * u, y + 14 * u], [x - 28 * u, y - 16 * u], [x - 12 * u, y - 2 * u], [x, y - 22 * u], [x + 12 * u, y - 2 * u], [x + 28 * u, y - 16 * u], [x + 26 * u, y + 14 * u]], "#f2c23a", 3 * u);
      break;
    case "clock": case "saat":
      p.ell(x, y, 26 * u, 26 * u, "#f4efe0", 3.4 * u);
      p.stroke([[x, y], [x, y - 16 * u]], 3 * u); p.stroke([[x, y], [x + 12 * u, y + 6 * u]], 3 * u);
      break;
    case "box": case "kutu":
      p.poly(rrect(x - 28 * u, y - 20 * u, x + 28 * u, y + 26 * u, 3 * u), "#c79a5b", 3 * u);
      p.stroke([[x, y - 20 * u], [x, y + 26 * u]], 3 * u);
      p.stroke([[x - 28 * u, y - 4 * u], [x + 28 * u, y - 4 * u]], 3 * u);
      break;
    case "bread": case "ekmek":
      p.ell(x, y, 32 * u, 17 * u, opt.col || "#d8a95b", 3.2 * u);
      for (let i = -2; i <= 2; i++) p.stroke([[x + i * 11 * u - 4 * u, y - 10 * u], [x + i * 11 * u + 4 * u, y - 2 * u]], 2.4 * u, "#a87a3a");
      break;
    case "fish": case "balik":
      p.ell(x, y, 28 * u, 15 * u, opt.col || "#6fa8d8", 3 * u);
      p.poly([[x + 24 * u, y], [x + 42 * u, y - 14 * u], [x + 42 * u, y + 14 * u]], opt.col || "#6fa8d8", 3 * u);
      p.dot(x - 14 * u, y - 4 * u, 3.4 * u, INK);
      break;
    case "telescope": case "teleskop":
      p.limb([[x - 26 * u, y + 14 * u], [x + 26 * u, y - 18 * u]], "#4a4f5a", 11 * u);
      p.ell(x + 28 * u, y - 20 * u, 10 * u, 10 * u, "#9fd0f0", 3 * u);
      break;
    case "guitar": case "saz":
      p.ell(x, y + 14 * u, 24 * u, 28 * u, opt.col || "#a8743f", 3.2 * u);
      p.limb([[x, y - 6 * u], [x + 6 * u, y - 52 * u]], "#6b4428", 8 * u);
      p.dot(x, y + 10 * u, 8 * u, INK);
      break;
    case "phone2": case "telefonEski":
      p.poly(rrect(x - 22 * u, y - 2 * u, x + 22 * u, y + 22 * u, 4 * u), "#2b2f3a", 3 * u);
      p.arc(x, y - 4 * u, 22 * u, 18 * u, 180, 360, 7 * u, "#2b2f3a");
      break;
    case "none": case "yok": break;
  }
};

// ---------- karakter ----------
// spec: { skin, shirt, pants, shoes, jacket, tie, dress, apron, hat, hatCol, hatBand, hair, hairCol, moustache, beard, glasses, build, seed, belly }
// st:   { face, look, blink, arms (ad veya [[u,l],[u,l]]), legs: stand|walk|sit|run, phase, tilt, headTilt, bob, talk, prop:{kind,hand,text,...}, lean }
/** görüş yönü: 0 = cepheden, 0.55 = üç çeyrek, 1 = profil. flip ile sola döner. */
const VIEW = { on: 0, front: 0, "3/4": 0.55, q3: 0.55, ucceyrek: 0.55, yan: 1, side: 1, profil: 1 };

export function drawChar(g, spec, st = {}) {
  const p = new Pen(g), u = 1;
  const build = spec.build || "adult", kid = build === "kid" || build === "cocuk", stout = build === "stout" || build === "tombul";
  const tall = build === "tall" || build === "uzun", thin = build === "thin" || build === "ince", elder = build === "elder" || build === "yasli";
  const skin = spec.skin || SKINS[0], seed = spec.seed || 1;
  const vw = typeof st.view === "number" ? clamp(st.view, 0, 1) : (VIEW[st.view] ?? 0);
  const sole = 975;
  const legLen = kid ? 230 : tall ? 380 : 330;
  const torsoH = kid ? 170 : stout ? 230 : tall ? 225 : 215;
  let torsoW = kid ? 118 : stout ? 190 : thin ? 118 : 150;
  torsoW *= 1 - 0.30 * vw;                                  // profilden gövde incelir
  const headA = (kid ? 142 : 156) * (1 - 0.06 * vw), headB = kid ? 134 : 144;
  const ph = (st.phase || 0) * Math.PI * 2, legs = st.legs || "stand";
  const bob = legs === "walk" ? 10 * Math.abs(Math.sin(ph)) : legs === "run" ? 22 * Math.abs(Math.sin(ph)) : 0;
  const sit = legs === "sit";
  const crouch = legs === "crouch" || legs === "kneel";
  const jump = legs === "jump";
  const hipY = (sit ? sole - 150 : crouch ? sole - legLen * 0.55 : sole - legLen) - bob + (st.bob || 0)
    - (jump ? 60 : 0) + (elder ? 18 : 0);
  const cx = 300, top = hipY - torsoH, shoulderY = top + 38;
  const tilt = rad(st.tilt || 0);
  g.save();
  g.translate(cx, sole); g.rotate(tilt * 0.35); g.translate(-cx, -sole);

  // bacaklar + ayaklar
  const legCol = spec.pants || "#3b3f52", shoe = spec.shoes || INK, lw = kid ? 16 : thin ? 15 : 18;
  const spread = 1 - 0.55 * vw;                             // profilden bacaklar üst üste biner
  const hipL = [cx - torsoW * 0.22 * spread - vw * 8, hipY - 6], hipR = [cx + torsoW * 0.22 * spread + vw * 8, hipY - 6];
  let fL, fR;
  if (sit) { fL = [cx - 70 * spread, sole - 150]; fR = [cx + 70 * spread, sole - 150]; }
  else if (legs === "walk" || legs === "run") {
    const amp = legs === "run" ? 70 : 42, lift = legs === "run" ? 60 : 26;
    fL = [hipL[0] + amp * Math.sin(ph), sole - Math.max(0, lift * Math.sin(ph + Math.PI))];
    fR = [hipR[0] + amp * Math.sin(ph + Math.PI), sole - Math.max(0, lift * Math.sin(ph))];
  } else if (jump) { fL = [hipL[0] - 26, sole - 54]; fR = [hipR[0] + 20, sole - 30]; }
  else if (legs === "kneel") { fL = [hipL[0] - 10, sole]; fR = [hipR[0] + 46, sole]; }
  else if (legs === "crouch") { fL = [hipL[0] - 34, sole]; fR = [hipR[0] + 34, sole]; }
  else if (legs === "tiptoe") { fL = [hipL[0] - 6, sole + 6]; fR = [hipR[0] + 6, sole + 6]; }
  else if (legs === "skid") { fL = [hipL[0] - 58, sole]; fR = [hipR[0] + 26, sole]; }
  else if (legs === "fall") { fL = [hipL[0] - 48, sole - 120]; fR = [hipR[0] + 30, sole - 80]; }
  else if (legs === "lie") { fL = [cx + 120, sole]; fR = [cx + 150, sole - 14]; }
  else { fL = [hipL[0] - 8, sole]; fR = [hipR[0] + 8, sole]; }
  const knee = (h, f, side) =>
    sit ? [h[0] + side * 14, h[1] + 4]
      : crouch ? [(h[0] + f[0]) / 2 + side * 34, (h[1] + f[1]) / 2 - 10]
        : [(h[0] + f[0]) / 2 + side * 6, (h[1] + f[1]) / 2];
  for (const [h, f, side] of [[hipL, fL, -1], [hipR, fR, 1]]) {
    const col = mix(legCol, INK, side < 0 ? 0.25 + 0.18 * vw : 0.25);   // uzak bacak koyulaşır
    if (sit) { p.limb([h, [f[0], h[1] + 10], [f[0], sole - 8]], col, lw); p.ell(f[0] + side * 14, sole - 6, 30, 13, shoe, 7); }
    else { p.limb([h, knee(h, f, side), f], col, lw); p.ell(f[0] + side * 16 * spread + vw * 14, f[1] - 6, 30 + vw * 6, 13, shoe, 7); }
  }
  // elbise/etek bacakların üstüne
  if (spec.dress) {
    const pts = [[cx - torsoW * 0.5, top + 80], [cx + torsoW * 0.5, top + 80], [cx + torsoW * 0.82, hipY + 70], [cx - torsoW * 0.82, hipY + 70]];
    p.poly(pts, spec.dress);
  }
  // kanatlar (gövdenin arkasında)
  if (spec.wings) {
    const flap = st.flap ?? 20, wc = spec.wingCol || "#efe3cc", wt = spec.wingTip || "#8a6a46";
    for (const side of [-1, 1]) {
      const bx = cx + side * torsoW * 0.28, by = top + 34;
      for (let k = 5; k >= 0; k--) {
        const L = 370 - k * 36, w = 42 - k * 2;
        const ex = bx + side * Math.cos(rad(flap - k * 13 + 10)) * L, ey = by - Math.sin(rad(flap - k * 13 + 10)) * L;
        const mxp = (bx + ex) / 2, myp = (by + ey) / 2, ang = Math.atan2(ey - by, ex - bx) * 180 / Math.PI;
        p.ell(mxp, myp, L / 2, w, k < 2 ? wt : wc, 6, ang);
      }
      p.ell(bx + side * 55, by + 4, 85, 46, wc, 6, side * -(flap - 10));
    }
  }
  // gövde (fasulye)
  const lean = (st.lean || 0) * 30;
  const body = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const wy = s > 0 ? 1 + 0.12 * s : 1 - 0.08 * -s;
    body.push([cx + lean * (0.5 - (s + 1) / 2) + (torsoW / 2) * wy * Math.sign(c) * Math.pow(Math.abs(c), 0.8), top + torsoH / 2 + (torsoH / 2) * Math.sign(s) * Math.pow(Math.abs(s), 0.9)]);
  }
  const shirt = spec.shirt || "#3f6fb5";
  p.crescent(body, shirt, shade(shirt, 0.74), cx, top + torsoH / 2, torsoW * 0.6);
  if (spec.jacket) {
    p.clip(body, () => {
      p.poly([[cx - torsoW, top - 10], [cx - 14, top - 10], [cx - 6, top + torsoH * 0.62], [cx - torsoW, hipY + 40]], spec.jacket, 0);
      p.poly([[cx + torsoW, top - 10], [cx + 14, top - 10], [cx + 6, top + torsoH * 0.62], [cx + torsoW, hipY + 40]], spec.jacket, 0);
      p.stroke([[cx - 16, top], [cx - 4, top + torsoH * 0.6]], 5); p.stroke([[cx + 16, top], [cx + 4, top + torsoH * 0.6]], 5);
    });
  }
  if (spec.apron) p.clip(body, () => p.poly(rrect(cx - torsoW * 0.32, top + 40, cx + torsoW * 0.32, hipY + 30, 12), spec.apron, 5));
  if (spec.vest || spec.yelek) p.clip(body, () => { const c = spec.vest || spec.yelek; p.poly([[cx - torsoW * 0.62, top + 4], [cx - 16, top + 4], [cx - 10, top + torsoH * 0.7], [cx - torsoW * 0.62, hipY + 10]], c, 0); p.poly([[cx + torsoW * 0.62, top + 4], [cx + 16, top + 4], [cx + 10, top + torsoH * 0.7], [cx + torsoW * 0.62, hipY + 10]], c, 0); });
  if (spec.robe || spec.kaftan) { const c = spec.robe || spec.kaftan; p.poly([[cx - torsoW * 0.56, top + 20], [cx + torsoW * 0.56, top + 20], [cx + torsoW * 0.95, hipY + 150], [cx - torsoW * 0.95, hipY + 150]], c, p.ol); p.stroke([[cx, top + 20], [cx, hipY + 140]], 5, shade(c, 0.78)); }
  if (spec.labcoat || spec.onluk) { const c = spec.labcoat || spec.onluk; p.poly([[cx - torsoW * 0.6, top + 6], [cx + torsoW * 0.6, top + 6], [cx + torsoW * 0.72, hipY + 90], [cx - torsoW * 0.72, hipY + 90]], c, p.ol); p.stroke([[cx, top + 30], [cx, hipY + 80]], 4, shade(c, 0.82)); }
  if (spec.pattern) p.clip(body, () => {
    const c = spec.patternCol || shade(shirt, 0.78);
    if (spec.pattern === "stripe" || spec.pattern === "cizgi") for (let y = top; y < hipY + 20; y += 26) p.poly([[cx - torsoW, y], [cx + torsoW, y], [cx + torsoW, y + 11], [cx - torsoW, y + 11]], c, 0);
    else if (spec.pattern === "dots" || spec.pattern === "puan") for (let y = top + 16; y < hipY + 10; y += 30) for (let x = cx - torsoW; x < cx + torsoW; x += 30) p.dot(x + (Math.round(y) % 60 ? 15 : 0), y, 6, c);
    else if (spec.pattern === "vstripe") for (let x = cx - torsoW; x < cx + torsoW; x += 26) p.poly([[x, top], [x + 10, top], [x + 10, hipY + 20], [x, hipY + 20]], c, 0);
  });
  if (spec.tie) p.poly([[cx - 9, top + 6], [cx + 9, top + 6], [cx + 13, top + 70], [cx, top + 88], [cx - 13, top + 70]], spec.tie, 5);
  if (spec.bowtie || spec.papyon) { const c = spec.bowtie || spec.papyon; p.poly([[cx - 26, top + 2], [cx - 5, top + 14], [cx - 26, top + 26]], c, 4); p.poly([[cx + 26, top + 2], [cx + 5, top + 14], [cx + 26, top + 26]], c, 4); p.dot(cx, top + 14, 7, shade(c, 0.8)); }
  if (spec.scarf || spec.atki) { const c = spec.scarf || spec.atki; p.poly(rrect(cx - torsoW * 0.5, top - 10, cx + torsoW * 0.5, top + 26, 10), c, 5); p.poly(rrect(cx + 8, top + 18, cx + 34, top + 110, 8), c, 5); }
  if (spec.buttons) for (let i = 0; i < 3; i++) p.dot(cx, top + 60 + i * 38, 6, spec.buttons);
  if (spec.belt) p.clip(body, () => p.poly(rrect(cx - torsoW, hipY - 30, cx + torsoW, hipY - 10, 2), spec.belt, 5));
  if (spec.logo) p.text(spec.logo, cx, top + torsoH * 0.52, Math.min(44, 300 / Math.max(2, spec.logo.length)), spec.logoCol || "#ffffff");
  p.poly(body, null, p.ol);

  // kollar
  let arms = st.arms || "hang";
  const sway = legs === "walk" ? 16 * Math.sin(ph) : legs === "run" ? 34 * Math.sin(ph) : 0;
  const armCol = spec.jacket ? mix(spec.jacket, INK, 0.12) : mix(shirt, INK, 0.12), aw = kid ? 14 : 16, U = kid ? 96 : 112, L = kid ? 86 : 100;
  const hands = [];
  if (arms === "cross") {
    p.limb([[cx - torsoW * 0.42, shoulderY], [cx - torsoW * 0.25, shoulderY + 90], [cx + torsoW * 0.3, shoulderY + 70]], armCol, aw);
    p.limb([[cx + torsoW * 0.42, shoulderY], [cx + torsoW * 0.25, shoulderY + 90], [cx - torsoW * 0.3, shoulderY + 76]], armCol, aw);
    p.dot(cx + torsoW * 0.3, shoulderY + 70, 13, skin); p.dot(cx - torsoW * 0.3, shoulderY + 76, 13, skin);
  } else {
    const A = typeof arms === "string" ? ARMS[arms] || ARMS.hang : arms;
    // profilde uzak kol önce ve koyu çizilir (derinlik hissi)
    [[-1, A[0], sway], [1, A[1], -sway]].forEach(([side, [ua, la], sw]) => {
      const sx = cx + side * torsoW * 0.44 + vw * side * 6, sy = shoulderY;
      const wave = arms === "wave" && side === 1 ? 18 * Math.sin((st.phase || 0) * Math.PI * 6) : 0;
      const a1 = rad(ua + sw * 0.4 * side), a2 = rad(ua + la + wave + sw * 0.2 * side);
      const e = [sx + side * U * Math.sin(a1), sy + U * Math.cos(a1)], h = [e[0] + side * L * Math.sin(a2), e[1] + L * Math.cos(a2)];
      const col = side < 0 ? mix(armCol, INK, 0.22 * vw) : armCol;
      p.limb([[sx, sy], e, h], col, aw);
      p.ell(h[0], h[1], 14, 14, side < 0 ? mix(skin, INK, 0.18 * vw) : skin, 6);
      hands.push(h);
    });
  }

  // kafa
  const hTilt = rad(st.headTilt || 0) + tilt * 0.3;
  const hc = top - headB + 26, crown = hc - headB;
  g.save(); g.translate(cx, top + 10); g.rotate(hTilt); g.translate(-cx, -(top + 10));
  const head = headPts(cx, hc, headA, headB, seed, 96, vw);
  if (spec.hair === "long") drawHair(p, spec, cx, crown, hc, headA, headB, u);
  // profilde kulak kafanın arkasında kalır
  if (vw > 0.35) { p.ell(cx - headA * (0.52 + 0.3 * vw), hc + 6, 15 * vw + 6, 20 * vw + 8, skin, p.ol * 0.8); }
  p.crescent(head, skin, shade(skin, 0.86), cx, hc, headA);
  p.poly(head, null, p.ol + 1);
  if (spec.hair) drawHair(p, spec.hair === "long" ? { ...spec, hair: "part" } : spec, cx, crown, hc, headA, headB, u);
  const F = FACES[st.face || "neutral"] || FACES.neutral;
  const uu = headA / 50;
  const look = st.look ?? F.look ?? 0;
  const fdx = vw * headA * 0.30;                              // yüz hatları burna doğru kayar
  const ey = hc + 6 * uu, ex = (17 * uu) * (1 - 0.42 * vw);
  const fx0 = cx + fdx;
  const mx = fx0 + look * 5 * uu + vw * 6 * uu, my = hc + 30 * uu;
  const uzakGoz = vw < 0.82;                                  // profilde uzak göz görünmez
  if (uzakGoz) drawEye(p, F.eye, fx0 - ex, ey, uu * (1 - 0.18 * vw), -1, look, st.blink || 0);
  drawEye(p, F.eye, fx0 + ex, ey, uu, 1, look, st.blink || 0);
  const [bi, bo] = F.brow;
  const browSides = uzakGoz ? [-1, 1] : [1];
  for (const side of browSides) taper(p, [fx0 + side * (ex - 7 * uu) + look * 3 * uu, ey - 13 * uu + bi * uu * 0.6], [fx0 + side * (ex + 8 * uu) + look * 3 * uu, ey - 14 * uu + bo * uu * 0.6], 4 * uu, 2.6 * uu);
  if (spec.glasses) {
    const gs = spec.glasses === "sun" || spec.glasses === "gunes";
    for (const side of browSides) p.ell(fx0 + side * ex + look * 3 * uu, ey, 11 * uu, 10 * uu, gs ? "#2b2633" : null, 2.4 * uu);
    if (uzakGoz) p.stroke([[fx0 - ex + 11 * uu, ey], [fx0 + ex - 11 * uu, ey]], 2.4 * uu);
  }
  if (spec.eyepatch) { p.ell(fx0 + ex, ey, 12 * uu, 11 * uu, "#2b2633", 2.4 * uu); p.stroke([[fx0 - headA * 0.9, ey - 8 * uu], [fx0 + headA * 0.8, ey - 3 * uu]], 3 * uu); }
  if (spec.freckles) for (const side of browSides) for (let i = 0; i < 3; i++) p.dot(fx0 + side * (ex + 4 * uu) + (i - 1) * 4 * uu, my - 10 * uu + (i % 2) * 3 * uu, 1.6 * uu, shade(skin, 0.7));
  if (spec.moustache) {
    const mc = spec.moustache;
    if (uzakGoz) taper(p, [mx - 2 * uu, my - 8 * uu], [mx - 16 * uu, my - 4 * uu], 6 * uu, 2.6 * uu, mc);
    taper(p, [mx + 2 * uu, my - 8 * uu], [mx + 16 * uu, my - 4 * uu], 6 * uu, 2.6 * uu, mc);
  }
  if (spec.beard) {
    const kisa = spec.beardStyle === "goatee" || spec.beardStyle === "keci";
    const bcx = kisa ? mx : cx + fdx * 0.6;                 // keçi sakal ağzın altında
    const rw = kisa ? 0.32 : 0.74, rh = kisa ? 0.36 : 0.44;
    const y0 = hc + (kisa ? 37 : 38) * uu;                 // ağzın ALTINDAN başla
    // alt sınır: çene kavisi (sağdan sola)
    const pts = [];
    for (let i = 0; i <= 22; i++) { const t = (i / 22) * Math.PI; pts.push([bcx + headA * rw * Math.cos(t), y0 + headB * rh * Math.sin(t)]); }
    // üst sınır: soldan sağa, ortada ağzın altına inen kavis — ağız her zaman açıkta kalır
    if (!kisa) {
      pts.push([bcx - headA * 0.80, y0 - headB * 0.26]);   // sol favori (kulağa doğru)
      pts.push([bcx - headA * 0.44, y0 - headB * 0.02]);
      pts.push([bcx, y0 + headB * 0.07]);                  // ağzın altı
      pts.push([bcx + headA * 0.44, y0 - headB * 0.02]);
      pts.push([bcx + headA * 0.80, y0 - headB * 0.26]);   // sağ favori
    }
    p.poly(pts, spec.beard, p.ol);
  }
  drawMouth(p, F.mouth, mx, my, uu, st.talk || 0);
  if (spec.hat) drawHat(p, spec, cx + fdx * 0.45, crown, hc, headA, headB, headA / 98);
  if (st.sweat) { p.poly([[cx + headA * 0.75, hc - 40], [cx + headA * 0.86, hc - 8], [cx + headA * 0.64, hc - 8]], "#8fd0ff", 4); }
  if (st.blush) for (const side of browSides) p.ell(fx0 + side * 34 * uu, my - 6 * uu, 9 * uu, 5 * uu, "#f4a3a3", 0);
  g.restore();

  // eldeki obje
  if (st.prop && hands.length) {
    const h = st.prop.hand === "l" ? hands[0] : hands[hands.length - 1];
    drawProp(p, st.prop.kind, h[0] + (st.prop.dx || 0), h[1] - 24 + (st.prop.dy || 0), 1.15, st.prop);
  }
  g.restore();
}

// ---------- efekt kartları (512 x 512) ----------
export function drawFx(g, kind, t = 0, opt = {}) {
  const p = new Pen(g); p.ol = 6;
  const c = 256;
  switch (kind) {
    case "question": p.text("?", c, c, 300, opt.col || "#ffd34d"); g.lineWidth = 10; g.strokeStyle = INK; g.strokeText("?", c, c); break;
    case "exclaim": p.text("!", c, c, 320, opt.col || "#ff5a4f"); g.lineWidth = 10; g.strokeStyle = INK; g.strokeText("!", c, c); break;
    case "zzz": for (let i = 0; i < 3; i++) { const s = 70 + i * 40; p.text("Z", 160 + i * 90, 360 - i * 110 - 20 * Math.sin(t * 6 + i), s, "#ffffff"); g.lineWidth = 6; g.strokeStyle = INK; g.strokeText("Z", 160 + i * 90, 360 - i * 110 - 20 * Math.sin(t * 6 + i)); } break;
    case "sweat": p.poly([[c, 60], [c + 70, 260], [c, 330], [c - 70, 260]], "#8fd0ff"); break;
    case "idea": { p.ell(c, 210, 120, 130, "#ffe066"); p.poly(rrect(c - 50, 320, c + 50, 400, 10), "#b9bfcc"); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; p.stroke([[c + 160 * Math.cos(a), 210 + 160 * Math.sin(a)], [c + 210 * Math.cos(a), 210 + 210 * Math.sin(a)]], 14, "#ffe066"); } break; }
    case "stars": for (let i = 0; i < 5; i++) { const a = t * 4 + (i / 5) * Math.PI * 2; star(p, c + 170 * Math.cos(a), c + 60 * Math.sin(a), 40, "#ffe066"); } break;
    case "burst": { const n = 14, pts = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 140 : 250; pts.push([c + r * Math.cos(a), c + r * Math.sin(a)]); } p.poly(pts, opt.col || "#fff3a8"); if (opt.text) { p.text(opt.text, c, c, opt.size || 90, INK); } break; }
    case "puff": for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = 90 + 120 * t; p.ell(c + r * Math.cos(a), c + r * 0.6 * Math.sin(a), 70 * (1 - t * 0.6), 60 * (1 - t * 0.6), "#f1ece2"); } break;
    case "hearts": for (let i = 0; i < 3; i++) heart(p, 140 + i * 120, 330 - i * 80 - 40 * t, 50 + i * 12); break;
    case "money": for (let i = 0; i < 6; i++) { const x = 70 + ((i * 83 + t * 300) % 380), y = 80 + ((i * 131 + t * 520) % 360); g.save(); g.translate(x, y); g.rotate(i + t * 3); p.poly(rrect(-50, -26, 50, 26, 5), "#6fb46a"); p.ell(0, 0, 14, 14, "#9fd59a", 4); g.restore(); } break;
    case "anger": for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.arc(c + (x ? 50 : -50), c + (y ? 50 : -50), 50, 50, x ? (y ? 180 : 90) : (y ? 270 : 0), x ? (y ? 270 : 180) : (y ? 360 : 90), 22, "#e0393e"); break;
    case "lines": for (let i = 0; i < 9; i++) p.stroke([[40, 60 + i * 50], [200 + 200 * ((i * 37) % 7) / 7, 60 + i * 50]], 10, "#ffffff"); break;
    case "dust": for (let i = 0; i < 6; i++) p.ell(80 + i * 70, 420 - 60 * t - (i % 2) * 30, 50 * (1 - t * 0.5), 34 * (1 - t * 0.5), "#e9dcc4"); break;
    case "sparkle": for (let i = 0; i < 4; i++) star(p, 100 + i * 100, 140 + ((i * 97) % 240), 30 + 20 * Math.abs(Math.sin(t * 8 + i)), "#ffffff"); break;
    case "skull": p.ell(c, 230, 140, 130, "#f4f1ea"); p.ell(c - 50, 230, 34, 40, INK, 0); p.ell(c + 50, 230, 34, 40, INK, 0); p.poly(rrect(c - 70, 330, c + 70, 400, 14), "#f4f1ea"); break;
    case "check": p.ell(c, c, 200, 200, "#3fbf6a"); p.stroke([[c - 90, c + 6], [c - 20, c + 80], [c + 100, c - 70]], 44, "#ffffff"); break;
    case "cross": p.ell(c, c, 200, 200, "#e0393e"); p.stroke([[c - 80, c - 80], [c + 80, c + 80]], 44, "#ffffff"); p.stroke([[c + 80, c - 80], [c - 80, c + 80]], 44, "#ffffff"); break;
    // --- NothingVI eklenenler ---
    case "bubble": case "balon": {                      // konuşma balonu (metinli)
      const w = 230, h = 150, kuyruk = opt.tail !== false;
      p.poly(rrect(c - w, c - h - 30, c + w, c + h - 30, 46), opt.bg || "#ffffff", 7);
      if (kuyruk) p.poly([[c - 40, c + h - 40], [c - 10, c + h + 60], [c + 40, c + h - 40]], opt.bg || "#ffffff", 7);
      if (opt.text) {
        const sat = String(opt.text).split("\n");
        const fs = Math.min(74, Math.max(26, 1500 / Math.max(6, (opt.text.length / sat.length) * sat.length)));
        sat.forEach((l, i) => p.text(l, c, c - 30 - (sat.length - 1) * fs * 0.6 + i * fs * 1.15, fs, opt.fg || INK));
      }
      break;
    }
    case "think": case "dusunce": {                     // düşünce balonu
      p.poly(rrect(c - 220, c - 170, c + 220, c + 70, 110), "#ffffff", 7);
      for (const [dx, dy, r] of [[-60, 110, 34], [-100, 170, 22], [-130, 215, 14]]) p.ell(c + dx, c + dy, r, r, "#ffffff", 6);
      if (opt.text) p.text(opt.text, c, c - 50, Math.min(72, 1300 / Math.max(5, opt.text.length)), opt.fg || INK);
      break;
    }
    case "arrow": case "ok": {
      const a = (opt.dir || 0) * Math.PI / 180;
      g.save(); g.translate(c, c); g.rotate(a);
      p.poly([[-180, -34], [60, -34], [60, -92], [190, 0], [60, 92], [60, 34], [-180, 34]], opt.col || "#ff5a4f", 7);
      g.restore(); break;
    }
    case "flames": case "ates": {
      for (let i = 0; i < 5; i++) {
        const x = 90 + i * 70, hh = 180 + 70 * Math.sin(t * 9 + i * 1.7);
        p.poly([[x - 44, 440], [x, 440 - hh], [x + 44, 440]], i % 2 ? "#f0962c" : "#e0501f", 0);
        p.poly([[x - 22, 440], [x, 440 - hh * 0.55], [x + 22, 440]], "#ffe066", 0);
      }
      break;
    }
    case "smoke": case "duman": {
      for (let i = 0; i < 6; i++) { const u2 = (t + i * 0.17) % 1; p.ell(c + 40 * Math.sin(u2 * 6 + i), 430 - u2 * 360, 40 + u2 * 60, 34 + u2 * 50, `rgba(190,190,196,${(1 - u2) * 0.75})`, 0); }
      break;
    }
    case "snore": case "horultu": {
      p.text("Z", 180, 330, 110, "#ffffff"); g.lineWidth = 7; g.strokeStyle = INK; g.strokeText("Z", 180, 330);
      p.ell(330, 250 - 24 * Math.sin(t * 5), 48, 60, "#cfe9ff", 6);
      break;
    }
    case "tears": case "gozyasi": {
      for (let i = 0; i < 4; i++) { const u2 = (t * 1.6 + i * 0.26) % 1; p.poly([[120 + i * 90, 110 + u2 * 300], [150 + i * 90, 170 + u2 * 300], [120 + i * 90, 215 + u2 * 300], [90 + i * 90, 170 + u2 * 300]], "#8fd0ff", 4); }
      break;
    }
    case "note": case "nota": {
      for (let i = 0; i < 3; i++) { const x = 130 + i * 110, y = 320 - i * 70 - 24 * Math.sin(t * 5 + i); p.dot(x, y, 34, "#ffffff"); p.ell(x, y, 34, 34, "#ffffff", 6); p.stroke([[x + 30, y], [x + 30, y - 110]], 11, "#ffffff"); }
      break;
    }
    case "lightning": case "simsek": {
      p.poly([[250, 20], [150, 250], [230, 250], [140, 500], [330, 220], [245, 220], [330, 20]], "#ffe066", 7);
      break;
    }
    case "crack": case "catlak": {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; const pts = [[c, c]]; let x = c, y = c; for (let k = 0; k < 4; k++) { x += Math.cos(a + (k % 2 ? 0.5 : -0.5)) * 55; y += Math.sin(a + (k % 2 ? 0.5 : -0.5)) * 55; pts.push([x, y]); } p.stroke(pts, 12, INK); }
      break;
    }
    case "target": case "hedef": {
      for (let i = 3; i >= 1; i--) p.ell(c, c, i * 70, i * 70, i % 2 ? "#e0393e" : "#ffffff", 6);
      break;
    }
    case "shine": case "parilti": {
      const k = 0.7 + 0.3 * Math.sin(t * 8);
      p.poly([[c, c - 230 * k], [c + 44, c - 44], [c + 230 * k, c], [c + 44, c + 44], [c, c + 230 * k], [c - 44, c + 44], [c - 230 * k, c], [c - 44, c - 44]], "#ffffff", 0);
      break;
    }
    case "halo": case "hale": p.ell(c, c, 170, 50, null, 18, 0); g.strokeStyle = "#ffe066"; break;
    case "confetti": case "konfeti": {
      for (let i = 0; i < 18; i++) {
        const x = (i * 97) % 480 + 16, y = ((i * 131) + t * 620) % 500;
        g.save(); g.translate(x, y); g.rotate(i + t * 7);
        p.poly([[-14, -7], [14, -7], [14, 7], [-14, 7]], ["#e0484f", "#2f6fb5", "#f0c24a", "#3f9a6a", "#7b5ac9"][i % 5], 0);
        g.restore();
      }
      break;
    }
    case "rain": case "yagmur": {
      for (let i = 0; i < 16; i++) { const x = (i * 71) % 500 + 6, y = ((i * 113) + t * 900) % 520; p.stroke([[x, y], [x - 10, y + 46]], 6, "#9fd0f0"); }
      break;
    }
    case "snow": case "kar": {
      for (let i = 0; i < 16; i++) { const x = (i * 83 + 28 * Math.sin(t * 2 + i)) % 500 + 6, y = ((i * 127) + t * 260) % 520; p.dot(x, y, 7, "#ffffff"); }
      break;
    }
    case "countdown": case "geri": {
      const n = opt.text || "3";
      p.ell(c, c, 190, 190, null, 14); p.text(n, c, c, 240, opt.col || "#ffffff");
      g.lineWidth = 12; g.strokeStyle = INK; g.strokeText(n, c, c);
      break;
    }
    case "text": case "yazi": {                        // serbest yazı kartı
      const s = String(opt.text || "");
      const fs = opt.size || Math.min(150, 1800 / Math.max(4, s.length));
      p.text(s, c, c, fs, opt.col || "#ffe066");
      g.lineWidth = Math.max(8, fs * 0.1); g.strokeStyle = opt.stroke || INK; g.strokeText(s, c, c);
      break;
    }
  }
}
const star = (p, x, y, r, col) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); } p.poly(pts, col); };
const heart = (p, x, y, r) => { const pts = []; for (let i = 0; i < 40; i++) { const t = (i / 40) * Math.PI * 2; pts.push([x + r * 0.06 * 16 * Math.pow(Math.sin(t), 3), y - r * 0.06 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); } p.poly(pts, "#ff5d7a"); };
export { Pen, rrect, ellPts };
