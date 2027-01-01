# Fine Print: Live — design

Date: 2026-12-23. Status: awaiting Jake's approval.

> `2026-12-23-systems-and-floor-1-design.md` (approved 2026-12-23) replaces
> this document where the two differ: its non-goals (races, classes,
> companions, Parcels, gear, trinkets, Views, achievements), "The floor",
> "Starting skills", "Items", "Shielded", the basic attack's damage type, XP
> for clearing a room, and stages 3 to 5 of its order of work. Its "Rooms",
> controls, combat rules, look, theme and co-op rules stand.

Lines marked **(Jake)** are his decisions. Everything else is Claude's call
and can be overruled.

## Intent

Fine Print is a turn-based browser RPG about a dungeon-crawl game show. Jake
wants a second, separate game in the same world that is played in real time,
inspired by a friend's project, Torchlight Depths.

What it should feel like, in his words: more real time than the turn-based
one; going into a new room requires prep to make sure you don't die; you are
ready for combat; you can dodge.

So the game is about one loop, repeated room by room: **look, prepare,
commit, fight, collect.**

## Decisions already made

- **(Jake)** A completely separate codebase. The existing Fine Print repo is
  not touched.
- **(Jake)** Fork `orliesaurus/torchlight-depths` and change what is needed.
  It is his friend's repo and the friend recommended it.
- **(Jake)** Single-player, built with a clear path to co-op.
- **(Jake)** Start with the first floor only.
- **(Jake)** The combat and magic shape in "Combat" below: three bars, four
  skill slots fixed once a room locks, skills with shapes, statuses in
  seconds, status combos, monster weaknesses visible from the door.
- The name **Fine Print: Live**. The show goes live when a room locks.
- The world is Fine Print's: the show, Clause, and Floor 1 "Orientation" as
  an office park. Jake was shown this and did not object.

## Goals

1. A playable Floor 1 in real time, in a browser, from one HTML file that
   needs its server to sign in, and plays offline only with `?guest=1`.
2. A room is a commitment: you can see what is in it, prepare, and then you
   are locked in until it is cleared or you are dead.
3. Combat is decided by position and timing: aiming, dodging, wind-ups,
   cooldowns.
4. Skills and magic are rebuilt for that, reusing Fine Print's stats, damage
   types, statuses, combos and skill names.
5. Nothing in the simulation blocks adding co-op later.

## Non-goals for this version

Co-op itself. Saving a run's progress between sittings. Floors 2 and up.
Classes, companions, quests, Parcels and mail, gear and trinkets, the
Manifest and carry weight, Views. Touch controls. Gamepad support beyond
whatever keeps working for free.

Accounts, the server behind them, races and a contestant's look are in
`2026-12-23-accounts-and-contestants-design.md`.

## Anti-goals

- A fight that can be won by standing still and pressing one button.
- A hit the player could not have seen coming. Every damaging monster attack
  is telegraphed.
- A room that can be emptied from the corridor, with no risk.
- Torchlight Depths with a new title screen. The name, setting, monsters,
  models, HUD and every line of text are Fine Print's own.
- Contestant skills or items named after office supplies. See "Theme".

## Constraints

- The fork is plain JavaScript ES modules, Three.js, an esbuild script that
  writes one HTML file, `node:test` unit tests and Playwright browser tests.
  Keep all of that. No TypeScript conversion, no framework.
- Accounts need a server. It uses only what Node ships, and the game adds no
  runtime dependency for it.
- The fork's rules run at a fixed 60 steps a second from a seeded random
  number generator, and the hero is driven only by an `Intent` object. These
  are what the co-op path rests on. Keep them.
- Two things in the fork work against co-op and must change: the hero's
  rules object holds its 3D model, and `main.js` wires exactly one hero
  through every system.
- Original work only. No name, character or line from another game, book or
  show, Torchlight Depths included.

## Approaches

