// Floor 11, "Low Orbit": the show's own space station, where it is all sent out from. Nobody has
// been up to look at it in some time, and it has been getting on with things.
//
// It is a wheel. The Spindle is the hub, and four spokes go out of it: south to the Airlock, west and
// east to the rim, north to the Big Board, which is the last room. The rim goes all the way round but for
// the Inner Hatch, which is shut between the Breathing Room and the Gallery until the key's keeper is
// dead. So the way to the key is the western half of the rim, and the way back from it is the Gallery,
// straight down past the Big Window to the Spindle. The eastern half and the Unlit Module nobody
// need have been in. Both ways round from the Airlock are open from the start.
//
// Each room that is fought in has a gravity switch, a post in the open middle of it, and something solid
// standing about to be thrown at. Three rooms are light when they are come upon: the Tomato Module,
// the Big Window and the Unlit Module. See src/game/gravity.js.
//
//   V  a gravity switch, up          v  a gravity switch that is down when it is come upon
//   n  strut, floor to ceiling       d  air tank (2 by 2)          l  strip lamp
//   t  galley table (3 by 1)         k  food lockers (3 by 1)      f  cargo under a net (2 by 1)
//   h  grow rack (3 by 1)            p  planter (2 by 2)           w  drum washer (2 by 1)
//   e  treadmill (2 by 1)            u  weights (3 by 1)           s  suit on a stand
//   c  console (3 by 1)              m  screen (5 by 1)            o  telescope (2 by 2)
//   i  porthole, with the planet in it (3 by 1)                    j  the spindle itself (2 by 2)
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks, or is thrown, and nothing that flies.

import { FLOOR_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

/** For themes.js, with the others. The planet's light from under the windows, and strips along the floor. */
export const LOW_ORBIT_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'low_orbit',
  name: 'Low Orbit',
  look: 'orbit',
  ambientTint: 0x9fb4d8,
  coldTint: 0xffb070,
});

const ROOMS = Object.freeze([
  {
    name: 'The Airlock', x: 38, z: 74, role: 'start', style: 'airlock',
    rows: [
      '1b.T.$....L.P..2',
      '................',
      '................',
      '..s.........s...',
      '................',
      '................',
      '................',
      '............A...',
      'C...f_....f_....',
      '................',
      'l..............l',
    ],
  },
  {
    name: 'The Reheating Bay', x: 12, z: 50, style: 'galley',
    monsters: ['freeze_dried_dinner', 'freeze_dried_dinner', 'the_vacuum', 'freeze_dried_dinner', 'unoccupied_suit', 'freeze_dried_dinner'],
    loot: { gold: 330, items: { frag_grenade: 1, healing_potion: 1 } },
    rows: [
      'lk__......k__..l',
      '................',
      '..*..........*..',
      '................',
      '....t__..t__....',
      '................',
      '..*.......*.....',
      '.......V........',
      '..*.............',
      '................',
      '....t__..t__....',
      '................',
      '..*..........*..',
      'lX.............l',
    ],
  },
  {
    name: 'The Tomato Module', x: 8, z: 26, style: 'garden',
    monsters: ['slack_tether', 'unoccupied_suit', 'the_vacuum', 'unoccupied_suit'],
    loot: { gold: 370, items: { travel_meteor: 1, pocket_storm: 1 } },
    rows: [
      'l................l',
      '..................',
      '..h__......h__....',
      '..................',
      '.*..........*..*..',
      '..................',
      '..p_........p_....',
      '..__........__....',
      '........v.........',
      '..................',
      '..h__......h__....',
      '..................',
      '.*.....*.......*..',
      '..................',
      '..................',
      'lX...............l',
    ],
  },
  {
    name: 'The Mandatory Gym', x: 64, z: 50, style: 'gym',
    monsters: ['the_ballast', 'unoccupied_suit', 'the_ballast', 'night_shift'],
    loot: { gold: 390, items: { stim_injector: 1, healing_potion: 1 } },
    rows: [
      'lu__..........u__l',
      '..................',
      '...*..........*...',
      '..................',
      '.....e_....e_.....',
      '..................',
      '..................',
      '........V....*....',
      '....n.............',
      '.....e_....e_.....',
      '..............n...',
      '...*..........*...',
      '..................',
      'lX...............l',
    ],
  },
  {
    name: 'The Big Window', x: 64, z: 26, style: 'window', rank: 1,
    monsters: ['slack_tether', 'the_ballast', 'lapsed_satellite', 'night_shift', 'lapsed_satellite'],
    loot: { gold: 420, items: { panacea: 1, stim_injector: 1 } },
    rows: [
      'l.i__..i__..i__..l',
      '..................',
      '....*..........*..',
      '..................',
      '......o_..........',
      '......__......n...',
      '..................',
      '............*.....',
      '.........v........',
      '..................',
      '....n.........n...',
      '..................',
      '..*............*..',
      '..................',
      '..................',
      'lX...............l',
    ],
  },
  {
    name: 'Sock Recovery', x: 10, z: 72, style: 'laundry',
    monsters: ['the_vacuum', 'freeze_dried_dinner', 'lapsed_satellite', 'freeze_dried_dinner', 'freeze_dried_dinner', 'night_shift'],
    loot: { gold: 360, items: { decoy_hologram: 1, healing_potion: 1 } },
    rows: [
      'lw_.w_......w_.w_l',
      '..................',
      '..*...........*...',
      '..................',
      '....w_.....w_.....',
      '..................',
      '........V.........',
      '..*.......*.......',
      '..................',
      '....w_.....w_.....',
      '..................',
      '..*...........*...',
      '..................',
      'lX...............l',
    ],
  },
  {
    name: 'The Unlit Module', x: 64, z: 72, style: 'unlit', rank: 2, dark: true,
    monsters: ['the_ballast', 'slack_tether', 'the_vacuum', 'lapsed_satellite', 'night_shift'],
    loot: { gold: 520, items: { panacea: 1, phoenix_feather: 1 } },
    rows: [
      'l..............l',
      '................',
      '..d_........d_..',
      '..__........__..',
      '......*.........',
      '.............*..',
      '................',
      '.......v....*...',
      '................',
      '..d_........d_..',
      '..__........__..',
      '......*...*.....',
      '................',
      'lX.............l',
    ],
  },
  {
    name: 'The Bunk Room', x: 24, z: 3, role: 'safe', style: 'bunks',
    rows: [
      '3b.T.$..L.P..l',
      '..............',
      '..............',
      '........t__...',
      '..............',
      '..............',
      '..............',
      '..............',
      '...D......s...',
      'l............l',
    ],
  },
  {
    name: 'The Breathing Room', x: 44, z: 1, role: 'key', style: 'breathing', monsters: ['life_support'],
    loot: { gold: 580, items: { phoenix_feather: 1 } },
    rows: [
      'l..d_........d_....l',
      '...__........__.....',
      '....................',
      '....................',
      '....n..........n....',
      '....................',
      '............*.......',
      '....................',
      '........V...........',
      '....n..........n....',
      '....................',
      '...d_.....d_........',
      'lX.__.....__.......l',
    ],
  },
  {
    name: 'The Big Board', x: 36, z: 18, role: 'exit', style: 'board', monsters: ['mission_control'],
    loot: { gold: 840, items: {} },
    rows: [
      'l.m____..m____..m____..l',
      '...........*............',
      '........................',
      '........................',
      '........................',
      '.....n............n.....',
      '........................',
      '........................',
      '........................',
      '........................',
      '...........V............',
      '........................',
      '........................',
      '........................',
      '........................',
      '.....n............n.....',
      '........................',
      '........................',
      '..c__..............c__..',
      '........................',
      '.....................E..',
      'lX.....................l',
    ],
  },
]);

