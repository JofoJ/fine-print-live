// Floor 2, "The Lido Deck": the Non-Refundable, a budget cruise ship. The cabins are inside
// it, and the pool, its bar and the walks between the rooms are open to the sea.
//
//   o  dining table (2 by 2)       a  lounger (1 by 2)        w  washing machine
//   n  buffet counter              u  parasol table (2 by 2)  g  laundry cart
//   s  theater seat                p  potted palm             k  galley counter
//   y  the stage (12 by 4)         c  bar counter             F  deep fryer
//   f  the dry fountain (4 by 4)   h  the lifeguard's chair   q  bridge console
//   m  cabin bed (2 by 1)          W  the pool (9 by 5)       H  the ship's wheel
//   v  bench (2 by 1)              r  life ring stand         t  the Captain's table (4 by 2)
//   l  deck lamp
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies.

import { LIDO_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'Guest Services', x: 3, z: 22, role: 'start', style: 'atrium',
    rows: [
      '1b.T.$...L.P..2',
      '...............',
      '...............',
      'l.............G',
      'C....f___......',
      '.....____......',
      '.....____......',
      '.....____......',
      '...............',
      'p.............l',
      '...v_.....v_...',
      '...............',
    ],
  },
  {
    name: 'The Dining Room', x: 23, z: 22, style: 'dining', monsters: ['sample_pusher', 'hawker', 'sample_pusher'],
    loot: { gold: 30, items: { healing_potion: 1, fruit_basket: 1 } },
    rows: [
      'l..............l',
      '..o_........o_..',
      '..__........__..',
      '........*.......',
      '......nnnn......',
      '................',
      '...........*....',
      '......nnnn...*..',
      '.......*........',
      '..o_........o_..',
      '..__...*....__..',
      'p.............Xl',
    ],
  },
  {
    name: 'The Theater', x: 3, z: 3, style: 'theater', rank: 1, monsters: ['neon_sign', 'pretzel', 'neon_sign'],
    loot: { gold: 45, items: { pocket_storm: 1, focus_tonic: 1 }, gear: ['targeting_visor'] },
    rows: [
      '..y___________..',
      '..___*____*___..',
      '..____________..',
      '..____________..',
      '................',
      '....*..*....*...',
      '................',
      '..sssss..sssss..',
      '................',
      '................',
      '..sssss..sssss..',
      '................',
      '................',
      'l..............X',
    ],
  },
  {
    name: 'The Galley', x: 24, z: 5, style: 'galley', monsters: ['fryer_sludge', 'slush'],
    loot: { gold: 35, items: { dragon_sneeze: 1, slushie: 1 }, gear: ['rental_helm'] },
    rows: [
      'kkFkkkkkFkkkk',
      '.............',
      '.............',
      '.kkk..B..kkk.',
      '.............',
      '....*....*...',
      '.............',
      'kk....*....kk',
      '...*.........',
      '.............',
      'kk.........Xk',
    ],
  },
  {
    name: 'Deck 1, Cabins', x: 43, z: 6, style: 'cabins', monsters: ['sample_pusher', 'pretzel', 'sample_pusher'],
    loot: { gold: 30, items: { healing_mist: 1, stun_dart: 1 } },
    rows: [
      '.m_.#.m_.#.m_.#Xm_.#',
      '....#....#....#....#',
      '..*.#....#.*..#....#',
      '....................',
      '....................',
      '......g......g......',
      '..............*.....',
      '...*.....*..........',
      '....................',
      'l..................l',
    ],
  },
  {
    name: 'Interior Stateroom', x: 68, z: 5, role: 'safe', style: 'cabins',
    rows: [
      '3b.T.$.L.P.',
      '...........',
      '...........',
      'm_.......m_',
      '...........',
      '...........',
      '..........D',
      '...........',
      'l...v_....p',
    ],
  },
  {
    name: 'The Laundry', x: 44, z: 21, style: 'galley', rank: 1, monsters: ['slush', 'pretzel', 'slush'],
    loot: { gold: 45, items: { phoenix_feather: 1 }, gear: ['loaner_boots'] },
    rows: [
      'www......www',
      '............',
      '............',
      '...ww..ww...',
      '..*......*..',
      '............',
      '...g....g...',
      '..*..*...*..',
      '............',
      'wwwwX...wwww',
    ],
  },
  {
    name: 'The Pool Bar', x: 58, z: 20, style: 'deck', monsters: ['hawker', 'neon_sign', 'slush', 'slush'],
    loot: { gold: 40, items: { lemonade: 1, explosive_rune: 1 }, gear: ['haste_boots'] },
    rows: [
      'l...........a.a',
      '............_._',
      '...............',
      '.....ccccc.....',
      '.....c...c.....',
      '.....c.*.c.....',
      '...............',
      '..*........*...',
      '......*.....u_.',
      '.u_.........__.',
      '.__.....*......',
      'pX............l',
    ],
  },
  {
    name: 'Adult Swim', x: 56, z: 37, role: 'key', style: 'deck', monsters: ['mall_cop'],
    loot: { gold: 60, items: { panacea: 1 }, gear: ['grip_boots'] },
    rows: [
      'l.a.a.a......a.a.a..l',
      '.._._._......_._._...',
      '.....................',
      '.....................',
      '........*............',
      '.....................',
      '......W________......',
      '......_________..h...',
      '......_________......',
      '......_________......',
      '......_________......',
      '.....................',
      '.....................',
      '..........*.....*....',
      '..u_..............u_.',
      '..__..............__.',
      'p.......r...r.....X.l',
    ],
  },
  {
    name: 'The Bridge', x: 29, z: 38, role: 'exit', style: 'bridge', monsters: ['side_order', 'combo_meal', 'side_order'],
    loot: { gold: 80, items: {} },
    rows: [
      'qqqqqqqq....qqqqqqqq',
      '....................',
      '....................',
      '......*.............',
      '...........t___.....',
      '..H........____.....',
      '....................',
      '..E....*............',
      '....................',
      '....................',
      '...........t___.....',
      '......*....____.....',
      '....................',
      '....................',
      'l.X................l',
    ],
  },
]);