1. **Fork Torchlight Depths and reshape it. (Picked by Jake.)** Keeps a
   working 3D isometric renderer, lighting, cut-away walls, collision,
   pathfinding, a hero with a combo and a dodge, telegraphed monsters and a
   test suite. Costs: its rules are written for one hero with hearts and no
   skills, so the rules layer is largely rewritten, and it is JavaScript
   where Fine Print is TypeScript.
2. **Build it inside the Fine Print repo.** Could share Fine Print's content
   files directly. Costs: a 3D renderer written from nothing, and Jake wants
   the two games separate.
3. **A fresh repo, using the fork only as reference.** The cleanest
   structure. Costs: rebuilding lighting, cut-away walls and collision that
   already work.

Jake picked 1 because the fork already looks and moves the way he wants and
its author offered it.

## The floor

Floor 1 is "Orientation": an abandoned office park after hours. It is
generated from a seed by the fork's generator, extended from 5–6 rooms to
8–9, with these roles:

| Role | Count | What it is |
|---|---|---|
| Lobby | 1 | Safe room. The run starts here. |
| Sealed room | 4–5 | A fight. See "Rooms". |
| Break room | 1 | Safe room, roughly halfway. |
| Mini-boss room | 1 | The Performance Review. It drops the Executive Keycard. |
| Corner Office | 1 | The boss, the Regional Manager, behind a door the keycard opens. |

The mini-boss room and the Corner Office are sealed rooms in every respect:
a Curtain, a room card naming the boss's weakness, lobbed items, and the same
reset on death. The Corner Office door needs the keycard to open; once open,
the room is on hold like any other.

Beating the boss opens the stairs. Taking them ends the run with a results
card (time, deaths, gold banked, a verdict from Clause) and the line that
Floor 2 is under construction.

**Changed on 2026-12-23 (Jake):** the stairs lead to a safe room for the next
floor, after the card. See `2026-12-23-audience-and-sponsors-design.md`.

**Corridors hold no monsters.** They are where you prepare. The fork's
corridor monster packs are removed.

**Safe rooms** have a cot (restores Health, Stamina and MP, free), a bank
window (deposits carried gold), a shop counter, and are the only place stat
points can be spent.

The fork's endless descent, its four dungeon themes and its upgrade shrine
are removed.

## Rooms

A sealed room is in one of four states.

1. **Unseen.** The door is shut. Nothing about the room is known.
2. **On hold.** You opened the door with Interact. Monsters stand at their
   posts and do nothing. A shimmering **Curtain** fills the doorway: you can
   see through it, and no attack, skill or monster passes it in either
   direction. The HUD shows a **room card**: each monster type, how many, and
   what each is weak to and resists, plus any hazards.
3. **Live.** You walked through the Curtain. Every door of the room locks,
   the monsters wake, and Clause announces it. Your four skills cannot be
   changed. You can still use your belt.
4. **Cleared.** The last monster died. Doors unlock for good, the room's
   Supply Crate opens, and you get 25% of your MP back.

**What prep is.** While a room is on hold you can:

- read the room card and choose your four skills for it;
- choose what is on your belt (see "Items");
- drink or use anything whose effect lasts a while;
- **lob placed items through the Curtain**, up to about 4 metres in. They do
  nothing until the room goes live. This is the one thing that passes the
  Curtain.

**Hazards.** The fork's traps stay, as office hazards themed to the floor
(its spike plates and swinging blades, renamed and remodelled). They are
listed on the room card, they are attack records like any other with a damage
type and a telegraph, and they hurt monsters as well as you, so luring a
monster into one is fair play.

**Unseen rooms are hidden.** The cut-away walls must not show a room's
contents before its door has been opened.

**Death.** You wake on the last cot you used on this floor, or the
starting safe room's if you have used none (Jake, 2026-12-24; it was always the
starting one). Entering a safe room is not enough: you have to use its cot. Gold and unopened Parcels
you were carrying are gone; banked gold is safe. The room you died in resets to
unseen with all its monsters back and your placed items gone. Cleared rooms
stay cleared. Items you used stay used. Levels, XP, stat points and the
keycard are kept.

