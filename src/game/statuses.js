// Damage types and the eleven statuses. A status is an entry in its combatant's
// `statuses`: { time, sourceId, tick, owed, mult }, where `time` is the seconds
// left, `tick` counts up to the next second of damage, `owed` is the damage run up
// and not yet dealt, and `mult` is what its applier adds to that. These functions
// only change that entry; CombatSystem's methods of the same names emit the events
// as well.

export const DAMAGE_TYPES = Object.freeze(['blunt', 'sharp', 'fire', 'shock', 'toxic', 'emotional']);

export const STATUS_IDS = Object.freeze([
  'burning', 'soaked', 'poisoned', 'bleeding', 'stunned', 'demoralized', 'taunted', 'flagged', 'shielded', 'hyped',
  'stuffed',
]);

/** The share of its maximum Health that each damage status takes off a target every 3 s. */
export const DOT_SHARE = Object.freeze({ burning: 0.08, poisoned: 0.06, bleeding: 0.05 });

const DOT_TYPE = Object.freeze({ burning: 'fire', poisoned: 'toxic', bleeding: 'sharp' });
const DOT_SECONDS = 3;
const LOW_HEALTH = 0.5;
// What a boss, the mini-boss among them, takes of a damage status.
const BOSS_DOT = 1 / 3;
// What a contestant takes: the more Health one has, the more a share of it is, and Health is all that a tank has.
const CONTESTANT_DOT = 0.5;

export const KEPT_BY_CLEANSE = Object.freeze(['shielded', 'hyped', 'stuffed']);

// Sixty steps of 1/60 do not add up to exactly 1.
const EPSILON = 1e-6;

export function hasStatus(target, id) {
  return Object.hasOwn(target.statuses, id);
}

/**
 * Give a living combatant a status. `source` is who applied it, given as
 * { id, side, mods }, or null. One the target already has does not stack: the
 * longer time stays, and the newer source and `mult`. False when no time was
 * added, as for a status the target is immune to.
 */
export function applyStatus(target, id, seconds, { source = null } = {}) {
  if (!STATUS_IDS.includes(id)) throw new TypeError(`No such status: ${id}`);
  if (!target.alive || !(seconds > 0) || target.immune.includes(id)) return false;
  if (id === 'burning' && hasStatus(target, 'soaked')) return false;

  const by = { sourceId: source?.id ?? null, mult: source?.mods?.dotMult ?? 1 };
  const current = target.statuses[id];
  if (!current) {
    target.statuses[id] = { time: seconds, tick: 0, owed: 0, ...by };
    if (id === 'soaked') removeStatus(target, 'burning');
    return true;
  }
  Object.assign(current, by);
  if (!(seconds > current.time)) return false;
  current.time = seconds;
  return true;
}

export function removeStatus(target, id) {
  delete target.statuses[id];
}

export function clearStatuses(target) {
  target.statuses = {};
}

/** Take the whole points out of what a status owes. */
function payOwed(status) {
  const points = Math.floor(status.owed + EPSILON);
  status.owed -= points;
  return points;
}

/**
 * Run a damage status for `seconds`, and return what falls due: the whole points
 * it owes at each full second, and again as it ends.
 */
function runDot(target, id, status, seconds) {
  const weight = target.side === 'contestant' ? CONTESTANT_DOT : target.boss ? BOSS_DOT : 1;
  const share = DOT_SHARE[id] * weight;
  const perSecond = share * target.maxHp * status.mult / DOT_SECONDS;
  const due = [];
  let left = Math.min(seconds, status.time);
  while (left > 0) {
    const part = Math.min(left, 1 - status.tick);
    status.tick += part;
    status.owed += perSecond * part;
    left -= part;
    if (status.tick >= 1 - EPSILON) {
      status.tick = 0;
      due.push(payOwed(status));
    }
  }
  if (status.time - seconds <= EPSILON) due.push(payOwed(status));
  return due.filter((points) => points > 0);
}

/**
 * Count every status down by `dt` and remove the expired. Returns the damage
 * that falls due, each entry with the id of who applied its status.
 */
export function tickStatuses(target, dt) {
  const due = [];
  for (const [id, status] of Object.entries(target.statuses)) {
    if (Object.hasOwn(DOT_SHARE, id)) {
      for (const amount of runDot(target, id, status, dt)) {
        due.push({ id, type: DOT_TYPE[id], amount, sourceId: status.sourceId });
      }
    }
    status.time -= dt;
    if (status.time <= EPSILON) removeStatus(target, id);
  }
  return due;
}

/** What a source's own statuses do to the damage it deals, its momentum and its being badly hurt with them. */
export function dealtFactor(source) {
  if (!source) return 1;
  const low = source.hp < source.maxHp * LOW_HEALTH ? source.mods?.lowHpDealt ?? 1 : 1;
  return (hasStatus(source, 'demoralized') ? 0.75 : 1) * (hasStatus(source, 'hyped') ? 1.25 : 1)
    * (1 + (source.momentum ?? 0)) * low;
}

/** What a target's own statuses do to the damage it takes, and its going `bare` with them. */
export function takenFactor(target) {
  return (hasStatus(target, 'shielded') ? 0.7 : 1) * (hasStatus(target, 'flagged') ? 1.25 : 1) * (target.bare ?? 1);
}

export function typeFactor(target, type) {
  if (target.weak.includes(type)) return 1.5;
  if (target.resist.includes(type) || target.hide === type) return 0.5;
  return 1;
}
