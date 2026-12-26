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

## Changed on 2026-12-25, before building

Part 1 is live and moved on while it was built. Where a task below has a list called **Since the plan**, that list wins over the rest of the task. The reload gap (last line of `2026-12-24-saved-worlds-1-alone-rulings.md`) is fixed here as Task 0. The base is `origin/demo` at `0c9efd0`, where `SAVE_VERSION` is 2.

- Tasks 0 and 4a run beside Tasks 1 and 2, on a branch of their own, and are merged before Task 4.
- Build and browser tests: only the files a task names, one Playwright run at a time, `--workers=2` at most. Other sessions use this Mac.
- `node_modules` here is a link to the main checkout's. Do not install anything.

## Review Focus

1. **One player's page crashes or reloads.** Their seat is held for 20 s and then the other plays on, saved. Pinned in Task 4.
2. **The server restarts while two play** (every deploy does this). Both pages lose the relay at once and both carry on alone: one gets the visit, the other is told it is not saved, and neither record is mixed. Pinned in Tasks 1 and 4.
3. **One sits down at the table while somebody plays that world alone.** They are told who is in there, and can wait and try Ready again. Pinned in Task 2.
4. **The same person opens the table twice.** The second page is refused, not seated opposite itself. Pinned in Task 2.
5. **The two pages are different builds.** Refused with "The two pages are different versions. Reload both.", before a visit is opened. Pinned in Task 2.

---

### Task 0: The reload gap

A page that is closed sends its last save with `endVisit` and `keepalive`. If the player reloads and presses "Go in" before that save has landed, `enterWorld` opens a new visit on the older record, and the late save is refused as `replaced`. Nobody is told.

**Files:**
- Create: `src/shell/lastSave.js`, `tests/unit/lastSave.test.mjs`
- Modify: `server/worlds.js` (`enterWorld`), `server/app.js` (`STATUS_OF`), `src/shell/api.js`, `src/shell/worldFile.js`, `src/shell/worldKeeper.js`, `src/shell/screens.js`, `src/main.js`, and their tests `serverWorlds`, `serverRoutes`, `shellApi`, `worldFile`, `worldKeeper`, `tests/e2e/worlds.spec.js`

**Interfaces, produced:**

```js
// src/shell/lastSave.js: the number of the save a page sent as it closed, until it is known to have landed.
export function createLastSave(storage)   // sessionStorage, or null where it is blocked; never throws
  // { remember(code, saves), forget(code), of(code) -> number | null }
export function enterWorld(db, accountId, { code, mark, after = null }, now)
  // error 'wait' when `after` is a safe integer above the `saves` on file: 'The last of that run has not reached the server yet.'
api.enterWorld(code, { after = null } = {})
createWorldFile(api, { lastSave, wait = (ms) => new Promise(…) })
createWorldKeeper({ …, lastSave = null })
```

**How it goes:**
- `keeper.close(record)` remembers `save.world.saves` of the save it sends, before the request, and forgets it once any answer but `offline` has come. With no save to send it remembers nothing.
- `worldFile.enter(code)` sends the remembered number as `after`. On `wait` it asks again every 500 ms, for 5 seconds. Then it forgets the number and answers `{ ok: false, error: 'wait', message: 'The last of that run never reached the server. Go in again to go on without it.' }`, so the next press goes in on what is on file, and the player has been told. Any answer that goes in forgets the number too.
- `wait` is asked after `no_world`, `newer` (the mark) and `in_use`, and opens no visit. It does not look at whose visit stands: a save that never landed is lost either way, and the player should hear of it.
- The visit key is not stored anywhere, as before.

- [ ] **Step 1: Failing unit tests,** at least:
  - server: `after` above the number on file gives `wait` and leaves the standing visit alone, so its late `endVisit` is taken; then the same call goes in. `after` equal, lower, absent or of a wrong type goes in at once.
  - file: a save that lands on the third try goes in with no message; one that never lands gives the message once, after 5 s of the fake `wait`, and the next `enter` sends no `after`.
  - keeper: `close` remembers before the request is made; `ok`, `old` and `replaced` forget; `offline` does not.
  - storage that throws on every use changes nothing.
- [ ] **Step 2: Implement.** The buttons of the list are off while `onEnter` is out (`pressOn`), which is all the player sees of the wait.
- [ ] **Step 3: Browser test** in `worlds.spec.js`: hold the page's `/api/worlds/end` request back for 1.5 s with `page.route`, after picking up gold; reload; press Go in at once; the gold is there. Playwright routes may not see a `keepalive` request sent in `pagehide`; if so, hold it back in the test server instead (wrap the request handler in the test), not in the game.
- [ ] **Step 4: Run** the unit files named above and that browser test, then `worlds.spec.js` whole.
- [ ] **Step 5: Commit:** `fix: a quick reload waits for the last save, and says so if it never lands`.

