# Architecture

The rules run without a browser; the browser draws what they hold. `docs/upstream/` describes the original game, not this one.

## Where things live

| Folder | What it holds |
|---|---|
| `src/core` | The Intent, the seeded generator, the event bus, the 60 Hz accumulator |
| `src/world` | Floor generation, room layout, collision, the navigation grid |
| `src/game` | The rules. `sim.js` assembles them, `game.js` holds the clock and run state, and each system has its own file |
| `src/input` | Keyboard, pointer and gamepad, written to the local contestant's Intent |
| `src/render`, `src/audio` | Drawing, HUD and sound. `contestantRig.js` is the contestant's model and its poses; `contestantParts.js` has the pieces it is built from, out of a look and a race |
| `src/boot.js` | The page's entry. It runs the screens, then loads `main.js`. With `?guest=1` or `?fixture=test-room` it skips the screens |
| `src/shell` | The screens before the floor (Sign in, Contestants on File, New Contestant, and File Unavailable for when the list cannot be loaded). `screens.js` makes every change of screen; `accountFile.js` keeps the list; `historyStep.js` ties New Contestant to the browser's Back; `api.js` is the client for `/api`; `modelPreview.js` draws the same model with a small renderer of its own |
| `server` | A Node program: accounts, sign-ins and contestants at `/api`, kept in one SQLite file, and the built page at `/` |
| `src/test` | `window.__game`, the handle the browser tests use |
| `src/main.js` | The floor's shell: creates a sim, feeds it input, draws it, and registers the test actions. It starts as it loads, so nothing loads it before a contestant is picked |

The first three are the rules. They import only each other and run in Node. `createSim({ seed, map, fixture, ai, sandbox, contestant })` returns a whole game with its floor loaded; `game.step()` advances it one tick. `map` is `'office'`, the drawn Floor 1, or `'generated'`, a floor made from the seed, which is the default here. The page asks for the office unless the address has `?floor=generated`, and the browser tests ask for the generated one. `sandbox` follows `fixture` unless given; in a sandbox MP refills by itself, every skill is known, and five dummies stand about, each back 3 s after it dies. `contestant` is `{ name, race, look }`, checked before use; a null race is a guest's, and with no contestant at all nothing changes.

`src/game/races.js`, `looks.js` and `validation.js` are used by the screens and the server as well as by the rules, so all of them refuse the same names, races and looks in the same words. The server imports them from `src/game`. The two are deployed separately, so an account can hold a contestant whose race or look this page does not know: Contestants on File lists it with the reason, and it cannot be picked.

A saved look is a set of places in the lists in `looks.js`. Add a choice at the end of its list and never move or remove one: `looks.test.mjs` pins the order.

What belongs to one floor (navigation grid, monsters, traps, doors, chests, stations, time on the stairs) is on `sim.floor`, which is replaced on a restart. Always read it from there; never keep a reference to an old floor. `sim.rooms` is the one exception: it lives as long as the sim, and `load` starts it on each new floor.

The shell hears about changes through `game.events`. It redraws the floor on `floorChanged`, and after each `tick` moves the model if `body.poseSeq` has changed.

## One step

`game.step()` advances the clock. While a hit has the game frozen (`hitPause`), nothing else happens, and presses wait. Otherwise the systems run in this order, set in `sim.js`:

1. `onBeforeStep` hooks. The shell reads input here.
2. The bot, if it has control, writes the local contestant's Intent.
3. Casting: loadout commands, cooldowns, skill presses, and casts under way, which land here.
4. Contestants act on their Intents: moving, rolling, drinking and the basic attack. In a sandbox their MP refills.
5. Crossings: a room on hold that a contestant has just walked into goes live.
6. Fields: zones, waves, then projectiles.
7. Combat: knockback, stagger and death timers. In a sandbox, dead dummies stand up again.
8. Monsters.
9. Statuses and timed heals: each counts down, and status damage that falls due is dealt.
10. Bookkeeping: monsters alive, current room.
11. Traps.
12. Room clears: a live room whose last monster died this step is cleared.
13. The audience: each contestant's viewers move.
14. Pickups.
15. Doors, chests, stations and stairs, which read interact. A door that opens hangs its Curtain at once.
16. The results card, where interact from any contestant restarts the floor.
17. The death card's countdown, which restarts the floor.

After the last system, `game.step()` clears every contestant's presses and command, the only place a step does so. Any system can therefore read a press, wherever it is in the order, and no press reaches the next step.

Steps 2, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14 and 15 run only while the floor is being played.

