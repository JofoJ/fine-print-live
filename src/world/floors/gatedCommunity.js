// Floor 6, "The Gated Community": an estate of castles run by a homeowners association, on a
// golden evening that has been held over. Half its rooms are gardens, fenced with hedge.
//
//   s  clipped hedge              t  topiary, a ball           w  topiary, a beast (2 by 1)
//   f  fountain (3 by 3)          g  stone bench (2 by 1)      m  mailbox
//   n  lawn flamingo              c  cauldron (2 by 2)         y  crystal ball on a stand
//   q  the moat (6 by 2)          a  suit of armour            d  long table (5 by 2)
//   k  candelabra                 v  tomb (2 by 1)             j  headstone
//   i  banner                     r  the Hall's crest (12 by 12)   h  the Chair (2 by 2)
//   l  brazier
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies.

import { ESTATE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'The Gatehouse', x: 30, z: 46, role: 'start', style: 'gatehouse',
    rows: [
      '1b.T.$....L.P..2',
      '................',
      '................',
      '...t........t...',
      '................',
      'C...............',
      '................',
      '...t........t...',
      '.....g_..g_.....',
      '................',
      'l..............l',
    ],
  },
  {
    name: 'The Topiary Garden', x: 28, z: 28, style: 'garden',
    monsters: ['lawn_gnome', 'hedge_knight', 'lawn_gnome', 'lawn_gnome'],
    loot: { gold: 170, items: { frag_grenade: 1, healing_potion: 1 } },
    rows: [
      'l..................l',
      '....................',
      '..sssss......sssss..',
      '..s..............s..',
      '..s..*........*..s..',
      '........f__.........',
      '........___.........',
      '........___.........',
      '....................',
      '..s..*........*..s..',
      '..s....*....*....s..',
      '..sssss......sssss..',
      '....................',
      'lX.................l',
    ],
  },
  {
    name: 'The Cul-de-Sac', x: 6, z: 28, style: 'garden', rank: 1,
    monsters: ['neighborhood_watch', 'lawn_gnome', 'lawn_unicorn', 'lawn_gnome'],
    loot: { gold: 210, items: { panacea: 1 }, gear: ['loaned_scale'] },
    rows: [
      'l................l',
      '..................',
      '..m..........m....',
      '..................',
      '.....*......*.....',
      '........w_........',
      '..................',
      '..................',
      '....*...n...*.....',
      '..................',
      '..m...........m...',
      '......g_...g_.....',
      '..................',
      'lX...............l',
    ],
  },
  {
    name: "Wizards' Row", x: 52, z: 29, style: 'cottage',
    monsters: ['retired_wizard', 'hedge_knight', 'retired_wizard'],
    loot: { gold: 190, items: { stim_injector: 1, pocket_storm: 1 }, gear: ['kind_mirror'] },
    rows: [
      'l............l',
      '..............',
      '..y........y..',
      '....*.....*...',
      '..............',
      '......c_......',
      '......__......',
      '..............',
      '...*.....*....',
      '..y........y..',
      '..............',
      'lX...........l',
    ],
  },
  {
    name: 'The Moat Walk', x: 26, z: 12, style: 'terrace',
    monsters: ['garden_hydra', 'lawn_gnome', 'neighborhood_watch', 'lawn_gnome', 'garden_hydra'],
    loot: { gold: 210, items: { travel_meteor: 1, healing_potion: 1 }, gear: ['daisy_chain'] },
    rows: [
      'l......................l',
      '........................',
      '..q_____........q_____..',
      '..______........______..',
      '.........*....*.........',
      '...........*............',
      '.........*....*.........',
      '..q_____........q_____..',
      '..______........______..',
      '........................',
      'lX.....................l',
    ],
  },
  {
    name: 'The Show Castle', x: 5, z: 8, style: 'castle', rank: 2,
    monsters: ['hedge_knight', 'neighborhood_watch', 'hedge_knight', 'lawn_unicorn'],
    loot: { gold: 280, items: { decoy_hologram: 1, panacea: 1 }, gear: ['seven_loafers'] },
    rows: [
      'a..a..a.a.a..a..a',
      '.................',
      '.................',
      '...*.........*...',
      '......d____......',
      '......_____......',
      '.................',
      '.................',
      '....*.......*....',
      '.................',
      '..k...........k..',
      '.................',
      '.................',
      'lX..............l',
    ],
  },
  {
    name: 'The Shared Crypt', x: 54, z: 10, style: 'crypt', dark: true,
    monsters: ['crypt_tenant', 'crypt_tenant', 'retired_wizard', 'crypt_tenant'],
    loot: { gold: 230, items: { travel_meteor: 1, stim_injector: 1 }, gear: ['kindly_chalice'] },
    rows: [
      'l..............l',
      '................',
      '..v_..v_..v_....',
      '................',
      '....*.....*.....',
      '................',
      '........*.......',
      '................',
      '....*.....*.....',
      '................',
      '..v_......v_.v_.',
      '..j.........j...',
      'l.X............l',
    ],
  },
  {
    name: 'The Clubhouse', x: 74, z: 11, role: 'safe', style: 'clubhouse',
    rows: [
      '3b.T.$.L.P.l',
      '............',
      '............',
      '........g_..',
      '............',
      '............',
      '.t.......D..',
      '............',
      '............',
      'l..........l',
    ],
  },
  {
    name: 'The Drawbridge', x: 71, z: 27, role: 'key', style: 'terrace', monsters: ['toll_troll'],
    loot: { gold: 310, items: { phoenix_feather: 1 }, gear: ['contested_crown'] },
    rows: [
      'l.................l',
      '...................',
      'q_____.......q_____',
      '______.......______',
      '...................',
      '...................',
      '.........*.........',
      '...................',
      '......*.....*......',
      'q_____.......q_____',
      '______.......______',
      '...................',
      'lX................l',
    ],
  },
  {
    name: 'The Great Hall', x: 69, z: 44, role: 'exit', style: 'hall',
    monsters: ['lawn_gnome', 'chairdragon', 'lawn_gnome'],
    loot: { gold: 450, items: {} },
    rows: [
      'i...i..............i...i',
      '........................',
      '........................',
      '..k..................k..',
      '......r.................',
      '........................',
      '........................',
      '........................',
      '...........*............',
      '........................',
      '.......*........*.......',
      '........................',
      '........................',
      '...........*............',
      '..k..................k..',
      '........................',
      '...........h_....E......',
      '...........__...........',
      'i..X...............i...i',
    ],
  },
]);

