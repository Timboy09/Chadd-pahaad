// 2-D vehicle dynamics. A car is one compound rigid body built from grid parts, plus sprung wheels.
// Local space: metres from the grid's bottom-left corner, +x forward, +y up. Angle is CCW, so nose-up is positive.
import { PARTS, CS, occupancy, connectedToCab, isWheel } from './parts.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const HZ = 240, DT = 1 / HZ;
const CT = { d: 0, nx: 0, ny: 1 }; // one contact record, reused: thousands a second would keep the garbage collector busy
const THIRST = 2.5; // fuel per second at full gas, times the engine's own appetite
const SAFE = 6.5; // m/s into the ground that any part shrugs off

/** Static numbers for the garage read-out. */
export function analyse(parts, up = {}, tune = {}) {
  let m = 0, mx = 0, my = 0, F = 0, P = 0, fuel = 0, burn = 0; const wheels = [];
  for (const p of parts) { const d = PARTS[p.id]; const w = d.w * CS, h = d.h * CS;
    const cx = p.c * CS + (d.com ? d.com[0] : w / 2), cy = isWheel(p.id) ? p.r * CS - 0.2 : p.r * CS + (d.com ? d.com[1] : h / 2);
    m += d.mass; mx += d.mass * cx; my += d.mass * cy; F += d.F || 0; P += d.P || 0; fuel += d.fuel || 0; burn += d.burn || 0; if (isWheel(p.id)) wheels.push({ x: cx, d }); }
  const e = 1 + 0.07 * (up.engine || 0), gear = tune.gear ?? 1; F *= e / gear; P *= e; fuel *= 1 + 0.09 * (up.fuel || 0);
  const xs = wheels.map(w => w.x), cx = m ? mx / m : 0, a = Math.min(...xs), b = Math.max(...xs);
  const ok = connectedToCab(parts), loose = parts.map((_, i) => i).filter(i => !ok.has(i));
  const issues = [];
  if (!parts.some(p => PARTS[p.id].cat === 'cab')) issues.push('Add a cabin for the driver');
  if (!F) issues.push('Add an engine');
  if (wheels.length < 2) issues.push('Add at least two wheels');
  if (loose.length && !issues.some(i => i.includes('cabin'))) issues.push(`${loose.length} part${loose.length > 1 ? 's are' : ' is'} not attached to the cabin`);
  const drag = 1.1; const vmax = Math.min(33 * gear, Math.cbrt(P / drag) || 0);
  return { mass: m, F, P, fuel, burn, cx, cy: m ? my / m : 0, climb: m ? F / (m * 12) : 0, vmax, front: xs.length > 1 && b > a ? clamp((cx - a) / (b - a), -0.5, 1.5) : 0.5, loose, issues, secs: burn ? fuel / (burn * THIRST + 0.5) : 0 };
}

