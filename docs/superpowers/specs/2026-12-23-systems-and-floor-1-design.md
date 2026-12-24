# Systems and Floor 1 — design

Date: 2026-12-23. Status: approved by Jake, 2026-12-23.

Lines marked **(Jake)** are his decisions. Everything else is Claude's call
and can be overruled. The calls most worth checking are listed under "Calls to
check".

"The main game" is the turn-based Fine Print in the `DCC_RPG` repo. The
version read for this design is its `floor-welcome` worktree, the newest one.
"The Live design" is `2026-12-23-fine-print-live-design.md`.

## Intent

**(Jake)** The mechanics of Live should be similar to the main game's: skills,
items, Parcels and the rest. The end goal is a first floor that resembles the
main game's Floor 1 in the live format, and an architecture for races, skills,
classes and so on that matches the main game's.

Someone who knows the main game should walk onto this floor and recognize the
building, the monsters, the people in it and the things in their pockets. Then
they should have to dodge.

## Decisions already made

- **(Jake)** Floor 1 is the same office every run, not generated.
- **(Jake)** The build is "Systems plus Floor 1": the full rules for races,
  classes, skill levels, items, gear, perks and Parcels, with all race, class,
  item and gear data copied in; only what Floor 1 can reach is made live, plus
  one whole class to prove the class system works.
- **(Jake, from the Live design)** A separate codebase; the main game's repo
  is not touched. Single-player with a clear path to co-op. Going into a room
  requires prep. You can dodge. Three bars, four skill slots fixed once a room
  locks, skills with shapes, statuses in seconds, combos, weaknesses visible
  from the door.
- **(Jake)** The universe is fantasy and sci-fi. The office is only Floor 1.

## Goals

1. Floor 1, "Orientation", playable from the lobby to the stairs, with the
   main game's rooms, monsters, bosses, rated rooms, people, signs, crates and
   Gary.
2. A contestant is the main game's character sheet in shape: race, class,
   stats, level, skills with levels, items, gear, gold, Parcels, subscribers,
   achievements, companions. Numbers derived from it are worked out, never
   stored.
3. A skill, item, race, class, perk, piece of gear or monster is a record. A
   later floor is mostly new records and a map, not new rules.
4. Every record the player can get on Floor 1 does in Live what its text says.
5. One class plays from level 1 to 22 in the practice room.
6. The five co-op rules in `CLAUDE.md` still hold, with their tests.

## Non-goals

- Floors 2 and up, past the safe room the stairs lead to, and signing for a class. The main game signs classes at
  Floor 3's Career Fair, so no contestant on Floor 1 has one.
- Choosing any but the five starter races.
- Quests. The main game's start on Floor 2.
- Rows, the Manifest and carry weight, the floor countdown, Wayfinding levels,
  handbook briefings, Guard.
- Co-op and touch controls. Signing in, the look and the contestant screens,
  which the accounts design builds.
- Balance matching the main game's. The numbers start from its numbers and are
  tuned by playing.

## Anti-goals

- Reading this data from the main game's repo at build time or in the browser.
- A record that can be found on the floor and does nothing.
- A fight that dice decide. Position, timing and preparation do.
- An office joke on anything the contestant carries.
- The Live design's anti-goals: no standing still and pressing one button, no
  hit without a telegraph, no clearing a room from the corridor.

## Approaches

1. **Systems plus Floor 1. (Picked by Jake.)** All the rules and all the data,
   but live versions only of what the floor can reach, plus one class. Some of
   the work does not show on Floor 1.
2. **Floor 1 first.** Quickest to play. Contestants, saves and skills would
   probably be reworked at Floor 3, and the matching architecture would not
   exist yet.
3. **Everything first.** All 25 races, 25 classes and 200 class skills made
   live before the floor. The longest wait, tuning skills nobody can use.

## How the content gets here

Three layers, all under `src/game/content/`:

