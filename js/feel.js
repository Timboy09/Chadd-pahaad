// Input, haptics and sound: everything between the player's hands and ears and the game.
import { Native } from './native.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---- Input ---------------------------------------------------------------------------
export class Input {
  constructor() {
    this.k = new Set(); this.t = { gas: 0, brake: 0, nitro: 0, jump: 0 }; this.edge = {}; this.on = {}; this.enabled = false; this.pad = null; this.prev = [];
    const K = { ArrowRight: 'gas', KeyD: 'gas', ArrowLeft: 'brake', KeyA: 'brake', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' }, A = { KeyC: 'camera', KeyR: 'restart', KeyP: 'pause', Escape: 'pause' };
    addEventListener('keydown', e => { if (!this.enabled) return; const c = K[e.code]; if (c) { e.preventDefault(); if (!e.repeat) { this.k.add(c); if (c === 'jump') this.edge.jump = 1; } } else if (A[e.code] && !e.repeat) { e.preventDefault(); this.on[A[e.code]]?.(); } });
    addEventListener('keyup', e => { const c = K[e.code]; if (c) this.k.delete(c); }); addEventListener('blur', () => this.clear());
  }
  clear() { this.k.clear(); for (const k in this.t) this.t[k] = 0; this.edge = {}; document.querySelectorAll('.pedal.on,.act.on').forEach(e => e.classList.remove('on')); }
  /** Bind a DOM element as an analogue-free pedal. Sliding a finger off releases it. */
  pedal(el, name, tap) {
    const ids = new Set(), set = () => { const on = ids.size > 0; if (on && !this.t[name]) { tap?.(name); if (name === 'jump') this.edge.jump = 1; } this.t[name] = on ? 1 : 0; el.classList.toggle('on', on); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { } ids.add(e.pointerId); set(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { ids.delete(e.pointerId); set(); }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** Embedded pages may be refused gamepad access, and then the call throws. Never let that reach the game loop. */
  findPad() { if (this.noPad) return null; try { return [...(navigator.getGamepads?.() || [])].find(q => q && q.connected) || null; } catch { this.noPad = true; return null; } }
  read() {
    let g = this.t.gas || (this.k.has('gas') ? 1 : 0), b = this.t.brake || (this.k.has('brake') ? 1 : 0), n = !!this.t.nitro || this.k.has('nitro'), j = !!this.edge.jump; this.edge.jump = 0;
    const p = this.pad = this.findPad();
    if (p) { const v = i => p.buttons[i]?.value || 0, now = p.buttons.map(q => q.pressed), hit = i => now[i] && !this.prev[i]; g = Math.max(g, v(7), p.axes[0] > 0.35 ? p.axes[0] : 0); b = Math.max(b, v(6), p.axes[0] < -0.35 ? -p.axes[0] : 0); n ||= !!(now[2] || now[5]); if (hit(0)) j = true; if (this.enabled) { if (hit(3)) this.on.camera?.(); if (hit(9)) this.on.pause?.(); if (hit(8)) this.on.restart?.(); } this.prev = now; }
    return { gas: g, brake: b, nitro: n, jump: j };
  }
}

// ---- Haptics -------------------------------------------------------------------------
// Phones: navigator.vibrate has no strength control, so strength becomes pulse length and spacing.
// Gamepads: dual-rumble, low motor for weight, high motor for texture.
const SHOT = { // [pattern ms], pad strong, pad weak, pad ms, priority
  tap: [[8], 0, 0.25, 30, 1], snap: [[14, 26, 9], 0.25, 0.7, 70, 2], lift: [[7], 0, 0.3, 30, 1], bad: [[26, 40, 26], 0.4, 0.2, 120, 2], bin: [[6, 22, 6, 22, 6], 0.1, 0.4, 80, 2], buy: [[12, 40, 12, 40, 30], 0.3, 0.6, 180, 3], go: [[18, 46, 44], 0.6, 0.5, 170, 3], stone: [[46, 60, 12], 0.8, 0.4, 130, 4],
  coin: [[5], 0, 0.22, 25, 0], fuel: [[18, 30, 34], 0.35, 0.5, 130, 3], trick: [[16, 34, 16, 34, 42], 0.4, 0.9, 240, 4], jump: [[34], 0.8, 0.4, 90, 4], snapoff: [[60, 26, 32, 22, 14], 1, 1, 260, 6], crash: [[130, 40, 80, 40, 46, 40, 22], 1, 1, 620, 9], win: [[40, 60, 40, 60, 40, 60, 160], 0.7, 1, 800, 9], stall: [[70, 90, 40], 0.5, 0.1, 260, 5],
};
// Terrain texture: metres between ticks, tick ms, irregularity, pad motors
const GRAIN = { grass: [1.5, 7, 0.4, 0.1, 0.16], sand: [0.8, 5, 0.1, 0.16, 0.06], mud: [2.1, 13, 0.8, 0.3, 0.05], snow: [0.65, 4, 0.15, 0.03, 0.2], dust: [3.4, 9, 0.3, 0.18, 0.05], rock: [2.6, 6, 0.75, 0.24, 0.3], bridge: [0.62, 9, 0, 0.2, 0.42] };
export class Haptics {
  constructor() { this.level = 1; this.lock = 0; this.pri = 0; this.d = 0; this.next = 1; this.acc = 0; this.log = null; this.phone = Native.on || typeof navigator !== 'undefined' && 'vibrate' in navigator; this.pad = null; }
  /** p = on/off times, a = how hard, 0..1. The Android app can set real motor strength; browsers only know on and off. */
  _v(p, a = 0.5) { this.log?.push(p); if (Native.on) { const lv = clamp(a * this.level, 0.02, 1) * 255; Native.vibrate([0, ...p.map((v, i) => i % 2 ? v : Math.max(Native.amp ? 12 : 5, v))], [0, ...p.map((v, i) => i % 2 ? 0 : lv * (1 - i * 0.06))]); return; } if (this.phone) try { navigator.vibrate(p); } catch { } }
  _r(s, w, ms) { const a = this.pad?.vibrationActuator; if (a?.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(s * this.level, 0, 1), weakMagnitude: clamp(w * this.level, 0, 1) }).catch(() => { }); }
  shot(n, k = 1) { if (!this.level) return; const [p, s, w, ms, pri] = SHOT[n], now = performance.now(); if (now < this.lock && pri < this.pri) return; const q = p.map((v, i) => i % 2 ? v : Math.max(3, Math.round(v * k * this.level))); this.pri = pri; this.lock = now + q.reduce((a, b) => a + b, 0); this._v(q, 0.25 + Math.max(s, w * 0.6) * k * 0.75); this._r(s * k, w * k, ms); }
  /** Landing: harder hits last longer and get an echo from the suspension rebound. */
  land(v) { if (!this.level || v < 2.2) return; const k = clamp((v - 2) / 9, 0.08, 1), now = performance.now(); if (now < this.lock && this.pri > 5) return; const p = k > 0.4 ? [Math.round(18 + 60 * k * this.level), 45, Math.round(8 + 18 * k * this.level)] : [Math.round(8 + 40 * k * this.level)]; this.pri = 5; this.lock = now + p.reduce((a, b) => a + b, 0); this._v(p, 0.3 + 0.7 * k); this._r(0.25 + 0.75 * k, 0.4 * k, 90 + 180 * k); }
  /** Called every frame while driving. */
  drive(dt, car, surf, input) {
    if (!this.level) return; this.pad = input.pad; const now = performance.now(), free = now >= this.lock; if (car.dead) return; const sp = Math.abs(car.vx), G = GRAIN[surf];
    if (car.hits) this.d += Math.hypot(car.vx, car.vy) * dt; this.acc += dt; const nitro = car.nitroOn, spin = clamp(Math.abs(car.skid) / 14, 0, 1);
    if (this.acc > 0.075) { this.acc = 0; let s = 0, w = 0; if (car.hits) { s += G[3] * clamp(sp / 14, 0, 1); w += G[4] * clamp(sp / 14, 0, 1); } if (nitro) { s += 0.35; w += 0.65; } w += spin * 0.45; if (car.contact && sp > 2) { s += 0.4; w += 0.4; } if (s + w > 0.04 && free) this._r(s, w, 100);
      if (free && this.phone) { if (nitro) { this._v([Math.round(22 * this.level), 10, Math.round(16 * this.level)], 0.55); return; } if (car.contact && sp > 2) { this._v([Math.round((10 + Math.random() * 18) * this.level)]); return; } if (spin > 0.35) { this._v([Math.round(12 * spin * this.level + 3)], 0.2 + spin * 0.5); return; } } }
    if (free && this.d > this.next && !nitro) { this.d = 0; this.next = G[0] * (1 + (Math.random() - 0.5) * 2 * G[2]) * (1 + sp / 22); if (sp > 1.5) this._v([Math.max(3, Math.round(G[1] * this.level * (0.7 + sp / 30)))], 0.12 + (G[3] + G[4]) * clamp(sp / 16, 0.3, 1.2)); }
  }
  stop() { if (Native.on) Native.stop(); else if (this.phone) try { navigator.vibrate(0); } catch { } }
}

// ---- Sound (all synthesised) ---------------------------------------------------------
const VOICE = { bike: [64, 'sawtooth', 'square', 2.01, 2300],  petrol: [46, 'sawtooth', 'square', 0.5, 900], scoot: [88, 'square', 'sawtooth', 0.5, 1500], diesel: [31, 'sawtooth', 'square', 0.5, 620], electric: [150, 'sine', 'triangle', 2.01, 2600], turbine: [210, 'sine', 'sawtooth', 1.5, 2400] };
export class Sound {
  constructor() { this.c = null; this.vol = 1; this.music = 0.6; this.loud = 1; this.step = 0; this.playing = false; }
  start() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; let c; try { c = this.c = new X(); } catch { return; }
    this.out = c.createDynamicsCompressor(); this.master = c.createGain(); this.master.gain.value = this.vol; this.out.connect(this.master).connect(c.destination); this.sfx = c.createGain(); this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(this.out);
    const n = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(); return { b, g }; };
    this.wind = loop('bandpass', 500, 0.6); this.dirt = loop('bandpass', 260, 0.9); this.jet = loop('bandpass', 900, 0.7);
    const e = this.eng = { a: c.createOscillator(), b: c.createOscillator(), f: c.createBiquadFilter(), g: c.createGain(), am: c.createOscillator(), ag: c.createGain(), mix: c.createGain() }; e.g.gain.value = 0; e.f.type = 'lowpass'; e.f.Q.value = 1.5; e.mix.gain.value = 0.7; e.a.connect(e.mix); e.b.connect(e.mix); e.mix.connect(e.f).connect(e.g).connect(this.sfx); e.am.connect(e.ag).connect(e.mix.gain); e.ag.gain.value = 0.25; e.a.start(); e.b.start(); e.am.start(); this.voice('petrol'); this.at = c.currentTime + 0.1;
  }
  setVol(v) { this.vol = v; if (this.c) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  voice(v) { this.v = VOICE[v] || VOICE.petrol; if (this.c) { this.eng.a.type = this.v[1]; this.eng.b.type = this.v[2]; } }
  engine(on, rpm = 0, thr = 0, sp = 0, dirt = 0, jet = 0) {
    if (!this.c) return; const t = this.c.currentTime, e = this.eng, v = this.v, set = (p, x) => p.setTargetAtTime(x, t, 0.05); const f = v[0] * (0.8 + rpm * 2.7 + thr * 0.25); set(e.a.frequency, f); set(e.b.frequency, f * v[3]); set(e.am.frequency, f * 0.25); set(e.f.frequency, v[4] * (0.35 + thr * 0.8 + rpm * 0.6)); set(e.g.gain, on ? 0.075 + thr * 0.1 : 0); set(this.wind.g.gain, on ? clamp((sp - 8) / 30, 0, 0.3) : 0); set(this.wind.b.frequency, 300 + sp * 32); set(this.dirt.g.gain, on ? clamp(dirt, 0, 0.5) : 0); set(this.jet.g.gain, on ? jet * 0.5 : 0); set(this.mus.gain, this.playing ? this.music * 0.5 * this.loud : 0);
  }
  tone(f, t = 0.15, type = 'sine', g = 0.2, f2 = f, when = 0, dst = this.sfx) { if (!this.c) return; const c = this.c, s = c.currentTime + when, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), s + t); a.gain.setValueAtTime(0.0001, s); a.gain.exponentialRampToValueAtTime(g, s + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(a).connect(dst); o.start(s); o.stop(s + t + 0.02); }
  noise(t, f, g, q = 1, when = 0, type = 'bandpass', dst = this.sfx) { if (!this.c) return; const c = this.c, s = c.currentTime + when, b = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); b.buffer = this.nb; l.type = type; l.frequency.value = f; l.Q.value = q; a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(0.0001, s + t); b.connect(l).connect(a).connect(dst); b.start(s, Math.random()); b.stop(s + t + 0.02); }
  play(n, k = 1) {
    if (!this.c) return; switch (n) {
      case 'coin': this.cn = performance.now() - (this.cl || 0) < 500 ? Math.min(9, (this.cn || 0) + 1) : 0; this.cl = performance.now(); { const f = 880 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.cn] / 12); this.tone(f, 0.09, 'triangle', 0.13); this.tone(f * 1.5, 0.22, 'triangle', 0.11, f * 1.5, 0.05); } break;
      case 'land': this.tone(95, 0.2 + k * 0.12, 'sine', 0.25 + 0.45 * k, 34); this.noise(0.14, 320, 0.25 * k + 0.05, 0.8); break;
      case 'splash': this.noise(0.2 + k * 0.35, 700, 0.14 + 0.4 * k, 0.5); this.noise(0.5 + k * 0.3, 3200, 0.05 + 0.13 * k, 0.6, 0.05); this.tone(210, 0.16, 'sine', 0.12 + 0.2 * k, 70); break;
      case 'gust': this.noise(1.3, 520, 0.16 * k, 1.4); this.noise(1.1, 900, 0.07 * k, 2, 0.1); break;
      case 'snap': this.tone(420, 0.06, 'square', 0.12, 240); this.tone(1500, 0.05, 'triangle', 0.14, 900, 0.03); this.noise(0.05, 2600, 0.2, 2); break; case 'lift': this.tone(500, 0.07, 'triangle', 0.12, 760); break; case 'bad': this.tone(170, 0.16, 'square', 0.12, 120); break; case 'bin': this.noise(0.18, 900, 0.25, 1); this.tone(300, 0.15, 'triangle', 0.12, 110); break; case 'tap': this.tone(620, 0.04, 'triangle', 0.09, 520); break;
      case 'go': for (const [w, t] of [[0, 0.11], [0.17, 0.3]]) for (const f of [349, 440, 523]) this.tone(f, t, 'sawtooth', 0.05, f * 0.985, w); this.noise(0.06, 900, 0.14, 1); break; case 'stone': this.tone(120, 0.22, 'sine', 0.45, 42); this.noise(0.1, 420, 0.28, 0.8); break;
      case 'buy': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.15, f, i * 0.07)); break; case 'fuel': this.tone(260, 0.3, 'sine', 0.22, 620); this.tone(390, 0.3, 'sine', 0.16, 900, 0.1); break;
      case 'trick': [587, 740, 880, 1175].forEach((f, i) => this.tone(f, 0.22, 'square', 0.055, f, i * 0.06)); this.dhol(0, 1); this.dhol(1, 1, 0.12); break; case 'jump': this.tone(130, 0.3, 'triangle', 0.35, 620); this.noise(0.1, 1200, 0.15); break;
      case 'break': this.noise(0.35, 1700, 0.5, 0.7); this.tone(240, 0.25, 'sawtooth', 0.2, 60); this.tone(1900, 0.3, 'triangle', 0.1, 1400, 0.05); break; case 'crash': this.noise(0.9, 500, 0.9, 0.5); this.tone(110, 0.7, 'sawtooth', 0.4, 28); [0.12, 0.3, 0.42].forEach(w => this.noise(0.12, 2600, 0.25, 2, w)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 0.35, 'triangle', 0.18, f, i * 0.13); this.dhol(i % 2, 1, i * 0.13); }); break; case 'stall': this.tone(150, 0.7, 'sawtooth', 0.14, 36); break; case 'bell': [1320, 1980].forEach((f, i) => this.tone(f, 0.8, 'sine', 0.13, f, i * 0.09)); break; }
  }
  dhol(k, g = 1, w = 0, d = this.sfx) { if (k === 0) { this.tone(125, 0.24, 'sine', 0.5 * g, 52, w, d); this.noise(0.03, 500, 0.15 * g, 1, w, 'bandpass', d); } else { this.tone(330, 0.07, 'triangle', 0.18 * g, 250, w, d); this.noise(0.05, 2100, 0.2 * g, 1.6, w, 'bandpass', d); } }
  /** Folk loop: chaal beat on dhol, tumbi riff over the top. Call often. */
  tick(heat = 0.5) {
    if (!this.c || !this.playing) { if (this.c) this.at = this.c.currentTime + 0.05; return; } const q = 60 / (98 + heat * 16) / 4, D = this.mus; while (this.at < this.c.currentTime + 0.18) { const w = Math.max(0, this.at - this.c.currentTime), s = this.step % 16, bar = (this.step / 16 | 0) % 8; if ([0, 3, 6, 8, 11, 14].includes(s)) this.dhol(0, 0.9, w, D); if ([2, 4, 5, 7, 10, 12, 13, 15].includes(s)) this.dhol(1, s % 4 === 0 ? 0.9 : 0.5, w, D);
      if (bar > 1 || heat > 0.6) { const r = [[0, 0, 7, 0, 5, 0, 3, 5, 0, 0, 7, 0, 10, 7, 5, 3], [0, 0, 7, 0, 5, 0, 3, 0, 3, 3, 5, 3, 0, 0, -2, 0]][bar % 2][s]; if (s % 2 === 0 || heat > 0.45) { const f = 293.66 * Math.pow(2, r / 12); this.tone(f, 0.13, 'sawtooth', 0.1, f, w, D); this.tone(f * 2, 0.1, 'triangle', 0.09, f * 2, w, D); } } if (s === 0 && bar % 2 === 0) this.tone(73.4, q * 14, 'triangle', 0.16, 73.4, w, D); this.at += q * (s % 2 ? 0.88 : 1.12); this.step++; }
  }
  quiet(v) { if (this.c) this.master.gain.setTargetAtTime(v ? 0 : this.vol, this.c.currentTime, 0.04); }
}
