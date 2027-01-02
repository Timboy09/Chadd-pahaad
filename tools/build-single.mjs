// Packs the whole game into one HTML file that runs by double-clicking it: npm run build
import { readFileSync as R, writeFileSync, mkdirSync, readdirSync } from 'node:fs'; import { build } from 'esbuild';
const js = (await build({ entryPoints: ['js/main.js'], bundle: true, minify: true, format: 'esm', write: false, legalComments: 'none' })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const webp = f => `data:${f.endsWith('.bin') ? 'application/octet-stream' : 'image/webp'};base64,${R(f).toString('base64')}`;
const css = R('style.css', 'utf8').replace(/url\((art\/[^)]+)\)/g, (_, f) => `url(${webp(f)})`).replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${R(f).toString('base64')})`);
const icon = 'data:image/png;base64,' + R('icons/icon-192.png').toString('base64');
let h = R('index.html', 'utf8').replace(/<link rel="manifest".*\n/, '').replace(/icons\/icon-192\.png/g, icon).replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script type="module" src="js/main.js"></script>', () => `<!-- three.js, MIT licence, threejs.org -->\n<script>window.__art=${JSON.stringify(Object.fromEntries(readdirSync('art').filter(f => /^(stage|char)-/.test(f)).map(f => [f, webp('art/' + f)])))}</script>\n<script type="module">${js}</script>`);
mkdirSync('dist', { recursive: true }); writeFileSync('dist/chadd-pahaad.html', h); console.log('dist/chadd-pahaad.html', (h.length / 1e6).toFixed(2), 'MB');
