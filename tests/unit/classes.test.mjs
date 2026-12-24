// The classes in play: each one, signed and left to the bot, clears a room with its own
// skills, and the same seed plays the same way twice.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, SKILLS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';

const LIVE = Object.values(CLASSES).filter(({ live }) => live);
const LOOK = { body: 1, color: 2 };

/** The practice room with four monsters in it, no dummies, and the bot at the keys. */
function fight(cls, { level = 9, seconds = 60, seed = 'a room each' } = {}) {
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
  test(`${name} clears a room at level 9 with skills of its own`, () => {
    const { me, cast, left } = fight(id);
    assert.equal(left, 0, `${left} left standing`);
    assert.ok(me.body.alive, 'it went down');
    assert.ok([...cast].some((skill) => skills.includes(skill)), 'it cast none of its own');
  });
}

test('the same seed plays every class the same way twice', () => {
  for (const { id } of LIVE) {
    const [first, second] = [0, 1].map(() => hashSim(fight(id, { level: 15, seconds: 8, seed: 'twice' }).sim));
    assert.equal(first, second, id);
  }
});
