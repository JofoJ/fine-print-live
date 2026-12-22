# Testing and Verification

## Commands

```bash
npm run build
npm run test:unit
npm run test:e2e
npx playwright test tests/e2e/<file>.spec.js --reporter=line
npx playwright test -g "<substring>" --reporter=line
npx playwright test --repeat-each=3 -g "<flaky test>" --reporter=line
```

- Playwright config: `playwright.config.js` (Chromium headless, 1280×720, 1 worker, 30 s default timeout, output under `artifacts/test-results`, ignored by git).
- Unit tests: Node `node:test`, files under `tests/unit/*.test.mjs`.
- E2E tests run against root **`torchlight-depths.html`**, not `src/` directly. Run `npm run build` after every `src/` change before testing.
- Screenshots are written to `artifacts/screenshots/` (ignored).
- The Playwright Chromium build is installed locally (`~/Library/Caches/ms-playwright/chromium-1260`).

## Current test inventory (at T41)

- **Unit:** **64 tests passing** (`tests/unit/`, 17 files):
  `core`, `materials`, `camera`, `movement`, `navigation`, `dungeon`, `templates`, `themes`, `cutaway`, `combat`, `pickups`, `loot`, `progression`, `bosses`, `depthScaling`, `ai`, `ai-flow`.
- **E2E:** **119 tests in 38 spec files** (`npx playwright test --list`), including:
  `api`, `smoke`, `render`, `textures`, `testroom`, `lighting`, `post`, `hero`, `camera`, `movement`, `navigation`, `dungeon`, `templates`, `themes`, `cutaway`, `interactables`, `combat`, `vfx`, `torchrecoil`, `loot`, `progression`, `enemies`, `rats`, `slimes`, `traps`, `bosses`, `descent`, `run`, `ai`, `ai-combat`, `ai-flow`, `controls`, `soak`, `hud`, `audio`, `polish`, `performance`, `acceptance`.
- **Soak:** `npm run test:soak` runs `scripts/soak.mjs` for 600 simulated seconds on `soak-b,soak-g` (or pass `--duration`, `--seeds`, `--json`). Last run: both seeds pass; `soak-b` has a natural death/restart; `soak-g` has none; both reach depth 7–8 with 9 purchases, a boss kill, zero watchdog/stuck events, bounded enemies/pickups, and zero console errors.

## Verification status

- At T41 the full Playwright suite passed: **117/117** before adding the 2 acceptance specs (`acceptance.spec.js`), which also pass separately; the final total is **119 tests**.
- `npm run test:unit`: **64/64 passing**.
- `npm run test:soak`: passing (see above).
- Full E2E takes about 8 minutes; use targeted specs during iteration and the full suite before release tasks.
- Note: Playwright's headless Chromium here uses SwiftShader (software rendering), so the performance spec treats adaptive quality conditionally: on slow software frames it asserts the adaptive fallback engages and trims non-primary lights/shadow resolution while keeping the half-resolution target and sharp band; on a fast GPU it asserts level 0 remains active. Budgets asserted in telemetry: draw calls ≤ 240, triangles ≤ 120k at 1080p.

## Fixture mode vs default dungeon

Most low-level tests need the hand-built test room because they rely on exact positions/colliders:

```js
import { openTestRoom } from './helpers.js';
const diag = await openTestRoom(page); // ?fixture=test-room&seed=fixture
```

- Fixture room: 12×9 interior, fixed pillars/crates/barrels/cell/bones/puddle, 4 flames + 1 rune, no doors/chests/enemies/traps, no cutaway, no dungeon. `world.fixture === true`, `world.dungeon === null`, `interactables.fixture === true`, `enemies.count === 0`, `traps.count === 0`.
- Default boot: generated dungeon. Use `openFile(page, { query: '?seed=name' })` from helpers. `openFile(page)` uses no query (random seed via `randomSeed()` unless `?seed=`).
- `openFile`/`openTestRoom` attach diagnostics (console errors, page errors, failed requests, external requests). Finish tests with `assertClean(diag)`.

## E2E helper conventions (`tests/e2e/helpers.js`)

- `fileUrl()` → `file://.../torchlight-depths.html`
- `fixtureUrl(seed)` → `?fixture=test-room&seed=...`
- `openFile(page, {query})`, `openTestRoom(page, {seed})`, `openHttp(page)`
- `attachDiagnostics(page)`, `assertClean(diag)`
- `captureScreenshot(page, name)` → `{buffer, file}`, `saveScreenshot(page, name)`
- `canvasInfo(page)`
- `tests/e2e/image.js`: `decodePng`, `meanAbsDiff`, `sharpnessInBand`, `meanLumaInRegion`, `imageLumaStats` for visual guardrails (tilt-shift sharpness, vignette, shadow motion).

## Deterministic stepping in tests

Tests usually drive the fixed loop synchronously inside one `page.evaluate`:

```js
const g = window.__game;
const advance = (s) => g.act('advance', { seconds: s });
g.act('testPlaceHero', { x, z, facing });
g.act('move', { x: 1, z: 0 });
advance(1.0);
g.state();
```

- Edge inputs (`attack`, `dodge`, `interact`, `potion`) are consumed and cleared by fixed systems.
- `advance(seconds)` runs `Math.round(seconds * 60)` fixed steps. Hit-pause steps are included (tick/time advance, systems skipped), so an action may start/land later than expected if a hit-pause is active.
- Do not mix real-time `waitForTimeout` with precise assertions unless you account for rAF advancing the game.
- `testFloorPacing` is an estimate, not real AI floor time. Real floor timing arrives with T34.

## Spec purpose map

