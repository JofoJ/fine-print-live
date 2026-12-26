// Floor 13, "The Glasshouse": the garden of a starship that set out with ten thousand asleep and a garden to
// feed them. Nobody has woken. The garden did very well.
//
// It is one long nave under ribs and glass, from the Potting Shed in the south to the Night Garden in the north,
// whose dome is seen over everything from the Transept on. Its wings lie on both sides of it, behind glass, and
// round the back of them goes a gallery, west and east. So there are two ways to every room but the last two:
// from the nave, and from behind. The Long Border is thin and runs beside the nave for half its length; the
// Compost Core and the Grafting Theater are round; the Mushroom Decks are two decks and a bend.
//
// The Tool Room is shut until any four of the seven rooms that are fought in are won. Its shutter hangs at the
// Transept, three metres short of its door, so that nobody can reach past the one to open the other.
//
// `lamps` is what src/game/growth.js goes by: { id, roomId, x, z, reach, bed }. A room that is fought in has two
// or three, the halls have one here and there, and the last room has five, one to a bed, each with the `bed` of
// the room that lights it. `beds` is where those are: { bed, roomId, x, z }, the middle of each. `pools` are the
// Lily Tanks', which Soak whoever is in them and not on a leaf, tide or no tide: src/game/tide.js.
//
//   i  where a lamp stands, no wall    l  a glow pod, the only light there is until a lamp is lit
//   d  seed drawers (3 by 1)           D  low drawers (2 by 1)          f  fern trough (3 by 1)
//   F  border bed (1 by 3)             t  clipped yew                   r  mushroom rack (3 by 1)
//   u  a mushroom, large (2 by 2)      j  the core (4 by 4)             c  compost bay (3 by 2)
//   a  sideways tree (2 by 2)          k  fruit crates (2 by 1)         w  lily pool (5 by 4), no wall
//   q  water tank (2 by 2)             o  grafting table (3 by 1)       y  bell jar
//   s  instrument stand                z  cold drawers (3 by 1)         p  potting bench (3 by 1)
//   v  stacked pots                    V  wheelbarrow (2 by 1)          n  tool board (5 by 1)
//   g  a mower, retired (2 by 2)       O  dew fountain (2 by 2)         e  star dial (4 by 4), no wall
//   5 to 9  the beds of the Night Garden (3 by 3), no wall: mushrooms, orchard, lilies, compost, grafting
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops whoever walks, or is
// thrown, and nothing that flies.

