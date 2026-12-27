// Aim help: what a contestant shoots goes to a foe near the way they face.

import test from 'node:test';
import assert from 'node:assert/strict';

import { markedFoe } from '../../src/game/aiming.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { SKILLS } from '../../src/game/skills.js';
import { hashSim } from '../../src/game/stateHash.js';
import { swingsFor } from '../../src/game/swings.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const RANGED = swingsFor({ kind: 'ranged', type: 'blunt', stat: 'reflexes', power: 6 });
const BLADE = swingsFor({ kind: 'blade', type: 'blunt', stat: 'brawn', power: 6 });
const DEGREE = Math.PI / 180;

/** The open room, the contestant at the origin facing +z, a ranged weapon in hand and these skills. */
function setup({ swings = RANGED, slots = ['loophole', 'cinder_bolt', 'fire_drill', 'before_you_blink'], walls = [] } = {}) {
  const sim = practiceSim();
  const me = local(sim);
  openRoom(sim);
  sim.collision.addMany(walls);
  withLoadout(sim, slots);
  me.body.swings = swings;
  me.body.mp = me.body.maxMp = 200;
  me.body.stamina = me.body.maxStamina = 200;
  const at = (degrees, gap) => dummyAt(sim, Math.sin(degrees * DEGREE) * gap, Math.cos(degrees * DEGREE) * gap);
  const attack = (seconds = 1.2) => { press(sim, 'attackPressed'); stepFor(sim, seconds); };
  const cast = (slot, seconds = 1.2) => { press(sim, 'skillPressed', slot); stepFor(sim, seconds); };
  return { sim, me, body: me.body, at, attack, cast };
}

const hurt = (foe) => foe.hp < 600;

test('a shot goes to a foe that the eight ways of the keys cannot point at', () => {
  for (const degrees of [-22, -11, 11, 22]) {
    for (const [what, act] of [['weapon', ({ attack }) => attack()], ['beam', ({ cast }) => cast(0)], ['bolt', ({ cast }) => cast(1)]]) {
      const scene = setup();
      const foe = scene.at(degrees, 6);
      act(scene);
      assert.equal(hurt(foe), true, `${what} at ${degrees} degrees`);
      assert.ok(Math.abs(scene.body.facing - degrees * DEGREE) < 0.01, 'the contestant faces who they shoot');
    }
  }
});

test('a foe behind is not shot while the keys ask for another way, and is when they ask for none', () => {
  const held = setup();
  const chaser = held.at(180, 4);
  held.me.intent.moveZ = 1;
  held.attack(0.5);
  assert.equal(hurt(chaser), false);
  assert.equal(held.body.facing, 0);

  const free = setup();
  const other = free.at(180, 4);
  free.attack();
  assert.equal(hurt(other), true);
});

test('who is ahead comes before who is nearer and behind', () => {
  const { at, attack } = setup();
  const behind = at(170, 2);
  const ahead = at(10, 6);
  attack();
  assert.deepEqual([hurt(ahead), hurt(behind)], [true, false]);
});

test('of two ahead, facing picks between them, and distance when it does not', () => {
  const facing = setup();
  const [faced, aside] = [facing.at(5, 5), facing.at(50, 4)];
  facing.attack();
  assert.deepEqual([hurt(faced), hurt(aside)], [true, false], 'the one faced');

  const near = setup();
  const [far, close] = [near.at(0, 6.5), near.at(18, 3)];
  near.attack();
  assert.deepEqual([hurt(far), hurt(close)], [false, true], 'the nearer of two much the same way');
});

test('a shot stays on a foe that walks across it', () => {
  for (const pace of [-3, 3]) {
    const { sim, at } = setup();
    const foe = at(0, 6);
    press(sim, 'attackPressed');
    for (let i = 0; i < 90 && !hurt(foe); i += 1) {
      foe.x += pace / 60;
      sim.game.step();
    }
    assert.equal(hurt(foe), true, `at ${pace} metres a second`);
  }
});

test('nobody is aimed at through a wall, out of range or in a room not yet live', () => {
  const walled = setup({ walls: [{ type: 'box', x: 1.5, z: 3, halfX: 1.5, halfZ: 0.2 }] });
  const hidden = walled.at(20, 6);
  const seen = walled.at(-30, 6);
  walled.attack();
  assert.deepEqual([hurt(hidden), hurt(seen)], [false, true]);

  const far = setup();
  far.at(20, 8);
  far.attack(0.1);
  assert.equal(far.body.facing, 0);

  const held = setup();
  held.at(20, 5).held = true;
  held.attack(0.1);
  assert.equal(held.body.facing, 0);
});

test('a cone turns only when it would catch nobody', () => {
  const inside = setup();
  inside.at(30, 4);
  inside.cast(2, 0.1);
  assert.equal(inside.body.facing, 0);

  const outside = setup();
  const foe = outside.at(-59, 4);
  outside.cast(2);
  assert.equal(hurt(foe), true);
});

test('a blade and a dash go the way the contestant faces, whoever is beside it', () => {
  const blade = setup({ swings: BLADE });
  blade.at(40, 4);
  blade.attack(0.1);
  assert.equal(blade.body.facing, 0);
  const dash = setup();
  dash.at(40, 4);
  dash.cast(3, 0.1);
  assert.equal(dash.body.facing, 0);
});

test('a monster and whatever else shoots without a contestant gets no help', () => {
  const { sim, body, at } = setup();
  const foe = at(25, 5);
  resolveAttack(body.ctx, { source: body, record: SKILLS.cinder_bolt, origin: { x: 0, z: 0 }, facing: 0 });
  stepFor(sim, 1.2);
  assert.equal(hurt(foe), false);
});

test('whom an attack and a shot are meant for is in the hash', () => {
  const { sim, body, at } = setup();
  at(15, 6);
  press(sim, 'attackPressed');
  sim.game.step();
  const before = hashSim(sim);
  const { targetId } = body.attack;
  assert.ok(targetId);
  body.attack.targetId = null;
  assert.notEqual(hashSim(sim), before);
  body.attack.targetId = targetId;
  while (!sim.fields.projectiles.length) sim.game.step();
  const [shot] = sim.fields.projectiles;
  assert.equal(shot.seeks, targetId);
  const flying = hashSim(sim);
  shot.seeks = null;
  assert.notEqual(hashSim(sim), flying);
});

test('the mark is on the foe the next shot goes to, and on nobody for who shoots nothing', () => {
  const { sim, me, at } = setup();
  const foe = at(20, 6);
  assert.equal(markedFoe(sim, me), foe);
  me.body.swings = BLADE;
  assert.equal(markedFoe(sim, me), foe, 'by the skills in the slots');
  withLoadout(sim, [null, null, null, null]);
  assert.equal(markedFoe(sim, me), null);
});
