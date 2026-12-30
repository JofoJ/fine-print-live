import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { ITEMS } from '../../src/game/content/index.js';
import { MAX_CARRIED } from '../../src/game/pack.js';
import { hashSim } from '../../src/game/stateHash.js';
import {
  dummyAt, enterRoom, floorSim, inwardOf, joinAt, killMonsters, local, monstersIn, openRoom, practiceSim, press, stepFor,
} from './helpers.mjs';

const KEY = { restorative: 'restorativePressed', gadget: 'gadgetPressed' };

/** An open practice room, and `use(itemId, count)`, which puts that many on the belt and presses its key. */
function setup(options) {
  const sim = practiceSim(options);
  openRoom(sim);
  const me = local(sim);
  const seen = [];
  for (const type of ['itemStarted', 'itemUsed', 'itemFailed', 'itemCancelled']) {
    sim.game.events.on(type, ({ itemId, reason = null, saved = null }) => seen.push([type, itemId, reason ?? saved]));
  }
  const hold = (itemId, count = 1) => {
    const { use } = ITEMS[itemId];
    changeSheet(me.body.ctx, me, { ...me.sheet, items: count ? { [itemId]: count } : {}, belt: { ...me.sheet.belt, [use]: itemId } });
    return use;
  };
  const use = (itemId, count = 1) => {
    press(sim, KEY[hold(itemId, count)]);
    sim.game.step();
    return seen.at(-1);
  };
  return { sim, me, body: me.body, seen, hold, use };
}

test('a bagel gives its Health as it goes down, is used up, and leaves you Stuffed', () => {
  const { sim, me, body, seen, use } = setup();
  body.hp = 10;
  assert.deepEqual(use('stale_bagel', 2), ['itemStarted', 'stale_bagel', null]);
  assert.deepEqual([me.cast.itemId, me.cast.skillId, body.hold], ['stale_bagel', null, 'rooted']);
  stepFor(sim, 0.5);
  assert.deepEqual([body.hp, me.sheet.items.stale_bagel], [10, 2], 'not yet');
  stepFor(sim, 0.4);
  assert.deepEqual([body.hp, me.sheet.items.stale_bagel, me.cast], [40, 1, null]);
  assert.ok(body.statuses.stuffed);
  assert.deepEqual(seen.at(-1), ['itemUsed', 'stale_bagel', false]);
  body.hp = 10;
  use('stale_bagel', 1);
  stepFor(sim, 0.9);
  assert.deepEqual([body.hp, me.sheet.items], [25, {}], 'half while Stuffed, and the last one leaves the pack');
});

test('an item is refused for the first of its reasons, and stays', () => {
  const { me, body, use } = setup();
  body.hp = 10;
  assert.equal(use('stale_bagel', 0)[2], 'empty');
  body.hp = body.maxHp;
  assert.equal(use('stale_bagel')[2], 'full');
  assert.equal(use('smelling_salts')[2], 'nobody');
  assert.equal(use('smoke_pellet')[2], 'not_live');
  body.hp = 10;
  me.body.ctx.combat.applyStatus(body, 'stunned', 1);
  use('stale_bagel');
  assert.deepEqual([me.cast, me.held.field], [null, 'restorativePressed'], 'too busy, so the press waits');
  assert.deepEqual(me.sheet.items, { stale_bagel: 1 });
});

test('a blow stops one from eating and it is not used up; a tick of poison does not', () => {
  const { sim, me, body, seen, use } = setup();
  body.hp = 30;
  use('stale_bagel');
  stepFor(sim, 0.2);
  sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 0, z: 1 });
  sim.game.step();
  assert.equal(me.cast, null);
  assert.deepEqual([seen.at(-1)[0], me.sheet.items], ['itemCancelled', { stale_bagel: 1 }]);
  stepFor(sim, 1.5);
  use('stale_bagel');
  stepFor(sim, 0.2);
  sim.combat.hurt(body, { amount: 1, type: 'toxic', x: 0, z: 1, dot: true });
  stepFor(sim, 0.7);
  assert.deepEqual([seen.at(-1)[0], me.sheet.items], ['itemUsed', {}]);
});

test('every live belt item can be used, and does something', () => {
  for (const { id, use: side, hits } of Object.values(ITEMS).filter(({ live, use }) => live && KEY[use])) {
    const { sim, me, body, seen, use } = setup();
    Object.assign(body, { hp: 5, mp: 1, stamina: 1, facing: 0 });
    me.cooldowns.stapler = 20;
    sim.combat.applyStatus(body, 'poisoned', 30);
    const friend = joinAt(sim, 'c2', 0.8, 0);
    if (hits === 'downed') friend.body.dead = true;
    changeSheet(body.ctx, me, { ...me.sheet, stats: { brawn: 20, reflex: 20, grit: 20, smarts: 20, charm: 20 } });
    const foe = dummyAt(sim, 0, 2.2, 9999);
    let marks = 0; // on the foe: some are over before the end
    for (const type of ['slowed', 'statusApplied']) sim.game.events.on(type, ({ targetId }) => { if (targetId === foe.id) marks += 1; });
    const answer = use(id);
    if (id === 'smoke_pellet') { assert.equal(answer[2], 'not_live'); continue; }
    assert.equal(answer[0], 'itemStarted', `${id}: ${answer}`);
    const read = () => JSON.stringify([
      body.hp > 5, body.mp > 4, Object.keys(body.statuses), friend.body.dead,
      foe.hp < foe.maxHp, marks, me.cooldowns.stapler < 18, // Time alone takes it to 18.4.
    ]);
    const before = read();
    stepFor(sim, 1.6);
    assert.equal(seen.at(-1)[0], 'itemUsed', id);
    assert.deepEqual(me.sheet.items, {}, id);
    assert.notEqual(read(), before, `${id} (${side}) did nothing`);
  }
});