export class Car {
  constructor(parts, up = {}, tune = {}, env, opts = {}) {
    this.env = env; this.opts = opts; this.up = up; this.tune = { stiff: 1, gear: 1, drive: 0.5, ...tune };
    this.parts = parts.map(p => { const d = PARTS[p.id]; const hp = d.hp * (1 + 0.12 * (up.armour || 0)); return { ...p, d, hp, max: hp, alive: true, at: -9, v: 0, bent: false, x: p.c * CS, y: p.r * CS, w: d.w * CS, h: d.h * CS }; });
    this.x = 0; this.y = 0; this.a = 0; this.vx = 0; this.vy = 0; this.w = 0; this.m = 0; this.cx = 0; this.cy = 0;
    this.events = []; this.air = 0; this.ground = 0; this.dead = false; this.headHit = false; this.nitro = 1; this.springCd = 0; this.throttle = 0; this.skid = 0; this.rpm = 0; this.nitroOn = false; this.power = opts.power || 1; this.time = 0; this.safe = 0; this.driver = 1; this.headAt = -9; this.lost = 0; this.in = { gas: 0, brake: 0, nitro: false, jump: false };
    this.ride = 1; this.wind = 0; this.px = this.py = this.pa = this.X = this.Y = this.A = 0; this.ox = this.oy = this.oa = 0;
    this.rebuild(true); this.fuel = this.fuelMax; this.setupSprings();
  }
  live(cat) { return this.parts.filter(p => p.alive && p.d.cat === cat); }
  has(id) { return this.parts.filter(p => p.alive && p.id === id).length; }
  /** Recompute mass properties, keeping every surviving point where it is in the world. */
  rebuild(first) {
    const ocx = this.cx, ocy = this.cy; let m = 0, mx = 0, my = 0;
    const A = this.parts.filter(p => p.alive);
    const c = p => p.d.cat === 'wheel' ? [p.x + CS / 2, p.y - 0.25] : p.d.com ? [p.x + p.d.com[0], p.y + p.d.com[1]] : [p.x + p.w / 2, p.y + p.h / 2];
    for (const p of A) { const [x, y] = c(p); m += p.d.mass; mx += x * p.d.mass; my += y * p.d.mass; }
    this.cx = mx / m; this.cy = my / m; let I = 0;
    for (const p of A) { const [x, y] = c(p), dx = x - this.cx, dy = y - this.cy; const s = p.d.cat === 'wheel' ? 0.18 : (p.w * p.w + p.h * p.h) / 12; I += p.d.mass * (dx * dx + dy * dy + s); }
    this.m = m; this.I = I * 1.15 + 20;
    if (!first) { const dx = this.cx - ocx, dy = this.cy - ocy, C = Math.cos(this.a), S = Math.sin(this.a), wx = dx * C - dy * S, wy = dx * S + dy * C; this.x += wx; this.y += wy; this.px += wx; this.py += wy; this.vx -= this.w * wy; this.vy += this.w * wx; }
    let F = 0, P = 0, burn = 0, cap = 0;
    for (const p of A) { F += p.d.F || 0; P += p.d.P || 0; burn += p.d.burn || 0; cap += p.d.fuel || 0; }
    const e = (1 + 0.07 * (this.up.engine || 0)) * this.power; this.F = F * e / this.tune.gear; this.P = P * e; this.burn = burn; this.fuelMax = Math.max(1, cap * (1 + 0.09 * (this.up.fuel || 0))); if (!first) this.fuel = Math.min(this.fuel, this.fuelMax);
    this.rockets = A.filter(p => p.id === 'rocket'); this.springs = A.filter(p => p.id === 'spring'); this.wings = A.filter(p => p.id === 'wing'); this.spoilers = A.filter(p => p.id === 'spoiler'); this.balloons = A.filter(p => p.id === 'balloon'); this.gyros = A.filter(p => p.id === 'gyro').length;
    this.cab = A.find(p => p.d.cat === 'cab'); this.nimble = this.cab?.d.nimble || 0;
    const old = this.wheels || [];
    this.wheels = A.filter(p => p.d.cat === 'wheel').sort((a, b) => a.x - b.x).map(p => old.find(w => w.p === p) || { p, x: p.x + CS / 2, y: p.y + 0.06, r: p.d.r, comp: 0, spin: 0, ang: 0, pc: 0, pg: 0, Y: 0, A: 0, hit: false, slip: 0, N: 0, m: p.d.mass, Iw: 0.7 * p.d.mass * p.d.r * p.d.r });
    // Drive split: tune.drive 0 = rear only, 1 = front only.
    const n = this.wheels.length, d = this.nimble ? this.tune.drive < 0.5 ? this.tune.drive * 0.2 : 0.1 + (this.tune.drive - 0.5) * 1.8 : this.tune.drive; let sum = 0;
    this.wheels.forEach((w, i) => { const t = n > 1 ? i / (n - 1) : 0.5; w.share = Math.max(0, d < 0.5 ? 1 - t * (1 - 2 * d) : 1 - (1 - t) * (2 * d - 1)); if (w.share < 0.02) w.share = 0; sum += w.share; });
    this.wheels.forEach(w => { w.share = sum ? w.share / sum : 1 / n; });
    // Collision points: outer corners only.
    const occ = occupancy(A), pts = new Map();
    for (const p of A) { if (p.d.cat === 'wheel' || p.id === 'balloon') continue; if (p.d.hull) { p.d.hull.forEach(([x, y], i) => pts.set('h' + i, { x: p.x + x, y: p.y + y, p })); continue; } for (let i = 0; i <= p.d.w; i++) for (let j = 0; j <= p.d.h; j++) { if (p.id === 'nose' && i && j) continue; const gc = p.c + i, gr = p.r + j;
      const full = occ.has(gc + ',' + gr) && occ.has((gc - 1) + ',' + gr) && occ.has(gc + ',' + (gr - 1)) && occ.has((gc - 1) + ',' + (gr - 1)); if (!full && !pts.has(gc + ',' + gr)) pts.set(gc + ',' + gr, { x: gc * CS, y: gr * CS, p }); } }
    this.pts = [...pts.values()];
    if (this.cab) { const hd = this.cab.d.head; this.head = { x: this.cab.x + hd[0], y: this.cab.y + hd[1] }; }
    this.R = 0; for (const q of this.pts) this.R = Math.max(this.R, Math.hypot(q.x - this.cx, q.y - this.cy)); for (const w of this.wheels) this.R = Math.max(this.R, Math.hypot(w.x - this.cx, w.y - this.cy) + 1.2);
  }
  setupSprings() {
    const su = this.up.susp || 0, n = Math.max(1, this.wheels.length), g = Math.max(6, this.env.g);
    this.travel = 0.36 + 0.022 * su; const mm = this.m / n;
    this.k = mm * g / (0.34 * this.travel) * this.tune.stiff; this.c = 2 * (0.42 + 0.02 * su) * Math.sqrt(this.k * mm);
    this.brakeF = this.m * 12 * 0.95;
  }
  toWorld(lx, ly) { const C = Math.cos(this.a), S = Math.sin(this.a), dx = lx - this.cx, dy = ly - this.cy; return [this.x + dx * C - dy * S, this.y + dx * S + dy * C]; }
  /** Put the car on its wheels at track position x. */
  place(track, x) {
    this.a = Math.atan(track.slope(x)); this.vx = this.vy = this.w = 0; this.x = x; let low = 1e9;
    for (const w of this.wheels) low = Math.min(low, w.y - this.travel * 0.66 - w.r - this.cy); if (low === 1e9) low = -this.cy;
    let y = track.h(x); this.ride = -low; this.y = y - low + 0.02; for (const w of this.wheels) { w.spin = 0; w.comp = w.pc = 0.34 * this.travel; w.pg = w.ang; } this.air = 0; this.px = this.x; this.py = this.y; this.pa = this.a; this.pose(1, 0);
  }
  /** Where to draw the car between two physics steps, so motion is even whatever the frame rate. k = 0..1 through the step. */
  pose(k, dt) { const q = Math.exp(-dt * 6); this.ox *= q; this.oy *= q; this.oa *= q; this.X = this.px + (this.x - this.px) * k + this.ox; this.Y = this.py + (this.y - this.py) * k + this.oy; this.A = this.pa + (this.a - this.pa) * k + this.oa; for (const w of this.wheels) { w.Y = w.pc + (w.comp - w.pc) * k; w.A = w.pg + (w.ang - w.pg) * k; } }
  /** Put the car back on its wheels, and let the picture glide there instead of jumping. */
  rescue(track, x) { const X = this.X, Y = this.Y, A = Math.atan2(Math.sin(this.A), Math.cos(this.A)); this.place(track, x); this.ox = X - this.x; this.oy = Y - this.y; this.oa = A - this.a; this.pose(1, 0); }
  /** Chai stop: refit whatever fell off and mend the rest. Returns how many parts went back on. */
  refit(k = 1) { let n = 0; for (const p of this.parts) { if (!p.alive) { p.alive = true; n++; } p.hp = Math.min(p.max, p.hp + p.max * k); if (p.hp > p.max * 0.5) p.bent = false; } this.driver = 1; if (n) { const f = this.fuel; this.rebuild(); this.fuel = f; } return n; }
  /** Overall condition, 0 to 1. Parts that are gone count as zero. */
  get health() { let a = 0, b = 0; for (const p of this.parts) { b += p.max; if (p.alive) a += Math.max(0, p.hp); } return b ? a / b : 1; }
  impulse(px, py, jx, jy) { this.vx += jx / this.m; this.vy += jy / this.m; this.w += ((px - this.x) * jy - (py - this.y) * jx) / this.I; }
  /* How heavy the vehicle feels, in m/s2. Plain gravity makes every small crest a take-off and every big jump a balloon ride, so, as in most good driving games, it changes through a jump:
     1. over an ordinary crest the suspension pulls the vehicle after the ground; only lips built for it throw it into the air
     2. going up and over the top it is light, which is the fun part
     3. coming down it gets heavier, so landings are crisp, and far above the ground heavier still, so no jump drags on */
  weight(track, input) {
    const E = this.env, g = E.g; if (this.air <= 0) return g; const h = this.y - this.ride - track.h(this.x);
    if (this.air < 0.35 && h < 0.9 && this.springCd < 1.1 && !this.nitroOn && !track.lip(this.x)) return g + (E.hold ?? 13) * (1 - Math.max(0, h) / 0.9);
    return g * (1 + clamp(-this.vy / 5, 0, 1) * (E.fall ?? 0.3) + clamp((h - 3) * 0.07, 0, 0.7));
  }
  forward() { return this.vx * Math.cos(this.a) + this.vy * Math.sin(this.a); }

