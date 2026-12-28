# Fine Print: Live

A real-time browser game in the world of Fine Print, a dungeon-crawl game show. It is a fork of Torchlight Depths: plain JavaScript ES modules, Three.js, one HTML file and a small Node server for accounts.

- Design: `docs/superpowers/specs/2026-12-23-fine-print-live-design.md`
- The Season, a roguelite mode beside the show: `docs/superpowers/specs/2026-12-25-the-season-design.md`
- Naming and Clause's voice: `docs/THEME.md`. Read it before naming anything a player sees. Where it describes the turn-based game's screens or classes, the design wins.
- How attacks, statuses, combos, casting and fields fit together: the Combat section of `docs/ARCHITECTURE.md`. Read it before changing anything that hurts, heals or casts.
- `docs/upstream/` describes the original project, not this one.

## Theme

What stays on the floor is themed to the floor: rooms, monsters, their attacks, their drops. What the contestant carries or the show supplies is fantasy and sci-fi: skills, items, statuses. Systems and screens are named for a magic-and-tech game show in Clause's contract voice. The check for a new name: would it still make sense on Floor 4, in the library?

A name is 26 characters at most.

No Torchlight Depths name appears in anything a player sees.

## The path to co-op

Co-op is not built. These rules are. Each has a test, and `docs/ARCHITECTURE.md` lists what each test does not guard. Some describe code that is still being reshaped.

1. **Rules and pictures are separate.** Everything that decides an outcome lives under `src/core`, `src/game` and `src/world`, imports nothing from Three.js or the DOM, and runs in Node. The renderer, HUD and audio read state and listen to events. They never change state.
2. **Contestants are a list.** `game.contestants` holds one entry today. Each has an id, a name, a race, a look, an `Intent`, a body, stats, bars, a loadout and a belt. No rule refers to "the hero". Monsters choose a target through one function that takes the list. The camera follows the local contestant's id.
3. **All input is an Intent.** Move, aim point, attack, dodge, the four skill keys, both belt keys, interact, prep choices (skill and belt changes, a lob and its target) and safe-room actions (stat points, bank, shop, cot) are fields on the Intent, written once a tick. No rule reads the keyboard or mouse.
4. **The simulation is deterministic.** Fixed 60 Hz step. All randomness comes from generators seeded from the run seed. No `Math.random`, clock or frame time inside the rules. A test replays a recorded stream of Intents twice from the same seed and compares a hash of the state.
5. **State is plain data.** Rule state holds no 3D objects and no functions, so it can be hashed now and sent over a network later.

The one exception to rule 4 is `randomSeed()` in `src/core/rng.js`, which only the browser shell calls.

## Build and test

```bash
npm start           # builds, then serves the game at http://localhost:8787
npm run build       # writes dist/fine-print-live.html
npm run test:unit
npm run test:e2e    # needs a build first
```

## Gameplay recordings

The player can record the game with one key. When they mention a recording, or how something looks or feels in play:

- Use the `playtest` MCP tools, starting with `get_recording`. It reads `~/Playtest/inbox/latest.json`, which points to the video and its `report.json`. Without the server, run `playtest get_recording`, and `playtest help` for the rest.
- Find the moment with `contact_sheet`, step through it with `inspect_moment`, and measure it with `analyze_motion` or `frame_timing`.
- Then compare those times with the source, at the commit in the report, before naming a cause. A swing's times are in `src/game/swings.js`, its clock is in `src/game/contestantBody.js` and its pose is in `src/render/contestantRig.js`.
- The recordings are on the player's own Mac, so a cloud session has neither the tools nor the files: say so. Do not copy, upload or commit a recording.
