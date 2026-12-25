// Floor 3, the first visit to the Demised Premises: Lesser Haven, and the midnight fair that is
// pitched round it. The land is demisedPremises.js; this is who has booked it. The midway, the
// food, the barnyard and the rides are open ground, and the funhouse and the big top have walls.
//
//   o  career booth (2 by 1)     f  food cart (2 by 1)       d  circus drum (2 by 2)
//   g  game stall (3 by 2)       p  picnic table (2 by 2)    n  the cannon (2 by 1)
//   t  ticket booth              c  the carousel (7 by 7)    y  the ring (10 by 10)
//   h  hay bale                  m  standing mirror          a  first-aid cot (2 by 1)
//   H  hay, stacked              u  teacup (2 by 2)          v  bench (2 by 1)
//   r  stall rail                k  ride controls            l  lamp post
//   w  the bell and hammer       e  paper moon (3 by 1)      q  the teacups' turntable (13 by 13)
//   i  field fence               U  one of Bram's horses (2 by 1)
//   Z, j, W, Q, z  the town's own: demisedPremises.js
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies. A space in a region's rows is country, and no part of it.

import { residentsOn } from '../../game/content/live/people/index.js';
import { FAIR_THEME } from '../themes.js';
import { worldFloor } from '../worldFloor.js';
import { PREMISES } from './demisedPremises.js';

const ROOMS = Object.freeze([
  {
    name: 'The Career Fair', role: 'start', style: 'town', town: 'lesser_haven', // All of the town, that is.
    // The Career Fair, on the green, set over the town's own rows.
    // The shop is a stall by the door of the Big Top while the fair is here: at the General Store,
    // whoever went west from the green could finish the floor without seeing one.
    over: [
      '                                      ',
      '            ####                      ',
      '          ######                      ',
      '        o_######                      ',
      '           $ C1                       ',
      '                                      ',
      '        o_    o_                      ',
      '                                      ',
      '        o_    o_                      ',
      '                                 .    ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '                                      ',
      '       U_hU_hU_                       ', // Bram's three, and what they are fed.
    ],
  },
  {
    name: 'The Midway', x: 106, z: 104, style: 'open',
    monsters: ['ticket_taker', 'prize_plush', 'ticket_taker', 'fried_thing'],
    loot: { gold: 60, items: { pocket_storm: 1, mystery_nugget: 1 } },
    rows: [
      'g__..g__....g__..g__',
      '___..___....___..___',
      '....................',
      '....................',
      '.....t.......t......',
      '..*.............*...',
      '....................',
      '.........*..........',
      '....t.........t.....',
      '......*......*......',
      'w...................',
      '................e__.',
      'l.X................l',
    ],
  },
  {
    name: 'The Livestock Barn', x: 172, z: 72, style: 'barn', rank: 1,
    monsters: ['carousel_horse', 'prize_plush', 'carousel_horse'],
    loot: { gold: 85, items: { panacea: 1 }, gear: ['gambeson'] },
    rows: [
      'hHh..hhHh..hHh',
      'H............H',
      '..............',
      'rrrr......rrrr',
      '...*......*...',
      '..............',
      '......hh......',
      'rrrr..Hh..rrrr',
      '..*........*..',
      '..............',
      '..............',
      '..............',
      'lh..........Xl',
    ],
  },
  {
    name: 'Food Row', x: 162, z: 94, style: 'open', monsters: ['fried_thing', 'barker', 'ticket_taker'],
    loot: { gold: 75, items: { funnel_cake: 1, kettle_corn: 1 }, gear: ['spring_heels'] },
    rows: [
      'f_..f_.......f_..f_',
      '...................',
      '...................',
      '.....p_......p_....',
      '.....__......__....',
      '...................',
      '.........*.........',
      '...*..........*....',
      '.....p_..*...p_....',
      '.....__......__....',
      'l................Xl',
    ],
  },
  {
    name: 'First Aid', x: 159, z: 71, role: 'safe', style: 'firstAid',
    rows: [
      '3b.T.$.L.P.',
      '...........',
      '...........',
      'a_.......a_',
      '...........',
      '.........D.',
      'a_.........',
      '...........',
      'l.........l',
    ],
  },
  {
    name: 'The Hall of Mirrors', x: 106, z: 68, indoors: true, doors: [{ side: 'south', at: 7 }], style: 'funhouse', rank: 2, dark: true,
    monsters: ['reflection', 'barker', 'reflection'],
    loot: { gold: 120, items: { travel_meteor: 1, decoy_hologram: 1 }, gear: ['quicksilver_vial'] },
    rows: [
      '................',
      '.....m....m.....',
      '.*...m....m...*.',
      '.....m....m.....',
      '..mmmm....mmmm..',
      '.......*........',
      '................',
      '..mmm......mmm..',
      '................',
      'X...............',
    ],
  },
  {
    name: 'The Carousel', x: 102, z: 84, style: 'open',
    monsters: ['carousel_horse', 'barker', 'carousel_horse', 'fried_thing'],
    loot: { gold: 100, items: { stim_injector: 1, frag_grenade: 1 } },
    rows: [
      '   ...........   ',
      '  .............  ',
      ' ............... ',
      '....*.......*....',
      '.................',
      '.....c______.....',
      '....._______.....',
      '....._______.....',
      '....._______..*..',
      '....._______.....',
      '....._______.....',
      '....._______.....',
      '.................',
      '....*.......*....',
      ' ............... ',
      '  .............  ',
      '   .l......X..   ',
    ],
  },
  {
    name: 'Ride Operations', x: 130, z: 70, role: 'key', style: 'open', monsters: ['ride_operator'],
    // It is a short walk from the town, and nobody should be at the big top ten minutes in.
    permit: { id: 'ride_permit', says: 'ride_permit', needs: 2 },
    loot: { gold: 140, items: { phoenix_feather: 1 }, gear: ['troll_knuckle'] },
    rows: [
      'l.................l',
      '...q...............',
      '...u_.........u_...',
      '...__.........__...',
      '...................',
      '...................',
      '.........*.........',
      '...................',
      '.......*...*.......',
      '...................',
      '...................',
      '...u_.........u_...',
      '...__.........__...',
      '...................',
      '.........k.........',
      'l................Xl',
    ],
  },
  {
    name: 'The Big Top', x: 132, z: 90, indoors: true, doors: [{ side: 'south', at: 9 }], role: 'exit', style: 'bigTop',
    monsters: ['stilt_walker', 'ringmaster', 'stilt_walker'],
    loot: { gold: 200, items: {} },
    rows: [
      '####............####',
      '##................##',
      '#........E.........#',
      '#..................#',
      '.....y..............',
      '....d_........d_....',
      '....__........__....',
      '.......*............',
      '....................',
      '......*.............',
      '....................',
      '.......*............',
      '....d_........d_....',
      '....__........__....',
      '....................',
      '#.n_..............X#',
      '##................##',
      '####............####',
    ],
  },
]);

