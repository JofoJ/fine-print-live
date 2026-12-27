import { FLOORS } from '../../src/world/floors/index.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { grantParcel } from '../../src/game/parcels.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';

/** A small floor: start, a room, the key's room and the last one, west to east. */
function facts(changes = {}) {
  return {
    playing: true, hasKey: false, keyAt: null, contestantId: 'a',
    contestants: [{ id: 'a', x: 0, z: 0, dead: false, parcels: 0, cls: null }],
    rooms: [
      { id: 0, state: 'cleared', seen: true, role: 'start' },
      { id: 1, state: 'unseen', seen: false, role: null },
      { id: 2, state: 'unseen', seen: false, role: 'key' },
      { id: 3, state: 'unseen', seen: false, role: 'exit' },
    ].map((room, i) => ({ ...room, ...(i === 0 ? { state: 'safe' } : {}), ...changes.rooms?.[i] })),
    doors: [1, 2, 3].map((roomId) => ({ id: roomId, roomId, x: roomId * 10, z: 0, locked: roomId === 3, shut: true, ...changes.doors?.[roomId] })),
    stations: [{ station: 'mail', roomId: 0, x: 1, z: 1 }],
    stairs: { x: 35, z: 0 },
    monsters: [
      { roomId: 2, x: 25, z: 0, boss: false, hasKey: true, name: 'Lifeguard' },
      { roomId: 3, x: 34, z: 0, boss: true, hasKey: false, name: 'The Manager' },
    ],
    ...changes.top,
  };
}
const seen = { seen: true, state: 'hold' };
const cleared = { seen: true, state: 'cleared' };

test('it goes from the first room to the stairs, one step after another', () => {
  const steps = [
    [{}, 'first', 10],
    [{ rooms: { 1: { seen: true, state: 'live' } } }, 'fight', null],
    [{ rooms: { 1: cleared } }, 'key', 20],
    [{ rooms: { 1: cleared, 2: seen } }, 'keeper', 20],
    [{ rooms: { 1: cleared, 2: { seen: true, state: 'live' } } }, 'keeper', null],
    [{ rooms: { 1: cleared, 2: cleared }, top: { keyAt: { x: 24, z: 1 } } }, 'take', 24],
    [{ rooms: { 1: cleared, 2: cleared }, top: { hasKey: true } }, 'unlock', 30],
    [{ rooms: { 1: cleared, 2: cleared, 3: seen }, doors: { 3: { locked: false } }, top: { hasKey: true } }, 'boss', 30],
    [{ rooms: { 1: cleared, 2: cleared, 3: { seen: true, state: 'live' } }, top: { hasKey: true } }, 'boss', null],
    [{ rooms: { 1: cleared, 2: cleared, 3: cleared }, top: { hasKey: true } }, 'stairs', 35],
  ];
  for (const [changes, id, x] of steps) {
    const objective = objectiveOf(facts(changes));
    assert.equal(objective.id, id);
    assert.equal(objective.target?.x ?? null, x, id);
  }
});

test('nothing in a room nobody has seen is named, and a name keeps one "the"', () => {
  const before = [facts(), facts({ rooms: { 1: cleared } }), facts({ rooms: { 1: cleared }, top: { hasKey: true } })];
  for (const each of before) assert.doesNotMatch(objectiveOf(each).text, /Lifeguard|Manager/);
  assert.equal(objectiveOf(facts({ rooms: { 3: seen } })).text, 'Beat the Manager');
  assert.equal(objectiveOf(facts({ rooms: { 2: seen } })).text, 'Beat the Lifeguard. It has the key');
  const monsters = [{ roomId: 3, x: 34, z: 0, boss: true, hasKey: false, name: 'Mission Control' }];
  assert.equal(objectiveOf(facts({ rooms: { 3: seen }, top: { monsters } })).text, 'Beat Mission Control');
});

test('a Parcel and a class come before the next door, and after a fight and the stairs', () => {
  const me = { id: 'a', x: 0, z: 0, dead: false, parcels: 2, cls: null };
  const withParcels = { contestants: [me] };
  const stations = [...facts().stations, { station: 'careers', roomId: 0, x: 2, z: 1 }];
  assert.equal(objectiveOf(facts({ top: withParcels })).text, 'Collect your Parcels at the mail slot');
  assert.equal(objectiveOf(facts({ top: { contestants: [{ ...me, parcels: 1 }] } })).text, 'Collect your Parcel at the mail slot');
  assert.equal(objectiveOf(facts({ top: { ...withParcels, stations } })).id, 'careers');
  assert.equal(objectiveOf(facts({ top: { contestants: [{ ...me, cls: 'x' }], stations } })).id, 'parcels');
  assert.equal(objectiveOf(facts({ top: withParcels, rooms: { 1: { seen: true, state: 'live' } } })).id, 'fight');
  assert.equal(objectiveOf(facts({ top: withParcels, rooms: { 3: cleared } })).id, 'stairs');
  assert.equal(objectiveOf(facts({ top: { ...withParcels, stations: [] } })).id, 'first', 'no mail slot that anybody has seen');
});

