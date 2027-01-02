// Renderer set-up, shared materials, generated textures and geometry helpers.
import * as T from '../vendor/three.js';
export { T };
const { texture, positionWorld, vec2, vec3, vec4, float, mix, smoothstep, uniform, screenUV, screenCoordinate, fract, sin } = T.TSL;

export const gfx = { renderer: null, webgpu: false, quality: 'high', scale: 1, direct: false, finish: false, camera: new T.PerspectiveCamera(42, 1, 0.3, 1400) };

// ---- The film look --------------------------------------------------------------------
export const GRADE = { exp: uniform(0.98), sat: uniform(1.08), hot: uniform(new T.Color(1.03, 1.0, 0.95)), cool: uniform(new T.Color(0.96, 1.0, 1.05)), vig: uniform(0.3) };
for (const k in GRADE) GRADE[k].setGroup(T.TSL.renderGroup);
/** Linear light in, display colour out: exposure, filmic curve, split toning, saturation, vignette, sRGB and a little dither. */
export function finish(c) {
  let x = c.mul(GRADE.exp); x = x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)).clamp(0, 1); const l = x.dot(vec3(0.25, 0.65, 0.1));
  x = mix(vec3(l, l, l), x, GRADE.sat).mul(mix(GRADE.cool, GRADE.hot, l)); const q = screenUV.sub(0.5); x = x.mul(smoothstep(0.12, 0.62, q.dot(q)).mul(GRADE.vig).oneMinus()).max(0);
  return x.pow(1 / 2.2).add(fract(sin(screenCoordinate.x.mul(12.9898).add(screenCoordinate.y.mul(78.233))).mul(43758.5)).sub(0.5).div(255));
}
/** finish() for one colour, in script: what the picture is wiped to before it is drawn. On phones the smoothed edge of an object is half object,
    half wipe colour, so wiping to black drew a black outline around everything on the skyline. Wiped to the haze behind it, the same edge is soft. */
export function wipe(c, e) { const x = [c.r, c.g, c.b].map(v => { v *= GRADE.exp.value; return Math.min(1, Math.max(0, v * (v * 2.51 + 0.03) / (v * (v * 2.43 + 0.59) + 0.14))) ** (1 / 2.2); }); gfx.renderer.setClearColor((wipe.c ||= new T.Color()).setRGB(x[0], x[1], x[2], T.LinearSRGBColorSpace), 1); }
/** Undo finish() for a picture that was rendered with it, such as a reflection. */
export function unfinish(c) { const y = c.max(0).pow(2.2).clamp(0, 0.97), A = y.mul(-2.43).add(2.51), B = y.mul(-0.59).add(0.03); return B.mul(B).add(A.mul(y).mul(0.56)).sqrt().sub(B).div(A.mul(2)).div(GRADE.exp); }
/* Phones: every material finishes its own pixels, so the frame goes straight to the screen with hardware anti-aliasing.
   That avoids a half-float target plus a full-screen copy, the most expensive thing a tile-based GPU can be asked to do. */
{ const base = T.NodeMaterial.prototype.setupOutput; T.NodeMaterial.prototype.setupOutput = function (b, o) { o = base.call(this, b, o); return gfx.finish && !this.isShadowPassMaterial && !this.raw ? vec4(finish(o.rgb), o.a) : o; }; }

export async function initRenderer(canvas, forceGL) {
  const make = async gl => { const r = new T.WebGPURenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', forceWebGL: gl }); r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; await r.init(); return r; };
  // three.js falls back to WebGL 2 by itself when WebGPU is missing. It does not when WebGPU exists but fails or hangs, so handle that here.
  let r; try { r = await Promise.race([make(!!forceGL), new Promise((_, no) => setTimeout(no, 9000, new Error('WebGPU did not answer')))]); }
  catch (e) { if (forceGL) throw e; console.warn('WebGPU failed, using WebGL 2:', e.message); const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; r = await make(true); }
  gfx.renderer = r; gfx.webgpu = !!r.backend.isWebGPUBackend;
  if (gfx.webgpu) r.backend.device.lost.then(i => { if (i.reason !== 'destroyed') restartInGL(); });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  return r;
}

/** Reload once on WebGL 2. window.name survives a reload even where storage is blocked. */
export const wantsGL = () => window.name === 'cp-webgl';
export function restartInGL() { if (wantsGL()) return false; window.name = 'cp-webgl'; location.reload(); return true; }

export function resize(w, h) {
  const cap = gfx.quality === 'high' ? 2 : gfx.quality === 'medium' ? 1.5 : 1;
  gfx.renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio || 1, cap) * gfx.scale, devicePixelRatio || 1)); gfx.renderer.setSize(w, h, false);
  gfx.camera.aspect = w / h; gfx.camera.updateProjectionMatrix();
}

