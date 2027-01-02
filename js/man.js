// The person at the wheel. One light mesh per outfit with baked folds, a small skeleton, and body language: nobody sees his eyes, so the rest of him does the talking.
import { T, noiseTex } from './gfx.js';
import { U } from './shade.js';
const { attribute, uniform, uniformArray, positionGeometry, normalGeometry, modelWorldMatrix, cameraViewMatrix, cameraPosition, vec2, vec3, vec4, float, int, mix, smoothstep, texture, uv, varying } = T.TSL;

const HIPS = 0, CHEST = 1, HEAD = 2, UA = 3, TH = 9, S1 = 15, BN = 18, PAR = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 1, 15, 16];
/** Where he sits in each cab: hips x, hips y, size. Steering wheels are hung from the same numbers, so his hands always find them. */
export const SEAT = { cab_jeep: [0.27, 0.37, 1.1], cab_taxi: [0.37, 0.19, 0.74], cab_rick: [0.35, 0.19, 0.74], cab_truck: [0.38, 0.19, 0.74], cab_bike: [0.62, 0.77, 1] };
export const WHEEL = { at: [0.47, 0.30], r: 0.175, tilt: 28 * Math.PI / 180, z: 0.28 };

// ---- loading -----------------------------------------------------------------------------------------------------------------
const KIT = {}, src = f => window.__art?.[f] || `art/${f}`;
const pic = (f, srgb) => new Promise((ok, no) => new T.TextureLoader().load(src(f), t => { t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; ok(t); }, undefined, () => no(new Error(`Could not read ${f}`))));
const raw = async u => u.startsWith('data:') ? Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer : (await fetch(u)).arrayBuffer(); // some hosts refuse to fetch what is already in the page
async function kit(who) {
  const [bin, c, n, m] = await Promise.all([raw(src(`char-${who}.bin`)), pic(`char-${who}-c.webp`, true), pic(`char-${who}-n.webp`), pic(`char-${who}-m.webp`)]);
  const L = new DataView(bin).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, L))), g = new T.BufferGeometry(); let o = 4 + L; const take = (A, k) => { const a = new A(bin, o, k); o += (a.byteLength + 3) & ~3; return a; };
  const add = (name, A, size) => g.setAttribute(name, new T.BufferAttribute(take(A, h.n * size), size, true)); add('position', Int16Array, 4); add('normal', Int8Array, 4); add('tan', Int8Array, 4); add('uv', Uint16Array, 2); add('bi', Uint8Array, 4); add('bw', Uint8Array, 4); g.setIndex(new T.BufferAttribute(take(Uint16Array, h.t), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 2);
  KIT[who] = { g, h, c, n, m, j: h.j.map(a => new T.Vector3(...a)), grip: h.grip.map(a => new T.Vector3(...a)) };
}
export const loadMen = () => Promise.all([kit('driver'), kit('rider')]);

// ---- small maths, nothing allocated per frame ------------------------------------------------------------------------------------
const V = () => new T.Vector3(), Q = () => new T.Quaternion(), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (k, dt) => 1 - Math.exp(-k * dt), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
const basis = (m, d, n, c) => { c.crossVectors(d, n).normalize(); return m.makeBasis(d, n, c); };
/** Turn that takes one bent limb onto another: direction d0 -> d1, hinge n0 -> n1. */
const between = (q, d0, n0, d1, n1) => { basis(m1, d1, n1, t4); basis(m2, d0, n0, t5); return q.setFromRotationMatrix(m1.multiply(m2.transpose())); };

