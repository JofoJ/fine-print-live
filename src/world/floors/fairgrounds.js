// Floor 3, "The Fairgrounds": a county fair stuck at midnight. The tents and the barn have
// walls, and the midway, the food and the rides are open, behind a fence.
//
//   o  career booth (2 by 1)     f  food cart (2 by 1)       d  circus drum (2 by 2)
//   g  game stall (3 by 2)       p  picnic table (2 by 2)    n  the cannon (2 by 1)
//   t  ticket booth              c  the carousel (7 by 7)    y  the ring (10 by 10)
//   h  hay bale                  m  standing mirror          a  first-aid cot (2 by 1)
//   H  hay, stacked              u  teacup (2 by 2)          v  bench (2 by 1)
//   r  stall rail                k  ride controls            l  lamp post
//   w  the bell and hammer       e  paper moon (3 by 1)      q  the teacups' turntable (13 by 13)
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies.

import { FAIR_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'The Career Fair', x: 3, z: 37, role: 'start', style: 'tent',
    rows: [
      '1b.T.$....L.P...2',
      '.................',
      '.................',
      '.................',
      '...o_.......o_...',
      'C................',
      '.................',
      '..o_...o_...o_...',
      '.................',
      '.................',
      '....v_.....v_....',
      'l...............l',
    ],
  },
  {
    name: 'The Midway', x: 2, z: 19, style: 'open',
    monsters: ['ticket_taker', 'prize_plush', 'ticket_taker', 'fried_thing'],
    loot: { gold: 60, items: { pocket_storm: 1, mystery_nugget: 1 } },
    rows: [
      'g__..g__.....g__.g__',
      '___..___.....___.___',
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
    name: 'The Livestock Barn', x: 5, z: 1, style: 'barn', rank: 1,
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
    name: 'Food Row', x: 27, z: 18, style: 'open', monsters: ['fried_thing', 'barker', 'ticket_taker'],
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
    name: 'First Aid', x: 31, z: 4, role: 'safe', style: 'firstAid',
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
    name: 'The Hall of Mirrors', x: 51, z: 1, style: 'funhouse', rank: 2, dark: true,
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
    name: 'The Carousel', x: 51, z: 15, style: 'open',
    monsters: ['carousel_horse', 'barker', 'carousel_horse', 'fried_thing'],
    loot: { gold: 100, items: { stim_injector: 1, frag_grenade: 1 } },
    rows: [
      '###...........###',
      '##.............##',
      '#...............#',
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
      '#...............#',
      '##.............##',
      '###l.........X###',
    ],
  },
  {
    name: 'Ride Operations', x: 50, z: 37, role: 'key', style: 'open', monsters: ['ride_operator'],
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
    name: 'The Big Top', x: 24, z: 35, role: 'exit', style: 'bigTop',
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

const HALLS = Object.freeze([
  { x: 11, z: 32, rows: [',,#', ',,#', ',,K', ',,#', ',,#'] },
  { x: 11, z: 14, rows: [',,#', ',,4', ',,,', ',,#', ',,#'] },
  { x: 22, z: 23, rows: [',,,,,', ',,,,,', '##V##'] },
  { x: 36, z: 13, rows: [',,', ',,', ',,', ',,', ',,'] },
  { x: 46, z: 23, rows: [',,,,,', ',,,,,'] },
  { x: 59, z: 11, rows: [',,#', ',,5', ',,,', ',,#'] },
  { x: 59, z: 32, rows: [',,', ',,', ',,', ',,', ',,'] },
  { x: 44, z: 44, rows: [',,,,,,', ',,,,,,', '##M###'] },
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
    kind: 'sign', id: 'f3_sign_midway', name: 'Midway',
    lines: [
      'WELCOME TO THE FAIR. It is midnight. It was midnight yesterday. Gates close at dawn, so take your time.',
      'Livestock past the midway, food to the right. All games are fair, in the sense that they are at one.',
    ],
  },
  3: {
    kind: 'sign', id: 'f3_sign_first_aid', name: 'First Aid',
    lines: ['MINOR INJURIES ONLY. Bring major ones back when they have gone down.'],
  },
  4: {
    kind: 'sign', id: 'f3_sign_barns', name: 'Livestock',
    lines: [
      'LIVESTOCK. The livestock has left. The horses in the barn belong to the carousel.',
      'They are not to be ridden, or believed.',
    ],
  },
  5: {
    kind: 'sign', id: 'f3_sign_funhouse', name: 'Funhouse',
    lines: [
      'FUNHOUSE. The way out is the way in. If you meet yourself, one of you should give way.',
      'Lamps are not provided. Neither is a map. The mirrors have asked us not to draw one.',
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
      'KSSH. I see gold, and I see you without it. Bank first. KSSH. That one was free.',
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
  l: { type: 'lampPost', solid: { radius: 0.2 }, light: { color: 0xffa850, intensity: 34, distance: 11, y: 2.2 } },
});

/** What the floor is drawn from. The Season cuts its chambers out of it: see chambers.js. */
export const FAIRGROUNDS = Object.freeze({ rooms: ROOMS, objects: OBJECTS, furniture: FURNITURE });

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildFairgrounds = drawnFloor({
  number: 3, theme: FAIR_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
