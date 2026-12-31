# Chadd Pahaad (चढ़ पहाड़)

A 3D hill climber where you build the vehicle yourself. Three.js on WebGPU, falling back to WebGL 2. No build step, no server code, works offline once installed.

## Run it
`npm start`, then open the printed address. To install it as an app, host this folder on any HTTPS site and choose "Install the app" (Android/desktop Chrome, Edge) or Share, then "Add to Home Screen" (iPhone).

`npm i --no-save esbuild && npm run build` packs everything into one offline file, `dist/chadd-pahaad.html`.

## Controls
| | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Gas / lean back in the air | right pedal | Right or D | RT |
| Brake, reverse / lean forward in the air | left pedal | Left or A | LT |
| Nitro | Nitro | Shift | X or RB |
| Jump (needs a spring) | Jump | Space, Up or W | A |
| Camera, pause, restart | top right | C, P, R | Y, Start, Back |

## Where things live
| File | What to change there |
|---|---|
| `js/parts.js` | Part stats, prices, ready-made builds, upgrade costs |
| `js/stages.js` | Stage length, gravity, grip, hills, rivals |
| `js/physics.js` | Suspension, tyres, damage, air control. No rendering, runs in Node |
| `js/feel.js` | Input, vibration patterns (`SHOT`, `GRAIN`), synthesised sound |
| `js/world.js` | Colours per stage (`LOOK`), terrain, scenery |
| `js/carview.js` | 3D model of every part |
| `js/garage.js`, `js/main.js` | Vehicle builder; game loop, scoring, camera, screens |

Bump `V` in `sw.js` with every release so installed copies update.

## Checks
- `npm run sim -- 5`: an AI drives every ready-made build up every stage at upgrade level 5.
- `node tools/play.cjs` and `node tools/check.cjs out.png '{"stage":"snow","t":12}'`: browser tests and screenshots. They need Playwright and the game served on port 8123.

Three.js is MIT licensed; Baloo 2 and Shrikhand use the SIL Open Font License. Licence texts sit beside the files.
