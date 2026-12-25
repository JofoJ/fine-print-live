// Clear the Set: strips of the floor light up and go off a moment later, again and again,
// and faster. There is nobody to fight. The floor between the strips is safe.

import { byFloor } from '../content/live/segments.js';
import { inLine } from '../shapes.js';
import { gapBetween, isOpen, sting, upOf } from './stage.js';

const HALF = Math.PI / 2;
/** A pattern is fair if everybody can see it, and then walk out of it: how long the one takes and how fast the other is. */
const SEES = 0.6;
const WALKS = 3.6;
/** How far a safe spot is looked for, and how finely. */
const FAR = 2.6;
const RINGS = 6;
const AROUND = 12;
const STRIDE = 0.45;

const isUnder = (lanes, spot) => lanes.some((lane) => inLine(lane, spot));

/** Whether one can walk straight there: not through a wall, a table or a Curtain that is shut. */
function isStraight(from, to, isFree) {
  const steps = Math.ceil(gapBetween(from, to) / STRIDE);
  for (let i = 1; i <= steps; i += 1) {
    if (!isFree({ x: from.x + ((to.x - from.x) * i) / steps, z: from.z + ((to.z - from.z) * i) / steps })) return false;
  }
  return true;
}

/** How far one gets, having seen it, in a warning so long. */
const inTime = ({ total }) => Math.min(FAR, (total - SEES) * WALKS);

/** The nearest spot off the strips that can be walked straight to, or null if there is none within so far. */
function nearestSafe(lanes, body, isFree, within = FAR) {
  const at = (x, z) => ({ x, z, radius: body.radius + 0.1 });
  if (!isUnder(lanes, at(body.x, body.z))) return { x: body.x, z: body.z };
  for (let ring = 1; ring <= RINGS; ring += 1) {
    const far = (ring / RINGS) * within;
    for (let i = 0; i < AROUND; i += 1) {
      const angle = (i / AROUND) * Math.PI * 2;
      const spot = at(body.x + Math.sin(angle) * far, body.z + Math.cos(angle) * far);
      if (!isUnder(lanes, spot) && isStraight(body, spot, isFree)) return { x: spot.x, z: spot.z };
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
function draw(stage, warn) {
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
  const isFree = (spot) => isOpen(stage, spot, 0.4);
  const within = inTime(warn);
  return tries.find((lanes) => people.every(({ body }) => nearestSafe(lanes, body, isFree, within)))
    ?? plain[0].filter((lane) => !people.some(({ body }) => inLine(lane, body))); // Nobody is lit who has nowhere to go.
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
    const warn = { left: total, total };
    Object.assign(now, { lanes: draw(stage, warn), warn });
    ctx.events.emit('rowsLit', { x: now.x, z: now.z, beat: now.beat });
    return null;
  },

  gold: ({ beat, caught }, { each }, floor) => (beat - caught) * byFloor(each, floor),

  /** Off the strips by the shortest way, and nowhere else. */
  aim({ lanes, beat, warn }, { body }, { collision }) {
    const isFree = ({ x, z }) => collision.isFree(x, z, 0.4, { as: 'contestant' });
    const spot = (warn && nearestSafe(lanes, body, isFree, inTime(warn))) ?? nearestSafe(lanes, body, isFree);
    return { ...(spot ?? { x: body.x, z: body.z }), stop: 0.05, turn: warn ? beat + 1 : 0 };
  },
};
