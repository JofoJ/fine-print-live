// Where a monster of the live content is about to hit, while it winds up. The renderer
// draws these areas and the bot steps out of them, so both know what a player knows.

import { HELPING, moveOf } from './content/live/monsters.js';
import { legsOf } from './noStrings.js';
import { inArc, inCircle, inLine, linesOf, marksOf, pointAhead, stripOf } from './shapes.js';

/** The move a monster is making or made last, with the shape it has borrowed for it, or null. */
export function moveNow(enemy) {
  const move = moveOf(enemy.kind, enemy.move);
  return move && enemy.borrowed ? { ...move, shape: enemy.borrowed } : move;
}

/** The circle a `loop` runs: through where it starts and through its aim, as near as its size allows. */
export function loopOf({ least, most }, from, aim) {
  const gap = Math.hypot(aim.x - from.x, aim.z - from.z);
  const radius = Math.max(least, Math.min(most, gap / 2));
  return { ...pointAhead(from, gap > 1e-6 ? Math.atan2(aim.x - from.x, aim.z - from.z) : from.facing, radius), radius };
}

function hazardAreas({ path, radius }, { fit }, aim) {
  if (path === 'orbit') return [{ kind: 'donut', band: true, ...aim, inner: Math.max(0, fit - radius), radius: fit + radius }];
  if (path === 'shelves') {
    // The end of the room they come in at, from wall to wall.
    const { alongX, from, dir, least, most } = fit;
    const at = from + dir * 0.8;
    return [{ kind: 'strip', ...(alongX ? { x: at, z: least, facing: 0 } : { x: least, z: at, facing: Math.PI / 2 }), length: most - least, width: 1.6 }];
  }
  if (path === 'lanes') {
    const { alongX, from, dir, span, spots: [row] = [[0]] } = fit;
    return row.map((across) => ({ kind: 'strip', ...(alongX ? { x: from, z: across, facing: (dir * Math.PI) / 2 } : { x: across, z: from, facing: dir > 0 ? 0 : Math.PI }), length: span, width: radius * 2 }));
  }
  return [{ kind: 'disc', ...aim, radius: path === 'train' ? radius * 1.6 : radius }];
}

function areasOf(move, enemy) {
  const { shape } = move;
  const { x, z, facing } = enemy;
  const aim = { x: enemy.aimX, z: enemy.aimZ };
  switch (shape.kind) {
    case 'arc':
    case 'cone':
      return [{ kind: 'sector', x, z, facing, range: shape.range, arcHalf: shape.arcHalf }];
    case 'line':
    case 'sweep':
      return linesOf(shape, enemy, facing, aim).map((line) => ({ kind: 'strip', ...line }));
    case 'charge':
      return [{ kind: 'strip', x, z, facing, length: shape.distance + shape.width / 2, width: shape.width }];
    case 'dance': // Every leg of it from the first, and as it runs what is left of them.
      return Array.isArray(enemy.fit) ? legsOf(shape, enemy.fit, enemy.charge?.leg ?? 0).map((leg) => ({ kind: 'strip', ...leg })) : [];
    case 'loop': {
      const { radius, ...centre } = loopOf(shape, enemy, aim);
      return [{ kind: 'donut', band: true, ...centre, inner: radius - shape.width / 2, radius: radius + shape.width / 2 }];
    }
    case 'whirl':
      return [{ kind: 'disc', x, z, radius: shape.most + shape.width / 2 }];
    case 'projectile':
      return (shape.angles ?? [0]).map((angle) => ({
        kind: 'strip', x, z, facing: facing + angle, length: shape.range, width: shape.radius * 2,
      }));
    case 'wave':
      return [{ kind: 'ring', x, z, radius: shape.radius }];
    case 'circle': {
      const marks = marksOf(shape, shape.range > 0 ? aim : enemy, facing);
      if (shape.inner) return marks.map((mark) => ({ kind: 'donut', ...mark, inner: shape.inner, radius: shape.radius }));
      return marks.map((mark) => ({ kind: 'disc', ...mark, radius: shape.radius }));
    }
    case 'summon':
      return [{ kind: 'disc', x, z, radius: enemy.radius + 0.9 }];
    case 'claim': {
      const lot = enemy.lots?.[enemy.fit];
      return lot ? [{ kind: 'strip', ...stripOf(lot) }] : [];
    }
    case 'dim': // Itself, and each lamp it has its eye on.
      return [{ x, z, radius: enemy.radius + 0.6 }, ...(Array.isArray(enemy.fit) ? enemy.fit : []).map((lamp) => ({ x: lamp.x, z: lamp.z, radius: 1.1 }))]
        .map((disc) => ({ kind: 'disc', ...disc }));
    case 'hazard':
      return hazardAreas(shape, enemy, aim);
    default:
      return [];
  }
}

/**
 * The areas a monster warns of now: { kind: 'sector' | 'disc' | 'strip' | 'ring' | 'donut', helps, … }.
 * A move with a delay is drawn by the zones it leaves, and one that goes to an ally by
 * the ally, so neither is here.
 */
export function telegraphOf(enemy) {
  const move = enemy.state === 'windup' ? moveNow(enemy) : null;
  if (!move || move.shape.delay || move.shape.kind === 'aid') return [];
  const helps = HELPING.includes(move.hits) || move.shape.kind === 'summon';
  return areasOf(move, enemy).map((area) => ({ ...area, helps }));
}

/** Where those that a monster has up again are about to stand: a disc under each, and how far along it is, 0 to 1. */
export function risingOf({ fallen = [] }) {
  return fallen.map(({ x, z, left, of }) => ({ kind: 'disc', helps: true, x, z, radius: 0.6, progress: 1 - left / of }));
}

/** The strips that are turning round a monster now, which hurt whoever they reach, the ground under one that whirls, or what is left of a dance. */
export function sweepsOf(enemy) {
  const whirl = enemy.state === 'swing' && enemy.charge?.round !== undefined ? moveNow(enemy) : null;
  if (whirl) return [{ kind: 'disc', x: enemy.x, z: enemy.z, radius: whirl.shape.width / 2 }];
  const move = enemy.state === 'swing' && (enemy.sweep || enemy.charge?.leg !== undefined) ? moveNow(enemy) : null;
  return move ? areasOf(move, enemy) : [];
}

/** Whether a body stands in an area that hits all at once. A ring's edge takes time to come. */
export function covers(area, body) {
  if (area.kind === 'sector') return inArc(area, area.facing, area.range, area.arcHalf, body);
  if (area.kind === 'strip') return inLine(area, body);
  if (area.kind === 'donut') {
    const gap = Math.hypot(body.x - area.x, body.z - area.z);
    return gap > area.inner - (area.band ? body.radius : 0) && gap <= area.radius + body.radius;
  }
  return area.kind === 'disc' && inCircle(area, area.radius, body);
}
