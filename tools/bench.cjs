// How heavy is a frame on a phone? Runs the phone path (WebGL 2, phone pixels, CPU slowed 6x) and reports
// main-thread milliseconds per frame by stage of work, draw calls, triangles, and a software-rendered pixel cost to compare versions with.
// usage: node tools/bench.cjs [stage] [quality]
const { chromium } = require('playwright'); const [, , st = 'meadow', q = 'auto', cam = 'side'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), x = await b.newContext({ viewport: { width: 873, height: 393 }, deviceScaleFactor: 2.75, hasTouch: true, isMobile: true }), p = await x.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(s => localStorage.setItem('chadd-pahaad-1', JSON.stringify(s)), { opt: { quality: q, camera: cam, action: 0 }, stage: st, stages: { [st]: { open: 1, best: 0 } }, runs: 9 });
  await p.goto('http://localhost:8123/?webgl'); await p.waitForFunction(() => document.body.dataset.screen === 'title', null, { timeout: 80000 });
  const c = await x.newCDPSession(p);
  const r = await p.evaluate(async () => {
    const c = __cp, { drive } = await import('./js/physics.js'), R = c.gfx.renderer, gl = R.backend.gl; R.setAnimationLoop(null); c.begin(); c.warm?.(); c.input.read = () => drive(c.G.car, c.G.tr, {}); c.skip(4);
    window.__gl = gl; const px = new Uint8Array(4); window.__sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); window.__n = 1e6; for (let i = 0; i < 4; i++) { __cp.frame(window.__n += 16.7); } __sync(); return { size: [gl.drawingBufferWidth, gl.drawingBufferHeight], q: c.gfx.quality };
  });
  const pix = await p.evaluate(() => { const a = []; for (let i = 0; i < 9; i++) { const t = performance.now(); __cp.frame(window.__n += 16.7); __sync(); a.push(performance.now() - t); } a.sort((x, y) => x - y); return +a[4].toFixed(0); });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const cpu = await p.evaluate(async () => {
    const c = __cp, R = c.gfx.renderer, acc = {}, wrap = (o, k, n) => { const f = o[k]; o[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); acc[n] = (acc[n] || 0) + performance.now() - t; return r; }; };
    // GPU commands are queued, so replace the slow ones with nothing: only the script cost is left
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear', 'clearBufferfv', 'clearBufferfi']) __gl[k] = () => { };
    wrap(c.world, 'update', 'world'); wrap(c.view, 'sync', 'car'); wrap(c.dir, 'update', 'camera'); wrap(R, 'render', 'draw'); R.info.autoReset = false; const t = [], N = 90; let d = 0, tr = 0;
    for (let i = 0; i < N; i++) { R.info.reset(); const a = performance.now(); c.frame(window.__n += 16.7); t.push(performance.now() - a); d = Math.max(d, R.info.render.drawCalls); tr = Math.max(tr, R.info.render.triangles); if (i % 15 === 14) await new Promise(r => setTimeout(r)); }
    t.sort((x, y) => x - y); const o = { avg: +(t.reduce((a, b) => a + b) / N).toFixed(1), p95: +t[N * 0.95 | 0].toFixed(1), worst: +t[N - 1].toFixed(1), draws: d, tris: (tr / 1000 | 0) + 'k' }; for (const k in acc) o[k] = +(acc[k] / N).toFixed(1); return o;
  });
  console.log(st, cam, JSON.stringify({ ...r, pixel_ms: pix, cpu_6x: cpu })); await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
