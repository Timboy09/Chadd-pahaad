// Part catalogue, presets, upgrades. Pure data: shared by physics, renderer and UI.
export const CS = 0.5;            // one grid cell, in metres
export const GRID_W = 11, GRID_H = 6;

// w,h: cells. F: peak drive force (N). P: power (W). burn: fuel per second at full throttle.
export const PARTS = {
  // --- cabins (exactly one)
  cab_jeep:   { cat: 'cab', name: 'Jeep cab', w: 2, h: 2, mass: 130, hp: 150, price: 0, fuel: 30, head: [0.42, 1.12], info: 'Light and open-topped. Fit a roll cage, or your head takes the hit.' },
  // The bike is a frame, an engine, a tank and a rider in one. hull: what touches the ground. com: where its weight sits. nimble: how well the rider steers it in the air. helm: how much of a knock the helmet lets through.
  cab_bike:   { cat: 'cab', name: 'Dirt bike', w: 4, h: 2, mass: 128, hp: 170, price: 0, fuel: 38, head: [1.04, 1.25], com: [1.04, 0.4], F: 2500, P: 30e3, burn: 0.8, voice: 'bike', nimble: 1.25, helm: 0.8, hull: [[0.02, 0.6], [0.72, -0.04], [1.25, -0.04], [1.62, 0.84], [1.98, 0.5]], info: 'Engine, tank and rider in one. Hang a wheel at each end. Hold gas to ride the wheelie.' },
  cab_rick:   { cat: 'cab', name: 'Rickshaw cab', w: 2, h: 2, mass: 75, hp: 100, price: 1200, fuel: 25, head: [0.5, 0.78], info: 'Featherweight, with a roof. Flips fast, breaks fast.' },
  cab_taxi:   { cat: 'cab', name: 'Kaali-Peeli cab', w: 2, h: 2, mass: 145, hp: 210, price: 2000, fuel: 40, head: [0.45, 0.72], info: 'The black and yellow taxi. Steel roof, room for your head.' },
  cab_truck:  { cat: 'cab', name: 'Truck cab', w: 2, h: 2, mass: 250, hp: 420, price: 3000, fuel: 60, head: [0.5, 0.75], info: 'Steel box with a big tank. Survives almost any roof landing.' },
  // --- body
  beam:       { cat: 'body', name: 'Frame', w: 1, h: 1, mass: 16, hp: 70, price: 0, info: 'The lightest way to join things together.' },
  beam3:      { cat: 'body', name: 'Long frame', w: 3, h: 1, mass: 42, hp: 130, price: 0, info: 'Three cells of chassis rail in one piece.' },
  panel:      { cat: 'body', name: 'Painted panel', w: 1, h: 1, mass: 24, hp: 95, price: 0, info: 'Tougher than bare frame, and better looking.' },
  tray:       { cat: 'body', name: 'Truck bed', w: 2, h: 1, mass: 36, hp: 100, price: 0, info: 'Horn OK Please.' },
  bumper:     { cat: 'body', name: 'Bull bar', w: 1, h: 1, mass: 45, hp: 320, price: 400, info: 'Put it wherever you keep hitting the hill.' },
  cage:       { cat: 'body', name: 'Roll cage', w: 2, h: 1, mass: 26, hp: 200, price: 500, info: 'Mount above an open cab to save your head.' },
  nose:       { cat: 'body', name: 'Sloped nose', w: 1, h: 1, mass: 20, hp: 140, price: 250, info: 'A wedge for the front. Slides over ledges that stop a flat panel.' },
  stepney:    { cat: 'body', name: 'Stepney', w: 1, h: 1, mass: 28, hp: 260, price: 350, info: 'A spare wheel bolted on. Rubber takes knocks better than steel.' },
  ballast:    { cat: 'body', name: 'Stone ballast', w: 1, h: 1, mass: 190, hp: 300, price: 300, info: 'Dead weight. Low and forward, it stops wheelies.' },
  // --- engines
  e_petrol:   { cat: 'engine', name: 'Petrol engine', w: 2, h: 1, mass: 105, hp: 130, price: 0, F: 5600, P: 66e3, burn: 1.5, voice: 'petrol', info: 'Dependable all-rounder.' },
  e_scoot:    { cat: 'engine', name: 'Scooter engine', w: 1, h: 1, mass: 38, hp: 70, price: 350, F: 2700, P: 30e3, burn: 0.65, voice: 'scoot', info: 'Tiny. Stack two, or save the weight.' },
  e_diesel:   { cat: 'engine', name: 'Truck diesel', w: 2, h: 1, mass: 235, hp: 260, price: 2200, F: 11000, P: 98e3, burn: 2.2, voice: 'diesel', info: 'Huge pull, huge weight. Climbs walls slowly.' },
  e_electric: { cat: 'engine', name: 'Electric motor', w: 1, h: 1, mass: 95, hp: 110, price: 2800, F: 6200, P: 62e3, burn: 0.95, voice: 'electric', info: 'Instant torque, sips energy, fits one cell.' },
  e_turbine:  { cat: 'engine', name: 'Turbine', w: 2, h: 1, mass: 125, hp: 110, price: 9000, F: 9200, P: 200e3, burn: 3.6, voice: 'turbine', info: 'Ridiculous. Bring extra fuel.' },
  // --- fuel
  tank:       { cat: 'fuel', name: 'Fuel tank', w: 1, h: 1, mass: 34, hp: 80, price: 0, fuel: 45, info: '+45 fuel.' },
  tank2:      { cat: 'fuel', name: 'Tanker drum', w: 2, h: 1, mass: 80, hp: 110, price: 900, fuel: 115, info: '+115 fuel, and heavy with it.' },
  // --- wheels (hang under a solid part)
  w_small:    { cat: 'wheel', name: 'Scooter wheel', r: 0.3, mass: 16, hp: 110, price: 0, grip: 0.98, w: 1, h: 1, info: 'Light and quick to spin up. Catches on bumps.' },
  w_bike:     { cat: 'wheel', name: 'Knobby wheel', r: 0.4, mass: 11, hp: 150, price: 0, grip: 1.1, on: { snow: 1.3 }, w: 1, h: 1, info: 'One wheel in line, not a pair. Made for the dirt bike, and its knobs bite into snow.' },
  w_off:      { cat: 'wheel', name: 'Off-road wheel', r: 0.42, mass: 30, hp: 190, price: 0, grip: 1.12, w: 1, h: 1, info: 'Good grip on grass, rock and mud.' },
  w_monster:  { cat: 'wheel', name: 'Monster wheel', r: 0.66, mass: 70, hp: 360, price: 2000, grip: 1.25, w: 1, h: 1, info: 'Rolls over anything. Raises your centre of mass.' },
  w_paddle:   { cat: 'wheel', name: 'Paddle wheel', r: 0.46, mass: 36, hp: 190, price: 1400, grip: 0.95, on: { sand: 1.7, mud: 1.35 }, w: 1, h: 1, info: 'Digs into sand and mud.' },
  w_spike:    { cat: 'wheel', name: 'Spiked wheel', r: 0.42, mass: 34, hp: 200, price: 1400, grip: 0.95, on: { snow: 1.75 }, w: 1, h: 1, info: 'Bites into ice and snow.' },
  // --- gadgets
  rocket:     { cat: 'gadget', name: 'Diwali rocket', w: 1, h: 1, mass: 26, hp: 70, price: 0, thrust: 6200, max: 4, info: 'Nitro. It pushes from where you bolt it, so low is stable and high tips you over.' },
  spring:     { cat: 'gadget', name: 'Jump spring', w: 1, h: 1, mass: 30, hp: 120, price: 900, max: 2, info: 'Leaps on demand. Off-centre springs flip you.' },
  wing:       { cat: 'gadget', name: 'Glider wing', w: 2, h: 1, mass: 20, hp: 60, price: 1500, max: 2, info: 'Lift at speed. Hold the nose up a little to glide.' },
  spoiler:    { cat: 'gadget', name: 'Spoiler', w: 1, h: 1, mass: 12, hp: 60, price: 500, max: 2, info: 'Presses the car down at speed for more grip.' },
  balloon:    { cat: 'gadget', name: 'Hot-air balloon', w: 1, h: 1, mass: 14, hp: 45, price: 2200, max: 2, info: 'Lifts part of your weight. Mount it high and you self-right.' },
  gyro:       { cat: 'gadget', name: 'Gyroscope', w: 1, h: 1, mass: 38, hp: 100, price: 1600, max: 2, info: 'Much stronger control in the air.' },
  magnet:     { cat: 'gadget', name: 'Coin magnet', w: 1, h: 1, mass: 20, hp: 70, price: 900, max: 1, info: 'Pulls coins in from 5 metres.' },
  carrier:    { cat: 'gadget', name: 'Loaded carrier', w: 2, h: 1, mass: 95, hp: 120, price: 1800, max: 1, info: 'Luggage to deliver. Distance pays two and a half times as much, if you can carry it.' },
  dhol:       { cat: 'gadget', name: 'Dhol speaker', w: 1, h: 1, mass: 24, hp: 60, price: 1300, max: 1, info: 'Tricks pay 25% more. Louder music.' },
};
for (const id in PARTS) { PARTS[id].id = id; }