import { GLASSHOUSE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

/**
 * STAND-INS. The Glasshouse's own monsters are made in another part (glasshouseMonsters.js). Until they are here
 * each has somebody of Floor 11's in its place. To let the real ones in, make this table empty: nothing else
 * here names a monster of another floor.
 */
export const STAND_INS = Object.freeze({
  the_climber: 'slack_tether',
  delayed_bulb: 'freeze_dried_dinner',
  full_snapdragon: 'lapsed_satellite',
  nodding_poppy: 'the_vacuum',
  the_pruner: 'unoccupied_suit',
  heavy_can: 'the_ballast',
  the_dimmer: 'night_shift',
  head_gardener: 'life_support',
  the_perennial: 'mission_control',
});
const growing = (...kinds) => kinds.map((kind) => STAND_INS[kind] ?? kind);

const ROOMS = Object.freeze([
  {
    name: 'The Potting Shed', x: 43, z: 95, role: 'start', style: 'shed',
    rows: [
      '1b.T.$....L.P...',
      '................',
      '...........J..v.',
      '..............G.',
      '................',
      '................',
      '................',
      '....A...........',
      'C..p__....p__..v',
      '................',
      'l.....V_.v.....l',
    ],
  },
  {
    name: 'The Seed Library', x: 25, z: 78, style: 'seeds',
    monsters: growing('delayed_bulb', 'delayed_bulb', 'the_pruner', 'delayed_bulb', 'the_climber'),
    loot: { gold: 420, items: { healing_potion: 1, frag_grenade: 1 } },
    rows: [
      'ld__....d__d__d__..l',
      '....................',
      '.....*..D_.....*....',
      '....................',
      '...d__.......d__....',
      '.........*..........',
      '....................',
      '......i..*...i......',
      '....................',
      '..........*.........',
      '...d__.......d__....',
      '....................',
      '....*....D_....*....',
      '....................',
      'l..................X',
    ],
  },
  {
    name: 'The Long Border', x: 57, z: 62, style: 'border',
    monsters: growing('full_snapdragon', 'nodding_poppy', 'the_pruner', 'delayed_bulb', 'delayed_bulb'),
    loot: { gold: 420, items: { stim_injector: 1, healing_potion: 1 } },
    rows: [
      'l........l',
      'F.......NF',
      '_........_',
      '_........_',
      'F........F',
      '_......*._',
      '_...i...._',
      'F.........',
      '_.........',
      '_.........',
      'F..t......',
      '_.....t...',
      '_........F',
      '...*..*.._',
      '........._',
      '.....i...F',
      '........._',
      '...*....._',
      'F........F',
      '_.....t.._',
      '_..t....._',
      'F........F',
      '_......*._',
      '_..*....._',
      'F...i....F',
      '_........_',
      '_........_',
      'F....*....',
      '_.t...t...',
      '_.........',
      'l........X',
    ],
  },
  {
    name: 'The Mushroom Decks', x: 25, z: 59, style: 'mushrooms', dark: true, bed: 'mushrooms',
    monsters: growing('nodding_poppy', 'the_climber', 'the_dimmer', 'nodding_poppy', 'the_pruner'),
    loot: { gold: 440, items: { panacea: 1, pocket_storm: 1 } },
    rows: [
      'l..................l',
      '.r__.r__..r__.r__...',
      '....................',
      '....*....*..........',
      '............i.......',
      '.r__..#####.........',
      '......#####....*....',
      '............u_......',
      '.....u_.....__.r__..',
      '.r__.__.i.*.........',
      '.............*...*..',
      '.........#####......',
      '.........#####.r__..',
      '......*.............',
      '..............i.....',
      '..........r__...*...',
      '...................X',
    ],
  },
  {
    name: 'The Orchard, Sideways', x: 72, z: 62, style: 'orchard', bed: 'orchard',
    monsters: growing('the_climber', 'full_snapdragon', 'the_pruner', 'the_climber', 'the_dimmer'),
    loot: { gold: 440, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      'l..................l',
      '..a_.........a_.....',
      '..__.k_......__.U...',
      '....................',
      '....*......*........',
      '.........i......a_..',
      '.....a_.........__..',
      '.....__.....a_......',
      '.........*..__......',
      '...............*k_..',
      '....................',
      '......i..*...i......',
      '....*..........a_...',
      '...............__...',
      '...a_..*...a_.......',
      '...__......__....*..',
      '.....k_.............',
      'l..................X',
    ],
  },
  {
    name: 'The Grafting Theater', x: 72, z: 82, style: 'grafting', bed: 'grafting',
    monsters: growing('the_pruner', 'the_dimmer', 'the_pruner', 'full_snapdragon'),
    loot: { gold: 440, items: { stasis_plate: 1, stim_injector: 1 } },
    rows: [
      '###............###',
      '#................#',
      '....y........y....',
      '..................',
      '............s.....',
      '..y..s.o__.....y..',
      '..................',
      '....*........*....',
      '.....i..*.*.i...l.',
      '..............*...',
      '..y....o__.....y..',
      '...........s......',
      '......*...........',
      '....y......*.y....',
      '#................#',
      '###.....X......###',
    ],
  },
  {
    name: 'The Lily Tanks', x: 57, z: 40, style: 'lilies', bed: 'lilies',
    monsters: growing('heavy_can', 'the_climber', 'nodding_poppy', 'the_dimmer', 'heavy_can'),
    loot: { gold: 460, items: { panacea: 1, stim_injector: 1 } },
    rows: [
      'l.q_....q_........q_.l',
      '..__....__........__..',
      '......................',
      '...w____.*....w____...',
      '..._____......_____...',
      '..._____....*._____...',
      '..._____..i..._____...',
      '......................',
      '....*.................',
      '......i...*..*..i.....',
      '......................',
      '...w____....*.w____...',
      '..._____......_____...',
      '..._____.*...._____...',
      '..._____......_____...',
      '..................*...',
      '......................',
      'l....................X',
    ],
  },
  {
    name: 'The Compost Core', x: 25, z: 37, style: 'compost', rank: 1, bed: 'compost',
    monsters: growing('full_snapdragon', 'heavy_can', 'delayed_bulb', 'full_snapdragon', 'delayed_bulb', 'the_dimmer'),
    loot: { gold: 520, items: { phoenix_feather: 1, explosive_rune: 1 } },
    rows: [
      '###......l.......###',
      '##................##',
      '#..........*.......#',
      '....c__......c__....',
      '....___..i...___....',
      '....................',
      '......*......*......',
      '...*....j___....*...',
      '........____........',
      '........____........',
      '........____........',
      '.....i........i.....',
      '.......*....*.......',
      '....c__......c__....',
      '....___......___....',
      '#..................#',
      '##................##',
      '###......X.......###',
    ],
  },
  {
    name: 'The Cold Drawers', x: 82, z: 43, role: 'safe', style: 'drawers',
    rows: [
      '3b.T.$...L.Pz__l',
      '................',
      '...K............',
      '.........z__.z__',
      '..........M.....',
      '................',
      '.........z__.z__',
      '................',
      '...............H',
      '.z__......z__...',
      'l..............l',
    ],
  },
  {
    name: 'The Tool Room', x: 14, z: 13, role: 'key', style: 'tools', monsters: growing('head_gardener'),
    loot: { gold: 660, items: { phoenix_feather: 1 } },
    rows: [
      'l.n____.n____.n____l',
      '....................',
      '....................',
      '....................',
      '..........*.........',
      '.....i........i.....',
      '.g_..............g_.',
      '.__..............__.',
      '....................',
      '.........i..........',
      '....................',
      '................p__.',
      '.p__................',
      '....................',
      '....................',
      'l..................X',
    ],
  },
  {
    name: 'The Night Garden', x: 36, z: 4, role: 'exit', style: 'night', monsters: growing('the_perennial'),
    loot: { gold: 960, items: {} },
    rows: [
      '######..................######',
      '####......................####',
      '###........................###',
      '##.......l...5__....l.......##',
      '#............___.i...........#',
      '#............___.............#',
      '..............................',
      '..............................',
      '......9__.....*......6__......',
      '......___............___......',
      '....i.___............___.i....',
      '.............e___.............',
      '.............____.............',
      '.............____.............',
      '...X.........____.......E.....',
      '..............................',
      '..............................',
      '........8__........7__........',
      '........___........___........',
      '......i.___........___.i......',
      '..............................',
      '#............................#',
      '#............................#',
      '##..........................##',
      '###.........l....l.........###',
      '####......................####',
      '######..................######',
    ],
  },
]);

/** What shuts the Tool Room: any four of the others that are fought in. `at` is the shutter, across the hall to it. */
const PERMIT = Object.freeze({
  room: 'The Tool Room', id: 'tool_room', says: 'tool_room', needs: 4, at: Object.freeze({ x: 24, z: 31.5, orientation: 'horizontal', width: 2 }),
});

const across = (width, rows = 2) => Array.from({ length: rows }, () => ','.repeat(width));
/** A wall of glass down one side of the nave or a gallery, and the doors in it, by how many tiles from its top they are. */
const glassDown = (length, ...doors) => Array.from({ length }, (_, i) => (doors.some((at) => i === at || i === at + 1) ? ',' : '"'));

/** The nave by its own tiles: what stands at each place of it, as [across, down, mark]. */
const NAVE = Object.freeze({ width: 10, length: 58 });
const naveRows = (things) => {
  const rows = Array.from({ length: NAVE.length }, () => Array(NAVE.width).fill(','));
  for (const [x, z, mark, width = 1, depth = 1] of things) {
    for (let dz = 0; dz < depth; dz += 1) for (let dx = 0; dx < width; dx += 1) rows[z + dz][x + dx] = dx + dz === 0 ? mark : '_';
  }
  return rows.map((row) => row.join(''));
};

const HALLS = Object.freeze([
  { name: 'The Shed Door', x: 50, z: 94, rows: across(2, 1) },
  {
    name: 'The Nave', x: 46, z: 36,
    rows: naveRows([
      [0, 3, 'F', 1, 3], [9, 3, 'F', 1, 3], [0, 14, 'F', 1, 3], [9, 15, 'F', 1, 3], [0, 23, 'F', 1, 3], [9, 27, 'F', 1, 3], [0, 31, 'F', 1, 3],
      [9, 34, 'F', 1, 3], [0, 40, 'F', 1, 3], [9, 45, 'F', 1, 3], [0, 44, 'F', 1, 3], [0, 53, 'F', 1, 3], [9, 52, 'F', 1, 3],
      [4, 22, 'O', 2, 2], [4, 3, 'i'], [5, 17, 'i'], [4, 33, 'i'], [5, 53, 'i'],
      [2, 10, 't'], [7, 10, 't'], [2, 27, 't'], [7, 38, 't'], [2, 47, 't'], [7, 47, 't'], [1, 0, 'l'], [8, 0, 'l'], [0, 19, 'l'], [9, 19, 'l'], [0, 36, 'l'], [9, 31, 'l'], [0, 57, 'l'], [9, 57, 'l'],
      // Signs, each by the door it is about: the first lamp, the Seed Library, the Long Border and the Compost Core.
      [7, 55, '2'], [0, 47, '&'], [9, 39, '%'], [0, 7, '+'],
    ]),
  },
  // Glass on both sides of it, wherever there is a room behind.
  { x: 45, z: 43, rows: glassDown(6, 2) },
  { x: 45, z: 62, rows: glassDown(12, 1) },
  { x: 45, z: 79, rows: glassDown(13, 5) },
  { x: 56, z: 42, rows: glassDown(14, 5) },
  { x: 56, z: 64, rows: glassDown(27, 12) },
  {
    name: 'The Transept', x: 21, z: 32,
    rows: [
      'l,,,,,,,4,,,,,,,,,,,,,,,,,,,,,,,,,,,,,0,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,l',
      ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      ',,,,,,,,,,i,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,i,,,,,,,,,,,,,,,,,,,i,,,,,,,,',
      ',,,f__,,,,,,,,,,f__,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,f__,,,,,,,,,,,,,,',
    ],
  },
  { name: 'The Garden Door', x: 44, z: 31, rows: ['"""""",,""""""'] },
  { name: 'The Tool Room Stairs', x: 23, z: 29, rows: across(2, 3) },
  // Round the back of the west.
  { name: 'The West Gallery', x: 21, z: 36, rows: [...across(3, 19), ',i,', ...across(3, 7), 'l,,', ...across(3, 14), ',i,', ...across(3, 3), ',,,', ...across(3, 13), 'i,,', ...across(3, 3), 'l,,'] },
  { x: 24, z: 45, rows: across(1) },
  { x: 24, z: 70, rows: across(1) },
  { x: 24, z: 84, rows: across(1) },
  { name: 'The West Walk', x: 24, z: 56, rows: [',,,,,,,,,,,,,,,,,,,,,,', ',,,,,,,,,,i,,,,,,,,,,,'] },
  { name: 'The Rootway', x: 30, z: 76, rows: across(2, 2) },
  { name: 'The South Walk, West', x: 24, z: 99, rows: [',,,,,,,,,,,,,,,,,,,', ',,,,,,,,,i,,,,,,,,,'] },
  // And round the back of the east.
  { name: 'The East Walk', x: 56, z: 59, rows: [',,,,,,,,,,,,,,,,,,,i,,,,,,,,,,,,,l', ',,,,,,,,,,,,,,,,,,,,,,,,,,,@,,,,,,'] },
  { x: 61, z: 61, rows: across(2, 1) },
  { x: 80, z: 61, rows: across(2, 1) },
  { x: 68, z: 58, rows: across(2, 1) },
  { name: 'The East Gallery', x: 68, z: 61, rows: [...across(3, 18), ',,i', ...across(3, 4), ',,,', ...across(3, 15), ',,l'] },
  { x: 67, z: 70, rows: across(1) },
  { x: 71, z: 64, rows: glassDown(15, 8) },
  { x: 71, z: 89, rows: across(1) },
  { name: 'The Scion Stairs', x: 80, z: 80, rows: across(2, 2) },
  { name: 'The South Walk, East', x: 59, z: 99, rows: [',,,,,,,,,', ',,,,,i,,,'] },
  { name: 'The Lily Stairs', x: 68, z: 36, rows: across(2, 4) },
  { name: 'The Cold Walk', x: 79, z: 48, rows: across(3) },
  { name: 'The Cold Stairs', x: 88, z: 36, rows: across(2, 7) },
  { name: 'The Long Sleep', x: 88, z: 54, rows: across(2, 5) },
]);

/**
 * STAND-INS, as the monsters are. Eight people and eight signs are made in another part (people/floor13.js), whose
 * GLASSHOUSE_PLACES and GLASSHOUSE_SIGNS say where: they stand there already. Put `personMark(id, { facing })` in
 * place of each somebody, and the sign of the same id in place of each notice but the drawers', which is this map's.
 */
const somebody = (id, name, facing, line) => ({ kind: 'person', id: `f13_place_${id}`, name, facing, lines: [line] });
const notice = (id, name, lines, more = {}) => ({ kind: 'sign', id: `f13_sign_${id}`, name, lines, ...more });
const POST = Object.freeze({ post: true });

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  A: somebody('retired', 'Somebody at the Bench', 0, 'The lamps are ours. Light one, and the garden keeps back from it.'),
  G: somebody('fern', 'Somebody by the Window', -Math.PI / 2, 'You could see the dome from here, before the ferns got in.'),
  J: somebody('under', 'Somebody by the Door', -Math.PI / 4, 'It closes up behind you out there. It does not mean anything by it.'),
  H: somebody('ship', 'Somebody by the Wall', -Math.PI / 2, 'Quiet, please. There are ten thousand of them, and they are only asleep.'),
  M: somebody('hat', 'Somebody by the Drawers', Math.PI / 4, 'They are warm. I check. It is most of what I do.'),
  K: somebody('cook', 'Somebody With a Trolley', Math.PI / 4, 'Breakfast is at nine. It has been at nine for four hundred years.'),
  N: somebody('scarecrow', 'Somebody in the Border', -Math.PI / 4, 'It is quite tidy at this end. I would not go by the other.'),
  U: somebody('bee', 'Somebody in the Orchard', -Math.PI / 4, 'The trees went in while the ship was still going round. They have not been told.'),
  1: notice('arrival', 'Shed Rules', ['PLEASE PUT IT BACK WHERE YOU FOUND IT. This applies to everything, and to you.']),
  2: notice('lamps', 'About the Lamps', [
    'IN A FIGHT THERE IS POWER FOR ONE LAMP FOR EACH OF YOU. Lighting another puts out the first.',
    'What grows does not like the light, and slows you where there is none.',
  ], POST),
  '&': notice('seeds', 'The Seed Library', ['SEEDS ARE LENT, and are late.'], POST),
  '%': notice('border', 'The Long Border', ['PLEASE KEEP OFF THE BORDER. It will not keep off you.'], POST),
  '@': notice('orchard', 'The Orchard, Sideways', ['PLANTED WHEN DOWN WAS OVER THERE.'], POST),
  '+': notice('compost', 'The Compost Core', ['WARM. Please do not add to it.'], POST),
  4: notice('tools', 'The Tool Room', ['SHUT WHILE THE GARDEN IS UNTIDY. Clear any four places and it will be looked at again.']),
  0: notice('night', 'Five Beds, Five Lamps', ['EACH BED IN HERE BELONGS TO A PLACE OUT THERE. Win the place, and its lamp in here is lit.']),
  3: notice('drawers', 'Do Not Wake', ['PASSENGERS 1 TO 10,000. Breakfast was to be served on waking. It has been put back.']),
});

