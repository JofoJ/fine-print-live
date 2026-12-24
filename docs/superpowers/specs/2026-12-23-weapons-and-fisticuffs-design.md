# Weapons and Fisticuffs — design

Date: 2026-12-23. Status: approved by Jake, 2026-12-23.

Lines marked **(Jake)** are his decisions. Everything else is Claude's call
and can be overruled. The calls most worth checking are at the end.

"The systems design" is `2026-12-23-systems-and-floor-1-design.md`. "The
content plan" is `../plans/2026-12-23-contestants-and-content.md`. Where this
document and either of those differ, this one wins.

## Intent

**(Jake)** Contestants start with just their fists. Swords and other weapons
can be equipped, are used with the default attack, and raise its damage. Magic
weapons can be equipped for the default attack too. Fisticuffs is a skill that
levels up, so a contestant can make a melee build and equip things like brass
knuckles to amplify it.

So there are two ways to get better at the default attack. A weapon is strong
as soon as you hold it. Fists are weak at first and grow with use, and gear
made for fists multiplies what you have grown.

## Decisions already made

- **(Jake)** The first weapon is found on Floor 1.
- **(Jake)** A weapon changes the attack by its kind, not only its numbers.
- **(Jake)** Fisticuffs is a skill with levels, and fist weapons amplify it.
- From the systems design: gear changes only in a safe room or while a room is
  on hold. Nothing about a hit is random.

## Goals

1. A new contestant has empty hands and throws punches.
2. Five kinds of weapon that feel different to fight with.
3. Every weapon hits harder than untrained fists, for every race and any
   spread of stat points.
4. A trained puncher with fist weapons is as good a build as a sword. The
   measure is damage a second, under "Balance".
5. A player can start either build on Floor 1.

## Non-goals

- Levels for the other kinds. A sword gets better by finding a better sword.
- New moves, combos or perks at certain Fisticuffs levels.
- Two weapons at once, off-hand items, throwing a weapon, wear and repair.
- Swapping weapons during a fight.
- Finding the main game's Floor 2 and 3 weapons on Floor 1, other than the
  three named below.

## Anti-goals

- A weapon that is worse than bare hands for a contestant who has trained
  nothing.
- A fist build that is only a slower way to reach the same numbers: it is
  quicker and has to stand closer.
- An office joke on a weapon.

## Approaches

1. **By weapon kind. (Picked by Jake.)** Five kinds, each a set of three
   swings. A weapon names its kind and adds damage, a type and a stat. More
   tuning and animation than numbers alone, but a new weapon is one record.
2. **Numbers only.** One combo for everything. Quickest, but a hammer swings
   like a dagger.
3. **Every weapon unique.** The most variety, and 13 combos to tune, most of
   them for weapons Floor 1 does not have.

## Kinds

Every kind is a three-hit combo with a heavy third hit, as now. "Now" means
today's `BASIC_ATTACK`.

| Kind | Times | Reach | Shape | Knockback | Feel |
|---|---|---|---|---|---|
| Fists | now × 0.9 | 1.25 | arcs as now | now × 0.7 | quick, close |
| Blade | now | now | arcs as now | now | today's sword |
| Heavy | now × 1.4 | 1.65, third 1.85 | arcs × 1.25 wider | now × 1.6 | slow, wide, shoves |
| Spear | now × 1.1 | 2.2, third 2.4 | arcs × 0.45 as wide | now | long and narrow |
| Ranged | now × 1.1 | 7 | a projectile, speed 14, radius 0.2 | now × 0.5 | no step forward |

Fists, blades, heavies and spears are arcs, so a skeleton's guard stops them.
A ranged attack goes past a guard, as every projectile does.

## Damage

A swing's damage is the content plan's formula with one more factor:

`0.6, 0.6, 1.2 × (6 + 2 × stat + level) × weapon power × attack level factor`

Perks, weaknesses, Grit and statuses then apply as they do to any hit.

- **Stat.** Brawn, or for a magic weapon the better of Brawn and the stat it
  names, Smarts or Charm. The main game uses Brawn for all of them, which would
  leave most magic weapons no better than fists. Taking the better one means a
  strong contestant is never worse off for picking up a magic weapon, which is
  what makes goal 3 hold for everyone.
- **Power.** Bare hands are 1. Every weapon is more.
- **Attack level factor.** For fists it is Fisticuffs' level, below. For other
  kinds it is 5% for each level gear adds for the weapon's type, as already
  planned: a Whetstone Pendant helps a dagger.
- **Rounding** is once, at the end, as now.

## Fisticuffs

The basic attack with bare hands or a fist weapon. It replaces the shown name
"Flail". With any other weapon the attack is shown by the weapon's name.

- **Always known, never in a slot.** It is the attack button. It is not in the
  list of skills to slot, and a loadout that names it is refused.
