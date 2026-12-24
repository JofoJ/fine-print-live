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

The first three are the rules, the content included, which is in `src/game/content`. They import only each other and run in Node. `createSim({ seed, fixture, ai, sandbox, contestant, monsters })` returns a whole game with its floor loaded; `game.step()` advances it one tick. `monsters` is how many skeletons, up to four, stand in the test room, and does nothing on a floor. `sandbox` follows `fixture` unless given; in a sandbox MP refills by itself and five dummies stand about, each back 3 s after it dies. `contestant` is `{ name, race, look, cls, level, gear }`, checked before use; the last three may be left out, a null race is a guest's, and with no contestant at all nothing changes. A sandbox given no race, class, level or gear knows every live skill; any other contestant knows what it has earned.

`src/game/races.js`, `looks.js` and `validation.js` are used by the screens and the server as well as by the rules, so all of them refuse the same names, races and looks in the same words. The server imports them from `src/game`. The two are deployed separately, so an account can hold a contestant whose race or look this page does not know: Contestants on File lists it with the reason, and it cannot be picked.

A saved look is a set of places in the lists in `looks.js`. Add a choice at the end of its list and never move or remove one: `looks.test.mjs` pins the order.

What belongs to one floor (navigation grid, monsters, traps, doors, chests, rooms still to clear, time on the stairs) is on `sim.floor`, which is replaced on a restart. Always read it from there; never keep a reference to an old floor.

The shell hears about changes through `game.events`. It redraws the floor on `floorChanged`, and after each `tick` moves the model if `body.poseSeq` has changed.

## Content

The races, skills, gear and the rest are the main game's records, joined to what Live needs to run them. All of it is in `src/game/content`.

| Layer | What it is | Who writes it |
|---|---|---|
| `copied/` | The main game's records as plain data: races, classes, departments, perks, knacks, skills, items, gear, monsters, Floor 1's encounters, Parcels, achievements, shops, Gary and the Views numbers. `source.js` has the commit they were read at | `scripts/copy-content.mjs`. Never edited by hand |
| `live/` | What is Live's own. `skills.js`: each live skill's cost, cooldown, times, shape and corrections. `gear.js`: Live's two weapons, and how every weapon swings. `text.js`: names and texts shown in place of copied ones, for a name too long for Live's screens or a text about turns | By hand |
| `index.js` | Joins the two, freezes the result and marks each record `live`. Live's words go over the copied ones, and `convert.js` turns a skill's turn-based effects into seconds | By hand |

The rest of the game reads the joined tables through `index.js` (`convert.js` also lends its constants). No id is ever shown to a player.

**To run the copy**, `npm run copy-content -- <main game checkout>`. It only reads the checkout, refuses one with changes under `packages/shared/src`, and records the commit it read. Commit what it writes. With `FINE_PRINT_CHECKOUT` set to a checkout at that commit, `contentCopy.test.mjs` also compares the two.

**What makes a record live**, that is, Live can run everything it does:

| Record | Live when |
|---|---|
| Skill | It has an entry in `live/skills.js`. 35 skills are live, not counting the basic attack, which is `swings.js`'s |
| Perk | Every field it has besides `id`, `name` and `text` is a kind in `LIVE_PERK_KINDS` |
| Race | Its perk is live. That is not the same as playable: a contestant's race is one of the five starters (`raceById` in `races.js`) |
| Class | Its perk, its promotion and all eight of its skills are live |
| Gear | Its perk and its skill, if it has them, are live, and it does nothing for Wayfinding, the main game's maps, which Live has no rules for. A weapon also needs an entry in `WEAPON_ATTACKS` |
| Departments, knacks, items, monsters, encounters, Parcels, achievements, shops, companions | None yet. The monsters on the floor are `enemies.js`'s own |

Ask with `liveRecord(table, id)`, which also refuses an id that the table does not itself hold.

**To add a skill**, give its copied record an entry in `live/skills.js`; the comment there lists the fields. What it does is the copied record's, converted, and `extras` adds Live's own knockback or interrupt. An entry cannot make up a skill the main game does not have. `index.js` throws, naming the skill, on an entry that cannot mean anything. Then:

- Draw its icon in `src/render/skillIcons.js`.
- Put a name over 26 characters, or a text about turns, right in `live/text.js`.
- Raise the count above, and add it where the tests list the skills: `content.test.mjs`, `skills.test.mjs` and the loadouts of `determinism.test.mjs`.
- A new kind of shape also needs its case in `attacks.js` or `fields.js`, its use of `canReach`, its line in the sight table below, and a decision on whether a guard stops it.

