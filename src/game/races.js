// The five races a contestant can be, as the screens and the server read them,
// built from the content. A race is a frozen record; with no race, nothing changes.

import { deepFreeze } from '../core/freeze.js';
import { PERKS, RACES as CONTENT } from './content/index.js';
import { dodgeDiscountOf } from './derive.js';
import { createStats } from './stats.js';

/** The colors of a race's own parts on the model. A human has none. */
const TONES = {
  mallrat: { main: '#eaa6a6', shade: '#a85c68' },
  gargoyle: { main: '#a2acb8', shade: '#66707e' },
  mothfolk: { main: '#fff0d0', shade: '#a07848' },
  bog_goblin: { main: '#5ac86e', shade: '#35914c' },
};

/** The perks that nothing in the game can show yet. */
const PENDING = ['read_the_terms', 'five_finger', 'swamp_gut'];

function perkOf(id) {
  const {
    name, text, resist = [], weak = [], immune = [], dodge = 0, xpMult = 1, priceMult = 1,
  } = PERKS[id];
  return {
    id, name, text, resist, weak, immune, dodgeDiscount: dodgeDiscountOf(dodge), xpMult, priceMult,
    pending: PENDING.includes(id),
  };
}

/** `stats` holds only the changes. */
export const RACES = deepFreeze(Object.fromEntries(Object.values(CONTENT)
  .filter((race) => race.starter)
  .map(({ id, name, text, stats, perk }) => [id, {
    id, name, text, stats: { ...stats }, perk: perkOf(perk), tones: TONES[id] ?? null,
  }])));

export const RACE_IDS = Object.freeze(Object.keys(RACES));

/** The record, or null. The id may come from outside, so only the five count. */
export function raceById(id) {
  return typeof id === 'string' && Object.hasOwn(RACES, id) ? RACES[id] : null;
}

export function startingStats(raceId) {
  const stats = createStats();
  for (const [name, change] of Object.entries(raceById(raceId)?.stats ?? {})) stats[name] += change;
  return stats;
}
