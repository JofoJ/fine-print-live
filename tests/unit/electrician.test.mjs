// The Electrician, the first class that Live can run: what each of its skills does
// in its hands, and what it knows at which level.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, SKILLS } from '../../src/game/content/index.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const LOOK = { body: 1, color: 2 };
const OWN = CLASSES.electrician.skills;

/** A human Electrician at a level in the open room. `cast` slots one skill on the first key and presses it. */
function setup(level = 1, { sandbox = false } = {}) {
  const sim = practiceSim({
    sandbox,
    contestant: { name: 'Sparks', race: 'human', look: LOOK, cls: 'electrician', level },
  });
  openRoom(sim);
  for (const { id } of sim.floor.dummies) sim.combat.removeTarget(id);
  const me = local(sim);
  const landed = [];
  sim.game.events.on('effectsLanded', (event) => landed.push(event));
  const cast = (id) => {
    me.intent.command = { type: 'setLoadout', slots: [id, null, null, null] };
    sim.game.step();
    me.body.setPosition(0, 0, 0);
    press(sim, 'skillPressed', 0);
    sim.game.step();
    assert.equal(me.cast?.skillId, id, `${id} was not cast`);
  };
  /** Cast and step until it has landed. Returns the seconds that took after the press. */
  const land = (id) => {
    const before = landed.length;
    cast(id);
    for (let steps = 0; steps < 180; steps += 1) {
      if (landed.length > before) return steps * STEP;
      sim.game.step();
    }
    return assert.fail(`${id} never landed`);
  };
  const dummy = (x, z) => dummyAt(sim, x, z);
  return { sim, me, body: me.body, cast, land, dummy };
}

const lost = (dummy) => dummy.maxHp - dummy.hp;

