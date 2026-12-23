// Damage types and the eight statuses. A status is an entry in its combatant's
// `statuses`: { time, amount, sourceId, tick }, where `time` is the seconds left,
// `amount` is what a shield still absorbs and `tick` counts up to the next second
// of damage. These functions only change that entry; CombatSystem's methods of
// the same names emit the events as well.

export const DAMAGE_TYPES = Object.freeze(['blunt', 'sharp', 'fire', 'shock', 'toxic', 'emotional']);

export const STATUS_IDS = Object.freeze([
  'burning', 'soaked', 'poisoned', 'bleeding', 'stunned', 'demoralized', 'shielded', 'hyped',
]);

/** The damage of one tick, for the statuses that deal any. */
export const STATUS_TICK = Object.freeze({
  burning: Object.freeze({ type: 'fire', amount: 4 }),
  poisoned: Object.freeze({ type: 'toxic', amount: 3 }),
  bleeding: Object.freeze({ type: 'sharp', amount: 3 }),
});

// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;

export function hasStatus(target, id) {
  return Object.hasOwn(target.statuses, id);
}

/**
 * Give a living combatant a status. One it already has does not stack: the
 * longer time and the larger amount stay. False when nothing changed, as for one
 * the target is immune to.
 */
export function applyStatus(target, id, seconds, { amount = 0, sourceId = null } = {}) {
  if (!STATUS_IDS.includes(id)) throw new TypeError(`No such status: ${id}`);
  if (!target.alive || !(seconds > 0) || target.immune.includes(id)) return false;
  if (id === 'burning' && hasStatus(target, 'soaked')) return false;

  const current = target.statuses[id];
  if (!current) {
    target.statuses[id] = { time: seconds, amount, sourceId, tick: 0 };
    if (id === 'soaked') removeStatus(target, 'burning');
    return true;
  }
  const longer = seconds > current.time;
  if (!longer && amount <= current.amount) return false;
  if (longer) {
    current.time = seconds;
    current.sourceId = sourceId;
  }
  current.amount = Math.max(current.amount, amount);
  return true;
}

export function removeStatus(target, id) {
  delete target.statuses[id];
}

export function clearStatuses(target) {
  target.statuses = {};
}

/**
 * Count every status down by `dt` and remove the expired. Returns the damage
 * that falls due, one entry for each full second a damage status has run.
 */
export function tickStatuses(target, dt) {
  const due = [];
  for (const [id, status] of Object.entries(target.statuses)) {
    const damage = STATUS_TICK[id];
    if (damage) {
      status.tick += Math.min(dt, status.time);
      while (status.tick >= 1 - EPSILON) {
        status.tick = Math.max(0, status.tick - 1);
        due.push({ id, ...damage, sourceId: status.sourceId });
      }
    }
    status.time -= dt;
    if (status.time <= EPSILON) removeStatus(target, id);
  }
  return due;
}

/** What a source's own statuses do to the damage it deals. */
export function dealtFactor(source) {
  if (!source) return 1;
  return (hasStatus(source, 'demoralized') ? 0.75 : 1) * (hasStatus(source, 'hyped') ? 1.25 : 1);
}

export function typeFactor(target, type) {
  if (target.weak.includes(type)) return 1.5;
  if (target.resist.includes(type)) return 0.5;
  return 1;
}
