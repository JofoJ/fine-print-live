# TORCHLIGHT DEPTHS — Task Backlog

This breaks [PLAN.md](./PLAN.md) into small, ordered, commit-sized tasks. Each task builds on the committed result of the tasks before it.

## Working agreement

- **One task = one commit.** Commit subjects start with the task ID, for example `T07 lighting: add torch, room flames, and cold accents`.
- **Dependencies are hard gates.** Start a task only after its dependencies are committed.
- **Every commit must leave the page loadable.** Run `npm run build` and the task's listed verification before committing. Until T32 there is no AI yet, so the attract loop is intentionally idle between commits; final attract behavior is not expected early.
- **Include the rebuilt `torchlight-depths.html`** in any commit that changes runtime source.
- **Update the checkbox** for the finished task in the same commit. Do not batch checkbox updates.
- **Keep test hooks out of the UI.** `window.__game` is the only test surface.
- **Split a task rather than inflating a commit.** If a task turns out larger than expected, add `Txxa` / `Txxb` rows to this file first, then commit them separately.
- **No task is "done" with failing tests or console errors**, even if the visible feature works.

## Progress

### M0 — Repo and harness
- [x] T00 — Repository, spec, plan, backlog
- [x] T01 — Single-file build pipeline
- [x] T02 — Browser test harness
- [x] T03 — Simulation loop, seeded RNG, events, test API skeleton

### M1 — Render foundation and lighting
- [x] T04 — Renderer, isometric camera, half-res pipeline, overlay
- [x] T05 — Procedural textures and matte material library
- [x] T06 — Static test room and prop kit
- [x] T07 — Lighting pass: hero torch, room flames, cold accents
- [x] T08 — Post-process: tilt-shift, grade, dither, vignette, grain
- [x] T09 — Hero model and animation rig
- [ ] T10 — Camera follow and framing calibration

### M2 — Movement, collision, dungeon
- [ ] T11 — Hero movement and static collision
- [ ] T12 — Navigation grid and A*
- [ ] T13 — Seeded dungeon generator
- [ ] T14 — Room templates and prop placement
- [ ] T15 — Wall cutaway
- [ ] T16 — Doors, chests, stairs, shrine interactions

### M3 — Combat and feel
- [ ] T17 — Combat core: combo, dodge, damage, hit-stop
- [ ] T18 — Combat VFX, debris, coins, pickups

### M4 — Enemies, traps, bosses
- [ ] T19 — Enemy framework and skeleton
- [ ] T20 — Giant rats
- [ ] T21 — Slimes
- [ ] T22 — Torch recoil and combat feel tuning
- [ ] T23 — Traps
- [ ] T24 — Boss framework and Bone Colossus
- [ ] T25 — Flood Warden
- [ ] T26 — Forge Tyrant and boss rotation

### M5 — Progression and run loop
- [ ] T27 — Loot, potions, gold, chests
- [ ] T28 — Shrine upgrades
- [ ] T29 — Key, locked door, and descent
- [ ] T30 — Depth scaling, death/restart, floor pacing
- [ ] T31 — Theme dressing: flooded cells, bone crypt, ember forge

### M6 — Attract-mode AI and hand-over
- [ ] T32 — AI core: goal navigation, path following, watchdog
- [ ] T33 — AI combat policy
- [ ] T34 — AI economy, floor flow, first-minute showcase
- [ ] T35 — Hand-over, keyboard/gamepad/touch, return to attract
- [ ] T36 — Attract hardening and soak

### M7 — HUD, text, audio
- [ ] T37 — Pixel font, HUD, boss bar, toasts, title, death card, sound hint
- [ ] T38 — Web Audio synth, loops, one-shots, event hookup
- [ ] T39 — UI and audio polish

### M8 — Hardening and release
- [ ] T40 — Performance optimization and visual QA
- [ ] T41 — Full E2E, soak, README, API docs
- [ ] T42 — Final acceptance audit and v1.0.0

---

## M0 — Repo and harness

### T00 — Repository, spec, plan, backlog
- **Depends on:** nothing.
- **Scope:** initialize git; add `SPEC.md`, `PLAN.md`, `TASKS.md`, `.gitignore`.
- **Verify:** repository initialized on `main`; working tree clean after commit.
- **Commit:** `T00 docs: capture spec, plan, and task backlog`

