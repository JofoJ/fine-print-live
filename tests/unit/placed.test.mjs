import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { ITEMS } from '../../src/game/content/index.js';
import { PLACED, lobProblem } from '../../src/game/placed.js';
import { hashSim } from '../../src/game/stateHash.js';
import { floorSim, inwardOf, joinAt, killMonsters, local, monstersIn, openDoorOf, send, stepFor } from './helpers.mjs';

const EVERY = Object.values(ITEMS).filter(({ live, use }) => live && use === 'placed').map(({ id }) => id);

/** A sealed room on hold, its contestant at the doorway with three of each. `at(depth, aside)` is a point in it. */
function setup() {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  const { dungeon } = sim.floor;
  const roomId = dungeon.rooms.find(({ id, kind }) => kind === 'sealed' && id !== dungeon.exitRoomId).id;
  changeSheet(me.body.ctx, me, { ...me.sheet, items: Object.fromEntries(EVERY.map((id) => [id, 3])) });
  const door = openDoorOf(sim, roomId);
  const inward = inwardOf(sim, door);
  const at = (depth, aside = 0) => ({ x: door.x + inward.x * depth + inward.z * aside, z: door.z + inward.z * depth + inward.x * aside });
  const seen = [];
  for (const type of ['itemPlaced', 'placedTriggered', 'placedEnded']) sim.game.events.on(type, (payload) => seen.push([type, payload]));
  const lob = (itemId, spot = at(2)) => send(sim, { type: 'lob', itemId, ...spot }).reason ?? 'done';
  /** Walk in with the room emptied but for `left` monsters, Stunned at the far end, and nothing to hurt anyone. */
  const goIn = (left = 1, spot = at(0.6)) => {
    const monsters = monstersIn(sim, roomId);
    for (const monster of monsters.slice(left)) { sim.floor.enemies.enemies.delete(monster.id); sim.combat.targets.delete(monster.id); }
    for (const [i, monster] of monsters.slice(0, left).entries()) Object.assign(monster, { ...at(7, i), hp: 9999, maxHp: 9999 });
    for (const monster of monsters.slice(0, left)) sim.combat.applyStatus(monster, 'stunned', 600);
    me.body.setPosition(spot.x, spot.z);
    sim.game.step();
    assert.equal(sim.rooms.byId(roomId).state, 'live');
    return monsters.slice(0, left);
  };
  return { sim, me, roomId, door, at, lob, goIn, seen };
}

test('everything that is placed has its work', () => {
  assert.deepEqual(EVERY.sort(), Object.keys(PLACED).filter((id) => id !== 'washing_line').sort()); // That one is the Big Crane's to set down.
});

test('a lob lands in a room on hold, is used up, and is seen in the state', () => {
  const { sim, me, roomId, at, lob, seen } = setup();
  const before = hashSim(sim);
  assert.equal(lob('explosive_rune'), 'done');
  assert.equal(me.sheet.items.explosive_rune, 2);
  assert.deepEqual(sim.placedIn(roomId), [{ itemId: 'explosive_rune' }]);
  const [{ x, z, ownerId }] = sim.placed.inRoom(roomId);
  assert.deepEqual([{ x, z }, ownerId, seen[0][0]], [at(2), 'c1', 'itemPlaced']);
  assert.notEqual(hashSim(sim), before);
});

test('from anywhere along the edge of open ground a lob goes as far as it does through a doorway', () => {
  const sim = floorSim({ floor: 3 });
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { war_banner: 1 } });
  const [door] = sim.floor.interactables.doors.filter(({ edge }) => edge).sort((a, b) => b.width - a.width);
  const inward = inwardOf(sim, door);
  const at = (depth, aside) => ({ x: door.x + inward.x * depth + Math.abs(inward.z) * aside, z: door.z + inward.z * depth + Math.abs(inward.x) * aside });
  assert.ok(door.width > 12);
  for (const aside of [-1, 0, 1].map((way) => way * (door.width / 2 - 2))) {
    const from = at(-0.6, aside);
    me.body.setPosition(from.x, from.z);
    const problem = (depth) => lobProblem(me.body.ctx, me, { itemId: 'war_banner', ...at(depth, aside) });
    assert.ok([1, 1.5, 2, 2.5, 3].some((depth) => problem(depth) === null), `${aside}: ${problem(2)}`);
    assert.equal(problem(4.1), 'too_far');
  }
});