const HALLS = Object.freeze([
  { x: 37, z: 42, rows: [',,#', ',,K', ',,#', ',,#'] },
  { x: 24, z: 34, rows: [',,,,', ',,,,', '#V##'] },
  { x: 48, z: 34, rows: [',,,,', ',,,,', '#4##'] },
  { x: 37, z: 23, rows: [',,#', ',,#', ',,5', ',,#', ',,#'] },
  { x: 13, z: 22, rows: [',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 22, z: 16, rows: [',,,,', ',,,,'] },
  { x: 50, z: 16, rows: [',,,,', ',,,,', '#M##'] },
  { x: 59, z: 23, rows: [',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 70, z: 15, rows: [',,,,', ',,,,'] },
  { x: 79, z: 21, rows: [',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 80, z: 40, rows: [',,', ',,', ',,', ',,'] },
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
    kind: 'sign', id: 'f6_sign_covenant', name: 'The Covenant',
    lines: [
      'WELCOME HOME. Residents may paint their castle any color, provided it is that one.',
      'Dragons are permitted if under fourteen pounds or on the board.',
    ],
  },
  2: {
    kind: 'sign', id: 'f6_sign_fallen', name: 'Notice to Visitors',
    lines: [
      'SOME RESIDENTS GET UP AGAIN. This is their right under the bylaws.',
      'It is waived if they are struck while lying down. Please do not say you heard it from us.',
    ],
  },
  3: {
    kind: 'sign', id: 'f6_sign_clubhouse', name: 'Clubhouse Rules',
    lines: ['MEMBERS ONLY. Visitors are considered members until somebody checks.'],
  },
  4: {
    kind: 'sign', id: 'f6_sign_wizards', name: "Wizards' Row",
    lines: [
      'QUIET STREET. No spells after nine. No spells before nine. Nine is at the discretion of the board.',
      'If you walk up to a wizard and he is somewhere else, he was always somewhere else.',
    ],
  },
  5: {
    kind: 'sign', id: 'f6_sign_moat', name: 'Moat Safety',
    lines: [
      'THE MOAT IS ORNAMENTAL. So is the lifeguard.',
      'The hoses sweep together, with a gap between each. The gap is the part we recommend.',
    ],
  },
  K: {
    kind: 'person', id: 'f6_gatekeeper', name: 'The Gatekeeper', facing: -Math.PI / 2,
    lines: [
      "Name? No, don't tell me. If I write it down I have to let you in, and then it's my gate you came through.",
      "The knights are all leaf. Go round the shield, or lean on it with something heavy.",
    ],
  },
  V: {
    kind: 'person', id: 'f6_lapsed_paladin', name: 'The Lapsed Paladin', facing: Math.PI,
    lines: [
      "I took a vow of poverty. Then I saw the dues.",
      "That unicorn only knows straight lines. Put a wall behind you and stop being in front of it.",
    ],
  },
  D: {
    kind: 'person', id: 'f6_realtor', name: 'The Realtor of Doom', facing: -Math.PI / 2,
    lines: [
      'It has good bones. They are in the crypt, and they do get up.',
      "The troll takes a cut every time he touches you. Beat him and it all comes back. That's the only refund here.",
    ],
  },
  M: {
    kind: 'person', id: 'f6_door_knocker', name: 'The Door Knocker', facing: Math.PI, fixed: true,
    lines: [
      'I have been on this door for nine hundred years and nobody has asked how I am.',
      'When the Chair opens her remarks, walk with them. Go the way her head goes and stay ahead of it.',
    ],
  },
});

const FLAME = 0xffa850;
const VIOLET = 0xc08aff;

const FURNITURE = Object.freeze({
  s: { type: 'clippedHedge', joins: true, solid: { halfX: 0.5, halfZ: 0.36 } },
  t: { type: 'topiaryBall', solid: { radius: 0.42 } },
  w: { type: 'topiaryBeast', width: 2, depth: 1, solid: { halfX: 0.85, halfZ: 0.36 } },
  f: { type: 'estateFountain', width: 3, depth: 3, solid: { radius: 1.38 }, low: true, light: { color: 0xa8d8ff, intensity: 18, distance: 7, y: 1.7 } },
  g: { type: 'stoneBench', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.3 }, low: true },
  m: { type: 'estateMailbox', solid: { radius: 0.24 }, low: true },
  n: { type: 'lawnFlamingo', solid: { radius: 0.2 }, low: true },
  c: { type: 'cauldron', width: 2, depth: 2, solid: { radius: 0.78 }, low: true, light: { color: 0x8affa0, intensity: 26, distance: 9, y: 1.4 } },
  y: { type: 'crystalStand', solid: { radius: 0.34 }, low: true, light: { color: VIOLET, intensity: 14, distance: 6, y: 1.4 } },
  q: { type: 'moat', width: 6, depth: 2, solid: { halfX: 2.95, halfZ: 0.95 }, low: true },
  a: { type: 'suitOfArmour', solid: { radius: 0.34 } },
  d: { type: 'longTable', width: 5, depth: 2, solid: { halfX: 2.4, halfZ: 0.8 }, low: true, light: { color: FLAME, intensity: 20, distance: 8, y: 1.6 } },
  k: { type: 'tallCandelabra', solid: { radius: 0.26 }, light: { color: FLAME, intensity: 34, distance: 11, y: 2 } },
  v: { type: 'tomb', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.42 }, low: true },
  j: { type: 'headstone', solid: { halfX: 0.34, halfZ: 0.14 }, low: true },
  i: { type: 'houseBanner', solid: { radius: 0.24 } },
  r: { type: 'hallCrest', width: 12, depth: 12, light: { color: 0xffc890, intensity: 110, distance: 20, y: 5.5 } },
  h: { type: 'theChair', width: 2, depth: 2, solid: { halfX: 0.85, halfZ: 0.7 } },
  l: { type: 'brazier', solid: { radius: 0.3 }, light: { color: FLAME, intensity: 36, distance: 12, y: 1.7 } },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildGatedCommunity = drawnFloor({
  number: 6, theme: ESTATE_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
