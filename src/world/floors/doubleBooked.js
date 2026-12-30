// Floor 15, the fifth visit to the Demised Premises, at night. A ship has come down in the Far Field: it is the
// other show, No Strings, and it has the village booked for the same night as ours.
//
// The ground, in tiles of the realm:
//
//   Kept      The four towns as they stand on Floor 12, and every road, bridge and wood between them. The Toll House,
//             the barn, the mill and the lodge stand where they stood. Three greens are only grass now, each with its
//             machine still on it.
//   Given up  The insides of the Show Castle and of the Deed Hall, 646 tiles, which are houses with the door shut. The
//             Far Field is paid for with them.
//   Added     THE FAR FIELD, x 112 to 167 and z 136 to 175, mown in rings round the ship. Two ways in: the South Road
//             out of Lesser Haven, and the Light Way out of the bottom of Makeshift, by the landing light.
//               the ship      x 129 to 147, z 139 to 153, north-west of its stage, so that from the stage it is all the sky
//               its wing      x 113 to 127, z 143 to 154, the key room, with walls: shut until five of the eight are won
//               its stage     x 130 to 152, z 156 to 171, the last room, open: shut until the wing's is
//
//   The eight places, and how far each is to walk from the middle of the High Street, in metres (the test counts them):
//
//                                       at        size and shape                                  walk  what was there
//     The Hedge, Reading Minds        151, 134   15 by 10, three rows of hedge to go round          12  the edge of Lesser Haven
//     The Band, Mostly Drums          106, 106   15 by 13, a ring round a bandstand                 33  a field, and the Midway of Floor 3
//     The Flock, Synchronized *       177,  90   10 by 18, a long lane from north to south          35  the fields road
//     The Troll, In Concert           132,  54   21 by 8, a thin bank with the river along it       65  the far bank, by the stones
//     The Mill, Going Round *         108,  48   an elbow, 19 by 7 and 7 by 5, a turntable in it    73  Floor 12's, 13 by 8 beside the mill
//     The Armour, Nobody In It         66, 121   an elbow, 7 by 7 and 16 by 7, between suits        80  a lawn, and the Topiary Garden of Floor 6
//     The Big Bean *                   66,  78   15 by 15, cut in two by a bean, open at both ends 103  Floor 12's, 15 by 12 with rows of beans
//     The Crier, Off Script            60,  47   13 by 13, a cross                                 121  the edge of Keepside
//
//   (* a headliner.) Hedge, flock, troll and crier are ground that has been walked past on every visit and never fought
//   on. Nothing lies across the only way to anywhere: each can be gone round. The stage is 36 metres from the High Street,
//   and the wing 62.
//
// `act: { id, headliner }` on a room is the running order's, src/game/billing.js. The monsters are WHO_IS_IN,
// all in one table below. SIGN_SPOTS, and `spots` of the realm from Floor 15 on,
// are where its signs and its people can stand.

import { HOLDING_FURNITURE } from './holdingOver.js';
import { residentsOn } from '../../game/content/live/people/index.js';
import { BOOKED_THEME } from '../themes.js';
import { worldFloor } from '../worldFloor.js';
import { PREMISES, TOWN_FURNITURE } from './demisedPremises.js';
import { ESTATE_FURNITURE } from './hillEstate.js';

/**
 * Who is in each room, by its name. Every kind but the stars is met in the first three places on foot, one new thing
 * or two to a place. The stars are in none: they walk on, and are BOOKED_CREW in content/live/billing.js.
 */
export const WHO_IS_IN = Object.freeze({
  'The Hedge, Reading Minds': ['goody_bag', 'fond_mascot', 'goody_bag', 'keen_choreographer'], // Rows to be held behind.
  'The Band, Mostly Drums': ['keen_choreographer', 'balloon_man', 'goody_bag', 'fond_mascot'], // It counts in: it is a band.
  'The Flock, Synchronized': ['load_bearing_letter', 'balloon_man', 'goody_bag', 'keen_choreographer'], // A lane, and a letter as wide.
  'The Troll, In Concert': ['keen_choreographer', 'goody_bag', 'balloon_man', 'goody_bag'], // Nobody wide: the bank is three tiles deep.
  'The Mill, Going Round': ['fond_mascot', 'balloon_man', 'fond_mascot', 'goody_bag'],
  'The Armour, Nobody In It': ['load_bearing_letter', 'fond_mascot', 'balloon_man', 'keen_choreographer'],
  'The Big Bean': ['goody_bag', 'balloon_man', 'load_bearing_letter', 'goody_bag'], // Open at both ends: room to throw it back.
  'The Crier, Off Script': ['keen_choreographer', 'goody_bag', 'balloon_man', 'load_bearing_letter'],
  'Backstage of No Strings': ['the_warm_up'], // The other half of the act walks on as the room goes live.
  'The Stage of No Strings': ['the_other_host'],
});