function near(actual, expected, slack = STEP + 1e-6) {
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not ${expected}`);
}

test('the Electrician is live, and is the only class that is', () => {
  assert.deepEqual(Object.values(CLASSES).filter((cls) => cls.live).map((cls) => cls.id), ['electrician']);
});

test('its skills have the shapes of the table, and each roots its caster', () => {
  const shapes = {
    bolt_from_the_blue: [{ kind: 'circle', radius: 1, range: 8, delay: 0.35 }, 'foes'],
    static_cling: [{ kind: 'projectile', speed: 14, range: 9, radius: 0.25, burst: 0.6 }, 'foes'],
    forked_lightning: [{ kind: 'chain', range: 8, jumps: 5, jumpRange: 5 }, 'foes'],
    jump_start: [{ kind: 'circle', radius: 4, range: 0 }, 'allies'],
    plasma_lance: [{ kind: 'beam', range: 10, width: 0.4, pierce: true }, 'foes'],
    handheld_emp: [{ kind: 'cone', range: 4, arcHalf: Math.PI * 0.2 }, 'foes'],
    unsafe_voltage: [{ kind: 'chain', range: 7, jumps: 0 }, 'foes'],
    ion_storm: [{ kind: 'circle', radius: 5, range: 0 }, 'foes'],
  };
  assert.deepEqual(Object.keys(shapes), [...OWN]);
  for (const [id, [shape, hits]] of Object.entries(shapes)) {
    assert.deepEqual([SKILLS[id].shape, SKILLS[id].hits, SKILLS[id].rooted], [shape, hits, true], id);
  }
});

test('it knows its first two skills at level 1, and the rest at their levels and not before', () => {
  const { me } = setup();
  assert.deepEqual(me.derived.known,
    ['stapler', 'walk_it_off', 'hot_coffee', 'bolt_from_the_blue', 'static_cling']);
  assert.deepEqual(me.sheet.loadout, ['bolt_from_the_blue', 'static_cling', 'stapler', 'walk_it_off']);
  const knows = (level) => setup(level).me.derived.known.filter((id) => OWN.includes(id));
  [1, 1, 12, 13, 15, 17, 19, 22].forEach((level, index) => {
    assert.ok(knows(level).includes(OWN[index]), `${OWN[index]} at ${level}`);
    if (level > 1) assert.equal(knows(level - 1).includes(OWN[index]), false, `${OWN[index]} at ${level - 1}`);
  });
  assert.deepEqual(setup(22).me.sheet.loadout, OWN.slice(0, 4));
});

test('at level 1 Bolt from the Blue takes 39 and Stuns for 0.6 s', () => {
  const { land, dummy } = setup();
  const target = dummy(0, 3);
  land('bolt_from_the_blue');
  assert.equal(lost(target), 39);
  near(target.statuses.stunned.time, 0.6);
});

test('at level 1 Static Cling takes 19 and Slows for 3.5 s', () => {
  const { land, dummy } = setup();
  const target = dummy(0, 3);
  land('static_cling');
  assert.equal(lost(target), 19);
  near(target.slowed, 3.5);
});

test('at level 1 Unsafe Voltage takes 66 and Stuns its caster for 1 s', () => {
  const { land, dummy, body } = setup(1, { sandbox: true }); // A sandbox teaches what is not learned yet.
  const target = dummy(0, 3);
  land('unsafe_voltage');
  assert.equal(lost(target), 66);
  near(body.statuses.stunned.time, 1);
});

test('Unsafe Voltage that hits nobody still Stuns you, and the Stun ends its recovery', () => {
  const { sim, me, body, cast } = setup(1, { sandbox: true });
  const events = [];
  for (const name of ['statusApplied', 'effectsLanded', 'skillCancelled', 'chain']) {
    sim.game.events.on(name, (event) => events.push([name, event]));
  }
  cast('unsafe_voltage');
  stepFor(sim, 0.5); // The wind-up is 0.35 s.
  assert.deepEqual(events.map(([name]) => name), ['statusApplied', 'skillCancelled']);
  const [[, stun], [, cancelled]] = events;
  assert.deepEqual(stun, { targetId: 'c1', id: 'stunned', seconds: 1 });
  assert.deepEqual(cancelled, { id: 'c1', skillId: 'unsafe_voltage', phase: 'recovery' });
  assert.equal(me.cast, null);
  assert.ok(hasStatus(body, 'stunned'));
  assert.ok(me.cooldowns.unsafe_voltage > 13, 'its cooldown stays');
});

test('at level 22 Bolt from the Blue takes 74', () => {
  const { land, dummy } = setup(22);
  const target = dummy(0, 3);
  land('bolt_from_the_blue');
  assert.equal(lost(target), 74);
});

test('at level 22 Forked Lightning takes 37 from each of six', () => {
  const { land, dummy } = setup(22);
  const row = [1, 2, 3, 4, 5, 6].map((z) => dummy(0, z));
  land('forked_lightning');
  assert.deepEqual(row.map(lost), [37, 37, 37, 37, 37, 37]);
});

test('at level 22 Plasma Lance takes 95 from both of two in a line', () => {
  const { land, dummy } = setup(22);
  const row = [dummy(0, 3), dummy(0, 7)];
  land('plasma_lance');
  assert.deepEqual(row.map(lost), [95, 95]);
});

test('at level 22 Ion Storm takes 69 from all within 5 m and Slows them for 3 s', () => {
  const { land, dummy } = setup(22);
  const inside = [dummy(0, 3), dummy(-4, 0), dummy(0, -5.3)];
  const outside = dummy(5.6, 0);
  land('ion_storm');
  assert.deepEqual([...inside, outside].map(lost), [69, 69, 69, 0]);
  for (const target of inside) near(target.slowed, 3);
  assert.equal(outside.slowed, 0);
});

test('Handheld EMP ends Shielded and Hyped, and Stuns for 1.8 s', () => {
  const { sim, land, dummy } = setup(22);
  const target = dummy(0, 2);
  sim.combat.applyStatus(target, 'shielded', 30);
  sim.combat.applyStatus(target, 'hyped', 30);
  land('handheld_emp');
  assert.deepEqual(Object.keys(target.statuses), ['stunned']);
  near(target.statuses.stunned.time, 1.8);
  assert.equal(lost(target), 0);
});

test('Jump Start ends Burning, keeps Hyped and takes 1.5 s off every running cooldown', () => {
  const { sim, me, body, land } = setup(22);
  sim.combat.applyStatus(body, 'burning', 30);
  sim.combat.applyStatus(body, 'hyped', 30);
  Object.assign(me.cooldowns, { bolt_from_the_blue: 4, stapler: 3, static_cling: 1 });
  const took = land('jump_start');
  assert.deepEqual([hasStatus(body, 'burning'), hasStatus(body, 'hyped')], [false, true]);
  near(me.cooldowns.bolt_from_the_blue, 4 - 1.5 - took, 3 * STEP);
  near(me.cooldowns.stapler, 3 - 1.5 - took, 3 * STEP);
  assert.equal(me.cooldowns.static_cling, 0, 'never below nothing');
  near(me.cooldowns.jump_start, 14 - 1.5 - took, 3 * STEP); // Its own, which the press has just started.
});

for (const [level, half] of [[15, 47], [16, 96]]) {
  test(`Conducted passes on ${half} at level ${level}`, () => {
    const { sim, land, dummy } = setup(level);
    const target = dummy(0, 4);
    const other = dummy(2.5, 4);
    for (const one of [target, other]) sim.combat.applyStatus(one, 'soaked', 30);
    land('bolt_from_the_blue');
    assert.deepEqual([lost(target), lost(other)], level === 15 ? [93, half] : [half, half]);
  });
}