export const CATS = [
  ['cab', 'Cabins'], ['body', 'Body'], ['engine', 'Engines'], ['fuel', 'Fuel'], ['wheel', 'Wheels'], ['gadget', 'Gadgets'],
];

const P = (id, c, r) => ({ id, c, r });
export const PRESETS = {
  jeep: { name: 'Pahadi Jeep', parts: [P('beam3', 2, 1), P('beam3', 5, 1), P('tray', 2, 2), P('cab_jeep', 4, 2), P('e_petrol', 6, 2), P('rocket', 1, 2), P('tank', 1, 1), P('w_off', 2, 1), P('w_off', 7, 1)] },
  bike: { name: 'Dirt Bike', parts: [P('cab_bike', 4, 1), P('rocket', 3, 2), P('w_bike', 4, 1), P('w_bike', 7, 1)] },
  taxi: { name: 'Kaali-Peeli', paint: 0x17181c, parts: [P('beam3', 2, 1), P('beam3', 5, 1), P('panel', 3, 2), P('panel', 2, 2), P('cab_taxi', 4, 2), P('e_petrol', 6, 2), P('tank', 1, 1), P('rocket', 1, 2), P('w_off', 2, 1), P('w_off', 7, 1)] },
  buggy: { name: 'Dune Buggy', parts: [P('beam3', 3, 1), P('beam', 6, 1), P('beam', 2, 1), P('cab_jeep', 4, 2), P('cage', 4, 4), P('nose', 6, 2), P('e_scoot', 3, 2), P('e_scoot', 3, 3), P('tank', 2, 2), P('rocket', 1, 1), P('stepney', 2, 3), P('w_off', 2, 1), P('w_off', 6, 1)] },
  truck: { name: 'Highway Raja', parts: [P('beam3', 1, 1), P('beam3', 4, 1), P('beam3', 7, 1), P('tray', 1, 2), P('tray', 3, 2), P('cab_truck', 5, 2), P('e_diesel', 7, 2), P('tank2', 1, 3), P('bumper', 9, 2), P('w_off', 2, 1), P('w_off', 4, 1), P('w_off', 8, 1)] },
  auto: { name: 'Auto Rocket', parts: [P('beam3', 3, 1), P('panel', 6, 1), P('cab_rick', 4, 2), P('e_scoot', 3, 2), P('e_scoot', 3, 3), P('nose', 6, 2), P('tank', 2, 2), P('rocket', 2, 1), P('w_small', 3, 1), P('w_small', 6, 1)] },
  monster: { name: 'Yeti Crusher', parts: [P('beam3', 2, 2), P('beam3', 5, 2), P('tray', 2, 3), P('cab_jeep', 4, 3), P('cage', 4, 5), P('e_petrol', 6, 3), P('rocket', 1, 2), P('spring', 5, 1), P('bumper', 8, 2), P('tank', 1, 3), P('w_monster', 2, 2), P('w_monster', 7, 2)] },
};

