# TORCHLIGHT DEPTHS — Implementation Plan

Requirements are in [SPEC.md](./SPEC.md). This plan turns them into a buildable game, a test suite, and a definition of done.

## 1. Deliverable and constraints

- **Final artifact:** `torchlight-depths.html` in the project root. One file, opened directly or served statically, with Three.js, code, styles, font, textures, and audio all inside it. No runtime network access.
- **Development layout:** small ES modules under `src/`, bundled by esbuild into one inline IIFE inside the HTML. Three.js is bundled, not fetched from a CDN. A build script emits the single file.
- **Runtime:** WebGL2, Three.js, Canvas 2D for the HUD overlay, Web Audio for sound. No framework, no external images, fonts, or audio files.
- **Determinism:** fixed 60 Hz simulation step, seeded PRNG for dungeon generation and AI variation, clamped frame delta, no simulation jump after a hidden tab.
- **Dependencies:** `three`, `esbuild`, and `playwright` as development dependencies only. Tests use `node:test` plus Playwright.

Proposed source layout:

```text
src/
  main.js
  core/        loop, rng, intent, events, math
  world/       dungeon generation, room templates, navigation grid, A*, collision
  render/      scene, camera, materials/textures, lights, props, post-processing, particles
  game/        hero, combat, enemies, bosses, traps, pickups, progression, run/depth flow
  ai/          controller, goals, combat policy, watchdog
  ui/          hud, pixel font, title/death cards, sound hint
  audio/       synth and mixer
  test/        window.__game API and telemetry
scripts/
  build.mjs
  test-e2e.mjs
  soak.mjs
```

## 2. Core architecture

### 2.1 Simulation and render loop

- Accumulator loop: simulation runs at a fixed `1/60 s`; render runs once per animation frame. Rendering interpolates entity transforms for smoothness.
- Game states: `boot -> playing -> deathCard -> playing (new run)`. Endless, so there is no win state. A separate `controlMode` (`attract` | `player`) is orthogonal to game state.
- Depth flow: `playing -> floor cleared/unlocked -> shrine purchases -> stairs -> generate next depth -> playing`.
- Events (`hit`, `kill`, `pickup`, `doorUnlocked`, `floorChanged`, `death`, `purchase`, `beat`) decouple audio, particles, HUD, telemetry, and AI progress tracking.

### 2.2 One command path for human, AI, and tests

Both the human and the AI produce the same per-tick **Intent** object:

```js
{
  moveX, moveZ,        // world-space stick direction, magnitude 0..1
  attackPressed,       // edge-triggered
  dodgePressed,        // edge-triggered
  potionPressed,       // edge-triggered
  interactPressed      // edge-triggered
}
```

- Human input maps WASD/arrows, Space, Shift, `Q`, gamepad sticks/buttons into Intent.
- The AI controller only writes Intent. It calls the same hero movement, collision, attack, dodge, potion, interaction, and purchase functions as the human.
- `window.__game.act(...)` routes through the command/Intent layer. Only explicitly named test setup helpers may alter state directly; no AI or normal `act` call teleports or bypasses rules.
- Mode switching swaps the Intent source. The hand-over event itself is consumed and never becomes an attack, dodge, or move command.

### 2.3 `window.__game`

`state()` returns a snapshot including:

```js
{
  hero: { x, y, z, hp, maxHp, facing, action, vx, vz, potions, torchRadius, swordTier },
  depth, gold, slain, goal, mode,           // "attract" | "player"
  gameState, floorSeed, runSeed,
  currentRoom, clearedRooms, enemiesAlive, boss,
  controlIdleSeconds, progressAge, beats,
  deathCard, lastToast, audioEnabled
}
```

`act(name, args)` planned commands:

- `move {x, z}` / `releaseMove`
- `attack`, `dodge`, `potion`, `interact`
- `takeOver`, `releaseControl`
- `buy {upgrade}`, `descend`, `restart`
- `setMode {mode}` for mode tests
- Test helpers: `hurtHero {amount}`, `teleportHero {roomId, x, z}` (scenario setup only, clearly namespaced/documented), `snapshotCollision()`, `telemetry()`.

## 3. Presentation

### 3.1 Camera and framing

- Orthographic camera at a classic three-quarter isometric angle, looking down roughly 35–40° from a fixed diagonal offset.
- Framing target: hero is about 1 world unit tall and about 10% of viewport height; orthographic view height is about 10–10.5 units. Rooms are roughly 11–14 × 9–11 tiles, so one room fills most of the screen.
- Smooth damped follow toward the hero (plus a small look-ahead in the movement direction), clamped to floor bounds so walls never leave dead space.
- Verify framing by projecting hero bounds and room bounds into screen space in a test, at several aspect ratios including portrait-ish windows.

