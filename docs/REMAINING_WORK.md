# Remaining Work — T31 to T42 (implementation hints)

Authoritative task scope/gates are in [TASKS.md](../TASKS.md). This file records concrete hooks in the current code and the intended approach so work can resume quickly.

---

## T31 — Theme dressing: flooded cells, bone crypt, ember forge

**Goal:** each theme visibly changes stone/floor/props/light colour and gets darker/colder/more crowded with depth, while warm pools and readability stay generous.

Current hooks:
- `themeForDepth(depth)` in `src/world/themes.js` returns `{ id, name, stoneTint, floorTint, ambientTint, flameTint, coldTint, depth, cycle, darker, colder, crowded }`.
- `dungeon.theme` is available in `buildDungeonWorld` and `loadDungeonFloor`.
- `lighting.addRoom(roomId, {flameSlots, coldAccents})` accepts only slots/accents; `coldAccent.color` already uses `dungeon.theme.coldTint`. Flame colour, flame sprite colour, and room light colour are currently fixed (`FLAME_CONFIG.color`, `createFlameVisual` hard-coded).
- `materials` are shared and cached. Do not mutate shared `stoneWall/flagstone/iron/blade` materials; make theme variants or clone materials/textures.
- `templates.js` has room props and plan types; `dungeonRenderer.js` executes them. Good places to add theme-specific props: more puddles/bars in flooded cells, more bones/sarcophagi/candles in bone crypt, grates/coals/embers/anvils in ember forge. Keep colliders clear of doors/centre and re-run `testAuditFloor` across seeds.
- `templates.js` guarantees 2–4 braziers per room via `torchSpots`; plan already uses `cold` flag for a rune accent.
- Current enemy mix per room is skeleton + rats + slime; theme-specific mix could vary (`skeleton`/`rat`/`slime` counts) without breaking T19/T20/T21 population tests if every room keeps a skeleton and a rat, and non-start rooms have slimes or equivalent. Check tests before changing.

Suggested implementation:
1. Extend `buildDungeonWorld` to choose material names per theme (e.g. `stoneWallFlooded`, `flagstoneFlooded`, etc.) or add per-theme tinted material variants in `materials.js`/`textures.js`. Keep `materials.size` and texture counts at least the current values.
2. Pass `flameTint` (and maybe ambient tint) into `LightingRig.addRoom` / `setThemeMood`, and use it in `createFlameVisual` materials and `FLAME_CONFIG` light colour. `LightingRig.resetRooms` should still dispose cloned materials.
3. Add theme-specific prop placement (puddles, cobwebs, bones, banners, forge coals, etc.) and optional cold accents (moon shaft for flooded cells, blue-green rune for crypt, warm-orange forge glow for forge). Avoid fog/bloom.
4. Add tests/screenshots for depths 3/6/9/12 (e.g. use `testPlaceHero`/descend or add a `testLoadDepth` helper) and verify `theme`, `lighting.ambient.mood`, flame colours, and readability. Update T31 checkbox and commit.

**Pitfall:** many specs use fixed seeds and exact counts; reordering `planRoom` RNG calls or changing occupied radii can break `templates.test`, `run.spec`, `descent.spec`. Re-run them.

---

## T32 — AI core: goal navigation, path following, watchdog

Current hooks:
- `Game.intent` is the single input path consumed by the hero system. An AI controller should write `game.intent` each fixed step **before** the hero system runs, or use a persistent AI system registered before the hero system. Do not move/teleport hero or mutate combat directly.
- `heroController` exposes position, velocity, facing, action, attack/dodge states, potion count, `getInfo()`.
- `floor.navGrid.findPath({x,z},{x,z},{allowPartial,smooth,allowHazards})`; `lineOfSight`; hazard costs from traps.
- `floor.interactables` exposes doors/chests/stairs/shrine; doors auto-open at 1.35 (locked at 1.5 if hasKey), chests open via `interactPressed` within 1.7, stairs trigger inside 1.0, shrine inside 1.35 / interact 1.9.
- `floor.enemies` exposes all enemies/bosses; `floor.dungeon` has rooms, roles, graph, doors.
- `game.mode` should remain `attract` while AI controls. `state().goal` should be a stable string name.
- `game.events` emits `hit`, `kill`, `coinCollected`, `potionCollected`, `keyCollected`, `keySpawned`, `chestOpened`, `chestLooted`, `doorOpened`, `doorUnlocked`, `doorLocked`, `stairsReached`, `shrineReached`, `floorChanged`, `runStarted`, `heroDied`.

