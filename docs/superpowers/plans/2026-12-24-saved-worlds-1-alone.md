# Saved Worlds, Part 1: Alone — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in player sees the worlds they have played in, goes back into one with the rooms, level and gear as they were left, and can give a friend a code to join it.

**Architecture:** The rules make a small plain record of a run (`saveOf`) and can build a run from one (`createSim({ save })`). They say when to save with a `checkpoint` event. The server keeps the record and one sheet for each member in SQLite, and takes saves only from the page that holds the current visit's key. The page lists worlds, sends each save, and tries again when one fails.

**Tech Stack:** Plain JavaScript ES modules, Node 22.13+, `node:sqlite`, `node:test`, esbuild, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-24-saved-worlds-design.md`. Read it and `CLAUDE.md` before any task. Part 2 is `2026-12-24-saved-worlds-2-together.md`.

## Global Constraints

- No new dependency. `npm run build` still writes the one file `dist/fine-print-live.html`.
- Everything under `src/core`, `src/game` and `src/world` passes `tests/unit/purity.test.mjs`: no Three.js, DOM, clock or `Math.random`, and imports only rule files.
- With no `save` given, `createSim` behaves as today. Playing without an account, the Highlight Reel, the practice room, `?guest=1`, `?seed=` and a 5-character friend game are never saved and do not change.
- World codes are 6 letters from `ABCDEFGHJKMNPQRSTVWXYZ23456789`. At most 8 members to a world and 20 worlds to an account.
- A visit lapses after 90 s of silence. The page speaks every 30 s, retries a failed save every 10 s, and saves changes made outside a fight every 5 s.
- A body to `/api/worlds/save` or `/api/worlds/end` may be 32 KB. Every other request keeps 10 KB.
- Never add to or edit a shipped entry of `MIGRATIONS`; append one.
- Nothing the server logs or answers holds a password, a token or a visit key belonging to somebody else. A username is shown only to its owner.
- A name a player sees is 26 characters at most and follows `docs/THEME.md`.
- Work in a worktree on `saved-worlds`. Commit with explicit paths, never `git add -A`, never stash or reset. End commit messages with the attribution line the session gives you.
- **Do not push to `demo`.** A push deploys and restarts the live server. Jake says when.
- Run only the files a task names while working on it. The full unit suite takes about 2.5 minutes: run it once, in the background, in Task 9.

## What `demo` has gained since the spec

Checked on 2026-12-24 against `demo` at `93ed146` and the unlanded branch `integrate` at `88b1dd1`. Both merge into `saved-worlds` without a conflict.

- **Before Task 1, merge `origin/demo` into `saved-worlds`,** then run the unit suite once and write down its counts: they are the baseline for Task 9.
- **On `demo`:** a death wakes each contestant by the last cot they used on the floor (`contestant.cotRoomId`). The spec is older than this. The cot is saved, so a death after coming back still wakes you there. Coming back itself stays as the spec has it, in the floor's starting safe room.
- **On `integrate`:** segments, Riders, odd perks and Format Changes. **Steps marked [segments] apply only if `src/game/segments.js` is there** once `demo` is merged. The fields of the record are there either way, and stay empty without it.
- **If `integrate` lands after Task 3,** the list in `checkpoints.test.mjs` fails on the merge. Do the [segments] steps then. `SAVE_VERSION` stays 1 as long as no world has been saved on the live server.

## Review Focus

1. **The floor was redrawn since the save:** a room renamed or gone, or loot lying where a wall now stands. Unknown rooms are ignored, loot moves to the room's middle, nothing throws. Pinned in Task 2.
2. **The page is closed the moment a room is cleared,** with gold, the key and offers on the ground. All of it is there on return, and the locked door can still be opened. Pinned in Tasks 2 and 8.
3. **The network fails, then answers late:** a save that arrived without its answer is sent again, or an older one lands after a newer one. Progress never goes backwards and the player is not told of a loss that did not happen. Pinned in Tasks 4 and 6.
4. **The same world open in two tabs.** The newer tab plays; the older one says so and stops saving. Pinned in Tasks 4 and 8.
5. **The page and the server are different versions.** A record from a newer version is refused with "Reload the page to go in.", never overwritten. Pinned in Tasks 1 and 4.

## File map

| File | Responsibility |
|---|---|
| `src/game/worldSave.js` (new) | The record: making, checking, upgrading; `saveOf(sim)` |
| `src/game/worldRestore.js` (new) | Applies a record to a floor that has just been filled |
| `src/game/checkpoints.js` (new) | When to save |
| `src/game/sim.js`, `game.js`, `interactables.js`, `gearDrops.js`, `pickups.js`, `stateHash.js` | Take a save; hooks the three above need |
| `server/worlds.js` (new), `server/db.js`, `server/app.js` | Worlds, members, visits; the tables; the routes |
| `src/shell/worldKeeper.js` (new), `src/shell/api.js` | Sending saves; the client's calls |
| `src/shell/worldsScreen.js` (new), `screens.js`, `rosterScreen.js`, `src/boot.js` | Worlds Under Contract and the way in |
| `src/shell/worldUi.js` (new), `src/main.js`, `pauseCard.js`, `resultsCard.js`, `floorUi.js` | On the floor: "Filed", the code, the last card |

---

### Task 1: The record

**Files:**
- Create: `src/game/worldSave.js`, `tests/unit/worldSave.test.mjs`, `tests/unit/saves/v1.json`

**Interfaces:**
- Consumes: `newSheet`, `learnEarned`, `pointsEarned`, `GEAR_SLOTS` from `sheet.js`; the tables and `hasId` from `content/index.js`; `SPONSORS`; `derive`.
- Produces:

```js
export const SAVE_VERSION = 1;
export const MAX_MEMBERS = 8;
export const contestantId = (number) => `c${number}`;
export function checkSeed(seed)                    // null, or why not: 1 to 40 of [\w -]
export function newWorld(seed)                     // World
export function readSave(raw)                      // World | null
export function readSheet(raw, race)               // Sheet | null
export function sheetToGoIn(sheet, race, topLevel) // Sheet; `sheet` null for somebody new
export function withoutMember(world, number)       // World with the number taken out of offers, gold, cots and the segment

