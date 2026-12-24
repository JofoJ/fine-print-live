/** Where the page keeps things between visits, or null. With storage blocked, even naming it throws. */
export function pageStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
