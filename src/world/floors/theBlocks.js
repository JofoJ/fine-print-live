// Floor 7, "The Blocks": a city at night, in rain with a sponsor. Three gangs hold two blocks
// each, on either side of a street that is nobody's, and the Kingpin has the tower at the end of
// it. There is no key: the tower is unsealed by holding enough blocks (game/turf.js).
//
//   c  parked hover car (2 by 4)  l  street lamp               v  steam vent
//   h  hologram on a stand        t  bins                      u  street cart (2 by 2)
//   n  neon tube in a corner      q  noodle counter            o  stool
//   p  sleeping pods (3 by 2)     k  car on a lift (3 by 2)    f  workbench (3 by 1)
//   G  pile of tires              r  engine (2 by 2)           d  concrete pillar
//   m  washing machine            w  claw machine (2 by 2)     a  arcade cabinet
//   e  karaoke stage (6 by 2)     s  stack of speakers         i  microphone
//   g  lounge table (2 by 1)      y  antenna                   z  dish (2 by 2)
//   j  wall of screens (5 by 1)   x  safe (2 by 2)             H  model of the city (2 by 1)
//   A  bust of the Kingpin
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies. The shop in a block is a stall: it is shut until the block is held.

import { BLOCKS_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'The Noodle Bar', x: 28, z: 78, role: 'start', style: 'noodle',
    rows: [
      '.1.b.T....$.L.P.',
      '................',
      '................',
      '................',
      '................',
      'C........qq.qq..',
      '...........K....',
      '................',
      '....h....o.o.o..',
      '................',
      'n..............n',
    ],
  },
  {
    name: 'The Strip', x: 30, z: 20, role: 'street', style: 'street',
    rows: [
      '..2......3..',
      '............',
      'l...........',
      '...........l',
      '............',
      '.........u_.',
      '.........__.',
      '............',
      't...........',
      '............',
      'c_..........',
      '__.........t',
      '__..v.......',
      '__.........l',
      '............',
      '............',
      'l...........',
      '..........c_',
      '..........__',
      '..........__',
      '..........__',
      't.h.........',
      '.......v...t',
      '............',
      'c_..........',
      '__..........',
      '__..........',
      '__..........',
      '.u_........l',
      '.__.........',
      'l.........D.',
      '....v.......',
      '..........c_',
      '..........__',
      '..........__',
      '.V........__',
      't........h.t',
      'l...........',
      '...........l',
      '............',
      'c_.....v....',
      '__..........',
      '__..........',
      '__..........',
      '..h.........',
      '............',
      'l..........l',
      '..M.........',
      '............',
      '..........c_',
      '....v.....__',
      't.........__',
      '..........__',
      'l...........',
      '...........l',
      '............',
    ],
  },
  {
    name: 'Chop Row', x: 44, z: 54, role: 'home', gang: 'warranties', style: 'garage', rank: 2,
    monsters: ['factory_reset', 'aftermarket', 'tinkerer'],
    loot: { gold: 300, items: { frag_grenade: 2, stim_injector: 1 }, gear: ['tethered_comet'] },
    rows: [
      'n...$..............n',
      '..................X.',
      '............f__.....',
      '....k__.............',
      '....___...*.........',
      '...............*....',
      '.......*....*.......',
      '...G............G...',
      '....................',
      '........*....k__....',
      '.............___....',
      '...f__.....*........',
      '........r_..........',
      '........__..........',
      'n..................n',
    ],
  },
  {
    name: 'The Underpass', x: 8, z: 63, role: 'outpost', gang: 'warranties', style: 'underpass', rank: 1, dark: true,
    monsters: ['extended_warranty', 'tinkerer', 'stringer'],
    loot: { gold: 250, items: { healing_potion: 2, pocket_storm: 1 }, gear: ['unannounced_boots'] },
    rows: [
      '.$..................',
      '........f__.......X.',
      '....................',
      '....d.......*.d.....',
      '........*...........',
      '....................',
      '.t....*....*...*....',
      '........*...........',
      '....................',
      '....d...r_....d.....',
      '........__.......t..',
      '....................',
      'n..................n',
    ],
  },
  {
    name: 'The Antenna Farm', x: 44, z: 38, role: 'outpost', gang: 'choir', style: 'rooftop', rank: 1,
    monsters: ['opening_act', 'feedback', 'stringer'],
    loot: { gold: 250, items: { travel_meteor: 1, panacea: 1 }, gear: ['devoted_lodestone'] },
    rows: [
      '.$..................',
      '............z_....X.',
      '......s.....__......',
      '....y..........y....',
      '....................',
      '.........*..........',
      '......*......*...s..',
      '....................',
      '........*...*.......',
      '...z_..........z_...',
      '...__.*........__...',
      '.........y..........',
      '....................',
      'n..................n',
    ],
  },
  {
    name: 'The Wash', x: 8, z: 48, role: 'outpost', gang: 'change', style: 'laundry', rank: 1,
    monsters: ['keep_the_change', 'vendetta', 'expired_meter'],
    loot: { gold: 270, items: { healing_potion: 1, decoy_hologram: 1 }, gear: ['load_bearing_halo'] },
    rows: [
      'n.........$........n',
      '..................X.',
      '...mmmm.....w_......',
      '............__......',
      '.........*..........',
      '.....*.........*....',
      '....................',
      '........*...*.......',
      '....*...............',
      '....................',
      '...mmm....mmm.......',
      '....................',
      'n..................n',
    ],
  },
  {
    name: 'The Arcade', x: 44, z: 22, role: 'home', gang: 'change', style: 'arcade', rank: 2,
    monsters: ['out_of_order', 'vendetta', 'expired_meter'],
    loot: { gold: 320, items: { panacea: 1, travel_meteor: 1 }, gear: ['single_die'] },
    rows: [
      'n.........$........n',
      '..................X.',
      '....................',
      '...a.....*......a...',
      '...a............a...',
      '...a..*......*..a...',
      '.........w_.........',
      '.........__.........',
      '....................',
      '.......*....*.......',
      '.........*......a...',
      '................a...',
      '....................',
      'n..................n',
    ],
  },
  {
    name: 'Karaoke Alley', x: 8, z: 33, role: 'home', gang: 'choir', style: 'lounge', rank: 2,
    monsters: ['headliner', 'backup_singer', 'feedback'],
    loot: { gold: 300, items: { stim_injector: 1, healing_potion: 1 }, gear: ['folded_mail'] },
    rows: [
      '.$...s.e_____.s.....',
      '.......______.....X.',
      '....................',
      '....................',
      '...i.....*.......i..',
      '......*......*......',
      '....................',
      '....................',
      '....s...*......s....',
      '............*.......',
      '..g_............g_..',
      '....................',
      'n..................n',
    ],
  },
  {
    name: 'The Capsule Hotel', x: 8, z: 21, role: 'safe', style: 'capsules',
    rows: [
      'n..b..T..$..L..P.4.n',
      '....................',
      '....................',
      '....................',
      '....................',
      '....................',
      '......J.............',
      '.p__.......p__.p__..',
      '.___.......___.___..',
      '....................',
    ],
  },
  {
    name: 'The Penthouse', x: 24, z: 1, role: 'exit', style: 'penthouse',
    monsters: ['kingpin'],
    rows: [
      'n.....j____..j____.....n',
      '........................',
      '..x_....................',
      '..__.......*.........E..',
      '........*......*........',
      '........................',
      '...A....................',
      '...........H_...........',
      '....................A...',
      '......*..........*......',
      '........................',
      '........................',
      '...A................A...',
      '........................',
      '........................',
      'n......................n',
    ],
  },
]);

