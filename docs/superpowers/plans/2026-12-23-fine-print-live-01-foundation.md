# Fine Print: Live — Plan 1: Foundation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Torchlight Depths fork into the base of Fine Print: Live: its own name, one floor, and game rules that run without a browser, for a list of contestants, deterministically.

**Architecture:** Today the rules are wired together inside `src/main.js`, which needs a browser, and walls get their collision shapes from the renderer. This plan moves floor layout into `src/world`, adds a headless composer `src/game/sim.js` that owns every rule, and leaves `main.js` as the part that draws. The hero's rules lose their 3D model and become one entry in `game.contestants`.

**Tech Stack:** Plain JavaScript ES modules, Three.js, esbuild (one HTML file), `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-fine-print-live-design.md`. This plan covers stage 1 of its "Order of work". Plans 2 (combat), 3 (rooms), 4 (Floor 1) and 5 (bot, soak, tuning) are written as each earlier stage lands, because each builds on the interfaces the one before it leaves.

## Global Constraints

- Plain JavaScript ES modules. No TypeScript, no framework.
- The build stays one offline HTML file with no network requests.
- Everything under `src/core`, `src/game` and `src/world` imports nothing from Three.js or the DOM and runs in Node.
- No `Math.random`, `Date.now`, `performance.now` or frame time inside those three folders. The one exception is `randomSeed()` in `src/core/rng.js`, which only the browser shell calls.
- Fixed 60 Hz step. All randomness from `RNG` instances seeded from the run seed.
- No rule refers to "the hero". Rules take the contestants list.
- No Torchlight Depths name appears in anything a player sees.
- A player-visible name is 26 characters at most. Read `docs/THEME.md` before naming anything.
- Branch `floor-1`. Commit after every task. End commit messages with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Do not push. Jake has not asked for a push.

## Review Focus

1. **A floor reloaded after death keeps old listeners.** After three deaths and restarts, `game.events.listenerCount()` equals what it was after the first load. Test in Task 6.
2. **No living contestant.** With every contestant dead, monsters and traps keep stepping without throwing. Test in Task 4.
3. **A numeric seed.** `createSim({ seed: 12345 })` works and matches `createSim({ seed: '12345' })`. Test in Task 6.
4. **Keys pressed on the death card.** An attack pressed while `gameState !== 'playing'` is dropped, not replayed on the first tick after restart. Test in Task 6.
5. **The first key press.** With the bot off, the first key moves the contestant; it is not swallowed as a hand-over. Test in Task 2.

---

### Task 1: Its own name, and a small browser test set

**Files:**
- Modify: `package.json`, `scripts/build.mjs`, `src/index.html`, `src/game/game.js` (`GAME_VERSION`), `src/render/hud.js` (title text), `tests/e2e/helpers.js`, `tests/e2e/smoke.spec.js`, `playwright.config.js` only if a path needs it
- Delete: `torchlight-depths.html`, `scripts/soak.mjs`, every `tests/e2e/*.spec.js` except `smoke.spec.js`
- Move: `PLAN.md`, `SPEC.md`, `TASKS.md`, `ACCEPTANCE.md`, and every file now in `docs/` except `THEME.md` and `superpowers/`, to `docs/upstream/`
- Create: `README.md` (replacing the old one, which moves to `docs/upstream/README.md`), `CLAUDE.md`, `.claude/launch.json`

**Interfaces:**
- Produces: `npm run build` writes `dist/fine-print-live.html`. `BUILT_FILE` in `tests/e2e/helpers.js` points at it. `npm run test:e2e` runs only `smoke.spec.js`.

- [ ] **Step 1: Add the failing assertions to `tests/e2e/smoke.spec.js`**

In the `file://` test:

```js
expect(await page.title()).toBe('Fine Print: Live');
```

In the HTTP test, replace the expected request list:

```js
expect(diag.requests).toEqual([`${server.origin}/fine-print-live.html`]);
```

- [ ] **Step 2: Run `npx playwright install chromium && npm run build && npx playwright test smoke`.** Expected: both tests FAIL on the new assertions.