const down = (width, length) => Array.from({ length }, () => ','.repeat(width));

const HALLS = Object.freeze([
  {
    name: 'The Spindle', x: 38, z: 50,
    rows: [
      '##,4,,,,,,,,5,##',
      '#,,,,,,,,,,,,,,#',
      ',,,,,,,,,,,,,,,,',
      ',,,H,,,,,,,,M,,,',
      ',,,,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,,,',
      ',,,,,,,j_,,,,,,,',
      ',,,,,,,__,,,,,,,',
      ',,,,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,,,',
      ',,,K,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,,,',
      '#,,,,,,,,,,,,,,#',
      '##,,,,,,,,,,,,##',
    ],
  },
  // The spokes.
  { x: 45, z: 40, rows: down(2, 10) },
  { x: 45, z: 64, rows: down(2, 10) },
  { x: 28, z: 56, rows: down(10, 2) },
  { x: 54, z: 56, rows: down(10, 2) },
  // The rim, from the Airlock round by the west to the key.
  { x: 28, z: 78, rows: down(10, 2) },
  { x: 18, z: 64, rows: down(2, 8) },
  { x: 18, z: 42, rows: down(2, 8) },
  { x: 16, z: 8, rows: down(2, 18) },
  { x: 18, z: 8, rows: down(6, 2) },
  { x: 38, z: 8, rows: down(6, 2) },
  // And round by the east, as far as the Big Window.
  { x: 54, z: 78, rows: down(10, 2) },
  { x: 72, z: 64, rows: down(2, 8) },
  { x: 74, z: 42, rows: down(2, 8) },
  // The Gallery, with the Inner Hatch near the top of it. It looks into the Big Window all along the way, and has a door to it.
  { name: 'The Gallery', x: 61, z: 14, rows: [...down(2, 2), 'GG', ...down(2, 39)] },
  { x: 63, z: 28, rows: Array(12).fill(0).map((_, i) => (i === 4 || i === 5 ? ',' : '"')) },
]);

