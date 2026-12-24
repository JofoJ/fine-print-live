# Fine Print: Live — Plan 3: Rooms and prep

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rooms you prepare for: a door you open, a Curtain you look through, a card you read, a fight you are locked into, and a cot you wake on when it goes badly.

**Architecture:** A `RoomSystem` owns each room's state and is the only thing that changes it. Doors, monsters, pay, placed items and death ask it or are told by it. Every prep and safe-room choice is an Intent `command`, checked by one dispatcher. An item used from the belt is a cast like a skill's, so it shares the attack code. Panels are page elements in `src/shell/` that read state and send commands.

**Tech Stack:** Plain JavaScript ES modules, Three.js, esbuild (one HTML file), `node:test`, Playwright.

**Built by:** superpowers:subagent-driven-development. Jake chose it on 2026-12-23.

**Spec:** Stage 2, "Rooms and prep", of `docs/superpowers/specs/2026-12-23-systems-and-floor-1-design.md` ("the systems spec"), with "Rooms", "Controls" and "The path to co-op" of `docs/superpowers/specs/2026-12-23-fine-print-live-design.md` ("the Live design"). Where they differ, the systems spec wins. `docs/ARCHITECTURE.md` describes the code as it stands.

**Comes after:** stage 1, `docs/superpowers/plans/2026-12-23-contestants-and-content.md`, which comes after the accounts work. Branch `rooms-and-prep`, in its own worktree.

**Built in two parts.** On 2026-12-23 Jake chose to build **Tasks 1, 2, 3 and 6 first**, in that order, from `floor-1` at `b6725c1`, before stage 1 is merged: they need none of it. **Before Task 4**, the branch `contestants-and-content` must be merged into `floor-1` and `floor-1` merged into this one. If it is not, **stop and tell Jake**. That merge also makes `inLiveRoom` in `casting.js` return `rooms.countsAsLive(body)`, or true in a sandbox; stage 1's version reads `floor.roomsToClear`, which Task 3 removes.

**Built so far:** Tasks 1, 2, 3 and 6, on 2026-12-23, with a review after each and one of the whole branch.

**Not in this plan:** the office map and look, the office monsters, hazards as attack records, furniture, people and signs, knacks (stage 3); Parcels, Gary, rated rooms, saving, the results card's new lines (stage 4); touch.

## Calls for Jake to check

1. **41 of the 49 items land here, plus the two shop videos.** The other eight need something later: the six pieces of furniture and Video: You Are Here (stage 3: lifting, the corner map) and the Toner Cartridge (stage 4: Gary).
2. **The small floor is the present generator** with six rooms: two safe, four sealed. Stage 3's drawn map replaces it.
3. **The fork's three monsters stand in for office ones.** The skeleton takes the Unpaid Intern's name, weaknesses, XP, gold and drops, the rat the Feral Swivel Chair's, the slime the Reply-All Swarm's. They still look and fight as they do now.
4. **Stasis Plate stuns for 3 seconds, not 8,** and it can catch you. Bottled Puddle Slows for 2 seconds where the main game holds.
5. **An interrupted drink is not used up.** You lose the time.
6. **Smoke Pellet leaves your placed items where they are,** inert again. A revive works once per room until that room resets.
7. **Dying on the same step as the last monster counts as dying.** The room resets and pays nothing.
8. **Panels are page elements, not pixel-font HUD.** They match the contestant screens and can be clicked and tested.

## Global Constraints

- Plain JavaScript ES modules. No TypeScript, no framework, no new runtime dependency. The build stays one HTML file.
- Everything under `src/core`, `src/game` and `src/world` imports nothing from Three.js or the DOM and runs in Node. `tests/unit/purity.test.mjs` stays green.
- No `Math.random`, clock or frame time there. All randomness from `RNG`s seeded from the run seed. `tests/unit/determinism.test.mjs` stays green.
- Rule state is plain data. Every new piece is in its system's `snapshot()` and in `snapshotSim`.
- No rule refers to "the hero" or to one contestant. Rules take the contestants list.
- The renderer, HUD, panels and audio read state and listen to events. They change state only by writing an Intent.
- `combat.hurt` stays the only way to lose Health.
- Items, statuses, screens and systems are fantasy, sci-fi or show names, never office names. A player-visible name is 26 characters at most. No Torchlight Depths name appears in anything a player sees. Read `docs/THEME.md` before naming anything not named here.
- An open panel does not stop the clock. Only Pause does.
- Names in this plan are final. Numbers are starting values: use them exactly, so the tests agree.
- Commit after every task, only your own files, with the attribution trailer your own session specifies. Never `git stash`, `git checkout --` or reset. Do not push.

## What this needs from stage 1

