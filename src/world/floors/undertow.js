// Floor 10, "Undertow": a temple town that the sea moved into. The people who would not leave are
// still holding services, and the candles do not mind.
//
// It is a ring of halls with a way up the middle, and one tide for all of it: see src/game/tide.js,
// and TIDAL below. The west side of the ring, the middle way and a lane by the chapel are causeways.
// At low water they are the short ways north. At high water each is a current that puts whoever is
// in it out at its south end, by the entrance, and the way north is the long one: the east side of
// the ring, which is always dry. Every room can be reached by dry floor alone. The Sluice, between
// the chapel and the north side, opens for good once the Oracle is dead.
//
//   i  salt pillar               k  broken column, low       p  pew, low (3 by 1)
//   v  votive rack, lit (2 by 1) f  font, low                D  idol (2 by 2)
//   h  boat hull (3 by 2)        t  wet stall (3 by 1)       M  bell frame (3 by 3)
//   o  coral head, low           c  heap of candles, low, lit
//   R  reliquary case (2 by 1)   a  a window on the sea, lit, on a north wall (5 by 1)
//   n  net on a rail (3 by 1)
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops whoever
// walks and nothing that flies.

import { personMark } from '../../game/content/live/people/index.js';
import { CURRENT } from '../../game/tide.js';
import { UNDERTOW_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    // Terraces down to the water, wider as they go.
    name: 'The Landing Steps', x: 35, z: 85, role: 'start', style: 'steps',
    rows: [
      '####1b.T......$.####',
      '####............####',
      '####............####',
      '##L..............P##',
      '##................##',
      '##C............B..##',
      '##................##',
      'c..................c',
      '....................',
      '..h__..........A....',
      '..___.........o.....',
      '....................',
      '................h__.',
      'k..o............___k',
    ],
  },
  {
    // A market on steps: a landing, a gallery and the square, which is under water half the time.
    name: 'The Drowned Market', x: 8, z: 85, style: 'market',
    monsters: ['limpet_choir', 'limpet_choir', 'limpet_choir', 'limpet_choir', 'damp_acolyte', 'damp_acolyte', 'rehoused_hermit'],
    loot: { gold: 270, items: { frag_grenade: 1, healing_potion: 1 } },
    rows: [
      '#########..........###',
      '#########..........###',
      '#########..........###',
      '####c................#',
      '####....t__....t__...#',
      '####.................#',
      '####...*.........*...#',
      'k.....................',
      '..t__..............t__',
      '......................',
      '....*......*......*...',
      '......................',
      '..n__..............t__',
      '......*.......*.......',
      '..........*...........',
      'cX...................k',
    ],
  },
  {
    // Four walks round a pool.
    name: 'The Salt Cloister', x: 60, z: 85, style: 'cloister',
    monsters: ['barnacled_pew', 'votive_angler', 'barnacled_pew', 'damp_acolyte', 'barnacled_pew'],
    loot: { gold: 260, items: { stim_injector: 1, stasis_plate: 1 }, gear: ['sworn_vengeance'] },
    rows: [
      '##..................##',
      '#....................#',
      '......................',
      '...*..............*...',
      '......................',
      '.....i..i....i..i.....',
      '......................',
      '......................',
      '.....i....*.....i.....',
      '......................',
      '......................',
      '.....i..........i.....',
      '...........*..........',
      '......................',
      '.....i..i....i..i.....',
      '......................',
      '...*.....p__......*...',
      '......................',
      '#X...................#',
      '##..c............c..##',
    ],
  },
  {
    // A long nave with a round end, and a light on for everybody who is not coming back.
    name: 'The Votive Hall', x: 25, z: 56, style: 'votive',
    monsters: ['votive_angler', 'rose_window', 'votive_angler', 'damp_acolyte', 'damp_acolyte'],
    loot: { gold: 280, items: { panacea: 1, pocket_storm: 1 }, gear: ['deferred_ending'] },
    rows: [
      '#####......#####',
      '###..........###',
      '##............##',
      '#....v_..v_....#',
      '#..............#',
      '................',
      '..*..........*..',
      '................',
      '..i..........i..',
      '................',
      '......*.........',
      '................',
      '..i..........i..',
      '................',
      '....p__..p__....',
      '................',
      '..*....*.....*..',
      '................',
      'k..............k',
      '#X....v_......##',
    ],
  },
  {
    // One tall shaft, with the frames at either end of it.
    name: 'The Sunken Belfry', x: 3, z: 20, style: 'belfry',
    monsters: ['live_bell_rope', 'limpet_choir', 'limpet_choir', 'live_bell_rope', 'limpet_choir', 'limpet_choir', 'barnacled_pew'],
    loot: { gold: 280, items: { travel_meteor: 1, healing_potion: 1 }, gear: ['promised_jet_boots'] },
    rows: [
      '####.......####',
      '##...........##',
      '#c...........c#',
      '...............',
      '......M__......',
      '......___......',
      '......___......',
      '...............',
      '..*.........*..',
      '...............',
      '...............',
      '...*...........',
      '.......*.......',
      '...............',
      '...............',
      '..*.........*..',
      '...............',
      '...............',
      '......M__......',
      '......___......',
      '......___......',
      '..*.........*..',
      '#.............#',
      '##...........##',
      '####X......####',
    ],
  },
  {
    // A cross, with what is left of the saints along its arms.
    name: 'The Reliquary', x: 71, z: 36, style: 'reliquary', rank: 1,
    monsters: ['rehoused_hermit', 'rose_window', 'live_bell_rope', 'rehoused_hermit'],
    loot: { gold: 300, items: { panacea: 1, explosive_rune: 1 }, gear: ['misfiled_birthright'] },
    rows: [
      '###..R_....R_..###',
      '###............###',
      '###............###',
      '..................',
      '.....*......*.....',
      '..i............i..',
      '..................',
      '...............D_.',
      '........*......__.',
      '..................',
      '..i............i..',
      '.....*......*.....',
      '..................',
      '###............###',
      '###............###',
      '###X.R_....R_..###',
    ],
  },
  {
    // Where the town kept its water, before the town was kept in it.
    name: 'The Cistern', x: 62, z: 4, style: 'cistern', rank: 2, dark: true,
    monsters: ['live_bell_rope', 'votive_angler', 'rehoused_hermit', 'live_bell_rope', 'limpet_choir', 'limpet_choir', 'limpet_choir', 'limpet_choir'],
    loot: { gold: 350, items: { phoenix_feather: 1, panacea: 1 }, gear: ['owed_rabbit_hat'] },
    rows: [
      '#..................#',
      '....................',
      '..*......*.......*..',
      '....................',
      '....i...i..i...i....',
      '....................',
      '....................',
      '..*....*....*....*..',
      '....................',
      '....................',
      '....................',
      '....i...i..i...i....',
      '....................',
      '..*........*.....*..',
      '....................',
      '#X................c#',
    ],
  },
  {
    name: 'The Dry Chapel', x: 49, z: 52, role: 'safe', style: 'chapel',
    rows: [
      '#b.T....3.$.L#',
      '..............',
      '..............',
      'P..p__..p__...',
      '..............',
      '..............',
      '...p__..p__...',
      '..............',
      '..............',
      'c............c',
      '...f..........',
      '..........D...',
      '#c..........c#',
    ],
  },
  {
    // Round, and all pool but the rim.
    name: "The Oracle's Pool", x: 27, z: 28, role: 'key', style: 'pool', monsters: ['diving_oracle'],
    loot: { gold: 420, items: { phoenix_feather: 1 }, gear: ['second_hand_destiny'] },
    rows: [
      '####............####',
      '##................##',
      '#..................#',
      'c..................c',
      '...i............i...',
      '....................',
      '..........*.........',
      '....................',
      '....................',
      '....................',
      '.........*..........',
      '....................',
      '...i............i...',
      '....................',
      '#..................#',
      '##..................',
      '####X...............',
    ],
  },
  {
    // The end of the town. What is behind the glass is not a view.
    name: 'The Sea Door', x: 34, z: 2, role: 'exit', style: 'seaDoor', monsters: ['the_high_tide'],
    loot: { gold: 540, items: {} },
    rows: [
      'k.a____...a____...a____k',
      '........................',
      '............E...........',
      '........................',
      '...*................*...',
      '........................',
      '........................',
      '...........*............',
      '........................',
      '..*..................*..',
      '........................',
      '........................',
      '......*..........*......',
      '........................',
      '........................',
      '...*................*...',
      '#......................#',
      '##X..................c##',
    ],
  },
]);

