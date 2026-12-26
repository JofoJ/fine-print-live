import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { AIController } from '../../src/game/ai.js';
import { createSim } from '../../src/game/sim.js';
import { TIDE } from '../../src/game/tide.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { Ahead, carryOn } from '../../src/net/ahead.js';
import { digestSim, sharedState } from '../../src/net/digest.js';
import { Lockstep } from '../../src/net/lockstep.js';
import { unpackIntent } from '../../src/net/wire.js';

const FRAME = 1 / 60;
const ANA = { name: 'Ana', race: 'mothfolk', look: { body: 1, color: 2 } };
const BEN = { name: 'Ben', race: null, look: { body: 0, color: 4 } };
const KILLED = { amount: 10_000, type: 'blunt', knockback: 1 };

/** A bot that plays through one contestant's Intent, as in lockstep.test.mjs. */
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

/** A reader that does what `keys(frame, intent)` says. */
const by = (keys) => (sim, seat) => {
  let frame = 0;
  return () => {
    frame += 1;
    Object.assign(sim.game.contestants[seat].intent, { moveX: 0, moveZ: 0 });
    keys(frame, sim.game.contestants[seat].intent);
  };
};
const still = by(() => {});

/**
 * Two pages over a slow line, the first of them drawn ahead or not. All that either sends, and a
 * hash of every tick of both, are kept. `drop` is the seconds during which nothing gets through.
 */
function play({ drawn = true, seconds, delay = 0.12, readers = [botFor, botFor], drop = null, change = () => {}, look = () => {}, ...options }) {
  const rng = new RNG('network');
  let now = 0;
  let mail = [];
  const sent = [];
  const ticks = [[], []];
  const intents = [];
  const reports = [];
  const pages = [0, 1].map((seat) => {
    const sim = createSim({ seed: 'two', contestants: [ANA, BEN], local: seat, ...options });
    const lockstep = new Lockstep({
      sim,
      seat,
      readLocal: readers[seat](sim, seat),
      onDesync: (report) => reports.push(report),
      send(text) {
        sent.push(`${seat} ${text}`);
        mail.push({ at: now + delay + rng.next() * 0.01, to: 1 - seat, text });
      },
    });
    change(sim);
    sim.game.events.on('tick', () => ticks[seat].push(digestSim(sim)));
    return { sim, lockstep };
  });
  const [{ sim, lockstep }] = pages;
  const { game } = sim;
  const [me] = game.contestants;
  const ahead = new Ahead(me, (body, after) => carryOn(sim, body, after));
  if (drawn) {
    game.events.on('tick', () => ahead.note(game.tick));
    for (const type of ['contestantsWoke', 'broughtIn', 'escaped', 'floorChanged']) game.events.on(type, () => ahead.reset());
  }
  const isDown = () => drop && now >= drop[0] && now < drop[1];
  let wasDown = false;
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    now += FRAME;
    if (isDown()) mail = [];
    // As the relay does it: each hears again what it missed.
    if (wasDown && !isDown()) {
      pages.forEach((page, i) => {
        for (const text of page.lockstep.framesAfter(pages[1 - i].lockstep.theirsLast)) pages[1 - i].lockstep.receive(text);
      });
    }
    wasDown = isDown();
    const due = mail.filter(({ at }) => at <= now);
    mail = mail.filter(({ at }) => at > now);
    for (const { to, text } of due) pages[to].lockstep.receive(text);
    for (const page of pages) page.lockstep.advance(FRAME * rng.float(0.8, 1.2));
    if (drawn && game.gameState === 'playing') {
      const before = JSON.stringify(me.intent);
      look({ frame, seen: ahead.look(lockstep.coming(), game.tick, FRAME), me, sim, lockstep, ahead });
      if (JSON.stringify(me.intent) !== before) intents.push(frame);
    }
  }
  assert.deepEqual(reports, []);
  assert.deepEqual(intents, []);
  return { sent, ticks, states: pages.map((page) => sharedState(page.sim).hash), pages };
}

