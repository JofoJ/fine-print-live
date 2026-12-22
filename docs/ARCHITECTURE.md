# Architecture (as built at T30)

## Build and runtime shape

- `scripts/build.mjs` bundles `src/main.js` with esbuild (IIFE, browser, minified, Three.js bundled) and inlines JS + `src/styles.css` into `src/index.html`, writing root `torchlight-depths.html`.
- Browser boot: `src/main.js` creates persistent objects and systems, then calls `loadFixtureFloor()` or `loadDungeonFloor(1)` and starts `requestAnimationFrame`.
- `window.__game` is installed by `src/test/api.js`: `{ state(), act(name, args), telemetry() }`. `Game.telemetry()` merges a provider set by `main.js`.
- `Game` (`src/game/game.js`) owns clock/tick (`60 Hz`), seed, event bus, action registry, fixed systems, `hero` mirror, `gold`, `slain`, `depth`, `hasKey`, `hitPause`, `deathCard`, `mode`, `gameState`, `boss`.
- Fixed step: `Game.step()` increments tick/time; if `hitPause > 0` it decrements and returns without running systems. Otherwise it runs systems in registration order then emits `tick`.
- Presentation loop (`main.js: frame`): accumulator steps → sync views (`interactableView`, `combatView`, `enemyView`, `trapView`) → optional demo-pose override → active-room lighting update → cutaway update → camera follow → post focus Y → shake offset → lighting update → pipeline render.

## Persistent vs per-floor state

Persistent across floor changes (created once in `main.js`):
- `game`, `pipeline`, `textureLibrary`, `materials`
- `lighting` (torch rig attached to hero; rooms are reset per floor)
- `heroRig`, `collision` (CollisionWorld; bounds/colliders replaced per floor), `combat`, `combatView`
- `heroController` (stats/upgrades persist), `pickups`, `loot`, `vfx`, `progression`
- `enemyView` (its `enemies` reference is swapped per floor), `cameraFollow`
- `heroDemo` (test pose override), test API and actions.

Per-floor state lives in `let floor = { ... }`:
- `fixture`, `depth`, `dungeon`, `plans` (Map roomId → plan), `worldGroup`, `cutaway`
- `roomScreenBounds`, `navGrid`, `interactables`, `enemies`, `traps`, `lightsByRoom`
- `activeRoomIdsFor(x,z)`, `lastActiveRoomKey`, `stairsHold`, `worldStats`.

Functions:
- `clearFloorObjects()`: removes world group, disposes interactable/trap views, `floor.enemies.dispose()`, clears `enemyView.enemies`, `lighting.resetRooms()`, `pickups.clear()`, `vfx.resetFloor()`, `combat.targets.clear()`, `collision.clear()`, hitPause=0.
- `loadFixtureFloor()`: builds `createTestRoom`, nav grid, test lighting room, fixture interactables (no doors/chests), empty enemies/traps, no cutaway.
- `loadDungeonFloor(depth)`: derive seed `deriveSeed(game.runSeed, 'floor', depth)` → `generateDungeon` → `buildDungeonWorld` → collision/nav → lights + depth mood → interactables/view → enemies + populateFloor → traps/view → reset hero/camera/cutaway/active rooms → emits `floorChanged`.
- `descendFloor()`: only when not fixture; loads `depth + 1`, returns `{ok, depth, floorSeed}`.
- `startNewRun()`: new random `runSeed`, resets gold/slain/depth/key/potions/hitPause, `progression.reset()`, clears pickups/vfx/combat stats, loads floor 1, emits `runStarted`.
- `resetHeroForFloor(start)`: dead=false, hp=maxHp, sync potions, clears drink/flinch/invuln/intent, `setPosition`, camera snap, sync.

**Rule:** persistent systems/actions must always read floor-specific things through `floor.*`; never keep a reference to an old floor's enemies/interactables/navGrid across descent.

## Fixed system order (persistent wrappers in `main.js`)

1. Hero: skips unless `game.gameState === 'playing'`; skips when `heroDemo.override`; syncs `heroController.potions` from `game.hero.potions`, updates hero, writes potions back, `syncGameHero()`, clears attack/dodge/potion edge flags.
2. `combat.update(dt,time)`: dummy/enemy knockback integration, hitFlash/stagger decay, dead timers (targets in `combat.targets`).
3. Floor enemies: `floor.enemies.update(dt,time)`; `game.boss = floor.enemies.getBossInfo()`.
4. Floor traps: `floor.traps.update(dt,time)`; `syncGameHero()`.
5. Pickups: `pickups.update(dt,time,{x,z})` (coins, potions, key).
6. VFX: `vfx.update(dt,time,heroController)` (arc, torch trail, sparks, debris, pickup views).
7. Floor interactables: `floor.interactables.update(...)`; clears `interactPressed`; if standing on stairs for ≥0.5 s calls `descendFloor()`.
8. Death timer: only when `gameState === 'deathCard'`; decrements `deathCard.timeLeft`, calls `startNewRun()` at 0.

