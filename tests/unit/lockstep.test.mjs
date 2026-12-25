import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { AIController } from '../../src/game/ai.js';
import { createSim } from '../../src/game/sim.js';
import { firstDifference, sharedState } from '../../src/net/digest.js';
import { LOCKSTEP, Lockstep } from '../../src/net/lockstep.js';

const FRAME = 1 / 60;
const ANA = { name: 'Ana', race: 'mothfolk', look: { body: 1, color: 2 } };
const BEN = { name: 'Ben', race: null, look: { body: 0, color: 4 } };

/**
 * The bot as a player at a keyboard: it writes one contestant's Intent and is no part of
 * the state, so what it keeps for itself goes on a stand-in for the game.
 */
function botFor(sim, seat) {
  const contestant = sim.game.contestants[seat];
  const game = Object.create(sim.game, { local: { value: () => contestant } });
  game.mode = 'attract';
  const ai = new AIController({
    game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields,
    enabled: () => true, seed: 100 + seat,
  });
  return (dt) => {
    game.goal = 'idle';
    ai.update(dt, sim.game.time);
  };
}

/** Two pages, each with its own sim, and a network between them that is slow, uneven and out of order. */
function twoPages({ seed = 'two', map = 'office', delay = 0.05, jitter = 0.03, readers = [botFor, botFor], roundTrips = [], ...options } = {}) {
  const rng = new RNG('network');
  let now = 0;
  let stalledUntil = 0;
  let mail = [];
  const reports = [];
  const pages = [0, 1].map((seat) => {
    const sim = createSim({ seed, map, contestants: [ANA, BEN], local: seat, ...options });
    const lockstep = new Lockstep({
      sim,
      seat,
      send: (text) => mail.push({ at: Math.max(stalledUntil, now + delay + rng.next() * jitter), to: 1 - seat, text }),
      readLocal: readers[seat](sim, seat),
      onDesync: (report) => reports.push(report),
      roundTrip: roundTrips[seat],
    });
    return { sim, lockstep, open: true };
  });
  return {
    pages,
    reports,
    /** `each(pages, frame)` runs before each frame of both pages. */
    run(seconds, each = () => {}) {
      for (let frame = 0; frame < seconds * 60; frame += 1) {
        now += FRAME;
        const due = mail.filter(({ at }) => at <= now).sort((a, b) => a.at - b.at);
        mail = mail.filter(({ at }) => at > now);
        for (const { to, text } of due) if (pages[to].open) pages[to].lockstep.receive(text);
        each(pages, frame);
        // Two screens never draw at the same moment, nor quite evenly.
        for (const page of pages) if (page.open) page.lockstep.advance(FRAME * rng.float(0.7, 1.3));
      }
    },
    drop: () => { mail = []; },
    /** Nothing arrives for so long, and then everything at once, as after a lost packet. */
    stall(seconds) { stalledUntil = now + seconds; },
  };
}