| Layer | What it is | Who writes it |
|---|---|---|
| `copied/` | The main game's records as plain JavaScript data: races, classes, departments, perks, knacks, skills, items, gear, monsters, Floor 1's encounters, Parcels, achievements, Views numbers, shop stock, Gary | A script. Never edited by hand |
| `live/` | What a record needs to work in real time: shape, times, cooldown, cost, and any correction to its text or name | By hand |
| `index.js` | Joins the two and freezes the result. The rest of the game reads only this | By hand |

- `scripts/copy-content.mjs <path to a main game checkout>` bundles the main
  game's content with esbuild, which Live already has, and writes `copied/`.
  It is run by hand and its output is committed. It only reads that checkout.
  It records the commit it read. Running it twice gives the same bytes.
- **Ids are the main game's**, even where they are old (`stapler` is Pointy
  End, `mallrat` is the Ratfolk), because records refer to each other by id.
  Live's fourteen skills change to those ids. No id is ever shown.
- **A record is live or it is not.** A skill, item or monster is live when
  `live/` has an entry for it. A perk, race, class or piece of gear is live
  when every rule and record it uses is. Parcels, drops, shops and crates give
  only live records; a weighted table leaves the others out. A test walks
  everything Floor 1 can give and fails on any record that is not live.
- A copied name over 26 characters gets a shorter one in `live/`. On Floor 1
  that is: Ring of Mild Everything; Left Earbud, Noise-Proof; Laminated
  Four-Leaf Clover; "Video:" in place of "Training Video:"; the achievement
  Finders, Keepers, Audited; and the speaker's name Desmond, in Hiding. These
  are proposals.
- A copied text that mentions turns, the gauge or rows is rewritten in `live/`.
  A test looks for those words in every live record.

## From turns to seconds

These rules turn a main-game effect into a live one. A `live/` entry may set
its own number where the rule plays badly.

| Main game | Live |
|---|---|
| `power` with a stat | `power × (6 + 2·stat + level) × skill level × 20 / (20 + target's Grit)`, then weak ×1.5 or resist ×0.5, statuses, perks, combo. The main game's formula, without its ±10% roll. Fixed amounts stay fixed |
| One turn of a status | 3 seconds |
| A chance to add a status | It always lands. The chance shortens it instead: seconds = turns × 3 × chance. Pointy End's 35% chance of 2 turns of Bleeding is about 2 seconds, every time |
| Gauge added to yourself or an ally | Hastened: at once, seconds come off every running cooldown. A full gauge is 5 seconds. Nothing lasts afterwards |
| Gauge taken from an enemy | Slowed: moves and winds up at 60% speed for a time. A full gauge is 10 seconds |
| Gauge taken from yourself | A longer recovery after the skill. A full gauge is 1 second |
| Damage over time, a share of max Health a turn | The same share every 3 seconds, dealt once a second. Bosses and mini-bosses take a third |
| `melee`, one enemy, all enemies | A shape: arc or dash, projectile or chain, a large circle or cone |
| One ally, all allies | You, and any companion within 4 m |
| Move to a row | Pull toward you, or push away |
| Percent dodge | A cheaper dodge: 4 points is 1 Stamina off |
| Taunted | Monsters in reach go for whoever taunted them |
| Steal, strip | As they are: a little gold once per target; ends Shielded and Hyped |

Neither is a status. Hastened is over the moment it happens and shows as a
flash on the skill bar. Slowed is a timer with a mark over the body; it starts
no combos and Panacea does not remove it. The three gauge numbers are
constants in one place and are the first things to tune.

**Statuses** are the main game's eleven. Live has eight; this adds:

| Status | In Live |
|---|---|
| Taunted | Must go for the one who taunted it |
| Flagged | Takes 25% more damage |
| Stuffed | After a restoring item, for 6 seconds: the next one restores half and restarts the time |

**Shielded** becomes the main game's: 30% less damage taken while it lasts.
Live's now absorbs a fixed amount. Copied records give it a time and no
amount.

**Combos** are the main game's eight, in its order. Live lacks Overdose: toxic
damage on a Poisoned target, ×1.3.

**Dice.** Perks that are a chance (a critical hit, a free cast) stay a chance,
from the seeded generator. Nothing else about a hit is random.

