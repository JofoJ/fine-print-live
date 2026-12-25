import test from 'node:test';
import assert from 'node:assert/strict';

import { RACES as CONTENT } from '../../src/game/content/index.js';
import { paceOf, rechargeOf } from '../../src/game/pace.js';
import { RACE_IDS, RACES } from '../../src/game/races.js';
import { createStats } from '../../src/game/stats.js';
import { createSim } from '../../src/game/sim.js';
import { dummyAt, enterRoom, local, monstersIn, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const LOOK = { body: 1, color: 2 };
const sim = (race, extra = {}) => practiceSim({ contestant: { name: 'Marlow', race, look: LOOK }, ...extra });

test('a race sets the stats and the bars that follow from them', () => {
  const { body } = local(sim('gargoyle'));
  assert.deepEqual(body.stats, { brawn: 7, reflex: 3, grit: 9, smarts: 5, charm: 5 });
  assert.equal(body.maxHp, 30 + 6 * 9 + 4);
  assert.equal(body.hp, body.maxHp);
});

test('Load-Bearing resists blunt and cannot bleed', () => {
  const s = sim('gargoyle');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['blunt'], ['bleeding']]);
  assert.equal(s.combat.applyStatus(body, 'bleeding', 5), false);
});

test('Swamp Gut resists toxic and cannot be poisoned', () => {
  const s = sim('bog_goblin');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['toxic'], ['poisoned']]);
  assert.equal(s.combat.applyStatus(body, 'poisoned', 5), false);
});

test('Drawn to the Light is weak to fire and dodges for 2 less', () => {
  const s = sim('mothfolk');
  const { body } = local(s);
  assert.deepEqual(body.weak, ['fire']);
  const before = body.stamina;
  press(s, 'dodgePressed');
  stepFor(s, 1 / 60);
  assert.equal(before - body.stamina, 7); // reflex 7: 9, less 2
});

test('a race\'s stats teach its skill at creation', () => {
  const loadout = (race) => local(sim(race)).sheet.loadout;
  assert.deepEqual(loadout('mothfolk'), ['stapler', 'walk_it_off', 'hot_coffee', null]);
  assert.deepEqual(loadout('mallrat'), ['stapler', 'walk_it_off', 'cheap_shot', null]);
  assert.deepEqual(loadout('gargoyle'), ['stapler', 'walk_it_off', 'shield_bash', null]);
  assert.deepEqual(loadout('human'), ['stapler', 'walk_it_off', null, null]);
  assert.deepEqual(loadout('bog_goblin'), ['stapler', 'walk_it_off', null, null]);
  assert.deepEqual(local(sim('mothfolk')).derived.known, ['stapler', 'walk_it_off', 'hot_coffee']);
});

test('the name, race and full look are on the entry and in the state', () => {
  const s = practiceSim({ contestant: { name: '  Marlow  ', race: 'mothfolk', look: LOOK } });
  const full = { body: 1, skin: 0, hair: 0, hairColor: 0, hat: 0, top: 0, color: 2, legs: 0, extra: 0, accent: 0 };
  assert.deepEqual([local(s).name, local(s).sheet.race, local(s).look], ['Marlow', 'mothfolk', full]);
  const [shown] = s.game.state().contestants;
  assert.deepEqual([shown.name, shown.race, shown.look], ['Marlow', 'mothfolk', full]);
});

test('a guest has a name and a look and no race', () => {
  const me = local(practiceSim({ contestant: { name: 'Contestant', race: null, look: LOOK } }));
  assert.deepEqual([me.sheet.race, me.body.stats, me.body.immune], [null, createStats(), []]);
});

test('with no contestant nothing changes', () => {
  const me = local(practiceSim());
  assert.deepEqual([me.name, me.sheet.race, me.look], [null, null, null]);
  assert.deepEqual(me.body.stats, createStats());
  assert.deepEqual(me.sheet.loadout, ['stapler', 'walk_it_off', null, null]);
  assert.deepEqual([me.body.weak, me.body.resist, me.body.immune, me.body.dodgeDiscount], [[], [], [], 0]);
});

