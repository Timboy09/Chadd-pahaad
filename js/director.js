// Cameras. Three to drive with, a director that cuts between film shots, and the phone's gyroscope on top of all of them.
import { T, gfx } from './gfx.js';
import { Native } from './native.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wob = (t, s) => Math.sin(t * 1.3 + s) * 0.5 + Math.sin(t * 2.17 + s * 2.3) * 0.3 + Math.sin(t * 3.71 + s * 4.1) * 0.2;

/** Tilt-to-look. Integrates turning speed and lets it drift back to centre, so there is nothing to calibrate. */
export class Tilt {
  constructor() { this.yaw = this.pitch = this.roll = 0; this.y = this.p = this.r = 0; this.level = 1; this.live = false; this.asked = false; this.rate = null; }
  start() {
    if (this.asked) return; this.asked = true; if (Native.on) { this.live = true; return; }
    addEventListener('devicemotion', e => { const r = e.rotationRate; if (!r || r.beta == null) return; this.live = true; const k = Math.PI / 180; this.rate = [r.beta * k, r.gamma * k, r.alpha * k]; this.at = performance.now(); }); // iPhones ask first; elsewhere the events simply start
    try { const D = window.DeviceMotionEvent; D?.requestPermission?.().catch(() => { }); } catch { }
  }
  update(dt) {
    const w = this.live && this.level ? (Native.on ? Native.gyro() : performance.now() - this.at < 250 ? this.rate : null) : null;
    if (w) { const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), f = v => Math.abs(v) < 0.012 ? 0 : v; this.yaw += f(w[1] * c + w[0] * s) * dt; this.pitch += f(w[0] * c - w[1] * s) * dt; this.roll += f(w[2]) * dt; }
    const k = Math.exp(-dt * 0.55); this.yaw = clamp(this.yaw * k, -0.75, 0.75); this.pitch = clamp(this.pitch * k, -0.5, 0.5); this.roll = clamp(this.roll * Math.exp(-dt * 1.6), -0.35, 0.35); const q = Math.min(1, dt * 14); this.y += (this.yaw - this.y) * q; this.p += (this.pitch - this.p) * q; this.r += (this.roll - this.r) * q;
  }
}