## The contestant

The record is the main game's `CharacterSheet` as plain data: `level`, `xp`,
`race`, `cls`, `stats`, `unspent`, `skills` (id to uses), `loadout`, `items`,
`locker`, `belt`, `gold`, `banked`, `parcels`, `gear`, `equipped`, `views`,
`sponsors`, `achievements`, `counters`, `seen`, `companions`. Current Health,
MP and Stamina stay on the body. `belt` and `locker` are Live's; `row`,
`shortList` and `wayfinding` are left out.

`derive(sheet)` returns everything worked out from it: stats with race, class
and gear counted, bar maximums, weak, resist, immune, dodge price, multipliers,
loadout size, skill levels. It is pure, and is called again when the sheet
changes. No rule reads race, class or gear except through it.

- **Levels.** `30 × level` XP to the next, 3 stat points each, spent in a safe
  room and permanent once confirmed. A new level refills all three bars, as in
  the main game. XP comes only from monsters, at the main game's numbers. The
  main path is worth 658 XP and ends at level 7; the three rated rooms add 475
  and end at level 9.
- **A room pays when it is cleared.** XP, gold, drops and the subscribers the fight
  earned are held by the room and paid together when its last monster dies, as
  the main game pays for a won fight. Dying in it or leaving by Smoke Pellet
  pays none of them, so a room that resets cannot be farmed. Drops fall where
  the monsters did. A death's own subscribers are paid at once.
- **Skill levels.** `min(10, 1 + floor(sqrt(uses / 4)))`, and each level adds
  5% to what the skill does. A cast counts as a use when it lands on something
  in a live room, once per cast. A self or ally skill counts when cast in a
  live room.
- **Learning.** At a level, at a stat of 8, 12, 16 or 20 with race counted and
  gear not, from a training video, from worn gear, or from a class. A new
  contestant knows what their starting stats teach.

### The general pool

Flail and 26 more. Skills Live already has keep their shape and feel.
Shapes and costs are Live's; what each does is the main game's.

| Skill | Learned | Shape in Live | Now in Live? |
|---|---|---|---|
| Flail | always | three-hit combo, **blunt** | yes, as sharp |
| Pointy End | level 1 | dash | yes |
| Walk It Off | level 1 | self, heals over 4 s | yes |
| Make a Scene | level 4 | circle on you: Taunts, interrupts, Shields you | yes, changes |
| Resurrection, Probably | level 7 | revives a downed companion within 4 m | new |
| Gravity Assist | Brawn 8 | leap and slam | new |
| Summon Anvil | Brawn 12 | delayed circle | yes |
| Cleave, Allegedly | Brawn 16 | wide arc, Bleeds | yes, at 8 |
| Meteor, Hand-Thrown | Brawn 20 | thrown in an arc, slow recovery | new |
| Shield Bash, No Shield | Grit 8 | short dash | yes |
| Second Wind | Grit 12 | self heal, paid in Stamina, in a live room only | new |
| Tectonic Stomp | Grit 16 | circle on you, Slows | yes, at 12 |
| Last One Standing | Grit 20 | heavy arc, Shields you | new |
| Cheap Shot | Reflex 8 | quick arc, Hastens | yes |
| Sudden Floor | Reflex 12 | a patch that Slows and hurts | new |
| Two-for-One Strike | Reflex 16 | two quick arcs | new |
| Before You Blink | Reflex 20 | dash through, Hastens | new |
| Budget Fireball | Smarts 8 | projectile | yes |
| Secondhand Lightning | Smarts 12 | chain | yes |
| Expired Potion | Smarts 16 | lobbed, small burst, Poisons | new |
| Uncontrolled Burn | Smarts 20 | large cone, Burning | new |
| Strongly Worded Curse | Charm 8 | cone | yes |
| Vote of Confidence | Charm 12 | self and companion: Shielded, Hastened | yes, as Hyped |
| Charm Offensive | Charm 16 | circle on you | new |
| Loophole | Charm 20 | single beam, Slows | new |
| Localized Weather | video | rain cloud | yes, at level 2 |
| Phase Step | video | blink, Shielded for a moment | yes, at Reflex 12 |

