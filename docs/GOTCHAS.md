# Gotchas, Bugs Already Hit, and Implementation Traps

## Build / test workflow

- Tests load the root **`torchlight-depths.html`**, not `src/`. Run `npm run build` after every source edit. Forgetting this produces confusing "fix didn't work" failures.
- The build inlines Three.js and minifies; the output is ~770 KB. No runtime network requests are allowed; do not add CDN links, external fonts, or fetched assets.
- `npm run test:e2e` runs the whole suite; it is slow. Use `npx playwright test tests/e2e/<file>.spec.js --reporter=line` during iteration.
- Tests use Chromium installed via Playwright. If `browserType.launch` fails on a new machine, run `npx playwright install chromium`.

## Simulation / Game semantics

- **Hit-pause freezes all systems.** `Game.step()` checks `game.hitPause > 0` before running any system. New systems that must run during hit-pause (e.g. a UI animation timer) must live outside `Game.step` or be handled specially. Tests that attack right after a hit-pause must advance enough steps.
- **`testPlaceHero` does not clear `game.hitPause`.** It resets hero state (attack/dodge/drink/flinch/hurtInvuln/dodgeCooldown/comboReset) and snaps camera/cutaway/lighting, but a prior enemy hit can leave hit-pause pending.
- **`testSetHeroHp({hp:0})` does not emit `heroDied`.** It sets `dead=true` directly. To trigger the death card, kill the hero through real damage (trap `testTriggerTrap` with hp 1, or `testDamageHero`).
- **`testSetEnemyHp({hp:0})` does not emit `kill`.** No key drop, coins, debris, or `game.slain` increment. Use hp 1 + a real hit to test drops.
- **`testSetEnemyHp` on a big slime** will not split it (no hit hook runs). Use real hits.
- **`testSetHeroHp` while dead does not reset `gameState`/`deathCard`.** Only `startNewRun` clears the card. If a test manually resurrects, it should avoid death-card state.
- **Hit-pause at death:** `heroDied` sets deathCard but hit-pause from the killing blow may still consume a few steps before the card timer starts counting.
- **Death timer:** card total is 4.0 s. `state().deathCard.timeLeft` is rounded to 3 decimals; `game.deathCard.timeLeft` is raw. Auto restart uses `randomSeed()` and ensures the new run seed differs from the old one.
- **`game.slain`** increments in a persistent `kill` listener for any kind other than `dummy` (hero, trap, or other source). Dummy kills do not count.
- **`game.gold`** is incremented directly by `PickupSystem`; `state().gold` reflects it immediately. Potions live in `game.hero.potions` as the source of truth, synced into `heroController.potions` at the start of each hero system step and written back after update.
- **`syncGameHero()` does not copy potions.** Do not add that; it would overwrite pickup increments that have not yet been synced into the controller.
- **Potion drink:** consumes at start, heals at end; being hit cancels the drink (potion is lost). Full health does not consume a potion. The hero system clears `potionPressed` after update.
- **Boss floors:** the boss guards the **key room**, not the exit room. The exit/stair room is locked and opens with the key dropped by the boss. Putting the boss in the exit room recreates a circular lock.
- **Key drops:** `EnemySystem` listens to `kill`, looks up the target by `kill.targetId`, and emits `keyDropped` for `keyGuardian` or `boss`. The main `keyDropped` listener calls `pickups.spawnKey` only if `!game.hasKey && !pickups.key`. Key pickup radius is 1.15 and sets `game.hasKey = true`. Unlocking the exit door does **not** currently consume/clear `hasKey` (it resets on descent).
- **Descent:** `act('descend')` only works if `interactables.stairs.inside` is true. Standing on stairs auto-descends after 0.5 s. `loadDungeonFloor` resets `game.hitPause`, `hasKey`, pickups, VFX floor effects, enemies, traps, lighting rooms, cutaway, hero position/HP (upgrades persist), and camera.
- **`descendFloor()` from the stairs system** runs synchronously inside a `Game.step` system loop. The loop's systems array is persistent, so this is safe; floor-specific code after the call must not use the old `floor` reference.
- **Persistent event listeners must not accumulate.** `EnemySystem.dispose()` unsubscribes `blocked`/`kill`. Views are disposed per floor. Persistent listeners in main (`kill`, `keyDropped`, `heroDied`) are registered once. `LootSystem` and `VfxSystem` are persistent; do not recreate them per floor without unsubscribing.
- **Persistent RNGs are not re-seeded on new run** (`PickupSystem`, `LootSystem`, `VfxSystem` keep their streams). Floor/enemy/trap generation seeds derive from `game.runSeed`, so new runs still get new floors/enemies. If strict run reproducibility is needed, add reset-seed methods.
- **Trap enable flag is per floor.** `testSetTrapsEnabled(false)` only disables the current floor's traps. Re-disable after descending in tests.
- **Traps and navigation:** `TrapSystem` constructor adds hazard cost to `navGrid` after it is built. A* treats hazards as cost 8; line-of-sight/smoothing treats hazard cells as blocked (unless `allowHazards`). `testCheckPath` uses `allowHazards: true` (validates geometry only). `testFindPath` supports `allowHazards`.
- **Trap slots and spawning:** blade traps reserve occupied radius 1.8 in `templates.js` so spawn slots and chests do not sit in the sweep. Without this, monsters could die to a trap at floor load, incrementing `slain` before the player acts.
- **Room doorway clearance:** braziers and props have staged clearance; do not remove without re-running `testAuditFloor` across seeds (braziers pinching 2-tile corridors was a real bug). Door mapping in `dungeon.js` uses actual room positions (`west` end belongs to the room on the west), not `from`/`to` order — a real bug fixed in T13.
- **Corridor packs:** `populateFloor` randomly selects corridors with `scale.corridorPackChance` then tops up to at least `ceil(corridorCount * 0.6)`.
- **Spawn point collision:** `spawnEnemy` resolves the spawn point against the collision world first. `populateFloor` passes explicit hp/damage; `hp` must be checked for null/undefined (do not use `Number(hp)` directly: `Number(null) === 0`, a real bug that made default enemies 1 HP).
- **Boss `charge` hit test** only hits on contact (`radius + hero.radius + 0.35`) during the dash, not at attack start; otherwise it hit from max range and stopped moving.
- **Bosses ignore stagger** (`enemy.stagger = 0` each update) so their attack patterns continue; hit flash still works.
- **Boss `enraged`** is checked at the start of `#updateBoss` when `hp <= maxHp * 0.5`; phase effects multiply windup ×0.8, cooldown ×0.72, recover ×0.8.
- **Skeleton guard:** frontal light hits blocked only while state is `idle/chase/guard` and `guardBrokenTimer<=0` and `stagger<=0`. `bypassGuard` (traps) skips the guard hook entirely except the hook is still called and `#resolveSkeletonHit` returns null immediately. Heavy finisher returns `guardBroken: true` with damage, sets `guardBrokenTimer=1.2`, and puts it in stagger. Turn rate 4.0 + guard arc 0.6π make flanking work.
- **Slime split:** `#resolveSlimeHit` forces parent `hp = min(hp, max(1, hit.damage))` and queues two small slimes in `pendingSpawns`; children spawn at start of the next EnemySystem update (after the current swing finishes iterating targets). Small slimes have no hook. `pendingSpawns` is also used by Flood Warden summons.
- **Rat dash bite** is evaluated during the dash (not at swing start), otherwise orbit-range rats always missed. `enemySwing` is emitted when the bite lands or at swing end as a miss.
- **Torch recoil** only affects rats/slimes; it adds velocity, `stagger=.35`, `cowerTimer=.75`, cooldown ≥.65, and increments `eventCounts.torchRecoil`. It is triggered from `HeroController.#triggerTorchSweep` on each sword active start and at dodge start; `onTorchSweep` is rewired to each new floor's EnemySystem. Skeletons/bosses ignore it.
- **Potion cap / inventory:** PickupSystem caps at 3; leftover potions stay on the floor and are collected after a potion is drunk. Their `magnet` flag may remain true while hovering.
- **Gold/upgrade reset on new run:** `startNewRun()` resets `gold=0`, `slain=0`, `progression.reset()` (levels, maxHp=4, swordTier=0, torchTier=0, lighting power 0), potions=0, clears combat stats, and reloads floor 1. It does **not** reset `combat.targets` until load, which clears them.
- **Sword tier visuals:** `HeroRig.swordTier` scales the whole sword group (`1 + .075*tier`) and shows `swordAura`; controller sets `rig.swordTier` via `setSwordTier`. T9 demo override calls `rig.update` with no `swordTier` in anim, so it uses `this.swordTier` (persists).
- **Torch upgrade:** `heroController.setTorchTier` + `lighting.setTorchPower`. `lighting.getInfo().torch.power = 1 + .16*tier`; recoil radius = `1.55 + .35*tier`. Forgetting `lighting.setTorchPower` makes recoil grow without the light growing.