// World:
{ v: 1, seed: '7', floor: 1, finished: false, saves: 0,
  rooms: [], safeRooms: [], crates: [],            // room names
  offers: [],  // { room, pieces: [gearId], for: [number], taken: [number] }
  gold: [],    // { room, x, z, value, owner: number | null }; room is null in a corridor
  items: [],   // { room, x, z, itemId }
  key: null,   // null | 'held' | { room, x, z }
  cots: [],    // { number, room }: the last cot each contestant in the visit used on this floor
  segment: null, // null | { offered, lien, signed: [number], sign: null | { id, room, x, z, closedTo: [number] } }
  slain: 0, deaths: 0, beaten: [], seconds: 0 }    // beaten: { floor, name }
```

- [ ] **Step 1: Write the failing tests**

```js
test('a new world reads back as it was written', () => {
  const world = newWorld('7');
  assert.deepEqual(readSave(JSON.parse(JSON.stringify(world))), world);
});
test('every field of a sheet is kept', () => {
  // `full` is a level 9 Electrician with every field of newSheet() that play fills changed from its default.
  // [segments] It has `formats` too, which createSim deals and newSheet() lacks: add it to the keys compared.
  assert.deepEqual(Object.keys(readSheet(full, 'human')).sort(), Object.keys(newSheet('human')).sort());
  assert.deepEqual(readSheet(JSON.parse(JSON.stringify(full)), 'human'), full);
});
test('what the game no longer has is dropped, and the rest kept', () => {
  const sheet = readSheet({ ...full, gear: { ...full.gear, gone_sword: 1 }, equipped: { ...full.equipped, weapon: 'gone_sword' },
    items: { ...full.items, gone_soup: 2 }, loadout: ['gone_skill', null, null, null] }, 'human');
  assert.equal(sheet.gear.gone_sword, undefined);
  assert.equal(sheet.equipped.weapon, undefined);
  assert.equal(sheet.items.gone_soup, undefined);
  assert.equal(sheet.loadout[0], null);
  assert.equal(sheet.level, full.level);
});
test('nonsense is refused whole', () => {
  for (const raw of [null, [], 'x', {}, { ...newWorld('7'), v: 2 }, { ...newWorld('7'), saves: -1 }, { ...newWorld('7'), floor: 'x' },
    { ...newWorld('7'), rooms: 'all' }, { ...newWorld('7'), gold: [{ room: 'a', x: null, z: 1, value: 5, owner: null }] }]) assert.equal(readSave(raw), null);
  for (const raw of [null, { ...full, level: 0 }, { ...full, gold: -5 }, { ...full, gold: 1.5 }, { ...full, race: 'gargoyle' },
    { ...full, stats: { ...full.stats, luck: 9, smarts: 'x' } }]) assert.equal(readSheet(raw, 'human'), null);
});
test('somebody new comes in one level under the highest, with the points to spend', () => {
  const sheet = sheetToGoIn(null, 'human', 9);
  assert.equal(sheet.level, 8);
  assert.equal(sheet.unspent, 21);
  assert.deepEqual(sheet.gear, {});
  assert.equal(sheetToGoIn(null, 'human', 1).level, 1);
});
test('one who fell behind gains levels and loses nothing', () => {
  const behind = { ...full, level: 5, unspent: 2 };
  const sheet = sheetToGoIn(behind, 'human', 9);
  assert.equal(sheet.level, 8);
  assert.equal(sheet.unspent, 2 + 9);
  for (const field of ['stats', 'gear', 'equipped', 'items', 'gold', 'cls']) assert.deepEqual(sheet[field], behind[field]);
  assert.deepEqual(sheetToGoIn(full, 'human', full.level + 1), full); // One under is near enough.
});
test('a record of version 1 still loads', () => {
  const { world, sheet } = JSON.parse(readFileSync(new URL('./saves/v1.json', import.meta.url)));
  assert.ok(readSave(world));
  assert.ok(readSheet(sheet, sheet.race));
});
```

- [ ] **Step 2: Run to see them fail.** `node --test tests/unit/worldSave.test.mjs` — FAIL, `Cannot find module '../../src/game/worldSave.js'`.
- [ ] **Step 3: Implement the file.**
  - Counts are safe whole numbers, 0 or more, with **no upper limit**: the game has none, and refusing a high level would lose somebody's progress. `level` is at least 1. A sponsor's `favor` is any finite number, 0 or more.
  - An unknown id is dropped; a wrong type refuses the record. `finished` floors and `floor` are only checked as whole numbers from 1: the restore deals with a floor that does not exist.
  - `readSheet` starts from `newSheet(race)`, so a field added later has its default. `loadout` keeps what `derive(sheet).known` allows. `equipped` keeps pieces that are in `gear`. `companions` is always `{}`.
  - `sheetToGoIn` raises to `topLevel - 1` by arithmetic (`pointsEarned`), keeps `xp`, then calls `learnEarned`.
  - [segments] `formats` is kept if it is a list of one entry for each of `MILESTONES`, each null or an id of `FORMATS`, and otherwise left out. An id picked from it is an ordinary entry of `subscriberPerks`.
  - Upgrades live in `const UPGRADES = {}`, keyed by the version they read; `readSave` applies them in turn. It is empty today.
- [ ] **Step 4: Write `saves/v1.json`** as `{ world, sheet }`: a Floor 2 world with an entry in every list, and `full`. It is never edited again.
- [ ] **Step 5: Run.** `node --test tests/unit/worldSave.test.mjs tests/unit/purity.test.mjs` — PASS.
- [ ] **Step 6: Commit** those three files: `feat: a record of a world and its members, checked as it is read`.

---

### Task 2: A run from a record, and back

**Files:**
- Create: `src/game/worldRestore.js`, `tests/unit/worldRestore.test.mjs`
- Modify: `src/game/worldSave.js`, `src/game/sim.js` (`createSim`, `loadFloor`, the results system, the returned object), `src/game/game.js` (constructor), `src/game/interactables.js` (`offer`, `hasChosen`, `#pressTarget`), `src/game/gearDrops.js` (`offer`, `tidy`), `src/game/pickups.js`, `src/game/ai.js` and `src/game/botPerson.js` (their `hasChosen`), `src/shell/floorUi.js` and `resultsCard.js` (`beaten`), `tests/unit/helpers.mjs`

