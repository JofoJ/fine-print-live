// The classes in play: each one, signed and left to the bot, clears a room with its own
// skills, and the same seed plays the same way twice.

import test from 'node:test';
import assert from 'node:assert/strict';

import { chooseSkill } from '../../src/game/botSkills.js';
import { CLASSES, SKILLS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';

const LIVE = Object.values(CLASSES).filter(({ live }) => live);
const LOOK = { body: 1, color: 2 };

/** The practice room with four monsters in it, no dummies, and the bot at the keys. */
function fight(cls, { level = 13, seconds = 60, seed = 'a room each' } = {}) {
  const sim = createSim({
    seed, fixture: true, sandbox: false, ai: true, monsters: 4,
    contestant: { name: 'Bot', race: 'human', look: LOOK, cls, level },
  });
  const me = sim.game.local();
  const monsters = [...sim.floor.enemies.enemies.values()];
  const cast = new Set();
  sim.game.events.on('skillCast', ({ skillId }) => cast.add(skillId));
  let steps = 0;
  while (steps < seconds * 60 && me.body.alive && monsters.some(({ alive }) => alive)) {
    sim.game.step();
    steps += 1;
  }
  return { sim, me, cast, left: monsters.filter(({ alive }) => alive).length };
}

test('twenty-four classes are live, each with eight live skills that say what they do', () => {
  assert.equal(LIVE.length, 24);
  for (const { id, skills, color, plays } of LIVE) {
    assert.equal(skills.length, 8, id);
    assert.match(color, /^#[0-9a-f]{6}$/, id);
    assert.ok(plays.length > 0, id);
    for (const skill of skills) assert.ok(SKILLS[skill].live && SKILLS[skill].does, skill);
  }
  assert.equal(new Set(LIVE.map(({ color }) => color)).size, LIVE.length, 'two share a colour');
});

for (const { id, name, skills } of LIVE) {
  test(`${name} clears a room at level 13 with skills of its own`, () => {
    const { me, cast, left } = fight(id);
    assert.equal(left, 0, `${left} left standing`);
    assert.ok(me.body.alive, 'it went down');
    assert.ok([...cast].some((skill) => skills.includes(skill)), 'it cast none of its own');
  });
}

test('the same seed plays every class the same way twice', () => {
  for (const { id } of LIVE) {
    const [first, second] = [0, 1].map(() => hashSim(fight(id, { level: 23, seconds: 8, seed: 'twice' }).sim));
    assert.equal(first, second, id);
  }
});

test('the bot leaves alone a skill that could do nothing, and takes the one it left longest', () => {
  const body = { alive: true, x: 0, z: 0, hp: 100, maxHp: 100, stamina: 50, mp: 50 };
  const contestant = { body, cast: null, cooldowns: {}, sheet: { gold: 0, loadout: ['blink_strike', 'mend_sort_of', 'lacerate', null], spare: [null, null, null, null] } };
  const near = [{ x: 0, z: 2, radius: 0.4 }];
  assert.equal(chooseSkill(contestant, [], {}), null, 'nobody there');
  assert.equal(chooseSkill(contestant, [{ x: 0, z: 30, radius: 0.4 }], {}), null, 'out of reach');
  assert.equal(chooseSkill(contestant, near, { 0: 5, 2: 1 }).slot, 2);
  assert.equal(chooseSkill(contestant, near, { 0: 1, 2: 5 }).slot, 0);
  contestant.cooldowns = { blink_strike: 1, lacerate: 1 };
  assert.equal(chooseSkill(contestant, near, {}), null, 'no heal at full Health');
  body.hp = 40;
  assert.equal(chooseSkill(contestant, near, {}).slot, 1);
});

test('nothing can hit a contestant for a second after it blinks', () => {
  const sim = createSim({
    seed: 'slip', fixture: true, contestant: { name: 'Runner', race: 'human', look: LOOK, cls: 'courier', level: 9 },
  });
  const { body } = sim.game.local();
  sim.game.step();
  body.slipAway(1);
  const { hp } = body;
  sim.combat.hurt(body, { amount: 20, type: 'blunt', x: 1, z: 0 });
  assert.equal(body.hp, hp);
  for (let step = 0; step < 62; step += 1) sim.game.step();
  sim.combat.hurt(body, { amount: 20, type: 'blunt', x: 1, z: 0 });
  assert.ok(body.hp < hp);
});