/** Play the same twice, with the figure drawn ahead and without, and find nothing else different. */
function assertOnlyDrawn(options) {
  let guessed = 0;
  const on = play({ ...options, look: ({ seen }) => { if (seen) guessed += 1; } });
  const off = play({ ...options, drawn: false });
  assert.ok(guessed > 60, `it was drawn ahead at all: ${guessed}`);
  assert.deepEqual(on.states, off.states);
  assert.deepEqual(on.ticks, off.ticks);
  assert.deepEqual(on.sent, off.sent);
  return on;
}

test('drawing ahead changes no state and no message: a dropped line, rolls, skills, swings, the stairs and a death', () => {
  const seen = { cast: 0, rolled: 0, swung: 0, died: 0 };
  const keys = by((frame, intent) => {
    if (frame > 270 && frame < 420) { // on the stairs, and through the card at the foot of them
      intent.interactPressed = frame % 30 === 0;
      return;
    }
    intent.moveX = frame % 160 < 80 ? 1 : -1;
    if (frame % 90 === 20) intent.dodgePressed = true;
    if (frame % 90 === 50) intent.skillPressed[0] = true;
    if (frame % 90 === 75) intent.attackPressed = true;
  });
  const { pages: [{ sim }] } = assertOnlyDrawn({
    seconds: 11,
    floor: 1,
    readers: [keys, still],
    drop: [1.5, 2.5],
    change({ game, rooms, floor, combat, onBeforeStep }) {
      game.events.on('skillCast', () => { seen.cast += 1; });
      game.events.on('dodge', () => { seen.rolled += 1; });
      game.events.on('contestantDied', () => { seen.died += 1; });
      onBeforeStep(() => {
        if (game.contestants[0].body.attack) seen.swung += 1;
        if (game.tick === 290) rooms.byId(floor.dungeon.exitRoomId).state = 'cleared';
        if (game.tick === 300) {
          const { x, z } = floor.interactables.stairs;
          game.contestants.forEach(({ body }, i) => body.setPosition(x + i * 0.6 - 0.3, z, 0));
        }
        const [{ body }] = game.contestants;
        if (game.tick === 540) combat.hurt(body, { ...KILLED, x: body.x + 1, z: body.z });
      });
    },
  });
  assert.equal(sim.game.floorNumber, 2);
  assert.ok(Object.values(seen).every((times) => times > 0), JSON.stringify(seen));
});

test('nor does it in a fight that bots play', () => {
  let hurt = 0;
  assertOnlyDrawn({
    seconds: 12,
    fixture: true,
    sandbox: false,
    monsters: 4,
    change: ({ game }) => game.events.on('contestantHit', () => { hurt += 1; }),
  });
  assert.ok(hurt > 0);
});

/** Ana alone in the practice room, going by `keys`, on a line of 240 ms there and back. */
const inPractice = (keys, look, options = {}) => play({ seconds: 6, fixture: true, readers: [by(keys), still], look, ...options });