These names are from stage 1's plan, not from its code, which did not exist yet. **After the merge and before Task 4, check each against the merged code. Where they differ, the code wins**, and this file is corrected and committed alone: `docs: plan 3 matches stage 1's names`. If something has no counterpart at all, stop and tell Jake which.

| Needed | Stage 1's name |
|---|---|
| The sheet and its derived numbers | `contestant.sheet`, `contestant.derived` = `derive(sheet)` |
| Changing a sheet | `changeSheet(ctx, contestant, sheet, { fill })` in `contestants.js`, **the only way one changes**. The functions in `sheet.js` are pure: each returns a new sheet, or null |
| Points, gear, learning, XP | `allocateStats(sheet, points)` → `{ sheet, learned }` or null; `equip(sheet, slot, gearId)`; `teachSkill(sheet, skillId)` → `{ sheet, learned }`; `awardXp(ctx, contestant, amount)`, which applies `xpMult` |
| A new contestant's things | `items: { stale_bagel: 2, smelling_salts: 1, stasis_plate: 1 }`, `belt: { restorative: 'stale_bagel', gadget: null }`; `gear` is id → count owned, worn ones included |
| Content | `ITEMS`, `MONSTERS`, `GEAR`, `SHOPS` and `liveRecord(table, id)` from `src/game/content/index.js`. Every item is there with `live: false` |
| Converting effects | `convertEffects(effects)` in `content/convert.js`. It throws on `restore`, `escape` and a damage `amount`; Task 4 teaches it those |
| Rewritten names and texts | `content/live/text.js`. The videos already read "Video: …" |
| Fixed and scaled damage | `{ type, amount }` and `{ type, power, stat }`, worked out by `power.js` |
| Slowed, Hastened, cleansing | `slow(target, seconds)`, `hasten(contestant, seconds)`, `paceOf(target)` in `pace.js`; `combat.cleanse(target)`. Slowed moves only monsters so far; Task 10 extends it |
| Reaching your own side | `hits: 'allies'` with a circle of radius 4, range 0 |
| "Is this in a live room?" | `inLiveRoom(ctx, contestant)` in `casting.js`. It reads `floor.roomsToClear`; Task 3 replaces its body |
| "May this contestant prepare?" | `mayPrepare(game)`, true only in a sandbox. It gates the commands `spendPoints { points }` and `equip { slot, gearId }`; Task 8 replaces it |
| Refusal words | lower case with underscores, as in `'not_live'` |

Tasks 1, 2, 3 and 6 use none of it.

## Numbers used throughout

- Interact reaches a door at 2.2 m, a crate at 1.7 m and a station at 2.0 m.
- A lob is made within 3 m of the open doorway and lands at most 4 m from its centre.
- Crossing the Curtain leaves you at least 0.7 m inside the door, clear of it as it shuts.
- A door collider is 0.18 m half-thick. The Curtain fills the same box.
- Turns become seconds as in the systems spec: 3 seconds a turn, times the chance. A full gauge is 5 seconds of Hastened or 10 of Slowed.

## Review Focus

1. **Trading the last blow.** You and the last monster die on the same step. You wake on the cot, the room is unseen again, nothing is paid and nothing drops. Test in Task 5.
2. **Crossing at speed.** Rolling through the Curtain, or standing against the door as it shuts, never leaves a body inside the door or out in the corridor of a live room. Test in Task 3.
3. **A lob onto something solid.** Aiming at a pillar, a wall, another placed item or outside the room refuses the lob and keeps the item. Test in Task 10.
4. **Clicking twice.** Two fast clicks on Buy with gold for one buy one; on Sell with one left sell one. The second is refused with a reason and no count goes below zero. Test in Task 11.
5. **A panel open as the room goes live.** The prep panel closes itself, an armed lob is dropped, and a command already sent is refused. Tests in Tasks 8 and 12.

## File map

| File | Responsible for |
|---|---|
| `src/game/rooms.js` (new) | Room states and every change of state |
| `src/game/roomPay.js` (new) | What a fight has earned and not yet paid |
| `src/game/roomCard.js` (new) | The card's contents, from state |
| `src/game/commands.js` (new) | Checking and carrying out an Intent `command` |
| `src/game/pack.js` (new) | Counts of items: pack, locker, belt |
| `src/game/items.js` (new) | Using an item: refusals, its cast, what only items do |
| `src/game/placed.js` (new) | Placed items: lobbing, triggers, time, charges |
| `src/game/safeRooms.js`, `src/game/shop.js` (new) | Stations and their commands; prices |
| `src/game/content/live/items.js` | Each item's use, times and shape |
| `src/render/curtainView.js`, `placedView.js`, `stationView.js` (new) | Drawing them |
| `src/render/hud/` (new) | `skillBar.js`, `cards.js`, `roomCard.js`, split from `hud.js` |
| `src/render/clauseLines.js` (new) | Clause's lines for this stage |
| `src/shell/panels.js`, `prepPanel.js`, `stationPanels.js` (new) | The clickable panels |
| `src/game/interactables.js`, `enemies.js`, `loot.js`, `pickups.js`, `sim.js`, `src/world/collision.js` | Changed as each task says |

---

### Task 1: A small floor with safe rooms

**Files:**
- Modify: `src/world/dungeon.js`, `src/world/templates.js`, `src/world/floorLayout.js`, `src/game/enemies.js` (`populateFloor`), `src/game/traps.js`, `src/game/sim.js`, `tests/unit/helpers.mjs`, tests that fix a room count or a seed's layout
- Test: `tests/unit/dungeon.test.mjs`, `tests/unit/templates.test.mjs`, `tests/unit/sim.test.mjs`

**Interfaces — Produces:**
- `DUNGEON_CONFIG.roomCount = 6`. Every room has `kind: 'safe' | 'sealed'`. The start room is safe. One more is: the `combat` room nearest the middle of the path from start to exit, or with none on that path the `combat` room of lowest id. It gets `role: 'safe'` and `dungeon.safeRoomId`. The start room and this one use template `'safe'`.
- A `'safe'` plan has no `spawnSlots`, `trapSlots` or `chestSlots`, and `stations: [{ kind, x, z, facing }]` for `'cot'`, `'bank'`, `'shop'`, `'locker'`, each against a wall, at least 1.5 m apart and 1.5 m from a door. The cot also has `wake: { x, z }`, a free spot 1 m in front of it. Other plans have `stations: []`. Each station is a solid box collider, tag `'station'`.
- `layout.start` is the start room's `wake`.
- `enemies.populateRoom(roomId)` fills one sealed room using a fresh `RNG(deriveSeed(runSeed, 'posts', roomId))`, so a room filled twice gets the same monsters at the same posts. `populateFloor()` calls it for each sealed room.
- `floor.time`: seconds since the floor loaded. Traps read it in place of `game.time`.
- Test helper `floorSim(options = {})` = `createSim({ seed: 'rooms', ...options })`.

- [x] **Step 1:** moved to "What this needs from stage 1", for after the merge.
- [x] **Step 2: Write the failing tests.** For 200 seeds: `validateDungeon` is ok; exactly two rooms have `kind: 'safe'`, the start room among them; the key and exit rooms are sealed; each safe plan has the four stations, no spawn, trap or chest slots, and a `wake` that is free for a radius of 0.42 and reachable on the nav grid from each door. In `sim.test.mjs`: no monster has a safe room's `roomId` or stands in a corridor; emptying a room and calling `populateRoom` twice gives equal lists of `{ kind, x, z }`; a sim run 5 s, then `restartFloor()`, has the same trap state 1 s later as a new sim 1 s after loading, and `body.facing === 0`.
- [x] **Step 3: Run** `node --test tests/unit/dungeon.test.mjs tests/unit/templates.test.mjs tests/unit/sim.test.mjs`. Expected: the new tests FAIL.
- [x] **Step 4: Implement.** `placeContestants` takes a facing and `loadFloor` passes 0. Draw each station as a plain labelled box for now, in the shell's existing `screenLabels`.
- [x] **Step 5: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [x] **Step 6: Commit**: `feat: a floor of six rooms, two of them safe`.

---

### Task 2: Things that stop some and not others

**Files:**
- Modify: `src/world/collision.js`, `src/game/shapes.js`, every caller of `resolveCircle` that moves a monster or a contestant
- Test: `tests/unit/collision.test.mjs` (new), `tests/unit/sight.test.mjs`

**Interfaces — Produces:**
- A collider may carry `stops`: an array from `'effect'`, `'monster'`, `'contestant'`. Without it, it stops everything, as today.
- `resolveCircle(x, z, radius, { maxIterations, as = null })`, `firstHit(from, to, { as = null })`, `isFree(x, z, radius, { as = null })`. A collider with `stops` counts only when `as` is in it. With `as` null it never counts.
- `shapes.js` passes `as: 'effect'` in `stoppedAt` and in `travel`, so arcs, circles, chains, projectiles, dashes and blinks all obey it. Monster movement and knockback pass `as: 'monster'`; a contestant's walking, rolling and knockback pass `as: 'contestant'`.
- The nav grid is built with `as` null, so a Curtain never blocks a path.

- [x] **Step 1: Write the failing tests.** In an open room with a box at z = 2 spanning x −3 to 3, `stops: ['effect', 'monster']`:
  - `firstHit` across it is `null` with no `as`, and a number with `as: 'effect'`.
  - A contestant walking at it ends beyond it; rolling, the same. A monster told to chase through it stays on its side for 5 s.
  - From z = 0, each skill shape in `SKILLS` aimed at a dummy at z = 3 does no damage, and the same from z = 3 at a dummy at z = 0.
  - A `dash` and a `blink` toward it end short of z = 2.
  - A box without `stops` still stops all of these.
- [x] **Step 2: Run** `node --test tests/unit/collision.test.mjs tests/unit/sight.test.mjs`. Expected: FAIL.
- [x] **Step 3: Implement.** `normalizeCollider` keeps `stops` as a frozen copy, or `null`, so it is in the state's hash.
- [x] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [x] **Step 5: Commit**: `feat: a collider can stop effects and monsters and let a contestant by`.

---

### Task 3: Room states, doors and the Curtain

**Files:**
- Create: `src/game/rooms.js`, `tests/unit/rooms.test.mjs`
- Modify: `src/game/interactables.js`, `src/game/enemies.js`, `src/game/combat.js`, `src/game/attacks.js` (`foesOf`), `src/game/sim.js`, `src/game/game.js`, `src/game/stateHash.js`, `src/game/ai.js` (press interact at doors), `tests/unit/helpers.mjs`

**Interfaces:**
- Consumes: Task 1's `kind`, `populateRoom`; Task 2's `stops`.
- Produces, in `src/game/rooms.js`:

```js
export class RoomSystem {
  constructor({ game, combat, collision, events });
  load({ dungeon, interactables, enemies });   // once a floor is filled; with no dungeon there are no rooms
  rooms;               // [{ id, kind, state, seen, noEscape, entryDoorId }]; Task 9 adds `revived`
                       //   state: 'safe' | 'unseen' | 'hold' | 'live' | 'cleared'
  byId(roomId);        // or null
  roomAt(body);        // the room a point is in, or null in a corridor
  isLive(body);        // in a room whose state is 'live'
  countsAsLive(body);  // isLive, or on a floor with no dungeon (the practice room). After the merge with stage 1, `inLiveRoom` returns this, or true in a sandbox
  onHoldNear(body);    // { room, door } of the nearest open doorway of a room on hold within 3 m, or null
  reset(roomId);       // added by Task 5. live → unseen: doors shut, monsters replaced
  backOut(roomId);     // added by Task 9. live → hold
  update(contestants);
  snapshot();
}
```

- `ctx.rooms` is the one `RoomSystem`, and `sim.rooms` too. `game.state().rooms` is `[{ id, kind, state, seen }]`. `noEscape` is true for the exit room, which stands in for the boss's.
- Interactables: `door.barred` beside `door.locked`; `barRoom(roomId)` shuts and bars every door of a room; `openRoom(roomId)` unbars and opens them; `shutRoom(roomId)` shuts them, not barred.
- Monsters: `held: boolean`; `enemies.release(roomId)`; `enemies.removeRoom(roomId)`.
- Events: `roomOnHold { roomId, doorId }`, `roomLive { roomId, id }`, `roomCleared { roomId }`, `doorBarred { doorId, roomId }`.
- Helpers: `openDoorOf(sim, roomId)` stands the contestant in the corridor at a door of that room and presses Interact; `enterRoom(sim, roomId)` does that and walks in; `clearRoom(sim, roomId)` enters and kills every monster with `combat.hurt`.

**Rules:**
- **A door opens only with Interact.** The proximity rule goes. One press does one thing: the nearest door, crate or station in reach. The exit room's door still needs the key. Interact at a barred door opens nothing and emits `doorBarred`.
- **Unseen → hold:** a door of the room opens. `seen` becomes true. The open doorway gets a Curtain collider, `stops: ['effect', 'monster']`, tag `'curtain'`. A safe room only becomes `seen`. The start room begins seen, its doors open.
- **On hold,** monsters have `held: true`: `enemies.update` skips them, `foesOf` leaves them out, and `combat.hurt` and `applyStatus` do nothing to them. The Curtain already stops attacks; this covers anything that gets round it.
- **Hold → live:** a living contestant's centre is in the room. In that step the Curtain goes, every door shuts and is barred, `entryDoorId` is set, the contestant is moved to at least 0.7 m in from the door and resolved against walls, and every monster is released and noticed at once. One contestant is enough: the code says so in a comment, with the co-op question the Live design raises.
- **Live → cleared:** the room has no living monster and none pending, after everything in the step that can kill. Doors open for good, `roomCleared` is emitted, and each living contestant gets 25% of max MP, rounded up. This replaces `floor.roomsToClear`.
- `onProvoked` waking at any distance goes; release replaces it. Detection by distance stays for the practice room only.
- The stairs work only when their room is cleared.

- [x] **Step 1: Write the failing tests:**
  - On load: safe rooms `'safe'`, the rest `'unseen'`; only the start room is `seen`.
  - Standing 0.5 m from a shut door for 2 s leaves it shut. `openDoorOf` gives `'hold'`. A press within reach of a door and a station uses only the nearer.
  - On hold for 10 s, no monster moves, attacks or changes state. Every skill shape cast from the doorway into the room leaves every monster at full Health with no status, and `combat.hurt(monster, …)` changes nothing.
  - Walking in gives `'live'` within that step, one `roomLive`, all doors barred, all monsters `aggro`. `setLoadout` is still accepted here (Task 8 refuses it).
  - Rolling in, and standing against the outside of the door while a second contestant walks in: after the step no body overlaps a door collider; the one inside is in the room and the one outside is in the corridor. Repeat for a door on each of the four sides.
  - A slime's halves keep the room live until both die. Clearing opens every door of the room and pays 25% MP once.
  - `isLive` is false in a cleared room and in the practice room; `countsAsLive` is true in the practice room.
  - Standing on the stairs of an uncleared exit room for 2 s does not end the floor.
- [x] **Step 2: Run** `node --test tests/unit/rooms.test.mjs`. Expected: FAIL, no `rooms.js`.
- [x] **Step 3: Implement.** Run `rooms.update` after `body.update` for crossing and after traps for clearing, as two methods if that reads better. Replace door-by-proximity in the bot with a press of Interact so the existing bot tests stay green.
- [x] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS; tests that relied on doors opening by themselves now press Interact.
- [x] **Step 5: Commit**: `feat: rooms are unseen, on hold, live and cleared`.

---

### Task 4: A room pays when it is cleared

**Files:**
- Create: `src/game/roomPay.js`, `tests/unit/roomPay.test.mjs`
- Create: `src/game/content/live/items.js`
- Modify: `src/game/content/index.js`, `src/game/content/convert.js`, `tests/unit/convert.test.mjs`, `tests/unit/content.test.mjs`, `src/game/loot.js`, `src/game/pickups.js`, `src/game/enemies.js`, `src/game/interactables.js` (crates), `src/game/rooms.js`, `src/game/sim.js`, `src/game/stateHash.js`

**Interfaces:**
- Consumes: `MONSTERS`, `ITEMS`, `awardXp`, `changeSheet`; Task 3's events.
- Produces:
  - An entry in `live/items.js` for each item in the tables of Tasks 8, 9 and 10 and for `video_localized_weather` and `video_phase_step`, holding only `use: 'restorative' | 'gadget' | 'placed' | 'video'`. `index.js` joins it as it joins skills, and an item with an entry is `live`, so it can drop. Tasks 8 to 10 add times and shapes.
  - `convertEffects` also takes `damage` with an `amount` → `{ kind: 'damage', type, amount }`, `restore` → `{ kind: 'restore', hp, mp, sp }` with 0 for what is missing, and `escape` → `{ kind: 'escape' }`. `steal`, `row` and `crit` still throw.
  - `STAND_INS = { skeleton: 'intern', rat: 'chair', slime: 'reply_all' }` in `enemies.js`. A spawned monster gets `recordId`, `name`, `weak` and `resist` from `MONSTERS[STAND_INS[kind]]`, and `summoned: true` when it was split off or sent in. Health and attacks stay the fork's.
  - `room.pay = { xp, gold: [{ x, z, amount }], items: [{ x, z, itemId }], key: { x, z } | null }`.
  - `earn(room, monster, rng)` adds a kill to it; `payOut(ctx, room, contestants)` empties it.
  - `pickups.spawnItem(x, z, itemId)`; picking one up emits `itemPicked { id, itemId }`. Coins picked up go to that contestant's `sheet.gold`; `game.gold` goes, and the HUD and bot read the sheet. The fork's potions no longer drop.
  - Event `roomPaid { roomId, xp, gold, items }`.

**Rules:**
- A kill in a live room adds its XP, a gold roll in the record's range times the killer's `derived.goldMult`, rounded, and its item drops by chance. A summoned monster adds nothing. An item that is not live is left out.
- At `roomCleared`: every contestant gets the XP through `awardXp`, coins and items fall where each monster died, and the key falls where its guardian did. Nothing on the floor expires any more.
- A crate opens with Interact, only in a cleared room. On this floor it holds 9–14 gold, two items drawn evenly from the live belt items and one from the live placed items, from `loot.rng`. An early press emits `chestRefused { chestId }`.

**Carried from the first four tasks:**
- Before this task: merge, recheck every `as` that movers pass to `resolveCircle`, `firstHit` and `isFree` in the merged code, and look for uses of `onProvoked`, `roomsToClear` and doors that open by themselves. All three are gone.

**What the office changed (merged 2026-12-23, before stage 1 was in).** The code wins over the text above:
- `LIVE_MONSTERS` in `content/live/monsters.js` holds the fourteen office monsters with their own `name`, `xp`, `gold`, `weak` and `resist`. `STAND_INS` is now only for the generated floor's `skeleton`, `rat` and `slime`. Item drops are not joined there: read `MONSTERS[kind].drops`.
- A monster split off or sent in already has `unpaid: true`, on the target and on the `kill` event. Use it, and add no `summoned`.
- `loot.js` pays a kill's gold and potion at once. This task moves that to the clear.
- A crate on the drawn floor is already `sealed` until its room is cleared, and an early press emits `chestSealed { chestId, roomId }`. Use that event for every crate, and add no `chestRefused`.
- An office crate names its own `loot: { gold, items }`. It pays exactly that; the random contents are for the generated floor. Only `healing_potion` comes out of it today, so its other items start dropping here.
- The tests run on both floors, `map: 'generated'` and `map: 'office'`.

- [ ] **Step 1: Write the failing tests:**
  - Kill all but one monster: XP, gold and pickups are unchanged. Kill the last: a guest's XP equals the sum of the records' `xp` for monsters not summoned (a human's is that × 1.1, rounded), coins fallen add up to `room.pay`'s gold, each within its record's range, and `room.pay` is empty.
  - `payOut` twice pays once. A big slime pays 14 XP once and its halves pay 0.
  - The key appears only at the clear, where the guardian died.
  - Interact at a crate in a live room does nothing; after the clear it opens and drops three items, all live, and 9–14 gold.
  - A coin and an item left for 120 s are still there.
- [ ] **Step 2: Run** `node --test tests/unit/roomPay.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Picking up an item adds one to `items` through `changeSheet`, with no limit until Task 8.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: a room holds what it pays until it is cleared`.

---

### Task 5: Dying, waking and starting over

**Files:**
- Modify: `src/game/sim.js`, `src/game/rooms.js`, `src/game/game.js`, `src/game/contestants.js`, `src/input/input.js`
- Test: `tests/unit/death.test.mjs` (new), `tests/unit/input.test.mjs`

**Interfaces — Produces:**
- `game.deaths`. `game.deathCard = { goldLost, roomId, timeLeft, total }`.
- `sim.wake()`, run when the card's 4 s are up, in place of `restartFloor()`. Event `contestantsWoke { roomId }`.
- `restartFloor()` stays for the results card and starts the run again: the contestant's sheet as it was when the sim was made.

**Changed on 2026-12-23 (Jake):** "deaths send them back to the starting room safe floor (while losing gold or parcels that they are holding when they die)". It was the last safe room entered, so nothing records that any more. The design's Death paragraph on `floor-1` has the new rule.

**Rules for waking:** every contestant stands at `layout.start`, the `wake` spot of the floor's starting safe room (`dungeon.startRoomId`; the Lobby on Floor 1), with full bars, no statuses, no cast, no cooldowns; carried gold is 0; `banked`, items, level, XP, points and the key are as they were. Each live room is `reset`: unseen, `seen: false`, doors shut, monsters replaced by `populateRoom`, `pay` emptied, `revived` emptied. Cleared rooms, rooms on hold, open crates and pickups lying about are left alone. Fields are cleared.

**The audience lives through a death** (`src/game/audience.js`, on `floor-1` from `998aec5`):
- `wake()` keeps `contestant.audience`: `subscribers`, `peak`, `kinds` and `diedIn` are as they were. Only `restartFloor()`, a whole new run, replaces it with `createAudience()`.
- `wake()` does end the fight it was following: `roomId` null, `pending` 0, `combos` empty, `idle` 0. Otherwise the reset room counts as the same fight when you go back in.
- `contestantDied` keeps firing, while the room is still live. The audience drops what the room was holding and pays the death once per room from it. The reset comes later, in `wake()`.

**Carried from the first four tasks:**
- Test that a reset room is dark again on the screen. The renderer reads `seen` each frame, so it should need no work there.
- With two contestants, one dying inside a live room while the other is outside leaves it live and barred, with nobody able to get in. The reset must cover that.

- [ ] **Step 1: Write the failing tests:**
  - Clear one room, enter the second, use one bagel's worth of `sheet.items`, set gold 30 and banked 50, die, wait 4 s: position is the wake spot, bars are full, gold 0, banked 50, the item still gone, `game.deaths === 1`. Room one is cleared; room two is unseen with the same monsters at the same posts, all held and at full Health.
  - Enter the second safe room, then die elsewhere: you wake in the starting safe room, and `contestantsWoke` has its `roomId`.
  - Die in a live room with 40 subscribers and some `pending`: after waking, `subscribers` is 40 plus what the death paid, `pending` is 0, `roomId` is null and `kinds` is unchanged. Die in that room again: `subscribers` does not change.
  - Die in a corridor to Burning: you wake, and no room's state changes.
  - The last monster and the contestant die in the same step, in both orders of `hurt`: the room is unseen after waking, no `roomCleared`, no `roomPaid`, no pickups, XP unchanged.
  - Holding the key, dying keeps it.
  - After the results card, a restart gives the same `hashSim` as a new sim with the same seed, both stepped 60 ticks, comparing the floor, rooms and contestants.
  - `input.test.mjs`: W held down through the death card moves the contestant when they wake, with no new press; an attack pressed during the card does nothing afterwards.
- [ ] **Step 2: Run** `node --test tests/unit/death.test.mjs tests/unit/input.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** The input keeps `keys` up to date in every game state and drops only `pending` while not playing.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: a death wakes you on the cot and resets the room`.

---

### Task 6: Seeing rooms, or not

**Files:**
- Create: `src/render/curtainView.js`, `src/render/stationView.js`
- Modify: `src/render/dungeonRenderer.js`, `src/render/cutaway.js`, `src/world/floorLayout.js` (`tallWalls`), `src/render/lighting.js`, `src/render/interactableView.js`, `src/render/enemyView.js`, `src/render/trapView.js`, `src/main.js`
- Test: `tests/unit/cutaway.test.mjs`, `tests/e2e/rooms.spec.js` (new)

**Interfaces:**
- Consumes: `game.state().rooms`, Task 3's events, Task 1's `stations`.
- Produces: `buildDungeonWorld` returns `setRoomSeen(roomId, seen)` and `dispose()`; each `tallWalls` entry has `roomId` (null when shared); telemetry `world.hiddenRooms: number[]`, `world.drawnEnemies` (monsters drawn this frame) and `renderer.geometries` (from `renderer.info.memory`); `class CurtainView { constructor(scene); sync(doors, rooms, time); dispose(); }`; `class StationView` the same shape.

**What it does:**
- Each room's floor, props and lights, and walls that touch only that room, are built into that room's own group. Corridors and shared walls stay in one. An unseen room's group is not drawn, nor are its monsters, crates, traps, pickups, stations, lights or raised walls. From the corridor it is darkness behind a shut door.
- Opening the door shows it all in the same frame. A reset hides it again.
- The Curtain is an upright sheet filling the doorway: see-through (opacity about 0.35), pale gold, its shimmer moving with time. It goes when the room does live.
- Cot, bank window, shop counter and locker get simple shapes that read as what they are at the game's camera distance.
- `clearFloorView()` disposes the geometries and materials the floor made.

- [x] **Step 1: Write the failing tests.** Unit: a wall whose neighbours are all one room's tiles carries that `roomId`, one touching a corridor carries `null`, and the cut-away raises no wall of an unseen room. Browser: on load `hiddenRooms` is every room but the start; after opening a door it no longer lists that room, and `world.drawnEnemies` goes from 0 to that room's count; ten restarts leave `renderer.geometries` within 5 of its value after the first.
- [x] **Step 2: Run** `node --test tests/unit/cutaway.test.mjs && npm run build && npx playwright test tests/e2e/rooms.spec.js`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [x] **Step 5: Look at it.** Screenshot a shut door, a room on hold through the Curtain from a door on each side, a live room and each station. Nothing of an unseen room shows; monsters are plain through the Curtain.
- [x] **Step 6: Commit**: `feat: unseen rooms are dark and the Curtain hangs in the door`.

---

### Task 7: The room card and Clause

**Files:**
- Create: `src/game/roomCard.js`, `src/render/hud/skillBar.js`, `src/render/hud/cards.js`, `src/render/hud/roomCard.js`, `src/render/clauseLines.js`, `tests/unit/roomCard.test.mjs`
- Modify: `src/render/hud.js`, `src/render/pixelFont.js` (any glyph a line needs), `tests/e2e/rooms.spec.js`

**Interfaces — Produces:**
- `roomCard(ctx, room)` → `{ roomId, foes: [{ recordId, name, count, weak, resist }], hazards: [{ name, type, count }], placed: [{ itemId, name, count }], noEscape }`. Foes and hazards are in order of name. Hazard names: `Floor Spikes`, `Swinging Blade`, both `blunt`, as the traps now deal.
- `game.state().roomCard`: the card of `onHoldNear(local body)`, else null.
- `clauseLine(event, count)` returns a line from `CLAUSE_LINES[event]`, taking turns by `count`.

**First split `hud.js`,** with no change to what it draws: the skill bar and the death and results cards move to their files, and `hud.js` keeps layout, bars, toasts and the class. Commit that alone: `refactor: split the HUD`.

**Then add:** the room card at the right edge while on hold, one row per foe: count, name, weak and resist as words with the damage type's color. A one-line strip for Clause at the bottom that wraps on a narrow window and shows for 4 s. The death card reads `YOU HAVE BEEN DOWNED`, `GOLD LOST n`, `THE ROOM HAS RESET` when one has, and Clause's line. Gold carried and banked.

| Event | Clause |
|---|---|
| `roomLive` | "By passing the Curtain you accept all risks, including the ones Clause is saving for later." · "The doors are locked. This is for the room's protection." |
| `roomCleared` | "The room is clear. Clause is mildly disappointed on behalf of the room." |
| `contestantDied` | "This concludes today's attempt. Please collect your belongings and your dignity." |
| `escaped` | "Retreat noted. Courage was never on the itemized list." |
| `reviveUsed` | "Resuscitation successful. Clause is as surprised as you are." |
| `rested` | "You may sleep here. Clause will watch, as a service." |
| `deposited` | "Funds received. The Show holds them in trust and in contempt." |

**Carried from the first four tasks:**
- The hint `E  OPEN` and the toasts `LOCKED. SOMEONE HERE HAS THE KEY.` and `BARRED UNTIL THIS ROOM IS CLEAR.` exist with provisional words. This task writes the final ones.
- Measure the first door opening on a real GPU. On software GL it stalls up to about a second while shaders compile. If it shows, compile them at load.
- The first four tests of `rooms.spec.js` take 12 to 14 s of a 30 s limit with the unit tests beside them. Put new browser tests in a file of their own.

- [ ] **Step 1: Split `hud.js`; run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS unchanged. Commit.
- [ ] **Step 2: Write the failing tests.** Unit: a room with a skeleton, two rats and a slime gives foes `Feral Swivel Chair ×2` (weak blunt, resists emotional), `Reply-All Swarm ×1` (weak blunt, resists sharp), `Unpaid Intern ×1` (weak emotional); a room with a blade lists it; every line in `CLAUSE_LINES` uses only characters in `PIXEL_FONT`. Browser: `visibleText` has no card on load, has `UNPAID INTERN` and `WEAK EMOTIONAL` at an open door, and loses them when the room goes live, when a `roomLive` line shows.
- [ ] **Step 3: Run** them. Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 6: Look at it** at 1280×720 and 900×600; nothing overlaps the skill bar.
- [ ] **Step 7: Commit**: `feat: the room card, and Clause has a line for it`.

---

### Task 8: Commands, the pack, the belt and restoratives

**Files:**
- Create: `src/game/commands.js`, `src/game/pack.js`, `src/game/items.js`, `tests/unit/pack.test.mjs`, `tests/unit/restoratives.test.mjs`
- Modify: `src/game/content/live/items.js`, `src/game/content/live/text.js`, `src/game/casting.js`, `src/game/contestantBody.js`, `src/game/attacks.js`, `src/game/pickups.js`, `src/game/ai.js`, `src/game/sim.js`, `src/input/input.js`, `src/render/hud/skillBar.js`

**Interfaces:**
- Consumes: `changeSheet`, `equip`, `setLoadout` from `sheet.js`; `ITEMS`, `liveRecord`; `hasten`, `combat.cleanse`; `ctx.rooms`.
- Produces:

```js
// src/game/commands.js
export function runCommand(ctx, contestant);   // carries out intent.command; emits commandDone { id, type } or commandRejected { id, type, reason }
export const COMMANDS;                         // type → (ctx, contestant, command) → null, or a reason

