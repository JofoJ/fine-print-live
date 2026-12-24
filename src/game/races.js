// The races a contestant can be, as the screens and the server read them,
// built from the content. A race is a frozen record; with no race, nothing changes.

import { deepFreeze } from '../core/freeze.js';
import { CLASSES, PERKS, RACES as CONTENT } from './content/index.js';
import { dodgeDiscountOf } from './derive.js';
import { createStats } from './stats.js';

function perkOf(id) {
  const {
    name, text, drawback, resist = [], weak = [], immune = [], dodge = 0, xpMult = 1, priceMult = 1,
  } = PERKS[id];
  return {
    id, name, text, drawback, resist, weak, immune, dodgeDiscount: dodgeDiscountOf(dodge), xpMult, priceMult,
  };
}

/** The live class that only this race may sign for, or null. */
const ownClass = (raceId) => Object.values(CLASSES).find(({ live, races }) => live && races?.includes(raceId))?.id ?? null;

/** `stats` holds only the changes, `cls` the class of its own, and `tones` the colors of its own parts on the model. */
export const RACES = deepFreeze(Object.fromEntries(Object.values(CONTENT)
  .filter(({ order }) => order !== null)
  .sort((a, b) => a.order - b.order)
  .map(({ id, name, text, stats, perk, tones }) => [id, {
    id, name, text, stats: { ...stats }, perk: perkOf(perk), tones, cls: ownClass(id),
  }])));

export const RACE_IDS = Object.freeze(Object.keys(RACES));

/** The record, or null. The id may come from outside, so only these count. */
export function raceById(id) {
  return typeof id === 'string' && Object.hasOwn(RACES, id) ? RACES[id] : null;
}

export function startingStats(raceId) {
  const stats = createStats();
  for (const [name, change] of Object.entries(raceById(raceId)?.stats ?? {})) stats[name] += change;
  return stats;
}