const POD = 0x8fe8b0;
/** How far a lamp reaches, in metres. */
export const REACH = 4.5;
const nightBed = (type, bed) => ({ type, width: 3, depth: 3, bed });

const FURNITURE = Object.freeze({
  i: { type: 'lamp', lamp: { reach: REACH } }, // Its place only: growthView.js draws it, and it stops nobody.
  l: { type: 'glowPod', solid: { radius: 0.24 }, low: true, light: { color: POD, intensity: 34, distance: 13, y: 1.5 }, halo: { y: 1.1, pool: 6 } },
  d: { type: 'seedDrawers', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.4 } },
  D: { type: 'lowDrawers', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.4 }, low: true },
  f: { type: 'fernTrough', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.38 }, low: true },
  F: { type: 'borderBed', width: 1, depth: 3, solid: { halfX: 0.4, halfZ: 1.42 }, low: true },
  t: { type: 'clippedYew', solid: { radius: 0.42 } },
  r: { type: 'mushroomRack', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.38 }, light: { color: 0xa88cff, intensity: 16, distance: 7, y: 1.4 } },
  u: { type: 'largeMushroom', width: 2, depth: 2, solid: { radius: 0.62 }, light: { color: 0x6fd8ff, intensity: 26, distance: 9, y: 1.6 }, halo: { pool: 6, glow: 'sporeGlow' } },
  j: { type: 'compostCore', width: 4, depth: 4, solid: { radius: 1.75 }, light: { color: 0xff9a4a, intensity: 60, distance: 15, y: 2 }, halo: { pool: 11, glow: 'lampGlow' } },
  c: { type: 'compostBay', width: 3, depth: 2, solid: { halfX: 1.4, halfZ: 0.84 }, low: true },
  a: { type: 'sidewaysTree', width: 2, depth: 2, solid: { radius: 0.62 } },
  k: { type: 'fruitCrates', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.4 }, low: true },
  w: { type: 'lilyPool', width: 5, depth: 4, pool: true },
  q: { type: 'waterTank', width: 2, depth: 2, solid: { radius: 0.86 }, light: { color: 0x6fc8ff, intensity: 20, distance: 8, y: 1.6 } },
  o: { type: 'graftingTable', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.4 }, low: true, light: { color: 0xd8fff4, intensity: 22, distance: 8, y: 2.2 } },
  y: { type: 'bellJar', solid: { radius: 0.36 }, low: true },
  s: { type: 'instrumentStand', solid: { radius: 0.3 }, low: true },
  z: { type: 'coldDrawers', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.42 }, light: { color: 0x9fd8ff, intensity: 14, distance: 6, y: 1.2 } },
  p: { type: 'pottingBench', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.4 }, low: true },
  v: { type: 'stackedPots', solid: { radius: 0.34 }, low: true },
  V: { type: 'wheelbarrow', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.36 }, low: true },
  n: { type: 'toolBoard', width: 5, depth: 1, solid: { halfX: 2.45, halfZ: 0.24 } },
  g: { type: 'retiredMower', width: 2, depth: 2, solid: { radius: 0.8 }, low: true },
  O: { type: 'dewFountain', width: 2, depth: 2, solid: { radius: 0.9 }, low: true, light: { color: 0x9fe8ff, intensity: 24, distance: 9, y: 1.2 }, halo: { pool: 6, glow: 'sporeGlow' } },
  e: { type: 'starDial', width: 4, depth: 4 },
  5: nightBed('mushroomBed', 'mushrooms'),
  6: nightBed('orchardBed', 'orchard'),
  7: nightBed('lilyBed', 'lilies'),
  8: nightBed('compostBed', 'compost'),
  9: nightBed('graftBed', 'grafting'),
});