## The contestant

**Stats** are Fine Print's five. Each starts at 5 plus the race's changes, and
a stat that starts at 8 or more teaches its skill when the contestant is made:

| Stat | Does |
|---|---|
| Brawn | Damage of basic attacks and Brawn skills |
| Reflex | Dodge costs less and recovers sooner; Reflex skill damage |
| Grit | Max Health and max Stamina; Grit skill damage |
| Smarts | Max MP; spell damage |
| Charm | Gold found and shop prices; damage of curses |

**Bars** use Fine Print's formulas: Health `30 + 6·Grit + 4·level`, MP
`10 + 4·Smarts + 2·level`, Stamina `10 + 4·Grit + 2·level`.

- **Health** does not come back on its own.
- **Stamina** pays for the dodge and for physical skills. It refills quickly
  after a short pause in spending. Basic attacks are free.
- **MP** pays for spells and never refills by itself. It comes back from
  clearing a room, from items, and from the cot.

**Levels.** Kills and room clears give XP. A level gives 3 stat points,
spent at a safe room and permanent once confirmed. Expect to finish the floor
around level 7.

**The light.** The house lights light every room the same and cast the
shadows. Braziers and the contestant's lantern, which is the fork's torch, are
drawn but light nothing. A room can be dark: there the house lights dim and
the lantern is the light and a second shadow caster. No room is dark yet. The
shop sells two upgrades to the lantern, which only show in the dark.

## Controls

| Action | Key |
|---|---|
| Move | WASD, relative to the screen |
| Aim | None. A swing or a cast goes the way the contestant faces. |
| Basic attack (3-hit combo) | J, F or the left mouse button. Held down, it keeps swinging |
| Dodge roll | Space |
| Skills | 1, 2, 3, 4 |
| Belt: restorative | Q |
| Belt: gadget | 5 |
| Interact | E |
| Prep panel (skills, lobbing) | Tab. Not while a room is live. |
| Pause | Esc |

A fight plays from the keyboard alone: the mouse aims nothing. A move key held
when a swing or a cast starts turns the contestant that way first. A circle
with a range, or a chain, lands on the nearest foe ahead: one in range and
within 60 degrees of the facing, chosen when the cast starts. With no such foe
it lands at its full range ahead.

## Combat

**Dodge.** The fork's roll: about a third of a second, invulnerable for most
of it. It now costs Stamina, so you get about three in a row from a starting
contestant. With no Stamina you cannot roll.

**Basic attack.** The fork's three-hit combo. It swings the way the contestant
faces, and each swing of a combo can turn. Its damage type is sharp. The third hit is heavy and
breaks a guard.

**Skills are data.** Each skill is one record:

- a cost in Stamina or MP, never both, and a cooldown;
- a wind-up, an active window and a recovery, in seconds. Spells root you
  during the wind-up; physical skills do not have to;
- a shape, from a fixed set: `arc`, `cone`, `dash`, `projectile`, `circle`
  (on the ground at a point), `chain`, `blink`, `self`;
- a list of effects: damage of a type scaled by a stat, a status for a number
  of seconds, a heal, knockback, an interrupt.

Monster attacks are records of the same kind, so one piece of code resolves
both, and anything a contestant can suffer a monster can too.

**Damage types** are Fine Print's six: blunt, sharp, fire, shock, toxic,
emotional. A monster takes 1.5× from a type it is weak to and 0.5× from one
it resists.

**Statuses**, timed in seconds, on monsters and contestants alike:

| Status | Effect |
|---|---|
| Burning | Fire damage each second. Ends if Soaked. |
| Soaked | Nothing by itself. Sets up combos. Ends Burning. |
| Poisoned | Toxic damage each second. |
| Bleeding | Sharp damage each second. |
| Stunned | Cannot move or act. |
| Demoralized | Deals 25% less damage. |
| Shielded | Absorbs a fixed amount of damage, then ends. |
| Hyped | Deals 25% more damage. |

