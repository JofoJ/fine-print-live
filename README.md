# TORCHLIGHT DEPTHS

A self-playing 3D isometric dungeon action game in **one self-contained offline HTML file**. Open `torchlight-depths.html` in a modern desktop browser (WebGL2) and the hooded adventurer immediately begins exploring, fighting, looting, upgrading, unlocking the stair door, and descending — forever. No server, build step, key, click, or network connection is needed to watch it.

The same run can be taken over by a human at any time and handed back to the AI after a few idle seconds.

## Quick start

- **Play / watch:** open [`torchlight-depths.html`](./torchlight-depths.html) directly from disk (`file://`).
- **Rebuild after editing source:** `npm install && npm run build`.
- **Test:** `npm run test:unit`, `npm run test:e2e`, `npm run test:soak`.

The built file bundles Three.js, the game code, styles, procedural textures, the bitmap font, and all audio synthesis. There are no external assets or runtime network requests.

## Controls

The attract-mode AI starts immediately on load. The first key, click, tap, or gamepad input hands control of the **current run** to the player without firing an action of its own. After **4 seconds** without input, the AI resumes from wherever the hero stands.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move (screen-relative isometric) | `WASD` / Arrow keys | Left stick / D-pad |
| Attack (3-hit combo) | `Space` | A / Cross (button 0) |
| Dodge roll (i-frames) | `Shift` | B / Circle (button 1) |
| Drink potion | `Q` | X / Square (button 2) |
| Interact (chests, shrine) | `E` | Y / Triangle (button 3) |

- Mouse click / touch tap hands over; after hand-over, press and drag to move with a virtual stick.
- The corner **`click for sound`** button enables the synthesized Web Audio soundtrack and also counts as hand-over. Browsers require a gesture before audio can start.
- Input is ignored while the death card is showing; the next fresh run starts in attract mode.

## What is in the game

- **Dungeon:** seeded floors of 5–6 rooms joined by short 2-wide corridors, built from a procedural tile grid with doors, chests, stairs, a shrine, traps, and cut-away tall walls so the camera never loses the hero.
- **Themes:** Old Halls (1–2), Flooded Cells (3–5), Bone Crypt (6–8), Ember Forge (9–11), then the cycle repeats with darker/colder ambient light, extra dressing, and more crowded rooms. Each theme has its own stone/floor palettes, flame tint, ambient tint, cold/forge accents, and props (puddles, grates, bone piles, forge beds).
- **Hero:** procedural hooded adventurer with cloak, armour, raised torch, and sword; walk cycle, dodge roll, flinch, and a three-hit combo (the heavy finisher breaks skeleton guards). The torch is the shadow-casting key light; sword swings and dodge rolls also sweep the torch and recoil rats/slimes.
- **Enemies:** skeleton guards (frontal block, telegraphed swing, guard break), giant rat packs (circle, dart, bite, retreat), hopping slimes (one-time split into two small slimes), and a boss on every third depth — Bone Colossus, Flood Warden (summons slimes), and Forge Tyrant (hammer, charge, ember fan) — each with telegraphed attacks and a phase-two enrage at half health.
- **Traps:** timed spike plates and swinging pendulum blades that damage both the hero and monsters; the AI's navigation grid assigns hazard cost to trap cells.
- **Progression:** gold from kills/chests; potions (carry cap 3, heal 2); shrine upgrades for Vitality (+1 max heart and heal), Blade (damage + visible sword growth), and Torch (brighter/wider light and larger recoil radius), three levels each, bought with gold at the stair-antechamber shrine. The AI chooses upgrades by need and gold.
- **Run loop:** find the key guardian (or boss) for the floor key, unlock the stair door, shop, descend, and continue deeper. Death shows a four-second card with depth and monsters slain, then a fresh run starts automatically with a new seed.
- **Attract-mode AI:** uses the same `Intent`, physics, collision, combat, and interaction rules as a human; never teleports or cheats. It plans with A*, opens doors/chests, buys upgrades, dodges telegraphed attacks, drinks potions when hurt, avoids traps, and has a 6-second no-progress watchdog with a target blacklist. Its PRNG is seeded from the run seed.
- **Presentation:** half-resolution nearest-filtered WebGL target (about 0.5× CSS, capped 1280×720), orthographic 45° isometric camera, depth-aware tilt-shift with a sharp hero band, ACES grade, warm/cold lighting, subtle 64-level 4×4 Bayer dither, vignette, and light grain. No fog or bloom.
- **HUD:** embedded 5×7 bitmap pixel font drawn on a native-resolution 2D overlay: hearts, gold, depth, slain, boss health bar, key/unlock/upgrade toast queue, a two-second non-blocking title, death card, low-health red pulse, and the corner sound hint.
- **Audio:** lazily created Web Audio graph (master gain + compressor) with a low dungeon drone, torch crackle, and synthesized one-shots for footsteps, swings, hits/blocks, monster calls, coins, chests, keys, doors, stairs, purchases, potions, traps, boss telegraphs, and death. All voices are throttled and capped; no AudioContext exists before a gesture.
- **Adaptive performance fallback:** if sustained real frame time is slow (for example on a software GPU), the game trims non-primary room lights and shadow resolution after a short grace period while keeping the half-resolution target, sharp hero band, dither, and gameplay rules. Fast GPUs stay at full quality.