/** The mouths of the blocks on the street, and the back alleys: each is the way from one block to the next, once either is held. */
const HALLS = Object.freeze([
  { x: 35, z: 76, rows: [',,', ',,'] },
  { x: 42, z: 61, rows: [',,', ',,'] },
  { x: 28, z: 68, rows: [',,', ',,'] },
  { x: 42, z: 44, rows: [',,', ',,'] },
  { x: 28, z: 53, rows: [',,', ',,'] },
  { x: 42, z: 28, rows: [',,', ',,'] },
  { x: 28, z: 38, rows: [',,', ',,'] },
  { x: 28, z: 25, rows: [',,', ',,'] },
  { x: 35, z: 17, rows: [',,', ',,', ',,'] },
  { x: 14, z: 46, rows: [',,', ',,'] },
  { x: 14, z: 61, rows: [',,', ',,'] },
  { x: 52, z: 36, rows: [',,', ',,'] },
  { x: 52, z: 52, rows: [',,', ',,'] },
]);

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  1: {
    kind: 'sign', id: 'f7_sign_title', name: 'Notice of Title',
    lines: [
      'SIX BLOCKS, THREE GANGS. A block belongs to whoever is standing in it when the others are not.',
      'Hold four and the tower unseals. In property law this is known as an argument.',
    ],
  },
  2: {
    kind: 'sign', id: 'f7_sign_tower', name: 'Tower Access',
    lines: [
      'BY APPOINTMENT. An appointment is four blocks, held at once. It is kept even if a block is not.',
      'Each gang still in business sends the Kingpin somebody to stand next to him.',
    ],
  },
  3: {
    kind: 'sign', id: 'f7_sign_rain', name: 'About the Rain',
    lines: ["THIS RAIN IS BROUGHT TO YOU. By whom is under seal. Please don't look up with your mouth open."],
  },
  4: {
    kind: 'sign', id: 'f7_sign_hotel', name: 'House Rules',
    lines: ['ONE GUEST TO A CAPSULE. Management is aware that it says coffin on the invoice.'],
  },
  K: {
    kind: 'person', id: 'f7_noodle_cook', name: 'The Noodle Cook', facing: Math.PI,
    lines: [
      'Three gangs, one soup. They all sit here, they all tip, and nobody starts anything. Eat first.',
      "Beat a gang's boss and they never come back for a block. Leave him be, and they will, twice.",
      "Stuck on one? Take his gang's other block, or the one next door. Each costs him a guard.",
    ],
  },
  V: {
    kind: 'person', id: 'f7_retired_alto', name: 'The Retired Alto', facing: Math.PI / 2,
    lines: [
      'I sang third from the left for the Static Choir. When one of them comes in, the rest follow. Count.',
      'The big speakers only have the one cable. Something sharp, dear.',
    ],
  },
  D: {
    kind: 'person', id: 'f7_courier', name: 'The Courier', facing: -Math.PI / 2,
    lines: [
      "Hold two blocks next to each other and the alley's yours. Cuts my round in half.",
      'If they dispute a block, walk. You have time. It is a raid, but they do send notice.',
    ],
  },
  M: {
    kind: 'person', id: 'f7_pound_keeper', name: 'The Pound Keeper', facing: Math.PI / 2,
    lines: [
      'I tow whatever the Warranties park. They bolt on more than it can carry. One good shock and it all sits down.',
      "Never argue with a meter from across the street. Stand right up against it. It can't look down.",
    ],
  },
  J: {
    kind: 'person', id: 'f7_night_porter', name: 'The Night Porter', facing: 0,
    lines: [
      "He'll want a cut of whatever you're carrying up there. The bank's behind you. I'm just saying where it is.",
      'If you still have him counting at the end, stay out of the circles. It is your gold that heals him.',
    ],
  },
});