Suggested approach:
- New `src/game/ai.js` (or `src/ai/`): `AIController` with seeded `RNG(deriveSeed(runSeed,'ai',...))`, `update(dt,time)` writes Intent. Register it in main as a system **before** hero system (or call from hero system when `mode==='attract'` and `gameState==='playing'`).
- Goal priority: heal/retreat → fight most dangerous enemy in current room → loot key/chests/potions → unlock locked door → shrine purchase → descend → explore next unvisited room via room graph.
- Path following: A* to target, follow waypoints with look-ahead, line-of-sight re-plan; local avoidance of enemies/props; doors handled as targets/auto-open; stairs descend via `act('descend')` or simply standing on stairs (auto after 0.5 s).
- Watchdog: progress events (damage/kill, pickup, chest, key, unlock, purchase, new room, descend) reset `progressAge`; if >6 s choose a new goal/blacklist target temporarily. Anti-oscillation: remember last target/goal and time; blacklist goals/targets for a few seconds; sidestep on stuck detection.
- Expose `state().goal` (and `beats` for T34). Use `game.beats` object already present in state.
- Tests: run without input from page load; hero moves/fights/kills within ~10 s; no teleports (positions only change via physics); watchdog fires after artificially blocking progress; no long stalls.

---

## T33 — AI combat policy

- Use `heroController` facing/attack/dodge inputs only. Helpers:
  - Target scoring: boss > key guardian > skeleton > slime > rats; distance weighting; low-health retreat.
  - Combo: press attack when within first-hit range and facing target; re-press during recovery to chain (attack buffer `queued`), dodge when telegraphs fire (`enemy.state==='windup'` / `telegraph>0`, boss attack names/types from `enemies.getInfo()`), avoid trading into skeleton guard.
  - Skeleton: bait wind-up, dodge/step around, then attack; heavy third hit breaks guard.
  - Rats: face pack, use wide swings and torch recoil (sword/dodge sweeps automatically recoil rats/slimes); don't get surrounded.
  - Slimes: strike big slimes then clear small splitlings; torch recoil interrupts.
  - Boss: dodge telegraphed radial/cone/charge attacks (move away from telegraphRadius, dodge through charge), punish recovery; heal during phase transitions.
  - Potions: when `hero.hp` low and potions > 0, retreat then set `potionPressed`.
- `testDamageHero`/`testSetHeroHp` are test-only; AI must never call them.

---

## T34 — AI economy, floor flow, first-minute showcase

- Buy upgrades at shrine via `progression.buy(track, {source:'ai'})` / `act('buy')` only when near shrine (or via `interactPressed` auto-buy priority blade → torch → vitality).
- Track beats in `game.beats` with timestamps: move, attack/combo, dodge, torch recoil, damage taken, kill, coin, chest, potion, key, unlock, purchase, descend. Expose in `state().beats`.
- Tune floor 1 / compact showcase so checklist completes in ~60–75 s. `testFloorPacing` estimates ~81 s at depth 1 before AI; real AI may differ.
- Death/restart: after `deathCard` timer, `startNewRun` already starts a fresh run in attract mode. AI should reset its state on `runStarted`/`floorChanged`.
- Floor time target 60–120 s; measure real time in soak; adjust enemy density/health or travel if needed.
- Required 60 s beat tension: bosses are depth 3 (≈2.5–3.5 min) and are not in the first minute; first-minute checklist covers recurring mechanics + a floor change. See SPEC §2.

---

## T35 — Hand-over, keyboard/gamepad/touch, return to attract

- Human input maps to Intent: WASD/arrows → moveX/moveZ; Space → attackPressed; Shift → dodgePressed; `Q` → potionPressed; `E` → interactPressed; gamepad left stick + face buttons (map A attack, B dodge, X potion, Y interact; D-pad move). Use `keydown`/`keyup` state, not key repeat for edge presses.
- First key/pointer/touch/gamepad event:
  - Set `game.mode='player'`, consume the triggering event (no move/attack/dodge), zero AI intent, keep current run, reset `controlIdleSeconds=0`.
  - Any pointer/touch also enables audio (T38).
  - Sound hint click counts as hand-over and enables audio, no action.
- While player mode, reset idle timer on any input (held keys keep alive). After 4 s without input set `game.mode='attract'`, AI takes over from current position/state.
- Ignore hand-over during `deathCard`; new run starts in attract.
- Title/HUD must not block pointer events; attach listeners to window/document; `#hud` has `pointer-events:none`.
- Tests: real key/mouse/touch events, mocked gamepad, first event causes no action, run state preserved, idle return, death card behavior.

---

## T36 — Attract hardening and soak

- Long unattended run (10 min) via Playwright or `act('advance')` chunks: multiple depths, bosses, shrine purchases, natural deaths/restarts, no 6 s progress stalls, no unbounded entities, zero console errors.
- Add `scripts/soak.mjs` (package script `test:soak` planned) or Playwright soak spec; collect telemetry over time.
- Multi-seed behavior variation; anti-oscillation/jitter fixes.
- Update TASKS and commit.

---

## T37 — Pixel font, HUD, boss bar, toasts, title, death card, sound hint

