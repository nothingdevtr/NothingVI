// NothingVI · örnek hikâye: "Süleymaniye'nin sabrı"
// Sahne tamamen kodla kurulur. frame(f) saf fonksiyondur: aynı f hep aynı kareyi verir.
// Sahneler ayrı Group'lardır, aynı başlangıç noktasını paylaşır; her karede yalnız biri görünür.
// Zamanlama seslendirmeden gelir — E.B(n) script.txt'teki n. PARAGRAFIN ilk karesidir.

export const meta = {
  fps: 30,
  tail: 0.9,
  capPreset: "grup",          // captions.js STYLES: pop | grup | kutu | vurus | neon | serit
  capStyle: { y: 0.705 },
};

// ---------------------------------------------------------------- kurulum
export async function build(E) {
  const S = E.S, T = E.T;

  // --- A: bugünkü cami (kanca + final)
  const A = E.group(null, [0, 0, 0]);
  E.ground(T.cobble("#c6b89c"), 220, 0.22, [0, 0, 0], { parent: A });
  S.mosque(0, -26, { w: 18, d: 15, bh: 7.5, mh: 22, col: "#efe3c8", dome: "#8fa9bd", parent: A });
  S.street({ len: 160, width: 9, z: 4, parent: A });
  for (let i = -3; i <= 3; i++) if (i) S.tree(i * 7, -9, { type: "cypress", s: 1.15, parent: A });
  S.row(-60, -24, -14, { seed: 7, d: 8, parent: A });
  S.row(24, 60, -14, { seed: 12, d: 8, parent: A });
  S.fountain(0, -6, { r: 2.2, ottoman: true, parent: A });
  S.lamp(-7, 2, { parent: A }); S.lamp(7, 2, { parent: A });
  S.hills({ z: -110, col: "#8fae6a", parent: A });
  S.clouds({ n: 7, y: 46, z: -130, parent: A });
  E.sahneA = A;

  // --- B: inşaat alanı (taşlar, sütunlar, toz)
  const B = E.group(null, [0, 0, 0]);
  E.ground(T.dirt("#c9ae82"), 200, 0.2, [0, 0, 0], { parent: B });
  for (let i = 0; i < 9; i++) S.column(-10 + i * 2.6, -14 + (i % 3) * 2.2, { h: 2.2 + (i % 4) * 0.7, r: 0.5, parent: B });
  S.arch(0.6, -9, { w: 5, h: 6.4, t: 0.8, depth: 1.4, parent: B });
  S.rocks(-4.5, -3.2, { n: 7, s: 1.1, seed: 21, spread: 4, parent: B });
  S.rocks(6.2, -4.4, { n: 6, s: 0.95, seed: 33, spread: 4, parent: B });
  S.crate(-3.4, 1.2, 1.0, 0.3, B); S.crate(-2.5, 2.1, 0.85, -0.5, B);
  S.sack(3.4, 1.6, { s: 1.1, txt: "KİREÇ", parent: B });
  S.cliff(0, -34, { w: 70, h: 14, col: "#a89a82", parent: B });
  S.clouds({ n: 5, y: 40, z: -90, seed: 4, parent: B });
  E.sahneB = B;

  // --- C: saray / divan (padişahın öfkesi)
  const C = E.group(null, [0, 0, 0]);
  S.room({ w: 12, d: 10, h: 5.2, wall: T.cini("#f4f1e6", "#2f5fa8", "#2f9a9a"), floor: T.marble("#efe9dc"),
           floorRep: 0.22, wallRep: 0.5, window: false, door: false, ceiling: true, parent: C });
  S.throne(0, -3.4, { col: "#1f3a6a", gold: "#e8bf52", parent: C });
  S.rug(0, -0.2, { w: 7, d: 5, col: "#8a1f2e", kilim: true, parent: C });
  for (const sx of [-1, 1]) S.column(sx * 4.4, -2.0, { h: 4.2, r: 0.4, col: "#f2ead6", parent: C });
  S.hangLamp(0, 4.9, 0.6, { col: "#c9a24a", i: 7, parent: C });
  for (const sx of [-1, 1]) S.frame(sx * 3.2, 3.0, -4.92, { w: 1.4, kind: "abstract", parent: C });
  E.sahneC = C;

  // --- D: gece, temelin başında bekleyiş
  const D = E.group(null, [0, 0, 0]);
  E.ground(T.dirt("#9a8a6a"), 200, 0.18, [0, 0, 0], { parent: D });
  S.campfire(-2.3, 0.6, { s: 1.1, parent: D });     // kameranın soluna — kadrajı kesmesin
  S.arch(0.4, -9.5, { w: 5, h: 6.4, t: 0.8, depth: 1.4, col: "#bdb49c", parent: D });
  for (let i = 0; i < 6; i++) S.column(-7 + i * 2.8, -6.5, { h: 2.0 + (i % 3) * 0.5, r: 0.45, col: "#cfc6b2", parent: D });
  S.rocks(-4.6, 1.8, { n: 5, s: 0.9, seed: 9, parent: D });
  S.hills({ z: -120, y: -2, col: "#3d4664", n: 7, seed: 12, parent: D });   // İstanbul sırtları — sivri dağ değil
  E.sahneD = D;

  // --- oyuncular
  E.actor("sinan", { skin: "#edc9a0", shirt: "#4a6b8a", pants: "#3b3f52", beard: "#4a3828",
                     hat: "kavuk", hatCol: "#f2ece0", build: "adult" }, { h: 2.2 });
  E.actor("padisah", { skin: "#f3d6b4", shirt: "#8a1f2e", pants: "#3a2a20", beard: "#2a1f18",
                       hat: "turban", hatCol: "#f6f2e8", hatBand: "#c9a24a", build: "stout" }, { h: 2.25 });
  E.actor("usta", { skin: "#d7a877", shirt: "#7a6a4a", pants: "#4a4034", moustache: "#3a2a20",
                    hat: "fez", build: "adult" }, { h: 2.1 });

  E.kivilcim = E.particles("kivilcim", { n: 22, tex: T.puffDot("#ffb45a") });
  E.toz = E.particles("toz", { n: 18, tex: T.puffDot("#e8dcc0") });
}

