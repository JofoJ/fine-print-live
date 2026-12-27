// Floor 6, the second visit to the Demised Premises. The place is Lesser Haven, three years on, and
// the booking is the Gated Community, which has the hill (hillEstate.js) and opinions about the
// rest. The fair is gone, the bridge north is mended, and whoever could not pay the dues is in
// the Lower Town across the river.
//
//   u  a measuring stick     p  the toll booth        Y  rolled canvas (3 by 1)
//   H  hay, stacked          O  the carousel, stopped (7 by 7)   R  the ring (10 by 10)
//   l, v, Z, j, W, Q, z, U  the towns' own: demisedPremises.js   the rest: hillEstate.js
//
// Five things are as Floor 3 left them, going by the record: the tent's ground, the carousel,
// the barn, how many horses Bram still has, and the stones across the river, which are in
// demisedPremises.js. A run that started here has no record, and finds what is there when
// nobody did anything about it.

import { residentsOn } from '../../game/content/live/people/index.js';
import { ESTATE_THEME } from '../themes.js';
import { worldFloor } from '../worldFloor.js';
import { PREMISES, TOWN_FURNITURE } from './demisedPremises.js';
import { ESTATE_FURNITURE, ESTATE_OBJECTS, HILL_BUILDINGS, HILL_COUNTRY, HILL_LAWNS, HILL_ROOMS, rehoused } from './hillEstate.js';

/** Rows of nothing with marks laid on them, each [x, z, marks], to go over a town's own. */
function laid(width, depth, marks) {
  const rows = Array.from({ length: depth }, () => Array(width).fill(' '));
  for (const [x, z, text] of marks) [...text].forEach((mark, i) => { rows[z][x + i] = mark; });
  return rows.map((row) => row.join(''));
}

const TOWN = Object.freeze({
  name: 'Lesser Haven', role: 'start', style: 'town', town: 'lesser_haven',
  // The Career Fair has a cabin now, with the show's shop at the other end of it, as Oswin's is to let.
  // Hedges have come in round the green, each with a stick to be measured by.
  over: laid(38, 22, [
    [12, 1, '####'], [12, 2, '####'], [12, 3, '####'], [13, 4, 'C6$'], [29, 9, 'G....'],
    [3, 11, 'sssssu'], [10, 11, '7'], [16, 11, 'sssu'], [8, 20, 'ssssu'], [20, 20, 'sssu'], [27, 21, 'u'],
  ]),
});

/** Where the association has whoever is short of the toll wait, and where the troll's guests get up. */
const TOLL_HOUSE = Object.freeze({
  name: 'The Toll House', x: 159, z: 70, role: 'safe', style: 'town',
  rows: [
    '.########.',
    '.########.',
    '.########.',
    '.b.T.$.LP.',
    '..........',
    '..........',
    '.v_......l',
    '..........',
  ],
});

/** Bram's horses are down the side of the chapel. He sold one, unless its oats were seen to. */
const lowerTown = ({ oats }) => ({
  name: 'The Lower Town', role: 'safe', style: 'town', town: 'lower_town',
  over: laid(34, 16, [[5, 5, 'N'], [21, 11, 'J'], [7, 0, 'HH'], [7, 1, 'U_'], [7, 2, 'U_'], ...(oats ? [[7, 3, 'U_']] : [])]),
});

/** Ground of Floor 3's that has been let again, and the bank that could not be reached from it. */
const LET_AGAIN = Object.freeze([
  {
    name: 'The Old Midway', x: 106, z: 104, style: 'open',
    monsters: ['neighborhood_watch', 'lawn_gnome', 'garden_hydra', 'lawn_gnome'],
    loot: { gold: 160, items: { healing_potion: 1, pocket_storm: 1 } },
    rows: [
      'x..................x',
      '....................',
      '..sssss......sssss..',
      '..s..............s..',
      '.....*........*.....',
      '....................',
      '........m...........',
      '....................',
      '..*.....*........*..',
      '....................',
      '..s......w_......s..',
      '..sssss......sssss..',
      'x.X................x',
    ],
  },
  {
    name: 'The Allotments', x: 171, z: 106, style: 'open',
    monsters: ['garden_hydra', 'lawn_gnome', 'lawn_unicorn'],
    loot: { gold: 150, items: { panacea: 1, frag_grenade: 1 } },
    rows: [
      'x..........x',
      '............',
      '.j.j....j.j.',
      '............',
      '...*....*...',
      '............',
      '.j.j....j.j.',
      '............',
      '............',
      '.....*......',
      '.j.j....j.j.',
      '............',
      'x.........Xx',
    ],
  },
  {
    // The crate that was in sight of the other bank for a whole floor.
    name: 'The Far Bank', x: 111, z: 53, style: 'open',
    monsters: ['hedge_knight', 'lawn_gnome'],
    loot: { gold: 170, items: { travel_meteor: 1, stim_injector: 1 } },
    rows: [
      'x...........x',
      '.............',
      '...*.........',
      '.............',
      '.............',
      '........*.X..',
      '.............',
      '.............',
    ],
  },
]);