Second Wind is held to live rooms because Stamina comes back by itself: in a
corridor it would be free Health. Every other heal costs MP or an item.

Off-Key Battle Hymn, at level 10, cannot be reached on Floor 1 and is not
live.

The main game sells the two videos from Floor 2. Live already has both skills
and Floor 1 needs a source of Soaked, so Floor 1's break room shop sells both,
at the main game's 120 gold. This is the one place the floor's stock differs.

### Races

All 25 are copied. The five starters are live, with the perks as the accounts
design translates them (Load-Bearing, Swamp Gut, Drawn to the Light, Read the
Terms, Five-Finger Discount). With XP, a shop, and monsters that deal toxic
damage and Bleed, all five now do something on the floor, so no race card
needs the accounts design's "not yet in effect" line.

Each starter's knack is live too:

| Race | Knack | In Live |
|---|---|---|
| Human | Map Awareness | A corner map of corridors walked and rooms entered |
| Ratfolk | Nose for a Bargain | An arrow at the screen's edge to the nearest unopened crate |
| Gargoyle | Lookout | Arrows to monsters off screen, in a room on hold or live only |
| Mothfolk | Porch Light | An arrow to the nearest safe room |
| Bog Goblin | Dumpster Buffet | Some cleared rooms turn up an extra snack, at the main game's chance |

"Video: You Are Here", a rare Parcel roll, gives anyone the corner map.

### Classes

All 25 classes, five departments, 200 skills and the class perks are copied.
The rules are whole: a class adds stats, a perk from day one, a promotion perk
at level 16, and eight skills at levels 1, 1, 12, 13, 15, 17, 19 and 22; some
are open only to three races.

**The proof class is the Electrician.** Its eight skills use damage, Stun,
Slow, Hasten, cleanse, strip, hitting everyone and hurting yourself, and its
two perks change damage and combo spread. It is open to every race and works
alone. All of it is live.

A player cannot sign for it. It is reached in the practice room:
`?fixture=test-room&race=human&class=electrician&level=22`.

### Perks

A perk is a set of numbers `derive` or a combat rule reads. The main game has
about fifty kinds. **Live now** are the ones Floor 1 and the Electrician use:
`resist`, `weak`, `immune`, `priceMult`, `xpMult`, `dodge`, `dealt`,
`spreadMult`, plus every kind that is a plain multiplier on something Live
already works out (`viewsMult`, `healMult`, `hpMult`, `mpMult`, `goldMult`,
`dotMult`, `comboMult`, `itemMult`, `aoeMult`). A fifth skill slot, the main
game's `loadout`, is not: it needs a key and a place on the bar.

The rest are copied and not live. A perk that uses one is not live either, so
nothing can hand it out. The class or race that needs a kind builds it. The
shape is fixed now: a perk never names a skill, a class or a race.

### Gear

Six slots: weapon, head, body, feet and two trinkets. Rarity common to epic.
Gear adds stats, bars, a perk, skill levels or a skill, and a weapon changes
what Flail is. All the rules are live. Floor 1's gear is its 15 trinkets, as
in the main game, and weapons, which are found here too, by
`2026-12-23-weapons-and-fisticuffs-design.md`. The head, body and feet slots
are shown and stay empty on this floor. Gear is changed in a safe room or while
a room is on hold, and is fixed once a room is live.

## Items

All 66 are copied; the 49 Floor 1 can give are live, plus the two videos.

| Kind | Count | How it is used |
|---|---|---|
| Restorative | 17 | Belt, Q. Drunk or applied over a moment; a hit interrupts it |
| Gadget | 16 | Belt, 5. Thrown ahead, or on yourself |
| Placed | 8 | Lobbed through the Curtain from the prep panel, while a room is on hold. Nowhere else |
| Furniture | 6 | Lifted, carried and thrown. See below |
| Key or video | 4 | Toner Cartridge; the three videos, watched in a safe room |