// ---------------------------------------------------------------- kareler
export function frame(f, E) {
  const X = E.X, fps = E.fps, t = f / fps;
  const SON = E.frames(meta.tail);

  // Sahne sınırları script.txt'teki PARAGRAFLARDAN gelir. Metni değiştirsen de kurgu hizalı kalır.
  const c1 = E.B(1), c2 = E.B(2), c3 = E.B(3), c4 = E.B(4), c5 = E.B(5), c6 = E.B(6);
  // 0 cami(altın) · 1 inşaat · 2 saray · 3 gece · 4 cami(gündüz) · 5 kapanış
  const sahne = f < c1 ? 0 : f < c2 ? 1 : f < c3 ? 2 : f < c5 ? 3 : f < c6 ? 4 : 5;

  const göster = (g, on) => { if (g) g.visible = on; };
  const update = () => {
    göster(E.sahneA, sahne === 0 || sahne >= 4);
    göster(E.sahneB, sahne === 1);
    göster(E.sahneC, sahne === 2);
    göster(E.sahneD, sahne === 3);
    if (sahne === 3) {
      const ates = E.sahneD && E.sahneD.children.find((c) => c.userData && c.userData.light);
      if (ates) {
        const k = 1 + 0.12 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 7.3 + 1.1);
        if (ates.userData.alev) ates.userData.alev.scale.set(k, k * 1.08, k);
        ates.userData.light.intensity = 9 * (0.85 + 0.25 * Math.sin(t * 9.7 + 0.4));
      }
      E.kivilcim.update((i) => {
        const u = (t * 0.9 + i * 0.137) % 1, a = i * 2.39996;
        return { pos: [-2.3 + Math.cos(a) * 0.26 * u, 0.82 + u * 1.7, 0.6 + Math.sin(a) * 0.26 * u],
                 size: 0.10 * (1 - u) + 0.025, alpha: Math.max(0, 1 - u) * 0.8, col: u < 0.45 ? "#ffd77a" : "#e8641f" };
      });
      E.toz.update(() => null);
    } else if (sahne === 1) {
      E.toz.update((i) => {
        const u = (t * 0.22 + i * 0.0631) % 1;
        return { pos: [-9 + ((i * 1.7) % 18), 0.4 + u * 3.0, -6 + ((i * 3.1) % 9)], size: 0.6 + u * 0.6, alpha: 0.13 * (1 - u) };
      });
      E.kivilcim.update(() => null);
    } else { E.kivilcim.update(() => null); E.toz.update(() => null); }
  };

  const idle = (s) => E.idle(f, s);
  const konus = (a, b) => E.talk(f, a, b);

  // ---------------------------------------------------- 0 · KANCA
  if (sahne === 0) {
    const u = X.smooth(X.span(f, 0, c1));
    return {
      update, light: "golden",
      cam: { pos: [X.lerp(0, 0.8, u), X.lerp(2.0, 4.0, u), X.lerp(30, 17, u)],
             look: [0, X.lerp(5.0, 8.0, u), -26], fov: X.lerp(44, 38, u) },
      focusPt: [0, 6, -26],
      dof: { focus: [0, 8, -26], amount: 2.0 },
      grade: { uVig: 0.4, bloom: 0.3 },
      fade: X.easeOut(X.span(f, 0, 10)),
      fx: f > c1 - 26 ? [{ kind: "shine", t: X.span(f, c1 - 26, c1), pos: [0, 13.5, -24], size: 6 }] : [],
    };
  }

  // ---------------------------------------------------- 1 · İNŞAAT
  if (sahne === 1) {
    const i1 = idle(1), i2 = idle(4);
    return {
      update, light: "day",
      cam: E.camAt(f, [
        { f: c1, pos: [-4.4, 2.6, 6.6], look: [-1.2, 1.5, -1.5], fov: 42 },
        { f: c2, pos: [0.8, 2.1, 4.8], look: [0.0, 1.4, -2.5], fov: 38 },
      ], { creep: 0.1 }),
      focusPt: [0, 1.5, -1.5],
      actors: [
        { id: "sinan", pos: [-0.9, 0, -0.8], st: { face: "think", talk: konus(c1, c2) * 0.9, blink: E.blink(f, 1), bob: i1.bob, headTilt: i1.headTilt, arms: "chin", view: 0.35 } },
        { id: "usta", pos: [3.0, 0, -3.4], st: { face: "worried", blink: E.blink(f, 4), bob: i2.bob * 0.6, arms: "hip", view: 0.6, flip: true, scale: 0.95 } },
      ],
      dof: { focus: [-0.9, 1.4, -0.8], amount: 3.2 },
      fx: [{ kind: "dust", t: (t * 0.5) % 1, pos: [2.2, 0.5, -2.2], size: 2.0 }],
      transition: f < c1 + 7 ? { kind: "ink", t: 1 - X.easeOut(X.span(f, c1, c1 + 7)) } : null,
    };
  }

  // ---------------------------------------------------- 2 · SARAY
  if (sahne === 2) {
    const i = idle(2), vur = X.pulse(f, c2 + 10, c2 + 16, c2 + 20, c2 + 30);
    return {
      update, light: "interior",
      cam: E.camAt(f, [
        { f: c2, pos: [0.4, 2.2, 3.2], look: [0, 1.9, -3.2], fov: 42 },
        { f: c3, pos: [0.0, 2.0, 1.4], look: [0, 1.8, -3.2], fov: 36 },
      ], { creep: 0.08 }),
      focusPt: [0, 2, -3.2],
      actors: [
        { id: "padisah", pos: [0, 0.72, -3.0], blob: false, st: { face: "angry", legs: "sit", talk: konus(c2, c3), blink: E.blink(f, 2), bob: i.bob * 0.5, headTilt: i.headTilt * 0.5, arms: "fist" } },
      ],
      dof: { focus: [0, 2.0, -3.0], amount: 3.6 },
      grade: { uWarm: 0.05, uCon: 1.1 + 0.06 * vur },
      flash: 0.16 * X.pulse(f, c2 + 12, c2 + 14, c2 + 15, c2 + 22),
      flashCol: "#ffb0a0",
      fx: [{ kind: "anger", t: X.span(f, c2 + 8, c2 + 26), pos: [0.85, 2.75, -2.8], size: 0.9 }],
      transition: f < c2 + 6 ? { kind: "wipeL", t: 1 - X.easeOut(X.span(f, c2, c2 + 6)) } : null,
    };
  }

  // ---------------------------------------------------- 3 · GECE (ters köşe)
  if (sahne === 3) {
    const i = idle(3);
    return {
      update, light: "night",
      cam: E.camAt(f, [
        { f: c3, pos: [3.4, 1.6, 4.6], look: [-0.3, 1.4, -0.4], fov: 46 },
        { f: c4, pos: [0.4, 1.8, 3.4], look: [-0.4, 1.45, -0.6], fov: 40 },
        { f: c5, pos: [-0.9, 3.0, 5.4], look: [-0.2, 2.1, -5.0], fov: 42 },
      ], { creep: 0.14 }),
      focusPt: [0, 1.5, 0],
      actors: [
        { id: "sinan", pos: [-0.5, 0, -0.4], st: { face: "determined", talk: konus(c3, c5), blink: E.blink(f, 1), bob: i.bob * 0.6, headTilt: i.headTilt, arms: "cross", view: 0.45 } },
      ],
      dof: { focus: [-0.5, 1.4, -0.4], amount: 3.8 },
      grade: { bloom: 0.34, uVig: 0.5 },
      transition: f < c3 + 8 ? { kind: "circle", t: 1 - X.easeOut(X.span(f, c3, c3 + 8)) } : null,
    };
  }

  // ---------------------------------------------------- 4 · BUGÜN
  if (sahne === 4) {
    const u = X.smooth(X.span(f, c5, c6));
    return {
      update, light: ["golden", "day", X.smooth(X.span(f, c5, c5 + 24))],
      cam: E.orbit([0, 7, -26], X.lerp(32, 21, u), X.lerp(-16, 12, u), X.lerp(0.5, 9.0, u), { fov: 40 }),
      focusPt: [0, 7, -26],
      dof: { focus: [0, 8, -26], amount: 1.8 },
      grade: { bloom: 0.22 },
      transition: f < c5 + 8 ? { kind: "wipeUp", t: 1 - X.easeOut(X.span(f, c5, c5 + 8)) } : null,
    };
  }

  // ---------------------------------------------------- 5 · KAPANIŞ
  const u = X.smooth(X.span(f, c6, SON));
  return {
    update, light: "day",
    cam: { pos: [0, X.lerp(9.0, 5.5, u), X.lerp(21, 32, u)], look: [0, X.lerp(8.0, 6.5, u), -26], fov: X.lerp(40, 44, u) },
    focusPt: [0, 7, -26],
    dof: { focus: [0, 7, -26], amount: 1.4 },
    grade: { uVig: X.lerp(0.28, 0.46, u), bloom: 0.2 },
    fade: 1 - X.easeIn(X.span(f, SON - 14, SON)),
    capStyle: E.CAPS.STYLES.vurus,
  };
}
