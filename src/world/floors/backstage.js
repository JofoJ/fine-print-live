// Floor 8, "Backstage": what is behind the seven floors above and under them. Everything that
// was ever struck is kept here, stood on end, with the unpainted side out.
//
// It goes round. The passage in the middle, the Crossover, has a way to the entrance, the prop
// store, the scene dock and the last room, and the rest is a ring that comes back to it. The ring
// is shut between the wardrobe and the green room until the key's keeper is dead, so the way to
// the key is the long one, by the prop store, the fly tower and the works. The Pass Door then
// opens on a way back by the wardrobe and the dock, which nobody need have been in. Three of its
// places have a revolve: see src/game/revolve.js, and REVOLVES below.
//
//   Struck sets, seen from behind, one for each floor:
//   o  office (3 by 1)            u  ship, a pool on end (3 by 1)   r  fair (3 by 1)
//   k  library (3 by 1)           d  departures (3 by 1)            h  castle (3 by 1)
//   n  a sign of The Blocks (3 by 1)
//   Everything else:
//   p  prop shelves (3 by 1)      f  touring case (2 by 1)     m  dress form
//   c  costume rail (3 by 1)      y  mirror with bulbs (2 by 1)     a  backcloth, lit from behind (5 by 1)
//   e  rope rail (3 by 1)         g  counterweights (2 by 1)   q  trap works (2 by 2)
//   v  the drum that moves the floors (3 by 3)                 t  paint table (2 by 1)
//   w  work lamp                  l  ghost light
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies.

import { BACKSTAGE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'The Stage Door', x: 39, z: 64, role: 'start', style: 'door',
    rows: [
      '1b.T.$....L.P..2',
      '................',
      '................',
      '..f_........m...',
      '................',
      'C...............',
      '................',
      '................',
      '..f_......y_....',
      '................',
      'l..............l',
    ],
  },
  {
    name: 'The Prop Store', x: 14, z: 44, style: 'store',
    monsters: ['breakaway', 'stand_in', 'breakaway', 'trapdoor'],
    loot: { gold: 220, items: { frag_grenade: 1, healing_potion: 1 } },
    rows: [
      'w.........p__....w',
      '..................',
      '.p__..........p__.',
      '..................',
      '....*.......*.....',
      '.p__...f_.........',
      '..................',
      '..........*.......',
      '.p__...........m..',
      '.....*............',
      '..................',
      '.p__...p__...p__..',
      '..................',
      'wX...............w',
    ],
  },
  {
    name: 'The Fly Tower', x: 12, z: 18, style: 'tower',
    monsters: ['counterweight', 'limelight', 'counterweight', 'safety_curtain'],
    loot: { gold: 250, items: { travel_meteor: 1, pocket_storm: 1 }, gear: ['housebroken_storm'] },
    rows: [
      'w..............w',
      '................',
      'e__..........e__',
      '................',
      '....*.....*.....',
      '................',
      'g_............g_',
      '................',
      '.......l........',
      '................',
      'g_............g_',
      '................',
      '....*.....*.....',
      '................',
      'e__..........e__',
      '................',
      '................',
      'wX.............w',
    ],
  },
  {
    name: 'The Works', x: 12, z: 0, style: 'works',
    monsters: ['counterweight', 'safety_curtain', 'limelight', 'trapdoor', 'counterweight'],
    loot: { gold: 260, items: { travel_meteor: 1, stim_injector: 1 }, gear: ['patient_star'] },
    rows: [
      'w................w',
      '........*.........',
      '..*...........*...',
      '..................',
      '.......v__........',
      '.......___........',
      '.......___........',
      '..................',
      '...*.......*......',
      '..................',
      '..................',
      'wX..........f_...w',
    ],
  },
  {
    name: 'The Scene Dock', x: 62, z: 43, style: 'dock', rank: 1,
    monsters: ['safety_curtain', 'limelight', 'stand_in', 'breakaway', 'breakaway'],
    loot: { gold: 260, items: { panacea: 1, stim_injector: 1 }, gear: ['borrowed_tomorrow'] },
    rows: [
      'w.o__.........r__..w',
      '....................',
      '....................',
      '..*..............*..',
      '....................',
      '....................',
      '....................',
      '....................',
      '..................*.',
      '....................',
      '....................',
      '....................',
      '..*..............*..',
      '....................',
      '....................',
      'wX..........h__.t_.w',
    ],
  },
  {
    name: 'The Wardrobe', x: 64, z: 22, style: 'wardrobe',
    monsters: ['pantomime_half', 'pantomime_half', 'stand_in', 'stand_in', 'pantomime_half'],
    loot: { gold: 240, items: { decoy_hologram: 1, healing_potion: 1 }, gear: ['small_moon_crown'] },
    rows: [
      'wy_..............w',
      '..................',
      '..c__........c__..',
      '..................',
      '......*....*......',
      '..c__........c__..',
      '..................',
      '...*..........*...',
      '..c__........c__..',
      '..................',
      '.........*........',
      '..m..........m....',
      '..................',
      'wX...............w',
    ],
  },
  {
    name: 'The Trap Room', x: 62, z: 66, style: 'trap', rank: 2, dark: true,
    monsters: ['trapdoor', 'trapdoor', 'counterweight', 'pantomime_half', 'trapdoor'],
    loot: { gold: 330, items: { panacea: 1, phoenix_feather: 1 }, gear: ['third_law_boots'] },
    rows: [
      'w..............w',
      '................',
      '..q_........q_..',
      '..__........__..',
      '.....*.....*....',
      '................',
      '................',
      '........*.......',
      '................',
      '..q_........q_..',
      '..__........__..',
      '.....*.....*....',
      '................',
      'wX.............w',
    ],
  },
  {
    name: 'The Green Room', x: 68, z: 4, role: 'safe', style: 'green',
    rows: [
      '3b.T.$..L.P..l',
      '..............',
      '..............',
      '.........f_...',
      '..............',
      '..............',
      '..y_......D...',
      '..............',
      '..............',
      'l............l',
    ],
  },
  {
    name: 'The Rehearsal Room', x: 38, z: 0, role: 'key', style: 'rehearsal', monsters: ['dress_rehearsal'],
    loot: { gold: 360, items: { phoenix_feather: 1 }, gear: ['spare_heartbeat'] },
    rows: [
      'w.y_...a____...y_..w',
      '....................',
      '....................',
      '..c__..........c__..',
      '....................',
      '....................',
      '..........*.........',
      '....................',
      '....................',
      '..c__..........c__..',
      '....................',
      '....................',
      'wX.................w',
    ],
  },
  {
    name: 'The Wrong Side of the Set', x: 35, z: 16, role: 'exit', style: 'wrongSide',
    monsters: ['prop_master'],
    loot: { gold: 520, items: {} },
    rows: [
      'w.a____...u__...a____..w',
      '...........*............',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '...*................*...',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '..k__..............d__..',
      '.....................E..',
      'wX...................n__',
    ],
  },
]);

