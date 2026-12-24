// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/**
 * `seed` is null for a guest, who has no seed field, and '' for a field left blank.
 * `monsters` is how many skeletons the practice room's address asks to stand in it, and
 * `foes` the kinds of live monster.
 */
export const boot = { seed: null, contestant: null, monsters: 0, foes: [] };
