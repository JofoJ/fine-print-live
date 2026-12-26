// Floor 15's rule: two shows have the same country booked for the same night, and take its places by turns. First the
// turns by themselves, in every order there is, and then on a floor: see billingHelpers.mjs for which.

import test from 'node:test';
import assert from 'node:assert/strict';
import { crewFor, isBillFull, isDoubleBooked, newBilling, placeAt, placesWon, sendVan, sideOfAct, starOf, takeTurn } from '../../src/game/billing.js';
import { placeToPlay } from '../../src/game/botBill.js';
import { BILLING_TUNING, BOOKED_CREW, HEADLINERS, HEADLINER_TUNING } from '../../src/game/content/live/billing.js';
import { recordById } from '../../src/game/items.js';
import { LIVE_MONSTERS, moveById } from '../../src/game/content/live/monsters.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { newWorld, readSave, saveOf } from '../../src/game/worldSave.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { mapOf } from '../../src/render/hud/floorMap.js';
import {
  ACTS, BARN, BEANS, CASTLE, FLOCK, KEEPSIDE, KEY, LOWER, MAKESHIFT, MILL, STAGE, YARD, backAgain, country, heard, nameOf, placesBy, roomIdOf, stand, vanOf, whose,
} from './billingHelpers.mjs';
import { clearRoom, enterRoom, joinAt, killMonsters, local, monstersIn, openDoorOf, settle, stepFor, worldSim } from './helpers.mjs';

const { needed } = BILLING_TUNING;

// ---- The turns, without a fight ---------------------------------------------------

/** Eight places in two rows, a key room and a stage, 10 m apart. */
const DRAWN = {
  exitRoomId: 9,
  rooms: [
    ...Array.from({ length: 8 }, (_, id) => ({ id, name: `Place ${id}`, cx: (id % 4) * 10, cz: Math.floor(id / 4) * 11, act: { id: `act_${id}`, headliner: id < 3 } })),
    { id: 8, name: 'Key', cx: 50, cz: 0 }, { id: 9, name: 'Stage', cx: -3, cz: -30 },
  ],
};
const drawnBilling = () => {
  const billing = newBilling(DRAWN);
  return { billing, said: sendVan(billing, DRAWN) };
};
const by = (billing, whom) => billing.places.filter((place) => place.by === whom).map(({ roomId }) => roomId);

test('a floor has a running order if its rooms name an act', () => {
  assert.equal(newBilling({ rooms: [{ id: 0, name: 'A', cx: 0, cz: 0 }] }), null);
  assert.equal(newBilling(null), null);
  assert.ok(isBillFull(null), 'and a last door that no place shuts');
  assert.equal(sideOfAct(null, 'mill'), null);
  const { billing, said } = drawnBilling();
  assert.deepEqual(billing.places[1], { id: 'place_1', roomId: 1, act: 'act_1', headliner: true, by: 'open' });
  assert.deepEqual([billing.out, billing.turn, billing.on, billing.last], [0, 0, null, null]);
  assert.deepEqual(billing.van, { at: null, to: 0 }, 'it comes from the stage, and the nearest is first');
  assert.deepEqual(said, [['vanSent', { from: null, to: 0 }], ['vanWaits', { roomId: 0 }]]);
});

test('you win one and they take theirs, and go on to the nearest from there', () => {
  const { billing } = drawnBilling();
  assert.deepEqual(takeTurn(billing, DRAWN, 7), [
    ['actWon', { roomId: 7, by: 'ours' }], ['actWon', { roomId: 0, by: 'theirs' }], ['vanSent', { from: 0, to: 1 }], ['vanWaits', { roomId: 1 }],
  ]);
  assert.deepEqual([billing.van, billing.turn, billing.out], [{ at: 0, to: 1 }, 1, 0]);
  assert.deepEqual(takeTurn(billing, DRAWN, 7), [], 'one that is won is won');
  assert.deepEqual(takeTurn(billing, DRAWN, 8), [], 'and the key room is no place');
});

test('win the one they came for and they miss the turn after', () => {
  const { billing } = drawnBilling();
  assert.ok(isDoubleBooked(billing, 0));
  assert.deepEqual(takeTurn(billing, DRAWN, 0), [
    ['actWon', { roomId: 0, by: 'ours' }], ['crewPutOut', { turns: 1 }], ['vanSent', { from: 0, to: 1 }], ['vanWaits', { roomId: 1 }],
  ]);
  assert.ok(!isDoubleBooked(billing, 1), 'the van waits with nobody in it');
  assert.deepEqual(takeTurn(billing, DRAWN, 7), [['actWon', { roomId: 7, by: 'ours' }]], 'they take nothing, and stay where they are');
  assert.ok(isDoubleBooked(billing, 1), 'and are back after that');
  takeTurn(billing, DRAWN, 6);
  assert.deepEqual(by(billing, 'theirs'), [1]);
});

