// The Gated Community as it stands on the hill west of Lesser Haven, from Floor 6 on: inside a
// wall, with one gate. What is in each of its rooms is gatedCommunity.js's own, read off the
// floor that builds, so that a change made there is a change here. This file says only where
// each room stands, and what is built round them.
//
//        x 41        62  66        86  90        106
//   z 121  Show Castle  | Topiary  |  Gatehouse  [ gate ]
//   z 137  - - - - - - the drive - - - - - - - -
//   z 140  Moat Walk    | Cul-de-Sac | Wizards' Row
//   z 154  Great Hall   | Clubhouse  | Shared Crypt
//   z 175  - - - - - - - - the wall - - - - - - -
//
// The Drawbridge is not here: it is at the far end of the North Bridge, taking the toll.

import { buildGatedCommunity } from './gatedCommunity.js';

const DRAWN = buildGatedCommunity({ seed: 'as it was drawn' });

/** The mark of each piece on a visit's rows. None is one that a town uses for something else. */
const MARKS = Object.freeze({
  clippedHedge: 's', topiaryBall: 't', topiaryBeast: 'w', estateFountain: 'f', stoneBench: 'g', estateMailbox: 'm',
  lawnFlamingo: 'n', cauldron: 'c', crystalStand: 'y', moat: 'q', suitOfArmour: 'a', longTable: 'd', tallCandelabra: 'k',
  tomb: 'e', headstone: 'o', houseBanner: 'i', hallCrest: 'r', theChair: 'h', brazier: 'x',
});
const STATIONS = Object.freeze({ cot: 'b', bank: 'T', shop: '$', locker: 'L', mail: 'P', careers: 'C' });
const SPEAKERS = Object.freeze({
  f6_sign_covenant: '1', f6_sign_fallen: '2', f6_sign_clubhouse: '3', f6_sign_wizards: '4', f6_sign_moat: '5',
  f6_gatekeeper: 'K', f6_lapsed_paladin: 'V', f6_realtor: 'D', f6_door_knocker: 'M',
});
/** What was said in the corridors is said out of doors: from a post, and turned to where one comes from. */
const OUT_OF_DOORS = Object.freeze({
  4: { post: true }, 5: { post: true }, K: { facing: Math.PI / 4 }, V: { facing: 0 }, M: { facing: Math.PI / 2 },
});

/** Each piece as a visit's furniture has it, by its mark. */
export const ESTATE_FURNITURE = Object.freeze(Object.fromEntries([...DRAWN.plans.values()].flatMap(({ props }) => (
  props.map(({ x, z, runs, ...piece }) => [MARKS[piece.type], { ...piece, ...(runs && { joins: true }) }])))));

/** Its people and signs as a visit's objects, by their marks. */
export const ESTATE_OBJECTS = Object.freeze(Object.fromEntries(DRAWN.speakers.map(({ x, z, roomId, ...speaker }) => {
  const mark = SPEAKERS[speaker.id];
  return [mark, { ...speaker, ...OUT_OF_DOORS[mark] }];
})));

/** A room of the floor as it was drawn, back in rows of marks. */
function rowsOf(room, without) {
  const rows = Array.from({ length: room.depth }, () => Array(room.width).fill('.'));
  const put = ({ x, z }, mark) => { rows[Math.floor(z) - room.z][Math.floor(x) - room.x] = mark; };
  const { props, spawnSlots, chestSlots, stairsSlot, stations } = DRAWN.plans.get(room.id);
  for (const { type, x, z, width = 1, depth = 1, solid } of props) {
    const [west, north] = [x - width / 2, z - depth / 2];
    for (let j = 0; solid && j < depth; j += 1) for (let i = 0; i < width; i += 1) put({ x: west + i, z: north + j }, '_');
    put({ x: west, z: north }, MARKS[type]);
  }
  for (const post of spawnSlots) put(post, '*');
  for (const crate of chestSlots) put(crate, 'X');
  if (stairsSlot) put(stairsSlot, 'E');
  for (const { kind, ...at } of stations) if (!without.includes(kind)) put(at, STATIONS[kind]);
  for (const speaker of DRAWN.speakers) if (speaker.roomId === room.id) put(speaker, SPEAKERS[speaker.id]);
  return rows.map((row) => row.join(''));
}

