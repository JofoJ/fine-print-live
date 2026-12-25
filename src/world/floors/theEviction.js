// Floor 9, the third visit to the Demised Premises, and the last. The lease is up. The keep is
// lit, and the show and the Undersigned both say that everybody is to go. The town is Lesser
// Haven still, half packed; the association went under with the hill's south side; and there is
// a third town, Keepside, under the keep.
//
// It is a braid. Three ways go from Lesser Haven to Keepside: over the hill and out by a hole in
// the estate's wall, past the Lookout and through the wood, or over the North Bridge and along
// the far bank. On each, and beside them, the bailiffs are putting a household out. The Keep Road
// is shut until five of the nine have been got free, whichever they are.
//
// What Floors 3 and 6 left, going by the record: who holds the bridge, whether the hedge was cut
// down, how many horses there are, and what became of the fair and of the association. Whoever
// comes to the last fight is neighbours.js's. A run that started here has no record, and finds
// what is there when nobody has been.
//
//   u  a measuring stick     l, v, Z, j, W, Q, z, U  the towns' own: demisedPremises.js
//   H  hay, stacked          y  a hedge that has been cut   the rest: hillEstate.js
//   m  what was in a house   M  a cart with a bed on it

import { residentsOn } from '../../game/content/live/people/index.js';
import { EVICTION_THEME } from '../themes.js';
import { worldFloor } from '../worldFloor.js';
import { PREMISES, TOWN_FURNITURE } from './demisedPremises.js';
import { ESTATE_FURNITURE } from './hillEstate.js';

/** Rows of nothing with marks laid on them, each [x, z, marks], to go over a town's own. */
function laid(width, depth, marks) {
  const rows = Array.from({ length: depth }, () => Array(width).fill(' '));
  for (const [x, z, text] of marks) [...text].forEach((mark, i) => { rows[z][x + i] = mark; });
  return rows.map((row) => row.join(''));
}

/** The hedge stands if a petition was got up for it, and has been cut down if not. Bram's horses are where he is, in Keepside. */
const townsOf = ({ petition, oats }) => [
  {
    name: 'Lesser Haven', role: 'start', style: 'town', town: 'lesser_haven',
    over: laid(38, 22, [
      [12, 1, '####'], [12, 2, '####'], [12, 3, '####'], [13, 4, 'C6$'], [29, 9, 'G....'], petition ? [26, 21, 'zz'] : [28, 21, 'yyyyyy'],
      [12, 19, 'M_'], [24, 19, 'm'], [32, 19, 'm'], [23, 10, 'M_'],
    ]),
  },
  {
    name: 'Keepside', role: 'safe', style: 'town', town: 'keepside',
    over: laid(34, 18, [[25, 5, 'G'], [26, 8, 'U_H'], [26, 9, 'U_'], [7, 14, 'm'], [14, 16, 'M_'], [27, 14, 'm'], [7, 8, 'm'], ...(oats ? [[26, 10, 'U_']] : [])]),
  },
  { name: 'The Lower Town', role: 'safe', style: 'town', town: 'lower_town', over: laid(34, 16, [[6, 12, 'm'], [21, 12, 'm'], [12, 6, 'M_']]) },
];

/** A cot on the hill, and one at the bridge, as on the last visit. */
const CAMPS = Object.freeze([
  {
    name: 'The Gatehouse', x: 91, z: 121, role: 'safe', style: 'town',
    rows: ['.##########.', '.##########.', '.b.T.$.L.P..', '............', '............', '............', 'l..........l', '............', '............'],
  },
  {
    name: 'The Toll House', x: 159, z: 70, role: 'safe', style: 'town',
    rows: ['.########.', '.########.', '.########.', '.b.T.$.LP.', '..........', '..........', '.v_......l', '..........'],
  },
]);

/** Where there is one fewer to fight, as somebody is holding the way they would have come by. */
const heldBack = ({ toll, petition }) => ({
  ...(toll && { 'The Far Tollgate': ['bailiff', 'process_server'] }),
  ...(petition && { 'The Allotments': ['removal_golem', 'distressed_chair'] }),
});