Current hooks:
- `#hud` canvas exists above `#game`; `RenderPipeline.resize` sizes it and sets the 2D context transform to CSS-pixel DPR (capped 2). Currently blank.
- State data available in `state()` / `telemetry()`: hero hp/maxHp, potions, gold, depth, slain, boss, deathCard, lastToast, mode, hasKey, hitPause.
- Events for toasts: `keyCollected`, `keySpawned` (avoid toast on spawn), `doorUnlocked`, `upgradePurchased`, `chestLooted` (only key/unlock/upgrade toasts are required; keep one short line at a time).
- Title only ~2 s at start, non-blocking (no pointer events), should not cover the play.
- Death card: show depth reached + monsters slain for ~4 s (use `game.deathCard.timeLeft/total`).
- Boss bar: use `game.boss` (`name`, `hp`, `maxHp`, `enraged/phase`); show only when boss active.
- Sound hint: small DOM or canvas element in a corner, e.g. `click for sound`; clickable (if canvas, handle hit area on window pointerdown; if DOM, `pointer-events:auto`). Hide once audio enabled.
- No other text/debug overlays. Bitmap pixel font baked into source (e.g. 5×7 glyph map drawn at integer scale); no external font/network.
- Tests: HUD values follow state, boss bar visibility, title/card timing, toast clear, only allowed text, crisp at 1280×720/1920×1080/narrow.

---

## T38 — Web Audio synth, loops, one-shots, event hookup

- Create audio lazily on first gesture (pointerdown/keydown/touchstart); resume suspended context; catch all audio errors at boundary.
- Synth sounds: dungeon drone loop, torch crackle loop, footsteps (hero `footstep` event), sword swing (`swingHit`/`swingMiss` or hero attack state), hits (`hit`, `blocked`), monster squeals (`enemyWindup`/`enemySwing`/`kill`), coin (`coinCollected`), door (`doorOpened`/`doorUnlocked`/`doorLocked`), stairs (`stairsReached`/`floorChanged`), purchase (`upgradePurchased`), death (`heroDied`), potion (`potionDrunk`/`potionHealed`), torch recoil (`torchSweep`).
- Mixer: source → category gain → master → compressor → destination. Spatial pan/volume from hero-relative screen x/distance; throttle voices (max concurrent, min interval).
- No sound before gesture; game runs regardless. Hint click enables audio and is also hand-over.
- Tests: no AudioContext/error before gesture; enabling via hint/first gesture; each event schedules a finite-gain voice; repeated combat no throw; hint hides.

---

## T39 — UI and audio polish

- Tune title/death-card timings, toast queue, boss bar enter/exit, low-health feedback (red vignette/heartbeat), footstep/drone/crackle balance, throttling, sound hint behavior at viewports.
- Re-check text rules and screenshots at 1280×720 and 1920×1080.

---

## T40 — Performance optimization and visual QA

- Current default floor ~25–30 enemies at depth 1, more at depth; ~250+ draw calls; hero torch shadow cube 512. Profile with `telemetry().render.stats` (drawCalls/triangles/points) and frame time.
- Candidate optimizations: reduce enemy view draw calls/shadows, merge/instance static geometry further, cap particles/embers, avoid recreating materials/geometries per frame, cull room lights (already active-room based), tune shadow map size/bias.
- Keep: half-res nearest target, sharp hero band, subtle 64-level dither, no fog/bloom, warm pools, readable shadows.
- Add frame-time telemetry / budget checks; visual QA screenshots for every theme (after T31) and boss arenas; re-check `post.spec`, `lighting.spec`, `templates.spec`.

---

## T41 — Full E2E, soak, README, API docs

- Run full E2E + 10-min soak; fix remaining bugs.
- Add README with controls, attract mode, `window.__game` API/actions, build/test commands, browser requirements.
- Ensure fresh checkout: `npm install && npx playwright install chromium && npm run build && npm run test:unit && npm run test:e2e` works; `file://` and static server both clean.
- Package scripts: add `test:soak` when soak script exists.

---

## T42 — Final acceptance audit and v1.0.0

- Audit every row of PLAN acceptance matrix against built `torchlight-depths.html`; record in `ACCEPTANCE.md`; tag `v1.0.0`; clean tree; final built HTML committed.

---

## Quick resume checklist

1. Read `docs/HANDOFF.md`, `docs/GOTCHAS.md`, and TASKS.md rows for T31+.
2. `git status` should be clean; run `npm run build && npm run test:unit`.
3. Run the full E2E suite once (or at least the specs affected by the last change) before starting T31.
4. Implement T31, build, run relevant specs + a broader regression, update TASKS checkbox, commit with `T31 world: ...`.
5. Proceed to T32–T36 (AI/hand-over/soak) before HUD/audio; AI can be tested with telemetry and `act('advance')` before HUD exists.
