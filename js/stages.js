// Stage definitions and the 1-D height profile the physics runs on. No rendering in here.
export const STAGES = [
  { id: 'meadow', name: 'Kullu Meadow', blurb: 'Gentle deodar hills. Learn to land.', price: 0, len: 1200, seed: 11,
    g: 12, air: 1, surf: 'grass', grip: 1.0, amp: 1.0, smax: 0.72, climb: 0.05, rough: 0.5, kick: 2.1, coin: 10, gap: 150, rival: 'jeep', rivalName: 'Bunty' },
  { id: 'desert', name: 'Thar Dunes', blurb: 'Long rollers and loose sand. Carry speed.', price: 1500, len: 1500, seed: 29,
    g: 12, air: 1, surf: 'sand', grip: 0.76, amp: 1.38, smax: 0.68, climb: 0.03, rough: 0.12, kick: 2.6, coin: 14, gap: 175, rival: 'buggy', rivalName: 'Colonel Oont' },
  { id: 'ghat', name: 'Monsoon Ghat', blurb: 'Rain, mud and rope bridges over the gorge.', price: 4000, len: 1600, seed: 43,
    g: 12, air: 1, surf: 'mud', grip: 0.82, amp: 1.35, smax: 0.85, climb: 0.09, rough: 0.8, kick: 2.6, coin: 18, gap: 190, rival: 'truck', rivalName: 'Highway Raja' },
  { id: 'snow', name: 'Rohtang Snow', blurb: 'Ice, thin air and steep walls.', price: 8000, len: 1700, seed: 61,
    g: 12, air: 0.8, surf: 'snow', grip: 0.64, amp: 1.5, smax: 0.68, climb: 0.1, rough: 0.35, kick: 3, coin: 25, gap: 205, rival: 'monster', rivalName: 'The Yeti' },
  { id: 'moon', name: 'Shiv Shakti Point', blurb: 'Low gravity, no air. Wings and balloons do nothing here.', price: 14000, len: 1500, seed: 83,
    g: 3.4, air: 0, surf: 'dust', grip: 1.0, amp: 1.7, smax: 0.8, climb: 0.05, rough: 0.35, kick: 3.4, coin: 35, gap: 215, rival: 'monster', rivalName: 'Rover Pragya' },
];

/* Every stage has three ascents. A higher one is longer, steeper and drier, and pays better. Same look, new hill. */
export const ASCENTS = ['I', 'II', 'III'];
export function ascent(st, t = 0) { return { ...st, tier: t, key: st.id + t, len: st.len + t * 200, seed: st.seed + t * 101, amp: st.amp * (1 + 0.08 * t), smax: st.smax * (1 + 0.07 * t), climb: st.climb + 0.02 * t, kick: st.kick * (1 + 0.1 * t), gap: st.gap * (1 + 0.14 * t), coin: Math.round(st.coin * (1 + 0.5 * t)), pace: 14.5 + STAGES.findIndex(s => s.id === st.id) * 0.4 + t * 1.6 }; }
/** How much of a tank a fuel can and a chai stop give back. */
export const REFILL = { can: 0.34, stop: 0.55 };

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (i, s) => { let h = Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth 1-D gradient noise, roughly -1..1. */
export function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); const a = (hash(i, s) * 2 - 1) * f, b = (hash(i + 1, s) * 2 - 1) * (f - 1); return (a + (b - a) * u) * 2.4; }
/** Smooth 2-D value noise, -1..1. */
export function noise2(x, y, s) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const h = (a, b) => hash(a + b * 7919, s); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }

const STEP = 0.25, X0 = -60, TAIL = 160;
const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

