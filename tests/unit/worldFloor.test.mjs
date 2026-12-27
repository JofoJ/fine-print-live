// A floor that is a visit to a world: what is open, what is not, and what is there on every visit.

import test from 'node:test';
import assert from 'node:assert/strict';

import { floorAtWorld, roomAtWorld, tileKey, validateDungeon } from '../../src/world/dungeon.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { PREMISES } from '../../src/world/floors/demisedPremises.js';
import { GROUND, isLeased, pieceAt, worldFloor } from '../../src/world/worldFloor.js';

const LINES = ['Here it ends.'];
const furniture = { l: { type: 'lampPost', solid: { radius: 0.2 } } };
const objects = {
  b: { kind: 'station', station: 'cot' }, E: { kind: 'stairs' },
  s: { kind: 'sign', id: 'a_sign', name: 'A Sign', post: true, lines: ['Words.'] },
};
const square = (size) => Array.from({ length: size }, (_, z) => (z === 5 ? '.....*....' : '..........'));

/** A small world: a town in the middle, a river to the north with a bridge that is out, and more of it later. */
const WORLD = {
  id: 'small', name: 'A Small World', width: 80, depth: 64, plot: 8,
  leases: [
    '666666666h', '666666666.', '3333333396', '3333333396', '3333333396', '3333333396', '3333333396', '..........',
  ],
  rivers: [{ id: 'river', name: 'A River', half: 1.5, points: [{ x: -2, z: 19 }, { x: 82, z: 19 }] }],
  roads: [
    { id: 'north', half: 1, kind: 'dirt', points: [{ x: 20, z: 30 }, { x: 20, z: 4 }], survey: 'North.' },
    { id: 'east', half: 1, kind: 'dirt', points: [{ x: 20, z: 40 }, { x: 78, z: 40 }], survey: 'East.' },
  ],
  bridges: [{
    id: 'bridge', x: 19, z: 17, width: 2, depth: 4, runs: 'z', state: 'out', decks: [{ x: 19, z: 20, width: 2, depth: 1 }],
    variants: [{ from: 6, when: 'f3:beat:ogre', state: 'mended', decks: [{ x: 19, z: 17, width: 2, depth: 4 }] }],
  }],
  woods: [{ x: 60, z: 40, rx: 3, rz: 9 }],
  rocks: [],
  towns: [{ id: 'town', name: 'Town', x: 14, z: 34, rows: ['##........', '##b.......', ...square(9).slice(0, 8)], buildings: [{ id: 'inn', x: 0, z: 0, width: 2, depth: 2, style: 'inn', height: 3 }], spots: [{ id: 'step', x: 3, z: 3, facing: 0 }] }],
  patches: [], landmarks: [],
  sights: [{ id: 'crate', kind: 'crate', x: 30, z: 13 }],
};
const VISIT = {
  floor: 3, theme: { id: 'small' }, furniture, objects, surveyLines: LINES, buildings: [], country: [{ mark: 'l', x: 26, z: 38 }, { mark: 's', x: 27, z: 30 }],
  rooms: [
    { name: 'Town', role: 'start', town: 'town' },
    { name: 'The Meadow', x: 30, z: 24, rows: square(10), monsters: ['ogre'], loot: { gold: 1, items: {} } },
    { name: 'The Camp', role: 'safe', x: 44, z: 24, rows: square(10) },
    { name: 'The Yard', role: 'key', x: 30, z: 44, rows: [' ........ ', ...square(9)], monsters: ['ogre'] },
    { name: 'The Hall', role: 'exit', x: 45, z: 42, indoors: true, doors: [{ side: 'west', at: 4 }], rows: ['....E.....', ...square(9)], monsters: ['ogre'] },
  ],
};
const visit = (floor, record = []) => worldFloor({ world: WORLD, visit: { ...VISIT, floor }, record, seed: 'small' });
const tile = (dungeon, x, z) => floorAtWorld(dungeon, x + 0.5, z + 0.5);