test('a contestant that fails a check is refused', () => {
  const make = (contestant) => () => practiceSim({ contestant });
  const refused = (message) => ({ name: 'TypeError', message });
  assert.throws(make({ name: '', race: 'human', look: LOOK }), refused(/Contestant name/));
  assert.throws(make({ name: 'Ok', race: 'elf', look: LOOK }), refused(/Pick a race/));
  assert.throws(make({ name: 'Ok', race: 'human', look: { body: 9, color: 0 } }), refused(/valid look/));
});

// ---- What each race feels like in the first room -----------------------------

const inFirstRoom = (race) => {
  const s = createSim({ seed: 'races', map: 'office', contestant: race && { name: 'Marlow', race, look: LOOK } });
  const id = s.floor.dungeon.rooms.find(({ name }) => name === 'Cubicle Farm, Row A').id;
  enterRoom(s, id);
  local(s).body.hurtInvuln = 1e6;
  return { s, me: local(s), monsters: monstersIn(s, id) };
};
const strike = (s, target, amount) => s.combat.hurt(target, {
  amount, type: 'blunt', source: local(s).body, x: target.x, z: target.z, bypassGuard: true, flat: true,
});

test('Read the Terms: a kill takes 2 seconds off every cooldown', () => {
  for (const [race, left] of [['human', [3, 0]], [null, [5, 1]]]) {
    const { s, me, monsters } = inFirstRoom(race);
    Object.assign(me.cooldowns, { stapler: 5, walk_it_off: 1 });
    strike(s, monsters[0], 9999);
    assert.deepEqual([me.cooldowns.stapler, me.cooldowns.walk_it_off], left, `${race}`);
  }
});

test('Five-Finger Discount: the first hit on each monster, and no other, shakes gold out', () => {
  const { s, monsters } = inFirstRoom('mallrat');
  const lying = () => s.pickups.coins.reduce((sum, { value }) => sum + value, 0);
  strike(s, monsters[0], 1);
  assert.equal(lying(), 3);
  strike(s, monsters[0], 1);
  assert.equal(lying(), 3);
  strike(s, monsters[1], 1);
  assert.equal(lying(), 6);
  monsters[2].unpaid = true;
  strike(s, monsters[2], 1);
  assert.equal(lying(), 6, 'one sent in has no pockets');
});

test('Load-Bearing: a hit does not stop a swing, push or flinch, and still leaves a moment of safety', () => {
  const swingUnderFire = (race) => {
    const s = sim(race);
    const { body } = local(s);
    const target = dummyAt(s, body.x + Math.sin(body.facing), body.z + Math.cos(body.facing));
    press(s, 'attackPressed');
    stepFor(s, 0.05);
    assert.ok(body.attack);
    s.combat.hurt(body, { amount: 4, type: 'sharp', x: body.x + 1, z: body.z, knockback: 3 });
    const swinging = body.attack !== null;
    assert.ok(body.isInvulnerable());
    stepFor(s, 0.6);
    return { swinging, struck: target.hp < target.maxHp };
  };
  assert.deepEqual(swingUnderFire('gargoyle'), { swinging: true, struck: true });
  assert.deepEqual(swingUnderFire('human'), { swinging: false, struck: false });
});

test('Drawn to the Light: a dodge carries a third further', () => {
  const roll = (race) => {
    const s = sim(race);
    const { body, intent } = local(s);
    body.setPosition(0, -3, 0);
    Object.assign(intent, { moveZ: 1 });
    press(s, 'dodgePressed');
    s.game.step();
    const from = body.z;
    while (body.dodge) s.game.step();
    return body.z - from;
  };
  const [plain, moth] = [roll('human'), roll('mothfolk')];
  assert.ok(Math.abs(moth / plain - 1.35) < 0.02, `${moth} against ${plain}`);
});