### T01 — Single-file build pipeline
- **Depends on:** T00.
- **Scope:** add `package.json` scripts, `three`, `esbuild`, Playwright dev dependencies; `scripts/build.mjs`; HTML/CSS/JS source shells. Build bundles Three.js and the app into one inline IIFE, inlines CSS, and writes `torchlight-depths.html` in the project root. Add a full-window canvas placeholder.
- **Verify:** `npm run build` succeeds; the output has no external script/style/network references; opening it shows a full-window canvas; no console errors.
- **Commit:** `T01 build: add single-file HTML build pipeline`

### T02 — Browser test harness
- **Depends on:** T01.
- **Scope:** Playwright configuration and helpers; a smoke test that loads the built file from `file://` and a static server, captures console messages and page errors, checks the canvas fills the viewport, and writes screenshots to `artifacts/`. Add `npm run test:e2e`.
- **Verify:** smoke test passes; an intentionally thrown page error fails the test; `artifacts/` stays ignored by git.
- **Commit:** `T02 test: add Playwright harness and boot smoke test`

### T03 — Simulation loop, seeded RNG, events, test API skeleton
- **Depends on:** T01, T02.
- **Scope:** fixed 60 Hz accumulator loop with clamped frame delta and hidden-tab handling; seeded PRNG utility; lightweight event bus; central game object; Intent structure and command router; install `window.__game` with `state()` and initial `act()` dispatch. No gameplay yet.
- **Verify:** unit tests for RNG repeatability and fixed-step accumulation; E2E confirms `state()` shape, `mode: "attract"`, and deterministic step counts; zero console errors.
- **Commit:** `T03 core: add fixed-step loop, RNG, events, and test API skeleton`

## M1 — Render foundation and lighting

### T04 — Renderer, isometric camera, half-res pipeline, overlay
- **Depends on:** T03.
- **Scope:** WebGL2 renderer, orthographic three-quarter isometric camera, half-resolution nearest-filtered scene target, full-screen pass-through post quad, native-resolution HUD overlay canvas, resize and DPR handling. Put a simple unlit reference floor and blocks in view.
- **Verify:** E2E checks canvas fill, render-target size ≈ half CSS resolution, and clean resize; screenshot shows the reference geometry at the intended angle.
- **Commit:** `T04 render: add isometric camera and half-resolution render pipeline`

### T05 — Procedural textures and matte material library
- **Depends on:** T04.
- **Scope:** deterministic canvas-generated textures for stone blocks, cracked/mossy flagstones, wood, iron, cloth, puddles, and noise; cached matte `MeshStandardMaterial` factory; flame/glint sprite textures. Apply materials to the reference geometry.
- **Verify:** screenshots show readable stone/wood/iron surfaces; no glossy plastic response; no external image requests; material cache unit test.
- **Commit:** `T05 render: add procedural textures and matte materials`

### T06 — Static test room and prop kit
- **Depends on:** T05.
- **Scope:** hand-built test room with flagstone floor, stone-block walls, pillars, crates, barrels, iron-barred cell, banner, rubble, cobwebs, bones, and a puddle. Merge static geometry by material; set shadow flags; frame the room close.
- **Verify:** screenshot shows a complete room filling most of the frame; geometry count/draw-call telemetry is recorded; no console errors.
- **Commit:** `T06 world: build static test room and prop kit`

### T07 — Lighting pass: hero torch, room flames, cold accents
- **Depends on:** T06.
- **Scope:** flickering hero torch shadow-casting point light (cube shadow map, tuned bias), low cold hemisphere ambient, 2–4 lit wall torches/braziers with visible flames and ember particles, warm point-light pools, one blue rune/moonlight cold accent, and active-light culling. No fog or bloom.
- **Verify:** screenshot pair shows torch shadows moving when the light moves; every room flame is visibly lit; dark areas keep blue-grey shape; no full-screen glow. Record shadow/light counts.
- **Commit:** `T07 lighting: add shadowed torch, lit room flames, and cold accents`

