# `window.__game` API Reference

Installed once at boot by `src/test/api.js` as a frozen, non-enumerable object:

```js
window.__game = {
  state(),              // plain snapshot object
  act(name, args),      // { ok: true, result } | { ok: false, error }
  telemetry(),          // full read-only diagnostics snapshot
}
```

No other test/debug hooks are exposed in the page. Test helpers that alter state are explicitly prefixed `test*` and are intended only for scenario setup/verification; AI and `act` player actions use the real simulation paths and never teleport or bypass rules.

## URL parameters

- `?seed=<string>` — run seed (normalized string/number). Same seed + depth repeat the same layout, spawns, traps, and seeded AI variation.
- `?fixture=test-room` — loads the deterministic hand-built test room instead of a generated floor (no dungeon/interactables/enemies/traps; no cutaway).
- `?ai=0` — disables attract-mode AI for scripted tests. Default (no parameter or `ai=1`) runs the AI. The E2E helper `openFile`/`openTestRoom` appends `ai=0` unless `{ ai: true }`.

## `state()`

Returns a fresh object:

```js
{
  version,                    // game version string
  hero: { x, y, z, hp, maxHp, facing, action, vx, vz, potions,
          torchRadius, swordTier, torchTier, dead },
  depth, gold, slain,
  goal,                       // current AI goal: idle/clear/loot/explore/heal/unlock/shrine/descend
  mode,                       // "attract" | "player"
  gameState,                  // "playing" | "deathCard"
  runSeed, floorSeed,
  currentRoom,                // room id or null (0 for fixture)
  clearedRooms: [roomId, ...],
  enemiesAlive,
  boss: null | { id, kind, name, hp, maxHp, phase, enraged, alive, state,
                 attack, attackType, telegraphRadius, x, z },
  controlIdleSeconds,         // player idle timer; reaches 4s -> attract
  progressAge,                // seconds since last AI progress event (watchdog at 6)
  beats: { beatName: firstTimeSeconds, ... },
  deathCard: null | { depth, slain, timeLeft, total }, // total = 4
  lastToast: null | string,
  hasKey,
  hitPause,
  audioEnabled,
  time, tick,
}
```

## `act(name, args)`

Returns `{ ok: true, result }` or `{ ok: false, error }`. Unknown actions and invalid args return `{ ok: false, error: "..." }` rather than throwing to the caller.

### Player / system actions

| Action | Args | Notes |
| --- | --- | --- |
| `ping` | — | returns `"pong"` |
| `advance` | `{ seconds }` | runs `Math.round(seconds * 60)` fixed steps (0–3600s) synchronously; deterministic stepping |
| `move` | `{ x, z }` | sets normalized movement Intent (also works while mode is `player`; input system may overwrite while player keys/pointer are active) |
| `releaseMove` | — | zeros movement Intent |
| `interact` | — | sets `interactPressed` for the next step |
| `attack` | — | sets `attackPressed` for the next step |
| `dodge` | — | sets `dodgePressed` for the next step |
| `potion` | — | sets `potionPressed` for the next step |
| `descend` | — | descends only if standing in the stairs trigger; returns `{ ok:false, reason:'not-at-stairs' }` otherwise |
| `buy` | `{ track }` | `vitality` / `blade` / `torch`; same validation as shrine (`source:'api'`) |
| `takeOver` | — | sets mode `player` without an action; returns `{ mode, idleSeconds }` |
| `releaseControl` | — | returns to attract, clears Intent, resets the AI plan; returns `{ mode, goal }` |

### Test helpers (setup / inspection only)