**To add a kind of perk**, name it in `LIVE_PERK_KINDS`, have `derive.js` work it into what it returns, and have a rule read that. A number that a hit, heal or status needs goes in `derived.mods`, with its value for a combatant with no perks in `NO_MODS` in `power.js`. A rule never asks which perk, race or class a contestant has, and a perk never names a skill, class or race.

## One step

`game.step()` advances the clock. While a hit has the game frozen (`hitPause`), nothing else happens, and presses wait. Otherwise the systems run in this order, set in `sim.js`:

1. `onBeforeStep` hooks. The shell reads input here.
2. The bot, if it has control, writes the local contestant's Intent.
3. Casting: the commands that change a sheet (`commands.js`), cooldowns, skill presses, and casts under way, which land here.
4. Contestants act on their Intents: moving, rolling, drinking and the basic attack. In a sandbox their MP refills.
5. Fields: zones, then projectiles.
6. Combat: knockback, stagger and death timers. In a sandbox, dead dummies stand up again.
7. Monsters.
8. Statuses, Slows and timed heals: each counts down, and status damage that falls due is dealt.
9. Room bookkeeping: monsters alive, current room, cleared rooms.
10. Traps.
11. Room clears: a room whose last monster died this step emits `roomCleared` and pays every living contestant MP.
12. Pickups.
13. Doors, chests and stairs, which read interact.
14. The results card, where interact from any contestant restarts the floor.
15. The death card's countdown, which restarts the floor.

After the last system, `game.step()` clears every contestant's presses and command, the only place a step does so. Any system can therefore read a press, wherever it is in the order, and no press reaches the next step.

Steps 2, 3, 4, 5, 7, 8, 10, 11, 12 and 13 run only while the floor is being played.

**Hit pause stops the whole simulation for every contestant.** One contestant's sword hit, or a monster's hit on one contestant, freezes everybody's movement, casts, monsters and timers for a few steps; only the clock moves on. With one player that is the intended weight of a hit. Co-op must decide what to do about it before it is built.

## Combat

Everything that attacks, contestant or monster, is a combatant with the same fields: `side`, `radius`, Health, `statuses`, `regen`, `weak`, `resist` and `immune`. `combat.combatants()` lists the living ones and `combat.byId(id)` finds any of them.

| What | Where, in `src/game` |
|---|---|
| Records | An attack is a frozen record: cost, cooldown, times, shape, effects, whom it hits. The skills are the live records of the content, which `skills.js` holds by id; the basic attack's three swings for each kind of weapon are in `swings.js`. Monsters still deal their hits from `enemies.js`, and traps from `traps.js`, without a record |
| Shapes | A record's shape is an `arc`, `cone`, `circle` (at once, after a delay, or lingering), `self`, `dash` (stopping at a foe or going `through`), `leap`, `chain`, `beam`, `blink` or `projectile`. `shapes.js` has the geometry, and `canReach`, which says whether something solid is in the way. `resolveAttack` in `attacks.js` turns a record's shape into the combatants it lands on. A leap lands a circle where it comes down, and a beam takes the first foe on its line or all of them |
| Effects | `applyEffects` in `effects.js` runs a record's effects on one target, in order: damage, knockback, status, heal, interrupt, hasten, slow, cleanse, strip, revive. A hit that is blocked, does not land or kills ends the list. Effects `to: 'self'` are the caster's: `castLanded` runs them once a cast and emits `effectsLanded` |
| Damage and healing | `hurt` and `heal` in `combat.js`. `power.js` works out what a record's effect is worth |
| Statuses | `statuses.js` has the damage types, the eleven statuses and their numbers: Burning, Soaked, Poisoned, Bleeding, Stunned, Demoralized, Taunted, Flagged, Shielded, Hyped and Stuffed. No live skill applies Flagged, Hyped or Stuffed, and Stuffed has no rule yet. `targeting.js` sends a Taunted monster after whoever taunted it. Change a status through `combat.applyStatus` and `combat.removeStatus`, which also emit the events |
| Pace | `pace.js` has Hastened and Slowed, which are not statuses. Hastened takes time off a contestant's running cooldowns at once, and the skill bar flashes. Slowed is `slowed` on a monster or a dummy, the seconds left: it moves and winds up at 60% of its pace, and is marked `SLOWED`. A contestant cannot be Slowed yet |
| Combos | `combos.js` is the table of eight. `combat.hurt` finds the combo and does what it does |
| Casting | `casting.js` runs a cast through wind-up, active and recovery, and `castState.js` ends one from outside. The cast and the cooldowns are on the contestant, the loadout on its sheet. `castPoint` in `attacks.js` picks where it lands when it starts: the nearest foe ahead for a chain, a leap or a circle with a range, else as far ahead as the shape goes. A record with `strikes` lands its damage effects one at a time, at those seconds after the cast turns active; its other effects on targets go with the last, and those on the caster with the first. A leap ends where the contestant can stand, and is over that way for all of the active time |
| Fields | `fields.js` holds what outlives the step it was cast in: zones on the floor and projectiles in the air |

