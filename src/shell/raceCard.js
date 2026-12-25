// What a race's card says on the screens.

import { CLASSES } from '../game/content/index.js';
import { RACES } from '../game/races.js';
import { newSheet } from '../game/sheet.js';
import { SKILLS } from '../game/skills.js';
import { STAT_NAMES } from '../game/stats.js';

// Clause, on the pick.
const CLAUSES = {
  human: (race) => `${race}: an informed choice, assuming someone informed you.`,
  mallrat: (race) => `One ${race}, coming up. Please initial the box marked No Refunds.`,
  gargoyle: (race) => `The file now reads ${race}. The file does not take corrections lightly.`,
  mothfolk: (race) => `Ah, ${race}. The insurance premium has been adjusted accordingly.`,
  bog_goblin: (race) => `${race}. Noted, filed, and held against you.`,
  animatronic: (race) => `${race}. Your warranty and your lifespan now expire on the same day.`,
  trenchcoat_bees: (race) => `${race}. We will need all eleven billion signatures.`,
  stock_model: (race) => `${race}: your likeness is ours. It was ours before you got here.`,
  closet_skeleton: (race) => `${race}. Our lawyers would like the closet's side of this too.`,
  potted_dryad: (race) => `One ${race}. Watering is the responsibility of the plant.`,
  off_brand_mascot: (race) => `${race}. Any resemblance is denied in advance, by both of you.`,
  overdue_ghost: (race) => `An ${race}. The liability waiver appears to have been met already.`,
};

// What a race is like to play, for somebody who reads one line.
const GISTS = {
  human: 'All-rounder. Learns faster.',
  mallrat: 'Quick hands. Pays less.',
  gargoyle: 'Slow. Will not be moved.',
  mothfolk: 'Strong magic, long dodge.',
  bog_goblin: 'Eats every kill. No poison.',
  animatronic: 'Never tired. Hard to heal.',
  trenchcoat_bees: 'Every swing lands twice.',
  stock_model: 'Starts Hyped. Fragile.',
  closet_skeleton: 'Gets up, once a room.',
  potted_dryad: 'Thorny. Always growing back.',
  off_brand_mascot: 'Wears what it kills.',
  overdue_ghost: 'Dodges through monsters.',
};

/** The changed stats, largest change first. The sort is stable, so ties keep the stats' order. */
function statLine(changes) {
  return STAT_NAMES.filter((stat) => changes[stat])
    .sort((a, b) => Math.abs(changes[b]) - Math.abs(changes[a]))
    .map((stat) => {
      const sign = changes[stat] > 0 ? '+' : '\u2212';
      return `${stat[0].toUpperCase()}${stat.slice(1)} ${sign}${Math.abs(changes[stat])}`;
    })
    .join('  ');
}

export function raceCard(raceId) {
  const { name, text, stats, perk, cls } = RACES[raceId];
  // The first two slots are everyone's, so what the third holds is the race's doing.
  const skillId = newSheet(raceId).loadout[2];
  return {
    name,
    gist: GISTS[raceId],
    text,
    statLine: statLine(stats),
    perkName: perk.name,
    perkText: perk.text,
    drawback: perk.drawback,
    cls: cls && { id: cls, name: CLASSES[cls].name, plays: CLASSES[cls].plays },
    skillName: skillId ? SKILLS[skillId].name : null,
    clause: CLAUSES[raceId](name),
  };
}