const HALLS = Object.freeze([
  { x: 18, z: 27, rows: [',,,,,', ',,,,,', '##O##'] },
  { x: 10, z: 17, rows: [',,#', ',,#', ',,M', ',,#', ',,#'] },
  { x: 30, z: 16, rows: [',,#', ',,#', ',,I', ',,#', ',,#', ',,#'] },
  { x: 37, z: 10, rows: [',,,,,,', ',,,,,,'] },
  { x: 63, z: 10, rows: [',,,,,', ',,,,,'] },
  { x: 49, z: 16, rows: [',,', ',,', ',,', ',,', ',,'] },
  { x: 59, z: 16, rows: [',,#', ',,4', ',,,', ',,#'] },
  { x: 67, z: 32, rows: [',,#', ',,5', ',,,', ',,#', ',,#'] },
  { x: 49, z: 45, rows: [',,,,,,,', ',,,,,,,', '###K###'] },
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
    kind: 'sign', id: 'f2_sign_promenade', name: 'Deck Plan',
    lines: [
      'YOU ARE HERE. So is the ship. It has been here for some time, and has no plans to be anywhere else.',
      'THEATER, forward. DINING ROOM, aft. Pool, past the cabins. Dry land has been discontinued.',
    ],
  },
  2: {
    kind: 'sign', id: 'f2_fountain_plaque', name: 'The Wishing Fountain',
    lines: ['THE WISHING FOUNTAIN. Drained for cleaning the week the ship set sail. Please do not wish on the tiles.'],
  },
  3: {
    kind: 'sign', id: 'f2_sign_cabin', name: 'Safety Card',
    lines: ['IN AN EMERGENCY, put on the life jacket. There is one per ship. Please agree among yourselves in advance.'],
  },
  4: {
    kind: 'sign', id: 'f2_sign_staterooms', name: 'Cabin Directory',
    lines: [
      'ALL CABINS HAVE AN OCEAN VIEW. The ocean is on the other side of the wall, and has a view of you.',
      'POOL BAR, straight on. STATEROOM, aft. LAUNDRY, below the cabins. Folded items may resist.',
    ],
  },
  5: {
    kind: 'sign', id: 'f2_sign_lido', name: 'Pool Rules',
    lines: [
      'NO RUNNING. No diving. No enjoying the water during Adult Swim. It has been Adult Swim since we set sail.',
      'BRIDGE, forward, by invitation only. The Lifeguard has the invitation, and is not accepting guests.',
    ],
  },
  G: {
    kind: 'person', id: 'f2_greeter', name: 'The Automatic Door', facing: -Math.PI / 2, fixed: true,
    lines: [
      'WELCOME! I sensed you from four whole steps away! It is the best part of my day!',
      'Something out there is frozen AND awake! Do not offer it a hug! Offer it FIRE! GOODBYE!',
    ],
  },
  D: {
    kind: 'person', id: 'f2_steward', name: 'The Cabin Steward', facing: -Math.PI / 2,
    lines: [
      "Hi, sorry, don't mind the towels. I folded them into animals, to be nice, and they took it badly.",
      "The laundry is occupied, sort of. Knock first. It doesn't help, but it's polite. Sorry. Thanks.",
    ],
  },
  M: {
    kind: 'person', id: 'f2_stage_manager', name: 'The Stage Manager', facing: -Math.PI / 2,
    lines: [
      'The audience is out there. It is always out there. The seats are only for show.',
      'The machines know forty songs. Hit one with something blunt and it skips to the end.',
    ],
  },
  O: {
    kind: 'person', id: 'f2_head_waiter', name: 'The Head Waiter', facing: Math.PI,
    lines: [
      'There is a seating at six, a seating at eight, and a seating nobody has left. Yours is the third.',
      'The bread is decorative. The guests who tested this have been very quiet since.',
    ],
  },
  I: {
    kind: 'person', id: 'f2_inspector', name: 'The Health Inspector', facing: -Math.PI / 2,
    lines: [
      'Grease burns, contestant. That is a violation, and in your position I would also call it a strategy.',
      'The carving blade has been left running. So has the carver. I have noted both.',
    ],
  },
  K: {
    kind: 'person', id: 'f2_intercom', name: "The Captain's Intercom", facing: Math.PI, fixed: true,
    lines: [
      'KRRK. This is not the Captain. The Captain is unavailable, and has been since we left port. KRRK.',
      "KRRK. Anybody seated at the Captain's table should bank their gold first. KRRK.",
    ],
  },
});

