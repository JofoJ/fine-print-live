// What is heard of Holding Over: its six events, what the Receiver's people do, and the machines that go while a green is held.

import test from 'node:test';
import assert from 'node:assert/strict';
import { placeScene } from '../../src/audio/scene.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { FLOORS } from '../../src/world/floors/index.js';

const dungeon = FLOORS[12].build({ seed: 'sounds' });
const green = dungeon.rooms.find(({ name }) => name === 'The Lower Green');

function at({ x, z }, state) {
  const holding = { greens: [{ roomId: green.id, machine: 'weather', state }], notice: null };
  return placeScene({ game: { holding, time: 0, rooms: dungeon.rooms.map(({ id }) => ({ id, state: 'cleared' })), local: () => ({ body: { x, z } }) }, floor: { dungeon, enemies: null } });
}
const here = { x: green.cx, z: green.cz };

test('a machine hums on a green that is held, and not on one that is lost or yet to be won', () => {
  const [held, lost, fresh] = ['held', 'lost', 'new'].map((state) => at(here, state));
  assert.ok(held.pitch !== lost.pitch && held.level > lost.level);
  assert.deepEqual(lost, fresh);
  assert.deepEqual(at({ x: -99, z: -99 }, 'held'), at({ x: -99, z: -99 }, 'lost'));
});

test('each of its events has a sound, and those that mean different things do not sound the same', () => {
  const played = [
    SOUNDS.noticeServed({}), SOUNDS.noticeAnswered({}), SOUNDS.greenHeld({ by: 'contestants' }), SOUNDS.greenHeld({ by: 'neighbours' }), SOUNDS.greenLost({}), SOUNDS.greenRetaken({}),
    ...['weather', 'spot', 'crane', 'another'].map((machine) => SOUNDS.machineStarted({ machine })),
    ...['tagged', 'tagLost', 'carriedOff', 'putDown', 'turnedOver', 'turnedBack', 'lotTaken', 'lotRetaken'].map((type) => SOUNDS[type]()),
  ];
  for (const layers of played) for (const { gain, duration } of layers) assert.ok(gain > 0 && gain < 0.4 && duration > 0 && duration < 3);
  assert.equal(new Set(played.map((layers) => JSON.stringify(layers))).size, played.length);
  const pitches = (layers) => layers.filter(({ type, freq }) => type === 'triangle' && freq > 200).map(({ freq }) => freq);
  assert.ok(pitches(SOUNDS.greenLost({})).every((freq, i, all) => i === 0 || freq < all[i - 1]), 'a loss goes down');
});
