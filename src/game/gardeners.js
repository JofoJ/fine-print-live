// What the monsters of Floor 13 do besides their moves, and all that they know of its lamps. A lamp is
// { id, roomId, x, z, reach, lit, bed }, and `game.growth` has them: growth.js. Where there is no growth
// there are no lamps, nobody has one to put out, and nothing here does anything.
//
// The words for a move that are run here, as content/live/monsters.js lists them: `dims` puts a lamp out,
// and `digs` goes under the floor and comes up where the move lands.

/** The lamps of a room, lit or not: `lampsOf` of growth.js. */
export const lampsIn = ({ game }, roomId) => (game.growth?.lamps ?? []).filter((lamp) => lamp.roomId === roomId);

/** Put a lamp out. `why` is the kind that did it. */
export const putOutLamp = ({ growth }, lampId, why) => { growth?.putOut(lampId, why); };

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The lamps a move that `dims` would put out now: the nearest one that is lit, or `all` of them. Each { id, x, z }. */
export function lampsToDim({ ctx }, enemy, { shape }) {
  const lit = lampsIn(ctx, enemy.roomId).filter((lamp) => lamp.lit).map(({ id, x, z }) => ({ id, x, z }));
  if (shape.all || lit.length === 0) return lit;
  return [lit.reduce((best, lamp) => (gapBetween(lamp, enemy) < gapBetween(best, enemy) ? lamp : best))];
}

/** Go to the lamp a move is for. True once it is in reach, or there is none. */
export function reachLamp(den, enemy, move, pace, step) {
  const [lamp] = move.shape.all ? [] : lampsToDim(den, enemy, move);
  if (!lamp || gapBetween(enemy, lamp) <= move.shape.range) return true;
  den.moveToward(enemy, lamp.x, lamp.z, pace, step, move.shape.range * 0.8);
  // As near as it can get, with something solid round the lamp.
  return enemy.moveSpeed === 0 && gapBetween(enemy, lamp) <= move.shape.range + 1.2;
}

/** Out go the lamps it had its eye on as it began. */
export function dim({ ctx }, enemy) {
  for (const { id } of enemy.fit ?? []) putOutLamp(ctx, id, enemy.kind);
}
