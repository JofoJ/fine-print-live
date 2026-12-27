// Floor 4, "The Archive": a library after closing, with no far wall anybody has reached.
// Every room has walls of books; the desks have lamps, and somebody has left them on.
//
//   s  bookcase                  h  bookcase, chained        c  card cabinet
//   t  reading table (2 by 1)    d  copyist's desk           m  magazine rack
//   g  globe (2 by 2)            p  map table (3 by 2)       k  front desk (3 by 1)
//   a  armchair                  v  glass case (2 by 1)      u  bust on a plinth
//   i  pile of books             o  tall clock               r  the Rotunda's floor (11 by 11)
//   l  candles
//
// Any other mark is a key of OBJECTS, and stands on a tile of floor. What is `low` stops
// whoever walks and nothing that flies.

import { ARCHIVE_THEME } from '../themes.js';
import { drawnFloor } from './drawnFloor.js';

const ROOMS = Object.freeze([
  {
    name: 'The Front Desk', x: 2, z: 40, role: 'start', style: 'lobby',
    rows: [
      '1b.T.$....L.P...2',
      '.................',
      '.................',
      '.................',
      '....k__...k__....',
      'C................',
      '.................',
      '.................',
      '..a...........a..',
      '..a..t_...t_..a..',
      '.................',
      'l...............l',
    ],
  },
  {
    name: 'The Stacks', x: 2, z: 21, style: 'stacks',
    monsters: ['loose_page', 'grimoire', 'loose_page', 'loose_page'],
    loot: { gold: 110, items: { frag_grenade: 1, mystery_nugget: 1 } },
    rows: [
      'l................l',
      '..................',
      '..ssssss..ssssss..',
      '..................',
      '..*............*..',
      '..................',
      '..ssss......ssss..',
      '........*.........',
      '..................',
      '..ssss......ssss..',
      '...*..........*...',
      '..................',
      'i................i',
      'lX...............l',
    ],
  },
  {
    name: 'The Card Catalog', x: 3, z: 3, style: 'catalog', rank: 1,
    monsters: ['bookend', 'footnote', 'bookend'],
    loot: { gold: 150, items: { panacea: 1 }, gear: ['quill_of_afterthought'] },
    rows: [
      'cccccc....cccccc',
      '................',
      '................',
      '..*..........*..',
      '....cccccccc....',
      '................',
      '.......*........',
      '................',
      '....c......c....',
      '....c......c....',
      '................',
      '................',
      'l..............X',
    ],
  },
  {
    name: 'The Scriptorium', x: 25, z: 21, style: 'scriptorium', monsters: ['ink_blot', 'shusher', 'ink_blot'],
    loot: { gold: 130, items: { stim_injector: 1, healing_potion: 1 }, gear: ['second_shadow'] },
    rows: [
      'l...............l',
      '.................',
      '..d..d.....d..d..',
      '.................',
      '.....*.....*.....',
      '.................',
      '.................',
      '..d..d..*..d..d..',
      '.................',
      '.................',
      '..d..d.....d..d..',
      'l..............Xl',
    ],
  },
  {
    name: 'The Reading Nook', x: 27, z: 5, role: 'safe', style: 'nook',
    rows: [
      '3b.T.$.L.P..l',
      '.............',
      '.............',
      '.a.........a.',
      '.a..t_.....a.',
      '.............',
      '.........D...',
      '.............',
      '.............',
      'l...........l',
    ],
  },
  {
    name: 'Periodicals', x: 47, z: 20, style: 'periodicals',
    monsters: ['loose_page', 'reading_lamp', 'loose_page', 'shusher', 'loose_page'],
    loot: { gold: 150, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      'l...............l',
      '.................',
      '..*...........*..',
      '..mmmm.....mmmm..',
      '.................',
      '.................',
      '.....*...*.......',
      '.................',
      '..mmmm.....mmmm..',
      '.................',
      '...*.........*...',
      '.................',
      'l..............Xl',
    ],
  },
  {
    name: 'The Restricted Section', x: 48, z: 2, style: 'restricted', rank: 2, dark: true,
    monsters: ['grimoire', 'reading_lamp', 'grimoire', 'footnote'],
    loot: { gold: 200, items: { decoy_hologram: 1, panacea: 1 }, gear: ['hourglass_plate'] },
    rows: [
      'hhhhhh....hhhhhh',
      '................',
      '...*........*...',
      '................',
      '..hh..hhhh..hh..',
      '................',
      '.......*........',
      '................',
      '..hh..hhhh..hh..',
      '................',
      '..*..........*..',
      '................',
      'X...............',
    ],
  },
  {
    name: 'The Map Room', x: 47, z: 38, style: 'maps',
    monsters: ['bookend', 'ink_blot', 'bookend', 'footnote'],
    loot: { gold: 170, items: { pocket_storm: 1, stim_injector: 1 }, gear: ['meteor_buckle'] },
    rows: [
      'l...............l',
      '.................',
      '..g_.........g_..',
      '..__.........__..',
      '........*........',
      '......p__........',
      '......___........',
      '..*...........*..',
      '........*........',
      '..g_.........g_..',
      '..__.........__..',
      'lX..............l',
    ],
  },
  {
    name: 'Special Collections', x: 25, z: 38, role: 'key', style: 'collections', monsters: ['the_index'],
    loot: { gold: 230, items: { phoenix_feather: 1 }, gear: ['twin_moons'] },
    rows: [
      'l...............l',
      '..v_.........v_..',
      '.................',
      '.................',
      '.................',
      '.v_...........v_.',
      '........*........',
      '.................',
      '......*...*......',
      '.................',
      '..v_.........v_..',
      '.................',
      'lX..............l',
    ],
  },
  {
    name: 'The Rotunda', x: 23, z: 56, role: 'exit', style: 'rotunda',
    monsters: ['loose_page', 'head_librarian', 'loose_page'],
    loot: { gold: 320, items: {} },
    rows: [
      '###................###',
      '#u..................u#',
      '#..........E.........#',
      '......................',
      '.....r................',
      '......................',
      '......................',
      '......................',
      '..o...............o...',
      '..........*...........',
      '......*........*......',
      '......................',
      '......................',
      '..........*...........',
      '......................',
      '......................',
      '#....................#',
      '#u.X................u#',
      '###................###',
    ],
  },
]);