**Combos.** When damage of a type lands on a target with a status, in this
order of priority. Names and multipliers are Fine Print's.

| Combo | Damage | On | Result |
|---|---|---|---|
| Conducted | shock | Soaked | ×1.5, and half of it jumps to every other Soaked target within 3 m that is not on the attacker's side |
| Steamed | fire | Soaked | ×0.75, ends Soaked, does not set Burning |
| Flare-Up | fire | Poisoned | ×1.4, ends Poisoned |
| Reopened | sharp | Bleeding | ×1.3 |
| Kicked While Down | blunt | Stunned | ×1.5 |
| Piling On | emotional | Demoralized | ×1.3 |
| Infected | toxic | Bleeding | also Poisons |

Combos hit the contestant too. Standing in your own rain next to a shock
attack is your problem.

**Telegraphs.** Every monster attack that does damage has a wind-up of at
least 0.4 seconds and draws its shape on the floor for that time.

### Starting skills

Fourteen, plus the basic attack. Level skills arrive on their own; stat
skills are learned when a stat reaches 8 or 12 and the points are confirmed,
or at creation if a race starts the stat there.

| Skill | Learned | Pays | Shape | Does |
|---|---|---|---|---|
| Pointy End | Level 1 | Stamina | dash | Lunge 3 m, sharp damage to the first thing hit |
| Walk It Off | Level 1 | MP | self | Heals over 4 seconds |
| Localized Weather | Level 2 | MP | circle | A rain cloud for 6 s. Everything under it is Soaked, you included |
| Make a Scene | Level 4 | Stamina | circle on self | Interrupts wind-ups nearby and Demoralizes; emotional |
| Cleave, Allegedly | Brawn 8 | Stamina | arc | A very wide sharp sweep with knockback |
| Summon Anvil | Brawn 12 | Stamina | circle | Lands after a delay shown by its shadow. Heavy blunt, Stuns |
| Shield Bash, No Shield | Grit 8 | Stamina | dash | Short charge, blunt, Stuns briefly, breaks a guard |
| Tectonic Stomp | Grit 12 | Stamina | circle on self | Blunt damage and a stagger all round |
| Cheap Shot | Reflex 8 | Stamina | arc | Fast, narrow, sharp. Extra from behind. Bleeds |
| Phase Step | Reflex 12 | MP | blink | Blink 5 m ahead, through monsters, not walls |
| Budget Fireball | Smarts 8 | MP | projectile | Bursts on impact. Fire, Burning |
| Secondhand Lightning | Smarts 12 | MP | chain | Shock to a target, then two more nearby |
| Strongly Worded Curse | Charm 8 | MP | cone | Emotional damage, Demoralizes |
| Vote of Confidence | Charm 12 | MP | self | Hyped for 8 seconds |

## Monsters of Floor 1

They stay on the floor, so they are office horrors. Names, weaknesses and
resistances are Fine Print's. Each reuses a behaviour the fork already has
where one fits.

| Monster | Weak / resists | Behaviour | Built from |
|---|---|---|---|
| Unpaid Intern | emotional / none | Packs of 3–4. Circle, dart in, retreat | the fork's rat |
| Reply-All Swarm | blunt / sharp | Splits in two the first time it is hit | the fork's slime |
| Possessed Shredder | shock / sharp | Armoured front that blocks light hits. A cone attack that Bleeds | the fork's skeleton guard |
| Feral Swivel Chair | blunt / emotional | Spins up, charges in a marked straight line, stuns itself on a wall | the fork's boss charge |
| Toner Wraith | fire / toxic, blunt | Keeps its distance. Lobs a cloud that lingers, Poisons, and dims your lantern | new: ranged |
| Motivational Poster | fire, sharp / emotional | Hangs on a wall and does not move. Hypes the monsters near it | new: stationary |