/** Tileable RGBA noise: r = broad, g = mid, b = fine, a = speckle. */
export const noiseTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = (cells, oct) => { const out = new Float32Array(N * N); let amp = 1, tot = 0; for (let o = 0; o < oct; o++) { const c = cells << o, g = new Float32Array(c * c).map(rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * c, fy = y / N * c, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[(a % c) + (b % c) * c]; out[y * N + x] += amp * (q(i, j) * (1 - u) * (1 - v) + q(i + 1, j) * u * (1 - v) + q(i, j + 1) * (1 - u) * v + q(i + 1, j + 1) * u * v); } tot += amp; amp *= 0.5; } return out.map(v => v / tot); };
  const a = layer(4, 4), b = layer(16, 3), c = layer(64, 2);
  for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = rnd() * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
export const noiseAt = (s, uv = positionWorld.xz) => texture(noiseTex, uv.mul(s));

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.redraw = f => { g.clearRect(0, 0, w, h); f(g, w, h); t.needsUpdate = true; }; return t; }

// ---- Truck-art decals, one 1024 atlas ------------------------------------------------
const petal = (g, x, y, r, n, c1, c2) => { for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(i / n * 6.283); g.fillStyle = c1; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.27, r * 0.42, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = c2; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill(); };
export const DECAL = { strip: [0, 0, 1024, 128], horn: [0, 136, 1024, 240], medal: [0, 400, 300, 300], eye: [310, 400, 400, 300], lamp: [720, 400, 300, 300], stripes: [0, 720, 1024, 100] };
export const decalTex = canvasTex(1024, 1024, g => {
  // strip: flower border
  g.fillStyle = '#ffc21a'; g.fillRect(0, 8, 1024, 112); g.fillStyle = '#0b6f7c'; g.fillRect(0, 22, 1024, 84);
  for (let i = 0; i < 8; i++) { petal(g, 64 + i * 128, 64, 40, 8, i % 2 ? '#ff5fa2' : '#fff3d6', '#ffc21a'); g.fillStyle = '#7bd05a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(i * 128, 64 + s * 18, 18, 8, s * 0.6, 0, 7); g.fill(); } }
  // horn ok please
  g.fillStyle = '#ffc21a'; g.fillRect(0, 136, 1024, 240); g.fillStyle = '#11235a'; g.fillRect(14, 150, 996, 212); g.strokeStyle = '#ff5fa2'; g.lineWidth = 6; g.strokeRect(30, 166, 964, 180);
  g.font = '800 118px Shrikhand, "Baloo 2", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#d6232a'; g.strokeText('Horn OK Please', 512, 262); g.fillStyle = '#ffe9a8'; g.fillText('Horn OK Please', 512, 262);
  // medallion: lotus in a sun
  g.save(); g.translate(150, 550); for (let i = 0; i < 24; i++) { g.rotate(6.283 / 24); g.fillStyle = i % 2 ? '#ffc21a' : '#ff7a1a'; g.beginPath(); g.moveTo(-14, -100); g.lineTo(0, -142); g.lineTo(14, -100); g.fill(); } g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(0, 0, 108, 0, 7); g.fill(); g.fillStyle = '#0b6f7c'; g.beginPath(); g.arc(0, 0, 94, 0, 7); g.fill();
  for (const [a, c] of [[-1.05, '#ff9cc6'], [1.05, '#ff9cc6'], [-0.55, '#ff74ad'], [0.55, '#ff74ad'], [0, '#ff4c93']]) { g.save(); g.translate(0, 46); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-38, -58, 0, -108); g.quadraticCurveTo(38, -58, 0, 0); g.fill(); g.restore(); } g.restore();
  // eye
  g.save(); g.translate(510, 550); g.fillStyle = '#11235a'; g.beginPath(); g.moveTo(-180, 20); g.quadraticCurveTo(0, -150, 180, 0); g.quadraticCurveTo(0, 130, -180, 20); g.fill(); g.fillStyle = '#fff8e8'; g.beginPath(); g.moveTo(-150, 16); g.quadraticCurveTo(0, -110, 145, 2); g.quadraticCurveTo(0, 94, -150, 16); g.fill(); g.fillStyle = '#8a3b12'; g.beginPath(); g.arc(4, -4, 52, 0, 7); g.fill(); g.fillStyle = '#120a08'; g.beginPath(); g.arc(4, -4, 28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(20, -20, 11, 0, 7); g.fill(); g.restore();
  petal(g, 870, 550, 130, 12, '#ffb20d', '#c8202a'); petal(g, 870, 550, 74, 9, '#ffdc62', '#7a1016');
  const cs = ['#d6232a', '#ffc21a', '#0b8f6a', '#fff3d6', '#1c4fb8', '#ff5fa2']; for (let i = 0; i < 40; i++) { g.fillStyle = cs[i % 6]; g.beginPath(); g.moveTo(i * 32 - 30, 820); g.lineTo(i * 32 + 2, 820); g.lineTo(i * 32 + 34, 720); g.lineTo(i * 32 + 2, 720); g.fill(); }
});
document.fonts?.load?.('80px Shrikhand').then(() => {}).catch(() => {});

export function decal(name, w, h, rep = 1) {
  const g = new T.PlaneGeometry(w, h), [x, y, W, H] = DECAL[name], uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, (x + uv.getX(i) * W * rep) / 1024, 1 - (y + (1 - uv.getY(i)) * H) / 1024); return g;
}

