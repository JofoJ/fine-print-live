// A Full House: more viewers than the fight alone would draw. `audience.js` says when there
// is one, and this is what a contestant's perks do in it. Each is a `full` on a perk record,
// which `derive` adds up into `derived.full`, null for somebody with none. What acts on it
// is in fullHouseRules.js.

/** How many times the resting crowd has to be watching beyond what the fight draws, to fill the house and to keep it full. */
export const HOUSE = Object.freeze({ fills: 14, empties: 10 });

/** What these perks do in a Full House, together: shares are added, and `boost` makes all but its own `plain` damage stronger. */
export function fullOf(records) {
  const parts = records.map(({ full }) => full).filter(Boolean);
  if (parts.length === 0) return null;
  const boost = Math.max(1, ...parts.map((part) => part.boost ?? 1));
  const sum = (key) => parts.reduce((total, part) => total + (part[key] ?? 0), 0);
  return {
    sooner: Math.min(1, ...parts.map((part) => part.sooner ?? 1)),
    boost,
    dealt: sum('dealt') * boost + sum('plain'),
    guard: sum('guard') * boost,
    regen: sum('regen') * boost,
    recharge: sum('recharge') * boost,
    flash: sum('flash') * boost, // seconds
    bolts: sum('bolts'), // seconds between them; the trigger beside it is how hard
    freeDodge: parts.some((part) => part.freeDodge),
  };
}

/** What is at work for a contestant now, or null. */
export const houseFor = ({ audience, derived }) => (audience?.full ? derived.full : null);

/** How full the house is, 0 to 1, from the crowd beyond what the fight draws, in resting crowds. */
export const fillOf = (beyond, full) => Math.max(0, Math.min(1, beyond / (HOUSE.fills * (full?.sooner ?? 1))));

/** Whether it is full now, given whether it was. */
export function isFull(beyond, full, was) {
  return beyond >= (was ? HOUSE.empties : HOUSE.fills) * (full?.sooner ?? 1);
}