/** So many tiles of hall, as `wide` as that and as `deep`. */
const plain = (wide, deep) => Array.from({ length: deep }, () => ','.repeat(wide));

const HALLS = Object.freeze([
  {
    name: 'The North Side', x: 20, z: 22,
    rows: [
      ',,,,,,,,,,,,,,,,,,,,,,,5,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      ',,,,,,,k,,,,,,,,,,,,,,,,,,,,,,o,,,,,,,,,,,,,,,,,,,,',
    ],
  },
  { name: 'The Ringing Loft', x: 24, z: 17, rows: ['c,,n__,,', ',,,,,,,,', ',,,,,,,,', ',,J,,,,,', ',,,,,,,,'] },
  { name: 'The North Causeway', x: 20, z: 25, rows: plain(3, 55) },
  { name: 'The Ferry Stage', x: 12, z: 73, rows: ['4,,,h__,', ',,,,___,', ',,,,,,,,', ',,F,,,,,', ',,,,,,,,', 'o,,,,,,c'] },
  {
    name: 'The South Side', x: 20, z: 80,
    rows: [
      ',,,,,,,k,,,,,,,,,,,2,,,,,,,,,,,,,,,,,,,,k,,,,,,,',
      ',,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,',
      ',,,,,,,,,,,,,,c,,,,,,,,,,,,,,,,,,,,,,o,,,,,,,,,,',
    ],
  },
  { name: 'The Dry Side', x: 65, z: 25, rows: [...plain(3, 14), ',,i', ...plain(3, 20), 'i,,', ...plain(3, 19)] },
  { name: 'The Chart Room', x: 68, z: 60, rows: [',,,,,k', ',,,,,,', ',,,,W,', ',,,,,,', ',,,,,,', ',,,,,c'] },
  { name: 'The Middle Causeway', x: 44, z: 47, rows: plain(3, 33) },
  { name: "The Chandler's Niche", x: 42, z: 70, rows: ['c,', ',,', 'N,', ',,', ',,', 'c,'] },
  { name: 'The Chapel Causeway', x: 55, z: 67, rows: plain(3, 13) },
  { name: 'The Sluice Lane', x: 55, z: 25, rows: [...plain(3, 13), 'GGG', ...plain(3, 11)] },
  // The ways in, two tiles wide.
  { name: 'to the Landing Steps', x: 45, z: 83, rows: plain(2, 2) },
  { name: 'to the Drowned Market', x: 21, z: 83, rows: plain(2, 2) },
  { name: 'to the Salt Cloister', x: 66, z: 83, rows: plain(2, 2) },
  { name: 'to the Votive Hall', x: 41, z: 66, rows: plain(3, 2) },
  { name: 'to the Sunken Belfry', x: 18, z: 32, rows: plain(2, 2) },
  { name: 'to the Reliquary', x: 68, z: 43, rows: plain(3, 2) },
  { name: 'to the Cistern', x: 68, z: 20, rows: plain(2, 2) },
  { name: 'to the Dry Chapel, west', x: 47, z: 62, rows: plain(2, 2) },
  { name: 'to the Dry Chapel, south', x: 55, z: 65, rows: plain(2, 2) },
  { name: 'to the Dry Chapel, north', x: 55, z: 50, rows: plain(2, 2) },
  { name: "to the Oracle's Pool, north", x: 35, z: 25, rows: plain(2, 3) },
  { name: "to the Oracle's Pool, south", x: 45, z: 45, rows: plain(2, 2) },
  { name: 'to the Sea Door', x: 45, z: 20, rows: plain(2, 2) },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  G: { kind: 'gate', id: 'the_sluice', name: 'The Sluice', opensWith: ["The Oracle's Pool"], says: 'sluice' },
  1: {
    kind: 'sign', id: 'f10_sign_landing', name: 'Notice of Submersion',
    lines: [
      'THE TOWN IS OPEN. So is the sea. Hours are posted, and are not the same hours.',
      'Persons already under water when they signed are deemed to have been informed.',
    ],
  },
  2: {
    kind: 'sign', id: 'f10_sign_tide', name: 'Tide Table, Abridged',
    lines: [
      'LOW: the causeways are dry. HIGH: they run south, and so will you. Bells ring before either.',
      'The east side is dry at all hours. It is longer. The show does not accept that as an excuse.',
    ],
  },
  3: {
    kind: 'sign', id: 'f10_sign_chapel', name: 'Chapel Rules',
    lines: ['THIS ROOM IS DRY. Services are held for those outside it. Kindly do not wring anything out.'],
  },
  4: {
    kind: 'sign', id: 'f10_sign_ferry', name: 'Ferry, Suspended',
    lines: [
      'NO FERRY AT HIGH WATER. The causeway goes the same way, sooner, and does not take tickets.',
      'Pools soak whoever stands in them, whichever side they are on. Shock is fond of the soaked.',
    ],
  },
  5: {
    kind: 'sign', id: 'f10_sign_sea_door', name: 'The Sea Door, Hours',
    lines: [
      'SHE IS IN AT HIGH WATER ONLY. At low water, speak to her staff. They are expecting you.',
      'Once her staff have been dealt with, she is told at once.',
    ],
  },
  A: personMark('f10_lost_property', { facing: -Math.PI / 2 }),
  F: personMark('f10_ferryman', { facing: Math.PI / 2 }),
  J: personMark('f10_bell_ringer', { facing: 0 }),
  N: personMark('f10_candlewright', { facing: Math.PI / 2 }),
  W: personMark('f10_cartographer', { facing: -Math.PI / 2 }),
});