// ---- Geometry collection, merged by material bucket -----------------------------------
const _c = new T.Color();
export function tint(g, col, fn) {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(col ?? 0xffffff);
  for (let i = 0; i < n; i++) { let r = _c.r, G = _c.g, b = _c.b; if (fn) { const k = fn(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), i); if (k.isColor) { r = k.r; G = k.g; b = k.b; } else { r *= k; G *= k; b *= k; } } a[i * 3] = r; a[i * 3 + 1] = G; a[i * 3 + 2] = b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g;
}
export const merge = list => { const g = T.mergeGeometries(list, false); g.computeBoundingSphere(); return g; };

export class Kit {
  constructor() { this.b = {}; }
  add(mat, g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)); g = tint(g, col); g.applyMatrix4(m); (this.b[mat] ||= []).push(g); return this; }
  box(mat, col, x0, x1, y0, y1, z0, z1, r = 0.03) { const w = x1 - x0, h = y1 - y0, d = z1 - z0; return this.add(mat, r ? new T.RoundedBoxGeometry(w, h, d, gfx.quality === 'high' ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d), col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  tube(mat, col, a, b, r, seg = 7) { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), g = new T.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize())); return this.add(mat, g, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
  cylZ(mat, col, x, y, z, r, len, seg = 18, r2 = r) { return this.add(mat, new T.CylinderGeometry(r2, r, len, seg), col, x, y, z, Math.PI / 2); }
  cylX(mat, col, x, y, z, r, len, seg = 16, r2 = r) { return this.add(mat, new T.CylinderGeometry(r2, r, len, seg), col, x, y, z, 0, 0, -Math.PI / 2); }
  sides(name, x, y, w, h, z = 0.632, rep = 1, mat = 'decal') { this.add(mat, decal(name, w, h, rep), 0xffffff, x, y, z); return this.add(mat, decal(name, w, h, rep), 0xffffff, x, y, -z, 0, Math.PI); }
}

// ---- Shared materials -----------------------------------------------------------------
const std = o => new T.MeshStandardNodeMaterial(o);
export const MAT = {
  matte: std({ vertexColors: true, roughness: 0.78, metalness: 0 }),
  gloss: std({ vertexColors: true, roughness: 0.32, metalness: 0.05 }),
  metal: std({ vertexColors: true, roughness: 0.34, metalness: 0.85 }),
  glass: std({ color: 0xbfe6f2, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.34, side: T.DoubleSide, depthWrite: false }),
  glow: new T.MeshBasicNodeMaterial({ vertexColors: true, toneMapped: true }),
  decal: std({ map: decalTex, transparent: true, alphaTest: 0.35, roughness: 0.45, side: T.DoubleSide }),
  flat: std({ vertexColors: true, roughness: 0.92, flatShading: true }),
  art: std({ map: decalTex, transparent: true, alphaTest: 0.35, roughness: 0.45, side: T.DoubleSide }),
};
MAT.glow.color.setScalar(2.2);
export const paintMat = col => std({ color: col, roughness: 0.26, metalness: 0.12 });

export function mountKit(kit, paint, parent = new T.Group(), shadow = true, mats = MAT) {
  for (const k in kit.b) { const m = new T.Mesh(merge(kit.b[k]), k === 'paint' ? paint : mats[k] || MAT[k]); m.castShadow = shadow && k !== 'glass' && k !== 'glow' && k !== 'decal' && k !== 'art'; m.receiveShadow = shadow && k !== 'glow'; parent.add(m); }
  return parent;
}
export function dispose(o) { o.traverse(m => { m.geometry?.dispose?.(); if (m.userData.ownMat) { m.material.map?.dispose?.(); m.material.dispose(); } }); o.removeFromParent(); }

/** Run `draw` into an off-screen target and return it as a 2-D canvas. Avoids drawImage(webgpuCanvas), which some browsers return blank. */
export async function snapshot(w, h, draw, graded) {
  w = Math.ceil(w / 32) * 32; const r = gfx.renderer, rt = new T.RenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); r.setRenderTarget(rt); draw(); r.setRenderTarget(null); const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, w, h); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, f = T.DataUtils.fromHalfFloat, half = px instanceof Uint16Array;
  const tone = v => { if (graded) return 255 * Math.min(1, Math.max(0, v)); v = Math.max(0, v) * 0.72; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return 255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
  for (let y = 0; y < h; y++) { const s = (gfx.webgpu ? y : h - 1 - y) * w * 4; for (let x = 0; x < w; x++) { const i = s + x * 4, o = (y * w + x) * 4, a = half ? f(px[i + 3]) : px[i + 3]; for (let k = 0; k < 3; k++) d[o + k] = tone((half ? f(px[i + k]) : px[i + k]) / (a > 0.01 && a < 1 ? a : 1)); d[o + 3] = a * 255; } }
  g.putImageData(im, 0, 0); return c;
}
