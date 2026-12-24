// The five stats, and every number that follows from them. Pure functions: the
// body holds the stats, the level and the bars.

export const STAT_NAMES = Object.freeze(['brawn', 'reflex', 'grit', 'smarts', 'charm']);

const STARTING_STAT = 5;

/** Stamina starts to refill this long after the last of it was spent. */
export const STAMINA = Object.freeze({ regenDelay: 0.8, regenPerSecond: 14 });

export function createStats(overrides = {}) {
  return { ...Object.fromEntries(STAT_NAMES.map((name) => [name, STARTING_STAT])), ...overrides };
}

export function maxHealth({ grit }, level) {
  return 30 + 6 * grit + 4 * level;
}

export function maxMp({ smarts }, level) {
  return 10 + 4 * smarts + 2 * level;
}

export function maxStamina({ grit }, level) {
  return 10 + 4 * grit + 2 * level;
}

/** A `discount` comes off after the floor, so it can take the price below it. */
export function dodgeCost({ reflex }, discount = 0) {
  return Math.max(4, 10 - 0.5 * (reflex - STARTING_STAT)) - discount;
}

/** Seconds from the start of one dodge to the next. */
export function dodgeCooldown({ reflex }) {
  return Math.max(0.3, 0.55 - 0.02 * (reflex - STARTING_STAT));
}