const WALKS = {
  'a key': (frame, intent) => { intent.moveX = frame % 60 < 40 ? 1 : 0; },
  // Half way over, and never the same way for two frames.
  'the stick of a gamepad': (frame, intent) => {
    const tilt = frame % 60 < 40 ? 0.5 : 0;
    Object.assign(intent, { moveX: tilt * Math.cos(frame / 25), moveZ: tilt * Math.sin(frame / 25) });
  },
};
for (const [what, walk] of Object.entries(WALKS)) test(`${what} moves the figure on the next frame, and it is drawn where the body then goes`, () => {
  const start = 200;
  let first = null;
  let bodyFirst = null;
  let from = null;
  const guesses = new Map();
  const wrong = [];
  inPractice((frame, intent) => { if (frame > start) walk(frame, intent); }, ({ frame, seen, me: { body }, sim, ahead, lockstep }) => {
    if (guesses.has(sim.game.tick)) wrong.push(Math.hypot(guesses.get(sim.game.tick).x - body.x, guesses.get(sim.game.tick).z - body.z));
    if (seen && Number.isInteger(ahead.at.tick)) guesses.set(ahead.at.tick, { x: seen.x, z: seen.z });
    if (lockstep.mineLast <= start) from = { x: body.x, z: body.z, keyAt: frame + 1 };
    else if (first === null && Math.hypot((seen ?? body).x - from.x, (seen ?? body).z - from.z) > 1e-4) first = frame;
    if (bodyFirst === null && Math.hypot(body.x - from.x, body.z - from.z) > 1e-4) bodyFirst = frame;
  });
  assert.equal(first - from.keyAt, 0);
  assert.ok(bodyFirst - from.keyAt >= 6, `the body itself was ${bodyFirst - from.keyAt} frames behind`);
  assert.ok(wrong.length > 60, `${wrong.length}`);
  assert.ok(Math.max(...wrong) < 1e-9, `${Math.max(...wrong)}`);
});

const TROUBLE = {
  stunned: ({ body }) => { body.statuses.stunned = { time: 1 }; },
  slowed: ({ body }) => { body.slowed = 1; },
  knocked: ({ body }, sim) => { sim.combat.hurt(body, { ...KILLED, amount: 1, knockback: 3, x: body.x + 1, z: body.z }); },
  dead: ({ body }, sim) => { sim.combat.hurt(body, { ...KILLED, x: body.x + 1, z: body.z }); },
};
for (const [name, bring] of Object.entries(TROUBLE)) {
  test(`one ${name} is soon drawn as played, and never leaps there`, () => {
    let last = null;
    let farthest = 0;
    let playedAt = null;
    inPractice((frame, intent) => { intent.moveX = frame % 120 < 60 ? 1 : -1; }, ({ frame, seen, me: { body }, sim }) => {
      const { x, z } = seen ?? body;
      if (last) farthest = Math.max(farthest, Math.hypot(x - last.x, z - last.z));
      last = { x, z };
      if (sim.game.tick >= 200 && !seen) playedAt ??= frame;
      if (sim.game.tick >= 200 && playedAt === null) assert.ok(sim.game.tick < 260, 'still not as played');
    }, {
      seconds: 4.5,
      change: (sim) => sim.onBeforeStep(() => { if (sim.game.tick === 200) bring(sim.game.contestants[0], sim); }),
    });
    assert.ok(playedAt !== null);
    assert.ok(farthest < 0.25, `${farthest}`);
  });
}

test('a roll that breaks off a cast is drawn no faster than a roll', () => {
  const sim = createSim({ seed: 'two', fixture: true, contestants: [ANA, BEN], local: 0 });
  const [me] = sim.game.contestants;
  const { body } = me;
  const ahead = new Ahead(me);
  const right = { ...me.intent, moveX: 1 };
  const frames = Array(12).fill('127,0,0,0,0');
  let last = body;
  me.cast = {}; // it is let go the tick after the roll has begun
  for (let tick = 1; tick <= 10; tick += 1) {
    body.update(FRAME, 0, { ...right, dodgePressed: tick === 1 });
    if (tick === 2) me.cast = null;
    ahead.note(tick);
    const { x, z } = ahead.look(frames, tick, FRAME) ?? body;
    assert.ok(Math.hypot(x - last.x, z - last.z) < 0.2, `${tick}: ${Math.hypot(x - last.x, z - last.z)}`);
    last = { x, z };
  }
  assert.ok(last.x > 1);
});