test('a lob that cannot be is refused for its reason, and nothing is used up', () => {
  const { sim, me, at, lob } = setup();
  const { items } = me.sheet;
  assert.equal(lob('no_such_item'), 'none');
  assert.equal(lob(undefined), 'none');
  assert.equal(lob('war_banner', at(4.1)), 'too_far');
  assert.equal(lob('war_banner', at(-1.2)), 'outside');
  assert.equal(lob('war_banner', { x: 'here', z: null }), 'outside');
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { ...items, throwing_knife: 1 } });
  assert.equal(lob('throwing_knife'), 'not_placed');
  assert.equal(lob('war_banner'), 'done');
  assert.equal(lob('fruit_basket', at(2.5)), 'blocked');
  const back = at(-3.1);
  me.body.setPosition(back.x, back.z);
  assert.equal(lobProblem(me.body.ctx, me, { itemId: 'fruit_basket', ...at(2) }), 'no_door');
  assert.deepEqual(me.sheet.items, { ...items, throwing_knife: 1, war_banner: 2 });
  assert.equal(sim.placed.items.length, 1);
});

test('nothing happens and no time runs while the room is on hold', () => {
  const { sim, roomId, at, lob } = setup();
  lob('explosive_rune');
  lob('decoy_hologram', at(3.4));
  Object.assign(monstersIn(sim, roomId)[0], at(2.3));
  stepFor(sim, 20);
  assert.deepEqual(sim.placed.items.map(({ timeLeft, fuse }) => [timeLeft, fuse]), [[null, null], [20, null]]);
});

test('a rune waits for a monster, warns, and burns everyone near, whoever threw it', () => {
  const { sim, me, at, lob, goIn, seen } = setup();
  lob('explosive_rune', at(3));
  const [monster] = goIn();
  const far = joinAt(sim, 'c2', ...Object.values(at(3, 2.6)));
  me.body.setPosition(...Object.values(at(3, 1.2)));
  stepFor(sim, 1);
  assert.equal(sim.placed.items.length, 1, 'a contestant does not set it off');
  Object.assign(monster, at(3.6));
  const hp = [me.body.hp, far.body.hp];
  sim.game.step();
  assert.equal(seen.at(-1)[0], 'placedTriggered');
  stepFor(sim, 0.3);
  assert.equal(monster.hp, 9999, 'not before its 0.4 s are up');
  stepFor(sim, 0.2);
  assert.ok(monster.hp <= 9999 - 30, String(monster.hp));
  assert.ok(me.body.hp < hp[0]);
  assert.equal(far.body.hp, hp[1], '2.6 m off');
  assert.equal(sim.placed.items.length, 0);
});

test('a stasis plate holds the first to step on it, friend or foe, once', () => {
  const { sim, me, at, lob, goIn } = setup();
  lob('stasis_plate');
  goIn();
  me.body.setPosition(...Object.values(at(2)));
  sim.game.step();
  assert.ok(me.body.statuses.stunned.time > 2.9);
  assert.equal(sim.placed.items.length, 0);
});

test('a puddle soaks and slows three steps onto it, and standing in it is one', () => {
  const { sim, me, at, lob, goIn } = setup();
  lob('bottled_puddle');
  goIn();
  for (const left of [2, 1, 0]) {
    me.body.setPosition(...Object.values(at(2)));
    stepFor(sim, 0.2);
    assert.equal(sim.placed.items[0]?.charges ?? 0, left);
    assert.ok(me.body.statuses.soaked && me.body.slowed > 1.7);
    me.body.setPosition(...Object.values(at(4)));
    sim.game.step();
  }
  assert.equal(sim.placed.items.length, 0);
});

test('a decoy draws the monsters near it for 20 s, and is never hurt', () => {
  const { sim, me, at, lob, goIn } = setup();
  lob('decoy_hologram', at(3, 1));
  const [monster] = goIn();
  sim.combat.clearStatuses(monster);
  Object.assign(monster, at(5, 1));
  me.body.setPosition(...Object.values(at(0.8, -1)));
  stepFor(sim, 6);
  const [decoy] = sim.placed.items;
  const gap = Math.hypot(monster.x - decoy.x, monster.z - decoy.z);
  assert.ok(gap < 3.2, `it stays by the decoy: ${gap}`);
  assert.equal(me.body.hp, me.body.maxHp);
  me.body.hurtInvuln = 60;
  stepFor(sim, 14.1);
  assert.equal(sim.placed.items.length, 0);
});