test('Swamp Gut: a kill is a meal', () => {
  const { s, me, monsters } = inFirstRoom('bog_goblin');
  me.body.hp = 20;
  strike(s, monsters[0], 9999);
  assert.equal(me.body.hp, 20 + Math.round(me.body.maxHp * 0.06));
  monsters[1].unpaid = true;
  strike(s, monsters[1], 9999);
  assert.equal(me.body.hp, 20 + Math.round(me.body.maxHp * 0.06), 'one sent in has no taste');
});

// ---- The perks and the prices of the twelve ----------------------------------

const hurtBy = (s, amount, type, extra = {}) => {
  const { body } = local(s);
  body.hurtInvuln = 0;
  const before = body.hp;
  s.combat.hurt(body, { amount, type, x: body.x + 1, z: body.z, ...extra });
  return before - body.hp;
};
const bars = (race) => {
  const { body, derived } = local(sim(race));
  return { maxHp: body.maxHp, plain: 34 + 6 * body.stats.grit, price: derived.priceMult };
};

test('what a race costs: less Health, or dearer shops', () => {
  for (const [race, share] of [['mallrat', 0.85], ['stock_model', 0.8], ['overdue_ghost', 0.9], ['off_brand_mascot', 1]]) {
    const { maxHp, plain } = bars(race);
    assert.equal(maxHp, Math.round(plain * share), race);
  }
  assert.deepEqual([bars('human').price, bars('mallrat').price], [1.15, 0.85]);
});

test('every race of the twelve has a perk that Live can run, and says what it costs', () => {
  for (const id of RACE_IDS) {
    assert.ok(CONTENT[id].live, id);
    assert.ok(RACES[id].perk.drawback.length > 10, id);
  }
});

test('Five-Finger Discount: only the first hit on a monster is a harder one', () => {
  const s = sim('mallrat');
  const target = dummyAt(s, 1, 0);
  const hit = () => s.combat.hurt(target, { amount: 20, type: 'blunt', source: local(s).body, x: 0, z: 0 }).damage;
  assert.deepEqual([hit(), hit()], [28, 20]);
  stepFor(s, 8);
  assert.equal(hit(), 20, 'and never again');
});

test('Load-Bearing: a dodge is shorter and costs 3 more', () => {
  const s = sim('gargoyle');
  const { body } = local(s);
  assert.equal(body.rollMult, 0.7);
  const before = body.stamina;
  press(s, 'dodgePressed');
  stepFor(s, 1 / 60);
  assert.equal(before - body.stamina, 14); // reflex 3: 11, and 3
});

test('Drawn to the Light: a dodged hit takes a second off every cooldown', () => {
  const s = sim('mothfolk');
  const me = local(s);
  me.cooldowns.stapler = 5;
  press(s, 'dodgePressed');
  stepFor(s, 0.1);
  const before = me.cooldowns.stapler;
  s.combat.hurt(me.body, { amount: 5, type: 'blunt', x: me.body.x + 1, z: me.body.z });
  assert.ok(Math.abs(before - me.cooldowns.stapler - 1) < 1e-6);
});

test('No Pulse: Stamina comes back twice as fast, and healing does 35% less', () => {
  const refill = (race) => {
    const s = sim(race);
    const { body } = local(s);
    body.spend('stamina', body.stamina);
    stepFor(s, 1.3);
    return body.stamina;
  };
  assert.ok(Math.abs(refill('animatronic') / refill('human') - 2) < 0.01);
  const s = sim('animatronic');
  const { body } = local(s);
  body.hp = 10;
  s.combat.heal(body, 20);
  assert.equal(body.hp, 23);
  assert.deepEqual([body.weak, body.immune], [['shock'], ['bleeding', 'demoralized']]);
});

