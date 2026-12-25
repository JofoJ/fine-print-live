// Who comes to the last fight of Floor 9, by what was done for them on the way, and what each does there.

import test from 'node:test';
import assert from 'node:assert/strict';
import { HAVEN_STANDS } from '../../src/game/content/live/people/lesserHaven.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { NEIGHBOUR_TUNING } from '../../src/game/neighbours.js';
import { writeRecord } from '../../src/game/record.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { CLAUSE_LINES } from '../../src/shell/clauseLines.js';
import { cameFor } from '../../src/shell/showLines.js';
import { MEMBERS, enterRoom, local, monstersIn, openPermits, stepFor } from './helpers.mjs';

const entryOf = (does) => HAVEN_STANDS.find((stand) => stand.does === does).record;

/** The last fight, just begun, with whoever does one of these in the record. Nothing the boss does hurts anybody. */
function lastFight(...with_) {
  const sim = createSim({ seed: 'neighbours', floor: 9 });
  for (const does of with_) writeRecord(sim.game, entryOf(does));
  const came = [];
  sim.game.events.on('neighbourCame', (event) => came.push(event.does));
  openPermits(sim);
  const room = sim.floor.dungeon.exitRoomId;
  sim.game.hasKey = true;
  enterRoom(sim, room);
  const [boss] = monstersIn(sim, room);
  const { body } = local(sim);
  body.hurtInvuln = 1e6;
  return { sim, room, boss, body, came };
}
const cut = (sim, target, amount) => sim.combat.hurt(target, { amount, type: 'blunt', x: 0, z: 1, source: null, bypassGuard: true, dot: true });
/** A blow that nobody gets up from by themselves. */
const fell = (sim, body) => {
  body.hurtInvuln = 0;
  sim.combat.hurt(body, { amount: 1e5, type: 'blunt', x: 0, z: 1, source: null });
};
const downTo = (sim, boss, share) => { boss.hp = Math.ceil(boss.maxHp * share) + 1; cut(sim, boss, 2); sim.game.step(); };

test('each stand does something of its own, and Clause has a line for it', () => {
  const does = HAVEN_STANDS.map((stand) => stand.does);
  assert.equal(new Set(does).size, HAVEN_STANDS.length);
  for (const id of does) assert.ok(CLAUSE_LINES[`neighbour.${id}`]?.length > 0, id);
});

test('nobody comes for a contestant who did nothing for anybody', () => {
  const { sim, came, body } = lastFight();
  assert.deepEqual(sim.neighbours.snapshot().fight.here, []);
  fell(sim, body);
  assert.equal(body.alive, false);
  assert.deepEqual(came, []);
});

test('the cart takes up the first to go down, once a fight', () => {
  const { sim, came, body } = lastFight('cart');
  fell(sim, body);
  assert.ok(body.alive);
  assert.equal(body.hp, Math.round(body.maxHp * NEIGHBOUR_TUNING.cart.share));
  assert.deepEqual(came, ['cart']);
  fell(sim, body);
  assert.equal(body.alive, false);
});

test('the cart says who was put on the cart, and Clause names that one to everybody', () => {
  const sim = createSim({ seed: 'neighbours', floor: 9, contestants: MEMBERS.slice(0, 2).map(({ name, race, look }) => ({ name, race, look })), local: 1 });
  writeRecord(sim.game, entryOf('cart'));
  const came = [];
  sim.game.events.on('neighbourCame', (event) => came.push(event));
  openPermits(sim);
  sim.game.hasKey = true;
  enterRoom(sim, sim.floor.dungeon.exitRoomId);
  const [ana, dov] = sim.game.contestants;
  ana.body.setPosition(dov.body.x, dov.body.z, 0);
  fell(sim, ana.body);
  assert.ok(ana.body.alive);
  assert.deepEqual(came.map(({ does, id }) => [does, id]), [['cart', ana.id]]);
  assert.deepEqual(cameFor(came[0], sim.game.contestants), { name: 'Ana' });
  assert.deepEqual(cameFor({ does: 'town' }, sim.game.contestants), {}, 'the others come for nobody in particular');
});