/** The leaves of a pool that one can stand on, dry, from the middle of it. The picture of a pool goes by these too. */
export const LEAVES = Object.freeze([
  Object.freeze({ x: -1.35, z: -0.85, radius: 0.72 }), Object.freeze({ x: 0.2, z: 0.75, radius: 0.85 }), Object.freeze({ x: 1.55, z: -0.7, radius: 0.66 }),
]);

const drawn = drawnFloor({
  number: 13, theme: GLASSHOUSE_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});

const gapTo = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Every bed of the last room, by the room that lights it. */
function bedsOf({ rooms, plans, exitRoomId }) {
  return plans.get(exitRoomId).props.filter(({ bed }) => bed).map(({ x, z, bed }) => {
    if (!rooms.some((room) => room.bed === bed)) throw new Error(`No room lights the bed of ${bed}`);
    return { bed, roomId: exitRoomId, x, z };
  });
}

/** Every lamp. Each goes by the name of its room or hall and a number, as a save has it. One in the last room has the bed it is nearest to. */
function lampsOf({ rooms, plans, halls, exitRoomId }, beds) {
  const isLamp = ({ lamp }) => Boolean(lamp);
  const inRooms = rooms.flatMap(({ id, name }) => plans.get(id).props.filter(isLamp).map(({ x, z, lamp: { reach } }, i) => {
    const bed = id === exitRoomId ? { bed: beds.reduce((a, b) => (gapTo(a, { x, z }) <= gapTo(b, { x, z }) ? a : b)).bed } : {};
    return { id: `${name} ${i + 1}`, roomId: id, x, z, reach, ...bed };
  }));
  const inHalls = HALLS.filter(({ name }) => name).flatMap(({ name, x: left, z: top, rows }) => halls.props
    .filter((prop) => isLamp(prop) && prop.x > left && prop.x < left + rows[0].length && prop.z > top && prop.z < top + rows.length)
    .map(({ x, z, lamp: { reach } }, i) => ({ id: `${name} ${i + 1}`, roomId: null, x, z, reach })));
  return [...inRooms, ...inHalls];
}

