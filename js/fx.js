// Particles, weather and part debris.
import { T, gfx, noiseTex } from './gfx.js';
const { attribute, uv, vec3, vec4, float, smoothstep, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, time, uniform, mod, varying, texture, mix, sin } = T.TSL;

export class Particles {
  constructor(scene, n = gfx.quality === 'high' ? 420 : 200) {
    this.n = n; this.k = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); const g = this.g = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); this.B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('pA', this.A); g.setAttribute('pB', this.B); g.instanceCount = n;
    const a = attribute('pA', 'vec4'), b = varying(attribute('pB', 'vec4')); const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(a.xyz, 1)).add(vec4(positionGeometry.xy.mul(a.w), 0, 0)));
    const d = uv().sub(0.5).length().mul(2); m.colorNode = b.xyz; const puff = varying(attribute('pA', 'vec4').w); m.opacityNode = smoothstep(0.1, 1, d.add(texture(noiseTex, uv().mul(0.3).add(puff.mul(0.13))).g.sub(0.5).mul(smoothstep(0.15, 0.4, puff)).mul(1.5))).oneMinus().mul(b.w); this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.c = new T.Color();
  }
  emit(x, y, z, o) { const p = this.p[this.k = (this.k + 1) % this.n]; p.x = x; p.y = y; p.z = z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.s = o.s || 0.3; p.gr = o.grow ?? 1; p.life = p.max = o.life || 0.8; p.g = o.g || 0; p.dr = o.drag ?? 1.5; p.a = o.a ?? 0.5; this.c.set(o.c ?? 0xffffff); const h = o.hot || 1; p.r = this.c.r * h; p.gg = this.c.g * h; p.b = this.c.b * h; }
  burst(n, x, y, z, sp, f) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, v = sp * (0.3 + Math.random() * 0.7), q = Math.sqrt(1 - b * b); this.emit(x, y, z, { vx: Math.cos(a) * q * v, vy: Math.sin(a) * q * v + (f.up || 0), vz: b * v * 0.7, ...f, c: Array.isArray(f.c) ? f.c[i % f.c.length] : f.c }); } }
  update(dt) {
    const A = this.A.array, B = this.B.array; let c = 0; for (const p of this.p) { if (p.life <= 0) continue; p.life -= dt; const d = Math.exp(-p.dr * dt), j = c++ * 4; p.vx *= d; p.vy = p.vy * d - p.g * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const t = 1 - Math.max(0, p.life) / p.max; A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = p.s * (1 + p.gr * t * 2); B[j] = p.r; B[j + 1] = p.gg; B[j + 2] = p.b; B[j + 3] = p.a * (1 - t) * Math.min(1, t * 12 + 0.25); }
    this.g.instanceCount = c; this.m.visible = c > 0; if (c) for (const q of [this.A, this.B]) { q.clearUpdateRanges(); q.addUpdateRange(0, c * 4); q.needsUpdate = true; }
  }
  clear() { for (const p of this.p) p.life = 0; }
}

/** Rain or snow, computed entirely in the vertex stage inside a box that follows the camera. */
export class Weather {
  constructor(scene) { this.scene = scene; this.m = null; }
  set(kind) {
    if (this.kind === kind + gfx.quality) return; this.kind = kind + gfx.quality; if (kind === 'petal' || kind === 'sand') return this.motes(kind === 'sand');
    if (this.m) { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); this.m = null; } if (!kind) return; const n = { high: 1300, medium: 750, low: 350 }[gfx.quality], g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1), s = new Float32Array(n * 4).map(Math.random); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('sd', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const sd = attribute('sd', 'vec4'), box = vec3(44, 22, 26), rain = kind === 'rain', c = this.c = uniform(new T.Vector3()); const vel = rain ? vec3(-5, -26, 0) : vec3(-2.2, -2.6, 0.3); let p = sd.xyz.mul(box).add(vel.mul(time).mul(sd.w.mul(0.4).add(0.8))); if (!rain) p = p.add(vec3(time.mul(1.3).add(sd.w.mul(40)).sin().mul(0.6), 0, 0)); p = mod(p.sub(c), box).add(c).sub(box.mul(0.5)); const v = cameraViewMatrix.mul(vec4(p, 1)); const sz = rain ? vec3(0.02, 0.75, 0) : vec3(0.075, 0.075, 0); const off = positionGeometry.xy.mul(sz.xy); const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); m.vertexNode = cameraProjectionMatrix.mul(v.add(vec4(rain ? off.x.add(off.y.mul(0.19)) : off.x, off.y, 0, 0))); m.colorNode = rain ? vec3(0.8, 0.9, 0.95) : vec3(1, 1, 1); m.opacityNode = rain ? float(0.28) : smoothstep(0.2, 1, uv().sub(0.5).length().mul(2)).oneMinus().mul(0.9); this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 6; this.scene.add(this.m);
  }
  /** Petals on the meadow wind, or sand smoking over the dunes. */
  motes(sand) {
    if (this.m) { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); } const n = sand ? 90 : 70, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('sd', new T.InstancedBufferAttribute(new Float32Array(n * 4).map(Math.random), 4)); g.instanceCount = n; const sd = attribute('sd', 'vec4'), box = vec3(40, 13, 26), c = this.c = uniform(new T.Vector3()); let p = sd.xyz.mul(box).add((sand ? vec3(-9, -0.5, 1) : vec3(-1.6, -0.55, 0.5)).mul(time).mul(sd.w.mul(0.5).add(0.7))); if (!sand) p = p.add(vec3(sin(time.mul(1.1).add(sd.w.mul(50))).mul(0.7), sin(time.mul(1.7).add(sd.x.mul(40))).mul(0.3), 0)); p = mod(p.sub(c), box).add(c).sub(box.mul(0.5)); const spin = time.mul(sd.w.mul(3).add(1.5)).add(sd.x.mul(30)), off = positionGeometry.xy.mul(sand ? vec3(0.9, 0.016, 0).xy : vec3(0.09, 0.055, 0).xy), o2 = sand ? off : vec3(off.x.mul(spin.cos()).sub(off.y.mul(spin.sin())), off.x.mul(spin.sin()).add(off.y.mul(spin.cos())).mul(sin(spin.mul(1.7)).mul(0.6).add(0.7)), 0).xy;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p, 1)).add(vec4(o2, 0, 0))); m.colorNode = sand ? vec3(1, 0.82, 0.55) : mix(vec3(1.0, 0.72, 0.8), vec3(1.0, 0.93, 0.75), varying(sd.w)); m.opacityNode = smoothstep(0.55, 1, uv().sub(0.5).length().mul(2)).oneMinus().mul(sand ? 0.3 : 0.85); this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 6; this.scene.add(this.m);
  }
  update(cam) { if (this.m) this.c.value.set(cam.position.x, cam.position.y, cam.position.z - 10); }
}

