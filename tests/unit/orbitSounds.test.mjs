// What is heard of the gravity of Low Orbit and of its count, off the rules' state.

import test from 'node:test';
import assert from 'node:assert/strict';
import { placeScene } from '../../src/audio/scene.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { newGravity } from '../../src/game/gravity.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';

const built = buildLowOrbit({ seed: 'sounds' });
const dungeon = { ...built, theme: { ...built.theme, look: 'orbit' } };
const last = dungeon.rooms[dungeon.exitRoomId];
const [galley] = dungeon.switches;

/** What it sounds like at a place, `time` seconds in. */
function at({ x, z }, { time = 0, state = 'hold', count, alive = true, lever = {} } = {}) {
  const gravity = newGravity(dungeon);
  Object.assign(gravity.switches[0], lever);
  const enemies = new Map([['mission_control-1', { kind: 'mission_control', alive, count }]]);
  const rooms = dungeon.rooms.map(({ id }) => ({ id, state: id === dungeon.exitRoomId ? state : 'cleared' }));
  return placeScene({ game: { gravity, time, rooms, local: () => ({ body: { x, z } }) }, floor: { dungeon, enemies: { enemies } } });
}
const hall = { x: -999, z: -999 };

test('the air of a room goes up a third as it goes light, over the change, and there only', () => {
  const [heavy, half, light] = [{ light: false }, { light: false, turning: 0.25 }, { light: true }].map((lever) => at(galley, { lever }));
  assert.ok(Math.abs(light.pitch / heavy.pitch - 1.26) < 0.001 && half.pitch > heavy.pitch && half.pitch < light.pitch);
  assert.deepEqual([heavy.light, light.light], [false, true]);
  assert.equal(at(hall, { lever: { light: true } }).pitch, heavy.pitch);
});

test('the count is said low in the halls, out loud in the last room, and nowhere else', () => {
  assert.deepEqual(at(hall, { time: 3.5 }).said, { number: 11, loud: false });
  assert.deepEqual(at({ x: last.cx, z: last.cz }, { state: 'live', count: 6.4 }).said, { number: 7, loud: true });
  assert.equal(at(galley).said, undefined);
  assert.equal(at(hall, { alive: false }).said, undefined);
  const loudest = (loud) => Math.max(...SOUNDS.countSaid({ number: 5, loud }).map(({ gain }) => gain));
  assert.ok(loudest(false) < loudest(true) / 3);
});

test('a switch goes up for light and down for weight, and no two numbers next to each other sound alike', () => {
  const tone = (light) => SOUNDS.switchThrown({ light, seconds: 0.5 }).find(({ type }) => type === 'sine');
  assert.ok(tone(true).endFreq > tone(true).freq && tone(false).endFreq < tone(false).freq);
  for (let number = 1; number <= 14; number += 1) assert.notDeepEqual(SOUNDS.countSaid({ number }), SOUNDS.countSaid({ number: number - 1 }));
  for (const name of ['gravitySet', 'switchHeld', 'slammed', 'ringsOn']) assert.ok(SOUNDS[name]({}).length > 0, name);
  const weight = (into) => SOUNDS.slammed({ into }).reduce((sum, { gain }) => sum + gain, 0);
  assert.ok(weight(9) > weight(3));
});