## World / rendering traps

- **Three.js r188:** `PCFSoftShadowMap` was removed; use `PCFShadowMap` (already set in `pipeline.js`). A warning is emitted otherwise and tests treat warnings separately (not failing, but keep console clean).
- **Shared materials:** `materials.get('blade')` is used by hero sword, skeleton swords, traps, boss weapons, and Warden trident. Do not mutate it for sword upgrades or theme tinting. For theme variants, create/clone materials or texture variants per theme.
- **Lighting flame colors are hard-coded** in `createFlameVisual` (`0xffd39a`, `0xfff3cf`, `0x9a45...`) and `FLAME_CONFIG.color`; `theme.flameTint` is not yet applied (T31). `LightingRig.addRoom` accepts only `flameSlots`/`coldAccents`; no per-room tint yet. Extend it for theme dressing.
- **Lighting rooms are recreated on every floor**; call `lighting.resetRooms()` in teardown and `addRoom` for each room's `lightsByRoom`. The hero torch rig is persistent and re-parented to `heroRig.torchAnchor`; `resetRooms` must not touch it.
- **Depth mood** uses `lighting.setDepthMood({darker,colder})` and updates hemisphere intensity/color; `getInfo().ambient` reports live intensity, base, sky hex, and mood. `loadFixtureFloor` resets mood to 0.
- **Static geometry merging:** `StaticMeshBuilder.add` takes ownership of the passed geometry and disposes it; do not pass shared geometry instances. Merged bucket keys include kind/material/shadow flags/renderOrder.
- **Wall rendering:** low 0.8-high base + cap for every wall tile (merged static); tall walls are InstancedMesh extensions/caps controlled by `WallCutaway`. Colliders remain full wall boxes regardless of cut height. Tall walls cut when forward > -0.75, forward < 7.0, |sideways| < 6.2 relative to hero along camera diagonal.
- **`dungeonRenderer` guarantees** at least one `blade` and one `spikes` trap slot per floor by mutating `plan.trapSlots[0]`/last if needed. Plans are otherwise deterministic.
- **Post-process sharp band:** `pipeline.setFocusScreenY(heroScreenInfo().y)` is called every frame; tilt-shift is exactly zero inside `bandHalf` (0.36). `focusY` telemetry is ~0.5013, not exactly 0.5; tests use `toBeCloseTo(0.5, 2)`.
- **Hero framing:** ortho viewHeight 11.2, hero body height 1.64 → projected ~10.65% of viewport height. `roomScreenInfo` for the fixture uses test-room outer bounds; for dungeons it spans the whole floor, so framing tests must use fixture mode.
- **HUD overlay** `#hud` is a native-resolution 2D canvas above `#game`; `pipeline.resize()` sizes it and sets the 2D transform to DPR. It is currently blank. HUD rendering belongs in T37; do not bake HUD text into WebGL.
- **Canvas pointer events:** `#hud` has `pointer-events: none`; `#game` is the visible canvas. Input listeners should be on `window`/`document` (T35).
- **Texture generation is deterministic** from `RNG(seed)`. `createTextureLibrary()` must run in a browser (canvas 2D).
- **VFX pools:** sparks 192, bone debris 64, wood 64, goo 56, coins 48, potions 12. `resetFloor()` deactivates/zeroes all pools and clears pickup views; call it on floor change after `pickups.clear()`.
- **`VfxSystem` kill coin counts:** bosses 8, slimes 2, others 4; `LootSystem` adds potions and chest loot. Chests emit `chestOpened` synchronously from `InteractableSystem.update`, and `LootSystem` spawns 9–14 coins + 1 potion immediately.
- **`EnemyView` is persistent** and removes views when target IDs disappear from `combat.targets`; `enemyView.enemies` must be updated to the new EnemySystem each floor (it is used for rim-distance to hero). It keeps template geometry across floors (intentional).
- **`CombatView` only handles dummy targets**; `EnemyView` handles all non-dummy targets including bosses. A target with `boss:true` uses boss view; other kinds fall back to skeleton view if unknown.
- **Hit flash overlay** is an additive white sphere per view; materials are cloned per view and disposed on removal for rim/ring/flash (not for boss/rat/slime eye/core shared materials).
- **`post.js` grain uses `floor(uTime*24)`** so screenshots at different times differ; sharpness tests turn grain off.
- **Performance at T30:** default floor has ~25 enemies (plus deep extras) and roughly 250+ draw calls; hero torch is the only shadow caster (512 cube). Enemy view uses merged templates, not per-bone meshes. T40 should profile and trim draw calls/shadow casters if needed.