### 3.2 Render pipeline

1. **Scene pass:** render into a half-resolution `HalfFloat` color target with a depth texture. Color target uses nearest filtering. Resolution is `round(cssWidth * 0.5) × round(cssHeight * 0.5)` (capped for very large displays, with a floor for tiny windows).
2. **Post pass to screen:**
   - Depth-aware tilt-shift blur, only outside a wide horizontal band centered on the hero's projected screen Y. Blur strength ramps smoothly to the top and bottom edges. Depth comparison rejects samples from different depth layers, preventing halos around foreground props. Inside the band, blur radius is exactly zero.
   - Filmic tone mapping and a restrained grade: warm amber/orange highlights, cool desaturated blue-grey shadows, deep but readable blacks.
   - Soft vignette.
   - Subtle ordered Bayer dither (4×4 or 8×8, 48–64 tonal levels, sub-step amplitude) applied after tone mapping, before grain. Tune so gradients show fine texture, not a screen-door pattern.
   - Light animated film grain.
3. **HUD overlay:** separate native-resolution Canvas 2D layer, drawn with the embedded pixel font, so HUD text stays crisp and is not dithered or blurred.

No fog pass, no bloom, no screen-space glow, no full-frame blur, no scanlines.

### 3.3 Lighting and materials

- **Hero torch:** the primary light. A flickering warm `PointLight` with a cube shadow map (start at 512, raise to 1024 if the frame budget allows). Shadows enabled on pillars, crates, bars, walls, props, and monsters. Bias and normal bias tuned against acne and peter-panning. Flicker is layered noise affecting intensity and a tiny positional jitter, not the shadow map resolution.
- **Room lights:** 2–4 wall torches/braziers per room, each with visible flame geometry/sprites, rising embers, a warm pool light, and crackle particles. Corridors get at least one flame every few tiles. Only lights in the current and adjacent room are active.
- **Cold accents:** blue rune point light, moonlight shaft/spot through a grate, glowing slime cores, boss eyes. One or two per room, never competing with the torch pools.
- **Ambient:** low cold hemisphere/ambient light so unlit geometry keeps readable blue-grey form. No flat navy wash: ambient is kept low and shadowed areas still receive cool fill and accents.
- **Shadows budget:** only the hero torch casts dynamic shadows at first. If profiling leaves headroom, one nearby brazier may cast a lower-resolution shadow. Static contact-shadow decals under props and actors add grounding without extra shadow passes.
- **Materials:** rough, matte stone/wood/iron/cloth/leather; no clearcoat, no mirror-plastic specular. Puddles use a dark low-roughness surface plus additive glints/specular highlights that track nearby flames, reading as reflected firelight without a full planar reflection pass.
- **Flames, embers, dust:** unlit flame meshes/sprites, pooled ember particles from every flame, and sparse dust motes whose brightness increases inside the torch radius. Particles are small and local, never a screen-wide glow.
- **Enemy readability:** emissive eye meshes, a glowing core for slimes, and a faint additive camera-facing rim sprite/shell per monster. No per-enemy dynamic lights required.

### 3.4 Procedural art

- Canvas-generated textures: stone blocks (color, roughness/bump), flagstones with cracks and moss, wood grain, iron, banners, cobwebs, puddle normals, flame/flare sprites.
- Low-poly procedural geometry for the hero, monsters, pillars, barrels, crates, doors, bars, chests, stairs, traps, and shrine.
- Static room geometry merged by material into a handful of meshes; instancing for repeated stones/props where useful.
- Animation is code-driven (no imported clips): hero walk, sword combo arcs, dodge roll, flinch, torch sway; enemy walks, windups, hops, blocks, boss slams.

### 3.5 Wall cut-away

- Rooms have full-height walls on far sides and wall segments on camera-facing sides.
- A segment is treated as an occluder when it lies on the camera-facing perimeter of the hero's room/corridor. Occluders animate down to a low stub (or fade) when the hero is behind them, and restore when the camera/hero moves on. Corridor walls use the same rule.
- Cut stubs keep their colliders, stop casting tall shadows, and never hide the hero. Because the camera angle is fixed, this is mostly deterministic by wall side, with an extra ray/segment test for interior partitions and corridor junctions.

## 4. World generation

### 4.1 Floor structure