test('a perk makes an item do more, and may save it', () => {
  const { sim, me, body, seen, hold } = setup();
  hold('stale_bagel');
  me.derived = { ...me.derived, itemMult: 1.5, itemSave: 1 };
  body.hp = 5;
  press(sim, 'restorativePressed');
  stepFor(sim, 0.9);
  assert.equal(body.hp, 50);
  assert.deepEqual([seen.at(-1), me.sheet.items], [['itemUsed', 'stale_bagel', true], { stale_bagel: 1 }]);
});

test('the practice room has three of everything for a fight, and none runs out', () => {
  const sim = practiceSim({ sandbox: true });
  openRoom(sim);
  const me = local(sim);
  const fighting = Object.values(ITEMS).filter(({ live, use }) => live && use !== 'video');
  assert.equal(Object.keys(me.sheet.items).length, fighting.length);
  me.body.hp = 5;
  press(sim, 'restorativePressed');
  stepFor(sim, 0.9);
  assert.ok(me.body.hp > 5);
  assert.equal(me.sheet.items[me.sheet.belt.restorative], MAX_CARRIED);
});

test('a Smoke Pellet puts everyone outside, and the room is as it was on hold', () => {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  const { dungeon } = sim.floor;
  const other = joinAt(sim, 'c2', me.body.x, me.body.z);
  const roomId = dungeon.rooms.find(({ id, kind }) => kind === 'sealed' && id !== dungeon.exitRoomId).id;
  const count = monstersIn(sim, roomId).length;
  const door = enterRoom(sim, roomId);
  other.body.setPosition(me.body.x, me.body.z);
  sim.game.step();
  for (const monster of monstersIn(sim, roomId)) sim.combat.applyStatus(monster, 'stunned', 60);
  const [first] = monstersIn(sim, roomId);
  sim.combat.hurt(first, { amount: 9999, type: 'blunt', x: first.x, z: first.z, bypassGuard: true });
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { smoke_pellet: 1 }, belt: { restorative: null, gadget: 'smoke_pellet' } });
  const escaped = [];
  sim.game.events.on('escaped', ({ id }) => escaped.push(id));
  press(sim, 'gadgetPressed');
  stepFor(sim, 0.5);

  const room = sim.rooms.byId(roomId);
  assert.deepEqual([room.state, room.barred, room.pay.xp, escaped], ['hold', false, 0, ['c1', 'c2']]);
  assert.equal(monstersIn(sim, roomId).length, count);
  const inward = inwardOf(sim, door);
  for (const { body } of [me, other]) {
    const depth = (body.x - door.x) * inward.x + (body.z - door.z) * inward.z;
    assert.ok(depth < -0.5 && depth > -1.6, String(depth));
  }
  stepFor(sim, 1);
  assert.ok(sim.rooms.curtains.has(door.id));
  assert.equal(room.state, 'hold');
  enterRoomAgain(sim, door, roomId);
  for (let i = 0; i < 5; i += 1) { killMonsters(sim, roomId); sim.game.step(); }
  assert.equal(room.state, 'cleared');
});

function enterRoomAgain(sim, door, roomId) {
  const { body, intent } = local(sim);
  const inward = inwardOf(sim, door);
  body.setPosition(door.x - inward.x, door.z - inward.z);
  for (let i = 0; i < 120 && sim.rooms.roomAt(body)?.id !== roomId; i += 1) {
    Object.assign(intent, { moveX: inward.x, moveZ: inward.z });
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(roomId).state, 'live');
}

test('the exit has no way out but winning', () => {
  const sim = floorSim();
  sim.floor.traps.enabled = false;
  const me = local(sim);
  enterRoom(sim, sim.floor.dungeon.exitRoomId);
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { smoke_pellet: 1 }, belt: { restorative: null, gadget: 'smoke_pellet' } });
  const failed = [];
  sim.game.events.on('itemFailed', ({ reason }) => failed.push(reason));
  press(sim, 'gadgetPressed');
  sim.game.step();
  assert.deepEqual(failed, ['no_escape']);
});

test('items used in a fight are the same twice', () => {
  const play = () => {
    const { sim, body, use } = setup();
    dummyAt(sim, 0, 2);
    for (const id of ['throwing_knife', 'frag_grenade', 'stale_bagel', 'canned_quagmire']) {
      body.hp = 20;
      use(id);
      stepFor(sim, 1);
    }
    return hashSim(sim);
  };
  assert.equal(play(), play());
});
