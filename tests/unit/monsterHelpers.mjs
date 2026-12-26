// What the tests of Floors 2 and 3's monsters share: a fight of one against one in an open room.

import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { NavGrid } from '../../src/world/navigation.js';
import { local, openRoom, practiceSim, stepFor } from './helpers.mjs';

export const STEP = 1 / 60;

/** The monsters' and the bot's grid is the practice room's, which is smaller and has crates in it. */
export function openGrid(sim) {
  const navGrid = new NavGrid({ bounds: sim.collision.bounds, collision: sim.collision });
  navGrid.buildFromCollision();
  sim.floor.enemies.navGrid = navGrid;
  sim.floor.navGrid = navGrid;
}

/** Give the practice room a gravity switch, as a room of Low Orbit has, that is down or up. */
export function lighten(sim, starts = true) {
  sim.gravity.load({ switches: [{ id: 'practice', roomId: null, x: 0, z: 0, starts }] });
}

/** One awake monster at the origin of an open room, unfolded, and the contestant this far in front of it. */
export function duel(kind, { gap = 2, hp = 50000, seed = 'practice', folded = false, light = false } = {}) {
  const sim = practiceSim({ seed });
  openRoom(sim);
  openGrid(sim);
  if (light) lighten(sim);
  const { body } = local(sim);
  body.maxHp = hp;
  body.hp = hp;
  body.setPosition(0, gap, Math.PI);
  const spawn = (which, options) => sim.combat.byId(sim.floor.enemies.spawnEnemy(which, { attackCooldown: 0, ...options }).id);
  const enemy = spawn(kind, { x: 0, z: 0 });
  Object.assign(enemy, { queued: null, folded });
  return { sim, body, enemy, spawn, landed: hitsOn(sim) };
}

/** Everything that lands on a contestant from here on, status ticks aside: damage, or the word 'slowed'. */
export function hitsOn(sim) {
  const landed = [];
  sim.game.events.on('contestantHit', ({ dot, damage }) => { if (!dot) landed.push(damage); });
  return landed;
}

/** Keep a monster from every move but this one, or from all of them. */
export function only(enemy, moveId = null) {
  for (const { id } of LIVE_MONSTERS[enemy.kind].moves) enemy.cooldowns[id] = id === moveId ? 0 : 999;
}

/** Let only this move be picked, and step until the wind-up starts. */
export function windUp(sim, enemy, moveId) {
  only(enemy, moveId);
  enemy.attackCooldown = 0;
  const { phase = 1, to } = LIVE_MONSTERS[enemy.kind].moves.find(({ id }) => id === moveId);
  if (phase > 1) enemy.phase = 2;
  // One that reaches nobody by itself only ever follows another.
  if (to === 0) enemy.queued = { move: moveId, wait: 0, near: false };
  for (let i = 0; i < 600 && enemy.state !== 'windup'; i += 1) stepFor(sim, STEP);
  assert.equal(enemy.state, 'windup', `${enemy.kind} never used ${moveId}`);
  assert.equal(enemy.move, moveId);
}

/** Step until a wind-up has settled where it will land. */
export function settle(sim, enemy) {
  while (enemy.state === 'windup' && enemy.telegraph < 0.93) stepFor(sim, STEP);
}

/** Let what it is doing play out, and nothing follow. */
export function finish(sim, enemy, seconds = 3) {
  for (let i = 0; i < seconds * 60; i += 1) {
    if (enemy.state !== 'windup') Object.assign(enemy, { attackCooldown: 99, queued: null });
    stepFor(sim, STEP);
  }
}

/** Use a move once on somebody who stands still, or who steps to `aside` { x, z } once it has settled. What it dealt. */
export function strike(kind, moveId, { gap, aside = null, seconds, seed, light }) {
  const { sim, body, enemy, landed } = duel(kind, { gap, seed, light });
  windUp(sim, enemy, moveId);
  settle(sim, enemy);
  if (aside) body.setPosition(aside.x ?? body.x, aside.z ?? body.z, 0);
  finish(sim, enemy, seconds);
  return landed;
}