## Testing-specific traps

- Real-time waits let rAF advance the game; enemies/traps can hit the hero and leave `hitPause` or change HP. Use synchronous `act('advance')` blocks for deterministic tests, and clear enemies + advance 0.2 s at the start of timing-sensitive default-dungeon tests.
- Default-dungeon hero start is the **start room center**, not `(0,0)`. In tests, get it from `telemetry().world.dungeon.rooms.find(r => r.role === 'start')`; placing at `(0,0)` lands in a wall/void corner and gets resolved elsewhere.
- `testPlaceHero` snaps the camera and cutaway, so it can change active lights; call `updateActiveLighting` is already inside it. `testMoveTorch` moves the hero so the torch lands at the requested x/z and snaps camera.
- `testSetHeroAnim` is a **pose override** for model tests: while active, the hero controller does not update and input is ignored; `testSetHeroAnim({action:'auto'})` or `act('move'/'attack'/'dodge'/'potion')` clears the override. `testPlaceHero` also clears it.
- `testSetHeroAnim` with x/z calls `heroController.setPosition` and snaps camera/cutaway; with no x/z it does not move the hero. Override frames still update `heroRig` only, not combat/physics.
- `testSpawnEnemy` updates `game.boss` immediately; after killing via real hits, `game.boss` becomes null on the next EnemySystem update.
- `testRemoveEnemy` deletes an enemy without kill/drop/slain side effects (use for setup isolation).
- `testSetEnemyCooldown({id,cooldown:99})` prevents a target from attacking during scripted combo tests.
- `testOpenAllDoors` opens/unlocks all doors and removes their colliders but does not clear chest/shrine colliders; path audits may still need care.
- Test specs tied to seeds: `enemy-test`, `trap-test`, `descent-test`, `boss-floor`, `run-test`, `deep-scale-test`, `death-test`, `loot-test`, `progression-test`, `template-a`, `slime-test`, `auto-descent`, `cutaway-test`, `floor-alpha/beta`, `audit-*`. Changing template RNG order or room planning changes these layouts.
- Boss tests spawn bosses in the fixture room via `testSpawnEnemy`; default boss-floor placement (key room) is tested in `descent.spec.js`.
- `testFloorPacing` returns `{fixture:false, depth, routeLength, travelSeconds, enemiesAlive, corridorPacks, combatSeconds, estimatedSeconds}` using `floor.enemies.getInfo()` (not `floor.enemies.aliveCount`, which does not exist).
- `act('descend')` returns `{ok:false, reason:'not-at-stairs'}` if called before `stairs.inside` is set (needs an interactables system step after teleport, and no pending hit-pause).

## Known gaps / intentional simplifications

- AI, human input, HUD, audio, and full theme art are not implemented yet (T31–T39).
- Theme palettes are mostly unused; enemy variety is per-room but not yet fully theme-specific beyond visuals scaling.
- Dungeons are trees (no loops) of 5–6 rectangular rooms with straight 2-wide corridors; no L-shaped corridors.
- Boss attack telegraphs are rings scaled to attack range, not exact cone/line sector meshes. View still shows a clear floor ring and weapon pose.
- The title/control hint is not drawn yet; `#hud` is blank. Do not add extra overlay text beyond the allowed list.
- `combat.shake` is presentation-decayed in the rAF frame (`decayShake`), not fixed-step; fixed-step tests see shake stay high until a frame runs.
- `PickupSystem` magnet movement ignores walls (coins/potions/key can be pulled through props); acceptable for pickup feel.
- Boss `charge` stops dashing once it hits the hero (`attackHitDone`), so it does not pass through the hero.
- Trap blade damage is triggered only when hero or a target is near the blade position at cooldown expiry; it is not a swept continuous hitbox.
- `testFloorPacing` is only an estimate; real floor time and 60 s showcase are verified once AI exists (T34/T36).
- Death card currently only sets game state/data; UI comes in T37.