/** One of its ten rooms, by name, to be stood at a place. `without` is stations that it leaves behind. */
export function rehoused(name, { without = [], ...place }) {
  const room = DRAWN.rooms.find((each) => each.name === name);
  const { style, role, rank, dark, monsters } = room;
  const [crate] = DRAWN.plans.get(room.id).chestSlots;
  return { name, style, role, rank, dark, monsters, ...(crate && { loot: crate.loot }), rows: rowsOf(room, without), ...place };
}

/** Where they stand on the hill. The Career Fair's desk stays in the town, where contestants come in. */
export const HILL_ROOMS = Object.freeze([
  rehoused('The Gatehouse', { x: 90, z: 121, role: 'safe', without: ['careers'] }),
  rehoused('The Topiary Garden', { x: 66, z: 122 }),
  rehoused('The Cul-de-Sac', { x: 70, z: 140 }),
  rehoused("Wizards' Row", { x: 91, z: 136 }),
  rehoused('The Moat Walk', { x: 43, z: 140 }),
  rehoused('The Show Castle', { x: 44, z: 122, indoors: true, doors: [{ side: 'south', at: 7 }] }),
  rehoused('The Shared Crypt', { x: 89, z: 157, indoors: true, doors: [{ side: 'south', at: 8 }] }),
  rehoused('The Clubhouse', { x: 73, z: 162 }),
  rehoused('The Great Hall', { x: 43, z: 155, indoors: true, doors: [{ side: 'east', at: 8 }] }),
]);

const wall = (id, x, z, width, depth) => ({ id: `estate_wall_${id}`, x, z, width, depth, style: 'estateWall', height: 2.3 });

/** The wall and its gate, which Hill Road comes in by, and the houses that show over it. */
export const HILL_BUILDINGS = Object.freeze([
  wall('north', 40, 120, 66, 1), wall('west', 40, 121, 1, 54), wall('south', 40, 175, 67, 1), wall('east', 106, 128, 1, 47),
  { id: 'gate_north', name: 'The Gate', x: 106, z: 118, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
  { id: 'gate_south', x: 106, z: 125, width: 3, depth: 3, style: 'gateTower', height: 3.6 },
  { id: 'wizard_1', x: 93, z: 133, width: 4, depth: 3, style: 'wizardHouse', height: 2.4 },
  { id: 'wizard_2', x: 97, z: 133, width: 4, depth: 3, style: 'wizardHouse', height: 2.9 },
  { id: 'wizard_3', x: 101, z: 133, width: 4, depth: 3, style: 'wizardHouse', height: 2.2 },
  { id: 'clubhouse', name: 'The Clubhouse', x: 73, z: 158, width: 12, depth: 4, style: 'clubhouse', height: 2.8 },
]);

const all = (mark, ...spots) => spots.map(([x, z]) => ({ mark, x, z }));

/** What stands along its lanes, in tiles of the world. */
export const HILL_COUNTRY = Object.freeze([
  ...all('x', [87, 133], [63, 138], [70, 157], [87, 158], [87, 173], [71, 165], [90, 150], [62, 152]),
  ...all('t', [87, 121], [42, 138], [104, 150]), ...all('n', [93, 150], [96, 152], [101, 149], [64, 137]),
  ...all('o', [92, 154], [95, 153], [98, 154], [102, 153]),
  ...all('K', [109, 125]), ...all('V', [64, 139]), ...all('M', [68, 162]), ...all('4', [90, 139]), ...all('5', [66, 139]),
]);

/** Its lawns, which are measured in both directions. */
export const HILL_LAWNS = Object.freeze([
  { kind: 'green', x: 65, z: 121, width: 22, depth: 15 }, { kind: 'green', x: 69, z: 139, width: 20, depth: 16 },
  { kind: 'green', x: 42, z: 139, width: 25, depth: 13 }, { kind: 'green', x: 90, z: 149, width: 15, depth: 6 },
]);
