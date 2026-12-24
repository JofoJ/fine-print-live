// The five races a contestant can be, with the main game's ids, names, texts and
// stat changes. A race is a frozen record; with no race, nothing changes.

import { deepFreeze } from '../core/freeze.js';
import { createStats } from './stats.js';

function perk(fields) {
  return {
    resist: [], weak: [], immune: [], dodgeDiscount: 0, xpMult: 1, priceMult: 1, pending: false, ...fields,
  };
}

/** `stats` holds only the changes. `pending` marks a perk that nothing in the game can show yet. */
export const RACES = deepFreeze({
  human: {
    id: 'human',
    name: 'Human',
    text: 'Standard issue. Reads slightly more of the terms than average, which is to say, some.',
    stats: { brawn: 1, reflex: 1, grit: 1, smarts: 1, charm: 1 },
    perk: perk({
      id: 'read_the_terms', name: 'Read the Terms', text: 'You earn 10% more XP.', xpMult: 1.1, pending: true,
    }),
    tones: null,
  },
  mallrat: {
    id: 'mallrat',
    name: 'Ratfolk',
    text: 'Raised in the walls of a market that sells everything. Knows the price of all of it and pays less.',
    stats: { reflex: 3, charm: 2, grit: -1 },
    perk: perk({
      id: 'five_finger', name: 'Five-Finger Discount', text: 'Shop prices are 15% lower.',
      priceMult: 0.85, pending: true,
    }),
    tones: { main: '#eaa6a6', shade: '#a85c68' },
  },
  gargoyle: {
    id: 'gargoyle',
    name: 'Gargoyle',
    text: 'Decorative stonework that got tired of being looked at. Slow, heavy and difficult to argue with.',
    stats: { brawn: 2, reflex: -2, grit: 4 },
    perk: perk({
      id: 'load_bearing', name: 'Load-Bearing', text: 'Blunt damage is resisted. You cannot bleed.',
      resist: ['blunt'], immune: ['bleeding'],
    }),
    tones: { main: '#a2acb8', shade: '#66707e' },
  },
  mothfolk: {
    id: 'mothfolk',
    name: 'Mothfolk',
    text: 'Soft, quick and unable to ignore a lamp. Hard to hit; easy to distract.',
    stats: { reflex: 2, smarts: 3, grit: -1 },
    perk: perk({
      id: 'drawn_to_light', name: 'Drawn to the Light', text: 'Dodging costs 2 less Stamina. Fire hurts more.',
      dodgeDiscount: 2, weak: ['fire'],
    }),
    tones: { main: '#fff0d0', shade: '#a07848' },
  },
  bog_goblin: {
    id: 'bog_goblin',
    name: 'Bog Goblin',
    text: 'Will eat it. Has eaten worse. Is fine.',
    stats: { brawn: 1, grit: 2, smarts: 2, charm: -1 },
    perk: perk({
      id: 'swamp_gut', name: 'Swamp Gut', text: 'Toxic damage is resisted. You cannot be poisoned.',
      resist: ['toxic'], immune: ['poisoned'], pending: true,
    }),
    tones: { main: '#5ac86e', shade: '#35914c' },
  },
});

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
