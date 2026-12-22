# Handoff / Current State

## Snapshot

- **Last task committed:** T30 — depth scaling, death/restart, floor pacing.
- **Latest code commit:** `a07aa05 T30 run: add depth scaling, death and restart, and floor pacing`.
- **Task progress:** T00–T30 done; **T31–T42 remain**. See [TASKS.md](../TASKS.md).
- **Working tree:** clean before this docs commit; docs were added after T30 as a docs-only commit.
- **Git:** branch `main`, 31 commits through T30.
- **Tests at T30:** 56 unit tests passing. 81 Playwright E2E tests exist across 27 files. See [TESTING.md](./TESTING.md) for exact verification status — the full 81-test suite has **not** been re-run in one pass after T30.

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