test('the place they wait at while they are put out is won like any other', () => {
  const { billing } = drawnBilling();
  takeTurn(billing, DRAWN, 0);
  assert.deepEqual(takeTurn(billing, DRAWN, 1), [['actWon', { roomId: 1, by: 'ours' }], ['vanSent', { from: 1, to: 2 }], ['vanWaits', { roomId: 2 }]]);
  assert.equal(billing.out, 0);
  assert.ok(isDoubleBooked(billing, 2));
});

test('one that is won back while they are put out uses that up, and brings back no other', () => {
  const { billing } = drawnBilling();
  takeTurn(billing, DRAWN, 7); // They have 0.
  takeTurn(billing, DRAWN, 1); // And came for 1.
  assert.equal(billing.out, 1);
  assert.deepEqual(takeTurn(billing, DRAWN, 0), [['actWon', { roomId: 0, by: 'ours' }]]);
  assert.deepEqual([billing.out, by(billing, 'theirs')], [0, []]);
  assert.equal(billing.van.at, 0, 'they still set out from where they were last');
});

test('nobody has a place taken from under them: it stays open, and they stay for it', () => {
  const { billing } = drawnBilling();
  assert.deepEqual(takeTurn(billing, DRAWN, 7, { isStoodOn: (id) => id === 0 }), [['actWon', { roomId: 7, by: 'ours' }]]);
  assert.equal(placeAt(billing, 0).by, 'open');
  assert.ok(isDoubleBooked(billing, 0));
});

test('with one place open it is the one they come for, and with none the van stays where it is', () => {
  const last = drawnBilling().billing;
  takeTurn(last, DRAWN, 7);
  takeTurn(last, DRAWN, last.van.at); // Won back, or they would go from eight by twos.
  while (by(last, 'open').length > 1) takeTurn(last, DRAWN, by(last, 'open').find((id) => id !== last.van.to));
  const [only] = by(last, 'open');
  assert.equal(last.van.to, only);
  const at = last.van.at;
  const won = structuredClone(last);
  takeTurn(won, DRAWN, only);
  assert.deepEqual([won.van, won.out], [{ at, to: null }, 1]);
  // Or one is won back, and they have it.
  assert.deepEqual(takeTurn(last, DRAWN, at).slice(1), [['actWon', { roomId: only, by: 'theirs' }]]);
  assert.deepEqual(last.van, { at: only, to: null });
  assert.equal(takeTurn(last, DRAWN, only).length, 1, 'and from then on it is only won back');
});

/** What has to hold however the floor has been played so far. */
function look(billing, told) {
  const [open, ours, theirs] = ['open', 'ours', 'theirs'].map((whom) => by(billing, whom));
  assert.equal(open.length + ours.length + theirs.length, 8, told);
  assert.equal(ours.length, billing.turn, `${told}: every turn is a place won, and none is lost again`);
  assert.equal(billing.van.to === null, open.length === 0, `${told}: the van has somewhere to go as long as there is anywhere`);
  if (open.length > 0) assert.ok(open.includes(billing.van.to), told);
  assert.ok(theirs.length + ours.length <= 8 && theirs.length <= billing.turn, told);
  assert.ok(billing.out === 0 || billing.out === 1, told);
  assert.ok(open.length + theirs.length >= needed - ours.length, `${told}: there are enough left to win`);
}

test('every order of choices opens the last door at five places, with or without somebody in the way', () => {
  let ways = 0;
  const reached = new Set();
  const play = (billing, told) => {
    look(billing, told);
    if (isBillFull(billing)) {
      ways += 1;
      assert.equal(billing.turn, needed);
      reached.add(by(billing, 'theirs').length);
      return;
    }
    for (const { roomId } of billing.places.filter((place) => place.by !== 'ours')) {
      for (const isBlocked of [false, true]) {
        const next = structuredClone(billing);
        const isTaking = next.van.to !== null && next.van.to !== roomId && next.out === 0;
        if (isBlocked && !isTaking) continue; // Nobody can be in the way of what they do not take.
        const said = takeTurn(next, DRAWN, roomId, { isStoodOn: (id) => isBlocked && id === next.van.to });
        assert.equal(said.filter(([name, { by: whom }]) => name === 'actWon' && whom === 'theirs').length, isTaking && !isBlocked ? 1 : 0, told);
        play(next, `${told} ${roomId}${isBlocked ? ' blocked' : ''}`);
      }
    }
  };
  play(drawnBilling().billing, 'won');
  assert.ok(ways > 8 * 7 * 6 * 5 * 4, `${ways} ways`);
  assert.deepEqual([Math.min(...reached), Math.max(...reached)], [0, 3], 'the fifth may be won back out of four');
});