test('the rack comes first, until one is taken or walked past', () => {
  const rack = [{ x: 3, z: 0 }, { x: 5, z: 0 }];
  assert.deepEqual(objectiveOf(facts({ top: { rack } })), { id: 'rack', text: 'Choose a weapon, or walk on with your fists', target: { x: 3, z: 0 } });
  assert.equal(objectiveOf(facts({ top: { rack: [] } })).id, 'first');
  assert.equal(objectiveOf(facts({ top: { rack: rack.map(({ z }) => ({ x: -6, z })) } })).id, 'first', 'walked past');
  assert.equal(objectiveOf(facts({ top: { rack }, rooms: { 1: cleared } })).id, 'key', 'no matter once a room is cleared');
  const sim = createSim({ seed: 'rack', floor: 1 });
  assert.equal(objectiveOf(objectiveFacts(sim)).id, 'rack');
});

test('two contestants each have their own', () => {
  const contestants = [
    { id: 'a', x: 0, z: 0, dead: true, parcels: 0, cls: null }, { id: 'b', x: 19, z: 0, dead: false, parcels: 1, cls: null },
  ];
  const rooms = { 1: { seen: true, state: 'live' } };
  assert.equal(objectiveOf(facts({ top: { contestants }, rooms })).id, 'down');
  assert.equal(objectiveOf(facts({ top: { contestants, contestantId: 'b' }, rooms })).id, 'fight');
  assert.equal(objectiveOf(facts({ top: { contestants, contestantId: 'b' } })).id, 'parcels');
  assert.equal(objectiveOf(facts({ top: { contestants, contestantId: 'b' }, rooms: { 3: cleared } })).text, 'Take the stairs, together');
});

test('where gangs hold the floor it counts the blocks, sends them to one that is disputed, and then to the tower', () => {
  const raid = { roomId: 2, room: 'The Antenna Farm', gang: 'The Void Warranties', left: 71.2 };
  const war = (held, more = {}, changes = {}) => objectiveOf(facts({ rooms: { 1: cleared }, ...changes, top: { turf: { held, raid: null, ...more } } }));
  assert.equal(war(0).id, 'first');
  assert.match(war(2).text, /Hold 4 blocks .* You hold 2/);
  assert.deepEqual([war(2, { raid }).id, war(2, { raid }).target.x], ['raid', 20]);
  assert.match(war(2, { raid }).text, /75 s$/);
  assert.ok(war(2, { raid }).text.length <= 60);
  assert.deepEqual([war(4, {}, { doors: { 3: { locked: false } } }).id, war(4, {}, { doors: { 3: { locked: false } } }).target.x], ['enter', 30]);
  assert.equal(war(2, { raid }, { rooms: { 1: { seen: true, state: 'live' } } }).id, 'fight', 'a fight comes first');
});

test('there is none on a card or in the practice room', () => {
  assert.equal(objectiveOf(facts({ top: { playing: false } })), null);
  assert.equal(objectiveOf(objectiveFacts(createSim({ seed: 'none', fixture: true }))), null);
});

test('every floor, drawn and made, starts with a room to clear, and asking changes nothing', () => {
  for (const where of [...Object.keys(FLOORS).map((floor) => ({ floor: Number(floor) })), { map: 'generated' }]) {
    const sim = createSim({ seed: 'ask', ...where });
    const before = JSON.stringify(sim.rooms.snapshot());
    const objective = objectiveOf(objectiveFacts(sim));
    const wanted = where.floor > 2 ? 'careers' : where.floor === 1 ? 'rack' : 'first';
    assert.equal(objective.id, wanted, JSON.stringify(where));
    assert.ok(objective.target && objective.text.length <= 60);
    assert.equal(JSON.stringify(sim.rooms.snapshot()), before);
  }
});

test('a real Parcel sends them to a real mail slot', () => {
  const sim = createSim({ seed: 'mail', floor: 1 });
  sim.floor.interactables.offers = []; // They have been to the rack.
  grantParcel({ game: sim.game, events: sim.game.events, rooms: sim.rooms, combat: sim.combat }, sim.game.local(), 'standard', 'rated');
  const { id, target } = objectiveOf(objectiveFacts(sim));
  assert.equal(id, 'parcels');
  assert.ok(sim.floor.interactables.stations.some(({ station, x, z }) => station === 'mail' && x === target.x && z === target.z));
});