**Interfaces:**
- Consumes: Task 1.
- Produces:

```js
export function saveOf(sim)   // worldSave.js: { world: World, members: [{ number, sheet }] }
createSim({ save: World, contestants: [{ number, name, race, look, sheet }], local: 0 }) // seed and floor come from the save
export function restoreFloor(world, { game, rooms, floor, pickups, gearDrops })          // worldRestore.js
// Game: `saved` (bool), `saves`, `playedBefore` (seconds), `beaten` [{ floor, name }]
// InteractableSystem: offer(roomId, choices, ids), mayTake(roomId, contestantId), emptyCrate(roomId) -> chest ids
// PickupSystem: lay({ gold, items, key })   // at rest, with no event and no draw from the generator
// installGearDrops(...): { snapshot, restore(offers) }
// tests/unit/helpers.mjs: worldSim({ world, members, local }), reloaded(sim)
```

- [ ] **Step 1: Write the failing tests.** `reloaded(sim)` is `createSim` from `readSave` and `readSheet` of `JSON` of `saveOf(sim)`.

```js
for (const floor of [1, 2, 3]) for (const count of [1, 2]) {
  test(`floor ${floor} with ${count}: saved, loaded and saved again is the same`, () => {
    const sim = worldSim({ world: { ...newWorld('7'), floor }, members: MEMBERS.slice(0, count) });
    clearRoom(sim, 1);
    assert.deepEqual(saveOf(reloaded(sim)), saveOf(sim));
  });
}
test('two loaded from one save play the same', () => { /* clearRoom(sim, 1); two reloaded sims, the same 600 ticks of moves, attacks and interacts */ assert.equal(hashSim(a), hashSim(b)); });
test('a cleared room is open and empty, and one half fought is shut and full', () => {
  // clear 1, enter 2, kill one monster, reload
  assert.equal(again.rooms.byId(1).state, 'cleared');
  assert.equal(monstersIn(again, 1).length, 0);
  assert.equal(again.rooms.byId(2).state, 'unseen');
  assert.equal(monstersIn(again, 2).length, monstersAtFirst);
});
test('you come back in the starting safe room with full bars and your gold', () => { /* hurt, 40 gold, reload */ assert.equal(again.rooms.roomAt(body).id, again.floor.dungeon.startRoomId); assert.equal(body.hp, body.maxHp); assert.equal(local(again).sheet.gold, 40); });
test('a death after coming back wakes you by the last cot you used', () => {
  // use the cot of the floor's second safe room, reload, die
  assert.equal(again.rooms.roomAt(body).id, secondSafeRoom);
});
test('gold, items and the key are where they lay', () => {
  // clear the keeper's room (dungeon.keyRoomId) and save on that tick
  assert.deepEqual(spots(again.pickups), spots(sim.pickups));
  assert.ok(again.pickups.key);
});
test('a key taken is held, and one that was lost is given back', () => {
  assert.equal(reloaded(withKeyTaken).game.hasKey, true);
  assert.equal(worldSim({ world: { ...cleared, key: null } }).game.hasKey, true); // the keeper's room is cleared
});
test('loot in a wall, or in a room that has gone, is not lost', () => {
  // the world has gold { room: 'Cubicle Farm, Row A', x: -999, z: 0 } and { room: 'No Such Room', x: 0, z: 0 }
  assert.deepEqual(again.pickups.coins.map((coin) => again.rooms.roomAt(coin).id), [1, again.floor.dungeon.startRoomId]);
});
test('an opened crate stays open and gives nothing twice', () => { /* open crate 1, take what fell, reload, press Interact at it */ assert.equal(crate.opened, true); assert.deepEqual(saveOf(again).members, saveOf(sim).members); assert.equal(again.pickups.coins.length, 0); });
test('gear on offer waits for those who were there, and is not for a latecomer', () => {
  // c1 and c2 clear the first room; c1 takes; c2 is removed; reload with c2 and c3
  assert.equal(again.floor.interactables.mayTake(1, 'c2'), true);
  assert.equal(again.floor.interactables.mayTake(1, 'c3'), false);
});
test('without a save, an offer goes when the one who had not chosen leaves', () => { /* two on floor 1, one takes, the other leaves */ assert.deepEqual(sim.floor.interactables.offers, []); });
test('a belt place a live drop has borrowed is saved as it was before', () => { /* sponsors.lent.c1 = { slot: 'restorative', was: 'stale_bagel', itemId: 'healing_potion' } */ assert.equal(saveOf(sim).members[0].sheet.belt.restorative, 'stale_bagel'); });
test('an item lobbed into a room on hold is still in the pack that is saved', () => { /* one stasis_plate, lobbed */ assert.equal(local(sim).sheet.items.stasis_plate, undefined); assert.equal(saveOf(sim).members[0].sheet.items.stasis_plate, 1); });
test('at the results the record stands at the next floor, and after the last it is finished', () => {
  assert.deepEqual([one.floor, one.rooms, one.gold, one.key], [2, [], [], null]);
  assert.deepEqual([last.floor, last.finished], [3, true]);
});
test('a finished world opens at a further floor once there is one', () => { /* world { floor: 2, finished: true } starts on 3, not finished */ });
test('interact on the last card of a saved world does not start the run over', () => { /* results of floor 3, press Interact */ assert.equal(sim.game.gameState, 'results'); assert.equal(sim.game.floorNumber, 3); });
// [segments]
test('a sign that is up is still up, and one that was used does not come back', () => {
  assert.deepEqual(again.floor.interactables.sign, sim.floor.interactables.sign);
  clearRoom(usedAndReloaded, 3);
  assert.equal(usedAndReloaded.floor.interactables.sign, null);
});
test('the next sign goes up after as many rooms as without a break', () => { /* reload after each clear */ assert.equal(roomOfTheSign(broken), roomOfTheSign(unbroken)); });
test('who signed Mutual Liability is still bound by it, and Riders still come for unclaimed property', () => { assert.deepEqual(again.segments.signed, ['c1']); /* and in another run, after `property`, open a room */ assert.ok(monstersIn(again, 2).some(({ rider }) => rider)); });
test('Format Changes are dealt once', () => { assert.deepEqual(local(again).sheet.formats, local(sim).sheet.formats); });
test('the generators do not repeat the rolls of the first room', () => {
  assert.notEqual(worldSim({ world: { ...newWorld('7'), saves: 4 } }).loot.rng.state, worldSim({}).loot.rng.state);
});
test('names are unique on a floor and no room has two crates', () => { /* each of FLOORS */ assert.equal(new Set(names).size, names.length); assert.equal(new Set(crateRooms).size, crateRooms.length); });
```

  A comment in a test is the setup to write; the assertions are the test.