### T08 — Post-process: tilt-shift, grade, dither, vignette, grain
- **Depends on:** T07.
- **Scope:** depth-aware tilt-shift blur with a zero-blur horizontal band through the hero, filmic tone map and warm/cool grade, soft vignette, subtle ordered Bayer dither across 48–64 levels, and light animated grain. Keep the play band sharp.
- **Verify:** screenshots at 1440×900 and 1920×1080; center-band sharpness greater than top/bottom edges; dither visible only as fine gradient texture; no haze, bloom, or screen-door pattern. Post shader has no blur taps inside the sharp band.
- **Commit:** `T08 render: add tilt-shift, grade, ordered dither, vignette, and grain`

### T09 — Hero model and animation rig
- **Depends on:** T07, T08.
- **Scope:** procedural hooded adventurer with cloak, hood, armour, boots, sword, and raised torch; simple skeleton/pivot hierarchy; code-driven idle, walk, torch-sway, roll, and flinch poses. Mount the torch light on the torch hand and place the hero in the test room.
- **Verify:** screenshots of idle and mid-stride poses; hero reads clearly at ~10% screen height; torch flame and light stay attached to the hand; no console errors.
- **Commit:** `T09 hero: add procedural adventurer model and animation rig`

### T10 — Camera follow and framing calibration
- **Depends on:** T09.
- **Scope:** smooth damped camera follow with small look-ahead and bounds clamp; calibrate orthographic view height so the hero is ~10% of viewport height; expose projected hero/room metrics through test telemetry.
- **Verify:** framing tests at 1280×720, 1440×900, 1920×1080, and a narrow viewport: hero 9–12% of height and room fills most of the frame; follow has no jitter; resize remains clean.
- **Commit:** `T10 camera: add smooth follow and framing calibration`

## M2 — Movement, collision, dungeon

### T11 — Hero movement and static collision
- **Depends on:** T10.
- **Scope:** Intent-driven hero movement with acceleration/deceleration, circle-vs-AABB/circle collision and sliding against walls and props, facing, walk-cycle speed, torch sway, and footstep events. Add `act("move")` test control. Attract mode stays idle until the AI exists.
- **Verify:** tests confirm the hero cannot cross walls, pillars, crates, or the cell bars; movement speed and stop distance match tuning; walk animation advances with distance; zero console errors.
- **Commit:** `T11 hero: add Intent-driven movement and static collision`

### T12 — Navigation grid and A*
- **Depends on:** T11.
- **Scope:** build a walkable nav grid from floor/collider data; 8-neighbor A* with no corner cutting; line-of-sight string pulling; optional per-cell cost for traps/hazards. Expose path data in telemetry.
- **Verify:** unit tests cover shortest path, obstacle avoidance, no corner cutting, unreachable targets, and trap cost; a test path traverses the test room without touching colliders.
- **Commit:** `T12 nav: add navigation grid and A* pathfinding`

### T13 — Seeded dungeon generator
- **Depends on:** T12.
- **Scope:** seeded floor generator that lays out 5–6 rooms and short corridors on a tile grid, records the room graph, doors, theme, and depth seed, and validates connectivity. Replace the hand-built room with a generated floor rendered from simple blocks.
- **Verify:** unit tests over 100 seeds: every floor connected, all rooms reachable, room/corridor counts in range, repeatable for the same seed; screenshots of two different seeds.
- **Commit:** `T13 world: add seeded room-and-corridor dungeon generator`

### T14 — Room templates and prop placement
- **Depends on:** T13.
- **Scope:** first theme room templates (start, combat, cell block, key room, stair antechamber) with slots for torches, props, enemies, chests, traps, shrine, and stairs. Place pillars, crates, barrels, cells, bones, cobwebs, banners, rubble, and puddles without blocking doors or corridors; emit static colliders and render props.
- **Verify:** generator audit confirms no doorway/corridor is blocked, every room has 2–4 torch slots and valid spawn slots, props have colliders; screenshots show distinct room types.
- **Commit:** `T14 world: add room templates and prop placement`