/** What the fair has put up on ground that is nobody's room, in tiles of the world. */
const BUILDINGS = Object.freeze([
  { id: 'desk', name: 'Human Resources', x: 144, z: 111, width: 4, depth: 3, style: 'pavilion', height: 2.2 },
  { id: 'show_stall', name: 'The Show\'s Stall', x: 142, z: 112, width: 2, depth: 2, style: 'pavilion', height: 1.9 },
  { id: 'first_aid', name: 'First Aid', x: 159, z: 68, width: 11, depth: 3, style: 'aid', height: 2.6 },
  { id: 'barn', name: 'The Barn', x: 172, z: 68, width: 14, depth: 4, style: 'barn', height: 3.6 },
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));
const run = (mark, x, z, { east = 0, south = 0 }) => [
  ...Array.from({ length: east }, (_, i) => ({ mark, x: x + i, z })), ...Array.from({ length: south }, (_, i) => ({ mark, x, z: z + i })),
];

/** What stands between the rooms: lamps along the roads, fences round the fields, signs and people. */
const COUNTRY = Object.freeze([
  ...all(
    'l', [153, 98], [158, 92], [153, 84], [158, 75], [153, 68], [128, 121], [120, 121], [129, 100], [126, 89], [120, 102], [124, 78],
    [112, 82], [175, 120], [186, 118], [182, 108], [186, 98], [182, 88], [168, 83], [145, 109], [138, 109], [104, 101], [101, 107], [150, 134],
  ),
  ...run('i', 163, 82, { east: 7 }), ...run('i', 187, 86, { south: 4 }), ...run('i', 173, 108, { east: 8 }), ...run('i', 172, 109, { south: 9 }),
  ...run('i', 139, 132, { east: 8 }), // behind Bram's horses
  ...all('6', [139, 86]), ...all('2', [131, 120]), ...all('4', [182, 91]), ...all('5', [116, 80]),
  ...all('v', [97, 105]),
  ...all('K', [128, 110]), ...all('V', [160, 102]), ...all('M', [147, 109]),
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
    kind: 'sign', id: 'f3_sign_hr', name: 'HUMAN RESOURCES',
    lines: [
      'The clerk is a painted board with a hole for the face. NEXT, it says. You have been next since midnight.',
      'One career each. No refunds, no exchanges, and no asking the last person how it went.',
    ],
  },
  2: {
    kind: 'sign', post: true, id: 'f3_sign_midway', name: 'Midway',
    lines: [
      'WELCOME TO THE FAIR. It is midnight. It was midnight yesterday. Gates close at dawn, so take your time.',
      'Midway to the west, food and livestock to the east. All games are fair, in the sense that they are at one.',
    ],
  },
  3: {
    kind: 'sign', id: 'f3_sign_first_aid', name: 'First Aid',
    lines: ['MINOR INJURIES ONLY. Bring major ones back when they have gone down.'],
  },
  4: {
    kind: 'sign', post: true, id: 'f3_sign_barns', name: 'Livestock',
    lines: [
      'LIVESTOCK. The livestock has left. The horses in the barn belong to the carousel.',
      'They are not to be ridden, or believed.',
    ],
  },
  5: {
    kind: 'sign', post: true, id: 'f3_sign_funhouse', name: 'Funhouse',
    lines: [
      'FUNHOUSE. The way out is the way in. If you meet yourself, one of you should give way.',
      'Lamps are not provided. Neither is a map. The mirrors have asked us not to draw one.',
    ],
  },
  6: {
    kind: 'sign', post: true, id: 'f3_sign_rides', name: 'Ride Operations', gate: 'ride_permit',
    lines: [
      'RIDE OPERATIONS. Shut until any two other places are clear, in any order. Clear so far: {count}.',
      'The rides are running. They have been asked to stop, and have asked to see that in writing.',
    ],
    openLines: [
      'RIDE OPERATIONS. Open. The paperwork is complete, and so, if you go in, is the waiver.',
      'The rides are running. They have been asked to stop, and have asked to see that in writing.',
    ],
  },
  K: {
    kind: 'person', id: 'f3_carny', name: 'The Carny', facing: -Math.PI / 2,
    lines: [
      "Step up, step up. Everybody wins, friend. It's what they win that we don't put on the board.",
      "Rigged is a strong word. I prefer 'finished'. A game that isn't rigged is only half built.",
    ],
  },
  V: {
    kind: 'person', id: 'f3_balloon_vendor', name: 'The Balloon Vendor', facing: Math.PI,
    lines: [
      "Balloons! Hold the string, not the balloon, and don't let go. I let go once. That was the good cart.",
      'The prizes are all stuffing. Something sharp opens them up, and fire goes straight through.',
    ],
  },
  D: {
    kind: 'person', id: 'f3_pie_judge', name: 'The Pie Judge', facing: -Math.PI / 2,
    lines: [
      "They found me by the table. Rhubarb, second slice. I'd given it a seven.",
      "The horses hate a shock, and what's in the fryer comes apart under anything sharp. I'd score that an eight.",
    ],
  },
  M: {
    kind: 'person', id: 'f3_madame_static', name: 'Madame Static', facing: Math.PI, fixed: true,
    lines: [
      "KSSH. You will cross a great tent and meet a man in a tall hat. KSSH. After that it's mostly weather.",
      'KSSH. I see gold, and a stall on the green that wants it. Shop before the tent. KSSH. That one was free.',
    ],
  },
});

