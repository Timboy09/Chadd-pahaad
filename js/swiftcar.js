// A whole vehicle as one mesh. Wheels, struts, the driver's head and balloons are moved in the vertex stage by a small table of bones.
import { T, gfx, Kit, MAT, noiseTex, decalTex } from './gfx.js';
import { U } from './shade.js';
import { PARTS, CS, isWheel } from './parts.js';
import { coat } from './livery.js';
import { CarView, partKit, makeDriver, makeRider, RIDER, strut, swing, lean, flameGeo, flameMat, balloonGeo } from './carview.js';
const { attribute, uniform, uniformArray, positionGeometry, normalGeometry, modelWorldMatrix, cameraPosition, vec2, vec3, vec4, float, int, mix, smoothstep, texture, uv, varying, max } = T.TSL;

// shine, metal, paint, kind of dirt (0 body, 1 wheel)
const SURF = { paint: [1, 0, 1, 0], gloss: [0.75, 0, 0, 0], metal: [0.55, 0.8, 0, 0], matte: [0.12, 0, 0, 0], alloy: [0.85, 0.85, 0, 1], tyre: [0.1, 0, 0, 1], glow: [0, 0, 0, 0], flat: [0.1, 0, 0, 0] };
const WH = 12, HEAD = 1 + WH * 2, BAL = HEAD + 1, TOR = BAL + 2, NB = TOR + 1; // the last bone has no size: whatever hangs on it disappears
export const studio = { on: uniform(0) }; // garage light boxes in the paint

/** Collects pieces into one set of buffers. */
class Heap {
  constructor() { this.l = []; this.n = 0; }
  put(key, g, bone = 0, m = null, col = null) { if (m) { g = g.clone(); g.applyMatrix4(m); } this.l.push([key, g, bone, col]); this.n += g.attributes.position.count; return this; }
  geo(ao) {
    const P = new Float32Array(this.n * 3), N = new Float32Array(this.n * 3), K = new Float32Array(this.n * 3), S = new Float32Array(this.n * 4), B = new Float32Array(this.n * 2); let o = 0;
    for (const [key, g, bone] of this.l) { const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, s = SURF[key] || SURF.matte, hot = key === 'glow' ? 2.4 : 1, cnt = g.attributes.position.count; P.set(p, o * 3); N.set(n, o * 3); for (let i = 0; i < cnt; i++) { const q = (o + i) * 3; K[q] = c[i * 3] * hot; K[q + 1] = c[i * 3 + 1] * hot; K[q + 2] = c[i * 3 + 2] * hot; S.set(s, (o + i) * 4); B[(o + i) * 2] = bone; B[(o + i) * 2 + 1] = ao ? ao(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3 + 1], bone, key) : 1; } o += cnt; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(K, 3)); g.setAttribute('sf', new T.BufferAttribute(S, 4)); g.setAttribute('bn', new T.BufferAttribute(B, 2)); g.boundingSphere = new T.Sphere(new T.Vector3(2.75, 1, 0), 6); return g;
  }
}