- Each floor is a seeded graph of 5–6 rooms joined by short 2–3 tile-wide corridors: start room, 2–3 combat rooms, key room, and stair antechamber (shrine + locked door + stairs).
- Boss floors (depth divisible by 3): the final room is a boss arena, with the key dropped by the boss; shrine and stairs sit behind the unlocked arena exit or at its edge.
- Every room has 3–6 enemies scaled by depth; about 65% of corridors carry a small pack (1–2 rats/slimes or one skeleton). Spawns keep a short safe entry radius so the hero is not hit on arrival, and total active enemies are capped (about 14) to keep fights readable.
- Floor generation validates: all rooms reachable, key obtainable before locked door, shrine and stairs reachable, no prop blocking a doorway or corridor, traps not in doorways, enough free tiles for spawns and AI pathing.
- Target floor time is 60–120 seconds, tuned by room count, corridor length, enemy HP, and travel speed. Floor 1 is the compact showcase floor.

### 4.2 Themes

| Depth band | Theme | Stone / props | Fire / accent |
| --- | --- | --- | --- |
| 1–2 | Old Halls | Grey-brown blocks, moss, banners, pillars, crates, cells | Amber torches, cool moonlight grate |
| 3–5 | Flooded Cells | Wet dark stone, iron bars, puddles, chains, rubble | Orange braziers, blue rune glow |
| 6–8 | Bone Crypt | Pale cracked stone, bones, cobwebs, sarcophagi, candles | Dim amber, sickly cold blue-green |
| 9–11 | Ember Forge | Charred stone, anvils, grates, coal, chains | Deep orange/red forge fires, white-hot embers |
| 12+ | Cycle with increasing decay | Theme repeats with darker/colder ambient, denser props and enemies | Torch upgrades keep pools generous |

Each new depth applies a small global step: slightly lower ambient, slightly cooler shadow tint, more props, more or tougher enemies, and a shifted flame tint. The hero's torch upgrades counteract the darkness so the play area never becomes unreadable.

### 4.3 Collision and navigation

- Static colliders: wall tiles, pillars, crates, barrels, chests (until opened), closed doors, stairs railings, iron bars. Dynamic blockers: locked door, closed wooden doors, agents.
- Hero and enemies are circles resolved against AABBs/circles with sliding; agent-agent separation prevents walking through monsters. Attack hit tests use arcs/sweeps and are separate from body collision.
- Nav grid is derived from the floor grid; blocked cells come from static props and closed doors, with door cells enabled when opened. A* uses 8-neighbor movement with no corner cutting; paths are string-pulled with line-of-sight checks. Trap tiles add traversal cost instead of being forbidden.
- Both AI hero and monsters use this navigation plus local steering. A door opens through the normal interaction/proximity path; the locked stair door opens only when the key is held.

### 4.4 Props and traps

- Props placed from per-room template slots: pillars, rubble, barrels, crates, bones, cobwebs, chests, banners, cells with bars, puddles, stairs, shrine.
- Traps: periodic spike plates (warning click + floor tell, then spikes up) and pendulum blades. A shared faction-neutral trap damage function hurts hero and monsters, respects hero i-frames, and can kill. Trap placement leaves safe lanes, and the AI nav cost keeps the hero out of them unless deliberately luring.
- Chests open by proximity/interact, burst coins and sometimes a potion.

## 5. Gameplay

### 5.1 Hero

- Model: hooded cloak, leather/plate armour, sword in right hand, torch held high in left. Distinct silhouette, readable at ~10% screen height.
- Stats: start 4 hearts (whole hearts), 1 potion slot filled or empty per tuning, 3 potion carry cap, base sword damage, base torch radius.
- Movement: accelerate/decelerate, face movement/aim direction, real walk cycle with arm/leg/cloak motion. Torch sways with each step and trails during rolls.
- **Sword combo:** three chained swings (light, light, heavy finisher) with buffered input, distinct arc trails, hit windows, knockback, and a small forward step. Heavy finisher breaks skeleton guard. Combo resets after a short recovery window.
- **Dodge roll:** quick roll in the move direction (or facing if stationary), i-frames, cooldown, small torch sweep, ends in a crouch-to-stand recovery. Can cancel attack recovery, not hit-stun.
- **Hit flinch:** brief stagger with armor flash and knockback, plus invulnerability window after being hit.
- **Torch recoil:** each sword swing and dodge sweeps the torch volume. Rats and slimes in radius are pushed back, interrupted, and briefly cowed; a visible flame trail and ember burst sell it. Radius scales with torch upgrades.
- **Potion:** heals 2 hearts, short drink commitment; AI retreats before drinking. Auto-pickup fills potions to cap.

### 5.2 Hit feel

Every damaging hit: 40–80 ms hit-pause (scaled by damage), small camera shake, white emissive flash on the victim, knockback along the hit direction, sparks for armour/stone or bone chips/goo for the matching enemy, hit sound, and HUD/health update. Kills burst into persistent bone/goo debris that remains 15–25 seconds, plus coins that scatter and magnetize to the hero. Boss hits use heavier pause/shake but still short.

