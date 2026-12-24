// Where a monster of the live content is about to hit, while it winds up. The renderer
// draws these areas and the bot steps out of them, so both know what a player knows.

import { moveOf } from './content/live/monsters.js';
import { inArc, inCircle, inLine, linesOf, marksOf } from './shapes.js';

/**
 * The areas a monster warns of now: { kind: 'sector' | 'disc' | 'strip' | 'ring', helps, … }.
 * A move with a delay is drawn by the zones it leaves, and one that goes to an ally by
 * the ally, so neither is here.
 */
export function telegraphOf(enemy) {
  const move = enemy.state === 'windup' ? moveOf(enemy.kind, enemy.move) : null;
  if (!move || move.shape.delay || move.shape.kind === 'aid') return [];
  const { shape } = move;
  const { x, z, facing } = enemy;
  const aim = { x: enemy.aimX, z: enemy.aimZ };
  const helps = move.hits === 'allies';
  switch (shape.kind) {
    case 'arc':
    case 'cone':
      return [{ kind: 'sector', helps, x, z, facing, range: shape.range, arcHalf: shape.arcHalf }];
    case 'line':
      return linesOf(shape, enemy, facing, aim).map((line) => ({ kind: 'strip', helps, ...line }));
    case 'charge':
      return [{ kind: 'strip', helps, x, z, facing, length: shape.distance + shape.width / 2, width: shape.width }];
    case 'projectile':
      return [{ kind: 'strip', helps, x, z, facing, length: shape.range, width: shape.radius * 2 }];
    case 'wave':
      return [{ kind: 'ring', helps, x, z, radius: shape.radius }];
    case 'circle':
      return marksOf(shape, shape.range > 0 ? aim : enemy, facing)
        .map((mark) => ({ kind: 'disc', helps, ...mark, radius: shape.radius }));
    default:
      return [];
  }
}

/** Whether a body stands in an area that hits all at once. A ring's edge takes time to come. */
export function covers(area, body) {
  if (area.kind === 'sector') return inArc(area, area.facing, area.range, area.arcHalf, body);
  if (area.kind === 'strip') return inLine(area, body);
  return area.kind === 'disc' && inCircle(area, area.radius, body);
}
