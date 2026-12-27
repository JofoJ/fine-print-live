import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { armsOf, suitsRace, thirdOfAKind } from '../../src/game/arms.js';
import { GEAR } from '../../src/game/content/index.js';
import { ARMS, EARLY_WEAPONS, WEAPON_STYLES } from '../../src/game/content/live/earlyArms.js';
import { crateGear } from '../../src/game/gearDrops.js';
import { freshPiece, piecesOf } from '../../src/game/gearFit.js';
import { RACES } from '../../src/game/races.js';
import { GEAR_SLOTS, addGear, newSheet } from '../../src/game/sheet.js';
import { shopStock } from '../../src/game/shop.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { KINDS } from '../../src/game/swings.js';
import { floorSim, joinAt, local, stepFor } from './helpers.mjs';

const SEEDS = Array.from({ length: 40 }, (_, i) => `arms-${i}`);
const kind = (id) => GEAR[id].attack?.kind ?? null;
const kindsOf = (ids) => ids.map(kind);
const owning = (...ids) => ids.reduce((sheet, id) => addGear(sheet, id), newSheet());
const rackOf = (sim) => sim.floor.interactables.offers.filter(({ rack }) => rack);

function take(sim, offer, contestant = local(sim)) {
  contestant.body.setPosition(offer.x, offer.z);
  contestant.intent.interactPressed = true;
  sim.game.step();
}

test('every kind of swing but fists has a style, and Floor 1 one weapon of each', () => {
  const kinds = Object.values(WEAPON_STYLES).flat();
  assert.deepEqual([...kinds, 'fists'].sort(), Object.keys(KINDS).sort());
  for (const [style, ids] of Object.entries(ARMS[1])) assert.deepEqual(kindsOf(ids).sort(), [...WEAPON_STYLES[style]].sort());
  for (const id of Object.keys(EARLY_WEAPONS)) assert.ok(GEAR[id].live, id);
  assert.ok(ARMS[2].shop.every((id) => GEAR[id].floor === 2 && GEAR[id].rarity !== 'common'));
});

test('a run\'s rack and its first choice are three styles each, with no kind in both, and the rest go elsewhere', () => {
  const racks = new Set();
  for (const seed of SEEDS) {
    const { rack, choice, stall, rooms } = armsOf(seed, 1);
    for (const three of [rack, choice]) {
      assert.deepEqual(three.map((id) => Object.keys(ARMS[1]).find((style) => ARMS[1][style].includes(id))), Object.keys(WEAPON_STYLES));
      for (const race of Object.keys(RACES)) assert.equal(three.filter((id) => suitsRace(id, race)).length, 1, `${seed}, ${race}`);
    }
    const all = [...rack, ...choice, ...stall, ...rooms];
    assert.equal(stall.length, 2);
    assert.deepEqual([...all].sort(), Object.values(ARMS[1]).flat().sort());
    assert.equal(new Set(kindsOf(all)).size, all.length);
    assert.deepEqual(armsOf(seed, 1), { rack, choice, stall, rooms });
    racks.add(rack.join());
  }
  assert.ok(racks.size > 15, `${racks.size} racks in ${SEEDS.length} runs`);
  assert.equal(armsOf('a', 2), null);
});

test('the rack stands in the entrance on the way out, before anybody has fought', () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const sim = floorSim({ map: 'office', seed });
    const rack = rackOf(sim);
    assert.deepEqual(rack.map(({ gearId }) => gearId), armsOf(sim.game.runSeed, 1).rack);
    const { body } = local(sim);
    for (const [i, { x, z }] of rack.entries()) {
      assert.equal(sim.rooms.roomAt({ x, z }).id, sim.floor.dungeon.startRoomId);
      assert.ok(sim.collision.isFree(x, z, 0.45, { as: 'contestant' }));
      const gap = Math.hypot(x - body.x, z - body.z);
      assert.ok(gap > 2 && gap < 9, `${i}: ${gap}`);
    }
    assert.equal(sim.floor.interactables.offerInReach(body), null, 'nothing is taken by whoever wakes and presses a key');
  }
});