/** Rows of nothing with marks laid on them, each [x, z, marks], to go over a town's own. */
function laid(width, depth, marks) {
  const rows = Array.from({ length: depth }, () => Array(width).fill(' '));
  for (const [x, z, text] of marks) [...text].forEach((mark, i) => { rows[z][x + i] = mark; });
  return rows.map((row) => row.join(''));
}

/** All four are safe. What was built, planted and hung up for Floor 12 is still there, and lanterns with it. */
const TOWNS = Object.freeze([
  {
    name: 'Lesser Haven', role: 'start', style: 'town', town: 'lesser_haven',
    over: laid(38, 22, [[12, 1, '####'], [12, 2, '####'], [12, 3, '####'], [13, 4, 'C'], [26, 21, 'zz'], [22, 10, 'β_'], [35, 11, 'α'], [27, 12, 'γ__'], [8, 12, 'Л'], [17, 13, 'Л'], [30, 13, 'Л']]),
  },
  { name: 'The Lower Town', role: 'safe', style: 'town', town: 'lower_town', over: laid(34, 16, [[2, 7, 'β_'], [7, 7, 'λ'], [18, 7, 'α'], [13, 13, 'γ__'], [30, 12, 'κ_'], [6, 9, 'Л'], [21, 9, 'Л']]) },
  { name: 'Keepside', role: 'safe', style: 'town', town: 'keepside', over: laid(34, 18, [[26, 8, 'U_H'], [26, 9, 'U_'], [5, 9, 'δ_'], [16, 7, 'ζ'], [9, 14, 'ν__'], [13, 16, 'μ'], [18, 9, 'Л']]) },
  { name: 'Makeshift', role: 'safe', style: 'town', town: 'makeshift', over: laid(34, 16, [[4, 9, 'η'], [6, 7, 'θ'], [18, 6, 'μ'], [23, 8, 'ζ'], [25, 6, 'κ_'], [28, 10, 'γ__'], [17, 9, 'Л']]) },
]);