- [ ] **Step 2: Run.** `node --test tests/unit/worldRestore.test.mjs` — FAIL, `createSim requires a seed`.
- [ ] **Step 3: Contestants by number.** With a `save`, ids are `contestantId(number)`, `localId` is that of `contestants[local]`, and each sheet is used as given, not through `readySheet`. `map` is `'office'`. A `save` whose floor is not in `FLOORS` throws a `TypeError`.
- [ ] **Step 4: The generators.** `pickups`, `loot` and `perks` add `save.saves` to their `deriveSeed` parts when it is above 0, so a new world has the drops of `?seed=` today. `game.time` starts at 0; `seconds` is `playedBefore + game.time`, rounded down.
- [ ] **Step 5: Offers.** Each offer gets `forIds`, everybody in the game at the clear. `mayTake` is in `forIds` and has not chosen; it replaces the three uses of `!hasChosen(...)` in `interactables.js`, `ai.js` and `botPerson.js`. `tidy` drops a room's offers once all of `forIds` have chosen. On `contestantLeft`, a game that is not `saved` takes the id out of `forIds` first. `restore` puts the pieces where `offer` would, without `gearOffered`.
- [ ] **Step 6: `beaten` moves into the rules.** `sim.js` keeps the boss of the live room and, when it clears, puts `{ floor, name }` in `game.beaten`, replacing that floor's entry. The name is `bossName ?? name`, as `floorUi.js` has it now. `startOver` empties it. The Map in `floorUi.js` goes, and `resultsCard.js` reads `game.beaten`.
- [ ] **Step 7: `restoreFloor`,** called at the end of the first `loadFloor` only, before `placeContestants`. Do for each named room what `openWayTo` does; set `seen` for safe rooms; empty crates and free their `chestCells`; restore offers; lay the loot. A spot is good if it is still floor of the named room and `collision.isFree` there; otherwise use the room's `cx, cz`, or the start room's for a room that has gone. If the keeper's room is cleared and the key is neither held nor laid, `hasKey` is true. `loadFloor` empties `cotRoomId` just before it places everybody, so set the cots after that.
- [ ] **Step 8: [segments] `segments.restore(saved)`,** called after `loadFloor` has emitted `floorChanged`, which empties the system. How many rooms were cleared is counted from the cleared rooms whose role is `combat`. `lien` is saved as true or false and restored as `'next'`: the next room to go live takes it over in any case. In `createSim`, deal `formats` only to a sheet that has none.
- [ ] **Step 9: `saveOf`.** Lobbed items in a room on hold go back with `addItem` to their owner's sheet in the record only. A belt place that a live drop has borrowed (`sponsors.lent`) is saved as it was before. Coordinates are kept to 2 decimals.
- [ ] **Step 10: Run.** `node --test tests/unit/worldRestore.test.mjs tests/unit/gearDrops.test.mjs tests/unit/pickups.test.mjs tests/unit/party.test.mjs tests/unit/descent.test.mjs tests/unit/finish.test.mjs tests/unit/determinism.test.mjs tests/unit/purity.test.mjs` — PASS.
- [ ] **Step 11: Commit** the files above: `feat: a run can be saved and built again from the save`.

