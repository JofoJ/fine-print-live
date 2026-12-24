/** How near a monster must be to a decoy to be taken in by it. */
const FOOLED_WITHIN = 9;

/**
 * The nearest decoy, if one is near enough to fool it. Otherwise the body of the living contestant who Taunted `from`, or else of the nearest
 * living one, or null when there is none. A tie goes to the lower id, so the
 * choice never depends on the order of the list. Ids compare as strings, so
 * 'c10' sorts before 'c2'.
 */
export function pickTarget(from, contestants, decoys = []) {
  const gap = ({ x, z }) => Math.hypot(x - from.x, z - from.z);
  const fooling = decoys.filter((decoy) => gap(decoy) <= FOOLED_WITHIN);
  if (fooling.length) return fooling.reduce((best, decoy) => (gap(best) <= gap(decoy) ? best : decoy));
  const taunter = from.statuses?.taunted?.sourceId;
  const taunting = contestants.find(({ id, body }) => id === taunter && !body.dead);
  if (taunting) return taunting.body;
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
