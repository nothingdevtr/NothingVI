// NothingVI · render motoru. three.js r160, headless Chromium'da kare kare çalışır.
// Geçişler: renk (MSAA) → normal+derinlik → mürekkep + renk düzeltme → bloom → alan derinliği → 2D katman.
// Her şey karenin saf fonksiyonudur: renderFrame(f) aynı f için hep aynı kareyi verir.
// (c) Burak Özer · MIT
import * as THREE from "three";
import { drawChar, drawFx, INK } from "./cast.js";
import { T } from "./paint.js";
import * as CAP from "./captions.js";

// ---------------- matematik / hareket ----------------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const back = (t) => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const spring = (t) => { t = clamp(t); return 1 - Math.exp(-6 * t) * Math.cos(10 * t); };
export const bounce = (t) => { t = clamp(t); const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; };
export const span = (f, f0, f1) => clamp((f - f0) / Math.max(1, f1 - f0));
/** f0..f1 arası 0→1, f2..f3 arası 1→0 (girip çıkan efektler için) */
export const pulse = (f, f0, f1, f2, f3, ease = smooth) => ease(span(f, f0, f1)) * (1 - ease(span(f, f2, f3)));
const lerpV = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** iki 3B noktayı karıştır: X.lerp3([0,2,-14], [0,1.7,-1.5], t) */
export const lerp3 = lerpV;
/** 3B toplama: X.add3([0,2.2,5], E.handheld(f)) */
export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** 3B ölçekleme */
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** varsayılan yumuşatma — smooth ile aynı, kısa adı */
export const ease = smooth;
const nz = (x, s) => Math.sin(x * 1.7 + s) * 0.5 + Math.sin(x * 2.9 + s * 1.3) * 0.3 + Math.sin(x * 5.3 + s * 0.7) * 0.2;
export const noise = nz;
/** anahtar kare: keys = [[f, değer], ...] (değer sayı veya dizi) */
export function keyed(f, keys, ease = smooth) {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [f0, v0] = keys[i], [f1, v1] = keys[i + 1];
    if (f <= f1) { const t = ease((f - f0) / Math.max(1, f1 - f0)); return Array.isArray(v0) ? lerpV(v0, v1, t) : lerp(v0, v1, t); }
  }
  return keys[keys.length - 1][1];
}