- **Its level** is worked out from uses like every skill's:
  `min(10, 1 + floor(sqrt(uses / 4)))`.
- **A use** is a third hit that lands on at least one foe, with the fists kind,
  in a live room. It is one use however many it hits. Counting every punch
  would reach level 10 within a floor or two.
- **Each level adds 5%**, like every skill. A sword user finds better swords
  instead. It was 8% at first, which kept to "Balance" only at character level
  1: a multiplier gains more from stats than a weapon's flat bonus does.
- Gear that raises the type in hand, or this skill by id, adds levels to it, up
  to 10. This is the rule `derive` has already. So an Ember Charm (fire) helps
  the Gauntlets. No trinket in the game raises blunt yet, and none is added here.
- A level gained shows and sounds like any other skill's.
- Switching to a sword keeps the uses. They count again when the fists do.
- In data it keeps the main game's id, `attack`. Uses are in
  `sheet.skills.attack`, which must not make it a skill that can be slotted.

| Fisticuffs level | Third hits landed | Bare hands | Knuckles | Gauntlets |
|---|---|---|---|---|
| 1 | 0 | 10, 10, 20 | 12, 12, 23 | 14, 14, 29 |
| 4 | 36 | 12, 12, 23 | 13, 13, 27 | 16, 16, 33 |
| 5 | 64 | 12, 12, 24 | 14, 14, 28 | 17, 17, 34 |
| 10 | 324 | 15, 15, 30 | 17, 17, 34 | 21, 21, 41 |

These are for character level 1 with 5 in every stat before gear. The aim is
about level 4 after one Floor 1.

## Weapons

Two are new and belong to Live. They go in a hand-written file beside the
copied data, never in it.

| New weapon | Kind | Type | Stat | Power | Gives | Rarity, price |
|---|---|---|---|---|---|---|
| Knuckles, Mostly Brass (`brass_knuckles`) | fists | blunt | Brawn | 1.15 | Grit 1 | common, 30 |
| Gauntlets, Preheated (`preheated_gauntlets`) | fists | fire | Brawn | 1.25 | Brawn 1 | uncommon, 90 |

- Knuckles: "Assayed at sixty percent brass. The rest declined to be identified."
- Gauntlets: "Preheated for your comfort. Comfort is defined in a separate agreement."

Fist weapons multiply damage and do not add Fisticuffs levels, so they are
still worth wearing at level 10.

The main game's 13 keep their names, stats, types and prices. Live adds a
kind, a stat and a power. Hits are for level 1 with 5 in every stat before gear.

| Weapon | Kind | Type | Stat | Power | Hits |
|---|---|---|---|---|---|
| Dagger, Pre-Dulled | blade | sharp | Brawn | 1.15 | 13, 13, 26 |
| Club, Entry-Level | heavy | blunt | Brawn | 1.7 | 17, 17, 35 |
| Stun Baton, Unlicensed | blade | shock | Smarts | 1.25 | 16, 16, 32 |
| Low-Tide Staff | spear | blunt | Brawn | 1.25 | 13, 13, 26 |
| Ooze Sprayer, Leaky | ranged | toxic | Smarts | 1.1 | 13, 13, 25 |
| Sword, Still Warm | blade | fire | Brawn | 1.4 | 19, 19, 39 |
| Horn of Loud Opinions | ranged | emotional | Charm | 1.1 | 14, 14, 28 |
| Warhammer, Dented | heavy | blunt | Brawn | 2 | 28, 28, 55 |
| Spear, Shortened | spear | sharp | Brawn | 1.35 | 17, 17, 34 |
| Arc Lance, Recalled | spear | shock | Smarts | 1.5 | 21, 21, 41 |
| Wand of Mostly Fire | ranged | fire | Smarts | 1.35 | 19, 19, 37 |
| Tower Shield, Swung | heavy | blunt | Brawn | 2.1 | 26, 26, 53 |
| Sceptre of Applause | ranged | emotional | Charm | 1.6 | 22, 22, 44 |

A weapon's type sets weaknesses, resistances and combos, through the rules
that exist. It puts no status on its target by itself: a Stun Baton does shock
damage and does not Stun.

## Balance

Damage over a whole combo, for each unit of time a blade's combo takes, at
character level 1 with 5s before gear:

| | Rate | | Rate |
|---|---|---|---|
| Bare hands, Fisticuffs 1 | 19 | Dagger | 22 |
| Bare hands, 4 | 22 | Club | 21 |
| Bare hands, 10 | 27 | Stun Baton | 26 |
| Knuckles, 1 / 4 / 10 | 22 / 25 / 31 | Sword, Still Warm | 32 |
| Gauntlets, 1 / 4 / 10 | 26 / 30 / 38 | Warhammer | 33 |