// src/game/pack.js — pure, like sheet.js: each returns a new sheet, or null when it cannot
export const MAX_CARRIED = 3;
export function addItem(sheet, itemId);        // { sheet, to: 'pack' | 'locker' }; the locker when the pack holds 3
export function spendItem(sheet, itemId);
export function stowItem(sheet, itemId);       // pack → locker
export function takeItem(sheet, itemId);       // locker → pack

// src/game/items.js
export function itemById(id);                  // a live item: { id, name, text, use, needs, price, windup, active, recovery, shape, hits, effects, place } or null
export function useItem(ctx, contestant, slot); // slot 'restorative' | 'gadget'
```

- Commands here: `setLoadout { slots }`, `equip { slot, gearId }` and `spendPoints { points }`, moved from `casting.js`, and `setBelt { restorative, gadget }`, new. `mayPrepare` goes. `spendPoints` stays sandbox-only until Task 11. The other three refuse with `'live'` when `rooms.isLive(body)`, and `'casting'` during a cast. `setBelt` refuses `'wrong_slot'` for an item whose `use` does not match, and accepts an item you have none of.
- An item's use is a cast: `contestant.cast` has `itemId` set and `skillId` null, and `recordOf(cast)` is the one lookup. New record field `fragile: true`: any damage taken cancels the cast.
- New effect kind `restore { hp, mp, sp }`. Health goes through `combat.heal`.
- Events: `itemUsed { id, itemId, slot }` when it takes effect, `itemFailed { id, itemId, slot, reason }`, `itemStowed { id, itemId }` when a pickup goes to the locker.
- `createSim({ kit: 'all' })`, and `?kit=all` in the address: 3 of every live belt and placed item. A sandbox has it and refills what is used.

**Rules:**
- Q uses the belt's restorative, 5 its gadget. Refusals, in this order: `'empty'` (no item set, or none left), `'needs'` (a stat too low, gear counted), `'busy'`, `'full'` (nothing it does would change anything). A refused item is not used up.
- A restorative is rooted, `windup 0.6, active 0, recovery 0.1`, `fragile`. It is used up when it takes effect, so an interrupted one is kept.
- All-allies items use `hits: 'allies'` on a circle of radius 4, range 0.
- A `restore` on a Stuffed target is halved, rounded. Any item with a `restore` then makes its target Stuffed for 6 s. What an item restores is multiplied by the user's `derived.itemMult`.
- Four copied texts speak of turns. In `live/text.js` they become: `stim_injector` "One poke, and everything you were waiting on arrives much sooner."; `hourglass` "Your whole side waits less. The owner has not noticed yet."; `canned_quagmire` "A swamp in a tin. One enemy wades, and takes its time about it."; `gravity_marble` "Drags every enemy down and slows them there. Heavier than it has any right to be." The two videos are named `Video: Localized Weather` and `Video: Phase Step`.
- The fork's potion goes: `POTION`, `body.drink`, `body.potions` and its pickups. `body.castPose` drives the drinking pose. The bot counts its belt's restorative where it counted potions.

**The 17 restoratives.** Effects come from the copied records; this is what each must do:

| Item | Does |
|---|---|
| `stale_bagel` / `healing_potion` | 30 / 70 Health |
| `energy_drink` / `focus_tonic` | 15 / 35 MP |
| `vigor_tonic` / `gumption_elixir` | 15 / 35 Stamina |
| `recovery_gel` | 40 Health, 20 MP, 20 Stamina |
| `panacea` | cleanse, 20 Health |
| `fan_mail` / `canned_applause` | 25 MP / 25 Stamina, and Hastened 1.5 s |
| `stim_injector` | Hastened 3 s |
| `healing_mist` / `halftime_oranges` | allies: 35 Health / 15 MP and 15 Stamina |
| `decon_mist` / `hourglass` | allies: cleanse / Hastened 1.5 s |
| `smelling_salts` / `phoenix_feather` | revive at 30% / 70% (Task 9) |

- [ ] **Step 1: Write the failing tests:**
  - `addItem` four times gives 3 in the pack and 1 in the locker; `takeItem` with 3 in the pack is null; `spendItem` at 0 is null; a count that reaches 0 is deleted from the object; a frozen sheet passed in is unchanged.
  - One test per row of the table, on a body set to 1 in every bar with every skill on cooldown: the exact change, and one fewer in the pack.
  - A second bagel while Stuffed gives 15 and resets Stuffed to 6 s; 6 s later one gives 30.
  - Hurt 0.3 s into a bagel: no Health gained, the pack unchanged, no `itemUsed`.
  - Each refusal gives its reason and leaves the pack alone. Q at full Health with a bagel is `'full'`.
  - `setBelt` and `setLoadout` work in a corridor, a safe room and the practice room. In a live room each is refused with `'live'` and changes nothing, also when sent on the very step the room goes live.
  - A healing mist reaches a second contestant 3.9 m away and not one 4.6 m away.
- [ ] **Step 2: Run** `node --test tests/unit/pack.test.mjs tests/unit/restoratives.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** `runCommand` runs after `rooms` has seen the crossing, so a command on that step is judged live. Belt slots join the skill bar: icon or first letters, the count and the key. Add belt icons in the style of `src/render/skillIcons.js`, one per kind of effect rather than per item.
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: a pack, a belt and seventeen restoratives`.

---

### Task 9: Gadgets, revives and the way out

**Files:**
- Modify: `src/game/items.js`, `src/game/content/live/items.js`, `src/game/rooms.js`, `src/game/contestantBody.js`, `src/game/combat.js`
- Test: `tests/unit/gadgets.test.mjs`, `tests/unit/revive.test.mjs` (new)

**Interfaces:**
- Consumes: Task 8's `useItem`, `itemById`; Task 3's `backOut`.
- Produces: `body.onLethal`, a function the sim sets, asked by `combat.hurt` before a blow that would kill; it returns a share of max Health to stand up with, or null. Events `reviveUsed { id, itemId }` (stage 1's `revived` is for `combat.revive`), `escaped { id, roomId }`.

**The 16 gadgets.** `windup 0.2, active 0, recovery 0.2` unless given. Not rooted. Damage and seconds are what `convertEffects` and `power.js` give; delayed circles are `lobbed`.

| Item | Shape | Does |
|---|---|---|
| `motivational_mug` | self | Shielded 9 s |
| `force_field` | allies within 4 m | Shielded 6 s |
| `throwing_knife` | projectile, speed 16, range 8, radius 0.2, burst 0 | sharp 1.5 Brawn, Bleeding 9 s |
| `green_vial` | projectile, speed 11, range 7, radius 0.25, burst 0 | toxic 24, Poisoned 9 s |
| `hate_mail` | projectile, speed 13, range 8, radius 0.25, burst 0 | emotional 1.5 Smarts, Demoralized 9 s |
| `canned_quagmire` | projectile, speed 11, range 7, radius 0.25, burst 0 | Slowed 6 s |
| `stun_dart` (Reflex 7) | projectile, speed 18, range 9, radius 0.15, burst 0 | shock 30, Stunned 1.8 s |
| `dragon_sneeze` | cone, range 5, arcHalf 0.22π | fire 0.9 Smarts, Burning 2.4 s |
| `pocket_storm` (Smarts 7) | circle, radius 3.5, range 5, delay 0.4 | shock 1.1 Smarts, Stunned 0.45 s |
| `frag_grenade` (Brawn 7) | circle, radius 2.5, range 6, delay 0.6 | sharp 32 |
| `shirt_cannon` | cone, range 6, arcHalf 0.12π | blunt 24 |
| `flashbang` | circle, radius 4, range 5, delay 0.3 | Stunned 1.05 s |
| `gravity_marble` | circle, radius 3.5, range 6, delay 0.3 | Slowed 3 s |
| `travel_meteor` (Smarts 8) | circle, radius 1.2, range 7, delay 0.9 | blunt 80 |
| `hole_punch` | arc, range 1.8, arcHalf 0.2π | sharp 1.6 Brawn |
| `smoke_pellet` | self | escape |

**Rules:**
- A gadget is used up when it lands, not when it hits something.
- **Revives.** When a blow would kill and `sheet.belt.restorative` is a revive you hold, and your id is not in the live room's `revived`: one is used up, you stand with that share of max Health, statuses that deal damage end, `body.hurtInvuln` is 1 s, and your id joins `revived`. In a corridor there is no room to limit it. Q with a revive on the belt is refused `'nobody'`: nobody else can be down until stage 4.
- **Smoke Pellet** in a live room calls `backOut(roomId)`. Everyone living in the room is put 1 m outside `entryDoorId`; the room is on hold; its monsters are replaced as `populateRoom` makes them, held; `pay` is emptied; the entry door is open with its Curtain and the others shut; `revived` and placed items stay. Refused `'not_live'` elsewhere and `'no_escape'` where `room.noEscape`.

- [ ] **Step 1: Write the failing tests:**
  - One test per gadget row, thrown by a guest whose stat needs are met at a 0-Grit dummy ahead and in range: its Health falls by the formula's amount (or the fixed one) and it has exactly the listed statuses for the listed seconds. Each circle and cone also hits a second dummy inside its shape and misses one outside.
  - `stun_dart` in the hands of a human (Reflex 6) is refused `'needs'`; wearing `ring_everything` (Reflex 7) lets it through.
  - A thrown gadget that hits nothing is used up.
  - With Smelling Salts on the belt a killing blow leaves `ceil(0.3 × maxHp)` Health and one fewer; a hit 0.5 s later does nothing; a second killing blow in that room kills. After waking and coming back, it works again. In the pack but not on the belt, it does not.
  - Smoke Pellet after hurting two monsters and killing one: on hold, every monster back at full Health at its post, no pay, the contestant in the corridor. Walking back in goes live again. Refused in the exit room and in a corridor, and the pellet is kept.
- [ ] **Step 2: Run** `node --test tests/unit/gadgets.test.mjs tests/unit/revive.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Look at it** in the practice room with `?fixture=test-room`: throw each gadget; every one that lands after a delay is drawn on the floor first.
- [ ] **Step 6: Commit**: `feat: sixteen gadgets, a revive that saves you once and a way out`.