test('the rack is a straight row toward the way on, not a way back, with nobody in reach of two things at once', () => {
  const sim = createSim({ seed: 'rack', floor: 1 });
  const { x, z } = sim.game.local().body;
  const rack = rackOf(sim);
  assert.deepEqual(rack.map((offer) => offer.z), [z, z, z]);
  assert.ok(rack.every((offer, i) => offer.x > (rack[i - 1]?.x ?? x)));
  for (const speaker of sim.floor.interactables.speakers) {
    for (const offer of rack) assert.ok(Math.hypot(offer.x - speaker.x, offer.z - speaker.z) >= 1.9, `${speaker.id} at the rack`);
  }
});

test('whoever starts at a boss\'s door finds no rack in its room', () => {
  for (const startAt of ['keeper', 'boss']) assert.deepEqual(rackOf(createSim({ seed: 'rack', floor: 1, startAt })), []);
});

test('one press takes one from the rack, and each contestant gets its own', () => {
  const sim = floorSim({ map: 'office' });
  const friend = joinAt(sim, 'c2', 0, 0);
  sim.goToFloor(1);
  const [first, second, third] = rackOf(sim);
  take(sim, first);
  take(sim, second);
  assert.deepEqual(local(sim).sheet.gear, { [first.gearId]: 1 });
  assert.equal(local(sim).derived.attack.weapon, first.gearId);
  assert.equal(rackOf(sim).length, 3, 'it waits for the other');
  take(sim, third, friend);
  assert.equal(friend.derived.attack.weapon, third.gearId);
  assert.deepEqual(rackOf(sim), []);
});

test('whoever passes the rack by can come back to it, and the first room offers three others still', () => {
  const sim = floorSim({ map: 'office' });
  const rack = rackOf(sim);
  sim.rooms.byId(1).state = 'cleared';
  sim.game.events.emit('roomCleared', { roomId: 1, elite: false, rank: null, boss: false, hazardKills: 0 });
  const { offers } = sim.floor.interactables;
  assert.equal(offers.length, 6);
  assert.equal(new Set(kindsOf(offers.map(({ gearId }) => gearId))).size, 6);
  take(sim, rack[1]);
  assert.equal(local(sim).derived.attack.weapon, rack[1].gearId);
  assert.equal(sim.floor.interactables.offers.length, 3, 'the room\'s own are a choice apart');
});

test('a rack that was used does not come back when the floor is loaded again, and one that was not does', () => {
  const sim = floorSim({ map: 'office' });
  const friend = joinAt(sim, 'c2', 0, 0);
  sim.goToFloor(1);
  const rack = rackOf(sim);
  assert.deepEqual(rack[0].forIds, ['c1', 'c2']);
  take(sim, rack[0]);
  assert.equal(local(sim).sheet.racked, true);
  // What was taken may be sold: the sheet still says so.
  local(sim).sheet = { ...local(sim).sheet, gear: {}, equipped: newSheet().equipped };
  sim.goToFloor(1);
  assert.deepEqual(rackOf(sim).map(({ gearId, forIds }) => [gearId, forIds]), rack.map(({ gearId }) => [gearId, ['c2']]));
  assert.equal(sim.floor.interactables.mayTake(sim.floor.dungeon.startRoomId, 'c1'), false);
  take(sim, rackOf(sim)[1], friend);
  sim.goToFloor(1);
  assert.deepEqual(rackOf(sim), []);
});

test('what a room still offers can be given out and put back, and the rack is not laid twice', () => {
  const sim = floorSim({ map: 'office' });
  joinAt(sim, 'c2', 0, 0);
  sim.goToFloor(1);
  const { choice, rack } = armsOf(sim.game.runSeed, 1);
  sim.gearDrops.restore([
    { roomId: 1, gearIds: choice, forIds: ['c1', 'c2'], takenIds: ['c1'] },
    { roomId: sim.floor.dungeon.startRoomId, gearIds: rack, forIds: ['c1'], takenIds: [] },
    { roomId: 2, gearIds: choice, forIds: ['c1'], takenIds: ['c1'] },
  ]);
  const { interactables } = sim.floor;
  assert.equal(rackOf(sim).length, 3);
  assert.deepEqual(interactables.offers.filter(({ rack: on }) => !on).map(({ roomId, gearId }) => [roomId, gearId]), choice.map((id) => [1, id]));
  assert.ok(interactables.mayTake(1, 'c2') && !interactables.mayTake(1, 'c1'));
});