- [ ] **Step 3: Rename.**
  - `package.json`: `"name": "fine-print-live"`, `"version": "0.1.0"`, a one-line description of this game, and remove the `test:soak` script.
  - `scripts/build.mjs`: write to `dist/fine-print-live.html`, creating `dist/` if absent.
  - `src/index.html`: `<title>Fine Print: Live</title>`.
  - `GAME_VERSION = '0.1.0'`.
  - Replace every player-visible "TORCHLIGHT DEPTHS" string in `src/` with "FINE PRINT: LIVE". `grep -rni "torchlight" src tests scripts package.json` must print nothing afterwards.
  - `tests/e2e/helpers.js`: `BUILT_FILE = path.join(ROOT, 'dist', 'fine-print-live.html')`; the HTTP helper serves that file as `/fine-print-live.html`.

- [ ] **Step 4: Delete and move the files listed above.** Use `git rm` and `git mv`.

- [ ] **Step 5: Write `README.md`, `CLAUDE.md` and `.claude/launch.json`.**
  - `README.md`: what the game is (two sentences from the spec's Intent), that it is a fork of Torchlight Depths by orlie with a link to `https://github.com/orliesaurus/torchlight-depths`, how to build and test, the controls as they work today, and a pointer to the spec.
  - `CLAUDE.md`: the theme rule from the spec's "Theme" section, the five rules from "The path to co-op", pointers to the spec and `docs/THEME.md`, and the build and test commands.
  - `.claude/launch.json`: one configuration named `live`, `runtimeExecutable` `python3`, `runtimeArgs` `["-m", "http.server", "4173", "--directory", "dist"]`, `port` 4173.

- [ ] **Step 6: Run `npm run build && npm run test:unit && npm run test:e2e`.** Expected: `Built dist/fine-print-live.html`, 64 unit tests pass, 2 browser tests pass.

- [ ] **Step 7: Commit** as `chore: rename the fork to Fine Print: Live and trim the browser tests`.

---

### Task 2: One floor, no descent, no shrine, bot off

**Files:**
- Modify: `src/world/themes.js`, `src/world/dungeon.js`, `src/world/templates.js`, `src/game/enemies.js`, `src/game/interactables.js`, `src/game/heroController.js`, `src/game/ai.js`, `src/game/beats.js`, `src/game/input.js`, `src/render/interactableView.js`, `src/render/materials.js`, `src/render/dungeonRenderer.js`, `src/render/lighting.js`, `src/render/heroRig.js`, `src/render/hud.js`, `src/main.js`
- Delete: `src/game/progression.js`, `tests/unit/progression.test.mjs`, `tests/unit/depthScaling.test.mjs`, `tests/unit/themes.test.mjs`
- Test: `tests/unit/floor.test.mjs` (new), `tests/e2e/smoke.spec.js`; update `ai.test.mjs`, `ai-flow.test.mjs`, `bosses.test.mjs`, `dungeon.test.mjs`, `templates.test.mjs` for whatever they assert about removed rules

**Interfaces:**
- Produces:
  - `FLOOR_THEME` exported from `src/world/themes.js`: the old `oldHalls` values under `id: 'orientation'`, `name: 'Orientation'`. `THEMES`, `THEME_ORDER` and `themeForDepth` are gone.
  - `generateDungeon({ seed })`. The `depth` parameter is gone; `dungeon.depth` is always `1` and `dungeon.theme` is `FLOOR_THEME`.
  - `EnemySystem.populateFloor()` places monsters in rooms only, with no depth scaling and no boss. `bossKindForDepth` and `depthScaling` are gone. `BOSS_CONFIGS` and the boss update code stay; plan 4 reuses them.
  - No shrine: no slot in room plans, no interactable, no view, no `shrineReached` or `shrineInteract` event, no `preferredUpgrade` on the Intent.
  - The sword tier is gone (`swordTier`, `setSwordTier`, the growing sword). The torch tier stays.
  - Standing on the stairs for 0.5 s sets `game.gameState = 'results'` and emits `floorCleared` once. Nothing loads a second floor.
  - Death: the death card counts down 4 s, then the same floor is rebuilt from the same seed with gold and kills reset. `startNewRun` no longer picks a new seed.
  - The bot runs only with `?ai=1`. Without it `game.mode` is `'player'` from the first tick, no key press is consumed as a hand-over, and control never returns to the bot. The bot's shrine, upgrade and descend behaviour is deleted; on reaching the stairs its goal is `'done'`.

- [ ] **Step 1: Write `tests/unit/floor.test.mjs`.**

```js
test('there is one floor and one theme', () => {
  const d = generateDungeon({ seed: 'floor-a' });
  assert.equal(d.depth, 1);
  assert.equal(d.theme.id, 'orientation');
  assert.deepEqual(generateDungeon({ seed: 'floor-a' }).rooms, d.rooms);
});

test('monsters stand in rooms, never corridors, and there is no boss', () => {
  // build an EnemySystem for seed 'floor-a' the way enemies tests already do
  enemies.populateFloor();
  for (const e of enemies.enemies.values()) {
    assert.notEqual(roomAtWorld(dungeon, e.x, e.z), null, `${e.kind} at ${e.x},${e.z}`);
  }
  assert.equal(enemies.getBossInfo(), null);
  assert.equal([...enemies.enemies.values()].filter((e) => e.keyGuardian).length, 1);
});

test('no room plan has a shrine', () => {
  const d = generateDungeon({ seed: 'floor-a' });
  for (const room of d.rooms) assert.equal('shrineSlot' in planRoom(room, d), false);
});
```

- [ ] **Step 2: Add to `tests/e2e/smoke.spec.js`** (Review Focus 5):

```js
test('the first key press moves the contestant', async ({ page }) => {
  await openFile(page);
  const before = await page.evaluate(() => window.__game.state().hero.x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const after = await page.evaluate(() => window.__game.state());
  expect(after.mode).toBe('player');
  expect(Math.abs(after.hero.x - before)).toBeGreaterThan(0.3);
});
```

- [ ] **Step 3: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: the new tests FAIL.

- [ ] **Step 4: Make the removals listed under Interfaces.** Delete tests of rules that no longer exist; fix tests of rules that survive. The HUD stops showing DEPTH.

- [ ] **Step 5: Run `grep -rnE "shrine|Shrine|themeForDepth|depthScaling|bossKindForDepth|descendFloor|preferredUpgrade|swordTier|ProgressionSystem" src`.** Expected: no output.

- [ ] **Step 6: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 7: Commit** as `feat: one floor, no descent or shrine, bot behind ?ai=1`.

---

### Task 3: Floor layout leaves the renderer

**Files:**
- Create: `src/world/floorLayout.js`, `src/world/propColliders.js`, `tests/unit/floorLayout.test.mjs`
- Modify: `src/render/dungeonRenderer.js`, `src/render/props.js`, `src/render/testRoom.js`, `src/main.js`

**Interfaces:**
- Produces:
  - `layoutFloor(dungeon) → { plans: Map<roomId, plan>, colliders: Collider[], tallWalls: { x, z }[], bounds, start: { x, z } }`. It calls `planRoom` for each room, applies the "at least one blade and one spikes trap" rule that now sits at the end of `buildDungeonWorld`, and builds one collider per wall tile, brazier and solid prop.
  - `layoutFixtureRoom() → { colliders, bounds, start: { x: 0, z: 0 } }`, the collision of `createTestRoom`.
  - `src/world/propColliders.js`: one function per solid prop kind returning its collider. The arithmetic moves here from `props.js` unchanged; `props.js` imports these and holds no collider arithmetic of its own.
  - `buildDungeonWorld({ dungeon, layout, materials })` and `createTestRoom({ layout, materials })` read the layout and return no `colliders`, `plans`, `bounds` or `start`.

- [ ] **Step 1: Record today's numbers before changing anything.** In a throwaway Playwright script, open `dist/fine-print-live.html?seed=layout-a`, read `window.__game.telemetry()`'s world collider count, and do the same with `?fixture=test-room`. Write both numbers down for Step 2. Do not commit the script.

- [ ] **Step 2: Write `tests/unit/floorLayout.test.mjs`.**

```js
test('layout is the same for the same seed', () => {
  const a = layoutFloor(generateDungeon({ seed: 'layout-a' }));
  const b = layoutFloor(generateDungeon({ seed: 'layout-a' }));
  assert.deepEqual(a.colliders, b.colliders);
  assert.equal(a.colliders.length, RECORDED_FLOOR_COUNT); // from Step 1
});

test('every wall tile has a box collider', () => {
  const walls = layout.colliders.filter((c) => c.tag === 'wall-tall' || c.tag === 'wall-low');
  assert.equal(walls.length, dungeon.walls.length);
});

test('the start is free and the floor has both trap kinds', () => {
  const world = new CollisionWorld();
  world.setBounds(layout.bounds);
  world.addMany(layout.colliders);
  assert.equal(world.isFree(layout.start.x, layout.start.z, 0.26), true);
  const kinds = [...layout.plans.values()].flatMap((p) => p.trapSlots.map((s) => s.type));
  assert.ok(kinds.includes('blade') && kinds.includes('spikes'));
});

test('the fixture room matches what the renderer built', () => {
  const fixture = layoutFixtureRoom();
  assert.equal(fixture.colliders.length, RECORDED_FIXTURE_COUNT); // from Step 1
  // the first pillar listed in TEST_ROOM blocks its own centre
});
```

- [ ] **Step 3: Run `npm run test:unit`.** Expected: FAIL, `floorLayout.js` not found.

- [ ] **Step 4: Write the two new modules and change the renderer, `props.js`, `testRoom.js` and `main.js` to use them.**

- [ ] **Step 5: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 6: Commit** as `refactor: compute floor layout and collision in src/world`.

---

### Task 4: Contestants, not a hero

**Files:**
- Move: `src/game/heroController.js` → `src/game/contestantBody.js`
- Create: `src/game/contestants.js`, `src/game/targeting.js`, `tests/unit/contestants.test.mjs`
- Modify: `src/game/game.js`, `src/game/enemies.js`, `src/game/traps.js`, `src/game/interactables.js`, `src/game/pickups.js`, `src/game/ai.js`, `src/game/beats.js`, `src/game/input.js`, `src/render/hud.js`, `src/render/vfx.js`, `src/audio/audio.js`, `src/main.js`, every unit test that builds a hero, `tests/e2e/smoke.spec.js`

**Interfaces:**
- Produces:
  - `class ContestantBody` with constructor `{ id, collision, combat, events, x, z, facing, hp, maxHp, stats }`. It holds no rig. After each `update` it sets `body.pose` to the plain object it used to pass to `rig.update` (`speed`, `action`, `facing` and the rest).
  - Events `heroHit` and `heroDied` become `contestantHit` and `contestantDied`, with `id` in the payload.
  - `createContestant({ id, body }) → { id, intent, body }` in `src/game/contestants.js`.
  - `Game`: `game.contestants` (array), `game.localId`, `game.addContestant(contestant)`, `game.local()` (the local contestant or null). `game.hero` and `game.intent` are gone. `game.state()` returns `contestants: [{ id, x, z, vx, vz, facing, action, hp, maxHp, potions, dead }]` and `localId` in place of `hero`.
  - `pickTarget(from: { x, z }, contestants) → ContestantBody | null` in `src/game/targeting.js`: the nearest living contestant; a tie goes to the lower `id`.
  - `EnemySystem` and `TrapSystem` take `contestants` where they took `heroController`. `InteractableSystem.update(dt, contestants, flags)` and `PickupSystem.update(dt, time, contestants)` take the list. A potion goes to the contestant that picked it up. Gold stays one shared `game.gold`.
  - `main.js` moves the model after each unpaused tick: `heroRig.group.position.set(body.x, 0, body.z); heroRig.update(FIXED_STEP, time, body.pose)`.
  - The camera, cut-away walls, lighting and HUD in `main.js` follow `game.local().body`, looked up by `game.localId`, never the first entry of the list.

- [ ] **Step 1: Write `tests/unit/contestants.test.mjs`.**

```js
test('a body needs no model', () => {
  const body = new ContestantBody({ id: 'c1', collision: new CollisionWorld(), x: 0, z: 0 });
  for (let i = 0; i < 60; i += 1) body.update(1 / 60, i / 60, { moveX: 1, moveZ: 0 });
  assert.ok(body.x > 1);
  assert.equal(typeof body.pose.action, 'string');
});

test('pickTarget takes the nearest living contestant', () => {
  const a = { id: 'a', x: 5, z: 0, dead: false };
  const b = { id: 'b', x: 1, z: 0, dead: false };
  const list = [{ id: 'a', body: a }, { id: 'b', body: b }];
  assert.equal(pickTarget({ x: 0, z: 0 }, list), b);
  b.dead = true;
  assert.equal(pickTarget({ x: 0, z: 0 }, list), a);
  a.dead = true;
  assert.equal(pickTarget({ x: 0, z: 0 }, list), null);
  assert.equal(pickTarget({ x: 0, z: 0 }, []), null);
});

test('a tie goes to the lower id', () => {
  const list = [
    { id: 'b', body: { id: 'b', x: 2, z: 0, dead: false } },
    { id: 'a', body: { id: 'a', x: -2, z: 0, dead: false } },
  ];
  assert.equal(pickTarget({ x: 0, z: 0 }, list).id, 'a');
});

test('a monster goes for the nearer of two contestants', () => {
  // skeleton at (0,0); c1 at (6,0); c2 at (0,3); step 2 seconds
  assert.ok(skeleton.z > 0.5 && Math.abs(skeleton.x) < 0.5);
});

test('with everyone dead, monsters and traps keep stepping', () => {  // Review Focus 2
  c1.body.dead = true; c2.body.dead = true;
  assert.doesNotThrow(() => { for (let i = 0; i < 120; i += 1) { enemies.update(1 / 60, i / 60); traps.update(1 / 60, i / 60); } });
});
```

- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL, modules not found.

- [ ] **Step 3: Make the changes listed under Interfaces.** Update the smoke test from Task 2 to read `state().contestants[0].x`.

- [ ] **Step 4: Run `grep -rnE "heroController|HeroController|game\.hero\b|game\.intent\b|'heroHit'|'heroDied'" src tests`.** Expected: no output.

- [ ] **Step 5: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 6: Commit** as `refactor: contestants list and a body with no model`.

---

### Task 5: The wider Intent, and input out of the rules

**Files:**
- Modify: `src/core/intent.js`, `src/game/contestantBody.js`, `src/game/ai.js`, `src/main.js`, `tests/unit/core.test.mjs`
- Move: `src/game/input.js` → `src/input/input.js`

**Interfaces:**
- Produces:
  - `createIntent()` returns exactly:

    ```js
    {
      moveX: 0, moveZ: 0,
      aimX: 0, aimZ: 0, hasAim: false,
      attackPressed: false, dodgePressed: false,
      skillPressed: [false, false, false, false],
      restorativePressed: false, gadgetPressed: false,
      interactPressed: false,
      command: null,
    }
    ```

    `potionPressed` is renamed `restorativePressed` everywhere. `command` is one plain object `{ type, ... }` or null, for prep and safe-room choices; nothing reads it yet.
  - `clearEdges(intent)`: sets every `...Pressed` to false, every `skillPressed` entry to false and `command` to null. It leaves move and aim alone. It replaces the hand-written resets in `main.js`.
  - `copyIntent(target, source)` copies `skillPressed` by value and `command` with `structuredClone`.
  - `src/input/input.js` writes to `game.local().intent`. `Digit1`–`Digit4` set `skillPressed[0..3]`; `Digit5` sets `gadgetPressed`. Attack, dodge and the other keys do not change in this plan.

- [ ] **Step 1: Add to `tests/unit/core.test.mjs`.**

```js
test('the Intent has the full shape', () => {
  assert.deepEqual(createIntent(), {
    moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, hasAim: false,
    attackPressed: false, dodgePressed: false,
    skillPressed: [false, false, false, false],
    restorativePressed: false, gadgetPressed: false,
    interactPressed: false, command: null,
  });
});

test('copyIntent does not share arrays or commands', () => {
  const a = createIntent(); const b = createIntent();
  a.skillPressed[2] = true; a.command = { type: 'x', n: 1 };
  copyIntent(b, a);
  a.skillPressed[2] = false; a.command.n = 2;
  assert.equal(b.skillPressed[2], true);
  assert.equal(b.command.n, 1);
});

test('clearEdges drops presses and keeps move and aim', () => {
  const i = createIntent();
  Object.assign(i, { moveX: 1, aimX: 3, hasAim: true, attackPressed: true, gadgetPressed: true, command: { type: 'x' } });
  i.skillPressed[0] = true;
  clearEdges(i);
  assert.deepEqual([i.moveX, i.aimX, i.hasAim], [1, 3, true]);
  assert.deepEqual([i.attackPressed, i.gadgetPressed, i.skillPressed[0], i.command], [false, false, false, null]);
});
```

- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL.

- [ ] **Step 3: Change `intent.js`, rename `potionPressed`, move `input.js`, add the five digit keys.**

- [ ] **Step 4: Run `grep -rn "potionPressed" src tests` and `ls src/game/input.js`.** Expected: no output, and no such file.

- [ ] **Step 5: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 6: Commit** as `feat: wider Intent, input moved out of the rules`.

---

### Task 6: A simulation that runs without a browser

**Files:**
- Create: `src/game/sim.js`, `tests/unit/sim.test.mjs`
- Modify: `src/main.js`, `src/game/loot.js`, `src/render/vfx.js`

**Interfaces:**
- Consumes: `layoutFloor`, `layoutFixtureRoom` (Task 3); `ContestantBody`, `createContestant`, `Game.addContestant` (Task 4); `clearEdges` (Task 5).
- Produces:

  ```js
  createSim({ seed, fixture = false, ai = false }) → {
    game, collision, combat, pickups, loot, ai,
    floor,            // getter: { fixture, dungeon, layout, navGrid, interactables, enemies, traps }
    loadFloor(),      // builds the floor from the seed, places the contestant, emits 'floorChanged'
    restartFloor(),   // disposes the floor, resets gold and slain, loadFloor()
    onBeforeStep(fn), // fn(dt, time) runs first in every step; the shell registers input here
  }
  ```

  - `seed` is required; `createSim` throws `TypeError` without one and never calls `randomSeed`.
  - It creates one contestant with id `'c1'` and makes it local.
  - It registers every fixed-step system in the order `main.js` has today, the event handlers that change state (`kill` → `slain`, chest → nav unblock, `keyDropped` → key pickup, `contestantDied` → death card), the stairs hold that ends in `floorCleared`, the death timer that ends in `restartFloor()`, and the play actions `move`, `releaseMove`, `attack`, `dodge`, `potion`, `interact`.
  - While `gameState !== 'playing'` it calls `clearEdges` on every contestant's Intent each step.
  - Coins from a kill are spawned by `LootSystem`, with the counts `vfx.js` uses today. `vfx.js` no longer calls `pickups.spawnCoins`.
  - `main.js` calls `createSim({ seed: initialSeed(), fixture: fixtureMode, ai: params.get('ai') === '1' })`, builds its views from `sim.floor.layout` on `floorChanged`, and keeps only drawing, camera, HUD, audio, input and the `test...` actions.

- [ ] **Step 1: Write `tests/unit/sim.test.mjs`.**

```js
test('a floor runs in Node', () => {
  const sim = createSim({ seed: 's1' });
  assert.equal(sim.game.contestants.length, 1);
  assert.ok(sim.floor.enemies.enemies.size > 0);
  assert.equal(sim.game.act('advance', { seconds: 5 }).ok, true);
});

test('a seed is required, and may be a number', () => {  // Review Focus 3
  assert.throws(() => createSim({}), TypeError);
  assert.equal(createSim({ seed: 12345 }).game.floorSeed, createSim({ seed: '12345' }).game.floorSeed);
});

test('a kill pays coins and counts', () => {
  // set one monster's hp to 1, stand the contestant beside it facing it, act('attack'), advance 1 s
  assert.equal(sim.game.slain, 1);
  assert.ok(sim.pickups.coinCount > 0);
});

test('the stairs end the floor once', () => {
  let cleared = 0; sim.game.events.on('floorCleared', () => { cleared += 1; });
  // hasKey = true, open all doors, place the contestant on the stairs, advance 2 s
  assert.equal(sim.game.gameState, 'results');
  assert.equal(cleared, 1);
});

test('death restarts the same floor', () => {
  const seed = sim.game.floorSeed;
  body.takeDamage(999, body.x + 1, body.z);
  assert.equal(sim.game.gameState, 'deathCard');
  sim.game.local().intent.attackPressed = true;          // Review Focus 4
  sim.game.act('advance', { seconds: 4.1 });
  assert.equal(sim.game.gameState, 'playing');
  assert.equal(sim.game.floorSeed, seed);
  assert.equal(sim.game.local().body.hp, sim.game.local().body.maxHp);
  assert.notEqual(sim.game.local().body.action, 'attack');
});

test('restarting does not pile up listeners', () => {  // Review Focus 1
  const base = sim.game.events.listenerCount();
  for (let i = 0; i < 3; i += 1) sim.restartFloor();
  assert.equal(sim.game.events.listenerCount(), base);
});

test('the fixture room has no monsters', () => {
  const sim = createSim({ seed: 'f', fixture: true });
  assert.equal(sim.floor.fixture, true);
  assert.equal(sim.floor.enemies.enemies.size, 0);
});
```

- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL, `sim.js` not found.

- [ ] **Step 3: Write `src/game/sim.js`, move the coin drop into `LootSystem`, and cut `main.js` down to the shell.**

- [ ] **Step 4: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 5: Play it.** Start the `live` preview, open `http://localhost:4173/fine-print-live.html`, and check by hand: the contestant moves, attacks land, a monster dies and drops coins, a door opens, dying shows the card and restarts the floor. Check the console for errors.

- [ ] **Step 6: Commit** as `refactor: a headless simulation, with main.js as the shell`.

---

### Task 7: Proof that it is deterministic and pure

**Files:**
- Create: `src/game/stateHash.js`, `tests/unit/determinism.test.mjs`, `tests/unit/purity.test.mjs`, `docs/ARCHITECTURE.md`
- Modify: `src/core/rng.js`, `src/game/game.js`, `src/game/contestantBody.js`, `src/game/combat.js`, `src/game/enemies.js`, `src/game/traps.js`, `src/game/pickups.js`, `src/game/interactables.js`, `src/game/loot.js`, `src/game/ai.js`

**Interfaces:**
- Consumes: `createSim` (Task 6).
- Produces:
  - A `snapshot()` method on `RNG`, `Game`, `ContestantBody`, `CombatSystem`, `EnemySystem`, `TrapSystem`, `PickupSystem`, `InteractableSystem`, `LootSystem` and `AIController`. Each returns plain data (numbers, strings, booleans, null, arrays, plain objects) covering every field that changes during play, the generator's internal state included. `combat.shake` is left out: the renderer decays it.
  - `snapshotSim(sim) → object` and `hashSim(sim) → string` (8 hex characters, FNV-1a over `JSON.stringify(snapshotSim(sim))`) in `src/game/stateHash.js`.
  - `docs/ARCHITECTURE.md`: one page on where rules and drawing live, the order of systems in a step, and the five co-op rules with the test that guards each.

- [ ] **Step 1: Write `tests/unit/determinism.test.mjs`.**

```js
function drive(sim, tick) {
  const i = sim.game.local().intent;
  const a = tick * 0.013;
  i.moveX = Math.cos(a);
  i.moveZ = Math.sin(a * 1.7);
  i.attackPressed = tick % 23 === 0;
  i.dodgePressed = tick % 97 === 0;
  i.interactPressed = tick % 31 === 0;
  i.restorativePressed = tick % 211 === 0;
}

function run(seed, { ai = false } = {}) {
  const sim = createSim({ seed, ai });
  const hashes = [];
  for (let tick = 1; tick <= 3600; tick += 1) {
    if (!ai) drive(sim, tick);
    sim.game.step();
    if (tick % 300 === 0) hashes.push(hashSim(sim));
  }
  return hashes;
}

test('the same seed and inputs give the same state', () => {
  assert.deepEqual(run('det-a'), run('det-a'));
});

test('a different seed gives a different state', () => {
  assert.notDeepEqual(run('det-a'), run('det-b'));
});

test('the bot is deterministic too', () => {
  assert.deepEqual(run('det-a', { ai: true }), run('det-a', { ai: true }));
});

test('a snapshot is plain data', () => {
  const snap = snapshotSim(createSim({ seed: 'det-a' }));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
});
```

- [ ] **Step 2: Write `tests/unit/purity.test.mjs`.** It reads every `.js` file under `src/core`, `src/game` and `src/world` and fails, naming the file and line, on any match of:

```js
/from\s+['"]three['"]|\bdocument\.|\bwindow\.|\bnavigator\.|requestAnimationFrame|\bMath\.random\b|\bDate\.now\b|\bperformance\.now\b/
```

`src/core/rng.js` is allowed `Math.random` and `Date.now` inside `randomSeed` only.

- [ ] **Step 3: Run `npm run test:unit`.** Expected: FAIL, `stateHash.js` not found. If the purity test fails on a real file, that file is part of this task.

- [ ] **Step 4: Add the `snapshot()` methods and `stateHash.js`.** If the same-seed test fails, find the first tick where two runs differ by hashing every tick, then the first system whose snapshot differs. Fix the cause (iteration order, a clock, an unseeded choice). Do not narrow the snapshot to hide it.

- [ ] **Step 5: Write `docs/ARCHITECTURE.md`.**

- [ ] **Step 6: Run `npm run test:unit && npm run build && npm run test:e2e`.** Expected: all pass.

- [ ] **Step 7: Commit** as `test: determinism and purity of the rules`.
