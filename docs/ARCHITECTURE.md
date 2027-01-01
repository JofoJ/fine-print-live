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

The first three are the rules, the content included, which is in `src/game/content`. They import only each other and run in Node. `createSim({ seed, floor, map, fixture, ai, sandbox, contestant, monsters })` returns a whole game with its floor loaded; `game.step()` advances it one tick. `floor` is the number of one of the show's drawn floors, 1 to 3. `map` is `'office'`, which means the same with Floor 1 unless told, or `'generated'`, a floor made from the seed with nothing below it, which is the default when neither is given. The page asks for Floor 1 unless the address has `?floor=2` or `?floor=generated`, and most browser tests ask for the generated one. `fixture` is the practice room in place of either, and `monsters` is how many skeletons, up to four, stand in it; that does nothing on a floor. `sandbox` follows `fixture` unless given; in a sandbox MP refills by itself and five dummies stand about, each back 3 s after it dies. `contestant` is `{ name, race, look, cls, level, gear }`, checked before use; the last three may be left out, a null race is a guest's, and with no contestant at all nothing changes. A sandbox given no race, class, level or gear knows every live skill; any other contestant knows what it has earned.

`src/game/races.js`, `looks.js` and `validation.js` are used by the screens and the server as well as by the rules, so all of them refuse the same names, races and looks in the same words. The server imports them from `src/game`. The two are deployed separately, so an account can hold a contestant whose race or look this page does not know: Contestants on File lists it with the reason, and it cannot be picked.

A saved look is a set of places in the lists in `looks.js`. Add a choice at the end of its list and never move or remove one: `looks.test.mjs` pins the order.

What belongs to one floor (navigation grid, monsters, traps, doors, chests, stations, time on the stairs) is on `sim.floor`, which is replaced on a restart. Always read it from there; never keep a reference to an old floor. `sim.rooms` is the one exception: it lives as long as the sim, and `load` starts it on each new floor.

The shell hears about changes through `game.events`. It redraws the floor on `floorChanged` and on a season's `chamberChanged`, and after each `tick` moves the model if `body.poseSeq` has changed.

## Content

The races, skills, gear and the rest are the main game's records, joined to what Live needs to run them. All of it is in `src/game/content`.

| Layer | What it is | Who writes it |
|---|---|---|
| `copied/` | The main game's records as plain data: races, classes, departments, perks, knacks, skills, items, gear, monsters, Floor 1's encounters, Parcels, achievements, shops, Gary and the Views numbers. `source.js` has the commit they were read at | `scripts/copy-content.mjs`. Never edited by hand |
| `live/` | What is Live's own. `skills.js`: each live skill's cost, cooldown, times, shape and corrections. `gear.js`: Live's own gear, and how every weapon swings. `floorGear.js`: what gear Floor 1 gives and sells. `buildGear.js`: gear for Floors 2 and 3 that changes how its wearer plays, and what each class plays for. `monsters.js`, `shipMonsters.js`, `fairMonsters.js`: the monsters of Floors 1, 2 and 3, and `monsterTuning.js` how much Health and damage each floor's have. `monsters.js`: the office's fourteen, which it joins to their copied records itself. `text.js`: names and texts shown in place of copied ones, for a name too long for Live's screens or a text about turns | By hand |
| `index.js` | Joins the two, freezes the result and marks each record `live`. Live's words go over the copied ones, and `convert.js` turns a skill's turn-based effects into seconds | By hand |

The rest of the game reads the joined tables through `index.js` (`convert.js` also lends its constants). No id is ever shown to a player.

**To run the copy**, `npm run copy-content -- <main game checkout>`. It only reads the checkout, refuses one with changes under `packages/shared/src`, and records the commit it read. Commit what it writes. With `FINE_PRINT_CHECKOUT` set to a checkout at that commit, `contentCopy.test.mjs` also compares the two.

**What makes a record live**, that is, Live can run everything it does:

| Record | Live when |
|---|---|
| Skill | It has an entry in `live/skills.js`, or for a class in `live/classSkills.js`. 219 skills are live, not counting the basic attack, which is `swings.js`'s |
| Perk | Every field it has besides `id`, `name` and `text` is a kind in `LIVE_PERK_KINDS` |
| Race | Its perk is live. That is not the same as playable: a contestant's race is one of the five starters (`raceById` in `races.js`) |
| Class | Its perk, its promotion and all eight of its skills are live |
| Gear | Its perk and its skill, if it has them, are live, and it does nothing for Wayfinding, the main game's maps, which Live has no rules for. A weapon also needs an entry in `WEAPON_ATTACKS` |
| Monster | It is in `live/monsters.js`, with the office's or with those of Floors 2 and 3. `LIVE_MONSTERS` there is the table to ask, not `liveRecord` |
| Departments, knacks, items, encounters, Parcels, achievements, shops, companions | None yet |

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
5. Crossings: a room on hold that a contestant has just walked into goes live, and is barred once everyone living is in it.
6. Fields: zones, waves, then projectiles. Then what has been lobbed into a live room.
7. Combat: knockback, stagger and death timers. In a sandbox, dead dummies stand up again.
8. Monsters.
9. Statuses, Slows and timed heals: each counts down, and status damage that falls due is dealt.
10. Bookkeeping: monsters alive, current room.
11. Traps.
12. Room clears: a live room whose last monster died this step is cleared and pays, and every living contestant gets MP.
13. The audience: each contestant's viewers move.
14. Pickups.
15. Doors, chests, stations and stairs, which read interact. A door that opens hangs its Curtain at once.
16. The results card, where interact from any contestant goes down to `game.nextFloor`. When that is null the run is over: a drawn floor starts the run again from its first floor and the sheets it began with, and a generated one is run again.
17. The death card's countdown, after which everyone wakes.

After the last system, `game.step()` clears every contestant's presses and command, the only place a step does so. Any system can therefore read a press, wherever it is in the order, and no press reaches the next step.

Steps 2 to 9 and 11 to 15, but for 7, run only while the floor is being played.