**`combat.hurt` is the only way to lose Health.** Attacks, monsters, traps, fields, combos and status ticks all go through it, so weaknesses, Shielded and Flagged, i-frames, guards, combos and events work the same for all of them. `body.takeDamage` is its other half for a contestant, and nothing else calls it.

**No attack reaches through something solid.** Every test of whether an effect reaches a combatant also asks `canReach` in `shapes.js`: is the straight line from where the effect comes from to the target's centre clear? Everything with a collider blocks it, low or tall: walls, pillars, barred cells, closed and locked doors, unopened chests, crates, barrels and torch stands, and the edge of the floor. An open doorway, a door from the moment it starts to open, decoration and combatants never block. These are the same things that stop a projectile. It reads the collision world, which is refilled for each floor, not the navigation grid, whose cells beside a wall count as blocked. Anything new that should stop attacks goes in `stoppedAt`, beside it.

| Effect | Sight is from |
|---|---|
| Arc, cone, circle with a `range` of 0 | The attacker, as it lands |
| Dash, and a dash `through` foes | The attacker, where the dash has got to. Something solid stops either |
| Blink | It goes as far as the body can travel toward the aim: something solid stops it, a monster does not |
| Leap | Where it may come down is `lastInSight` of the aim, then back until the body fits (`lastFit`); its circle is from the attacker, once down |
| Beam | The attacker: it stops where a projectile would |
| Placed circle, at once or lingering | Its centre, at every landing. `lastInSight` first pulls the centre back to the last point the attacker can see |
| Projectile's burst | Where it burst, on the near side of what stopped it |
| Chain | The attacker for the first link, then the foe before |
| Conducted | The foe that was struck |
| A monster's own attack, and the torch sweep that goes with a swing or a roll | The monster; the torch |

Status ticks and traps do not ask.

**A skeleton's guard stops melee only.** A record is melee when its shape is `arc` or `dash` (`MELEE_SHAPES` in `effects.js`), so a beam and a leap's landing are not. From the front, a raised guard blocks a melee hit, and a `heavy` one breaks it. Every other shape, and a Conducted jump, goes past the guard with `bypassGuard`. A record cannot choose for itself.

**A monster that is hit wakes up.** Damage or a status from a contestant makes a monster notice at once, from any distance, through the `onProvoked` hook that `combat.hurt` and `combat.applyStatus` call. It wakes that monster alone: nothing alerts a pack.

A damage effect is a `power` that grows with a stat and the level and is cut by the target's Grit, or a fixed `amount` that neither touches; `power.js` has both. A zone or projectile keeps of its source the id, the side and a copy of its perks' `mods`. The source's stats, perks and statuses are worked into its damage, and its stats and perks into its healing, when it is made.

A damage status takes a share of its target's maximum Health, and its ticks feel weakness and resistance only. Conducted's spread is worked out from the Health the struck target lost, and nothing about whom it reaches changes it.

| Rule | Guarded by | Not guarded |
|---|---|---|
| Only `combat.hurt` takes Health | | That no other rule lowers `hp` |
| Health is always whole | `fields.test.mjs`: timed heals. `statuses.test.mjs`: damage is rounded, and damage over time is paid in whole points | A combatant spawned with fractional Health would break it. No record or monster has any |
| What a contestant can do or suffer, a monster can too | `attacks.test.mjs`, `fields.test.mjs`, `combos.test.mjs`: hits, a blink and a combo from or on either side | A monster cannot dash or leap: the state of either is on a contestant's cast, and `resolveAttack` throws for anyone else |
| A lingering zone lands as it starts, every tick, and at its last moment | `fields.test.mjs` | That this suits damage: a damaging zone deals one hit more than duration / tick. Sudden Floor deals four, each at a `share` of a quarter |
| No attack reaches through something solid | `sight.test.mjs`: each shape with and without a wall, a monster's attack, a door | That a new reach test calls `canReach` |
| A guard stops melee only, and a hit wakes a monster | `monsterHits.test.mjs` | |
| `behind` multiplies damage from behind the target | `attacks.test.mjs`, for an attack that lands at once; `fields.test.mjs`, for a zone, judged by where it lands and not by where its caster stands | A projectile. No zone or projectile record uses it |

## The sheet, stats and bars

A contestant is its character sheet: `contestant.sheet` is plain data (race, class, level, XP, its own stats, skills and their uses, the loadout, gear), and `sheet.js` has the pure functions that change it. `contestant.derived` is what `derive(sheet)` in `derive.js` makes of it: stats, maximums, perks, multipliers, the attack, the skills known and their levels. No rule reads race, class or gear any other way.

