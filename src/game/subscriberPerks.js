// Milestones: what a contestant's following has earned it, and the choice at each. Pure:
// `pickPerk` returns a new sheet or the reason there is none.

import { deepFreeze } from '../core/freeze.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { PERKS } from './content/index.js';
import { FORMATS } from './content/live/formats.js';
import { MILESTONES as RECORDS } from './content/live/subscriberPerks.js';

export const MILESTONES = deepFreeze(RECORDS.map(({ at, perks }) => ({ at, perks: [...perks] })));

/** The Format Changes of a run for one contestant, in the order of the milestones they stand at. */
export function dealFormats(runSeed, contestantId) {
  return new RNG(deriveSeed(runSeed, 'formats', contestantId)).shuffle(Object.keys(FORMATS));
}

/** Every milestone as { at, reached, picked, perks }: the id picked, or null, and the records: the two, and the run's own. */
export function milestonesOf({ subscribers, subscriberPerks, formats = [] }) {
  return MILESTONES.map(({ at, perks }, i) => {
    const ids = formats[i] ? [...perks, formats[i]] : perks;
    return {
      at,
      reached: subscribers >= at,
      picked: ids.find((id) => subscriberPerks.includes(id)) ?? null,
      perks: ids.map((id) => PERKS[id]),
    };
  });
}

/** The milestones passed on the way from one count to a higher one. */
export function milestonesBetween(before, after) {
  return MILESTONES.filter(({ at }) => before < at && after >= at).map(({ at }) => at);
}

/** { sheet } with the perk, or { reason }. */
export function pickPerk(sheet, perkId) {
  const milestone = milestonesOf(sheet).find(({ perks }) => perks.some(({ id }) => id === perkId));
  if (!milestone) return { reason: 'no_such' };
  if (!milestone.reached) return { reason: 'not_yet' };
  if (milestone.picked) return { reason: 'picked' };
  return { sheet: { ...sheet, subscriberPerks: [...sheet.subscriberPerks, perkId] } };
}