---

### Task 3: When to save

**Files:**
- Create: `src/game/checkpoints.js`, `tests/unit/checkpoints.test.mjs`
- Modify: `src/game/sim.js` (last system, returned object), `src/game/stateHash.js`

**Interfaces:**
- Consumes: `saveOf(sim)`, `game.saved`, `game.saves`.
- Produces: event `checkpoint` with `{ number }`, emitted as the last thing in a step, when `game.saves` is already that number; `sim.closingSave()` gives `saveOf(sim)` with `saves` one higher, or null while a room is live or the death card is up, and changes nothing in the game; `snapshotSim(sim).checkpoints`.

- [ ] **Step 1: Write the failing tests.** `heard(sim)` collects `checkpoint` numbers.

```js
test('a clear saves on its own tick, with the pay on the ground', () => { assert.deepEqual(heard, [1]); assert.ok(saveOf(sim).world.gold.length > 0); });
test('nothing is saved while a room is live', () => { /* 20 s in a live room, changing the sheet */ assert.deepEqual(heard, []); assert.equal(sim.closingSave(), null); });
test('a change outside a fight is saved within 5 seconds, and once', () => { /* spend a point; stepFor 5.1; stepFor 20 */ assert.equal(heard.length, before + 1); });
test('standing about saves nothing', () => { /* past the first save, stepFor 30 */ assert.equal(heard.length, before); });
test('waking, the results and the next floor each save', () => { /* wake after a death; stand on the stairs; press Interact on the card */ assert.deepEqual([afterWaking, afterResults, afterFloor], [n + 1, n + 2, n + 3]); });
test('a game that is not saved never says so', () => { /* createSim({ seed: '7', floor: 1 }), clear a room */ assert.deepEqual(heard, []); });
test('[segments] an encore saves when it is over, with the pay on the ground, and not before', () => { /* start a wager, win it */ assert.deepEqual(during, []); assert.equal(heard.length, before + 1); });
test('two sims of one save count alike', () => { assert.deepEqual(heardA, heardB); assert.equal(hashSim(a), hashSim(b)); });
test('every part of the state is saved, rebuilt or let go', () => {
  const KNOWN = { game: 'saved', rooms: 'saved', pickups: 'saved', placed: 'saved', sponsors: 'saved', checkpoints: 'rebuilt', gearDrops: 'rebuilt',
    loot: 'rebuilt', floor: 'rebuilt', combat: 'let go', fields: 'let go', perks: 'let go', gearPowers: 'let go', ai: 'let go',
    segments: 'saved', oddPerks: 'let go' }; // [segments] this line
  assert.deepEqual(Object.keys(snapshotSim(sim)).sort(), Object.keys(KNOWN).sort());
  // and the same for the fields of snapshotSim(sim).game and of one contestant, by name
});
```

- [ ] **Step 2: Run.** `node --test tests/unit/checkpoints.test.mjs` — FAIL, no `checkpoint` is heard.
- [ ] **Step 3: Implement `createCheckpoints(sim)`** with `update(dt)` and `snapshot()`. `roomCleared`, `contestantsWoke`, `floorCleared` and `floorChanged` make one due, and `segmentOver` does [segments]. The room of a segment is live while it is played, so quitting then goes back to before its sign was used, with the stake unspent. Otherwise, every 5 s with no live room, compare `fnv1a` of the record without `saves` and `seconds` to that of the last. Its first comparison after loading always differs, so a sheet the server raised is saved. Keep the hash, not the text.
- [ ] **Step 4: Run.** `node --test tests/unit/checkpoints.test.mjs tests/unit/worldRestore.test.mjs tests/unit/determinism.test.mjs tests/unit/lockstep.test.mjs` — PASS.
- [ ] **Step 5: Commit:** `feat: the rules say when a world is saved`.

---

### Task 4: Worlds on the server

**Files:**
- Create: `server/worlds.js`, `tests/unit/serverWorlds.test.mjs`
- Modify: `server/db.js` (append to `MIGRATIONS`)

**Interfaces:**
- Consumes: Task 1. Every function answers `{ ok: true, value }` or `{ ok: false, error, message }`, as `roster.js` does, and takes `now` in milliseconds last.
- Produces:

```js
export const VISIT_MS = 90_000, MAX_WORLDS = 20;
export function readWorldCode(value)   // 'K7PXMR' | null: trims, uppercases, drops spaces and hyphens
export function listWorlds(db, accountId, now)
  // [{ code, seed, floor, finished, cleared, me: { name, race, look, level }, others: [name], inUseBy: name | null, playedAt }], last played first
export function createWorld(db, accountId, { contestant, seed }, now)   // `contestant` is an id on file; blank seed: a new one. value: { code }
export function lookUpWorld(db, accountId, { code }, now)               // { code, floor, finished, names: [name], member: bool }
export function joinWorld(db, accountId, { code, contestant }, now)     // { code }
export function leaveWorld(db, accountId, { code }, now)
export function enterWorld(db, accountId, { code }, now)                // Visit
export function keepVisit(db, accountId, { code, key }, now)
export function saveVisit(db, accountId, { code, key, save }, now)      // `save` is what saveOf gives
export function endVisit(db, accountId, { code, key, save = null }, now)
// Visit: { code, key, world: World, members: [{ number, name, race, look, sheet }], local: 0 }
```

