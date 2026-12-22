# TORCHLIGHT DEPTHS — Acceptance Audit (v1.0.0)

Audit date: final release pass (T42).  
Deliverable: [`torchlight-depths.html`](./torchlight-depths.html) — one self-contained offline HTML file (~845 KB).  
Game/package version: `1.0.0`.

## Verification environment

- Node.js `v24.1.0`, npm `11.9.0`.
- Playwright `1.66.1` with bundled Chromium.
- Headless E2E: Chromium SwiftShader software WebGL2 (used for all automated tests).
- Hardware reference: Chromium headed with `--use-angle=metal` on Apple M4, 1920×1080 (ANGLE Metal Renderer).
- Build: `npm run build` (esbuild bundles `src/main.js` + Three.js, inlines CSS into `src/index.html`).

## Final verification runs

| Check | Result |
| --- | --- |
| `npm run test:unit` | **64/64 passing** (17 files) |
| `npm run test:e2e` | **119/119 passing** (38 spec files, ~8 minutes) |
| `npm run test:soak` | **Passing** — `soak-b`: depth 7, 201 slain, 9 purchases, boss killed, **1 natural death / 1 restart**, watchdog 0, stuck 0, osc 5, max progress age 4.58s, max enemies 43, max pickups 17, 0 errors. `soak-g`: depth 8, 258 slain, 9 purchases, boss killed, watchdog 0, stuck 0, osc 1, max progress age 4.5s, max enemies 34, max pickups 18, 0 errors. |
| Self-contained HTML | No `<script src>`, no `<link href>`, no external `http(s)` references (only the XHTML namespace string), no runtime network requests; boots from `file://` and static HTTP. |
| Hardware 1080p frame rate | Headed Chromium + ANGLE Metal (Apple M4): ~**118 fps** average (8.48 ms/frame over 180 frames), adaptive level 0, 176 draw calls, 89,731 triangles. |
| Software fallback | Headless SwiftShader: sustained slow frames trigger adaptive level 2 (non-primary lights trimmed 12→4, shadow map 512→256); draw calls 218, triangles ~90k, half-res target 960×540, sharp band/dither/vignette/grain unchanged, zero errors. |
| Offline console | Zero page errors, zero console errors, zero failed requests across smoke, acceptance, AI soak, audio, HUD, and visual QA specs. |

## Acceptance matrix (PLAN.md §11)