test('and it goes on to the last place, for whoever will not leave', () => {
  for (const way of ['race', 'away', 'near']) {
    const { billing } = drawnBilling();
    for (let turn = 1; turn <= 8; turn += 1) {
      const pool = by(billing, 'open').concat(by(billing, 'theirs'));
      takeTurn(billing, DRAWN, way === 'race' ? billing.van.to ?? pool[0] : way === 'away' ? pool.find((id) => id !== billing.van.to) ?? pool[0] : Math.min(...pool));
      look(billing, `${way} ${turn}`);
    }
    assert.equal(placesWon(billing), 8);
    assert.deepEqual([billing.van.to, by(billing, 'open')], [null, []]);
  }
});

test('whoever always looks away has four when the country is full and one to win back, and whoever always races meets a star every other time', () => {
  const played = (way) => {
    const { billing } = drawnBilling();
    const rooms = [];
    for (let here = { x: 60, z: 5 }; !isBillFull(billing);) {
      const roomId = placeToPlay(billing, DRAWN, here, { way });
      rooms.push(placeAt(billing, roomId).by === 'theirs' ? 'back' : isDoubleBooked(billing, roomId) ? 'booked' : 'quiet');
      takeTurn(billing, DRAWN, roomId);
      here = { x: DRAWN.rooms[roomId].cx, z: DRAWN.rooms[roomId].cz };
    }
    return { rooms, theirs: by(billing, 'theirs').length };
  };
  assert.deepEqual(played('away'), { rooms: ['quiet', 'quiet', 'quiet', 'quiet', 'back'], theirs: 3 });
  assert.deepEqual(played('race'), { rooms: ['booked', 'quiet', 'booked', 'quiet', 'booked'], theirs: 0 });
  assert.equal(played('near').rooms.length, needed);
});

test('the bot goes where its way takes it, does not turn back, and has nowhere to go once five are won', () => {
  const { billing } = drawnBilling();
  takeTurn(billing, DRAWN, 7);
  assert.equal(placeToPlay(null, DRAWN, { x: 0, z: 0 }), null);
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }), 0, 'the nearest, though it is theirs');
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }, { way: 'race' }), 1);
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }, { way: 'away' }), 4);
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }, { way: 'away', bound: 6 }), 6);
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }, { way: 'away', bound: 1 }), 4, 'unless they have come for it since');
  for (const roomId of [0, 1, 2, 3]) takeTurn(billing, DRAWN, roomId);
  assert.equal(placeToPlay(billing, DRAWN, { x: 0, z: 0 }), null);
});

// ---- On a floor -------------------------------------------------------------------

/** Kill all but so many of a room's. */
function leave(sim, roomId, count) {
  for (const monster of monstersIn(sim, roomId).slice(count)) sim.combat.hurt(monster, { amount: 1e6, type: 'blunt', x: monster.x, z: monster.z, bypassGuard: true });
  settle(sim);
}
const kindsIn = (sim, name) => monstersIn(sim, roomIdOf(sim, name)).map(({ kind }) => kind);
/** Nobody dies of what a test takes its time over. */
const safe = (sim) => sim.onBeforeStep(() => { for (const { body } of sim.game.contestants) if (body.alive) Object.assign(body, { hp: 1e5, maxHp: 1e5 }); });
const win = (sim, name) => clearRoom(sim, roomIdOf(sim, name));

test('no floor that is live has one, and nothing of it is in their state', () => {
  const sim = worldSim({ world: { ...newWorld('7'), floor: 12 } });
  assert.equal(sim.game.billing, null);
  assert.ok(!('billing' in snapshotSim(sim).game));
  assert.equal(sim.billing.record(), null);
  assert.ok(sim.billing.opensLast);
  assert.ok(!('billWay' in snapshotSim(sim).ai));
});

test('the van waits at the place nearest their stage from the start, and nothing moves by itself', () => {
  const sim = country();
  const told = heard(sim, 'actWon', 'vanSent', 'vanWaits', 'starEnters', 'crewPutOut');
  assert.equal(sim.game.billing.places.length, Object.keys(ACTS).length);
  assert.deepEqual(vanOf(sim), { at: null, to: KEEPSIDE });
  stepFor(sim, 20);
  assert.deepEqual([vanOf(sim), told], [{ at: null, to: KEEPSIDE }, []]);
});