/** Ana walking to the right on the first page, ten ticks ahead; `play(tick)` is before the body's own step. */
function walkOn(play, ticks = 60) {
  const sim = createSim({ seed: 'two', fixture: true, contestants: [ANA, BEN], local: 0 });
  const [me] = sim.game.contestants;
  const ahead = new Ahead(me);
  const seen = [];
  for (let tick = 1; tick <= ticks; tick += 1) {
    const frames = play(tick, me) ?? Array(10).fill('60,0,0,0,0');
    me.body.update(FRAME, 0, { ...me.intent, moveX: 60 / 127 });
    ahead.note(tick);
    const { x, z } = ahead.look(frames, tick, FRAME) ?? me.body;
    seen.push({ x, z, lead: x - me.body.x, off: Math.hypot(ahead.offX, ahead.offZ), rest: ahead.rest });
  }
  return seen;
}

test('one the game puts clear of a door is drawn there at once, and guessed at as before', () => {
  const seen = walkOn((tick, { body }) => { if (tick === 40) body.moveTo(body.x + 0.7, body.z); });
  assert.ok(seen[38].lead > 0.1);
  assert.ok(seen[39].x - seen[38].x > 0.7);
  assert.ok(Math.abs(seen[39].lead - seen[38].lead) < 1e-6, `${seen[38].lead} and ${seen[39].lead}`);
  assert.ok(seen[39].off < 1e-6 && seen[39].rest === 0, JSON.stringify(seen[39]));
});

/** Ana on a floor that moves under her, ten ticks ahead with `frame` for each: how far the figure is from where she will be. */
function carriedOn(sim, { seconds, frame, x, z }) {
  const [me] = sim.game.contestants;
  const { body } = me;
  body.moveTo(x, z);
  const ahead = new Ahead(me, (at, after) => carryOn(sim, at, after));
  const [played, drawn] = [[], []];
  for (let tick = 1; tick <= seconds * 60; tick += 1) {
    for (const each of sim.game.contestants) Object.assign(each.body, { hurtInvuln: 1e6 });
    unpackIntent(frame, me.intent);
    sim.game.step();
    ahead.note(tick);
    played.push({ x: body.x, z: body.z });
    const at = ahead.look(Array(10).fill(frame), tick, FRAME) ?? body;
    drawn.push({ x: at.x, z: at.z });
  }
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  return { went: gap(played[0], played.at(-1)), wrong: drawn.slice(30, -10).map((at, i) => gap(at, played[30 + i + 10])) };
}

test('nor does it on a causeway at high water', () => {
  const change = (sim) => {
    const { x, z } = sim.floor.dungeon.tidal.filter(({ flow }) => flow).sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
    sim.tide.restore({ phase: 'high', clock: TIDE.high });
    for (const { body } of sim.game.contestants) body.moveTo(x, z);
  };
  const across = by((frame, intent) => Object.assign(intent, { moveX: Math.sin(frame / 20), moveZ: Math.cos(frame / 20) }));
  assertOnlyDrawn({ seconds: 6, floor: 10, change, readers: [across, still] });
});

