// Floor 12, the fourth visit to the Demised Premises. The lease ran out on Floor 9 and nobody
// left. The show went, and did not take its machines, and the towns have put them to work. The
// Receiver has been appointed to take possession of all of it, politely.
//
// Three towns can be lost, each with a green beside it that has to be won: the Lower Town over the
// bridge, Keepside under the keep, and Makeshift, which is new and stands in the hollow where the
// south of the hill was. A green `holds` its town, and a room in the country `helps` one: the rule is
// game/holding.js's, and who is in each of them is content/live/holding.js's. The Toll House, where
// the key is, is shut until five of the nine have been won, two of them greens: a notice names two, so nobody
// goes by without having had one. The Deed Hall is
// the last.
//
//   H  hay, stacked   a Greek letter  what the show left: HOLDING_FURNITURE   the rest: demisedPremises.js and hillEstate.js

import { HELD_TOWNS, HOLDING_MONSTERS } from '../../game/content/live/holding.js';
import { HOLDING_SIGNS } from '../../game/content/live/people/holdingOver.js';
import { residentsOn } from '../../game/content/live/people/index.js';
import { HOLDING_THEME } from '../themes.js';
import { worldFloor } from '../worldFloor.js';
import { PREMISES, TOWN_FURNITURE } from './demisedPremises.js';
import { ESTATE_FURNITURE } from './hillEstate.js';

/** Rows of nothing with marks laid on them, each [x, z, marks], to go over a town's own. */
function laid(width, depth, marks) {
  const rows = Array.from({ length: depth }, () => Array(width).fill(' '));
  for (const [x, z, text] of marks) [...text].forEach((mark, i) => { rows[z][x + i] = mark; });
  return rows.map((row) => row.join(''));
}

/** Each of the four has a hook of the Big Crane's, K. */
const TOWNS = Object.freeze([
  {
    name: 'Lesser Haven', role: 'start', style: 'town', town: 'lesser_haven',
    over: laid(38, 22, [[12, 1, '####'], [12, 2, '####'], [12, 3, '####'], [9, 1, 'A'], [13, 4, 'C6'], [31, 9, 'K'], [26, 21, 'zz'], [2, 8, 'ξ'], [22, 10, 'β_'], [35, 11, 'α'], [27, 12, 'γ__']]),
  },
  { name: 'The Lower Town', role: 'safe', style: 'town', town: 'lower_town', over: laid(34, 16, [[30, 4, 'K'], [2, 7, 'β_'], [7, 7, 'λ'], [18, 7, 'α'], [13, 13, 'γ__'], [30, 12, 'κ_'], [29, 14, 'ι']]) },
  { name: 'Keepside', role: 'safe', style: 'town', town: 'keepside', over: laid(34, 18, [[31, 5, 'K'], [26, 8, 'U_H'], [26, 9, 'U_'], [5, 9, 'δ_'], [16, 7, 'ζ'], [20, 7, 'θ'], [9, 14, 'ν__'], [13, 16, 'μ']]) },
  { name: 'Makeshift', role: 'safe', style: 'town', town: 'makeshift', over: laid(34, 16, [[28, 4, 'K'], [4, 9, 'η'], [6, 7, 'θ'], [18, 6, 'μ'], [23, 8, 'ζ'], [25, 6, 'κ_'], [28, 10, 'γ__']]) },
]);

