/**
 * The nearest living contestant's body, or null when there is none. A tie goes
 * to the lower id, so the choice never depends on the order of the list.
 */
export function pickTarget(from, contestants) {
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
