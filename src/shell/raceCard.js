// What a race's card says on the screens.

import { startingSkills } from '../game/contestants.js';
import { RACES, startingStats } from '../game/races.js';
import { SKILLS } from '../game/skills.js';
import { STAT_NAMES } from '../game/stats.js';

export const PENDING_LINE = 'Benefit pending. The Show will advise when it takes effect.';

// Clause, on the pick.
const CLAUSES = {
  human: (race) => `${race}: an informed choice, assuming someone informed you.`,
  mallrat: (race) => `One ${race}, coming up. Please initial the box marked No Refunds.`,
  gargoyle: (race) => `The file now reads ${race}. The file does not take corrections lightly.`,
  mothfolk: (race) => `Ah, ${race}. The insurance premium has been adjusted accordingly.`,
  bog_goblin: (race) => `${race}. Noted, filed, and held against you.`,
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
  const { name, text, stats, perk } = RACES[raceId];
  // The first two slots are everyone's, so what the third holds is the race's doing.
  const skillId = startingSkills(startingStats(raceId)).loadout[2];
  return {
    name,
    text,
    statLine: statLine(stats),
    perkName: perk.name,
    perkText: perk.text,
    pending: perk.pending ? PENDING_LINE : null,
    skillName: skillId ? SKILLS[skillId].name : null,
    clause: CLAUSES[raceId](name),
  };
}