- **Restorative:** Stale Bagel, Off-Brand Energy Drink, Sponsored Vigor Tonic,
  Smelling Salts, Potion of Adequacy, Tonic of Vague Focus, Elixir of
  Gumption, Panacea, Fan Mail, Canned Applause, Sponsor's Recovery Gel,
  Healing Mist Canister, Decontamination Mist, Stim Injector, Halftime Orange
  Slices, Faux Phoenix Feather, Borrowed Hourglass.
- **Gadget:** Motivational Mug, Pocket Force Field, Smoke Pellet, Throwing
  Knife Set, Unlabeled Green Vial, Hate Mail, Canned Quagmire, Stun Dart,
  Bottled Dragon Sneeze, Pocket Thunderstorm, Refurbished Grenade, T-Shirt
  Cannon, Flashbang, Gravity Marble, Meteor (Travel Size), Heavy-Duty Hole
  Punch.
- **Placed:** Explosive Rune, Stasis Plate, Bottled Puddle, Decoy Hologram,
  Warding Chalk, Summoning Circle, Fruit Basket, War Banner.

These names replace two the Live design proposed: Tonic of Mild Focus is the
main game's Tonic of Vague Focus, and Bottled Drizzle is its Bottled Puddle.

**Items that needed a live meaning:**

- **Revives** (Smelling Salts, Faux Phoenix Feather). Used beside a downed
  companion, it stands them up. If one is on the belt when you would go down,
  it is used up and you stand with that share of your Health, once per room.
- **Smoke Pellet.** Backs you out through the Curtain. The room goes back to
  on hold with its monsters whole. It does not work in a rated or boss room.
- **Summoning Circle.** The monster that steps on it drags every monster
  within 8 m to it.
- **Timed placed items** start their time when the room goes live. A placed
  item belongs to the room until used or the room resets.
- **Stat needs** (a Stun Dart wants Reflex 7) are kept, with gear counted.

**The pack.** At most 3 of each item. Anything over goes to the locker, which
holds any number and opens in every safe room. There is no weight. A new
contestant has the main game's 2 Stale Bagels, 1 Smelling Salts and 1 Stasis
Plate.

**Furniture.** The floor's ten loose pieces (Stacking Chairs, Fake Ficuses,
Water Cooler Jugs, a Mini Fridge, a Shredding Bin, a Boardroom Table) can be
lifted if you can manage the weight, at 10 lb per Brawn. You carry one in your
hands: you walk slower, and cannot attack or cast. The Boardroom Table weighs
600 lb, which nobody on this floor can lift. That is the main game's joke and
it stays, as solid cover in Executive Wing, South, and as the one named
exception in the test that everything reachable is live. Attack throws it for the
main game's damage. Interact sets it down, and set down in a room it blocks
monsters for its time, then breaks. It passes the Curtain only with you.

## Parcels

The main game's, number for number: six tiers, a gold range, one to four item
rolls from that tier's table, a chance of a piece of gear and its rarity odds.

- A Parcel is held sealed, up to 30. It opens only at a mail slot, in a safe
  room, with a short opening moment that shows each thing inside.
- **Unopened Parcels are lost when you die**, as in the main game.
- They come from the mini-boss (Priority), the boss (Express), rated rooms
  (rank 1 pays Priority, rank 2 Certified), two crates, the boss's gift basket,
  achievements and sponsors.
- With the floor given, a Floor 1 Parcel's gear is trinkets only, whatever
  other gear has `floor: 1`.

**The audience** is no longer the main game's Views. Jake asked on 2026-12-23
for live viewers, subscribers and up to three sponsors who are characters. The
rules, and the safe room the stairs lead to, are in
`2026-12-23-audience-and-sponsors-design.md`.

