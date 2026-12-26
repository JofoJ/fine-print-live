// What a play needs of the room it is put on in: who is up, where there is free floor, and a
// way to hurt whoever stands in the wrong place. A play is one kind of segment; its files
// beside this one each hold the rules of one, and segments.js runs them.

import { floorAtWorld } from '../../world/dungeon.js';

/** How much free floor a spot of a play needs round it, and how fine the search for one is. */
const ROOM = 0.7;
const GRID = 0.75;

export const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The contestants that are up. */
export const upOf = ({ ctx }) => ctx.game.contestants.filter(({ body }) => body.alive);

/** Whether somebody could stand here, in the room of the play and off its traps. The rock in a cut corner is within its square, and is no floor. */
export function isOpen({ ctx, now }, spot, clear = ROOM) {
  return ctx.rooms.roomAt(spot)?.id === now.roomId && floorAtWorld(ctx.rooms.dungeon, spot.x, spot.z) !== null && !ctx.rooms.enemies.navGrid.isHazardAt(spot.x, spot.z) && ctx.collision.isFree(spot.x, spot.z, clear, { as: 'contestant' });
}

/** Every open spot of the room on a grid, row by row. */
export function openFloor(stage) {
  const { x, z, width, depth } = stage.ctx.rooms.dungeon.rooms[stage.now.roomId];
  const spots = [];
  for (let i = 1; i * GRID < width; i += 1) {
    for (let j = 1; j * GRID < depth; j += 1) {
      const spot = { x: x + i * GRID, z: z + j * GRID };
      if (isOpen(stage, spot)) spots.push(spot);
    }
  }
  return spots;
}

/** Whether one can be walked to from the other. */
export function canWalk({ ctx }, from, to) {
  const { navGrid } = ctx.rooms.enemies;
  return navGrid.lineOfSight(from, to, { allowHazards: true }) || navGrid.findPath(from, to, { allowHazards: true }).reached;
}

/** Hurt a contestant for standing where the show said not to. Gives whether it did. */
export function sting({ ctx }, body, amount, { type = 'shock', x = body.x, z = body.z } = {}) {
  return Boolean(ctx.combat.hurt(body, { amount, type, source: { id: 'segment', side: 'monster' }, x, z, flat: true, bypassGuard: true }));
}