test('a visit has the structure every floor has, the same every time it is made', () => {
  const dungeon = visit(3);
  assert.deepEqual(validateDungeon(dungeon).errors, []);
  assert.deepEqual(visit(3), dungeon);
  assert.deepEqual(structuredClone(dungeon), dungeon); // Plain data, with no function in it.
  assert.equal(dungeon.depth, 3);
  assert.deepEqual([dungeon.startRoomId, dungeon.safeRoomId, dungeon.keyRoomId, dungeon.exitRoomId], [0, 2, 3, 4]);
});

test('the country is one place, that every room is reached from', () => {
  const { corridors, rooms, floorMap } = visit(3);
  assert.equal(corridors.length, 1);
  assert.deepEqual(corridors[0].rooms, rooms.map(({ id }) => id));
  assert.ok([...floorMap.values()].some(({ type }) => type === 'corridor'));
});

test('what is not leased is solid, and open from the floor its plot says', () => {
  assert.equal(tile(visit(3), 66, 40), null);
  assert.equal(tile(visit(6), 66, 40), null); // That plot waits for Floor 9.
  assert.deepEqual(tile(visit(9), 66, 40), { type: 'corridor', id: 0 });
  assert.ok(isLeased(WORLD, 6, 74, 24) && !isLeased(WORLD, 3, 74, 24));
  assert.ok(!isLeased(WORLD, 99, 74, 60) && !isLeased(WORLD, 99, -1, 0));
  assert.deepEqual([3, 6, 8, 9].map((floor) => isLeased(WORLD, floor, 74, 4)), [false, true, true, false], 'a lease that runs out');
});

test('nothing moves from one visit to the next', () => {
  const [now, later] = [visit(3), visit(9)];
  for (const [key, here] of now.floorMap) assert.deepEqual(later.floorMap.get(key), here, key);
  assert.deepEqual(later.world.rivers, now.world.rivers);
});

test('a road out of the lease ends in tape, with a sign beside it that can be read', () => {
  const { world, speakers, floorMap } = visit(3);
  assert.ok(world.line.some(({ side, x1, z1, z2 }) => side === 'east' && x1 === 64 && z1 <= 40 && z2 >= 40));
  const signs = speakers.filter(({ id }) => id.startsWith('f3_survey_'));
  assert.deepEqual(signs.map(({ id, lines }) => [id, lines]), [['f3_survey_east', ['Here it ends.', 'East.']]]);
  assert.ok(floorMap.has(tileKey(Math.floor(signs[0].x), Math.floor(signs[0].z))));
});

test('water and tape stop whoever walks and nothing that flies; wood stops both', () => {
  const { colliders } = layoutFloor(visit(3));
  const at = (x, z) => colliders.find((box) => box.type === 'box' && Math.abs(x - box.x) < box.halfX && Math.abs(z - box.z) < box.halfZ);
  assert.equal(at(40.5, 21.5), undefined); // The bank: nothing there.
  assert.deepEqual(at(40.5, 20.5).stops, ['monster', 'contestant']);
  assert.deepEqual(at(64.5, 30.5).stops, ['monster', 'contestant']);
  const wood = at(57.5, 36.5);
  assert.ok(wood && !wood.stops);
});

test('a variant holds from its floor on, and once the record has its entry', () => {
  const piece = { id: 'a', state: 'old', variants: [{ from: 6, state: 'new' }, { from: 6, when: 'f3:beat:ogre', state: 'newer' }] };
  assert.deepEqual(pieceAt(piece, 3, ['f3:beat:ogre']), { id: 'a', state: 'old' });
  assert.deepEqual(pieceAt(piece, 6, []), { id: 'a', state: 'new' });
  assert.deepEqual(pieceAt(piece, 9, ['f3:beat:ogre']), { id: 'a', state: 'newer' });
  assert.equal(tile(visit(6), 20, 14), null);
  assert.deepEqual(tile(visit(6, ['f3:beat:ogre']), 20, 14), { type: 'corridor', id: 0 });
});

