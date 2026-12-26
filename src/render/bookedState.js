// What the look of Double Booked goes by, out of `game.billing` and the land. Reads, and changes nothing.

import { tileKey } from '../world/dungeon.js';

/** The rooms of a floor that two shows want. */
export const placesOf = (dungeon) => (dungeon?.rooms ?? []).filter(({ act }) => act);

/**
 * What to draw while the floor has no running order: every place open, and the van at the one nearest the ship.
 * A STAND-IN until game/billing.js is joined; then `game.billing` is there on Floor 15, and nothing asks for this.
 */
export function standInBilling(dungeon) {
  const rooms = placesOf(dungeon);
  if (rooms.length === 0) return null;
  const { cx, cz } = dungeon.rooms[dungeon.exitRoomId];
  const far = (room) => Math.hypot(room.cx - cx, room.cz - cz);
  return {
    places: rooms.map(({ id, act }) => ({ id: act.id, roomId: id, act: act.id, headliner: Boolean(act.headliner), by: 'open' })),
    van: { at: null, to: rooms.reduce((best, room) => (far(room) < far(best) ? room : best)).id }, out: 0, turn: 0,
  };
}

/**
 * Where their van waits by a place: over open country just outside it, on the side away from the camera, so that it
 * hides none of the fight. It hangs a good way up, and anybody can walk under it.
 */
export function vanSpot(dungeon, roomId) {
  const room = dungeon.rooms[roomId];
  const isOut = (x, z) => dungeon.floorMap.get(tileKey(x, z))?.type === 'corridor';
  const built = dungeon.world?.buildings ?? [];
  const isClear = (x, z) => built.every((each) => x < each.x - 2 || z < each.z - 2 || x > each.x + each.width + 2 || z > each.z + each.depth + 2);
  let best = null;
  for (let z = Math.floor(room.z) - 4; z < room.z + room.depth + 4; z += 1) {
    for (let x = Math.floor(room.x) - 4; x < room.x + room.width + 4; x += 1) {
      if (!isOut(x, z) || !isClear(x, z)) continue;
      const near = Math.hypot(Math.max(room.x - x, 0, x - room.x - room.width), Math.max(room.z - z, 0, z - room.z - room.depth));
      // As far up the screen as it goes, near the place, and not off to one side.
      const worth = (x + z) + Math.abs((x - z) - (room.cx - room.cz)) * 0.5 + Math.abs(near - 1.5) * 1.5;
      if (best === null || worth < best.worth) best = { x: x + 0.5, z: z + 0.5, worth };
    }
  }
  return best ? { x: best.x, z: best.z } : { x: room.cx, z: room.z - 2 };
}

/** How near the ship a point is: 1 beside it, and 0 where nothing of it can be told from the dark. */
function shipShare(dungeon, x, z) {
  const ship = dungeon.world?.buildings.find(({ style }) => style === 'softShip');
  if (!ship) return 0;
  const gap = Math.hypot(Math.max(ship.x - x, 0, x - ship.x - ship.width), Math.max(ship.z - z, 0, z - ship.z - ship.depth));
  return Math.max(0, Math.min(1, 1 - (gap - 10) / 24));
}

/** Whose light it is at a point, from 0, the village's lanterns, to 1, the ship's. A place that is held has the light of whoever holds it. */
export function lightShare(dungeon, billing, { x, z }) {
  const base = shipShare(dungeon, x, z);
  for (const { roomId, by } of billing?.places ?? []) {
    if (by === 'open') continue;
    const room = dungeon.rooms[roomId];
    const gap = Math.hypot(Math.max(room.x - x, 0, x - room.x - room.width), Math.max(room.z - z, 0, z - room.z - room.depth));
    if (gap > 6) continue;
    const near = 1 - gap / 6;
    return base + ((by === 'theirs' ? 1 : 0) - base) * near;
  }
  return base;
}

/** The safe town a point is in, or null. */
export const townAt = (dungeon, { x, z }) => (dungeon?.world?.towns ?? []).find((town) => x >= town.x && z >= town.z && x <= town.x + town.rows[0].length && z <= town.z + town.rows.length) ?? null;