---

### Task 10: Placed items

**Files:**
- Create: `src/game/placed.js`, `src/render/placedView.js`, `tests/unit/placed.test.mjs`
- Modify: `src/game/commands.js`, `src/game/targeting.js`, `src/game/contestantBody.js` (Slowed), `src/game/enemies.js`, `src/game/rooms.js`, `src/game/sim.js`, `src/game/stateHash.js`, `src/game/content/live/items.js`, `src/main.js`

**Interfaces:**
- Consumes: Task 3's `onHoldNear`; Task 8's `COMMANDS`, `spendItem`; `fields.spawnZone`.
- Produces:

```js
export const LOB_REACH = 4;
export function lobProblem(ctx, contestant, { itemId, x, z });
//   null, or 'none' | 'not_placed' | 'no_door' | 'too_far' | 'outside' | 'blocked'
export class PlacedSystem {
  constructor({ combat, collision, fields, events });
  items;   // [{ id, itemId, roomId, ownerId, x, z, charges, timeLeft, inside, pulse }]
  place({ itemId, roomId, ownerId, x, z });
  inRoom(roomId);
  update(dt, ctx, contestants);   // only items in live rooms do anything
  clearRoom(roomId);  clear();  snapshot();
}
```

- Command `lob { itemId, x, z }`. Events `itemPlaced`, `placedTriggered { itemId, targetId }`, `placedEnded`.
- `pickTarget(from, contestants, decoys = [])`: whoever taunted the monster comes first, as stage 1 has it; then a decoy within its radius of `from`, the nearest first; then the nearest contestant. A decoy is `{ x, z, radius, alive: true }`. Attacks that reach it do nothing.