test('open ground has an edge for each run of it, and what is indoors a door in its wall', () => {
  const { doors, floorMap } = visit(3);
  const yard = doors.filter(({ roomId }) => roomId === 3);
  assert.ok(yard.every(({ edge }) => edge));
  assert.deepEqual(yard.map(({ side, width }) => [side, width]).sort(), [
    ['east', 1], ['east', 9], ['north', 10], ['south', 1], ['south', 1], ['south', 8], ['west', 1], ['west', 9],
  ]);
  const hall = doors.filter(({ roomId }) => roomId === 4);
  assert.deepEqual(hall.map(({ edge, side, x, z, width }) => [edge, side, x, z, width]), [[undefined, 'east', 45, 47, 2]]);
  assert.equal(floorMap.has(tileKey(44, 42)), false);
  assert.ok(floorMap.has(tileKey(44, 46)));
  assert.deepEqual(doors.filter(({ roomId }) => [0, 2].includes(roomId)), []); // Nobody is kept out of a safe place.
});

test('whoever lives there stands at a spot of the world\'s, in a town or out of it', () => {
  const world = { ...WORLD, spots: [{ id: 'ford', x: 27, z: 24, facing: 1 }, { id: 'later', x: 28, z: 24, facing: 0, gone: true, variants: [{ from: 6, gone: false }] }] };
  const live = (residents, floor = 3) => worldFloor({ world, visit: { ...VISIT, floor, residents }, seed: 'small' });
  const { speakers } = live([{ kind: 'person', id: 'ann', name: 'Ann', spot: 'step' }, { kind: 'person', id: 'bob', name: 'Bob', spot: 'ford' }]);
  assert.deepEqual(speakers.filter(({ kind }) => kind === 'person'), [
    { kind: 'person', id: 'ann', name: 'Ann', lines: [], facing: 0, roomId: 0, x: 17.5, z: 37.5 },
    { kind: 'person', id: 'bob', name: 'Bob', lines: [], facing: 1, roomId: null, x: 27.5, z: 24.5 },
  ]);
  assert.throws(() => live([{ kind: 'person', id: 'cat', spot: 'later' }]), /cat has nowhere to stand at later/);
  assert.equal(live([{ kind: 'person', id: 'cat', spot: 'later' }], 6).speakers.find(({ id }) => id === 'cat').x, 28.5);
});

test('it says what is wrong with a visit that cannot be walked', () => {
  const broken = (change) => () => worldFloor({ world: WORLD, visit: { ...VISIT, ...change }, seed: 'x' });
  assert.throws(broken({ country: [{ mark: 'l', x: 60, z: 36 }] }), /not on ground that can be walked to/);
  assert.throws(broken({ rooms: VISIT.rooms.map((room) => (room.role === 'key' ? { ...room, x: 60, z: 20 } : room)) }), /off the lease/);
  assert.throws(broken({ rooms: VISIT.rooms.map((room) => (room.role === 'key' ? { ...room, x: 31, z: 26 } : room)) }), /overlaps/);
});

// ---- The Demised Premises ----

const haven = FLOORS[3].build({ seed: 'haven' });
const roomOf = (name) => haven.rooms.find((room) => room.name === name);

test('Floor 3 is the first visit to the Premises, with everything the fair had', () => {
  assert.equal(haven.world.id, 'premises');
  assert.deepEqual(haven.rooms.map(({ name, kind, monsters }) => [name, kind, monsters.length]), [
    ['The Career Fair', 'safe', 0], ['The Midway', 'sealed', 4], ['The Livestock Barn', 'sealed', 3], ['Food Row', 'sealed', 3],
    ['First Aid', 'safe', 0], ['The Hall of Mirrors', 'sealed', 3], ['The Carousel', 'sealed', 4], ['Ride Operations', 'sealed', 1],
    ['The Big Top', 'sealed', 3],
  ]);
  assert.deepEqual(haven.rooms.filter(({ indoors }) => indoors).map(({ name }) => name), ['The Hall of Mirrors', 'The Big Top']);
  const people = haven.speakers.filter(({ kind }) => kind === 'person').map(({ id }) => id).sort();
  assert.deepEqual(people.filter((id) => !id.startsWith('haven_')), ['f3_balloon_vendor', 'f3_carny', 'f3_madame_static', 'f3_pie_judge']);
  assert.deepEqual([...haven.plans.values()].flatMap(({ chestSlots }) => chestSlots).length, 7);
});