const CANDLE = 0xffc27a;
const SEA = 0x6fe0c8;

const FURNITURE = Object.freeze({
  i: { type: 'saltPillar', solid: { radius: 0.42 } },
  k: { type: 'brokenColumn', solid: { radius: 0.38 }, low: true },
  p: { type: 'pew', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.34 }, low: true },
  v: { type: 'votiveRack', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.36 }, light: { color: CANDLE, intensity: 26, distance: 9, y: 1.3 }, halo: { y: 1.2 } },
  f: { type: 'font', solid: { radius: 0.4 }, low: true },
  D: { type: 'idol', width: 2, depth: 2, solid: { radius: 0.86 } },
  h: { type: 'boatHull', width: 3, depth: 2, solid: { halfX: 1.4, halfZ: 0.8 } },
  t: { type: 'wetStall', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.42 } },
  M: { type: 'bellFrame', width: 3, depth: 3, solid: { halfX: 1.34, halfZ: 1.34 } },
  o: { type: 'coralHead', solid: { radius: 0.36 }, low: true },
  c: { type: 'candleHeap', solid: { radius: 0.32 }, low: true, light: { color: CANDLE, intensity: 30, distance: 11, y: 0.9 }, halo: { y: 0.7 } },
  R: { type: 'reliquaryCase', width: 2, depth: 1, solid: { halfX: 0.88, halfZ: 0.4 } },
  a: { type: 'seaWindow', width: 5, depth: 1, solid: { halfX: 2.45, halfZ: 0.24 }, light: { color: SEA, intensity: 44, distance: 13, y: 2 }, halo: { pool: 8 } },
  n: { type: 'netRail', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.3 } },
});