What the numbers must keep true, however they are tuned, at every character
level from 1 to 10 and however many points go into the stat that is fought with:

- An untrained puncher with a fist weapon does about what a blade of the same
  rarity does. So choosing fists costs nothing at the start.
- Bare hands at level 10 are close to a rare sword: a little under it for a new
  contestant, and at most a tenth over it for a strong one.
- A fully trained puncher with fist weapons does more a second than any weapon
  in the game, by a tenth at least and a third at most. That is the pay for 324 landed combos
  and for standing closer than anyone else.

## On Floor 1

| Where | What |
|---|---|
| Cubicle Farm, Row B, the first fight with a crate | The knuckles, the dagger or the club. The run's seed picks |
| Shop | All three, at their price |
| Conference Room B, optional | The Gauntlets, Preheated |
| Records, Sub-Level, optional | The Stun Baton, Unlicensed |

Each is on top of what the crate already holds. So a build is never blocked
by the seed, and two of the three optional rooms pay a better weapon, one for
each build. Suggestions, the easiest, keeps only its usual crate. Parcels on
Floor 1 still give only trinkets. A weapon picked up goes to your gear and is
not put on for you.

The shop is built in stage 2 of the systems design, the ordinary crates in
stage 3 and the optional rooms in stage 4. Until each is built, its weapons are
tried in the practice room. Stage 2's plan sells items only, so selling weapons
needs a way to buy gear, not only a longer stock list.

## What the player sees

- **Empty hands** when nothing is worn: left, right, then a two-handed or
  overhead third. The arm that carries the torch still carries it; it jabs
  with the torch hand held back if a true left punch looks wrong.
- **A model in the hand** for the five Floor 1 weapons. The other ten show a
  plain model for their kind. It changes the moment the weapon does.
- **The sweep on the floor** matches the kind's real reach and width, and is
  tinted by the weapon's damage type. Fists and heavies have their own sound.
- **Gear panel:** the weapon's kind, type, stat and three hits, so two weapons
  can be compared. The skill list shows Fisticuffs' level at its top, marked
  as the attack.
- **Practice room address:** `gear=brass_knuckles`, as planned for all gear,
  and a new `fisticuffs=1…10` to start at a level. Nonsense is ignored.

## Constraints

- The five co-op rules in `CLAUDE.md`. The renderer reads which weapon is worn
  from state; no rule reads the renderer.
- No rule reads gear except through `derive`. `derive(sheet).attack` carries
  all that the swing needs.
- Everything that reads the constant `BASIC_ATTACK` today (the body, the bot,
  the effects, the HUD's state) reads the contestant's own three swings.
- A swing in progress when gear changes finishes as it began.
- Copied data is never edited by hand.

## Order of work

1. **Rules**, on the `contestants-and-content` branch. The kinds, damage and
   weapon records go into the content plan's Task 5, which has not been
   started: its `flailFor({ type, melee })` becomes the maker of a kind's
   swings. Fisticuffs' uses, level and refusal from slots go into its Task 8,
   whose rule "`attack` counts nothing" goes.
2. **Looks**: models, punches, sweep, sounds, the gear panel's lines and the
   practice room address. This waits for `accounts-and-contestants` to be
   merged, because that branch replaces the contestant's model, sword included.
3. **Shop**: buying gear, once stage 2 (`rooms-and-prep`) is merged. Its plan
   is being built now and is not changed by this work.
4. **Crates**: the table above is what the plans for stages 3 and 4 start from.
   Neither is written yet.

## Testing

- Each kind's times, reach and width.
- Every weapon hits harder than level 1 bare hands: for each starter race, and
  with twelve points in any one stat.
- The damage tables above, through the real swing, and the three statements
  under "Balance".
- Uses: a landed third hit is one; two foes at once is one; a miss, a first
  hit, a sword's third hit and a hit outside a live room are none.
- Fisticuffs cannot be slotted. Its uses survive a change to a sword and back.
- Changing weapon mid-swing. Two contestants with different weapons.
- Determinism with a weapon of each kind.
- In the browser: empty hands, then each Floor 1 weapon in the hand.

## Calls to check

1. **Only Fisticuffs levels up.** Swords improve by finding better ones.
2. **Only the third hit of a combo counts** towards a level.
3. **5% a level** for Fisticuffs, like other skills.
4. **A fully trained puncher out-damages every weapon**, by up to a third.
5. **Magic weapons use Smarts or Charm when that is better than Brawn**,
   unlike the main game.
6. **The two new weapons**, their names and lines.
7. **The shop sells weapons on Floor 1**, unlike the main game.

## Left to the builder

Exact times, arcs, steps forward and knockback within each kind's feel. The
power numbers, as long as goal 3 and "Balance" hold. Models, poses and sounds. Panel layout.
File layout.
