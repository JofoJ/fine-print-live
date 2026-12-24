// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/**
 * `seed` is null for a guest, who has no seed field, and '' for a field left blank.
 * `monsters` is how many the practice room's address asks to stand in it.
 * `again()` leaves the floor for a new contestant; null for a guest, who came by no screen.
 */
export const boot = { seed: null, contestant: null, monsters: 0, again: null };