### T15 — Wall cutaway
- **Depends on:** T14.
- **Scope:** camera-facing wall segments on the hero's room/corridor cut down to low stubs with animated height, disable tall shadow casting while cut, restore when clear, and keep colliders unchanged. Handle corridor junctions.
- **Verify:** tests/screenshots with the hero behind every wall side: hero always visible; no wall blocks the camera; cut walls still collide; no gaps in the floor edge.
- **Commit:** `T15 world: add camera-facing wall cutaway`

### T16 — Doors, chests, stairs, shrine interactions
- **Depends on:** T15.
- **Scope:** door entities (wooden doors open on proximity/interaction, locked stair door requires a key flag), chest open state, stairs trigger volume, shrine trigger volume, and `interactPressed` handling. Emit interaction events. Loot, descent, and purchases are not wired yet.
- **Verify:** tests confirm closed doors block movement, wooden doors open, locked door rejects without key and opens with it, chest opens once, and stairs/shrine triggers fire once on entry.
- **Commit:** `T16 world: add doors, chests, stairs, and shrine interactions`

## M3 — Combat and feel

### T17 — Combat core: combo, dodge, damage, hit-stop
- **Depends on:** T16.
- **Scope:** hero attack state machine with buffered three-hit combo, arc hit tests, dodge roll with i-frames/cooldown, damage pipeline, knockback, invulnerability after hits, hit-pause, camera shake, flinch, and a training dummy target. Add `act("attack")` and `act("dodge")`.
- **Verify:** unit/E2E tests: combo steps and hit windows, dodge i-frames, damage only once per swing, knockback, hit-pause freezes simulation briefly, dummy death; no console errors.
- **Commit:** `T17 combat: add sword combo, dodge, damage, and hit-stop`

### T18 — Combat VFX, debris, coins, pickups
- **Depends on:** T17.
- **Scope:** sword arc trails, white hit flash, spark bursts, bone/goo debris that persists on the floor, coin scatter and magnet pull, potion pickups, and pooled particles. Hook effects to combat events.
- **Verify:** tests confirm debris lifetime, coin magnet/pickup, particle pool reuse, and no unbounded entity growth after repeated kills; screenshots of an impact and a kill.
- **Commit:** `T18 combat: add hit VFX, persistent debris, coins, and pickups`

## M4 — Enemies, traps, bosses

### T19 — Enemy framework and skeleton
- **Depends on:** T18.
- **Scope:** shared enemy base (health, state machine, steering/nav, detection, hit reaction, death, drops hook, eyes, faint rim sprite), room spawn integration, and the skeleton: frontal guard/block, telegraphed wind-up, swing, recovery, stagger, and guard break on the heavy finisher.
- **Verify:** tests: skeleton notices and approaches hero, blocks frontal light hits, takes damage from flank/rear and heavy finisher, completes wind-up/swing, dies and drops; enemies never pass through walls; screenshot shows readable eyes/rim.
- **Commit:** `T19 enemies: add enemy framework and skeleton guard fighter`

### T20 — Giant rats
- **Depends on:** T19.
- **Scope:** rat packs with circle → dash telegraph → bite → retreat behavior, pack coordination, low health, hit-and-run steering, and drops. Expose a recoil hook for T22.
- **Verify:** tests confirm rats dart in and out, deal damage, can be killed, and stay inside walkable space; a corridor/room pack fight reads on screen; no AI jitter.
- **Commit:** `T20 enemies: add giant rat packs with dart-and-retreat attacks`

### T21 — Slimes
- **Depends on:** T20.
- **Scope:** full slime with slow hops, body blocking, contact/slam damage, one-time split into two small slimes when struck, non-splitting splitlings, goo death, and drops.
- **Verify:** tests confirm split once only, correct child count, child health/damage, no infinite splitting, collision with hero/monsters; screenshot of a split.
- **Commit:** `T21 enemies: add hopping slimes with one-time splitting`

### T22 — Torch recoil and combat feel tuning
- **Depends on:** T21.
- **Scope:** torch sweep volume on sword swings and dodge rolls; push/interrupt/cower rats and slimes; flame trail and ember burst; tune combo timing, hit-pause, shake, knockback, and flinch from real fights.
- **Verify:** tests confirm rats/slimes recoil and are interrupted while skeletons are unaffected; recoil radius increases with torch tier; screenshots show the sweep; combat timing telemetry recorded.
- **Commit:** `T22 combat: add torch recoil and tune hit feel`