export class Track {
  constructor(stage) {
    this.stage = stage; this.len = stage.len;
    const N = this.N = Math.ceil((stage.len + TAIL - X0) / STEP) + 4;
    const H = this.H = new Float32Array(N), V = this.V = new Float32Array(N), R = rng(stage.seed);
    // Stops: chai stalls about every 300 m, summit at the end.
    this.stops = []; const n = Math.round(stage.len / 300);
    for (let i = 1; i < n; i++) this.stops.push(Math.round(stage.len * i / n));
    const flats = [...this.stops.map(x => [x, 13]), [stage.len, 24], [0, 22]];
    // Set pieces placed between stops: kickers and rope bridges.
    this.kicks = []; this.bridges = [];
    let x = 75, k = 0;
    while (x < stage.len - 80) {
      const near = flats.some(f => Math.abs(f[0] - x) < f[1] + 34);
      if (!near) { if (k % 3 === 2) { this.bridges.push([x - 17, x + 17]); } else this.kicks.push(x); k++; x += 62 + R() * 40; } else x += 12;
    }
    // Slope first, squashed so it can never exceed smax, then integrate.
    const raw = i => { const px = X0 + i * STEP, t = Math.max(0, Math.min(1, px / stage.len)), A = stage.amp * (0.35 + 0.95 * Math.min(1, t * 2.2) + 0.25 * t);
      return A * (7 * noise1(px / 34, stage.seed) + 2.4 * noise1(px / 15, stage.seed + 7)) + stage.rough * (0.3 + t) * 0.22 * noise1(px / 3.6, stage.seed + 13); };
    let h = 0, pr = raw(0);
    for (let i = 0; i < N; i++) {
      const px = X0 + i * STEP, r = raw(i); let s = (r - pr) / STEP; pr = r;
      let flat = 0; for (const f of flats) flat = Math.max(flat, 1 - sm((Math.abs(px - f[0]) - f[1]) / 14));
      for (const b of this.bridges) flat = Math.max(flat, 1 - sm(Math.max(b[0] - px, px - b[1]) / 9));
      for (const kx of this.kicks) flat = Math.max(flat, 0.62 * (1 - sm((Math.abs(px - kx - 3) - 14) / 10)));
      if (px > stage.len) flat = 1;
      s = stage.smax * Math.tanh((s + stage.climb) / stage.smax) * (1 - flat);
      h += s * STEP; H[i] = h;
    }
    // Kickers: long run-up, short back face.
    for (const kx of this.kicks) { const up = 13, down = 5, hK = stage.kick * (0.7 + 0.5 * R());
      for (let i = Math.floor((kx - up - X0) / STEP); i <= (kx + down - X0) / STEP; i++) { const px = X0 + i * STEP, d = px - kx; H[i] += hK * (d < 0 ? Math.pow(1 + d / up, 2) : 0.5 + 0.5 * Math.cos(Math.PI * d / down)); } }
    V.set(H);
    for (const [a, b] of this.bridges) for (let i = 0; i < N; i++) { const px = X0 + i * STEP; if (px < a - 5 || px > b + 5) continue;
      const t = (px - a) / (b - a); if (t > 0 && t < 1) H[i] -= 1.5 * 4 * t * (1 - t);
      V[i] -= 15 * sm((px - a + 1.5) / 7) * sm((b + 1.5 - px) / 7) + (t > 0 && t < 1 ? 0.35 : 0); }
    // End stops so nobody drives off the map.
    for (let i = 0; i < N; i++) { const px = X0 + i * STEP; if (px < -14) { const e = Math.pow(-14 - px, 1.7) * 0.35; H[i] += e; V[i] += e; } if (px > stage.len + 60) { const e = Math.pow(px - stage.len - 60, 1.7) * 0.2; H[i] += e; V[i] += e; } }
    // Heavily smoothed profile, for the background hills.
    const S = this.S = new Float32Array(N), W = 90; let acc = 0; const pre = new Float64Array(N + 1); for (let i = 0; i < N; i++) pre[i + 1] = acc += H[i];
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - W), b = Math.min(N, i + W + 1); S[i] = (pre[b] - pre[a]) / (b - a); }
    this.base = this.h(0); this.top = this.h(stage.len);
    this.makePickups(R);
  }
  _s(A, x) { let t = (x - X0) / STEP; t = t < 1 ? 1 : t > this.N - 3 ? this.N - 3 : t; const i = t | 0, f = t - i, a = A[i - 1], b = A[i], c = A[i + 1], d = A[i + 2];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  h(x) { return this._s(this.H, x); }
  ground(x) { return this._s(this.V, x); }
  smooth(x) { return this._s(this.S, x); }
  slope(x) { return (this.h(x + 0.12) - this.h(x - 0.12)) / 0.24; }
  onBridge(x) { return this.bridges.some(b => x > b[0] && x < b[1]); }
  makePickups(R) {
    const P = this.pickups = [], L = this.len;
    let x = 28;
    while (x < L - 20) {
      const kick = this.kicks.find(k => k > x - 6 && k < x + 14);
      if (kick) { for (let i = 0; i < 7; i++) { const t = i / 6; P.push({ k: 'coin', x: kick + 1.5 + t * 13, y: this.h(kick) + 1.5 + 2.6 * 4 * t * (1 - t) * 0.6 - t * 1.4 }); } x = kick + 26; }
      else { const n = 4 + (R() * 4 | 0), lift = R() < 0.3 ? 1.4 : 0; for (let i = 0; i < n; i++) { const px = x + i * 1.7; P.push({ k: 'coin', x: px, y: this.h(px) + 1.1 + lift }); } x += n * 1.7 + 12 + R() * 16; }
    }
    const G = this.stage.gap || 130; for (let f = 110; f < L - 40; f += G * (0.85 + (f / L) * 0.45)) if (!this.stops.some(s => Math.abs(s - f) < 40)) P.push({ k: 'fuel', x: f, y: this.h(f) + 1 });
    for (let f = 160; f < L - 40; f += 170) P.push({ k: 'nitro', x: f + 21, y: this.h(f + 21) + 1.3 });
    for (const p of P) { const m = this.h(p.x) + 0.8; if (p.y < m) p.y = m; }
    P.sort((a, b) => a.x - b.x); P.forEach((p, i) => { p.i = i; p.got = false; });
  }
}