test('monsters do not cross a line of chalk, contestants do, and it leaves no trace', () => {
  const { sim, me, at, lob, goIn, door } = setup();
  const cells = () => [...sim.floor.navGrid.blocked].join('');
  const [colliders, grid] = [sim.collision.colliders.length, cells()];
  lob('warding_chalk', at(2));
  assert.notEqual(cells(), grid);
  const [monster] = goIn();
  const line = sim.collision.colliders.find(({ stops, tag }) => stops && tag?.startsWith('placed-'));
  assert.equal(line.halfX > line.halfZ, door.orientation !== 'vertical', 'it runs along the doorway');
  const across = [at(1), at(3)];
  assert.ok(sim.collision.firstHit(...across, { as: 'monster' }));
  for (const as of ['contestant', 'effect']) assert.equal(sim.collision.firstHit(...across, { as }), null);
  me.body.hurtInvuln = 60;
  assert.ok(monster.alive);
  stepFor(sim, 30.1);
  assert.equal(sim.placed.items.length, 0);
  // The Curtain and the doors of the live room are other colliders than there were on hold.
  assert.equal(cells(), grid);
  assert.ok(sim.collision.colliders.every(({ tag }) => !tag?.startsWith?.('placed-')));
  assert.ok(colliders > 0);
});

test('a summoning circle brings the others to the first who steps on it', () => {
  const { sim, at, lob, goIn } = setup();
  lob('summoning_circle', at(3));
  const monsters = goIn(3);
  Object.assign(monsters[0], at(3));
  Object.assign(monsters[1], at(6, 0.6));
  Object.assign(monsters[2], at(5, -0.8));
  stepFor(sim, 0.7);
  const [{ x, z }] = [at(3)];
  for (const { id, x: mx, z: mz } of monsters) assert.ok(Math.hypot(mx - x, mz - z) < 1.7, `${id}: ${Math.hypot(mx - x, mz - z)}`);
  assert.equal(sim.placed.items.length, 0);
});

test('a fruit basket feeds only the hurt, three times', () => {
  const { sim, me, at, lob, goIn } = setup();
  lob('fruit_basket');
  goIn();
  me.body.setPosition(...Object.values(at(2)));
  sim.game.step();
  assert.equal(sim.placed.items[0].charges, 3, 'nobody hungry');
  me.body.hp = 10;
  sim.game.step();
  assert.equal(me.body.hp, 35);
  assert.equal(sim.placed.items[0].charges, 2);
});

test('a banner shields whoever stands by it, for 6 s more', () => {
  const { sim, me, at, lob, goIn } = setup();
  lob('war_banner');
  goIn();
  stepFor(sim, 0.6);
  assert.ok(me.body.statuses.shielded.time > 5.3);
  me.body.setPosition(...Object.values(at(6.5)));
  stepFor(sim, 5);
  assert.ok(me.body.statuses.shielded);
  stepFor(sim, 1.3);
  assert.equal(me.body.statuses.shielded, undefined);
});

test('a clear, a death and a new floor each take what is placed away', () => {
  const cleared = setup();
  cleared.lob('war_banner');
  cleared.goIn();
  for (let i = 0; i < 5; i += 1) { killMonsters(cleared.sim, cleared.roomId); cleared.sim.game.step(); }
  assert.equal(cleared.sim.rooms.byId(cleared.roomId).state, 'cleared');
  assert.deepEqual(cleared.sim.placedIn(cleared.roomId), []);

  const died = setup();
  died.lob('warding_chalk');
  died.goIn();
  died.sim.combat.hurt(died.me.body, { amount: 9999, type: 'blunt', x: 0, z: 0 });
  stepFor(died.sim, 4.2);
  assert.deepEqual(died.sim.placedIn(died.roomId), []);
  assert.equal(died.me.sheet.items.warding_chalk, 2, 'and it is not given back');

  const left = setup();
  left.lob('warding_chalk');
  left.sim.restartFloor();
  assert.equal(left.sim.placed.items.length, 0);
});

test('the same lobs give the same state', () => {
  const play = () => {
    const { sim, at, lob, goIn } = setup();
    lob('bottled_puddle', at(3));
    lob('warding_chalk', at(1.8, 1.4));
    lob('decoy_hologram', at(2.2, -1.5));
    const monsters = goIn(2);
    for (const monster of monsters) sim.combat.clearStatuses(monster);
    stepFor(sim, 12);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});
