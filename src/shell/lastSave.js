// The number of the save a page sent as it closed, until it is known to have landed. The next page
// in this tab asks the server for it, as going in before it lands would lose it. It is no secret.

const KEY = 'fine-print-live.last-save.';

/** `storage` is the tab's own, so that it outlasts a reload, or null. A browser can block it, and then every use of it throws. */
export function createLastSave(storage) {
  function attempt(use) {
    try {
      return use();
    } catch {
      return null; // Nobody waits, as before there was anything to remember.
    }
  }

  /** The number, or null. */
  function of(code) {
    const saves = attempt(() => JSON.parse(storage.getItem(KEY + code)));
    return Number.isSafeInteger(saves) ? saves : null;
  }

  return {
    of,
    remember(code, saves) { attempt(() => storage.setItem(KEY + code, String(saves))); },
    /** Only that very number: a newer page of the tab may have remembered its own by now. */
    forget(code, saves) {
      if (of(code) === saves) attempt(() => storage.removeItem(KEY + code));
    },
  };
}