const HALLS = Object.freeze([
  { x: 10, z: 35, rows: [',,#', ',,#', ',,K', ',,#', ',,#'] },
  { x: 10, z: 16, rows: [',,#', ',,4', ',,,', ',,#', ',,#'] },
  { x: 20, z: 26, rows: [',,,,,', ',,,,,', '##V##'] },
  { x: 32, z: 15, rows: [',,', ',,', ',,', ',,', ',,', ',,'] },
  { x: 42, z: 26, rows: [',,,,,', ',,,,,'] },
  { x: 55, z: 15, rows: [',,#', ',,5', ',,,', ',,#', ',,#'] },
  { x: 55, z: 33, rows: [',,', ',,', ',,', ',,', ',,'] },
  { x: 42, z: 44, rows: [',,,,,', ',,,,,', '##M##'] },
  { x: 33, z: 51, rows: [',,', ',,', ',,', ',,', ',,'] },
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
    kind: 'sign', id: 'f4_sign_rules', name: 'Library Rules',
    lines: [
      'QUIET, PLEASE. No food, no drink, no open flame, no reading ahead. Weapons must be silenced or apologized to.',
      'Books are lent for fourteen days. Readers are lent for as long as they last.',
    ],
  },
  2: {
    kind: 'sign', id: 'f4_sign_hours', name: 'Opening Hours',
    lines: [
      'OPEN: never. CLOSED: soon. The library has been about to close since it was built.',
      'If you hear a bell, the shelves are being put back. Stand where the books are not.',
    ],
  },
  3: {
    kind: 'sign', id: 'f4_sign_nook', name: 'Reading Nook',
    lines: ['PLEASE RETURN CHAIRS TO THE PERSON YOU FOUND IN THEM.'],
  },
  4: {
    kind: 'sign', id: 'f4_sign_catalog', name: 'Card Catalog',
    lines: [
      'CARD CATALOG. Everything in the building is in here, in order, including you.',
      'If two bookends are present, please stand anywhere but between them.',
    ],
  },
  5: {
    kind: 'sign', id: 'f4_sign_restricted', name: 'Restricted Section',
    lines: [
      'RESTRICTED. These books are chained for the safety of the other books.',
      'If one opens by itself, do not make eye contact with the text.',
    ],
  },
  K: {
    kind: 'person', id: 'f4_page', name: 'The Page', facing: -Math.PI / 2,
    lines: [
      "I'm a page. It's a job, I fetch things. Ninety years. They said I'd be promoted to chapter.",
      "Paper burns, if you've no respect. The marble ones don't. For those you want something heavy.",
    ],
  },
  V: {
    kind: 'person', id: 'f4_reader', name: 'The Late Reader', facing: Math.PI,
    lines: [
      "I came in to return one book. The fine is now larger than the moon. I've seen the invoice. It has a moon on it.",
      "She doesn't chase you. She just puts the shelves back, and you're where a shelf goes. There's always a gap.",
    ],
  },
  D: {
    kind: 'person', id: 'f4_bookworm', name: 'The Bookworm', facing: -Math.PI / 2,
    lines: [
      "I've eaten most of the east wing. The histories repeat on me.",
      'Ink conducts, did you know? Shock goes right through a blot. And her, for that matter. All that static in the wool.',
    ],
  },
  M: {
    kind: 'person', id: 'f4_card_reader', name: 'The Card Reader', facing: Math.PI, fixed: true,
    lines: [
      'BZZT. YOUR CARD HAS EXPIRED. BZZT. SO HAS ITS HOLDER, ACCORDING TO THIS. PLEASE SEE A LIBRARIAN.',
      'BZZT. THE INDEX IS IN THE NEXT ROOM AND IS LOOKING YOU UP. BZZT. IT PULLS. STAND FURTHER BACK THAN IS POLITE.',
    ],
  },
});