Systems 3, 4, 7 are guarded by `game.gameState === 'playing'`.

## Core modules

### `src/core/`
- `rng.js`: `hashSeed`, `normalizeSeed`, `deriveSeed`, `randomSeed`, `RNG` (`next/float/int/chance/pick/shuffle/fork`).
- `events.js`: `EventBus` (`on/once/off/emit/listenerCount/clear`).
- `intent.js`: `createIntent`, `clearIntent`, `copyIntent`, `normalizeMove`, `clampMoveAxis`.
- `loop.js`: `createAccumulator` (step 1/60, max frame delta 0.1, max 8 steps, drops backlog), `FIXED_STEP`.

### `src/world/`
- `collision.js`: `CollisionWorld` (`add/addMany/remove/clear/setBounds/resolveCircle/isFree`), `circleVsBox`, `circleVsCircle`. Boxes support yaw rotation. `resolveCircle` returns contacts with normals used for sliding. Exact surface contact is free (`depth <= 1e-7`).
- `navigation.js`: `NavGrid` (A* 8-neighbor no corner cutting, hazard costs, collision/hazard-checked supercover `lineOfSight`, string pulling, nearest-walkable snap, `setBlocked`, `setHazard`, `lastQuery`). `findPath` options: `allowPartial`, `smooth`, `allowHazards`, `clearance`.
- `dungeon.js`: seeded generator. 5–6 rooms, tree of straight 2-tile corridors (gap 3–5), roles `start/key/exit/combat`, templates `start/cells/key/stair/combat`, doors (correctly mapped to actual corridor-end rooms), wall tile ring, `floorMap`/`wallSet`, bounds, validation, summaries, `floorAtWorld`, `roomAtWorld`, `corridorAtWorld`, `activeRoomsAt`.
- `templates.js`: pure room plans from `planRoom(room, dungeon)`. Produces `torchSpots` (2–4), `coldAccent`, `props` (pillar/crate/barrel/cell/banner/cobweb/puddle/bones/rubble), `spawnSlots` (≥4), `chestSlots`, `trapSlots`, `shrineSlot`, `stairsSlot`, `keySlot`. Doorway clearance and occupied-radius logic; blade traps reserve 1.8 radius so spawns/chests stay out of the sweep.
- `themes.js`: `THEMES` (oldHalls/floodedCells/boneCrypt/emberForge) and `themeForDepth(depth)` (1–2 old, 3–5 flooded, 6–8 bone, 9–11 forge, cycles; adds `cycle`, `darker`, `colder`, `crowded`). Visual palettes are mostly unused until T31.

### `src/game/`
- `heroController.js`: `HERO_MOVE`, `COMBO_STEPS` (3 steps: slash/backhand/finisher; windup/active/recovery, range, arcHalf, knockback, hitPause, shake, lunge), `DODGE` (0.36 s, i-frames 0.03–0.27, cooldown 0.55), `HURT` (invuln 0.7, flinch 0.26), `POTION` (0.45 s, heal 2, cap 3). Methods: `update`, `setPosition`, `takeDamage`, `isInvulnerable`, `getTorchRecoilRadius`, `setTorchTier`, `setSwordTier`, `getComboDamage(s)`, `getComboDamages`, `getInfo`. `onTorchSweep(payload)` callback is wired to `EnemySystem.applyTorchRecoil`.
  - Damage formula: base `[1,1,2]` + `floor(swordTier * (step===2 ? 1.5 : 1))`.
  - Torch recoil radius: `1.55 + 0.35 * torchTier`; dodge sweep uses ×0.92.
  - `drink` consumes a potion at start, heals at end, is cancelled by damage.
  - `update` order: timers → dead → drink → flinch → dodge → attack → normal movement/inputs (potion → dodge → attack).
- `combat.js`: `CombatSystem` with `targets` Map (dummies, enemies, bosses), `spawnDummy`, `applySwing`, `update`, `decayShake`, `getShakeOffset`, `getInfo`.
  - `applySwing` supports arc/full-circle (`arcHalf = Math.PI`), `bypassGuard`, target `onIncomingHit` hook. Hook may return `{blocked:true}`, `{blocked:false, guardBroken:true, damage}`, or null. Blocked hits emit `blocked`, cost a small pause/shake, do no damage. Damaging hits set `hitFlash`, `stagger`, knockback, emit `hit`/`kill`.
  - `triggerPauseAndShake(hitPause, shake)` calls `game.triggerHitPause` and raises `combat.shake`.