**Hit pause stops the whole simulation for every contestant.** One contestant's sword hit, or a monster's hit on one contestant, freezes everybody's movement, casts, monsters and timers for a few steps; only the clock moves on. With one player that is the intended weight of a hit. Co-op must decide what to do about it before it is built.

## Rooms

`src/game/rooms.js` holds the state of every room and is the only thing that changes one.

| State | Its doors | Its monsters | Next |
|---|---|---|---|
| `safe` | Open to Interact | None | Never changes |
| `unseen` | Shut | Held | A door of it opens: `hold` |
| `hold` | Those opened have a Curtain in them | Held | A living contestant's centre is inside: `live` |
| `live` | Shut and barred | Awake, all of them | None living and none about to appear: `cleared` |
| `cleared` | Open for good | None | Never changes |

- **A door opens only to Interact**, and a press does one thing: the nearest shut door, unopened chest or station in reach. A station does nothing with it yet. `doorInReach(body)` makes the same choice for the hint on screen. The start room's doors are open from the start.
- **The Curtain** is a collider that fills the doorway and stops effects and monsters. The box is the shut door's own, so the one takes over from the other with no gap.
- **A held monster** does nothing and nothing is done to it: `enemies.update` skips it, `foesOf` leaves it out, and `combat.hurt` and `combat.applyStatus` refuse it.
- **A room is cleared after everything in the step that can kill**, traps included, and only while a contestant lives. Trading last blows clears nothing.
- The stairs work once their room is cleared and no living contestant is on them, so the last kill never ends the floor under anyone's feet.
- **What is drawn follows `seen` alone**, read every frame. Each room's own floor, walls and props are one group, shown or hidden whole. Anything that moves is asked for by where it is: `rooms.inUnseenRoom(point)`, handed to every view as `isHidden`. A new view must ask it too. Corridors, the walls beside them and all doors are always drawn. A wall between two rooms shows once either is seen.
- A floor with no dungeon, the practice room, has no rooms. `rooms.countsAsLive(body)` is true there and `rooms.isLive(body)` is not.

One contestant sets a room off and shuts the others out. Co-op must decide whether it should. As it stands:

- If those inside die while another contestant is outside, the room stays live and barred, and nobody can get in. The death task must settle this.
- A live room's monsters may choose a target who is outside the door, and then go for someone they cannot reach.

`containment.test.mjs` plays live rooms at random and checks that no monster or contestant leaves one. A monster crosses nothing solid when it appears beside another (`#spotBeside`) or is pushed out of a body (`#push`); a new way to place or push one must do the same.

## The office

| What | Where |
|---|---|
| The map | `src/world/office.js`. `ROWS` is the floor, one letter to a metre; `ROOMS` and `OBJECTS` say what the letters are. `buildOffice` turns it into the same kind of dungeon the generator makes, so nothing after it knows the difference |
| Monsters | `src/game/content/live/monsters.js` has the fourteen kinds, their numbers and their moves. `monsterBrain.js` runs them: pick a move, wind up, swing, recover |
| Telegraphs | `telegraphOf(monster)` in `src/game/telegraph.js` gives the areas a wind-up is about to hit. `TelegraphView` draws them and the bot dodges them, so both read one answer |
| People and signs | `speakers` in `interactables.js`. An interact press starts one, each further press moves a line on, and `readingOf(contestantId)` says which line it is on. `src/shell/speech.js` shows it |
| Look | `theme.look` picks the walls and floors in `dungeonRenderer.js`. `officeFurniture.js` and `officeFigures.js` hold the shapes, and `monsterView.js` moves every monster with one set of motions |

To add a monster, give it a record in `monsters.js`, a figure of the same name in `officeFigures.js` and a place in a room's `monsters` list, with a `*` on the map where it stands.

- A telegraph lasts at least 0.4 s. A move with a `delay` in its shape is drawn by the zones it leaves, and one that helps an ally by a green disc under that ally.
- A strip is drawn only as far as a wall. The hit stops there too, because `canReach` says so.
- A zone marked `harmless` is drawn hollow: it never fills in.

## Combat

Everything that attacks, contestant or monster, is a combatant with the same fields: `side`, `radius`, Health, `statuses`, `regen`, `weak`, `resist` and `immune`. `combat.combatants()` lists the living ones and `combat.byId(id)` finds any of them.