**Mini-boss, the Performance Review** (weak fire, resists emotional). Three
attacks in rotation: Needs Improvement (a cone, Demoralizes), Paper Trail (a
line that stays on the floor and Bleeds), Action Items (three circles dropped
on you in turn).

**Boss, the Regional Manager** (weak emotional, resists blunt). Circle Back
(a charge that returns along its line), Restructure (a ring that expands from
him and must be rolled through), Quarterly Targets (four marked circles
landing in turn), Delegate (summons two Interns). At half health he speeds
up, as the fork's bosses do.

## Items

Supplied by the show, so fantasy, sci-fi or sponsor goods. Found in Supply
Crates, dropped by monsters, bought at the shop counter.

| Item | Slot | Does |
|---|---|---|
| Potion of Adequacy | Restorative | Heals. Takes a moment to drink, and a hit interrupts it |
| Stim Injector | Restorative | Refills Stamina |
| Panacea, Store Brand | Restorative | Removes your statuses |
| Pocket Force Field | Gadget | Shielded |
| Refurbished Grenade | Gadget | Thrown. Blunt and fire in a circle |
| Explosive Rune, Misspelled | Placed | Fire burst when a monster steps on it |
| Warding Chalk | Placed | A line monsters will not cross for 10 s after the room goes live |
| Bottled Drizzle | Placed | A puddle that Soaks whatever stands in it for 20 s |
| Tonic of Mild Focus | Restorative | Restores MP |

Bottled Drizzle and Tonic of Mild Focus are new names and are proposals.

**The pack and the belt.** You carry at most 3 of each item. There is no
weight and no Manifest. The belt has two slots, Restorative (Q) and Gadget
(5), and each holds one kind of item at a time: pressing the key uses one of
that kind from the pack. You set both slots in the prep panel, and like
skills they are fixed once a room goes live. So a room where you expect to be
Poisoned is a room you walk into with Panacea on Q instead of a potion.
Placed items are not on the belt. They are lobbed from the prep panel before
the room goes live.

Gold is carried until banked.

## Screen

- **Before the floor:** Sign in, then Contestants on File, where you pick a
  contestant, with New Contestant beside it. The seed field and "Sign here",
  which starts the floor, are on Contestants on File.
- **HUD**, in one band along the bottom (since 2027-01-01): level and XP;
  Health, Stamina and MP bars; the five stats; the contestant's face; the four
  skills with cooldowns and key caps; both belt slots; gold carried and banked,
  slain, viewers and subscribers; how far the run has got. The map is over its
  right end. Elsewhere, and only when there is one: the room card, a boss bar,
  and a one-line strip for Clause.
- **Prep panel:** your known skills and the four slots; your pack and the two
  belt slots; your placed items and a click target for lobbing.
- **Safe room panel:** stat points, bank, shop.

Panels are clicked with the mouse, which the fork's HUD does not yet handle.
An open panel does not stop the clock. Only Pause does.
- **Death card** and **results card.**

**Look.** The fork's camera, lighting, cut-away walls and post-processing
stay. The stone dungeon becomes an office: carpet tile, partition walls,
desks, cubicles, plants, water coolers, copiers. Braziers and wall torches
become desk lamps, exit signs and failing fluorescent tubes. The hooded
adventurer becomes the contestant the player made: what they wear is their
look, their race shows, and they carry a sword and a lantern. Each monster gets
its own procedural model.

**Clause** speaks in one short line when a room goes live, on a combo, a
death, a level, a boss phase and the results. Lines are written into the
game; nothing calls an AI.

## Theme

Fine Print's rule applies. What stays on the floor is themed to the floor:
rooms, monsters, their attacks, their drops. What the contestant carries or
the show supplies is fantasy and sci-fi: skills, items, statuses. Systems and
screens are named for a magic-and-tech game show in Clause's contract voice.
The check for a new name: would it still make sense on Floor 4, in the
library?

