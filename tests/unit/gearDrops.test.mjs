import test from 'node:test';
import assert from 'node:assert/strict';

import { armsOf, suitsRace } from '../../src/game/arms.js';
import { GEAR } from '../../src/game/content/index.js';
import { ARMS } from '../../src/game/content/live/earlyArms.js';
import { FLOOR_GEAR, RACE_WEAPONS } from '../../src/game/content/live/floorGear.js';
import { RACES } from '../../src/game/races.js';
import { shopStock } from '../../src/game/shop.js';
import { hashSim } from '../../src/game/stateHash.js';
import { swingsFor } from '../../src/game/swings.js';
import { offerWords } from '../../src/shell/speech.js';
import { clearRoom, floorSim, joinAt, local, send, stepFor } from './helpers.mjs';

const { room, key, exit, shop } = FLOOR_GEAR[1];
const common = Object.values(ARMS[1]).flat();
const FIRST = 1;
const office = (options = {}) => floorSim({ map: 'office', ...options });

function gains(sim) {
  const list = [];
  sim.game.events.on('gearGained', (payload) => list.push(payload));
  return list;
}
/** What a cleared room offers. The rack by the entrance is arms.test.mjs's. */
const offersOf = (sim) => sim.floor.interactables.offers.filter(({ rack }) => !rack);
const choiceOf = (sim) => armsOf(sim.game.runSeed, 1).choice;

function take(sim, gearId, contestant = local(sim)) {
  const { x, z } = offersOf(sim).find((offer) => offer.gearId === gearId);
  contestant.body.setPosition(x, z);
  contestant.intent.interactPressed = true;
  sim.game.step();
}

/** Say that a room was cleared, without the fight. */
function declareCleared(sim, roomId) {
  sim.rooms.byId(roomId).state = 'cleared';
  sim.game.events.emit('roomCleared', { roomId, elite: false, rank: null, boss: false, hazardKills: 0 });
}
const roomsOf = (sim, role) => sim.floor.dungeon.rooms.filter((entry) => entry.role === role).map(({ id }) => id);

test('the first room cleared offers three weapons that swing differently, and one press takes one', () => {
  const sim = office();
  const gained = gains(sim);
  clearRoom(sim, FIRST);
  const offers = offersOf(sim);
  const choice = choiceOf(sim);
  assert.deepEqual(offers.map(({ gearId }) => gearId), choice);
  assert.equal(new Set(choice.map((id) => GEAR[id].attack.kind)).size, 3);
  for (const { x, z } of offers) {
    assert.equal(sim.rooms.roomAt({ x, z }).id, FIRST);
    assert.ok(sim.collision.isFree(x, z, 0.45, { as: 'contestant' }));
  }
  assert.equal(local(sim).derived.attack.weapon, null);
  take(sim, choice[1]);
  assert.equal(local(sim).derived.attack.weapon, choice[1]);
  assert.deepEqual(offersOf(sim), []);
  assert.deepEqual(gained, [{ id: 'c1', gearId: choice[1], worn: true, slot: 'weapon', from: 'choice', over: null }]);
});

test('a weapon that was taken goes in the hand, whatever was in it', () => {
  const sim = office();
  const me = local(sim);
  me.sheet = { ...me.sheet, gear: { warm_sword: 1 }, equipped: { ...me.sheet.equipped, weapon: 'warm_sword' } };
  clearRoom(sim, FIRST);
  const [first] = choiceOf(sim);
  take(sim, first);
  assert.equal(me.sheet.equipped.weapon, first);
  assert.equal(me.sheet.gear.warm_sword, 1);
});

test('two contestants choose one each, and the rest goes when both have, or when the other leaves', () => {
  for (const leaves of [false, true]) {
    const sim = office();
    const friend = joinAt(sim, 'c2', 0, 0);
    clearRoom(sim, FIRST);
    const [first, second] = choiceOf(sim);
    take(sim, first);
    take(sim, second);
    assert.deepEqual(local(sim).sheet.gear, { [first]: 1 }, 'one each');
    assert.equal(offersOf(sim).length, 3);
    if (leaves) sim.game.removeContestant('c2');
    else take(sim, first, friend);
    assert.deepEqual(offersOf(sim), []);
    if (!leaves) assert.equal(friend.sheet.equipped.weapon, first);
  }
});

test('what is on offer is part of the state, and goes with the floor', () => {
  const [one, other] = [office(), office()];
  for (const sim of [one, other]) clearRoom(sim, FIRST);
  assert.equal(hashSim(one), hashSim(other));
  take(one, choiceOf(one)[0]);
  stepFor(other, 1 / 60);
  assert.notEqual(hashSim(one), hashSim(other));
  other.goToFloor(2);
  assert.deepEqual(offersOf(other), []);
});