/** The eight, each open ground with posts for eight: four who are there anyway, a star, and whoever settles in with one. */
const PLACES = Object.freeze([
  {
    name: 'The Flock, Synchronized', x: 177, z: 90, style: 'open', act: { id: 'flock', headliner: true },
    loot: { gold: 500, items: { panacea: 1, explosive_rune: 1 }, gear: ['victory_boots'] },
    rows: [
      '..........',
      '..........',
      '..*....*..',
      'Б........Б',
      '..........',
      '...*......',
      '......H...',
      '..........',
      '......*...',
      'Б........Б',
      '...*......',
      '.......*..',
      '...H......',
      '.......*..',
      '...*......',
      'Б........Б',
      '..........',
      '.....X....',
    ],
  },
  {
    name: 'The Mill, Going Round', x: 108, z: 48, style: 'open', act: { id: 'mill', headliner: true },
    loot: { gold: 500, items: { stasis_plate: 1, stim_injector: 1 }, gear: ['years_luck'] },
    rows: [
      '            .......',
      '            ...*...',
      '            .......',
      '            .*..*..',
      '            .......',
      '.............Г____.',
      '..*....*...*._____.',
      '............._____.',
      '....*....*..._____.',
      '.H..........._____.',
      '...................',
      '.....X.............',
    ],
  },
  {
    name: 'The Big Bean', x: 66, z: 78, style: 'open', act: { id: 'bean', headliner: true },
    loot: { gold: 510, items: { healing_potion: 1, pocket_storm: 1 }, gear: ['immortal_goldfish'] },
    rows: [
      '   .........   ',
      '   .........   ',
      '   ..*...*..   ',
      '...............',
      '............*..',
      '..*....*.......',
      '...............',
      '...Д________...',
      '..._________...',
      '...............',
      '.....*......*..',
      '...............',
      '   ....*....   ',
      '   .....X...   ',
      '   .........   ',
    ],
  },
  {
    name: 'The Hedge, Reading Minds', x: 151, z: 134, style: 'open', act: { id: 'hedge', headliner: false },
    loot: { gold: 480, items: { stim_injector: 1, frag_grenade: 1 }, gear: ['cosmic_tiara'] },
    rows: [
      '...............',
      '...............',
      '...*....*...*..',
      '...zzzz...zzz..',
      '......*........',
      '...*...*....*..',
      '.zzz...zzzz....',
      '........*......',
      '.............X.',
      '...............',
    ],
  },
  {
    name: 'The Troll, In Concert', x: 132, z: 54, style: 'open', act: { id: 'troll', headliner: false },
    loot: { gold: 480, items: { panacea: 1, pocket_storm: 1 }, gear: ['second_prize_armor'] },
    rows: [
      '      ........       ',
      '      ........       ',
      '..............       ',
      '........*..*..       ',
      '....*................',
      '....ι.....Ж_.........',
      '..*...*...__.*..*.*..',
      '.....X...            ',
    ],
  },
  {
    name: 'The Armour, Nobody In It', x: 66, z: 121, style: 'open', act: { id: 'armour', headliner: false },
    loot: { gold: 490, items: { phoenix_feather: 1 }, gear: ['runner_up_crown'] },
    rows: [
      '.......         ',
      '.......         ',
      'a..*..a         ',
      '.......         ',
      'a.....a         ',
      '...*.*.         ',
      'a.....a         ',
      '................',
      '..........*.....',
      '......a..a..a.*.',
      '..*....*........',
      '......a..a..a...',
      '..........*.....',
      '..X.............',
    ],
  },
  {
    name: 'The Crier, Off Script', x: 60, z: 47, style: 'open', act: { id: 'crier', headliner: false },
    loot: { gold: 490, items: { travel_meteor: 1, healing_potion: 1 }, gear: ['first_ribbon'] },
    rows: [
      '    .....    ',
      '    .....    ',
      '    ..*..    ',
      '    .....    ',
      '......*......',
      '.............',
      '..*..З_.*.*..',
      '.....__......',
      '....*........',
      '    ..*..    ',
      '    .*...    ',
      '    .....    ',
      '    ..X..    ',
    ],
  },
  {
    name: 'The Band, Mostly Drums', x: 106, z: 106, style: 'open', act: { id: 'band', headliner: false },
    loot: { gold: 480, items: { frag_grenade: 1, panacea: 1 }, gear: ['canned_applause'] },
    rows: [
      '   .........   ',
      '   .........   ',
      '...............',
      '.....*...*.....',
      '..*..И____..*..',
      '....._____.....',
      '....._____.....',
      '....._____.....',
      '..*.._____..*..',
      '.....*...*.....',
      '...............',
      '   .......X.   ',
      '   .........   ',
    ],
  },
]);

const LAST_TWO = Object.freeze([
  {
    name: 'Backstage of No Strings', x: 113, z: 143, role: 'key', style: 'wing', indoors: true, doors: [{ side: 'south', at: 8 }],
    permit: { id: 'backstage', says: 'backstage', needs: 5 },
    loot: { gold: 720, items: { phoenix_feather: 1 } },
    rows: [
      'Й_.Ф_..Ф_..Ф_.Ц',
      '...............',
      '...............',
      'Ц.............Ч',
      '...............',
      '....*.....*....',
      '...............',
      '...............',
      'Ч.............Ц',
      '....X..........',
      '...............',
      'Ш............Ш.',
    ],
  },
  {
    name: 'The Stage of No Strings', x: 130, z: 156, role: 'exit', style: 'stage',
    permit: { id: 'their_stage', says: 'their_stage', needs: 1, behind: 'key' },
    loot: { gold: 1050, items: {} },
    rows: [
      '     .Э__.........     ',
      '     .............     ',
      '     ......E..Ю___     ',
      'П....Щ__......____....Р',
      '.......................',
      '.......................',
      '.......................',
      '.......................',
      '...........*...........',
      '.......................',
      '.......................',
      '.......................',
      'Р.....................П',
      '     .............     ',
      '     .............     ',
      '     .............     ',
    ],
  },
]);

