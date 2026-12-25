import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { ADDENDA, PLAIN_ENCORE, RARITIES } from '../../src/game/content/live/addenda.js';
import { fullLook } from '../../src/game/looks.js';
import { worthOf } from '../../src/game/power.js';
import { seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, joinAt, killMonsters, local, monstersIn, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const TOLD = ['encoreBegan', 'encoreLanded', 'encoreJump', 'encoreShell', 'encoreEnded', 'encoreRefused', 'encoreReady', 'hit'];

function listen(sim) {
  const seen = Object.fromEntries(TOLD.map((type) => [type, []]));
  for (const type of TOLD) sim.game.events.on(type, (event) => seen[type].push(event));
  return seen;
}

/** An open room with a contestant whose Encore is full, and holds this Addendum or none. */
function ready(id = null, rarity = 0) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, addenda: id ? { encore: { id, rarity } } : {} });
  me.encore.charge = 1;
  return { sim, me, seen: listen(sim) };
}

function season(options = {}) {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer' });
  const sim = createSim({ seed: 'encore', map: 'season', contestant, ...options });
  return { sim, me: local(sim), seen: listen(sim) };
}

/** Press it, and run until it is over. */
function perform({ sim, me }, seconds = 5) {
  press(sim, 'encorePressed');
  sim.game.step();
  assert.ok(me.encore.act, 'it began');
  for (let i = 0; i < seconds * 60 && me.encore.act; i += 1) sim.game.step();
  assert.equal(me.encore.act, null, 'it ended');
}
const hitsOn = (seen, { id }) => seen.hit.filter(({ targetId }) => targetId === id);
const near = (value, wanted, within = 1) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted}`);

test('an Encore does nothing until it is full, and is spent whole', () => {
  const { sim, me, seen } = ready();
  me.encore.charge = 0.99;
  press(sim, 'encorePressed');
  stepFor(sim, 0.5);
  assert.deepEqual(seen.encoreRefused.map(({ reason }) => reason), ['not_ready']);
  assert.equal(me.encore.act, null);
  me.encore.charge = 1;
  perform({ sim, me });
  assert.equal(me.encore.charge, 0);
  assert.equal(seen.encoreEnded.length, 1);
  assert.equal(me.body.hold, null);
});

test('what is worth watching fills it: a kill, a combo, an overkill, a close call', () => {
  const { sim, me, seen } = season();
  const { events } = sim.game;
  let last = 0;
  for (const kind of ['kill', 'combo', 'overkill', 'closeCall']) {
    events.emit('highlight', { id: me.id, kind, gained: 1 });
    assert.ok(me.encore.charge > last, kind);
    last = me.encore.charge;
  }
  for (const kind of ['death', 'first']) events.emit('highlight', { id: me.id, kind, gained: 1 });
  events.emit('highlight', { id: 'someone-else', kind: 'kill', gained: 1 });
  assert.equal(me.encore.charge, last);
  for (let i = 0; i < 60; i += 1) events.emit('highlight', { id: me.id, kind: 'kill', gained: 1 });
  assert.equal(me.encore.charge, 1);
  assert.equal(seen.encoreReady.length, 1, 'it is told once');
});

test('a real kill in a season fills it, and none does on the show', () => {
  const { sim, me } = season();
  stepFor(sim, 0.2);
  const [monster] = monstersIn(sim, 0);
  sim.combat.hurt(monster, { amount: 9999, type: 'blunt', source: me.body, x: me.body.x, z: me.body.z });
  assert.ok(me.encore.charge > 0);
  const show = createSim({ seed: 'show', floor: 1 });
  show.game.events.emit('highlight', { id: local(show).id, kind: 'kill', gained: 1 });
  assert.equal(local(show).encore.charge, 0);
});

test('its own kills do not fill it', () => {
  const { sim, me } = season();
  stepFor(sim, 0.2);
  me.encore.charge = 1;
  press(sim, 'encorePressed');
  sim.game.step();
  sim.game.events.emit('highlight', { id: me.id, kind: 'kill', gained: 1 });
  assert.equal(me.encore.charge, 0);
});

test('it goes on to the next room with whoever filled it, and a new run starts without', () => {
  const { sim, me } = season();
  me.encore.charge = 0.5;
  sim.game.events.emit('chamberChanged', { fight: 1, floorSeed: 'x' });
  assert.equal(me.encore.charge, 0.5);
  sim.game.events.emit('runStarted', { seed: 'x' });
  assert.equal(me.encore.charge, 0);
});

test('there is none outside a fight', () => {
  const { sim, me, seen } = season();
  stepFor(sim, 0.2);
  for (let i = 0; i < 20 && sim.rooms.byId(0).state !== 'cleared'; i += 1) { killMonsters(sim, 0); sim.game.step(); }
  me.encore.charge = 1;
  press(sim, 'encorePressed');
  stepFor(sim, 0.1);
  assert.deepEqual(seen.encoreRefused.map(({ reason }) => reason), ['not_live']);
  assert.equal(me.encore.charge, 1, 'and it is kept');
});

test('the plain one is a shock wave that hurts, pushes off and stops everyone near', () => {
  const { sim, me, seen } = ready();
  const close = dummyAt(sim, 0, 3);
  const far = dummyAt(sim, 0, 7);
  perform({ sim, me });
  near(hitsOn(seen, close)[0].damage, worthOf(me, PLAIN_ENCORE));
  assert.ok(close.z > 3.3, 'pushed off');
  assert.equal(hitsOn(seen, far).length, 0);
});

test('it interrupts a wind-up', () => {
  const { sim, me } = season();
  stepFor(sim, 0.2);
  const [monster] = monstersIn(sim, 0);
  const before = [];
  sim.game.events.on('hit', ({ targetId }) => { if (targetId === monster.id) before.push(monster.state); });
  for (let i = 0; i < 60 * 20 && monster.state !== 'windup'; i += 1) {
    me.body.hp = me.body.maxHp;
    sim.game.step();
  }
  assert.equal(monster.state, 'windup');
  Object.assign(monster, { hp: 9999, maxHp: 9999, windupTime: 0 });
  me.body.setPosition(monster.x, monster.z + 1.2);
  me.encore.charge = 1;
  press(sim, 'encorePressed');
  stepFor(sim, 0.3);
  assert.notEqual(monster.state, 'windup');
});

test('nothing can hit whoever is having one, and nothing else they press is answered or lost', () => {
  const { sim, me, seen } = ready();
  dummyAt(sim, 0, 3);
  press(sim, 'encorePressed');
  sim.game.step();
  assert.ok(me.body.isInvulnerable());
  press(sim, 'attackPressed');
  stepFor(sim, 0.2);
  assert.equal(me.body.attack, null);
  assert.equal(seen.hit.length, 0);
  stepFor(sim, 0.3);
  assert.ok(me.body.attack, 'the swing asked for comes after it');
});

test('it breaks off a stagger, a stun and a cast, and waits for a roll to end', () => {
  const { sim, me } = ready();
  me.body.flinchTime = 0.3;
  sim.combat.applyStatus(me.body, 'stunned', 3);
  perform({ sim, me });
  assert.ok(!hasStatus(me.body, 'stunned'));
  me.encore.charge = 1;
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.ok(me.body.dodge);
  press(sim, 'encorePressed');
  sim.game.step();
  assert.equal(me.encore.act, null);
  stepFor(sim, 0.45);
  assert.ok(me.encore.act, 'as the roll ends');
});

test('an Encore ends with whoever is having it', () => {
  const { sim, me } = ready('void_says_hello');
  dummyAt(sim, 0, 3);
  press(sim, 'encorePressed');
  stepFor(sim, 1);
  me.body.hurtInvuln = 0;
  sim.combat.hurt(me.body, { amount: 99999, type: 'blunt' });
  assert.ok(me.body.dead);
  stepFor(sim, 0.1);
  assert.equal(me.encore.act, null);
});

test('Grand Overture strikes every enemy at its power, wherever they stand', () => {
  RARITIES.forEach((_, rarity) => {
    const { sim, me, seen } = ready('grand_overture', rarity);
    const foes = [dummyAt(sim, 0, 3), dummyAt(sim, -10, -10), dummyAt(sim, 10, 8)];
    perform({ sim, me });
    for (const foe of foes) {
      assert.equal(hitsOn(seen, foe).length, 1);
      near(hitsOn(seen, foe)[0].damage, worthOf(me, ADDENDA.grand_overture.perks[rarity].encore));
    }
  });
});

test('Grand Overture jumps from each Soaked enemy to the next, and to none that is dry', () => {
  const { sim, me, seen } = ready('grand_overture');
  const wet = [dummyAt(sim, -6, 3, 5000), dummyAt(sim, 6, 3, 5000)]; // too far apart for the combo's own arc
  const dry = dummyAt(sim, 0, -8, 5000);
  for (const foe of wet) sim.combat.applyStatus(foe, 'soaked', 20);
  perform({ sim, me });
  for (const foe of wet) {
    assert.equal(hitsOn(seen, foe).length, 2);
    assert.equal(hitsOn(seen, foe)[0].combo, 'conducted');
  }
  assert.equal(hitsOn(seen, dry).length, 1);
  assert.equal(seen.encoreJump.length, 2);
});

test('Curtain Call strikes each enemy once from behind, always critically, and comes back behind the last', () => {
  RARITIES.forEach((_, rarity) => {
    const { sim, me, seen } = ready('curtain_call', rarity);
    const foes = [dummyAt(sim, 0, 3), dummyAt(sim, 3, 5), dummyAt(sim, -4, 6)];
    perform({ sim, me });
    for (const foe of foes) {
      const [hit, ...more] = hitsOn(seen, foe);
      assert.equal(more.length, 0);
      assert.equal(hit.crit, true);
      near(hit.damage, worthOf(me, ADDENDA.curtain_call.perks[rarity].encore) * 1.5);
    }
    const last = foes.find(({ id }) => id === seen.hit.at(-1).targetId);
    assert.ok(Math.hypot(me.body.x - last.x, me.body.z - last.z) < 2.5, 'it is beside the last');
    assert.ok(me.body.isInvulnerable(), 'and safe for a moment');
  });
});

test('Curtain Call with nobody there leaves its contestant where they were', () => {
  const { sim, me } = ready('curtain_call');
  perform({ sim, me });
  near(me.body.x, 0, 0.01);
  near(me.body.z, 0, 0.01);
});

test('The Void Says Hello drags in the whole room and shuts on it', () => {
  RARITIES.forEach((_, rarity) => {
    const { sim, me, seen } = ready('void_says_hello', rarity);
    const foes = [dummyAt(sim, 6, 6), dummyAt(sim, -7, 2), dummyAt(sim, 0, 8)];
    perform({ sim, me });
    const [{ x, z }] = seen.encoreBegan;
    near(Math.hypot(x, z), 2.5, 0.1);
    for (const foe of foes) {
      assert.equal(hitsOn(seen, foe).length, 1, `${foe.x.toFixed(1)}, ${foe.z.toFixed(1)}`);
      near(hitsOn(seen, foe)[0].damage, worthOf(me, ADDENDA.void_says_hello.perks[rarity].encore));
    }
  });
});

test('once its well is open its contestant can move', () => {
  const { sim, me } = ready('void_says_hello');
  press(sim, 'encorePressed');
  stepFor(sim, 0.6);
  assert.ok(me.encore.act);
  me.intent.moveX = 1;
  stepFor(sim, 0.4);
  assert.ok(me.body.x > 0.5);
});

test('Full Broadside is twelve shells, at most three of them at any one enemy', () => {
  RARITIES.forEach((_, rarity) => {
    const { sim, me, seen } = ready('full_broadside', rarity);
    const alone = dummyAt(sim, 0, 4, 9999);
    perform({ sim, me });
    assert.equal(seen.encoreShell.length, 12);
    assert.equal(seen.encoreLanded.length, 12);
    assert.ok(hitsOn(seen, alone).length >= 1 && hitsOn(seen, alone).length < 12);
    near(hitsOn(seen, alone)[0].damage, worthOf(me, ADDENDA.full_broadside.perks[rarity].encore));
  });
  const { sim, me, seen } = ready('full_broadside');
  const foes = [[0, 4], [6, 6], [-6, 6], [6, -6]].map(([x, z]) => dummyAt(sim, x, z, 9999));
  perform({ sim, me });
  for (const foe of foes) assert.ok(hitsOn(seen, foe).length >= 1);
});

test('no shell of a Full Broadside comes down outside the room', () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e']) {
    const { sim, me, seen } = season({ seed });
    changeSheet(me.body.ctx, me, { ...me.sheet, addenda: { encore: { id: 'full_broadside', rarity: 0 } } });
    stepFor(sim, 0.2);
    const [corner, ...others] = monstersIn(sim, 0);
    for (const monster of others) monster.alive = false;
    Object.assign(corner, { hp: 99999, maxHp: 99999 });
    me.encore.charge = 1;
    perform({ sim, me });
    assert.equal(seen.encoreShell.length, 12);
    for (const { x, z } of seen.encoreShell) assert.equal(sim.rooms.roomAt({ x, z })?.id, 0, `${seed}: ${x}, ${z}`);
  }
});

test('two contestants each have their own', () => {
  const { sim, me } = ready('grand_overture');
  const other = joinAt(sim, 'p2', 2, 0);
  assert.deepEqual(other.encore, { charge: 0, act: null });
  perform({ sim, me });
  assert.equal(other.encore.charge, 0);
  assert.notEqual(other.encore, me.encore);
});

test('the same presses from the same seed come to the same state, Encore and all', () => {
  const play = (id) => {
    const { sim, me } = season();
    changeSheet(me.body.ctx, me, { ...me.sheet, addenda: { encore: { id, rarity: 1 } } });
    stepFor(sim, 0.2);
    me.encore.charge = 1;
    press(sim, 'encorePressed');
    stepFor(sim, 1);
    const during = hashSim(sim);
    stepFor(sim, 2);
    return [during, hashSim(sim)];
  };
  for (const { id } of Object.values(ADDENDA).filter(({ slot }) => slot === 'encore')) assert.deepEqual(play(id), play(id), id);
});
