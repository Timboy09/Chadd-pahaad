// Interface feedback: light under the finger, coins that fly, numbers that roll, marigolds at the top. Moves only transform and opacity.
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, PRESS = '.go,.alt,.buy,.sq,.chip,.ticket,.upc,.part,.tab,#cats button,.tiers button,#presets button,.liv';
const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
/** Anything drawn over an open dialog has to live inside it. */
const layer = () => [...document.querySelectorAll('dialog[open]')].pop() || document.body;

/** Hold the pressed look long enough to see, even on a quick tap, and light the button where it was touched. */
export function pressable() {
  let b = null, t0 = 0;
  addEventListener('pointerdown', e => {
    b = e.target.closest?.(PRESS); if (!b || b.disabled) { b = null; return; } b.classList.add('down'); t0 = performance.now(); if (CALM) return;
    const r = b.getBoundingClientRect(), fx = el('s', 'fx'), i = document.createElement('i'); i.style.left = `${e.clientX - r.left}px`; i.style.top = `${e.clientY - r.top}px`; fx.append(i); b.append(fx);
    i.animate([{ transform: 'scale(.15)', opacity: 0.6 }, { transform: `scale(${Math.max(3, r.width / 32)})`, opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.finally(() => fx.remove()).catch(() => { });
  }, true);
  const up = () => { const q = b; b = null; if (q) setTimeout(() => q.classList.remove('down'), Math.max(0, 110 - performance.now() + t0)); }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}
/** Coins burst out of a button that was just paid. */
export function spend(from, n = 9) {
  if (CALM || !from) return; const r = from.getBoundingClientRect(), L = layer();
  for (let k = 0; k < n; k++) { const c = el('i', 'coin fly'), a = Math.PI * (1.08 + 0.84 * k / (n - 1)), d = 50 + Math.random() * 55; c.style.left = `${r.left + r.width / 2}px`; c.style.top = `${r.top + r.height / 2}px`; L.append(c); const x = Math.cos(a) * d, y = Math.sin(a) * d; c.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1, easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: `translate(calc(${x}px - 50%),calc(${y}px - 50%)) scale(1)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(calc(${x * 1.35}px - 50%),calc(${y * 0.2 + 46}px - 50%)) scale(.6)`, opacity: 0 }], { duration: 620 + Math.random() * 180 }).finished.finally(() => c.remove()).catch(() => { }); }
}
/** Roll a purse to its new amount and give it a nudge. */
export function roll(e, v, fmt) {
  const from = e._v ?? v; e._v = v; cancelAnimationFrame(e._r); if (from === v || CALM) { e.textContent = fmt(v); return; } const t0 = performance.now(), up = v > from;
  e.parentElement.animate([{ transform: 'none' }, { transform: `scale(${up ? 1.1 : 0.95})` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  const f = t => { const k = Math.min(1, Math.max(0, t - t0) / 520); e.textContent = fmt(Math.round(from + (v - from) * (1 - (1 - k) ** 3))); if (k < 1) e._r = requestAnimationFrame(f); }; f(t0); e._r = requestAnimationFrame(f);
}
/** Marigold shower for a summit, once. */
export function marigolds(box) {
  if (CALM) return; const L = el('div', 'petals'); box.append(L); const A = [];
  for (let k = 0; k < 26; k++) { const p = document.createElement('i'), x = (Math.random() - 0.5) * 90, s = 0.6 + Math.random() * 0.8, w = 260 + Math.random() * 500; p.style.left = `${Math.random() * 100}%`; p.style.background = ['#ffc414', '#ff8a1a', '#f2600c'][k % 3]; L.append(p); A.push(p.animate([{ transform: `translate(0,-8vh) rotate(0) scale(${s})`, opacity: 1 }, { opacity: 1, offset: 0.8 }, { transform: `translate(${x}px,104vh) rotate(${w}deg) scale(${s})`, opacity: 0 }], { duration: 2100 + Math.random() * 1500, delay: Math.random() * 900, fill: 'both', easing: 'cubic-bezier(.3,.2,.7,.9)' }).finished); }
  Promise.allSettled(A).then(() => L.remove());
}
