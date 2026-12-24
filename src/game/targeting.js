/** How near a monster must be to a decoy to be taken in by it, unless the decoy has a `reach` of its own. */
const FOOLED_WITHIN = 9;

/**
 * The body of the living contestant who Taunted `from`, or else of the nearest
 * living one, or null when there is none. A tie goes to the lower id, so the
 * choice never depends on the order of the list. Ids compare as strings, so
 * 'c10' sorts before 'c2'. A decoy, { x, z, radius, reach }, draws whoever is within
 * its `reach` away from everyone but a Taunt; the nearest of several.
 */
export function pickTarget(from, contestants, decoys = []) {
  const taunter = from.statuses?.taunted?.sourceId;
  const taunting = contestants.find(({ id, body }) => id === taunter && !body.dead);
  if (taunting) return taunting.body;
  const gapTo = ({ x, z }) => Math.hypot(x - from.x, z - from.z);
  const decoy = decoys.filter((each) => gapTo(each) <= (each.reach ?? FOOLED_WITHIN))
    .reduce((nearest, each) => (nearest && gapTo(nearest) <= gapTo(each) ? nearest : each), null);
  if (decoy) return decoy;
  let best = null;
  let bestDistance = Infinity;
  for (const contestant of contestants) {
    const { id, body } = contestant;
    if (body.dead) continue;
    const distance = Math.hypot(body.x - from.x, body.z - from.z);
    if (distance < bestDistance || (distance === bestDistance && id < best.id)) {
      best = contestant;
      bestDistance = distance;
    }
  }
  return best?.body ?? null;
}