**Rules for a lob:** the contestant is within 3 m of a doorway of a room on hold; the point is in that room, at most 4 m from the doorway's centre, free for a radius of 0.4 and 0.8 m or more from any other placed item. It is used up as it lands, at once.

**The eight.** Someone "steps on" an item when their edge comes within 0.4 m of its centre. They must leave and come back to do it again. A contestant can now be Slowed: walking speed is multiplied by `paceOf(body)`, a dodge is not, and waking clears it.

| Item | In a live room |
|---|---|
| `explosive_rune` | A monster within 1 m sets it off: 0.4 s drawn on the floor, then fire 40 to everyone within 2 m |
| `stasis_plate` | The first to step on it, contestant or monster, is Stunned 3 s. Then it is gone |
| `bottled_puddle` | Each who steps on it is Soaked 9 s and Slowed 2 s. 3 charges |
| `decoy_hologram` | For 20 s, monsters within 6 m go for it |
| `warding_chalk` | For 30 s, a line 3 m long, parallel to the doorway, that monsters cannot cross: a box collider with `stops: ['monster']`, its nav cells blocked meanwhile. Effects and contestants cross |
| `summoning_circle` | The first monster to step on it: every other monster within 8 m slides to within 1 m of it at 16 m/s, stopping at walls, its attack lost. Then it is gone |
| `fruit_basket` | A contestant below full Health who steps on it gets `restore` 25. 3 charges. Stuffed counts |
| `war_banner` | For 60 s, contestants within 3 m have Shielded, topped up to 6 s twice a second |

