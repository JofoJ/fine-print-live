import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import {
  clearEdges,
  clearIntent,
  copyIntent,
  createIntent,
  normalizeMove,
} from '../../src/core/intent.js';
import { createAccumulator, FIXED_STEP } from '../../src/core/loop.js';
import { deriveSeed, hashSeed, normalizeSeed, RNG } from '../../src/core/rng.js';
import { Game } from '../../src/game/game.js';

test('RNG: same seed produces the same stream', () => {
  const a = new RNG('alpha');
  const b = new RNG('alpha');
  const first = Array.from({ length: 20 }, () => a.next());
  const second = Array.from({ length: 20 }, () => b.next());
  assert.deepEqual(first, second);
  assert.ok(first.every((value) => value >= 0 && value < 1));
});

test('RNG: different seeds and string/number normalization differ', () => {
  const a = Array.from({ length: 8 }, () => new RNG('alpha').next());
  const b = new RNG('beta');
  const c = new RNG(12345);
  const d = new RNG(12346);
  assert.notDeepEqual(a, Array.from({ length: 8 }, () => b.next()));
  assert.notEqual(c.next(), d.next());
  assert.equal(normalizeSeed(12345), normalizeSeed(12345));
  assert.equal(normalizeSeed(0), 0x9e3779b9);
  assert.equal(hashSeed(''), hashSeed(''));
  assert.notEqual(deriveSeed(1, 'floor', 1), deriveSeed(1, 'floor', 2));
});

test('RNG: int, float, chance, pick, and shuffle stay in range', () => {
  const rng = new RNG('ranges');
  for (let i = 0; i < 500; i += 1) {
    const integer = rng.int(-3, 5);
    assert.ok(Number.isInteger(integer));
    assert.ok(integer >= -3 && integer <= 5);
    const value = rng.float(2, 4);
    assert.ok(value >= 2 && value < 4);
    assert.equal(typeof rng.chance(0.5), 'boolean');
  }
  const source = [1, 2, 3, 4, 5];
  const shuffled = rng.shuffle(source);
  assert.deepEqual(source, [1, 2, 3, 4, 5]);
  assert.deepEqual([...shuffled].sort(), source);
  assert.ok(source.includes(rng.pick(source)));
  assert.equal(rng.pick([]), undefined);
});

test('RNG: fork is deterministic for the same call position', () => {
  const a = new RNG('fork');
  const b = new RNG('fork');
  assert.equal(a.fork('ai').next(), b.fork('ai').next());
  assert.notEqual(a.fork('ai').next(), a.fork('loot').next());
});

test('EventBus: on, emit, off, once, and listener counts', () => {
  const bus = new EventBus();
  const seen = [];
  const off = bus.on('hit', (payload) => seen.push(payload));
  assert.equal(bus.emit('hit', 1), 1);
  assert.equal(bus.emit('hit', 2), 1);
  assert.deepEqual(seen, [1, 2]);
  assert.equal(bus.listenerCount('hit'), 1);

  let onceCount = 0;
  bus.once('kill', () => {
    onceCount += 1;
  });
  bus.emit('kill');
  bus.emit('kill');
  assert.equal(onceCount, 1);
  assert.equal(bus.listenerCount('kill'), 0);

  off();
  assert.equal(bus.emit('hit', 3), 0);
  assert.equal(bus.listenerCount(), 0);

  let order = 0;
  bus.on('multi', () => {
    order = order * 10 + 1;
  });
  bus.on('multi', () => {
    order = order * 10 + 2;
  });
  bus.emit('multi');
  assert.equal(order, 12);
  bus.clear();
  assert.equal(bus.listenerCount(), 0);
});

test('Intent: normalize diagonal movement and copy/clear fields', () => {
  const diagonal = normalizeMove(1, 1);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9);
  assert.ok(diagonal.x > 0 && diagonal.z > 0);
  assert.deepEqual(normalizeMove(0.25, 0), { x: 0.25, z: 0 });
  assert.deepEqual(normalizeMove('bad', Infinity), { x: 0, z: 0 });

  const source = createIntent();
  source.moveX = 1;
  source.attackPressed = true;
  const target = createIntent();
  copyIntent(target, source);
  assert.equal(target.moveX, 1);
  assert.equal(target.attackPressed, true);
  clearIntent(target);
  assert.deepEqual(target, createIntent());
});

test('the Intent has the full shape', () => {
  assert.deepEqual(createIntent(), {
    moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, hasAim: false,
    attackPressed: false, dodgePressed: false,
    skillPressed: [false, false, false, false],
    swapPressed: false,
    restorativePressed: false, gadgetPressed: false,
    interactPressed: false, encorePressed: false, leavePressed: false, command: null,
  });
});