test('a place won is theirs to answer: they have the next one, with a star and a crew in it', () => {
  const sim = country();
  const told = heard(sim, 'actWon', 'vanSent', 'vanWaits');
  win(sim, BARN);
  assert.deepEqual([whose(sim, BARN), whose(sim, KEEPSIDE)], ['ours', 'theirs']);
  assert.deepEqual(told.map(({ name }) => name), ['actWon', 'actWon', 'vanSent', 'vanWaits']);
  assert.deepEqual(vanOf(sim), { at: KEEPSIDE, to: MILL });
  assert.deepEqual(kindsIn(sim, KEEPSIDE), crewFor(sim.game.billing, roomIdOf(sim, KEEPSIDE)));
  assert.equal(kindsIn(sim, KEEPSIDE).filter((kind) => BOOKED_CREW.stars.includes(kind)).length, 1);
  assert.ok(monstersIn(sim, roomIdOf(sim, KEEPSIDE)).every(({ held }) => held));
  assert.equal(sim.rooms.byId(roomIdOf(sim, KEEPSIDE)).state, 'hold');
});

test('a room that nobody has booked is no turn, and neither is the key room', () => {
  const sim = country(1, { permit: false });
  const before = structuredClone(sim.game.billing);
  win(sim, YARD);
  win(sim, KEY);
  assert.deepEqual(sim.game.billing, before);
});

test('a star walks on once half of a double booked room is beaten, awake, far off and worth its gold', () => {
  const sim = country();
  safe(sim);
  const told = heard(sim, 'starEnters', 'crewPutOut', 'actWon');
  const roomId = roomIdOf(sim, KEEPSIDE);
  enterRoom(sim, roomId);
  assert.deepEqual(sim.game.billing.on, { roomId, booked: true, of: 4, star: null });
  leave(sim, roomId, 3);
  assert.deepEqual(told, [], 'not at one down');
  const { body } = local(sim);
  leave(sim, roomId, 2);
  assert.deepEqual(told, [{ name: 'starEnters', roomId, kind: starOf(sim.game.billing, roomId) }]);
  const star = sim.combat.byId(sim.game.billing.on.star);
  assert.ok(star.alive && !star.held && !star.unpaid && star.roomId === roomId);
  const gapOf = ({ x, z }) => Math.hypot(x - body.x, z - body.z);
  assert.ok(gapOf(star) > 5, `${gapOf(star)} m off`);
  assert.ok(star.attackCooldown > 1, 'it makes its entrance first');
  stepFor(sim, 1);
  assert.equal(told.length, 1, 'once');
  killMonsters(sim, roomId);
  settle(sim);
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
  assert.deepEqual(told.slice(1).map(({ name, by: whom }) => [name, whom]), [['actWon', 'ours'], ['crewPutOut', undefined]]);
  assert.equal(sim.game.billing.on, null);
});

test('it walks on though everybody there fell at one blow, and the room is not cleared without it', () => {
  const sim = country();
  safe(sim);
  const roomId = roomIdOf(sim, KEEPSIDE);
  enterRoom(sim, roomId);
  leave(sim, roomId, 0);
  assert.equal(sim.rooms.byId(roomId).state, 'live');
  assert.deepEqual(kindsIn(sim, KEEPSIDE), [starOf(sim.game.billing, roomId)]);
});

test('with their crew put out no star comes, and the next one after that has its own', () => {
  const sim = country();
  const told = heard(sim, 'starEnters', 'actWon');
  win(sim, KEEPSIDE);
  assert.equal(sim.game.billing.out, 1);
  const quiet = vanOf(sim).to;
  win(sim, quiet);
  assert.equal(told.filter(({ name }) => name === 'starEnters').length, 1);
  assert.deepEqual(placesBy(sim, 'theirs'), []);
  const next = vanOf(sim).to;
  win(sim, next);
  assert.deepEqual(told.filter(({ name }) => name === 'starEnters').map(({ kind }) => kind), [KEEPSIDE, next].map((name) => starOf(sim.game.billing, roomIdOf(sim, name))));
});