Times start when the room goes live and stop if it goes back on hold. A clear or a reset removes everything in the room, and unloading the floor removes everything; a removed chalk line frees its collider and cells.

**Carried from the first four tasks:**
- Draw calls reached 237 with every door open, against the 240 noted in `src/main.js`. Placed items will pass it: merge more, or decide on a new number.

- [ ] **Step 1: Write the failing tests:**
  - One test per row, with the values above; for the rune also a contestant within 2 m is hurt and one at 2.5 m is not; for the puddle a fourth step does nothing and a Slowed contestant walks 60% as far in 1 s; for the banner Shielded lasts 6 s after stepping out.
  - On hold for 60 s, a rune beside a monster does nothing and a decoy's `timeLeft` is 20.
  - Each `lobProblem` reason, on a pillar, on another placed item, across a wall, 4.1 m in, and from 3.1 m away; each keeps the item. A lob in a live or cleared room is `'no_door'`.
  - After a death the room's placed items are gone and are not refunded. After a Smoke Pellet they are there with the same `timeLeft` and `charges`.
  - A monster chasing across a chalk line goes round it when there is a way, and waits when there is not.
  - Two sims given the same lobs hash the same after 20 s live.
- [ ] **Step 2: Run** `node --test tests/unit/placed.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement,** with a plain shape per item in `placedView.js`: on hold it is faint, live it is solid.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: eight things to throw through the Curtain`.