| Action | Args | Purpose |
| --- | --- | --- |
| `testSetAIEnabled` | `{ enabled }` | enable/disable AI system (for scripted tests) |
| `testGiveKey` | `{ hasKey = true }` | set key flag |
| `testOpenAllDoors` | — | unlock/open every door, remove blockers |
| `testPlaceHero` | `{ x, z, facing?, snapCutaway? }` | teleport hero via collision resolve; resets hero action timers, snaps camera/lighting/cutaway |
| `testMoveTorch` | `{ x, z }` | moves hero so torch light lands at x/z |
| `testFindPath` | `{ from:{x,z}, to:{x,z}, allowPartial?, smooth?, allowHazards? }` | nav A* result (`points`, `cells`, `reached`, `length`, ...) |
| `testCheckPath` | `{ points, clearance? }` | collision-free and line-of-sight check for a polyline |
| `testWorldAt` | `{ x, z }` | floor/room/corridor/activeRooms at world position |
| `testTallWalls` | — | list of tall wall tiles |
| `testNavCell` | `{ x,z }` or `{ ix,iz }` | cell index, center, blocked, hazard, free, floor |
| `testAuditFloor` | — | start-room reachability to every room |
| `testFloorPacing` | — | route/travel/combat/estimatedSeconds estimate |
| `testSetActiveRoom` | `{ roomId }` | force lighting active room(s) (`null` for none) |
| `testSetPost` | `{ focusY, bandHalf, feather, maxBlur, depthThreshold, exposure, vignette, grain, ditherLevels, blurEnabled, ditherEnabled }` | post-process tuning override |
| `testSetHeroAnim` | `{ action: 'idle'|'walk'|'roll'|'flinch'|'auto', speed, facing, x, z, moveX, moveZ }` | pose override for model tests (`auto` clears override; movement/attack/dodge/potion clear it) |
| `testSpawnDummy` | `{ x, z, hp }` | spawn training dummy |
| `testClearDummies` | — | remove dummies |
| `testDamageHero` | `{ amount, fromX?, fromZ? }` | apply real hero damage (respects i-frames/invuln) |
| `testSetTrapsEnabled` | `{ enabled }` | enable/disable traps for the current floor |
| `testSetHeroHp` | `{ hp }` | set hp clamped 0..maxHp (does not emit `heroDied` at 0) |
| `testSetGold` | `{ gold }` | set gold |
| `testSpawnCoins` | `{ x, z, count }` | spawn collectible coins |
| `testSpawnPotion` | `{ x, z }` | spawn collectible potion |
| `testClearPickups` | — | clear coins/potions/key |
| `testSpawnDebris` | `{ kind, x, z, count }` | spawn bone/wood/goo debris VFX |
| `testSpawnEnemy` | `{ kind, x, z, hp?, attackCooldown?, roomId?, facing? }` | spawn skeleton/rat/slime/boss; updates `state().boss` |
| `testSetEnemyHp` | `{ id?, index?, hp }` | set enemy hp (setting 0 marks dead directly; does not emit `kill`/drops) |
| `testClearEnemies` | — | remove all enemies and clear boss |
| `testRemoveEnemy` | `{ id }` | remove one enemy without drops/kill events |
| `testSetEnemyCooldown` | `{ id, cooldown }` | set enemy attack cooldown |
| `testPointFree` | `{ x, z, r }` | collision circle free check |
| `testBossForDepth` | `{ depth }` | `{ depth, kind, name }` for boss schedule (every 3rd depth) |
| `testSetTorchTier` | `{ tier }` | set torch tier + light power |
| `testTriggerTrap` | `{ index }` | trigger trap damage check at that index |

### Deterministic event helpers / stepping

- Most tests run synchronously inside one `page.evaluate`: set up with `test*`, then call `act('advance', { seconds })` in fixed-step chunks and read `state()`/`telemetry()`.
- Hit-pause freezes all fixed systems; `advance` still counts ticks/time. Allow ~0.1–0.2s after a hit before expecting the next action/trigger.
- `testPlaceHero` clears hero action timers and snaps camera/lighting/cutaway, but does **not** clear `hitPause` or AI state; disable AI with `testSetAIEnabled({enabled:false})` for fully scripted tests.
- Test helpers that set hp to zero (`testSetHeroHp({hp:0})`, `testSetEnemyHp({hp:0})`) bypass normal death/drop events; use real damage/traps/attacks when testing death, kills, or key drops.

## `telemetry()`

Top-level keys (all computed fresh, read-only):