/** A green has a machine standing on it, and posts for six. */
const GREENS = Object.freeze([
  {
    name: 'The Lower Green', x: 146, z: 45, style: 'open', holds: 'lower_town',
    loot: { gold: 420, items: { panacea: 1, pocket_storm: 1 } },
    rows: [
      'x.................x',
      '...................',
      '...*.....*.....*...',
      '...................',
      '................δ_.',
      '........σ__........',
      '........___........',
      '...................',
      '.κ_................',
      '...................',
      '...*.....*.....*...',
      '.......X...........',
      'x.................x',
    ],
  },
  {
    name: 'Keepside Green', x: 78, z: 47, style: 'open', holds: 'keepside',
    loot: { gold: 420, items: { stim_injector: 1, healing_potion: 1 } },
    rows: [
      'x..............x',
      '................',
      '...*...*....*...',
      '................',
      '................',
      '.......τ_.......',
      '.λ.....__.....μ.',
      '................',
      '................',
      '...*...*....*...',
      '.....X..........',
      'x..............x',
    ],
  },
  {
    name: 'Makeshift Green', x: 97, z: 150, style: 'open', holds: 'makeshift',
    loot: { gold: 420, items: { travel_meteor: 1, explosive_rune: 1 } },
    rows: [
      'x............x',
      '..............',
      '..*...*....*..',
      '..............',
      '.....υ__......',
      '.θ...___....η.',
      '.....___......',
      '..............',
      '..............',
      '..*...*....*.J',
      '....X.........',
      '.............x',
    ],
  },
]);

/** Two to a town. Whoever is helped here has a hand to lend it. */
const COUNTRY_ROOMS = Object.freeze([
  {
    name: 'The Turnip Barn', x: 172, z: 72, style: 'open', helps: 'lower_town',
    loot: { gold: 390, items: { stim_injector: 1, frag_grenade: 1 }, gear: ['charged_turnip'] },
    rows: [
      '..............',
      '..H........H..',
      '..............',
      '...*......*...',
      '..............',
      '.....H..H.....',
      '..............',
      '..............',
      '...*......*...',
      '............β_',
      '.......X......',
      '..H........H..',
      '..............',
    ],
  },
  {
    name: 'The Revolving Mill', x: 111, z: 53, style: 'open', helps: 'lower_town',
    loot: { gold: 390, items: { stasis_plate: 1, stim_injector: 1 }, gear: ['force_field_smock'] },
    rows: [
      'x...........x',
      '.............',
      '..*......*...',
      '.....ε__.....',
      '.....___.....',
      '..*..___.*...',
      '.............',
      '...X.........',
    ],
  },
  {
    name: 'The Lost Flock', x: 87, z: 96, style: 'open', helps: 'keepside',
    loot: { gold: 400, items: { panacea: 1, explosive_rune: 1 }, gear: ['following_lantern'] },
    rows: [
      'x............x',
      '..............',
      '..............',
      '...*......*...',
      '..............',
      '......H.......',
      '..............',
      '...*......*...',
      '............ι.',
      '...X..........',
      '..............',
      'x............x',
    ],
  },
  {
    name: 'The Lit Beans', x: 68, z: 79, style: 'open', helps: 'keepside',
    loot: { gold: 410, items: { healing_potion: 1, pocket_storm: 1 }, gear: ['raining_hat'] },
    rows: [
      'x.............x',
      '...............',
      '...............',
      '...*.......*...',
      '.ζ...........ζ.',
      '....δ_...δ_....',
      '...............',
      '...............',
      '...*.......*...',
      '........X......',
      '...............',
      'x.............x',
    ],
  },
  {
    name: 'The Show Castle, Let', x: 44, z: 122, style: 'castle', indoors: true, doors: [{ side: 'east', at: 6 }], helps: 'makeshift',
    loot: { gold: 440, items: { phoenix_feather: 1 }, gear: ['both_hands'] },
    rows: [
      'a...............a',
      '.ρ.............ρ.',
      '.................',
      '...*.........*...',
      '.................',
      '.................',
      '.................',
      '........*........',
      '.................',
      '.................',
      '...*.........*...',
      '......X..........',
      '.ξ...........ν__.',
      'a...............a',
    ],
  },
  {
    name: 'The Rigging Yard', x: 42, z: 150, style: 'open', helps: 'makeshift',
    loot: { gold: 410, items: { frag_grenade: 1, panacea: 1 }, gear: ['wall_backed_boots'] },
    rows: [
      'x...............x',
      '.................',
      '.................',
      '...*.........*...',
      '.................',
      '.....η...........',
      '...........η.....',
      '.................',
      '...*.........*...',
      '.................',
      '.......X.........',
      '.θ............μ..',
      'x...............x',
    ],
  },
]);

