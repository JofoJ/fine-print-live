// A paused floor stands still, and so does the one behind the results, so neither need be drawn 60
// times a second. For a second after anything happens it is drawn as in play, which is when shakes
// and fades come to rest. After that it is drawn once a second, so that whatever nobody told us of
// is on the screen within that time. The frame loop itself never stops: each refresh asks here
// again. Play is always drawn.

export const AWAKE_MS = 1000;
export const LOOK_MS = 1000;

/** What may change the picture and should be seen at once. Heard on the way down, so that no screen keeps it from us. */
export const WAKES = Object.freeze([
  'keydown', 'pointerdown', 'pointermove', 'click', 'input', 'resize', 'focus', 'visibilitychange', 'webglcontextrestored',
]);

/**
 * `turn(paused, now)` is asked once a refresh and gives the time to draw the floor for, or null when
 * there is no need to. That time is `now`, but for the one look a second: it keeps the time of the
 * last frame before the rest, or flames would jump once a second.
 */
export function createPauseRest(target = window) {
  let stirred = true; // a floor may open paused
  let awakeAt = 0; // the last refresh in play, or after something happened
  let drawnAt = 0;
  let heldAt = 0;
  const stir = () => { stirred = true; };
  for (const type of WAKES) target.addEventListener(type, stir, { capture: true, passive: true });
  return {
    stir, // for a change that comes with none of those
    turn(paused, now) {
      if (!paused || stirred) awakeAt = now;
      stirred = false;
      const resting = now - awakeAt >= AWAKE_MS;
      if (resting && now - drawnAt < LOOK_MS) return null;
      drawnAt = now;
      if (!resting) heldAt = now;
      return heldAt;
    },
  };
}