test('Swarm: a swing lands twice, at 62% each', () => {
  const swing = (race) => {
    const s = sim(race);
    openRoom(s);
    const { body } = local(s);
    body.stats.brawn = 5;
    body.stats.reflex = 5;
    dummyAt(s, 0, 1);
    const hits = [];
    s.game.events.on('hit', ({ damage }) => hits.push(damage));
    press(s, 'attackPressed');
    stepFor(s, 0.5);
    return hits;
  };
  const [plain] = swing('human');
  const twice = swing('trenchcoat_bees');
  assert.equal(twice.length, 2);
  for (const damage of twice) assert.ok(Math.abs(damage - plain * 0.62) <= 1, `${damage} of ${plain}`);
  assert.equal(swing('human').length, 1);
});

test('Camera-Ready: Hyped as a fight starts, and for longer with each kill', () => {
  const { s, me, monsters } = inFirstRoom('stock_model');
  const left = () => me.body.statuses.hyped?.time ?? 0;
  assert.ok(left() > 5.5 && left() <= 6, `${left()}`);
  const before = left();
  strike(s, monsters[0], 9999);
  assert.ok(Math.abs(left() - before - 3) < 1e-6);
  for (const monster of monsters.slice(1)) strike(s, monster, 9999);
  assert.ok(left() <= 12);
});

test('Nothing to Hit: once a room, a last blow leaves a quarter of its Health', () => {
  const { s, me } = inFirstRoom('closet_skeleton');
  hurtBy(s, 9999, 'fire');
  assert.equal(me.body.hp, Math.round(me.body.maxHp / 4));
  hurtBy(s, 9999, 'fire');
  assert.equal(me.body.alive, false);
  assert.deepEqual([me.body.weak, me.body.resist], [['blunt'], ['sharp', 'toxic']]);
});

test('Prickly: whoever hits up close is hurt and Slowed, and Health grows back', () => {
  const { s, me, monsters } = inFirstRoom('potted_dryad');
  const [monster] = monsters;
  Object.assign(monster, { x: me.body.x + 1, z: me.body.z });
  const before = monster.hp;
  const taken = hurtBy(s, 12, 'blunt', { source: monster });
  assert.ok(before - monster.hp >= taken - 1 && monster.slowed > 0);
  const calm = sim('potted_dryad');
  const { body } = local(calm);
  body.hp = 20;
  stepFor(calm, 5);
  assert.equal(body.hp, 20 + Math.floor(body.maxHp * 0.05));
});

test('Prickly: walks 12% slower, with cooldowns as fast as ever', () => {
  const { body } = local(sim('potted_dryad'));
  assert.deepEqual([paceOf(body), rechargeOf(body)], [0.88, 1]);
});

test('Borrowed Hide: takes more until the first kill, and then resists what it killed', () => {
  const { s, me, monsters } = inFirstRoom('off_brand_mascot');
  assert.equal(me.body.bare, 1.15);
  assert.equal(hurtBy(s, 20, 'fire'), 23);
  const worn = [];
  s.game.events.on('hideWorn', ({ type }) => worn.push(type));
  strike(s, monsters[0], 9999);
  assert.deepEqual([me.body.bare, worn.length], [1, 1]);
  assert.equal(hurtBy(s, 20, worn[0]), 10);
  for (const monster of monsters) strike(s, monster, 9999);
  s.game.hitPause = 0;
  stepFor(s, 0.5);
  assert.equal(me.body.hide, null, 'the room is over');
});

test('Haunt: a dodge goes through a monster, which it leaves Demoralized and where it was', () => {
  const { s, me, monsters } = inFirstRoom('overdue_ghost');
  const [monster] = monsters;
  const { body, intent } = me;
  Object.assign(monster, { x: body.x, z: body.z + 1, vx: 0, vz: 0 });
  Object.assign(intent, { moveZ: 1 });
  press(s, 'dodgePressed');
  stepFor(s, 0.25);
  assert.ok(body.z > monster.z, 'it is past');
  assert.ok(monster.statuses.demoralized?.time > 2.5);
  assert.equal(s.combat.applyStatus(body, 'shielded', 5), false);
});