**Achievements** are copied, each paying its Parcel once. The ones that count
something Live does not have (Guards, a party's ready check, being carried)
are not live. "A fight" means a sealed room.

## The floor

The main game's Orientation, rebuilt as rooms you can seal. It keeps its walking
order and what is beside what. Corridors hold no monsters and are where you
prepare, so the main game's open areas become closed rooms with corridor
between them.

```
 LOBBY ──── CUBICLE FARM ──── CUBICLE FARM ──┬── [SUGGESTIONS]
 (safe)        ROW A             ROW B       │      rank 1
                                             │
            [CONFERENCE] ─┬─ COPY ROOM ──── OPEN PLAN
              ROOM B      │    + Gary
              rank 1      │
                          │
 BREAK ROOM ──────────── hall ──┬───────── EXECUTIVE ──── EXECUTIVE
 (safe)                         │          WING, SOUTH    WING, NORTH
                           [RECORDS,                          │
                            SUB-LEVEL]               THE PERFORMANCE REVIEW
                             rank 2                           │ keycard
                                                        CORNER OFFICE ── stairs
```

Every line is a corridor. A room in brackets is optional.

| Room | Kind | Monsters | Crate |
|---|---|---|---|
| Entrance Lobby | safe | | yes |
| Cubicle Farm, Row A | sealed | 3 Unpaid Interns | |
| Cubicle Farm, Row B | sealed | 3 Unpaid Interns, 1 Motivational Poster | yes |
| Suggestions | rank 1 | The Suggestion Box | yes |
| Open Plan | sealed | 2 Reply-All Swarms, 2 Interns, 1 Poster | |
| Copy Room | sealed | Possessed Shredder, Feral Swivel Chair | Toner Cartridge |
| Conference Room B | rank 1 | The Fun Coordinator, 2 Icebreakers | yes |
| Break Room | safe | | |
| Records, Sub-Level | rank 2 | The Auditor, 2 Discrepancies. Dark | yes |
| Executive Wing, South | sealed | Shredder, Chair, Toner Wraith | yes |
| Executive Wing, North | sealed | Toner Wraith, 2 Reply-All Swarms | |
| The Performance Review | mini-boss | The Performance Review | drops the Executive Keycard |
| Corner Office | boss | The Regional Manager, 2 Executive Assistants | Executive Gift Basket |

- The rooms' states, the Curtain, the room card, lobbing, death and reset are
  the Live design's, unchanged. Rated rooms show their rank and what they pay
  on the card. A crate opens only once its room is cleared, and holds what the
  main game's holds.
- **What the seed changes:** drops, Parcels, what monsters choose to do, and
  which posts they start at. Who is in a room does not change.
- **Hazards.** The Live design keeps the fork's spike plates and swinging
  blades, renamed for the office. Two rooms have them: the Copy Room has a
  blade and Executive Wing, South has plates. They become attack records like
  any other, are on the room card, and hurt monsters too. The code that puts
  one of each on every floor goes.
- **Records is dark.** It is the floor's only dark room, which the lighting
  already supports. The Live design's lantern upgrades are not sold.
- **People and signs** are where the main game has them, near enough: Dot in
  the lobby, Desmond by the Copy Room, the Vending Machine in the Break Room, a
  Temp outside the Performance Review, five notices. Interact shows their lines
  one at a time. The clock keeps running. A line that describes the turn-based
  game is rewritten.
- **Safe rooms** have the cot, bank window, shop counter, mail slot and locker,
  each at its own spot on the wall. Stat points and gear are set at the cot.
- **The shop** sells the main game's four Floor 1 items and the two videos. It
  buys items and gear at 40%. Prices move 1% per point of Charm from 5.
- **The map is authored** as rows of characters with a list of objects, the
  way the main game writes its own, and feeds the same layout, collision and
  navigation code the generator feeds. The generator stays for tests until
  nothing uses it, then goes.

## Monsters

Fourteen kinds. Name, text, Health, stats, level, XP, gold, drops, weak and
resist are copied. Their attacks become records like a skill's, drawn on the
floor for at least 0.4 seconds first. The Live design's behaviours stand for
the first six; this adds each one's second move and the rest.

| Monster | Moves in Live |
|---|---|
| Unpaid Intern | Paper Cut: darts in, short arc. Fetch Coffee: runs to a hurt monster and heals it, if not interrupted |
| Motivational Poster | Synergy: a line across the room, Demoralizes. Hang In There: Shields itself and monsters near it |
| Reply-All Swarm | Notify: small pulses. Per My Last Email: a homing envelope, Slows. Splits in two when first hit |
| Possessed Shredder | Shred: cone, Bleeds. Confetti: a ring around it |
| Feral Swivel Chair | Spin, then Ram: a straight charge; stuns itself on a wall |
| Toner Wraith | Toner Cloud: lingers, Poisons, and is hard to see through. Low Ink Warning: a bolt |
| Executive Assistant | Please Hold: a short grab, Stuns. Schedule Conflict: two lines that cross |
| The Suggestion Box | Noted: a wide cone, Demoralizes. Mind the Slot: a lunging bite, Bleeds |
| Icebreaker | Two Truths and a Lie: three marked circles, one of them harmless and drawn differently |
| The Fun Coordinator | Team Spirit: a ring that expands. Trust Fall: marks you, then lands there |
| Discrepancy | Rounding Error: a slow orb, Poisons |
| The Auditor | Itemized Deductions: a fan of lines, Bleeds. Findings: a heavy beam. Red Flag: marks and Slows you. Reconcile: heals a Discrepancy, can be interrupted |
| The Performance Review | Needs Improvement, Paper Trail, Action Items, as in the Live design |
| The Regional Manager | Circle Back, Restructure, Quarterly Targets, Delegate, as in the Live design |

Delegate heals a standing Assistant. With none standing it sends in two
Interns, at most twice a fight. Monsters sent in or split off pay no XP, gold,
drops or subscribers.

## Gary

**The first companion**, as in the main game. He is in the Copy Room, which has
to be cleared to reach him. He joins for the Toner Cartridge from that room's
crate, or for a Charm of 8.

- A companion is a combatant on your side with a record, a level, bars and
  skills. He joins at your level and earns what you earn.
- He follows you, goes through the Curtain with you, and fights by himself with
  his five skills, which cost him MP or Stamina and have cooldowns. His MP comes
  back as yours does, so his heal is not free. He casts only in a live room. You give him no orders. Monsters choose between
  you through the one targeting function.
- At 0 Health he is down, not gone. A revive stands him up; otherwise he stands
  at 30% when the room is cleared. The cot restores him. If you go down, the
  room is lost whether or not he is standing.
- He can wear one trinket.
- Sheets hold any number of companions and field up to two, as in the main
  game. Floor 1 has one.

## Screen

Added to the Live design's HUD and panels, in its style:

- **HUD:** viewers, subscribers, sponsors, sealed Parcels held, Gary's Health, the corner map or arrow a
  knack gives, a mark for Slowed.
- **Prep panel:** each skill's level; gear.
- **Safe room panels:** stat points and gear (cot), bank, shop with selling,
  mail, locker.
- **A line of text** at the bottom for people and signs.
- **Notices** in Clause's voice for a level, a skill learned, an achievement
  and a Sponsor Parcel, one at a time and never over the middle of the screen
  while a room is live.
- **Results card:** adds level, subscribers, achievements and rated rooms cleared.

Clause's lines, item text and achievement text are the main game's where they
fit, and new within the voice rules where they do not.

## What this changes in other documents

- **The Live design** is replaced where the two differ: its non-goals (races,
  classes, companions, Parcels, gear, trinkets, Views, achievements), "The
  floor", "Starting skills", "Items", "Shielded", the basic attack's damage
  type, XP for clearing a room, and stages 3 to 5 of its order of work. Its
  "Rooms", controls, combat rules, look, theme and co-op rules stand.
- **The accounts design** is approved and is built first. This work starts from
  what it leaves: `createSim({ seed, contestant })`, immunity, the dodge
  discount, skills from starting stats, the look and the model. Two things
  change there. The five races it writes by hand are replaced by the copied
  ones, behind the same functions. The "not yet in effect" line on its race
  cards goes, and the cards show the knack.
- `CLAUDE.md`'s 26-character rule and five co-op rules are unchanged.

**Saving.** The sheet and the floor's progress (seed, rooms cleared, crates
opened, furniture moved, who has joined, the last safe room) are plain data and
save as one JSON object, in the place the accounts design left for it. The page
saves when a room is cleared and when you leave a safe room's panel. Coming
back puts you at the last safe room's cot. The server checks the shape and size
of what it is sent, not whether it was earned: the game runs in the player's
browser, and only co-op's server could know. A guest saves nothing.

