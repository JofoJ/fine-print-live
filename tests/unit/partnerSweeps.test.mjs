// What a skill covered is drawn for every contestant, and a partner's is the fainter one.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../../src/game/sim.js';
import { PARTNERS } from '../../src/render/hud/combatNumbers.js';
import { VfxSystem } from '../../src/render/vfx.js';

const LOOK = { body: 0, color: 0 };

function drawn({ hidden = false } = {}) {
  const sim = createSim({
    seed: 'sweeps', map: 'office', fixture: true,
    contestants: [{ name: 'Ana', race: 'mothfolk', look: LOOK }, { name: 'Ben', race: 'gargoyle', look: LOOK }],
  });
  const scene = new THREE.Scene();
  const vfx = new VfxSystem({
    scene, game: sim.game, events: sim.game.events, pickups: sim.pickups, isHidden: () => hidden,
    materials: { get: () => new THREE.MeshBasicMaterial(), getSprite: () => new THREE.SpriteMaterial() }, textures: {},
  });
  const sweeps = () => scene.children.filter(({ name }) => name === 'SkillSweep');
  return { sim, vfx, sweeps };
}

const landed = (skillId) => ({ skillId, facing: 0, resolved: true });

test('a skill of each contestant is drawn where they stand, a partner\'s fainter and of the same shape', () => {
  const { sim, vfx, sweeps } = drawn();
  sim.game.contestants.forEach((contestant, i) => {
    contestant.body.setPosition(contestant.body.x + i, contestant.body.z, 0);
    contestant.cast = landed('walk_it_off');
  });
  vfx.update(1 / 60, 0);
  const [mine, partners] = sweeps();
  assert.ok(mine.visible && partners.visible);
  assert.equal(partners.geometry, mine.geometry);
  assert.ok(Math.abs(partners.material.opacity - mine.material.opacity * PARTNERS) < 1e-9);
  [mine, partners].forEach(({ position }, i) => assert.equal(position.x, sim.game.contestants[i].body.x));
  assert.deepEqual([vfx.getInfo().sweepVisible, vfx.getInfo().partnerSweeps], [true, 1]);
  for (let i = 0; i < 60; i += 1) vfx.update(1 / 60, 0);
  assert.ok(sweeps().every(({ visible }) => !visible));
});

test('a partner\'s skill is not drawn in a room nobody here has seen, nor once they have left', () => {
  const away = drawn({ hidden: true });
  away.sim.game.contestants[1].cast = landed('walk_it_off');
  away.vfx.update(1 / 60, 0);
  assert.equal(away.vfx.getInfo().partnerSweeps, 0);
  const { sim, vfx } = drawn();
  sim.game.contestants[1].cast = landed('walk_it_off');
  vfx.update(1 / 60, 0);
  assert.equal(vfx.getInfo().partnerSweeps, 1);
  sim.game.contestants.pop();
  vfx.update(1 / 60, 0);
  assert.equal(vfx.getInfo().partnerSweeps, 0);
});