/** The low water of the Lily Tanks, and the leaves on it. */
function poolsOf({ rooms, plans }) {
  return rooms.flatMap(({ id }) => plans.get(id).props.filter(({ pool }) => pool).map(({ x, z, width, depth }) => ({
    roomId: id, x, z, width, depth, leaves: LEAVES.map((leaf) => ({ x: x + leaf.x, z: z + leaf.z, radius: leaf.radius })),
  })));
}

/** The shutter of the Tool Room, as a shortcut goes: src/game/shortcuts.js. */
function permitOf({ rooms, corridors }) {
  const { room, at, ...permit } = PERMIT;
  const { id: roomId } = rooms.find(({ name }) => name === room);
  const { id: corridorId } = corridors.find(({ x, z, width, depth }) => at.x > x && at.x < x + width && at.z > z && at.z < z + depth);
  const opensWith = rooms.filter(({ kind, role, id }) => kind === 'sealed' && role !== 'exit' && id !== roomId).map(({ id }) => id);
  return { ...permit, name: room, roomId, opensWith, doors: [{ ...at, corridorId }] };
}

/** The ribs of the nave, one to every nine metres, and the dome of the Night Garden. Nobody touches them: they are only seen, and from any hall. */
function overhead({ rooms, exitRoomId }) {
  const nave = HALLS.find(({ name }) => name === 'The Nave');
  const ribs = Array.from({ length: 6 }, (_, i) => ({ type: 'naveRib', x: nave.x + NAVE.width / 2, z: nave.z + 6.5 + i * 9 }));
  const { cx, cz } = rooms[exitRoomId];
  return [...ribs, { type: 'gardenDome', x: cx, z: cz }];
}

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildTheGlasshouse(options) {
  const dungeon = drawn(options);
  const beds = bedsOf(dungeon);
  // A lamp is no furniture: once its place is known it is taken off the lists of that.
  const standing = ({ lamp }) => !lamp;
  const plans = new Map([...dungeon.plans].map(([id, plan]) => [id, { ...plan, props: plan.props.filter(standing) }]));
  return {
    ...dungeon,
    plans,
    halls: { ...dungeon.halls, props: [...dungeon.halls.props.filter(standing), ...overhead(dungeon)] },
    shortcuts: [...dungeon.shortcuts, permitOf(dungeon)],
    lamps: lampsOf(dungeon, beds),
    beds,
    pools: poolsOf(dungeon),
  };
}