const HALLS = Object.freeze([
  {
    name: 'The Crossover', x: 40, z: 44,
    rows: [
      ',,4,,,,,,,,5,,',
      ',H,,,,,,,,,,V,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,',
      ',,,,,,,,,,,,K,',
      ',,,,,,,,,,,,,,',
    ],
  },
  { x: 46, z: 38, rows: [',,', ',,', ',,', ',,', ',,', ',,'] }, // The last room.
  { x: 46, z: 58, rows: [',,', ',,', ',,', ',,', ',,', ',,'] }, // The entrance.
  { x: 32, z: 50, rows: [',,,,,,,,', ',,,,,,,,'] },
  { x: 54, z: 50, rows: [',,,,,,,,', ',,,,,,,,'] },
  { x: 20, z: 36, rows: [',,', ',,', ',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 72, z: 36, rows: [',,', ',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 18, z: 12, rows: [',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 74, z: 14, rows: [',,', ',,', ',,', 'GG', ',,', ',,', ',,', ',,'] }, // The Pass Door.
  { x: 30, z: 6, rows: [',,,,,,,,', ',,,,,,,,'] },
  { x: 58, z: 8, rows: [',,,,,,,,,,', ',,,,,,,,,,'] },
  { x: 68, z: 59, rows: [',,', ',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 55, z: 70, rows: [',,,,,,,', ',,,,,,,'] },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  G: { kind: 'gate', id: 'pass_door', name: 'The Pass Door', opensWith: ['The Rehearsal Room'], says: 'pass_door' },
  1: {
    kind: 'sign', id: 'f8_sign_door', name: 'Stage Door Notice',
    lines: [
      'YOU ARE NOT HERE. If anybody asks, neither is any of this.',
      'Whistling is forbidden. The last person to whistle was a floor manager, and then was several.',
    ],
  },
  2: {
    kind: 'sign', id: 'f8_sign_sandbags', name: 'Mind Your Head',
    lines: [
      'WHAT GOES UP IS INSURED. What it lands on is not.',
      'A weight that has just come down cannot go up again for a moment. That is the moment.',
    ],
  },
  3: {
    kind: 'sign', id: 'f8_sign_green', name: 'Green Room Rules',
    lines: ['QUIET. A contestant is resting. It may be you.'],
  },
  4: {
    kind: 'sign', id: 'f8_sign_revolve', name: 'Working Revolve',
    lines: [
      'IT GOES ROUND. When the rim lights up, it is about to. You may stay on. It will not mind.',
      'Nothing on it will touch you. We had it looked at, after.',
    ],
  },
  5: {
    kind: 'sign', id: 'f8_sign_last_room', name: 'Silence Past Here',
    lines: [
      'THE PROP MASTER IS COUNTING. Do not interrupt unless you have brought something back.',
      'He has kept one of everything that was ever used on you. Be flattered from a distance.',
    ],
  },
  H: {
    kind: 'person', id: 'f8_fly_hand', name: 'The Fly Hand', facing: Math.PI / 4,
    lines: [
      "I drop the floors in. All of them. You ever feel one wobble as you landed? That's me, waving.",
      "Weights come down where you were. So be somewhere you weren't, then go back and hit it.",
    ],
  },
  V: {
    kind: 'person', id: 'f8_prompter', name: 'The Prompter', facing: -Math.PI / 4,
    lines: [
      "I've whispered to every contestant we've had. Mostly it's \"behind you\".",
      "That curtain out there is iron, and only at the front. Go round. Better yet, let the floor go round.",
    ],
  },
  K: {
    kind: 'person', id: 'f8_set_painter', name: 'The Set Painter', facing: (-3 * Math.PI) / 4,
    lines: [
      "Nobody looks at the back. I've signed every one of them. The castle took me an afternoon.",
      "If a hatch in the floor looks new, it isn't a hatch. I'd know, I'd have painted it.",
    ],
  },
  D: {
    kind: 'person', id: 'f8_dresser', name: 'The Dresser', facing: -Math.PI / 2,
    lines: [
      'I had you down as a medium. Hold still. No? They never hold still.',
      "The Dress Rehearsal does all of it twice, in the same place. So don't go back to where you were standing.",
    ],
  },
});

const TUNGSTEN = 0xffc98a;
const WORK = 0xffe2b8;

const struck = (type) => ({ type, width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.4 } });

const FURNITURE = Object.freeze({
  o: struck('struckOffice'),
  u: struck('struckShip'),
  r: struck('struckFair'),
  k: struck('struckLibrary'),
  d: struck('struckDepartures'),
  h: struck('struckCastle'),
  n: struck('struckSign'),
  p: { type: 'propShelves', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.4 } },
  f: { type: 'touringCase', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.42 }, low: true },
  m: { type: 'dressForm', solid: { radius: 0.3 }, low: true },
  c: { type: 'costumeRail', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.34 } },
  y: { type: 'bulbMirror', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.42 }, light: { color: 0xffe0b0, intensity: 18, distance: 7, y: 1.5 } },
  a: { type: 'backcloth', width: 5, depth: 1, solid: { halfX: 2.45, halfZ: 0.24 }, light: { color: 0xff9a5a, intensity: 42, distance: 12, y: 1.8 }, halo: { pool: 8 } },
  e: { type: 'ropeRail', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.3 } },
  g: { type: 'counterweights', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.4 }, low: true },
  q: { type: 'trapWorks', width: 2, depth: 2, solid: { halfX: 0.9, halfZ: 0.9 }, low: true, light: { color: 0xffb060, intensity: 16, distance: 7, y: 1.2 } },
  v: { type: 'floorDrum', width: 3, depth: 3, solid: { radius: 1.36 }, light: { color: TUNGSTEN, intensity: 26, distance: 9, y: 2.2 } },
  t: { type: 'paintTable', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.42 }, low: true },
  w: { type: 'workLamp', solid: { radius: 0.26 }, light: { color: WORK, intensity: 46, distance: 14, y: 2.1 }, halo: { y: 2 } },
  l: { type: 'ghostLight', solid: { radius: 0.24 }, low: true, light: { color: TUNGSTEN, intensity: 34, distance: 12, y: 1.6 }, halo: { y: 1.6 } },
});

