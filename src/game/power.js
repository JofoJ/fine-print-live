// What a damage effect is worth. An effect is { type, power, stat }, which grows
// with its source and is cut by its target's Grit, or { type, amount }, which is
// fixed. Pure functions; nothing here is random.

import { deepFreeze } from '../core/freeze.js';
import { STAT_NAMES } from './stats.js';

/** What the perks of a combatant that has none change: nothing. */
export const NO_MODS = deepFreeze({
  dealt: {}, spreadMult: 1, healMult: 1, dotMult: 1, comboMult: 1, aoeMult: 1, potency: {}, reads: {},
  crit: 0, critMult: 1.5, perStatus: 0, opener: 1, execute: 1, swing: false, lowHpDealt: 1, momentum: 0,
  thorns: 0, reach: 1, speedMult: 1, statusSeconds: 0, dotSpread: false, killMp: 0, killHaste: 0, dodgeHaste: 0,
  dodgeShield: 0, grudge: 0, guardGauge: 0, runSure: false, partyLeech: 0, echo: 0, echoAll: false, freeCast: 0, mpRegen: 0, cheatDeath: false,
  variety: false, freeRoll: 0, pullMult: 1, firstHit: 1, thornSlow: 0, walkMult: 1, healTaken: 1, pushMult: 1,
  perFoe: 0, richDealt: 0, foreclose: 0, steam: 0, critLeaves: null, shieldHeal: 0, mpCost: 1,
});

export function modsOf(combatant) {
  return combatant?.mods ?? NO_MODS;
}

/** A power-based effect's worth from this source, for the skill it is part of: by its own stat, or one its source reads it by. */
export function powerOf(effect, source, skillId) {
  const { potency, reads } = modsOf(source);
  const stat = Math.max(source?.stats?.[effect.stat] ?? 0, source?.stats?.[reads?.[skillId]] ?? 0);
  return effect.power * (6 + 2 * stat + (source?.level ?? 1)) * (potency[skillId] ?? 1);
}

/** What a heal effect gives: a fixed amount, or power that the healer's perks raise. */
export function healOf(effect, { source, skillId }) {
  return effect.amount ?? powerOf(effect, source, skillId) * modsOf(source).healMult;
}

/** What a hit is worth that is no skill's own, a burst of gear's say: it grows with the best of a contestant's stats. */
export function worthOf({ derived, sheet }, { power, type }) {
  const best = Math.max(...STAT_NAMES.map((name) => derived.stats[name]));
  return power * (6 + 2 * best + sheet.level) * (derived.mods.dealt[type] ?? 1);
}

/** The share of a power-based hit that gets past the target's Grit. */
export function gritFactor(target) {
  return 20 / (20 + (target.stats?.grit ?? 0));
}

/**
 * What an effect of a record deals, before Grit. A fixed amount is only itself. `release`
 * adds that many times what its source has stored behind a Shield.
 */
export function damageOf(effect, { source, record }) {
  if (effect.amount !== undefined) return effect.amount;
  const mods = modsOf(source);
  const worth = powerOf(effect, source, record.id) * (mods.dealt[effect.type] ?? 1) * (record.aoe ? mods.aoeMult : 1)
    * grudgeOf(source, record);
  return worth * hurtFactor(effect, source) + (effect.release ?? 0) * (source?.stored ?? 0);
}

/** What a skill gains for a hit that landed on its caster before it. */
function grudgeOf(source, { id, skillId = id }) {
  return source?.grudgeSkill && source.grudgeSkill === skillId ? 1 + modsOf(source).grudge : 1;
}

/** `missing` is what an effect gains with none of its source's Health left. */
function hurtFactor({ missing = 0 }, source) {
  return missing && source?.maxHp > 0 ? 1 + missing * (1 - source.hp / source.maxHp) : 1;
}

/**
 * A damage or heal effect as a field holds it, worked out while its source is at
 * hand. A power-based one becomes an amount, which Grit still cuts if it is
 * damage; a fixed one stays.
 */
export function settle(effect, { source, record }) {
  if (effect.amount !== undefined) return effect;
  const { power, stat, ...rest } = effect;
  if (effect.kind === 'heal') return { ...rest, amount: healOf(effect, { source, skillId: record.id }) };
  return { ...rest, amount: damageOf(effect, { source, record }), grit: true };
}
