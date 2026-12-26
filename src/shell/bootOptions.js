// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/**
 * `seed` is null for a guest, who has no seed field, and '' for a field left blank.
 * `monsters` is how many skeletons the practice room's address asks to stand in it, and
 * `foes` the kinds of live monster.
 * `start` is where on the show to begin, { floor, startAt }, from the Highlight Reel, or null.
 * `season` is whether it is a run of The Season, for which the contestant has a class.
 * `sponsor` is who pays for its first room, or null for one drawn.
 * `term` is whether that run has a clock.
 * `keepFile` keeps the file that a run of The Season leaves its contestant.
 * `known` is a contestant this browser has played before, who needs no telling which key walks.
 * `again` is the way off the last card to somebody else, { text, go }; null for a guest, who came by no screen.
 * `toReel` goes to the Highlight Reel, from the last card; null where that is already the way on, or nobody's to choose.
 * `two` is a game with a friend: { contestants, seat, table }, or null.
 * `friends` is whether the page can offer one: it came from a server, which has the relay.
 */
export const boot = {
  seed: null, contestant: null, monsters: 0, foes: [], start: null, season: false, sponsor: null, term: false, keepFile: () => {}, known: false, again: null, toReel: null, two: null,
  friends: /^https?:/.test(globalThis.location?.protocol),
};