const BUILDINGS = Object.freeze([
  { id: 'desk', name: 'Human Resources', x: 144, z: 111, width: 4, depth: 3, style: 'office', height: 2.2 },
  { id: 'toll_house', name: 'The Toll House', x: 160, z: 70, width: 8, depth: 3, style: 'office', height: 2.2 },
  { id: 'barn', name: 'The Barn', x: 172, z: 68, width: 14, depth: 4, style: 'barn', height: 3.6 },
  ...HILL_BUILDINGS,
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));

/** Along the roads, where the fair's lamps have been let stand; and the signs, of which there are more. */
const COUNTRY = Object.freeze([
  ...all(
    'l', [153, 98], [158, 92], [153, 84], [153, 68], [128, 121], [120, 121], [129, 100], [126, 89], [124, 78], [112, 82],
    [175, 120], [186, 118], [186, 98], [182, 88], [168, 83], [145, 109], [138, 109], [104, 101], [150, 134], [110, 121],
    [129, 70], [134, 58], [141, 56], [146, 43], [167, 44],
  ),
  ...all('p', [151, 69]), ...all('0', [158, 69]), ...all('F', [124, 70]), ...all('8', [115, 97]), ...all('9', [140, 108]), ...all('A', [182, 91]),
  ...HILL_COUNTRY,
]);

const sign = (id, name, lines, more = { post: true }) => ({ kind: 'sign', ...more, id: `f6_sign_${id}`, name, lines });

const OBJECTS = Object.freeze({
  ...ESTATE_OBJECTS,
  b: { kind: 'station', station: 'cot' },
  T: { kind: 'station', station: 'bank' },
  $: { kind: 'station', station: 'shop' },
  L: { kind: 'station', station: 'locker' },
  P: { kind: 'station', station: 'mail' },
  C: { kind: 'station', station: 'careers' },
  G: { kind: 'station', station: 'coach' },
  E: { kind: 'stairs' },
  6: sign('hr', 'HUMAN RESOURCES', [
    'The clerk has been promoted to a cabin. The hole for the face has been glazed.',
    'One career each. If you have one already, it has been noted, and so has your tone.',
  ], {}),
  7: sign('green', 'Notice to All Hedges', [
    'HEDGES WILL BE FOUR FEET. Residents whose hedges are not four feet will be written to.',
    'Residents who have been written to should not nail it to the door. That is our nail.',
  ]),
  0: sign('toll', 'The North Bridge', [
    'MENDED BY THE ASSOCIATION, FOR YOUR CONVENIENCE. There is a toll, for ours.',
    'The amount is set by the troll, once he has had a look at your purse.',
  ]),
  N: sign('chapel', 'The Chapel', ['SERVICES AS USUAL. Please do not sit on the horses. You may pat one. Not that one.'], {}),
  J: sign('lower_town', 'The Lower Town', [
    'ALL WELCOME. No dues, no board, no view. We can see their wall from here, and that is plenty.',
    'The coach to Lesser Haven goes when the bridge is free. Until then, the stones, and mind the wet one.',
  ]),
});