test('an Intent with every field set copies whole and clears to a new one', () => {
  const source = {
    moveX: 0.5, moveZ: -0.5, aimX: 3, aimZ: -2, hasAim: true,
    attackPressed: true, dodgePressed: true,
    skillPressed: [true, true, true, true],
    swapPressed: true,
    restorativePressed: true, gadgetPressed: true,
    interactPressed: true, encorePressed: true, leavePressed: true, command: { type: 'x' },
  };
  const target = copyIntent(createIntent(), source);
  assert.deepEqual(target, source);
  assert.deepEqual(clearIntent(target), createIntent());
});

test('copyIntent does not share arrays or commands', () => {
  const a = createIntent(); const b = createIntent();
  a.skillPressed[2] = true; a.command = { type: 'x', n: 1 };
  copyIntent(b, a);
  a.skillPressed[2] = false; a.command.n = 2;
  assert.equal(b.skillPressed[2], true);
  assert.equal(b.command.n, 1);
});

test('clearEdges drops presses and keeps move and aim', () => {
  const i = createIntent();
  Object.assign(i, { moveX: 1, aimX: 3, hasAim: true, attackPressed: true, gadgetPressed: true, command: { type: 'x' } });
  i.skillPressed[0] = true;
  clearEdges(i);
  assert.deepEqual([i.moveX, i.aimX, i.hasAim], [1, 3, true]);
  assert.deepEqual([i.attackPressed, i.gadgetPressed, i.skillPressed[0], i.command], [false, false, false, null]);
});

test('Accumulator: emits exact fixed steps and tracks interpolation alpha', () => {
  const accumulator = createAccumulator();
  let steps = 0;
  assert.equal(accumulator.advance(FIXED_STEP / 2, () => steps++), 0);
  assert.ok(Math.abs(accumulator.alpha - 0.5) < 1e-9);
  assert.equal(accumulator.advance(FIXED_STEP / 2, () => steps++), 1);
  assert.equal(steps, 1);
  assert.ok(accumulator.alpha < 1e-9);
  assert.equal(accumulator.advance(FIXED_STEP * 3.5, () => steps++), 3);
  assert.equal(steps, 4);
  assert.ok(Math.abs(accumulator.alpha - 0.5) < 1e-9);
});

test('Accumulator: clamps long stalls and drops unbounded backlog', () => {
  const accumulator = createAccumulator({ maxFrameDelta: 0.1, maxSteps: 4 });
  let steps = 0;
  assert.equal(accumulator.advance(30, () => steps++), 4);
  assert.equal(steps, 4);
  assert.ok(accumulator.pending < FIXED_STEP);

  const fresh = createAccumulator({ maxFrameDelta: 0.05, maxSteps: 8 });
  let freshSteps = 0;
  assert.equal(fresh.advance(10, () => freshSteps++), 3);
  assert.equal(freshSteps, 3);

  accumulator.reset();
  assert.equal(accumulator.pending, 0);
  assert.equal(accumulator.advance(Number.NaN, () => steps++), 0);
  assert.equal(accumulator.advance(-1, () => steps++), 0);
});

test('Game: state shape, deterministic advance, and core actions', () => {
  const game = new Game({ seed: 'unit-test' });
  const initial = game.state();
  assert.equal(initial.mode, 'player');
  assert.equal(initial.gameState, 'playing');
  assert.equal(initial.floorNumber, 1);
  assert.equal(initial.gold, 0);
  assert.equal(initial.slain, 0);
  assert.equal(typeof initial.goal, 'string');
  assert.deepEqual(initial.contestants, []);
  assert.equal(initial.localId, null);
  assert.equal(initial.tick, 0);
  assert.equal(initial.runSeed, normalizeSeed('unit-test'));

  assert.deepEqual(game.act('ping'), { ok: true, result: 'pong' });
  assert.equal(game.act('nope').ok, false);
  assert.equal(game.act('advance', { seconds: -1 }).ok, false);

  const result = game.act('advance', { seconds: 1 });
  assert.equal(result.ok, true);
  assert.equal(result.result.steps, 60);
  const after = game.state();
  assert.equal(after.tick, 60);
  assert.equal(after.time, 1);

  const other = new Game({ seed: 'unit-test' });
  other.act('advance', { seconds: 1 });
  assert.deepEqual(other.state(), after);

  let ticks = 0;
  game.events.on('tick', () => {
    ticks += 1;
  });
  game.act('advance', { seconds: 0.5 });
  assert.equal(ticks, 30);
});

test('a Game needs a seed', () => {
  assert.throws(() => new Game(), TypeError);
  for (const seed of [undefined, null, '']) assert.throws(() => new Game({ seed }), TypeError);
  assert.doesNotThrow(() => new Game({ seed: 0 }));
});
