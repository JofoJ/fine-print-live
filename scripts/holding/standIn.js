// A stand-in for Floor 12, to look at its pictures with: the map of Floor 9 with the theme of Holding Over,
// three greens, a machine on each, every piece of the furniture somewhere, and a few houses of Makeshift.
// scripts/show-holding.mjs puts it where Floor 9 is. No page that anybody plays has it.

import { HOLDING_THEME } from '../../src/world/themes.js';
import { worldFloor } from '../../src/world/worldFloor.js';
import { HOLDING_FURNITURE } from '../../src/world/floors/holdingOver.js';
import { PREMISES } from '../../src/world/floors/demisedPremises.js';
import { thirdVisit } from '../../src/world/floors/theEviction.js?as-it-is';

export { HOLDING_FURNITURE };

const GREENS = Object.freeze({
  'The Far Tollgate': {
    name: 'The Lower Green', monsters: ['bailiff', 'process_server', 'bailiff'],
    rows: ['x.................x', '..σ__..........δ_..', '..___..............', '....*.........*....', '...δ_..............', '...................', '...................', '..............γ__..', '...................', '.........*.........', '...X...............', '..κ_...........ι...', 'x.................x'],
  },
  'The Staked Wood': {
    name: 'Keepside Green', monsters: ['dust_sheet', 'bailiff', 'dust_sheet', 'auction_gavel'],
    rows: ['x.............x', '...............', '...τ_..........', '...__......*...', '...*...........', '...............', '...............', '...............', '...*.......*...', '........X...ν__', '..μ............', 'x.............x'],
  },
  'The Topiary, Overgrown': {
    name: 'Makeshift Green', monsters: ['removal_golem', 'process_server', 'dust_sheet', 'flat_packed'],
    rows: ['x..................x', '..υ__...............', '..___...............', '..___...*.......*...', '....................', '....................', '....................', '....................', '.............ξ......', '....................', '...*............*...', '......X.........μ...', '..θ..............η..', 'x..................x'],
  },
});

/** A mark that means nothing yet, on each open tile that is given, over a town's own. */
const over = (rows, marks) => {
  const sheet = rows.map((row) => [...row]);
  for (const [x, z, text] of marks) [...text].forEach((mark, i) => { sheet[z][x + i] = mark; });
  return sheet.map((row) => row.join(''));
};
const TOWNS = Object.freeze({
  'The Lower Town': [[4, 9, '    '], [2, 7, 'β_'], [7, 7, 'λ'], [18, 7, 'α'], [27, 6, 'ε__'], [27, 7, '___'], [27, 8, '___'], [13, 13, 'γ__'], [20, 13, 'ζ'], [30, 12, 'κ_'], [29, 14, 'ι']],
  Keepside: [[5, 9, 'δ_'], [8, 9, 'δ_'], [16, 7, 'ζ'], [18, 7, 'θ'], [8, 14, 'ν__'], [14, 15, 'η'], [17, 14, 'μ']],
});

const HALL = ['x..........E...........x', '........................', '........................', '.........ο____..........', '.........._____.........'.slice(0, 24), '........................', '...ρ................ρ...', '........................', '.....π............π.....', '...........*............', '.....π............π.....', '........................', '...ρ................ρ...', '........................', '........................', '........................', 'x......................x'];
HALL[4] = '........._____..........';

const HOUSES = [
  ['flats', 88, 131, 7, 5, 2.3], ['cases', 97, 131, 6, 5, 3.4], ['rig', 88, 139, 6, 4, 2.6], ['gantry', 97, 139, 5, 4, 3.4], ['flats', 105, 138, 6, 5, 2.3], ['cases', 105, 130, 5, 4, 3.2],
];

export function buildTheEviction({ seed, record = [] }) {
  const visit = thirdVisit(record);
  return worldFloor({
    world: { ...PREMISES, sights: [...PREMISES.sights ?? [], { id: 'landing_light', kind: 'landingLight', x: 86, z: 147, facing: 0 }] },
    record,
    seed,
    visit: {
      ...visit,
      theme: HOLDING_THEME,
      mood: 'afternoon',
      furniture: { ...visit.furniture, ...HOLDING_FURNITURE },
      rooms: visit.rooms.map((room) => {
        if (GREENS[room.name]) return { ...room, ...GREENS[room.name] };
        if (TOWNS[room.name]) return { ...room, over: over(room.over, TOWNS[room.name]) };
        if (room.name === 'The Deed Hall') return { ...room, rows: HALL };
        return room;
      }),
      buildings: [
        ...visit.buildings.filter(({ style }) => style !== 'estateWall' && style !== 'gateTower'),
        ...HOUSES.map(([style, x, z, width, depth, height], i) => ({ id: `makeshift_${i}`, name: 'Makeshift', style, x, z, width, depth, height })),
      ],
    },
  });
}
