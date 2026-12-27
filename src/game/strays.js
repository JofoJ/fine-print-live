// A net under everything that moves a monster. A live room is barred until its last monster
// is dead, so one that has ended up where nobody can get to it shuts everybody in. Nothing in
// the rules leaves its room on purpose, and whatever moves a monster has to see to that itself;
// this is for what nobody has thought of. It does not see one that is on its own ground and
// closed in there by furniture.

/** How long a monster may be off its own ground before it is put back. */
export const STRAY_SECONDS = 3;

/** Whether a monster belongs at a point: there is floor, and it is of the monster's own room, if it has one. */
export function isItsGround({ rooms, collision }, { roomId }, spot) {
  if (collision && !collision.hasFloor(spot.x, spot.z)) return false;
  return !rooms?.byId(roomId) || rooms.roomAt(spot)?.id === roomId;
}

/**
 * Keep, for each living monster of a live room, the last place it stood on its own ground, and
 * put it back there once it has been off it for long enough. One that never stood on it goes to
 * `postOf(roomId)`, a post of its room.
 */
export function fetchStrays(ctx, enemies, postOf, step) {
  const live = ctx?.rooms?.rooms.find(({ state }) => state === 'live'); // There is never more than one.
  if (!live) return;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.held || enemy.roomId !== live.id) continue;
    if (isItsGround(ctx, enemy, enemy)) {
      enemy.strayed = 0;
      enemy.footing = { x: enemy.x, z: enemy.z };
      continue;
    }
    enemy.strayed += step;
    const back = enemy.footing ?? postOf(live.id);
    if (enemy.strayed < STRAY_SECONDS || !back) continue;
    const from = { fromX: enemy.x, fromZ: enemy.z };
    Object.assign(enemy, { x: back.x, z: back.z, vx: 0, vz: 0, moveSpeed: 0, path: null, repathTimer: 0, strayed: 0 });
    ctx.events?.emit('slipped', { enemyId: enemy.id, ...from, x: back.x, z: back.z });
  }
}