| What | Where, in `src/game` |
|---|---|
| Records | An attack is a frozen record: cost, cooldown, times, shape, effects, whom it hits. The fourteen skills are in `skills.js`, the three basic swings in `attacks.js`. The office monsters' moves are records too, in `content/live/monsters.js`. The generated floor's rats, slimes and skeletons deal their hits from `enemies.js`, and traps from `traps.js`, without a record |
| Shapes | `shapes.js` has the geometry, and `canReach`, which says whether something solid is in the way. `resolveAttack` in `attacks.js` turns a record's shape into the combatants it lands on |
| Effects | `applyEffects` in `attacks.js` runs a record's effects on one target, in order: damage, knockback, status, heal, interrupt. A hit that is blocked, does not land or kills ends the list |
| Damage and healing | `hurt` and `heal` in `combat.js` |
| Statuses | `statuses.js` has the damage types, the eight statuses and their numbers. Change one through `combat.applyStatus` and `combat.removeStatus`, which also emit the events |
| Combos | `combos.js` is the table of seven. `combat.hurt` finds the combo and does what it does |
| Casting | `casting.js` runs a cast through wind-up, active and recovery. The cast, the cooldowns and the loadout are on the contestant. `castPoint` in `attacks.js` picks where it lands when it starts: the nearest foe ahead for a chain or a circle with a range, else as far ahead as the shape goes |
| Fields | `fields.js` holds what outlives the step it was cast in: zones on the floor, waves that spread over it and projectiles in the air |

**`combat.hurt` is the only way to lose Health.** Attacks, monsters, traps, fields, combos and status ticks all go through it, so weaknesses, shields, i-frames, guards, combos and events work the same for all of them. `body.takeDamage` is its other half for a contestant, and nothing else calls it.

**No attack reaches through something solid.** Every test of whether an effect reaches a combatant also asks `canReach` in `shapes.js`: is the straight line from where the effect comes from to the target's centre clear? Everything with a collider blocks it, low or tall: walls, pillars, barred cells, shut doors, unopened chests, crates, barrels and torch stands, and the edge of the floor. An open doorway without a Curtain, decoration and combatants never block. These are the same things that stop a projectile. What an attack does to its own source needs no sight: a contestant may stand in the Curtain, which stops effects. The one exception among colliders is one with `stops`, a list from `effect`, `monster` and `contestant`: it is solid only to what it names, and the navigation grid ignores it. It reads the collision world, which is refilled for each floor, not the navigation grid, whose cells beside a wall count as blocked. Anything new that should stop attacks goes in `stoppedAt`, beside it.

| Effect | Sight is from |
|---|---|
| Arc, cone, circle with a `range` of 0 | The attacker, as it lands |
| Dash | The attacker, where the dash has got to |
| Placed circle, at once or lingering | Its centre, at every landing. `lastInSight` first pulls the centre back to the last point the attacker can see |
| Projectile's burst | Where it burst, on the near side of what stopped it |
| Chain | The attacker for the first link, then the foe before |
| Conducted | The foe that was struck |
| A monster's own attack, and the torch sweep that goes with a swing or a roll | The monster; the torch |

Status ticks and traps do not ask.

**A skeleton's guard stops melee only.** A record is melee when its shape is `arc` or `dash`. From the front, a raised guard blocks a melee hit, and a `heavy` one breaks it. Every other shape, and a Conducted jump, goes past the guard with `bypassGuard`. A record cannot choose for itself.

**A room wakes its monsters, not a hit.** When a room goes live, `enemies.release` wakes every monster in it, however far off. On a floor nothing else does. In the practice room a monster wakes when a contestant comes within its notice.

A zone or projectile keeps its source by id only. The source's stats and statuses are worked into its damage when it is made.

| Rule | Guarded by | Not guarded |
|---|---|---|
| Only `combat.hurt` takes Health | | That no other rule lowers `hp` |
| Health is always whole | `fields.test.mjs`: timed heals. `statuses.test.mjs`: damage is rounded | A shield with a fractional amount, or a combatant spawned with fractional Health, would break it. No record or monster has either |
| What a contestant can do or suffer, a monster can too | `attacks.test.mjs`, `fields.test.mjs`, `combos.test.mjs`: hits, a blink and a combo from or on either side | A monster cannot dash: the state of a dash is on a contestant's cast, and `resolveAttack` throws for anyone else |
| A lingering zone lands as it starts, every tick, and at its last moment | `fields.test.mjs` | That this suits damage: a damaging zone would deal one hit more than duration / tick. Today's only lingering zone deals none |
| No attack reaches through something solid | `sight.test.mjs`: each shape with and without a wall, a monster's attack, a door | That a new reach test calls `canReach` |
| A guard stops melee only | `monsterHits.test.mjs` | |
| Nothing is done to a held monster | `rooms.test.mjs`: every skill from the doorway, a direct hit and status, a torch sweep, a trap | `combat.heal`, which no record aims at a foe |
| Crossings run before fields within a step, so that what is in flight at a doorway meets the shut door | | The order. No test fails if the two are swapped |
| `behind` multiplies damage from behind the target | `attacks.test.mjs`, for an attack that lands at once | For a zone or a projectile it is judged from where the caster stands at landing. No such record uses it |

