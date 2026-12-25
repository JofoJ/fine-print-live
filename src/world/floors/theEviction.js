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
//   u  a measuring stick     l, v, Z, j, W, Q, z, U  the towns' own: demisedPremises.js
//   H  hay, stacked          the rest: hillEstate.js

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

const TOWNS = Object.freeze([
  {
    name: 'Lesser Haven', role: 'start', style: 'town', town: 'lesser_haven',
    over: laid(38, 22, [[12, 1, '####'], [12, 2, '####'], [12, 3, '####'], [13, 4, 'C6$'], [29, 9, 'G....']]),
  },
  { name: 'Keepside', role: 'safe', style: 'town', town: 'keepside', over: laid(34, 18, [[25, 5, 'G']]) },
  { name: 'The Lower Town', role: 'safe', style: 'town', town: 'lower_town' },
]);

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

/** Whoever is being put out, by what the place was. Any five of the nine open the Keep Road. */
const HOUSEHOLDS = Object.freeze([
  {
    name: 'The Auction Ground', x: 133, z: 90, style: 'open',
    monsters: ['neighborhood_watch', 'lawn_gnome', 'hedge_knight', 'lawn_gnome'],
    loot: { gold: 260, items: { panacea: 1, pocket_storm: 1 } },
    rows: [
      '..................',
      '...*..........*...',
      '..................',
      '.....H......H.....',
      '..................',
      '..................',
      '........*.........',
      '..................',
      '.....H......H.....',
      '..................',
      '...*............X.',
      '..................',
    ],
  },
  {
    name: 'The Emptied Barn', x: 172, z: 72, style: 'open',
    monsters: ['hedge_knight', 'crypt_tenant', 'crypt_tenant'],
    loot: { gold: 240, items: { stim_injector: 1, frag_grenade: 1 } },
    rows: [
      'H............H',
      '..............',
      '...*......*...',
      '..............',
      '..............',
      '.....H..H.....',
      '..............',
      '..............',
      '.......*......',
      '..............',
      '.X............',
      '..............',
      'H............H',
    ],
  },
  {
    name: 'The Allotments', x: 171, z: 106, style: 'open',
    monsters: ['garden_hydra', 'lawn_gnome', 'lawn_gnome'],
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
      '............',
      '.....*......',
      '.j.j....j.j.',
      '............',
      'x.........Xx',
    ],
  },
  {
    name: 'The Far Tollgate', x: 146, z: 45, style: 'open',
    monsters: ['hedge_knight', 'neighborhood_watch', 'hedge_knight'],
    loot: { gold: 270, items: { travel_meteor: 1, healing_potion: 1 } },
    rows: [
      'x.................x',
      '...................',
      '....*.........*....',
      '...................',
      '...................',
      '......s.....s......',
      '......s.....s......',
      '...................',
      '...................',
      '.........*.........',
      '...................',
      '.X.................',
      'x.................x',
    ],
  },
  {
    name: 'The Far Bank', x: 111, z: 53, style: 'open',
    monsters: ['hedge_knight', 'lawn_gnome', 'lawn_gnome'],
    loot: { gold: 240, items: { stasis_plate: 1, stim_injector: 1 } },
    rows: [
      'x...........x',
      '.............',
      '...*.........',
      '.............',
      '.......*.....',
      '.............',
      '..*.......X..',
      '.............',
    ],
  },
  {
    name: 'The Lookout', x: 87, z: 96, style: 'open',
    monsters: ['neighborhood_watch', 'lawn_gnome', 'lawn_unicorn'],
    loot: { gold: 250, items: { panacea: 1, explosive_rune: 1 } },
    rows: [
      'x............x',
      '..............',
      '...*......*...',
      '..............',
      '..............',
      '..............',
      '..............',
      '.....*........',
      '..............',
      '..............',
      '.X............',
      'x............x',
    ],
  },
  {
    name: 'The Staked Wood', x: 68, z: 79, style: 'open',
    monsters: ['hedge_knight', 'crypt_tenant', 'neighborhood_watch', 'crypt_tenant'],
    loot: { gold: 280, items: { healing_potion: 1, pocket_storm: 1 } },
    rows: [
      'x.............x',
      '...............',
      '...*.......*...',
      '...............',
      '...............',
      '....t.....t....',
      '...............',
      '...............',
      '...*.......*...',
      '...............',
      '.............X.',
      'x.............x',
    ],
  },
  {
    name: 'The Topiary, Overgrown', x: 66, z: 122, style: 'open',
    monsters: ['garden_hydra', 'lawn_unicorn', 'hedge_knight', 'garden_hydra'],
    loot: { gold: 280, items: { travel_meteor: 1, panacea: 1 } },
    rows: [
      'x..................x',
      '....................',
      '...*............*...',
      '....................',
      '......t......t......',
      '....................',
      '....................',
      '....................',
      '......t......t......',
      '....................',
      '...*............*...',
      '....................',
      '.X..................',
      'x..................x',
    ],
  },
  {
    name: 'The Show Castle', x: 44, z: 122, style: 'castle', indoors: true, doors: [{ side: 'east', at: 6 }],
    monsters: ['crypt_tenant', 'hedge_knight', 'crypt_tenant', 'retired_wizard'],
    loot: { gold: 300, items: { phoenix_feather: 1 } },
    rows: [
      'a...............a',
      '.................',
      '...*.........*...',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '.................',
      '...*.........*...',
      '.................',
      '.X...............',
      'a...............a',
    ],
  },
]);

const THE_KEEP = Object.freeze([
  {
    name: 'The Keep Road', x: 44, z: 36, role: 'key', style: 'open', monsters: ['toll_troll'],
    permit: { id: 'keep_road', says: 'keep_road', needs: 5 },
    loot: { gold: 420, items: { phoenix_feather: 1 } },
    rows: [
      'l................l',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
      '.........*........',
      '..................',
      '..................',
      '..................',
      '..................',
      'X.................',
      'l................l',
    ],
  },
  {
    name: 'The Keep', x: 32, z: 9, role: 'exit', style: 'hall', indoors: true, doors: [{ side: 'south', at: 11 }], monsters: ['chairdragon'],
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
  ...all('7', [64, 43]),
]);

const sign = (id, name, lines, more = { post: true }) => ({ kind: 'sign', ...more, id: `f9_sign_${id}`, name, lines });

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
});

const FURNITURE = Object.freeze({
  ...ESTATE_FURNITURE,
  ...TOWN_FURNITURE,
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
});

const VISIT = Object.freeze({
  floor: 9,
  mood: 'evening',
  theme: EVICTION_THEME,
  rooms: [...TOWNS, ...CAMPS, ...HOUSEHOLDS, ...THE_KEEP],
  buildings: BUILDINGS,
  country: COUNTRY,
  objects: OBJECTS,
  furniture: FURNITURE,
  residents: residentsOn(9),
  surveyLines: ['END OF DEMISED PREMISES. The lease is up. What is on this side of the tape is up as well.'],
  patches: [],
});

/** The whole floor. The seed only says which posts the monsters start at, and the record what the other visits left. */
export const buildTheEviction = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: VISIT, record, seed });