const LAST_TWO = Object.freeze([
  {
    name: 'The Toll House', x: 157, z: 73, role: 'key', style: 'open',
    permit: { id: 'toll_house', says: 'toll_house', needs: 5, among: { with: 'holds', needs: 2, one: 'green', many: 'greens' } },
    loot: { gold: 620, items: { phoenix_feather: 1 } },
    rows: [
      '..............',
      '..............',
      '..l........l..',
      '..............',
      '..............',
      '.......*......',
      '..............',
      '..............',
      '..............',
      '..............',
      '..l..X.....l..',
      '..............',
      '..............',
    ],
  },
  {
    name: 'The Deed Hall', x: 32, z: 9, role: 'exit', style: 'hall', indoors: true, doors: [{ side: 'south', at: 11 }],
    loot: { gold: 900, items: {} },
    rows: [
      'x..........E...........x',
      '........................',
      '.........ο____..........',
      '........._____..........',
      '........................',
      '...ρ................ρ...',
      '...........*............',
      '........................',
      '....π..............π....',
      '........................',
      '........................',
      '........................',
      '....π..............π....',
      '........................',
      '...ρ................ρ...',
      '........................',
      'x......................x',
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
  wall('north_west', 40, 120, 22, 1), wall('north_east', 66, 120, 40, 1), wall('west', 40, 121, 1, 23), wall('east', 106, 128, 1, 16),
  { id: 'gate_north', name: 'The Gate', x: 106, z: 118, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
  { id: 'gate_south', x: 106, z: 125, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));

const COUNTRY = Object.freeze([
  ...all(
    'l', [153, 98], [158, 92], [153, 84], [153, 68], [128, 121], [120, 121], [129, 100], [126, 89], [124, 78],
    [175, 120], [186, 118], [186, 98], [182, 88], [150, 134], [110, 121], [129, 70], [134, 58], [141, 56], [167, 44],
    [105, 101], [77, 74], [72, 61], [63, 39], [66, 113], [72, 138], [86, 138], [108, 133],
  ),
  ...all('1', [158, 69]), ...all('2', [110, 127]), ...all('3', [64, 43]), ...all('7', [154, 88]),
  // Its people's own signs, by HOLDING_SIGNS; the first is in Lesser Haven and the last in Makeshift Green.
  ...all('B', [155, 104]), ...all('D', [145, 51]), ...all('F', [95, 49]), ...all('G', [91, 149]), ...all('I', [96, 154]),
]);

const sign = (id, name, lines, more = { post: true }) => ({ kind: 'sign', ...more, id: `f12_sign_${id}`, name, lines });

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  K: { kind: 'station', station: 'crane' },
  E: { kind: 'stairs' },
  1: sign('bridge', 'The North Bridge', ['OPEN, both ways. The toll is whatever you think is fair. Most people have thought about it and left a turnip.']),
  2: sign('washing', 'The Washing Way', [
    'THIS WAY TO MAKESHIFT, by the washing. Mind your head. It goes over at four, on the crane.',
    'If you are a Receiver, it is the other way. It is a long way, the other way.',
  ]),
  3: sign('keep_road', 'The Keep Road', ['THE KEEP, to let. Viewings by arrangement with the Receiver, who is in there now, arranging.']),
  ...Object.fromEntries(HOLDING_SIGNS.map(({ id, name, lines }, i) => ['ABDFGIJ'[i], { kind: 'sign', post: true, id, name, lines }])),
  6: sign('hr', 'HUMAN RESOURCES', ['STILL OPEN. The Show left the desk, the pen and the forms. We have read the pen.'], {}),
  7: {
    ...sign('toll_house', 'The Toll House', [
      'TAKEN INTO POSSESSION, for the time being. Callers will be seen when enough of them have called. So far: {count}.',
    ]),
    gate: 'toll_house',
    openLines: ['TAKEN INTO POSSESSION. The Second-in-Possession will see you now. It has put the kettle on.'],
  },
});

/** What the show left behind, and what each piece of it blocks. The last three are the machines, one to a green. */
export const HOLDING_FURNITURE = Object.freeze({
  α: { type: 'tillRobot', solid: { halfX: 0.36, halfZ: 0.34 }, low: true },
  β: { type: 'turnipStall', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.4 } },
  γ: { type: 'washingLine', width: 3, depth: 1, solid: { halfX: 1.36, halfZ: 0.18 }, low: true },
  δ: { type: 'beanRow', width: 2, depth: 1, solid: { halfX: 0.94, halfZ: 0.36 }, low: true },
  ε: { type: 'millRevolve', width: 3, depth: 3, solid: { radius: 1.32 } },
  ζ: { type: 'setLamp', solid: { radius: 0.24 }, light: { color: 0xffd08a, intensity: 32, distance: 10, y: 2.1 } },
  η: { type: 'cableDrum', solid: { radius: 0.42 }, low: true },
  θ: { type: 'cameraTrolley', solid: { halfX: 0.32, halfZ: 0.44 }, low: true },
  ι: { type: 'speakerHives', solid: { halfX: 0.42, halfZ: 0.34 }, low: true },
  κ: { type: 'henMonitors', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.34 }, low: true },
  λ: { type: 'autocueBoard', solid: { halfX: 0.44, halfZ: 0.18 } },
  μ: { type: 'flightCases', solid: { halfX: 0.45, halfZ: 0.38 }, low: true },
  ν: { type: 'greenScreen', width: 3, depth: 1, solid: { halfX: 1.42, halfZ: 0.3 } },
  ξ: { type: 'applauseSign', solid: { radius: 0.24 } },
  ο: { type: 'receiverTable', width: 5, depth: 2, solid: { halfX: 2.36, halfZ: 0.78 }, low: true },
  π: { type: 'ribbonPost', solid: { radius: 0.2 }, low: true },
  ρ: { type: 'receivedGoods', solid: { halfX: 0.42, halfZ: 0.32 }, low: true },
  σ: { type: 'weatherMachine', width: 3, depth: 2, solid: { halfX: 1.36, halfZ: 0.78 } },
  τ: { type: 'followSpot', width: 2, depth: 2, solid: { radius: 0.96 } },
  υ: { type: 'bigCrane', width: 3, depth: 3, solid: { halfX: 1.2, halfZ: 1.2 } },
});