test('the town is heard at each quarter of the boss\'s Health, and mends whoever stands', () => {
  const { sim, came, body, boss } = lastFight('town');
  body.hp = 1;
  downTo(sim, boss, 0.75);
  assert.deepEqual(came, ['town']);
  stepFor(sim, NEIGHBOUR_TUNING.town.seconds + 0.2);
  assert.ok(body.hp >= Math.floor(body.maxHp * NEIGHBOUR_TUNING.town.share));
  downTo(sim, boss, 0.2);
  assert.equal(came.length, 3, 'a blow past two quarters is cheered twice');
});

test('the bell stops the boss in what it was doing, and never in its signature', () => {
  const { sim, came, boss } = lastFight('bell');
  stepFor(sim, NEIGHBOUR_TUNING.bell.first + 0.1);
  assert.deepEqual(came, ['bell']);
  assert.ok(hasStatus(boss, 'stunned'));
  stepFor(sim, NEIGHBOUR_TUNING.bell.seconds + 0.2);
  assert.ok(!hasStatus(boss, 'stunned'));
  // Half its Health gone, and it comes to its signature by itself. The bell is due all the while.
  const { signature } = LIVE_MONSTERS.the_undersigned;
  downTo(sim, boss, 0.5);
  const seen = new Set();
  const isAtIt = () => boss.move === signature && ['windup', 'swing'].includes(boss.state);
  for (let i = 0; i < 60 * 12 && !(seen.has('swing') && !isAtIt()); i += 1) {
    sim.neighbours.fight.bellIn = 0;
    sim.game.step();
    if (!isAtIt()) continue;
    seen.add(boss.state);
    assert.deepEqual(came, ['bell'], `rung in the ${boss.state} of its signature`);
    assert.ok(!hasStatus(boss, 'stunned'));
  }
  assert.deepEqual([...seen], ['windup', 'swing'], 'the signature lands');
  assert.deepEqual(came, ['bell', 'bell'], 'and then it rings');
});

test('the bridge holds back one of each that the boss sends for, and the hedge holds those that come', () => {
  const pair = ['distressed_chair', 'distressed_chair'];
  for (const [who, left] of [[[], 2], [['bridge'], 1]]) {
    const { sim, boss } = lastFight(...who);
    assert.equal(sim.neighbours.letPast(boss, pair).length, left);
    assert.equal(sim.neighbours.letPast(boss, ['bailiff']).length, left - 1);
  }
  const { sim, room, boss } = lastFight('hedge');
  assert.equal(sim.neighbours.letPast(boss, pair).length, 2);
  sim.floor.enemies.spawnEnemy('distressed_chair', { x: boss.x + 3, z: boss.z, roomId: room, unpaid: true });
  const chair = monstersIn(sim, room).find(({ kind }) => kind === 'distressed_chair');
  sim.game.step();
  assert.ok(hasStatus(chair, 'stunned'));
});

test('once the lease is being read out, from half Health on, every blow on the boss counts for more', () => {
  const dealt = (...who) => {
    const { sim, boss, body } = lastFight(...who);
    downTo(sim, boss, 0.45);
    boss.statuses = {};
    const before = boss.hp;
    sim.combat.hurt(boss, { amount: 100, type: 'blunt', x: 0, z: 1, source: body, bypassGuard: true });
    return before - boss.hp;
  };
  assert.ok(Math.abs(dealt('lease') / dealt() - NEIGHBOUR_TUNING.lease.dealt) < 0.02);
});

test('they come afresh to a fight that begins again, and are part of the state', () => {
  const { sim, room, body } = lastFight('cart', 'bell');
  const before = hashSim(sim);
  fell(sim, body);
  assert.equal(sim.neighbours.fight.cart, false);
  assert.notEqual(hashSim(sim), before);
  sim.rooms.reset(room);
  assert.equal(sim.neighbours.fight, null);
});

test('they come to that fight and to no other', () => {
  const sim = createSim({ seed: 'neighbours', floor: 9 });
  for (const { record } of HAVEN_STANDS) writeRecord(sim.game, record);
  enterRoom(sim, sim.floor.dungeon.rooms.find(({ role }) => role === 'combat').id);
  assert.equal(sim.neighbours.fight, null);
});