/** Air rushing past at speed. One draw of thin lines near the lens; switched off entirely below the speed where it shows. */
export class Rush {
  constructor(scene, n = 26) {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('sd', new T.InstancedBufferAttribute(new Float32Array(n * 4).map(Math.random), 4)); g.instanceCount = n;
    const sd = attribute('sd', 'vec4'), o = this.o = uniform(new T.Vector3()), k = this.k = uniform(0), run = this.run = uniform(0), box = vec3(26, 9, 9), p = mod(vec3(sd.x.mul(26).sub(run.mul(sd.w.mul(0.5).add(0.75))), sd.y.mul(9), sd.z.mul(9)), box).sub(box.mul(0.5)).add(o), m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }); m.fog = false;
    const at = cameraViewMatrix.mul(vec4(p.x.add(positionGeometry.x.mul(k.mul(2.6).add(0.6))), p.y, p.z, 1)); m.vertexNode = cameraProjectionMatrix.mul(vec4(at.x, at.y.add(positionGeometry.y.mul(at.z.negate().mul(0.0042))), at.zw)); m.colorNode = vec3(1, 0.98, 0.92); m.opacityNode = smoothstep(0, 0.5, uv().x).mul(smoothstep(1, 0.75, uv().x)).mul(k).mul(varying(sd.w).mul(0.5).add(0.4)).mul(0.8); const M = this.m = new T.Mesh(g, m); M.frustumCulled = false; M.renderOrder = 41; M.visible = false; scene.add(M);
  }
  update(dt, x, y, v, boost) { const k = this.k.value += (Math.max(0, Math.min(1, (v - 17) / 9 + boost * 0.5)) - this.k.value) * Math.min(1, dt * 4); this.run.value = (this.run.value + v * dt * 0.9) % 2600; this.m.visible = k > 0.03; this.o.value.set(x + 2, y + 1.6, 0.4); }
}

/** Torn-off parts tumbling down the hill. */
export class Debris {
  constructor(scene) { this.scene = scene; this.l = []; }
  add(ev, view) { const d = ev.p.d, m = view.part(ev.p.id), g = new T.Group(); const wheel = d.cat === 'wheel'; m.position.set(wheel ? 0 : -d.w * 0.25, wheel ? 0 : -d.h * 0.25, 0); g.add(m); g.position.set(ev.x, ev.y, 0); g.rotation.z = ev.a; this.scene.add(g); this.l.push({ g, vx: ev.vx * 0.9 + (Math.random() - 0.5) * 4, vy: ev.vy * 0.4 + 3 + Math.random() * 4, vz: (Math.random() - 0.35) * 5, w: (Math.random() - 0.5) * 14, wx: (Math.random() - 0.5) * 6, r: wheel ? d.r : 0.22, t: 9, wheel }); if (this.l.length > 14) this.kill(0); }
  kill(i) { const o = this.l[i]; o.g.traverse(m => m.geometry?.dispose()); o.g.removeFromParent(); this.l.splice(i, 1); }
  update(dt, track, G) { for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i], p = o.g.position; o.t -= dt; o.vy -= G * dt; p.x += o.vx * dt; p.y += o.vy * dt; p.z = Math.max(-4.5, Math.min(5, p.z + o.vz * dt)); const h = track.h(p.x) + o.r; if (p.y < h) { p.y = h; const s = track.slope(p.x), l = 1 / Math.hypot(1, s), nx = -s * l, ny = l, vn = o.vx * nx + o.vy * ny; if (vn < 0) { o.vx -= nx * vn * 1.45; o.vy -= ny * vn * 1.45; } const k = Math.exp(-(o.wheel ? 0.25 : 2.6) * dt); o.vx *= k; o.vz *= 0.94; o.wx *= 0.9; o.w = o.wheel ? -o.vx / o.r : o.w * 0.93; } o.g.rotation.z += o.w * dt; o.g.rotation.x += o.wx * dt; if (o.t < 0) this.kill(i); } }
  clear() { while (this.l.length) this.kill(0); }
}