### T23 — Traps
- **Depends on:** T22.
- **Scope:** spike plate cycle with warning tell and pendulum blade sweep; faction-neutral trap damage with hero i-frames; kill/drop handling; nav hazard cost; placement slots in templates with safe lanes.
- **Verify:** tests confirm traps damage and can kill both hero and monsters, respect i-frames, and never block doorways; AI-independent path cost avoids trap cells; screenshot of armed and triggered states.
- **Commit:** `T23 world: add spike plates and pendulum blade traps`

### T24 — Boss framework and Bone Colossus
- **Depends on:** T23.
- **Scope:** boss entity framework, arena lock, phase change at half health, floor attack telegraphs, key drop hook, and depth-3 boss Bone Colossus with overhead slam, wide cleave, and bone shard volley. Add boss data to `state()`.
- **Verify:** tests force depth 3, enter the arena, confirm all three attacks telegraph and resolve, phase change, boss death, key drop, and arena unlock; no boss leaving the arena.
- **Commit:** `T24 boss: add boss framework and Bone Colossus`

### T25 — Flood Warden
- **Depends on:** T24.
- **Scope:** second boss with trident thrust line, whirl, and slime-summon + puddle-slam attacks, each with floor tells and dodge windows; boss data/rotation hook.
- **Verify:** tests confirm each attack's telegraph/damage window and dodgeability, summon cap, death and drops; screenshot of a telegraph.
- **Commit:** `T25 boss: add Flood Warden and its three attacks`

### T26 — Forge Tyrant and boss rotation
- **Depends on:** T25.
- **Scope:** third boss with hammer slam/vent zones, line charge, and ember fan; rotate the three bosses every third depth; scale boss health/damage and tighten timings with depth.
- **Verify:** tests confirm depth 3/6/9 boss assignment, scaling, all three Forge Tyrant attacks, and no console errors; boss key/drop hooks remain intact.
- **Commit:** `T26 boss: add Forge Tyrant and depth-based boss rotation`

## M5 — Progression and run loop

### T27 — Loot, potions, gold, chests
- **Depends on:** T26.
- **Scope:** drop tables for kills/chests; coin and potion spawning; potion carry cap; `potionPressed` drink with short commitment and heal; gold persistence; chest loot; update `state()` with potions/gold.
- **Verify:** tests: potion heals and consumes, cap enforced, chest opens once with expected loot, gold sums correctly, drops land in walkable space; `act("potion")` works.
- **Commit:** `T27 progression: add loot, potions, gold, and chest rewards`

### T28 — Shrine upgrades
- **Depends on:** T27.
- **Scope:** three upgrade tracks (Vitality, Blade, Torch) with escalating costs, purchase validation/deduction, stat effects, and visible changes: extra heart, brighter/longer sword, larger/brighter torch and recoil radius. Add `act("buy")`.
- **Verify:** tests cover costs, insufficient gold, each stat change, heal on Vitality, and persistence; before/after screenshots show visible growth; no purchase bypass.
- **Commit:** `T28 progression: add shrine upgrades for hearts, sword, and torch`

### T29 — Key, locked door, and descent
- **Depends on:** T28.
- **Scope:** marked key guardian in the key room (or boss on boss floors), key pickup and toast event, locked stair door unlock, stairs descent to a newly generated depth with new theme seed, and floor reset for entities. Add `act("descend")`.
- **Verify:** tests: key only from guardian/boss, locked door blocks without key, unlocks with key, stairs advance depth and regenerate floor, hero/coins/pickups reset correctly while upgrades persist.
- **Commit:** `T29 run: add key guardian, locked stair door, and descent`

### T30 — Depth scaling, death/restart, floor pacing
- **Depends on:** T29.
- **Scope:** enemy count/health/damage scaling, every-room and most-corridor spawns, cumulative darker/colder/crowded modifiers, hero death at 0 hearts, `deathCard` state with depth/slain, automatic fresh run after ~4 seconds with a new seed. Tune room count, travel, and combat so floors take 1–2 minutes.
- **Verify:** tests confirm death card data, timed auto-restart, new seed, reset state, spawn density in every room and ≥60% corridors, and floor-time telemetry in the 60–120 s target for AI-less scripted traversal; no empty rooms.
- **Commit:** `T30 run: add depth scaling, death and restart, and floor pacing`

