# Architecture

The rules run without a browser; the browser draws what they hold. `docs/upstream/` describes the original game, not this one.

## Where things live

| Folder | What it holds |
|---|---|
| `src/core` | The Intent, the seeded generator, the event bus, the 60 Hz accumulator |
| `src/world` | Floor generation, room layout, collision, the navigation grid |
| `src/game` | The rules. `sim.js` assembles them, `game.js` holds the clock and run state, and each system has its own file |
| `src/input` | Keyboard, pointer and gamepad, written to the local contestant's Intent |
| `src/render`, `src/audio` | Drawing, HUD and sound |
| `src/test` | `window.__game`, the handle the browser tests use |
| `src/main.js` | The shell: creates a sim, feeds it input, draws it, and registers the test actions |

The first three are the rules. They import only each other and run in Node. `createSim({ seed, fixture, ai, sandbox })` returns a whole game with its floor loaded; `game.step()` advances it one tick. `sandbox` follows `fixture` unless given; in a sandbox MP refills by itself, every skill is known, and five dummies stand about, each back 3 s after it dies.

What belongs to one floor (navigation grid, monsters, traps, doors, chests, rooms still to clear, time on the stairs) is on `sim.floor`, which is replaced on a restart. Always read it from there; never keep a reference to an old floor.

The shell hears about changes through `game.events`. It redraws the floor on `floorChanged`, and after each `tick` moves the model if `body.poseSeq` has changed.

## One step

`game.step()` advances the clock. While a hit has the game frozen (`hitPause`), nothing else happens, and presses wait. Otherwise the systems run in this order, set in `sim.js`:

1. `onBeforeStep` hooks. The shell reads input here.
2. The bot, if it has control, writes the local contestant's Intent.
3. Contestants act on their Intents.
4. Combat: knockback, stagger and death timers.
5. Monsters.
6. Room bookkeeping: monsters alive, current room, cleared rooms.
7. Traps.
8. Room clears: a room whose last monster died this step emits `roomCleared` and pays every living contestant MP.
9. Pickups.
10. Doors, chests and stairs, which read interact.
11. The results card, where interact from any contestant restarts the floor.
12. The death card's countdown, which restarts the floor.

After the last system, `game.step()` clears every contestant's presses and command, the only place a step does so. Any system can therefore read a press, wherever it is in the order, and no press reaches the next step.

Steps 2, 3, 5, 7, 8, 9 and 10 run only while the floor is being played.

## Stats and bars

`src/game/stats.js` turns the five stats and the level into the maximums of Health, MP and Stamina and the price of a dodge. The body holds `stats`, `level` and the bars; `contestant.stats` is the same object as `body.stats`. After changing either, call `body.refreshBars()`. `body.tuning` is how the body moves, which is not a stat.

## State and its hash

Each system has a `snapshot()` that returns its state as plain data. `snapshotSim(sim)` in `src/game/stateHash.js` joins them and adds what no system owns: time on the stairs, the rooms still to clear, the cells each chest frees, the colliders and the navigation grid. `hashSim(sim)` reduces that to 8 hex characters.

A snapshot takes every field of its object except the ones it names, so a new field is included without further work. Two kinds need handling in `snapshot()`: name a reference to another system so it is left out, and turn a Map or Set into an array. `determinism.test.mjs` fails on a function, a Map or a Set, but a stray reference can be copied without a failure.

Left out: `game.lastToast`, `game.audioEnabled` and `combat.shake`, which the shell writes and no rule reads, and `body.pose` and `body.poseSeq`, which only say how to draw the body.

## The co-op rules and their tests

The rules are in `CLAUDE.md`. All tests are in `tests/unit`.

| Rule | Guarded by | Not guarded |
|---|---|---|
| 1. Rules and pictures are separate | `purity.test.mjs`: no renderer, browser or outside import. `sim.test.mjs`: a floor runs in Node | That the renderer, HUD and audio never change state |
| 2. Contestants are a list | `contestants.test.mjs`: targets, traps, pickups and doors with two contestants | That the camera follows the local id |
| 3. All input is an Intent | `core.test.mjs`: its shape. `input.test.mjs`: keys write it. `purity.test.mjs`: no rule reads the browser | Prep and safe-room actions, which are not built |
| 4. The simulation is deterministic | `determinism.test.mjs`: the same seed and Intents twice give the same hashes. `purity.test.mjs`: no clock, timer, `Math.random` or `randomSeed()` | |
| 5. State is plain data | `determinism.test.mjs`: snapshots are plain data through a minute of play | The live objects, which still hold a few hooks and references that snapshots drop |