| Error | When | Message |
|---|---|---|
| `no_world` | no such code, or not a member | No world has that code. |
| `in_use` | another account's visit has not lapsed | `${name} is in there now. One visit at a time.` |
| `replaced` | the key is not the current visit's | This world was opened somewhere else. |
| `old` | the number is not higher than the last | That save is older than the one on file. |
| `finished` | no further floor yet | That world is finished. |
| `full` | 8 members | Eight contestants have signed that world already. |
| `world_limit` | 20 worlds | That account already has 20 worlds. |
| `newer` | `readSave` cannot read what is stored | Reload the page to go in. |
| `invalid` | anything else | as `validation.js` and `checkSeed` say |

- [ ] **Step 1: Write the failing tests,** on `openDb()` with two accounts and a contestant each: one for each row of the table, and:

```js
test('a world is made, saved and gone back to', () => {
  // create, enter, save { world: { ...world, saves: 1, rooms: ['Suggestions'] }, members: [{ number: 1, sheet: level 3 }] }, end, enter
  assert.deepEqual(again.world.rooms, ['Suggestions']);
  assert.equal(again.members[0].sheet.level, 3);
  assert.equal(listWorlds(db, jake, now)[0].cleared, 1);
});
test('a save sent again changes nothing', () => { /* number 1 twice, the second with other rooms */ assert.equal(second.error, 'old'); });
test('a lapsed visit can still save if nobody went in', () => { /* now + an hour */ assert.equal(late.ok, true); });
test('and cannot once somebody did', () => { assert.equal(late.error, 'replaced'); });
test('the same account takes over from its own other page', () => { assert.notEqual(second.key, first.key); assert.equal(keepVisit(first).error, 'replaced'); });
test('a save touches only the sheets it names, and only of those in the visit', () => { /* Ben is a member and not in Mags’s visit; her save names both */ assert.deepEqual(sheetOf(ben), before); });
test('a latecomer enters one level under the highest', () => { assert.equal(ben.sheet.level, 8); });
test('leaving deletes the sheet, frees the number and drops it from the offers; the last one out takes the world', () => { assert.deepEqual(stored.offers[0].for, [2]); assert.equal(numberOf(eveWhoJoinsNext), 1); /* then all leave */ assert.equal(lookUpWorld(db, jake, { code }, now).error, 'no_world'); });
test('nobody leaves a world that is in use', () => { assert.equal(left.error, 'in_use'); });
test('a finished world opens once there is a further floor', () => { /* stored { floor: 2, finished: true } */ assert.equal(enterWorld(...).ok, true); });
test('a list never holds a username', () => { assert.ok(!JSON.stringify(list).includes('ben_account')); });
test('a database from before worlds gains them and keeps its accounts', () => { /* a file with only the first migration and one account, then openDb */ assert.equal(accounts, 1); assert.deepEqual(listWorlds(db, 1, now), []); });
```

- [ ] **Step 2: Run.** `node --test tests/unit/serverWorlds.test.mjs` — FAIL, no module.
- [ ] **Step 3: Append the migration.** `worlds`: `id`, `code` unique, `save` (the World as JSON), `saves`, `created_at`, `played_at`, `visit_key`, `visit_accounts` (a JSON list of account ids; part 2 puts two in it), `visit_until`. `world_members`: `world_id` and `account_id` and `contestant_id` as foreign keys, the first two with `ON DELETE CASCADE`, `number`, `sheet` (null until the first save), `joined_at`; primary key `(world_id, number)`, unique `(world_id, account_id)`, and an index on `account_id`.
- [ ] **Step 4: Implement `server/worlds.js`.** Codes come from `randomInt`, keys from `randomBytes(18).toString('base64url')`, and keys are compared with `timingSafeEqual`. `saveVisit` runs in one transaction, renews the visit, checks the World with `readSave` and each sheet with `readSheet`, and refuses one whose `seed` differs from the stored one. A number is the lowest that is free.
- [ ] **Step 5: Run.** `node --test tests/unit/serverWorlds.test.mjs tests/unit/serverAccounts.test.mjs tests/unit/serverRoster.test.mjs` — PASS.
- [ ] **Step 6: Commit:** `feat: the server keeps worlds, their members and who is in one`.

---

### Task 5: The routes

**Files:**
- Modify: `server/app.js`, `tests/unit/serverRoutes.test.mjs`

**Interfaces:**
- Consumes: Task 4.
- Produces, all signed in, all JSON: `GET /api/worlds` → `{ username, worlds }`; `POST /api/worlds` → 201; `POST /api/worlds/look`, `/join`, `/leave`, `/enter`, `/keep`, `/save`, `/end` → 200 with the function's value. Codes and keys go in the body, never in the address. Statuses: `no_world` 404, `invalid` 400, every other error above 409.