const LAMP = Object.freeze({ color: 0xffd890, intensity: 20, distance: 8, y: 1.6 });

const FURNITURE = Object.freeze({
  s: { type: 'bookcase', joins: true, solid: { halfX: 0.5, halfZ: 0.24 } },
  h: { type: 'chainedCase', joins: true, solid: { halfX: 0.5, halfZ: 0.24 } },
  c: { type: 'cardCabinet', solid: { halfX: 0.49, halfZ: 0.4 } },
  t: { type: 'readingTable', width: 2, depth: 1, solid: { halfX: 0.95, halfZ: 0.42 }, low: true, light: LAMP },
  d: { type: 'copyDesk', solid: { halfX: 0.44, halfZ: 0.4 }, low: true, light: { color: 0xffa850, intensity: 9, distance: 5, y: 1.5 } },
  m: { type: 'magazineRack', joins: true, solid: { halfX: 0.5, halfZ: 0.26 }, low: true },
  g: { type: 'globe', width: 2, depth: 2, solid: { radius: 0.86 } },
  p: { type: 'mapTable', width: 3, depth: 2, solid: { halfX: 1.42, halfZ: 0.9 }, low: true, light: LAMP },
  k: { type: 'frontDesk', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.44 }, low: true, light: LAMP },
  a: { type: 'armchair', solid: { halfX: 0.44, halfZ: 0.42 }, low: true },
  v: { type: 'glassCase', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.42 }, light: { color: 0x9affd0, intensity: 9, distance: 5, y: 1.2 } },
  u: { type: 'bust', solid: { radius: 0.4 } },
  i: { type: 'bookPile', solid: { radius: 0.4 }, low: true },
  o: { type: 'tallClock', solid: { halfX: 0.34, halfZ: 0.28 } },
  r: { type: 'rotundaFloor', width: 11, depth: 11, light: { color: 0xffe0a0, intensity: 120, distance: 20, y: 5.5 } },
  l: { type: 'candleStand', solid: { radius: 0.2 }, light: { color: 0xffa850, intensity: 32, distance: 11, y: 2 } },
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildArchive = drawnFloor({
  number: 4, theme: ARCHIVE_THEME, rooms: ROOMS, halls: HALLS, objects: OBJECTS, furniture: FURNITURE,
});
