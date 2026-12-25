// Flight Risk: a strongbox with legs, and everybody after it. It is quicker than a walk, and
// has to stop for breath. Whoever touches it shakes gold out of it, and it bolts.

import { byFloor } from '../content/live/segments.js';
import { pointAhead, travel } from '../shapes.js';
import { gapBetween, openFloor, upOf } from './stage.js';

const WAYS = 16;
/** Where it looks for a wall on each way, in metres, and what one is worth against a metre further from whoever is after it. */
const LOOKS = Object.freeze([0.5, 1.2, 1.9, 2.6]);
const WALL = 1.6;
const THINKS = 0.15;

const nearest = (people, spot) => Math.min(...people.map(({ body }) => gapBetween(body, spot)));

/** The way that gets it furthest from whoever is nearest without running into a wall. It would sooner go on than turn. */
function wayOut({ ctx: { collision } }, runner, people, radius) {
  let best = null;
  for (let i = 0; i < WAYS; i += 1) {
    const facing = (i / WAYS) * Math.PI * 2;
    const free = LOOKS.findIndex((far) => !collision.isFree(runner.x + Math.sin(facing) * far, runner.z + Math.cos(facing) * far, radius));
    const looked = free < 0 ? LOOKS.length : free;
    const end = pointAhead(runner, facing, looked === 0 ? 0 : LOOKS[looked - 1]);
    const score = nearest(people, end) - WALL * (1 - looked / LOOKS.length) + Math.cos(facing - runner.facing) * 0.5;
    if (!best || score > best.score + 1e-9) best = { facing, score };
  }
  return best.facing;
}

export const runnerPlay = {
  setUp(stage) {
    const people = upOf(stage);
    const spots = openFloor(stage);
    const far = spots.sort((a, b) => nearest(people, b) - nearest(people, a))[0] ?? { x: stage.now.x, z: stage.now.z };
    return { runner: { ...far, facing: 0, breath: stage.tuning.run, bolt: 0, turnIn: 0 }, caught: 0 };
  },

  step(stage, dt) {
    const { now, tuning, ctx } = stage;
    const { runner } = now;
    const people = upOf(stage);
    if (people.length === 0) return null;
    runner.bolt = Math.max(0, runner.bolt - dt);
    const by = runner.bolt === 0 && people.find(({ body }) => gapBetween(body, runner) <= tuning.reach);
    if (by) {
      now.caught += 1;
      Object.assign(runner, { bolt: tuning.bolt, breath: tuning.run, turnIn: 0 });
      ctx.events.emit('runnerCaught', { id: by.id, x: runner.x, z: runner.z, caught: now.caught });
      if (now.caught >= tuning.need) return true;
    }
    // It runs until its breath is gone, and has it back after as long as the `rest`.
    runner.breath -= dt;
    if (runner.breath <= -tuning.rest) runner.breath = tuning.run;
    runner.turnIn -= dt;
    if (runner.turnIn <= 0) {
      runner.facing = wayOut(stage, runner, people, tuning.radius);
      runner.turnIn = THINKS;
    }
    const speed = runner.bolt > 0 ? tuning.speed.bolt : runner.breath > 0 ? tuning.speed.run : tuning.speed.spent;
    const step = travel(runner, { x: Math.sin(runner.facing), z: Math.cos(runner.facing) }, speed * dt, { radius: tuning.radius, collision: ctx.collision });
    if (ctx.rooms.roomAt(step)?.id === now.roomId) Object.assign(runner, { x: step.x, z: step.z });
    if (step.blocked) runner.turnIn = Math.min(runner.turnIn, 0.05);
    return null;
  },

  gold: ({ caught }, { each }, floor) => caught * byFloor(each, floor),

  aim: ({ runner }) => ({ x: runner.x, z: runner.z, stop: 0.1 }),
};