### T31 — Theme dressing: flooded cells, bone crypt, ember forge
- **Depends on:** T30.
- **Scope:** complete room templates, props, stone/light palettes, and ambient shifts for Flooded Cells (3–5), Bone Crypt (6–8), and Ember Forge (9–11), then cycle with increased decay. Add theme-specific cold accents, puddles, bones, forge glows, and flame tints.
- **Verify:** screenshots of each theme plus a late depth; lighting remains readable and warm pools generous while ambient gets colder/darker; generator tests cover theme selection by depth.
- **Commit:** `T31 world: dress flooded cells, bone crypt, and ember forge themes`

## M6 — Attract-mode AI and hand-over

### T32 — AI core: goal navigation, path following, watchdog
- **Depends on:** T31.
- **Scope:** AI controller that emits Intent only; starts in attract on boot; goal selector for explore/clear/loot/unlock/shrine/descend with named goals; A* path following, look-ahead steering, door handling, local avoidance; stuck detection, 6-second no-progress watchdog, and oscillation blacklist; seeded AI PRNG. Include a basic melee action so it can clear rooms.
- **Verify:** tests: AI moves with real hero speed/physics, enters rooms, attacks/kills enemies, never teleports, never clips; watchdog picks a new goal after 6 s of artificially blocked progress; goal stays stable between progress events; 2-minute run has no stalls.
- **Commit:** `T32 ai: add Intent-based goal navigation and progress watchdog`

### T33 — AI combat policy
- **Depends on:** T32.
- **Scope:** target scoring (boss/key guardian/skeleton/slime/rat pack adjusted by distance/health), combo spacing and re-aim, skeleton bait/flank/heavy guard break, rat pack spacing and torch sweeps, slime split cleanup, boss telegraph dodges, potion retreat/drink, trap avoidance/luring.
- **Verify:** tests per enemy type and boss show competent counterplay with no repeated out-of-range attacks or trading into guards; combat telemetry shows combos, dodges, torch recoils, potion use; 5-minute run survives and progresses.
- **Commit:** `T33 ai: add combat targeting, dodges, combos, and enemy tactics`

### T34 — AI economy, floor flow, first-minute showcase
- **Depends on:** T33.
- **Scope:** AI chest/key/unlock/shrine/descend priorities; purchase choice by need/gold; floor-1 compact showcase tuning; beat tracker recording first occurrences; floor timing targets.
- **Verify:** tests on fresh seeds: chest, potion, key, unlock, purchase, descent all occur; beat checklist completes within 60–75 s; floors average 60–120 s over a 5-floor run; `state().beats` and `state().goal` reflect events; no soft locks.
- **Commit:** `T34 ai: complete floor flow and first-minute showcase`

### T35 — Hand-over, keyboard/gamepad/touch, return to attract
- **Depends on:** T34.
- **Scope:** input mapping for WASD/arrows, Space, Shift, `Q`, `E`, gamepad stick/buttons; first key/click/touch/gamepad sets `mode: "player"` without firing an action; 4-second input-idle timer returns to attract with a fresh AI plan; sound-hint click counts as hand-over; consume triggering events.
- **Verify:** E2E tests: keydown/click/touch each hand over with no attack/dodge/move from the event; held movement keeps player mode; 4 s idle resumes AI; run state preserved; gamepad mock works; human and AI movement speeds match.
- **Commit:** `T35 controls: add hand-over, keyboard, gamepad, and attract resume`

### T36 — Attract hardening and soak
- **Depends on:** T35.
- **Scope:** stress-test AI across seeds; fix stuck spots, oscillation, jitter, target thrash, repeated attacks, and goal loops; verify watchdog and blacklist behavior under forced blocks; add soak script and multi-seed variation checks.
- **Verify:** 10-minute unattended soak completes with multiple depths, shrine purchases, bosses, natural deaths/restarts, no 6-second progress stalls, no unbounded memory/entity growth, and different behavior across seeds; zero console errors.
- **Commit:** `T36 ai: harden attract mode and add soak verification`

