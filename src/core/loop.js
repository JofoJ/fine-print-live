// Fixed-timestep accumulator. Kept DOM-free so it can be unit tested in Node.

export const FIXED_STEP = 1 / 60;
export const MAX_FRAME_DELTA = 0.1;
export const MAX_STEPS_PER_FRAME = 8;

export function createAccumulator({
  step = FIXED_STEP,
  maxFrameDelta = MAX_FRAME_DELTA,
  maxSteps = MAX_STEPS_PER_FRAME,
} = {}) {
  if (!(step > 0) || !Number.isFinite(step)) throw new RangeError('step must be a positive number');
  let pending = 0;
  const clamp = (deltaSeconds) => (Number.isFinite(deltaSeconds)
    ? Math.min(Math.max(deltaSeconds, 0), maxFrameDelta)
    : 0);

  return {
    /** Whether `advance` would run a step for this much time. Changes nothing. */
    isDue: (deltaSeconds) => pending + clamp(deltaSeconds) + 1e-12 >= step,

    /**
     * Add elapsed wall time and invoke stepFn(step, index) for each whole step.
     * Returns the number of simulation steps executed.
     */
    advance(deltaSeconds, stepFn) {
      pending += clamp(deltaSeconds);
      let steps = 0;
      while (pending + 1e-12 >= step && steps < maxSteps) {
        stepFn(step, steps);
        pending -= step;
        steps += 1;
      }
      // A long stall (tab restore, debugger pause) must not produce a spiral
      // of catch-up steps. Drop whole leftover steps, keep only the fraction.
      if (steps === maxSteps && pending >= step) {
        pending %= step;
      }
      if (pending < 0) pending = 0;
      return steps;
    },

    reset() {
      pending = 0;
    },

    get alpha() {
      return pending / step;
    },

    get pending() {
      return pending;
    },
  };
}