**A sheet changes through `changeSheet` in `contestants.js` alone.** It derives again, hands the result to the body with `body.applyDerived`, and ends a cast whose skill is gone. The body holds the bars and a copy of what derive gave it. A bar moves as far as its maximum does, and a living body keeps 1 Health at least. What a fall cannot take from a bar, below that 1 Health or below 0, is kept in `body.owed` and comes out of the bar's next rise, so taking gear off and putting it back gives nothing. Only a fill clears what is owed, and the dead owe nothing: a bar filled up while the gear is off still pays when it goes back on. `body.refreshBars()` only fills the bars or holds them to their maximums. `body.tuning` is how the body moves, which is not a stat. `stats.js` has the formulas for the maximums and the price of a dodge.

| What changes a sheet | Where | Events |
|---|---|---|
| `setLoadout`, `spendPoints`, `equip` commands | `commands.js`. The last two only where `mayPrepare` allows, which for now is a sandbox. In a sandbox `setLoadout` also takes a live skill the sheet does not know, and teaches it | `loadoutChanged`, `skillLearned`, `commandRejected` |
| XP | `awardXp` in `contestants.js`, raised by `xpMult`. A level fills the three bars. Nothing in the game awards any yet | `levelUp`, `skillLearned` |
| A use of a skill | `sim.js`, on `effectsLanded` in a live room. The basic attack's are not counted | `skillLevelUp` |

A command is the Intent's `command`, applied by the casting system before anything else that step. One that is refused changes nothing and emits `commandRejected`. One sent while the contestant is dead, or while a card is up, is dropped without `commandRejected`.

`races.js` is what the screens, the server and the model read of a race, built from the content; only the tones and which perks are still pending are written there. A combatant is never given a status that is in its `immune` list. `applyStatus` in `statuses.js` refuses it. A dodge's discount is taken off after the price's floor of 4. `derive` also returns `priceMult`, `goldMult`, `itemMult` and `viewsMult`, which no rule reads until there is a shop, items and Views. `skillLevels` runs from 1 to 10. Each level past the first adds 5% to a skill's `power` and to how long its statuses and Hastened last, Stunned excepted: that is `derived.mods.potency`. The HUD shows the level from 2 on.

## State and its hash

Each system has a `snapshot()` that returns its state as plain data. `snapshotSim(sim)` in `src/game/stateHash.js` joins them and adds what no system owns: time on the stairs, the rooms still to clear, the cells each chest frees, the colliders and the navigation grid. `hashSim(sim)` reduces that to 8 hex characters.

A contestant's `name`, `look`, `sheet` and `derived` are plain data on its entry in `game.contestants`, so they are in the snapshot and the hash.

A snapshot takes every field of its object except the ones it names, so a new field is included without further work. Two kinds need handling in `snapshot()`: name a reference to another system so it is left out, and turn a Map or Set into an array. `determinism.test.mjs` fails on a function, a Map or a Set, but a stray reference can be copied without a failure.

Left out: `game.lastToast`, `game.audioEnabled` and `combat.shake`, which the shell writes and no rule reads, and `body.pose` and `body.poseSeq`, which only say how to draw the body.

## The co-op rules and their tests

The rules are in `CLAUDE.md`. All tests are in `tests/unit`.

| Rule | Guarded by | Not guarded |
|---|---|---|
| 1. Rules and pictures are separate | `purity.test.mjs`: no renderer, browser or outside import, in `races.js`, `looks.js` and `validation.js` as in every rule file. `sim.test.mjs`: a floor runs in Node | That the renderer, HUD and audio never change state. A bare `fetch` or `localStorage` in a rule would pass |
| 2. Contestants are a list | `contestants.test.mjs`: targets, traps, pickups and doors with two contestants | That the camera follows the local id. Casting, fields and statuses with two contestants. Hit pause, which freezes every contestant for one contestant's hit |
| 3. All input is an Intent | `core.test.mjs`: its shape. `input.test.mjs`: keys write it. `purity.test.mjs`: no rule reads the browser | Prep and safe-room actions, which are not built |
| 4. The simulation is deterministic | `determinism.test.mjs`: the same seed and Intents twice give the same hashes, on a floor, with a picked contestant of a race, through every skill, with skills against a floor's monsters, a Taunt and a Slow among them, and with an Electrician who spends points and changes gear. `purity.test.mjs`: no clock, timer, `Math.random` or `randomSeed()` | That two JavaScript engines agree |
| 5. State is plain data | `determinism.test.mjs`: snapshots are plain data through a minute of play and through every skill, and the hash notices a change in each system | The live objects, which still hold a few hooks and references that snapshots drop |

The page and the server agree on what a contestant may be only because both call the checks in `validation.js`. No test compares the two.