---

### Task 11: The safe room

**Files:**
- Create: `src/game/safeRooms.js`, `src/game/shop.js`, `tests/unit/safeRooms.test.mjs`, `tests/unit/shop.test.mjs`
- Modify: `src/game/commands.js`, `src/game/interactables.js`, `src/game/races.js`, `tests/unit/races.test.mjs`

**Interfaces:**
- Consumes: Task 1's `stations`; Task 8's pack functions; `allocateStats`, `teachSkill`, `changeSheet`, `derived.priceMult`, `SHOPS`, `GEAR`.
- Produces:
  - Interact at a station emits `stationUsed { id, roomId, station }`. At the cot it also fills all three bars and emits `rested { id }`.
  - `stationNear(ctx, contestant, kind)` → boolean: within 2 m of one.
  - `buyPrice(base, charm, priceMult = 1)` = `max(1, ceil(base × clamp(1 − 0.01 × (charm − 5), 0.7, 1.1) × priceMult))`, rounded to 6 places before the `ceil`. `sellPrice(base)` = `floor(base × 0.4)`.
  - `shopStock()` → `['stale_bagel', 'energy_drink', 'vigor_tonic', 'smelling_salts', 'video_localized_weather', 'video_phase_step']`, from Floor 1's `SHOPS` record.

| Command | At | Refused with |
|---|---|---|
| `spendPoints { points: { brawn: 2 } }` | cot | `'away'`, `'points'` (more than `unspent`, negative or not whole) |
| `deposit { amount }`, `withdraw { amount }` | bank | `'away'`, `'amount'` |
| `buy { itemId }` | shop | `'away'`, `'not_sold'`, `'gold'`, `'known'` (a video whose skill you have, or hold) |
| `sell { kind: 'item' or 'gear', id }` | shop | `'away'`, `'none'`, `'worn'`, `'no_price'` |
| `stow { itemId }`, `take { itemId }` | locker | `'away'`, `'none'`, `'pack_full'` |
| `watch { itemId }` | anywhere in a safe room | `'away'`, `'none'`, `'not_video'`, `'known'` |

Carried gold pays, banked gold does not. A bought item goes through `addItem`, so a fourth bagel goes to the locker. Watching a video uses it up and teaches the skill its `teaches` names. A sandbox may `spendPoints` anywhere, as stage 1's practice room does. Gear can be sold only when you own more of it than you wear. `equip` (Task 8) works at the cot like anywhere else that is not live.

Rooms now pay XP and the shop has prices, so Human and Ratfolk come off the `pending` list in `races.js` and their cards lose the "not yet in effect" line. Bog Goblin keeps it until stage 3's monsters poison.

**Carried from the first four tasks:**
- A station is chosen by distance alone, so one can be pressed through a wall from the corridor (175 of 400 floors), and can take a press meant for a door (up to 16% of spots 1.75 to 2 m from one). Stations must need the same room, and a shut door in reach must win. Change the Task 3 test that fixes the nearer one.
- Cots stand on the north and west walls only, where the camera sees them. Jake decided this on 2026-12-23, and it is built.

- [ ] **Step 1: Write the failing tests:**
  - Prices: `buyPrice(10, 5) === 10`, `buyPrice(120, 8) === 117`, `buyPrice(14, 1) === 15`, `buyPrice(100, 60) === 70`; `sellPrice(10) === 4`, `sellPrice(32) === 12`.
  - Each command does its job beside its station and is refused `'away'` 3 m from it and in a corridor. Each other reason, once.
  - With 10 gold, two `buy stale_bagel` on successive steps: one bagel, 0 gold, one `commandRejected` with `'gold'`. With one Panacea, two sells: one sold, the second `'none'`, no key left in `sheet.items`.
  - Depositing 30 then dying keeps 30 banked.
  - A Ratfolk (Charm 7, `priceMult` 0.85) pays 100 for a 120 video. Only Bog Goblin is still `pending`.
  - The cot fills bars from 1 and leaves cooldowns alone. 3 points in Grit raise max Health by 18 at once.
  - Buying and watching Video: Phase Step makes `phase_step` equippable; buying a second is `'known'`.
- [ ] **Step 2: Run** `node --test tests/unit/safeRooms.test.mjs tests/unit/shop.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: a cot, a bank, a shop and a locker`.

---

### Task 12: Panels, and Pause

**Files:**
- Create: `src/shell/panels.js`, `src/shell/prepPanel.js`, `src/shell/stationPanels.js`, `tests/e2e/panels.spec.js`
- Modify: `src/index.html` (`<div id="panels"></div>`), `src/styles.css`, `src/main.js`, `src/input/input.js`, `tests/unit/input.test.mjs`

**Interfaces:**
- Consumes: every command; `game.state()`; `roomCard`; `lobProblem`.
- Produces:
  - `createPanels({ root, game, send, floorPoint })` → `{ open(name), close(), current, armedLob, clickFloor(point), sync(), dispose() }`. Names: `'prep'`, `'cot'`, `'bank'`, `'shop'`, `'locker'`.
  - `input.queueCommand(command)`: one is written to the Intent per tick, in order.
  - `input.onFloorClick(fn)`: asked before a click becomes an attack; `true` means it was used.
  - The shell's `paused` flag. While set, `game.update` is not called. It is not rule state; a comment says co-op has to decide what it means.

**Behavior:**
- Tab opens and closes the prep panel, and is refused with a toast, `NOT WHILE THE ROOM IS LIVE`, in a live room. `stationUsed` for the local contestant opens that station's panel. A panel closes when its room goes live, on death, and when you walk more than 2.5 m from its station.
- Esc drops an armed lob, else closes the panel, else pauses. Esc again resumes. `PAUSED` shows on the HUD.
- The clock runs while a panel is open and the movement keys still work. A click on a panel never attacks.
- Lobbing: press a placed item to arm it. The reachable part of the room lights up on the floor and the pointer shows where it will land, or that it cannot. The next click on the floor sends `lob`. It stays armed while you have more.
- A refused command shows its reason in plain words in the panel's `[data-ui=message]`.
- `#panels` uses the look of `#screens`, sits at the left so the doorway and the card stay in view, and scrolls inside itself on a short window.

