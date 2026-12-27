// What the perks of whoever strikes do to one hit, and what a skill's damage effect asks
// about its target. Whoever has no perks has none of these, and no dice are rolled for it.

import { modsOf } from './power.js';
import { hasStatus } from './statuses.js';

export const AILMENTS = Object.freeze([
  'burning', 'soaked', 'poisoned', 'bleeding', 'stunned', 'demoralized', 'taunted', 'flagged',
]);
const MOST_AILMENTS = 4;
const EXECUTE_BELOW = 0.3;
const FINISH_BELOW = 0.35;
/** Seconds without a hit from someone before their next one counts as a first hit again. */
const FORGET_SECONDS = 5;
/** Seconds that a pull is remembered. */
const PULLED_SECONDS = 4;
/** How many others being up are counted for a hit that a crowd makes worth more. */
const MOST_OTHERS = 5;
/** Gold counts by the fifty, up to 400. */
const GOLD = Object.freeze({ each: 50, most: 8 });
/** What a volatile hit is worth, at worst and at best. */
const SWING = Object.freeze([0.6, 1.7]);

/** How many ailments a target has, being Slowed among them, up to four. */
export function ailmentsOf(target) {
  const count = AILMENTS.filter((id) => hasStatus(target, id)).length + (target.slowed > 0 ? 1 : 0);
  return Math.min(MOST_AILMENTS, count);
}

/** How many times over the gold on a contestant counts, 0 to 8. */
export const richesOf = ({ sheet }) => Math.min(GOLD.most, Math.floor(sheet.gold / GOLD.each));

/** Someone has pulled a target in: their next blast or skill on it may be worth more. */
export function markPulled(combat, source, target) {
  if (modsOf(source).pullMult > 1) combat.pulled[`${source.id} ${target.id}`] = combat.time;
}

/** What that is worth to a hit, which uses it up. */
export function pullOf({ pulled, time }, source, target) {
  const { pullMult } = modsOf(source);
  const key = `${source?.id} ${target.id}`;
  if (!(pullMult > 1) || !(time - pulled[key] < PULLED_SECONDS)) return 1;
  delete pulled[key];
  return pullMult;
}

/**
 * What the striker's perks make of a hit on this target, as { factor, crit }. `crit` in
 * says that it is critical whatever the dice say. `combat` holds the dice and the time
 * of everyone's last hit on everyone. A hit that is `swung` is no blast or skill.
 */
export function strikeOf(combat, source, target, { crit = false, swung = false } = {}) {
  const {
    crit: chance = 0, critMult = 1.5, perStatus = 0, opener = 1, firstHit = 1, execute = 1, swing = false, crowded = 0, richDealt = 0,
  } = modsOf(source);
  const { rng, openings, time } = combat;
  const critical = crit || Boolean(chance > 0 && rng?.chance(chance));
  let factor = critical ? critMult : 1;
  if (perStatus > 0) factor *= 1 + perStatus * ailmentsOf(target);
  if (opener !== 1 || firstHit !== 1) {
    const key = `${source.id} ${target.id}`;
    if (!(time - openings[key] < FORGET_SECONDS)) factor *= opener;
    if (!(key in openings)) factor *= firstHit;
    openings[key] = time;
  }
  if (execute !== 1 && target.hp < target.maxHp * EXECUTE_BELOW) factor *= execute;
  if (crowded > 0) {
    const others = combat.combatants().filter((each) => each.side === target.side && each !== target && !each.held).length;
    factor *= 1 + crowded * Math.min(MOST_OTHERS, others);
  }
  if (swung && richDealt > 0) {
    const striker = combat.game?.contestants.find(({ body }) => body === source);
    if (striker) factor *= 1 + richDealt * richesOf(striker);
  }
  if (!swung) factor *= pullOf(combat, source, target);
  if (swing && rng) factor *= rng.float(...SWING);
  return { factor, crit: critical };
}

/**
 * What a damage effect's own conditions on its target are worth: `against` by status or
 * `slowed`, `each` ailment, and `finish` for one that is nearly down.
 */
export function conditionOf({ against = {}, each = 0, finish = 1 }, target) {
  const met = Object.entries(against)
    .filter(([id]) => (id === 'slowed' ? target.slowed > 0 : hasStatus(target, id)))
    .reduce((total, [, mult]) => total * mult, 1);
  return met * (1 + each * ailmentsOf(target)) * (target.hp < target.maxHp * FINISH_BELOW ? finish : 1);
}