/** Whoever is being put out, by what the place was. Any five of the nine open the Keep Road. */
const HOUSEHOLDS = Object.freeze([
  {
    name: 'The Auction Ground', x: 133, z: 90, style: 'open',
    monsters: ['auction_gavel', 'distressed_chair', 'auction_gavel', 'distressed_chair'],
    loot: { gold: 260, items: { panacea: 1, pocket_storm: 1 } },
    rows: [
      '..................',
      '..................',
      '..................',
      '...*.H......H.*...',
      '..................',
      '..................',
      '........*.........',
      '..................',
      '...*.H......H.....',
      '..............X...',
      '..................',
      '..................',
    ],
  },
  {
    name: 'The Emptied Barn', x: 172, z: 72, style: 'open',
    monsters: ['removal_golem', 'flat_packed', 'flat_packed'],
    loot: { gold: 240, items: { stim_injector: 1, frag_grenade: 1 } },
    rows: [
      '..............',
      '..H........H..',
      '..............',
      '...*......*...',
      '..............',
      '.....H..H.....',
      '..............',
      '..............',
      '.......*......',
      '..............',
      '...X..........',
      '..H........H..',
      '..............',
    ],
  },
  {
    name: 'The Allotments', x: 171, z: 106, style: 'open',
    monsters: ['removal_golem', 'distressed_chair', 'distressed_chair'],
    loot: { gold: 230, items: { panacea: 1 } },
    rows: [
      'x..........x',
      '............',
      '.j.j....j.j.',
      '............',
      '...*....*...',
      '............',
      '.j........j.',
      '............',
      '........X...',
      '.....*......',
      '.j.j....j.j.',
      '............',
      'x..........x',
    ],
  },
  {
    name: 'The Far Tollgate', x: 146, z: 45, style: 'open',
    monsters: ['bailiff', 'process_server', 'bailiff'],
    loot: { gold: 270, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      'x.................x',
      '...................',
      '...................',
      '....*.........*....',
      '...................',
      '......s.....s......',
      '......s.....s......',
      '...................',
      '...................',
      '.........*.........',
      '...X...............',
      '...................',
      'x.................x',
    ],
  },
  {
    name: 'The Far Bank', x: 111, z: 53, style: 'open',
    monsters: ['bailiff', 'dust_sheet', 'process_server'],
    loot: { gold: 240, items: { stasis_plate: 1, stim_injector: 1 } },
    rows: [
      'x...........x',
      '.............',
      '.........X...',
      '...*.........',
      '...*...*.....',
      '.............',
      '.............',
      '.............',
    ],
  },
  {
    name: 'The Lookout', x: 87, z: 96, style: 'open',
    monsters: ['process_server', 'flat_packed', 'bailiff'],
    loot: { gold: 250, items: { panacea: 1, explosive_rune: 1 } },
    rows: [
      'x............x',
      '..............',
      '..............',
      '...*......*...',
      '..............',
      '..............',
      '..............',
      '.....*........',
      '..............',
      '...X..........',
      '..............',
      'x............x',
    ],
  },
  {
    name: 'The Staked Wood', x: 68, z: 79, style: 'open',
    monsters: ['dust_sheet', 'bailiff', 'dust_sheet', 'auction_gavel'],
    loot: { gold: 280, items: { healing_potion: 1, pocket_storm: 1 } },
    rows: [
      'x.............x',
      '...............',
      '...............',
      '...*.......*...',
      '...............',
      '....t.....t....',
      '...............',
      '...............',
      '...*.......*...',
      '........X......',
      '...............',
      'x.............x',
    ],
  },
  {
    name: 'The Topiary, Overgrown', x: 66, z: 122, style: 'open',
    monsters: ['removal_golem', 'process_server', 'dust_sheet', 'flat_packed'],
    loot: { gold: 280, items: { travel_meteor: 1, panacea: 1 } },
    rows: [
      'x..................x',
      '....................',
      '....................',
      '...*............*...',
      '......t......t......',
      '....................',
      '....................',
      '....................',
      '......t......t......',
      '....................',
      '...*............*...',
      '......X.............',
      '....................',
      'x..................x',
    ],
  },
  {
    name: 'The Show Castle', x: 44, z: 122, style: 'castle', indoors: true, doors: [{ side: 'east', at: 6 }],
    monsters: ['dust_sheet', 'distressed_chair', 'distressed_chair', 'removal_golem'],
    loot: { gold: 300, items: { phoenix_feather: 1 } },
    rows: [
      'a...............a',
      '.................',
      '.................',
      '...*.........*...',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '...*.........*...',
      '......X..........',
      '.................',
      'a...............a',
    ],
  },
]);