const FURNITURE = Object.freeze({
  o: { type: 'diningTable', width: 2, depth: 2, solid: { radius: 0.92 }, low: true },
  n: { type: 'buffet', joins: true, solid: { halfX: 0.5, halfZ: 0.42 } },
  s: { type: 'theaterSeat', joins: true, solid: { halfX: 0.5, halfZ: 0.34 }, low: true },
  y: { type: 'stage', width: 12, depth: 4, halo: { pool: 13 } },
  f: { type: 'fountain', width: 4, depth: 4, solid: { radius: 1.8 }, halo: { pool: 8, glow: 'poolGlow' } },
  m: { type: 'cabinBed', width: 2, depth: 1, solid: { halfX: 0.96, halfZ: 0.46 }, low: true },
  v: { type: 'bench', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.34 }, low: true },
  a: { type: 'lounger', width: 1, depth: 2, solid: { halfX: 0.4, halfZ: 0.92 }, low: true },
  u: { type: 'parasol', width: 2, depth: 2, solid: { radius: 0.72 }, low: true },
  p: { type: 'palm', solid: { radius: 0.32 } },
  l: { type: 'deckLamp', solid: { radius: 0.32 }, halo: { y: 1.55 } },
  c: { type: 'barCounter', joins: true, solid: { halfX: 0.5, halfZ: 0.5 }, halo: { pool: 3.6, glow: 'neonGlow' } },
  h: { type: 'lifeguardChair', solid: { halfX: 0.46, halfZ: 0.46 } },
  W: {
    type: 'pool', width: 9, depth: 5, solid: { halfX: 4.5, halfZ: 2.5 }, low: true,
    halo: { pool: 17, glow: 'poolGlow', y: 0.4 },
  },
  r: { type: 'lifeRing', solid: { radius: 0.3 }, low: true },
  w: { type: 'washer', solid: { halfX: 0.48, halfZ: 0.46 } },
  g: { type: 'laundryCart', solid: { halfX: 0.48, halfZ: 0.4 }, low: true },
  k: { type: 'galleyCounter', joins: true, solid: { halfX: 0.5, halfZ: 0.46 } },
  F: { type: 'deepFryer', solid: { halfX: 0.48, halfZ: 0.46 } },
  q: { type: 'console', solid: { halfX: 0.5, halfZ: 0.42 } },
  H: { type: 'shipsWheel', solid: { radius: 0.4 } },
  t: { type: 'captainsTable', width: 4, depth: 2, solid: { halfX: 1.9, halfZ: 0.72 } },
});

/** What the floor is drawn from. The Season cuts its chambers out of it: see chambers.js. */
export const LIDO_DECK = Object.freeze({ rooms: ROOMS, objects: OBJECTS, furniture: FURNITURE });

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildLidoDeck = drawnFloor({
  number: 2, theme: LIDO_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