/* Every shot returns where the camera sits, what it looks at, and its lens. s.t = seconds into the shot. */
const SHOT = {
  side(s) { const z = (s.port ? 27 : 11.4) * (s.zm || 1) + s.sp * 0.17 + s.gh * 0.75, x = s.x + (s.port ? 1.1 + s.L * 0.3 : 2.7 + s.L); return [x, s.y + 1.9 + z * 0.035 - s.gh * 0.2, z, x + 0.25, s.y + (s.port ? 0.2 : 1.2) - s.gh * 0.32, 0, 42]; },
  chase(s) { const sl = s.sl * 0.5, x = s.x - (s.port ? 11.5 * (s.zm || 1) : 6.7) - s.sp * 0.06 - s.gh * 0.3; return [x, s.y + (s.port ? 3.5 : 2.7) - sl * 5, s.port ? 4.4 : 3.7, s.x + 6, s.y + (s.port ? -0.3 : 0.5) + sl * 5, s.port ? -2 : -0.8, 50]; },
  // director's shots: all of them keep the road ahead in frame
  quarter(s) { const z = (s.port ? 17 : 7.6) + s.gh * 0.6; return [s.x - 5.4 + Math.sin(s.t * 0.3) * 1.2, s.y + 1.5 + s.gh * 0.2, z, s.x + (s.port ? 0.8 : 2.2) + s.L * 0.5, s.y + 0.75, -0.5, 46]; },
  wheel(s) { return [s.x - 3.6 - s.sp * 0.04, s.y - 0.15 + s.gh * 0.1, 2.9, s.x + 5, s.y + 0.75 + s.sl * 2, -0.5, 58]; },
  crane(s) { const k = sm(s.t / 5); return [s.x - 6 + k * 4, s.y + 6.6 - k * 3.4 + s.gh * 0.3, (s.port ? 18 : 11.5) - k * 2, s.x + 3.4 + s.L * 0.5, s.y + 0.2, -1.5, 44]; },
  drone(s) { const a = 0.95 + Math.sin(s.t * 0.22) * 0.28, d = (s.port ? 25 : 16) + s.sp * 0.1; return [s.x + 2 - Math.cos(a) * d * 0.62, s.y + 6.2, Math.sin(a) * d, s.x + 5.5, s.y + 0.6, -3.5, 40]; },
  low(s) { const z = (s.port ? 16 : 8.4) + s.gh; return [s.x + 1.4 + s.L * 0.7, Math.max(s.g - 0.2, s.y - 0.5), z, s.x + 2.4 + s.L * 0.7, s.y + 1.25, -1, 50]; },
  // beauty shots: used only when nobody needs to steer
  face(s) { const k = sm(s.t / 5), a = 0.62 + k * 0.34, d = (s.port ? 4.4 : 4.1) - k * 0.2; return [s.x + Math.cos(a) * d, s.y + 1.35, Math.sin(a) * d + 0.3, s.x + (s.port ? -0.3 : -0.45), s.y + (s.port ? 1.12 : 0.8), 0.25, s.port ? 46 : 36]; },
  hero(s) { const a = 0.5 + s.t * 0.16; return [s.x + Math.cos(a) * 7.2, s.y + 0.8 + s.t * 0.06, Math.sin(a) * 7.2 + 0.6, s.x + 0.2, s.y + 0.35, -0.2, s.port ? 62 : 40]; },
  flyby(s) { return [s.x0 + 13, s.gAt(s.x0 + 13) + 1.0, 4.2, s.x, s.y + 0.4, 0, clamp(62 - Math.abs(s.x - s.x0 - 13) * 1.6, 30, 62)]; },
  air(s) { const a = 1.05 - s.t * 0.62, d = (s.port ? 14 : 8.2) + s.gh * 0.35; return [s.x + Math.cos(a) * d * 0.8, s.y - 1.3 - Math.min(1.2, s.gh * 0.25), Math.sin(a) * d, s.x + 0.7, s.y + 0.3, -0.4, 52]; },
  crash(s) { const a = 1.9 - s.t * 0.4, d = s.port ? 13 : 7.8; return [s.x + Math.cos(a) * d, s.y + 2.2 + s.t * 0.4, Math.max(3, Math.sin(a) * d), s.x, s.y, 0, 44]; },
  summit(s) { const k = sm(s.t / 9), a = 1.25 + s.t * 0.09, d = (s.port ? 9 : 5.5) + k * (s.port ? 22 : 20); return [s.x - 2 * k + Math.cos(a) * d * 0.8, s.y + 1.3 + k * 7.5, Math.sin(a) * d, s.x + k * 4, s.y + (s.port ? 0.5 : 0.35) + k * 1.9, -k * 9, 44]; },
  intro(s) { const k = sm(s.t / 3.1), e = SHOT[s.home](s), a = [s.x + 30, s.gAt(s.x + 30) + 9.5, 17, s.x + 12, s.y + 2.5, -8, 50]; const b = [s.x + 9, s.y + 1.5, 7.5, s.x, s.y + 0.5, 0, 42]; return a.map((v, i) => lerp(lerp(v, b[i], k), lerp(b[i], e[i], k), k)); },
};
const REEL = [['quarter', 6.5], ['low', 5], ['crane', 6], ['wheel', 4.5], ['drone', 6.5]], SHOW = [['hero', 6], ['face', 5], ['flyby', 3.6], ['quarter', 5], ['drone', 6], ['low', 4.5], ['flyby', 3.6], ['crane', 5.5]];