export class Man {
  constructor(who, { swift, hero = true, dirt, mud, coat } = {}) {
    const k = this.k = KIT[who]; this.who = who; this.rider = who === 'rider'; this.rows = Array.from({ length: BN * 3 }, (_, i) => new T.Vector4(i % 3 === 0 ? 1 : 0, i % 3 === 1 ? 1 : 0, i % 3 === 2 ? 1 : 0, 0)); this.shade = uniform(1);
    const ba = uniformArray(this.rows, 'vec4'), ix = attribute('bi', 'vec4').mul(255).add(0.5), w = attribute('bw', 'vec4'), row = r => ['x', 'y', 'z', 'w'].map(c => ba.element(int(ix[c]).mul(3).add(r)).mul(w[c])).reduce((a, b) => a.add(b)), R = [0, 1, 2].map(r => row(r).toVar()), P = vec4(positionGeometry.mul(k.h.s), 1), pos = vec3(R[0].dot(P), R[1].dot(P), R[2].dot(P)), turn = n => vec3(R[0].xyz.dot(n), R[1].xyz.dot(n), R[2].xyz.dot(n)), wn = n => modelWorldMatrix.mul(vec4(turn(n), 0)).xyz;
    const tan = attribute('tan', 'vec4'), N0 = varying(wn(normalGeometry)), T0 = varying(wn(tan.xyz)), B0 = varying(wn(normalGeometry.cross(tan.xyz).mul(tan.w))), at = uv(), c0 = texture(k.c, at).rgb, n0 = texture(k.n, at), m0 = texture(k.m, at), nx = n0.xy.mul(2).sub(1), N = T0.mul(nx.x).add(B0.mul(nx.y)).add(N0.mul(nx.dot(nx).oneMinus().clamp(0.02, 1).sqrt())).normalize();
    // the coat can be dyed; creases and wear stay. Dust settles on shoulders, knees and boots.
    let alb = c0; if (coat != null) { const c = new T.Color(coat); alb = mix(c0, vec3(c.r, c.g, c.b).mul(c0.dot(vec3(0.3, 0.55, 0.15)).mul(4.2)), m0.b); }
    const gp = varying(positionGeometry), dust = texture(noiseTex, gp.xy.mul(0.9).add(gp.z)).g.add(N.y.mul(0.28)).sub(gp.y.mul(0.35)).add(dirt.mul(0.75)).sub(0.92), dk = smoothstep(0, 0.5, dust).mul(0.6); alb = mix(alb, mud.mul(0.95), dk);
    const rough = mix(n0.b, float(0.9), dk), metal = m0.g.mul(dk.oneMinus()), ao = m0.r.mul(0.9).add(0.1); let m;
    if (swift) {
      m = new T.MeshBasicNodeMaterial(); m.fog = false; const Vw = varying(cameraPosition.sub(modelWorldMatrix.mul(vec4(pos, 1)).xyz)).normalize(), nv = N.dot(Vw).clamp(0.001, 1), nl = N.dot(U.sunDir).clamp(0, 1), ry = Vw.negate().reflect(N).y, r2 = rough.mul(rough);
      // light bounced from sky and ground, blurred by how rough the surface is
      const bl = rough.mul(0.9).add(0.05), env = mix(mix(U.gnd.mul(0.9), U.hor, smoothstep(bl.negate(), bl.mul(0.6), ry)), U.zen, smoothstep(float(0.1).sub(bl.mul(0.5)), bl.add(0.6), ry)), amb = mix(U.gnd, U.sky, N.y.mul(0.5).add(0.5)).mul(hero ? 1.15 : 1).add(U.sun.mul(hero ? 0.07 : 0.03)), sun = U.sun.mul(this.shade), F0 = mix(vec3(0.04), alb, metal), fr = F0.add(float(1).sub(rough).max(F0.x).sub(F0).mul(nv.oneMinus().pow(5)));
      const e = float(2).div(r2.mul(r2).max(0.002)).sub(2).clamp(2, 900), sp = N.dot(Vw.add(U.sunDir).normalize()).clamp(0, 1).pow(e).mul(e.add(8).mul(0.04)).mul(nl).min(6), fuzz = nv.oneMinus().pow(3).mul(r2).mul(0.42);
      m.positionNode = pos; m.colorNode = alb.mul(metal.oneMinus()).mul(amb.mul(ao).add(sun.mul(nl).mul(ao.mul(0.45).add(0.55)).mul(1.12))).add(env.mul(fr).mul(ao).mul(1.15)).add(sun.mul(fr).mul(sp)).add(alb.mul(amb.add(sun.mul(N.dot(U.sunDir).mul(0.5).add(0.5)).mul(0.5))).mul(fuzz)).add(sun.mul(vec3(1, 0.86, 0.66)).mul(nv.oneMinus().pow(3.4)).mul(N.dot(U.sunDir).mul(0.5).add(0.5)).mul(hero ? 0.16 : 0.08));
    } else { m = new T.MeshStandardNodeMaterial(); m.positionNode = pos; m.normalNode = cameraViewMatrix.mul(vec4(N, 0)).xyz.normalize(); m.colorNode = alb; m.roughnessNode = rough; m.metalnessNode = metal; m.aoNode = ao; }
    this.mesh = new T.Mesh(k.g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = !swift; this.root = new T.Group(); this.root.add(this.mesh); this.root.visible = false;
    if (swift) { const sm = new T.MeshBasicNodeMaterial({ color: 0, side: T.DoubleSide, depthTest: false, depthWrite: false }); sm.fog = false; sm.raw = true; sm.positionNode = pos; this.shadow = new T.Mesh(k.g, sm); this.shadow.frustumCulled = false; this.shadow.matrixAutoUpdate = this.shadow.matrixWorldAutoUpdate = false; this.mesh.renderOrder = -1; }
    this.p = Array.from({ length: BN }, V); this.q = Array.from({ length: BN }, Q); this.hand = [0, 1].map(() => ({ k: 0, to: V(), at: V() })); this.tail = [0, 1, 2].map(i => new T.Vector3(-1, 0.1 - i * 0.05, 0)); this.td = k.j[S1 + 1].clone().sub(k.j[S1]).normalize();
    this.b = { x: 0, y: 0, v: 0, lean: 0, yaw: 0, hy: 0, hp: 0, hr: 0, turn: 0, pvx: 0, pvy: 0, ax: 0 }; this.t = Math.random() * 9; this.say = null; this.next = 2.5; this.roof = false; this.solve();
  }
  /** Put him in a cab. */
  sit(id, x, y) { const [a, b, s] = SEAT[id] || SEAT.cab_jeep; this.root.position.set(x + a, y + b, this.rider ? 0 : WHEEL.z); this.root.scale.setScalar(s); this.roof = id !== 'cab_jeep' && !this.rider; this.shade.value = this.roof ? 0.4 : 1; }
  /** Play a gesture: cheer, hat, twirl, palm, wave, tap. */
  act(name, sec = 1.3) { if (this.say?.hold && name !== 'wave') return; this.say = { name, t: 0, d: sec }; }

  // ---- skeleton --------------------------------------------------------------------------------------------------------------
  joint(i, out) { const p = PAR[i]; return out.copy(this.k.j[i]).sub(this.k.j[p]).applyQuaternion(this.q[p]).add(this.p[p]); }
  /** Two bones reach for a point; the elbow or knee keeps to the side it was modelled on. */
  reach(a, to, swivel = 0) {
    const J = this.k.j, A = J[a], B = J[a + 1], C = J[a + 2], P = this.joint(a, this.p[a]), lu = A.distanceTo(B), ll = B.distanceTo(C), D = t1.copy(to).sub(P), d = clamp(D.length(), 0.08, (lu + ll) * 0.998); D.normalize();
    const c0 = t2.copy(C).sub(A).normalize(), hint = t3.copy(B).sub(A).addScaledVector(c0, -t3.dot(c0)).normalize(); if (swivel) { hint.applyAxisAngle(c0, swivel); } q1.setFromUnitVectors(c0, D); hint.applyQuaternion(q1); hint.addScaledVector(D, -hint.dot(D)).normalize();
    const ca = (lu * lu + d * d - ll * ll) / (2 * lu * d), E = this._e ||= V(), W = this._w ||= V(), n0 = this._n0 ||= V(), n1 = this._n1 ||= V(), d0 = this._d0 ||= V(), d1 = this._d1 ||= V(); E.copy(P).addScaledVector(D, lu * ca).addScaledVector(hint, lu * Math.sqrt(Math.max(0, 1 - ca * ca))); W.copy(P).addScaledVector(D, d);
    n0.crossVectors(d0.copy(B).sub(A), d1.copy(C).sub(B)).normalize(); n1.crossVectors(t1.copy(E).sub(P), t2.copy(W).sub(E)).normalize(); const u0 = d0.normalize(), l0 = d1.normalize(), u1 = (this._u1 ||= V()).copy(E).sub(P).normalize(), l1 = (this._l1 ||= V()).copy(W).sub(E).normalize();
    between(this.q[a], u0, n0, u1, n1); between(this.q[a + 1], l0, n0, l1, n1); this.p[a + 1].copy(E); this.p[a + 2].copy(W);
  }
  solve() {
    const { p, q, b } = this, J = this.k.j; p[HIPS].set(b.x, b.y, 0); q[HIPS].setFromAxisAngle(Z, b.lean * 0.45); this.joint(CHEST, p[CHEST]); q[CHEST].setFromAxisAngle(Z, b.lean).multiply(q1.setFromAxisAngle(Y, b.yaw)).multiply(q2.setFromAxisAngle(X, b.turn * 0.06)); this.joint(HEAD, p[HEAD]); q[HEAD].setFromAxisAngle(Y, b.hy).multiply(q1.setFromAxisAngle(Z, b.hp)).multiply(q2.setFromAxisAngle(X, b.hr));
    for (let s = 0; s < 2; s++) { // arms: from the wheel, or off it in a gesture
      const a = UA + s * 3, h = this.hand[s], g = t1.copy(J[a + 2]); q3.identity(); if (!this.rider && b.turn) { const ax = (this._ax ||= new T.Vector3(-Math.cos(WHEEL.tilt), Math.sin(WHEEL.tilt), 0)), c = (this._c ||= new T.Vector3(WHEEL.at[0], WHEEL.at[1], 0)); q3.setFromAxisAngle(ax, b.turn); g.sub(c).applyQuaternion(q3).add(c); }
      const hq = (this._hq ||= Q()).copy(q3), to = h.at.copy(h.to).sub(t2.copy(this.k.grip[s]).sub(J[a + 2]).applyQuaternion(q[a + 1])); to.lerpVectors(g, t3.copy(to), h.k); // the gesture names the spot for the fist; the wrist stays behind it
      if (h.k > 0.01 && h.k < 0.99) to.x += Math.sin(h.k * Math.PI) * 0.05; this.reach(a, to, 0); q[a + 2].copy(hq).slerp(q[a + 1], h.k);
    }
    for (const a of [TH, TH + 3]) { this.reach(a, J[a + 2]); q[a + 2].identity(); }
    for (let i = 0; i < 3; i++) { this.joint(S1 + i, p[S1 + i]); q[S1 + i].setFromUnitVectors(this.td, this.tail[i]); }
    for (let i = 0; i < BN; i++) { m1.makeRotationFromQuaternion(q[i]); const e = m1.elements, j = J[i], r = this.rows; for (let k = 0; k < 3; k++) { const x = e[k], y = e[4 + k], z = e[8 + k]; r[i * 3 + k].set(x, y, z, p[i].getComponent(k) - x * j.x - y * j.y - z * j.z); } }
  }
  /** A point fixed to his head, as the hand should find it. */
  byHead(out, x, y, z) { return out.set(x, y, z).applyQuaternion(this.q[HEAD]).add(this.p[HEAD]); }

  // ---- behaviour -------------------------------------------------------------------------------------------------------------
  /** o: car (or nothing, in the garage), look: turn of the head towards the lens, over: how the run ended, rival: metres to the other car */
  update(dt, o = {}) {
    const b = this.b, c = o.car, t = this.t += dt, k = ease(8, dt), R = this.rider; let lean = 0, hy = 0, hp = 0, hr = 0, yaw = 0, turn = 0, x = 0, y = 0, L = 0, Rr = 0; dt = Math.min(dt, 0.05); const [hl, hr_] = this.hand, dead = c?.dead, air = c ? c.air : 0, a = c ? Math.atan2(Math.sin(c.a), Math.cos(c.a)) : 0;
    if (this.say) { this.say.t += dt; if (this.say.t > this.say.d) this.say = null; }
    if (c) {
      const ax = clamp((c.vx - b.pvx) / Math.max(dt, 0.004), -14, 14), ay = clamp((c.vy - b.pvy) / Math.max(dt, 0.004), -60, 60); b.pvx = c.vx; b.pvy = c.vy; b.ax += (ax - b.ax) * ease(6, dt); b.v += (-b.y * 170 - b.v * 11 - ay * (R ? 0.5 : 0.28)) * dt; const sp = clamp(c.vx, 0, 30), rum = Math.sin(t * 31) * 0.0016 * Math.min(1, sp / 9) * (air > 0.05 ? 0 : 1);
      lean = clamp(b.ax * 0.011, -0.1, 0.12) + (c.nitroOn ? 0.07 : 0) - clamp(a, -0.5, 0.6) * (R ? 0.22 : 0.16); hp = -a * 0.55 - lean * 0.2 + Math.sin(t * 1.7) * 0.015; hy = Math.sin(t * 0.43) * 0.1 + Math.sin(t * 0.17) * 0.1; turn = (Math.sin(t * 2.3) * 0.05 + Math.sin(t * 5.1) * 0.03) * Math.min(1, sp / 6) + clamp(-c.w || 0, -1, 1) * 0.04; y = rum;
      if (o.rival != null && Math.abs(o.rival) < 9 && !dead && Math.sin(t * 0.9) > 0.35) { hy = clamp(0.9 + o.rival * -0.05, 0.3, 1.1); yaw = 0.1; } // a glance across at the other driver
      if (air > 0.12 && !dead) { const u = Math.min(1, (air - 0.12) * 2.4); y += u * (R ? 0.085 : 0.035); x = R ? u * 0.03 : 0; lean += R ? -0.1 * u + ((c.in.gas ? 1 : 0) - (c.in.brake ? 1 : 0)) * 0.16 * u : 0.05 * u; hp -= 0.22 * u; if (air > 0.5 && !this.say) { if (R) { if (air > 0.95) { L = Rr = 1; this.spread = 1; } } else { L = 1; this.hold = 1; } } } // hat on head; or no hands at all
      if (R) { const q = clamp((a - 0.25) * 0.14, 0, 0.06); x += q; y += q; }
      if (dead) { lean = o.over === 'fuel' ? 0.05 : -0.34; hp = -0.55 + Math.sin(t * 1.1) * 0.03; hr = 0.2; hy = 0.1; turn = 0; if (o.over !== 'summit') L = 0.9; }
    } else { // parked: he looks about, plays with his moustache, drums on the wheel
      b.v += (-b.y * 120 - b.v * 12) * dt; y = Math.sin(t * 1.5) * 0.003; lean = 0.02 + Math.sin(t * 1.5) * 0.008; const cam = clamp(o.look ?? -0.9, -0.95, 0.95), g = Math.sin(t * 0.5) + Math.sin(t * 0.23 + 1); hy = g > -0.5 ? cam * 0.85 : 0.25; yaw = g > -0.5 ? cam * 0.16 : 0.03; hp = Math.sin(t * 0.8) * 0.03; if ((this.next -= dt) < 0 && !this.say) { const m = R ? ['wave', 'tap', 'nod'] : ['twirl', 'hat', 'tap', 'twirl', 'wave', 'nod']; this.act(m[this.pick = ((this.pick ?? -1) + 1) % m.length], 2.6); this.next = 5 + Math.random() * 3; }
    }
    // gestures
    const S = o.over === 'summit' ? 'joy' : o.over === 'fuel' ? 'palm' : this.say?.name, w = this.say && !o.over ? Math.min(1, this.say.t * 5, (this.say.d - this.say.t) * 5) : 1, near = hr_.to, far = hl.to, H = this.p[HEAD], lid = this.roof ? 0.2 : 0; if (S) this.hold = this.spread = 0;
    if (S === 'joy') { L = Rr = 1; const u = t * 9; near.set(H.x + 0.12 + Math.cos(u) * 0.03, H.y + 0.46 - lid * 1.4 + Math.sin(u) * 0.05, 0.3 + lid * 0.6); far.set(H.x + 0.12 - Math.cos(u) * 0.03, H.y + 0.46 - lid * 1.6 + Math.cos(u) * 0.05, -0.3); hp = 0.16; hy = -0.5 + Math.sin(t * 2) * 0.25; y += Math.abs(Math.sin(t * 5)) * 0.03; lean = 0.06; }
    else if (S === 'cheer') { Rr = w; const u = this.say.t * 15; near.set(H.x + 0.22, H.y + 0.4 - lid * 1.3 + Math.sin(u) * 0.06, 0.26 + lid * 0.7); hy = -0.55 * w; hp += 0.1 * w; hr = -0.08 * w; }
    else if (S === 'wave') { Rr = w; const u = this.say.t * 9; near.set(H.x + 0.14 + Math.sin(u) * 0.05, H.y + 0.3 - lid, 0.36 + Math.sin(u) * 0.05 + lid * 0.5); hy = (o.look ?? -0.8) * 0.9; hr = Math.sin(u) * 0.04; }
    else if (S === 'hat') { Rr = w; const u = clamp(this.say.t - 0.5, 0, 1.2); this.byHead(near, 0.17, 0.2, 0.12); hp += -0.16 * Math.sin(Math.min(1, u / 1.2) * Math.PI); }
    else if (S === 'twirl') { Rr = w; const u = this.say.t * 11; this.byHead(near, 0.205 + Math.cos(u) * 0.009, 0.035 + Math.sin(u) * 0.012, 0.118); hr = 0.05 * w; hp += 0.06 * w; }
    else if (S === 'palm') { Rr = 1; this.byHead(near, R ? 0.31 : 0.235, 0.13, 0.05); hp = -0.3; hr = 0; hy = Math.sin(t * 2.6) * 0.16; lean = -0.1; L = 0; }
    else if (S === 'tap') { turn = Math.sin(this.say.t * 14) * 0.05 * w; hp += Math.sin(this.say.t * 14) * 0.05 * w; }
    else if (S === 'nod') hp += Math.sin(this.say.t * 8) * 0.13 * w;
    else if (this.hold && L) this.byHead(far, 0.11, 0.25, -0.1); else if (this.spread && Rr) { const u = Math.sin(t * 7) * 0.03; near.set(H.x - 0.1, H.y - 0.02 + u, 0.72); far.set(H.x - 0.1, H.y - 0.02 - u, -0.72); }
    if (dead && L && S !== 'joy') { const g = -a; far.copy(this.p[UA]).add(t1.set(0.16 + Math.sin(g) * 0.3, -Math.cos(g) * 0.3, -0.08)); if (S !== 'palm') { Rr = 0.9; near.copy(this.p[UA + 3]).add(t1.set(0.16 + Math.sin(g) * 0.3, -Math.cos(g) * 0.3, 0.08)); } }
    if (!Rr && !L && !this.say) this.hold = this.spread = 0; hl.k += (L - hl.k) * ease(11, dt); hr_.k += (Rr - hr_.k) * ease(11, dt);
    b.y = clamp(b.y + b.v * dt, R ? -0.07 : -0.05, 0.07); b.ly = (b.ly ?? 0) + (y - (b.ly ?? 0)) * ease(14, dt); b.x += (x - b.x) * k; b.lean += (lean - b.y * 0.8 - b.lean) * k; b.yaw += (yaw - b.yaw) * ease(4, dt); b.hy += (hy - b.hy) * ease(5, dt); b.hp += (hp + b.y * 2.2 - b.hp) * ease(10, dt); b.hr += (hr - b.hr) * ease(6, dt); b.turn += (turn - b.turn) * ease(12, dt);
    // the gamcha: each length is pulled by the wind of driving, by its own weight, and by the one before it
    const ca = Math.cos(a), sa = Math.sin(a), vx = c ? c.vx : 0, vy = c ? c.vy : 0, wd = this.roof ? 0.035 : 0.15, fx = -(vx * ca + vy * sa) * wd - sa - 0.45, fy = -(vy * ca - vx * sa) * wd * 0.8 - ca, gust = Math.min(1, Math.abs(vx) / 9 + 0.15);
    for (let i = 0; i < 3; i++) { const d = this.tail[i], f = gust * (0.28 + i * 0.2) * Math.hypot(fx, fy); t1.set(Math.min(fx, -0.35 * (3 - i)), fy + Math.sin(t * 13 - i * 1.5) * f, Math.sin(t * 9.1 - i * 1.3) * f * 0.8 + Math.sin(t * 1.3) * 0.12).normalize(); d.lerp(t1, ease(13 - i * 3.2, dt)).normalize(); }
    const by = b.y; b.y += b.ly; this.solve(); b.y = by;
  }
}

/** Both outfits for one vehicle; whichever the cab calls for is the one on show. */
export class Crew {
  constructor(o) { this.men = { driver: new Man('driver', o), rider: new Man('rider', o) }; this.root = new T.Group(); this.root.add(this.men.driver.root, this.men.rider.root); this.who = null; }
  clear() { this.who = this.cab = null; for (const k in this.men) this.men[k].root.visible = false; }
  sit(p, x, y) { const m = this.who = this.men[p.id === 'cab_bike' ? 'rider' : 'driver']; this.cab = p; m.sit(p.id, x, y); m.root.visible = true; }
  act(...a) { this.who?.act(...a); }
  update(dt, o) { const m = this.who; if (!m) return; if (o?.car && this.cab.alive === false) { m.root.visible = false; return; } m.root.visible = true; m.update(dt, o); }
  get shadows() { return [this.men.driver.shadow, this.men.rider.shadow]; }
  cast(on) { for (const k in this.men) { const m = this.men[k]; if (!m.shadow) continue; m.shadow.visible = on && m.root.visible; if (m.shadow.visible) m.shadow.matrixWorld.copy(m.mesh.matrixWorld); } }
}