- `enemies.js`: `EnemySystem`, configs (`SKELETON_CONFIG`, `RAT_CONFIG`, `SLIME_CONFIG`, `BOSS_CONFIGS`, `BOSS_ORDER`), `bossKindForDepth(depth)`, `depthScaling(depth)`.
  - Target kinds: `skeleton`, `rat`, `slime` (size big/small), `bone-colossus`, `flood-warden`, `forge-tyrant`. All live in `combat.targets`; EnemySystem keeps its own `enemies` Map of the same objects.
  - Shared fields: hp/maxHp, alive, vx/vz (knockback via CombatSystem), hitFlash, stagger, deadTimer, facing, state/stateTime, attackCooldown, aggro, guarding, roomId, keyGuardian, boss, damageBonus, path/repath fields, telegraph/swingProgress.
  - Skeleton: chase → windup 0.55 → swing 0.16 → recover 0.55; frontal light hits blocked in idle/chase, heavy finisher breaks guard (`guardBrokenTimer=1.2`, stagger); flank/rear hits land. Turn rate 4.0, guard arc 0.6π.
  - Rat: circle/orbit at 1.75–2.35 → windup 0.28 → dash 8.0 with contact bite → retreat 0.5 → circle. Cower timer after torch recoil.
  - Slime: hop bursts (`hopTime`/`hopTimer`), windup 0.45 → slam → recover; first strike on a big slime queues two small slimes in `pendingSpawns` and forces parent hp to die; small slimes never split.
  - Bosses: chase to attack range, cycle three attacks (`attack` on enemy), windup telegraph with `telegraphRadius/telegraphType`, swing (radial/cone/charge contact), recover; enraged at ≤50% HP (windup ×0.8, cooldown ×0.72, recover ×0.8); boss ignores stagger; Flood Warden `tide-slam` queues two small slimes; Forge Tyrant `charge` dashes `lunge/swing` and only hits on contact. Boss damage = attack.damage + damageBonus. `getBossInfo()` powers HUD/state.
  - `populateFloor()`: per room skeleton + rats + slime (start: skeleton + 1 rat), extras by depth, key guardian skeleton +2 hp on non-boss floors, boss in **key room** on boss floors; corridor rat packs in ≥60% of corridors. `pendingSpawns` processed at start of update.
  - `applyTorchRecoil({x,z,radius,force,source})`: only rats/slimes; adds velocity, stagger 0.35, cowerTimer 0.75, cooldown ≥0.65; increments `eventCounts.torchRecoil`; ignores skeletons/bosses.
  - `keyDropped` is emitted from the `kill` listener when target has `keyGuardian` or `boss`.
  - `dispose()` removes event listeners and clears enemies/pending spawns.
- `interactables.js`: `InteractableSystem` (doors, chests, stairs, shrine; fixture mode has none). Doors: wooden auto-open within 1.35 (or interact within 2.2); locked exit door unlocks within 1.5 if `hasKey` else emits `doorLocked` with 2 s cooldown; opens over 0.35 s; collider removed at opening start. Chests open with `interactPressed` within 1.7; emit `chestOpened`. Stairs/shrine set `inside` and emit on entry; shrine interact emits `shrineInteract`. `openAllDoors()` test helper.
- `traps.js`: `TrapSystem`, `TRAP_CONFIG`. Spikes cycle 2.2 s (safe <1.25, warning 1.25–1.7, active 1.7–2.05, retract), trigger once on entering active. Blade: `angle = sin((t+phase)*1.9)*1.05 + rotation`, tip at armLength 1.25, hit radius 0.55, cooldown 0.55. `triggerTrap` damages hero via `heroController.takeDamage` if in radius (i-frames respected, blocked counted) and monsters via `combat.applySwing` full circle with `bypassGuard: true`; both can die. Adds nav hazard cost 8 around spikes (1.0) / blades (1.95). `enabled` flag + `testSetTrapsEnabled`.
- `pickups.js`: `PickupSystem`. Coins (cap 48, scatter/bounce, magnet radius 3.2 after age 0.2, collect <0.5 → `game.gold += value`), potions (cap 12, magnet 2.4, collect <0.55 if potions < 3 → `game.hero.potions++`), key (`spawnKey`, collect within 1.15 → `game.hasKey = true`, emit `keyCollected`). `clear()` also clears key. Getters `coinCount`, `potionCount`.
- `loot.js`: `LootSystem` listens to events. `kill` → potion chance table (`skeleton .14`, `slime .12`, `rat .05`, bosses 1, dummy 0). `chestOpened` → 9–14 coins + 1 potion via PickupSystem. Coin drops from kills are spawned separately by Vfx on `kill`.
- `progression.js`: `UPGRADE_TRACKS` costs: vitality `[25,45,70]`, blade `[20,40,65]`, torch `[20,35,55]`, max level 3. `buy(track,{source,free})` validates track/level/gold, deducts, applies (vitality +1 maxHp/heal 1; blade `setSwordTier`; torch `setTorchTier` + `lighting.setTorchPower`), emits `upgradePurchased`/`purchaseFailed`. `autoBuy` priority blade → torch → vitality, triggered by `shrineInteract`. `reset()` clears levels and hero/lighting upgrades. `getInfo()`.