test('one of theirs is won back for more gold, pays what a first win pays, and only once', () => {
  const sim = country();
  win(sim, BARN);
  const roomId = roomIdOf(sim, KEEPSIDE);
  const paid = heard(sim, 'roomPaid');
  assert.equal(sim.rooms.byId(roomId).clears, 0);
  enterRoom(sim, roomId);
  assert.ok(sim.game.billing.on.star !== null && !sim.game.billing.on.booked);
  const drawn = kindsIn(sim, KEEPSIDE).map((kind) => LIVE_MONSTERS[kind].gold ?? null);
  killMonsters(sim, roomId);
  settle(sim);
  assert.equal(whose(sim, KEEPSIDE), 'ours');
  assert.equal(sim.rooms.byId(roomId).clears, 1);
  assert.equal(paid.length, 1);
  assert.ok(paid[0].gold > BILLING_TUNING.back, `${paid[0].gold} gold with ${JSON.stringify(drawn)}`);
  assert.deepEqual(placesBy(sim, 'theirs'), [MILL], 'winning one back is a turn too');
});

test('whoever falls there loses the fight and no more: it is open, the van waits, and the star comes on again', () => {
  const sim = country();
  const roomId = roomIdOf(sim, KEEPSIDE);
  const before = structuredClone(sim.game.billing);
  enterRoom(sim, roomId);
  leave(sim, roomId, 2);
  assert.ok(sim.game.billing.on.star);
  sim.rooms.reset(roomId);
  assert.deepEqual(sim.game.billing, before);
  assert.equal(monstersIn(sim, roomId).length, 4, 'with nobody of theirs left behind');
  const told = heard(sim, 'starEnters');
  safe(sim);
  enterRoom(sim, roomId);
  leave(sim, roomId, 2);
  assert.equal(told.length, 1);
});

test('and so does whoever walks out, of a place that is theirs as well', () => {
  const sim = country();
  win(sim, BARN);
  const before = structuredClone(sim.game.billing);
  for (const name of [KEEPSIDE, MILL]) {
    const roomId = roomIdOf(sim, name);
    enterRoom(sim, roomId);
    leave(sim, roomId, 1);
    sim.rooms.backOut(roomId, sim.game.contestants);
    assert.deepEqual(sim.game.billing, before, name);
    assert.equal(monstersIn(sim, roomId).length, 4);
  }
  assert.equal(kindsIn(sim, KEEPSIDE).filter((kind) => BOOKED_CREW.stars.includes(kind)).length, 1);
});

test('two in two places: the one they came for is not taken from under the other, who meets the star there', () => {
  const sim = country();
  const [first, second] = [roomIdOf(sim, BARN), roomIdOf(sim, KEEPSIDE)];
  enterRoom(sim, first);
  const { cx, cz } = sim.floor.dungeon.rooms[second];
  const other = joinAt(sim, 'contestant-2', cx, cz);
  killMonsters(sim, first);
  settle(sim);
  assert.deepEqual([whose(sim, BARN), whose(sim, KEEPSIDE)], ['ours', 'open']);
  assert.deepEqual(vanOf(sim), { at: null, to: KEEPSIDE });
  settle(sim);
  assert.equal(sim.rooms.byId(second).state, 'live');
  assert.ok(sim.game.billing.on.booked && other.body.alive);
});

// ---- Saves ------------------------------------------------------------------------

test('a save holds whose each place is, where the van goes and what their crew has to sit out', () => {
  const sim = country();
  win(sim, BARN);
  win(sim, MILL);
  const { world } = saveOf(sim);
  assert.deepEqual([world.billing.van, world.billing.out, world.billing.turn], [{ at: KEEPSIDE, to: vanOf(sim).to }, 1, 2]);
  assert.deepEqual(readSave(JSON.parse(JSON.stringify(world))).billing, world.billing);
  const again = backAgain(sim);
  assert.deepEqual(again.game.billing, sim.game.billing);
  assert.deepEqual(kindsIn(again, KEEPSIDE), kindsIn(sim, KEEPSIDE));
  assert.equal(hashSim(again), hashSim(backAgain(sim)), 'the same each time');
  // And both go on alike.
  for (const each of [sim, again]) win(each, LOWER);
  assert.deepEqual(again.game.billing, sim.game.billing);
});

test('one made before a fight, by whoever drops out of it, has nothing of the fight', () => {
  const sim = country();
  enterRoom(sim, roomIdOf(sim, KEEPSIDE));
  const again = backAgain(sim);
  assert.equal(again.game.billing.on, null);
  assert.deepEqual([vanOf(again), placesBy(again, 'open').length], [{ at: null, to: KEEPSIDE }, 8]);
});