## Constraints

- Plain JavaScript ES modules, no new runtime dependency, one built HTML file.
- `src/game/content/` is rules code: it must pass the purity test, and copied
  data holds no functions.
- `combat.hurt` stays the only way to lose Health.
- Several sessions work in this checkout. This starts from a branch of its own,
  in a worktree, cut after the accounts work is merged into `floor-1`. The two
  designs above are edited in its first stage.

## Testing

`node:test`, written first:

- The copy: with a main game checkout at the recorded commit, running it gives
  what is committed (skipped when there is none); every id a record refers to
  exists; every reachable record is live; names fit; no live text mentions
  turns.
- `derive`: each starter race, the Electrician before and after 16, each
  Floor 1 trinket, and all of them together.
- Every live skill and item does what its record says, by effect kind.
- Each conversion rule, the three new statuses, Overdose, Shielded.
- Levels, skill levels, learning, points, the locker, selling.
- Parcels: contents by tier from a fixed seed, only live contents, opened only
  at a mail slot, lost on death. The audience, as its own design says.
- Room states, the Curtain, lobbing, placed items, hazards, death and reset,
  escape, revives. A room pays once, and only when cleared.
- Saving: a sheet and floor saved, loaded and played on hash the same as one
  never saved; a damaged save is refused and says so.