const FURNITURE = Object.freeze({
  o: { type: 'careerBooth', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.45 } },
  g: { type: 'gameStall', width: 3, depth: 2, solid: { halfX: 1.45, halfZ: 0.95 } },
  t: {
    type: 'ticketBooth', solid: { halfX: 0.48, halfZ: 0.48 }, light: { color: 0xffb860, intensity: 16, distance: 7, y: 2 },
  },
  h: { type: 'hayBale', solid: { halfX: 0.49, halfZ: 0.4 }, low: true },
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
  r: { type: 'stallRail', joins: true, solid: { halfX: 0.5, halfZ: 0.12 }, low: true },
  w: { type: 'striker', solid: { halfX: 0.42, halfZ: 0.42 } },
  f: {
    type: 'foodCart',
    width: 2,
    depth: 1,
    solid: { halfX: 0.96, halfZ: 0.48 },
    light: { color: 0xffb060, intensity: 22, distance: 9, y: 2.4 },
  },
  p: { type: 'picnicTable', width: 2, depth: 2, solid: { halfX: 0.9, halfZ: 0.82 }, low: true },
  c: {
    type: 'carousel', width: 7, depth: 7, solid: { radius: 3.3 },
    light: { color: 0xffb060, intensity: 90, distance: 16, y: 4.2 },
  },
  m: { type: 'standingMirror', joins: true, solid: { halfX: 0.5, halfZ: 0.14 } },
  u: { type: 'teacup', width: 2, depth: 2, solid: { radius: 0.95 }, low: true },
  k: { type: 'rideControls', solid: { halfX: 0.46, halfZ: 0.38 } },
  e: { type: 'paperMoon', width: 3, depth: 1, solid: { halfX: 1.3, halfZ: 0.4 } },
  q: { type: 'turntable', width: 13, depth: 13, light: { color: 0xffc090, intensity: 70, distance: 17, y: 5 } },
  d: { type: 'circusDrum', width: 2, depth: 2, solid: { radius: 0.85 }, low: true },
  n: { type: 'cannon', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.46 } },
  y: { type: 'circusRing', width: 10, depth: 10, light: { color: 0xffc070, intensity: 120, distance: 18, y: 5 } },
  a: { type: 'fieldCot', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.42 }, low: true },
  v: { type: 'bench', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.34 }, low: true },
  i: { type: 'fieldFence', joins: true, solid: { halfX: 0.5, halfZ: 0.12 }, low: true },
  Z: { type: 'statue', width: 2, depth: 2, solid: { radius: 0.9 } },
  j: { type: 'flowerTub', solid: { radius: 0.42 }, low: true },
  Q: { type: 'bellFrame', width: 2, depth: 2, solid: { halfX: 0.9, halfZ: 0.9 } },
  z: { type: 'oldHedge', joins: true, solid: { halfX: 0.5, halfZ: 0.36 } },
  U: { type: 'horse', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.32 }, low: true },
  W: { type: 'well', width: 2, depth: 2, solid: { radius: 0.95 } },
  l: { type: 'lampPost', solid: { radius: 0.2 }, light: { color: 0xffa850, intensity: 34, distance: 11, y: 2.2 } },
});

const VISIT = Object.freeze({
  floor: 3,
  theme: FAIR_THEME,
  rooms: ROOMS,
  buildings: BUILDINGS,
  country: COUNTRY,
  objects: OBJECTS,
  furniture: FURNITURE,
  residents: residentsOn(3),
  surveyLines: ['END OF DEMISED PREMISES. The show holds no rights past this point, and neither do you.'],
  // Ground the fair has worn: { kind, x, z, width, depth }.
  patches: [
    { kind: 'sawdust', x: 105, z: 103, width: 22, depth: 15 }, { kind: 'sawdust', x: 161, z: 93, width: 21, depth: 13 },
    { kind: 'dirt', x: 171, z: 71, width: 16, depth: 15 }, { kind: 'dirt', x: 110.5, z: 92.5, rx: 9.5, rz: 9.5 },
    { kind: 'dirt', x: 129, z: 69, width: 21, depth: 18 }, { kind: 'sawdust', x: 136, z: 108, width: 12, depth: 4 },
  ],
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildFairgrounds = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: VISIT, record, seed });