export class SwiftCar {
  constructor(color, driverCol) {
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); this.wheels = []; this.flames = []; this.balloons = []; this.bob = this.bv = 0; this.bones = Array.from({ length: NB + 1 }, (_, i) => new T.Vector4(0, 0, i < NB ? 1 : 0, 0)); this.span = new Map();
    const col = uniform(new T.Color(color)); this.paint = { color: col.value }; this.dirt = uniform(0); this.mud = uniform(new T.Color(0x9a7a5c)); this.ba = uniformArray(this.bones, 'vec4');
    const bone = q => { const b = this.ba.element(int(attribute('bn', 'vec2').x.add(0.5))); return { p: vec3(q.x.mul(b.z).sub(q.y.mul(b.w)).add(b.x), q.x.mul(b.w).add(q.y.mul(b.z)).add(b.y), q.z), n: n => vec3(n.x.mul(b.z).sub(n.y.mul(b.w)), n.x.mul(b.w).add(n.y.mul(b.z)), n.z) }; };
    const m = this.mat = new T.MeshBasicNodeMaterial(); m.fog = false; const q = bone(positionGeometry), P = modelWorldMatrix.mul(vec4(q.p, 1)).xyz, N0 = modelWorldMatrix.mul(vec4(q.n(normalGeometry), 0)).xyz; m.positionNode = q.p;
    const sf = varying(attribute('sf', 'vec4')), vc = varying(attribute('color', 'vec3')), ao = varying(attribute('bn', 'vec2').y), N = varying(N0).normalize(), V = varying(cameraPosition.sub(P)).normalize(), lp = varying(vec2(positionGeometry.x.add(positionGeometry.z.mul(0.8)), positionGeometry.y.add(positionGeometry.z.mul(0.35)))), ly = varying(positionGeometry.y);
    const nz = texture(noiseTex, lp.mul(0.33)), cv = coat(col, varying(positionGeometry), varying(normalGeometry)), base = mix(vc, cv.node, sf.z), glow = smoothstep(1.02, 1.25, max(vc.x, max(vc.y, vc.z))).mul(sf.z.oneMinus()), dirtB = smoothstep(0.0, 0.42, this.dirt.mul(1.25).add(nz.g.mul(0.75)).sub(ly.mul(0.36)).sub(0.82)).mul(0.9), dirtW = smoothstep(0.35, 0.8, this.dirt.mul(0.95).add(nz.g.mul(0.6)).sub(0.22)).mul(0.75), dirt = mix(dirtB, dirtW, sf.w).mul(glow.oneMinus());
    const alb = mix(base, this.mud.mul(nz.b.mul(0.9).add(0.4)), dirt), gl = sf.x.mul(dirt.oneMinus()).mul(nz.b.mul(0.2).add(0.9)), nv = N.dot(V).clamp(0, 1), nl = N.dot(U.sunDir).clamp(0, 1), R = V.negate().reflect(N), fr = nv.oneMinus().pow(4).mul(0.55).add(0.045).mul(gl), ry = R.y;
    // what the paint reflects: ground, a bright horizon, sky; in the garage two strips of light instead
    const sky = mix(mix(U.gnd.mul(0.9), U.hor, smoothstep(-0.12, 0.06, ry)), U.zen, smoothstep(0.08, 0.7, ry)), strips = smoothstep(0.34, 0.42, ry).mul(smoothstep(0.56, 0.64, ry).oneMinus()).add(smoothstep(0.74, 0.8, ry).mul(smoothstep(0.88, 0.95, ry).oneMinus())).mul(smoothstep(0.75, 0.95, R.x.abs()).oneMinus()).mul(2.6), env = mix(sky, vec3(0.05, 0.075, 0.09).add(vec3(1, 0.96, 0.9).mul(strips)), studio.on);
    const diff = alb.mul(sf.y.mul(dirt.oneMinus()).mul(0.8).oneMinus()).mul(mix(U.gnd, U.sky, N.y.mul(0.5).add(0.5)).mul(ao).add(U.sun.mul(nl).mul(ao.mul(0.5).add(0.5)).mul(1.12))), metal = alb.mul(env).mul(sf.y).mul(gl).mul(1.3), sp = N.dot(V.add(U.sunDir).normalize()).clamp(0, 1), spec = sp.pow(gl.mul(90).add(8)).mul(gl).mul(1.5), rim = nv.oneMinus().pow(3.4).mul(N.dot(U.sunDir).mul(0.5).add(0.55).clamp(0.08, 1)).mul(0.5);
    m.colorNode = mix(diff.add(metal).add(env.mul(fr).mul(ao)).add(U.sun.mul(spec.add(rim.mul(vec3(1, 0.86, 0.66))))), vc, glow);
    this.coat = cv; this.mesh = new T.Mesh(new T.BufferGeometry(), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; this.body.add(this.mesh);
    const gm = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }); gm.fog = false; { const n = varying(modelWorldMatrix.mul(vec4(normalGeometry, 0)).xyz).normalize(), v = varying(cameraPosition.sub(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)).normalize(), r = v.negate().reflect(n); gm.colorNode = mix(U.hor, U.zen, smoothstep(0, 0.6, r.y.abs())).mul(0.9).add(U.sun.mul(r.dot(U.sunDir).clamp(0, 1).pow(40))); gm.opacityNode = n.dot(v).abs().oneMinus().pow(2).mul(0.5).add(0.2); } this.glass = new T.Mesh(new T.BufferGeometry(), gm); this.glass.frustumCulled = false; this.glass.renderOrder = 40; this.body.add(this.glass);
    const dm = this.decalMat = new T.MeshBasicNodeMaterial({ alphaTest: 0.4, side: T.DoubleSide }); dm.fog = false; { const t = texture(decalTex, uv()), n = varying(modelWorldMatrix.mul(vec4(normalGeometry, 0)).xyz); dm.colorNode = vec4(t.rgb.mul(varying(mix(U.gnd, U.sky, 0.6).add(U.sun.mul(n.dot(U.sunDir).clamp(0, 1))))), t.a); } this.art = new T.Mesh(new T.BufferGeometry(), dm); this.art.frustumCulled = false; this.body.add(this.art);
    // headlight beam: a fan of light that fades in with the evening
    { const g = new T.ConeGeometry(1, 1, 18, 1, true); g.translate(0, -0.5, 0); g.rotateZ(Math.PI / 2); const bm = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); bm.fog = false; const t = positionGeometry.x, n = varying(modelWorldMatrix.mul(vec4(0, normalGeometry.y, normalGeometry.z, 0)).xyz).normalize(), v = varying(cameraPosition.sub(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz)).normalize(), f = varying(t); bm.colorNode = vec3(1, 0.86, 0.58); bm.opacityNode = f.oneMinus().pow(2).mul(n.dot(v).abs().pow(1.5)).mul(smoothstep(0.1, 0.9, U.dusk)).mul(0.6); this.beam = new T.Mesh(g, bm); this.beam.scale.set(9.5, 1.5, 1.9); this.beam.rotation.z = -0.07; this.beam.frustumCulled = false; this.beam.renderOrder = 39; this.beam.visible = false; this.body.add(this.beam); }
    const sm = new T.MeshBasicNodeMaterial({ color: 0x000000, side: T.DoubleSide, depthTest: false, depthWrite: false }); sm.fog = false; sm.raw = true; sm.positionNode = bone(positionGeometry).p; this.shadow = new T.Mesh(this.mesh.geometry, sm); this.shadow.frustumCulled = false; this.shadow.matrixAutoUpdate = this.shadow.matrixWorldAutoUpdate = false;
    // the driver, split into body and head
    this.rid = makeRider(driverCol); this.ln = 0; const d = makeDriver(driverCol), key = k => Object.keys(SURF).find(n => MAT[n] === k) || 'matte'; d.updateMatrixWorld(true); this.drv = []; d.traverse(o => { if (o.isMesh) { const head = o.parent === d.userData.head; this.drv.push([key(o.material), o.geometry, head, head ? null : o.matrixWorld]); } });
  }
  build(parts, live) {
    const H = new Heap(), A = [], Gl = [], m = new T.Matrix4(); this.wheels = []; this.balloons = []; for (const f of this.flames) f.removeFromParent(); this.flames = []; this.hp = this.rp = null; this.lamp = null; this.span.clear(); const kit = (k, bone, mx) => { for (const b in k.b) for (const g of k.b[b]) { if (b === 'glass') { const q = g.clone(); if (mx) q.applyMatrix4(mx); Gl.push(q); } else if (b === 'art' || b === 'decal') { if (b === 'art' && !MAT.art.visible) continue; const q = g.clone(); if (mx) q.applyMatrix4(mx); A.push(q); } else H.put(b, g, bone, mx); } };
    for (const p of parts) {
      if (live && !p.alive) continue; const d = PARTS[p.id], x = p.c * CS, y = p.r * CS, n0 = H.n; this.span.set(p, [n0, 0]);
      if (isWheel(p.id)) { const i = this.wheels.length; if (i >= WH) continue; kit(partKit(p.id), 1 + i); const st = strut(p, parts, x + CS / 2, y - 0.2); kit(st.k, 1 + WH + i); this.wheels.push({ p, x: x + CS / 2, y: y - 0.2, st }); const bk = {}; if (!st.piv && p.id !== 'w_bike') CarView.prototype.flare.call(this, bk, d, x + CS / 2, y - 0.2, p.id); for (const b in bk) for (const g of bk[b]) H.put(b, g); this.bone(1 + i, x + CS / 2, y - 0.2, 0); this.bone(1 + WH + i, x + CS / 2, y - 0.2, 0); this.span.get(p)[1] = H.n; continue; }
      if (live && (p.id === 'e_petrol' || p.id === 'e_diesel' || p.id === 'nose' || p.id === 'cab_bike')) { const bike = p.id === 'cab_bike', q = bike ? 1.63 : d.w * CS, y1 = bike ? y + 0.44 : y; if (!this.lamp || x + q > this.lamp[1]) { this.lamp = [p, x + q, y1 + 0.22]; this.beam.position.set(x + q, y1 + 0.22, 0); } }
      kit(partKit(p.id), 0, m.makeTranslation(x, y, 0).clone());
      if (p.id === 'cab_bike') { const a = m.makeTranslation(x, y, 0).clone(); for (const [k, bone, mx] of [[this.rid.legs, 0, a], [this.rid.body, TOR, null], [this.rid.head, HEAD, null]]) kit(k, bone, mx); this.rp = [x + RIDER.piv[0], y + RIDER.piv[1]]; this.ride(0, 0); } else if (d.cat === 'cab') { const s = p.id === 'cab_jeep' ? 1 : 0.86, hx = x + (p.id === 'cab_truck' ? 0.36 : 0.34), hy = y + 0.22, mm = new T.Matrix4().makeScale(s, s, s).setPosition(hx, hy, -0.28), mh = new T.Matrix4().makeScale(s, s, s).setPosition(0, 0, -0.28); for (const [k, g, head, mw] of this.drv) H.put(k, g, head ? HEAD : 0, head ? mh : mm.clone().multiply(mw)); this.hp = [hx, hy, s]; this.bone(HEAD, hx, hy + 0.44 * s, 0); }
      if (p.id === 'rocket' || p.id === 'e_turbine') for (const z of p.id === 'rocket' ? [-0.28, 0.28] : [0]) { const f = new T.Mesh(flameGeo, flameMat); f.position.set(x - 0.05, y + 0.25, z); f.visible = false; f.userData.turbine = p.id === 'e_turbine'; f.userData.p = live ? p : null; this.body.add(f); this.flames.push(f); }
      if (p.id === 'balloon' && this.balloons.length < 2) { const i = BAL + this.balloons.length, b = { rotation: { z: 0 }, i, x: x + 0.25, y: y + 0.35 }; H.put('gloss', balloonGeo, i, new T.Matrix4().makeTranslation(0, 2.35, 0)); const k = new Kit(); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.tube('matte', 0xd9c08a, [a * 0.18, 0, c * 0.24], [a * 0.42, 1.35, c * 0.42], 0.012, 4); kit(k, i); this.balloons.push(b); this.bone(i, b.x, b.y, 0); } this.span.get(p)[1] = H.n;
    }
    const set = (o, g) => { o.geometry.dispose(); o.geometry = g; o.visible = g.attributes.position.count > 0; }, ao = (x, y, z, ny, bone, key) => bone ? (bone <= WH ? 0.85 : 0.6) : key === 'glow' ? 1 : Math.max(0.3, Math.min(1, 0.72 + ny * 0.34 + Math.min(0.12, y * 0.05) - (Math.abs(z) < 0.5 && y < 1 ? 0.14 : 0)));
    const g = H.n ? H.geo(ao) : new Heap().geo(); this.orig = g.attributes.bn.array.slice(); set(this.mesh, g);
    { // the shadow is a small picture, so bolts and treads are left out of it: same vertices, a shorter list of triangles
      const P = g.attributes.position.array, n = P.length / 9 | 0, ix = []; for (let t = 0; t < n; t++) { const i = t * 9, ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (x * x + y * y + z * z > 1.1e-4) ix.push(t * 3, t * 3 + 1, t * 3 + 2); } // twice the area, squared: about 50 square cm
      const s = new T.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(ix); if (this.shadow.geometry.index) this.shadow.geometry.dispose(); this.shadow.geometry = s; } set(this.glass, Gl.length ? T.mergeGeometries(Gl) : new Heap().geo()); set(this.art, A.length ? T.mergeGeometries(A) : new Heap().geo());
    if (H.n) { const P = g.attributes.position.array, S = g.attributes.sf.array; let a = 9, b = -9, c = 9, d = -9; for (let i = 0; i < H.n; i++) if (S[i * 4 + 2]) { const x = P[i * 3], y = P[i * 3 + 1]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } if (b > a) this.coat.fit(a, b, Math.max(c, d - 1.35), d); }
    this.root.traverse(o => { if (o.isMesh) o.layers.enable(3); });
  }
  livery(k, c) { this.coat.set(k, c); }
  /** Show a part as whole (0), scorched (1) or gone (2) by touching only its own few hundred vertices. Nothing is rebuilt while driving. */
  mark(p, how) { const s = this.span.get(p), at = this.mesh.geometry.attributes.bn; if (!s || !at) return; const a = at.array, o = this.orig; for (let i = s[0]; i < s[1]; i++) { a[i * 2] = how === 2 ? NB : o[i * 2]; a[i * 2 + 1] = o[i * 2 + 1] * (how === 1 ? 0.5 : 1); } at.addUpdateRange(s[0] * 2, (s[1] - s[0]) * 2); at.needsUpdate = true; }
  flare(...a) { return CarView.prototype.flare.apply(this, a); }
  /** Rider: upper body about the grips, head about the neck. */
  ride(a, h) { const [x, y] = this.rp, [nx, ny] = RIDER.neck, c = Math.cos(a), s = Math.sin(a); this.bone(TOR, x, y, a); this.bone(HEAD, x + nx * c - ny * s, y + nx * s + ny * c, h); }
  bone(i, x, y, a) { this.bones[i].set(x, y, Math.cos(a), Math.sin(a)); }
  sync(car, dt, z = 0) {
    this.root.position.set(car.X, car.Y, z); this.root.rotation.z = car.A; this.body.position.set(-car.cx, -car.cy, 0);
    this.wheels.forEach((w, i) => { let q = w.q; if (!q || q.p !== w.p) q = w.q = car.wheels.find(q => q.p === w.p); if (!q || !q.p.alive) { this.bones[1 + i].set(w.x, w.y, 0, 0); return; } const y = q.y - car.travel + q.Y; this.bone(1 + i, w.x, y, q.A); this.bone(1 + WH + i, w.x, y, swing(w.st, w.x, y)); });
    const pow = car.nitroOn ? 1 : 0; for (const f of this.flames) { const s = f.userData.turbine ? car.throttle * 0.8 + pow * 0.5 : pow; f.visible = s > 0.05 && f.userData.p?.alive !== false; f.scale.set(s * (0.75 + Math.random() * 0.5), 0.8 + Math.random() * 0.4, 0.8 + Math.random() * 0.4); }
    this.beam.visible = !!this.lamp && this.lamp[0].alive !== false && U.dusk.value > 0.1 && !car.dead;
    for (const b of this.balloons) { b.rotation.z += (-car.A - car.vx * 0.018 - b.rotation.z) * Math.min(1, 6 * dt); this.bone(b.i, b.x, b.y, b.rotation.z); }
    const ay = (car.vy - (this.pv || 0)) / Math.max(dt, 0.004); this.pv = car.vy; this.bv += (-this.bob * 160 - this.bv * 9 - Math.max(-60, Math.min(60, ay)) * 0.35) * dt; this.bob = Math.max(-0.07, Math.min(0.09, this.bob + this.bv * dt));
    if (this.rp) { this.ln = lean(car, this.ln, dt); this.ride(this.ln + this.bob * 0.9, -this.bob * 2 + (car.dead ? -0.5 : Math.max(-0.35, Math.min(0.35, -car.a * 0.3)))); }
    if (this.hp) this.bone(HEAD, this.hp[0], this.hp[1] + (0.44 + this.bob) * this.hp[2], -this.bob * 3 + (car.dead ? -0.6 : Math.max(-0.4, Math.min(0.4, -car.a * 0.35))));
  }
  /** One loose part: debris, or the piece under your finger in the garage. Shares the vehicle's material. */
  part(id) { const H = new Heap(), k = partKit(id); for (const b in k.b) if (SURF[b]) for (const g of k.b[b]) H.put(b, g); if (id === 'balloon') H.put('gloss', balloonGeo, 0, new T.Matrix4().makeScale(0.6, 0.6, 0.6).setPosition(0.25, 1.35, 0)); const o = new T.Group(), q = new T.Mesh(H.geo(), this.mat); q.frustumCulled = false; o.add(q); return o; }
}