export class Director {
  constructor() { this.tilt = new Tilt(); this.v = SHOT.side({ x: 0, y: 0, sp: 0, gh: 0, L: 0 }); this.from = [...this.v]; this.b = 1; this.bd = 1; this.name = ''; this.t = 0; this.i = 0; this.x0 = 0; this.cx = 0; this.L = 0; this.shake = 0; this.cool = 0; this.sy = 0; this.gate = new T.Vector3(); this.action = true; }
  cut(name, blend) { if (this.name === name) return; this.name = name; this.t = 0; this.from = [...this.v]; this.b = blend ? 0 : 1; this.bd = blend || 1; }
  reset(mode, intro) { this.i = 0; this.L = 0; this.cool = 3; this.fresh = true; this.name = ''; this.intro = intro ? 3.1 : 0; this.hold = 0; }
  /** Pick the shot this moment deserves. Returns how strongly time should slow, 0..1. */
  choose(dt, G, mode) {
    const c = G.car; this.cool -= dt; this.hold = Math.max(0, this.hold - dt);
    if (G.over === 'summit') { this.cut('summit', 0.6); return 0; } if (G.over === 'crash' || G.over === 'flip') { this.cut('crash', 0.7); return 0; }
    if (G.demo) { const [n, d] = SHOW[this.i % SHOW.length]; if (!this.name) { this.cut(n, 0); this.x0 = c.x; } else if (this.t > d) { this.i++; this.name = ''; this.x0 = c.x; this.cut(SHOW[this.i % SHOW.length][0], 0); } return 0; }
    if (this.intro > 0) { this.intro -= dt; if (G.started) this.intro = 0; else { this.cut('intro', 0); return 0; } }
    if (this.name === 'air') { if (c.air > 0 && this.t < 1.5) return this.t < 0.85 ? 1 : 0; this.cool = 7; }
    else if (this.action && c.air > 0.32 && this.cool < 0 && !c.dead) { const h = c.y - G.tr.h(c.x + c.vx * 0.5); if (h > 2.6 && c.vy > -1.5) { this.cut('air', 0.38); return 1; } }
    if (mode === 'cinema') { if (!REEL.some(r => r[0] === this.name)) this.cut(REEL[this.i % REEL.length][0], 0.8); else if (this.t > REEL[this.i % REEL.length][1] && c.air < 0.1) { this.i++; this.cut(REEL[this.i % REEL.length][0], 1.25); } }
    else this.cut(mode, this.name === 'intro' ? 0.5 : this.name ? 0.75 : 0); return 0;
  }
  update(dt, G, mode, tt, W, H, snap) {
    const c = G.car, tr = G.tr, cm = gfx.camera, home = mode === 'cinema' ? 'quarter' : mode, slow = this.choose(dt, G, mode); this.t += dt; this.b = Math.min(1, this.b + dt / this.bd);
    this.sy = snap || this.fresh ? c.Y : this.sy + (c.Y - this.sy) * Math.min(1, dt * 9); this.L += (clamp(c.vx * 0.16, -1, 4) - this.L) * Math.min(1, dt * 1.6); const s = { x: c.X, y: this.sy, g: tr.h(c.X), gh: Math.max(0, c.Y - tr.h(c.X) - 1), sp: clamp(c.vx, 0, 30), sl: tr.slope(c.X + 3), zm: c.nimble ? 0.84 : 1, L: this.L, t: this.t, x0: this.x0, port: H > W, home, gAt: x => tr.h(x) };
    const dx = this.fresh || snap ? 0 : c.X - this.cx, V = this.v, rel = this.name !== 'flyby'; this.cx = c.X; if (rel) { V[0] += dx; V[3] += dx; this.from[0] += dx; this.from[3] += dx; } // carried along with the car: only the framing is eased, never the travel
    let q = SHOT[this.name](s); if (this.b < 1) { const k = sm(this.b); q = q.map((v, i) => lerp(this.from[i], v, k)); }
    if (snap || this.fresh || !rel || this.b < 1) q.forEach((v, i) => V[i] = v); else { const kx = Math.min(1, dt * 9), ky = Math.min(1, dt * 8), kz = Math.min(1, dt * 3.4); V[0] += (q[0] - V[0]) * kx; V[1] += (q[1] - V[1]) * ky; V[2] += (q[2] - V[2]) * kz; V[3] += (q[3] - V[3]) * kx; V[4] += (q[4] - V[4]) * ky; V[5] += (q[5] - V[5]) * kz; V[6] += (q[6] - V[6]) * Math.min(1, dt * 4); } this.fresh = false;
    // the phone turns the camera around what it is looking at
    const T1 = this.tilt; T1.update(this.real || dt); const g = T1.level * (mode === 'chase' ? 0.8 : 1), ya = T1.y * g, pi = clamp(T1.p * g, -0.35, 0.3); let ox = V[0] - V[3], oy = V[1] - V[4], oz = V[2] - V[5]; const C = Math.cos(ya), S = Math.sin(ya); [ox, oz] = [ox * C + oz * S, oz * C - ox * S]; oy -= pi * Math.hypot(ox, oz);
    // hand-held breathing, engine buzz and impacts
    this.shake = Math.max(0, this.shake - dt * 1.9); const k = this.shake * this.shake * (this.calm ? 0.15 : 1), hand = this.calm ? 0 : 0.012 + s.sp * 0.0009, buzz = c.nitroOn ? 0.02 : 0, far = Math.hypot(ox, oz) / 13; let x = V[3] + ox + (wob(tt * 1.1, 1) * hand + wob(tt * 19, 2) * (k * 0.5 + buzz)) * far, y = V[4] + oy + (wob(tt * 1.3, 5) * hand + wob(tt * 23, 7) * (k * 0.5 + buzz)) * far; const z = V[5] + oz; y = Math.max(y, tr.h(x) + (z > 6.5 ? -0.4 : 0.95)); // never inside the ground or the grass
    cm.position.set(x, y, z); cm.up.set(0, 1, 0); cm.lookAt(V[3], V[4], V[5]); cm.rotateZ(clamp(-T1.r * 0.45 * g, -0.12, 0.12) + wob(tt * 17, 3) * k * 0.03); const f = V[6] + (c.nitroOn ? 9 : 0) + s.sp * 0.12; this.f = snap ? f : (this.f ?? f) + (f - (this.f ?? f)) * Math.min(1, dt * 5); cm.fov = this.f; cm.updateProjectionMatrix();
    this.bars = ['intro', 'summit', 'crash', 'air'].includes(this.name); return slow;
  }
}