const FURNITURE = Object.freeze({
  ...ESTATE_FURNITURE,
  ...TOWN_FURNITURE,
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
  ...HOLDING_FURNITURE,
});

/** A room as `worldFloor` takes it, with who is in it. */
const peopled = (room) => ({ ...room, monsters: [...HOLDING_MONSTERS.rooms[room.name]] });

export const VISIT = Object.freeze({
  floor: 12,
  mood: 'afternoon',
  theme: HOLDING_THEME,
  rooms: [
    ...TOWNS,
    ...GREENS.map((room) => ({ ...peopled(room), holds: { town: room.holds, machine: HELD_TOWNS[room.holds].machine } })),
    ...[...COUNTRY_ROOMS, ...LAST_TWO].map(peopled),
  ],
  buildings: BUILDINGS,
  country: COUNTRY,
  objects: OBJECTS,
  furniture: FURNITURE,
  residents: residentsOn(12),
  surveyLines: ['END OF WHAT ANYBODY HAS HAMMERED A STAKE INTO. We ran out of stakes. The bunting was free.'],
  patches: [
    { kind: 'field', x: 133, z: 90, width: 18, depth: 12 }, { kind: 'field', x: 171, z: 106, width: 12, depth: 13 },
    { kind: 'field', x: 68, z: 79, width: 15, depth: 12 },
  ],
});

/** The whole floor. The seed only says which posts the monsters start at. */
export const buildHoldingOver = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: VISIT, record, seed });
