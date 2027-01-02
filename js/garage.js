// The workshop: a 3-D grid you snap parts onto with a finger, mouse or keyboard.
import { T, gfx, Kit, canvasTex, noiseTex, dispose } from './gfx.js';
import { U } from './shade.js';
import { studio } from './swiftcar.js';
import { PARTS, CS, GRID_W, GRID_H, isWheel, placeError } from './parts.js';
import { analyse } from './physics.js';

export class Garage {
  constructor(app) {
    this.app = app; this.parts = []; this.hist = []; this.held = null; this.tool = null; this.sel = -1; this.mode = 'build'; this.yaw = 0; this.t = 0; this.floor = -0.6; this.pop = 0;
    const s = this.scene = new T.Scene(); s.fog = null; if (!app.swift) { const key = new T.DirectionalLight(0xfff0dc, 2.7); key.position.set(-1, 7, 8); key.target.position.set(2.7, 0.8, 0); s.add(new T.HemisphereLight(0xe8f2ff, 0x2a3036, 0.45), key, key.target); }
    this.room = new T.Group(); s.add(this.room); this.build();
    // grid
    const pts = []; for (let i = 0; i <= GRID_W; i++) pts.push(i * CS, 0, 0, i * CS, GRID_H * CS, 0); for (let j = 0; j <= GRID_H; j++) pts.push(0, j * CS, 0, GRID_W * CS, j * CS, 0); const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this.grid = new T.LineSegments(gg, new T.LineBasicNodeMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.2 })); this.grid.position.z = -0.75; s.add(this.grid);
    this.cells = []; for (let i = 0; i < 8; i++) { const m = new T.Mesh(new T.PlaneGeometry(CS * 0.94, CS * 0.94), new T.MeshBasicNodeMaterial({ color: 0x35e07a, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false })); m.visible = false; m.renderOrder = 8; s.add(m); this.cells.push(m); }
    const cm = canvasTex(128, 128, g => { g.translate(64, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#ffc21a' : '#15181c'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 52, i * 1.5708, (i + 1) * 1.5708); g.fill(); } }); this.com = new T.Mesh(new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicNodeMaterial({ map: cm, transparent: true, depthTest: false })); this.com.renderOrder = 9; s.add(this.com);
    this.view = app.car(0xd6232a); s.add(this.view.root); this.cam = new T.PerspectiveCamera(30, 1, 0.1, 80); this.ray = new T.Raycaster(); this.ghost = null;
  }
  /** A dark workshop at night, lit from above the frame. One draw for the room, one for the floor; light is baked into the shader. */
  build() {
    const { positionGeometry: P, vec2, vec3, texture, smoothstep, attribute, varying, max, mix, uv, float } = T.TSL, k = new Kit(), R = (a, b) => a + Math.random() * (b - a), basic = (o = {}) => { const m = new T.MeshBasicNodeMaterial(o); m.fog = false; return m; };
    for (let i = 0; i < 92; i++) k.box('matte', i % 2 ? 0x31424c : 0x26353e, -14, 20, i * 0.17, i * 0.17 + 0.18, -3.5, -3.4 + (i % 2) * 0.06, 0); k.box('matte', 0x12181d, -14, 20, 0, 0.3, -3.4, -3.28, 0.02); for (const x of [-3.9, 9.3]) { k.box('matte', 0x1b242b, x - 0.16, x + 0.16, 0, 16, -3.4, -3.05, 0.02); }
    for (const [x, n] of [[-3.1, 4], [-2.2, 2], [8.5, 3]]) for (let i = 0; i < n; i++) k.add('matte', new T.TorusGeometry(0.4, 0.17, 10, 22), 0x1b1d21, x + R(-0.04, 0.04), 0.17 + i * 0.33, -2.3, Math.PI / 2); k.add('gloss', new T.CylinderGeometry(0.34, 0.34, 0.95, 24), 0xe0780c, 7.4, 0.48, -2.5); for (const y of [0.3, 0.65]) k.add('metal', new T.TorusGeometry(0.345, 0.018, 6, 28), 0x30353a, 7.4, y, -2.5, Math.PI / 2);
    k.box('gloss', 0xa3221c, -5.3, -4.1, 0.1, 1.25, -3, -2.3, 0.03); for (let i = 0; i < 4; i++) k.box('metal', 0xb9c0c6, -5.0, -4.4, 0.3 + i * 0.25, 0.34 + i * 0.25, -2.3, -2.26, 0.01);
    const G = []; for (const b in k.b) for (const g of k.b[b]) { for (const a of ['uv', 'uv1']) g.deleteAttribute(a); G.push(g); } const m = basic(), vc = varying(attribute('color', 'vec3')), N = T.TSL.normalGeometry, wall = varying(vec2(P.x.sub(2.75).div(6.2), P.y.sub(2.2).div(3.4))), lit = wall.length().mul(0.9).oneMinus().clamp(0, 1).pow(1.3).mul(1.9).add(0.1), up = varying(N.y.mul(0.5).add(N.z.mul(0.35)).add(0.42).clamp(0.08, 1.2)); m.colorNode = mix(vc.mul(lit).mul(up).mul(vec3(1, 0.96, 0.9)), vc, smoothstep(1.05, 1.3, max(vc.x, vc.y))); this.room.add(new T.Mesh(T.mergeGeometries(G), m));
    const f = basic(), q = P.xy.sub(vec2(2.75, 0)), n = texture(noiseTex, P.xy.mul(0.09)), n2 = texture(noiseTex, P.xy.mul(0.41)), pool = q.div(vec2(7.4, 5.2)).length().oneMinus().clamp(0, 1).pow(1.5), car = smoothstep(0.15, 1, q.div(vec2(2.9, 1.35)).length()), gloss = smoothstep(0.35, 0.7, n.g).mul(0.5).add(0.5), streak = smoothstep(1.5, 0, q.x.abs().sub(1.7).abs()).mul(smoothstep(4.5, 0.5, q.y.add(1.2).abs())), joint = smoothstep(0.0, 0.03, P.x.div(3.2).add(0.14).fract().sub(0.5).abs()).mul(0.35).add(0.65); f.colorNode = vec3(0.16, 0.175, 0.185).mul(n.b.mul(0.35).add(n2.g.mul(0.3)).add(0.55)).mul(pool.mul(1.55).add(0.05)).mul(joint).mul(car.mul(0.85).add(0.15)).add(vec3(1, 0.93, 0.82).mul(streak.mul(gloss).mul(pool).mul(0.1)).mul(car)); const fm = new T.Mesh(new T.PlaneGeometry(40, 90), f); fm.rotation.x = -Math.PI / 2; this.room.add(fm);
  }
  /** Workshop light for the shared vehicle shader. The world sets its own again on the next drive. */
  light() { studio.on.value = 1; U.sun.value.set(1.9, 1.78, 1.6); U.sunDir.value.set(-0.38, 0.72, 0.58).normalize(); U.sky.value.set(0.4, 0.46, 0.52); U.gnd.value.set(0.1, 0.1, 0.11); U.hor.value.set(0.5, 0.5, 0.5); U.zen.value.set(0.12, 0.15, 0.18); this.view.dirt.value = 0; }
  paint(c, l) { this.view.paint.color.set(c); if (l) this.view.livery?.(l, c); }
  load(parts) { this.parts = parts.map(p => ({ ...p })); this.sel = -1; this.rebuild(); }
  push() { this.hist.push(JSON.stringify(this.parts)); if (this.hist.length > 60) this.hist.shift(); }
  undo() { const h = this.hist.pop(); if (!h) return false; this.parts = JSON.parse(h); this.sel = -1; this.rebuild(); return true; }
  rebuild() {
    this.parts.sort((a, b) => isWheel(a.id) - isWheel(b.id)); this.view.build(this.parts); this.stats = analyse(this.parts, this.app.save.up, this.app.save.tune); this.com.visible = this.parts.length > 0; this.com.position.set(this.stats.cx, this.stats.cy, 0.95);
    let lo = 9; for (const p of this.parts) lo = Math.min(lo, isWheel(p.id) ? p.r * CS - 0.2 - PARTS[p.id].r : p.r * CS); this.floorT = this.parts.length ? lo : -0.2; this.app.onDesign?.();
  }
  // --- pointer handling. x,y in canvas CSS pixels
  _hit(x, y) { const r = gfx.renderer.domElement.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.cam); const p = new T.Vector3(); return this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -0.35), p); }
  partAt(p) { let best = -1, bd = 1e9; this.parts.forEach((q, i) => { if (!isWheel(q.id)) return; const d = Math.hypot(p.x - (q.c + 0.5) * CS, p.y - (q.r * CS - 0.2)); if (d < PARTS[q.id].r + 0.04 && p.y < q.r * CS + 0.12 && d < bd) { bd = d; best = i; } }); if (best >= 0) return best; return this.parts.findIndex(q => { const d = PARTS[q.id]; return !isWheel(q.id) && p.x >= q.c * CS && p.x < (q.c + d.w) * CS && p.y >= q.r * CS && p.y < (q.r + d.h) * CS; }); }
  cell(id, p, touch) { const d = PARTS[id]; if (isWheel(id)) { const c = Math.floor(p.x / CS); let r = Math.floor((p.y + (touch ? 0.55 : 0.35)) / CS); for (const k of [0, 1, -1, 2]) if (!placeError(this.parts, id, c, r + k)) return [c, r + k]; return [c, r]; } return [Math.round(p.x / CS - d.w / 2), Math.round((p.y + (touch ? 0.3 : 0)) / CS - d.h / 2)]; }
  hold(id, from) { this.drop(); this.held = { id, from }; this.ghost = this.view.part(id); this.scene.add(this.ghost); this.ghost.visible = false; this.sel = -1; }
  drop() { if (this.ghost) { dispose(this.ghost); this.ghost = null; } this.held = null; this.cells.forEach(c => c.visible = false); }
  moveHeld(x, y, touch) {
    const p = this._hit(x, y); if (!p || !this.held) return; const id = this.held.id, d = PARTS[id], [c, r] = this.cell(id, p, touch); const inGrid = p.x > -0.35 && p.x < GRID_W * CS + 0.35 && p.y > -1 && p.y < GRID_H * CS + 0.4; const cabSwap = d.cat === 'cab' ? this.parts.filter(q => PARTS[q.id].cat !== 'cab') : this.parts; const err = inGrid ? placeError(cabSwap, id, c, r) : 'off'; const key = c + ',' + r + err; if (key !== this.held.key && !err && this.held.key) this.app.feel('tap'); Object.assign(this.held, { c, r, err, inGrid, key });
    this.ghost.visible = true; const wx = isWheel(id); if (inGrid) this.ghost.position.set(c * CS + (wx ? CS / 2 : 0), r * CS - (wx ? 0.2 : 0), 0.15); else this.ghost.position.set(p.x - (wx ? 0 : d.w * CS / 2), p.y - (wx ? 0 : d.h * CS / 2), 0.4);
    let i = 0; this.cells.forEach(m => m.visible = false); if (inGrid) for (let a = 0; a < d.w; a++) for (let b = 0; b < d.h; b++) { const m = this.cells[i++]; m.visible = true; m.material.color.set(err ? 0xff3b30 : 0x35e07a); m.position.set((c + a + 0.5) * CS, (r + b + 0.5) * CS, 0.75); }
  }
  release() {
    const h = this.held; if (!h) return; const back = () => { if (h.from) this.parts.push(h.from); }; if (h.c === undefined) { back(); this.drop(); this.rebuild(); return; }
    if (!h.err) { if (h.from) this.parts.push(h.from); this.push(); if (h.from) this.parts.pop(); if (PARTS[h.id].cat === 'cab') this.parts = this.parts.filter(q => PARTS[q.id].cat !== 'cab'); this.parts.push({ id: h.id, c: h.c, r: h.r }); this.app.feel('snap'); this.pop = 1; }
    else if (!h.inGrid) { if (h.from) { this.parts.push(h.from); this.push(); this.parts.pop(); this.app.feel('bin'); this.app.toast(`${PARTS[h.id].name} removed`); } }
    else { back(); this.app.feel('bad'); this.app.toast(h.err); } this.drop(); this.rebuild();
  }
  remove(i) { if (i < 0) return; this.push(); this.parts.splice(i, 1); this.sel = -1; this.app.feel('bin'); this.rebuild(); }
  bind(el) {
    let st = null; el.addEventListener('pointerdown', e => { if (this.mode !== 'build' || !this.app.inGarage()) { st = null; return; } const p = this._hit(e.clientX, e.clientY); if (!p) return; try { el.setPointerCapture(e.pointerId); } catch { } const i = this.partAt(p); st = { x: e.clientX, y: e.clientY, i, p, drag: false, touch: e.pointerType === 'touch' }; if (i < 0 && this.tool) { this.hold(this.tool, null); this.moveHeld(e.clientX, e.clientY, st.touch); st.drag = true; } });
    el.addEventListener('pointermove', e => { if (!st) { if (this.tool && this.mode === 'build' && e.pointerType === 'mouse' && this.app.inGarage() && !this.held) { this.hover(e.clientX, e.clientY); } return; } if (!st.drag && st.i >= 0 && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 7) { st.drag = true; const q = this.parts[st.i]; this.parts.splice(st.i, 1); this.hold(q.id, q); this.app.feel('lift'); this.rebuild(); } if (st.drag) this.moveHeld(e.clientX, e.clientY, st.touch); });
    const up = e => { if (!st) return; if (st.drag) this.release(); else { this.sel = st.i; this.app.onSelect(this.sel >= 0 ? this.parts[this.sel] : null); if (st.i >= 0) this.app.feel('tap'); } st = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { if (st?.drag) { const h = this.held; if (h?.from) this.parts.push(h.from); this.drop(); this.rebuild(); } st = null; });
  }
  hover(x, y) { const p = this._hit(x, y); if (!p) return; const d = PARTS[this.tool], [c, r] = this.cell(this.tool, p, false), err = placeError(d.cat === 'cab' ? this.parts.filter(q => PARTS[q.id].cat !== 'cab') : this.parts, this.tool, c, r), on = p.x > 0 && p.x < GRID_W * CS && p.y > -0.6 && p.y < GRID_H * CS && this.partAt(p) < 0; this.cells.forEach(m => m.visible = false); if (!on) return; let i = 0; for (let a = 0; a < d.w; a++) for (let b = 0; b < d.h; b++) { const m = this.cells[i++]; m.visible = true; m.material.color.set(err ? 0xff3b30 : 0x35e07a); m.position.set((c + a + 0.5) * CS, (r + b + 0.5) * CS, 0.75); } }
  /** rect: free area of the screen (CSS px) the vehicle should sit in. */
  update(dt, rect, W, H) {
    this.light(); this.t += dt; const build = this.mode === 'build', k = Math.min(1, dt * 7); this.yaw += ((build ? 0 : 0.62 + Math.sin(this.t * 0.35) * 0.22) - this.yaw) * k; this.floor += ((this.floorT ?? -0.6) - this.floor) * Math.min(1, dt * 9); this.room.position.y = this.floor; this.pop = Math.max(0, this.pop - dt * 5); const q = this.pop; this.view.root.scale.set(1 + q * 0.02, 1 - q * 0.035, 1);
    this.grid.visible = build; this.com.visible = build && this.parts.length > 0; this.view.crew.update(dt, { look: this.yaw - 1.5708 }); this.view.balloons.forEach(b => b.rotation.z = Math.sin(this.t) * 0.05);
    const cx = GRID_W * CS / 2, cy = build ? 1.2 : 0.95, gw = GRID_W * CS + 0.5, gh = build ? 3.78 : 2.7, f = Math.tan(this.cam.fov * Math.PI / 360), px = Math.min(rect.w / gw, rect.h / gh), dist = H / (2 * f * px); this.cam.aspect = W / H; const pitch = build ? 0.045 : 0.13, sy = Math.sin(this.yaw), c = Math.cos(this.yaw); this.cam.position.set(cx + sy * dist, cy + dist * pitch, c * dist); this.cam.lookAt(cx, cy, 0); this.cam.setViewOffset(W, H, -(rect.x + rect.w / 2 - W / 2), -(rect.y + rect.h / 2 - H / 2), W, H);
    if (this.sel >= 0 && this.parts[this.sel] && !this.held) { const p = this.parts[this.sel], d = PARTS[p.id], m = this.cells; let i = 0; m.forEach(x => x.visible = false); for (let a = 0; a < d.w; a++) for (let b = 0; b < d.h; b++) { const o = m[i++]; o.visible = true; o.material.color.set(0xffd23a); o.position.set((p.c + a + 0.5) * CS, (p.r + b + 0.5) * CS, 0.75); } } else if (!this.held && !this.tool) this.cells.forEach(m => m.visible = false);
  }
}