/** What the signs say that go by the record: as it was left, or as it is when nobody was here. */
const AS_LEFT = Object.freeze({
  ring: {
    true: sign('tent', 'The Last Performance', [
      'THE FAIR WILL NOT REOPEN, owing to its Ringmaster. The ring is his. Nobody has come for it.',
      'The association has asked that it be round in fewer places.',
    ]),
    false: sign('tent', 'The Fair Has Moved', ['THE FAIR HAS GONE ON. It left at midnight, it says here. The grass is expected to recover.']),
  },
  carousel: {
    true: sign('carousel', 'Carousel', [
      'OUT OF ORDER. The horses left after what happened to them. The rest was too heavy to take.',
      'The association has written to it about the music. There is no music. It has written about that.',
    ]),
    false: sign('carousel', 'Site of a Carousel', ['Something went round here for a long time. It went with the fair. The ground is still a little dizzy.']),
  },
  barn: {
    true: sign('barn', 'The Barn', ['VACANT. The livestock would not go back in, after last time. Ask at the chapel, in the Lower Town.']),
    false: sign('barn', 'The Barn', ['TO LET. The last tenants were wooden, and left with the fair. Suit a hobby, or a horse of your own.']),
  },
  stones: {
    true: sign('stones', 'The Crossing', ['PLANKS, courtesy of the Ride Operator, who had no more use for his rides. You must be at least this dry.']),
    false: sign('stones', 'The Stepping Stones', ['No toll by this way. The association is aware of the stones, and has written to the river.']),
  },
});

const FURNITURE = Object.freeze({
  ...ESTATE_FURNITURE,
  ...TOWN_FURNITURE,
  u: { type: 'measuringStick', solid: { radius: 0.12 }, low: true },
  p: { type: 'tollBooth', solid: { halfX: 0.48, halfZ: 0.48 }, light: { color: 0xffb860, intensity: 16, distance: 7, y: 2 } },
  Y: { type: 'rolledCanvas', width: 3, depth: 1, solid: { halfX: 1.4, halfZ: 0.4 }, low: true },
  H: { type: 'hayStack', solid: { halfX: 0.49, halfZ: 0.46 } },
  O: { type: 'carousel', width: 7, depth: 7, solid: { radius: 3.3 } },
  R: { type: 'circusRing', width: 10, depth: 10 },
});

/** Who and what is there this time, for what the record says happened the last. */
export function secondVisit(record) {
  const left = {
    ring: record.includes('f3:beat:ringmaster'),
    carousel: record.includes('f3:cleared:the_carousel'),
    barn: record.includes('f3:cleared:the_livestock_barn'),
    oats: record.includes('f3:favour:haven_oats:done'),
    stones: record.includes('f3:beat:ride_operator'),
  };
  return {
    floor: 6,
    mood: 'evening',
    theme: ESTATE_THEME,
    rooms: [TOWN, ...HILL_ROOMS, rehoused('The Drawbridge', { x: 146, z: 45 }), ...LET_AGAIN, lowerTown(left), TOLL_HOUSE],
    buildings: BUILDINGS,
    country: [
      ...COUNTRY,
      ...(left.ring ? [...all('R', [137, 94]), ...all('Y', [133, 104], [147, 101])] : []),
      ...(left.carousel ? all('O', [107, 89]) : []),
    ],
    objects: {
      ...OBJECTS,
      9: AS_LEFT.ring[left.ring],
      8: AS_LEFT.carousel[left.carousel],
      A: AS_LEFT.barn[left.barn],
      F: AS_LEFT.stones[left.stones],
    },
    furniture: FURNITURE,
    residents: residentsOn(6),
    surveyLines: ['END OF DEMISED PREMISES. The association has asked for more. The show is considering its position.'],
    // What the fair wore out, and what the association has had turfed.
    patches: [
      ...HILL_LAWNS,
      { kind: 'green', x: 105, z: 103, width: 22, depth: 15 }, { kind: 'dirt', x: 110.5, z: 92.5, rx: 5.5, rz: 5.5 },
      { kind: 'sawdust', x: 142, z: 99, rx: 8, rz: 7.5 }, { kind: 'dirt', x: 171, z: 71, width: 16, depth: 6 },
      { kind: 'dirt', x: 145, z: 44, width: 21, depth: 15 }, { kind: 'dirt', x: 143, z: 30, width: 34, depth: 8 },
    ],
  };
}

/** The whole floor. The seed only says which posts the monsters start at, and the record what Floor 3 left. */
export const buildLesserHavenAgain = ({ seed, record = [] }) => worldFloor({ world: PREMISES, visit: secondVisit(record), record, seed });