---

### Task 1: One visit for two

**Since the plan:**
- `enterWorld` takes `mark`, the page's `contentMark()`, and refuses another with `newer`. `enterTogether(db, code, accountIds, { mark }, now)` does the same. Its Visit has no `local`.
- An account that holds the right key and is not in the visit is answered `other_account`, so that is what `eve` with the right key hears from `claimVisit`. With a wrong key a stranger hears `no_world`.
- `claimVisit` asked again: the visit's key is `next` and its only account is this one. `next` must match `/^[\w-]{24}$/`.
- `leaveWorld` must not close a lapsed visit that the other of the two is in: it takes this account out of it, by the same helper `endVisit` uses, and the visit is closed when nobody is left in it.
- `endVisit` with a save, in a shared visit, writes the save as `saveVisit` does before it takes the account out. Test it: Ben ends with save n + 1, Ana's own n + 1 is then `old`, and Ana's n + 2 is taken and leaves Ben's sheet alone.
- `enterTogether` refuses with `in_use` while a visit for two stands, even for the same two. It gives both the sheet of `sheetToGoIn`, as `enterWorld` does.
- `claimVisit` answers `{ saves }`, the number on file.
- `memberOf` gives `look` through `fullLook`, as the list does.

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

**Since the plan:**
- The message is `{ t: 'table', code, token, build, mark }`. `seat(token, code, mark)` refuses a mark that is not the server's with `newer`, "Reload the page to go in.", and `enter(code, accountIds)` uses the server's own mark.
- `seat` is asked first, so a stranger learns nothing about a table, a build or a visit. A bad sign-in, a wrong code and one who is no member are all `no_game` in the same words: "No world of yours has that code."
- While `enter` is refused, for any reason, both are told by `problem`, neither is ready, and the lobby is sent again.
- `join` with a code of 6 is `no_game`, even while that table is open. `hasTable` is true only for a table with an empty chair that has not started.
- `limits.games` counts tables too. `trace`, `resume`, `leave`, `gone` and `sweep` are as they are for any game.
- The server's logs must hold no token: nothing of a `table` message may reach an error's text. Test that a table message of a wrong shape logs nothing.
- `start` may be up to 64 KB. `frameOf` allows 65,535 bytes.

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

**Since the plan:**
- `runWorldTable` first asks `api.lookUpWorld(code)`. Not signed in, or no member: on to `?world=CODE`. Offline or any other refusal: said on the page, with a way back to the list.
- Never from `?table=` to `?world=` and back in a ring: whoever the relay refuses (`refused`, `lost`) stays on the table's page, is told why, and has "Back to your worlds" and, where trying again can help, "Try again".
- As the floor starts, `boot.js` puts the address back to the bare page, so a reload in the middle of a run leads to the list and not to an empty table. The exact arithmetic is already in.
- The page reads the visit it is given with the same `readVisit` as `worldFile.enter` (export it). Both pages have one build, so both read it or neither does; if not, "Reload the page to go in.".
- `boot.world` is the Visit with `local` as the seat, `boot.two` the table, and `boot.api` the client. `whichGame()` already takes `boot.world` first.
- `api.token()` is for the relay alone. It never goes into an address or a log.
- After `joinWorld` succeeds, whoever joined goes to `?table=CODE` if a table is open there, in place of going in alone.
- `boot.again` stays out of a saved world, as it does alone. The table's fine print must not say that nothing is saved.
- The row's buttons: "Go in", "With a friend", "Copy link", as the design draws them. `worlds.spec.js` has a test that twenty worlds fit every size: it must still pass.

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

### Task 4a: The keeper can hold, and claim

**Files:** `src/shell/worldKeeper.js`, `src/shell/api.js` (`claimVisit`), `tests/unit/worldKeeper.test.mjs`. Nothing else: the server's half is Task 1, and a fake `api` stands in for it here.

**Interfaces, produced:**

```js
createWorldKeeper({ …, shared = false, newKey = makeKey })   // makeKey: 18 bytes of crypto.getRandomValues as base64url
keeper.hold()     // nothing more is sent but the word that keeps the visit, until claim()
keeper.claim()    // asks for the visit under a key of its own, then files the newest record that came since
keeper.shared     // true until a claim is granted
api.claimVisit({ code, key, next })   // POST /worlds/claim, by askInVisit
```