const wall = (id, x, z, width, depth) => ({ id: `estate_wall_${id}`, x, z, width, depth, style: 'estateWall', height: 2.3 });

const BUILDINGS = Object.freeze([
  { id: 'desk', name: 'Human Resources', x: 144, z: 111, width: 4, depth: 3, style: 'office', height: 2.2 },
  { id: 'toll_house', name: 'The Toll House', x: 160, z: 70, width: 8, depth: 3, style: 'office', height: 2.2 },
  { id: 'barn', name: 'The Turnip Barn', x: 172, z: 68, width: 14, depth: 4, style: 'barn', height: 3.6 },
  { id: 'mill', name: 'The Mill', x: 113, z: 49, width: 7, depth: 4, style: 'barn', height: 3.8 },
  { id: 'lodge', name: 'The Gatehouse', x: 92, z: 121, width: 10, depth: 2, style: 'stone', height: 2.4 },
  // Two that were fought over, and are now looked after.
  { id: 'show_castle', name: 'The Show Castle', x: 44, z: 123, width: 17, depth: 12, style: 'keepHouse', height: 3 },
  { id: 'deed_hall', name: 'The Deed Hall', x: 34, z: 14, width: 20, depth: 12, style: 'keepHouse', height: 4 },
  { id: 'ship', name: 'No Strings', x: 129, z: 139, width: 19, depth: 15, style: 'softShip', height: 11 },
  wall('north_west', 40, 120, 22, 1), wall('north_east', 73, 120, 33, 1), wall('west', 40, 121, 1, 23), wall('east', 106, 128, 1, 16),
  { id: 'gate_north', name: 'The Gate', x: 106, z: 118, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
  { id: 'gate_south', x: 106, z: 125, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));

const COUNTRY = Object.freeze([
  // Lamps along the roads: the village's.
  ...all(
    'l', [153, 98], [158, 92], [153, 84], [153, 68], [128, 121], [122, 121], [129, 100], [126, 89], [124, 78],
    [175, 120], [186, 118], [182, 86], [110, 121], [129, 70], [167, 44],
    [103, 101], [77, 74], [72, 61], [63, 39], [66, 113], [72, 138], [86, 138], [108, 133],
  ),
  // Lanterns on sticks, nearer together, where the road goes towards what has landed.
  ...all('Л', [146, 134], [150, 142], [98, 156], [106, 157], [142, 104], [157, 53], [91, 100], [120, 103]),
  // And what it has put out itself, all round the field.
  ...all('П', [126, 156], [154, 158], [132, 171], [160, 150]), ...all('Р', [115, 164], [126, 170], [155, 171], [149, 141]),
  ...all('Ц', [155, 165]), ...all('Ч', [127, 163]), ...all('Ш', [124, 167], [160, 165]),
  // The three machines of Floor 12, out of a job.
  ...all('σ', [153, 49]), ...all('τ', [80, 50]), ...all('υ', [102, 153]),
  ...all('1', [158, 69]), ...all('2', [152, 132]), ...all('3', [64, 43]), ...all('4', [149, 145]), ...all('5', [119, 157]), ...all('6', [128, 165]),
]);

/** The tiles where more signs can stand, for whoever writes them: clear of the furniture, of every door and of the roads. */
export const SIGN_SPOTS = Object.freeze([
  { x: 158, z: 104 }, { x: 146, z: 52 }, { x: 94, z: 47 }, { x: 104, z: 151 }, { x: 118, z: 100 }, { x: 186, z: 112 }, { x: 66, z: 95 }, { x: 160, z: 156 },
]);

const sign = (id, name, lines, more = { post: true }) => ({ kind: 'sign', ...more, id: `f15_sign_${id}`, name, lines });

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  E: { kind: 'stairs' },
  G: sign('coach', 'The Coach Stop', ['NO COACH TONIGHT. The driver has gone to look at the ship. The horses have gone to look at the driver.']),
  1: sign('bridge', 'The North Bridge', ['OPEN. Two shows are in the village tonight. The bridge has room for one of them at a time.']),
  2: sign('field', 'The Far Field', ['TO THE SHIP. It said sorry about the wood. It has offered everybody in the wood a balloon.']),
  3: sign('keep_road', 'The Keep Road', ['THE KEEP is shut for the night. Whoever is in there has seen the lights, and has drawn the curtains.']),
  4: sign('welcome', 'No Strings', [
    'HELLO! You are here! That is the hard part over. There is nothing to sign.',
    'Please take a balloon. Please take two.',
  ]),
  5: {
    ...sign('backstage', 'Backstage of No Strings', ['BACK SOON! We are out meeting the village. We will see you when you have met it too. So far: {count}.']),
    gate: 'backstage', openLines: ['COME IN! None of our doors lock. We did ask what a lock was for. We did not care for the answer.'],
  },
  6: {
    ...sign('stage', 'The Stage of No Strings', ['TONIGHT, everybody! Somebody will be along to warm you up. They are getting ready in the wing.']),
    gate: 'their_stage', openLines: ['TONIGHT is now! Mind the step, and come as you are.'],
  },
});

