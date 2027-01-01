// Shared light, haze and procedural surface detail. Everything is computed in shaders from two small generated textures.
import { T, gfx, noiseTex } from './gfx.js';
const { uniform, texture, positionWorld, cameraPosition, cameraViewMatrix, normalWorld, vec2, vec3, vec4, float, mix, smoothstep, exp, fog, time } = T.TSL;

const col = () => uniform(new T.Color());
/** The state of the light. World.light() animates these, so the sun can set without recompiling a shader. */
export const U = { sunDir: uniform(new T.Vector3(0.5, 0.5, 0.5)), sun: col(), hor: col(), zen: col(), haze: col(), amb: col(), sky: col(), gnd: col(), den: uniform(0.004), baseY: uniform(0), glow: uniform(0.5), dusk: uniform(0), camR: uniform(new T.Vector3(1, 0, 0)), cloud: uniform(0.3) };
// one shared block, sent once per frame, instead of a copy for every object
for (const k in U) U[k].setGroup(T.TSL.renderGroup);
export const V3 = h => { const c = new T.Color(h); return vec3(c.r, c.g, c.b); };

/** Tileable dirt relief. rg = slope, b = height, a = stones. */
export const detailTex = (() => {
  const N = 256, h = new Float32Array(N * N), st = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const fb = (c, amp) => { const g = new Float32Array(c * c).map(rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * c, fy = y / N * c, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[(a % c) + (b % c) * c]; h[y * N + x] += amp * (q(i, j) * (1 - u) * (1 - v) + q(i + 1, j) * u * (1 - v) + q(i, j + 1) * (1 - u) * v + q(i + 1, j + 1) * u * v); } };
  fb(8, 0.3); fb(16, 0.22); fb(32, 0.16); fb(64, 0.12); fb(128, 0.08);
  const C = 14, px = [], S = N / C; for (let i = 0; i < C * C; i++) px.push([(i % C + 0.15 + rnd() * 0.7) * S, ((i / C | 0) + 0.15 + rnd() * 0.7) * S, rnd() < 0.42 ? S * (0.16 + rnd() * 0.32) : 0]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const ci = x / S | 0, cj = y / S | 0; let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = ci + a, jj = cj + b, p = px[((ii + C) % C) + ((jj + C) % C) * C]; if (!p[2]) continue; const ox = ii < 0 ? -N : ii >= C ? N : 0, oy = jj < 0 ? -N : jj >= C ? N : 0, q = 1 - Math.hypot(x - p[0] - ox, (y - p[1] - oy) * 1.25) / p[2]; if (q > m) m = q; } st[y * N + x] = Math.min(1, m * 3); h[y * N + x] += 0.34 * Math.sqrt(m); }
  const at = (x, y) => h[((y + N) % N) * N + (x + N) % N], b = v => Math.max(0, Math.min(255, v)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = b(127.5 + (at(x - 1, y) - at(x + 1, y)) * 620); d[i + 1] = b(127.5 + (at(x, y - 1) - at(x, y + 1)) * 620); d[i + 2] = b(at(x, y) * 235); d[i + 3] = st[y * N + x] * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const toView = n => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
/** Tilt a normal by a relief sample. `a` and `b` are the world axes that u and v run along. */
export const relief = (smp, k, n = normalWorld, a = vec3(1, 0, 0), b = vec3(0, 0, 1)) => toView(n.add(a.mul(smp.r.sub(0.5).mul(k))).add(b.mul(smp.g.sub(0.5).mul(k))).normalize());
/** Slow cloud shadows sliding across the land, 0.6 to 1. */
export const cloudShade = (p = positionWorld.xz) => smoothstep(0.42, 0.62, texture(noiseTex, p.mul(0.0045).add(vec2(time.mul(0.004), time.mul(0.0015)))).r).mul(U.cloud).oneMinus();

/** Haze that thickens in valleys and glows towards the sun. */
export function hazeNode(boost = 1) {
  const v = positionWorld.sub(cameraPosition), d = v.length(), dir = v.div(d), s = dir.dot(U.sunDir).clamp(0, 1); const low = smoothstep(-34, 14, positionWorld.y.sub(U.baseY)).oneMinus(); const k = d.mul(U.den).mul(low.mul(0.3).add(1)).mul(boost);
  return fog(mix(mix(U.haze, U.hor, smoothstep(0.35, 1, exp(k.negate()).oneMinus()).mul(0.55)), U.sun, s.pow(5).mul(U.glow)), exp(k.pow(1.35).negate()).oneMinus().clamp(0, 0.97));
}
/** Light shining through thin leaves when they stand between the camera and the sun. */
export const through = () => positionWorld.sub(cameraPosition).normalize().dot(U.sunDir).mul(0.5).add(0.5).clamp(0, 1).pow(3);

/** Flagstones with cracks and sunken joints. rg = slope, b = height (0 in the gaps), a = tone of each stone. */
export const paveTex = (() => {
  const N = 256, C = 6, S = N / C, d = new Uint8Array(N * N * 4), h = new Float32Array(N * N), id = new Float32Array(N * N); let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const p = []; for (let i = 0; i < C * C; i++) p.push([(i % C + 0.12 + rnd() * 0.76) * S, ((i / C | 0) + 0.12 + rnd() * 0.76) * S, rnd(), rnd() * 6.28]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const ci = x / S | 0, cj = y / S | 0; let a = 1e9, b = 1e9, q = null, dx = 0, dy = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const ii = ci + i, jj = cj + j, o = p[((ii + C * 2) % C) + ((jj + C * 2) % C) * C], X = o[0] + (ii < 0 ? -N : ii >= C ? N : 0) - x, Y = o[1] + (jj < 0 ? -N : jj >= C ? N : 0) - y, e = Math.hypot(X, Y); if (e < a) { b = a; a = e; q = o; dx = X; dy = Y; } else if (e < b) b = e; } const edge = Math.min(1, (b - a) / 9), crack = Math.abs(dx * Math.cos(q[3]) + dy * Math.sin(q[3]) + 3 * Math.sin((dx - dy) * 0.22) + 5) < 0.9 && q[2] > 0.45 ? 0.45 : 0; h[y * N + x] = Math.max(0, Math.sqrt(edge) - crack) * (0.8 + q[2] * 0.2) + rnd() * 0.05; id[y * N + x] = q[2]; }
  const at = (x, y) => h[((y + N) % N) * N + (x + N) % N], c = v => Math.max(0, Math.min(255, v)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = c(127.5 + (at(x - 1, y) - at(x + 1, y)) * 210); d[i + 1] = c(127.5 + (at(x, y - 1) - at(x, y + 1)) * 210); d[i + 2] = c(at(x, y) * 250); d[i + 3] = id[y * N + x] * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
/** Moving web of light on a river bed. */
export function caustics(p) { const w = o => texture(noiseTex, p.mul(o.s).add(vec2(time.mul(o.x), time.mul(o.y)))).g; const a = w({ s: 0.045, x: 0.011, y: 0.006 }).sub(w({ s: 0.052, x: -0.009, y: 0.008 })).abs(); return smoothstep(0.0, 0.085, a).oneMinus().pow(2.2); }
