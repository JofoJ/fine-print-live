# Saved Worlds, Part 2: Together — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two members of a saved world go into it together, and whoever plays on after they part still has it saved.

**Architecture:** The relay gets a table for a world. It checks each page's sign-in and membership, opens one visit for both when they are ready, and sends the same record to both pages with `start`. Both pages send every save; the server keeps the first of each number. When they part, the page that plays on swaps the shared key for one of its own.

**Tech Stack:** As in part 1. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-24-saved-worlds-design.md`. **Needs part 1 finished:** `2026-12-24-saved-worlds-1-alone.md`, whose Global Constraints all hold here.

## Global Constraints

- The relay still runs no rule of the game, writes nothing to disk itself and logs nothing. It reaches worlds only through the functions it is given.
- Games by a 5-character code need no account, are not saved, and do not change. `play.test.mjs` and `friend.spec.js` pass unedited.
- Two at a time. Nobody joins or takes over a run that two are playing.
- A page for two uses `installExactMath`, which has to run before any other import.
- Any test that runs two pages uses the small viewport of `friend.spec.js`.

## Review Focus

1. **One player's page crashes or reloads.** Their seat is held for 20 s and then the other plays on, saved. Pinned in Task 4.
2. **The server restarts while two play** (every deploy does this). Both pages lose the relay at once and both carry on alone: one gets the visit, the other is told it is not saved, and neither record is mixed. Pinned in Tasks 1 and 4.
3. **One sits down at the table while somebody plays that world alone.** They are told who is in there, and can wait and try Ready again. Pinned in Task 2.
4. **The same person opens the table twice.** The second page is refused, not seated opposite itself. Pinned in Task 2.
5. **The two pages are different builds.** Refused with "The two pages are different versions. Reload both.", before a visit is opened. Pinned in Task 2.

---

### Task 1: One visit for two

**Files:**
- Modify: `server/worlds.js`, `server/app.js`, `src/shell/api.js`, `tests/unit/serverWorlds.test.mjs`, `tests/unit/serverRoutes.test.mjs`

**Interfaces:**
- Consumes: part 1, Task 4.
- Produces:

```js
export function enterTogether(db, code, accountIds, now)       // Visit, its members in the order of accountIds, no `local`
export function claimVisit(db, accountId, { code, key, next }, now)
  // The visit becomes this account's alone, under the key `next`, which the page makes: 24 base64url letters.
  // Asking again with the same `next` is ok again, so an answer that got lost does no harm.
export function memberOf(db, accountId, code)                  // { number, name, race, look } | null
// POST /api/worlds/claim; api.claimVisit({ code, key, next })
```

- [ ] **Step 1: Write the failing tests:**

```js
test('two enter together and either may save', () => {
  assert.deepEqual(visit.members.map(({ name }) => name), ['Ben', 'Mags']); // the order asked for
  assert.equal(saveVisit(db, jake, one, now).ok, true);
  assert.equal(saveVisit(db, ben, one, now).error, 'old');   // the first of a number is kept
});
test('the first to claim has it, and the other is out', () => {
  assert.equal(claimVisit(db, jake, { ...visit, next: A }, now).ok, true);
  assert.equal(claimVisit(db, ben, { ...visit, next: B }, now).error, 'replaced');
  assert.equal(claimVisit(db, jake, { ...visit, next: A }, now).ok, true); // its answer was lost
  assert.equal(saveVisit(db, jake, { code, key: A, save: two }, now).ok, true);
  assert.equal(saveVisit(db, ben, { ...visit, save: two }, now).error, 'replaced');
});
test('one who plays on alone does not touch the sheet of the one who left', () => {
  assert.deepEqual(sheetOf(ben), sheetOfBenAtTheLastSaveTogether);
});
test('nobody takes over from two, not even one of them', () => {
  assert.equal(enterWorld(db, jake, { code }, now).error, 'in_use');
});
test('two may not enter while a third is in there, and may once that visit lapses', () => {
  assert.equal(enterTogether(db, code, [jake, ben], now).error, 'in_use');
  assert.equal(enterTogether(db, code, [jake, ben], now + 90_001).ok, true);
});
test('one of the two who was in there alone in another tab does not block the table', () => {
  assert.equal(enterTogether(db, code, [jake, ben], now).ok, true);
});
test('a stranger cannot claim, nor can one with the wrong key', () => {
  assert.equal(claimVisit(db, eve, { ...visit, next: A }, now).error, 'no_world');
  assert.equal(claimVisit(db, jake, { code, key: 'x', next: A }, now).error, 'replaced');
  assert.equal(claimVisit(db, jake, { ...visit, next: 'short' }, now).error, 'invalid');
});
```

- [ ] **Step 2: Run.** `node --test tests/unit/serverWorlds.test.mjs tests/unit/serverRoutes.test.mjs` — the new ones FAIL.
- [ ] **Step 3: Implement.** `enterWorld` and `enterTogether` share one function that takes a list of accounts. A live visit gives way only when every account in it is in that list and it is a visit for one. `endVisit` with a shared key ends the visit for that account alone: the other's saves go on.
- [ ] **Step 4: Run** the same — PASS.
- [ ] **Step 5: Commit:** `feat: two can share a visit, and one can take it on alone`.

---

### Task 2: A world's table at the relay

**Files:**
- Modify: `server/rooms.js`, `server/play.js`, `server/index.js`, `server/app.js`, `tests/e2e/helpers.js` (`startGameServer`)
- Create: `tests/unit/worldTable.test.mjs`

**Interfaces:**
- Consumes: Task 1; `accountForToken`.
- Produces:

```js
createRooms({ now, limits, worlds = null })
  // worlds: { seat(token, code) -> { accountId, me: { name, race, look } }, enter(code, accountIds) -> Visit }; both throw Refused