/** What No Strings has brought, and what each piece of it blocks. All of it is round, and none of it can hurt you. */
export const BOOKED_FURNITURE = Object.freeze({
  Л: { type: 'stickLantern', solid: { radius: 0.18 }, light: { color: 0xffb45a, intensity: 26, distance: 9, y: 1.7 } },
  Б: { type: 'flockPost', solid: { radius: 0.24 }, low: true },
  Г: { type: 'millTurntable', width: 5, depth: 5, solid: { radius: 0.5 } },
  Д: { type: 'greatBean', width: 9, depth: 2, solid: { halfX: 4.2, halfZ: 0.72 } },
  Ж: { type: 'trollSeat', width: 2, depth: 2, solid: { halfX: 0.86, halfZ: 0.8 } },
  З: { type: 'crierSteps', width: 2, depth: 2, solid: { halfX: 0.92, halfZ: 0.92 }, low: true },
  И: { type: 'drumStand', width: 5, depth: 5, solid: { radius: 2.35 }, low: true },
  Й: { type: 'costumeRail', width: 2, depth: 1, solid: { halfX: 0.9, halfZ: 0.3 } },
  Ф: { type: 'dressingTable', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.36 }, light: { color: 0xffc8d8, intensity: 16, distance: 7, y: 1.5 } },
  Ц: { type: 'balloonTank', solid: { radius: 0.36 } },
  Ч: { type: 'confettiCannon', solid: { radius: 0.4 }, low: true },
  Ш: { type: 'softSeat', solid: { radius: 0.42 }, low: true },
  Щ: { type: 'prizeWheel', width: 3, depth: 1, solid: { halfX: 1.25, halfZ: 0.32 } },
  Э: { type: 'applauseDial', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.3 } },
  Ю: { type: 'prizeHeap', width: 4, depth: 2, solid: { halfX: 1.85, halfZ: 0.85 } },
  П: { type: 'pinkLamp', solid: { radius: 0.3 }, light: { color: 0xff6ac0, intensity: 40, distance: 12, y: 1.6 } },
  Р: { type: 'turquoiseLamp', solid: { radius: 0.3 }, light: { color: 0x4ae8dc, intensity: 40, distance: 12, y: 1.6 } },
});

const FURNITURE = Object.freeze({
  ...ESTATE_FURNITURE,
  ...TOWN_FURNITURE,
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
  ...HOLDING_FURNITURE,
  ...BOOKED_FURNITURE,
});

export const VISIT = Object.freeze({
  floor: 15,
  mood: 'landed',
  theme: BOOKED_THEME,
  rooms: [...TOWNS, ...[...PLACES, ...LAST_TWO].map((room) => ({ ...room, monsters: [...WHO_IS_IN[room.name]] }))],
  buildings: BUILDINGS,
  country: COUNTRY,
  objects: OBJECTS,
  furniture: FURNITURE,
  residents: residentsOn(15),
  surveyLines: ['END OF WHAT IS LIT. There is more. It was not told that there would be two of us.'],
  patches: [
    { kind: 'field', x: 133, z: 90, width: 18, depth: 12 }, { kind: 'field', x: 171, z: 108, width: 12, depth: 11 },
    { kind: 'field', x: 67, z: 79, width: 13, depth: 13 },
    { kind: 'green', x: 138.5, z: 152, rings: 30, wide: 2.2 }, // the Far Field, mown round and round the ship
  ],
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildDoubleBooked = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: VISIT, record, seed });
