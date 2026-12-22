# TORCHLIGHT DEPTHS — Documentation

These files are the working memory for resuming implementation with a fresh context. They describe the **actual state of the repository**, including decisions that differ from or refine [../PLAN.md](../PLAN.md).

Read in this order:

1. [HANDOFF.md](./HANDOFF.md) — current status, latest commit, what works, what is missing, exact next step.
2. [ARCHITECTURE.md](./ARCHITECTURE.md) — how the runtime is put together and where each system lives.
3. [TESTING.md](./TESTING.md) — commands, fixture vs default mode, test coverage, flakiness rules.
4. [GOTCHAS.md](./GOTCHAS.md) — bugs already hit and traps to avoid.
5. [REMAINING_WORK.md](./REMAINING_WORK.md) — historical implementation hints for T31–T42.
6. [API.md](./API.md) — final `window.__game` state/action/telemetry/event reference.
7. [../README.md](../README.md) — user-facing overview, controls, build/test commands, and project layout.

Canonical requirements and backlog:

- [../SPEC.md](../SPEC.md) — full brief verbatim + scope resolutions.
- [../PLAN.md](../PLAN.md) — original implementation plan.
- [../TASKS.md](../TASKS.md) — task checklist and per-task commit gates.
- [../torchlight-depths.html](../torchlight-depths.html) — generated single-file build (committed).

## Non-negotiables to keep in mind

- Deliverable is **one self-contained HTML file**: Three.js, code, styles, textures, font, and audio must be inline. No runtime network requests.
- Attract mode must use the **same Intent/controller/physics/rules** as human control; no teleporting or stat cheats.
- First human input takes over the **current run** without causing an action; after 4 s idle the AI resumes.
- Text on screen is limited to: HUD, boss bar, key/unlock/upgrade toast, title (~2 s), death card, and the corner `click for sound` hint. No debug/control text.
- Visual rules: warm torch pools, cold blue-grey readable shadows, real moving torch shadows, no fog/bloom/smear, subtle Bayer dither at 64 levels, tilt-shift only outside the wide hero band.
- One task = one commit (task ID prefix), built `torchlight-depths.html` included, checkbox updated in the same commit.