test('a world with no word of it has what is cleared as won, and one that is wrong is put right', () => {
  const sim = country();
  win(sim, BARN);
  const { world, members } = saveOf(sim);
  const { billing, ...old } = world;
  const from = (changed) => backAgain(sim, { world: { ...old, ...changed }, members });
  const without = from({});
  assert.deepEqual([placesBy(without, 'ours'), placesBy(without, 'theirs'), vanOf(without).to], [[BARN], [], KEEPSIDE]);
  assert.equal(without.game.billing.turn, 1);
  const wrong = from({
    billing: { places: [{ room: BARN, by: 'theirs' }, { room: 'Nowhere', by: 'theirs' }, { room: MILL, by: 'theirs' }], van: { at: 'Nowhere', to: BARN }, out: 9, turn: 1 },
  });
  assert.deepEqual([whose(wrong, BARN), whose(wrong, MILL)], ['ours', 'theirs']);
  assert.deepEqual([vanOf(wrong), wrong.game.billing.out], [{ at: null, to: KEEPSIDE }, 1]);
  for (const broken of [{ places: [], van: null, out: 0, turn: 0 }, { places: [{ room: BARN, by: 'nobody' }], van: { at: null, to: null }, out: 0, turn: 0 }, 3]) {
    assert.equal(readSave({ ...world, billing: broken }), null);
  }
});

// ---- The way to the stage ------------------------------------------------------------

test('neither the key nor the way to it is any use before five places', () => {
  const sim = country(1, { permit: false });
  const told = heard(sim, 'doorLocked', 'doorUnlocked');
  win(sim, KEY);
  const stage = roomIdOf(sim, STAGE);
  openDoorOf(sim, stage); // It has the key.
  assert.ok(sim.game.hasKey);
  assert.deepEqual(told.map(({ name }) => name), ['doorLocked']);
  for (const name of [BARN, LOWER, FLOCK, BEANS]) win(sim, name);
  openDoorOf(sim, stage);
  assert.equal(told.at(-1).name, 'doorLocked', 'nor at four');
  win(sim, sim.game.billing.van.to === null ? placesBy(sim, 'theirs')[0] : vanOf(sim).to);
  openDoorOf(sim, stage);
  assert.equal(told.at(-1).name, 'doorUnlocked');
});

test('where the key room is shut by a permit, five places open that, however they were won', () => {
  const sim = country();
  const isShut = () => Boolean(sim.rooms.byId(roomIdOf(sim, KEY)).shut);
  for (const name of [BARN, LOWER, FLOCK, BEANS]) win(sim, name);
  assert.ok(isShut());
  win(sim, placesBy(sim, 'theirs')[0]);
  assert.equal(placesWon(sim.game.billing), needed);
  assert.ok(!isShut());
});

test('a start at the boss\'s door has five places won, the rest as they would be, and the key', () => {
  const sim = country();
  sim.billing.winForStart();
  assert.equal(placesWon(sim.game.billing), needed);
  assert.ok(placesBy(sim, 'ours').every((name) => sim.rooms.byId(roomIdOf(sim, name)).state === 'cleared'));
  for (const name of placesBy(sim, 'theirs')) assert.deepEqual(kindsIn(sim, name), crewFor(sim.game.billing, roomIdOf(sim, name)));
});

// ---- The last fight -----------------------------------------------------------------

const HEADED = [[FLOCK, 'flock'], [MILL, 'mill'], [BEANS, 'bean']];
/** In the last room with the boss, with these headliners on one side or the other. The rest of what counts is won. */
function lastFight(sides, count = 1) {
  const sim = country(count, { permit: false });
  safe(sim);
  const others = [LOWER, KEEPSIDE, MAKESHIFT, BARN, CASTLE].map((name) => [name, 'ours']);
  stand(sim, [...others, ...HEADED.map(([name, act]) => [name, sides[act] ?? 'open'])]);
  sim.game.hasKey = true;
  const roomId = roomIdOf(sim, STAGE);
  enterRoom(sim, roomId);
  const boss = monstersIn(sim, roomId).find((monster) => monster.boss);
  const { cx, cz } = sim.floor.dungeon.rooms[roomId];
  sim.game.contestants.forEach(({ body }, i) => body.setPosition(cx - 6 + i * 2, cz + 4, 0));
  Object.assign(boss, { x: cx + 4, z: cz - 3, maxHp: 1e6, hp: 1e6 });
  /** So many seconds, with the boss Stunned all the while: this is about what is done to it. */
  const pass = (seconds) => {
    for (let i = 0; i < seconds * 60; i += 1) {
      sim.combat.applyStatus(boss, 'stunned', 1);
      sim.game.step();
    }
  };
  return { sim, boss, roomId, pass, told: heard(sim, 'headlinerWorked') };
}

test('a headliner that nobody has stays at home, and what each did is let go with the fight', () => {
  const { sim, pass, told, roomId } = lastFight({});
  assert.deepEqual(sim.game.billing.last.due, { flock: null, mill: null, bean: null });
  pass(30);
  assert.deepEqual(told, []);
  sim.rooms.reset(roomId);
  assert.equal(sim.game.billing.last, null);
});