  step(track, input, dt = DT) {
    this.time += dt; this.px = this.x; this.py = this.y; this.pa = this.a; const E = this.env, C = Math.cos(this.a), S = Math.sin(this.a), m = this.m; this._track = track;
    let gas = this.dead ? 0 : input.gas, brake = this.dead ? 0 : input.brake;
    const hasFuel = this.fuel > 0; if (!hasFuel) gas = 0;
    const fwd = this.vx * C + this.vy * S, sp = Math.hypot(this.vx, this.vy);
    this.vy -= this.weight(track, input) * dt;
    if (E.gust) { const w = this.wind = gust(this.time) * E.gust; this.vx += w * dt * (this.air > 0 ? 1 : 0.45); }
    // Aero
    if (E.air) { const q = E.air * dt / m, dr = 1.1 * sp * q; this.vx -= this.vx * dr; this.vy -= this.vy * dr;
      for (const w of this.wings) if (sp > 4) { const [px, py] = this.toWorld(w.x + w.w / 2, w.y + w.h / 2); const aoa = Math.asin(clamp((C * this.vy - S * this.vx) / sp, -1, 1)); let cl = clamp(0.55 - 2.2 * aoa, -0.5, 1.5); if (Math.abs(aoa) > 0.75 || fwd < 0) cl *= 0.2; const L = Math.min(9 * sp * cl, m * E.g / Math.max(4, sp) * 1.1) * E.air * dt; this.impulse(px, py, -this.vy * L, this.vx * L); this.w *= 1 - 0.6 * dt; }
      for (const s of this.spoilers) { const [px, py] = this.toWorld(s.x + 0.25, s.y + 0.4); const L = 4.5 * fwd * Math.abs(fwd) * E.air * dt; if (fwd > 0) this.impulse(px, py, S * L, -C * L); }
      for (const b of this.balloons) { const [px, py] = this.toWorld(b.x + 0.25, b.y + 2.2); this.impulse(px, py, -this.vx * 9 * dt, 2100 * E.air * dt); } }
    // Rockets
    this.nitroOn = !this.dead && input.nitro && this.rockets.length > 0 && this.nitro > 0;
    if (this.nitroOn) { this.nitro = Math.max(0, this.nitro - dt / 2.4); for (const r of this.rockets) { const [px, py] = this.toWorld(r.x, r.y + 0.25), T = r.d.thrust * dt; this.impulse(px, py, C * T, S * T); } }
    else this.nitro = Math.min(1, this.nitro + dt * 0.022);
    // Jump springs
    this.springCd -= dt;
    if (input.jump && !this.dead && this.springs.length && this.springCd <= 0 && this.ground > 0) { this.springCd = 1.5; const J = m * Math.sqrt(E.g) * 1.75 / Math.sqrt(this.springs.length); for (const s of this.springs) { const [px, py] = this.toWorld(s.x + 0.25, s.y); this.impulse(px, py, -S * J * 0.6, C * J); } this.events.push({ t: 'jump' }); }

    // Wheels
    let hits = 0, maxSlip = 0, rev = false; const reversing = brake > 0 && gas === 0 && fwd < 1 && hasFuel, thr = gas - (reversing ? brake * 0.5 : 0);
    const braking = brake > 0 && !reversing; const nw = this.wheels.length || 1, vtop = 33 * this.tune.gear; let surfV = 0;
    const gripK = E.grip * (1 + 0.05 * (this.up.grip || 0)) * (E.patch && this.ground > 0 && track.onIce(this.x) ? E.patch : 1), puff = (E.thin ? 1 - E.thin * clamp(this.x / track.len, 0, 1) : 1) * Math.min(1, Math.sqrt(E.g / 9)), pool = track.fords.length ? track.ford(this.x) : -1e9; // thin air and low gravity both ask for a gentler engine
    for (const w of this.wheels) {
      w.pc = w.comp; w.pg = w.ang; const spin0 = w.spin, sv = w.spin * w.r; surfV += Math.abs(sv) / nw;
      if (thr) { const lim = thr > 0 ? 1 - sv / vtop : 1 + sv / (vtop * 0.35); if (lim > 0) { const f = Math.min(this.F, this.P / Math.max(3, Math.abs(sv))) * w.share * thr * Math.min(1, lim * 4) * puff; w.spin += f * w.r * dt / w.Iw; } }
      else w.spin -= w.spin * 0.25 * dt;
      // Find how far the strut must compress for the tyre to just touch.
      const T = this.travel, bx = w.x - this.cx, by = w.y - this.cy; let s = Math.max(0, w.comp - 5 * dt), hx, hy, nx = 0, ny = 1, d = 0, hit = false, up = C;
      for (let k = 0; k < 3; k++) {
        const ly = by - T + s; hx = this.x + bx * C - ly * S; hy = this.y + bx * S + ly * C;
        const c = this.circle(track, hx, hy, w.r); d = c.d; if (d <= 0) break; hit = true; nx = c.nx; ny = c.ny; up = -S * nx + C * ny;
        if (up < 0.25) break; s += d / up; if (s > T) { s = T; const l2 = by; hx = this.x + bx * C - l2 * S; hy = this.y + bx * S + l2 * C; const c2 = this.circle(track, hx, hy, w.r); d = c2.d; if (d > 0) { nx = c2.nx; ny = c2.ny; } break; } d = 0;
      }
      w.comp = s; w.hit = hit; w.N = 0; w.slip = 0; w.hx = hx; w.hy = hy;
      if (hit) {
        hits++; const px = hx - nx * w.r, py = hy - ny * w.r, rx = px - this.x, ry = py - this.y;
        let vX = this.vx - this.w * ry, vY = this.vy + this.w * rx, vn = vX * nx + vY * ny; const rn = rx * ny - ry * nx, im = 1 / m + rn * rn / this.I;
        let N = 0;
        if (up >= 0.25) { N = Math.max(0, this.k * s + clamp(-vn / Math.max(0.5, up), -6, 14) * this.c) * dt; N = Math.min(N, m * 60 * dt); }
        if (!w.was && -vn > 2) this.events.push({ t: 'touch', v: -vn, x: px, y: py });
        if (d > 0.001) { const j = Math.max(0, (-vn * 1.05 + Math.min(4, d * 0.12 / dt)) / im); if (j > N) { if (-vn > 9) this.damage(w.p, -vn - 1.5, 0.6, px, py); N = j; } }
        this.impulse(px, py, nx * N, ny * N);
        // Friction
        const tx = ny, ty = -nx; vX = this.vx - this.w * ry; vY = this.vy + this.w * rx; const vt = vX * tx + vY * ty, rt = rx * ty - ry * tx, imt = 1 / m + rt * rt / this.I;
        const gm = (w.p.d.on && w.p.d.on[E.surf]) || 1, mu = w.p.d.grip * gm * gripK;
        if (braking) { const lim = Math.min(mu * N, this.brakeF / nw * dt); const J = clamp(-vt / imt, -lim, lim); this.impulse(px, py, tx * J, ty * J); w.spin = vt / w.r * 0.25; w.slip = Math.abs(vt) > 2 ? vt * 0.5 : 0; }
        else { const slip = vt - w.spin * w.r; const J = clamp(-slip / (imt + w.r * w.r / w.Iw), -mu * N, mu * N); this.impulse(px, py, tx * J, ty * J); w.spin -= J * w.r / w.Iw; w.slip = vt - w.spin * w.r; const roll = (E.surf === 'sand' || E.surf === 'mud' ? 0.03 : 0.012) * N; const jr = clamp(-vt / imt, -roll, roll); this.impulse(px, py, tx * jr, ty * jr); }
        w.N = N / dt; w.px = px; w.py = py; w.nx = nx; w.ny = ny; if (Math.abs(w.slip) > Math.abs(maxSlip)) maxSlip = w.slip;
      } else { if (braking) w.spin -= w.spin * Math.min(1, 9 * dt); }
      if (pool > -1e8) { const deep = clamp(pool - (hy - w.r), 0, 1.1); if (deep > 0) { const q = deep * 0.85 * dt / nw; this.vx -= this.vx * q; this.vy -= this.vy * q * 2; w.spin -= w.spin * deep * 0.5 * dt; } if (deep > 0.1 && !w.wet && sp > 3) this.events.push({ t: 'splash', v: sp, x: hx, y: pool }); w.wet = deep > 0.1; w.deep = deep; w.pool = pool; } else w.deep = w.wet = 0;
      w.was = hit; if (!hit) this.w -= -w.Iw * (w.spin - spin0) / this.I * 0.35;
      w.ang += w.spin * dt;
    }
    this.skid = maxSlip;
    // Air control
    const airborne = hits === 0; const ctl = (gas ? 1 : 0) - (brake ? 1 : 0);
    if (airborne) { const al = clamp(3300 / this.I * 1.9, 3.2, 8) * (1 + 0.55 * this.gyros) * (this.nimble || 1); if (ctl) this.w += ctl * al * dt; this.w -= this.w * (ctl ? 0.55 : (this.nimble ? 3 : 1.5) + this.gyros) * dt; const mx = 7 + this.gyros + (this.nimble ? 1 : 0); this.w = clamp(this.w, -mx, mx); }
    // A rider shifts their weight: the front wheel comes up and stays up, but the bike does not loop over, and hard braking does not throw them over the bars
    else if (this.nimble && hits && hits < nw) { let e = this.a - Math.atan(track.slope(this.x)); e = Math.atan2(Math.sin(e), Math.cos(e)); const over = Math.abs(e) - 0.3; if (over > 0 && Math.abs(e) < 1.5) { const s = Math.sign(e); this.w -= (s * Math.min(over, 0.5) * 75 + Math.max(0, this.w * s) * s * 9) * dt; } }
    // Bodywork contacts
    let scrape = 0;
    if (this.y - this.R < Math.max(track.h(this.x), track.h(this.x - this.R), track.h(this.x + this.R)) + 0.1) {
      const c2 = Math.cos(this.a), s2 = Math.sin(this.a);
      for (const q of this.pts) { const dx = q.x - this.cx, dy = q.y - this.cy, rx = dx * c2 - dy * s2, ry = dx * s2 + dy * c2, px = this.x + rx, py = this.y + ry; const pen0 = track.h(px) - py; if (pen0 <= 0) continue;
        const sl = track.slope(px), l = 1 / Math.hypot(1, sl), nx = -sl * l, ny = l, pen = pen0 * l; const vX = this.vx - this.w * ry, vY = this.vy + this.w * rx, vn = vX * nx + vY * ny, rn = rx * ny - ry * nx, im = 1 / m + rn * rn / this.I;
        const j = Math.max(0, (-vn * 1.12 + Math.min(3, pen * 0.1 / dt)) / im); if (j <= 0) continue; this.impulse(px, py, nx * j, ny * j); scrape = Math.max(scrape, sp);
        const tx = ny, ty = -nx, vt = (this.vx - this.w * ry) * tx + (this.vy + this.w * rx) * ty, rt = rx * ty - ry * tx, jt = clamp(-vt / (1 / m + rt * rt / this.I), -0.42 * j, 0.42 * j); this.impulse(px, py, tx * jt, ty * jt);
        if (-vn > 5) { this.damage(q.p, -vn, 1, px, py); if (this._dirty) break; } }
      if (this.head && !this.dead) { const [px, py] = this.toWorld(this.head.x, this.head.y), pen = track.h(px) - py; if (pen > 0) this.bump(track, px, py, pen, m); }
    }
    this.scrape = scrape; this.contact = scrape > 0;
    // Integrate
    this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.w * dt;
    if (this._dirty) { this._dirty = false; this.rebuild(); }
    // Timers
    if (hits || scrape) { if (this.air > 0.25) this.events.push({ t: 'land', air: this.air, hits, n: this.wheels.length }); this.air = 0; this.ground = 0.12; } else { this.air += dt; this.ground = Math.max(0, this.ground - dt); }
    this.hits = hits; this.throttle += ((Math.abs(thr)) - this.throttle) * Math.min(1, 10 * dt); this.rpm += (Math.min(1, surfV / vtop * 1.5) - this.rpm) * Math.min(1, 9 * dt);
    if (!this.opts.freeFuel && !this.dead) this.fuel = Math.max(0, this.fuel - (0.5 + Math.abs(thr) * this.burn * THIRST) * dt);
  }
  circle(track, x, y, r) { // deepest contact between a disc and the ground
    let best = 1e9, bx = 0, by = 0; const top = Math.max(track.h(x - r), track.h(x), track.h(x + r)); if (y - r > top + 0.15) { CT.d = -1; CT.nx = 0; CT.ny = 1; return CT; }
    for (let i = -4; i <= 4; i++) { const px = x + r * i * 0.25, py = track.h(px), dx = x - px, dy = y - py, q = dx * dx + dy * dy; if (q < best) { best = q; bx = px; by = py; } }
    let sl = track.slope(bx), l = 1 / Math.hypot(1, sl); const dist = ((x - bx) * -sl + (y - by)) * l; CT.d = r - dist; CT.nx = -sl * l; CT.ny = l; return CT;
  }
  /* One landing is one hit. Every corner of a part touches the ground on several steps in a row, so within a quarter of a second
     only the hardest contact counts. Below SAFE m/s nothing is hurt at all: that covers every clean landing. */
  damage(p, v, k, x, y) {
    const same = this.time - p.at < 0.25; if (!same || v > p.v + 1) this.events.push({ t: 'hit', v, x, y, p }); if (this.opts.tough || !p.alive) return;
    const cost = u => Math.pow(Math.max(0, u - SAFE), 1.35) * 8 * k; let c = cost(v); if (same) { if (v <= p.v) return; c -= cost(p.v); } p.at = this.time; p.v = v; if (!c) return; p.hp -= c;
    if (p.hp > 0) return; if (this.time < this.safe) { p.hp = 1; return; }
    // a part that holds others bends before it breaks, so one bad landing cannot take half the vehicle
    if (!p.bent && (p === this.cab || p.d.cat === 'body' || p.d.cat === 'wheel')) { p.bent = true; p.hp = p.max * 0.4; this.safe = this.time + 0.5; this.events.push({ t: 'bend', p, x, y }); return; }
    this.safe = this.time + 0.9; this.breakPart(p, x, y);
  }
  /** The driver's head touches the ground. A knock hurts, a second hard one ends the run. */
  bump(track, px, py, pen, m) {
    const sl = track.slope(px), l = 1 / Math.hypot(1, sl), nx = -sl * l, ny = l, rx = px - this.x, ry = py - this.y, vn = (this.vx - this.w * ry) * nx + (this.vy + this.w * rx) * ny, rn = rx * ny - ry * nx, j = Math.max(0, (-vn * 1.1 + Math.min(3, pen * l * 24)) / (1 / m + rn * rn / this.I)); this.impulse(px, py, nx * j, ny * j);
    if (this.time - this.headAt > 0.45) { this.headAt = this.time; this.headHit = true; this.driver -= (this.cab.d.helm || 1) * (0.3 + Math.max(0, -vn - 2.5) * 0.075) / (1 + 0.08 * (this.up.armour || 0)); this.events.push({ t: 'head', x: px, y: py, v: -vn }); if (this.driver <= 0) this.kill('head'); }
  }
  breakPart(p, x, y) {
    if (!p.alive) return; if (p === this.cab) { if (!this.dead) this.kill('cab'); return; }
    const lose = [p]; p.alive = false; p.hp = 0; const A = this.parts.filter(q => q.alive), ok = connectedToCab(A); A.forEach((q, i) => { if (!ok.has(i)) { q.alive = false; lose.push(q); } });
    for (const q of lose) { const w = this.wheels.find(w => w.p === q); const [wx, wy] = w && w.hx !== undefined ? [w.hx, w.hy] : this.toWorld(q.x + q.w / 2, q.y + q.h / 2); this.events.push({ t: 'break', p: q, x: wx, y: wy, a: this.a, vx: this.vx - this.w * (wy - this.y), vy: this.vy + this.w * (wx - this.x), w: this.w }); }
    this.lost += lose.length; this._dirty = true;
  }
  kill(why) { if (this.opts.tough || this.dead) return; this.dead = true; this.events.push({ t: 'crash', why }); }
}

/** Wind: calm, then a push that builds and fades, first from behind, next from ahead. -1 to 1. */
export const gust = t => { const q = Math.sin(t * 0.55) * 1.7; return Math.sign(q) * Math.max(0, Math.abs(q) - 0.75); };

/** Simple driver used by the rival and the title screen. */
export function drive(car, track, st) {
  const look = car.x + 1 + car.vx * 0.35, target = Math.atan(track.slope(car.air > 0.1 ? look + 2 : car.x + 0.8)); let e = car.a - target; e = Math.atan2(Math.sin(e), Math.cos(e)) + car.w * 0.22;
  const i = { gas: 1, brake: 0, nitro: false, jump: false };
  if (car.air > 0.08) { i.gas = e < -0.18 ? 1 : 0; i.brake = e > 0.18 ? 1 : 0; }
  else if (e > 0.62) i.gas = 0; else if (e > 0.42) i.gas = 0.5;
  if (car.vx > (st.vmax || 21)) i.gas = 0; if (car.vx < 5 && track.slope(car.x + 2) > 0.35 && Math.abs(e) < 0.4) i.nitro = true;
  return i;
}