attachPlay(server, { …, worlds })      rooms.hasTable(code) -> bool
export function worldsForPlay({ db, now })   // server/worlds.js: that object, over accountForToken, memberOf and enterTogether
createApp({ …, hasTable = () => false })     // lookUpWorld's answer gains `table: bool`
// browser -> relay   { t: 'table', code, token, build }        the first opens it, the second sits down
// relay -> browser   { t: 'start', seed, seat, players, world: { code, key, world, members } }
```

- [ ] **Step 1: Write the failing tests,** with the `start` helper of `play.test.mjs` moved to `tests/unit/playHelpers.mjs` and imported by both:

```js
test('two members meet at the table and start from one save', async () => {
  assert.deepEqual(a.world, b.world);
  assert.deepEqual([a.seat, b.seat], [0, 1]);
  assert.deepEqual(a.world.members.map(({ name }) => name), ['Ana', 'Ben']); // by seat
});
test('a bad sign-in and one who is no member are refused alike', async () => { assert.equal(refused.error, 'no_game'); });
test('the same account twice is refused', async () => { assert.equal(refused.error, 'taken'); });
test('another build is refused and no visit is opened', async () => { assert.equal(refused.error, 'build'); assert.equal(entered, 0); });
test('a world in use: both are told by whom, stay seated, and may try again', async () => {
  assert.match(told.message, /^Dov is in there now/);
  assert.equal(lobby.players.every(({ ready }) => !ready), true);
});
test('a dropped page takes its seat back by the world’s code', async () => { assert.equal((await back.until('resumed')).t, 'resumed'); });
test('a relay without worlds refuses a table', async () => { assert.equal(refused.error, 'no_game'); });
```

- [ ] **Step 2: Run.** `node --test tests/unit/worldTable.test.mjs` — FAIL, the relay closes the connection on `table`.
- [ ] **Step 3: Implement.** The table is a game in the same map, under the world's code. `readCode` takes 5 or 6 letters. `join` and `host` never reach one of 6. A world in use is told as `{ t: 'problem', message }`, which does not end the connection as `refused` does. The token is used once and not kept. A wrong code or sign-in counts against `wrongCodes`, so add `table` to the pattern in `play.js`.
- [ ] **Step 4: Run.** `node --test tests/unit/worldTable.test.mjs tests/unit/play.test.mjs tests/unit/serverRoutes.test.mjs` — PASS.
- [ ] **Step 5: Commit:** `feat: the relay seats two members of a saved world`.

---

### Task 3: The way to the table

**Files:**
- Modify: `src/net/firstOfAll.js`, `src/net/table.js`, `src/shell/friendScreens.js`, `src/shell/worldsScreen.js`, `src/shell/screens.js`, `src/boot.js`, `tests/e2e/worlds.spec.js`, `tests/unit/shellApi.test.mjs`

**Interfaces:**
- Consumes: Task 2's messages.
- Produces: the address `?table=CODE`, for two; `createTable(...).atWorld(code, token)` and `on.problem(message)`; `api.token()`; `runWorldTable({ root, api, code, location })`, which settles with `{ seed, contestants, seat, table, world }`; `data-ui="with-friend"`.

- [ ] **Step 1: Write the failing browser test:**

```js
test('two members sit down and start in the same world', async () => {
  // Ana clears a room alone and leaves. Ben has joined by code. Ana presses with-friend; Ben opens ?world=CODE.
  await expect(ui(ben, 'seat')).toHaveText([/^Ana/, /^Ben/]);
  // both Ready
  for (const page of [ana, ben]) expect(await clearedRooms(page)).toContain(1);
});
```

- [ ] **Step 2: Implement.** `forTwo` is also true with `table` in the address. `runWorldTable` uses `tableScreen`, with the world's `?world=` link to copy and its code; a page not signed in goes to `?world=CODE`. A member who opens `?world=CODE`, or joins by it, goes on to `?table=CODE` when `lookUpWorld` says `table`; otherwise to the list. "With a friend" is on every row that is not finished. Leaving the table goes to `/`.
- [ ] **Step 3: Run.** `npm run build && npx playwright test tests/e2e/worlds.spec.js tests/e2e/friend.spec.js` — PASS.
- [ ] **Step 4: Commit:** `feat: go into a saved world with a friend`.

---

### Task 4: Saved for two, and parting

**Files:**
- Modify: `src/shell/worldKeeper.js`, `src/shell/duo.js`, `src/shell/worldUi.js`, `src/main.js`, `src/boot.js`, `tests/unit/worldKeeper.test.mjs`, `tests/unit/checkpoints.test.mjs`, `tests/e2e/worlds.spec.js`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces: `keeper.hold()` keeps nothing more until `keeper.claim()`, which asks for the visit and then files what came since; `createDuo({ …, onApart })`.

- [ ] **Step 1: Write the failing unit tests:**

```js
test('held, it sends nothing; claimed, it goes on with the new key and the newest record', () => {
  assert.deepEqual(sent, [['claim', 'shared'], ['save', 'mine', 4]]);
});
test('a claim that is refused is a lost world', () => { assert.equal(keeper.state, 'lost'); });
test('a claim that gets no answer is sent again after 10 seconds, with the same new key', () => {
  assert.equal(claims[0].next, claims[1].next);
  assert.deepEqual(states.slice(-2), ['filing', 'filed']);
});
test('in a saved world, two lockstep pages emit the same checkpoints with equal records', () => { assert.deepEqual(recordsA, recordsB); });
```

- [ ] **Step 2: Implement.** The new key is 18 bytes of `crypto.getRandomValues` as base64url. `main.js` gives `createSim` the Visit's members with `local` as the seat, and both pages save at every `checkpoint`. `onDesync` calls `keeper.hold()`; the banner adds "Nothing more is saved until one of you carries on." `contestantLeft` calls `keeper.claim()`, however they parted. While two play, `pagehide` leaves the table and sends no save. A claim that is refused shows "Your friend carried on in this world. Nothing more is saved here." with "Back to your worlds" and "Play on unsaved".
- [ ] **Step 3: Write the browser tests:**

```js
test('one leaves, and what the other does next is saved', async () => {
  // Ben closes his page; wait for "Ben has left"; Ana clears another room and leaves
  await expect(ui(ana, 'world')).toContainText('2 rooms cleared');
  // Ben goes in alone
  expect(await clearedRooms(ben)).toEqual([1, 2]);
  expect(await sheetOf(ben)).toEqual(sheetOfBenWhenHeLeft);
});
test('two games that come apart stop saving, and one can carry on and save', async () => {
  // testAtTick on Ana's page alone; wait for the banner on both; 11 s pass
  expect(savesSentAfterTheBanner).toEqual([]);
  await ui(ana, 'carry-on-alone').click();
  await expect.poll(() => stateOf(ana)).toBe('filed');
});
test('the relay goes away under both: one is saved and the other is told', async () => {
  // close the server's play connections and refuse new ones, with /api still up
  expect([await stateOf(ana), await stateOf(ben)].sort()).toEqual(['filed', 'lost']);
});
```

- [ ] **Step 4: Run.** `node --test tests/unit/worldKeeper.test.mjs tests/unit/checkpoints.test.mjs tests/unit/serverWorlds.test.mjs tests/unit/lockstep.test.mjs`, then `npm run build && npx playwright test tests/e2e/worlds.spec.js tests/e2e/friend.spec.js` — PASS.
- [ ] **Step 5: Commit:** `feat: a world stays saved when two part`.

---

### Task 5: Docs, the whole suite, and the live server

**Files:** `docs/ARCHITECTURE.md` ("Playing for two" and "Saved worlds"), `docs/ONLINE.md`, `README.md`.

- [ ] **Step 1: Write them.** ARCHITECTURE and ONLINE now say that a game which comes apart stops. The code does not stop it: it shows a banner and both go on. Correct both, and say what happens to saving. ONLINE's "A run for two is not saved to an account" becomes true of 5-character games only.
- [ ] **Step 2: Run everything,** in the background and at the same time, after one build: `npm run test:unit` and `npm run test:e2e`. Expected: no failures.
- [ ] **Step 3: Commit, merge `origin/demo` and run both suites again** on the result. Other sessions push there too.
- [ ] **Step 4: Ask Jake** whether to push to `demo`. The push deploys, restarts the live server and ends any game for two that is running.
- [ ] **Step 5: Only after his yes: check the live server.** With a throwaway account, make a world and save it, restart the service with `render restart`, and go in again. The world is there with its room cleared. Tell Jake which account was used.