test('the Flock runs through the room and hits the boss, for the contestants', () => {
  const { sim, pass, boss, told } = lastFight({ flock: 'ours' });
  const { first, lit, record } = HEADLINER_TUNING.flock.ours;
  pass(first + 0.1);
  assert.deepEqual(told.map(({ act, by: whom, seconds }) => [act, whom, seconds]), [['flock', 'ours', lit]]);
  assert.ok(sim.fields.zones.length > 3 && sim.fields.zones.every(({ harmless }) => harmless), 'its way is drawn, and hurts nobody');
  const hits = heard(sim, 'hit').filter(Boolean);
  const { hp } = boss;
  pass(lit + 2.5);
  assert.ok(boss.hp <= hp - record.effects[0].amount * 0.5, `${hp} to ${boss.hp}`);
  assert.equal(sim.fields.projectiles.length, 0);
  assert.ok(hits.every(({ targetId }) => targetId !== local(sim).id));
});

test('and for him along a lane that is lit for longer, which whoever steps out of is missed by', () => {
  for (const stepsOut of [false, true]) {
    const { sim, pass } = lastFight({ flock: 'theirs' });
    const { body } = local(sim);
    const { first, lit } = HEADLINER_TUNING.flock.theirs;
    const struck = heard(sim, 'contestantHit');
    pass(first + 0.1);
    const { dirX, dirZ, x, z } = sim.game.billing.last.run;
    assert.ok(Math.abs((body.x - x) * dirZ - (body.z - z) * dirX) < 1.5, 'it is lit through whoever it is for');
    const { cx, cz } = sim.floor.dungeon.rooms[roomIdOf(sim, STAGE)];
    const side = Math.sign((cx - body.x) * dirZ + (cz - body.z) * -dirX) || 1;
    if (stepsOut) body.moveTo(body.x + dirZ * side * 3.2, body.z - dirX * side * 3.2);
    struck.length = 0;
    pass(lit + 3);
    assert.equal(struck.some(({ sourceId }) => sourceId === 'flock'), !stepsOut);
  }
});

test('the Mill turns with the boss on it and sets him down in the light', () => {
  const { sim, pass, boss, told } = lastFight({ mill: 'ours' });
  const { first, lit, turns } = HEADLINER_TUNING.mill.ours;
  pass(first + 0.1);
  assert.equal(told[0].act, 'mill');
  const { spot } = sim.game.billing.last.round;
  const before = { x: boss.x, z: boss.z, hp: boss.hp };
  assert.ok(Math.hypot(spot.x - boss.x, spot.z - boss.z) > 3);
  pass(lit + turns + 0.2);
  assert.equal(sim.game.billing.last.round, null);
  assert.ok(Math.hypot(before.x - boss.x, before.z - boss.z) > 1.5, 'he has been taken round');
  assert.ok(boss.hp < before.hp, `the light has found him: ${boss.x}, ${boss.z} for ${JSON.stringify(spot)}`);
});

test('and with a contestant on it for him, slower, and whoever walks off it is let alone', () => {
  const { ours, theirs } = HEADLINER_TUNING.mill;
  assert.ok(theirs.turns > ours.turns && theirs.lit > ours.lit);
  for (const walksOff of [false, true]) {
    const { sim, pass } = lastFight({ mill: 'theirs' });
    const { body } = local(sim);
    const struck = heard(sim, 'contestantHit');
    pass(theirs.first + 0.1);
    const { round } = sim.game.billing.last;
    const { spot, radius } = round;
    const away = Math.hypot(body.x - round.x, body.z - round.z) || 1;
    if (walksOff) body.moveTo(round.x + ((body.x - round.x) / away) * (radius + 1), round.z + ((body.z - round.z) / away) * (radius + 1));
    struck.length = 0;
    pass(theirs.lit + theirs.turns + 0.2);
    assert.equal(struck.some(({ sourceId }) => sourceId === 'mill'), !walksOff, JSON.stringify([body.x, body.z, spot]));
    if (!walksOff) assert.ok(Math.hypot(body.x - spot.x, body.z - spot.z) < 2.5);
  }
});

test('the Bean drops two Healing Potions, as he loses Health', () => {
  const { sim, pass, boss, told } = lastFight({ bean: 'ours' });
  const dropped = heard(sim, 'itemDropped');
  for (const share of [0.69, 0.5, 0.34, 0.1]) {
    boss.hp = boss.maxHp * share;
    pass(0.2);
  }
  assert.deepEqual(dropped.map(({ itemId }) => itemId), ['healing_potion', 'healing_potion']);
  assert.equal(told.length, 2);
});