test('one whom the current of a causeway, a walkway or a revolve takes along is drawn where it takes them', () => {
  const tide = createSim({ seed: 'two', floor: 10, contestants: [ANA, BEN], local: 0 });
  const causeway = tide.floor.dungeon.tidal.filter(({ flow }) => flow).sort((a, b) => b.width * b.depth - a.width * a.depth)[0];
  tide.tide.restore({ phase: 'high', clock: TIDE.high });
  const { x, z, width, depth, flow } = causeway;
  const [alongX, alongZ] = [Math.sign(flow.x), Math.sign(flow.z)];
  const ride = carriedOn(tide, { seconds: 1.2, frame: '0,0,0,0,0', x: x - alongX * (width / 2 - 1), z: z - alongZ * (depth / 2 - 1) });
  assert.ok(ride.went > 5, `carried ${ride.went}`);
  assert.ok(Math.max(...ride.wrong) < 0.1, `causeway: ${Math.max(...ride.wrong)} m from where she is`);

  const hall = createSim({ seed: 'two', floor: 5, contestants: [ANA, BEN], local: 0 });
  const [belt] = [...hall.floor.walkways].sort((a, b) => b.halfX * b.halfZ - a.halfX * a.halfZ);
  const [byX, byZ] = [Math.sign(belt.carries.x), Math.sign(belt.carries.z)];
  const onBelt = carriedOn(hall, { seconds: 1.2, frame: '0,0,0,0,0', x: belt.x - byX * (belt.halfX - 0.5), z: belt.z - byZ * (belt.halfZ - 0.5) });
  assert.ok(onBelt.went > 1, `carried ${onBelt.went}`);
  assert.ok(Math.max(...onBelt.wrong) < 0.1, `walkway: ${Math.max(...onBelt.wrong)} m from where she is`);

  const [stage] = Object.keys(FLOORS).map(Number).filter((number) => FLOORS[number].build({ seed: 'two' }).revolves?.length);
  const backstage = createSim({ seed: 'two', floor: stage, contestants: [ANA, BEN], local: 0 });
  const revolve = backstage.game.revolves.find(({ roomId }) => roomId === null) ?? backstage.game.revolves[0];
  const spot = Array.from({ length: 40 }, (_, i) => ({ x: revolve.x + Math.cos(i) * revolve.radius * 0.6, z: revolve.z + Math.sin(i) * revolve.radius * 0.6 }))
    .find((at) => backstage.collision.isFree(at.x, at.z, 0.6));
  backstage.revolves.restore([{ id: revolve.id, at: 0, phase: 'turning', clock: 3.6 }]);
  const round = carriedOn(backstage, { seconds: 3, frame: '0,0,0,0,0', ...spot });
  assert.ok(round.went > 1, `carried ${round.went}`);
  assert.ok(Math.max(...round.wrong) < 0.1, `revolve: ${Math.max(...round.wrong)} m from where she is`);
});

test('a key pressed again in a cast is no reason to draw the figure back', () => {
  const seen = walkOn((tick, me) => {
    if (tick === 40) {
      me.cast = {};
      me.body.hold = 'free';
      me.body.castPose = { castKind: 'spell', castProgress: 0 };
    }
    return tick < 40 ? null : ['60,0,0,0,0', '60,0,0,0,2', ...Array(8).fill('60,0,0,0,0')];
  });
  for (let i = 39; i < seen.length; i += 1) {
    assert.ok(seen[i].x >= seen[i - 1].x && seen[i].off < 1e-6, `${i}: ${seen[i].x - seen[i - 1].x}, ${seen[i].off}`);
  }
});

test('a frame that took long is no moment to guess in', () => {
  const sim = createSim({ seed: 'two', fixture: true, contestants: [ANA, BEN], local: 0 });
  const ahead = new Ahead(sim.game.contestants[0]);
  const walking = Array(8).fill('127,0,0,0,0');
  assert.equal(ahead.look(walking, 0, 0.1), null);
  assert.equal(ahead.look(walking, 0, 0.1), null);
  for (let i = 0; i < 40; i += 1) ahead.look(walking, 0, FRAME);
  assert.ok(ahead.look(walking, 0, FRAME).x > sim.game.contestants[0].body.x + 0.1);
});

test('the body is only read', () => {
  const sim = createSim({ seed: 'two', fixture: true, contestants: [ANA, BEN], local: 0 });
  const [me] = sim.game.contestants;
  const ahead = new Ahead(me);
  const before = JSON.stringify([me.body.snapshot(), me.body.pose, me.body.poseSeq, me.intent, me.held, me.cooldowns, sharedState(sim).hash]);
  const frames = ['127,0,0,0,0', '127,0,0,0,4', '0,127,0,0,0', '0,0,0,0,2', '0,0,0,0,128'];
  for (let i = 0; i < 30; i += 1) ahead.look(frames, 0, FRAME);
  assert.equal(JSON.stringify([me.body.snapshot(), me.body.pose, me.body.poseSeq, me.intent, me.held, me.cooldowns, sharedState(sim).hash]), before);
});
