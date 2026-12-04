// NothingVI · hazır set parçaları. Hepsi E (Engine) ile çalışır, (x, z) konumu + seçenek alır, Group döner.
// Ölçek: 1 birim = 1 metre, yetişkin karakter boyu 2.2 m, kapı 2.6 m, kat 3.2 m.
// Türkiye'ye özgü parçalar da var: cami, minare, çeşme/şadırvan, kapalı çarşı, kemer, yel değirmeni.
// (c) Burak Özer · MIT
import * as THREE from "three";
import { T, rep } from "./paint.js";
import { shade } from "./cast.js";

const R = (seed) => { let s = seed >>> 0 || 7; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const TAU = Math.PI * 2;

export function makeSets(E) {
  const S = {};
  const M = (c, o) => E.mat(c, o);
  /** iki boyutlu kesitten hacim üretir (kemer, tekne, çatı gibi). */
  const extrude = (shape, depth, mat, o = {}) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: o.seg || 18 });
    geo.translate(0, 0, -depth / 2);
    if (o.uv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uv, uv.getY(i) * o.uv); }
    return new THREE.Mesh(geo, mat);
  };

  // ======================================================= dış mekân · yapılar
  /** bina: ön yüz cepheli kutu + üçgen çatı (veya düz) */
  S.building = (x, z, o = {}) => {
    const { w = 8, d = 7, floors = 3, fh = 3.2, wall = "#f1e3c6", roof = "#c4553f", rot = 0, flatRoof = false, shutter = "#3f7a5a", win = "#6fa8d8", door = true, cols = Math.max(2, Math.round(w / 2.6)), brick = false, shop = null, awning = null, chimney = true, lit = false, parent } = o;
    const g = E.group(parent, [x, 0, z], rot), h = floors * fh;
    const fac = T.facade({ wall, win, shutter, floors, cols, door, brick, shop, lit });
    const side = T.facade({ wall, win, shutter, floors, cols: Math.max(2, Math.round(d / 2.6)), door: false, brick, lit });
    const plain = M(wall, { map: brick ? T.brick(wall) : T.plaster(wall) });
    E.box(w, h, d, [M("#ffffff", { map: side }), M("#ffffff", { map: side }), plain, plain, M("#ffffff", { map: fac }), plain], [0, 0, 0], { parent: g });
    E.box(w + 0.3, 0.35, d + 0.3, M(shade(wall, 0.78)), [0, h - 0.1, 0], { parent: g });
    if (flatRoof) E.box(w + 0.5, 0.5, d + 0.5, M(shade(wall, 0.7)), [0, h, 0], { parent: g });
    else {
      // mahya sokağa paralel (x ekseni): kiremitler önden görünür
      const rh = Math.min(3.0, d * 0.42), sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.5, 0); sh.lineTo(d / 2 + 0.5, 0); sh.lineTo(0, rh); sh.lineTo(-d / 2 - 0.5, 0);
      const m = extrude(sh, w + 0.5, [M(shade(wall, 0.92), { map: T.plaster(wall) }), M("#ffffff", { map: T.roof(roof) })], { uv: 0.3 });
      m.rotation.y = Math.PI / 2; m.position.y = h; E.add(m, g);
      if (chimney) E.box(0.7, 1.8, 0.7, M("#a8604a", { map: T.brick("#a8604a") }), [w * 0.25, h + 0.8, -d * 0.2], { parent: g });
    }
    if (awning) { const a = E.box(w * 0.9, 0.12, 1.4, M(awning), [0, fh * 0.92, d / 2 + 0.7], { parent: g }); a.rotation.x = 0.25; }
    return g;
  };
  /** sıra ev: x0'dan x1'e bir sokak boyunca binalar */
  S.row = (x0, x1, z, o = {}) => {
    const r = R(o.seed || 3), walls = o.walls || ["#f1e3c6", "#f6c8a2", "#cfe0c8", "#f3d6d9", "#d9e3f0", "#f5e6a8"], roofs = o.roofs || ["#c4553f", "#5a6b8a", "#8a4a3a", "#3f6f6a"];
    const out = []; let x = x0;
    while (x < x1) { const w = 6 + r() * 4; out.push(S.building(x + w / 2, z, { w, d: o.d || 7, floors: 2 + Math.floor(r() * 3), wall: walls[Math.floor(r() * walls.length)], roof: roofs[Math.floor(r() * roofs.length)], rot: o.rot || 0, lit: o.lit, shutter: ["#3f7a5a", "#2f5f8a", "#8a3a3a", "#6a4a8a"][Math.floor(r() * 4)], brick: r() < 0.25, parent: o.parent })); x += w + 0.2; }
    return out;
  };
  /** gökdelen: camlı kule — şehir arka planı için */
  S.tower = (x, z, o = {}) => {
    const { w = 7, d = 7, h = 40, col = "#9fb0c4", glass = "#5e86b8", rot = 0, lit = false, parent, antenna = false } = o;
    const g = E.group(parent, [x, 0, z], rot);
    const fac = T.facade({ wall: col, win: glass, floors: Math.max(2, Math.round(h / 3.4)), cols: Math.max(3, Math.round(w / 2.2)), door: false, shutter: null, lit });
    E.box(w, h, d, M("#ffffff", { map: fac }), [0, 0, 0], { parent: g });
    E.box(w + 0.4, 0.5, d + 0.4, M(shade(col, 0.76)), [0, h, 0], { parent: g });
    if (antenna) { E.cyl(0.08, 0.14, h * 0.22, M("#55606e"), [0, h + 0.5, 0], { parent: g, seg: 8 }); E.sphere(0.22, M("#e04848", { emissive: "#e04848", glow: 2 }), [0, h + 0.5 + h * 0.22, 0], { parent: g, seg: 10 }); }
    return g;
  };
  /** şehir silueti: arka planda tek düzlem (ucuz, uzak) */
  S.skyline = (o = {}) => {
    const { z = -150, y = 0, w = 420, h = 110, parent } = o;
    const m = E.plane(w, h, E.flat("#ffffff", { map: T.skyline(o), transparent: true, fog: false }), [o.x || 0, y + h / 2 - 8, z], { parent, noShadow: true });
    m.material.alphaTest = 0.45; m.userData.noink = true; m.castShadow = false; return m;
  };
  /** kubbe: yarım küre + alem */
  S.dome = (x, y, z, o = {}) => {
    const { r = 3, col = "#9ab7c8", parent, seg = 26, tip = true, tile = true } = o;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, 16, 0, TAU, 0, Math.PI / 2), M(col, tile ? { map: rep(T.tiles(col, shade(col, 0.82), 6), 4, 2) } : {}));
    m.position.set(x, y, z); E.add(m, parent);
    if (tip) { E.cyl(r * 0.035, r * 0.035, r * 0.34, M("#e8c45a", { map: T.gold() }), [x, y + r - 0.02, z], { parent }); E.sphere(r * 0.12, M("#e8c45a", { map: T.gold() }), [x, y + r + r * 0.4, z], { parent, seg: 12 }); }
    return m;
  };
  /** minare: kaide + gövde + şerefe + külah */
  S.minaret = (x, z, o = {}) => {
    const { h = 18, r = 0.6, col = "#f0e6d2", cap = "#9c6b4a", balcony = true, parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.box(r * 3.2, 0.7, r * 3.2, M(shade(col, 0.9), { map: T.stone(col) }), [0, 0, 0], { parent: g });
    E.cyl(r, r * 1.18, h, M(col, { map: rep(T.plaster(col), 2, 8) }), [0, 0.7, 0], { parent: g, seg: 14 });
    if (balcony) {
      const by = 0.7 + h * 0.62;
      E.cyl(r * 2.0, r * 2.0, 0.42, M(shade(col, 0.94), { map: T.stone(col) }), [0, by, 0], { parent: g, seg: 18 });
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; E.box(0.09, 0.6, 0.09, M(shade(col, 0.8)), [Math.cos(a) * r * 1.86, by + 0.42, Math.sin(a) * r * 1.86], { parent: g }); }
      E.cyl(r * 2.0, r * 2.0, 0.12, M(shade(col, 0.86)), [0, by + 1.02, 0], { parent: g, seg: 18 });
    }
    E.cone(r * 1.3, h * 0.24, M(cap, { map: T.roof(cap) }), [0, 0.7 + h, 0], { parent: g, seg: 16 });
    E.sphere(r * 0.26, M("#e8c45a", { map: T.gold() }), [0, 0.7 + h + h * 0.24 + r * 0.2, 0], { parent: g, seg: 12 });
    return g;
  };
  /** kemer: iki ayak + yarım daire (revak, kervansaray, köprü gözü) */
  S.arch = (x, z, o = {}) => {
    const { w = 4, h = 5, t = 0.8, depth = 1.2, col = "#e8dcc0", rot = 0, parent } = o;
    const hw = w / 2, legH = Math.max(0.2, h - hw);
    const sh = new THREE.Shape();
    sh.moveTo(-hw - t, 0); sh.lineTo(hw + t, 0); sh.lineTo(hw + t, legH);
    sh.absarc(0, legH, hw + t, 0, Math.PI, false); sh.lineTo(-hw - t, 0);
    const hole = new THREE.Path();
    hole.moveTo(-hw, 0); hole.lineTo(-hw, legH); hole.absarc(0, legH, hw, Math.PI, 0, true); hole.lineTo(hw, 0); hole.lineTo(-hw, 0);
    sh.holes.push(hole);
    const g = E.group(parent, [x, 0, z], rot);
    E.add(extrude(sh, depth, M(col, { map: T.stone(col) }), { uv: 0.25 }), g);
    return g;
  };
  /** cami: gövde + ana kubbe + yarım kubbeler + revak + minareler */
  S.mosque = (x, z, o = {}) => {
    const { w = 16, d = 14, bh = 7, col = "#efe3c8", dome = "#8fa9bd", minarets = 2, mh = 20, rot = 0, parent } = o;
    const g = E.group(parent, [x, 0, z], rot);
    E.box(w, bh, d, M(col, { map: rep(T.stone(col), 4, 2) }), [0, 0, 0], { parent: g });
    E.box(w + 0.6, 0.4, d + 0.6, M(shade(col, 0.8)), [0, bh - 0.1, 0], { parent: g });
    S.dome(0, bh + 0.3, 0, { r: Math.min(w, d) * 0.38, col: dome, parent: g });
    for (const sx of [-1, 1]) S.dome(sx * w * 0.33, bh + 0.2, d * 0.22, { r: Math.min(w, d) * 0.17, col: shade(dome, 0.95), parent: g, tip: false });
    const n = Math.max(3, Math.round(w / 3));
    for (let i = 0; i < n; i++) S.arch((i - (n - 1) / 2) * (w / n), d / 2 + 0.6, { w: Math.max(1.2, w / n - 0.7), h: 3.6, t: 0.35, depth: 1.1, col: shade(col, 1.03), parent: g });
    E.box(w + 1.4, 0.3, 1.6, M(shade(col, 0.88), { map: T.stone(col) }), [0, 3.6, d / 2 + 0.6], { parent: g });
    for (let i = 0; i < minarets; i++) S.minaret((i % 2 ? 1 : -1) * (w / 2 + 1.6), d / 2 - 1 - Math.floor(i / 2) * (d - 2), { h: mh, col: shade(col, 1.02), parent: g });
    return g;
  };
  /** sütun */
  S.column = (x, z, o = {}) => {
    const { h = 5, r = 0.45, col = "#efe9dc", parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.box(r * 3.1, 0.3, r * 3.1, M(shade(col, 0.88), { map: T.marble(col) }), [0, 0, 0], { parent: g });
    E.cyl(r * 0.9, r, h, M(col, { map: T.marble(col) }), [0, 0.3, 0], { parent: g, seg: 20 });
    E.cyl(r * 1.25, r * 1.0, 0.35, M(shade(col, 0.94)), [0, 0.3 + h, 0], { parent: g, seg: 20 });
    E.box(r * 3, 0.3, r * 3, M(shade(col, 0.9), { map: T.marble(col) }), [0, 0.65 + h, 0], { parent: g });
    return g;
  };
  /** kale: surlar + mazgallar + burçlar + kapı */
  S.castle = (x, z, o = {}) => {
    const { w = 24, d = 14, h = 9, col = "#b9b2a0", towers = true, gate = true, rot = 0, parent } = o;
    const g = E.group(parent, [x, 0, z], rot);
    E.box(w, h, d, M(col, { map: rep(T.stone(col), 6, 3) }), [0, 0, 0], { parent: g });
    const n = Math.floor(w / 1.6);
    for (let i = 0; i < n; i++) if (i % 2 === 0) for (const dz of [-d / 2 + 0.4, d / 2 - 0.4]) E.box(1.1, 1.1, 0.8, M(shade(col, 0.92)), [-w / 2 + 0.8 + i * 1.6, h, dz], { parent: g });
    if (towers) for (const sx of [-1, 1]) {
      const tg = E.group(g, [sx * (w / 2), 0, 0]);
      E.cyl(2.6, 3.0, h + 3.5, M(shade(col, 1.03), { map: rep(T.stone(col), 4, 4) }), [0, 0, 0], { parent: tg, seg: 14 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (i % 2) E.box(0.9, 1.0, 0.9, M(shade(col, 0.9)), [Math.cos(a) * 2.5, h + 3.5, Math.sin(a) * 2.5], { parent: tg }); }
      E.cone(3.2, 3.0, M("#7a4a3a", { map: T.roof("#7a4a3a") }), [0, h + 4.6, 0], { parent: tg, seg: 14 });
    }
    if (gate) { S.arch(0, d / 2 + 0.05, { w: 3.2, h: 4.8, t: 0.5, depth: 1.0, col: shade(col, 0.86), parent: g }); E.box(2.9, 4.0, 0.2, M("#5a3a24", { map: T.planks("#5a3a24", 6) }), [0, 0, d / 2 + 0.5], { parent: g }); }
    return g;
  };
  /** köprü: gözlü taş köprü, x ekseni boyunca */
  S.bridge = (x, z, o = {}) => {
    const { len = 18, wide = 5, rise = 2.2, eyes = 3, col = "#cfc3a8", rot = 0, parent, rail = true } = o;
    const g = E.group(parent, [x, 0, z], rot);
    const sh = new THREE.Shape();
    sh.moveTo(-len / 2, -1.5);
    for (let i = 0; i <= 30; i++) { const q = i / 30; sh.lineTo(-len / 2 + q * len, rise * Math.sin(Math.PI * q) + 0.8); }
    sh.lineTo(len / 2, -1.5); sh.lineTo(-len / 2, -1.5);
    for (let e = 0; e < eyes; e++) {
      const cxp = -len / 2 + (len / eyes) * (e + 0.5), er = (len / eyes) * 0.34;
      const hole = new THREE.Path(); hole.moveTo(cxp - er, -1.5); hole.lineTo(cxp - er, 0.1); hole.absarc(cxp, 0.1, er, Math.PI, 0, true); hole.lineTo(cxp + er, -1.5); hole.lineTo(cxp - er, -1.5);
      sh.holes.push(hole);
    }
    E.add(extrude(sh, wide, M(col, { map: T.stone(col) }), { uv: 0.22 }), g);
    if (rail) for (const sz of [-1, 1]) for (let i = 0; i <= 18; i++) { const q = i / 18, px = -len / 2 + q * len; E.box(0.16, 0.8, 0.16, M(shade(col, 0.9)), [px, rise * Math.sin(Math.PI * q) + 0.8, sz * wide / 2], { parent: g }); }
    return g;
  };
  /** piramit */
  S.pyramid = (x, z, o = {}) => {
    const { base = 20, h = 14, col = "#dcc08a", parent, rot = Math.PI / 4 } = o;
    const m = new THREE.Mesh(new THREE.ConeGeometry(base * 0.72, h, 4), M(col, { map: rep(T.stone(col), 4, 4) }));
    m.position.set(x, h / 2, z); m.rotation.y = rot; return E.add(m, parent);
  };
  /** deniz feneri */
  S.lighthouse = (x, z, o = {}) => {
    const { h = 16, r = 1.8, col = "#f4efe4", band = "#c4423c", on = true, parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.cyl(1.0, r * 1.5, 1.2, M("#9a9386", { map: T.stone("#9a9386") }), [0, 0, 0], { parent: g, seg: 16 });
    for (let i = 0; i < 5; i++) E.cyl(r - (i + 1) * 0.18, r - i * 0.18, h / 5, M(i % 2 ? band : col, { map: T.plaster(i % 2 ? band : col) }), [0, 1.2 + (i * h) / 5, 0], { parent: g, seg: 18 });
    E.cyl(r * 0.85, r * 0.85, 0.3, M("#55606e"), [0, 1.2 + h, 0], { parent: g, seg: 18 });
    E.cyl(r * 0.55, r * 0.55, 1.4, M("#ffe9a8", { emissive: on ? "#ffcf6a" : "#000000", glow: 2.2, transparent: true, opacity: 0.9 }), [0, 1.5 + h, 0], { parent: g, seg: 14 });
    E.cone(r * 0.8, 1.1, M(band), [0, 2.9 + h, 0], { parent: g, seg: 14 });
    if (on) { const l = new THREE.PointLight(0xffd27a, 14, 26, 2); l.position.set(0, 2.2 + h, 0); g.add(l); g.userData.light = l; }
    return g;
  };
  /** fabrika: hangar + testere çatı + bacalar */
  S.factory = (x, z, o = {}) => {
    const { w = 14, d = 10, h = 6, col = "#9e9a90", stacks = 2, rot = 0, parent } = o;
    const g = E.group(parent, [x, 0, z], rot);
    E.box(w, h, d, M(col, { map: rep(T.concrete(col), 4, 2) }), [0, 0, 0], { parent: g });
    for (let i = 0; i < 4; i++) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w / 4, 0); sh.lineTo(w / 4, 1.4); sh.lineTo(0, 0.4); sh.lineTo(0, 0); const m = extrude(sh, d, M(shade(col, 0.82)), {}); m.position.set(-w / 2 + i * (w / 4), h, 0); E.add(m, g); }
    for (let i = 0; i < stacks; i++) { const px = stacks === 1 ? 0 : -w * 0.28 + i * ((w * 0.56) / (stacks - 1)); E.cyl(0.6, 0.75, h * 1.7, M("#a8604a", { map: rep(T.brick("#a8604a"), 2, 6) }), [px, h, -d * 0.25], { parent: g, seg: 12 }); E.cyl(0.78, 0.78, 0.3, M("#6f6a60"), [px, h + h * 1.7, -d * 0.25], { parent: g, seg: 12 }); }
    return g;
  };
  /** yel değirmeni — g.userData.blades.rotation.z ile kanat çevrilir */
  S.windmill = (x, z, o = {}) => {
    const { h = 9, r = 2.6, col = "#efe3c8", blade = "#e8dfc8", parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.cyl(r * 0.62, r, h, M(col, { map: rep(T.stone(col), 3, 3) }), [0, 0, 0], { parent: g, seg: 16 });
    E.cone(r * 0.85, 2.2, M("#7a4a3a", { map: T.roof("#7a4a3a") }), [0, h, 0], { parent: g, seg: 16 });
    const hub = E.group(g, [0, h + 0.6, r * 0.75]);
    for (let i = 0; i < 4; i++) { const b = E.box(0.9, 5.2, 0.12, M(blade, { map: T.planks(blade, 5) }), [0, 0, 0], { parent: hub, center: true }); b.rotation.z = (i / 4) * TAU; b.translateY(2.9); }
    E.cyl(0.22, 0.22, 0.5, M("#5a3a24"), [0, h + 0.6, r * 0.6], { parent: g, center: true, rot: [Math.PI / 2, 0, 0] });
    g.userData.blades = hub; return g;
  };
  /** çeşme / şadırvan */
  S.fountain = (x, z, o = {}) => {
    const { r = 2.4, col = "#e3dac4", water = "#5fb3d8", tiers = 2, parent, ottoman = false } = o;
    const g = E.group(parent, [x, 0, z]);
    E.cyl(r, r, 0.7, M(col, { map: T.stone(col) }), [0, 0, 0], { parent: g, seg: 22 });
    E.cyl(r - 0.3, r - 0.3, 0.1, M(water, { map: T.water(water), transparent: true, opacity: 0.85 }), [0, 0.6, 0], { parent: g, seg: 22 });
    if (ottoman) {
      E.box(r * 1.1, 3.2, r * 1.1, M("#ffffff", { map: T.cini() }), [0, 0.7, 0], { parent: g });
      E.box(r * 1.4, 0.3, r * 1.4, M(shade(col, 0.85)), [0, 3.9, 0], { parent: g });
      E.cone(r * 0.95, 1.2, M("#8fa9bd"), [0, 4.2, 0], { parent: g, seg: 10 });
    } else {
      for (let i = 0; i < tiers; i++) { E.cyl(0.26, 0.3, 1.0, M(shade(col, 0.92)), [0, 0.7 + i * 1.3, 0], { parent: g, seg: 12 }); E.cyl((r - 0.5) * (1 - i * 0.35), (r - 0.7) * (1 - i * 0.35), 0.22, M(col, { map: T.marble(col) }), [0, 1.7 + i * 1.3, 0], { parent: g, seg: 20 }); }
      E.sphere(0.24, M(water, { transparent: true, opacity: 0.8 }), [0, 1.7 + tiers * 1.3, 0], { parent: g, seg: 12 });
    }
    return g;
  };
  /** kuyu */
  S.well = (x, z, o = {}) => {
    const { r = 0.9, col = "#a8a093", parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.cyl(r, r * 1.08, 1.0, M(col, { map: rep(T.stone(col), 3, 1) }), [0, 0, 0], { parent: g, seg: 16 });
    E.cyl(r * 0.8, r * 0.8, 0.06, M("#1b2a3a"), [0, 0.98, 0], { parent: g, seg: 16 });
    for (const sx of [-1, 1]) E.box(0.14, 2.0, 0.14, M("#6b4428", { map: T.wood("#6b4428") }), [sx * r * 0.85, 1.0, 0], { parent: g });
    const sh = new THREE.Shape(); sh.moveTo(-r * 1.3, 0); sh.lineTo(r * 1.3, 0); sh.lineTo(0, 0.9); sh.lineTo(-r * 1.3, 0);
    const m = extrude(sh, 1.6, M("#8a4a3a", { map: T.roof("#8a4a3a") }), { uv: 0.4 }); m.position.y = 3.0; E.add(m, g);
    E.cyl(0.14, 0.14, 1.6, M("#5a3a24"), [0, 2.5, 0], { parent: g, center: true, rot: [0, 0, Math.PI / 2] });
    E.box(0.34, 0.4, 0.34, M("#55606e", { map: T.metal() }), [0, 1.9, 0], { parent: g, center: true });
    return g;
  };
  /** heykel: kaide + bronz figür */
  S.statue = (x, z, o = {}) => {
    const { h = 2.6, col = "#7a7f6a", base = "#cfc6b2", rot = 0, parent } = o;
    const g = E.group(parent, [x, 0, z], rot);
    E.box(1.8, 0.35, 1.8, M(shade(base, 0.9), { map: T.marble(base) }), [0, 0, 0], { parent: g });
    E.box(1.4, 1.5, 1.4, M(base, { map: T.marble(base) }), [0, 0.35, 0], { parent: g });
    E.box(1.7, 0.2, 1.7, M(shade(base, 0.92)), [0, 1.85, 0], { parent: g });
    const y0 = 2.05, u = h / 2.6;
    E.cyl(0.3 * u, 0.42 * u, 1.2 * u, M(col, { map: T.metal(col) }), [0, y0, 0], { parent: g, seg: 14 });
    E.sphere(0.3 * u, M(col), [0, y0 + 1.5 * u, 0], { parent: g, seg: 16 });
    E.cyl(0.1 * u, 0.1 * u, 1.1 * u, M(col), [0.34 * u, y0 + 1.1 * u, 0], { parent: g, center: true, rot: [0, 0, -0.9] });
    E.cyl(0.1 * u, 0.1 * u, 0.9 * u, M(col), [-0.3 * u, y0 + 0.7 * u, 0], { parent: g, center: true, rot: [0, 0, 0.35] });
    return g;
  };
  /** kaide / podyum */
  S.pedestal = (x, z, o = {}) => {
    const { w = 1.4, h = 1.0, col = "#cfc6b2", parent } = o; const g = E.group(parent, [x, 0, z]);
    E.box(w * 1.3, 0.2, w * 1.3, M(shade(col, 0.88), { map: T.marble(col) }), [0, 0, 0], { parent: g });
    E.box(w, Math.max(0.2, h - 0.4), w, M(col, { map: T.marble(col) }), [0, 0.2, 0], { parent: g });
    E.box(w * 1.25, 0.2, w * 1.25, M(shade(col, 0.92)), [0, Math.max(0.4, h - 0.2), 0], { parent: g }); return g;
  };
  /** bayrak direği — g.userData.flag dalgalandırılabilir */
  S.flagpole = (x, z, o = {}) => {
    const { h = 8, col = "#e6e2d8", parent } = o; const g = E.group(parent, [x, 0, z]);
    E.cyl(0.5, 0.6, 0.3, M("#b9b2a0", { map: T.stone() }), [0, 0, 0], { parent: g, seg: 12 });
    E.cyl(0.07, 0.1, h, M(col, { map: T.metal(col) }), [0, 0.3, 0], { parent: g, seg: 10 });
    E.sphere(0.14, M("#e8c45a", { map: T.gold() }), [0, h + 0.4, 0], { parent: g, seg: 10 });
    const f = E.plane(2.4, 1.6, E.flat("#ffffff", { map: T.flag(o), side: THREE.DoubleSide }), [1.2, h - 0.9, 0], { parent: g, noShadow: true });
    g.userData.flag = f; return g;
  };
  /** trafik lambası */
  S.trafficLight = (x, z, o = {}) => {
    const { state = "red", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot);
    E.cyl(0.12, 0.16, 4.2, M("#2b2f3a"), [0, 0, 0], { parent: g, seg: 8 });
    E.box(0.52, 1.5, 0.4, M("#20232e"), [0, 4.2, 0], { parent: g });
    [["red", "#e04848"], ["yellow", "#f2c23a"], ["green", "#4aa85a"]].forEach(([k, c], i) => { const on = state === k; E.sphere(0.16, M(on ? c : shade(c, 0.35), { emissive: on ? c : "#000000", glow: 2 }), [0, 5.45 - i * 0.45, 0.22], { parent: g, seg: 12 }); });
    return g;
  };
  /** merdiven: n basamak, -z yönünde yükselir */
  S.stairs = (x, z, o = {}) => {
    const { n = 6, w = 3, rise = 0.22, run = 0.34, col = "#cfc6b2", rot = 0, parent } = o;
    const g = E.group(parent, [x, 0, z], rot);
    for (let i = 0; i < n; i++) E.box(w, rise, run * (n - i), M(col, { map: T.stone(col) }), [0, i * rise, -(run * (n - i)) / 2], { parent: g });
    return g;
  };
  /** mağara ağzı */
  S.cave = (x, z, o = {}) => {
    const { w = 6, h = 5, col = "#6a6358", parent, rot = 0 } = o; const g = E.group(parent, [x, 0, z], rot);
    const r = R(7); for (let i = 0; i < 14; i++) { const a = Math.PI * (0.08 + 0.84 * (i / 13)); E.sphere(1.0 + r() * 1.3, M(shade(col, 0.85 + r() * 0.3), { map: T.stone(col) }), [Math.cos(a) * w * 0.78, Math.sin(a) * h * 0.8, (r() - 0.5) * 1.6], { parent: g, seg: 12 }); }
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h * 0.45); sh.absarc(0, h * 0.45, w / 2, Math.PI, 0, true); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0);
    const m = extrude(sh, 1.2, E.flat("#140f14"), {}); m.position.z = -0.8; m.userData.noink = true; E.add(m, g); m.castShadow = false;
    return g;
  };
  /** kayalar */
  S.rocks = (x, z, o = {}) => {
    const { n = 5, s = 1, col = "#8d867a", seed = 3, spread = 3, parent } = o; const r = R(seed); const g = E.group(parent, [x, 0, z]);
    for (let i = 0; i < n; i++) { const m = E.sphere((0.5 + r() * 0.8) * s, M(shade(col, 0.85 + r() * 0.3), { map: T.stone(col) }), [(r() - 0.5) * spread, (0.2 + r() * 0.3) * s, (r() - 0.5) * spread], { parent: g, seg: 9 }); m.rotation.set(r() * 3, r() * 3, r() * 3); m.scale.set(1, 0.7 + r() * 0.4, 0.85 + r() * 0.3); }
    return g;
  };
  /** uçurum / yamaç duvarı */
  S.cliff = (x, z, o = {}) => {
    const { w = 40, h = 12, d = 6, col = "#9a8f7c", seed = 4, parent } = o; const r = R(seed); const g = E.group(parent, [x, 0, z]);
    for (let i = 0; i < Math.round(w / 4); i++) { const bw = 4 + r() * 2; E.box(bw, h * (0.7 + r() * 0.55), d * (0.7 + r() * 0.5), M(shade(col, 0.85 + r() * 0.3), { map: rep(T.stone(col), 2, 3) }), [-w / 2 + i * 4 + bw / 2, 0, (r() - 0.5) * 2], { parent: g, rot: [0, (r() - 0.5) * 0.2, 0] }); }
    return g;
  };
  /** tarla: sıralı ekin şeritleri */
  S.crops = (o = {}) => {
    const { x = 0, z = -20, w = 60, d = 30, col = "#cfa84a", row = "#a8863a", parent } = o;
    const m = E.plane(w, d, M("#ffffff", { map: rep(T.field(col, row), w / 6, d / 6) }), [x, 0.01, z], { rot: [-Math.PI / 2, 0, 0], parent, noShadow: true });
    m.castShadow = false; return m;
  };
  /** kamp ateşi — g.userData.light titretilebilir */
  S.campfire = (x, z, o = {}) => {
    const { s = 1, parent, on = true } = o; const g = E.group(parent, [x, 0, z]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; E.sphere(0.22 * s, M("#8d867a", { map: T.stone() }), [Math.cos(a) * 0.75 * s, 0.1 * s, Math.sin(a) * 0.75 * s], { parent: g, seg: 8 }); }
    for (let i = 0; i < 4; i++) { const l = E.cyl(0.08 * s, 0.1 * s, 1.1 * s, M("#6b4428", { map: T.wood() }), [0, 0.1 * s, 0], { parent: g, center: true, seg: 7 }); l.rotation.set(0.9, (i / 4) * TAU, 0); l.translateY(0.35 * s); }
    if (on) {
      const alev = E.cone(0.26 * s, 0.85 * s, M("#ff8a2a", { emissive: "#ff6a12", glow: 1.9, transparent: true, opacity: 0.88 }), [0, 0.12 * s, 0], { parent: g, seg: 10, noink: true });
      alev.castShadow = false;
      const ic = E.cone(0.14 * s, 0.5 * s, M("#ffd96a", { emissive: "#ffc23a", glow: 2.2, transparent: true, opacity: 0.95 }), [0, 0.14 * s, 0], { parent: g, seg: 9, noink: true });
      ic.castShadow = false;
      g.userData.alev = alev;
      const l = new THREE.PointLight(0xffa04a, 9, 12 * s, 2); l.position.set(0, 0.7 * s, 0); g.add(l); g.userData.light = l;
    }
    return g;
  };
  /** demiryolu: x ekseni boyunca traversli ray */
  S.rails = (o = {}) => {
    const { len = 120, x = 0, z = 0, gauge = 1.5, parent } = o; const g = E.group(parent, [x, 0, z]);
    E.box(len, 0.12, gauge + 1.8, M("#b4a88c", { map: rep(T.dirt("#b4a88c"), len / 4, 1) }), [0, 0, 0], { parent: g, noShadow: true });
    for (let i = -len / 2; i < len / 2; i += 0.8) E.box(0.28, 0.12, gauge + 1.1, M("#6b4428", { map: T.wood("#6b4428") }), [i, 0.12, 0], { parent: g, noShadow: true });
    for (const s of [-1, 1]) E.box(len, 0.14, 0.12, M("#7d848e", { map: T.metal() }), [0, 0.24, (s * gauge) / 2], { parent: g, noShadow: true });
    return g;
  };
  /** lokomotif + vagonlar */
  S.train = (x, z, o = {}) => {
    const { col = "#2f5f8a", rot = 0, wagons = 1, parent } = o; const g = E.group(parent, [x, 0, z], rot);
    const body = (px, w, c) => { E.box(w, 1.8, 2.4, M(c, { map: T.metal(c) }), [px, 0.75, 0], { parent: g }); for (const a of [-1, 1]) for (const b of [-1, 1]) E.cyl(0.45, 0.45, 0.22, M("#22252c"), [px + a * (w / 2 - 0.8), 0.45, b * 1.2], { parent: g, center: true, rot: [Math.PI / 2, 0, 0] }); };
    body(0, 5, col);
    E.cyl(0.85, 0.85, 3.6, M(shade(col, 1.1), { map: T.metal(col) }), [1.0, 1.9, 0], { parent: g, center: true, rot: [0, 0, Math.PI / 2] });
    E.cyl(0.3, 0.42, 1.1, M("#2b2f3a"), [2.1, 2.5, 0], { parent: g, seg: 12 });
    E.box(1.9, 1.5, 2.3, M(shade(col, 0.88)), [-1.6, 2.55, 0], { parent: g });
    E.box(1.5, 0.8, 2.34, E.flat("#9fd0f0"), [-1.6, 3.0, 0], { parent: g, center: true });
    for (let i = 1; i <= wagons; i++) body(-5.2 * i - 1.5, 4.6, shade(col, 0.82));
    return g;
  };
  /** iskele */
  S.pier = (x, z, o = {}) => {
    const { len = 14, w = 3, y = 0.6, col = "#a8844f", parent, rot = 0 } = o; const g = E.group(parent, [x, 0, z], rot);
    E.box(w, 0.16, len, M(col, { map: rep(T.planks(col, 5), 1, len / 2) }), [0, y, 0], { parent: g });
    for (let i = -len / 2 + 1; i < len / 2; i += 2.4) for (const s of [-1, 1]) E.cyl(0.16, 0.2, y + 1.6, M(shade(col, 0.7), { map: T.wood(col) }), [s * (w / 2 - 0.25), y - 1.6, i], { parent: g, seg: 8 });
    return g;
  };
  /** tekne */
  S.boat = (x, z, o = {}) => {
    const { col = "#8a4a2a", s = 1, rot = 0, sail = true, parent } = o; const g = E.group(parent, [x, 0, z], rot);
    const sh = new THREE.Shape(); sh.moveTo(-3 * s, 0.9 * s); sh.lineTo(3.4 * s, 0.9 * s); sh.lineTo(2.6 * s, -0.4 * s); sh.lineTo(-2.4 * s, -0.4 * s); sh.lineTo(-3 * s, 0.9 * s);
    E.add(extrude(sh, 2 * s, M(col, { map: T.planks(col, 5) }), { uv: 0.4 }), g);
    E.box(6 * s, 0.1, 1.8 * s, M("#c9a46a", { map: T.planks("#c9a46a") }), [0, 0.8 * s, 0], { parent: g });
    if (sail) { E.cyl(0.1, 0.1, 5 * s, M("#6b4428"), [0, 0.8 * s, 0], { parent: g }); const sl = E.plane(2.8 * s, 3.4 * s, M("#f4efe4", { side: THREE.DoubleSide }), [0.9 * s, 3.4 * s, 0], { parent: g }); sl.rotation.y = Math.PI / 2; }
    return g;
  };
  /** çadır */
  S.tent = (x, z, o = {}) => {
    const { w = 4, h = 3, d = 5, col = "#d8c9a8", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot);
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
    E.add(extrude(sh, d, M(col, { map: rep(T.plaster(col), 2, 2), side: THREE.DoubleSide }), { uv: 0.3 }), g);
    E.box(0.1, h, 0.1, M("#6b4428"), [0, 0, d / 2], { parent: g });
    for (const s of [-1, 1]) E.cyl(0.04, 0.04, 2.2, M("#8a7a5a"), [s * (w / 2 + 0.9), 0, 0], { parent: g, center: true, rot: [0, 0, s * 0.9] });
    return g;
  };
  /** pazar tezgâhı */
  S.stall = (x, z, o = {}) => {
    const { w = 3.2, d = 2, awn = "#c4423c", col = "#a8844f", rot = 0, parent, goods = true, seed = 5 } = o;
    const g = E.group(parent, [x, 0, z], rot); const r = R(seed);
    E.box(w, 1.0, d, M(col, { map: T.planks(col, 5) }), [0, 0, 0], { parent: g });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) E.cyl(0.06, 0.06, 2.6, M("#6b4428"), [sx * (w / 2 - 0.12), 0, sz * (d / 2 - 0.12)], { parent: g, seg: 7 });
    const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.4, 0); sh.lineTo(w / 2 + 0.4, 0); sh.lineTo(0, 0.7); sh.lineTo(-w / 2 - 0.4, 0);
    const roof = extrude(sh, d + 0.8, M(awn, { map: rep(T.wallpaper(awn, shade(awn, 1.35), "stripe"), 3, 1), side: THREE.DoubleSide }), {}); roof.position.y = 2.6; E.add(roof, g);
    if (goods) for (let i = 0; i < 6; i++) E.sphere(0.13 + r() * 0.07, M(["#e04848", "#f2a13a", "#4aa85a", "#c43c7a", "#e8c45a"][Math.floor(r() * 5)]), [-w / 2 + 0.3 + r() * (w - 0.6), 1.1, -d / 2 + 0.3 + r() * (d - 0.6)], { parent: g, seg: 10 });
    return g;
  };
  /** kapalı çarşı: kemerli tonoz koridor, z ekseni boyunca */
  S.bazaar = (o = {}) => {
    const { x = 0, z = 0, len = 30, w = 7, h = 5.5, col = "#e3d6b4", bays = 8, parent, stalls = true } = o;
    const g = E.group(parent, [x, 0, z]);
    for (let i = 0; i <= bays; i++) S.arch(0, -len / 2 + (len / bays) * i, { w, h, t: 0.55, depth: 0.9, col, parent: g, rot: Math.PI / 2 });
    for (const sx of [-1, 1]) E.box(0.8, h, len, M(shade(col, 0.95), { map: rep(T.stone(col), 1, 5) }), [sx * (w / 2 + 0.75), 0, 0], { parent: g });
    E.box(w + 2.4, 0.5, len, M(shade(col, 0.8)), [0, h + 0.1, 0], { parent: g });
    E.plane(w + 1.5, len, M("#ffffff", { map: rep(T.stone("#cdbfa5"), 3, 10) }), [0, 0.02, 0], { rot: [-Math.PI / 2, 0, 0], parent: g, noShadow: true });
    if (stalls) for (let i = 0; i < bays - 1; i++) for (const sx of [-1, 1]) S.stall(sx * (w / 2 - 0.9), -len / 2 + (len / bays) * (i + 1), { w: 2.4, d: 1.4, rot: sx > 0 ? -Math.PI / 2 : Math.PI / 2, seed: i * 7 + (sx > 0 ? 3 : 11), parent: g });
    return g;
  };
  /** sahne: podyum + kadife perde + spot */
  S.stage = (x, z, o = {}) => {
    const { w = 10, d = 6, h = 1.0, curtain = "#8a1f2e", floor = "#8a5a36", parent, rot = 0, spot = true } = o;
    const g = E.group(parent, [x, 0, z], rot);
    E.box(w, h, d, M(floor, { map: rep(T.planks(floor, 6), 4, 2) }), [0, 0, 0], { parent: g });
    E.box(w + 1.2, 7, 0.6, M(shade(curtain, 0.6)), [0, h, -d / 2 - 0.3], { parent: g });
    for (const sx of [-1, 1]) { const c = E.box(w * 0.34, 6.4, 0.5, M(curtain, { map: rep(T.wallpaper(curtain, shade(curtain, 0.75), "stripe"), 4, 1) }), [sx * w * 0.33, h, -d / 2 + 0.2], { parent: g }); c.rotation.y = sx * 0.08; }
    E.box(w + 1.2, 1.2, 0.5, M(curtain), [0, h + 5.6, -d / 2 + 0.2], { parent: g });
    if (spot) { const l = new THREE.SpotLight(0xfff0c8, 18, 24, 0.5, 0.45, 1.6); l.position.set(0, h + 7.5, d * 0.8); l.target.position.set(0, h, 0); g.add(l, l.target); g.userData.spot = l; }
    return g;
  };

  // ======================================================= yollar / zemin / doğa
  /** sokak: parke taşı yol + kaldırımlar, x ekseni boyunca */
  S.street = (o = {}) => {
    const { len = 120, width = 8, z = 0, x = 0, walk = 3, col = "#cbbb9c", parent } = o;
    const g = E.group(parent, [x, 0, z]);
    E.box(len, 0.05, width, M("#ffffff", { map: rep(T.cobble(col), len / 4, width / 4) }), [0, -0.04, 0], { parent: g, noShadow: true });
    const sw = M("#ffffff", { map: rep(T.stone("#d8ccb4"), len / 3, walk / 3) });
    E.box(len, 0.2, walk, sw, [0, 0, -width / 2 - walk / 2], { parent: g, noShadow: true });
    E.box(len, 0.2, walk, sw, [0, 0, width / 2 + walk / 2], { parent: g, noShadow: true });
    return g;
  };
  /** asfalt yol */
  S.road = (o = {}) => {
    const { len = 140, width = 9, z = 0, x = 0, col = "#4b4e55", line = "#e8d26a", parent } = o;
    const m = E.box(len, 0.06, width, M("#ffffff", { map: rep(T.asphalt(col, line), len / 9, 1) }), [x, -0.03, z], { parent, noShadow: true });
    m.castShadow = false; return m;
  };
  S.tree = (x, z, o = {}) => {
    const { type = "round", s = 1, col = "#5f9e4a", parent } = o; const g = E.group(parent, [x, 0, z]);
    if (type === "pine" || type === "cam") { E.cyl(0.15 * s, 0.22 * s, 1.2 * s, M("#6b4428"), [0, 0, 0], { parent: g }); for (let i = 0; i < 3; i++) E.cone((1.5 - i * 0.35) * s, 1.8 * s, M(shade(col, 0.85 + i * 0.08)), [0, (1 + i * 1.1) * s, 0], { parent: g, seg: 8 }); }
    else if (type === "cypress" || type === "servi") { E.cyl(0.12 * s, 0.18 * s, 0.8 * s, M("#6b4428"), [0, 0, 0], { parent: g }); E.sphere(0.7 * s, M(shade(col, 0.8)), [0, 2.6 * s, 0], { parent: g, scale: [1, 2.8, 1] }); }
    else if (type === "palm" || type === "palmiye") { E.cyl(0.14 * s, 0.22 * s, 4.5 * s, M("#9a7a4a"), [0, 0, 0], { parent: g, seg: 8 }); for (let i = 0; i < 6; i++) { const l = E.box(0.5 * s, 0.08 * s, 2.4 * s, M(col), [0, 4.5 * s, 0], { parent: g, center: true }); l.rotation.set(0.5, (i / 6) * TAU, 0); l.translateZ(1.1 * s); } }
    else if (type === "olive" || type === "zeytin") { const t = E.cyl(0.2 * s, 0.34 * s, 1.3 * s, M("#8a7a5a", { map: T.wood("#8a7a5a") }), [0, 0, 0], { parent: g, seg: 9 }); t.rotation.z = 0.08; const r = R(Math.round(x * 17 + z * 5)); for (let i = 0; i < 5; i++) E.sphere((0.7 + r() * 0.3) * s, M(shade("#8fae7a", 0.9 + r() * 0.25)), [(r() - 0.5) * 1.6 * s, (1.8 + r() * 0.7) * s, (r() - 0.5) * 1.4 * s], { parent: g, seg: 11 }); }
    else if (type === "bare" || type === "kuru") { E.cyl(0.16 * s, 0.3 * s, 2.2 * s, M("#6b5a48", { map: T.wood("#6b5a48") }), [0, 0, 0], { parent: g, seg: 9 }); const r = R(Math.round(x * 11 + z * 3)); for (let i = 0; i < 6; i++) { const b = E.cyl(0.04 * s, 0.09 * s, (1.0 + r() * 0.9) * s, M("#6b5a48"), [0, (1.6 + r() * 0.6) * s, 0], { parent: g, center: true, seg: 6 }); b.rotation.set((r() - 0.5) * 1.2, r() * TAU, (r() - 0.5) * 1.6); } }
    else { E.cyl(0.18 * s, 0.26 * s, 1.6 * s, M("#6b4428"), [0, 0, 0], { parent: g, seg: 10 }); const r = R(Math.round(x * 13 + z * 7)); for (let i = 0; i < 4; i++) E.sphere((0.9 + r() * 0.4) * s, M(shade(col, 0.9 + r() * 0.2)), [(r() - 0.5) * 1.2 * s, (2.3 + r() * 0.8) * s, (r() - 0.5) * 1.2 * s], { parent: g, seg: 12 }); }
    return g;
  };
  /** koru: alana dağılmış ağaçlar */
  S.forest = (o = {}) => {
    const { x = 0, z = -30, w = 80, d = 30, n = 24, type = "round", seed = 11, s = 1, col = "#5f9e4a", parent } = o;
    const r = R(seed); const out = [];
    for (let i = 0; i < n; i++) out.push(S.tree(x + (r() - 0.5) * w, z + (r() - 0.5) * d, { type, s: s * (0.7 + r() * 0.7), col: shade(col, 0.85 + r() * 0.3), parent }));
    return out;
  };
  S.bush = (x, z, s = 1, col = "#5f9e4a", parent) => { const g = E.group(parent, [x, 0, z]); for (let i = 0; i < 3; i++) E.sphere(0.6 * s, M(shade(col, 0.9 + i * 0.06)), [(i - 1) * 0.55 * s, 0.4 * s, 0], { parent: g, seg: 12 }); return g; };
  S.hills = (o = {}) => { const { z = -90, col = "#7fae5f", n = 7, seed = 5, y = 0, parent } = o; const r = R(seed); for (let i = 0; i < n; i++) { const m = E.sphere(18 + r() * 20, M(shade(col, 0.85 + r() * 0.2)), [-120 + (i / Math.max(1, n - 1)) * 240 + r() * 20, y - 10, z - r() * 30], { seg: 20, parent }); m.scale.y = 0.45; m.castShadow = false; } };
  S.mountains = (o = {}) => { const { z = -160, col = "#8f9fc4", n = 6, seed = 9, snow = true, parent } = o; const r = R(seed); for (let i = 0; i < n; i++) { const h = 30 + r() * 30, x = -200 + (i / Math.max(1, n - 1)) * 400, zz = z - r() * 40; const c = E.cone(28 + r() * 16, h, M(shade(col, 0.9 + r() * 0.15)), [x, -2, zz], { seg: 7, parent }); c.castShadow = false; if (snow) { const s2 = E.cone(9, h * 0.3, M("#f4f6ff"), [x, h * 0.72 - 2, zz], { seg: 7, parent }); s2.castShadow = false; } } };
  S.clouds = (o = {}) => { const { n = 6, y = 17, z = -110, seed = 2, spread = 200, parent } = o; const r = R(seed); const out = []; for (let i = 0; i < n; i++) out.push(E.cloud(-spread / 2 + r() * spread, y + r() * 12, z - r() * 40, 1.1 + r() * 1.1, i + 1, parent)); return out; };
  S.water = (o = {}) => { const { size = 300, y = -0.3, col = "#3f8fd0", z = 0, x = 0, parent } = o; const t = rep(T.water(col), size / 8, size / 8); const m = E.plane(size, size, M("#ffffff", { map: t }), [x, y, z], { rot: [-Math.PI / 2, 0, 0], parent }); m.castShadow = false; m.userData.water = t; return m; };
  S.lamp = (x, z, o = {}) => { const g = E.group(o.parent, [x, 0, z]); E.cyl(0.08, 0.12, 4, M("#2b2f3a"), [0, 0, 0], { parent: g, seg: 8 }); const glow = !!o.on; E.box(0.5, 0.6, 0.5, M(glow ? "#ffe9a8" : "#f3e7c4", { emissive: glow ? "#ffcf6a" : "#000000", glow: 1.4 }), [0, 4, 0], { parent: g }); E.cone(0.45, 0.35, M("#2b2f3a"), [0, 4.6, 0], { parent: g, seg: 4 }); if (glow) { const l = new THREE.PointLight(0xffc870, 8, 10, 2); l.position.set(0, 4, 0); g.add(l); g.userData.light = l; } return g; };
  S.fence = (x0, x1, z, o = {}) => { const col = o.col || "#f4efe4"; const g = E.group(o.parent, [0, 0, 0]); for (let x = x0; x <= x1; x += 0.6) E.box(0.12, 1, 0.06, M(col), [x, 0, z], { parent: g }); E.box(x1 - x0, 0.1, 0.06, M(col), [(x0 + x1) / 2, 0.75, z], { parent: g }); E.box(x1 - x0, 0.1, 0.06, M(col), [(x0 + x1) / 2, 0.35, z], { parent: g }); return g; };
  S.bench = (x, z, rot = 0, o = {}) => { const g = E.group(o.parent, [x, 0, z], rot); E.box(1.8, 0.1, 0.5, M("#a8743f", { map: T.wood("#a8743f") }), [0, 0.5, 0], { parent: g }); E.box(1.8, 0.4, 0.08, M("#a8743f"), [0, 0.7, -0.24], { parent: g }); for (const s of [-0.8, 0.8]) E.box(0.08, 0.5, 0.45, M("#2b2f3a"), [s, 0, 0], { parent: g }); return g; };
  S.car = (x, z, o = {}) => {
    const { col = "#c23b3b", rot = 0, parent, taxi = false } = o; const g = E.group(parent, [x, 0, z], rot);
    const body = taxi ? "#e8b91f" : col;
    E.box(3.6, 0.9, 1.7, M(body), [0, 0.4, 0], { parent: g });
    E.box(2, 0.7, 1.5, M(shade(body, 1.05)), [-0.2, 1.3, 0], { parent: g });
    E.box(1.9, 0.5, 1.52, E.flat("#9fd0f0"), [-0.2, 1.38, 0], { parent: g });
    for (const [a, b] of [[-1.2, 1], [1.2, 1], [-1.2, -1], [1.2, -1]]) E.cyl(0.38, 0.38, 0.3, M("#22252c"), [a, 0.38, b * 0.85], { parent: g, center: true, rot: [Math.PI / 2, 0, 0] });
    for (const s of [-1, 1]) E.sphere(0.13, M("#fff3c4", { emissive: "#ffe9a8", glow: 1.4 }), [1.78, 0.75, s * 0.55], { parent: g, seg: 10 });
    if (taxi) E.box(0.7, 0.22, 0.3, M("#20232e"), [-0.2, 2.0, 0], { parent: g });
    return g;
  };

  // ======================================================= iç mekân
  /** iç mekân: zemin + arka/sol/sağ duvar (ön açık, kamera önden bakar). */
  S.room = (o = {}) => {
    const { w = 10, d = 8, h = 3.6, x = 0, z = 0, wall = T.wallpaper("#f3d9a8", "#e9c58a"), floor = T.planks("#b9824f"), floorRep = 0.35, wallRep = null, window: win = true, door = true, ceiling = false, sideWalls = true, skirting = true, parent } = o;
    const g = E.group(parent, [x, 0, z]);
    const fm = E.plane(w, d, M("#ffffff", { map: rep(floor, w * floorRep, d * floorRep) }), [0, 0, 0], { rot: [-Math.PI / 2, 0, 0], parent: g }); fm.castShadow = false;
    const wrx = wallRep ? w * wallRep : w / 4, wry = wallRep ? h * wallRep : 1;
    E.plane(w, h, M("#ffffff", { map: rep(wall, wrx, wry) }), [0, h / 2, -d / 2], { parent: g });
    if (sideWalls) { const st = rep(wall, wallRep ? d * wallRep : d / 4, wry); E.plane(d, h, M("#ffffff", { map: st }), [-w / 2, h / 2, 0], { rot: [0, Math.PI / 2, 0], parent: g }); E.plane(d, h, M("#ffffff", { map: st }), [w / 2, h / 2, 0], { rot: [0, -Math.PI / 2, 0], parent: g }); }
    if (ceiling) E.plane(w, d, M("#f4ecdc"), [0, h, 0], { rot: [Math.PI / 2, 0, 0], parent: g });
    if (skirting) { E.box(w, 0.18, 0.06, M("#8a5a36"), [0, 0, -d / 2 + 0.03], { parent: g }); if (sideWalls) for (const sx of [-1, 1]) E.box(0.06, 0.18, d, M("#8a5a36"), [sx * (w / 2 - 0.03), 0, 0], { parent: g }); }
    if (win) S.window(w * 0.22, 1.1, -d / 2 + 0.02, { parent: g, night: o.night });
    if (door) S.door(-w * 0.3, -d / 2 + 0.02, { parent: g });
    return g;
  };
  S.window = (x, y, z, o = {}) => {
    const { w = 1.8, h = 1.6, parent, rotY = 0, night = false, view = null } = o; const g = E.group(parent, [x, y, z], rotY);
    E.box(w + 0.24, h + 0.24, 0.1, M("#f4efe4"), [0, 0, 0], { parent: g });
    const skyTex = view || (night ? T.stars({}) : T.painting("landscape"));
    E.plane(w, h, E.flat("#ffffff", { map: skyTex }), [0, h / 2 + 0.12, 0.06], { parent: g, noShadow: true });
    E.box(0.08, h, 0.06, M("#f4efe4"), [0, 0.12, 0.08], { parent: g }); E.box(w, 0.08, 0.06, M("#f4efe4"), [0, h / 2 + 0.12, 0.08], { parent: g, center: true });
    E.box(w + 0.5, 0.1, 0.25, M("#f4efe4"), [0, 0.05, 0.12], { parent: g });
    return g;
  };
  S.curtain = (x, y, z, o = {}) => { const { w = 2.6, h = 2.4, col = "#9c4a52", parent, open = true } = o; const g = E.group(parent, [x, y, z]); E.box(w + 0.3, 0.12, 0.14, M("#8a5a36"), [0, h, 0], { parent: g }); if (open) for (const s of [-1, 1]) E.box(w * 0.26, h, 0.12, M(col, { map: rep(T.wallpaper(col, shade(col, 0.8), "stripe"), 2, 1) }), [s * (w / 2 - w * 0.13), 0, 0], { parent: g }); else E.box(w, h, 0.12, M(col, { map: rep(T.wallpaper(col, shade(col, 0.8), "stripe"), 6, 1) }), [0, 0, 0], { parent: g }); return g; };
  S.door = (x, z, o = {}) => { const g = E.group(o.parent, [x, 0, z], o.rotY || 0); E.box(1.3, 2.6, 0.08, M("#f4efe4"), [0, 0, 0], { parent: g }); E.box(1.1, 2.45, 0.06, M(o.col || "#8a5a36", { map: T.wood(o.col || "#8a5a36") }), [0, 0, 0.05], { parent: g }); E.sphere(0.06, M("#e8c45a"), [0.4, 1.2, 0.12], { parent: g }); return g; };
  S.table = (x, z, o = {}) => { const { w = 2, d = 1, h = 0.95, col = "#8a5a36", cloth = null, rot = 0, parent, round = false } = o; const g = E.group(parent, [x, 0, z], rot); if (round) { E.cyl(w / 2, w / 2, 0.1, M(cloth || col, cloth ? {} : { map: T.wood(col) }), [0, h - 0.1, 0], { parent: g, seg: 22 }); E.cyl(0.12, 0.3, h - 0.1, M(shade(col, 0.8)), [0, 0, 0], { parent: g, seg: 12 }); return g; } E.box(w, 0.1, d, M(cloth || col, cloth ? {} : { map: T.wood(col) }), [0, h - 0.1, 0], { parent: g }); if (cloth) E.box(w + 0.04, 0.3, d + 0.04, M(cloth), [0, h - 0.4, 0], { parent: g }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.box(0.09, h - 0.1, 0.09, M(shade(col, 0.8)), [a * (w / 2 - 0.12), 0, b * (d / 2 - 0.12)], { parent: g }); return g; };
  S.chair = (x, z, o = {}) => { const { col = "#8a3a3a", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(0.6, 0.1, 0.6, M(col), [0, 0.5, 0], { parent: g }); E.box(0.6, 0.8, 0.08, M(col), [0, 0.55, -0.28], { parent: g }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.box(0.06, 0.5, 0.06, M("#4a2f20"), [a * 0.25, 0, b * 0.25], { parent: g }); return g; };
  S.sofa = (x, z, o = {}) => { const { w = 2.6, col = "#5a6f8a", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(w, 0.42, 1.0, M(col), [0, 0.18, 0], { parent: g }); E.box(w, 0.75, 0.26, M(shade(col, 0.92)), [0, 0.6, -0.37], { parent: g }); for (const s of [-1, 1]) E.box(0.26, 0.55, 1.0, M(shade(col, 1.06)), [s * (w / 2 - 0.13), 0.18, 0], { parent: g }); for (const s of [-1, 1]) E.box(w / 2 - 0.35, 0.16, 0.85, M(shade(col, 1.1)), [s * (w / 4 - 0.05), 0.6, 0.05], { parent: g }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.box(0.08, 0.18, 0.08, M("#4a2f20"), [a * (w / 2 - 0.2), 0, b * 0.4], { parent: g }); return g; };
  S.bed = (x, z, o = {}) => { const { w = 1.8, d = 2.2, col = "#8a5a36", sheet = "#e8e2d4", quilt = "#4a6f8a", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(w, 0.4, d, M(col, { map: T.wood(col) }), [0, 0, 0], { parent: g }); E.box(w, 0.28, d, M(sheet), [0, 0.4, 0], { parent: g }); E.box(w, 0.2, d * 0.62, M(quilt, { map: T.carpet(quilt, shade(quilt, 1.3)) }), [0, 0.66, d * 0.17], { parent: g }); E.box(w * 0.55, 0.2, 0.45, M("#f4efe4"), [0, 0.68, -d / 2 + 0.35], { parent: g }); E.box(w + 0.1, 1.1, 0.12, M(shade(col, 0.85), { map: T.planks(col, 4) }), [0, 0, -d / 2], { parent: g }); return g; };
  S.desk = (x, z, o = {}) => { const g = S.table(x, z, { w: 2.2, d: 1.1, col: o.col || "#6b4428", rot: o.rot || 0, parent: o.parent }); E.box(0.8, 0.85, 1, M(shade(o.col || "#6b4428", 0.85)), [0.65, 0, 0], { parent: g }); return g; };
  S.shelf = (x, z, o = {}) => { const g = E.group(o.parent, [x, 0, z], o.rot || 0); E.box(1.6, 2.4, 0.45, M("#8a5a36", { map: T.wood("#8a5a36") }), [0, 0, 0], { parent: g }); const r = R(o.seed || 4); for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) E.box(0.16, 0.36 + r() * 0.12, 0.3, M(["#b8262e", "#2f5fb0", "#3f8a4a", "#e8a33c", "#6a4a8a"][Math.floor(r() * 5)]), [-0.6 + i * 0.22, 0.22 + s * 0.55, 0.08], { parent: g }); return g; };
  /** kütüphane: raf sırası */
  S.library = (o = {}) => { const { x = 0, z = 0, n = 5, gap = 1.9, rot = 0, parent, seed = 6 } = o; const g = E.group(parent, [x, 0, z], rot); for (let i = 0; i < n; i++) S.shelf((i - (n - 1) / 2) * gap, 0, { parent: g, seed: seed + i * 13 }); return g; };
  S.wardrobe = (x, z, o = {}) => { const { w = 1.6, h = 2.4, col = "#7a5236", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(w, h, 0.65, M(col, { map: T.wood(col) }), [0, 0, 0], { parent: g }); for (const s of [-1, 1]) { E.box(w / 2 - 0.06, h - 0.14, 0.05, M(shade(col, 1.08), { map: T.planks(col, 3) }), [(s * w) / 4, 0.07, 0.33], { parent: g }); E.sphere(0.05, M("#e8c45a"), [s * 0.1, h / 2, 0.38], { parent: g }); } return g; };
  S.fridge = (x, z, o = {}) => { const { col = "#eceef0", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(0.8, 1.9, 0.75, M(col, { map: T.metal(col) }), [0, 0, 0], { parent: g }); E.box(0.78, 0.05, 0.02, M(shade(col, 0.7)), [0, 1.25, 0.38], { parent: g }); for (const y of [0.55, 1.55]) E.box(0.06, 0.4, 0.06, M("#9aa3ad"), [0.3, y, 0.4], { parent: g, center: true }); return g; };
  S.stove = (x, z, o = {}) => { const { col = "#d8d4cc", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(0.9, 0.9, 0.7, M(col, { map: T.metal(col) }), [0, 0, 0], { parent: g }); E.box(0.92, 0.06, 0.72, M("#30343c"), [0, 0.9, 0], { parent: g }); for (const a of [-1, 1]) for (const b of [-1, 1]) E.cyl(0.11, 0.11, 0.03, M("#55606e"), [a * 0.2, 0.96, b * 0.17], { parent: g, seg: 14 }); E.box(0.7, 0.4, 0.02, E.flat("#2a2e36"), [0, 0.42, 0.36], { parent: g, center: true }); return g; };
  S.sink = (x, z, o = {}) => { const { col = "#e4e6e8", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(0.8, 0.85, 0.55, M("#cfc6b2", { map: T.marble() }), [0, 0, 0], { parent: g }); E.box(0.62, 0.12, 0.42, M(col, { map: T.metal(col) }), [0, 0.8, 0], { parent: g }); E.cyl(0.03, 0.03, 0.3, M("#9aa3ad"), [0, 0.9, -0.2], { parent: g, seg: 8 }); E.cyl(0.03, 0.03, 0.22, M("#9aa3ad"), [0, 1.18, -0.1], { parent: g, center: true, rot: [Math.PI / 2, 0, 0] }); return g; };
  /** televizyon / monitör — ekran metni yazılabilir */
  S.tv = (x, y, z, o = {}) => { const { w = 1.6, text = "", rot = 0, parent, stand = false, on = true } = o; const h = w * 0.58; const g = E.group(parent, [x, y, z], rot); E.box(w + 0.12, h + 0.12, 0.1, M("#20232e"), [0, 0, 0], { parent: g, center: true }); E.plane(w, h, E.flat("#ffffff", { map: T.screen(text, { on, ...o }) }), [0, 0, 0.06], { parent: g, noShadow: true }); if (stand) { E.cyl(0.06, 0.06, 0.5, M("#20232e"), [0, -h / 2 - 0.5, 0], { parent: g }); E.cyl(0.35, 0.35, 0.05, M("#20232e"), [0, -h / 2 - 0.5, 0], { parent: g, seg: 18 }); } return g; };
  S.computer = (x, z, o = {}) => { const { y = 0.95, text = "", parent, rot = 0 } = o; const g = E.group(parent, [x, 0, z], rot); S.tv(0, y + 0.42, -0.1, { w: 0.9, text, parent: g, stand: true }); E.box(0.7, 0.03, 0.26, M("#d8d4cc"), [0, y, 0.3], { parent: g }); E.box(0.14, 0.03, 0.2, M("#d8d4cc"), [0.5, y, 0.3], { parent: g }); return g; };
  /** kara tahta / beyaz tahta */
  S.blackboard = (x, y, z, o = {}) => { const { w = 3.4, text = "", parent, rot = 0, white = false } = o; const h = w * 0.62; const g = E.group(parent, [x, y, z], rot); E.box(w + 0.2, h + 0.2, 0.1, M("#7a5236", { map: T.wood("#7a5236") }), [0, 0, 0], { parent: g, center: true }); E.plane(w, h, M("#ffffff", { map: T.chalkboard(text, { white, ...o }) }), [0, 0, 0.06], { parent: g, noShadow: true }); E.box(w, 0.08, 0.16, M("#7a5236"), [0, -h / 2 - 0.1, 0.1], { parent: g, center: true }); return g; };
  /** okul sırası */
  S.schoolDesk = (x, z, o = {}) => { const { rot = 0, parent, col = "#c9a46a" } = o; const g = E.group(parent, [x, 0, z], rot); E.box(1.2, 0.06, 0.55, M(col, { map: T.wood(col) }), [0, 0.72, 0], { parent: g }); for (const a of [-1, 1]) for (const b of [-1, 1]) E.box(0.05, 0.72, 0.05, M("#55606e"), [a * 0.52, 0, b * 0.22], { parent: g }); E.box(1.2, 0.06, 0.3, M(col), [0, 0.42, -0.42], { parent: g }); for (const a of [-1, 1]) E.box(0.05, 0.42, 0.05, M("#55606e"), [a * 0.52, 0, -0.42], { parent: g }); return g; };
  /** kürsü */
  S.podium = (x, z, o = {}) => { const { col = "#6b4428", rot = 0, parent, h = 1.2, w = 1.1, seal = false } = o; const g = E.group(parent, [x, 0, z], rot); E.box(w, h, 0.6, M(col, { map: T.planks(col, 4) }), [0, 0, 0], { parent: g }); const top = E.box(w + 0.16, 0.08, 0.7, M(shade(col, 1.1)), [0, h, 0], { parent: g }); top.rotation.x = -0.18; if (seal) E.plane(0.45, 0.45, E.flat("#ffffff", { map: T.sign("", { bg: "#c9a24a", border: "#8a6a2a" }) }), [0, h * 0.55, 0.31], { parent: g, noShadow: true }); return g; };
  /** hücre parmaklığı */
  S.bars = (x, z, o = {}) => { const { w = 3, h = 3, n = 8, col = "#6f767f", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); for (let i = 0; i < n; i++) E.cyl(0.05, 0.05, h, M(col, { map: T.metal(col) }), [-w / 2 + (w / Math.max(1, n - 1)) * i, 0, 0], { parent: g, seg: 8 }); for (const y of [0.1, h - 0.1]) E.box(w + 0.2, 0.12, 0.12, M(col), [0, y, 0], { parent: g, center: true }); return g; };
  /** taht */
  S.throne = (x, z, o = {}) => { const { col = "#8a1f2e", gold = "#e8bf52", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(1.5, 0.6, 1.2, M(gold, { map: T.gold(gold) }), [0, 0, 0], { parent: g }); E.box(1.3, 0.2, 1.0, M(col, { map: T.carpet(col, gold) }), [0, 0.6, 0], { parent: g }); E.box(1.5, 2.6, 0.2, M(gold, { map: T.gold(gold) }), [0, 0, -0.5], { parent: g }); E.box(1.1, 1.9, 0.08, M(col), [0, 0.6, -0.38], { parent: g }); for (const s of [-1, 1]) { E.box(0.18, 0.5, 1.0, M(gold), [s * 0.66, 0.8, 0], { parent: g }); E.sphere(0.14, M(gold), [s * 0.66, 2.7, -0.5], { parent: g, seg: 12 }); } return g; };
  /** laboratuvar tezgâhı */
  S.lab = (x, z, o = {}) => { const { w = 3, rot = 0, parent, seed = 8 } = o; const g = E.group(parent, [x, 0, z], rot); const r = R(seed); S.counter(0, 0, { w, col: "#55606e", top: "#dfe3e6", parent: g }); for (let i = 0; i < 5; i++) { const px = -w / 2 + 0.4 + r() * (w - 0.8), c = ["#4aa85a", "#e04848", "#f2c23a", "#4a8fd0", "#a05ac0"][i % 5]; if (i % 2) { E.cyl(0.07, 0.07, 0.3, E.flat("#cfe6f0", { transparent: true, opacity: 0.55 }), [px, 1.18, 0.1], { parent: g, seg: 12 }); E.cyl(0.065, 0.065, 0.16, M(c, { transparent: true, opacity: 0.85 }), [px, 1.19, 0.1], { parent: g, seg: 12 }); } else { E.cone(0.16, 0.3, E.flat("#cfe6f0", { transparent: true, opacity: 0.55 }), [px, 1.18, 0.1], { parent: g, seg: 14, rot: [Math.PI, 0, 0] }); E.sphere(0.1, M(c, { transparent: true, opacity: 0.85 }), [px, 1.26, 0.1], { parent: g, seg: 12 }); } } return g; };
  S.crate = (x, z, s = 1, rot = 0, parent) => E.box(0.9 * s, 0.9 * s, 0.9 * s, M("#c79a5b", { map: T.planks("#c79a5b", 4) }), [x, 0, z], { rot: [0, rot, 0], parent });
  S.barrel = (x, z, s = 1, parent) => E.cyl(0.42 * s, 0.38 * s, 1.1 * s, M("#9a6a3a", { map: T.planks("#9a6a3a", 8) }), [x, 0, z], { seg: 14, parent });
  /** çuval — txt verilirse üstüne etiket düşer */
  S.sack = (x, z, o = {}) => {
    const oo = typeof o === "number" ? { s: o } : o;
    const { s = 1, txt = "", col = "#d9bf8f", parent } = oo;
    const g = E.group(parent, [x, 0, z]);
    E.sphere(0.45 * s, M(col, { map: T.plaster(col) }), [0, 0.42 * s, 0], { parent: g, scale: [1, 1.15, 0.9], seg: 14 });
    E.cyl(0.14 * s, 0.2 * s, 0.22 * s, M(shade(col, 0.9)), [0, 0.82 * s, 0], { parent: g, seg: 10 });
    if (txt) E.label(T.sign(txt, { bg: col, fg: "#4a3a24", border: null, w: 256, h: 128 }), 0.5 * s, 0.25 * s, [0, 0.45 * s, 0.42 * s], { parent: g, lit: false, noShadow: true });
    return g;
  };
  S.counter = (x, z, o = {}) => { const { w = 4, col = "#7a4a2a", top = "#d9cbb3", rot = 0, parent } = o; const g = E.group(parent, [x, 0, z], rot); E.box(w, 1.1, 0.9, M(col, { map: T.planks(col, 5) }), [0, 0, 0], { parent: g }); E.box(w + 0.2, 0.08, 1.05, M(top, { map: T.marble(top) }), [0, 1.1, 0], { parent: g }); return g; };
  S.frame = (x, y, z, o = {}) => { const { w = 1.4, h = 1.05, kind = "landscape", rotY = 0, parent, tex } = o; const g = E.group(parent, [x, y, z], rotY); E.box(w + 0.16, h + 0.16, 0.06, M("#c9a24a", { map: T.gold("#c9a24a") }), [0, 0, 0], { parent: g, center: true }); E.plane(w, h, M("#ffffff", { map: tex || T.painting(kind) }), [0, 0, 0.035], { parent: g, noShadow: true }); return g; };
  S.poster = (x, y, z, o = {}) => { const { w = 1.1, h = 1.5, text = "", parent, rotY = 0 } = o; const m = E.plane(w, h, M("#ffffff", { map: T.sign(text, { w: 512, h: 700, ...o }) }), [x, y, z], { rot: [0, rotY, 0], parent, noShadow: true }); m.castShadow = false; return m; };
  S.rug = (x, z, o = {}) => { const { w = 4, d = 3, col = "#a8343e", border = "#e9c25a", kilim = false, parent } = o || {}; const m = E.plane(w, d, M("#ffffff", { map: kilim ? T.kilim(col) : T.carpet(col, border) }), [x, 0.012, z], { rot: [-Math.PI / 2, 0, 0], parent, noShadow: true }); m.castShadow = false; return m; };
  S.hangLamp = (x, y, z, o = {}) => { const g = E.group(o.parent, [x, y, z]); E.cyl(0.015, 0.015, 1.2, M("#2b2f3a"), [0, 0, 0], { parent: g, seg: 6 }); E.cone(0.45, 0.4, M(o.col || "#3f8a6a", { side: THREE.DoubleSide }), [0, -0.3, 0], { parent: g, seg: 16 }); E.sphere(0.13, M("#fff3c4", { emissive: "#ffd27a", glow: 1.5 }), [0, -0.25, 0], { parent: g }); const l = new THREE.PointLight(0xffd8a0, o.i ?? 6, 9, 2); l.position.set(0, -0.4, 0); g.add(l); g.userData.light = l; return g; };
  S.plant = (x, z, o = {}) => { const { s = 1, col = "#4a8a4a", pot = "#b5633f", parent } = o; const g = E.group(parent, [x, 0, z]); E.cyl(0.26 * s, 0.2 * s, 0.4 * s, M(pot, { map: T.plaster(pot) }), [0, 0, 0], { parent: g, seg: 14 }); const r = R(Math.round(x * 31 + z * 9)); for (let i = 0; i < 7; i++) { const l = E.box(0.12 * s, 0.9 * s, 0.03 * s, M(shade(col, 0.85 + r() * 0.35)), [0, 0.4 * s, 0], { parent: g, center: true }); l.position.y = 0.75 * s; l.rotation.set((r() - 0.5) * 0.8, r() * TAU, (r() - 0.5) * 1.1); } return g; };
  /** tabela: direk üstünde metinli pano */
  S.signpost = (x, z, text, o = {}) => { const g = E.group(o.parent, [x, 0, z], o.rot || 0); E.cyl(0.07, 0.07, o.h || 2.2, M("#8a6a46", { map: T.wood("#8a6a46") }), [0, 0, 0], { parent: g, seg: 8 }); E.label(T.sign(text, o), o.w || 1.8, (o.w || 1.8) * 0.375, [0, (o.h || 2.2) + 0.3, 0.06], { parent: g }); return g; };
  /** masaya yatık kâğıt / gazete */
  S.paper = (x, y, z, tex, o = {}) => { const m = E.plane(o.w || 0.42, o.h || 0.56, M("#ffffff", { map: tex, side: THREE.DoubleSide }), [x, y, z], { rot: o.rot || [-Math.PI / 2, 0, o.spin || 0], parent: o.parent }); m.castShadow = false; return m; };

  return S;
}