### `src/render/`
- `pipeline.js`: `RenderPipeline` (WebGL2, PCFShadowMap, shadow map enabled, half-res scene target with nearest filters + depth texture, full-screen post pass, HUD overlay sizing, `getInfo` telemetry). Constants `TARGET_SCALE 0.5`, max 1280×720, min 160×90, DPR cap 2.
- `camera.js`: `IsoCamera`, `ISO_DIRECTION (12,16,12)`, `DEFAULT_VIEW_HEIGHT 11.2`, orthographic.
- `cameraFollow.js`: `CameraFollow` (smooth damped XZ follow, look-ahead, bounds clamp), `projectWorldToUv`.
- `post.js`: `POST_DEFAULTS` focusY .5, bandHalf .36, feather .16, maxBlur 2.4, depthThreshold .65, exposure 1.24, vignette .3, grain .022, ditherLevels 64, blurEnabled/ditherEnabled. Depth-aware 12-tap tilt-shift only outside the band, ACES, warm/cool grade, vignette, Bayer 4×4 dither, animated grain.
- `textures.js`: procedural canvas textures (stoneWall, flagstone, wood, iron, cloth, cloakCloth, puddle + bump maps, noise, flame, glint, ember, cobweb, runeSigil). `createTextureLibrary()`.
- `materials.js`: cached `MeshStandardMaterial` (`get`), basic (`getBasic`), sprite (`getSprite`); definitions `MESH_DEFINITIONS`, `BASIC_DEFINITIONS`, `SPRITE_DEFINITIONS`. Shared materials: do not mutate unless intentional.
- `geometry.js`: `StaticMeshBuilder` merges geometry by material/shadow/renderOrder into static meshes.
- `props.js`: prop builders (pillar, crate, barrel, banner, cell bars, rubble, cobweb, bones, puddle, brazier, wall torch fixture, floor slab, wall block) returning collider descriptors where relevant.
- `testRoom.js`: fixture room (`?fixture=test-room`) with userData colliders/bounds/walkable/cameraBounds/flameSlots/coldAccents.
- `dungeonRenderer.js`: builds floor slabs, low wall bases for all walls, tall wall list for `WallCutaway`, per-room plans → props/braziers/runes, guarantees at least one blade and one spike slot per floor. Returns group, colliders, lightsByRoom, plans, cutaway, bounds, cameraBounds, start, planSummaries.
- `cutaway.js`: pure `wallOccludesHero` + `WallCutaway` InstancedMesh tall extensions/caps; cuts walls in front of hero within `focusHalfWidth 6.2`, `forwardMin -0.75`, `forwardMax 7.0`, speed 9/s. `update(heroX, heroZ, dt, {snap})`; `getInfo()` includes cut wall indices.
- `lighting.js`: `LightingRig`; `TORCH_CONFIG` (color `0xffa24c`, intensity 58, distance 15, decay 2, lightOffsetY -0.5, shadow map 512), `FLAME_CONFIG` (color `0xffa54b`, intensity 19, distance 8.5), `AMBIENT_CONFIG` (sky `0x8299c2`, ground `0x20232d`, intensity .95). Methods: `addRoom`, `setActiveRooms`, `setActiveRoom`, `resetRooms`, `setDepthMood`, `setTorchPower`, `attachTorchTo`, `getTorchPosition`, `update`, `getInfo`. Torch intensity = `58 * flicker^1.55 * (1 + tier*0.16)`; flame sprite color/scale currently fixed except energy by tier.
- `heroRig.js`: procedural hero; `group`, `rollPivot`, `body`, limbs, `torchAnchor`, `sword`, `swordAura`, `swordTip`; `update(dt,time,anim)` supports actions `idle/walk/roll/flinch/attack` (attack uses `attackIndex`, `attackProgress`), `walkPhase`, `swordTier`; `getInfo()` includes pose/swordTier.
- `particles.js`: `ParticleCloud` custom GLSL3 point cloud (position/color/size/alpha, `uPointScale`, one draw call).
- `vfx.js`: `VfxSystem` owns sword arc, torch sweep trail, spark cloud (192), debris pools (`bone` 64, `wood` 64, `goo` 56, persistent 15–25 s), instanced coins (48)/potion bottles+corks (12), key group. Listens to `hit`, `torchSweep`, `kill` (spawns debris + kill coins; bosses 8 coins, slime 2, others 4). `resetFloor()`.
- `combatView.js`: dummy views + hit flash.
- `enemyView.js`: merged template geometry + per-enemy view for skeleton/rat/slime and three boss palettes. Eyes, rim sprite, telegraph ring, flash overlay, attack/weapon poses, key guardian gold rim/scale 1.14. `sync(time)` creates/removes views from `combat.targets`; persistent instance whose `enemies` ref is swapped per floor.
- `interactableView.js`: door panels/locks, chests/lids, stairs, shrine (orb + blue point light); `sync()`, `dispose()`.
- `trapView.js`: spike plates + warning ring, pendulum blades; `sync(time)`, `dispose()`.
- `lighting.js` room flame sprites/materials are cloned per flame; `resetRooms()` disposes them.

