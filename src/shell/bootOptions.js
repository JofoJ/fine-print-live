// What the screens decided, for the floor to start with. `boot.js` writes it before it loads `main.js`.

/**
 * `seed` is null for a guest, who has no seed field, and '' for a field left blank.
 * `monsters` is how many skeletons the practice room's address asks to stand in it, and
 * `foes` the kinds of live monster.
 * `start` is where on the show to begin, { floor, startAt }, from the Highlight Reel, or null.
 * `season` is whether it is The Season, which begins Backstage and for which the contestant has a class.
 * `term` is whether its last run had a clock.
 * `keepFile` keeps the file that The Season leaves its contestant, and `keepPicks` the { cls, term } that a run of it began with.
 * `practice` is whether to open the practice room, whatever the address says: see pairScreen.js.
 * `known` is a contestant this browser has played before, who needs no telling which key walks.
 * `again` is the way off the last card to somebody else, { text, go }; null for a guest, who came by no screen, and
 * in a saved world, which has a way of its own.
 * `toReel` goes to the Highlight Reel, from the last card; null where that is already the way on, or nobody's to choose.
 * `world` is the visit to a saved world, { code, key, world, members: [{ number, name, race, look, sheet }], local }, or null.
 * Its key lets a page save there, so it goes in no address, log or storage.
 * `api` is the page's client for the server, with the sign-in that world was entered with, or null.
 * `closeVisit()` ends the visit for the keeper that `main.js` has made, once and with all its timers. Null until then.
 * `two` is a game with a friend: { contestants, seat, table }, or null. With a `world` too, the two are in that one.
 * `sound` is how loud the player wants it, `settings` what else they have changed, and
 * `settingsCard` where both are changed. `padMenu` is the gamepad, wherever it is not the contestant's.
 * `friends` is whether the page can offer one: it came from a server, which has the relay.
 */
export const boot = {
  seed: null, contestant: null, monsters: 0, foes: [], start: null, season: false, term: false, keepFile: () => {}, keepPicks: () => {}, practice: false, known: false, again: null, toReel: null, world: null, api: null, closeVisit: null, two: null, sound: null, settings: null, settingsCard: null, padMenu: null,
  friends: /^https?:/.test(globalThis.location?.protocol),
};
