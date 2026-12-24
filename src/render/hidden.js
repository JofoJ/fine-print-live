/**
 * Check that a view was told how to ask whether a point is in a room nobody has seen.
 * One that was not would draw what is in there, and nothing would say so.
 */
export function requireIsHidden(isHidden, viewName) {
  if (typeof isHidden !== 'function') throw new TypeError(`${viewName} requires isHidden`);
  return isHidden;
}
