// Handle With Care: a box is carried from one mark to another, so many times, while more
// walk in. It takes both hands: a hit, a swing, a skill or a roll drops it where one stands.

import { byFloor } from '../content/live/segments.js';
import { canWalk, gapBetween, openFloor, upOf } from './stage.js';

const handsFull = ({ attack, dodge }) => Boolean(attack || dodge);

/** Two open spots as near the wished distance apart as the room has, one of which can be walked to from the other. */
function ends(stage) {
  const { apart } = stage.tuning;
  const spots = stage.rng('ends').shuffle(openFloor(stage));
  const pairs = spots.slice(0, 24).flatMap((from) => spots.map((to) => ({ from, to, off: Math.abs(gapBetween(from, to) - apart) })));
  const here = { x: stage.now.x, z: stage.now.z };
  return pairs.sort((a, b) => a.off - b.off).find(({ from, to }) => canWalk(stage, from, to)) ?? { from: here, to: here };
}

const boxAt = ({ x, z }) => ({ x, z, by: null, wait: 0 });

export const delivery = {
  setUp(stage) {
    const { radius } = stage.tuning;
    const { from, to } = ends(stage);
    return { from: { ...from, radius }, pad: { ...to, radius }, box: boxAt(from), done: 0, sent: 0, waveIn: 0 };
  },

  step(stage, dt) {
    const { now, tuning, ctx, floor } = stage;
    const { box, pad } = now;
    const carrier = upOf(stage).find(({ id }) => id === box.by);
    if (box.by && (!carrier || handsFull(carrier.body))) this.struck(stage, box.by);
    else if (carrier) Object.assign(box, { x: carrier.body.x, z: carrier.body.z });
    if (box.by && gapBetween(box, pad) <= pad.radius) {
      now.done += 1;
      ctx.events.emit('boxDelivered', { id: box.by, x: pad.x, z: pad.z, done: now.done });
      if (now.done >= tuning.count) return true;
      now.box = boxAt(now.from);
    } else if (!box.by) {
      box.wait = Math.max(0, box.wait - dt);
      const near = upOf(stage).filter(({ body }) => !handsFull(body) && gapBetween(body, box) <= tuning.reach)
        .sort((a, b) => gapBetween(a.body, box) - gapBetween(b.body, box))[0];
      if (box.wait === 0 && near) {
        box.by = near.id;
        ctx.events.emit('boxTaken', { id: near.id, x: box.x, z: box.z });
      }
    }
    now.waveIn += dt;
    if (now.waveIn >= tuning.every && now.sent < byFloor(tuning.most, floor) && !now.next) {
      now.waveIn = 0;
      stage.send(byFloor(tuning.wave, floor));
    }
    return null;
  },

  /** Whoever was hit, swung or cast lets go of it. */
  struck({ now: { box }, ctx, tuning }, id) {
    if (box.by !== id) return;
    Object.assign(box, { by: null, wait: tuning.again });
    ctx.events.emit('boxDropped', { id, x: box.x, z: box.z });
  },

  gold: ({ done }, { each }, floor) => done * byFloor(each, floor),

  /** Where a bot goes: to the pad with the box, to the box, or nowhere while somebody else has it. */
  aim({ box, pad }, { id }) {
    if (box.by === id) return { ...pad, stop: 0.4 };
    return box.by ? null : { x: box.x, z: box.z, stop: 0.2 };
  },
};
