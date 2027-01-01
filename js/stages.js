// Stage definitions and the 1-D height profile the physics runs on. No rendering in here.
/* The road up, in the order it is climbed. alt: real height in metres. set: the pieces the road is built from, in turn (see PIECE).
   g, fall, hold: how the vehicle leaves the ground and comes back to it (see Car.weight). thin: engine power lost by the top. gust: wind, m/s2. */
export const STAGES = [
  { id: 'meadow', name: 'Kullu Meadow', short: 'Kullu', blurb: 'Gentle deodar hills. Learn to land.', place: 'Himachal Pradesh', alt: 1279, tags: ['Ramps', 'Rope bridges'], price: 0, len: 1200, seed: 11,
    g: 12, air: 1, surf: 'grass', grip: 1.0, amp: 1.0, smax: 0.72, climb: 0.05, rough: 0.5, kick: 2.1, coin: 10, gap: 150, rival: 'jeep', rivalPaint: 0x3f7d3a, rivalName: 'Bunty' },
  { id: 'ooty', name: 'Ooty Tea Line', short: 'Ooty', blurb: 'Tea terraces beside the toy train.', place: 'Nilgiris, Tamil Nadu', alt: 2240, tags: ['Tea steps', 'Tabletops'], price: 1200, len: 1300, seed: 131,
    g: 12, air: 1, surf: 'grass', grip: 0.98, amp: 0.9, smax: 0.6, climb: 0.04, rough: 0.35, kick: 2.2, coin: 12, gap: 160, set: ['steps', 'table', 'bridge', 'kick', 'steps', 'whoops'], rival: 'auto', rivalPaint: 0x2f5fc0, rivalName: 'Station Master' },
  { id: 'desert', name: 'Thar Dunes', short: 'Thar', blurb: 'Long rollers, loose sand. Carry speed.', place: 'Rajasthan', alt: 225, tags: ['Dunes', 'Loose sand'], price: 2200, len: 1500, seed: 29,
    g: 12, air: 1, surf: 'sand', grip: 0.76, amp: 1.38, smax: 0.68, climb: 0.03, rough: 0.12, kick: 2.6, coin: 14, gap: 175, rival: 'buggy', rivalPaint: 0xe8a13a, rivalName: 'Colonel Oont' },
  { id: 'kodai', name: 'Kodaikanal Pines', short: 'Kodaikanal', blurb: 'Tall pines, mist and big drops.', place: 'Palani Hills, Tamil Nadu', alt: 2133, tags: ['Drop-offs', 'Mist'], price: 3200, len: 1450, seed: 157,
    g: 12, air: 1, surf: 'grass', grip: 0.94, amp: 1.05, smax: 0.68, climb: 0.05, rough: 0.5, kick: 2.5, coin: 16, gap: 170, set: ['kick', 'drop', 'table', 'bridge', 'wall', 'drop', 'whoops'], rival: 'jeep', rivalPaint: 0xc8442a, rivalName: 'Jeep Selvam' },
  { id: 'kufri', name: 'Kufri Orchards', short: 'Kufri', blurb: 'Apple blossom, melting snow, ski jumps.', place: 'Shimla, Himachal Pradesh', alt: 2720, tags: ['Ice patches', 'Ski jumps'], price: 4200, len: 1500, seed: 173,
    g: 12, air: 1, surf: 'snow', grip: 0.84, amp: 1.05, smax: 0.66, climb: 0.05, rough: 0.35, kick: 3.1, coin: 18, gap: 180, set: ['ice', 'kick', 'table', 'ice', 'whoops', 'bridge', 'wall'], patch: 0.42, rival: 'buggy', rivalPaint: 0xe86aa8, rivalName: 'Yak Wali Pinky' },
  { id: 'ghat', name: 'Monsoon Ghat', blurb: 'Rain, mud and ropes over the gorge.', place: 'Western Ghats, Maharashtra', alt: 625, tags: ['Rain', 'Mud'], price: 5500, len: 1600, seed: 43,
    g: 12, air: 1, surf: 'mud', grip: 0.82, amp: 1.35, smax: 0.85, climb: 0.09, rough: 0.8, kick: 2.6, coin: 20, gap: 190, rival: 'truck', rivalPaint: 0x7a3a9a, rivalName: 'Highway Raja' },
  { id: 'chitkul', name: 'Chitkul, Last Village', short: 'Chitkul', blurb: 'Ford the Baspa, crawl the boulders.', place: 'Kinnaur, Himachal Pradesh', alt: 3450, tags: ['River fords', 'Boulders'], price: 7500, len: 1600, seed: 211,
    g: 12, air: 0.95, surf: 'rock', grip: 0.94, amp: 1.15, smax: 0.72, climb: 0.07, rough: 0.7, kick: 2.7, coin: 23, gap: 190, set: ['ford', 'rocks', 'kick', 'ford', 'wall', 'bridge', 'rocks', 'table'], rival: 'jeep', rivalPaint: 0x2a8f8a, rivalName: 'Negi Ji' },
  { id: 'snow', name: 'Rohtang Snow', short: 'Rohtang', blurb: 'Ice, thin air and steep walls.', place: 'Himachal Pradesh', alt: 3978, tags: ['Deep snow', 'Steep'], price: 10000, len: 1700, seed: 61,
    g: 12, air: 0.8, surf: 'snow', grip: 0.64, amp: 1.5, smax: 0.68, climb: 0.1, rough: 0.35, kick: 3, coin: 27, gap: 205, rival: 'monster', rivalPaint: 0xe8f2fa, rivalName: 'The Yeti' },
  { id: 'k2', name: 'K2 Shoulder', short: 'K2', blurb: 'Rock walls and a wind that shoves.', place: 'Karakoram', alt: 8611, tags: ['Gusts', 'Rock walls'], price: 14000, len: 1700, seed: 239,
    g: 12, air: 0.6, surf: 'rock', grip: 0.9, amp: 1.2, smax: 0.74, climb: 0.13, rough: 0.6, kick: 2.9, coin: 32, gap: 200, set: ['wall', 'rocks', 'drop', 'wall', 'kick', 'table', 'rocks', 'bridge'], thin: 0.12, gust: 3.2, rival: 'monster', rivalPaint: 0x2c3440, rivalName: 'Karakoram Khan' },
  { id: 'everest', name: 'Everest Icefall', short: 'Everest', blurb: 'Ladders over blue crevasses. Thin air.', place: 'Khumbu, Nepal', alt: 8849, tags: ['Crevasses', 'Thin air'], price: 20000, len: 1800, seed: 263,
    g: 12, air: 0.5, surf: 'snow', grip: 0.76, amp: 1.25, smax: 0.66, climb: 0.13, rough: 0.35, kick: 3, coin: 38, gap: 195, set: ['ladder', 'ice', 'wall', 'kick', 'ladder', 'drop', 'table', 'ice', 'whoops'], patch: 0.45, thin: 0.22, rival: 'monster', rivalPaint: 0xffc21a, rivalName: 'Sherpa Pemba' },
  { id: 'moon', name: 'Shiv Shakti Point', short: 'Shiv Shakti', blurb: 'Less than half the weight. Long, slow leaps.', place: 'The Moon', alt: 384400, tags: ['Low gravity', 'Craters'], price: 28000, len: 1500, seed: 83,
    g: 7, fall: 0.3, hold: 26, air: 0, surf: 'dust', grip: 1.1, amp: 0.72, smax: 0.56, climb: 0.04, rough: 0.2, kick: 1.8, coin: 46, gap: 215, set: ['crater', 'kick', 'whoops', 'crater', 'table', 'drop', 'wall'], rival: 'monster', rivalPaint: 0xd9dde4, rivalName: 'Rover Pragya' },
];