**How it goes:**
- `claim()` twice is one claim. On a keeper that is not shared, over, or lost it does nothing.
- One request at a time: a save that is out is answered first, and then the claim goes. A record that comes meanwhile waits, the newest only.
- Granted: the key is `next`, `shared` is false, and the newest record not yet filed is sent under it. With none waiting the state is `filed`.
- The answer to a claim is `{ saves }`, the number on file. From then on the keeper adds to the number of every record it sends, the closing one too, as much as it takes for the first of them to be above it. The two pages may have been some ticks apart as they parted, so the same number can stand for two records, and `old` must not read as "Filed" for one that is not there. It changes a copy, never the record it was given.
- `api.claimVisit` is there already, from Task 1. Merge `saved-worlds-together` before you begin.
- `replaced` or `no_world` is `lost`. Any other answer is `failing` and is tried again after 10 s with the same `next`, since the server may have granted the first.
- While a claim is not yet granted, the 30 s word is not sent: with the old key it would be told `replaced` by a server that has granted the claim. An answer to a word or a save sent under a key that is no longer ours changes nothing.
- Held: a save that was already out may be answered, and then nothing follows it. `behind` is false for what is held, since the player has been told that nothing is saved.
- `close(record)`: held and not claimed, it ends the visit with no save. While a claim is out, it ends under `next`, and if that is answered `replaced` once more under the old key. Otherwise as now.

- [ ] **Step 1: Failing unit tests:** the first three of Task 4, and one for each line above.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: Run** `node --test tests/unit/worldKeeper.test.mjs tests/unit/shellApi.test.mjs` — PASS.
- [ ] **Step 4: Commit:** `feat: the keeper can hold its saves and take a shared visit on alone`.

---

### Task 4: Saved for two, and parting

**Since the plan:**
- The keeper is done (Task 4a): wire it up. `createWorldKeeper({ shared: Boolean(boot.two) })`.
- `contestantLeft` is emitted in the step that takes the other out, before that step's checkpoint, so `claim()` has been called before a record without them is handed over. Pin that in a test.
- `contestantLeft` becomes one of the `MOMENTS` in `src/game/checkpoints.js`, so whoever plays on files a whole record at once, or as soon as no room is live.
- Until they part, `worldUi` ends the visit with no closing save: the number of a save made off the shared tick could stand for another record on the other page. A save already waiting in the keeper does go with it. After they part it is as alone.
- Leaving by the pause card or the last card: end the visit, then go; the table hears of it by `pagehide`. The clock of a game for two must not stop for the other while this one's page waits for its answer.
- Lost while two played or as they parted: the words are "Your friend carried on in this world." and "Nothing more is saved here.", with "Back to your worlds" and "Play on unsaved". Lost later, once the visit is this page's own, it is the card of part 1.
- "Play on unsaved" closes the card for good. The filing note then says "Not saved" and stays. Leaving goes straight to the list, with no question and no second card. Space and Escape must not press it by accident, as the last word has it now.
- The game for two goes on behind the pause card, as it does without an account.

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

**Since the plan:** also ARCHITECTURE's "Saved worlds" on the reload gap, `docs/DEMO.md` if it says a run for two is never kept, and the last line of part 1's rulings, which is now done. Measure the size of a save of a run by two through all six floors: a save may be 32 KB, and part 1 peaked at 9.5 KB.

**Files:** `docs/ARCHITECTURE.md` ("Playing for two" and "Saved worlds"), `docs/ONLINE.md`, `README.md`.

- [ ] **Step 1: Write them.** ARCHITECTURE and ONLINE now say that a game which comes apart stops. The code does not stop it: it shows a banner and both go on. Correct both, and say what happens to saving. ONLINE's "A run for two is not saved to an account" becomes true of 5-character games only.
- [ ] **Step 2: Run everything,** in the background and at the same time, after one build: `npm run test:unit` and `npm run test:e2e`. Expected: no failures.
- [ ] **Step 3: Commit, merge `origin/demo` and run both suites again** on the result. Other sessions push there too.
- [ ] **Step 4: Ask Jake** whether to push to `demo`. The push deploys, restarts the live server and ends any game for two that is running.
- [ ] **Step 5: Only after his yes: check the live server.** With a throwaway account, make a world and save it, restart the service with `render restart`, and go in again. The world is there with its room cleared. Tell Jake which account was used.