### 5.3 Enemies

| Enemy | Base behavior | Counterplay / readability |
| --- | --- | --- |
| Skeleton | Approaches, guards from the front, raises sword for a 0.5–0.6 s wind-up, then swings in an arc; recovers slowly. | Frontal hits are blocked with a clang and spark. Openings are wind-up/recovery, flank/rear hits, and the heavy combo finisher. Eyes glow cold blue; wind-up has a clear pose and glint. |
| Giant rat | Pack of 2–4; circles at mid range, telegraphs a short dash, bites, then darts out. | Fast but fragile. Wide swings, facing the pack, and torch recoil interrupt and push them away. Red eyes, low profile, clear dash crouch. |
| Slime | Hops slowly toward the hero, bodies block, contact/slam damage. A full slime splits into two small slimes when struck; small ones do not split. | Slow and predictable; torch recoil makes them cower and shrink; splitlings die quickly. Glowing core and wet hop sound. |
| Boss (every 3rd depth) | Larger arena, boss health bar, three telegraphed attacks, phase change at half health. Drops the key, gold, and a potion. | Every attack has a floor tell and a dodge window. See below. |

Boss rotation:

- **Depth 3 — Bone Colossus:** overhead slam (circle AoE), wide cleave (frontal arc), bone shard line/volley. Summons one or two skeletons at half health.
- **Depth 6 — Flood Warden:** trident thrust line, circular whirl, slime summons + puddle slam.
- **Depth 9 — Forge Tyrant:** hammer slam with lingering vent zones, line charge, ember fan. Later cycles reuse these with higher health/damage and tighter timings.

Boss bar appears when the boss is engaged and shows name and health. Bosses never leave the arena; the entrance closes until the fight ends.

### 5.4 Pickups, economy, shrine

- Coins: scatter from kills/chests with physics, then magnetize within a radius, adding gold with a rising chime. Gold persists for the run.
- Potions: drop from kills/chests at a modest rate; cap 3; picked up by walking over them.
- Chests: one or two per floor, guarded; open for 8–15 gold and a potion chance.
- Key: dropped by a marked key guardian (elite skeleton or similar) in the key room, or by the boss on boss floors. Distinct warm-gold glow and HUD toast when collected.
- Locked stair door: opens automatically on approach with the key; toast and sound.
- Shrine: one per floor in the stair antechamber, interact to buy. Three tracks with escalating costs and visible effects:
  - **Vitality:** +1 max heart and heal 1.
  - **Blade:** +damage, slightly longer/brighter sword and heavier impact effects.
  - **Torch:** wider light pool, brighter flame, larger recoil radius, stronger ember trail.
- Economy tuned so a typical floor yields at least one affordable upgrade, with upgrade costs rising so the hero grows visibly but not trivially. AI buys using the same purchase function and UI state as the player.

### 5.5 Death and restart

- At 0 hearts: brief slow-motion hit, then a death card with depth reached and monsters slain.
- Card lasts about 4 seconds, then a new run starts automatically with a new seed and fresh hero. No input required.
- If the player was in control, the new run starts in attract mode.

## 6. Self-playing AI (attract mode)

### 6.1 Principles

- Same Intent API, same hero controller, same speeds, cooldowns, collisions, and rules. The AI never moves an entity directly, never sees hidden enemy state beyond what the game state exposes to the player controller, and never gets bonus resources.
- Two layers: a **reactive combat layer** that can override movement/actions every tick (dodge a telegraphed attack, finish a combo, retreat to drink, avoid a trap) and a **goal layer** that chooses where to go next.
- Seeded AI PRNG for tie-breaking, strafe direction, preferred purchase order, and room-order choices. Run and floor seeds are newly generated, so successive minutes and runs differ.

### 6.2 Goal selection

Priority order, with combat reactions able to interrupt at any time:

1. **Emergency:** heal when hurt below the potion threshold and a potion is held; if no potion, play safer and seek a potion drop.
2. **Clear current room:** fight enemies that have noticed the hero or are in the current room, targeting the most dangerous enemy (boss > key guardian > skeleton > slime > rat pack, adjusted by distance and current health).
3. **Loot:** pick up the key if dropped; open an unopened chest when the room is safe; collect potions.
4. **Unlock:** if the key is held and the stair door is locked, path to the door.
5. **Shop:** at the shrine, buy the best affordable upgrade (prefer sword/torch early, hearts when hurt or when other tracks are expensive).
6. **Descend:** take the stairs once in the stair room and no affordable/needed purchase remains.
7. **Explore:** path to the next reachable unvisited or uncleared room through the room graph, preferring the key room and the critical path.

