// Milestones: what a contestant's following has earned it, and the choice at each. Pure:
// `pickPerk` returns a new sheet or the reason there is none.

import { deepFreeze } from '../core/freeze.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { PERKS } from './content/index.js';
import { FORMATS } from './content/live/formats.js';
import { MILESTONES as RECORDS } from './content/live/subscriberPerks.js';

export const MILESTONES = deepFreeze(RECORDS.map(({ at, perks }) => ({ at, perks: [...perks] })));

/** The milestones a Format Change stands at. There are more to deal than places, so a run leaves some out. */
const FORMAT_AT = Object.freeze([100, 1000, 2500]);

/** The Format Changes of a run for one contestant: for each milestone the id of the one that stands at it, or null. */
export function dealFormats(runSeed, contestantId) {
  const deck = new RNG(deriveSeed(runSeed, 'formats', contestantId)).shuffle(Object.keys(FORMATS));
  return MILESTONES.map(({ at }) => (FORMAT_AT.includes(at) ? deck.pop() : null));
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

/** The perks picked and still to be picked, of the milestones a contestant has reached. */
export function perksOf(sheet) {
  const reached = milestonesOf(sheet).filter((milestone) => milestone.reached);
  const picked = reached.filter((milestone) => milestone.picked).length;
  return { picked, waiting: reached.length - picked };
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