| Panel | Elements |
|---|---|
| `[data-panel=prep]`, heading `PREP` | `button[data-slot=0…3]`; `button[data-skill=<id>]` per known skill with name, level and cost, `aria-pressed` when slotted; `button[data-belt=restorative]`, `button[data-belt=gadget]`; `button[data-item=<id>]` per item held with count, name and text; `button[data-gear=<slot>]` |
| `[data-panel=cot]`, heading `THE COT` | per stat `button[data-plus=<stat>]`, `button[data-minus=<stat>]` and its value; `[data-ui=unspent]`; `button[data-ui=confirm-points]`, which says points are permanent; `button[data-gear=<slot>]` |
| `[data-panel=bank]`, heading `THE BANK` | `[data-ui=carried]`, `[data-ui=banked]`; `button[data-ui=deposit-all]`, `button[data-ui=withdraw-all]` |
| `[data-panel=shop]`, heading `THE SHOP` | `button[data-buy=<id>]` with price; `button[data-sell=<id>]` with price |
| `[data-panel=locker]`, heading `THE LOCKER` | `button[data-stow=<id>]`, `button[data-take=<id>]` with counts; `button[data-watch=<id>]` for a video held |

To fill a slot, press the slot and then the skill or item; pressing a skill with no slot picked fills the first empty one. A skill already in another slot changes places. Points are chosen with + and −, then confirmed once.

- [ ] **Step 1: Write the failing tests.** Unit: three queued commands reach the Intent on three ticks, in order; Tab and Esc call `preventDefault`; a click used by `onFloorClick` does not set `attackPressed`. Browser, with `?guest=1&kit=all&seed=rooms`:
  1. Open a door, Tab, put Walk It Off in slot 1 and Panacea on the belt: `state()` has the loadout `walk_it_off, stapler, null, null` and the belt. Arm a Stasis Plate, click 2 m into the room: it is in the room and one fewer is held.
  2. With the prep panel open and a rune armed, walk in: the panel is gone, nothing is armed, Tab shows the toast.
  3. Interact at the shop, `dblclick` a bagel with gold for one: one bought, a message shown. Sell it.
  4. Deposit all at the bank. Spend 3 points at the cot, after the test action `testAwardXp { amount: 30 }`, which this task adds. Stow and take at the locker. Each checked in `state()`.
  5. With a panel open the game's `time` goes up. After Esc closes it and Esc pauses, `time` stops for a second; Esc starts it again.
  6. Clicking every part of a panel leaves `attack` null.
- [ ] **Step 2: Run** `node --test tests/unit/input.test.mjs && npm run build && npx playwright test tests/e2e/panels.spec.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Each panel redraws only when the data it shows changes, so a button is never replaced under the pointer.
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Look at it.** Screenshot all five panels at 1280×720 and 900×600.
- [ ] **Step 6: Commit**: `feat: panels to prepare in, and Pause`.

---

### Task 13: The bot walks in

**Files:**
- Modify: `src/game/ai.js`, `tests/unit/ai.test.mjs`, `tests/unit/ai-flow.test.mjs`

**Interfaces:** consumes `ctx.rooms`, the Intent and `COMMANDS` only. It never changes state itself.

**What it does, first match wins:** in a live room, fight as now, casting any skill off cooldown and using the belt's gadget when two foes are within its reach; below half Health, use the restorative when no foe is within 2 m; pick up what lies in a cleared room and open its crate; below 60% Health, walk to a seen cot it can reach and rest; pick up the key; otherwise go to the nearest door it can open of a room not yet cleared (the exit's last), press Interact, set the belt from what it holds (first of `healing_potion`, `recovery_gel`, `stale_bagel`; the first gadget), and walk to the room's centre; with the exit room cleared, take the stairs. `PROGRESS_EVENTS` gains `roomOnHold`, `roomLive`, `roomCleared`, `itemUsed`, `contestantsWoke`.

- [ ] **Step 1: Write the failing tests.** For ten seeds with `ai: true`, run 20 simulated minutes: at no time do 45 s pass with no progress event, and at least one room is cleared on each. On at least five the floor is cleared in that time, deaths allowed. It never stands in the doorway of a room on hold for more than 5 s.
- [ ] **Step 2: Run** `node --test tests/unit/ai-flow.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Delete goals that no longer have a use: opening a chest before the key, and roaming to find doors.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the bot opens doors, walks in and rests`.

---

### Task 14: Two contestants, one hash, and the docs

**Files:**
- Create: `tests/unit/twoContestants.test.mjs`
- Modify: `tests/unit/determinism.test.mjs`, `tests/unit/items.test.mjs` (new), `tests/e2e/rooms.spec.js`, `docs/ARCHITECTURE.md`, `docs/THEME.md`, `CLAUDE.md`, the Live design, `README.md`

- [ ] **Step 1: Two contestants.** Add a second with `game.addContestant` and test: a cast by one never hurts the other; a zone and a projectile name the one who made them; one contestant's Shielded does not change what the other takes; one crossing makes the room live and the other stays outside, unhurt; both get a room's XP; each has their own pack and belt; both wake in the starting safe room; no death card while one still stands.
- [ ] **Step 2: Every item is accounted for.** In `items.test.mjs`: the live items are exactly 17 restorative, 16 gadget, 8 placed and 2 videos; each has a name of 26 characters or fewer; no text contains "turn", "turns", "gauge" or "row" as a word; each effect kind in a live record has a rule that handles it. The eight not yet live are listed by id, so stage 3 has to take them off the list.
- [ ] **Step 3: Determinism.** The recorded script gains: open a door, set the belt and loadout, lob a rune, a puddle and a chalk line, go live, drink, throw, be revived, use a Smoke Pellet, go back, clear, open the crate, die in the next room, wake, buy and deposit. Two runs give equal hashes each second. A run differing by one lob does not. `hashSim` changes when a room's state, `pay`, a placed item, the pack or the locker does.
- [ ] **Step 4: The browser run.** In `rooms.spec.js`: from the start room, open a door, read the card, set a skill, walk in, win (monsters set to 1 Health with `testSetEnemyHp`), see the MP and the Clause line, open the crate; go into the next room, die, and wake beside the cot with that room dark again. End with `assertClean`.
- [ ] **Step 5: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 6: Docs.** `ARCHITECTURE.md`: a Rooms section (the states and who changes them, `held`, `stops`, pay, death, commands, items as casts, placed items) and the co-op table's new tests with what they do not guard. `THEME.md`: Curtain, room card, Prep, the belt, the pack and the locker under "The show's words", with a dated line in its log marking the panel headings and hazard names as proposals. The Live design: where this plan's calls differ from its text. `CLAUDE.md`: point rule 3 at `src/game/commands.js`. `README.md`: `?kit=all`, Tab, 5 and Esc.
- [ ] **Step 7: Play it** from the start room to the stairs by hand, once without `kit=all`. Note anything unfair or unclear for stage 5's tuning; fix what is broken.
- [ ] **Step 8: Commit**: `test: rooms with two contestants, and the docs for them`.

---

## Left for later plans

- **Stage 3:** the drawn map in place of the generator, with `kind`, `stations` and `noEscape` written on it; office monsters in place of `STAND_INS`; hazards as attack records that also hurt monsters and are drawn first; furniture, which uses Task 2's `stops: ['monster']`; Video: You Are Here; what each crate really holds; the Homing knack, whose copied text returns you to your *last* safe room, which nothing records (Jake's change was to deaths only, so ask).
- **Stage 4:** unopened Parcels lost on death (Jake, 2026-12-23; `wake()` is the place), the mail slot; Gary, whom revives, all-allies items, the War Banner and the Fruit Basket must reach; the Toner Cartridge; saving, for which rooms and crates are already plain data.
- **Co-op:** what happens to a contestant shut out of a live room, or when everyone inside is down and someone outside stands; whose Pause it is.