| Spec | Covers |
| --- | --- |
| `api.spec.js` | `window.__game` shape, deterministic `advance`, seed query |
| `smoke.spec.js` | file:// and HTTP boot, no console errors/external requests, canvas fill |
| `render.spec.js` | half-res target, orthographic camera, resize, DPR 2 |
| `textures.spec.js` | procedural textures/materials render in fixture |
| `testroom.spec.js` | fixture room merged meshes/colliders/framing |
| `lighting.spec.js` | torch + 4 flames + rune counts, torch motion shadow diff, active-room culling |
| `post.spec.js` | dither/grade/vignette/grain settings, tilt-shift sharpness ratios, vignette |
| `hero.spec.js` | hero parts, projected height, idle/walk/roll/flinch rig poses |
| `camera.spec.js` | framing across 4 viewports, follow/look-ahead/clamp, focus band |
| `movement.spec.js` | acceleration/gait/footsteps, collision against walls/pillars/crates/barrels, sliding |
| `navigation.spec.js` | fixture nav grid, path around pillar, blocked-start snap |
| `dungeon.spec.js` | seed repeatability/variation, generated floor/nav paths, 10-seed reachability, active-room lights |
| `templates.spec.js` | plans for all room types, prop/slot counts, screenshots per room type |
| `cutaway.spec.js` | instanced tall wall lowering/restoring, collision unchanged, fixture no cutaway |
| `interactables.spec.js` | wooden door, locked door key behavior, chest open/blocking, stairs/shrine triggers, fixture empty |
| `combat.spec.js` | 3-hit combo, hit-stop freeze, miss, dodge i-frames, flinch/invuln, dummy render |
| `vfx.spec.js` | sword arc, sparks, debris lifetime, coin magnet, potion cap, bounded pools over 25 kills |
| `torchrecoil.spec.js` | sword/dodge recoil, skeleton immune, tier radius scaling, feel telemetry |
| `loot.spec.js` | chest 9–14 coins + potion, potion cap/drink/heal/full-HP no waste, boss potion drop |
| `progression.spec.js` | costs/deduction/insufficient/max, stat/rig/light effects, shrine auto-buy |
| `enemies.spec.js` | room population, skeleton block/flank/heavy guard break/kill drops, windup/swing hit, steering/separation |
| `rats.spec.js` | rat pack circle/dart/bite/retreat, single-rat retreat distance, telegraph render |
| `slimes.spec.js` | slime presence in rooms, split once into two smalls, smalls don't split, hop/slam, render |
| `traps.spec.js` | spikes hurt hero + i-frames + kill + hurt monsters, blade swing/hit, nav hazard avoidance, doorway clearance |
| `bosses.spec.js` | each boss: 3 attacks, telegraph, phase 2, drops/rotation; Flood summons; Forge charge movement |
| `descent.spec.js` | key guardian drop/collect, unlock, descend reset/persistence, auto-descent, depth-3 boss key and depth-4 reset |
| `run.spec.js` | room/corridor density, pacing estimate, depth 4 scaling/mood, death card timing, auto new run/reset |

## Flakiness rules learned so far

1. **Default-dungeon tests must clear enemies early.** Enemies spawn and attack during real-time waits. For timing-sensitive tests, call `g.act('testClearEnemies')` at the start, then `advance(0.2)` to flush any active hit-pause before placing the hero/attacking.
2. **Hit-pause delays stairs/traps/attacks.** After `testPlaceHero`, allow enough steps (e.g. `advance(0.15)`) before asserting `stairs.inside` or expecting `attack` to start. `testPlaceHero` does not clear `game.hitPause`.
3. **Traps are per-floor.** `testSetTrapsEnabled(false)` only affects the current floor's TrapSystem. Disable again after each descent if the test is trap-sensitive.
4. **Test helper kills must be real kills.** `testSetEnemyHp({hp:0})` sets `alive=false` directly and does **not** emit `kill`, so no key drop, coins, debris, or slain increment. To get drops, set hp to 1 and land a real hit (heavy finisher breaks skeleton guard).
5. **Don't assume `combat.killCount === 0` at test start.** A trap may already have killed something during a real-time wait. Capture a baseline and compare deltas.
6. **Guardian combos need cooldown suppression.** Use `testSetEnemyCooldown({id, cooldown: 99})` before a scripted 3-hit combo so the skeleton does not interrupt the hero mid-combo.
7. **Some tests depend on fixed seeds** (`trap-test`, `enemy-test`, `descent-test`, `run-test`, etc.). Reordering template/plan RNG calls can change layouts and break exact counts/positions.
8. **Full E2E is slow (8+ minutes).** Use targeted specs during iteration and run the full suite before major commits/release.
9. `test.setTimeout(60_000–90_000)` is used in long tests (density, bosses, descent, run, AI soak later).

## Adding tests for the remaining tasks

- AI/attract tests: prefer `act('advance')` chunks with telemetry checks; use `testPlaceHero`/`testClearEnemies` only for setup, never to fake AI progress. Add a fresh-run seed test.
- Hand-over tests: use real `page.keyboard.down/up`, `page.mouse.click`, `page.touchscreen.tap`, mocked gamepad; assert the triggering event causes no attack/dodge/move.
- HUD tests: query overlay canvas pixels or expose HUD telemetry (text values/visibility) via `telemetry()`; keep `#hud` separate from WebGL screenshot if needed.
- Audio tests: no AudioContext errors before gesture; click hint enables; assert finite gains/voices via audio telemetry.
- Theme tests (T31): screenshots per theme/depth and check theme tint/ambient/flame data in telemetry.