## Build and test

Requirements: Node.js 20+ (tested on Node 24), npm, and Playwright Chromium for E2E tests.

```bash
npm install
npx playwright install chromium   # first time only
npm run build                     # writes torchlight-depths.html
npm run test:unit                 # node:test unit suites
npm run test:e2e                  # full Playwright suite (slow, ~10+ minutes)
npm run test:soak                 # 10-minute simulated soak on two seeds
```

- `npm run build` uses esbuild to bundle `src/main.js` (including Three.js) into an inline IIFE and inlines CSS into `src/index.html`, writing the single root HTML file.
- Playwright runs headless Chromium at 1280×720 with one worker against the built file (`file://` and a local HTTP server in smoke tests). Screenshots and traces go to ignored `artifacts/` / `test-results/` directories.
- The soak script simulates ten minutes of fixed 60 Hz game time per seed via `window.__game.act('advance')` with no input, checking depths, bosses, purchases, natural deaths/restarts, watchdog/stuck counts, entity caps, and zero console errors. It can be run directly with `node scripts/soak.mjs --duration=600 --seeds=soak-b,soak-g --json`.
- Test helpers default to `?ai=0` so older deterministic tests can drive the hero manually; production/default boot (no `ai` query) runs the attract AI. New AI/control tests pass `ai: true` or load the file directly.

## Project layout

```text
torchlight-depths.html      built single-file deliverable
src/
  index.html, styles.css    page shell, HUD canvas, sound hint button
  main.js                   runtime wiring, systems, floor load/teardown, actions, telemetry
  core/                     fixed loop, seeded RNG, events, Intent
  game/                     Game, hero controller, combat, enemies, traps, pickups, loot,
                            progression, interactables, AI, beats, input
  world/                    collision, navigation/A*, seeded dungeon generator, room templates, themes
  render/                   WebGL pipeline, camera, post, lighting, textures/materials, geometry,
                            props, dungeon/test room renderer, cutaway, hero rig, enemy/interactable/
                            trap/combat views, VFX, particles, pixel font, HUD
  audio/audio.js            lazy Web Audio synth and mixer
  test/api.js               installs the window.__game surface
scripts/build.mjs           single-file esbuild bundler
scripts/soak.mjs            unattended soak runner
tests/unit/                 node:test suites (core, combat, movement, navigation, dungeon, templates,
                            themes, bosses, scaling, pickups, loot, progression, materials, AI, flow)
tests/e2e/                  Playwright specs for boot, rendering, lighting, post, themes, rooms,
                            movement, combat, enemies, bosses, traps, loot, progression, descent,
                            death/restart, AI showcase/flow/combat/soak, controls, HUD, audio,
                            performance and visual QA
docs/                       architecture notes, testing notes, gotchas, API reference, handoff
```

## Test surface

`window.__game` is the only test/debug surface; there is no debug UI or console output in the page. It exposes:

- `state()` — hero, depth, gold, slain, AI goal, mode (`attract`/`player`), game state, seeds, room, boss, death card, beats, timers, audio flag, time/tick.
- `telemetry()` — detailed read-only snapshots of render, lighting, assets, camera, AI, input, audio, HUD, performance, combat, enemies, traps, pickups, loot, progression, navigation, and world/theme data.
- `act(name, args)` — dispatches real player/system actions and deterministic test helpers; returns `{ ok: true, result }` or `{ ok: false, error }`.

See [`docs/API.md`](./docs/API.md) for the full action list, telemetry fields, events, and query parameters. Other notes: [architecture](./docs/ARCHITECTURE.md), [testing](./docs/TESTING.md), [gotchas](./docs/GOTCHAS.md), [remaining work / handoff](./docs/REMAINING_WORK.md).

## URL parameters

| Parameter | Purpose |
| --- | --- |
| `?seed=<string>` | Sets the run seed; the same seed and depth generate the same floor and seeded AI variation. |
| `?fixture=test-room` | Loads the deterministic hand-built test room used by low-level visual/mechanics tests. |
| `?ai=0` | Disables the attract AI for deterministic scripted tests. Default (absent or any other value) runs the AI. |

## Design notes

- Everything is simulated at a fixed 60 Hz step; presentation interpolates/catches up in `requestAnimationFrame`.
- Hit-pause freezes all fixed systems briefly on impactful hits.
- The AI writes only `Intent` fields (movement, attack, dodge, potion, interact, preferred shrine upgrade); it never directly moves the hero, deals damage, or bypasses collision/combat.
- `docs/GOTCHAS.md` records the subtle traps found while building the game (hit-pause, test helpers, chest/shrine nav blockers, guard mechanics, boss placement, HUD/post screenshot isolation, adaptive quality, etc.).