/**
 * The scenery of a revolve: `x` and `z` are from its middle to the middle of a flat, `halfX` and
 * `halfZ` half of how long and thick it is, before it has gone round at all. `set` is what it is of.
 * One set along x has its painted face to -z, and one along z its to -x, unless it is `faced` -1.
 */
const along = (x, z, half, set, faced = 1) => ({ x, z, halfX: half, halfZ: 0.16, set, faced });
const across = (x, z, half, set, faced = 1) => ({ x, z, halfX: 0.16, halfZ: half, set, faced });

const REVOLVES = Object.freeze([
  // Two walls with a lane between them: the way through is open to two of the four ways at a time.
  { id: 'crossover', room: null, x: 47, z: 51, radius: 4.5, every: 11, flats: [along(0, -1.5, 3.1, 'office', -1), along(0, 1.5, 3.1, 'ship')] },
  // One long wall and a return: whoever shoots from range loses sight of you, or finds it.
  { id: 'dock', room: 'The Scene Dock', x: 72, z: 51, radius: 5, every: 13, flats: [along(0, 0, 3.8, 'fair'), across(0.9, 1.62, 1.44, 'library')] },
  // A room with one wall missing, which is what a set is, and a piece that stands on its own before it.
  {
    id: 'last', room: 'The Wrong Side of the Set', x: 47, z: 26, radius: 6.5, every: 17,
    flats: [along(0, -2.6, 3.9, 'castle'), across(-3.9, -0.5, 1.94, 'departures'), across(3.9, -0.5, 1.94, 'library', -1), along(0, 4.4, 1.9, 'fair', -1)],
  },
]);

const drawn = drawnFloor({
  number: 8, theme: BACKSTAGE_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildBackstage(options) {
  const dungeon = drawn(options);
  const roomIdOf = (name) => (name === null ? null : dungeon.rooms.find((room) => room.name === name).id);
  return { ...dungeon, revolves: REVOLVES.map(({ room, ...revolve }) => ({ ...structuredClone(revolve), roomId: roomIdOf(room) })) };
}