const GRAD = (() => { const d = new Uint8Array([105, 105, 105, 255, 180, 180, 180, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();

// ---------------- ışık ön ayarları ----------------
export const LIGHTS = {
  day: { sun: "#fff0d8", sunI: 1.55, az: -35, el: 50, sky: "#bcd8ff", ground: "#9a8a66", hemiI: 0.9, amb: 0.2, rim: "#dff0ff", rimI: 0.35, top: "#3f8fe0", bot: "#cfe7ff", fog: "#cfe2f4", fogNear: 45, fogFar: 190, card: "#ffffff", sat: 1.12, warm: 0.0, con: 1.06, vig: 0.28, bloom: 0.1 },
  golden: { sun: "#ffb27a", sunI: 1.5, az: -70, el: 16, sky: "#ffc8a6", ground: "#6a4a5a", hemiI: 0.7, amb: 0.15, rim: "#ffd9a8", rimI: 0.6, top: "#e8835a", bot: "#ffe0b0", fog: "#f3c49c", fogNear: 40, fogFar: 170, card: "#ffe6cf", sat: 1.15, warm: 0.06, con: 1.08, vig: 0.36, bloom: 0.22 },
  night: { sun: "#9fb4ff", sunI: 0.5, az: 220, el: 40, sky: "#3a4c96", ground: "#1a1a2e", hemiI: 0.6, amb: 0.14, rim: "#8fa8ff", rimI: 0.5, top: "#081338", bot: "#2a3f7a", fog: "#1c2a55", fogNear: 30, fogFar: 140, card: "#a9b8f0", sat: 1.05, warm: -0.06, con: 1.1, vig: 0.46, bloom: 0.3 },
  interior: { sun: "#fff1dc", sunI: 0.9, az: -30, el: 60, sky: "#ffe8c8", ground: "#5a4030", hemiI: 1.0, amb: 0.3, rim: "#ffe4c0", rimI: 0.25, top: "#f3e2c4", bot: "#f3e2c4", fog: "#e9d6b5", fogNear: 30, fogFar: 120, card: "#fff6ea", sat: 1.08, warm: 0.03, con: 1.06, vig: 0.34, bloom: 0.12 },
  dramatic: { sun: "#ffd3a0", sunI: 1.4, az: -80, el: 25, sky: "#7a5a8a", ground: "#2a1a2a", hemiI: 0.45, amb: 0.1, rim: "#ff9a7a", rimI: 0.8, top: "#2a1f45", bot: "#a0607a", fog: "#4a3050", fogNear: 25, fogFar: 120, card: "#f0d4c4", sat: 1.1, warm: 0.04, con: 1.14, vig: 0.5, bloom: 0.3 },
  dawn: { sun: "#ffc9c0", sunI: 1.1, az: 75, el: 10, sky: "#cdb6d8", ground: "#5a5a6a", hemiI: 0.8, amb: 0.18, rim: "#ffd0d8", rimI: 0.55, top: "#6a74b8", bot: "#ffd3bd", fog: "#d9c4d0", fogNear: 35, fogFar: 170, card: "#ffe9e4", sat: 1.1, warm: 0.02, con: 1.05, vig: 0.34, bloom: 0.2 },
  storm: { sun: "#b8c4d4", sunI: 0.85, az: -20, el: 35, sky: "#8d99ad", ground: "#3a3f48", hemiI: 0.8, amb: 0.2, rim: "#cfd8e6", rimI: 0.4, top: "#3d4characters", bot: "#8d99ad", fog: "#7e8794", fogNear: 20, fogFar: 110, card: "#dfe4ea", sat: 0.88, warm: -0.04, con: 1.12, vig: 0.44, bloom: 0.1 },
  snow: { sun: "#eaf2ff", sunI: 1.25, az: -50, el: 35, sky: "#dceaff", ground: "#c9d6e4", hemiI: 1.15, amb: 0.28, rim: "#ffffff", rimI: 0.4, top: "#9cc0e8", bot: "#eaf3ff", fog: "#dde8f4", fogNear: 25, fogFar: 130, card: "#ffffff", sat: 0.95, warm: -0.03, con: 1.04, vig: 0.3, bloom: 0.18 },
  desert: { sun: "#ffe9b0", sunI: 1.75, az: -15, el: 65, sky: "#ffe2b0", ground: "#c49a5a", hemiI: 1.0, amb: 0.24, rim: "#fff0c8", rimI: 0.3, top: "#5fa8e0", bot: "#ffe8c0", fog: "#eed6a8", fogNear: 50, fogFar: 220, card: "#fff6e4", sat: 1.1, warm: 0.07, con: 1.05, vig: 0.3, bloom: 0.14 },
  neonCity: { sun: "#8fa0ff", sunI: 0.45, az: 200, el: 35, sky: "#3a2a6a", ground: "#20142a", hemiI: 0.7, amb: 0.18, rim: "#ff5fd0", rimI: 0.9, top: "#140a2a", bot: "#4a2060", fog: "#2a1548", fogNear: 25, fogFar: 130, card: "#c9b0ff", sat: 1.25, warm: -0.03, con: 1.12, vig: 0.5, bloom: 0.45 },
};
LIGHTS.storm.top = "#3d4654"; // yazım düzeltmesi, erişilebilir kalsın diye burada
const mixLight = (a, b, t) => {
  const o = {};
  for (const k in a) {
    if (typeof a[k] === "number") o[k] = lerp(a[k], b[k] ?? a[k], t);
    else o[k] = "#" + new THREE.Color(a[k]).lerp(new THREE.Color(b[k] ?? a[k]), t).getHexString();
  }
  return o;
};

// ---------------- shaderlar ----------------
const ND_VERT = `
varying vec3 vN; varying float vZ; varying vec2 vUv;
void main(){ vUv = uv; vec3 objectNormal = normal; vec3 transformed = position;
  vec4 mv = modelViewMatrix * vec4(transformed,1.0); vN = normalize(normalMatrix*objectNormal); vZ = -mv.z; gl_Position = projectionMatrix*mv; }`;
const ND_FRAG = `
uniform float uFar; uniform sampler2D map; uniform float uCard; varying vec3 vN; varying float vZ; varying vec2 vUv;
void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  if(uCard>0.5){ vec4 c = texture2D(map, vUv); if(c.a<0.5) discard; n = vec3(0.0,0.0,1.0); }
  gl_FragColor = vec4(n*0.5+0.5, clamp(vZ/uFar,0.0,1.0)); }`;
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }`;
const COMP_FRAG = `
uniform sampler2D tColor; uniform sampler2D tND; uniform vec2 uRes; uniform float uInk; uniform vec3 uInkCol;
uniform float uSat; uniform float uCon; uniform float uWarm; uniform float uVig; uniform float uFlash; uniform vec3 uFlashCol;
uniform float uFar; uniform float uTime; uniform float uFade; uniform float uTone; uniform float uGrain; uniform float uChroma;
varying vec2 vUv;
vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  vec3 col;
  if(uChroma > 0.001){
    vec2 d = (vUv-0.5)*uChroma*0.006;
    col = vec3(texture2D(tColor, vUv+d).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv-d).b);
  } else col = texture2D(tColor, vUv).rgb;
  vec4 c0 = texture2D(tND, vUv); float d0 = c0.a; vec3 n0 = c0.rgb*2.0-1.0;
  float edge = 0.0; vec2 px = uInk / uRes;
  for(int i=0;i<8;i++){
    float a = float(i)*0.785398; vec2 o = vec2(cos(a), sin(a))*px;
    vec4 c1 = texture2D(tND, vUv+o); float d1 = c1.a; vec3 n1 = c1.rgb*2.0-1.0;
    float zd = (d1 - d0) * uFar; float rel = zd / max(d0*uFar, 0.5);
    float de = smoothstep(0.035, 0.09, rel);                        // yakın taraf: arkada derinlik sıçraması
    float ne = smoothstep(0.55, 0.25, dot(n0, n1)) * step(abs(rel), 0.25); // kıvrım
    edge = max(edge, max(de, ne));
  }
  float fade = 1.0 - smoothstep(140.0, 420.0, d0*uFar);
  edge *= fade * step(d0, 0.999);
  if(uTone > 0.5) col = aces(col * 1.05);
  col = toSRGB(col);
  float l = dot(col, vec3(0.299,0.587,0.114));
  col = mix(vec3(l), col, uSat);
  col = (col - 0.5) * uCon + 0.5;
  col += vec3(uWarm, uWarm*0.25, -uWarm);
  col = mix(col, uInkCol, edge*0.92);
  vec2 q = vUv - 0.5; q.x *= uRes.x/uRes.y; float v = smoothstep(0.85, 0.2, length(q)*1.25); col *= mix(1.0, v, uVig);
  col += (hash(vUv*uRes + uTime) - 0.5) * uGrain;
  col = mix(col, uFlashCol, uFlash);
  col *= uFade;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
const BRIGHT_FRAG = `
uniform sampler2D tImg; uniform float uThr; varying vec2 vUv;
void main(){ vec3 c = texture2D(tImg, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114));
  gl_FragColor = vec4(c * smoothstep(uThr, uThr+0.28, l), 1.0); }`;
const BLUR_FRAG = `
uniform sampler2D tImg; uniform vec2 uDir; uniform vec2 uRes; varying vec2 vUv;
void main(){
  vec3 s = texture2D(tImg, vUv).rgb * 0.227027;
  for(int i=1;i<5;i++){
    float w = (i==1)?0.1945946:(i==2)?0.1216216:(i==3)?0.054054:0.016216;
    vec2 o = uDir * (float(i)*1.4) / uRes;
    s += texture2D(tImg, vUv+o).rgb * w; s += texture2D(tImg, vUv-o).rgb * w;
  }
  gl_FragColor = vec4(s, 1.0);
}`;
const DOF_FRAG = `
uniform sampler2D tImg; uniform sampler2D tND; uniform sampler2D tBloom; uniform vec2 uRes;
uniform float uFocus; uniform float uAmt; uniform float uFar; uniform float uRange; uniform float uBloom;
varying vec2 vUv;
float coc(float d){ float z = d*uFar; if(d>0.999) z = 400.0; return clamp(abs(z-uFocus)/max(uRange,0.01), 0.0, 1.0) * uAmt; }
void main(){
  vec3 res;
  if(uAmt < 0.5){ res = texture2D(tImg, vUv).rgb; }
  else {
    float c0 = coc(texture2D(tND, vUv).a);
    vec3 acc = texture2D(tImg, vUv).rgb; float w = 1.0;
    const int N = 40; float ga = 2.39996;
    for(int i=1;i<N;i++){
      float r = sqrt(float(i)/float(N)); float a = float(i)*ga;
      vec2 o = vec2(cos(a), sin(a)) * r * max(c0, 0.0) / uRes;
      vec2 uv = vUv + o;
      float cs = coc(texture2D(tND, uv).a);
      float ws = step(r*c0*0.9, cs + 0.5);
      acc += texture2D(tImg, uv).rgb * ws; w += ws;
    }
    res = acc / w;
  }
  if(uBloom > 0.001) res += texture2D(tBloom, vUv).rgb * uBloom;
  gl_FragColor = vec4(clamp(res, 0.0, 1.0), 1.0);
}`;
const SKY_VERT = `varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FRAG = `uniform vec3 uTop; uniform vec3 uBot; varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(uBot, uTop, smoothstep(-0.05, 0.55, h)), 1.0); }`;

// ---------------- motor ----------------
export class Engine {
  constructor(opt = {}) {
    this.W = opt.w || 1080; this.H = opt.h || 1920; this.fps = opt.fps || 30; this.scale = opt.scale || 1;
    this.rw = Math.round(this.W * this.scale); this.rh = Math.round(this.H * this.scale);
    this.far = 600; this.warnings = [];
    const cv = document.createElement("canvas"); cv.width = this.rw; cv.height = this.rh;
    this.gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.gl.setPixelRatio(1); this.gl.setSize(this.rw, this.rh, false);
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, this.W / this.H, 0.1, this.far);
    this.THREE = THREE; this.T = T; this.INK = INK; this.CAP = CAP;
    // ışıklar
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    const sc = this.sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 160;
    this.scene.add(this.sun, this.sun.target);
    this.rim = new THREE.DirectionalLight(0xffffff, 0.4); this.rim.castShadow = false; this.scene.add(this.rim, this.rim.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); this.scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xffffff, 0.2); this.scene.add(this.amb);
    // gökyüzü
    this.skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() } }, side: THREE.BackSide, depthWrite: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), this.skyMat); this.sky.userData.noink = true; this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xcfe2f4, 45, 190);
    // render hedefleri
    const rt = (s, w, h) => new THREE.WebGLRenderTarget(w || this.rw, h || this.rh, { type: THREE.HalfFloatType, samples: s, depthBuffer: true });
    this.rtColor = rt(opt.msaa ?? 4); this.rtND = rt(0); this.rtComp = rt(0);
    const bw = Math.max(32, Math.round(this.rw / 4)), bh = Math.max(32, Math.round(this.rh / 4));
    this.rtB1 = rt(0, bw, bh); this.rtB2 = rt(0, bw, bh);
    this.ndMat = new THREE.ShaderMaterial({ vertexShader: ND_VERT, fragmentShader: ND_FRAG, uniforms: { uFar: { value: this.far }, map: { value: null }, uCard: { value: 0 } }, side: THREE.DoubleSide });
    this.fsScene = new THREE.Scene(); this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.compMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: COMP_FRAG, uniforms: {
      tColor: { value: this.rtColor.texture }, tND: { value: this.rtND.texture }, uRes: { value: new THREE.Vector2(this.rw, this.rh) }, uInk: { value: 2.4 * this.scale * (this.H / 1920) },
      uInkCol: { value: new THREE.Color(0x1d1622) }, uSat: { value: 1.1 }, uCon: { value: 1.05 }, uWarm: { value: 0 }, uVig: { value: 0.3 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
      uFar: { value: this.far }, uTime: { value: 0 }, uFade: { value: 1 }, uTone: { value: opt.tone === false ? 0 : 1 }, uGrain: { value: 0.025 }, uChroma: { value: 0 } } });
    this.brightMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: BRIGHT_FRAG, uniforms: { tImg: { value: this.rtComp.texture }, uThr: { value: 0.72 } } });
    this.blurMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: BLUR_FRAG, uniforms: { tImg: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(bw, bh) } } });
    this.dofMat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: DOF_FRAG, uniforms: {
      tImg: { value: this.rtComp.texture }, tND: { value: this.rtND.texture }, tBloom: { value: this.rtB1.texture }, uRes: { value: new THREE.Vector2(this.rw, this.rh) },
      uFocus: { value: 5 }, uAmt: { value: 0 }, uFar: { value: this.far }, uRange: { value: 4 }, uBloom: { value: 0 } } });
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compMat); this.fsScene.add(this.fsQuad);
    // 2D çıktı katmanı
    this.out = document.createElement("canvas"); this.out.width = this.rw; this.out.height = this.rh; this.og = this.out.getContext("2d");
    this.actors = new Map(); this.fxPool = []; this.mats = new Map(); this.flats = new Map(); this.parts = new Map();
    this.words = []; this.phrases = []; this.captions = true; this.capStyle = {};
    this.autoShadow = opt.autoShadow !== false;
    this.setLight("day");
  }

  warn(msg) { if (!this.warnings.includes(msg)) { this.warnings.push(msg); try { console.warn("[NothingVI] " + msg); } catch (e) {} } }

  // ---------- malzeme + geometri ----------
  mat(color = "#cccccc", o = {}) {
    const key = color + JSON.stringify(o, (k, v) => (v && v.uuid ? v.uuid : v));
    if (this.mats.has(key)) return this.mats.get(key);
    const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: GRAD, map: o.map || null, side: o.side || THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, emissive: new THREE.Color(o.emissive || "#000000"), emissiveIntensity: o.glow ?? 1 });
    if (o.map) m.color.set(o.tint || "#ffffff");
    this.mats.set(key, m); return m;
  }
  flat(color = "#ffffff", o = {}) {
    const key = color + JSON.stringify(o, (k, v) => (v && v.uuid ? v.uuid : v));
    if (this.flats.has(key)) return this.flats.get(key);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), map: o.map || null, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side || THREE.FrontSide, fog: o.fog ?? true, toneMapped: false });
    this.flats.set(key, m); return m;
  }
  add(mesh, parent) { mesh.castShadow = mesh.receiveShadow = true; (parent || this.scene).add(mesh); return mesh; }
  group(parent, pos = [0, 0, 0], rotY = 0) { const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = rotY; (parent || this.scene).add(g); return g; }
  /** kutu: dokuyu dünyadaki boyuta göre tekrarlar (texel = metre başına tekrar) */
  box(w, h, d, mat, pos = [0, 0, 0], o = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (o.texel) { const uv = geo.attributes.uv, nrm = geo.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)); const su = ax > 0.5 ? d : w, sv = ay > 0.5 ? d : h; uv.setXY(i, uv.getX(i) * su * o.texel, uv.getY(i) * sv * o.texel); } }
    const m = new THREE.Mesh(geo, Array.isArray(mat) ? mat : (typeof mat === "string" ? this.mat(mat) : mat));
    m.position.set(pos[0], pos[1] + (o.center ? 0 : h / 2), pos[2]); if (o.rot) m.rotation.set(...o.rot);
    if (o.noink) m.userData.noink = true;
    if (o.noShadow) { this.add(m, o.parent); m.castShadow = false; return m; }
    return this.add(m, o.parent);
  }
  cyl(rt, rb, h, mat, pos = [0, 0, 0], o = {}) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 20), typeof mat === "string" ? this.mat(mat) : mat); m.position.set(pos[0], pos[1] + (o.center ? 0 : h / 2), pos[2]); if (o.rot) m.rotation.set(...o.rot); if (o.noink) m.userData.noink = true; const r = this.add(m, o.parent); if (o.noShadow) m.castShadow = false; return r; }
  sphere(r, mat, pos = [0, 0, 0], o = {}) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 24, 16), typeof mat === "string" ? this.mat(mat) : mat); m.position.set(...pos); if (o.scale) m.scale.set(...o.scale); if (o.rot) m.rotation.set(...o.rot); if (o.noink) m.userData.noink = true; const res = this.add(m, o.parent); if (o.noShadow) m.castShadow = false; return res; }
  cone(r, h, mat, pos = [0, 0, 0], o = {}) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, o.seg || 20), typeof mat === "string" ? this.mat(mat) : mat); m.position.set(pos[0], pos[1] + h / 2, pos[2]); if (o.rot) m.rotation.set(...o.rot); if (o.noink) m.userData.noink = true; return this.add(m, o.parent); }
  plane(w, h, mat, pos = [0, 0, 0], o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), typeof mat === "string" ? this.mat(mat) : mat); m.position.set(...pos); if (o.rot) m.rotation.set(...o.rot); if (o.noink) m.userData.noink = true; this.add(m, o.parent); if (o.noShadow) m.castShadow = false; return m; }
  /** yer düzlemi: texture + metre başına tekrar */
  ground(tex, size = 200, perM = 0.25, pos = [0, 0, 0], o = {}) { const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size * perM, size * perM); const m = this.plane(size, size, this.mat("#ffffff", { map: t }), pos, { rot: [-Math.PI / 2, 0, 0], parent: o.parent }); m.castShadow = false; return m; }
  /** metinli düz yüzey (tabela, poster, gazete) — dünyada w x h metre */
  label(tex, w, h, pos, o = {}) { const m = this.plane(w, h, o.lit === false ? this.flat("#ffffff", { map: tex }) : this.mat("#ffffff", { map: tex, side: THREE.DoubleSide }), pos, o); return m; }
  cloud(x, y, z, s = 1, seed = 1, parent) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16 * s, 8 * s), new THREE.MeshBasicMaterial({ map: T.cloud(seed), transparent: true, fog: false, alphaTest: 0.5 })); m.position.set(x, y, z); m.userData.noink = true; m.userData.bill = true; m.castShadow = false; (parent || this.scene).add(m); return m; }

  // ---------- parçacık havuzu (3D) ----------
  /**
   * id ile billboard parçacık havuzu. update(fn) her kare çağrılır;
   * fn(i) → {pos:[x,y,z], size, alpha, rot, col} veya null (gizle).
   */
  particles(id, o = {}) {
    let P = this.parts.get(id);
    if (!P) {
      const n = o.n || 24, tex = o.tex || T.puffDot(o.col || "#ffffff");
      const items = [];
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: o.fog ?? false, side: THREE.DoubleSide, opacity: 1, color: new THREE.Color(o.tint || "#ffffff") });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.userData.noink = true; m.renderOrder = 3; m.castShadow = false; m.visible = false;
        this.scene.add(m); items.push(m);
      }
      P = { items, n };
      this.parts.set(id, P);
    }
    return {
      items: P.items,
      hide() { for (const m of P.items) m.visible = false; },
      update: (fn, cam) => {
        const c = cam || this.camera;
        for (let i = 0; i < P.items.length; i++) {
          const s = fn(i); const m = P.items[i];
          if (!s) { m.visible = false; continue; }
          m.visible = true; m.position.set(...s.pos);
          const sz = s.size ?? 1; m.scale.set(sz, sz, sz);
          m.material.opacity = s.alpha ?? 1;
          if (s.col) m.material.color.set(s.col);
          m.lookAt(c.position); if (s.rot) m.rotateZ(s.rot);
        }
      },
    };
  }

  // ---------- karakterler (karton kart) ----------
  /** id ile karakter tanımla; spec = cast.js drawChar spec'i; h = boy (m) */
  actor(id, spec, o = {}) {
    if (this.actors.has(id)) this.warn("aynı id ile iki aktör: " + id);
    const wide = o.wide || 1, cw = Math.round(720 * wide), ch = 1200, c = document.createElement("canvas"); c.width = cw; c.height = ch;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const h = o.h || (spec.build === "kid" ? 1.7 : spec.build === "elder" ? 2.05 : 2.2), w = h * 0.6 * wide;
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h * 0.475, 0);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#ffffff") });
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.userData.card = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.54, h * 0.24), new THREE.MeshBasicMaterial({ map: T.blob(), transparent: true, depthWrite: false, fog: false })); blob.rotation.x = -Math.PI / 2; blob.userData.noink = true; blob.renderOrder = 1;
    this.scene.add(mesh, blob); mesh.visible = blob.visible = false;
    const a = { id, spec, c, g: c.getContext("2d"), tex, mesh, blob, h, wide, key: "" }; this.actors.set(id, a); return a;
  }
  _placeActor(a, s, cam) {
    const st = s.st || {}, pos = s.pos || [0, 0, 0];
    const key = JSON.stringify(st, (k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v));
    if (key !== a.key) { a.g.clearRect(0, 0, a.c.width, a.c.height); a.g.save(); a.g.scale(a.c.height / 1000, a.c.height / 1000); a.g.translate((a.wide - 1) * 300, 0); drawChar(a.g, a.spec, st); a.g.restore(); a.tex.needsUpdate = true; a.key = key; }
    a.mesh.visible = a.blob.visible = true;
    a.mesh.position.set(pos[0], pos[1], pos[2]);
    const yaw = s.yaw ?? Math.atan2(cam.position.x - pos[0], cam.position.z - pos[2]);
    a.mesh.rotation.set(0, yaw, 0); a.mesh.rotateZ(-(s.roll || 0));
    const sc = s.scale || 1; a.mesh.scale.set((s.flip ? -1 : 1) * sc, sc, sc);
    a.mesh.material.color.set(s.tint || this.cardTint);
    a.mesh.material.opacity = s.alpha ?? 1; a.mesh.material.transparent = (s.alpha ?? 1) < 1;
    a.blob.position.set(pos[0], pos[1] + 0.02, pos[2]); a.blob.scale.setScalar(sc); a.blob.visible = s.blob !== false && pos[1] < 50;
    a.blob.material.opacity = clamp(1 - (s.pos ? Math.max(0, pos[1]) * 0.6 : 0)) * (s.alpha ?? 1);
  }
  _fx(i, s, cam) {
    let m = this.fxPool[i];
    if (!m) {
      const c = document.createElement("canvas"); c.width = c.height = 512;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, fog: false }));
      m.userData = { card: true, c, g: c.getContext("2d"), tex, key: "" }; m.castShadow = false; this.scene.add(m); this.fxPool[i] = m;
    }
    const key = s.kind + Math.round((s.t || 0) * 30) + JSON.stringify(s.opt || {});
    if (key !== m.userData.key) { m.userData.g.clearRect(0, 0, 512, 512); drawFx(m.userData.g, s.kind, s.t || 0, s.opt || {}); m.userData.tex.needsUpdate = true; m.userData.key = key; }
    m.visible = true; m.position.set(...s.pos); const sz = s.size || 1; m.scale.set(sz, sz, sz);
    m.lookAt(cam.position); if (s.rot) m.rotateZ(s.rot);
  }

  // ---------- kamera ----------
  /** keys = [{f, pos:[x,y,z], look:[x,y,z], fov, roll}] ; yumuşak geçiş + duruşlarda hafif süzülme */
  camAt(f, keys, o = {}) {
    let i = 0; while (i < keys.length - 1 && f > keys[i + 1].f) i++;
    const A = keys[i], B = keys[Math.min(i + 1, keys.length - 1)];
    const t = A === B ? 0 : (o.ease || smooth)((f - A.f) / Math.max(1, B.f - A.f));
    const pos = lerpV(A.pos, B.pos, t), look = lerpV(A.look, B.look, t), fov = lerp(A.fov || 40, B.fov || 40, t), roll = lerp(A.roll || 0, B.roll || 0, t);
    const cr = o.creep ?? 0.12, s = f / this.fps;
    pos[0] += nz(s * 0.6, 1) * cr; pos[1] += nz(s * 0.5, 2) * cr * 0.6; pos[2] += nz(s * 0.4, 3) * cr;
    return { pos, look, fov, roll };
  }
  /** merkez etrafında yörünge — açı derece */
  orbit(center, r, deg, y = 2, o = {}) { const a = (deg * Math.PI) / 180; return { pos: [center[0] + Math.sin(a) * r, center[1] + y, center[2] + Math.cos(a) * r], look: [...center], fov: o.fov || 40, roll: o.roll || 0 }; }
  /** yakınlaşma: t 0→1 arası uzak→yakın */
  push(center, from, to, t, o = {}) { const r = lerp(from, to, (o.ease || smooth)(clamp(t))); return { pos: [center[0] + (o.dx || 0), center[1] + (o.y ?? 1.6), center[2] + r], look: [...center], fov: lerp(o.fov0 || 44, o.fov1 || 34, clamp(t)), roll: o.roll || 0 }; }
  /** elde çekim titremesi — kamera anahtarının üstüne eklenir */
  handheld(f, amp = 0.05, seed = 1) { const s = f / this.fps; return [nz(s * 2.1, seed) * amp, nz(s * 1.7, seed + 5) * amp, nz(s * 1.3, seed + 9) * amp * 0.5]; }
  shake(f, f0, amp = 0.15, dur = 8) { const t = (f - f0) / dur; if (t < 0 || t > 1) return [0, 0, 0]; const k = amp * (1 - t); return [Math.sin(f * 2.7) * k, Math.cos(f * 3.3) * k, 0]; }
  idle(f, seed = 1) { const s = f / this.fps; return { bob: 6 * Math.sin(s * 2.2 + seed), tilt: 1.5 * Math.sin(s * 1.3 + seed * 2), headTilt: 3 * Math.sin(s * 0.9 + seed * 3) }; }
  blink(f, seed = 1) { const p = 3.1 + (seed % 5) * 0.37, s = (f / this.fps + seed * 0.71) % p; return s < 0.12 ? 1 : 0; }
  /** 3D noktayı ekran pikseline çevirir → [x, y, görünür mü] */
  project(p) {
    const v = new THREE.Vector3(...p).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.rw, (-v.y * 0.5 + 0.5) * this.rh, v.z < 1];
  }

  // ---------- seslendirmeye bağlı yardımcılar ----------
  /** konuşan karakter için ağız açıklığı (seslendirme kelimelerinden) */
  talk(f, from = 0, to = 1e9) { const t = f / this.fps; for (const w of this.words) { if (w.s * this.fps < from || w.s * this.fps > to) continue; if (t >= w.s && t <= w.e) return 0.35 + 0.65 * Math.abs(Math.sin((t - w.s) * 22)); } return 0; }
  /** n. kelimenin başladığı kare (0'dan) */
  W(n) { const w = this.words[clamp(n, 0, this.words.length - 1)]; return w ? Math.round(w.s * this.fps) : 0; }
  /** metin geçen ilk kelimenin karesi (k. tekrar). Bulunamazsa -1 ve uyarı. */
  at(text, k = 0) {
    const q = String(text).toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, ""); let n = 0;
    for (const w of this.words) if (w.w.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]/gu, "").startsWith(q)) { if (n++ === k) return Math.round(w.s * this.fps); }
    this.warn(`E.at("${text}") bulunamadı — senaryoda bu kelime yok, kare 0 varsayıldı`);
    return -1;
  }
  /** cümle (phrases.json) başlangıç karesi */
  P(n) { const p = this.phrases[clamp(n, 0, Math.max(0, this.phrases.length - 1))]; return p ? Math.round(p.s * this.fps) : 0; }
  /** n. PARAGRAFIN (script.txt'te boş satırla ayrılmış blok) başladığı kare.
   *  Sahne sınırları için en sağlam yol: cümle sayısı değişse de paragraf sayısı sabittir. */
  B(n) {
    const ph = this.phrases;
    if (!ph.length) return 0;
    const bloklar = [...new Set(ph.map((p) => p.blok ?? 0))].sort((a, b) => a - b);
    if (n <= 0) return 0;
    if (n >= bloklar.length) return this.frames(0);
    const ilk = ph.find((p) => (p.blok ?? 0) === bloklar[n]);
    return ilk ? Math.round(ilk.s * this.fps) : this.frames(0);
  }
  /** kaç paragraf var */
  get blokSayisi() { return new Set(this.phrases.map((p) => p.blok ?? 0)).size || 1; }
  /** toplam kare sayısı (seslendirme + kuyruk) */
  frames(tail = 0.7) { const last = this.words.length ? this.words[this.words.length - 1].e : 10; return Math.ceil((last + tail) * this.fps); }

  // ---------- ışık ----------
  setLight(a, b = null, t = 0) {
    const A = typeof a === "string" ? (LIGHTS[a] || (this.warn("bilinmeyen ışık: " + a), LIGHTS.day)) : a;
    const B = b ? (typeof b === "string" ? (LIGHTS[b] || LIGHTS.day) : b) : null;
    const L = B ? mixLight(A, B, t) : A; this.L = L;
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI;
    this.rim.color.set(L.rim || "#ffffff"); this.rim.intensity = L.rimI ?? 0.35;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI; this.amb.intensity = L.amb;
    this.skyMat.uniforms.uTop.value.set(L.top); this.skyMat.uniforms.uBot.value.set(L.bot);
    this.scene.fog.color.set(L.fog); this.scene.fog.near = L.fogNear; this.scene.fog.far = L.fogFar;
    this.cardTint = L.card;
    this._base = { uSat: L.sat, uWarm: L.warm, uCon: L.con, uVig: L.vig, uInk: 2.4 * this.scale * (this.H / 1920), uGrain: 0.025, uChroma: 0, bloom: L.bloom ?? 0.15 };
  }

  // ---------- kare ----------
  render(f, S) {
    const cam = this.camera, c = S.cam;
    if (!c) { this.warn("frame() 'cam' döndürmedi"); return this.out; }
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); if (c.roll) cam.rotateZ(c.roll); cam.fov = c.fov || 40; cam.updateProjectionMatrix();
    if (S.light) { if (Array.isArray(S.light)) this.setLight(S.light[0], S.light[1], S.light[2]); else this.setLight(S.light); }
    // güneş + gölge kamerası aksiyona ortalı
    const L = this.L, az = (L.az * Math.PI) / 180, el = (L.el * Math.PI) / 180;
    const tgt = new THREE.Vector3(...(S.focusPt || c.look));
    this.sun.target.position.copy(tgt);
    this.sun.position.set(tgt.x + Math.cos(el) * Math.sin(az) * 60, tgt.y + Math.sin(el) * 60, tgt.z + Math.cos(el) * Math.cos(az) * 60);
    // rim: güneşin karşısından, kameraya göre hafif yandan
    this.rim.target.position.copy(tgt);
    this.rim.position.set(tgt.x - Math.cos(el) * Math.sin(az) * 40 + (cam.position.x - tgt.x) * 0.25, tgt.y + 18, tgt.z - Math.cos(el) * Math.cos(az) * 40 + (cam.position.z - tgt.z) * 0.25);
    // gölge kamerası: aksiyonun yayılımına göre daralt → keskin gölge
    if (this.autoShadow) {
      let rad = S.shadowRadius || 0;
      if (!rad) { rad = 7; for (const s of S.actors || []) rad = Math.max(rad, Math.hypot((s.pos?.[0] ?? 0) - tgt.x, (s.pos?.[2] ?? 0) - tgt.z) + 3); rad = Math.min(rad, 40); }
      const sc = this.sun.shadow.camera;
      if (sc.right !== rad) { sc.left = -rad; sc.right = rad; sc.top = rad; sc.bottom = -rad; sc.far = 160; sc.updateProjectionMatrix(); }
    }
    this.sky.position.copy(cam.position);
    // aktörler
    for (const a of this.actors.values()) a.mesh.visible = a.blob.visible = false;
    for (const s of S.actors || []) { const a = this.actors.get(s.id); if (a) this._placeActor(a, s, cam); else this.warn("tanımsız aktör: " + s.id); }
    this.fxPool.forEach((m) => (m.visible = false));
    (S.fx || []).forEach((s, i) => this._fx(i, s, cam));
    this.scene.traverse((o) => { if (o.userData.bill) o.lookAt(cam.position.x, o.position.y, cam.position.z); });
    if (S.update) S.update();
    // 1) renk
    const gl = this.gl;
    gl.setRenderTarget(this.rtColor); gl.setClearColor(0x000000, 1); gl.clear(); gl.render(this.scene, cam);
    // 2) normal + derinlik
    const saved = [];
    this.scene.traverse((o) => {
      if (!o.isMesh && !o.isSprite) return;
      if (o.userData.noink || !o.visible) { if (o.visible) { saved.push([o, o.material, true]); o.visible = false; } return; }
      let m = this.ndMat;
      if (o.userData.card) { if (!o.userData.nd) { o.userData.nd = this.ndMat.clone(); o.userData.nd.uniforms.uCard.value = 1; } m = o.userData.nd; m.uniforms.map.value = o.material.map; }
      saved.push([o, o.material, false]); o.material = m;
    });
    const fog = this.scene.fog; this.scene.fog = null; const shadows = gl.shadowMap.enabled; gl.shadowMap.enabled = false;
    gl.setRenderTarget(this.rtND); gl.setClearColor(new THREE.Color(0.5, 0.5, 1.0), 1); gl.setClearAlpha(1); gl.clear(); gl.render(this.scene, cam);
    for (const [o, m, hid] of saved) { if (hid) o.visible = true; else o.material = m; }
    this.scene.fog = fog; gl.shadowMap.enabled = shadows;
    // 3) mürekkep + renk — her kare temel değerlere dönülür, S.grade sadece bu kareyi etkiler
    const u = this.compMat.uniforms, B = this._base;
    u.uSat.value = B.uSat; u.uCon.value = B.uCon; u.uWarm.value = B.uWarm; u.uVig.value = B.uVig;
    u.uInk.value = B.uInk; u.uGrain.value = B.uGrain; u.uChroma.value = B.uChroma;
    u.uFlash.value = S.flash || 0; u.uFlashCol.value.set(S.flashCol || "#ffffff"); u.uTime.value = f * 0.37; u.uFade.value = S.fade ?? 1;
    let bloom = B.bloom;
    if (S.grade) for (const k in S.grade) { if (k === "bloom") bloom = S.grade[k]; else if (u[k]) u[k].value = S.grade[k]; else this.warn("bilinmeyen grade anahtarı: " + k); }
    this.fsQuad.material = this.compMat; gl.setRenderTarget(this.rtComp); gl.render(this.fsScene, this.fsCam);
    // 3b) bloom (parlak geçir + iki yönlü bulanıklaştır)
    if (bloom > 0.002) {
      this.brightMat.uniforms.uThr.value = S.bloomThr ?? 0.72;
      this.fsQuad.material = this.brightMat; gl.setRenderTarget(this.rtB1); gl.render(this.fsScene, this.fsCam);
      this.fsQuad.material = this.blurMat;
      this.blurMat.uniforms.tImg.value = this.rtB1.texture; this.blurMat.uniforms.uDir.value.set(1, 0);
      gl.setRenderTarget(this.rtB2); gl.render(this.fsScene, this.fsCam);
      this.blurMat.uniforms.tImg.value = this.rtB2.texture; this.blurMat.uniforms.uDir.value.set(0, 1);
      gl.setRenderTarget(this.rtB1); gl.render(this.fsScene, this.fsCam);
    }
    // 4) alan derinliği + bloom karışımı
    const dof = S.dof || {}, du = this.dofMat.uniforms;
    let focus = dof.focus ?? 6; if (Array.isArray(focus)) focus = cam.position.distanceTo(new THREE.Vector3(...focus));
    du.uFocus.value = focus; du.uAmt.value = (dof.amount ?? 0) * this.scale * (this.H / 1920); du.uRange.value = dof.range ?? Math.max(1.5, focus * 0.35);
    du.uBloom.value = bloom > 0.002 ? bloom : 0;
    this.fsQuad.material = this.dofMat; gl.setRenderTarget(null); gl.render(this.fsScene, this.fsCam);
    // 5) 2D katman
    const g = this.og; g.drawImage(gl.domElement, 0, 0);
    if (S.overlay) S.overlay(g, this.rw, this.rh, this.scale);
    if (this.captions && S.caption !== false) {
      const style = { ...this.capStyle, ...(S.capStyle || {}) };
      CAP.drawCaption(g, f / this.fps, this.words, { W: this.rw, H: this.rh, scale: this.scale, style, __cache: this._capCache, __cacheKey: this._capKey, __cacheSet: (c2, k) => { this._capCache = c2; this._capKey = k; } });
    }
    if (S.transition) this.transition(g, S.transition);
    return this.out;
  }

  /** 2D geçiş efektleri: {kind, t, col} — t 0 (açık) → 1 (kapalı) */
  transition(g, o) {
    const { kind = "fade", t = 0, col = "#0e0b12" } = o; const W = this.rw, H = this.rh;
    if (t <= 0.001) return;
    g.save(); g.fillStyle = col;
    if (kind === "fade") { g.globalAlpha = clamp(t); g.fillRect(0, 0, W, H); }
    else if (kind === "wipeUp") g.fillRect(0, H - H * clamp(t), W, H * clamp(t) + 2);
    else if (kind === "wipeDown") g.fillRect(0, 0, W, H * clamp(t) + 2);
    else if (kind === "wipeL") g.fillRect(0, 0, W * clamp(t) + 2, H);
    else if (kind === "wipeR") g.fillRect(W - W * clamp(t), 0, W * clamp(t) + 2, H);
    else if (kind === "circle") { const r = Math.hypot(W, H) * 0.5 * (1 - clamp(t)); g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2, true); g.fill("evenodd"); }
    else if (kind === "blinds") { const n = 9, bh = H / n; for (let i = 0; i < n; i++) g.fillRect(0, i * bh, W, bh * clamp(t)); }
    else if (kind === "ink") { const r = Math.hypot(W, H) * 0.62 * clamp(t); g.beginPath(); for (let i = 0; i <= 42; i++) { const a = (i / 42) * Math.PI * 2, rr = r * (1 + 0.12 * Math.sin(a * 7) + 0.07 * Math.sin(a * 13 + 1.3)); const x = W / 2 + Math.cos(a) * rr, y = H / 2 + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fill(); }
    else { g.globalAlpha = clamp(t); g.fillRect(0, 0, W, H); }
    g.restore();
  }

  /** 3D noktaya yapışan konuşma balonu (2D katmanda çizilir, hep okunur kalır) */
  bubble(g, worldPos, text, o = {}) {
    const [sx, sy, vis] = this.project(worldPos); if (!vis) return;
    const k = this.scale * (this.rw / 1080), size = (o.size || 42) * k, pad = (o.pad || 22) * k;
    const grow = clamp(o.t ?? 1); if (grow <= 0.01) return;
    g.save(); g.font = `800 ${size}px CizgiFont, Nunito, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    const words = String(text).split(/\s+/), maxW = (o.maxW || 420) * k, lines = [[]];
    for (const w of words) { const cand = [...lines[lines.length - 1], w].join(" "); if (lines[lines.length - 1].length && g.measureText(cand).width > maxW) lines.push([w]); else lines[lines.length - 1].push(w); }
    const ls = lines.map((l) => l.join(" ")), lh = size * 1.2;
    let tw = 0; for (const s of ls) tw = Math.max(tw, g.measureText(s).width);
    const bw = tw + pad * 2, bh = ls.length * lh + pad * 1.2;
    const bx = sx, by = sy - bh / 2 - 26 * k;
    g.translate(bx, by); g.scale(grow, grow); g.translate(-bx, -by);
    g.fillStyle = o.bg || "#ffffff"; g.strokeStyle = o.ink || "#1d1622"; g.lineWidth = 6 * k; g.lineJoin = "round";
    const r = 22 * k;
    g.beginPath();
    g.moveTo(bx - bw / 2 + r, by - bh / 2); g.lineTo(bx + bw / 2 - r, by - bh / 2); g.quadraticCurveTo(bx + bw / 2, by - bh / 2, bx + bw / 2, by - bh / 2 + r);
    g.lineTo(bx + bw / 2, by + bh / 2 - r); g.quadraticCurveTo(bx + bw / 2, by + bh / 2, bx + bw / 2 - r, by + bh / 2);
    g.lineTo(bx + 24 * k, by + bh / 2); g.lineTo(bx + 4 * k, by + bh / 2 + 30 * k); g.lineTo(bx - 6 * k, by + bh / 2);
    g.lineTo(bx - bw / 2 + r, by + bh / 2); g.quadraticCurveTo(bx - bw / 2, by + bh / 2, bx - bw / 2, by + bh / 2 - r);
    g.lineTo(bx - bw / 2, by - bh / 2 + r); g.quadraticCurveTo(bx - bw / 2, by - bh / 2, bx - bw / 2 + r, by - bh / 2);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = o.fg || "#1d1622";
    ls.forEach((s, i) => g.fillText(s, bx, by - bh / 2 + pad * 0.6 + lh * (i + 0.5)));
    g.restore();
  }
}