/* Every stage has three ascents. A higher one is longer, steeper and drier, and pays better. Same look, new hill. */
export const ASCENTS = ['I', 'II', 'III'];
export function ascent(st, t = 0) { return { ...st, tier: t, key: st.id + t, len: st.len + t * 200, seed: st.seed + t * 101, amp: st.amp * (1 + 0.08 * t), smax: st.smax * (1 + 0.07 * t), climb: st.climb + 0.02 * t, kick: st.kick * (1 + 0.1 * t), gap: st.gap * (1 + 0.14 * t), coin: Math.round(st.coin * (1 + 0.5 * t)), pace: 14.5 + STAGES.findIndex(s => s.id === st.id) * 0.18 + t * 1.6 }; }
/** How much of a tank a fuel can and a chai stop give back. */
export const REFILL = { can: 0.34, stop: 0.55 };

export function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (i, s) => { let h = Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth 1-D gradient noise, roughly -1..1. */
export function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); const a = (hash(i, s) * 2 - 1) * f, b = (hash(i + 1, s) * 2 - 1) * (f - 1); return (a + (b - a) * u) * 2.4; }
/** Smooth 2-D value noise, -1..1. */
export function noise2(x, y, s) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const h = (a, b) => hash(a + b * 7919, s); const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }

/* Pieces the road is made of: metres before and after the middle, and how far the noise is calmed there (1 = quite flat). */
const PIECE = { kick: [11, 17, 0.62], table: [13, 30, 0.8], bridge: [26, 26, 0], ladder: [16, 16, 0], steps: [20, 26, 0.85], whoops: [20, 20, 0.9], rocks: [18, 18, 0.8], ford: [18, 18, 0.95], ice: [14, 14, 0.5], wall: [14, 14, 0.9], drop: [10, 34, 0.85], crater: [24, 24, 0.9] };
/** 0 to 1 with soft ends and a straight middle: a wall you can build speed for. */
const ramp = t => { const e = 0.16, k = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) * (1 - t) / (2 * e) : k * (t - e / 2); };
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
    // Set pieces placed between stops. kicks: every lip a vehicle is meant to fly off.
    this.kicks = []; this.bridges = []; this.fords = []; this.patches = []; this.rocks = []; this.pieces = [];
    let x = 75, k = 0; const set = stage.set;
    while (x < stage.len - 80) {
      if (!set) { const near = flats.some(f => Math.abs(f[0] - x) < f[1] + 34); if (!near) { if (k % 3 === 2) this.bridges.push([x - 17, x + 17]); else { this.kicks.push(x); this.pieces.push(['kick', x]); } k++; x += 62 + R() * 40; } else x += 12; continue; }
      const id = set[k % set.length], [b, a] = PIECE[id], hit = flats.find(f => x + a + 12 > f[0] - f[1] && x - b - 12 < f[0] + f[1]); if (hit) { x = Math.max(x + 6, hit[0] + hit[1] + b + 12.5); continue; } if (x + a > stage.len - 46) break;
      this.pieces.push([id, x]); if (id === 'bridge') this.bridges.push([x - 17, x + 17]); if (id === 'ladder') this.bridges.push([x - 8, x + 8, 1]); if (id === 'kick' || id === 'table' || id === 'drop') this.kicks.push(x); if (id === 'ice') this.patches.push([x - 12, x + 12]); k++; const nb = PIECE[set[k % set.length]][0]; x += a + nb + 10 + R() * 18;
    }
    // Slope first, squashed so it can never exceed smax, then integrate.
    const raw = i => { const px = X0 + i * STEP, t = Math.max(0, Math.min(1, px / stage.len)), A = stage.amp * (0.35 + 0.95 * Math.min(1, t * 2.2) + 0.25 * t);
      return A * (7 * noise1(px / 34, stage.seed) + 2.4 * noise1(px / 15, stage.seed + 7)) + stage.rough * (0.3 + t) * 0.22 * noise1(px / 3.6, stage.seed + 13); };
    let h = 0, pr = raw(0);
    for (let i = 0; i < N; i++) {
      const px = X0 + i * STEP, r = raw(i); let s = (r - pr) / STEP; pr = r;
      let flat = 0; for (const f of flats) flat = Math.max(flat, 1 - sm((Math.abs(px - f[0]) - f[1]) / 14));
      for (const b of this.bridges) flat = Math.max(flat, 1 - sm(Math.max(b[0] - px, px - b[1]) / 9));
      for (const [id, x] of this.pieces) { const [b, a, f] = PIECE[id]; if (f && px > x - b - 12 && px < x + a + 12) flat = Math.max(flat, f * (1 - sm(Math.max(x - b - px, px - x - a) / 10))); }
      if (px > stage.len) flat = 1;
      s = stage.smax * Math.tanh((s + stage.climb) / stage.smax) * (1 - flat);
      h += s * STEP; H[i] = h;
    }
    const each = (x, a, b, f) => { const i0 = Math.max(0, Math.ceil((x - a - X0) / STEP)), i1 = Math.min(N - 1, Math.floor((x + b - X0) / STEP)); for (let i = i0; i <= i1; i++) H[i] += f(X0 + i * STEP - x); }, lift = (x, v) => { for (let i = Math.max(0, Math.floor((x - X0) / STEP) + 1); i < N; i++) H[i] += v; }, wall = stage.wall || stage.smax * 0.92;
    for (const [id, x] of this.pieces) {
      if (id === 'kick') { const up = 13, down = 5, hK = stage.kick * (0.7 + 0.5 * R()); each(x, up, down, d => hK * (d < 0 ? Math.pow(1 + d / up, 2) : 0.5 + 0.5 * Math.cos(Math.PI * d / down))); } // long run-up, short back face
      else if (id === 'table') { const h = stage.kick * (0.8 + 0.3 * R()); each(x, 13, 28, d => d < 0 ? h * Math.pow(1 + d / 13, 2) : d < 12 ? h * (1 - 0.18 * sm(d / 3)) : h * 0.82 * (1 - sm((d - 12) / 16))); } // ramp, deck, long down-slope to land on
      else if (id === 'steps') { const n = 5, r = 0.5 + 0.2 * R() + 0.1 * (stage.tier || 0); for (let j = 0; j < n; j++) { const c = x - 16 + j * 8; each(c, 0, 1.8, d => r * sm(d / 1.8)); lift(c + 1.8, r); } }
      else if (id === 'whoops') each(x, 20, 20, d => 0.42 * stage.kick / 2.4 * (0.5 - 0.5 * Math.cos(d * 6.2832 / 8)) * (1 - sm((Math.abs(d) - 12) / 8)));
      else if (id === 'rocks') for (let c = x - 15; c < x + 15; c += 3.1 + R() * 2.2) { const w = 1.0 + R() * 0.7, h = (0.3 + R() * 0.34) * (1 + 0.15 * (stage.tier || 0)); this.rocks.push([c, w, h]); each(c, w * 1.6, w * 1.6, d => h * Math.pow(Math.max(0, 1 - (d / w / 1.6) ** 2), 1.6)); }
      else if (id === 'ford') { const L = 15, dp = 1.75 + 0.3 * R(); each(x, L, L, d => -dp * sm((L - Math.abs(d)) / 11)); this.fords.push([x - L, x + L, 0, dp]); }
      else if (id === 'wall') { const L = 24, v = L * wall * (0.74 + 0.22 * x / stage.len + 0.04 * R()); each(x, 12, L - 12, d => v * ramp((d + 12) / L)); lift(x + L - 12, v); }
      else if (id === 'drop') { const v = -(3.2 + 1.6 * R()); each(x, 9, 0, d => 0.55 * Math.pow(1 + d / 9, 2)); each(x, 0, 24, d => 0.55 * (1 - sm(d / 4)) + v * (0.3 * sm(d / 7) + 0.7 * sm((d - 3) / 21))); lift(x + 24, v); } // small lip, then a slope that falls away under the flight
      else if (id === 'crater') { const dp = 2.3 + 0.8 * R(); each(x, 24, 24, d => { const t = Math.abs(d) / 17; return t < 1 ? 0.9 - (dp + 0.9) * (1 - sm(t)) : 0.9 * (1 - sm((Math.abs(d) - 17) / 7)); }); }
    }
    for (const f of this.fords) f[2] = Math.min(this.at(H, f[0]), this.at(H, f[1])) - 0.82; // still water, level from bank to bank
    V.set(H);
    for (const [a, b, lad] of this.bridges) for (let i = 0; i < N; i++) { const px = X0 + i * STEP; if (px < a - 5 || px > b + 5) continue;
      const t = (px - a) / (b - a); if (t > 0 && t < 1) H[i] -= (lad ? 0.3 : 1.35) * Math.sin(Math.PI * t) ** 2; // hangs without a kink where it meets the bank
      V[i] -= 15 * sm((px - a + 1.5) / 7) * sm((b + 1.5 - px) / 7) + (t > 0 && t < 1 ? 0.35 : 0); }
    // End stops so nobody drives off the map.
    for (let i = 0; i < N; i++) { const px = X0 + i * STEP; if (px < -14) { const e = Math.pow(-14 - px, 1.7) * 0.35; H[i] += e; V[i] += e; } if (px > stage.len + 60) { const e = Math.pow(px - stage.len - 60, 1.7) * 0.2; H[i] += e; V[i] += e; } }
    // Heavily smoothed profile, for the background hills.
    const S = this.S = new Float32Array(N), W = 90; let acc = 0; const pre = new Float64Array(N + 1); for (let i = 0; i < N; i++) pre[i + 1] = acc += H[i];
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - W), b = Math.min(N, i + W + 1); S[i] = (pre[b] - pre[a]) / (b - a); }
    this.base = this.h(0); this.top = this.h(stage.len);
    this.makePickups(R);
  }
  at(A, x) { return A[Math.max(0, Math.min(this.N - 1, Math.round((x - X0) / STEP)))]; }
  _s(A, x) { let t = (x - X0) / STEP; t = t < 1 ? 1 : t > this.N - 3 ? this.N - 3 : t; const i = t | 0, f = t - i, a = A[i - 1], b = A[i], c = A[i + 1], d = A[i + 2];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  h(x) { return this._s(this.H, x); }
  ground(x) { return this._s(this.V, x); }
  smooth(x) { return this._s(this.S, x); }
  slope(x) { return (this.h(x + 0.12) - this.h(x - 0.12)) / 0.24; }
  /** Height of the water above the road at x, or 0. */
  wet(x) { for (const f of this.fords) if (x > f[0] && x < f[1]) return Math.max(0, f[2] - this.h(x)); return 0; }
  ford(x) { for (const f of this.fords) if (x > f[0] && x < f[1]) return f[2]; return -1e9; }
  onIce(x) { for (const p of this.patches) if (x > p[0] && x < p[1]) return true; return false; }
  /** True where the road is built to throw a vehicle into the air. Everywhere else the wheels try to follow the ground. */
  lip(x) { for (const k of this.kicks) if (x > k - 4 && x < k + 16) return true; return false; }
  onBridge(x) { return this.bridges.some(b => x > b[0] && x < b[1]); }
  makePickups(R) {
    const P = this.pickups = [], L = this.len;
    let x = 28;
    while (x < L - 20) {
      const kick = this.kicks.find(k => k > x - 6 && k < x + 14);
      if (kick) { const s = Math.max(0.15, (this.h(kick) - this.h(kick - 1)) / 1), v = (this.stage.pace || 15) * 0.94, g = this.stage.g * 1.12, y0 = this.h(kick) + 1.25; let n = 0; for (let d = 2; d < 34 && n < 9; d += 2.1) { const y = y0 + s * d - g * d * d * (1 + s * s) / (2 * v * v); if (d > 4 && y < this.h(kick + d) + 0.9) break; P.push({ k: 'coin', x: kick + d, y }); n++; } x = kick + Math.max(26, 6 + n * 2.1 + 6); } // the line of coins is the line of the jump
      else { const n = 4 + (R() * 4 | 0), lift = R() < 0.3 ? 1.4 : 0; for (let i = 0; i < n; i++) { const px = x + i * 1.7; P.push({ k: 'coin', x: px, y: this.h(px) + 1.1 + lift }); } x += n * 1.7 + 12 + R() * 16; }
    }
    const G = this.stage.gap || 130; for (let f = 110; f < L - 40; f += G * (0.85 + (f / L) * 0.45)) if (!this.stops.some(s => Math.abs(s - f) < 40)) P.push({ k: 'fuel', x: f, y: this.h(f) + 1 });
    for (let f = 160; f < L - 40; f += 170) P.push({ k: 'nitro', x: f + 21, y: this.h(f + 21) + 1.3 });
    for (const p of P) { const m = this.h(p.x) + 0.8; if (p.y < m) p.y = m; }
    P.sort((a, b) => a.x - b.x); P.forEach((p, i) => { p.i = i; p.got = false; });
  }
}
