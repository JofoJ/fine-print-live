// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/**
 * `seed` is null for a guest, who has no seed field, and '' for a field left blank.
 * `monsters` is how many skeletons the practice room's address asks to stand in it, and
 * `foes` the kinds of live monster.
 * `two` is a game with a friend: { contestants, seat, table }, or null.
 * `friends` is whether the page can offer one: it came from a server, which has the relay.
 */
export const boot = {
  seed: null, contestant: null, monsters: 0, foes: [], two: null,
  friends: /^https?:/.test(globalThis.location?.protocol),
};