const THE_KEEP = Object.freeze([
  {
    name: 'The Keep Road', x: 44, z: 36, role: 'key', style: 'open', monsters: ['the_surveyor'],
    permit: { id: 'keep_road', says: 'keep_road', needs: 5 },
    loot: { gold: 420, items: { phoenix_feather: 1 } },
    rows: [
      '..................',
      '..................',
      '..l............l..',
      '..................',
      '..................',
      '..................',
      '.........*........',
      '..................',
      '..................',
      '..................',
      '..lX...........l..',
      '..................',
      '..................',
    ],
  },
  {
    name: 'The Deed Hall', x: 32, z: 9, role: 'exit', style: 'hall', indoors: true, doors: [{ side: 'south', at: 11 }], monsters: ['the_undersigned'],
    rows: [
      'x..........E...........x',
      '........................',
      '........................',
      '........................',
      '........................',
      '...........*............',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      '........................',
      'x......................x',
    ],
  },
]);

const wall = (id, x, z, width, depth) => ({ id: `estate_wall_${id}`, x, z, width, depth, style: 'estateWall', height: 2.3 });

const BUILDINGS = Object.freeze([
  { id: 'desk', name: 'Human Resources', x: 144, z: 111, width: 4, depth: 3, style: 'office', height: 2.2 },
  { id: 'toll_house', name: 'The Toll House', x: 160, z: 70, width: 8, depth: 3, style: 'office', height: 2.2 },
  { id: 'barn', name: 'The Barn', x: 172, z: 68, width: 14, depth: 4, style: 'barn', height: 3.6 },
  { id: 'lodge', name: 'The Gatehouse', x: 92, z: 121, width: 10, depth: 2, style: 'stone', height: 2.4 },
  // What there is left of the estate: its wall has a hole in it, and its gate is open.
  wall('north_west', 40, 120, 22, 1), wall('north_east', 66, 120, 40, 1), wall('west', 40, 121, 1, 23), wall('east', 106, 128, 1, 16),
  { id: 'gate_north', name: 'The Gate', x: 106, z: 118, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
  { id: 'gate_south', x: 106, z: 125, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));

const COUNTRY = Object.freeze([
  ...all(
    'l', [153, 98], [158, 92], [153, 84], [153, 68], [128, 121], [120, 121], [129, 100], [126, 89], [124, 78],
    [175, 120], [186, 118], [186, 98], [182, 88], [168, 83], [150, 134], [110, 121], [129, 70], [134, 58], [141, 56], [146, 43], [167, 44],
    [105, 101], [77, 74], [72, 61], [63, 39], [66, 113],
  ),
  ...all('7', [64, 43]), ...all('0', [131, 103]), ...all('1', [158, 69]), ...all('2', [110, 126]), ...all('3', [169, 105]), ...all('4', [63, 125]), ...all('5', [115, 97]),
]);

const sign = (id, name, lines, more = { post: true }) => ({ kind: 'sign', ...more, id: `f9_sign_${id}`, name, lines });

/** What the signs say that go by the record: as it was left, or as it is when nobody was here. */
const AS_LEFT = Object.freeze({
  toll: {
    true: sign('bridge', 'The North Bridge', [
      'FREE, to whoever is leaving. Whoever has come to make them leave is to ask for Hollis.',
      'He is under it. He would like to hear your side of it. He has all day.',
    ]),
    false: sign('bridge', 'The North Bridge', ['RESERVED FOR BAILIFFS. Residents may use it once, in the one direction, with what they can carry.']),
  },
  association: {
    true: sign('association', 'The Association', [
      'DISSOLVED, owing to its Chairdragon. Its last letter was to itself, about the state of the gate.',
      'The hill is nobody\'s again. The hedges have been told, and are taking it very well.',
    ]),
    false: sign('association', 'The Association', ['MOVED ON. The hill did not hold its value. Please keep the lawns to four inches until somebody asks.']),
  },
  petition: {
    true: sign('hedge', 'The Allotments', [
      'STILL LET, to the hedge, by petition. Forty names, and one that is only a leaf.',
      'Bailiffs are asked to go round. Those who did not go round are asked to stop shouting. It is holding you gently.',
    ]),
    false: sign('hedge', 'The Allotments', ['TO BE CLEARED. The hedge has been seen to. The marrows have been given until noon.']),
  },
  ring: {
    true: sign('midway', 'What Was Here', [
      'FIRST IT WAS A FAIR. It shut, owing to its Ringmaster. Then it was a view. Then it was frontage.',
      'It has been a field the whole time. Nobody asked it.',
    ]),
    false: sign('midway', 'What Was Here', ['A FAIR, and then a nuisance, and then frontage. Next it is to be nothing. It has been a field the whole time.']),
  },
});

const OBJECTS = Object.freeze({
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  G: { kind: 'station', station: 'coach' },
  E: { kind: 'stairs' },
  6: sign('hr', 'HUMAN RESOURCES', ['POSITIONS CLOSING. One career each, while there are careers. The clerk has been told that he is one.'], {}),
  7: {
    ...sign('keep_road', 'The Keep Road', [
      'THE KEEP ROAD. Shut, while there are households to be put out. Got free so far: {count}.',
      'Nobody is to come up it who has not been asked. Nobody has been asked in nine floors.',
    ]),
    gate: 'keep_road',
    openLines: ['THE KEEP ROAD. Open. There were not enough bailiffs left to hold it shut.'],
  },
  0: sign('auction', 'The Auction Ground', [
    'TODAY: ONE TOWN, in forty lots. Chairs, various. Beds, slept in. Doors, with or without the knock.',
    'Please do not wave to anybody you know.',
  ]),
  4: sign('castle', 'The Show Castle', [
    'VACANT POSSESSION. It was only ever for show, so the furniture is real and the castle is not.',
    'Everything inside is to go. Some of it has been told, and has taken up a position by the door.',
  ]),
});

const FURNITURE = Object.freeze({
  ...ESTATE_FURNITURE,
  ...TOWN_FURNITURE,
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
  y: { type: 'cutHedge', solid: { halfX: 0.46, halfZ: 0.2 }, low: true },
  m: { type: 'household', solid: { halfX: 0.44, halfZ: 0.34 }, low: true },
  M: { type: 'movingCart', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.4 }, low: true },
});

/** Who and what is there this time, for what the record says happened the other two. */
export function thirdVisit(record) {
  const left = {
    oats: record.includes('f3:favour:haven_oats:done'),
    petition: record.includes('f6:favour:haven_petition:done'),
    toll: record.includes('f6:favour:haven_toll:done'),
    association: record.includes('f6:beat:chairdragon'),
    ring: record.includes('f3:beat:ringmaster'),
  };
  const fewer = heldBack(left);
  return {
    floor: 9,
    mood: 'morning',
    theme: EVICTION_THEME,
    rooms: [...townsOf(left), ...CAMPS, ...HOUSEHOLDS.map((room) => ({ ...room, monsters: fewer[room.name] ?? room.monsters })), ...THE_KEEP],
    buildings: BUILDINGS,
    country: COUNTRY,
    objects: {
      ...OBJECTS,
      1: AS_LEFT.toll[left.toll],
      2: AS_LEFT.association[left.association],
      3: AS_LEFT.petition[left.petition],
      5: AS_LEFT.ring[left.ring],
    },
    furniture: FURNITURE,
    residents: residentsOn(9),
    surveyLines: ['END OF DEMISED PREMISES. The lease is up. What is on this side of the tape is up as well.'],
    patches: [],
  };
}

/** The whole floor. The seed only says which posts the monsters start at, and the record what the other visits left. */
export const buildTheEviction = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: thirdVisit(record), record, seed });