test('whoever will not sign, or has the key, is sent on and not back across the floor', () => {
  const me = { id: 'a', x: 0, z: 0, dead: false, parcels: 1, cls: null };
  const cleared = { state: 'cleared', seen: true };
  const contestants = [{ ...me, parcels: 0 }];
  const stations = [...facts().stations, { station: 'careers', roomId: 0, x: 2, z: 1 }];
  assert.equal(objectiveOf(facts({ top: { contestants, stations } })).id, 'careers');
  assert.equal(objectiveOf(facts({ rooms: { 1: cleared }, top: { contestants, stations } })).id, 'key');
  assert.equal(objectiveOf(facts({ rooms: { 1: cleared, 2: cleared }, top: { contestants: [me], stations, hasKey: true } })).id, 'unlock');
});

test('once the locked door is open, it is where to go, whatever waits elsewhere', () => {
  const rooms = { 1: cleared, 2: cleared };
  const doors = { 3: { locked: false } };
  const me = { id: 'a', x: 0, z: 0, dead: false, parcels: 2, cls: null };
  const top = { contestants: [me], hasKey: true };
  assert.equal(objectiveOf(facts({ rooms: { ...rooms, 3: seen }, doors, top })).text, 'Beat the Manager');
  // Walked away from, the room behind it is unseen again.
  const left = objectiveOf(facts({ rooms, doors, top }));
  assert.deepEqual([left.id, left.text, left.target.x], ['enter', 'Go through the door you unlocked', 30]);
});

test('points are worth a word beside a cot, and from afar only once there are many', () => {
  const stations = [{ station: 'cot', roomId: 0, x: 1, z: 2 }, { station: 'mail', roomId: 0, x: 1, z: 1 }];
  const told = (me, top = {}) => objectiveOf(facts({
    rooms: { 1: cleared }, top: { stations, contestants: [{ id: 'a', x: 0, z: 0, dead: false, parcels: 0, cls: null, ...me }], ...top },
  }));
  assert.equal(told({ unspent: 0 }).id, 'key');
  assert.deepEqual(told({ unspent: 1 }), { id: 'points', text: 'Spend your point at the cot', target: { x: 1, z: 2 } });
  assert.equal(told({ unspent: 2 }, { hasKey: true }).id, 'points', 'before the last door, when it is at hand');
  assert.equal(told({ unspent: 2, x: 30 }).id, 'key');
  assert.equal(told({ unspent: 6, x: 30 }).id, 'points');
  assert.equal(told({ unspent: 6, x: 30 }, { hasKey: true }).id, 'unlock', 'nobody is sent back across the floor');
});

test('sponsors waiting for an answer are at the mail slot too', () => {
  const me = { id: 'a', x: 0, z: 0, dead: false, parcels: 0, offers: 3, cls: null };
  const told = (changes) => objectiveOf(facts({ rooms: { 1: cleared }, top: { contestants: [{ ...me, ...changes }] } }));
  assert.equal(told({}).text, 'Choose a sponsor at the mail slot');
  assert.equal(told({ parcels: 1 }).id, 'parcels');
});

test('open ground has no doors to speak of, and is gone to by the nearest of its edge', () => {
  const edge = { edge: true, shut: false, width: 12, orientation: 'vertical', x: 10, z: 8 };
  const first = objectiveOf(facts({ rooms: { 1: seen }, doors: { 1: edge } }));
  assert.equal(first.id, 'first');
  assert.doesNotMatch(first.text, /door/);
  assert.deepEqual(first.target, { x: 10, z: 3 }, 'a step in from the end of it');
  const beside = { contestants: [{ id: 'a', x: 0, z: 9, dead: false, parcels: 0, cls: null }] };
  assert.deepEqual(objectiveOf(facts({ rooms: { 1: seen }, doors: { 1: edge }, top: beside })).target, { x: 10, z: 9 });
  const fight = objectiveOf(facts({ rooms: { 1: { seen: true, state: 'live' } }, doors: { 1: edge } }));
  assert.equal(fight.id, 'fight');
  assert.doesNotMatch(fight.text, /door|room/);
});

test('a second contract that is due is shown the way to at the start of a floor, and is no concern after that', () => {
  const me = { id: 'a', x: 0, z: 0, dead: false, parcels: 0, cls: 'bouncer', contract: 'second' };
  const stations = [{ station: 'careers', roomId: 0, x: 4, z: 1 }];
  const of = (contract, rooms = {}) => objectiveOf(facts({ rooms, top: { contestants: [{ ...me, contract }], stations } }));
  assert.deepEqual([of('second').id, of('second').target.x], ['careers', 4]);
  assert.match(of('second').text, /second contract/);
  assert.notEqual(of(null).id, 'careers');
  assert.notEqual(of('second', { 1: cleared }).id, 'careers');
});