test('after the first, every second ordinary room gives a piece nobody has yet, and at times a weapon as well, the same for the same seed', () => {
  const run = (seed) => {
    const sim = office({ seed });
    const gained = gains(sim);
    const given = roomsOf(sim, 'combat').map((roomId) => {
      const before = gained.length;
      declareCleared(sim, roomId);
      return gained.slice(before).map(({ gearId }) => (GEAR[gearId].attack ? 'weapon' : 'piece'));
    });
    return { gained, given, sheet: local(sim).sheet };
  };
  const { gained, given, sheet } = run('a');
  given.forEach((what, i) => assert.ok(i > 0 && i % 2 === 0 ? ['piece', 'piece,weapon', 'weapon'].includes(what.join()) : what.length === 0, `${i}: ${what}`));
  const ids = gained.map(({ gearId }) => gearId);
  assert.ok(ids.length >= 3);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => [...room, ...common].includes(id)));
  assert.ok(Object.values(sheet.gear).every((count) => count === 1));
  assert.deepEqual(run('a').gained, gained);
  assert.ok(['b', 'c', 'd', 'e'].some((seed) => run(seed).gained[0].gearId !== ids[0]));
});

test('the mini-boss gives an uncommon piece, and the boss a rare one', () => {
  const sim = office();
  const gained = gains(sim);
  for (const role of ['key', 'exit']) declareCleared(sim, roomsOf(sim, role)[0]);
  assert.deepEqual(gained.map(({ gearId }) => GEAR[gearId].rarity), ['uncommon', 'rare']);
  assert.deepEqual(gained.map(({ from }) => from), ['key', 'exit']);
});

test('a piece goes to the pack when its slot is taken, and somebody with everything gets none', () => {
  const sim = office();
  const me = local(sim);
  const gained = gains(sim);
  const all = Object.fromEntries(exit.map((id) => [id, 1]));
  const { medic_badge: _, ...rest } = all;
  me.sheet = { ...me.sheet, gear: rest, equipped: { ...me.sheet.equipped, trinket1: 'left_earbud', trinket2: 'laminated_clover' } };
  const [boss] = roomsOf(sim, 'exit');
  declareCleared(sim, boss);
  assert.deepEqual(gained.map(({ gearId, worn }) => [gearId, worn]), [['medic_badge', false]]);
  declareCleared(sim, boss);
  assert.equal(gained.length, 1);
});

test('every piece the floor gives is live, and what the shop sells drops nowhere', () => {
  for (const id of [...common, ...room, ...key, ...exit, ...shop]) assert.ok(GEAR[id]?.live, id);
  assert.ok(!shop.some((id) => [...common, ...room, ...key, ...exit].includes(id)));
  assert.ok(key.every((id) => GEAR[id].rarity === 'uncommon') && exit.every((id) => GEAR[id].rarity === 'rare'));
});

test('Floor 1\'s shop sells three pieces besides its stall, and what is bought goes on', () => {
  assert.deepEqual(shopStock(1).gear, shop);
  const sim = office();
  const me = local(sim);
  const { interactables } = sim.floor;
  const { x, z } = interactables.stations.find(({ station }) => station === 'shop');
  me.sheet = { ...me.sheet, gold: 200 };
  me.body.setPosition(x, z + 1);
  const { reason } = send(sim, { type: 'buy', gearId: 'preheated_gauntlets' });
  assert.equal(reason ?? null, null);
  assert.equal(me.sheet.equipped.weapon, 'preheated_gauntlets');
  assert.ok(me.sheet.gold < 200);
});

test('the prompt says which weapon is best for the race, and only of those of its style', () => {
  assert.deepEqual(Object.keys(RACE_WEAPONS).sort(), Object.keys(RACES).sort());
  for (const race of Object.keys(RACES)) {
    for (const gearId of common) {
      assert.equal(offerWords({ gearId }, race).includes(`${RACES[race].name}. `), suitsRace(gearId, race), `${race}, ${gearId}`);
    }
  }
});

test('the club takes about twice the dagger\'s time, for a bigger hit', () => {
  const [dagger, club] = ['dull_dagger', 'starter_club'].map((id) => GEAR[id].attack);
  const time = (attack) => swingsFor(attack).reduce((sum, { windup, active, recovery }) => sum + windup + active + recovery, 0);
  assert.ok(time(club) / time(dagger) > 1.6);
  assert.ok(club.power / dagger.power > 1.5);
});