The current goal name is exposed in `state().goal` and never changes every tick.

### 6.3 Navigation and anti-stuck behavior

- Goal positions are resolved to walkable cells; the hero follows an A* path with string-pulled waypoints, steering toward a look-ahead point, and local separation from monsters.
- Doors are handled as goals/interactions, so the hero never pushes forever against a closed door. Corridors and doorways are validated at generation time to be wide enough for pathing.
- **Stuck detection:** low displacement toward the waypoint for ~1 second triggers a path recompute and a sidestep along a valid neighbor. Three failures blacklist the target for several seconds and pick another goal.
- **Oscillation detection:** if the hero repeatedly switches between the same two goals or stays within a small radius without progress, the watchdog applies a longer blacklist and forces a new goal or a different approach side.
- **Watchdog:** progress events are enemy damage/kill, new room entered/cleared, pickup, chest opened, key found, door unlocked, purchase, descend, or potion used. If none occurs for 6 seconds, the current target is blacklisted temporarily and a new goal is selected. A 6-second progress age is visible in telemetry.

### 6.4 Combat policy

- Close distance along a real path; begin the combo when the target is inside the first hit's arc. Buffer the next combo hit while the target remains in reach and no dodge is required.
- Face the target before attacking; re-aim between combo steps. Do not spam attacks out of range.
- Skeleton: approach, bait the wind-up, dodge through or step out of the arc, then punish recovery or circle to its flank/rear; use the heavy finisher to break a raised guard. Never trade into a guarded front.
- Rats: keep the pack in front, use wide swings and torch sweeps as they dart in, and back toward open space if flanked.
- Slimes: hit at max range, sweep the torch to interrupt hops, and finish splitlings before moving on.
- Boss: stay out of telegraphed floor zones, dodge at the last safe moment, punish recovery windows, and drink during phase transitions or after a dodge.
- Traps: nav cost steers paths around them; the AI may hold a position near a trap to let a charging enemy cross it.
- The AI uses the same dodge cooldown, attack commitment, potion commitment, and i-frames as the player.

### 6.5 First-minute showcase

A beat tracker records the first time each mechanic appears in a run. Floor 1's layout, enemy placement, and gold drops are tuned for a compact skilled run:

| Approx. time | Beats |
| --- | --- |
| 0–5 s | Title fades over live play; hero walks out of the start room with real gait and torch sway. |
| 5–20 s | First corridor/room fight: sword hits, combo, kill, bone/goo burst, coin magnet, hit flinch, at least one dodge and one telegraphed enemy attack. |
| 10–25 s | First chest opened for gold/potion; hero takes damage and later drinks a potion when hurt. |
| 20–35 s | Torch recoil visibly pushes a rat or slime; key guardian defeated; key collected with toast. |
| 35–45 s | Locked stair door unlocks with toast and sound; shrine purchase made with visible upgrade. |
| 50–70 s | Hero takes the stairs and depth becomes 2. |

Targets are "about a minute": 60–75 seconds is acceptable if fights read better with a few extra seconds. Boss, traps, and death/restart are tracked separately and validated in later floors/tests rather than forcing an artificial death in the first minute.

### 6.6 Hand-over and return to attract

- On boot, mode is `attract` and the AI starts immediately.
- First `keydown`, `pointerdown`, `touchstart`, or gamepad input:
  - Enables audio if not yet enabled (any gesture, including the sound hint click).
  - Sets mode to `player`, zeroes the AI intent, and marks the triggering event consumed so it causes no move/attack/dodge.
  - Keeps the run exactly as it is.
- While in `player` mode, each human input resets the 4-second idle timer. Held movement keys keep the timer alive.
- After 4 seconds without input, mode returns to `attract`; the AI builds a fresh plan from the hero's current position and state.
- Death card ignores hand-over until the new run starts, which begins in attract mode.
- Input mapping: WASD/arrows move, Space attack, Shift dodge, `Q` potion, `E`/gamepad interact, gamepad left stick + face buttons. Touch/click only takes over and enables audio; an optional minimal touch movement/attack layer can be added without adding on-screen text.

### 6.7 Attract-mode timing

- Attract starts on load, not after the title.
- After any idle menu/card state, attract resumes automatically; death card auto-restarts after ~4 seconds, well inside the 15-second requirement.
- The AI runs in real time while the tab is visible; returning to a hidden tab resumes without a large time step.

## 7. HUD, text, and audio

### 7.1 HUD and text

