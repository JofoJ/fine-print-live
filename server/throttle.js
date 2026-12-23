// Slows password guessing: counts each key's recent failures, in memory.
// `now` is milliseconds, passed in by the caller.

export function createThrottle({ limit = 5, windowMs = 60_000 } = {}) {
  // Kept in order of each key's latest failure, so the stale keys are all at the front.
  const failures = new Map();

  const recent = (key, now) => (failures.get(key) ?? []).filter((time) => now - time < windowMs);

  // Keys come from a header the client sends: drop every dead one, not only the one asked about.
  function sweep(now) {
    for (const [key, times] of failures) {
      if (now - times.at(-1) < windowMs) break;
      failures.delete(key);
    }
  }

  return {
    blocked(key, now) {
      sweep(now);
      return recent(key, now).length >= limit;
    },
    fail(key, now) {
      sweep(now);
      const times = [...recent(key, now), now];
      failures.delete(key);
      failures.set(key, times);
    },
    clear(key) {
      failures.delete(key);
    },
    /** How many keys are held. */
    size: () => failures.size,
  };
}
