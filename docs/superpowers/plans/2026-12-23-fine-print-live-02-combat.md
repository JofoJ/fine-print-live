# Fine Print: Live — Plan 2: Combat

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real-time combat for Fine Print: Live: three bars, mouse aim, skills as data, damage types, statuses and combos, playable in a practice room against dummies and on the floor against the fork's monsters.

**Architecture:** One function, `combat.hurt`, becomes the only way anything loses Health. Attacks are data records with a shape and a list of effects; `resolveAttack` turns a record into hits for contestants and monsters alike. A casting system reads the four skill keys from the Intent and walks a skill through wind-up, active and recovery. Shapes that last longer than one step (zones, projectiles) live in a `FieldSystem`. Everything is plain data inside `createSim`, so the determinism and purity tests keep guarding it.

**Tech Stack:** Plain JavaScript ES modules, Three.js, esbuild (one HTML file), `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-fine-print-live-design.md`, sections "The contestant", "Controls", "Combat" and "Starting skills". This plan covers stage 2 of its "Order of work". It builds on plan 1 (`docs/superpowers/plans/2026-12-23-fine-print-live-01-foundation.md`); `docs/ARCHITECTURE.md` describes what plan 1 left.

**Not in this plan:** levels and XP, learning skills, the prep panel, the Curtain and room states, items other than the fork's potion, the six office monsters, floor telegraph drawings for monsters, Pause, touch. The fork's monsters stay until plan 4 and keep their own attack timings.

## Global Constraints

- Plain JavaScript ES modules. No TypeScript, no framework.
- The build stays one offline HTML file with no network requests.
- Everything under `src/core`, `src/game` and `src/world` imports nothing from Three.js or the DOM and runs in Node. `tests/unit/purity.test.mjs` must stay green.
- No `Math.random`, clock or frame time inside those three folders. All randomness from `RNG` instances seeded from the run seed. `tests/unit/determinism.test.mjs` must stay green.
- Rule state is plain data: no functions, no 3D objects, no class instances other than the systems themselves. Every new piece of rule state is covered by its system's `snapshot()`.
- No rule refers to "the hero" or to one contestant. Rules take the contestants list. Anything a contestant can suffer, a monster can too.
- The renderer, HUD and audio read state and listen to events. They never change rule state.
- Every player action reaches the rules through the Intent. No rule reads the keyboard or mouse.
- Skills, statuses and combos are supplied by the show: fantasy and sci-fi names, never office names. A player-visible name is 26 characters at most. Read `docs/THEME.md` before naming anything this plan does not name.
- Names in this plan are final. Numbers in this plan are starting values: use them exactly, so the tests agree; tuning is plan 5.
- Branch `floor-1`. Commit after every task, with the attribution trailer your own session specifies.
- Do not push. Jake has not asked for a push.

## Numbers used throughout

- A starting contestant has every stat at 5 and is level 1: Health 64, MP 32, Stamina 32.
- The fork counted Health in hearts. One heart of monster or trap damage becomes **12**. One point of fork monster Health becomes **10**.
- A damage effect deals `base + scale × stat`, then is multiplied by the dealt factor (Demoralized, Hyped), the type factor (weak 1.5, resist 0.5) and the combo factor, then rounded to the nearest whole number, minimum 1.

## Review Focus

1. **A skill cast with no aim.** With `hasAim` false (a pad, or before the mouse first moves), an aimed skill is cast along the facing at its full range. It is never cast at the world origin. Test in Task 6.
2. **An aim point inside a wall.** A blink stops in front of the wall; a projectile bursts at it; a circle aimed outside the floor is placed without throwing. Tests in Task 7.
3. **A kill by a status tick.** A monster that dies of Burning is counted once in `game.slain`, drops loot once, and its `kill` event names the contestant who set the fire. Test in Task 3.
4. **Dying with effects in play.** After a death and restart, no zone or projectile from the old floor exists, and every contestant has full bars, no statuses and no cooldowns. Test in Task 7.
5. **Two skill keys in one tick, and a held key.** Two skills pressed in the same step cast only the lower slot and pay once; key repeat does not recast. Tests in Task 6.

---

### Task 1: Stats, three bars and the new Health scale

**Files:**
- Create: `src/game/stats.js`, `tests/unit/stats.test.mjs`, `tests/unit/helpers.mjs`
- Modify: `src/game/contestants.js`, `src/game/contestantBody.js`, `src/game/sim.js`, `src/game/enemies.js`, `src/game/traps.js`, `src/game/combat.js` (`spawnDummy` default), `src/game/ai.js`, `src/game/game.js` (`state()`, `snapshot()`), `src/render/hud.js`, `src/render/vfx.js` and `src/audio/audio.js` where they compare Health to a literal, every test that asserts a Health, damage or monster Health number

**Interfaces:**
- Produces, in `src/game/stats.js`:
  - `STAT_NAMES = ['brawn', 'reflex', 'grit', 'smarts', 'charm']`
  - `createStats(overrides = {})` → all five at 5, then overrides
  - `maxHealth(stats, level)` = `30 + 6·grit + 4·level`; `maxMp(stats, level)` = `10 + 4·smarts + 2·level`; `maxStamina(stats, level)` = `10 + 4·grit + 2·level`
  - `dodgeCost(stats)` = `max(4, 10 − 0.5·(reflex − 5))`; `dodgeCooldown(stats)` = `max(0.3, 0.55 − 0.02·(reflex − 5))`
  - `STAMINA = { regenDelay: 0.8, regenPerSecond: 14 }`
- The body's movement tuning, today `body.stats`, is renamed `body.tuning` (constructor option `tuning`). `body.stats` now means the five stats.
- `ContestantBody` gains `stats`, `level`, `mp`, `maxMp`, `stamina`, `maxStamina`, `staminaIdle`, and:
  - `refreshBars({ fill = false } = {})`: recomputes the three maximums from `stats` and `level`; with `fill`, sets all three bars to their maximum; otherwise clamps.
  - `spend(bar, cost)` → boolean, `bar` is `'stamina'` or `'mp'`. Returns false and changes nothing when the bar holds less than `cost`. Spending Stamina sets `staminaIdle` to 0.
  - `get alive()` → `!this.dead`, and `side = 'contestant'`.
- `createContestant({ id, body })` → `{ id, intent, body, stats, known, loadout, cooldowns, cast }` where `stats` is the same object as `body.stats` (the level lives on the body), `known = ['pointy-end', 'walk-it-off']`, `loadout = ['pointy-end', 'walk-it-off', null, null]`, `cooldowns = {}`, `cast = null`. Tasks 6 and 8 give the last four their meaning. `Game.snapshot()` covers all four.
- `Game.state().contestants[i]` gains `mp`, `maxMp`, `stamina`, `maxStamina`, `level`, `stats`.
- `createSim({ seed, fixture, ai, sandbox = fixture })`; `game.sandbox` is the boolean. `sim` gains nothing else here.
- New event `roomCleared { roomId }`, emitted once per floor load for each room that held monsters at load, on the step its last monster dies. `floor.roomsToClear` holds the ids still waiting and is covered by `snapshotSim`.
- `tests/unit/helpers.mjs` exports `practiceSim(options = {})` (a `createSim` with `seed: 'practice'`, `fixture: true`, `sandbox: false`, then options), `stepFor(sim, seconds)`, `local(sim)` (the local contestant) and `press(sim, field, index)` (sets one Intent edge on the local contestant). Move the equivalent local helpers out of `tests/unit/sim.test.mjs` if it has them.