const CYAN = 0x4fe8ff;
const PINK = 0xff5ac8;
const AMBER = 0xffb04a;
const GOLD = 0xffcf6a;

const FURNITURE = Object.freeze({
  c: { type: 'hoverCar', width: 2, depth: 4, solid: { halfX: 0.84, halfZ: 1.8 }, low: true },
  l: { type: 'streetLamp', solid: { radius: 0.2 }, light: { color: AMBER, intensity: 44, distance: 13, y: 3 } },
  v: { type: 'steamVent' },
  h: { type: 'holoAd', solid: { radius: 0.36 }, low: true, light: { color: CYAN, intensity: 26, distance: 9, y: 1.8 } },
  t: { type: 'streetBins', solid: { radius: 0.4 }, low: true },
  u: { type: 'streetCart', width: 2, depth: 2, solid: { halfX: 0.82, halfZ: 0.7 }, light: { color: PINK, intensity: 30, distance: 9, y: 2 } },
  n: { type: 'neonTube', solid: { radius: 0.18 }, light: { color: PINK, intensity: 34, distance: 12, y: 2 } },
  q: { type: 'noodleCounter', joins: true, solid: { halfX: 0.5, halfZ: 0.36 }, low: true, light: { color: AMBER, intensity: 12, distance: 7, y: 2 } },
  o: { type: 'barStool', solid: { radius: 0.22 }, low: true },
  p: { type: 'sleepingPods', width: 3, depth: 2, solid: { halfX: 1.42, halfZ: 0.9 }, light: { color: CYAN, intensity: 18, distance: 8, y: 1.6 } },
  k: { type: 'carLift', width: 3, depth: 2, solid: { halfX: 1.3, halfZ: 0.8 }, light: { color: AMBER, intensity: 24, distance: 9, y: 2.4 } },
  f: { type: 'workbench', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.36 }, low: true, light: { color: 0xffd9a0, intensity: 16, distance: 7, y: 1.7 } },
  G: { type: 'tirePile', solid: { radius: 0.42 }, low: true },
  r: { type: 'engineBlock', width: 2, depth: 2, solid: { radius: 0.74 }, low: true },
  d: { type: 'concretePillar', solid: { radius: 0.44 } },
  m: { type: 'washer', joins: true, solid: { halfX: 0.5, halfZ: 0.42 }, low: true },
  w: { type: 'clawMachine', width: 2, depth: 2, solid: { radius: 0.8 }, light: { color: PINK, intensity: 34, distance: 10, y: 1.8 } },
  a: { type: 'arcadeCabinet', joins: true, solid: { halfX: 0.46, halfZ: 0.4 }, light: { color: CYAN, intensity: 14, distance: 7, y: 1.5 } },
  e: { type: 'karaokeStage', width: 6, depth: 2, solid: { halfX: 2.9, halfZ: 0.9 }, low: true, light: { color: PINK, intensity: 48, distance: 13, y: 2.6 } },
  s: { type: 'speakerStack', solid: { halfX: 0.42, halfZ: 0.36 } },
  i: { type: 'micStand', solid: { radius: 0.16 }, low: true, light: { color: PINK, intensity: 10, distance: 6, y: 1.6 } },
  g: { type: 'loungeTable', width: 2, depth: 1, solid: { halfX: 0.8, halfZ: 0.36 }, low: true, light: { color: PINK, intensity: 12, distance: 6, y: 0.9 } },
  y: { type: 'antennaMast', solid: { radius: 0.32 }, light: { color: 0xff4a4a, intensity: 14, distance: 8, y: 3 } },
  z: { type: 'satelliteDish', width: 2, depth: 2, solid: { radius: 0.7 }, low: true },
  j: { type: 'screenWall', width: 5, depth: 1, solid: { halfX: 2.4, halfZ: 0.3 }, light: { color: GOLD, intensity: 54, distance: 15, y: 1.9 } },
  x: { type: 'strongSafe', width: 2, depth: 2, solid: { halfX: 0.78, halfZ: 0.78 } },
  H: { type: 'cityModel', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.42 }, low: true, light: { color: CYAN, intensity: 20, distance: 8, y: 1.3 } },
  A: { type: 'kingpinBust', solid: { radius: 0.34 }, light: { color: GOLD, intensity: 24, distance: 9, y: 2 } },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildTheBlocks = drawnFloor({
  number: 7, theme: BLOCKS_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