- Embedded bitmap pixel font (5×7 or similar) drawn at integer scale on the overlay canvas; legible at 1280×720 and above.
- Top-left cluster: hearts, gold count, depth, monsters slain.
- Boss bar: bottom or top center, only during a boss fight, with name and health.
- Toast line: key found, door unlocked, upgrade bought (short, one at a time).
- Title: `TORCHLIGHT DEPTHS` for ~2 seconds at start, placed so it does not obscure the hero/play area; fades out and never returns except on reload.
- Death card: "YOU FELL" style heading, depth reached, monsters slain; auto-dismisses.
- Sound hint: small "click for sound" in a bottom corner, unobtrusive, disappears once audio is enabled.
- No debug text, no control legend, no other overlays.

### 7.2 Audio

- Web Audio graph: source nodes → per-category gains → master gain → compressor → destination. Created lazily; nothing throws if the context is suspended or unavailable.
- Loops: low dungeon drone (detuned oscillators + filtered noise), torch crackle (filtered noise + random pops), optional room ambience.
- One-shots: stone footsteps synced to walk cycle, sword whooshes, metal/stone impacts, block clang, monster squeals/hisses/hop squelch, coin chimes, chest creak, key jingle, door unlock, stairs descent, purchase shimmer, death toll, heartbeat at low health.
- Spatialization: stereo pan and gain from screen position/distance to hero; global throttle so many simultaneous hits do not clip or stack into noise.
- Sound hint click enables audio and resumes the context. No sound plays before a gesture. Game logic never waits for audio.

## 8. Test and verification plan

### 8.1 Automated browser tests (Playwright against the built single file)

| Area | Checks |
| --- | --- |
| Boot | Page loads from `file://` and a static server; `window.__game` exists; mode is `attract`; no console errors/warnings from the game; title shown then gone; hero has moved and fought within 10 s without input. |
| Framing | At 1280×720, 1440×900, 1920×1080, and a narrow window: hero projected height is ~9–12% of viewport; room occupies most of the frame; canvas fills window and resizes without distortion. |
| Attract progress | 30 s run: hero moves, attacks, kills, takes damage, opens chest, gold/slain rise. 90 s run: depth has advanced or is imminent. 5-minute run: multiple depths, shrine purchase, boss on depth 3, no 6+ s stalls. |
| Showcase beats | Telemetry confirms move, attack, combo, dodge, torch recoil, damage taken, kill, coin, chest, potion, key, unlock, purchase, descend within the first ~75 s on floor 1. |
| AI quality | Watchdog fires when progress is artificially blocked and a new goal is chosen; no 6 s without progress in normal runs; hero displacement shows no long idle/jitter; goal does not flip every tick; different seeds produce different paths/behaviors. |
| Same rules | AI and human-controlled runs use identical speed, attack range, cooldown, dodge i-frames, and collision; AI never changes `hero.x/z` outside physics; test compares travel times over a fixed path. |
| Hand-over | `W` keydown -> mode `player`, hero not attacking/dodging from the key itself, then moves; idle 4 s -> mode `attract` and AI continues; click/touch -> mode `player` with no attack; clicking sound hint enables audio and hands over; run state (depth, gold, hp) is preserved across hand-over. |
| Input | WASD/arrows move, Space attacks, Shift dodges, `Q` drinks, gamepad mapping works with a mocked/connected pad. |
| Collision | Hero cannot cross walls, closed doors, pillars, crates, chests, bars, or other monsters. Paths around props exist. Monsters do not overlap/pass through the hero or each other. Locked door blocks until key. |
| Combat rules | Skeleton blocks frontal hits and takes damage from flank/rear/heavy; rats dart and recoil from torch; slimes split once and splitlings do not; trap damages both factions; hit-pause/shake/flash/knockback events fire; combo has three steps; dodge grants i-frames. |
| Boss | Depth 3 reaches a boss with a health bar, all three attack telegraphs, phase change, key drop, and death; boss repeats on depth 6. |
| Progression | Chests/kills give gold/potions; potion heals and is consumed; each shrine track can be bought, deducts gold, changes stats/appearance; costs rise; floor-to-floor enemy scaling. |
| Death/restart | Forced death shows card with depth and slain, then a new run starts with a new seed automatically; mode is attract; all HUD state resets. |
| API | `state()` shape and types; every documented `act` works; test helpers do not leak into normal AI. |
| Audio | Before gesture no AudioContext errors; after click hint or first gesture audio is enabled; all required sound event types can be triggered with finite gain; no clipping exceptions. |
| Performance | No per-frame console errors; draw calls/triangles within budget; frame-time telemetry at 1080p on the reference machine averages near 60 fps; low-res target is about half resolution; resize/DPR changes handled. |
| Soak | 10+ minute headless run: depth continues to increase, restarts work, no stuck AI, no unbounded entity/particle growth, no console errors. |

### 8.2 Visual QA