/** personMark does this once they are in people/index.js: until then it knows nobody of these. */
const person = (id, name, facing) => ({ kind: 'person', id, name, facing });

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  G: { kind: 'gate', id: 'inner_hatch', name: 'The Inner Hatch', opensWith: ['The Breathing Room'], says: 'inner_hatch' },
  1: {
    kind: 'sign', id: 'f11_sign_airlock', name: 'Before You Go Out',
    lines: [
      'THERE ARE TWO DOORS. Do not open the other one. You will know which it is by the quiet.',
      'Days since anybody opened the other one: NOT APPLICABLE.',
    ],
  },
  2: {
    kind: 'sign', id: 'f11_sign_switch', name: 'Gravity, by the Room',
    lines: [
      'SWITCH UP: things weigh what they weigh. SWITCH DOWN: whoever is hit keeps going. This includes you.',
      'What they meet on the way will hurt them. This also includes you.',
      'It stays thrown for four seconds. Please settle any disagreement by then.',
    ],
  },
  3: {
    kind: 'sign', id: 'f11_sign_bunks', name: 'Bunk Allocation',
    lines: ['THE BUNKS ON THE CEILING are also taken.'],
  },
  4: {
    kind: 'sign', id: 'f11_sign_wheel', name: 'You Are Here',
    lines: [
      'IT IS A WHEEL. If you are lost, keep going. If you have been here before, you are not lost.',
      'The key is most of the way round to the west. The Inner Hatch is the short way, and is shut from the other side.',
    ],
  },
  5: {
    kind: 'sign', id: 'f11_sign_count', name: 'About the Count',
    lines: [
      'IT IS ONLY A COUNT. It has reached nothing many times, and most of us are still here.',
      'What comes at nothing depends on the switch. With weight, it falls. Without, it goes off, and so do you.',
    ],
  },
  A: person('f11_attendant', 'The Airlock Attendant', -Math.PI / 2),
  H: person('f11_relief', 'The Relief Crew, Early', Math.PI / 4),
  M: person('f11_ground', 'The Voice From the Ground', -Math.PI / 4),
  K: person('f11_gardener', 'The Gardener, Tethered', (3 * Math.PI) / 4),
  D: person('f11_sleeper', 'The Off-Duty Astronaut', Math.PI / 2),
});

const STRIP = 0xcfe4ff;
const EARTH = 0x7fb8ff;

/** A post with a lever. `light` is whether its room is so before anybody has touched it. */
const gravitySwitch = (light) => ({
  type: 'gravitySwitch', solid: { radius: 0.3 }, low: true, gravity: { light }, light: { color: light ? 0x8fd0ff : 0xffb070, intensity: 20, distance: 7, y: 1.3 },
});

const FURNITURE = Object.freeze({
  V: gravitySwitch(false),
  v: gravitySwitch(true),
  n: { type: 'strut', solid: { radius: 0.36 } },
  d: { type: 'airTank', width: 2, depth: 2, solid: { radius: 0.9 } },
  l: { type: 'stripLamp', solid: { radius: 0.24 }, light: { color: STRIP, intensity: 44, distance: 14, y: 2 }, halo: { y: 2 } },
  t: { type: 'galleyTable', width: 3, depth: 1, solid: { halfX: 1.38, halfZ: 0.4 }, low: true },
  k: { type: 'foodLockers', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.4 } },
  f: { type: 'cargoNet', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.42 }, low: true },
  h: { type: 'growRack', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.38 }, light: { color: 0xff9ad8, intensity: 18, distance: 7, y: 1.6 } },
  p: { type: 'planter', width: 2, depth: 2, solid: { halfX: 0.88, halfZ: 0.88 }, low: true },
  w: { type: 'drumWasher', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.42 } },
  e: { type: 'treadmill', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.4 }, low: true },
  u: { type: 'weightRack', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.38 } },
  s: { type: 'suitStand', solid: { radius: 0.32 }, low: true },
  c: { type: 'flightConsole', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.4 }, low: true, light: { color: 0x9fffd0, intensity: 16, distance: 6, y: 1.2 } },
  m: { type: 'boardScreen', width: 5, depth: 1, solid: { halfX: 2.45, halfZ: 0.24 }, light: { color: EARTH, intensity: 40, distance: 12, y: 1.8 }, halo: { pool: 8 } },
  o: { type: 'telescope', width: 2, depth: 2, solid: { radius: 0.8 } },
  i: { type: 'porthole', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.2 }, light: { color: EARTH, intensity: 34, distance: 11, y: 1.5 }, halo: { pool: 6 } },
  j: { type: 'spindle', width: 2, depth: 2, solid: { radius: 0.92 }, light: { color: STRIP, intensity: 40, distance: 16, y: 2.6 } },
});

const drawn = drawnFloor({
  number: 11, theme: LOW_ORBIT_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});

/** The switches of a floor, one to a room at most. Each goes by its room's name, as everything in a save does. */
export function switchesOf({ rooms, plans }) {
  return rooms.flatMap(({ id, name }) => plans.get(id).props.filter(({ gravity }) => gravity)
    .map(({ x, z, gravity }) => ({ id: name, roomId: id, x, z, starts: gravity.light })));
}

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildLowOrbit(options) {
  const dungeon = drawn(options);
  return { ...dungeon, switches: switchesOf(dungeon) };
}