**Rules:**
- Dodge costs `dodgeCost(stats)` Stamina and uses `dodgeCooldown(stats)`. With too little Stamina the press does nothing.
- Stamina refills at `STAMINA.regenPerSecond` once `staminaIdle` reaches `STAMINA.regenDelay`. Basic attacks cost nothing. Health and MP never refill by themselves.
- On `roomCleared`, each living contestant gains a quarter of `maxMp`, rounded up.
- In a sandbox, MP also refills at 6 per second.
- Fork conversions: monster and trap damage ×12; monster Health ×10 (the key guardian's bonus becomes +20); `spawnDummy` default Health 60; `POTION.heal` 30. `COMBO_STEPS` damage becomes 10, 10 and 20 for now (Task 5 turns the combo into records).
- Any code that compares Health to a literal (the bot's potion and retreat thresholds, the HUD, audio, effects) is rewritten as the same fraction of `maxHp`.
- `restartFloor()` and `placeContestants()` fill all three bars.

- [ ] **Step 1: Write the failing tests**

`tests/unit/stats.test.mjs`:

```js
test('a starting contestant has 64 Health, 32 MP and 32 Stamina', () => {
  const s = createStats();
  assert.deepEqual([maxHealth(s, 1), maxMp(s, 1), maxStamina(s, 1)], [64, 32, 32]);
  assert.deepEqual([maxHealth(createStats({ grit: 8 }), 3), maxMp(createStats({ smarts: 12 }), 7)], [90, 72]);
});

test('a starting contestant can roll three times in a row, not four', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  let rolls = 0;
  sim.game.events.on('dodge', () => { rolls += 1; });
  for (let i = 0; i < 3; i += 1) { press(sim, 'dodgePressed'); stepFor(sim, 0.6); }
  assert.deepEqual([rolls, body.stamina], [3, 2]);
  press(sim, 'dodgePressed'); stepFor(sim, 0.1);
  assert.equal(rolls, 3);
});

test('Stamina refills after a pause, and MP does not', () => {
  const sim = practiceSim();
  const { body } = local(sim);
  body.spend('stamina', 20); body.spend('mp', 20);
  stepFor(sim, 0.7);
  assert.equal(body.stamina, 12);
  stepFor(sim, 3);
  assert.equal(body.stamina, 32);
  assert.equal(body.mp, 12);
});

test('spend refuses what the bar cannot pay', () => {
  const { body } = local(practiceSim());
  assert.equal(body.spend('mp', 33), false);
  assert.equal(body.mp, 32);
});
```

Add to `tests/unit/sim.test.mjs`: on the generated floor with seed `'mp-room'`, drain the local contestant's MP to 0, kill every monster in one room through `floor.enemies` and step once; assert one `roomCleared` for that room and `body.mp === 8`; step 10 s more and assert no second `roomCleared` for it. And: a sandbox sim refills MP from 0 to 32 within 6 s.

- [ ] **Step 2: Run them and see them fail** — `npm run test:unit`, failing on the missing module and fields.
- [ ] **Step 3: Implement** the interfaces and rules above. Update every existing test whose numbers follow from the conversions, changing only the numbers.
- [ ] **Step 4: Replace the hearts in `src/render/hud.js`** with three labelled bars at the top left, in this order and with this text in `getInfo().visibleText`: `HP 64/64`, `ST 32/32`, `MP 32/32` (current, a slash, maximum, whole numbers rounded down). Assert the three strings in the boot test of `tests/e2e/smoke.spec.js`.
- [ ] **Step 5: Verify** — `npm run test:unit && npm run build && npm run test:e2e`. The bot run in `tests/unit/determinism.test.mjs` must still finish the floor.
- [ ] **Step 6: Commit** — `feat: stats, three bars and the new Health scale`

---

### Task 2: Mouse aim and the spec's controls

**Files:**
- Modify: `src/input/input.js`, `src/main.js`, `src/render/camera.js` or `src/render/cameraFollow.js` (whichever owns projection), `src/game/contestantBody.js`, `src/game/sim.js` (actions), `README.md`, `tests/unit/input.test.mjs`, `tests/unit/core.test.mjs`, `tests/unit/camera.test.mjs`, `tests/e2e/smoke.spec.js`

**Interfaces:**
- Produces: `screenToGround(camera, rect, clientX, clientY)` → `{ x, z }` on the floor plane `y = 0`, or `null` when the ray misses it. `rect` is `{ left, top, width, height }`.
- `InputController` takes a new option `aimAt(clientX, clientY)` → `{ x, z } | null`, supplied by the shell. It remembers the last pointer position and, in every `update`, writes `aimX`, `aimZ` and `hasAim` on the local contestant's Intent by calling `aimAt` again, because the camera moves with the contestant.
- New play actions in `src/game/sim.js`: `aim({ x, z })` (sets `aimX`, `aimZ`, `hasAim = true`) and `skill({ slot })` (sets `skillPressed[slot]`, slot 0 to 3).

**Rules:**
- Keys and buttons: WASD move. Left mouse button on the canvas is `attackPressed`. Space is `dodgePressed`. 1 to 4 are `skillPressed[0..3]`, 5 is `gadgetPressed`, Q is `restorativePressed`, E is `interactPressed`. Shift no longer dodges and Space no longer attacks. The pad keeps its bindings.
- Press-and-drag movement with the pointer is removed, with its state and config.
- When an attack starts and `intent.hasAim` is true, the contestant turns to face the aim point before swinging. With `hasAim` false, the fork's rule stays (face the move direction if moving).
- `README.md`'s controls table matches the above.

- [ ] **Step 1: Write the failing tests**

`tests/unit/input.test.mjs`: with a fake `aimAt` returning `{ x: 3, z: -2 }`, a `pointermove` then `update` gives `aimX === 3`, `aimZ === -2`, `hasAim === true`; a `pointerdown` with `button: 0` gives one `attackPressed` edge and no movement; `Space` gives `dodgePressed`; `ShiftLeft` gives nothing; a pointer drag of 80 px leaves `moveX` and `moveZ` at 0; with `aimAt` returning `null`, `hasAim` is false.

`tests/unit/core.test.mjs`: a `copyIntent` of an Intent with every field set to a non-default value is `deepEqual` to the source, and `clearIntent` returns it to `createIntent()`.

`tests/unit/movement.test.mjs` (or the body's test file):

```js
test('an attack faces the aim point', () => {
  const sim = practiceSim();
  const { body, intent } = local(sim);
  intent.aimX = body.x - 4; intent.aimZ = body.z; intent.hasAim = true;
  press(sim, 'attackPressed');
  stepFor(sim, 0.05);
  assert.ok(Math.abs(body.facing - (-Math.PI / 2)) < 1e-6);
});
```

`tests/unit/camera.test.mjs`: `screenToGround` of the screen point that a known ground point projects to returns that point within 1e-3.

`tests/e2e/smoke.spec.js`, new test "a click attacks toward the cursor": open the practice room, move the mouse to a point right of centre, click, and assert through `window.__game` that the contestant's `action` is `'attack'` and its facing points within 0.2 rad of the direction from the contestant to `telemetry().intent.aimX/aimZ`.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Update the existing browser tests that press Space or Shift.
- [ ] **Step 4: Verify** — unit, build, e2e.
- [ ] **Step 5: Commit** — `feat: mouse aim, click to attack, Space to roll`

---

### Task 3: Damage types, statuses, and one way to be hurt

**Files:**
- Create: `src/game/statuses.js`, `tests/unit/statuses.test.mjs`
- Modify: `src/game/combat.js`, `src/game/contestantBody.js`, `src/game/enemies.js`, `src/game/traps.js`, `src/game/sim.js`, `src/game/beats.js`, `src/game/loot.js`, `src/render/vfx.js`, `src/audio/audio.js`, `src/main.js` (`testDamageHero`), tests that read the changed events

**Interfaces:**
- Produces, in `src/game/statuses.js`:
  - `DAMAGE_TYPES = ['blunt', 'sharp', 'fire', 'shock', 'toxic', 'emotional']`
  - `STATUS_IDS = ['burning', 'soaked', 'poisoned', 'bleeding', 'stunned', 'demoralized', 'shielded', 'hyped']`
  - `STATUS_TICK = { burning: { type: 'fire', amount: 4 }, poisoned: { type: 'toxic', amount: 3 }, bleeding: { type: 'sharp', amount: 3 } }`
  - `applyStatus(target, id, seconds, { amount = 0, sourceId = null } = {})` → boolean
  - `removeStatus(target, id)`, `hasStatus(target, id)`, `clearStatuses(target)`
  - `tickStatuses(target, dt)` → `[{ id, type, amount, sourceId }]`, the damage ticks that fall due in this step; it also counts every status down and removes the expired
  - `dealtFactor(source)` → 0.75 if Demoralized, 1.25 if Hyped, their product if both, 1 otherwise or for a null source
  - `typeFactor(target, type)` → 1.5 if `target.weak` includes the type, 0.5 if `target.resist` does, 1 otherwise
- A **combatant** is a contestant body, a monster or a dummy. Every combatant has `id`, `side` (`'contestant'` or `'monster'`), `x`, `z`, `radius`, `alive`, `hp`, `maxHp`, `statuses` (an object keyed by status id, each `{ time, amount, sourceId, tick }`), `weak` and `resist` (arrays of damage types, empty for contestants and for the fork's monsters).
- `combat.combatants()` → every living combatant, contestants first in list order, then monsters and dummies in insertion order. `combat.byId(id)` → the combatant or null. `spawnDummy` accepts `weak`, `resist` and `name`.
- `combat.hurt(target, hit)` → a result object or `null` when nothing happened. `hit` is `{ amount, type, source = null, x, z, knockback = 0, heavy = false, comboStep = null, hitPause = 0, shake = 0, dot = false, bypassGuard = false }`. The result is `{ targetId, sourceId, side, type, damage, absorbed, blocked, guardBroken, killed, combo: null }`.
- `combat.updateStatuses(dt)`: for every living combatant, runs `tickStatuses` and sends each tick through `hurt` with `dot: true` and the source found by `byId(sourceId)`.
- Events: `hit`, `blocked`, `kill`, `swingHit` and `swingMiss` drop `source` and carry `sourceId` and `side` (the attacker's). `kill` carries `by: sourceId`. `potionDrunk`, `potionHealed`, `dodge` and `footstep` carry the contestant's `id`. New: `statusApplied { targetId, id, seconds }`, `statusEnded { targetId, id }`.

**Rules:**
- `hurt` is the only place Health goes down. `body.takeDamage` becomes the body's half of it and nothing else calls it: the four monster hits in `src/game/enemies.js`, the traps and the test action all go through `combat.hurt`. Fork monsters deal `sharp` (skeleton, rat) or `blunt` (slime, bosses, traps).
- Order inside `hurt`: a dead target returns null. A contestant in i-frames returns null unless `dot`. A monster's guard hook runs unless `dot`. The amount is multiplied by `dealtFactor(source)` and `typeFactor(target, type)` and rounded (minimum 1). Shielded absorbs up to its `amount` and ends when it reaches 0. What is left comes off Health. A `dot` hit causes no flinch, no knockback, no hit pause and no invulnerability.
- Applying a status the target already has keeps the longer time; it does not stack. Applying Soaked removes Burning. Burning cannot be applied to a Soaked target.
- Damage statuses tick once for each full second they have run. A tick is typed damage that weak and resist change; it sets off no combo.
- Stunned: a contestant ignores its Intent and stops; a monster skips its behaviour, stops, and loses any wind-up in progress. Neither can be Stunned while already Stunned for longer.
- Statuses are cleared when a combatant dies, when a dummy respawns and on `restartFloor()`.
- `combat.updateStatuses` runs as its own system right after the monsters' update.

- [ ] **Step 1: Write the failing tests** in `tests/unit/statuses.test.mjs`. Each uses `practiceSim()` and a dummy from `sim.combat.spawnDummy({ x, z, hp: 60, ... })`, with the local contestant as `source` where one is needed.

```js
test('weak takes half again, resist takes half', () => {
  const { sim, me } = setup();
  const weak = sim.combat.spawnDummy({ x: 2, z: 0, hp: 60, weak: ['fire'] });
  const tough = sim.combat.spawnDummy({ x: 4, z: 0, hp: 60, resist: ['fire'] });
  assert.equal(sim.combat.hurt(sim.combat.byId(weak.id), { amount: 10, type: 'fire', source: me, x: 0, z: 0 }).damage, 15);
  assert.equal(sim.combat.hurt(sim.combat.byId(tough.id), { amount: 10, type: 'fire', source: me, x: 0, z: 0 }).damage, 5);
});

test('Burning deals 4 fire each second and ends when Soaked', () => {
  const { sim, me, dummy } = setup();
  applyStatus(dummy, 'burning', 4, { sourceId: me.id });
  stepFor(sim, 2.05);
  assert.equal(dummy.hp, 52);
  applyStatus(dummy, 'soaked', 3);
  assert.equal(hasStatus(dummy, 'burning'), false);
  assert.equal(applyStatus(dummy, 'burning', 4), false);
});

test('Demoralized deals a quarter less, Hyped a quarter more', () => {
  const { sim, me, dummy } = setup();
  applyStatus(me, 'demoralized', 5);
  assert.equal(sim.combat.hurt(dummy, { amount: 20, type: 'blunt', source: me, x: 0, z: 0 }).damage, 15);
  clearStatuses(me); applyStatus(me, 'hyped', 5);
  assert.equal(sim.combat.hurt(dummy, { amount: 20, type: 'blunt', source: me, x: 0, z: 0 }).damage, 25);
});

test('Shielded soaks up its amount, then ends', () => {
  const { sim, me } = setup();
  applyStatus(me, 'shielded', 10, { amount: 20 });
  const first = sim.combat.hurt(me, { amount: 12, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual([first.damage, first.absorbed, me.hp], [0, 12, 64]);
  stepFor(sim, 1);
  const second = sim.combat.hurt(me, { amount: 12, type: 'blunt', x: 0, z: 0 });
  assert.deepEqual([second.damage, second.absorbed, me.hp, hasStatus(me, 'shielded')], [4, 8, 60, false]);
});

test('a Stunned contestant ignores its Intent; a Stunned monster does nothing', () => { /* move input for 1 s leaves x,z unchanged; a spawned skeleton next to the contestant deals no damage for the stun's 2 s, then does */ });

test('a kill by a status tick is counted once and names who set it', () => {
  // Generated floor. Set one monster's hp to 3, applyStatus burning with sourceId 'c1', step 1.1 s.
  // Assert: exactly one kill event, kill.by === 'c1', game.slain === 1, and the coins on the floor are one kill's payout for that kind.
});

test('a roll goes through a hit but not through a status tick', () => { /* in i-frames: hurt returns null; with dot: true it lands, and the body does not flinch */ });

test('a status does not stack: the longer time wins', () => { /* apply bleeding 5 then 2 → time 5; apply 2 then 5 → 5 */ });
```

`setup()` is local to the file: a practice sim, `me` (the local body) at the origin and one plain dummy two metres away.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** `applySwing` keeps its arc test for now but applies each hit through `hurt` with type `sharp`.
- [ ] **Step 4: Verify** — unit, build, e2e. Add `statuses` to what `snapshot()` covers by not excluding it.
- [ ] **Step 5: Commit** — `feat: damage types, statuses and a single hurt path`

---

### Task 4: Combos

**Files:**
- Create: `src/game/combos.js`, `tests/unit/combos.test.mjs`
- Modify: `src/game/combat.js`

**Interfaces:**
- Produces: `COMBOS`, an array in priority order, each `{ id, name, type, on, factor }`:

| id | name | type | on | factor | Also |
|---|---|---|---|---|---|
| `conducted` | Conducted | shock | soaked | 1.5 | half the final damage jumps to every other Soaked combatant within 3 m |
| `steamed` | Steamed | fire | soaked | 0.75 | ends Soaked; this hit cannot set Burning |
| `flare-up` | Flare-Up | fire | poisoned | 1.4 | ends Poisoned |
| `reopened` | Reopened | sharp | bleeding | 1.3 | |
| `kicked-while-down` | Kicked While Down | blunt | stunned | 1.5 | |
| `piling-on` | Piling On | emotional | demoralized | 1.3 | |
| `infected` | Infected | toxic | bleeding | 1 | Poisons for 4 s |

- `comboFor(type, target)` → the first entry whose `type` matches and whose `on` status the target has, or null.
- `hurt`'s result carries `combo: id | null` and, for Steamed, `noBurning: true`. `hurt` accepts one more option, `noCombo: true`. New event `combo { id, name, targetId, sourceId, x, z }`.

**Rules:**
- Inside `hurt`, after the type factor and before Shielded, a non-`dot` hit looks up `comboFor` and multiplies by its factor.
- A Conducted jump is half the damage the first target took, sent through `hurt` as an ordinary `shock` hit with `source: null` and `noCombo: true`, so it sets off no further combo and does not jump again. It reaches every other Soaked combatant within 3 m of the first target, on either side, the attacker included.
- Combos apply to contestants as targets exactly as to monsters.

- [ ] **Step 1: Write the failing tests** in `tests/unit/combos.test.mjs`, one per row, each with a 60-Health dummy and a 20-damage hit of the row's type from the local contestant:
  - Conducted: Soaked dummy takes 30; a second Soaked dummy 2 m from the first takes 15; a third Soaked dummy 4 m away takes 0; the Soaked contestant standing 2 m from the first takes 15.
  - Steamed: takes 15, Soaked is gone, and an `applyStatus(target, 'burning', …)` guarded by the result's `noBurning` is skipped (assert the flag).
  - Flare-Up: takes 28 and Poisoned is gone. Reopened: 26. Kicked While Down: 30. Piling On: 26.
  - Infected: takes 20 and is Poisoned for 4 s.
  - Priority: fire on a target that is Soaked and Poisoned is Steamed, not Flare-Up.
  - One `combo` event per combo, with the right `id`, and none for a status tick.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** — unit tests.
- [ ] **Step 5: Commit** — `feat: the seven combos`

---

### Task 5: Attacks as records, resolved by shape

**Files:**
- Create: `src/game/shapes.js`, `src/game/attacks.js`, `tests/unit/attacks.test.mjs`
- Modify: `src/game/combat.js` (remove `applySwing`), `src/game/contestantBody.js`, `src/game/enemies.js`, `tests/unit/combat.test.mjs`, `tests/unit/contestants.test.mjs`

**Interfaces:**
- An **attack record** is plain data:

```js
{
  id, name,
  pays: 'stamina' | 'mp' | null, cost: 0, cooldown: 0,
  windup: 0, active: 0, recovery: 0, rooted: false,
  shape: { kind, ...numbers },
  effects: [ /* in order */ ],
  hits: 'foes',            // or 'all', or 'self'
  heavy: false, hitPause: 0, shake: 0,
}
```

- Effects: `{ kind: 'damage', type, base, stat = null, scale = 0, behind = 1 }`, `{ kind: 'status', id, seconds, amount = 0 }`, `{ kind: 'heal', amount, seconds = 0 }`, `{ kind: 'knockback', force }`, `{ kind: 'interrupt' }`.
- Produces, in `src/game/shapes.js`: `inArc(origin, facing, range, arcHalf, target)` (true when the target's circle reaches into the arc), `inCircle(center, radius, target)`, `clampToRange(origin, point, range)` → `{ x, z }`, `aimPoint(origin, facing, intent, range)` → the Intent's aim point clamped to `range` when `hasAim`, else the point `range` ahead along `facing`.
- Produces, in `src/game/attacks.js`:
  - `damageOf(effect, source)` → `effect.base + effect.scale × (source?.stats?.[effect.stat] ?? 0)`
  - `applyEffects(ctx, { source, target, record, from, comboStep = null })` → the `hurt` result of its damage effect, or `{ damage: 0 }`. `from` is the point knockback pushes away from.
  - `resolveAttack(ctx, { source, record, origin, facing, aim = null, comboStep = null })` → array of results.
- `ctx` is one object, `{ game, combat, events, collision, fields }`, built once in `createSim` (`fields` is null until Task 7). The same object is given to each body as `body.ctx` in place of `body.combat`, and later to the casting and field systems. `body.snapshot()` leaves it out.
- This task resolves the shapes `arc`, `cone` (`{ range, arcHalf }`), `circle` with no delay and no duration (`{ radius, range }`, `range: 0` meaning centred on the source) and `self`. Task 7 adds the rest.
- `BASIC_ATTACK`, exported from `src/game/attacks.js`: three records built from the fork's `COMBO_STEPS` timings and reach, shape `arc`, one damage effect each (`sharp`, stat `brawn`: `base 2, scale 1.6` for the first two, `base 4, scale 3.2` for the third) and one knockback effect with the fork's force; the third has `heavy: true`.

**Rules:**
- `hits: 'foes'` reaches living combatants on the other side from the source; `'all'` reaches every living combatant in the shape, the source included; `'self'` reaches the source only.
- `applyEffects` runs the effects in order. Damage goes through `hurt` (with the record's `heavy`, `hitPause`, `shake` and the knockback effect's force). If the hit was blocked or returned null, the remaining effects are skipped for that target. A status effect is skipped when the result says `noBurning` and the status is Burning; its `sourceId` is the source's id. A heal with `seconds: 0` adds Health up to the maximum; with seconds it is Task 7's business. `behind` multiplies the damage when the source stands within 60° of directly behind the target's `facing`; a target with no `facing` is never hit from behind. Interrupt cancels a monster's wind-up and sets its attack cooldown to at least 1 s, and cancels a contestant's cast in wind-up (Task 6 supplies the hook; until then it does nothing to contestants).
- The contestant's basic attack is `resolveAttack` with `BASIC_ATTACK[step]`. `combat.applySwing` is deleted and the events it emitted (`swingHit`, `swingMiss`, `hit`, `blocked`, `kill`) come from `resolveAttack` and `hurt` with the same payloads as after Task 3.
- Each of the four places in `src/game/enemies.js` where a monster's attack lands tests **every living contestant** against the same geometry it used for its one target, and hurts each one it reaches. A monster still chooses where to aim with `pickTarget`.

- [ ] **Step 1: Write the failing tests** in `tests/unit/attacks.test.mjs`:

```js
test('a basic attack is 10, 10, then 20 sharp at Brawn 5, and scales with Brawn', () => {
  const { sim, me, dummy } = setup();           // swingThrice puts the dummy 1.2 m ahead before each swing: knockback moves it
  const hits = [];
  sim.game.events.on('hit', (h) => hits.push(h.damage));
  swingThrice(sim);
  assert.deepEqual(hits, [10, 10, 20]);
  me.stats.brawn = 10; hits.length = 0; dummy.hp = dummy.maxHp = 600;
  swingThrice(sim);
  assert.deepEqual(hits, [18, 18, 36]);
});

test('an arc hits what is inside it and nothing behind', () => { /* dummies at 1.2 m ahead, 1.2 m behind, 3 m ahead: only the first is hit */ });
test("hits: 'all' reaches the source; 'foes' does not; 'self' reaches only the source", () => { /* one circle record, three hits values */ });
test('a blocked hit applies no status', () => { /* a guarding skeleton hit from the front by a record with a bleeding effect is not Bleeding */ });
test('damage from behind is multiplied', () => { /* behind: 1.5, monster facing away: 15 for a 10-damage effect; from the front: 10 */ });
test('an interrupt cancels a monster wind-up', () => { /* skeleton in its wind-up state returns to idle and deals no damage for 1 s */ });
```

Add to `tests/unit/contestants.test.mjs`: two contestants standing inside one skeleton's swing both take its 12 damage from the same swing.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Port the cases in `tests/unit/combat.test.mjs` that called `applySwing` to `resolveAttack`.
- [ ] **Step 4: Verify** — unit, build, e2e.
- [ ] **Step 5: Commit** — `feat: attacks as records, one resolver for contestants and monsters`

---

### Task 6: Casting: the loadout, costs, cooldowns and timing

**Files:**
- Create: `src/game/casting.js`, `src/game/skills.js` (the registry and two skills), `tests/unit/casting.test.mjs`
- Modify: `src/game/sim.js`, `src/game/contestantBody.js`, `src/game/contestants.js`, `src/game/game.js` (`state()`), `src/game/attacks.js` (interrupt hook)

**Interfaces:**
- Produces, in `src/game/skills.js`: `SKILLS`, an object of attack records keyed by id, and `skillById(id)`. This task adds two, used by its tests:

| id | name | pays, cost | cooldown | wind-up, active, recovery | rooted | shape | hits | effects |
|---|---|---|---|---|---|---|---|---|
| `make-a-scene` | Make a Scene | stamina 12 | 9 | 0.15, 0.1, 0.3 | no | circle `{ radius: 3, range: 0 }` | foes | damage emotional `base 2, stat charm, scale 0.8`; status demoralized 5 s; interrupt |
| `vote-of-confidence` | Vote of Confidence | mp 12 | 20 | 0.25, 0, 0.1 | yes | self | self | status hyped 8 s |

- Produces, in `src/game/casting.js`: `updateCasting(ctx, contestants, dt)`, run as a system after the bot and before the bodies; `ctx` as in Task 5 plus `game`. And `cancelCast(contestant)`.
- `contestant.cast` while casting is `{ skillId, slot, phase: 'windup' | 'active' | 'recovery', time, facing, aim: { x, z }, resolved: false }`, else `null`. `contestant.cooldowns[skillId]` is seconds left.
- `body.hold` is `null`, `'rooted'` or `'free'`, set by the casting system each step. The body's pose while held is `{ action: 'cast', castKind: 'spell' | 'physical', castProgress, facing }` (`spell` when the skill pays MP).
- `Game.state().contestants[i]` gains `loadout`, `cooldowns` and `cast` (the skill id and phase, or null).
- Commands: `intent.command = { type: 'setLoadout', slots: [id | null, id | null, id | null, id | null] }`.
- Events: `skillCast { id, skillId, slot, x, z, aimX, aimZ }`, `skillFailed { id, skillId, slot, reason }` with reason `'empty'`, `'cooldown'`, `'cost'` or `'busy'`, `skillCancelled { id, skillId, phase }`, `loadoutChanged { id, loadout }`, `commandRejected { id, type }`.

**Rules:**
- Each step, for each living contestant, in this order: apply a `setLoadout` command; count every cooldown down; advance a cast in progress; otherwise look at `skillPressed` from slot 0 upward and try the first one that is pressed. Later presses in the same step are dropped without an event.
- A cast starts only if the slot holds a skill, its cooldown is 0, the body is free (not dead, Stunned, flinching, rolling, drinking, mid-swing or already casting) and `body.spend(record.pays, record.cost)` succeeds. Starting sets the cooldown, turns the contestant to face `aimPoint(...)`, and stores the aim point clamped to the shape's range. A failed start emits `skillFailed` and costs nothing.
- Wind-up: `body.hold` is `'rooted'` for a rooted skill and `'free'` otherwise. Active: the record is resolved once, at the first step of the phase, from the body's position, the stored facing and the stored aim; `hold` is `'free'`. Recovery: `hold` is `'free'`. A skill with `active: 0` resolves on the step its wind-up ends. After recovery the cast ends.
- While `hold` is `'rooted'` the body ignores move, attack, roll and restorative input and stands still. While `'free'` it may move and roll but not attack or drink.
- A cast is cancelled, with its cost and cooldown kept, when the body flinches, is Stunned or dies, when it rolls, or when an interrupt effect lands during its wind-up. `applyEffects`' interrupt now calls `cancelCast` for a contestant in wind-up.
- `setLoadout` is accepted when it has exactly four slots, every id is in `contestant.known` (or the game is a sandbox), no id appears twice, and the contestant is not casting. Otherwise `commandRejected` and no change.
- `restartFloor()` clears every cast and cooldown.

- [ ] **Step 1: Write the failing tests** in `tests/unit/casting.test.mjs`. `withLoadout(sim, slots)` sets `known` and `loadout` directly.

```js
test('a cast pays once, starts its cooldown, and lands after the wind-up', () => {
  const sim = practiceSim();
  const me = local(sim);
  withLoadout(sim, ['make-a-scene', null, null, null]);
  const dummy = sim.combat.byId(sim.combat.spawnDummy({ x: me.body.x + 2, z: me.body.z, hp: 60 }).id);
  press(sim, 'skillPressed', 0);
  stepFor(sim, 0.1);
  assert.deepEqual([me.body.stamina, dummy.hp, me.cast.phase], [20, 60, 'windup']);
  stepFor(sim, 0.1);
  assert.equal(dummy.hp, 54);
  assert.equal(hasStatus(dummy, 'demoralized'), true);
  stepFor(sim, 0.5);
  assert.equal(me.cast, null);
  assert.ok(me.cooldowns['make-a-scene'] > 8 && me.cooldowns['make-a-scene'] < 8.5);
});

test('a skill on cooldown, unaffordable or in an empty slot fails with its reason and costs nothing', () => { /* reasons 'cooldown', 'cost', 'empty'; bars unchanged */ });
test('two skills pressed in one step cast only the lower slot', () => { /* slots 0 and 1 pressed together: one skillCast, slot 0, one payment */ });
test('a held key does not recast', () => { /* a real InputController: keydown Digit1, then key-repeat keydown events for 1 s while the test zeroes the cooldown and refills Stamina every step → exactly one skillCast */ });
test('a rooted wind-up holds the contestant still; a free one does not', () => { /* vote-of-confidence: move input during its 0.25 s leaves x,z; make-a-scene: the contestant moves */ });
test('a hit during the wind-up cancels the cast and keeps the cost', () => { /* skillCancelled, cast null, MP stays spent, cooldown stays */ });
test('a roll cancels a cast', () => {});
test('with no aim, an aimed skill is cast along the facing at full range', () => {
  // hasAim false, facing 0 (toward +z): the stored aim is { x: body.x, z: body.z + range }, never { x: 0, z: 0 }.
});
test('setLoadout takes known skills only, no repeats, and not mid-cast', () => { /* accepted → loadoutChanged; unknown id, a repeat, three slots, mid-cast → commandRejected and the loadout unchanged; in a sandbox an unknown-to-you skill is accepted */ });
```

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** — unit, build, e2e.
- [ ] **Step 5: Commit** — `feat: casting with a four-slot loadout, costs and cooldowns`

---

### Task 7: Fields: zones, projectiles, and the moving shapes

**Files:**
- Create: `src/game/fields.js`, `tests/unit/fields.test.mjs`
- Modify: `src/game/attacks.js`, `src/game/shapes.js`, `src/game/casting.js`, `src/game/sim.js`, `src/game/stateHash.js`, `src/game/contestantBody.js`

**Interfaces:**
- Produces: `class FieldSystem` in `src/game/fields.js`, constructed with `{ combat, collision, events }`, with `zones` and `projectiles` (arrays of plain objects with ids from a counter), `spawnZone(...)`, `spawnProjectile(...)`, `update(dt, ctx)`, `clear()`, `snapshot()`, `getInfo()`. `createSim` returns it as `sim.fields`, runs `fields.update` as a system right after the bodies, and passes it in `ctx`.
- The remaining shapes, resolved by `resolveAttack`:

| kind | fields | Behaviour |
|---|---|---|
| `circle` | `radius, range, delay = 0, duration = 0, tick = 0.5` | With a delay or a duration it becomes a zone at the aim point. After `delay` it applies the effects to what is inside; with a duration it applies them again every `tick` seconds until it ends. |
| `projectile` | `speed, range, radius, burst` | Flies from the source toward the aim point. It bursts on the first foe it touches, on a wall, or at `range`, and applies the effects to every foe within `burst` of that point. |
| `dash` | `distance, width, speed` | The source moves along its facing. It stops at a wall, at `distance`, or at the first foe within `width / 2` of its path, and applies the effects to that foe only. |
| `chain` | `range, jumps, jumpRange` | Hits the foe nearest the aim point among those within `range` of the source, then up to `jumps` more, each the nearest foe not yet hit within `jumpRange` of the last. |
| `blink` | `distance` | Moves the source toward the aim point, at most `distance`, to the last free spot before a wall. It passes through monsters. The effects, if any, apply to the source. |

- A heal effect with `seconds` becomes a zone-less timed heal on the target: `target.regen = { perSecond, time }`, counted down by `combat.updateStatuses`, ending early if the target dies.
- Events: `zoneSpawned { id, x, z, radius, delay, duration, skillId }`, `zoneEnded { id }`, `projectileSpawned { id, x, z, skillId }`, `projectileBurst { id, x, z, radius }`, `chain { points: [{ x, z }, ...] }`, `blink { id, fromX, fromZ, x, z }`, `heal { targetId, amount }`.

**Rules:**
- A wall is found with `collision.isFree(x, z, radius)`, stepping along the path in steps of 0.2 m or less.
- A zone and a projectile remember their source by id. If the source is gone, their damage has no dealt factor and no stat bonus beyond what was computed at the cast: compute each damage effect's amount when the field is spawned and store it.
- A zone with `hits: 'all'` reaches contestants and monsters alike, its caster included.
- During a dash the body is not steerable and cannot roll; it keeps its i-frames only if it had them. A dash is the skill's active phase and ends it.
- `restartFloor()` and `disposeFloor()` call `fields.clear()`. A contestant's death does not remove fields already in play on that floor.
- `snapshotSim` includes `fields.snapshot()`.

- [ ] **Step 1: Write the failing tests** in `tests/unit/fields.test.mjs`, using throwaway records defined in the test file:
  - A delayed circle (`delay: 1`) deals nothing at 0.9 s and its damage once at 1.05 s, to a dummy inside and not to one outside.
  - A lingering circle (`duration: 6, tick: 0.5`, `hits: 'all'`, effect Soaked 2 s) keeps a dummy inside it Soaked for the 6 s and for 2 s after; it Soaks the caster standing in it; it emits `zoneEnded` once.
  - A projectile aimed past a dummy bursts on the dummy and also damages a second dummy 1 m beside it, but not one 3 m away. Aimed at a wall, it emits `projectileBurst` at the wall and is removed. At full range with nothing in the way it bursts at `range`.
  - A dash stops at the first dummy and damages only it; with nothing ahead it travels `distance`; into a wall it stops short without leaving the room's bounds.
  - A chain with `jumps: 2` hits three dummies in a row each within `jumpRange`, each once, and not a fourth; it emits one `chain` event with four points (the source, then the three).
  - A blink toward a wall 2 m away with `distance: 5` ends in front of the wall, on a spot where `collision.isFree` is true; a blink through a dummy ends past it.
  - A circle aimed 100 m outside the room is clamped to its range and applied without throwing.
  - A timed heal of 24 over 4 s raises a wounded contestant by 6 after 1 s and by 24 after 4.1 s, never above the maximum.
  - Dying with effects in play: spawn a 6 s zone and a slow projectile, kill the contestant, step through the death card and restart; then `sim.fields.zones.length === 0`, `projectiles.length === 0`, and every contestant has full bars, `statuses` empty, `cooldowns` empty and `cast === null`.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** — unit, build, e2e; `tests/unit/determinism.test.mjs` still green.
- [ ] **Step 5: Commit** — `feat: zones, projectiles, dashes, chains and blinks`

---

### Task 8: The fourteen skills

**Files:**
- Modify: `src/game/skills.js`
- Create: `tests/unit/skills.test.mjs`

**Interfaces:**
- Produces: all fourteen records in `SKILLS`, and `LEARNED`, an object keyed by skill id giving `{ level }` or `{ stat, at }`, for plan 4. Times are wind-up, active, recovery in seconds. Damage is `base + scale × stat`; the number in brackets is the result at 5.

| id | name | learned | pays, cost | cooldown | times | rooted | shape | hits | effects |
|---|---|---|---|---|---|---|---|---|---|
| `pointy-end` | Pointy End | level 1 | stamina 8 | 3 | 0.1, 0.22, 0.2 | no | dash `distance 3, width 0.5, speed 14` | foes | damage sharp `6 + 2·brawn` (16) |
| `walk-it-off` | Walk It Off | level 1 | mp 10 | 12 | 0.4, 0, 0.1 | yes | self | self | heal 24 over 4 s |
| `localized-weather` | Localized Weather | level 2 | mp 8 | 10 | 0.35, 0, 0.15 | yes | circle `radius 2.5, range 7, duration 6, tick 0.5` | all | status soaked 2 s |
| `make-a-scene` | Make a Scene | level 4 | stamina 12 | 9 | 0.15, 0.1, 0.3 | no | circle `radius 3, range 0` | foes | as Task 6 |
| `cleave-allegedly` | Cleave, Allegedly | brawn 8 | stamina 12 | 5 | 0.22, 0.14, 0.35 | no | arc `range 2.2, arcHalf 0.8π` | foes | damage sharp `6 + 2.4·brawn` (18); knockback 6 |
| `summon-anvil` | Summon Anvil | brawn 12 | stamina 16 | 14 | 0.3, 0, 0.3 | no | circle `radius 1.6, range 7, delay 1` | foes | damage blunt `10 + 4·brawn` (30); status stunned 2 s |
| `shield-bash-no-shield` | Shield Bash, No Shield | grit 8 | stamina 10 | 6 | 0.08, 0.18, 0.25 | no | dash `distance 1.8, width 0.7, speed 12` | foes | damage blunt `4 + 1.6·grit` (12); status stunned 1 s; `heavy: true` |
| `tectonic-stomp` | Tectonic Stomp | grit 12 | stamina 14 | 10 | 0.35, 0.1, 0.4 | no | circle `radius 2.8, range 0` | foes | damage blunt `6 + 2.4·grit` (18); knockback 5; interrupt |
| `cheap-shot` | Cheap Shot | reflex 8 | stamina 6 | 4 | 0.06, 0.08, 0.16 | no | arc `range 1.5, arcHalf 0.2π` | foes | damage sharp `4 + 1.6·reflex` (12), `behind: 1.5`; status bleeding 5 s |
| `phase-step` | Phase Step | reflex 12 | mp 8 | 6 | 0.05, 0, 0.1 | no | blink `distance 5` | self | none |
| `budget-fireball` | Budget Fireball | smarts 8 | mp 10 | 4 | 0.35, 0, 0.2 | yes | projectile `speed 12, range 9, radius 0.25, burst 1.6` | foes | damage fire `6 + 2.4·smarts` (18); status burning 4 s |
| `secondhand-lightning` | Secondhand Lightning | smarts 12 | mp 14 | 7 | 0.3, 0, 0.25 | yes | chain `range 8, jumps 2, jumpRange 4` | foes | damage shock `6 + 2.8·smarts` (20) |
| `strongly-worded-curse` | Strongly Worded Curse | charm 8 | mp 9 | 6 | 0.3, 0, 0.2 | yes | cone `range 4.5, arcHalf 0.22π` | foes | damage emotional `4 + 2.4·charm` (16); status demoralized 6 s |
| `vote-of-confidence` | Vote of Confidence | charm 12 | mp 12 | 20 | 0.25, 0, 0.1 | yes | self | self | status hyped 8 s |

- [ ] **Step 1: Write the failing tests** in `tests/unit/skills.test.mjs`:
  - A table check: there are exactly fourteen; every name is at most 26 characters; every skill pays `stamina` or `mp` and never both or neither; every spell (`mp`) with a wind-up of 0.25 s or more is rooted; every id in `LEARNED`; levels 1, 1, 2, 4 and each stat at 8 and 12 exactly once.
  - One cast test per skill through the casting system in a practice sim, asserting the bracketed damage on a plain 600-Health dummy placed where the shape reaches and the status it leaves with its duration (within one step), or for the four without damage: Walk It Off heals 24 by 4.2 s; Localized Weather leaves a dummy and the caster Soaked; Phase Step moves the caster 5 m toward the aim; Vote of Confidence leaves the caster Hyped for 8 s.
  - Three set pieces that the spec names: Localized Weather then Secondhand Lightning on a dummy standing in the rain deals 30 and is Conducted, and the caster standing in the same rain within 3 m of the dummy takes 15; Summon Anvil, then Shield Bash, No Shield on the dummy it Stunned, is Kicked While Down for 18; Budget Fireball on a Soaked dummy is Steamed for 14 and leaves it neither Soaked nor Burning.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Add the twelve records.** If a test shows a shape or effect cannot express a skill, fix the shape in its own module; do not special-case a skill id anywhere.
- [ ] **Step 4: Verify** — unit tests.
- [ ] **Step 5: Commit** — `feat: the fourteen starting skills`

---

### Task 9: The practice room and the screen

**Files:**
- Create: `src/render/fieldView.js`
- Modify: `src/game/sim.js`, `src/main.js`, `src/render/hud.js`, `src/render/combatView.js`, `src/render/enemyView.js`, `src/render/heroRig.js`, `src/render/vfx.js`, `src/audio/audio.js`, `tests/e2e/smoke.spec.js`, `tests/e2e/helpers.js`, `tests/unit/sim.test.mjs`

**Interfaces:**
- In a sandbox, `loadFloor()` spawns five dummies, each at least 3 m from the start and on free floor, and records where: `PLAIN`, `WEAK TO FIRE` (`weak: ['fire']`), `WEAK TO SHOCK` (`weak: ['shock']`), `RESISTS SHARP` (`resist: ['sharp']`) and one more `PLAIN`, the last two each within 2.5 m of `WEAK TO SHOCK` and of each other. All five have 600 Health. A dummy that dies comes back 3 s later at its spot with full Health and no statuses. The sandbox knows every skill, and its starting loadout is `['budget-fireball', 'localized-weather', 'secondhand-lightning', 'pointy-end']`.
- The shell reads `?loadout=a,b,c,d` (skill ids, an empty entry for an empty slot) and sends it once as a `setLoadout` command on the first step.
- `telemetry()` gains `fields` (`fields.getInfo()`), and each entry of `telemetry().combat.targets` and of `telemetry().enemies.enemies` gains `statuses` (the ids) and `name`.
- HUD text, all present in `getInfo().visibleText` when shown:
  - The skill bar, bottom centre: one entry per slot, `1 POINTY END`, or `1 POINTY END 2.4` while it cools (seconds, one decimal), or `1 -` for an empty slot. A skill the contestant cannot pay for is drawn dim.
  - Under the bars, one line per status on the local contestant: the status in capitals and whole seconds left, for example `SOAKED 3`.
  - On a combo, the combo's name in capitals as a toast for 1.2 s, for example `CONDUCTED`.
- `FieldView` draws, from `fields` state and events only: a zone as a flat disc on the floor, a delayed circle as a shadow that darkens until it lands, a projectile as a small bright ball, a chain as a line through its points that fades in 0.15 s.

**Rules:**
- Nothing in this task changes rule state from the shell, apart from Intents and commands.
- A combatant with a status shows it: any readable mark is acceptable (a tint, a ring, a short label), one per status, and the mark for a dummy's name is its label above it.
- The contestant's model shows a cast: the builder chooses the poses; a spell and a physical skill must look different from each other and from the basic attack.
- New events get a sound and an effect only where the fork already has one that fits (a hit spark, a whoosh); do not add assets.

- [ ] **Step 1: Write the failing tests.**

`tests/unit/sim.test.mjs`: a sandbox sim has five dummies with those names, weaknesses and spacing; killing one brings it back after 3 s at the same spot; a non-sandbox fixture has none.

`tests/e2e/smoke.spec.js`, new test "the practice room casts from the keys": open `?fixture=test-room&seed=practice`, assert the skill bar text is `1 BUDGET FIREBALL`, `2 LOCALIZED WEATHER`, `3 SECONDHAND LIGHTNING`, `4 POINTY END`; put the mouse over `WEAK TO SHOCK` (project its position from telemetry), press `2`, advance 0.6 s, assert one zone in `telemetry().fields` and `SOAKED` among that dummy's statuses; press `3`, advance 0.5 s, assert `CONDUCTED` in the visible text and the dummy's Health down by at least 45 (the chain and its jumps add more); save `practice-room.png`. New test "a loadout from the address bar": `&loadout=phase-step,,walk-it-off,` gives `1 PHASE STEP`, `2 -`, `3 WALK IT OFF`, `4 -`.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Play it.** Build, open the practice room in a browser and cast every skill at least once with the mouse and keys. In the report, list for each of the fourteen what you saw on screen and anything that looked wrong.
- [ ] **Step 5: Verify** — unit, build, e2e.
- [ ] **Step 6: Commit** — `feat: the practice room, the skill bar and field drawings`

---

### Task 10: Determinism with skills, and the documents

**Files:**
- Modify: `tests/unit/determinism.test.mjs`, `tests/unit/purity.test.mjs` only if a new folder needs listing, `docs/ARCHITECTURE.md`, `README.md`, `CLAUDE.md`

**Interfaces:**
- Consumes everything above. Produces no new code interfaces.

- [ ] **Step 1: Extend the determinism tests.**
  - A new scripted run `det-skills`: a sandbox sim, 3600 ticks, the script changes the loadout by command four times so that all fourteen skills are cast at least once, moves the aim point every tick along a fixed path, and mixes in basic attacks and rolls. Assert through events that each of the fourteen `skillId`s was cast, that at least three different combos fired, and that two runs give the same hash.
  - The change-sensitivity test gains one mutation for each new piece of state: a contestant's `mp`, a status time on a monster, a cooldown, a zone's remaining time, a projectile's position, `floor.roomsToClear`. Each must change the hash.
  - The change-sensitivity test also gains one mutation in each system plan 1 left uncovered: pickups, the bot, combat targets, traps, monsters and interactables.
  - The plain-data walk covers the `det-skills` run.
- [ ] **Step 2: Run them.** A failure here is a finding about the rules. Find the source (iteration order, state kept outside a snapshot, a float accumulated differently) and fix it in the rules; do not loosen the test.
- [ ] **Step 3: Update `docs/ARCHITECTURE.md`**: the step order with the new systems; a "Combat" section saying where records, shapes, effects, statuses, combos, casting and fields live and that `combat.hurt` is the only way to lose Health; the "Not guarded" column for anything this plan leaves unguarded; and a note that hit pause stops the whole simulation for every contestant, which co-op must decide about. Update `README.md`: controls, the practice room address and the `loadout` parameter. `CLAUDE.md`: one line pointing at the Combat section.
- [ ] **Step 4: Verify** — `npm run test:unit && npm run build && npm run test:e2e`, no warnings.
- [ ] **Step 5: Commit** — `test: determinism with skills, statuses and fields`

---

## Left over from plan 1

Plan 1's reviews set these aside. This is the only record of them.

**Done in this plan:**

| Item | Where |
|---|---|
| `body.stats` meant movement tuning | Task 1 renames it `tuning` |
| Events without a contestant id (`hit`, `kill`, `swingHit`, `potionDrunk`, `potionHealed`, `dodge`, `footstep`) | Task 3 |
| A monster's swing tested only its one target | Task 5 |
| `copyIntent` and `clearIntent` had no test for aim, restorative or gadget | Task 2 |
| Controls did not match the spec; press-and-drag movement | Task 2 |
| The change-sensitivity test covered few systems | Task 10 |
| Hit pause freezes every contestant, undocumented | Task 10 |

**Not done here. Fix when the named plan touches the file, or sooner if it bites:**

- Plan 3 (rooms): the start room holds a monster, which hits within a second of a restart; a movement key held through the death card must be pressed again; a restart does not repeat trap timing and keeps the contestant's facing; world meshes are not disposed when a floor is torn down.
- Plan 4 (Floor 1): the results card's longest line overruns its panel under about 420 px wide; a player with only a mouse or touch has no interact control; `depth`, the unused `game.rng`, the upstream boss configs and the unreachable `kind === 'boss'` branch in `src/render/vfx.js`; "hero" in camera and cutaway test names and in `src/render/cameraFollow.js`.
- Plan 5 (bot, soak, tuning): the shell turns the bot on by writing `sim.ai.enabled` and wants a setter; `mode`, `controlIdleSeconds`, `localId`, `currentRoom` and `goal` belong to one screen but are hashed; `stateHash.js` folds `NaN` and `Infinity` to `null`; there is no `restore()` from a snapshot; determinism is proven on one JavaScript engine; `src/game/targeting.js` compares ids as strings, so `'c10'` sorts before `'c2'`.
- Any time: prop sizes are written in both `src/world/propColliders.js` and `src/render/props.js`; `props.js` functions return colliders nobody reads; `floorLayout` tests check counts and one pillar only; the `TEST_ROOM` freeze is shallow; `tests/e2e/image.js` and `openTestRoom` in `tests/e2e/helpers.js` have no users; the slain-reset assertion in `tests/e2e/smoke.spec.js` cannot fail because nothing is killed first; the restart test in `tests/unit/sim.test.mjs` compares rooms and seed but not monsters; relative links inside `docs/upstream` are broken; `testSetHeroAnim` snaps the camera, lets a posed model separate from its body when hit, and blocks `act('interact')` while posed.

## Left over from plan 2

Plan 2's reviews set these aside. This is the only record of them. Plan 1's list above still stands where this plan did not touch it.

**Decisions made while building, where the plan was silent or wrong.** Each is one small change to reverse.

| # | Decision | If it is wrong |
|---|---|---|
| R1 | The `HP 64/64` browser check runs in the practice room, because the start room still holds a monster | Nothing |
| R2 | The `hit` event carries `damage` | One field |
| R3 | The test for a cast with no aim uses a throwaway skill record | Nothing |
| R4 | A dash's motion lives on the contestant's `cast`, so a monster record cannot dash yet | Plan 4 moves it if a monster needs to charge |
| R5 | Older practice-room tests pass `sandbox: false` so dummies do not disturb them | Nothing |
| R6 | Using a pad drops the mouse aim until the pointer next moves | A pad player who nudges the mouse aims by stick until then |
| R7 | What a monster does on death (a slime's split) happens however it died, a status tick included | One hook |
| R8 | `damage` in a hit's result is capped at the Health the target had | Killing blows show the smaller number |
| R9 | A shield wins over a big slime's pop | One condition |
| R10 | A Conducted jump is credited to the first attacker, and `flat` skips their dealt factor | One option on `hurt` |
| R11 | Make a Scene runs damage, then status, then interrupt | Nothing |
| R12 | `inArc` keeps the fork's geometry | A narrow arc can miss a target that only overlaps its side; tuning |
| R13 | Interrupt does nothing to a monster that is not winding up; swing events are for arcs only | Nothing seen |
| R14, R21 | A roll pressed in the same step as a skill wins and the skill is not charged, unless the roll cannot start, in which case the skill is cast | One check |
| R15 | The aim stored when a cast starts is final for aimed shapes | Walking during a wind-up cannot drag a circle |
| R16 | A circle with `range: 0` is centred on the caster when it lands | Nothing |
| R17 | Health is always a whole number; a timed heal carries its fraction | Nothing |
| R18 | An effect lands only with a clear line from its origin. Every collider blocks, low props included; a placed circle is pulled back to the caster's last clear point; a chain can bend round a corner through a target that sees the next | Crates and torch stands may give more cover than wanted; one helper (`canReach` in `src/game/shapes.js`) |
| R19 | A skeleton's front guard stops only melee (arc and dash shapes) that is not heavy; spells and area skills go past | One condition in `applyEffects`; Jake may prefer spells blocked or some skills marked heavy |
| R20 | Damage or a status from a contestant wakes a monster at any distance | Plan 3's live rooms replace it |
| R22 | The practice room has one dummy weak to shock and another that resists sharp | Nothing |

Three plan-level choices also stand: MP returns a quarter when a room is cleared; the practice room refills MP and knows every skill; the fork's monsters stay until plan 4.

**Open for Jake:** a caster standing in their own Localized Weather is hurt by their own Conducted (the spec says combos hit the contestant too; 12 Health was enough to die of it). Low props block swords and curses (R18). What the guard stops (R19).

**Not done here. Fix when the named plan touches the file, or sooner if it bites:**

- Plan 3 (rooms): the Curtain goes in `stoppedAt` in `src/game/shapes.js`, the one place every reach test passes through; add a test of casting, fields and statuses with two contestants (a probe passed, nothing is committed); a movement key or click after pad use keeps the old facing until the pointer moves; `hud.js` is over 550 lines and should be split when the room card is added.
- Plan 4 (Floor 1): a monster record cannot dash; a boss has no name in `telemetry().combat.targets` (`combat.js` reads `name`, monsters store `bossName`); the boss bar overlaps the wider bar panel under about 750 px; a fully shielded hit still flinches, cancels a cast, knocks back and grants i-frames; a shield with a fractional amount, or a combatant spawned with fractional Health, would break whole Health; status ticks use the setter's dealt factor at tick time while zones and projectiles fix theirs at spawn, so pick one; no test for a combo on a fully shielded hit; the boss interrupt test ends in `doesNotThrow` and an interrupted rat or slime is untested; trap damage type and null source are untested.
- Plan 5 (bot, soak, tuning): a skill pressed during a swing, flinch or roll is refused and dropped, where basic attacks buffer, and nothing on screen or in sound answers `skillFailed`; pin every shape number and effect value in `tests/unit/skills.test.mjs` before tuning; Tectonic Stomp's interrupt is untested; the 3 m Conducted boundary and weak or resist on a jump's receiver are unpinned; the white hit flash hides a dummy for a moment; sounds were never listened to; the skill bar wraps on narrow screens; the bot does not use skills.
- Any time: a zone record with `tick: 0` would loop forever and no test guards it; a lingering zone lands at its start, every tick and its last moment, one more than duration / tick, which matters for the first damaging zone; Phase Step aimed at the caster's own feet spends MP and moves nowhere; Localized Weather re-emits `statusApplied` for each target every half second; every chain is drawn in the shock colour; a failed dummy placement throws out of `createSim`; a bad `?loadout=` fails silently; a knocked-back dummy stays where it lands; `combos.js` repeats `hasStatus`; potion heal 30 and guardian +20 are untested; no test that a click on `[data-ui]` does not attack; no test that only `combat.hurt` takes Health.
