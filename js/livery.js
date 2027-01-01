// Paint schemes. Each is drawn once into a small picture that wraps the body: the sides use the upper part, everything facing up uses the strip below.
import { T } from './gfx.js';
import { LIVERY } from './economy.js';
const { texture, uniform, vec2, mix, step } = T.TSL, W = 1024, H = 512, SIDE = 320, cache = new Map();
const css = c => '#' + c.toString(16).padStart(6, '0'), lum = c => ((c >> 16) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
const poly = (g, col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
const flower = (g, x, y, r, a, b) => { for (let i = 0; i < 8; i++) { const t = i * 0.785; g.fillStyle = a; g.beginPath(); g.ellipse(x + Math.cos(t) * r * 0.62, y + Math.sin(t) * r * 0.62, r * 0.42, r * 0.24, t, 0, 7); g.fill(); } g.fillStyle = b; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); };
// x runs from the tail (0) to the nose (1024); y from the roof line down to the sill (320), then the strip for bonnet and roof
const DRAW = {
  plain() { },
  duo(g, c) { const b = lum(c) > 0.6 ? '#20262c' : '#f4ead2'; g.fillStyle = b; g.fillRect(0, 176, W, SIDE - 176); g.fillStyle = lum(c) > 0.6 ? '#f4ead2' : '#20262c'; g.fillRect(0, 168, W, 8); g.fillStyle = b; g.fillRect(0, SIDE + 48, W, 96); },
  stripe(g, c) { const a = lum(c) > 0.6 ? '#16191d' : '#fff6e2'; for (const y of [54, 104]) { g.fillStyle = a; g.fillRect(0, SIDE + y, W, 34); } g.fillRect(0, 150, W, 14); g.fillRect(0, 172, W, 6); },
  rally(g, c) {
    const a = lum(c) > 0.6 ? '#15181c' : '#fff6e2'; poly(g, a, [0, 320], [0, 60], [250, 60], [150, 320]); poly(g, '#ff7a1a', [150, 320], [250, 60], [330, 60], [230, 320]); poly(g, '#0e8f9c', [230, 320], [330, 60], [372, 60], [272, 320]); poly(g, a, [860, 320], [960, 60], [1024, 60], [1024, 320]); poly(g, '#ff7a1a', [800, 320], [900, 60], [960, 60], [860, 320]);
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(560, 186, 74, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#15181c'; g.stroke(); g.fillStyle = '#15181c'; g.textAlign = 'center'; g.font = '700 150px Teko, sans-serif'; g.fillText('7', 560, 236); g.font = '700 52px Teko, sans-serif'; g.fillStyle = '#15181c'; g.fillText('CHAI', 92, 210);
    poly(g, a, [620, SIDE + 20], [1024, SIDE + 20], [1024, SIDE + 172], [680, SIDE + 172]); poly(g, '#ff7a1a', [560, SIDE + 20], [620, SIDE + 20], [680, SIDE + 172], [620, SIDE + 172]); g.fillStyle = '#15181c'; g.save(); g.translate(860, SIDE + 96); g.rotate(Math.PI / 2); g.font = '700 140px Teko, sans-serif'; g.fillText('7', 0, 46); g.restore();
  },
  flame(g) {
    const tongue = (x, y, len, w, s) => { g.beginPath(); g.moveTo(W, y - w); g.bezierCurveTo(W - len * 0.3, y - w * 1.25, x + len * 0.35, y - w * 0.2 + s, x, y + s); g.bezierCurveTo(x + len * 0.3, y + w * 0.35 + s, W - len * 0.45, y + w * 0.35, W - len * 0.25, y + w); g.lineTo(W, y + w); g.fill(); };
    for (const [k, c0, c1, pad] of [[1, '#ff5a12', '#ffb21a', 0], [0.72, '#ffb21a', '#ffe98a', 8]]) { const f = g.createLinearGradient(200, 0, W, 0); f.addColorStop(0, c0); f.addColorStop(1, c1); g.fillStyle = f; for (const [x, y, w, s] of [[250, 110, 46, -26], [120, 178, 48, 10], [330, 232, 40, -14], [210, 288, 44, 16]]) tongue(W - (W - x) * k, y, (W - x) * k, w * (k < 1 ? 0.62 : 1), s * k); for (const [x, y, w, s] of [[330, 44, 34, -14], [180, 96, 38, 0], [330, 150, 34, 14]]) tongue(W - (W - x) * k, SIDE + y, (W - x) * k, w * (k < 1 ? 0.6 : 1), s * k); }
  },
  art(g) {
    const R = '#d81e3a', Y = '#ffc21a', G = '#0e8f6a', B = '#1a49b8', P = '#f03a86', C = '#fff2d2'; g.fillStyle = Y; g.fillRect(0, 262, W, 58); for (let i = 0; i < 22; i++) { poly(g, i % 2 ? R : G, [i * 47, 320], [i * 47 + 23, 268], [i * 47 + 47, 320]); } g.fillStyle = C; g.fillRect(0, 254, W, 8); g.fillStyle = B; g.fillRect(0, 96, W, 14); for (let i = 0; i < 34; i++) { g.fillStyle = [Y, C, P][i % 3]; g.beginPath(); g.arc(15 + i * 30.5, 103, 5, 0, 7); g.fill(); }
    for (const [x, r] of [[60, 44], [570, 48], [760, 40], [900, 52]]) { g.fillStyle = C; g.beginPath(); g.arc(x, 182, r + 10, 0, 7); g.fill(); flower(g, x, 182, r, P, Y); } g.fillStyle = C; g.beginPath(); g.ellipse(300, 182, 150, 54, 0, 0, 7); g.fill(); g.fillStyle = R; g.textAlign = 'center'; g.font = '700 76px Teko, sans-serif'; g.fillText('CHADD JA', 300, 208);
    g.fillStyle = B; g.fillRect(0, SIDE + 18, W, 14); g.fillRect(0, SIDE + 160, W, 14); for (let i = 0; i < 9; i++) flower(g, 60 + i * 114, SIDE + 96, 42, i % 2 ? P : Y, i % 2 ? Y : R);
  },
};
function paint(k, c) { const q = document.createElement('canvas'); q.width = W; q.height = H; const g = q.getContext('2d'); for (const [y, h] of [[0, SIDE], [SIDE, H - SIDE]]) { g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip(); DRAW[k](g, c); g.restore(); } return q; }
function scheme(k, c) { const key = k + (k === 'plain' ? '' : lum(c) > 0.6); if (!cache.has(key)) { const t = new T.CanvasTexture(paint(k, c)); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; cache.set(key, t); } return cache.get(key); }

/** The body colour with the scheme over it. Returns { node, set(name, colour), fit(x0, x1, y0, y1) }. */
export function coat(col, pos, nor) {
  const box = uniform(new T.Vector4(0, 0.2, 0, 1)), tex = texture(scheme('plain', 0)), u = pos.x.sub(box.x).mul(box.y), side = vec2(u, pos.y.sub(box.z).mul(box.w).clamp(0.01, 0.99).mul(SIDE / H).add(1 - SIDE / H)), top = vec2(u, pos.z.mul(-0.66).add(0.5).clamp(0.02, 0.98).mul(1 - SIDE / H)); tex.uvNode = mix(side, top, step(0.62, nor.y));
  return { node: mix(col, tex.rgb, tex.a), set(k, c) { tex.value = scheme(k, c); }, fit(a, b, c, d) { box.value.set(a, 1 / Math.max(0.5, b - a), c, 1 / Math.max(0.3, d - c)); } };
}
/** A little jeep wearing the scheme, for the shop. */
const arts = {}; export function schemeArt(k, c) {
  return arts[k + c] ||= (() => { const q = document.createElement('canvas'); q.width = 220; q.height = 96; const g = q.getContext('2d'); g.scale(220 / 1100, 96 / 480); g.translate(38, 20); g.save(); g.beginPath(); for (const [i, [x, y]] of [[0, 130], [330, 130], [380, 180], [520, 180], [560, 130], [980, 140], [1024, 190], [1024, 330], [930, 330], [880, 250], [740, 250], [690, 330], [330, 330], [280, 250], [140, 250], [90, 330], [0, 330]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y); g.clip(); g.fillStyle = css(c); g.fillRect(0, 0, W, 340); g.drawImage(paint(k, c), 0, 0, W, SIDE, 0, 40, W, 300); g.restore(); g.strokeStyle = '#c9d2d8'; g.lineWidth = 16; g.beginPath(); g.moveTo(560, 130); g.lineTo(500, 10); g.stroke(); for (const x of [210, 810]) { g.fillStyle = '#0c0e10'; g.beginPath(); g.arc(x, 350, 92, 0, 7); g.fill(); g.fillStyle = '#aeb6bc'; g.beginPath(); g.arc(x, 350, 44, 0, 7); g.fill(); } return q.toDataURL(); })();
}
if (Object.keys(DRAW).some(k => !LIVERY[k])) throw new Error('a paint scheme has no price');
