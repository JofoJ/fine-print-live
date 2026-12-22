# Handoff / Current State

## Snapshot

- **Implementation status:** all tasks **T00–T40** are implemented and committed. **T41** adds full acceptance coverage, the README/API docs, and the final soak verification. Only **T42** (acceptance audit + `v1.0.0` tag) remains.
- **Final architecture docs:** see [README.md](../README.md) and [API.md](./API.md) for the current feature set, controls, build/test commands, and `window.__game` reference. Older sections below describe the T30-era runtime and remain useful for system-level details; later modules added: `src/game/ai.js`, `beats.js`, `input.js`, `src/audio/audio.js`, `src/render/pixelFont.js`, `hud.js`, `scripts/soak.mjs`.
- **Git:** branch `main`; every task has its own commit; task checkboxes in `TASKS.md` are updated in the same commit as the task. Built `torchlight-depths.html` is included in every commit that changes runtime source.
- **Tests at T41:**
  - Unit: **64/64 passing** (`tests/unit/`, 17 files).
  - E2E: **119 tests in 38 files**, all passing (full run 117 tests in 8.0 min, plus the 2 acceptance specs added at T41; acceptance spec passes).
  - Soak: `npm run test:soak` passes — `soak-b` reaches depth 7 with a natural death/restart, `soak-g` reaches depth 8; both have 9 shrine purchases, a boss kill, zero watchdog/stuck events, bounded entity counts, and zero console errors.
- **Next step:** **T42** — audit every acceptance row in `PLAN.md`/`SPEC.md` against the built file, write `ACCEPTANCE.md`, tag `v1.0.0`, verify clean tree and final offline/soak checks.

## What the game is right now

The page loads immediately, generates a floor, renders it, and simulates it. It is a **functional simulation/rendering vertical slice**, not yet a complete game:

**Working**
- Single-file build pipeline and Playwright test harness.
- WebGL2 orthographic isometric renderer, half-resolution nearest target, depth-aware tilt-shift, ACES tone map/grade, vignette, 64-level Bayer dither, film grain.
- Procedural textures/materials, prop kit, generated dungeon (5–6 rooms + 2-wide corridors), themes metadata, room templates, low walls + instanced tall-wall cutaway.
- Lighting: shadow-casting hero torch, 2–4 lit braziers per room, cold rune accents, embers, dust, active-room culling, torch upgrades.
- Hero model/rig with idle/walk/roll/flinch/attack poses, sword aura, raised torch.
- Hero controller: movement/collision/sliding, 3-hit combo, dodge with i-frames, flinch/knockback, potion drinking, torch recoil sweep, sword/torch tiers, death.
- Enemies: skeleton (front guard, heavy guard break), giant rats (packs, circle/dart/retreat), slimes (hop, one-time split), three bosses on every third depth (Bone Colossus, Flood Warden, Forge Tyrant) with 3 telegraphed attacks, phase 2, boss bar data.
- Traps: spike plates and pendulum blades, damaging hero and monsters, i-frame-aware, navigation hazard cost.
- Pickups: coins with magnet/gold, potions with cap 3 and magnet, key pickup; VFX pools for sparks, debris, sword arc, torch trail.
- Loot: kills drop coins (VFX) and chance-based potions; chests give 9–14 coins + 1 potion; bosses always drop a potion.
- Progression: shrine upgrades (Vitality/Blade/Torch, 3 levels each), costs, gold deduction, visible/stat effects, reset on new run.
- Floor flow: key guardian (non-boss floors) / boss (boss floors) drops key, locked exit door opens with key, stairs auto-descend after 0.5 s or via `act('descend')`, next depth regenerates floor while gold/upgrades/slain persist.
- Depth scaling: enemy HP/damage, extra monsters, corridor rat packs (≥60% of corridors), darker/colder ambient.
- Death: death card state (`gameState: "deathCard"`, `deathCard: { depth, slain, timeLeft, total }`), automatic new run after 4 s with new seed, resources/upgrades reset.

**Not built yet**
- Attract-mode AI (hero stands idle by default; enemies attack it). This is the biggest missing piece.
- Human controls: keyboard/gamepad/touch and hand-over/return-to-AI.
- HUD drawing (overlay canvas `#hud` exists and is resized, but is blank), title, toasts, death-card UI, boss health bar, sound hint.
- Audio (Web Audio synth/mixer).
- Full theme dressing (T31): themes currently mostly metadata; visuals use the same stone/floor/flame look across depths, with only cold rune color, depth mood, and enemy scaling varying.
- Performance tuning/soak/final acceptance.

## Where to resume

Next task is **T31 — Theme dressing: flooded cells, bone crypt, ember forge** (see [REMAINING_WORK.md](./REMAINING_WORK.md#t31)). Before or during T31, run the full E2E suite once to confirm the T30 changes did not regress the remaining specs (see [TESTING.md](./TESTING.md)).

After T31, the critical path is AI + hand-over + HUD + audio:
`T32 AI core → T33 AI combat → T34 AI economy/showcase → T35 hand-over/input → T36 soak → T37 HUD → T38 audio → T39 polish → T40 perf → T41 E2E/docs → T42 release`.

## Commands

```bash
npm run build          # rebuilds torchlight-depths.html from src/
npm run test:unit      # node:test unit suites
npm run test:e2e       # all Playwright E2E tests (slow; 8+ min)
npx playwright test tests/e2e/<file>.spec.js --reporter=line
npx playwright test -g "<test name>" --reporter=line
```

Playwright's Chromium is already installed in the local cache. Tests run against the committed root `torchlight-depths.html`; **always run `npm run build` after changing `src/` before running E2E tests**.

## Useful entry points

- `src/main.js` — persistent systems, floor loading/teardown, death/restart, all `window.__game.act` actions, telemetry.
- `src/game/heroController.js` — hero physics/combat/dodge/potion/torch sweep.
- `src/game/enemies.js` — enemy/boss AI, spawning, scaling, key drops, recoil.
- `src/game/combat.js` — shared swing/damage/hit-pause/shake/knockback.
- `src/world/dungeon.js` + `templates.js` + `themes.js` — generation and plans.
- `src/render/dungeonRenderer.js` + `lighting.js` + `post.js` — visuals.
- `src/test/api.js` — installs frozen `window.__game` (`state`, `act`, `telemetry`).

## Runtime facts worth knowing

- URL query: `?seed=anything` sets the run seed; `?fixture=test-room` loads the deterministic fixture room for lower-level tests. Both can be combined.
- Default mode is `attract`; until AI exists, hero input is zero and it idles. `state().mode` is still `"attract"`.
- `game.gameState` is `"playing"` or `"deathCard"`.
- Hit-pause is implemented inside `Game.step`: while `game.hitPause > 0`, **all** fixed systems are skipped (only tick/time advance).
- `window.__game.act` returns `{ ok: true, result }` or `{ ok: false, error }`; it does not throw to callers.
- Build output is roughly 772 KB; Three.js is bundled inline, no external requests.