- Screenshot review at 1440×900 and 1920×1080 for every theme and the boss arena, plus a depth-8 darker floor.
- Check: hero reads at ~10% height; room fills frame; torch and 2–4 room flames visibly pool on walls/floor; moving shadows from pillars/crates/bars/monsters; unlit areas blue-grey but legible; warm/cold contrast; no haze/bloom smear; center band razor sharp; only top/bottom edges softened; dither visible only as fine gradient texture; pixel font legible; no unintended text.
- Automated image checks as guardrails, not replacements for review: center-band sharpness (high-frequency energy) greater than top/bottom edges; no pure-black frame majority; mean luminance in a readable band; shadow/highlight hue split; dither amplitude below a screen-door threshold.
- Compare two screenshots of the same room with the hero stationary vs moving to confirm torch shadows move.

### 8.3 Test assets

- `npm run build` produces the single HTML.
- `npm run test:unit` covers RNG, dungeon validation, pathfinding, combat rules, economy.
- `npm run test:e2e` runs Playwright against the built file and writes screenshots/telemetry to `artifacts/`.
- `npm run test:soak` runs the long unattended simulation.
- No test hooks or debug UI appear in the final page; `window.__game` is the only exposed surface.

## 9. Milestones

### M1 — Rendering foundation

- Build pipeline to one HTML; Three.js bundled.
- Fixed-step loop; orthographic camera; a handcrafted test room with floor, walls, pillars, crates, bars.
- Half-res render target, post shader (tilt-shift, tone map, vignette, Bayer dither, grain), HUD overlay skeleton.
- Hero blockout with torch shadow-casting point light and flicker; 2–4 room flame lights.
- **Exit gate:** screenshot shows close framing, warm pools, cool shadows, moving shadows, sharp center band, subtle dither; no console errors; no fog/bloom.

### M2 — World, movement, collision, navigation

- Dungeon generator with rooms/corridors, themes, validated connectivity; wall cut-away; full prop set.
- Hero movement/walk cycle, collision sliding, doors, agent separation.
- Nav grid, A*, path smoothing, local steering, door handling.
- **Exit gate:** hero can traverse a generated floor without clipping; walls cut away; pathfinding reaches every valid target; themes differ visibly.

### M3 — Combat, enemies, traps, feel

- Three-hit combo, dodge, flinch, torch recoil, particles, hit-pause, shake, flash, knockback, drops.
- Skeleton, rats, slime (with split), trap system.
- **Exit gate:** all combat rules pass; fights read clearly in screenshots; traps hurt both sides.

### M4 — Run loop, bosses, progression

- Chests, key/guardian, locked door, shrine, stairs, floor scaling, death card and restart.
- Three boss archetypes and boss bar on every third depth.
- **Exit gate:** unattended run reaches depth 3, beats the boss, buys upgrades, and descends; floor time is 1–2 minutes; restart works.

### M5 — Attract-mode AI

- Intent-based controller, goal selector, navigation/anti-stuck, combat policies, watchdog, seeded variation.
- First-floor showcase tuning and beat telemetry.
- Hand-over/return-to-attract, input mapping, gamepad.
- **Exit gate:** 60–75 s showcase checklist passes; 10-minute soak with no stuck/idle; hand-over tests pass; AI plays indistinguishably from a competent human.

### M6 — Audio, HUD, text polish

- All synthesized sounds and mixer; sound hint gating.
- Bitmap font, hearts/gold/depth/slain, boss bar, toasts, title, death card.
- **Exit gate:** no audio errors; HUD legible; only allowed text visible; title fades in ~2 s.

### M7 — Hardening and final delivery

- Performance pass: merge/instance geometry, cap particles/lights, tune shadow size, check 60 fps.
- Full E2E, soak, resize/mobile-aspect, visual QA across themes.
- Build final `torchlight-depths.html`; verify offline load and zero console errors.
- **Exit gate:** every row in the acceptance matrix passes; final file is the only runtime artifact needed.