/**
 * The low ground: `at` is its north-west tile and `size` how many tiles it covers, across and down,
 * counted in the drawing of its room, or in that of the floor for a causeway. Each causeway runs south,
 * toward the entrance, and is let go of on dry floor, well short of anybody's door. A pool is clear of
 * every door. The last one has a `spring`, for the second half of the last fight.
 */
const TIDAL = Object.freeze([
  { id: 'north_causeway', at: [20, 44], size: [3, 27], runs: true },
  { id: 'middle_causeway', at: [44, 48], size: [3, 12], runs: true },
  { id: 'chapel_causeway', at: [55, 67], size: [3, 11], runs: true },
  { id: 'market_square', room: 'The Drowned Market', at: [6, 9], size: [10, 4] },
  { id: 'cloister_garth', room: 'The Salt Cloister', at: [6, 6], size: [10, 8] },
  { id: 'reliquary_crossing', room: 'The Reliquary', at: [6, 5], size: [7, 6] },
  { id: 'cistern_tank', room: 'The Cistern', at: [5, 5], size: [10, 6] },
  { id: 'oracles_pool', room: "The Oracle's Pool", at: [5, 4], size: [10, 9] },
  { id: 'sea_door', room: 'The Sea Door', at: [7, 5], size: [10, 7], spring: { at: [4, 3], size: [16, 11] } },
]);

/** The middle of a stretch and its size in metres, from its corner in tiles. */
const placed = ({ at: [x, z], size: [width, depth] }, from) => ({ x: from.x + x + width / 2, z: from.z + z + depth / 2, width, depth });

/** What tide.js has to know of the floor: `dungeon.tidal`. */
function tidalOf(rooms) {
  return TIDAL.map(({ id, room: name, runs = false, spring, ...drawn }) => {
    const room = name ? rooms.find((each) => each.name === name) : null;
    const from = room ?? { x: 0, z: 0 };
    return {
      id, roomId: room?.id ?? null, ...placed(drawn, from), flow: runs ? { x: 0, z: CURRENT } : null,
      ...(spring && { spring: placed(spring, from) }),
    };
  });
}

const drawn = drawnFloor({
  number: 10, theme: UNDERTOW_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});

/** The whole floor. The seed only says which posts the monsters start at. */
export function buildUndertow(options) {
  const dungeon = drawn(options);
  return { ...dungeon, tidal: tidalOf(dungeon.rooms) };
}
