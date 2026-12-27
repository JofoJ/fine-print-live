// Milestones: what a contestant's following has earned it, and the choice at each. Pure:
// `pickPerk` returns a new sheet or the reason there is none.

import { deepFreeze } from '../core/freeze.js';
import { PERKS } from './content/index.js';
import { MILESTONES as RECORDS } from './content/live/subscriberPerks.js';

export const MILESTONES = deepFreeze(RECORDS.map(({ at, perks }) => ({ at, perks: [...perks] })));

/** Every milestone as { at, reached, picked, perks }: the id picked, or null, and the two records. */
export function milestonesOf({ subscribers, subscriberPerks }) {
  return MILESTONES.map(({ at, perks }) => ({
    at,
    reached: subscribers >= at,
    picked: perks.find((id) => subscriberPerks.includes(id)) ?? null,
    perks: perks.map((id) => PERKS[id]),
  }));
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
