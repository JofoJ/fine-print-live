# Architecture

The rules run without a browser; the browser draws what they hold. `docs/upstream/` describes the original game, not this one.

## Where things live

| Folder | What it holds |
|---|---|
| `src/core` | The Intent, the seeded generator, the event bus, the 60 Hz accumulator |
| `src/world` | Floor generation, room layout, collision, the navigation grid |
| `src/game` | The rules. `sim.js` assembles them, `game.js` holds the clock and run state, and each system has its own file |
| `src/input` | Keyboard, pointer and gamepad, written to the local contestant's Intent. `keys.js` has which key does what, which the player may change, and is what anything that shows a key asks for its name; `pad.js` has the buttons of a gamepad. What a pad does in the menus is `src/shell/padMenu.js`. While a lob is aimed the controls go to `src/shell/lobAim.js` instead of the Intent (`aimWith`), and only the lob it ends in is a command |
| `src/render`, `src/audio` | Drawing, HUD and sound. `contestantRig.js` is the contestant's model and its poses; `contestantParts.js` has the pieces it is built from, out of a look and a race. `comfort.js` is how much shake and flash the player's settings leave, and whether the text is large: a new flash is multiplied by `comfort.flash` |
| `src/boot.js` | The page's entry. It runs the screens, then loads `main.js`, with a line of words (`floorNote.js`) over the floor until that can be drawn without a stop. With `?guest=1` or `?fixture=test-room` it skips the screens |
| `src/shell` | The screens before the floor (Sign in, Worlds Under Contract, Contestants on File, New Contestant, and File Unavailable for when a list cannot be loaded). `screens.js` makes every change of screen; `accountFile.js` keeps the list of contestants; `historyStep.js` ties New Contestant to the browser's Back; `api.js` is the client for `/api`; `modelPreview.js` draws the same model with a small renderer of its own |
| `server` | A Node program: accounts, sign-ins, contestants and saved worlds at `/api`, kept in one SQLite file, and the built page at `/`. The page is read once for everybody and goes out with `no-cache` and a tag: a browser asks each time, and is sent the page only if it has another one |
| `src/test` | `window.__game`, the handle the browser tests use |
| `src/main.js` | The floor's shell: creates a sim, feeds it input, draws it, and registers the test actions. It makes the floor as it loads, so nothing loads it before a contestant is picked. `opened` is kept once the floor's shaders are built, or after 5 s (`pipeline.prepare()`): the clock and the first frame wait for it |