- The map: every room can be reached, every object stands somewhere you can
  stand beside, the keycard opens the office.
- Gary: both ways of joining, targeting, going down and standing up.
- Determinism with a race, a class, gear, a companion and a Parcel opened.

Playwright: lobby to a cleared Row A; die and wake; open a Parcel; recruit
Gary; the bot clears the floor.

## Order of work

Each stage gets its own plan and ends with something to play.

1. **Contestants and content.** The copy, the join, the sheet and `derive`,
   conversion rules, statuses, the general pool, levels, races, gear, perks and
   the Electrician. Ends in the practice room with any starter race, or an
   Electrician at any level.
2. **Rooms and prep.** Room states, the Curtain, the card, the prep panel, the
   belt, all 49 items, placed items, safe rooms, bank, shop, locker, death.
   Ends with a small floor of plain rooms you prepare for and clear.
3. **The office.** The map, the office look, the ordinary monsters, hazards,
   crates, furniture, people and signs, knacks. Ends with a walk from the lobby to the
   Performance Review's door.
4. **The show.** Parcels, the audience and its sponsors, achievements, Gary, the rated rooms, the
   Performance Review, the Regional Manager, Clause, the results card, saving.
   Ends with the whole floor, and finding it where you left it.
5. **Bot, soak and tuning.**

## Calls to check

The ones most likely to be felt in play:

1. **Shielded cuts damage by 30%** instead of absorbing an amount, to match.
2. **Flail is blunt**, not sharp, to match. A weapon will change it.
3. **Skills move to the main game's thresholds**, so Cleave and Tectonic Stomp
   come later, and Localized Weather and Phase Step are bought as videos.
4. **Statuses always land, for a shorter time**, in place of a chance.
5. **You can lift and throw furniture.**
6. **A revive on your belt saves you once per room.**
7. **Unopened Parcels are lost when you die.**
8. **The Electrician** is the proof class.
9. **Rooms pay on clearing**, not kill by kill.
10. **Progress saves to the account**, which the accounts design left for later.

## Left to the builder

Costs, cooldowns, times, ranges and shapes' sizes. How far Health and damage
move from the copied numbers. The exact map within the diagram, and room
sizes. Monster behaviour between attacks. Gary's choices. Models, sounds and
panel layout. File layout inside the folders named here. Clause's new lines.
Which copied achievements have a live meaning, by the rule given.