export const UPGRADES = {
  engine: { name: 'Engine', info: '+7% power', max: 10, base: 450 },
  grip:   { name: 'Tyres', info: '+5% grip', max: 10, base: 400 },
  susp:   { name: 'Shocks', info: 'Softer landings', max: 10, base: 350 },
  fuel:   { name: 'Fuel', info: '+9% capacity', max: 10, base: 300 },
  armour: { name: 'Armour', info: '+12% strength', max: 10, base: 400 },
};
export const upCost = (k, lvl) => Math.round(UPGRADES[k].base * Math.pow(1.9, lvl) / 10) * 10;

/** Is this build a bike? */
export const isBike = parts => parts.some(p => p.id === 'cab_bike');
export const isWheel = id => PARTS[id].cat === 'wheel';

/** Which grid cells are solid, as a Map "c,r" -> index into parts. */
export function occupancy(parts) {
  const m = new Map();
  parts.forEach((p, i) => {
    const d = PARTS[p.id]; if (d.cat === 'wheel') return;
    for (let x = 0; x < d.w; x++) for (let y = 0; y < d.h; y++) m.set((p.c + x) + ',' + (p.r + y), i);
  });
  return m;
}

/** Indices of parts joined (edge to edge) to the cabin. Wheels follow their host part. */
export function connectedToCab(parts) {
  const occ = occupancy(parts), seen = new Set();
  const cab = parts.findIndex(p => PARTS[p.id].cat === 'cab');
  if (cab < 0) return seen;
  const q = [cab]; seen.add(cab);
  while (q.length) {
    const p = parts[q.pop()], d = PARTS[p.id];
    for (let x = 0; x < d.w; x++) for (let y = 0; y < d.h; y++)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = occ.get((p.c + x + dx) + ',' + (p.r + y + dy));
        if (j !== undefined && !seen.has(j)) { seen.add(j); q.push(j); }
      }
  }
  parts.forEach((p, i) => { if (isWheel(p.id) && seen.has(occ.get(p.c + ',' + p.r))) seen.add(i); });
  return seen;
}

/** Can `id` go at (c,r)? Returns '' if so, otherwise the reason. */
export function placeError(parts, id, c, r) {
  const d = PARTS[id];
  if (c < 0 || r < 0 || c + d.w > GRID_W || r + d.h > GRID_H) return 'Outside the grid';
  const occ = occupancy(parts);
  if (d.cat === 'wheel') {
    if (!occ.has(c + ',' + r)) return 'Wheels need a part to hang from';
    if (occ.has(c + ',' + (r - 1))) return 'Something is in the way underneath';
    if (parts.some(p => isWheel(p.id) && p.c === c)) return 'There is already a wheel here';
    if (parts.some(p => isWheel(p.id) && Math.abs(p.c - c) * CS < (PARTS[p.id].r + d.r) * 0.85)) return 'Too close to the next wheel';
    if (parts.filter(p => isWheel(p.id)).length >= 5) return 'Five axles is the limit';
    return '';
  }
  for (let x = 0; x < d.w; x++) for (let y = 0; y < d.h; y++) if (occ.has((c + x) + ',' + (r + y))) return 'That space is taken';
  if (d.max && parts.filter(p => p.id === id).length >= d.max) return `Only ${d.max} of these fit on one vehicle`;
  return '';
}
