// Slows password guessing: counts each key's recent failures, in memory.
// `now` is milliseconds, passed in by the caller.

export function createThrottle({ limit = 5, windowMs = 60_000 } = {}) {
  const failures = new Map();

  const recent = (key, now) => (failures.get(key) ?? []).filter((time) => now - time < windowMs);

  // Keys come from a header the client sends: drop every dead one, not only the one asked about.
  function sweep(now) {
    for (const [key, times] of failures) {
      if (times.every((time) => now - time >= windowMs)) failures.delete(key);
    }
  }

  return {
    blocked(key, now) {
      sweep(now);
      return recent(key, now).length >= limit;
    },
    fail(key, now) {
      sweep(now);
      failures.set(key, [...recent(key, now), now]);
    },
    /** Takes back the one failure recorded at `at`, and no other. */
    forgive(key, at) {
      const times = failures.get(key);
      const found = times?.indexOf(at) ?? -1;
      if (found < 0) return;
      times.splice(found, 1);
      if (!times.length) failures.delete(key);
    },
    /** How many keys are held. */
    size: () => failures.size,
  };
}