test('the rack is part of the state, and only Floor 1 has one', () => {
  const [one, other] = [0, 1].map(() => floorSim({ map: 'office', seed: 'rack' }));
  assert.equal(hashSim(one), hashSim(other));
  take(one, rackOf(one)[0]);
  stepFor(other, 1 / 60);
  assert.notEqual(hashSim(one), hashSim(other));
  one.goToFloor(2);
  assert.deepEqual(one.floor.interactables.offers, []);
  assert.deepEqual(rackOf(floorSim({ map: 'generated' })), []);
});

test('nobody is given a third weapon of one kind running', () => {
  const two = owning('dull_dagger', 'stun_baton');
  assert.ok(thirdOfAKind(two.gear, 'warm_sword'));
  assert.ok(!thirdOfAKind(two.gear, 'starter_club') && !thirdOfAKind(two.gear, 'ring_strength'));
  assert.ok(!thirdOfAKind(owning('dull_dagger', 'starter_club', 'stun_baton').gear, 'warm_sword'), 'one came between');
  assert.ok(!thirdOfAKind(owning('dull_dagger').gear, 'warm_sword'));
  for (const seed of SEEDS) {
    assert.notEqual(freshPiece(new RNG(seed), two, ['warm_sword', 'starter_club']), 'warm_sword');
    assert.notEqual(crateGear(new RNG(seed), two, 'warm_sword', 2).id, 'warm_sword');
  }
});

test('about one piece in five is a weapon, however many weapons there are to give', () => {
  const pool = piecesOf(2, 'uncommon');
  const given = Array.from({ length: 1000 }, (_, i) => freshPiece(new RNG(`share-${i}`), newSheet(), pool));
  const weapons = given.filter(kind);
  assert.ok(weapons.length > 150 && weapons.length < 250, `${weapons.length}`);
  assert.ok(new Set(kindsOf(weapons)).size >= 6, 'of many kinds');
});

test('a weapon to choose from costs nobody a piece they would wear', () => {
  const pool = piecesOf(2, 'uncommon');
  const armed = addGear(newSheet(), 'dull_dagger');
  armed.equipped = { ...armed.equipped, weapon: 'dull_dagger' };
  for (const seed of SEEDS) assert.equal(kind(freshPiece(new RNG(seed), armed, pool)), null, 'five slots are empty');
  // By the end of Floor 1 every slot has something in it, however the weapons fell.
  let found = 0;
  for (const seed of SEEDS.slice(0, 12)) {
    const sim = createSim({ seed, floor: 1 });
    const { rooms } = sim.floor.dungeon;
    const last = ({ role }) => ['key', 'exit'].indexOf(role);
    for (const { id } of rooms.filter(({ monsters }) => monsters?.length).sort((a, b) => last(a) - last(b))) {
      sim.rooms.byId(id).state = 'cleared';
      sim.game.events.emit('roomCleared', { roomId: id });
    }
    const { equipped, gear } = local(sim).sheet;
    assert.deepEqual(GEAR_SLOTS.filter((slot) => !equipped[slot] && slot !== 'weapon'), [], seed);
    found += Object.keys(gear).filter(kind).length;
  }
  assert.ok(found >= 12, `${found}`);
});

test('Floor 1\'s shop has a stall of two kinds nobody was offered, and Floor 2\'s no kind twice', () => {
  const contestant = { id: 'c1', sheet: newSheet() };
  const mixes = new Set();
  for (const runSeed of SEEDS) {
    const { rack, choice, stall } = armsOf(runSeed, 1);
    const first = shopStock(1, { runSeed, contestant }).gear;
    assert.deepEqual(first, [...shopStock(1).gear, ...stall]);
    assert.ok(!stall.some((id) => kindsOf([...rack, ...choice]).includes(kind(id))));
    const weapons = shopStock(2, { runSeed, contestant }).gear.filter(kind);
    assert.equal(new Set(kindsOf(weapons)).size, weapons.length, runSeed);
    mixes.add(weapons.join());
  }
  assert.ok(mixes.size > 12, `${mixes.size}`);
});
