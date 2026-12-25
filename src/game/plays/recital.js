// Read It Back: four plates light up in an order, and are then stepped on in that order. Each
// round is one longer. A wrong one stings, and the round is played again from the start.

import { byFloor } from '../content/live/segments.js';
import { gapBetween, isOpen, openFloor, sting, upOf } from './stage.js';

const PLATES = 4;
const AROUND = Array.from({ length: PLATES }, (_, i) => [Math.sin((i * Math.PI) / 2), Math.cos((i * Math.PI) / 2)]);

/** The plates in a cross round the open spot nearest the sign, or wherever there is room for four. */
function layPlates(stage) {
  const { now, tuning } = stage;
  const spots = openFloor(stage);
  const near = [...spots].sort((a, b) => gapBetween(a, now) - gapBetween(b, now));
  for (const apart of tuning.apart) {
    for (const { x, z } of near) {
      const plates = AROUND.map(([dx, dz]) => ({ x: x + dx * apart, z: z + dz * apart }));
      if (plates.every((plate) => isOpen(stage, plate))) return plates;
    }
  }
  const plates = [near[0] ?? { x: now.x, z: now.z }];
  while (plates.length < PLATES) {
    const gap = (spot) => Math.min(...plates.map((plate) => gapBetween(plate, spot)));
    plates.push(spots.reduce((best, spot) => (gap(spot) > gap(best) ? spot : best), plates[0]));
  }
  return plates.map(({ x, z }) => ({ x, z }));
}

/** An order of so many plates, never the same one twice running. */
function orderOf(rng, length) {
  const order = [rng.int(0, PLATES - 1)];
  while (order.length < length) order.push((order.at(-1) + rng.int(1, PLATES - 1)) % PLATES);
  return order;
}

const plateUnder = ({ plates }, body, radius) => plates.findIndex((plate) => gapBetween(plate, body) <= radius);

/** Play the round's order, from the start of it. */
function show(now) {
  Object.assign(now, { showing: true, clock: 0, played: 0, lit: null, step: 0, feet: {} });
}

export const recital = {
  setUp(stage) {
    return { plates: layPlates(stage), round: 0, order: orderOf(stage.rng('order', 0), stage.tuning.rounds[0]), showing: true, clock: 0, played: 0, lit: null, step: 0, feet: {}, wrong: 0 };
  },

  step(stage, dt) {
    const { now, tuning, ctx } = stage;
    now.clock += dt;
    if (now.showing) {
      const { lead, on, off } = tuning.beat;
      const since = now.clock - lead - now.played * (on + off);
      if (now.lit === null && since >= 0 && now.played < now.order.length) {
        now.lit = now.order[now.played];
        ctx.events.emit('plateLit', { plate: now.lit, ...now.plates[now.lit] });
      } else if (now.lit !== null && since >= on) {
        now.lit = null;
        now.played += 1;
        if (now.played < now.order.length) return null;
        now.showing = false;
        // A plate somebody is standing on already is no mistake.
        for (const { id, body } of upOf(stage)) now.feet[id] = { on: plateUnder(now, body, tuning.radius), for: 0, told: true };
      }
      return null;
    }
    for (const { id, body } of upOf(stage)) {
      const on = plateUnder(now, body, tuning.radius);
      if (now.feet[id]?.on !== on) now.feet[id] = { on, for: 0, told: false };
      const foot = now.feet[id];
      foot.for += dt;
      if (on < 0 || foot.for < tuning.stand) continue;
      const { told } = foot;
      foot.told = true;
      if (on !== now.order[now.step]) {
        // Not one that has been told already, nor the one that was right a moment ago: a partner got there second.
        if (told || (now.step > 0 && on === now.order[now.step - 1])) continue;
        now.wrong += 1;
        ctx.events.emit('plateWrong', { id, plate: on, ...now.plates[on] });
        sting(stage, body, byFloor(tuning.damage, stage.floor));
        show(now);
        return null;
      }
      now.step += 1;
      ctx.events.emit('plateRight', { id, plate: on, ...now.plates[on], left: now.order.length - now.step });
      if (now.step < now.order.length) continue;
      now.round += 1;
      if (now.round >= tuning.rounds.length) return true;
      now.order = orderOf(stage.rng('order', now.round), tuning.rounds[now.round]);
      show(now);
      return null;
    }
    return null;
  },

  gold: ({ round }, { each }, floor) => round * byFloor(each, floor),

  /** The next plate, by whoever is nearest it; the others keep off them. */
  aim({ showing, order, step, plates }) {
    return showing ? null : { ...plates[order[step]], stop: 0.3, turn: step + 1 };
  },
};