test('the chart of leases covers the whole realm, and grows as the design says', () => {
  const { leases, plot, width, depth } = PREMISES;
  assert.equal(leases.length * plot, depth);
  for (const row of leases) assert.equal(row.length * plot, width);
  const plots = (floor) => leases.flatMap((row, j) => [...row].filter((_, i) => isLeased(PREMISES, floor, i * plot, j * plot))).length;
  const share = (floor) => plots(floor) / plots(3);
  assert.ok(share(6) > 1.5 && share(6) < 1.8, share(6));
  assert.ok(share(9) > 2.1 && share(9) < 2.4, share(9));
});

test('the bridge north is out on Floor 3 and mended by Floor 6; the hill is sold, and then built on', () => {
  const [bridge] = PREMISES.bridges;
  assert.equal(pieceAt(bridge, 3, []).state, 'out');
  assert.equal(pieceAt(bridge, 6, []).state, 'mended');
  const at = (x, z) => haven.world.ground[z * haven.world.width + x];
  assert.equal(at(155, 65), GROUND.open);
  assert.equal(at(155, 62), GROUND.water);
  const landmark = (id) => PREMISES.landmarks.find((each) => each.id === id);
  assert.equal(pieceAt(landmark('hill'), 3, []).state, 'sold');
  assert.equal(pieceAt(landmark('hill'), 6, []).state, 'gated');
  assert.deepEqual([pieceAt(landmark('keep'), 6, []).state, pieceAt(landmark('keep'), 9, []).state], ['dark', 'lit']);
  // The hill and the keep are off the first lease, and on the ones that come for them.
  assert.ok(!isLeased(PREMISES, 3, 76, 148) && isLeased(PREMISES, 6, 76, 148));
  assert.ok(!isLeased(PREMISES, 6, 44, 20) && isLeased(PREMISES, 9, 44, 20));
});

test('every road that leaves the lease says so, and what is in sight cannot be reached', () => {
  assert.deepEqual(haven.speakers.filter(({ id }) => id.includes('survey')).map(({ id }) => id).sort(), ['f3_survey_east', 'f3_survey_lookout', 'f3_survey_south', 'f3_survey_west']);
  assert.deepEqual(haven.world.sights.map(({ id }) => id).sort(), ['cliff_door', 'far_bank_crate', 'sold_sign']);
  for (const { id, x, z } of haven.world.sights) assert.equal(floorAtWorld(haven, x, z), null, id);
});

test('there are ten places for residents, nine in the town and one at the bridge, each somewhere a person can stand', () => {
  const { spots } = haven.world;
  assert.equal(new Set(spots.map(({ id }) => id)).size, 10);
  assert.deepEqual(spots.filter(({ x, z }) => roomAtWorld(haven, x, z)?.id !== 0).map(({ id }) => id), ['bridge_foot']);
  const props = [...haven.plans.get(0).props, ...haven.props];
  for (const { id, x, z } of spots) {
    assert.ok(floorAtWorld(haven, x, z), id);
    for (const { x: px, z: pz, solid } of props) if (solid) assert.ok(Math.hypot(px - x, pz - z) >= 1, id);
  }
});

test('the open regions can be walked onto from every side that has no building on it', () => {
  for (const name of ['The Midway', 'The Livestock Barn', 'Food Row', 'The Carousel', 'Ride Operations']) {
    const room = roomOf(name);
    const edges = haven.doors.filter(({ roomId }) => roomId === room.id);
    assert.ok(edges.every(({ edge }) => edge), name);
    const sides = name === 'The Livestock Barn' ? 3 : 4; // The barn itself stands along the north of its yard.
    assert.equal(new Set(edges.map(({ side }) => side)).size, sides, name);
  }
});