**How hard a blow lands** is `impactOf` in `src/game/impact.js`: the pause and the shake a record asks for, or more for what the blow did (a quarter or half of the target's Health, a critical hit, a kill, an overkill, a boss). The pause is the rules'; for 0.15 s after one only a longer one counts, and a `soft` hit has none. The shake goes out in the `hit` and `contestantHit` events, and each player's `render/shake.js` shakes only at that player's own. The killing blow also pushes harder, by `lastPush`, and `monsterView.js` lets the body fly.

**Hit pause stops the whole simulation, so there is none with two contestants.** With one player, a sword hit or a monster's hit freezes movement, casts, monsters and timers for a few steps; only the clock moves on. With two, one player's hits would freeze the other, so `game.triggerHitPause` does nothing.

## Rooms

`src/game/rooms.js` holds the state of every room and is the only thing that changes one.

| State | Its doors | Its monsters | Next |
|---|---|---|---|
| `safe` | Open to Interact | None | Never changes |
| `unseen` | Shut | Held | A door of it opens: `hold` |
| `hold` | Those opened have a Curtain in them | Held | A living contestant's centre is inside: `live` |
| `live` | Shut and barred, once everyone living is in | Awake, all of them | None living and none about to appear: `cleared` |
| `cleared` | Open for good | None | Never changes |

- **A door opens only to Interact**, and a press does one thing: the nearest shut door, unopened chest or station in reach. A shut door in reach wins over a station, and a station must be in the contestant's own room. `doorInReach(body)` makes the same choice for the hint on screen. The start room's doors are open from the start.
- **The Curtain** is a collider that fills the doorway and stops effects and monsters. The box is the shut door's own, so the one takes over from the other with no gap. A contestant walks or rolls through it. What a skill moves goes no further than the skill does (`CARRIED` in `shapes.js`): a dash, a leap or a blink stops at a Curtain, and only leaves one it starts in. A push meets it as it meets a wall, and slides along it: a contestant flinching from a hit is `CARRIED` as well (`also` in `resolveCircle`). One who already stands in a Curtain is held to that depth, not thrown out, and a push away from the room gets them out.
- **A held monster** does nothing and nothing is done to it: `enemies.update` skips it, `foesOf` leaves it out, and `applyEffects`, `combat.hurt` and `combat.applyStatus` refuse it, so that a skill never counts it as struck.
- **A room is cleared after everything in the step that can kill**, traps included, and only while a contestant lives. Trading last blows clears nothing.
- The stairs work once their room is cleared and no living contestant is on them, so the last kill never ends the floor under anyone's feet.
- **What is drawn follows `seen` alone**, read every frame. Each room's own floor, walls and props are one group, shown or hidden whole. Anything that moves is asked for by where it is: `rooms.inUnseenRoom(point)`, handed to every view as `isHidden`. A new view must ask it too. Corridors, the walls beside them and all doors are always drawn. A wall between two rooms shows once either is seen.
- A floor with no dungeon, the practice room, has no rooms. `rooms.countsAsLive(body)` is true there and `rooms.isLive(body)` is not. `inLiveRoom` in `casting.js` asks the first, and is always true in a sandbox: it decides whether a skill's use is counted and whether Second Wind can be cast.

**Two contestants.** The first in sets a room off. While another living one is outside, its doors stay as they are, Curtain and all, for up to `gathering` seconds (5). Then those outside are brought in just inside the door (`broughtIn`) and the room is barred (`roomBarred`). `room.barred` says which it is. A monster picks its target only from those in its own live room, and waits if there is nobody. If those inside go down before the others are in, the others are still brought in. One who is down gets up beside a standing partner, with 30% of their Health, 1.5 s after no room is live (`downed.js`).

**Gear** (`gearDrops.js`). On a floor in `FLOOR_GEAR`, which is Floor 1, the first ordinary room cleared offers three weapons: `interactables.offers`, each `{ id, gearId, roomId, x, z, takenBy }`. A press takes one, each contestant takes one, and what is left goes when everyone has. Every second ordinary room after it, the mini-boss's and the boss's give each contestant a piece it does not own, from the run seed. Every new piece, from a crate, the shop, a room or the choice, comes through `gainGear`: it goes on by itself where nothing is worn, a chosen weapon goes on in any case, and `gearGained { id, gearId, worn, slot, from, over }` tells it. A Parcel's goes on by the same rule, and `parcelOpened` tells it.

From Floor 2 on, gear leans toward the class (`gearFit.js`). A piece suits a class if it pays a way the class plays (`CLASS_WAYS`), deals a damage type its skills deal, or raises the stat they use. The first crate opened or room cleared after signing gives a build piece that suits it, and that one goes on whatever is worn. After it, crates give a piece of the listed one's rarity, at least uncommon, and the mini-boss's and boss's rooms one each of the rarity in `BOSS_GEAR`. Two in three suit the class, and none is owned already. `betterThanWorn` weighs a piece in the pack against what is worn: `over` in `gearGained` is the worn piece it beats, and signing or opening a Parcel tells the rest once each, as `gearAdvice { id, gearId, slot, over }`.

**Gear and Addenda that go off** (`gearPowers.js`). A perk's `triggers` set off a burst or bolts on a dodge, a kill, a cast, a heal or a third swing that lands, where a `pull` drags instead. On `live`, as a fight begins, they leave a `status` on everyone awake, a `shield` on whoever holds them, or a burst on each of the `shells` nearest. They deal damage as a `spread` hit marked `proc`: no combo, no crit, and no heal for whoever dealt it. One with `combos` is a hit like a skill's in all but the last: the Duchess's shock, so that it conducts through what she has Soaked. One kill leads to five bursts at most. `gearWentOff` tells the renderer. A perk's `leaves` are statuses added to the third swing's own effects.

**Pay** (`roomPay.js`, `loot.js`). A kill in a live room adds its worth to `room.pay`. The clear pays it: the XP to every contestant, gold, items and the key onto the floor where they were earned. A death loses it. Crates of sealed rooms are sealed until the clear. A crate's gold and items fall on the floor, for whoever picks them up; its gear goes to every contestant. The audience is built before `LootSystem` so that it judges a clear by the Health of the fight, before a level can fill the bars.

**Death** is `wake()` in `sim.js`, once the card has run and everyone is down. Live rooms are as if never opened (`rooms.reset`), cleared ones stay cleared, and one that was opened but not entered stays open. Everyone stands up in the floor's first safe room without the gold they carried and without unopened Parcels. All else on the sheet stays. A test that wants a new floor calls `sim.restartFloor()`, or `testRestartFloor` in the browser: dying no longer gives one.

`containment.test.mjs` plays live rooms at random and checks that no monster or contestant leaves one. A monster crosses nothing solid when it appears beside another (`#spotBeside`) or is pushed out of a body (`#push`); a new way to place or push one must do the same.

## The floors

`FLOORS` in `src/world/floors/index.js` has each floor's number, name, `build({ seed })`, theme, shop and gear floor. `drawnFloor.js` turns a drawing into the same kind of dungeon the generator makes, so nothing after it knows the difference. A floor is drawn as one map, like the office, or as pieces: each room has `rows` of its own and a place, and `halls` join them.

`sim.goToFloor(n)` takes everyone to the entrance of a floor with the sheet, gold, items and audience they have, their bars full and no status or cooldown left. It emits `floorChanged { floor, floorSeed, theme }`, as every new floor does. A floor's seed comes from the run's seed and the floor's number, so it is the same floor however it is reached.

A piece of furniture gives its own size as `solid`. One that is also `low`, a pool or a row of seats, stops whoever walks and nothing that flies; `buildNavGrid` in `sim.js` blocks its cells, which it does for no other collider with `stops`. One with a `light` is a lamp: `lamps.js` keeps six real lights for a floor and lends them to the lamps nearest the camera's focus, so the count of lights, and with it the shaders, never changes. One with a `halo` has only painted light, a pool on the floor and a glow in the air: that costs next to nothing, where six real lights double the time a frame takes when it is drawn in software, as the browser tests draw it. What the ship's rooms stand on, one lower deck and the sea, is `shipOutside.js`. How a floor looks is in `src/render/floorLooks.js`, by the theme's `look` and each room's `style`; furniture is in a file for each floor beside `furniture.js`, the rail and the fence in `openEdges.js`, and doors, crates and stairs in `fixtures.js`.

The first monster listed in the room with the role `key` has the key to the room with the role `exit`. A room names its monsters by the main game's ids; `src/game/standIns.js` says which office monster plays one that Live has no record for yet.

### Finding the way

`objectiveOf(facts)` in `src/game/objective.js` says what one contestant should do next, as `{ id, text, target }`; `objectiveFacts(sim, contestantId)` gathers what it goes by. The Career Fair is the objective only until a room is cleared, and with the key in hand the locked door comes before a Parcel, as does the room behind it. It keeps nothing, so it is right after a descent and for each of two players, and it names nobody and nowhere that has not been seen. `src/shell/floorGuide.js` shows it under a small map, over the right end of the HUD's band, and M or a click makes the map large. `src/render/hud/floorMap.js` lays the map out as the camera sees the floor and `mapOf` is all it shows: it is drawn again only when that changes, and the contestants are pins moved over it. After 20 seconds with nothing done (`Nudge` in `src/render/hud/nudge.js`) an arrow points along the way. All of it reads the state, and none of it is in the hash.

## The Season

The roguelite mode beside the show, with a design of its own: `docs/superpowers/specs/2026-12-25-the-season-design.md`. All of it is built but the test with players. `createSim({ map: 'season', contestant })` runs it, for a contestant with a class from `seasonContestant` in `season.js`. The page is `?season=1`, which boots straight into Backstage (`goBackstage.js`). `SEASON_CLASSES` has the weapon and the two skills each class goes in with.

- **A run is plain data**, `game.season`: `{ run, sponsor, stop, stops, met, aid, lessons, contract, contracts, rested, leaving, vote, verdict, act, sent, dare, dares, favors, combined, term, began, rematch, settled, redrawn, over }`. `STOPS` in `season.js` is the order of a run, by kind of room: `fight`, `keeper` (the mini-boss), `safe` and `boss`. `drawSeason` draws a room for each from the run's seed, and `nextRoom` goes one on by the door that was signed for. It is null on the show's floors, and that is the one thing a rule may ask to know which mode it is in.
- **Backstage is the room before the first** (`backstage.js`, design `2026-12-26-backstage-room-design.md`). `createSim({ map: 'season', backstage: true })` starts in it, at stop -1, with `season.backstage`, `{ term }`; without the option a run starts in its first room, as tests and tools want. Its sheet is `world/floors/backstage.js`, its kind of arena `'backstage'`. Its stations are the marks, which carry a `cls`, the desk and the clock; `useBackstage` answers a press at one, told by `classTaken` and `termSet`. The desk's orders are the Intent's commands `buyWare`, `bringRetainer`, `setStart` and `rerun`, each refused away from it, told by `fileChanged`. The dummy pays nothing, and what a contestant uses up in here is put back. Going through a door is `beginRun`, which gives exactly the run that a direct start with that class, sponsor and Term would. A door takes a press before a station does, so nothing in here may stand in reach of one; `backstage.test.mjs` checks.
- **A chamber is a floor of one room** (`world/floors/chambers.js`): a room of Floor 1 cut out of its drawing, with a hall to come in by and up to three to leave by. An arena has a `kind`, one of those of `STOPS`. It has no start, key or exit, so those ids are null. Its doors have a `way`, `'in'` or `'out'`. The way in stands open with its Curtain up and the contestant starts inside it, so the room is live before it is drawn. At the mini-boss and the boss they start outside it, on hold, and the room goes live as on the show's floors. The safe room is never on hold: its ways out are open from the start. The way in is never unbarred; the clear unbars the ways out, and Interact opens one and bars the rest.
- **A door out has a contract**, `{ monsters, reward, premium, clause, later, inside, goal, price, rated, rematch }`: `door.contract` is its place in `season.contracts`. All of them lead to the same room, with different monsters in it. There are two or three, no two with the same monsters and none with any met before in the run (`season.met`, by `inside`). `ENCOUNTERS` has ten groups for before the safe room, ten for after it, and four with a rated monster, one of which is behind one door in each of the last two fights. The reward is for clearing the next room: `{ kind: 'gold', amount }`, `{ kind: 'first_aid' }`, `{ kind: 'addendum', sponsor }`, `{ kind: 'upgrade' }`, `{ kind: 'coaching' }` or `{ kind: 'parcel' }`. `premium` counts how many times it has been made better, by `raised(contract, times)`: fine print, a price, a rated group and a Courier that was stopped do it once each, a price of an Addendum twice, and every door to the mini-boss once. Two kinds pay nothing: `rest` is the one door to the safe room, and `release` the one to the boss. At least one door of a set has an Addendum and no two pay the same. First Aid is on one door in one of every two sets. Gold is by the XP the monsters are worth. It and Parcels are only offered before the safe room, the one place that takes them, and Coaching twice a run at most, for the two empty slots. The first room pays an Addendum of `season.sponsor`, or of one drawn. `contracts` is empty in the last room, whose one door has a null contract.
- **Fine print** is `contract.clause`, an id in `content/live/clauses.js` or null. One door of every set to a fight is clean. Each other has a clause, a price or a rated group, and that raises its reward by `PREMIUM`. A clause does two things. Its `room` changes who and what is in the chamber, and is used as the contract is drawn and the chamber built: more monsters, a rated one at 40% Health (`room.guest`), a dark room, `lent` spikes that go down with the clear, or `later`, the monsters that `updateClears` lets in when the rest are down (`waveArrived`, at which whatever an Opening does comes again). Its `house` is numbers, and `houseOf(game)` is the only way to read them: they are plain again once the room is clear. `updateHouse` lays them on every combatant as `body.house` each step, for what has a body and no game (`pace.js`, `dodgePrice`). **A rule asks for the number, never for the clause.** A new clause is a record there, and a new number is a default in `PLAIN_HOUSE` and one place that reads it.
- **A goal** is `contract.goal`, an id in `content/live/goals.js` or null: what a room asks for besides being cleared. Any door may have one, the clean one too, never two of a set the same, nor the one just done. One that `brings` a monster puts it first in `contract.monsters`, and the rest is that kind's own data. `errand` makes it walk to so many posts and leave by a way out (`runErrand` in `monsterBrain.js`, then `courierLeft`); killed first, it raises the contract that is about to be paid (`courierStopped`). `revives` notes down in `enemy.fallen` whoever falls while it stands, and has them up again `unpaid` (`fellNear` in `monsterTraits.js`, then `monsterRose`); `risingOf` in `telegraph.js` says where. A goal with `seconds` is a clock on `room.goal`: `updateClears` lets others in while it runs, and at the end `dismiss` puts down whoever is left, with no kill, and the room clears (`groundHeld`).
- **A price** is `contract.price`, null or `{ kind: 'health', share }`, `{ kind: 'gold', amount }` or `{ kind: 'addendum' }`. `price.js` says who can pay and what would be given up. A press at a door that somebody cannot pay for does nothing but tell `signRefused`; else everyone standing pays as it opens (`pricePaid`), before `contractSigned`. One door of a set at most has one, from the third room on, never the clean one, so there is always a door that costs nothing.
- **The vote** (`crowd.js`) is plain data on the season. `vote`, `{ lean }`, is open at the stops of `VOTED`, each with a fight after it, so nothing ever lands on the mini-boss or the boss. What a contestant does sways it: a kill in good Health or 8 idle seconds to trouble, being hurt or nearly down to help. The clear closes it, before anybody signs: `season.verdict` is an id in `content/live/crowdActs.js` that suits every door there is and has not come before (`season.sent`), told by `voteClosed { act, side }`. `nextRoom` makes it `season.act`, which `updateCrowd` lands 3 seconds into the fight (`crowdActed { act, side, points }`). Trouble waits while anybody has under 25% of their Health. An act has a `does`, one thing done as it lands, by kind in `DOES`, or a `house`, numbers that `houseOf` lays over the clause's for `seconds`. So a rule still asks for the number, never for the act.
- **A dare** (`dares.js`) is `season.dare`: `{ id: null, wait }` in the three fights of a run that have one (`season.dares`), then `{ id, count, time, state }`. A record in `content/live/dares.js` has a `kind`, which says how it is judged, and what it `counts`, by the names that `installDares` gives to events. `asks` keeps back one that cannot be met. It tells `dareMade`, `dareMet` and `dareLost`. A sponsor that pays a favor is in `season.favors` until its next offer. Dares are judged before a room pays, so what the pay does to Health or an Encore counts for nothing.
- **A reward is paid** in `seasonRewards.js`, as the room clears. Gold and First Aid come at once, told by `rewardPaid`. Addenda, and Coaching's skills, are laid out as `interactables.offers`, as the weapons on the show's floors are (`offers.js` finds the free floor), and the ways out stay barred until every contestant has taken one: `rewardOffered { roomId, things }`, `offerTaken`, then `addendumSigned { id, addendum, replaced }` or `skillLearned`. A Parcel stays sealed until the mail slot.
- **An Addendum is data** (`content/live/addenda.js`): a slot, a sponsor, and a perk record and a text for each rarity. `sheet.addenda` holds `{ id, rarity }` by slot, and `derive` reads their records beside those of race, class and gear, so no rule asks which Addendum anyone has. The show's sheets have no `addenda`. What is rarer comes of `sheet.interest`, which `sponsors.js` counts up at most five times a room for what a sponsor likes, and an offer from that sponsor sets back to 0.
- **A Joint Venture** is a record in the same file, of two sponsors, with one perk and no rarities. It is held at `sheet.addenda.venture`, the one place that is no slot (`HELD_SLOTS` has them all), so `derive`, the offers and the screens treat it as an Addendum. `venturesFor(sponsor, sheets)` says which one a sponsor could bring, and `drawWithVenture` puts it in the last place of its three. What they do is `body.charged` (the type of the next hit), `derived.burstType` (the type of all that goes off), `body.freeRoll` (the next roll is free, and longer) and `combat.pulled` with `mods.pullMult` (a pull remembered for the next blast or skill).
- **The Term** (`term.js`) is `season.term`, `{ left, late }`, or null unless `createSim` was given `term`. It stands still in the safe room. Once it is up, `updateTerm` hurts everyone by a share each second, as a status does. It tells `termWarning { seconds }` and `termLapsed`.
- **The Encore** (`encore.js`) is `contestant.encore`, `{ charge, act }`. The audience's highlights fill the charge, which goes from room to room and starts empty with a run. A press (`encorePressed`) in a live room spends it on an act: `wave`, `lightning`, `curtain`, `well` or `shells`, which `derived.encore` says. An act is plain data that `EncoreSystem` moves on a step at a time. For its `bound` seconds it has the body, which nothing can hit, and other presses wait (`heldPress.js`). It breaks off a cast, a stagger and a stun, and waits for a roll or a leap to end. Its hits set off combos, as a skill's do, and its kills fill nothing. It tells `encoreReady`, `encoreBegan`, `encoreLanded` for each blow, `encoreShell`, `encoreJump`, `encoreEnded` and `encoreRefused { reason }`. On a controller it shares Y with Interact: `input.js` sends the one in a season's fight and the other outside it.
- **What the player sees of it** is `contractSigns` over each door, which says if it has fine print, a price, a rated group or a goal, `goalSigns` over whoever a goal is about, `rematchSigns` over a Rematch, the vote, what it sent and the dare in the audience's panel (`audienceHud.js`), the clause under the objective while it is in force (`floorGuide.js`), held at the edge of the screen with an arrow while its door is out of view, and the card at the door at hand (`roomCardView.js`).
- **Moving on is `chamberChanged { stop, floorSeed }`, not `floorChanged`.** Health, MP, cooldowns and what a perk does once a floor carry over. A cast and every status end, monsters are numbered afresh, and what lay on the floor goes to whoever is nearest. Whoever keeps something by room or monster id has to listen to both; whoever keeps something once a floor, only to `floorChanged`.
- **Every generator of a chamber** is seeded with the run and the stop (`seedOf` in `sim.js`, the posts in `enemies.js`).
- **What the show has and a season does not:** a level fills no bar, teaches no skill (`coached` on the sheet) and spends its own points (`spendPoints`). There are no gear drops or sponsors' offers, and Parcels come from doors alone. Milestones are told of up to the safe room, which has the only cot, and their perks last the run. The safe room has no bank and no locker, its cot gives `REST` of maximum Health once each (`season.rested`, `restRefused`) and has a panel only of perks, once there are any to pick or read, and its shop sells a short list of its own (`shopStock` with `season`).
- **What a run leaves for the next** is `contestant.file`, plain data that belongs to one contestant and is null on the show's floors. `seasonFile.js` is all of its rules, each taking a file and giving a new one, and `careerOf` says how a class has done: `settle` closes it on a run and says what that earned, `buy`, `bring` and `setStart` spend Royalties, `startOf` says what a class goes in with, and `readFile` makes sense of whatever a browser kept. `createSim` copies the one it is given. A new file changes nothing about a run. `afterRun.js` is where a run writes on it, as it ends, before `runEnded`.
- **A Rerun** is `file.rerun`, one of `file.lost`. On the results card the Intent's command `{ type: 'rerun', addendum }` picks another and goes again. `withReruns` lays it out in the first room.
- **A Rematch** is `file.rematch`, a kind, and `season.rematch` while the run's door for it has not come. `drawSeason` and `nextRoom` mark one contract `rematch` at the first set that can lead to that kind, never one with a price, and one monster of it carries the flag. It decides nothing else: the monster is as strong as any other. Its kill sets `season.settled` and tells `rematchWon`. `mayMeet(kind)` says who can be had one with.
- **A Retainer** (`content/live/retainers.js`) is a perk record that `derive` reads beside the rest, and items and gold to begin with. `sheet.retainer` holds the one that came along. A Second Reading (`derived.redraws`) is an offer with a `redraw`, which `redrawAsked` turns into three of another sponsor's.
- **The screens of it:** `panels/file.js` is Your File, the panel of the desk Backstage, `fileLines.js` picks what Clause remembers, and `seasonFileStore.js` keeps the file in the browser, saved on `runEnded` and `runStarted`.
- **A run ends in `results`**, won or lost, with `season.over = { won, seconds, earned }`, `earned` by contestant, and waits for Interact or a Rerun, which starts the next run with the same class and sponsor. Going down shows the death card for a beat first. `resultsCard.js` draws both ends.
- **A bot** does its errands in the safe room by `botErrands.js` and signs at doors by `botSeason.js`. It never opens a door with a contract because it happens to stand beside it. The way in to a room stays barred behind it, which is no sign of a fight (`isShutIn` in `ai.js`).
- **The bend.** Nobody aims by hand, so `bentFacing` in `attacks.js` turns a projectile, a beam, a line or a dash up to 20 degrees to the nearest foe ahead that is in range and in sight. It is asked once, as the attack begins.
- **Drawing the dark room.** Its shaders stop the game for most of a second where there is no graphics card, so the first room of a run draws one unseen frame in the dark (`prepareForTheDark` in `main.js`).

**Menus without a mouse.** `focusMoves.js` moves the focus to what is nearest in a direction. `menuKeys.js` does it for the arrows on the screens, the pause card and the results card, and `panels/host.js` for the panels. `padMenu.js` reads the controller while any of them is up and turns it into those same keys and clicks; `InputController` reads it in play. `input.leavePad()` keeps a button pressed in a menu from being a swing when the menu shuts. `input.keyNames()` is what the keys are called on the screen, by what was last played with.

## The office

| What | Where |
|---|---|
| The map | `src/world/floors/orientation.js`. `ROWS` is the floor, one letter to a metre; `ROOMS`, `OBJECTS` and `FURNITURE` say what the letters are |
| Monsters | `src/game/content/live/monsters.js` has the office's kinds, their numbers and their moves, and joins those of `shipMonsters.js` and `fairMonsters.js`. `monsterBrain.js` runs them: pick a move, wind up, swing, recover |
| Early presses | `holdPresses` in `src/game/heldPress.js` keeps any fighting key pressed during a swing, a roll, a cast or a stagger, and presses it again on the first step it can be answered. It forgets after 0.4 s, not counting a cast. A hit makes it forget what was pressed before it. A swing that has landed gives way to a dodge, a skill or an item (`body.taken`, `body.endSwing`), but only once the skill or the item is not refused. A tap of a move key turns the body all the way (`turnTo` on the body). It runs before anything reads the Intent, and what it keeps is on the contestant |
| Telegraphs | `telegraphOf(monster)` in `src/game/telegraph.js` gives the areas a wind-up is about to hit. `TelegraphView` draws them and the bot dodges them, so both read one answer. What is drawn on the floor is cut off at the room's walls (`src/render/roomEdges.js`) |
| How hard the monsters are | `content/live/monsterTuning.js`: Health by floor and by kind. A move's `share` is its damage, and a kind's `rest` its pause between moves. Measure a change with the bots of `botPerson.js`: `createSim({ ai: 'person' })` reacts late and dodges half, and `'firstTimer'` does worse |
| People and signs | `speakers` in `interactables.js`. An interact press starts one, each further press moves a line on, and `readingOf(contestantId)` says which line it is on. `src/shell/speech.js` shows it |
| Look | `theme.look` picks the walls and floors in `dungeonRenderer.js`. `officeFurniture.js` holds the furniture; `officeFigures.js`, `shipFigures.js` and `fairFigures.js` the monsters, and `monsterView.js` moves every monster with one set of motions |

To add a monster, give it a record in its floor's table, a figure of the same name in that floor's figures and a place in a room's `monsters` list, with a `*` on the map where it stands.

What a monster does beyond that is data too, and each word has one general rule:

- **Traits** are fields of the record, listed at the head of `monsters.js`. Those that answer to an event (`hush`, `topples`, `feeds`, `spills`, `bursts`) are in `monsterTraits.js`; those that change how it stands or picks (`between`, `folds`, `shy`, `chorus`, `signature`, `opens`) are in `monsterBrain.js`.
- **Shapes** are built by the short names in `live/moveShapes.js`. Besides the skills' shapes there are `ring` (a circle with a safe middle), `loop`, `sweep`, `lattice`, `summon` and `hazard`.
- **A hazard** is a field of several bodies that keeps moving after its move is over: `hazards.js` moves it, `fields.hazards` holds it and `hazardView.js` draws it. It cannot hurt for its first 0.7 s, and it ends with whoever set it going.
- **A move may be hurried, never its warning below 0.4 s.** `monsters.test.mjs` checks each against its boss's `enrage`.

`?fixture=test-room&foe=ringmaster` stands one kind alone in the practice room, and up to four with commas. `foes` does the same in `createSim`.

- A telegraph lasts at least 0.4 s. A move with a `delay` in its shape is drawn by the zones it leaves, and one that helps an ally by a green disc under that ally.
- A strip is drawn only as far as a wall. The hit stops there too, because `canReach` says so.
- A zone marked `harmless` is drawn hollow: it never fills in.

## Combat

Everything that attacks, contestant or monster, is a combatant with the same fields: `side`, `radius`, Health, `statuses`, `regen`, `weak`, `resist` and `immune`. `combat.combatants()` lists the living ones and `combat.byId(id)` finds any of them.

| What | Where, in `src/game` |
|---|---|
| Records | An attack is a frozen record: cost, cooldown, times, shape, effects, whom it hits. The skills are the live records of the content, which `skills.js` holds by id; the basic attack's three swings for each kind of weapon are in `swings.js`; the office monsters' moves are in `content/live/monsters.js`. The generated floor's rats, slimes and skeletons deal their hits from `enemies.js`, and traps from `traps.js`, without a record |
| Shapes | A record's shape is an `arc`, `cone`, `circle` (at once, after a delay, or lingering), `self`, `dash` (stopping at a foe or going `through`), `leap`, `chain`, `beam`, `blink`, `projectile`, `line` (one strip or several) or `wave` (a ring that spreads). A circle may land in several `marks`, `gap` seconds apart, and a projectile may `turn` after its foe. `shapes.js` has the geometry, and `canReach`, which says whether something solid is in the way. `resolveAttack` in `attacks.js` turns a record's shape into the combatants it lands on. A leap lands a circle where it comes down, and a beam takes the first foe on its line or all of them |
| Effects | `applyEffects` in `effects.js` runs a record's effects on one target, in order: damage, knockback, status, heal, interrupt, hasten, slow, cleanse, strip, revive. A hit that is blocked, does not land or kills ends the list, and on a held monster it does not start. Effects `to: 'self'` are the caster's: `castLanded` runs them once a cast and emits `effectsLanded` |
| Damage and healing | `hurt` and `heal` in `combat.js`. `power.js` works out what a record's effect is worth, a monster's as a contestant's |
| Statuses | `statuses.js` has the damage types, the eleven statuses and their numbers: Burning, Soaked, Poisoned, Bleeding, Stunned, Demoralized, Taunted, Flagged, Shielded, Hyped and Stuffed. No live skill applies Flagged, Hyped or Stuffed, and Stuffed has no rule yet. `targeting.js` sends a Taunted monster after whoever taunted it. Change a status through `combat.applyStatus` and `combat.removeStatus`, which also emit the events |
| Pace | `pace.js` has Hastened and Slowed, which are not statuses. Hastened takes time off a contestant's running cooldowns at once, and the skill bar flashes. Slowed is `slowed` on any combatant, the seconds left: it moves at 60% of its pace, a monster winds up at 60% as well, and charges, dashes, leaps and rolls keep their speed. It is marked `SLOWED`. `combat.updateStatuses` alone counts it down |
| Combos | `combos.js` is the table of eight. `combat.hurt` finds the combo and does what it does |
| Casting | `casting.js` runs a cast through wind-up, active and recovery, and `castState.js` ends one from outside. The cast and the cooldowns are on the contestant, the loadout on its sheet. `castPoint` in `attacks.js` picks where it lands when it starts: the nearest foe ahead for a chain, a leap or a circle with a range, else as far ahead as the shape goes. A record with `strikes` lands its damage effects one at a time, at those seconds after the cast turns active; its other effects on targets go with the last, and those on the caster with the first. A leap ends where the contestant can stand, and is over that way for all of the active time |
| Fields | `fields.js` holds what outlives the step it was cast in: zones on the floor, waves that spread over it and projectiles in the air |

**`combat.hurt` is the only way to lose Health.** Attacks, monsters, traps, fields, combos and status ticks all go through it, so weaknesses, Shielded and Flagged, i-frames, guards, combos and events work the same for all of them. `body.takeDamage` is its other half for a contestant, and nothing else calls it.

**No attack reaches through something solid.** Every test of whether an effect reaches a combatant also asks `canReach` in `shapes.js`: is the straight line from where the effect comes from to the target's centre clear? Everything with a collider blocks it, low or tall: walls, pillars, barred cells, shut doors, unopened chests, crates, barrels and torch stands, and the edge of the floor. An open doorway without a Curtain, decoration and combatants never block. These are the same things that stop a projectile. What an attack does to its own source needs no sight: a contestant may stand in the Curtain, which stops effects. The one exception among colliders is one with `stops`, a list from `effect`, `monster` and `contestant`: it is solid only to what it names, and the navigation grid ignores it. It reads the collision world, which is refilled for each floor, not the navigation grid, whose cells beside a wall count as blocked. Anything new that should stop attacks goes in `stoppedAt`, beside it.

| Effect | Sight is from |
|---|---|
| Arc, cone, circle with a `range` of 0 | The attacker, as it lands |
| Dash, and a dash `through` foes | The attacker, where the dash has got to. Something solid stops either |
| Blink | It goes as far as the body can travel toward the aim: something solid stops it, a monster does not |
| Line | The attacker, as it lands |
| Wave | Where it started, as its edge passes |
| Leap | Where it may come down is `lastInSight` of the aim, then back until the body fits (`lastFit`); its circle is from the attacker, once down |
| Beam | The attacker: it stops where a projectile would |
| Placed circle, at once or lingering, and each of its marks | Its centre, at every landing. `lastInSight` first pulls the centre back to the last point the attacker can see |
| Projectile's burst | Where it burst, on the near side of what stopped it |
| Chain | The attacker for the first link, then the foe before |
| Conducted | The foe that was struck |
| A monster's own attack, and the torch sweep that goes with a swing or a roll | The monster; the torch |

Status ticks and traps do not ask.

**A skeleton's guard stops melee only.** A record is melee when its shape is `arc` or `dash` (`MELEE_SHAPES` in `effects.js`), so a beam and a leap's landing are not. From the front, a raised guard blocks a melee hit, and a `heavy` one breaks it. Every other shape, and a Conducted jump, goes past the guard with `bypassGuard`. A record cannot choose for itself.

**A room wakes its monsters, not a hit.** When a room goes live, `enemies.release` wakes every monster in it, however far off. On a floor nothing else does. In the practice room a monster wakes when a contestant comes within its notice.

A damage effect is a `power` that grows with a stat and the level and is cut by the target's Grit, or a fixed `amount` that neither touches; `power.js` has both. A zone, wave or projectile keeps of its source the id, the side and a copy of its perks' `mods`. The source's stats, perks and statuses are worked into its damage, and its stats and perks into its healing, when it is made.

A damage status takes a share of its target's maximum Health (half of it from a contestant, a third from a boss), and its ticks feel weakness and resistance only. Conducted's spread is worked out from the Health the struck target lost, and nothing about whom it reaches changes it.

| Rule | Guarded by | Not guarded |
|---|---|---|
| Only `combat.hurt` takes Health | | That no other rule lowers `hp` |
| Health is always whole | `fields.test.mjs`: timed heals. `statuses.test.mjs`: damage is rounded, and damage over time is paid in whole points | A combatant spawned with fractional Health would break it. No record or monster has any |
| What a contestant can do or suffer, a monster can too | `attacks.test.mjs`, `fields.test.mjs`, `combos.test.mjs`: hits, a blink and a combo from or on either side. `monsterEffects.test.mjs`: what the office's moves deal, heal, Shield and Slow | A monster cannot dash or leap: the state of either is on a contestant's cast, and `resolveAttack` throws for anyone else |
| A lingering zone lands as it starts, every tick, and at its last moment | `fields.test.mjs` | That this suits damage: a damaging zone deals one hit more than duration / tick. Sudden Floor deals four, each at a `share` of a quarter |
| No attack reaches through something solid | `sight.test.mjs`: each shape with and without a wall, a monster's attack, a door | That a new reach test calls `canReach` |
| A guard stops melee only | `monsterHits.test.mjs` | |
| Nothing is done to a held monster | `rooms.test.mjs`: every skill from the doorway, and with no Curtain between, a chain or Conducted going on to one, a direct hit and status, a torch sweep, a trap | `combat.heal`, which no record aims at a foe |
| Nobody goes through a door or a Curtain by a skill or a push | `rooms.test.mjs`: a dash, a blink and a leap at each, from inside and outside; a push at a Curtain from the corridor, and out of one. `collision.test.mjs`: a push along a Curtain, and from as far in as one can stand | A push at a shut door, which the flinch's own collision stops |
| Crossings run before fields within a step, so that what is in flight at a doorway meets the shut door | | The order. No test fails if the two are swapped |
| `behind` multiplies damage from behind the target | `attacks.test.mjs`, for an attack that lands at once; `fields.test.mjs`, for a zone, judged by where it lands and not by where its caster stands | A projectile or a wave. No zone, wave or projectile record uses it |

## The classes

- `careers.js` makes the offer (`classOffer`), says why in a line (`reasonLine`) and has the command `signClass`. Signing puts the class's two skills on the keys, empty ones first, then from the fourth back. `classSigned { id, cls, slots }` says which.
- `content/live/classes.js` has each class's colour and its one-line loop. `content/live/classSkills.js` has its eight skills. The comment at the top of that file lists what an entry may hold.
- **To balance the classes**, change `CLASS_WEIGHT` in `classSkills.js`, which scales a class's skill damage alone, and run `node scripts/balance.mjs`. It gives each class's seconds to clear four monsters and its seconds alive against four that cannot die, with the bot at the keys. The Electrician has no weight: its first bolt must leave a level 1 skeleton standing, so its later skills are what is tuned.
- The shapes made for them: `shadow` (appear behind a foe), `blink`, `wave` (a ring that opens), a `circle` that follows its caster, marks that `spread`, a projectile with `turn`, `count` or a `wall`. The effects: `pull`, `shove`, `decoy`, `rush`, `hasten`, `refund`, `restore`, `vow`, `strip`, `steal`, `collect`, `discharge`. They are general rules on records, and none asks for a class.
- After a `blink` or a `shadow` nothing can hit a contestant for a second (`slipAway`).
- What stands on the floor makes a monster flinch the first time it lands and not on each tick, or a small fire would hold a room still.
- **A swing that lands gives back MP**, `ATTACK_MP_PER_SECOND` in `swings.js` times how long the swing takes, once a swing.
- `botSkills.js` picks the bot's skill from the same records. A new skill needs nothing there.
- Pictures and sound: `render/skillFx.js`, `render/contestantKit.js` (weapon and garb) and `audio/skillSounds.js`, all by shape, weapon kind and class colour. A refused press is `skillFailed { id, skillId, slot, reason }`; a ranged swing is `swingShot`.

## The pack, the belt and the safe room

`pack.js` has the pure functions over `sheet.gold`, `sheet.banked`, `sheet.items`, `sheet.locker` and `sheet.belt`. Three of an item are carried, and the rest go to the locker.

- **Commands** are one table, `COMMANDS` in `commands.js`: `(ctx, contestant, command) => null`, or the reason it is refused. A system keeps its own in its own file and spreads them in. Each answer is a `commandDone` or a `commandRejected` event.
- **The belt** (`items.js`) is two casts, run by `casting.js` like a skill's, with the item's record from `content/live/items.js`. The item is used up as it takes effect. A blow stops it and it is kept.
- **A revive on the belt** goes off by itself when its holder would go down, once a live room (`lastItem.js`). It asks through `combat.lastStands`, which perks use too: the first in the list to answer is the only one used.
- **Safe rooms** (`safeRooms.js`, `shop.js`): the bank, shop and locker each need their station in the contestant's room. Every floor sells gear; Floor 1's is in `content/live/floorGear.js`. From Floor 2 on a contestant with a class is shown six pieces of its own, drawn from the run seed, four of which suit the class, and `buy` sells it no other. The shop asks more than a piece's `price` there (`ASKS`), so that a floor pays for about one good piece, and buys at the plain price.
- **Placed items** (`placed.js`, `lobs.js`) are thrown from within 3 m of the doorway of a room on hold, to land within 4 m of it. `lobProblem` is the rule, for the command and for the screen that aims. They are plain data in `sim.placed.items`. Nothing of them runs until the room is live, and a clear or a reset takes them away. A line of chalk is also a collider that stops monsters, and navigation cells: `clear()` must run before the floor's own are gone.

## The audience

`src/game/audience.js` decides who watches each contestant and who stays. The design is `docs/superpowers/specs/2026-12-23-audience-and-sponsors-design.md`.

- `contestant.audience` is plain data: viewers, what the room will pay (`pending`), and what has been paid already. `createAudience()` is a new one, and a restart gives everyone one.
- **Viewers chase a target** every step: the resting crowd, times what is in front of the camera (`stageOf`) and what the contestant just did (`excitement`).
- **A highlight** turns viewers into subscribers. They wait on the room, are paid when `roomCleared` is sent, and are lost if the contestant dies first. It sends `highlight` and, when a room pays, `subscribersGained`.
- It hears about fights from combat's events, so a new way to hurt or kill needs nothing here as long as it goes through `combat.hurt` with a `source`. A kill with no source, a trap's, is nobody's.
- A highlight must be something a room holds a limited number of. One that can be repeated for ever, like a dodge, may excite viewers but must never pay subscribers: `audience.test.mjs` checks that waiting earns no more.
- Two things combat tells for its sake. `evaded` comes once a roll, when the roll's own window and nothing else stopped a hit; a leap is no dodge and tells nothing. `overkill`, on `kill`, says that the blow was worth at least twice the Health that was left, after everything that changes damage, and never of a status tick.
- **Charm** is `body.stats.charm`, so race, points and gear count. `derived.viewsMult`, from perks and gear, multiplies the target, at rest and in a fight.
- **Subscribers are on the sheet** and only go up, so a death and a new floor keep them. A new floor numbers its rooms afresh, so `floorChanged` clears what is keyed by room.
- **Milestones** (`subscriberPerks.js`) at 100, 400, 1,000, 2,500 and 5,000 each offer one of two perks for good, in any order, by the `pickPerk` command at a cot. Passing one sends `milestoneReached`. The ten are records in `content/live/subscriberPerks.js`, joined into `PERKS`, and act through `derive` like any other perk.

## Parcels and sponsors

- **A Parcel is sealed.** `sheet.parcels` holds `{ id, tier, from }` and nothing of what is inside. `parcels.js` rolls that as it opens, from the run's seed, the contestant and the Parcel's number, so the order they open in changes nothing. `grantParcel` is the only way to give one. Thirty are held at most; `parcelRefused` tells of one turned away. A cleared mini-boss, boss or rated room pays everyone standing.
- **Sponsors** are records in `content/live/sponsors.js`. `like` names what one counts, and `sponsors.js` has a listener for each kind. Five a room count, for interest and for favor alike, and the count is by contestant and room, so dying and going back in earns nothing more. A like is worth the viewers in thousands, 0.5 to 3, times the sponsor's `worth`, which is higher for what is done less often. A first delivery takes 3 favor and each after it 6: the design's 5 and 10 gave the bot one delivery on a whole floor.
- `sheet` has the contracts, offers, interest and who was let go: a death and a new floor keep them. What has been seen in this floor's rooms, what has been thrown and what is in the air are the system's own, in its `snapshot()`.
- **`roomWon { id, roomId }`** is sent for each contestant paid for a room, after its subscribers. Deliveries go out then, never in a fight.
- **The live drop** lands where the contestant stood, and interrupts, slows and pushes what is near without hurting it. The item takes its place on the belt until it is used or the fight is over, and then the belt is as it was. A sponsor throws the first of its `drops` whose needs the contestant meets, so every sponsor has one with none.
- `showCommands.js` has `pickPerk` at a cot, and `openParcel`, `signSponsor` and `dropSponsor` at a mail slot. `showLines.js` has Clause's line for each event, `liveDropView.js` draws the crate, and `audio/crowd.js` says how loud the crowd is and what it cheers.

## Sound and music

All of it is made in code. `src/audio` listens to events, reads state, and has its own noise: it never touches a seeded generator.

- **`audio.js`** plays sounds. `sounds.js` has them as data, a list of layers for each event, and `skillSounds.js` has the skills'. To give an event a sound, add it to `SOUNDS` and to a `#hear` list. A sound is throttled and counted once, however many layers it has. No sound starts with 18 voices going, and none of the `SMALL` ones with 9.
- **`songs.js`** has the music as notes. Each floor has two pieces of two layers: `calm` and `live`, `boss` and `last`. The second of each is laid over the first: `live` while a room is live, `last` once a boss is at half Health. `scene.js` reads which is wanted off the state, once a frame.
- **`synth.js`** draws a layer into an array with no Web Audio, so `music.test.mjs` hears what a player does. What rings past the end is added to the beginning, which is why a loop has no seam. `music.js` draws a few notes between frames and plays the result.
- **How loud** is in `settings.js`, kept in `localStorage` as `fine-print-live.sound`. N mutes, and the pause card has two sliders.

`tests/e2e/sound.spec.js` plays the real audio into a buffer in the browser and measures it. Nothing there says whether it is any good: somebody has to listen.

## Perks that act at a moment

`src/game/perkRules.js` has the perks that do something at a room going live, a hit, a kill or a last breath: `startGauge`, `pickpocket`, `killCooldown`, `killHeal` and `standUp`. `steady` and `rollMult` are read by the contestant's body, and `previewRooms` by `screening.js`. None asks what race or class anyone is. A kill or a first hit on an unpaid monster, one sent in or split off, earns nothing.

- **A rush** (`body.rush`, seconds) makes a contestant walk faster and its cooldowns run faster. `pace.js` has both numbers and counts it down.
- **`combat.lastStands`** is what may keep a contestant up. When a hit would down one, `hurt` asks each `(contestant, { dot })` in order for the share of Health to stand up at. The first to answer above 0 is used, and `stoodUp` is sent. Nothing past it is asked, so nothing else is spent.

`src/render/audienceHud.js` reads it. The two counts are in the HUD's band; the highlights, the vote and the dare are drawn top right, and that corner is empty while there are none. The practice room has no rooms, so nobody watches there and nothing is drawn. `hud.test.mjs` checks that it meets nothing else the HUD draws at 1280 x 720, 640 x 360 and 375 x 812. Text over combatants and doors can still pass under it.

## The HUD's band

Everything a contestant always has in view is in one band along the bottom, and the top of the screen is for what passes: a boss, a notice, the crowd. From left to right: what waits to be spent or opened over the level and the bars, the five stats, the face, the four skills, the Encore and the belt, the counts, and a dial with a lamp for each floor of the show or room of a season. The map stands over the counts.

- **The skills are on the canvas** (`src/render/hud/skillBar.js`) and the rest is HTML: `src/shell/hudBand.js` for what follows from the state, `src/shell/hudStrip.js` for what a sheet has in hand, `src/shell/band.css` for both. The canvas says where the skills are and the rest is placed from that, by `--bar-left`, `--bar-right`, `--slot-foot` and `--over-bar`.
- **`src/render/hud/vitals.js`** says what the bars, the statuses and the purse read. The band draws it and the HUD's telemetry reports it, so the two cannot differ.
- **A picture has no word beside it**, so whatever in the band has a `title` is named under the mouse. The band itself never takes the mouse: a click on it is a click on the floor.
- **In a narrow window** the stats go first (under 1120 pixels), then the face (under 820), and the counts go up a step. `overlap.spec.js` checks that nothing in the band meets anything else, or leaves the screen, at nine sizes from 800 x 450 to 2560 x 1440. A phone held upright has its own layout, which no test checks.

## The sheet, stats and bars

A contestant is its character sheet: `contestant.sheet` is plain data (race, class, level, XP, its own stats, skills and their uses, the loadout, gear), and `sheet.js` has the pure functions that change it. `contestant.derived` is what `derive(sheet)` in `derive.js` makes of it: stats, maximums, perks, multipliers, the attack, the skills known and their levels. No rule reads race, class or gear any other way.

**A sheet changes through `changeSheet` in `contestants.js` alone.** It derives again, hands the result to the body with `body.applyDerived`, and ends a cast whose skill is gone. The body holds the bars and a copy of what derive gave it. A bar moves as far as its maximum does, and a living body keeps 1 Health at least. What a fall cannot take from a bar, below that 1 Health or below 0, is kept in `body.owed` and comes out of the bar's next rise, so taking gear off and putting it back gives nothing. Only a fill clears what is owed, and the dead owe nothing: a bar filled up while the gear is off still pays when it goes back on. `body.refreshBars()` only fills the bars or holds them to their maximums. `body.tuning` is how the body moves, which is not a stat. `stats.js` has the formulas for the maximums and the price of a dodge.

| What changes a sheet | Where | Events |
|---|---|---|
| `setLoadout`, `spendPoints`, `equip` commands | `commands.js`. `setLoadout` and `equip` are refused in a live room, and `spendPoints` needs the cot. In a sandbox `setLoadout` also takes a live skill the sheet does not know, and teaches it | `loadoutChanged`, `skillLearned`, `commandRejected` |
| XP | `awardXp` in `contestants.js`, raised by `xpMult`. A level fills the three bars. A cleared room awards it | `levelUp`, `skillLearned`, `loadoutChanged` |
| A use of a skill | `sim.js`, on `effectsLanded` in a live room. The basic attack's are not counted | `skillLevelUp` |

A command is the Intent's `command`, applied by the casting system before anything else that step. One that is refused changes nothing and emits `commandRejected`. One sent while the contestant is dead, or while a card is up, is dropped without `commandRejected`.

`races.js` is what the screens, the server and the model read of a race, built from the content; only the tones are written there. A combatant is never given a status that is in its `immune` list. `applyStatus` in `statuses.js` refuses it. A dodge's discount is taken off after the price's floor of 4. `derive` also returns `priceMult`, `goldMult`, `itemMult` and `viewsMult`, read by the shop, by gold as it is earned, by items and by the audience. `skillLevels` runs from 1 to 10. Each level past the first adds 5% to a skill's `power` and to how long its statuses and Hastened last, Stunned excepted: that is `derived.mods.potency`. The HUD shows the level from 2 on.

## State and its hash

Each system has a `snapshot()` that returns its state as plain data. `snapshotSim(sim)` in `src/game/stateHash.js` joins them and adds what no system owns: time on the stairs, the cells each chest frees, the colliders and the navigation grid. `hashSim(sim)` reduces that to 8 hex characters.

A contestant's `name`, `look`, `sheet` and `derived` are plain data on its entry in `game.contestants`, so they are in the snapshot and the hash.

A snapshot takes every field of its object except the ones it names, so a new field is included without further work. Two kinds need handling in `snapshot()`: name a reference to another system so it is left out, and turn a Map or Set into an array. `determinism.test.mjs` fails on a function, a Map or a Set, but a stray reference can be copied without a failure.

Left out: `game.lastToast` and `game.audioEnabled`, which the shell writes and no rule reads, and `body.pose` and `body.poseSeq`, which only say how to draw the body.

## Playing for two

Two browsers each run the whole simulation from the same seed and the same two contestants, and send each other only Intents. The Node server passes those on and knows no rules.

- **The way in.** `?play=friend` starts or joins a game, and `?join=CODE` is the link for a friend. `boot.js` imports `net/firstOfAll.js` before anything else: at those two addresses it replaces the parts of `Math` that browsers may round differently (`net/exactMath.js`). The page for one player never does that.
- **The relay.** `server/play.js` takes WebSockets at `/api/play`, on the server's own origin or localhost. `server/rooms.js` holds the games: a code, two seats, the seed and both setups, and the last 30 seconds of Intents, for a page that reconnects. A dropped connection keeps its seat for 20 seconds. Nothing is written to disk, and names are not logged.
- **The clock.** `net/lockstep.js` runs a tick once it has both Intents for it. A page's own Intent is held back by a few ticks, more on a slower connection, and rounded as it is for the wire (`net/wire.js`), so both pages use the same numbers. A page that has no Intent for a tick waits. It never guesses.
- **Coming apart.** Once a second the pages compare a hash of the state (`net/digest.js`). If they differ, the game stops and says so, and the console names the first tick and the part of the state that differs.
- **Leaving.** The relay names the tick at which one who left stands down, and `game.removeContestant` takes them out. The other plays on.
- **The rules.** `game/party.js` has what depends on the count: each contestant after the first adds 60% to a monster's Health. The stairs need every living contestant on them. Nothing pauses: the card on Escape says so, and it and the panels shut when their owner's room is being fought in.
- **Testing it.** `?ai=1` with either address lets a bot play that page's contestant, through its Intent. A test may not change one page alone. `testAtTick` (`shell/duoBot.js`), called on both pages with the same coming tick, makes the same change in both.

A new Intent field must be added to `net/wire.js`. `wire.test.mjs` fails until it is.

## The co-op rules and their tests

The rules are in `CLAUDE.md`. All tests are in `tests/unit`.

| Rule | Guarded by | Not guarded |
|---|---|---|
| 1. Rules and pictures are separate | `purity.test.mjs`: no renderer, browser or outside import, in `races.js`, `looks.js` and `validation.js` as in every rule file. `sim.test.mjs`: a floor runs in Node | That the renderer, HUD and audio never change state. A bare `fetch` or `localStorage` in a rule would pass |
| 2. Contestants are a list | `contestants.test.mjs`: targets, traps, pickups and doors with two contestants | That the camera follows the local id. Casting, fields and statuses with two contestants, except that one who leaves in the middle of them breaks nothing (`party.test.mjs`) |
| 3. All input is an Intent | `core.test.mjs`: its shape. `input.test.mjs`: keys write it. `purity.test.mjs`: no rule reads the browser | Prep and safe-room actions, which are not built. `season.test.mjs` checks a season's rules, not its menus |
| 4. The simulation is deterministic | `determinism.test.mjs`: the same seed and Intents twice give the same hashes, on a generated floor, with a picked contestant of a race, through every skill, with skills against a floor's monsters, a Taunt and a Slow among them, and with an Electrician who spends points and changes gear. `officeDeterminism.test.mjs`: the same of the office, with the bot and with an Electrician. `season.test.mjs`: the same of a season, through its doors, and `seasonFile.test.mjs` with a file. `purity.test.mjs`: no clock, timer, `Math.random` or `randomSeed()` | That two JavaScript engines agree |
| 5. State is plain data | `determinism.test.mjs`: snapshots are plain data through a minute of play and through every skill, and the hash notices a change in each system | The live objects, which still hold a few hooks and references that snapshots drop |

The page and the server agree on what a contestant may be only because both call the checks in `validation.js`. No test compares the two.