## M7 — HUD, text, audio

### T37 — Pixel font, HUD, boss bar, toasts, title, death card, sound hint
- **Depends on:** T36.
- **Scope:** embedded bitmap pixel font renderer; overlay HUD with hearts, gold, depth, slain; boss health bar with name; key/unlock/upgrade toast line; title shown ~2 s and non-blocking; death card with depth and slain; corner "click for sound" hint. Responsive layout and integer pixel scaling.
- **Verify:** tests/E2E check all HUD values track state, boss bar only during boss fights, title hides after ~2 s, death card auto-hides, toasts clear, only allowed text is present, and fonts remain crisp at all test viewports. Screenshots reviewed.
- **Commit:** `T37 ui: add pixel-font HUD, boss bar, toasts, title, death card, and sound hint`

### T38 — Web Audio synth, loops, one-shots, event hookup
- **Depends on:** T37.
- **Scope:** lazy Web Audio graph with master/compressor; dungeon drone and torch crackle loops; footsteps, swings, hits, blocks, monster squeals/hops, coins, chest, key, unlock, stairs, purchase, death sounds; spatial pan/gain and throttling; enable audio on sound hint click or first gesture; hide hint once enabled; safe when unavailable/suspended.
- **Verify:** tests confirm no AudioContext before gesture and no errors; enabling audio resumes context; each event type triggers a finite-gain sound; repeated combat does not throw or clip; hint hides after enabling.
- **Commit:** `T38 audio: add synthesized soundscape and gesture-gated mixer`

### T39 — UI and audio polish
- **Depends on:** T38.
- **Scope:** polish title/death-card timing, toast queue, boss bar entrance/exit, low-health feedback, footstep/loop balance, sound throttling, and sound-hint behavior across viewports. Keep text rules intact.
- **Verify:** E2E timing tests for title/card/toast/hint; audio smoke test after 2 minutes of combat; screenshots at 1280×720 and 1920×1080; no unexpected overlays.
- **Commit:** `T39 polish: refine HUD, cards, toasts, and audio balance`

## M8 — Hardening and release

### T40 — Performance optimization and visual QA
- **Depends on:** T39.
- **Scope:** merge/instance static geometry, active-room light culling, particle/entity caps, shadow map and bias tuning, draw-call/triangle telemetry, frame-time budget, and an adaptive fallback only if profiling requires it (while keeping the ~half-res look and sharp hero band). Tune dither, tilt-shift, vignette, grain, lighting, and theme palettes from screenshots.
- **Verify:** telemetry within draw-call/triangle budgets; 1080p reference run averages near 60 fps; sharpness/luminance/dither image checks pass; screenshots for every theme and boss arena reviewed; no haze/bloom/play-area blur.
- **Commit:** `T40 perf: optimize rendering and complete visual QA`

### T41 — Full E2E, soak, README, API docs
- **Depends on:** T40.
- **Scope:** complete Playwright coverage for the acceptance matrix (boot, framing, AI progress, showcase, hand-over, input, collision, combat, bosses, progression, death/restart, audio, resize, performance), 10-minute soak, bug fixes, README with controls and `window.__game` API, and final single-file build.
- **Verify:** all test suites and soak pass; `window.__game` API matches docs; fresh checkout can run `npm install && npm run build && npm run test:e2e`; built file works from `file://` with no network and zero console errors.
- **Commit:** `T41 test: complete E2E coverage, soak, and documentation`

### T42 — Final acceptance audit and v1.0.0
- **Depends on:** T41.
- **Scope:** audit every row of the plan's acceptance matrix against the built file; verify only allowed text/overlays; check final `torchlight-depths.html` is self-contained; record results in `ACCEPTANCE.md`; tag `v1.0.0`.
- **Verify:** all acceptance rows pass; `git status` clean; tagged commit contains the final built HTML; offline load, zero console errors, 10-minute soak, and final screenshots confirmed.
- **Commit:** `T42 release: complete acceptance audit and tag v1.0.0`
