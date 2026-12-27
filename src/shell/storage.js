/** Where the page keeps things between visits, or null. With storage blocked, even naming it throws. */
export function pageStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Where a tab keeps things from one page to the next, or null, in the same way. */
export function tabStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
