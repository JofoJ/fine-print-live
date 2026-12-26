// A stand-in for Floor 12, to look at its pictures with: the map of Floor 9 with the theme of Holding Over,
// three greens, a machine on each, every piece of the furniture somewhere, and a few houses of Makeshift.
// scripts/show-holding.mjs puts it where Floor 9 is. No page that anybody plays has it.

import { HOLDING_THEME } from '../../src/world/themes.js';
import { worldFloor } from '../../src/world/worldFloor.js';
import { PREMISES } from '../../src/world/floors/demisedPremises.js';
import { thirdVisit } from '../../src/world/floors/theEviction.js?as-it-is';

/** What the furniture blocks. The map of Floor 12 may copy these as they are. */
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