/** The first few places where two states differ, as text. */
function differences(a, b, path = '', found = []) {
  if (found.length > 5 || Object.is(a, b)) return found;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[key], b[key], `${path}.${key}`, found);
  } else {
    found.push(`${path}: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
  }
  return found;
}

function assertSame([a, b]) {
  const [last, other] = [a, b].map(({ lockstep }) => [...lockstep.hashes]);
  const shared = last.filter(([tick]) => other.some(([each]) => each === tick));
  assert.ok(shared.length > 0);
  for (const [tick, hash] of shared) assert.equal(new Map(other).get(tick), hash, `tick ${tick}`);
}

function assertOneGame({ pages, reports }) {
  if (reports.length > 1) {
    const [a, b] = reports;
    assert.fail(`Apart at tick ${a.tick}: ${JSON.stringify(firstDifference(a.trace, b.trace))} ${
      differences(JSON.parse(a.state), JSON.parse(b.state)).join('; ')}`);
  }
  assert.equal(reports.length, 0);
  const [a, b] = pages.map(({ lockstep }) => lockstep.getInfo().hashes);
  const shared = Object.keys(a).filter((tick) => tick in b);
  assert.ok(shared.length > 0);
  for (const tick of shared) assert.equal(a[tick], b[tick], `tick ${tick}`);
}

test('two pages stay in one state through a minute of Floor 1, a cleared room and a death', () => {
  const two = twoPages();
  const seen = { cleared: 0, died: 0 };
  two.pages[0].sim.game.events.on('roomCleared', () => { seen.cleared += 1; });
  two.pages[0].sim.game.events.on('contestantDied', () => { seen.died += 1; });
  for (const { sim } of two.pages) {
    // At one tick in both: Ben dies in his first fight after ten seconds, and at twenty that
    // fight is won, however the bots were doing.
    const killed = { amount: 10_000, type: 'blunt', knockback: 1 };
    const { body } = sim.game.contestants[1];
    let diedIn = null;
    let won = false;
    sim.onBeforeStep((dt, time) => {
      if (!diedIn && time > 10 && body.alive && sim.rooms.isLive(body)) {
        diedIn = sim.rooms.fightOf(body);
        sim.combat.hurt(body, { ...killed, x: body.x + 1, z: body.z });
      } else if (diedIn && !won && time > 20) {
        won = true;
        const { id } = diedIn; // By now he may have been put back somewhere else.
        const there = [...sim.floor.enemies.enemies.values()].filter(({ alive, roomId }) => alive && roomId === id);
        for (const enemy of there) sim.combat.hurt(enemy, { ...killed, x: enemy.x + 1, z: enemy.z });
      }
    });
  }
  two.run(60);
  assertOneGame(two);
  assert.ok(seen.cleared > 0 && seen.died > 0, JSON.stringify(seen));
  for (const { sim } of two.pages) assert.ok(sim.game.tick > 58 * 60, `it kept its pace: ${sim.game.tick}`);
});

const walk = (moveX, moveZ) => (sim, seat) => () => Object.assign(sim.game.contestants[seat].intent, { moveX, moveZ });

test('two go down the stairs together, on the word of either, and stay in one state', () => {
  const still = () => () => {};
  const press = (sim, seat) => () => {
    if (sim.game.gameState === 'results' && sim.game.tick % 30 === 0) sim.game.contestants[seat].intent.interactPressed = true;
  };
  const two = twoPages({ map: undefined, floor: 1, readers: [still, press] });
  for (const { sim } of two.pages) {
    sim.onBeforeStep(() => {
      if (sim.game.tick === 60) sim.rooms.byId(sim.floor.dungeon.exitRoomId).state = 'cleared';
      if (sim.game.tick !== 90) return;
      const { x, z } = sim.floor.interactables.stairs;
      sim.game.contestants.forEach(({ body }, i) => body.setPosition(x + i * 0.6 - 0.3, z, 0));
    });
  }
  two.run(8);
  assertOneGame(two);
  assert.deepEqual(two.pages.map(({ sim }) => [sim.game.floorNumber, sim.game.gameState]), [[2, 'playing'], [2, 'playing']]);
});

test('the delay follows the network, up and down, and is no more than it needs', () => {
  const near = twoPages({ readers: [walk(1, 0), walk(0, 1)], delay: 0.005, jitter: 0.002, fixture: true });
  near.run(12);
  for (const { lockstep } of near.pages) assert.ok(lockstep.delay <= 4, `${lockstep.delay}`);
  const far = twoPages({ readers: [walk(1, 0), walk(0, 1)], delay: 0.12, jitter: 0.03, fixture: true });
  far.run(12);
  for (const { lockstep, sim } of far.pages) {
    assert.ok(lockstep.delay >= 7 && lockstep.delay <= 14, `${lockstep.delay}`);
    assert.ok(sim.game.tick > 11 * 60, `${sim.game.tick}`);
  }
  assertOneGame(far);
});

test('a long line that was measured in the lobby costs no pause in the first seconds', () => {
  const ticksOf = (roundTrips) => {
    const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], delay: 0.15, jitter: 0.01, fixture: true, roundTrips });
    two.run(5);
    assertOneGame(two);
    return two.pages.map(({ sim }) => sim.game.tick);
  };
  for (const ticks of ticksOf([])) assert.ok(ticks < 270, `${ticks}, so there is nothing to mend`);
  // Of 300, and the first Intent is on its way for 10 of them.
  for (const ticks of ticksOf([300, 300])) assert.ok(ticks >= 283, `${ticks}`);
});

test('a start that was guessed too long is put right within seconds, for the one it is too long for', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], delay: 0.02, jitter: 0.004, fixture: true, roundTrips: [5000, 40] });
  assert.deepEqual(two.pages.map(({ lockstep }) => lockstep.delay), [LOCKSTEP.guessDelay, 5]);
  two.run(4);
  for (const { lockstep } of two.pages) assert.ok(lockstep.delay <= 5, `${lockstep.delay}`);
  assertOneGame(two);
});

test('a line nobody has measured starts as short as it can', () => {
  const { pages } = twoPages({ fixture: true, roundTrips: [null, NaN] });
  assert.deepEqual(pages.map(({ lockstep }) => lockstep.delay), [LOCKSTEP.firstDelay, LOCKSTEP.firstDelay]);
});

test('one stall of the network does not make every press after it slow', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], fixture: true });
  two.run(6);
  const settled = two.pages.map(({ lockstep }) => lockstep.delay);
  two.stall(0.7);
  two.run(3);
  two.pages.forEach(({ lockstep }, i) => assert.ok(lockstep.delay <= settled[i] + 3, `${settled[i]} to ${lockstep.delay}`));
  assertOneGame(two);
});

test('a press and a command are played once, in both, however many ticks a page runs at a time', () => {
  const heard = [[], []];
  const press = (sim, seat) => {
    const { intent } = sim.game.contestants[seat];
    let left = seat === 0 ? 3 : 0;
    let at = 0;
    return () => {
      at += 1;
      if (left && at % 50 === 0) {
        left -= 1;
        intent.attackPressed = true;
        intent.command = { type: 'setLoadout', slots: ['stapler', null, null, null] };
      }
    };
  };
  const two = twoPages({ readers: [press, press], fixture: true });
  two.pages.forEach(({ sim }, page) => {
    const { contestants } = sim.game;
    sim.onBeforeStep(() => {
      const [{ intent }, other] = contestants;
      if (intent.attackPressed) heard[page].push(`${sim.game.tick} ${intent.command.type}`);
      assert.equal(other.intent.attackPressed, false);
    });
  });
  two.run(5);
  assert.equal(heard[0].length, 3);
  assert.deepEqual(heard[0], heard[1]);
  assertOneGame(two);
});

test('a command put on the Intent by the page is not lost when the delay has just come down', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], fixture: true });
  const heard = [0, 0];
  two.pages.forEach(({ sim }, page) => sim.onBeforeStep(() => {
    if (sim.game.contestants[0].intent.command) heard[page] += 1;
  }));
  two.run(3);
  const [{ sim, lockstep }] = two.pages;
  lockstep.delay -= 3; // Now the next few ticks read no player.
  sim.game.contestants[0].intent.command = { type: 'setLoadout', slots: ['stapler', null, null, null] };
  two.run(1);
  assert.deepEqual(heard, [1, 1]);
  assertOneGame(two);
});

test('one that hears nothing waits and guesses nothing, and goes on when it can', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], fixture: true });
  two.run(3);
  const [ana, ben] = two.pages;
  ben.open = false; // Ben's page is not running at all.
  two.run(2);
  const stoppedAt = ana.sim.game.tick;
  assert.ok(ana.lockstep.waited > 1.5);
  assert.ok(stoppedAt <= ben.sim.game.tick + ben.lockstep.delay);
  // What was sent to him while he was away is sent again, some of it twice.
  ben.open = true;
  for (const text of ana.lockstep.framesAfter(ben.lockstep.theirsLast - 3)) ben.lockstep.receive(text);
  two.run(3);
  assert.ok(ana.sim.game.tick > stoppedAt + 150, `${ana.sim.game.tick - stoppedAt}`);
  assert.equal(ana.lockstep.waited, 0);
  assertOneGame(two);
});

test('a page nobody looks at keeps up with the other as its Intents come in', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], fixture: true });
  two.run(2);
  const [ana, ben] = two.pages;
  const { advance } = ben.lockstep;
  ben.lockstep.advance = () => ben.lockstep.keepUp(); // As its messages would call it.
  two.run(4);
  assert.ok(ana.sim.game.tick > 5.5 * 60, `${ana.sim.game.tick}`);
  ben.lockstep.advance = advance;
  two.run(1);
  assertOneGame(two);
});

test('when one leaves, the other plays on alone from an agreed tick', () => {
  const two = twoPages();
  two.run(8);
  const [ana, ben] = two.pages;
  ben.open = false;
  const left = [];
  ana.sim.game.events.on('contestantLeft', ({ id, name }) => left.push(`${id} ${name} ${ana.sim.game.tick}`));
  two.run(0.5);
  const tick = ana.lockstep.theirsLast + 1; // The relay's count of what Ben sent.
  ana.lockstep.otherLeft(tick);
  two.run(10);
  assert.deepEqual(left, [`c2 Ben ${tick - 1}`]);
  assert.deepEqual(ana.sim.game.contestants.map(({ id }) => id), ['c1']);
  assert.ok(ana.sim.game.tick > tick + 9 * 60);
});

test('two games that come apart are noticed within a second or so, and where they first differ', () => {
  const two = twoPages({ readers: [walk(1, 0), walk(0, 1)], fixture: true });
  two.run(3);
  two.pages[0].sim.game.contestants[1].body.x += 1e-9;
  const tick = two.pages[0].sim.game.tick + 1;
  two.run(2);
  assert.equal(two.reports.length, 2);
  const [a, b] = two.reports;
  assert.equal(a.tick, b.tick);
  assert.ok(a.trace.length < 3500);
  assert.deepEqual(firstDifference(a.trace, b.trace), { tick, parts: ['contestants'] });
});

test('which contestant a page plays changes nothing in the state they share', () => {
  const [a, b] = [0, 1].map((local) => createSim({ seed: 'same', map: 'office', contestants: [ANA, BEN], local }));
  for (const { game } of [a, b]) for (let i = 0; i < 90; i += 1) game.step();
  assert.equal(sharedState(a).hash, sharedState(b).hash);
  assert.equal(a.game.local().id, 'c1');
  assert.equal(b.game.local().id, 'c2');
});