| Requirement group | Status | Evidence |
| --- | --- | --- |
| Single self-contained HTML, offline, zero console errors | **PASS** | `acceptance.spec.js` (file content/URL audit), `smoke.spec.js` (file:// + static HTTP, no external requests), full E2E console capture; built file ~845 KB with Three.js, code, CSS, procedural textures, bitmap font, and audio synthesis inline. |
| Close isometric camera, hero ~1/10 height, room fills frame | **PASS** | `camera.spec.js` (1280×720, 1440×900, 1920×1080, narrow viewport; hero 9–12% height; smooth follow/clamp), `hero.spec.js`, `acceptance.spec.js` resize check. |
| Dark but readable, warm torch pools, cold blue-grey shadows | **PASS** | `lighting.spec.js` (torch + 4 flames + cold accent, shadow motion, culling), `themes.spec.js` luminance/dark/clipping checks across Old Halls, Flooded Cells, Bone Crypt, Ember Forge, and late-cycle depths; `performance.spec.js` 1080p luma checks; screenshots in `artifacts/screenshots/`. |
| Torch moving shadows; 2–4 lit room flames; cold accents; embers; dust | **PASS** | `lighting.spec.js` (one 512 cube-shadow torch, 4 flames fixture, cold accent, 48 embers, 64 dust, moving-torch shadow diff), `themes.spec.js` (2+ active flames, cold/forge accents per theme), `templates.spec.js` (2–4 torches per room). |
| Half-res nearest render, subtle Bayer dither, tilt-shift, vignette, grain, no haze/bloom/smear | **PASS** | `render.spec.js` (target 0.5 scale, nearest filters, depth texture, DPR 2 overlay), `post.spec.js` (64-level 4×4 Bayer, ACES, vignette, grain, depth-aware tilt-shift; center band sharp, edges blurred), `performance.spec.js` 1080p sharpness/luma checks; `fog:false`, `bloom:false` telemetry. |
| Procedural dungeon, props, cut-away walls, themes, increasing depth pressure | **PASS** | `dungeon.spec.js` (seeded repeatability, 10-seed reachability, active-room lighting), `templates.spec.js` (all room types, props, slots, doorway clearance), `cutaway.spec.js` (tall wall lowering/restoring, collision unchanged), `themes.spec.js` (depths 1/3/6/9/12/15 palettes, props, accents, decay), `run.spec.js` depth 4 scaling/crowding/mood. |
| Skeletons, rats, slimes, bosses with distinct behavior and readability | **PASS** | `enemies.spec.js` (skeleton guard/wind-up/flank/heavy guard break/kill), `rats.spec.js` (circle/dart/bite/retreat, telegraph), `slimes.spec.js` (hop/slam/one-time split), `bosses.spec.js` (all three bosses: 3 telegraphed attacks, phase 2, drops/rotation), `ai-combat.spec.js` (AI counterplay vs each enemy/boss, zero hits taken in fixture runs), `performance.spec.js` boss arena screenshots. |
| Hero build, walk, 3-hit combo, dodge, flinch, torch sway/recoil | **PASS** | `hero.spec.js` (parts, ~10% height, walk/roll/flinch poses), `movement.spec.js` (gait/footsteps/speed/collision), `combat.spec.js` (combo, hit-stop, i-frames, flinch/invuln), `torchrecoil.spec.js` (sword/dodge sweeps, rats/slimes recoil, skeleton immune, tier radius). |
| Hit-pause, shake, flash, knockback, chips/goo, coin magnet, sound | **PASS** | `combat.spec.js`, `vfx.spec.js` (arcs, sparks, pooled debris, coin spill/magnet, potion cap), `audio.spec.js` (synthesized swing/hit/block/kill/coin/potion/trap/boss sounds; finite gains, bounded voices), `polish.spec.js` 2-minute audio smoke. |
| Chests, potions, gold, shrine upgrades, visible growth, 1–2 min floors | **PASS** | `loot.spec.js` (chest 9–14 coins + potion, potion cap/heal/no waste), `progression.spec.js` (costs/validation/stat + visible sword/torch/heart growth, shrine auto-buy), `ai-flow.spec.js` (5-floor average 60–120s), `soak.spec.js` (depths 7–8 in 10 minutes, 9 purchases). |
| Self-playing from load, explores/fights/loots/shops/descends forever | **PASS** | `acceptance.spec.js` (default boot, no query, AI active, zero input), `ai.spec.js` (real physics, kills, 2-minute progress, no teleport/clip), `ai-combat.spec.js` (5-minute survival, boss kill, depth progression), `soak.spec.js` and `npm run test:soak` (10-minute unattended runs across seeds with natural death/restart and automatic new run). |
| Optional controls, gamepad, 4 s idle return, no stuck | **PASS** | `controls.spec.js` (first key/click/touch/gamepad consumed with no action, run state preserved; WASD speed matches 3.8 hero speed; held input keeps player mode; 4s idle returns to attract with fresh AI plan; Space/Shift/Q/E mappings; mocked gamepad stick/button; takeOver/releaseControl API), `ai.spec.js`/`soak.spec.js` (no stuck/watchdog stalls). |
| Death card then automatic fresh run | **PASS** | `run.spec.js` (death card data/timing, new seed, reset resources/upgrades, floor 1), `hud.spec.js`/`polish.spec.js` (death card shows `YOU DIED`, depth, slain, clears after ~4s), `soak.spec.js`/`test:soak` natural deaths and restarts. |
| Enemies in every room and most corridors, frequent fights | **PASS** | `run.spec.js` (every room ≥2 enemies, ≥60% corridors with packs, pacing), `enemies.spec.js` (room population), `ai.spec.js` (20s: kills/hits/progress), `ai-flow.spec.js` showcase fights/chests/key/descent, `soak.spec.js` 236–258 kills per 10-minute run. |
| HUD only allowed text, pixel font, title ~2 s, toasts, boss bar | **PASS** | `hud.spec.js` (pixel-5x7, hearts/gold/depth/slain tracking, boss bar only during boss, key/unlock/upgrade toasts, title hides after 2s, death card, sound hint, integer scaling), `polish.spec.js` (toast queue, low-health feedback, title/death timing, 1280/1920/600 screenshots), `performance.spec.js`/`acceptance.spec.js` allowed-text regex audit on `visibleText`. |
| No clipping through walls, pillars, props, monsters | **PASS** | `movement.spec.js` (walls/pillars/crates/barrels/cell bars, sliding), `cutaway.spec.js` (cut walls still collide), `dungeon.spec.js` (generated-floor path audit across seeds), `enemies.spec.js` (enemies stay walkable), `slimes.spec.js` (no overlap), `run.spec.js`/`ai.spec.js` floor containment (`offFloor === 0`). |
| `window.__game.state()` and `act()` | **PASS** | `api.spec.js` (frozen API keys `act/state/telemetry`, deterministic advance, unknown action errors, seed repeatability), `acceptance.spec.js` default-boot state; full action list (46 actions) audited against [docs/API.md](./docs/API.md). |
| Synthesized sound and click-for-sound hint, no waiting for input | **PASS** | `audio.spec.js` (no AudioContext before gesture; hint click/first key creates/resumes context, hides hint, enables audio; sound counts/finite gains; unavailable AudioContext safe), `acceptance.spec.js`/`smoke.spec.js` boot immediately without input; `hud.spec.js`/`controls.spec.js` hint click hands over without an action. |
| Attract-mode quality: real physics, purposeful targets, 60 s mechanics, progress, 6 s watchdog, seeded variation, clean hand-over | **PASS** | `ai.spec.js` (Intent-only physics, no teleport, 2-minute progress), `ai-flow.spec.js` (fresh seeds complete fight/damage/combo/dodge/torch recoil/pickup/chest/potion/drink/key/unlock/purchase/descend within ~60–75s; 5-floor average 60–120s; beats/goal in sync), `ai.test.mjs` (6s watchdog after blocked progress, blacklist and re-engage), `soak.spec.js` (multi-seed trajectories/beat timing differ, no 6s stalls), `controls.spec.js` (clean hand-over/resume). |
| 60 fps, resize cleanly, fills window | **PASS** | Hardware GPU reference: ~118 fps at 1920×1080 (Apple M4, ANGLE Metal, 176 draw calls, 89,731 triangles, adaptive 0). Automated headless SwiftShader verifies budget (≤240 draw calls, ≤120k triangles), half-res target, sharp band, and adaptive fallback (non-primary lights trimmed, shadow map 256) when frames are slow; `render.spec.js`/`camera.spec.js`/`hud.spec.js` resize and fill checks at 1280×720, 1440×900, 1920×1080, 900×600, 600×400 and DPR 2. |

## Scope resolutions check (SPEC.md §2)

- **Deliverable:** one offline-capable HTML file with Three.js and all assets inlined — verified by `acceptance.spec.js` and `smoke.spec.js`.
- **Attract mode:** starts immediately; first key/click/touch/gamepad takes over the current run with no action; 4s idle resumes AI; sound-hint click counts as hand-over and enables audio — `controls.spec.js`, `audio.spec.js`, `hud.spec.js`.
- **Showcase:** first floor completes the recurring mechanics and a full floor cycle in ~60–75s across tested fresh seeds (`ai-flow.spec.js`: 59.97–72.6s depending on seed/run; acceptance tolerance 59.5–75s); first boss appears on depth 3 (~2.5–3.5 minutes) — `descent.spec.js`, `soak.spec.js`.
- **Shrine:** in the stair antechamber each floor; AI buys what it can afford before descending using need/gold preference — `progression.spec.js`, `ai-flow.test.mjs`, `ai-flow.spec.js`.
- **Torch recoil:** automatic on sword swings and dodge rolls — `torchrecoil.spec.js`, `ai-combat.spec.js`.
- **Slime splitting:** full slime splits once into two small slimes; smalls never split — `slimes.spec.js`, `ai-combat.spec.js`.
- **Death/restart:** ~4s death card then fresh run with new seed — `run.spec.js`, `hud.spec.js`, `polish.spec.js`, natural deaths in `soak.spec.js`/`test:soak`.
- **Title and text:** only title (~2s, non-blocking), HUD (hearts/gold/depth/slain/boss bar), key/unlock/upgrade toasts, death card, and sound hint — allowed-text audits in `hud.spec.js`, `polish.spec.js`, `performance.spec.js`, `acceptance.spec.js`.
- **Potion:** AI drinks at low health; human `Q` / gamepad X — `ai-combat.spec.js` (low-health retreat/drink), `controls.spec.js` (Q), `audio.spec.js`.
- **Mode values:** `attract` and `player`; dead/restarting run is `attract` — `controls.spec.js`, `run.spec.js`, `api.spec.js`.

## Final release checklist

- [x] Every acceptance matrix row audited and passing.
- [x] Only allowed overlay text present (automated regex audit over `hud.visibleText` across boot, boss, toast, death, low-health, and responsive states).
- [x] Built `torchlight-depths.html` is self-contained, offline, and free of runtime network requests.
- [x] Zero page/console errors in full E2E, soak, and offline boot.
- [x] Unit, E2E, and 10-minute soak suites pass.
- [x] 1080p hardware-GPU frame rate near 60fps (~118 fps) with software adaptive fallback verified.
- [x] README, controls, and `window.__game` API documentation match the implementation.
- [x] Git tree clean; release commit tagged `v1.0.0`.

## Notes / limits

- Playwright's headless Chromium in this environment uses SwiftShader software WebGL; automated performance tests therefore assert budgets, half-res target, sharp-band/dither preservation, and the conditional adaptive fallback rather than requiring 60fps from software rendering. The hardware-GPU measurement above was taken separately in headed Chromium with ANGLE Metal.
- Floors are tree-structured (no loops) with 5–6 rectangular rooms and straight 2-wide corridors by design.
- The 60–75s first-floor showcase is tuned across fresh seeds; the fast/slow edges observed in test runs were ~60s and ~73s, with a 59.5s test tolerance for a single 59.97s run.
- All gameplay, AI, rendering, UI, and audio code lives in source under `src/`; only `torchlight-depths.html` is needed at runtime.