## 10. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Torch cube shadows + many lights miss 60 fps | Only hero torch casts dynamic shadows; room lights are cheap; half-res target; merged static geometry; active-room light culling; shadow map size and particle caps tuned from profiling. |
| Tilt-shift blurs the play area or creates halos | Zero blur inside the hero band; depth-weighted taps; band centered on projected hero Y; screenshot sharpness checks; bias toward under-blurring edges. |
| Dither becomes a screen-door pattern | Many tonal levels and sub-step amplitude; applied after tone mapping at low-res pixel scale; visual review of gradients and dark walls. |
| Scene is too dark or washed out | Low cold ambient plus generous torch pools; no fog/bloom; tone-map and grade tuned against screenshots across all themes and late depths; torch upgrades increase light. |
| AI looks robotic or gets stuck | Intent-only control, real paths, clear goal priority, watchdog and oscillation blacklists, seeded variation, long soaks, telemetry for goal age and progress age. |
| Floors too short/long or 60 s showcase slips | Floor 1 hand-tuned compact; room count/enemy stats/gold economy tuned from timing telemetry; beat tracker exposes gaps. |
| Bosses cannot fit the first-minute showcase | Bosses are on depth 3 by design; first-minute checklist covers recurring mechanics and a full floor cycle, bosses/traps/death are verified on later floors and tests. |
| Wall cut-away reveals gaps or shadows pop | Cut to low stubs rather than alpha fades where possible; animate height; disable tall shadow casting while cut; test corridor junctions. |
| Bundle becomes unwieldy | Modular source plus a one-command bundler; final HTML is generated, not hand-edited. |
| Audio blocks or errors before gesture | Lazy context creation, suspended-safe scheduling, click-to-enable, try/catch at the audio boundary, no game logic dependency on audio. |
| Hand-over triggers an unwanted action | Consume the triggering event before sampling input; zero AI intent on switch; explicit tests for key, click, touch, and sound-hint click. |

## 11. Acceptance matrix

| Requirement group | Where it is satisfied | Primary verification |
| --- | --- | --- |
| Single self-contained HTML, offline, zero console errors | Build pipeline, M1/M7 | Load via `file://` and static server; console capture |
| Close isometric camera, hero ~1/10 height, room fills frame | Camera/framing | Projection tests at four viewport sizes + screenshots |
| Dark but readable, warm torch pools, cold blue-grey shadows | Lighting/grade | Screenshot review and luminance checks across themes |
| Torch moving shadows; 2–4 lit room flames; cold accents; embers; dust | Lighting/props/particles | Visual QA, shadow-motion screenshot pair, scene telemetry |
| Half-res nearest render, subtle Bayer dither, tilt-shift, vignette, grain, no haze/bloom/smear | Post pipeline | Post shader review, center/edge sharpness checks, screenshots |
| Procedural dungeon, props, cut-away walls, themes, increasing depth pressure | World generation | Generation validation tests + screenshots per theme |
| Skeletons, rats, slimes, bosses with distinct behavior and readability | Enemy systems | Combat rule tests, boss tests, visual QA |
| Hero build, walk, 3-hit combo, dodge, flinch, torch sway/recoil | Hero/combat | Input tests, animation screenshots, rule tests |
| Hit-pause, shake, flash, knockback, chips/goo, coin magnet, sound | Combat feel | Event telemetry tests + visual/audio checks |
| Chests, potions, gold, shrine upgrades, visible growth, 1–2 min floors | Progression | Run tests, stat/appearance checks, timing telemetry |
| Self-playing from load, explores/fights/loots/shops/descends forever | AI/run loop | 60–75 s showcase, 5-minute and 10-minute soaks |
| Optional controls, gamepad, 4 s idle return, no stuck | Input/AI | Hand-over and input tests |
| Death card then automatic fresh run | Run flow | Forced-death test and natural soak deaths |
| Enemies in every room and most corridors, frequent fights | Generation/spawn budget | Room/corridor spawn audit + 30 s fight-frequency telemetry |
| HUD only allowed text, pixel font, title ~2 s, toasts, boss bar | UI | DOM/canvas state tests + screenshots |
| No clipping through walls, pillars, props, monsters | Collision/nav | Collision tests + generated-floor path audit |
| `window.__game.state()` and `act()` | Test API | API contract tests |
| Synthesized sound and click-for-sound hint, no waiting for input | Audio/UI | Audio tests + autoplay boot test |
| Attract-mode quality: real physics, purposeful targets, 60 s mechanics, progress, 6 s watchdog, seeded variation, clean hand-over | AI controller | Showcase beat telemetry, watchdog/oscillation tests, hand-over tests, multi-seed runs |
| 60 fps, resize cleanly, fills window | Loop/render/perf | Frame-time telemetry, resize tests, draw-call budget |

## 12. Decisions to confirm before or during M1

These are resolved as stated in SPEC.md and this plan unless changed:

1. **Shrine location:** stair antechamber on each floor, not a separate between-floor screen.
2. **Potion for humans:** `Q` (plus gamepad face button); AI drinks at low health.
3. **AI resume delay:** 4 seconds without input.
4. **First-minute showcase vs. boss timing:** the first 60–75 seconds show all recurring floor mechanics and a floor change; the first boss arrives on depth 3 around 2.5–3.5 minutes because floors are 1–2 minutes and bosses are every third depth.
5. **Torch recoil trigger:** automatic sweep on sword swings and dodge rolls; no dedicated button.