The first three are the rules, the content included, which is in `src/game/content`. They import only each other and run in Node. `createSim({ save, seed, floor, map, fixture, ai, sandbox, contestant, monsters, foes, kit, startAt, contestants, local })` returns a whole game with its floor loaded; `game.step()` advances it one tick. `floor` is the number of one of the show's drawn floors, 1 to 3. `map` is `'office'`, which means the same with Floor 1 unless told, or `'generated'`, a floor made from the seed with nothing below it, which is the default when neither is given. The page asks for Floor 1 unless the address has `?floor=2` or `?floor=generated`, and most browser tests ask for the generated one. `fixture` is the practice room in place of either, and `monsters` is how many skeletons, up to four, stand in it; that does nothing on a floor. `sandbox` follows `fixture` unless given; in a sandbox MP refills by itself and five dummies stand about, each back 3 s after it dies. `contestant` is `{ name, race, look, cls, level, gear }`, checked before use; the last three may be left out, a null race is a guest's, and with no contestant at all nothing changes. A sandbox given no race, class, level or gear knows every live skill; any other contestant knows what it has earned. `foes` are kinds of live monster to stand in the practice room with no dummies, `kit: 'all'` (a sandbox's own default) gives three of each item used in a fight, and `startAt` is `'entrance'`, `'keeper'` or `'boss'`. More than one contestant goes in `contestants`, and `local` is the place in it of the one this screen plays. `save` is a saved world (below): the seed and floor are its own unless given, and each contestant is a member, `{ number, name, race, look, sheet }`.

`src/game/races.js`, `looks.js` and `validation.js` are used by the screens and the server as well as by the rules, so all of them refuse the same names, races and looks in the same words. The server imports them from `src/game`. The two are deployed separately, so an account can hold a contestant whose race or look this page does not know: Contestants on File lists it with the reason, and it cannot be picked.

A saved look is a set of places in the lists in `looks.js`. Add a choice at the end of its list and never move or remove one: `looks.test.mjs` pins the order.

What belongs to one floor (navigation grid, monsters, traps, doors, chests, stations, time on the stairs) is on `sim.floor`, which is replaced on a restart. Always read it from there; never keep a reference to an old floor. `sim.rooms` is the one exception: it lives as long as the sim, and `load` starts it on each new floor.

The shell hears about changes through `game.events`. It redraws the floor on `floorChanged`, and after each `tick` moves the model if `body.poseSeq` has changed.

A paused solo game, and any floor behind the results card, is drawn for a second after any press or movement of the mouse, and then once a second (`shell/pauseRest.js`). The page beside the picture, `syncPage()` in `main.js`, is kept in step at every refresh. What a view must do at each refresh of a pause belongs there.

## Content

The races, skills, gear and the rest are the main game's records, joined to what Live needs to run them. All of it is in `src/game/content`.

| Layer | What it is | Who writes it |
|---|---|---|
| `copied/` | The main game's records as plain data: races, classes, departments, perks, knacks, skills, items, gear, monsters, Floor 1's encounters, Parcels, achievements, shops, Gary and the Views numbers. `source.js` has the commit they were read at | `scripts/copy-content.mjs`. Never edited by hand |
| `live/` | What is Live's own. `skills.js`: each live skill's cost, cooldown, times, shape and corrections. `gear.js`: Live's own gear, and how every weapon swings. `floorGear.js`: what gear Floor 1 gives and sells. `earlyArms.js`: thirteen weapons for Floors 1 and 2, and which of them a run can be dealt where. `buildGear.js`: gear for Floors 2 and 3 that changes how its wearer plays, and what each class plays for. `lateGear.js`: gear for Floors 4 to 6. `monsters.js`, `shipMonsters.js`, `fairMonsters.js`, `archiveMonsters.js`, `departuresMonsters.js`, `estateMonsters.js`: the monsters of Floors 1 to 6, and `monsterTuning.js` how much Health and damage each floor's have. `monsters.js`: the office's fourteen, which it joins to their copied records itself. `text.js`: names and texts shown in place of copied ones, for a name too long for Live's screens or a text about turns | By hand |
| `index.js` | Joins the two, freezes the result and marks each record `live`. Live's words go over the copied ones, and `convert.js` turns a skill's turn-based effects into seconds | By hand |

The rest of the game reads the joined tables through `index.js` (`convert.js` also lends its constants). No id is ever shown to a player.

**To run the copy**, `npm run copy-content -- <main game checkout>`. It only reads the checkout, refuses one with changes under `packages/shared/src`, and records the commit it read. Commit what it writes. With `FINE_PRINT_CHECKOUT` set to a checkout at that commit, `contentCopy.test.mjs` also compares the two.

**What makes a record live**, that is, Live can run everything it does:

| Record | Live when |
|---|---|
| Skill | It has an entry in `live/skills.js`, or for a class in `live/classSkills.js`. 219 skills are live, not counting the basic attack, which is `swings.js`'s |
| Perk | Every field it has besides `id`, `name` and `text` is a kind in `LIVE_PERK_KINDS` |
| Race | Its perk is live. That is not the same as playable: a contestant's race is one of the twelve starters (`raceById` in `races.js`), which `live/races.js` names in the order the screen has them |
| Class | Its perk, its promotion and all eight of its skills are live |
| Gear | Its perk and its skill, if it has them, are live, and it does nothing for Wayfinding, the main game's maps, which Live has no rules for. A weapon also needs an entry in `WEAPON_ATTACKS` |
| Monster | It is in `live/monsters.js`, with the office's or with those of another floor. Floors 4 to 6 have monsters the main game does not: `monsterRecords.js` gives those a record of the same shape. `LIVE_MONSTERS` there is the table to ask, not `liveRecord` |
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
6. Fields: zones, waves, then projectiles. Then what has been lobbed into a live room, the revolves, and the tide: its clock, whoever a causeway carries, and whoever a pool Soaks. Last the gravity switches, and whoever is adrift in a light room.
7. Combat: knockback, stagger and death timers. In a sandbox, dead dummies stand up again.
8. Monsters.
9. Statuses, Slows and timed heals: each counts down, and status damage that falls due is dealt.
10. Bookkeeping: monsters alive, current room.
11. Traps.
12. Room clears: a live room whose last monster died this step is cleared and pays, and every living contestant gets MP. Then the ways back that this opens.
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
| `safe` | Open to Interact; a street has none | None | Never changes |
| `unseen` | Shut | Held | A door of it opens: `hold` |
| `hold` | Those opened have a Curtain in them | Held | A living contestant's centre is inside: `live` |
| `live` | Shut and barred, once everyone living is in | Awake, all of them | None living and none about to appear: `cleared` |
| `cleared` | Open for good | None | Never changes, except where a raid disputes a block: `hold` |

- **A door opens only to Interact**, and a press does one thing: the nearest shut door, unopened chest or station in reach. A shut door in reach wins over a station, and a station must be in the contestant's own room. `doorInReach(body)` makes the same choice for the hint on screen. The start room's doors are open from the start.
- **The Curtain** is a collider that fills the doorway and stops effects and monsters. The box is the shut door's own, so the one takes over from the other with no gap. A contestant walks or rolls through it. What a skill moves goes no further than the skill does (`CARRIED` in `shapes.js`): a dash, a leap or a blink stops at a Curtain, and only leaves one it starts in. A push meets it as it meets a wall, and slides along it: a contestant flinching from a hit is `CARRIED` as well (`also` in `resolveCircle`). One who already stands in a Curtain is held to that depth, not thrown out, and a push away from the room gets them out.
- **A held monster** does nothing and nothing is done to it: `enemies.update` skips it, `foesOf` leaves it out, and `applyEffects`, `combat.hurt` and `combat.applyStatus` refuse it, so that a skill never counts it as struck.
- **A room is cleared after everything in the step that can kill**, traps included, and only while a contestant lives. Trading last blows clears nothing.
- The stairs work once their room is cleared and no living contestant is on them, so the last kill never ends the floor under anyone's feet.
- **What is drawn follows `seen` alone**, read every frame. Each room's own floor, walls and props are one group, shown or hidden whole. Anything that moves is asked for by where it is: `rooms.inUnseenRoom(point)`, handed to every view as `isHidden`. A new view must ask it too. Corridors, the walls beside them and all doors are always drawn. A wall between two rooms shows once either is seen.
- **Glass is the one exception.** A room behind a pane is drawn, dim, to whoever stands in the hall within 9 m of it, with the monsters that wait in it: `render/glimpse.js`. It stays drawn from then on. It is the drawing's alone: `seen` does not change, so the map, the objective, the card at the door and every rule still know nothing of the room. `main.js` hands `isOutOfSight` to the views of what stands in a room, and `isHidden` to the rest.
- A floor with no dungeon, the practice room, has no rooms. `rooms.countsAsLive(body)` is true there and `rooms.isLive(body)` is not. `inLiveRoom` in `casting.js` asks the first, and is always true in a sandbox: it decides whether a skill's use is counted and whether Second Wind can be cast.

**Two contestants.** The first in sets a room off. While another living one is outside, its doors stay as they are, Curtain and all, for up to `gathering` seconds (5). Then those outside are brought in just inside the door (`broughtIn`) and the room is barred (`roomBarred`). `room.barred` says which it is. A monster picks its target only from those in its own live room, and waits if there is nobody. If those inside go down before the others are in, the others are still brought in. It is never barred with a living contestant outside, and if nobody living can be got into it, it is reset, so no room stays live with nobody in it. One who is down gets up beside a standing partner, with 30% of their Health, 1.5 s after no room is live (`downed.js`).

**Segments** (`segments.js`, words and numbers in `content/live/segments.js`) are what the show puts on in a room that was just cleared: `segmentsOf(runSeed)` draws one for each floor that `SEGMENT_TUNING.after` names, all different until all have been on, at most one of them a `deal` that is only signed while there is another left. Floors 1 to 6 are one draw, `SEGMENT_TUNING.first` and `deals`, which never grow; each later floor draws from a seed of its own, out of what the ones before it left, and once they have left none, out of those played that were last on `SEGMENT_TUNING.rerun` floors before it or more. So a floor that is added changes none before it, and `draws.test.mjs` holds that, and every other draw from a list that grows with the show, to a table from when there were six. Every other table by floor is read with `byFloor`, where a floor that is missing is as the one before it, and `castOf` leaves out monsters that do not exist and falls back to the floor's own smallest. After the second or third ordinary room cleared the sign goes up (`interactables.sign`), and Interact at it starts it; walking on costs nothing. With company, Interact is a yes: `sign.agreed` lists by id, in the order of the contestants, who has said it, and it starts, and takes its stakes, once everybody in the game has. A second press takes a yes back, and so do walking off (`near`) and going down. Mutual Liability is signed by `each` alone. One that is played makes its room live again (`rooms.encore`): it is barred like any fight, but its last monster does not clear it. The segment does, through `rooms.endEncore`, when it is won or its clock is out, and a death or a way out ends it unpaid, so no room can stay shut. One that is played fills everybody's Health as it starts and as it ends. `game.segment` is the one being played, for the bot, the HUD and the hash. What walks in (`enemies.walkIn`) is worth nothing; the segment pays, and `roomCleared` is not sent again. `render/segmentView.js` draws the sign, marks and light, `shell/segmentCard.js` the two cards. A segment that is neither a fight nor marks nor a light is a play of its own in `game/plays` (`delivery`, `rows`, `runner`, `recital`): `setUp` gives what it keeps in `game.segment`, `step` says true, false or null for won, lost or still on, `gold` what it pays, `aim` where a bot goes and `struck` what a hit or a skill does to it. A new one needs that file, a record, its numbers, a crest in `segmentView.js`, a drawing in `render/playView.js` and a line in `PLAY_LINES` of `shell/segmentCard.js`. `combat.terms` are functions that every hit but a status's is multiplied by: Mutual Liability is one.

**The rack** (`arms.js`, `gearDrops.js`). `armsOf(runSeed, floor)` deals a run its early weapons: three for the rack, three for the choice after the first room, two for the shop's stall and two for the rooms. No kind of swing is in both of the first two, and each of those has one quick, one strong and one clever weapon. The rack stands in the starting room, in a row toward its nearest door, by rule and not by a mark on the map. `sheet.racked` says that a contestant has taken theirs, so the rack, which is laid again from the seed on `floorChanged`, never comes back for them; one who takes nothing starts with Fisticuffs, as before. `thirdOfAKind(gear, gearId)` keeps a room, a crate and a Parcel from giving the same kind of weapon three times in a row.

**Gear** (`gearDrops.js`). On a floor in `FLOOR_GEAR`, which is Floor 1, the first ordinary room cleared offers three weapons: `interactables.offers`, each `{ id, gearId, roomId, x, z, forIds, takenBy }`. A press takes one, each contestant takes one, and what is left goes when everyone it is for has (`forIds`). In a saved world that includes one who has left, who finds it waiting. Every second ordinary room after it, the mini-boss's and the boss's give each contestant a piece it does not own, from the run seed: first one for an empty slot (`freshPiece`), and one time in five a weapon on top of it (`weaponBesides`), so that no weapon to choose from costs anybody a piece they would wear. Every new piece, from a crate, the shop, a room or the choice, comes through `gainGear`: it goes on by itself where nothing is worn, a chosen weapon goes on in any case, and `gearGained { id, gearId, worn, slot, from, over }` tells it. A Parcel's goes on by the same rule, and `parcelOpened` tells it.

From Floor 2 on, gear leans toward the class (`gearFit.js`). A piece suits a class if it pays a way the class plays (`CLASS_WAYS`), deals a damage type its skills deal, or raises the stat they use. With two classes it is enough to suit either, and `worthOf` counts the stats of both. The first crate opened or room cleared after signing gives a build piece that suits it, and that one goes on whatever is worn. After it, crates give a piece of the listed one's rarity, at least uncommon, and the mini-boss's and boss's rooms one each of the rarity in `BOSS_GEAR`. Two in three suit the class, and none is owned already. `betterThanWorn` weighs a piece in the pack against what is worn: `over` in `gearGained` is the worn piece it beats, and signing or opening a Parcel tells the rest once each, as `gearAdvice { id, gearId, slot, over }`.

**Gear that goes off** (`gearPowers.js`). A perk's `triggers` set off a burst or bolts on a dodge, a kill, a cast or a heal. They deal damage as a `spread` hit marked `proc`: no combo, no crit, and no heal for whoever dealt it. One kill leads to five bursts at most. `gearWentOff` tells the renderer. A perk's `leaves` are statuses added to the third swing's own effects.

**Perks that change the pattern of a fight** (`oddPerks.js`). Eleven pieces of gear (`understudy`, `dragBack`, `orbit`, `carry`, `joined`, in `live/buildGear.js`; `stance`, `rain`, `limelight`, `cover`, `alternate`, `claim`, in `live/holdingGear.js`) and the five Format Changes (`rollHit`, `swingHaste`, `solo`, `planted`, `paid`, in `live/formats.js`) are each one key of `ODD_KEYS`; `derive` gathers them in `odd`, and `oddPerks.js` acts on a dodge, a kill, a hit, a cast, or as time passes. What they send out are records of `live/oddRecords.js` run by the decoys, zones and projectiles there are already, so those are drawn as they are; `render/oddPerkView.js` draws the rest. What joined foes share is a `proc`. A new one needs a record, its key, and a rule.

**Pay** (`roomPay.js`, `loot.js`). A kill in a live room adds its worth to `room.pay`. The clear pays it: the XP to every contestant, gold, items and the key onto the floor where they were earned. A death loses it. Crates of sealed rooms are sealed until the clear. A crate's gold and items fall on the floor, for whoever picks them up; its gear goes to every contestant. The audience is built before `LootSystem` so that it judges a clear by the Health of the fight, before a level can fill the bars.

**Death** is `wake()` in `sim.js`, once the card has run and everyone is down. Live rooms are as if never opened (`rooms.reset`), cleared ones stay cleared, and one that was opened but not entered stays open. Each contestant stands up by the last cot they used on this floor (`contestant.cotRoomId`, set in `useStation`, null again on every floor load), or by the starting safe room's if they have used none, without the gold they carried and without unopened Parcels. All else on the sheet stays. A test that wants a new floor calls `sim.restartFloor()`, or `testRestartFloor` in the browser: dying no longer gives one.

`containment.test.mjs` plays live rooms at random and checks that no monster or contestant leaves one. A monster crosses nothing solid when it appears beside another (`#spotBeside`) or is pushed out of a body (`#push`); a new way to place or push one must do the same. It plays the generated floors; `strays.test.mjs` does the like on every floor there is, open ground included.

**A monster off its own ground for 3 seconds of a live room is put back** (`strays.js`) where it last stood on it, or at a post of its room if it never did, with the event `slipped`. Its own ground is where there is floor and `roomAt` says its room, which `isItsGround` answers for whatever chooses a place for a monster. Nothing leaves its room on purpose, so this is a net for faults and no rule to build on: `strays.test.mjs` fails if ordinary play ever puts a monster off its ground for a tick. It does not see one that is on its own ground and closed in by furniture.

## The floors

`FLOORS` in `src/world/floors/index.js` has each floor's number, name, `build({ seed })`, theme, shop and gear floor. `drawnFloor.js` turns a drawing into the same kind of dungeon the generator makes, so nothing after it knows the difference. A floor is drawn as one map, like the office, or as pieces: each room has `rows` of its own and a place, and `halls` join them.

`sim.goToFloor(n)` takes everyone to the entrance of a floor with the sheet, gold, items and audience they have, their bars full and no status or cooldown left. It emits `floorChanged { floor, floorSeed, theme }`, as every new floor does. A floor's seed comes from the run's seed and the floor's number, so it is the same floor however it is reached.

A piece of furniture gives its own size as `solid`. One that is also `low`, a pool or a row of seats, stops whoever walks and nothing that flies; `buildNavGrid` in `sim.js` blocks its cells, which it does for no other collider with `stops`. One with a `light` is a lamp: `lamps.js` keeps six real lights for a floor and lends them to the lamps nearest the camera's focus, so the count of lights, and with it the shaders, never changes. One with a `halo` has only painted light, a pool on the floor and a glow in the air: that costs next to nothing, where six real lights double the time a frame takes when it is drawn in software, as the browser tests draw it. What the ship's rooms stand on, one lower deck and the sea, is `shipOutside.js`. How a floor looks is in `src/render/floorLooks.js`, by the theme's `look` and each room's `style`; furniture is in a file for each floor beside `furniture.js`, the rail and the fence in `openEdges.js`, and doors, crates and stairs in `fixtures.js`.

The first monster listed in the room with the role `key` has the key to the room with the role `exit`. A room names its monsters by the main game's ids; `src/game/standIns.js` says which office monster plays one that Live has no record for yet.

Each floor from 4 on has one rule of its own. The Archive's is ink: a puddle that Slows and does not soak. Departures' is the walkway: furniture that `carries`, which `walkways.js` moves every body along at the end of each step and `walkwayView.js` draws. The Gated Community's is that some monsters get up again (`rises`, below). The Blocks' is the turf war, Backstage's the revolve, Undertow's the tide and Low Orbit's the gravity switch, all four below. What a monster takes in gold is on it as `taken`, and `loot.js` pays it back when it is beaten.

### The revolve

A floor whose drawing gives `revolves` has rounds of floor that go round a quarter at a time and change which way is open. `src/game/revolve.js` has the rule, `game.revolves` the state, and `render/revolveView.js` draws them from that alone.

- **A turn** is warned of for 2.4 s and takes 3.6 s. One in a room goes round only while the room is fought in, and one in a passage always does. A monster's move with `cues` starts the one in its room.
- **Nobody is trapped, crushed or parted.** All that stands on one, whoever and whatever it is, goes round with it at the pace of its scenery, so nothing on it comes nearer to anybody. Scenery keeps `EDGE` inside the rim and all else keeps `EDGE` outside, which is more than anybody's radius, so there is always a way right round it. The grid that monsters walk by is the finished turn's from the moment a turn starts. Nothing can be lobbed onto one.
- **Saving it.** `sim.revolves.record()` gives each one's quarter, phase and clock, and `restore(records)` puts them back with no event, once the floor's rooms are open again and before anything is laid out in them. A saved world has them as `revolves`; one from before there were any reads as `[]`. One that goes round in a passage is no reason to save by itself, nor is what lies on it: the checkpoint's hash has that where it would be at the first quarter (`unturned`), and the save where it is. They are in the state's hash. A room that nobody has cleared has its revolve back at the first quarter.

`revolve.test.mjs` looks at every degree of a whole round of each, and at whoever stands anywhere on or by one through every turn. `revolveFloor.test.mjs` looks at the whole floor in all 64 positions of its three: that the key, the exit, the start of a ready-made run and every spot where loot can land can be walked to. Neither checks how a turn feels to be on.

**The way round.** The key is at the end of the ring's long side, past the Prop Store, the Fly Tower and the Works. The short side has a gate, the Pass Door, which opens once the key's keeper is dead. The Scene Dock, the Wardrobe and the Trap Room can be left out, and somebody asks a favour in each.

**The Prop Master** fights with props of the bosses that the run has beaten (`src/game/propKit.js`). `kitFrom(record, seed)` reads entries like `f3:beat:ringmaster` in `game.record` and gives up to five, one a floor, filled up to three from `STOCK`. A move with `prop` is only used while its boss is in `enemy.kit`. The kit follows from the record and the run's seed, so it is not saved. A new boss needs a line in `PROPS` and a move with that `prop`, which `propKit.test.mjs` asks for.

To add a floor, give it: a drawing in `src/world/floors` and an entry in `FLOORS`; a theme; a look in `floorLooks.js` with its surfaces in `lateTextures.js` and `materials.js`; furniture, figures, people, and doors and stairs; monsters, with a row in `monsterTuning.js`; a shop; songs; and a line in `floorTitle.js`. Then `npm run floor-names` writes its rooms down in `outlines.js`, as it must again whenever a room's name, role or monsters change: the mark of a version and the Highlight Reel read them there and build no floor. A test says so when it is out of date. The tests that hold for every floor go by `FLOORS`. `everyFloor.test.mjs` asks every table that goes by a floor's number or look, and names each that has nothing for the new one.

### A floor that is a visit to a world

Floor 3 is the first visit to Lesser Haven on the Demised Premises, Floor 6 is the second, Floor 9 is the third, and Floor 12 is the fourth. Three things make one:

| What | Where |
|---|---|
| The engine | `worldFloor({ world, visit, record, seed })` in `src/world/worldFloor.js`. Pure, and it gives the dungeon a drawn floor gives, with the country beside it in `dungeon.world` and the furniture between rooms in `dungeon.props` |
| The world | `PREMISES` in `src/world/floors/demisedPremises.js`: rivers, roads, bridges, woods, the towns, the `spots` where residents stand, and `leases`, a chart with the floor each plot opens on (or a letter of `LAPSING`, for one that opens and is given up again). Everything is in tiles of the whole world and nothing in it ever moves |
| The visit | `src/world/floors/fairgrounds.js`, `lesserHavenAgain.js`, `theEviction.js` and `holdingOver.js`: who is there this time. Rooms, their monsters and crates, what is set out in the country, and `residents`, each with the spot they stand at |

- **A piece of the world changes by `variants`**, each `from` a floor on, or `when` the record has an entry, or both. A piece that is new on a later floor is `gone` until then, so that adding it changes nothing on the floors before it.
- **What is not leased is solid.** A road that leads there ends in tape and a sign. Tape and water stop whoever walks and nothing that flies.
- **Open ground is a room with an `edge` for each straight run of its outside**: a door that is always open, never offered to Interact, and as wide as the run. The room starts on `hold` with a Curtain along every edge, goes live on the first step over one, is barred all round once everyone is in, and lets go when it is cleared. `entryAlong` is how far along the edge the first came in, for whoever is brought in after. Furniture stands at some corners, so where somebody is set down by an edge is looked for: the nearest free spot that is in the room, or for a way out in none. Everything else in Rooms, above, holds as it is written. A room marked `indoors` has walls and doors, as anywhere.
- **Open ground is `seen` from the start and known only from near.** `isKnown(room)` is false until a living contestant has been within 9 m of an edge (`sighted`), and the objective and the map name nothing in a room that is not known.
- **Ground may be shut until others are won.** A room of the visit with a `permit`, `{ id, says, needs }`, has a barrier all along its edges until so many of the other rooms are cleared, whichever they are, the boss's not counted. It is a shortcut with a `roomId` (see "Halls, glass and ways back"), so it is solid, blocks the grid, and opens and is saved as a gate does; `room.shut` says so to the objective, the map, the bot, and whoever would read the room's card or lob into it. A sign with `gate` and `{count}` in its lines says how many are cleared, and its `openLines` once it is open. A run that begins at the keeper or the boss has it open. On Floor 3 it is Ride Operations, after two: the land is open, so without it the shortest way to the stairs leaves out most of the fair.
- **Nothing of it needs saving but which rooms are cleared.** The world comes from the seed, the floor and the record; the Curtains of a cleared region come down on the first step, with no event.

It is drawn by `render/countryside.js`, with the ground in `land.js`, the sky in `backdrop.js` and the houses, tents and bridge in `countryBuildings.js`. The ground is one sheet with a painted picture of what each tile is, and trees, rocks, grass and flowers are instanced. A house or tent that is in front of the local contestant is drawn thin, and trees are kept lower than what they could hide. Out of doors the camera shows 12.8 m and not 11.2. The map (M) is painted once by `render/hud/worldMap.js`, and `floorMap.js` lays the rooms on it.

**Floor 6** is Lesser Haven three years on (Wren is fifteen, and then eighteen), booked as the Gated Community (`FLOORS[6].place` is over `name` on the title card). The Gated Community's ten rooms are still `gatedCommunity.js`'s: `hillEstate.js` builds that floor, reads its rooms, furniture, people and signs back off it, and says only where each stands on the hill. So a change to its monsters, loot or lines is made in `gatedCommunity.js`, as before. The Drawbridge is not on the hill but at the far end of the North Bridge. As that is a long way from the hill's cots, the Toll House, a safe room, is at this end of it. What the record says of Floor 3 is read in `secondVisit(record)`, but for the crossing by the stones, which is a `variant`; none of it changes which rooms there are, since saves go by their names. An empty record has a form of its own for each.

**Floor 9** is the Eviction, three years later again (`theEviction.js`), and has a shape that the other two have not: a braid. Three ways go from Lesser Haven to Keepside, the town under the keep, and `theEviction.test.mjs` shuts them two at a time to show that each is a way by itself. The Keep Road is the permit, after any five of the nine households. The south of the hill is out of the lease again, which leaves room for the land north of the river. What the record says is read in `thirdVisit(record)`: the hedge, the horses, who holds the bridge (and so how many bailiffs got over it), and what the signs have to say.

**The last fight goes by the record as well.** `neighbours.js` looks up `HAVEN_STANDS` as the Deed Hall goes live, and each of six people who was done a favour does one thing there: takes up the first to go down, mends at each quarter of the boss's Health, stops the boss with a bell, holds whoever it sends for, lets fewer of them come, or reads the lease from half Health on. `neighbourCame` tells of each, and Clause says it. The fight is the same one with none of them. It begins again with nothing used up, so nothing of it is saved.

**The coach** (`game/coach.js`) is a station in each of two towns. A press at one puts that contestant down at the next, once the key's room is cleared; it asks the room each time and keeps nothing. It emits `coachRode`, or `coachRefused`.

`world.mood` is the hour, and picks the sky, the mist and whether there are lights on wires, from `SKIES` in `backdrop.js`.

To add the next visit, write a file like `fairgrounds.js` that calls `worldFloor({ world: PREMISES, visit })` with the new floor's number, and list it in `floors/index.js`. The plots marked with that floor open by themselves. New ground needs roads and woods in `demisedPremises.js`, and a new kind of house a style in `countryBuildings.js`.

### The turf war

Floor 7 has no key. Three gangs hold two blocks each, along a room of the kind `street`, which has no doors, is seen from the start and is always safe. A room's `gang` makes it a block, and its role `home` a leader's. `src/game/turf.js` has the rule and `content/live/gangs.js` the numbers; the war is `game.turf`, which is null on every other floor.

- **Taking one.** Clearing a block takes it: its stall opens, at a fifth off, and so does its back alley to the block next door. A gang whose leader is beaten is broken and never raids. Four blocks held at once unseal the tower, and it stays so whatever is lost after.
- **Raids.** A gang that is not broken raids twice and no more, on a block that is held and that nobody is in. `rooms.dispute` puts the room on hold with the raiders in it. They wait 75 s, and no time passes for them, or for the next raid, while anybody is in a fight. Beating them keeps the block. A death to them, or the end of the time, loses it to a crew of `holdouts`; the leader or lieutenant who was beaten there stays beaten. Until it is lost, a disputed block counts as held. Breaking the gang that is raiding calls its raid off, and so does beating the Kingpin. `room.clears` counts how often a room was cleared, and gear, Parcels and crates are given the first time only.
- **Guards.** A leader has one guard fewer for each block held that is his gang's or that an alley joins to his, down to nobody but himself, and has them back if the block is lost. The page hears of it as `guardLeft`. After two falls to one leader, counted by the Hardship Clause, `adviceOn` has the objective name such a block, and the bot goes there; after two to the Kingpin, the block of a leader whose gang still guards him. A raid that nobody came to is no fall.
- **The boss.** `crewOf` says who is in a room. Each gang that is not broken has a bodyguard with the Kingpin.
- **What is drawn follows `game.turf` alone**, read every frame: the light round a block, the sign over its doors and the shutter on its stall (`render/turfView.js`), its colour on the map, and the four lamps over the tower's door.
- **Saving it.** `sim.turf.record()` gives who holds each block, by the room's name, which gangs are broken, how many raids are left to them and were called, and whether the tower is unsealed. `sim.turf.restore(record)` puts that back with no event, once the rooms have been. They are the field `turf` of a saved world, null on a floor with no war and in a world from before there was one, which opens as a war not begun. The war opens the blocks that are held, so one that a save calls cleared with no word of a war is still the gang's. All else follows from those: stalls, doors, who is in each room, the guards and whether the war is over. Let go are the raid clock and a raid that is on: its block is saved as held, and that raid as spent.
- **The bot** takes the nearest block, or those of `ai.blockOrder` in that order, answers every raid, and goes up once the tower is unsealed.

The rain is one set of lines moved by the graphics card (`render/weatherView.js`), and does not fall on a room that has a roof. `turf.test.mjs` checks the rule, the guards and two orders of blocks; `turfSave.test.mjs` a world saved in the middle of it. It does not check that a raid is worth answering, nor how a gang fares against a real player.

### The tide

A floor whose drawing gives `tidal` has low ground that the sea comes into. `src/game/tide.js` has the rule and its numbers, and `game.tide` the state, `{ phase, clock }` with the clock in seconds left; it is null on every other floor. There is one water for the whole floor: 24 s low, 4 rising, 18 high, 2 falling. It runs whenever the floor is played, in a fight or out of one.

- **A causeway** is a stretch of a hall with a `flow`. At high water it is a current, faster than anybody rolls, that takes every contestant in it to its south end, the one by the entrance. No collider moves, so it can shut nobody in: they are carried by `carry`, which stops at what is solid, and are put down on dry floor short of any door. Every causeway has a dry way round. The bot's grid has one shut from the moment the water rises, and a bot that is caught in one lets it carry it out.
- **A pool** is a stretch of a room. At high water whoever is in it is Soaked, on either side, and again each second.
- **What it tells.** `tideTurning { to, seconds }` as the water starts to rise or fall, `tideTurned { to }` as it gets there, and `causewayRidden { id, causewayId }` once for each ride. `waterOf(tide)` is how high it is, from 0 to 1, for pictures alone, and `lowGroundOf(area, monsters)` what a stretch covers now.
- **A boss that `ebbs`**, `{ low, high, most, share, leaves }`, comes and goes with it. While her room is live the tide keeps her times. Unless the water is high she is `ebbed`, and `held` as in a room that nobody has opened, so nothing reaches her and she does nothing; `bossEbbed` and `bossReturned` tell of it. She leaves the next of `leaves` behind, and beating them all starts the water rising at once; whoever is still up as she returns goes, and pays nobody. Four rules keep a quick contestant's fight and a slow one's near each other: until she has been in once, low water is over as it starts; `share` of her Health lost in one visit turns the tide early; she goes out `most` times; and after that the water leaves without her (`bossStayed`). So she is out for one low water at the most, and as she is alive all along, her room cannot clear without her. From half Health on the pool of her room covers its `spring`. A room reset by a death makes a new one of her, and the floor has its own times back.
- **Saving it.** `sim.tide.record()` and `restore(record)`, as the field `tide` of a saved world. One from before there was a tide, or with one that cannot be, opens at low water. The clock alone is no reason to save. It is in the state's hash.

`tide.test.mjs` starts somebody on every tile of every causeway, at every phase, doing nothing, walking each way and rolling, and checks at each tick that the current has put them in nothing and in no room. It parts two contestants by each causeway and starts a fight at either end. It goes through the last fight from every phase. `tideSave.test.mjs` has the saves. Neither checks how a current feels to be in, nor whether the last fight is fair.

### The gravity switch

A piece of furniture whose drawing gives `gravity: { light }` is a switch, one to a room at the most, and `light` is how its room is found. `src/game/gravity.js` has the rule and its numbers, and `game.gravity` the state: `switches`, who is `adrift`, and who has been `slammed` a moment ago. On every other floor `switches` is empty and each hook below answers as if there were no such thing; the first ten floors are the same bit for bit.

- **Throwing one** is Interact, within 2 m, in a fight or out of it: `interactables.js` emits `switchUsed`, and `sim.gravity.press` does it. The room changes after 0.5 s and the switch is held for 4 s, whoever threw it. So the last to press decides, and of two on one tick the first in `game.contestants`.
- **A light room has less grip and no more speed.** A push on a monster dies away by 2.8 a second in place of 7 (`carryThrown`, asked by `combat.update`; false with weight, and then the old lines run). A contestant has their flinch as ever, and the rest of the throw as a drift that a dodge ends (`throwOff`, after `takeDamage`). What is `lobbed` or `falls` is warned of half as long again (`hangOf`, in `fields.js`). A dodge goes a quarter further.
- **A pull ends beside whoever pulls.** `effects.js` divides that of a skill by `furtherBy`, and `throwOff` leaves no more drift than there are metres to go. A shove is let go as far as it goes.
- **A slam** is being thrown into something solid: 4% of a monster's Health and a stun, 1% of a boss's, 5% of a contestant's and never the last point. `slamStun` and `slamShare` give a kind its own stun and its own loss.
- **Which way up is the better** is for who is in the room. A kind may be `softer` 'light' or 'heavy': that way up each blow does it 1.4 times as much, or its `softerBy` (`softenedBy`, one of `combat.terms`). It is only so in a room that has a switch, and for blows, not for what ticks. The card at the door says so (`roomCard.js`).
- **Words for monsters.** A move may be only `when: 'light'` or `'heavy'`, may throw the switch as it lands (`throws`, and `needs` if it is for nothing else), and may throw back whoever makes it (`recoils`). A kind may be one that `floats` or that `grips`. One that `counts` has `enemy.count`, and at nothing makes the move for the room as it then is.
- **The bot** goes to a switch if `botSwitch.js` says that the other way up is plainly better against who is left, by the `softer` of their kinds. `ai.switchWay` makes it leave them alone, or keep to one way, for a measure.
- **Saving it.** `sim.gravity.record()` and `restore(record)`, as the field `gravity` of a saved world, a list that older worlds lack. Only a cleared room keeps what it was left at: one that is `unseen` or on hold is as it was drawn. To throw a switch is no reason to save, so it is out of the checkpoint's hash, and it is in the state's.

`gravity.test.mjs` throws everybody at everything, at any speed, and looks for them in walls and out of their room. `gravityRun.test.mjs` has the switch in the sim, the save, the pulls and the bot; `orbitMonsters.test.mjs` each move, both ways up; `orbitRun.test.mjs` the bot through the whole floor, alone and as two pages; `orbitBosses.test.mjs` the two last fights. None of them checks that a light room feels light, or that the better way up is easy to tell.

### Gravity, as it is seen and heard

`gravityView.js` reads `game.gravity` and changes nothing. All the rooms that have a switch are one mesh: the blue line along the foot of the walls and round everything solid, a line for each door that is lit only while it is shut, the dust and the cables. The graphics card moves it, by one number for each room, so a change costs nothing to draw. It has `FLOOR_MARK_ORDER` and writes no depth, so nothing of it is ever in front of a warning. The levers, their lamps and the rings that run out with the lock are a second mesh; the post under each is furniture. `stationState.js` says how light a room is (`lightness`) and what the count is (`countNow`), for the picture and for `scene.js`: the air of a light room is a third higher, and the count is said low in the halls and out loud in the last room. Until Mission Control is fought the count goes by `game.time`, for show; from then on it is `enemy.count`.

A look may give `across` to its `around`, the metres to a picture, and a `glow`, the paint of the light under lamps that name none. `STYLES_OF` in `traces.js` is for a look whose rooms have the names of another's.

### Removers, and lots that are held

The monsters of Floor 12 take things, and its last boss takes the floor. Each is a trait, so a kind of any floor may have it, and a floor without one is the same bit for bit.

- **`src/game/removers.js`** has the traits of the ordinary kinds. One that `tags` leaves a tag on whoever it hits, and for some seconds, or until they dodge, everybody in the room goes for them, faster. One that `carries` picks up a gadget off a belt (a move that `takes`) or a field off the floor (one that `lifts`), keeps away while it has it, and drops it when beaten; what it holds is counted in the owner's sheet when the world is saved. Of those that `queues` only as many come forward as there are contestants to see to, and one that waits is hurt more. One that `bows` is hurt more while it gets over the move named. One that `turns` may be put on the contestants' side for some seconds with `turnOver(ctx, enemy, seconds)`, which nothing on this floor calls yet: it is for the machines of the last fight. `soughtBy` narrows whom a monster picks its target from, before `pickTarget`; `mannersFactor` is one of `combat.terms`.
- **`src/game/possession.js`** has the rule of the Receiver (`possesses`). Its room is six lots, by the floor there is to stand on. The lot its foe is on is shown, then taken, and whoever is still on it is hurt. It holds one at first and up to three as its Health goes, and never more than half the floor (`HALF`). Whoever stands on a held lot is billed each second, in Health but never the last of it, and in gold, which comes back when it is beaten. Each lot has a minder; beat them and the lot is anybody's. It takes another `every` so many seconds while it may, and a stun puts that off.
- **Words for moves.** `then` names a move that follows; `still` keeps such a one from being aimed anew, so that the gaps of the first are where the second lands. `line` takes `rows`, a set of parallel strips.
- **What is told.** `tagged`, `tagLost`, `carriedOff`, `putDown`, `nextUp`, `turnedOver`, `turnedBack`, `lotTaken`, `lotRetaken` and `lotBilled` are events. Nothing says or sounds them yet.
- **`possessionView.js`** draws ribbon on posts round each held lot and hatches its floor, below every warning. Over heads it draws the tag, what is carried and the ticket of whoever waits.

`holdingMonsters.test.mjs` has each move and trait, `possession.test.mjs` the lots, `possessionView.test.mjs` how many of each thing are drawn, and `holdingBosses.test.mjs` the bot against both bosses, in the last room of Floor 9. None of them has the bosses in rooms of their own, nor checks that a player understands why a lot costs them.

### Holding Over

Floor 12 (`holdingOver.js`) has three greens, each beside the town it is for and with one of the show's machines on it. `src/game/holding.js` has the rule, `machines.js` what the machines do, `content/live/holding.js` the numbers and who comes, and `game.holding` the state, null on every other floor. A room's `holds` makes it a green and its `helps` one of the two country rooms of a town. The Toll House, where the key is, is shut until any five of the other nine are won, two of them greens (`permit.among`), as a notice names two: so no run goes by with no notice.

- **Hands** are the country rooms won for a town and the entries of the record that `HOLDING_HANDS` (`people/holdingOver.js`) lists, three at the most. Two hold a green.
- **A notice** is owed after 2, 4 and 5 country rooms. It is served by the next room won with two held greens that nobody is on, no fight, and the last door still locked. It names two and gives 75 s, of which none pass in a fight. The movers come to a green once everybody living has stood on one that is named for 2.5 s, or somebody for 20, or the time is up with somebody there. The other is held if somebody else stands there, which costs one mover more, or by its hands; and is otherwise lost. To fall loses the green that was fought for. To walk out gives at least 20 s to go back in, and after that loses it, which is no fall for the Hardship Clause.
- **A lost green** shuts the stations of its town and gives its machine to the Receiver. Whoever walks on to it fights the holdouts and has it back. It counts as won for the Toll House all the same.
- **The machines.** The Weather makes a rest at its cot `rested`: Hyped and Shielded for 10 s as the next fight begins. The Follow Spot gives the rooms still to be won `lit`, and the map says how many are in each. The Crane takes a contestant to the next town held. In the last fight each works for whoever has it (`game.holding.last`); the Receiver's are zones drawn before they land.
- **Events** besides the six of the greens: `machineWorked`, `craneRode`, `craneRefused`, `refreshed`.
- **Saving it.** `sim.holding.record()` and `restore(record)`, as the field `holding` of a saved world, which older worlds lack. A notice is kept as the two it names, and its time starts again.
- **The bot** goes to the green of the two with fewer hands. `ai.noticeWay` makes it `'always'` answer or `'never'`.
- **`HOLDING_MONSTERS`** is the only place that names who is in the rooms.

`holding.test.mjs` has the rule, the save and the machines, with one and two; `holdingFloor.test.mjs` the map; `holdingRun.test.mjs` the bot from the town to the stairs in each way, a save in the middle of a notice, and two pages. The runs refill Health, so none of them says how hard it is.

### Holding Over, as it is seen and heard

All of it follows from `game.holding` each frame, so a saved floor is drawn as it stands; only a machine's first start, the outcome on the notice and the sounds come from events. Nothing here changes state, and a floor with no `game.holding` has none of it.

- **The greens.** `holdingView.js` stands lamps along a green's edges. Held: lamps up and lit, bunting hoisted, the machine going. Lost: lamps drooped and dark, a ribbon crossed round it with a bow on each length, the stations of its town done up. Yet to be won: neither. `holdingMachines.js` moves the machines; each finds its prop by type (`MACHINE_PROPS`), so a map only has to place one in the plan of a room or a hall. A town is matched to a green by the id or the name of one in `dungeon.world.towns`.
- **The hour** is `hourOf`, the share of greens ever won. The view glides to it, and `main.js` hands it to `lightAt` and to the country's `setHour`. The mood of the world has to be `'afternoon'`. A look with no `late` has the light it always had.
- **On the screen.** `noticeCard.js` is the paper; `floorMap.js` has the marks and the hands. The sounds are in `sounds.js` by the names of the events, and a held green hums in `scene.js`.
- **To see it** without the rule or the map: `node scripts/show-holding.mjs <folder>` puts a stand-in where Floor 9 is and takes pictures of made-up states. `scripts/holding/standIn.js` has what each piece of the furniture blocks.

`holdingSights.test.mjs` asks the shapes, the states, the count of meshes and the card; `holdingSounds.test.mjs` the events and the hum. Neither can say whether a lost green is told from a held one at a glance: look at the pictures.

### Halls, glass and ways back

A drawn floor has more than rooms, for any floor that asks for it:

- **Furniture in a hall** is a mark in the hall like any other. It is in `dungeon.halls.props`, is solid by the same rules, and is always drawn. `floorLife.test.mjs` walks from each door of a hall to each other one.
- **`"` is glass**: a low wall with a pane on it. `dungeon.panes` has each with the rooms it looks into. Not beside a boss or a dark room.
- **A mark of kind `gate` is a way back**: `{ kind: 'gate', shortcut, name, says, opensWith: [room names] }`, drawn as a line right across a hall. `src/game/shortcuts.js` keeps it shut, a collider and blocked cells, until every room of `opensWith` is cleared, and then opens it for good. The floor must be whole without it: `shortcuts.test.mjs` reaches every room with all of them shut, and asks that each saves at least 10 m once it is open. `shortcutOpened { shortcutId, says, x, z }` goes to Clause, by the line named in `says`, and to the audio.
- **A gate remembers nothing.** On the first step after a floor is loaded, those whose rooms are cleared already are open, with no event. So nothing about them is saved.

### What changes as a floor is won

All of it is read off the state of the rooms, each frame, so it is right however the rooms came to be cleared. None of it is in the hash.

- `render/roomLight.js` gives each room materials of its own, brought to the look `lookOfRoom` names: glimpsed, seen, cleared, or played, which is a cleared room with its lights down for a segment. `render/traces.js` says what lies about before (flat, and out of the middle) and what comes back after. What comes back stands on furniture that was there, so nothing solid is ever added. A new style needs a line in `STYLES`, a new piece of furniture one in `RETURNS`.
- `render/hallLights.js` hangs a light every few metres of hall. Each waits for the nearest room off that hall. The lights are painted pools (`lightPools.js`), not real ones.
- `render/boardView.js` keeps the boards, the lamps over the lifts, and the floor's landmark: `atriumTree` in the office, `anchor` on the ship.
- `render/floorLife.js` is what moves: robots and paper, gulls and crew, by the theme's `look` (`LIFE`). It draws from its own seeded generator, reads who is about, and keeps out of any room that is not won.
- `placeScene` in `audio/scene.js` is the air of the place, by `look`.

### Finding the way

`objectiveOf(facts)` in `src/game/objective.js` says what one contestant should do next, as `{ id, text, target }`; `objectiveFacts(sim, contestantId)` gathers what it goes by. The Career Fair is the objective only until a room is cleared, and with the key in hand the locked door comes before a Parcel, as does the room behind it. It keeps nothing, so it is right after a descent and for each of two players, and it names nobody and nowhere that has not been seen. `src/shell/floorGuide.js` shows it under a small map, bottom right, and M or a click makes the map large. `src/render/hud/floorMap.js` lays the map out as the camera sees the floor and `mapOf` is all it shows: it is drawn again only when that changes, and the contestants are pins moved over it. After 20 seconds with nothing done (`Nudge` in `src/render/hud/nudge.js`) an arrow points along the way. All of it reads the state, and none of it is in the hash.

## The office

| What | Where |
|---|---|
| The map | `src/world/floors/orientation.js`. `ROWS` is the floor, one letter to a metre; `ROOMS`, `OBJECTS` and `FURNITURE` say what the letters are |
| Monsters | `src/game/content/live/monsters.js` has the office's kinds, their numbers and their moves, and joins those of the other floors' files. `monsterBrain.js` runs them: pick a move, wind up, swing, recover |
| Early presses | `holdPresses` in `src/game/heldPress.js` keeps any fighting key pressed during a swing, a roll, a cast or a stagger, and presses it again on the first step it can be answered. It forgets after 0.4 s, not counting a cast. A hit makes it forget what was pressed before it. A swing that has landed gives way to a dodge, a skill or an item (`body.taken`, `body.endSwing`), but only once the skill or the item is not refused. A tap of a move key turns the body all the way (`turnTo` on the body). It runs before anything reads the Intent, and what it keeps is on the contestant |
| Two skill bars | `sheet.loadout` is the bar at hand, `sheet.spare` the other and `sheet.bar` which of the two is at hand. `answerSwap` in `src/game/skillBars.js` exchanges them on the Intent's `swapPressed`, in a fight, a swing or a cast too, and runs before `holdPresses`. A skill pressed before the swap and still waiting goes first. Cooldowns belong to skills, so both bars recharge. What reads the four skills at hand need not know of the other four |
| Telegraphs | `telegraphOf(monster)` in `src/game/telegraph.js` gives the areas a wind-up is about to hit. `TelegraphView` draws them and the bot dodges them, so both read one answer. What is drawn on the floor is cut off at the room's walls (`src/render/roomEdges.js`) |
| How hard the monsters are | `content/live/monsterTuning.js`: Health by floor and by kind. A move's `share` is its damage, and a kind's `rest` its pause between moves. Measure a change with the bots of `botPerson.js`: `createSim({ ai: 'person' })` reacts late and dodges half, and `'firstTimer'` does worse |
| People and signs | `speakers` in `interactables.js`. An interact press starts one, each further press moves a line on, and `readingOf(contestantId)` says which line it is on. `src/shell/speech.js` shows it. A sign and some people have plain lines; for the rest see People and favours |
| Look | `theme.look` picks the walls and floors in `dungeonRenderer.js`. `officeFurniture.js` holds the furniture; `officeFigures.js` and a file for each other floor have the monsters, and `monsterView.js` moves every monster with one set of motions |

To add a monster, give it a record in its floor's table, a figure of the same name in that floor's figures and a place in a room's `monsters` list, with a `*` on the map where it stands.

What a monster does beyond that is data too, and each word has one general rule:

- **Traits** are fields of the record, listed at the head of `monsters.js`. Those that answer to an event (`hush`, `topples`, `feeds`, `spills`, `bursts`, `tolls`) are in `monsterTraits.js`; those that change how it stands or picks (`between`, `folds`, `shy`, `chorus`, `signature`, `opens`, `slips`) are in `monsterBrain.js`. `rises` is Floor 6's rule: `combat.hurt` asks a target's `onLethal` before it takes the last of its Health, and `enemies.js` answers by laying the monster down once, with `downFor` seconds in which any hit is its last. One that was sent in never gets up. A boss's move with a `hint` puts those few words under its bar while it winds up (`shell/bossHint.js`), and any `breakable` one must have one.
- **Riders** are terms the show attaches to one ordinary monster of a room (`content/live/riders.js`, rules in `riders.js`): `ridersOf(runSeed, floor, rooms)` draws which rooms have one, one on Floor 1 and more below by `RIDER_TUNING.rooms` (a floor that is not in it has none), each a different one, and never in the first fight. A rider's `from` is the first floor that has it. A rider is an id on the monster (`rider`), with `coverIn`, `renewIn` and `taken` beside it, so it is hashed with the rest; its monster has a little more Health and settling with it mends everybody in the room a little, and it pays through `earn`'s `times` and `riderPay`. `render/riderView.js` draws the ring, the crest and the words over its head, and the card at the door says what it does. A new one needs a record, a crest, and a rule in `AT_DEATH`, `updateRider` or `installRiders`.
- **Shapes** are built by the short names in `live/moveShapes.js`. Besides the skills' shapes there are `ring` (a circle with a safe middle), `loop`, `sweep`, `lattice`, `summon` and `hazard`.
- **A hazard** is a field of several bodies that keeps moving after its move is over: `hazards.js` moves it, `fields.hazards` holds it and `hazardView.js` draws it. It cannot hurt for its first 0.7 s, and it ends with whoever set it going.
- **A move may be hurried, never its warning below 0.4 s.** `monsters.test.mjs` checks each against its boss's `enrage`.

`?fixture=test-room&foe=ringmaster` stands one kind alone in the practice room, and up to four with commas. `foes` does the same in `createSim`.

- A telegraph lasts at least 0.4 s. A move with a `delay` in its shape is drawn by the zones it leaves, and one that helps an ally by a green disc under that ally.
- A strip is drawn only as far as a wall. The hit stops there too, because `canReach` says so.
- A zone marked `harmless` is drawn hollow: it never fills in.

## People and favours

A person of a floor may be more than a list of lines. `src/game/content/live/people/` has a file a floor, and each entry of `PEOPLE` there is somebody: groups of lines with a condition each, answers, idle words, and where they go. The words are data. `talk.js` picks them and changes nothing, `favours.js` says what a favour asks and pays, and `people.js` (`sim.people`) does what a word leads to. A speaker whose id is not in `PEOPLE` says the `lines` its map gives it, as before.

- **On a map.** `D: personMark('dot', { facing: Math.PI })` in a floor's `OBJECTS`, and a `D` on the floor where they stand. The figure of the same id is in `render/peopleFigures.js`, `floorPeople.js` or `officeFigures.js`.
- **The residents of Lesser Haven** (`lesserHaven.js`, figures in `havenFigures.js`) are met on Floors 3, 6, 9 and 12. `HAVEN_PLACES` gives the spot of the world each stands at, with `moved` for a visit that finds them somewhere else (on Floor 6 Oswin and Bram are in the Lower Town, and Quill is at the estate's gate; on Floor 9 Bram, Wren and Quill are in Keepside; on Floor 12 six have moved), and a visit has them there with `residents: residentsOn(floor)`. A test keeps them out of doorways, roads, a station's reach and ground that is fought over. `HAVEN_STANDS` says who stands with the contestants on Floor 9, by the favours done for them on the way; `neighbours.js` has what comes of it.
- **Floor 12's words are in `holdingOver.js`**, by resident, and `lesserHaven.js` joins them on after the others; the two who are new there are its own. What they say goes by `game.holding` through three conditions: `green` (`{ weather: 'held' }`, a green by its machine), `notice` (whether one is out, or names that machine's green) and `hands` (how many neighbours stand on one). `people.js` writes `f12:kept:<machine>` when the neighbours held a green by themselves and `f12:lost:<machine>` when it was lost, so that it can be spoken of after. `second` is the class of the second contract. The conversation with Quill about the lease ends in `told:lease` or `told:held_over`, which the rest have a word about. `HOLDING_HANDS` says whose favours put them on which green.
- **A `visit` favour may name a sign** by its id, and then it is done by reading it. Two of Floor 3's send a contestant where nothing else does: Pim's to the sign at the Lookout, and the last of Wren's letters to the broken bridge.
- **What is said.** The first group whose `when` holds, with one that pays for a favour before all. The conditions are listed at the head of `talk.js`: the record, a room cleared, race, class, Health, a thing held, how often they have talked, a favour's state, and so on. A new one is a line in `TESTS`.
- **An answer** is the command `{ type: 'answer', speaker, group, choice }`, so it goes through the Intent and over the wire. The rules ask again whether it may be given. While a question is open, the keys of the first three skills are its answers and press no skill (`input.js`), and the interact key leaves it. Nobody can be talked to from a live room, and walking off ends a talk.
- **A favour** is of a kind: `beat`, `bring`, `visit` or `clear`. It is offered only where it can be finished, whatever has died or been cleared, and one that is done already is paid at once. Each contestant has their own, and whoever is owed on the stairs is paid there (`settle`). `#guide` shows them under the objective. None is ever needed to finish a floor.
- **Going somewhere.** `moves` has conditions of the floor alone. Somebody whose condition comes true waits 6 s, then walks; out of sight, or at a shut door, they are there at once.
- **What lasts** is on the sheet (`talks` and `favours`, both of the floor they are on; `talksOn` is its number, as the people of Lesser Haven are on more than one) and in the record. The rest follows from the rooms: on `floorChanged`, `#settleIn` counts the dead of the cleared rooms and puts whoever has moved where they went. `readTalks`, `readFavours` and `readRecord` read the three from a save.

**The record** (`record.js`) is `game.record`, a sorted list of short strings kept from floor to floor: `f1:beat:regional_manager`, `f1:cleared:copy_room`, `f1:favour:ines_headcount:done`. It is how a later floor knows what was done on an earlier one. `RECORD_LIMITS` bounds it: the entry that fills it is told of as `recordFull`, which `main.js` puts in the console, and every later one is left out.

## Combat

Everything that attacks, contestant or monster, is a combatant with the same fields: `side`, `radius`, Health, `statuses`, `regen`, `weak`, `resist` and `immune`. `combat.combatants()` lists the living ones and `combat.byId(id)` finds any of them.

| What | Where, in `src/game` |
|---|---|
| Records | An attack is a frozen record: cost, cooldown, times, shape, effects, whom it hits. The skills are the live records of the content, which `skills.js` holds by id; the basic attack's three swings for each of the eleven kinds of weapon are in `swings.js`, and `rateOf(attack)` there is what a weapon deals in a second, which the bot, the drops and the panels all go by; the office monsters' moves are in `content/live/monsters.js`. The generated floor's rats, slimes and skeletons deal their hits from `enemies.js`, and traps from `traps.js`, without a record |
| Shapes | A record's shape is an `arc`, `cone`, `circle` (at once, after a delay, or lingering), `self`, `dash` (stopping at a foe or going `through`), `leap`, `chain`, `beam`, `blink`, `projectile`, `line` (one strip or several) or `wave` (a ring that spreads). A circle may land in several `marks`, `gap` seconds apart, and a projectile may `turn` after its foe. `shapes.js` has the geometry, and `canReach`, which says whether something solid is in the way. `resolveAttack` in `attacks.js` turns a record's shape into the combatants it lands on. A leap lands a circle where it comes down, and a beam takes the first foe on its line or all of them |
| Effects | `applyEffects` in `effects.js` runs a record's effects on one target, in order: damage, knockback, status, heal, interrupt, hasten, slow, cleanse, strip, revive. A hit that is blocked, does not land or kills ends the list, and on a held monster it does not start. Effects `to: 'self'` are the caster's: `castLanded` runs them once a cast and emits `effectsLanded` |
| Damage and healing | `hurt` and `heal` in `combat.js`. `power.js` works out what a record's effect is worth, a monster's as a contestant's |
| Statuses | `statuses.js` has the damage types, the eleven statuses and their numbers: Burning, Soaked, Poisoned, Bleeding, Stunned, Demoralized, Taunted, Flagged, Shielded, Hyped and Stuffed. No live skill applies Flagged, Hyped or Stuffed, and Stuffed has no rule yet. `targeting.js` sends a Taunted monster after whoever taunted it. Change a status through `combat.applyStatus` and `combat.removeStatus`, which also emit the events |
| Pace | `pace.js` has Hastened and Slowed, which are not statuses. Hastened takes time off a contestant's running cooldowns at once, and the skill bar flashes. Slowed is `slowed` on any combatant, the seconds left: it moves at 60% of its pace, a monster winds up at 60% as well, and charges, dashes, leaps and rolls keep their speed. It is marked `SLOWED`. `combat.updateStatuses` alone counts it down |
| Combos | `combos.js` is the table of eight. `combat.hurt` finds the combo and does what it does |
| Casting | `casting.js` runs a cast through wind-up, active and recovery, and `castState.js` ends one from outside. The cast and the cooldowns are on the contestant, the loadout on its sheet. `castPoint` in `attacks.js` picks where it lands when it starts: the nearest foe ahead for a chain, a leap or a circle with a range, else as far ahead as the shape goes. A record with `strikes` lands its damage effects one at a time, at those seconds after the cast turns active; its other effects on targets go with the last, and those on the caster with the first. A leap ends where the contestant can stand, and is over that way for all of the active time |
| The Hardship Clause | `hardship.js`. After three falls in one room, a monster's hits on a contestant in it are worth 80%, then 60%, then 50%, until it is cleared. It is one of `combat.terms`, which `hurt` asks about every hit and no status, so no monster's table knows of it, and burning, traps and a segment are as ever. Whoever wakes has two heals, in the pack or the locker: the first time as a gift, after that only for what they used up, since heals can be sold and gold banked. `game.hardship` has the counts, in the hash and in no save |
| Aim help | `aiming.js`. The keys turn a contestant to eight ways only, so what a contestant shoots (a `projectile`, `beam` or `cone` at foes, from a weapon, a skill or an item) turns them to a foe within 60° of the way they face, that is in range and in sight. With nobody there and no move key held, it is the nearest foe all round. It is worked out again as the shot goes off, and a lone projectile bends a little toward its foe (`seeks`). Swings, dashes and monsters get none. `render/aimView.js` marks the foe |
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
- **A second class** is `sheet.second`, a class id or null; the design is `docs/superpowers/specs/2026-12-25-second-class-design.md`. It gives its stats, its perk (but not that perk's `hpMult`) and its eight skills, and no promotion. `derived.mods.reads` lets its skills go by the best stat of the first class's where that is higher. `signClass` signs for it too, from Floor 12 on (`SECOND_FLOOR`), for any class open to the race (`secondOffer`), and `classSigned` then has `second: true`. It teaches by the floor entered (`secondSkills` in `sheet.js`; `teachDue`, as a floor loads), never by level. Code that asks whether a skill is one's own must ask about both `cls` and `second`.
- **Countersigned** (`countersign.js`) is how two classes play together. A skill of either contract leaves a glow, `contestant.countersign` `{ cls, time }`, for `GLOW_SECONDS`. The next skill of the other contract pressed while it lasts carries the glowing class's countersign, one of the twenty-four records in `content/live/countersigns.js`. It is settled at the press (`cast.signing`) and lands through `resolveAttack` just before the skill's own effects, once a cast, on the foe the skill is meant for, in sight and within `COUNTERSIGN_REACH`, or round the caster if there is none; what is for the caster lands where a dash or a leap ends. A cast that is broken off spends nothing. Skills of gear and of no class, items and echoes neither carry one nor end the glow, and with one contract there is never any. It emits `countersigned { id, cls, by, skillId, x, z, fromX, fromZ, onFoe, hits, damage }`, which `skillFx.js` draws and `audio.js` plays. No pair is named anywhere: a new class needs one record. `COUNTERSIGN_WEIGHT` turns all of them up or down.
- **To tune Countersigned**, change `content/live/countersigns.js` alone: `GLOW_SECONDS`, `COUNTERSIGN_WEIGHT`, `COUNTERSIGN_REACH` and the record of each class are there, and no rule, line, picture or test has their present values in it.
- **The second table** is the Career Fair's panel (`shell/panels/careers.js`) once `contractDue(sheet, floor)` says `'second'`: any desk from Floor 12, for as long as there is no second class. It opens by itself on 12, 15 and 18 (`deskCalls`), and from Floor 3 on wherever a fair is for whoever has no class at all; whoever signs a first there is shown the second table at once. `secondTable(sheet)` has the order, the best of each division on the first page. `src/game/pairs.js` works out what two classes do for each other from their records and says one thing of it (`pairLine`); no pair is written out, and `pairs.test.mjs` holds every line of all 552 against the skills.
- **Which contract is which** is told by shape as well as by colour (`render/contractMarks.js`): round for the first, four-cornered for the second. So are the rings at the feet, the glow on the hands (`skillFx.js`), the marks on the skill bar and those in the panels. The second is also worn as a sash (`buildSash` in `contestantKit.js`). With flashes reduced the glow is fainter and only fades. The other player's model wears its garb, weapon and sash as one's own does (`partnerView.js`).
- A skill that is taught and finds no free key is in hand the next time Tab is pressed, and a number puts it on that key. With two contracts the Skills tab is grouped by them, and `Lay out by contract` puts the first on one bar and the second on the other.
- To try any pair, open the page with `?pair=1` (`shell/pairScreen.js`, `pairBuilds.js`): two classes, a level and a place, by keys alone. Nothing of it is saved. It can start with one contract or none too, and then opens the desk: `createSim`'s `signsAs` has the sim sign as on a later floor (`deskFloor`), as there is no Floor 12 yet.
- **To find a pair that is far off the rest**, run `node scripts/pairFights.mjs`: all 552 against the same four monsters, some side by side (`--jobs`) or a part at a time (`--part 1/6 --out file.jsonl`, which also lets a stopped run go on). It lists those under half and over twice the middle time. The comment at its top has the options.
- `content/live/classes.js` has each class's colour and its one-line loop. `content/live/classSkills.js` has its eight skills. The comment at the top of that file lists what an entry may hold.
- **To balance the classes**, change `CLASS_WEIGHT` in `classSkills.js`, which scales a class's skill damage alone, and run `node scripts/balance.mjs`. It gives each class's seconds to clear four monsters and its seconds alive against four that cannot die, with the bot at the keys. The Electrician has no weight: its first bolt must leave a level 1 skeleton standing, so its later skills are what is tuned.
- The shapes made for them: `shadow` (appear behind a foe), `blink`, `wave` (a ring that opens), a `circle` that follows its caster, marks that `spread`, a projectile with `turn`, `count` or a `wall`. The effects: `pull`, `shove`, `decoy`, `rush`, `hasten`, `refund`, `restore`, `vow`, `strip`, `steal`, `collect`, `discharge`. They are general rules on records, and none asks for a class.
- What a skill moves passes over low furniture. If it ends where its body is stuck, such as between a sofa and the wall, or where there is no floor, as in the river or past the tape, `setDown` in `shapes.js` puts it on the nearest spot in sight that it can walk off from; every other end stays as it is. `setGround` tells the collision world where there is floor. `setDown.test.mjs` holds both.
- After a `blink` or a `shadow` nothing can hit a contestant for a second (`slipAway`).
- What stands on the floor makes a monster flinch the first time it lands and not on each tick, or a small fire would hold a room still.
- **A swing that lands gives back MP**, `ATTACK_MP_PER_SECOND` in `swings.js` times how long the swing takes, once a swing.
- `botSkills.js` picks the bot's skill from the same records. A new skill needs nothing there.
- Pictures and sound: `render/skillFx.js`, `render/contestantKit.js` (weapon and garb) and `audio/skillSounds.js`, all by shape, weapon kind and class colour. A refused press is `skillFailed { id, skillId, slot, reason }`; a ranged swing is `swingShot`.
- What a blow, a shot, a zone or a death throws off is `render/impactFx.js`, which listens and reads the fields. `render/fxFamilies.js` has how each kind looks (fire, shock, toxic and the rest, by damage type or by skill), and `render/spriteBatch.js` draws every piece in one call. A new skill needs nothing there. `sweepMaterial.js` is a swing's wake and `rimMaterial.js` a Shield, which is bright only at its edge so whoever is inside can be seen.
- A shader stops the game while it is built, for up to four tenths of a second. `render/shaderShelf.js` has them built ahead, one thing after another between frames, once a floor is on the screen. It does nothing where the browser cannot say when a shader is ready, nor while frames come late: there a shader is built as it is first needed. It asks for whatever stands on the floor, seen or not, and for one of each kind of thing that comes and goes: what is painted (`paint.js`), as every monster is, the flat overlays, and a short list. A new effect needs a line there if its shader is none of those. Without one it stops the game once, and `shaders.spec.js` and `everything.spec.js`, which play all there is, name it. The shaders of a dark room are not on the shelf.
- What a class signs its skills with is `render/classFx.js`: a table by class of its pictures (`render/glyphs.js`, drawn in dots), and a motion for a cast and for a hit. A new class needs a line there, and `classFx.test.mjs` fails without one. `render/classColors.js` has the color of the few whose own would look like another's.
- A boss's moments are `render/bossShow.js`: its entrance as `roomLive` names its room, its phase on `bossPhase`, its end on `kill`. It tells `shell/bossCard.js` the words and `audio/bossSounds.js` the sounds. Any monster whose record says `boss` gets all of it. Nothing in the rules waits for it.
- What a monster comes apart into is a line of `MADE_OF` in `render/madeOf.js`, by its id or by its name in small letters: `loose_page: ['paper']`. The first material is also the one heard (`audio/madeOfSounds.js`). One without a line breaks into plain bits of its own colors, and a test asks a line of every live monster.
- **Red on the floor is a monster's.** Every color of the contestants' side goes through `ours` in `render/sides.js`, which turns what is near the warning red to amber or pink, and what they leave on the floor is drawn under the warnings and the aim mark. `sides.test.mjs` checks each skill, class and damage type; a color written into a view by hand is not checked.
- Words and numbers over a fight are placed by `render/hud/textRoom.js`, so that none lies on another: statuses first, then the numbers, newest first.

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
- **Milestones** (`subscriberPerks.js`) at 100, 400, 1,000, 2,500 and 5,000 each offer one of two perks, or at three of them the run's own Format Change (`sheet.formats`, from `dealFormats` of the run seed), for good, in any order, by the `pickPerk` command at a cot. Passing one sends `milestoneReached`. The ten are records in `content/live/subscriberPerks.js`, joined into `PERKS`, and act through `derive` like any other perk.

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
- **`wake.js`** is there because the first `AudioContext` stops the page until Chromium's audio service has started. It has the service start once the first screen is drawn and the page is idle. The context is still made at the first gesture on the floor.
- **`songs.js`** has the music as notes. Each floor has two pieces: `calm`, `live` and `heat`, and `boss` and `last`. Each layer is laid over the ones before it: `live` while a room is live, `heat` while five monsters stand in it, `last` once a boss is at half Health. `scene.js` reads which is wanted off the state, once a frame. A boss may have a piece to itself: it is in the floor's songs under the boss's kind, and `musicScene` then says which as `boss`.
- **`synth.js`** draws a layer into an array with no Web Audio, so `music.test.mjs` hears what a player does. What rings past the end is added to the beginning, which is why a loop has no seam. `music.js` draws a few notes between frames and plays the result.
- **How loud** is in `settings.js`, kept in `localStorage` as `fine-print-live.sound`. N mutes, and the pause card has two sliders.

`tests/e2e/sound.spec.js` plays the real audio into a buffer in the browser and measures it. Nothing there says whether it is any good: somebody has to listen.

## Perks that act at a moment

`src/game/perkRules.js` has the perks that do something at a room going live, a hit, a kill or a last breath: `startGauge`, `startStatus`, `pickpocket`, `killCooldown`, `killHeal`, `killStatus`, `wearsHide`, `bareTaken`, `dodgeHaunt`, `regen`, `roomStand` and `standUp`. `steady` and `rollMult` are read by the contestant's body, and `previewRooms` by `screening.js`. None asks what race or class anyone is. A kill or a first hit on an unpaid monster, one sent in or split off, earns nothing.

- **A rush** (`body.rush`, seconds) makes a contestant walk faster and its cooldowns run faster. `pace.js` has both numbers and counts it down.
- **`combat.lastStands`** is what may keep a contestant up. When a hit would down one, `hurt` asks each `(contestant, { dot })` in order for the share of Health to stand up at. The first to answer above 0 is used, and `stoodUp` is sent. Nothing past it is asked, so nothing else is spent.

`src/render/audienceHud.js` draws it. The practice room has no rooms, so nobody watches there and nothing is drawn. `hud.test.mjs` checks that it meets nothing else the HUD draws at 1280 x 720, 640 x 360 and 375 x 812. Text over combatants and doors can still pass under it, as under gold and slain.

## Races

A race is stats, a perk and what the perk costs. The perk's words are `text`, and `drawback` for the cost; the race screen shows both, and `raceCard.js` has what else that screen says. The numbers behind both are ordinary perk kinds, so a rule never asks who somebody is.

Eight classes have a `races` list in `live/classes.js` with one race in it. `classOffer` always offers that race its own and nobody else ever sees it; a race without one gets a fourth class that fits instead. `RACES[id].cls` is the other way round, for the screens.

A race's `tones` are the two colors of its parts in `contestantParts.js`, and a `skin` where the race decides it, which takes the Skin row off the look step. `contestantRig.test.mjs` holds every race to its two tones and clear of every hat: what goes higher than a hat's brim must also be further out than one.

`src/shell/classTree.js` draws a class with all eight skills, its perk and its promotion. The race screen opens it for a race's own class, and the Career Fair for any class on the table. Given a `floor` it draws the class as a second contract: its skills by floor, its countersign, and no promotion.

## The sheet, stats and bars

A contestant is its character sheet: `contestant.sheet` is plain data (race, class, level, XP, its own stats, skills and their uses, the loadout, gear), and `sheet.js` has the pure functions that change it. `contestant.derived` is what `derive(sheet)` in `derive.js` makes of it: stats, maximums, perks, multipliers, the attack, the skills known and their levels. No rule reads race, class or gear any other way.

**A sheet changes through `changeSheet` in `contestants.js` alone.** It derives again, hands the result to the body with `body.applyDerived`, and ends a cast whose skill is gone. The body holds the bars and a copy of what derive gave it. A bar moves as far as its maximum does, and a living body keeps 1 Health at least. What a fall cannot take from a bar, below that 1 Health or below 0, is kept in `body.owed` and comes out of the bar's next rise, so taking gear off and putting it back gives nothing. Only a fill clears what is owed, and the dead owe nothing: a bar filled up while the gear is off still pays when it goes back on. `body.refreshBars()` only fills the bars or holds them to their maximums. `body.tuning` is how the body moves, which is not a stat. `stats.js` has the formulas for the maximums and the price of a dodge.

| What changes a sheet | Where | Events |
|---|---|---|
| `setLoadout`, `spendPoints`, `equip` commands | `commands.js`. `setLoadout` takes the `slots` at hand and, if given, the `spare` ones. `setLoadout` and `equip` are refused in a live room, and `spendPoints` needs the cot. In a sandbox `setLoadout` also takes a live skill the sheet does not know, and teaches it | `loadoutChanged`, `skillLearned`, `commandRejected` |
| XP | `awardXp` in `contestants.js`, raised by `xpMult`. A level fills the three bars. A cleared room awards it | `levelUp`, `skillLearned`, `loadoutChanged` |
| A use of a skill | `sim.js`, on `effectsLanded` in a live room. The basic attack's are not counted | `skillLevelUp` |

A command is the Intent's `command`, applied by the casting system before anything else that step. One that is refused changes nothing and emits `commandRejected`. One sent while the contestant is dead, or while a card is up, is dropped without `commandRejected`.

`races.js` is what the screens, the server and the model read of a race, built from the content; only the tones are written there. A combatant is never given a status that is in its `immune` list. `applyStatus` in `statuses.js` refuses it. A dodge's discount is taken off after the price's floor of 4. `derive` also returns `priceMult`, `goldMult`, `itemMult` and `viewsMult`, read by the shop, by gold as it is earned, by items and by the audience. `skillLevels` runs from 1 to 10. Each level past the first adds 5% to a skill's `power` and to how long its statuses and Hastened last, Stunned excepted: that is `derived.mods.potency`. The HUD shows the level from 2 on.

## State and its hash

Each system has a `snapshot()` that returns its state as plain data. `snapshotSim(sim)` in `src/game/stateHash.js` joins them and adds what no system owns: time on the stairs, the cells each chest frees, the colliders and the navigation grid. `hashSim(sim)` reduces that to 8 hex characters.

A contestant's `name`, `look`, `sheet` and `derived` are plain data on its entry in `game.contestants`, so they are in the snapshot and the hash.

A snapshot takes every field of its object except the ones it names, so a new field is included without further work. Two kinds need handling in `snapshot()`: name a reference to another system so it is left out, and turn a Map or Set into an array. `determinism.test.mjs` fails on a function, a Map or a Set, but a stray reference can be copied without a failure.

Left out: `game.lastToast` and `game.audioEnabled`, which the shell writes and no rule reads, and `body.pose` and `body.poseSeq`, which only say how to draw the body.

## Saved worlds

A world is a seed, a floor, what has been done on that floor, and a sheet for each account that has signed it, played by one of its contestants. The design is `docs/superpowers/specs/2026-12-24-saved-worlds-design.md`. So far it is played by one page at a time: others can sign it by its code or link and take turns, but two cannot be in it together.

- **Where it is kept.** `server/worlds.js`, in the tables `worlds` (the record, its code and the visit) and `world_members` (the number, contestant and sheet of each). `game/worldSave.js` reads and writes both for the page and the server: `saveOf`, `readSave` and `readSheet`. An id the game no longer has is dropped; a wrong type refuses the whole record.
- **Who may write.** Going in opens a visit with a new key. The server takes a save only with the current visit's key and a higher number than the last. A visit lapses after 90 s without a word, and `shell/worldKeeper.js` speaks every 30 s. A lapsed visit can still save until somebody else goes in.
- **When.** `checkpoints.js`, the last system of a saved world's sim, emits `checkpoint` on the tick a room is cleared, a segment is over, a floor is left or changed, or everyone wakes. Otherwise it looks every 5 s and saves if the record changed. Nothing is saved while a room is live or a death card is up. A page that closes then sends `closingSave()`; one that cannot send tries again every 10 s.
- **Saved.** Rooms cleared, safe rooms seen, crates opened, gear still on offer, gold, items and the key on the ground, cots, the segment, the turf war, where the revolves stand, the tide, which way each gravity switch was left, who holds the greens, the counts, and each member's sheet. Sheets hold two bars of skills, `loadout` and `spare`, and `bar`: a save keeps all three. A live drop's place on the belt is saved as it was before. What was lobbed into a room not yet entered, or dropped by a sponsor and not picked up, is saved in its owner's pack.
- **People and the rack** (Claude's calls). The world keeps `game.record` whole, and each sheet keeps `racked`, `talks` and `favours`. Everything else follows from those and the rooms cleared: who has gone to the safe room, what is laid out to be found, which ways back stand open. The rack is not among a save's offers. It is laid again, in its place, for each contestant whose sheet says they have not taken from one. A sheet from before the rack counts as past it if it has a weapon or any XP. A world of version 1 comes with an empty record, for `beaten` holds no more than one display name a floor. `restoreFloor` adds the rooms it has cleared on the floor it is on.
- **A redrawn floor.** What lay in a room is put back where it lay if that is still floor of the room, and otherwise in its middle. A thing nobody could reach from there, as in the pool, goes to the nearest place to stand (`pickups.keySpot`). `oldMaps.test.mjs` opens worlds saved on the first maps of Floors 1 and 2.
- **Let go.** Where anybody stands, bars, statuses, cooldowns, monsters, rooms opened but not cleared, the falls the Hardship Clause counts, and viewers. You come back in the floor's starting safe room with full bars, so quitting in a fight goes back to before the room.
- **Loading** is `createSim({ save })`: the floor is built from the seed and `worldRestore.js` does the record to it, with no events. A member more than one level under the highest goes in one level under it (`sheetToGoIn`).
- **After the last floor** a world is `finished`, with every sheet kept. Once a further floor is built, the server lists it at that floor and lets its members in again, and they start at its entrance.
- **Refusals.** A world on a floor the server does not know is left as it is and refused as `newer`, as is one whose record or sheets it cannot read. Codes that are no world's are limited to 20 a minute, by address and by account.

When you change the rules:

- A new field of the state must be listed in `checkpoints.test.mjs` as saved, rebuilt or let go. A saved one must also be written by `saveOf`, read by `readSave` or `readSheet`, and restored.
- Raise `SAVE_VERSION`, with an upgrade in `UPGRADES`, if the shape of a record changes. `tests/unit/saves/v1.json` and `v2.json` are never edited: a new version adds its own file.
- New gear, items, rooms and sheet fields need nothing: `game/contentMark.js` makes a mark from the names of all that a save can hold, and the server lets a page into a world only with its own mark. An older tab is told to reload, and one that is in already goes on saving. A new table that a save is checked against must be added to it. The highest level is in it too, as a sheet above that is refused whole: a build to go back to needs a cap no lower.
- A floor needs unique room names and at most one crate a room, because a save goes by the room's name.
- A segment that keeps something past its end must save it too (`segments.restore`).

**To take back a version with a second class** (levels above 50, or `second` on a sheet), the build that goes back in its place needs, before that version goes out:

1. `MAX_LEVEL` 99 in `sheet.js`. With a lower one `readSheet` refuses any sheet above it, and its world with it.
2. `second: null` in `blankSheet`, and the lines of `readSheet` that read it. Without them the class is dropped at the first save, for good; its skills stay known.
3. The lines of `derive.js` for `second`, or that contestant is weaker until the newer version is back. This one can be left out: nothing is lost.
4. A content mark that is its own, as ever: a page of the newer version is told to reload.

## Playing for two

Two browsers each run the whole simulation from the same seed and the same two contestants, and send each other only Intents. The Node server passes those on and knows no rules.

- **The way in.** `?play=friend` starts or joins a game, and `?join=CODE` is the link for a friend. `boot.js` imports `net/firstOfAll.js` before anything else: at those two addresses it replaces the parts of `Math` that browsers may round differently (`net/exactMath.js`). The page for one player never does that. `boot.js` refuses to start a game for two without them. A function of `Math` that `exactMath.js` lacks may not be used in a rule, and `**` only to square: a test fails on either.
- **The relay.** `server/play.js` takes WebSockets at `/api/play`, on the server's own origin or localhost. `server/rooms.js` holds the games: a code, two seats, the seed and both setups, and the last 30 seconds of Intents, for a page that reconnects. A dropped connection keeps its seat for 20 seconds. The page (`net/table.js`) asks for it again at once, and then once a second. Nothing is written to disk, and names are not logged.
- **The clock.** `net/lockstep.js` runs a tick once it has both Intents for it. A page's own Intent is held back by a few ticks, more on a slower connection, and rounded as it is for the wire (`net/wire.js`), so both pages use the same numbers. A page that has no Intent for a tick waits. It never guesses.
- **The first delay.** How many ticks that is at the start comes from the quickest of the lobby's pings, 15 at most. If it proves too long after a second, it comes down within a few more. A line nobody has measured starts at 4.
- **Coming apart.** Once a second the pages compare a hash of the state (`net/digest.js`). If they differ, the game stops and says so, and the console names the first tick and the part of the state that differs.
- **Leaving.** The relay names the tick at which one who left stands down, and `game.removeContestant` takes them out. The other plays on.
- **The rules.** `game/party.js` has what depends on the count: each contestant after the first adds 60% to a monster's Health. The stairs need every living contestant on them. Nothing pauses: the card on Escape says so, and it and the panels shut when their owner's room is being fought in.
- **Testing it.** `?ai=1` with either address lets a bot play that page's contestant, through its Intent. A test may not change one page alone. `testAtTick` (`shell/duoBot.js`), called on both pages with the same coming tick, makes the same change in both. `node tests/engines/network.mjs`, run by hand, plays two real pages over a slow, uneven or broken line on this computer, one of them in WebKit if asked.

A new Intent field must be added to `net/wire.js`. `wire.test.mjs` fails until it is.

## The co-op rules and their tests

The rules are in `CLAUDE.md`. All tests are in `tests/unit`.

| Rule | Guarded by | Not guarded |
|---|---|---|
| 1. Rules and pictures are separate | `purity.test.mjs`: no renderer, browser or outside import, in `races.js`, `looks.js` and `validation.js` as in every rule file. `sim.test.mjs`: a floor runs in Node | That the renderer, HUD and audio never change state. A bare `fetch` or `localStorage` in a rule would pass |
| 2. Contestants are a list | `contestants.test.mjs`: targets, traps, pickups and doors with two contestants | That the camera follows the local id. Casting, fields and statuses with two contestants, except that one who leaves in the middle of them breaks nothing (`party.test.mjs`) |
| 3. All input is an Intent | `core.test.mjs`: its shape. `input.test.mjs`: keys write it. `purity.test.mjs`: no rule reads the browser | Prep and safe-room actions, which are not built |
| 4. The simulation is deterministic | `determinism.test.mjs`: the same seed and Intents twice give the same hashes, on a generated floor, with a picked contestant of a race, through every skill, with skills against a floor's monsters, a Taunt and a Slow among them, and with an Electrician who spends points and changes gear. `officeDeterminism.test.mjs`: the same of the office, with the bot and with an Electrician. `worldRestore.test.mjs` and `checkpoints.test.mjs`: two sims of one save play and count alike, and two pages of one game save the same on the same ticks. `purity.test.mjs`: no clock, timer, `Math.random` or `randomSeed()`. `engines.test.mjs`: Node and, on a Mac, Safari's engine agree on every tick, with every monster and at the start of each floor. `node tests/engines/all.mjs`, run by hand, plays every class, nearly every skill and the bosses too | An engine that is not on the computer the tests run on: Firefox, and Chrome on an Intel or AMD processor |
| 5. State is plain data | `determinism.test.mjs`: snapshots are plain data through a minute of play and through every skill, and the hash notices a change in each system. `checkpoints.test.mjs`: every part of a saved world's snapshot is listed as saved, rebuilt or let go. `worldSave.test.mjs`: a record of every version still loads | The live objects, which still hold a few hooks and references that snapshots drop |

The page and the server agree on what a contestant may be only because both call the checks in `validation.js`. No test compares the two.