## The audience

`src/game/audience.js` decides who watches each contestant and who stays. The design is `docs/superpowers/specs/2026-12-23-audience-and-sponsors-design.md`.

- `contestant.audience` is plain data: viewers, subscribers, what the room will pay (`pending`), and what has been paid already. `createAudience()` is a new one, and a restart gives everyone one.
- **Viewers chase a target** every step: the resting crowd, times what is in front of the camera (`stageOf`) and what the contestant just did (`excitement`).
- **A highlight** turns viewers into subscribers. They wait on the room, are paid when `roomCleared` is sent, and are lost if the contestant dies first. It sends `highlight` and, when a room pays, `subscribersGained`.
- It hears about fights from combat's events, so a new way to hurt or kill needs nothing here as long as it goes through `combat.hurt` with a `source`. A kill with no source, a trap's, is nobody's.
- A highlight must be something a room holds a limited number of. One that can be repeated for ever, like a dodge, may excite viewers but must never pay subscribers: `audience.test.mjs` checks that waiting earns no more.

`src/render/audienceHud.js` draws it. The practice room has no rooms, so nobody watches there and nothing is drawn.

## Stats and bars

`src/game/stats.js` turns the five stats and the level into the maximums of Health, MP and Stamina and the price of a dodge. The body holds `stats`, `level` and the bars; `contestant.stats` is the same object as `body.stats`. After changing either, call `body.refreshBars()`. `body.tuning` is how the body moves, which is not a stat.

A race, from `races.js`, changes the starting stats and has a perk. The perk can add to the body's `resist`, `weak` and `immune`, and take something off the price of a dodge (`body.dodgeDiscount`, taken off after the price's floor of 4). A combatant is never given a status that is in its `immune` list. `applyStatus` in `statuses.js` refuses it.

A new contestant knows the two starting skills and every skill in `LEARNED` whose stat it already meets, while a slot is left: `startingSkills` in `contestants.js`. Nothing teaches a skill after that yet. `xpMult` and `priceMult` are on the perk, and no rule reads them until there is XP and a shop.

## State and its hash

Each system has a `snapshot()` that returns its state as plain data. `snapshotSim(sim)` in `src/game/stateHash.js` joins them and adds what no system owns: time on the stairs, the cells each chest frees, the colliders and the navigation grid. `hashSim(sim)` reduces that to 8 hex characters.

A contestant's `name`, `race` and `look` are plain data on its entry in `game.contestants`, so they are in the snapshot and the hash.

A snapshot takes every field of its object except the ones it names, so a new field is included without further work. Two kinds need handling in `snapshot()`: name a reference to another system so it is left out, and turn a Map or Set into an array. `determinism.test.mjs` fails on a function, a Map or a Set, but a stray reference can be copied without a failure.

Left out: `game.lastToast`, `game.audioEnabled` and `combat.shake`, which the shell writes and no rule reads, and `body.pose` and `body.poseSeq`, which only say how to draw the body.

## The co-op rules and their tests

The rules are in `CLAUDE.md`. All tests are in `tests/unit`.

| Rule | Guarded by | Not guarded |
|---|---|---|
| 1. Rules and pictures are separate | `purity.test.mjs`: no renderer, browser or outside import, in `races.js`, `looks.js` and `validation.js` as in every rule file. `sim.test.mjs`: a floor runs in Node | That the renderer, HUD and audio never change state. A bare `fetch` or `localStorage` in a rule would pass |
| 2. Contestants are a list | `contestants.test.mjs`: targets, traps, pickups and doors with two contestants | That the camera follows the local id. Casting, fields and statuses with two contestants. Hit pause, which freezes every contestant for one contestant's hit |
| 3. All input is an Intent | `core.test.mjs`: its shape. `input.test.mjs`: keys write it. `purity.test.mjs`: no rule reads the browser | Prep and safe-room actions, which are not built |
| 4. The simulation is deterministic | `determinism.test.mjs`: the same seed and Intents twice give the same hashes, on a generated floor and in the office (`officeDeterminism.test.mjs`), with a picked contestant of a race, through all fourteen skills, and with skills against a floor's monsters. `purity.test.mjs`: no clock, timer, `Math.random` or `randomSeed()` | That two JavaScript engines agree |
| 5. State is plain data | `determinism.test.mjs`: snapshots are plain data through a minute of play and through every skill, and the hash notices a change in each system | The live objects, which still hold a few hooks and references that snapshots drop |

The page and the server agree on what a contestant may be only because both call the checks in `validation.js`. No test compares the two.
