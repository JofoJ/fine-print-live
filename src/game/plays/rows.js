// Clear the Set: strips of the floor light up and go off a moment later, again and again,
// and faster. There is nobody to fight. The floor between the strips is safe.

import { byFloor } from '../content/live/segments.js';
import { inLine } from '../shapes.js';
import { gapBetween, isOpen, sting, upOf } from './stage.js';

const HALF = Math.PI / 2;
/** How near a safe spot has to be to everybody for a pattern to be fair, and how finely it is looked for. */
const FAIR = 2.6;
const RINGS = 6;
const AROUND = 12;

const isUnder = (lanes, spot) => lanes.some((lane) => inLine(lane, spot));

/** The nearest open spot off the strips, or null if there is none within `FAIR`. */
function nearestSafe(lanes, body, isFree) {
  const at = (x, z) => ({ x, z, radius: body.radius + 0.1 });
  if (!isUnder(lanes, at(body.x, body.z))) return { x: body.x, z: body.z };
  for (let ring = 1; ring <= RINGS; ring += 1) {
    const far = (ring / RINGS) * FAIR;
    for (let i = 0; i < AROUND; i += 1) {
      const angle = (i / AROUND) * Math.PI * 2;
      const spot = at(body.x + Math.sin(angle) * far, body.z + Math.cos(angle) * far);
      if (!isUnder(lanes, spot) && isFree(spot)) return { x: spot.x, z: spot.z };
    }
  }
  return null;
}

/** Strips across the whole room, side by side with safe floor between them. `turned` runs them the other way. */
function rows({ x, z, width, depth }, { wide, between }, shift, turned) {
  const across = turned ? width : depth;
  const lanes = [];
  for (let at = -shift; at < across + wide; at += wide + between) {
    lanes.push(turned
      ? { x: x + at, z, facing: 0, length: depth, width: wide }
      : { x, z: z + at, facing: HALF, length: width, width: wide });
  }
  return lanes;
}

/** A cross through everybody who is up. */
function crosses({ x, z, width, depth }, { wide }, people) {
  return people.flatMap(({ body }) => [
    { x: body.x, z, facing: 0, length: depth, width: wide }, { x, z: body.z, facing: HALF, length: width, width: wide }]);
}

/** The strips of a beat: the first pattern the draw gives that leaves everybody somewhere to go. */
function draw(stage) {
  const { ctx, now, tuning, floor } = stage;
  const room = ctx.rooms.dungeon.rooms[now.roomId];
  const rng = stage.rng('beat', now.beat);
  const people = upOf(stage);
  const turned = now.beat % 2 === 1;
  const gap = tuning.wide + tuning.between;
  const shifts = rng.shuffle([0, 1, 2, 3, 4, 5]).map((i) => (i * gap) / 6);
  const plain = shifts.map((shift) => rows(room, tuning, shift, turned));
  const crossed = crosses(room, tuning, people);
  // Every third is aimed at whoever is there. Further down, a few are both.
  const both = now.beat % 4 === 3 && floor >= tuning.bothFrom;
  const tries = both ? [...plain.map((lanes) => [...lanes, ...crossed]), ...plain] : now.beat % 3 === 2 ? [crossed, ...plain] : plain;
  const isFree = (spot) => isOpen(stage, spot, 0.35);
  return tries.find((lanes) => people.every(({ body }) => nearestSafe(lanes, body, isFree))) ?? tries.at(-1);
}

export const rowsPlay = {
  setUp: () => ({ beat: 0, caught: 0, lanes: [], warn: null, pause: 0 }),

  step(stage, dt) {
    const { now, tuning, ctx, floor } = stage;
    if (now.warn) {
      now.warn.left -= dt;
      if (now.warn.left > 0) return null;
      const hit = upOf(stage).filter(({ body }) => isUnder(now.lanes, body) && sting(stage, body, byFloor(tuning.damage, floor)));
      ctx.events.emit('rowsLanded', { x: now.x, z: now.z, caught: hit.length });
      if (hit.length > 0) now.caught += 1;
      Object.assign(now, { beat: now.beat + 1, lanes: [], warn: null, pause: tuning.pause });
      return now.beat >= tuning.beats ? now.caught <= tuning.misses : null;
    }
    now.pause -= dt;
    if (now.pause > 0) return null;
    const [slow, quick] = tuning.warn;
    const total = slow + (quick - slow) * (now.beat / (tuning.beats - 1));
    Object.assign(now, { lanes: draw(stage), warn: { left: total, total } });
    ctx.events.emit('rowsLit', { x: now.x, z: now.z, beat: now.beat });
    return null;
  },

  gold: ({ beat, caught }, { each }, floor) => (beat - caught) * byFloor(each, floor),

  /** Off the strips, by the shortest way. */
  aim({ lanes }, { body }, { collision }) {
    const spot = lanes.length > 0 ? nearestSafe(lanes, body, ({ x, z }) => collision.isFree(x, z, 0.35, { as: 'contestant' })) : null;
    return spot && gapBetween(spot, body) > 0.05 ? { ...spot, stop: 0.05 } : null;
  },
};