- [ ] **Step 1: Write the failing tests:** each route without a token is 401 `bad_token`; a 20 KB save is taken and a 33 KB one is 413 `too_large`; an 11 KB body to `/api/worlds/join` is still 413; the 21st wrong code in a minute from one address, by `look` or `join`, is 429 and a right one before that is not counted; a whole visit goes through over HTTP; nothing written to `console` holds the token or the key.
- [ ] **Step 2: Run.** `node --test tests/unit/serverRoutes.test.mjs` — the new ones FAIL with 404.
- [ ] **Step 3: Implement.** `readBody(req, limit = MAX_BODY_BYTES)`, and a `createThrottle({ limit: 20 })` that counts only `no_world`.
- [ ] **Step 4: Run** the same — PASS.
- [ ] **Step 5: Commit:** `feat: routes for worlds`.

---

### Task 6: Sending saves from the page

**Files:**
- Create: `src/shell/worldKeeper.js`, `tests/unit/worldKeeper.test.mjs`
- Modify: `src/shell/api.js`, `tests/unit/shellApi.test.mjs`

**Interfaces:**
- Produces:

```js
// api: listWorlds(), createWorld({ contestant, seed }), lookUpWorld(code), joinWorld({ code, contestant }), leaveWorld(code),
//      enterWorld(code), keepVisit({ code, key }), saveVisit({ code, key, save }), endVisit({ code, key, save })
createWorldKeeper({ api, code, key, onChange, setTimer = setTimeout, clearTimer = clearTimeout })
  // -> { save(record), close(record = null), state }   state: 'filed' | 'filing' | 'failing' | 'lost'
```

- [ ] **Step 1: Write the failing tests,** with a made-up `api` and timers:

```js
test('one request is out at a time, and the newest record goes next', () => { /* save 1, 2, 3 while 1 is out */ assert.deepEqual(sent, [1, 3]); });
test('a failed save is tried again after 10 seconds with the newest', () => { assert.deepEqual(states, ['filing', 'failing', 'filing', 'filed']); });
test('"old" is as good as filed', () => { assert.equal(keeper.state, 'filed'); });
test('"replaced" is the end of it', () => { assert.equal(keeper.state, 'lost'); /* a later save sends nothing */ });
test('it speaks every 30 seconds, and a failure to is not a lost world', () => { /* keepVisit answers offline */ assert.equal(kept, 2); /* after 60 s */ assert.notEqual(keeper.state, 'lost'); });
test('close sends the last record with the end of the visit, once', () => { keeper.close(last); keeper.close(last); assert.deepEqual(ended, [{ code, key, save: last }]); });
```

- [ ] **Step 2: Run.** `node --test tests/unit/worldKeeper.test.mjs` — FAIL, no module.
- [ ] **Step 3: Implement.** `offline`, `server_error`, `bad_token` and `invalid` are all `failing`, and are retried. `endVisit` passes `keepalive: true` to `fetch`, so it outlives the page; `send` in `api.js` takes that as an option.
- [ ] **Step 4: Run** `node --test tests/unit/worldKeeper.test.mjs tests/unit/shellApi.test.mjs` — PASS.
- [ ] **Step 5: Commit:** `feat: the page files each save and tries again when it fails`.

---

### Task 7: Worlds Under Contract

**Files:**
- Create: `src/shell/worldsScreen.js`, `tests/e2e/worlds.spec.js`
- Modify: `src/shell/screens.js`, `src/shell/rosterScreen.js`, `src/shell/bootOptions.js`, `src/boot.js`, `src/styles.css` (beside `#screens .roster`), `tests/e2e/accounts.spec.js`

**Interfaces:**
- Consumes: Task 6's `api` calls.
- Produces: `runScreens` settles with `{ seed, contestant, known, world }`, where `world` is Task 4's Visit or null; `boot.world` holds it. `rosterScreen` takes `joining` (a `{ code, floor, names }` or null), which hides the Seed field, and `onBack`.
- `data-ui` names: `world` (a row, with `data-code`), `go-in`, `copy-world`, `same-seed`, `leave-world`, `leave-world-sure`, `new-world`, `world-code`, `join-world`.

- [ ] **Step 1: Write the failing browser tests:**

```js
test('a new account sees its worlds, makes one, and finds it on the list again', async () => {
  // create account -> 'WORLDS UNDER CONTRACT', no rows -> new-world -> make Marlow -> sign-here -> floor -> back to '/'
  await expect(ui(page, 'world')).toHaveCount(1);
  await expect(ui(page, 'world')).toContainText('Orientation');
  await expect(ui(page, 'world')).toContainText('Marlow, level 1 · alone');
});
test('a friend joins by the link, after signing in, and both see the other', async () => { /* ben opens ?world=CODE, makes an account and a contestant, signs */ await expect(ui(ana, 'world')).toContainText('with Ben'); await expect(ui(ben, 'world')).toContainText('with Ana'); });
test('a wrong code says so and keeps what was typed', async () => { await expect(message(page)).toHaveText('No world has that code.'); await expect(page.locator('[data-ui=world-code]')).toHaveValue('ZZZZZZ'); });
test('a finished world offers its seed again and no way in', async () => { /* put it in server.db */ await expect(ui(page, 'go-in')).toHaveCount(0); await ui(page, 'same-seed').click(); await expect(page.locator('input[name=seed]')).toHaveValue('7'); });
test('leaving a world asks once', async () => { await ui(page, 'leave-world').click(); await expect(ui(page, 'world')).toHaveCount(1); await ui(page, 'leave-world-sure').click(); await expect(ui(page, 'world')).toHaveCount(0); });
test('a world in use says who is in there', async () => { /* Ana plays; Ben goes in */ await expect(message(ben)).toHaveText('Ana is in there now. One visit at a time.'); });
```

