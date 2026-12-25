// The count of Mission Control as anybody on the station has it: the boards show it and the halls say
// it. In a fight it is the boss's own, `enemy.count`. Before that it is only a count, which reaches
// nothing, says so, and starts again; it goes by the clock of the rules, so that everybody has the same.

export const COUNT_FROM = 14;
const HELD = 1.5; // seconds that it says it has come to nothing

/** The one that counts, among the monsters of a floor, or null. */
export function counterOf(enemies) {
  for (const enemy of enemies.values()) if (enemy.kind === 'mission_control') return enemy;
  return null;
}

/**
 * What the count is now: a number, 0 for as long as it has come to nothing, or null once there is nobody to
 * count. `time` is the game's, and `live` whether the fight is on.
 */
export function countNow(counter, time, live) {
  if (!counter?.alive) return null;
  if (live && Number.isFinite(counter.count)) return Math.ceil(counter.count);
  return Math.max(0, Math.ceil(COUNT_FROM - (time % (COUNT_FROM + HELD))));
}
