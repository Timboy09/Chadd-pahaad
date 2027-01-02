# Chadd Pahaad (चढ़ पहाड़)

A 3D hill climber where you build the vehicle yourself. Three.js on WebGPU, falling back to WebGL 2. No build step, no server code, works offline once installed.

## Run it
`npm start`, then open the printed address. To install it as an app, host this folder on any HTTPS site and choose "Install the app" (Android/desktop Chrome, Edge) or Share, then "Add to Home Screen" (iPhone).

`npm i --no-save esbuild && npm run build` packs everything into one offline file, `dist/chadd-pahaad.html`.

## Android app
`tools/build-apk.sh` builds `dist/chadd-pahaad.apk` without Gradle; the tools it needs are listed at its top. The app (`android/`) is one Java class around the system WebView. It holds every file, asks only for vibration, has no internet access, and adds two things a browser cannot give: real vibration strength and a fast gyroscope.

Sign every release with the same key (`KEYSTORE`, `KEYPASS_FILE`), or Android will refuse to update an installed copy. Keep that key out of this repository. Raise `versionCode` in `android/AndroidManifest.xml` with every release.

`.github/workflows/android.yml` builds the app with a throwaway key and drives it in an Android emulator.

## Controls
| | Touch | Keyboard | Gamepad |
|---|---|---|---|
| Gas / lean back in the air | right pedal | Right or D | RT |
| Brake, reverse / lean forward in the air | left pedal | Left or A | LT |
| Nitro | Nitro | Shift | X or RB |
| Jump (needs a spring) | Jump | Space, Up or W | A |
| Pause (camera and restart are in there) | top right | P, or C and R directly | Start, or Y and Back |
| Look around | turn the phone | | |

## Where things live
| File | What to change there |
|---|---|
| `js/parts.js` | Part stats, prices, ready-made builds, upgrade costs |
| `js/stages.js` | The eleven places: length, gravity, grip, rivals, and the pieces each road is built from (`set`, `PIECE`) |
| `js/looks.js` | Colours, light, plants and landmark mountains per place (`LOOK`) |
| `js/map.js` | The map: one ridge with every place at its real altitude |
| `js/economy.js` | What a run pays, medals, jobs, paint prices, the next goal |
| `js/livery.js` | Paint schemes, drawn to one texture laid over every panel |
| `js/physics.js` | Suspension, tyres, damage, air control, how weight changes through a jump (`Car.weight`), wind, water. No rendering, runs in Node |
| `js/feel.js` | Input, vibration patterns (`SHOT`, `GRAIN`), synthesised sound |
| `js/world.js` | Ground shader, rivers, fords, ice, peaks, streaming |
| `js/swift.js`, `js/swiftcar.js` | The phone renderer (Low, Mid): the same stages and vehicles in about 30 draws |
| `js/shade.js` | Light state, haze, relief and paving textures, caustics |
| `js/flora.js`, `js/scenery.js` | Trees and leaves; houses, temples, forts, who stands where (`PLACES`) |
| `js/director.js` | Every camera shot (`SHOT`, `REEL`), slow motion, tilt |
| `js/gfx.js` | Renderer, film grade (`GRADE`), shared materials |
| `js/carview.js` | 3D model of every part |
| `js/juice.js` | Button light, flying coins, rolling numbers, marigold shower |
| `js/garage.js`, `js/main.js` | Vehicle builder; game loop, scoring, screens, frame-rate governor (`STEPS`) |
| `index.html`, `style.css` | Screens, icon set, logo; colours and type are the variables at the top of the stylesheet. 1rem is a tenth of the design unit, so every screen scales as one. Anything that leans like the logo can be pressed. Yellow is the next thing to do, green is something you can afford, nothing else uses them |
| `art/` | Pedals, coin, part icons, stage photos. Rendered by the game itself: `node tools/art.cjs` |

Bump `V` in `sw.js` with every release so installed copies update.

## Checks
- `npm run sim -- 5`: an AI drives every ready-made build up every stage at upgrade level 5.
- `node tools/economy.mjs 0.5`: plays the whole economy from an empty purse with the real physics, at a given skill (0 to 1), and reports how long everything takes and where the money comes from. Run it after changing a price, a payout or a hill.
- `node tools/money.cjs`: payouts, unlocks, paint shop, repairs and old saves, in the running game.
- `node tools/app.cjs`: runs the files inside the built APK against a stand-in for the Android side.
- `node tools/layout.cjs`: looks for overlapping or cut-off controls and text on every screen at 15 sizes, portrait and landscape. Run it after any change to the interface.
- `node tools/play.cjs` and `node tools/check.cjs out.png '{"stage":"snow","t":12}'`: browser tests and screenshots. They need Playwright and the game served on port 8123.

- `node tools/bench.cjs meadow auto chase`: script time per frame with the processor slowed 6x, draw calls, and pixel cost on a software renderer. Compare before and after a change.

## Economy
There are two bays, a car and a bike, each with its own build (`save.design` and `save.alt`). The dirt bike is one part, `cab_bike`: engine, tank and rider together, with a wheel hung at each end. Any wheel fits, so two car axles make a quad.

Money comes in from coins, distance, new ground, tricks, medals, jobs and a doubled first run each day; it goes out to five upgrades with ten levels, parts, stages and paint. Each upgrade level costs 1.9 times the one before. The targets to keep: something to buy on most runs, a first summit inside half an hour, and about 3 to 4 hours to complete a vehicle for an average player.

Damage: knocks below `SAFE` (6.5 m/s into the ground) cost nothing. Cabs, bodies and wheels bend before they come off, and every chai stop fits lost parts back on.

## Speed
High uses `js/world.js` with full lighting, shadows and bloom. Low and Mid use `js/swift.js`. What to keep true there: one draw per kind of thing, no shader that changes while driving, the canvas never resized after a frame is drawn, motion stepped by the steady beat in `even()`, nothing that allocates per frame, and no page writes except where a number changed. Settings, Frame counter shows frames per second, script time, resolution and the current step.

Three.js is MIT licensed; Teko, Mukta, Baloo 2 and Shrikhand use the SIL Open Font License. Licence texts sit beside the files.

The driver and the rider were sculpted, dressed (simulated cloth) and baked in Blender on top of the MakeHuman base mesh, which is CC0. Their files are `art/char-*.bin` (mesh, weights and joints) and `art/char-*-{c,n,m}.webp` (colour; normal + roughness; occlusion, metal, dye mask); `js/man.js` loads and moves them.