| Key | Contents |
| --- | --- |
| `tick`, `time`, `mode`, `gameState`, `runSeed`, `actionCount`, `systemCount`, `listeners` | core Game telemetry |
| `render` | renderer `'webgl2'`, CSS/backing sizes, DPR, target size/scale/type/filters, depth texture, post info, camera info, `stats: { drawCalls, triangles, points, lines }` |
| `assets` | `{ textures, materials }` cache counts |
| `room` | `{ staticMeshes, staticTriangles, propCount, colliders }` |
| `lighting` | active room(s), light counts, flame/cold kinds, `flameTint`, shadow info, `adaptiveLevel`, embers/dust, ambient `{intensity, baseIntensity, sky, tint, scale, mood}`, torch `{x,y,z,intensity,color,distance,decay,tier,power,attached,castsShadow}`, `fog:false`, `bloom:false` |
| `hero` | model/animation info, projected screen fraction/position, room screen bounds |
| `camera` | orthographic camera info, follow state/bounds, focus |
| `movement` | hero controller info: position/velocity/speed/action/attack/dodge/drink/cooldowns/invulnerability/combo damages |
| `intent` | current Intent object (`moveX, moveZ, attackPressed, dodgePressed, potionPressed, interactPressed, preferredUpgrade`) |
| `navigation` | grid size, walkable/blocked/hazard counts, last A* query |
| `world` | fixture flag, floor seed, theme id + `themeData` (palette/decay/dressing), active/current room/corridor, dungeon summary, room plans, cutaway info |
| `interactables` | doors (locked/state/openProgress/blocking), chests, stairs, shrine, event counts |
| `combat` | targets, counts, hit/blocked/kill counts, `comboCounts`, `lastHit`, shake, hitPause |
| `enemies` | count/alive/aggro, state histogram, full per-enemy info (id/kind/hp/state/telegraph/room/keyGuardian/boss/...), eventCounts |
| `traps` | traps list (kind/state/angle/blade position/hits), eventCounts, hazardCells |
| `pickups` | coins/potions/key lists and counts, collection totals |
| `loot` | loot event counts, last drop |
| `progression` | levels, next costs, max levels, tracks, purchases, lastPurchase, gold |
| `vfx` | arc/trail/spark/debris/coin/potion/key state and capacities |
| `ai` | enabled/active, goal/reason/key, target, progressAge/maxProgressAge, watchdog/stuck/oscillation counts, path info, blacklist, visitedRooms, currentRoom, lastProgressEvent, lastBranch, lastIntent, lastCombatDebug, preferredUpgrade, attack/combo/dodge/potion/trap counters |
| `input` | mode, idleSeconds, held keys, pointerActive, gamepadSuppressed, handover/resume/gesture counts, lastSource, idleReturnSeconds |
| `hud` | font/layout/integerScale, hearts, stats lines, title visible/time, boss, toast + toastQueue, lowHealth, deathCard, soundHintVisible, visibleText, allowedTextOnly |
| `audio` | supported/created/enabled/contextState, masterGain, compressor, loops, active/max/total voices, throttled, errors, soundCounts, recent voices (gain/duration), last sound/gain/duration |
| `perf` | frames, avgFrameMs, fps, maxFrameMs, adaptiveLevel, lowFpsTime, budget `{ drawCalls: 240, triangles: 120000 }` |
| `feel` | tuning constants: combo steps, dodge, hurt, potion, torch recoil radius/tier |

## Events (EventBus)

Simulation and presentation communicate through `game.events` (`on/once/off/emit`). Useful events for tests/audio/HUD:

- Movement/hero: `footstep`, `dodge`, `heroHit`, `heroDied`, `handover`, `attractResumed`, `userGesture`, `audioEnabled`.
- Combat: `hit`, `blocked`, `guardBroken`, `swingHit`, `swingMiss`, `kill`, `torchSweep`, `torchRecoil`.
- Enemies/bosses: `enemySpawned`, `enemyAggro`, `enemyWindup`, `enemySwing`, `slimeHop`, `slimeSplit`, `bossWindup`, `bossPhase`.
- Loot/interactions: `coinCollected`, `potionCollected`, `potionDrunk`, `potionHealed`, `chestOpened`, `chestLooted`, `keySpawned`, `keyCollected`, `keyDropped`, `doorOpened`, `doorUnlocked`, `doorLocked`, `stairsReached`, `shrineReached`, `shrineInteract`, `upgradePurchased`, `purchaseFailed`, `trapTriggered`, `floorChanged`, `runStarted`.

## Beats

`state().beats` records the first time (seconds) each mechanic occurs in a run: `fight`, `damage`, `kill`, `combo`, `dodge`, `torchRecoil`, `pickup`, `coin`, `chest`, `potion`, `potionDrunk`, `key`, `unlock`, `shrine`, `purchase`, `descend`, `boss`, `death`, `restart`. Beats reset on `runStarted` (fresh run), not on floor changes. The first-floor showcase targets all core beats (fight/damage/combo/dodge/torch recoil/pickup/chest/potion/drink/key/unlock/purchase/descend) within roughly 60–75 seconds.