test('and confetti for him, which Slows whoever stays in it and hurts nobody', () => {
  const { sim, pass, told } = lastFight({ bean: 'theirs' });
  const { first, record } = HEADLINER_TUNING.bean.theirs;
  const struck = heard(sim, 'contestantHit');
  pass(first + 0.1);
  assert.equal(told[0].act, 'bean');
  struck.length = 0;
  pass(record.shape.delay + 0.3);
  assert.ok(local(sim).body.slowed || local(sim).body.statuses.slowed, 'slowed');
  assert.ok(struck.every(({ sourceId }) => sourceId !== 'bean'));
});

// ---- What is told ----------------------------------------------------------------

/** For whoever has spent what a level gives. */
const objective = (sim) => {
  const facts = objectiveFacts(sim);
  return objectiveOf({ ...facts, contestants: facts.contestants.map((each) => ({ ...each, unspent: 0, parcels: 0, offers: 0, contract: null })) });
};

test('the objective says how many are won and where they go next, then where the key is, and then the stage', () => {
  const sim = country();
  win(sim, YARD); // Whoever has begun is told of no desk.
  assert.equal(objective(sim).text, 'Win places. You have 0 of 5. They go to Keepside Green next');
  win(sim, KEEPSIDE);
  assert.equal(objective(sim).text, 'Win places. You have 1 of 5. Their crew sits this one out');
  stand(sim, [...[LOWER, BARN, MILL, FLOCK].map((name) => [name, 'ours']), ...[MAKESHIFT, BEANS, CASTLE].map((name) => [name, 'theirs'])]);
  assert.equal(objective(sim).text, 'Your places are won. Somebody backstage has the key', 'Keepside is one more');
  const four = country();
  stand(four, [...[LOWER, BARN, MILL, FLOCK].map((name) => [name, 'ours']), ...[KEEPSIDE, MAKESHIFT, BEANS, CASTLE].map((name) => [name, 'theirs'])]);
  assert.equal(objective(four).id, 'places');
  assert.equal(objective(four).text, 'Win a place back from them. You have 4 of 5');
  assert.ok(objective(four).target);
});

test('the map has every place from the start, whose each is, the headliners and where the van goes', () => {
  const sim = country();
  const shown = () => {
    const { interactables: { doors, stairs }, dungeon } = sim.floor;
    return mapOf({ dungeon, rooms: sim.rooms.rooms, doors, stairs, hasKey: false, shortcuts: sim.shortcuts.shortcuts, billing: sim.game.billing });
  };
  const at = (name) => shown().rooms.find(({ id }) => id === roomIdOf(sim, name));
  assert.equal(shown().rooms.filter(({ place }) => place).length, 8, 'the Castle too, which has walls');
  assert.deepEqual(shown().rooms.filter(({ place }) => place?.headliner).map(({ id }) => nameOf(sim, id)).sort(), [FLOCK, MILL, BEANS].sort());
  assert.deepEqual([at(KEEPSIDE).mark, at(KEEPSIDE).name], ['van', `${KEEPSIDE}, next for them`]);
  const { cx, cz } = sim.floor.dungeon.rooms[roomIdOf(sim, KEEPSIDE)];
  assert.deepEqual(shown().van.to, { x: cx, z: cz });
  win(sim, BARN);
  assert.deepEqual([at(BARN).mark, at(BARN).look], ['tick', 'cleared']);
  assert.deepEqual([at(KEEPSIDE).mark, at(KEEPSIDE).look], ['balloons', 'theirs'], 'by its shape, and not by its colour alone');
  assert.deepEqual(shown().van.from, { x: cx, z: cz });
  assert.ok(!('van' in mapOf({ dungeon: sim.floor.dungeon, rooms: [], doors: [], stairs: null, hasKey: false })));
});

test('every name of it is short enough, and no other thing in the game has it', () => {
  for (const [id, { name, does }] of Object.entries(HEADLINERS)) {
    assert.ok(name.length <= 26, name);
    assert.ok(does.length < 90);
    assert.equal(recordById(id) ?? moveById(id) ?? null, null, `${id} is something else already`);
  }
  for (const kind of [...BOOKED_CREW.stars, ...BOOKED_CREW.crew]) assert.ok(LIVE_MONSTERS[kind], kind);
  assert.ok(BOOKED_CREW.crew.every((kind) => !BOOKED_CREW.stars.includes(kind)), 'a star is known by its kind');
});