- [ ] **Step 2: Implement `worldsScreen`** as the spec draws it. Under a row: "Floor 1 · 4 rooms cleared" (one room: "1 room cleared"), "with Dov" or "alone", the code and the seed. "With a friend" is left out until part 2. Copy link gives `${origin}${pathname}?world=CODE` and falls back as `friendScreens.js` does. An empty list says "No worlds are under contract. The Show finds this hard to believe."
- [ ] **Step 3: Implement the way between.** Sign-in and a page with a token open this screen instead of Contestants on File. New world opens Contestants on File; Sign here there calls `createWorld`, then `enterWorld`. A code or `?world=` calls `lookUpWorld`: a member goes to the list with that row focused, anybody else to Contestants on File with `joining`, whose Sign here calls `joinWorld`, then `enterWorld`. `?world=` waits through sign-in and is then taken off the address. A seed `checkSeed` refuses is said beside the field, and the server is not asked.
- [ ] **Step 4: Bring `accounts.spec.js` up to date.** `createAccount` waits for the `worlds` screen and presses `new-world`. Change no other expectation.
- [ ] **Step 5: Run.** `npm run build && npx playwright test tests/e2e/worlds.spec.js tests/e2e/accounts.spec.js tests/e2e/walkOn.spec.js` — PASS.
- [ ] **Step 6: Commit:** `feat: the entrance lists the worlds you have played in`.

---

### Task 8: Saved on the floor

**Files:**
- Create: `src/shell/worldUi.js`
- Modify: `src/main.js` (`createSim` call, after `createFloorUi`), `src/shell/pauseCard.js`, `src/shell/resultsCard.js`, `src/boot.js` (`again`), `src/shell/ui.css`, `tests/e2e/worlds.spec.js`

**Interfaces:**
- Consumes: `boot.world`, `checkpoint`, `sim.closingSave()`, `saveOf`, `createWorldKeeper`.
- Produces: `createWorldUi({ parent, sim, keeper, code })`; `createPauseCard({ …, world: { code, link, onLeave } })`.

- [ ] **Step 1: Write the failing browser tests.** `main.js` installs `testAtTick` (`src/shell/duoBot.js`) for a saved world too: `cleared`, `places` and `finish` clear a room.

```js
test('clear a room, close the page, come back: it is cleared, with the gold and the gear', async () => { expect(await clearedRooms(page)).toContain(1); expect(await sheetOf(page)).toEqual(before); });
test('quit in a fight and that room is shut again', async () => { expect(await stateOfRoom(page, 2)).toBe('unseen'); expect(await clearedRooms(page)).toContain(1); });
test('a second tab takes the world, and the first says so', async () => { await expect(ui(first, 'world-lost')).toBeVisible(); });
test('with the server gone the game goes on and says so, and files when it is back', async () => { /* page.route aborts /api/worlds/save, then not */ await expect(ui(page, 'filing')).toHaveText('Not filed. Trying again.'); expect(await tick(page)).toBeGreaterThan(before); await expect(ui(page, 'filing')).toHaveText('Filed'); });
test('the pause card has the code', async () => { await page.keyboard.press('Escape'); await expect(ui(page, 'pause')).toContainText(code); });
```

- [ ] **Step 2: Implement.** With `boot.world`, `createSim` takes `save`, `contestants` and `local` from it, and `teach` is off once `saves` is above 0. Each `checkpoint` calls `keeper.save(saveOf(sim))`. "Filed" shows for 1.5 s after a save; "Not filed. Trying again." stays while `failing`. `lost` puts up a card over a stopped game: "This world was opened somewhere else. Nothing more is saved here." with "Back to your worlds".
- [ ] **Step 3: Leaving.** `pagehide` calls `keeper.close(sim.closingSave())`. A `pageshow` with `persisted` reloads, as the visit has ended. "Leave the run" waits for `close`, at most 2 s, then goes to `/`.
- [ ] **Step 4: The last card.** After the last floor "Back to your worlds" is the primary button in place of "Go again", and E presses it.
- [ ] **Step 5: Run.** `npm run build && npx playwright test tests/e2e/worlds.spec.js tests/e2e/show.spec.js tests/e2e/hudCards.spec.js tests/e2e/overlap.spec.js` — PASS. Look at a screenshot of the list, the pause card and "Filed" at 1280×720 and 800×450.
- [ ] **Step 6: Commit:** `feat: a world is filed as you play it`.

---

### Task 9: Docs and the whole suite

**Files:** `docs/ARCHITECTURE.md` (new section "Saved worlds", the tests table), `docs/THEME.md` (Worlds Under Contract and Filed as proposals, one log line), `docs/ONLINE.md`, `README.md`, `docs/superpowers/specs/2026-12-23-systems-and-floor-1-design.md` (its "Saving" paragraph points to the new spec).

- [ ] **Step 1: Write them.** ARCHITECTURE says what a new field of the state must do: be on the list in `checkpoints.test.mjs`, and raise `SAVE_VERSION` with an upgrade if the shape of a record changes.
- [ ] **Step 2: Run everything,** in the background and at the same time, after one build: `npm run test:unit` and `npm run test:e2e`. Expected: no failures, and as many skipped as in the baseline taken before Task 1.
- [ ] **Step 3: Check a restart by hand:** `DB_PATH` in the scratch folder, `npm run server`, make a world, save it, stop the server, start it, go in.
- [ ] **Step 4: Commit,** and tell Jake it is ready to try. Do not push.