A name is 26 characters at most, so the HUD and panels are laid out for that.
Fine Print's limit of 22 came from the width of its battle menu, and "Explosive
Rune, Misspelled" is 26.

Fine Print's theme guide is copied into this repo as
`docs/THEME.md`. It holds the naming rules and the voice rules for Clause.
Where it describes the turn-based game's screens or classes, this document
wins.

## The path to co-op

Co-op is not built. These rules are, and each has a test.

1. **Rules and pictures are separate.** Everything that decides an outcome
   lives under `src/core`, `src/game` and `src/world`, imports nothing from
   Three.js or the DOM, and runs in Node. The renderer, HUD and audio read
   state and listen to events. They never change state.
2. **Contestants are a list.** `game.contestants` holds one entry today.
   Each has an id, a name, a race, a look, an `Intent`, a body, stats, bars,
   a loadout and a belt. No rule refers to "the hero". Monsters choose a target
   through one function that takes the list. The camera follows the local
   contestant's id.
3. **All input is an Intent.** Move, aim point, attack, dodge, the four skill
   keys, both belt keys, interact, prep choices (skill and belt changes, a
   lob and its target) and safe-room actions (stat points, bank, shop, cot)
   are fields on the Intent, written once a tick. No rule
   reads the keyboard or mouse.
4. **The simulation is deterministic.** Fixed 60 Hz step. All randomness
   comes from generators seeded from the run seed. No `Math.random`, clock
   or frame time inside the rules. A test replays a recorded stream of
   Intents twice from the same seed and compares a hash of the state.
5. **State is plain data.** Rule state holds no 3D objects and no functions,
   so it can be hashed now and sent over a network later.

With those in place, co-op later is the Node server also running the same
rule modules, clients sending Intents and drawing what comes back. Two rules
would need a decision then and are noted in code where they live: a room
goes live when any contestant crosses, and Pause stops the clock.

## The fork's self-playing mode

The fork plays itself until a key is pressed. That stops being the default:
the game opens on the screens before the floor. The bot is kept as a test tool
behind `?ai=1`, taught enough of the new rules to open doors, walk in, fight with basic
attacks, skills off cooldown, dodges and potions. It does not need to play
well. It needs to never hang, so a soak test can run the floor unattended.

## Testing

- Unit tests in `node:test` for every rule, written first: skill
  resolution by shape, costs and cooldowns, each status, each combo, weak and
  resist, the room states, the Curtain, lobbing, death and reset, banking,
  levels and stat skills, target choice, determinism.
- The fork's unit tests are kept where the rule survives and deleted where it
  does not.
- The fork's browser tests are cut down to a small set driven through
  `window.__game`: sign in and reach the floor, open a door and read the card,
  go live and clear a room, die and wake on the cot, clear the floor with the bot.

## Order of work

Each stage ends with something playable.

1. **Foundation.** Rename and rebrand. Remove descent, themes, shrine and
   corridor packs. Split the hero's rules from its model, introduce the
   contestants list and the wider Intent, add the determinism test.
2. **Combat.** Bars, mouse aim, the skill system, statuses, combos, on the
   fork's test room against dummies.
3. **Rooms.** The four room states, the Curtain, the room card, the prep
   panel and lobbing, safe rooms, death, the bank.
4. **Floor 1.** The office look, the six monsters, the mini-boss and boss,
   items, the shop, levels, Clause and results.
5. **Bot, soak and tuning.**

## Left to the builder

Every number not given above: costs, cooldowns, damage, monster health,
ranges, XP, prices. Start from the fork's timings and tune by playing. Also
the shapes of the models, the generator's parameters, Clause's lines within
the voice rules, the file layout under `src`, and what happens to the fork's
old planning documents (suggested: move them under `docs/upstream/` and
credit the original in the README).