### `src/main.js` key functions/actions
- `syncGameHero()`, `clearFloorObjects()`, `resetHeroForFloor()`, `loadFixtureFloor()`, `loadDungeonFloor()`, `descendFloor()`, `startNewRun()`, `updateActiveLighting()`.
- Events subscribed in main: `kill` (game.slain++ for non-dummy), `keyDropped` (pickups.spawnKey if none), `heroDied` (enter deathCard if playing).
- `window.__game.act` actions (all return `{ok,result|error}`):
  `move`, `releaseMove`, `interact`, `attack`, `dodge`, `potion`, `descend`, `buy`, `testGiveKey`, `testOpenAllDoors`, `testPlaceHero`, `testMoveTorch`, `testFindPath`, `testCheckPath`, `testWorldAt`, `testTallWalls`, `testNavCell`, `testAuditFloor`, `testFloorPacing`, `testSetActiveRoom`, `testSetPost`, `testSetHeroAnim`, `testSpawnDummy`, `testClearDummies`, `testDamageHero`, `testSetTrapsEnabled`, `testSetHeroHp`, `testSetGold`, `testSpawnCoins`, `testSpawnPotion`, `testClearPickups`, `testSpawnDebris`, `testSpawnEnemy`, `testSetEnemyHp`, `testClearEnemies`, `testRemoveEnemy`, `testSetEnemyCooldown`, `testPointFree`, `testBossForDepth`, `testSetTorchTier`, `testTriggerTrap`.
- Telemetry keys: `render`, `assets`, `room`, `lighting`, `hero`, `camera`, `movement`, `intent`, `navigation`, `world`, `interactables`, `combat`, `pickups`, `vfx`, `enemies`, `traps`, `loot`, `progression`, `feel`. `state()` keys: `version, hero, depth, gold, slain, goal, mode, gameState, runSeed, floorSeed, currentRoom, clearedRooms, enemiesAlive, boss, controlIdleSeconds, progressAge, beats, deathCard, lastToast, hasKey, hitPause, audioEnabled, time, tick`.

## Gameplay numbers / formulas (current)

- Hero max speed 3.8, radius 0.26, acceleration 28, deceleration 34.
- Combo damage `[1,1,2]` + sword tier bonus; combo durations: slash 0.37 s, backhand 0.38 s, finisher 0.53 s; heavy finisher breaks skeleton guard.
- Dodge: 0.36 s, speed 7.6 → endSpeed 1.1, i-frames 0.03–0.27, cooldown 0.55.
- Hurt: invuln 0.7 s, flinch 0.26 s, knockback 2.6.
- Potion: 0.45 s commitment, heals 2, carry cap 3, one potion per drink.
- Coins: cap 48; potions: cap 12; key: one at a time.
- Torch light: 58 intensity, distance 15, decay 2; torch power `1 + 0.16*tier`.
- Depth mood: `darker = min(0.22, (depth-1)*0.008) + theme.darker`, `colder = min(0.2, (depth-1)*0.006) + theme.colder`; hemisphere intensity `0.95*(1 - min(0.35,darker)*0.55)`, sky lerps toward `0x5c7cc0`.
- Boss HP: 16 / 20 / 24 + `bossHpBonus` (4 per 3 depths beyond 3). Boss every 3rd depth; rotation order Bone Colossus → Flood Warden → Forge Tyrant.
