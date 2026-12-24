// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/** `seed` is null for a guest, who has no seed field, and '' for a field left blank. */
export const boot = { seed: null, contestant: null };
