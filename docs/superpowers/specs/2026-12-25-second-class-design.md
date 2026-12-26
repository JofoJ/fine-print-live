# A second class: design

2026-12-25. **Jake approved this design whole on 2026-12-25, with all three picks at the end.** Pieces 1 to 4 are being built first; he tries Countersigned before 5 and 6 are begun. **Jake's from the start:** a second class is signed for; Floors 1 to 9 stay as hard as they are; fun first; no long balancing; no mouse needed; eight classes belong to one race each. Floor 12 is from the brief. **All else was Claude's proposal**, names too.

## The signing

- On arriving at Floor 12 the Career Fair opens by itself for whoever has one class, titled **Further Obligations**. Clause: "One contract was meant to be enough. The Show has reviewed your survival and would like a second signature."
- **On offer:** every class open to your race but your own, 15 or 16, five to a page, keys to turn it. The first page has the best partner from each division. Five were enough for somebody who knew none; now the player may have one in mind.
- Each card adds a line on the pair, made from the records: "Its water soaks them. Your lightning likes that."
- Signed: "{name} is now a {class} as well. The first contract has not been told."
- **No first class?** The desk offers the usual five, then the second table. **Walked past?** Every later floor has the desk, and signing there gives all that is due. It opens by itself again on 15 and 18 only.

## What it gives

The second class gives its eight skills, signing bonus and day-one perk (but not that perk's change to maximum Health). It gives no promotion: that stays the first class's. The first class also keeps the outfit and foot ring; the second adds a sash and an outer ring in its colour. Weapons are gear, as now.

**No pair is a trap.** By level 51 some 150 points are spent, and a Brawn player's Smarts skills would do next to nothing. So the second class's skills read their own stat or the best one the first class's skills use, whichever is higher. They start at skill level 5. MP is no obstacle: levels alone give 112.

## Why a pair is more than sixteen skills

| Way | What the player feels | Cost |
|---|---|---|
| A. A status from one class raises the other's damage | Little: a number. The combos already link 241 of the 276 live pairs | Smallest |
| **B. Countersigned (pick)** | A rhythm: one contract, then the other | One rule, 24 short records, a glow and a sound |
| C. A ninth skill forged from both | The most spectacular | 552 generated skills to name, draw and make sane |

A skill of one contract leaves your hands glowing in its colour for 4 seconds. The next skill of the *other* is **Countersigned**: the first class's countersign lands with it, just before its own effects. That skill leaves its own glow, so alternating keeps it going. The bar swap is free, even in the middle of a cast, so with a class on each bar it plays as skill, swap, skill.

A countersign is one small record per class, made of effects the game has. Twenty-four make every pair, both ways round:

- *Tidecaller:* a splash that soaks. Forked Lightning then lands on wet targets, and is Conducted.
- *Bouncer:* drags them in. Firestorm then lands on a pile.
- *Cleric:* ground that heals you. Radiance, then a blink, leaves it where you come out.

It lands on the foe aimed at, or else round the caster; once a cast, never from an echo. General and gear skills take no part. One number, `COUNTERSIGN_WEIGHT`, scales them all. C can follow later as a prize.

## When it comes, and the level cap

**Skills come by floor entered, not by level:** two at signing, one each on 13 and 14, two on 15, one each on 16 and 17. Whoever fights everything and whoever runs past rooms get them on the same floor. A late signer, or a friend who joins, gets at once what that floor has given.

A level costs 30 × level XP, so level L takes 15 × L × (L − 1) in all. Measured: 44 on leaving Floor 9. Estimated from there:

| Level on leaving Floor | 10 | 11 | 12 | 14 | 16 | 18 |
|---|---|---|---|---|---|---|
| Fights everything, 5,460 XP a floor | 48 | 51 | 55 | 61 | 67 | 72 |
| The same, each floor paying 10% more | 48 | 52 | 56 | 64 | 73 | 83 |
| Half the XP all along | 34 | 36 | 39 | 43 | 47 | 51 |

Level 50 (36,750 XP) falls during Floor 11, and 60 (53,100) during Floor 14. **So the cap is 99**, which nobody should meet. Levels give what they do now: three points, bigger bars, a refill. XP earned at 50 is already kept, so nobody loses any by getting there first.

## Sixteen skills, eight keys

- Signing puts two skills on the last keys of the second bar. What they push out takes an empty key or stays known.
- A later skill takes an empty key, or a notice says "Tab, then 1 to 4": the panel opens with it in hand, and a number places it.
- The Skills tab groups by contract, and a new button, **Lay out by contract**, gives each class a bar. The keys are today's. Bars change anywhere but in a live fight, as now.

## The save and co-op

- One new sheet field, `second`: a class id or `null`. What it has taught is already in `sheet.skills`; entering or loading a floor adds what is due. Older worlds lack the field and read as `null`, with no new `SAVE_VERSION`. It adds a few hundred bytes a sheet at most (estimate; the limit is 64 KB from Floor 10).
- The content mark changes by itself with the new field, but **does not list the level cap**, and a sheet above the cap refuses the whole save. The cap goes into the mark. `way-back` needs the cap and the field **before** release, or a revert locks worlds out.
- Co-op: the same `signClass { cls }` command on the Intent, each at their own time; the wire does not change. The glow is `contestant.countersign { cls, time }`: plain data, hashed, not saved.

## What assumes one class (under `src/`)

| Where | What changes |
|---|---|
| `game/careers.js` 82, 124, 145 | Offer, keys, the "signed" refusal |
| `game/sheet.js` 13, 91, 205 | Cap, teaching, `sheetAtLevel` |
| `game/derive.js` 43, 66, 132, 147 | Stats, perks, Health; Temp's promotion would raise the whole second class 25% |
| `game/power.js` 22 | Which stat a skill reads |
| `game/casting.js` 49 | Countersigns. `cast.aim` is a foe for some shapes only (`attacks.js` 107) |
| `game/worldSave.js` 208, `contentMark.js` 23, `sim.js` 215, 499 | Save, mark, set-up, a new floor |
| `game/gearFit.js` 61, 116; `gearDrops.js` 50; `parcels.js` 129; `shop.js` 69 | Gear that suits either class |
| `game/gearPowers.js` 71, `botPerson.js` 75 | Nothing: they go by the first |
| `game/objective.js` 57, 124; `game.js` 173; `people.js` 142; `talk.js` 48 | Hint, state, talk |
| `render/contestantRig.js` 219; `contestantKit.js` 204; `skillFx.js` 96, 371 | Sash, ring, glow |
| `render/classFx.js` 413 | Colours a hit by the contestant's class, not the skill's |
| `render/hud/skillBar.js` 48; `shell/hudStrip.js` 74 | Lit keys, both names |
| `shell/fairCall.js` 20; `floorUi.js` 193; `resultsCard.js` 72; `finish.js` 21; `panels/kit.js` 67; `panels/sheetColumn.js` 20 | Second table, both names |
| `shell/panels/careers.js` 22, 62, 97; `classTree.js` 33, 41 | Pages; floors for levels |
| `shell/practiceContestant.js` 21, `reelBuilds.js` 137 | A second class to try |

## Testing the pairs

Of 600 ordered pairs, 552 are live (Dog Walker is not) and 496 can be signed for.

1. **All 552, every unit run, no fights:** sign, teach, derive, save, read back. Sixteen skills, each once; finite numbers; a pair line that fits.
2. **Each countersign with each skill shape:** lands once, first, in sight. The rule never asks who is paired, so this covers the pairs.
3. **A ring of 24 fights, every unit run:** each class once first, once second. The bot wins, casts from both, and countersigns.
4. **All 552 fights, by hand before release:** lists pairs under half or over twice the middle kill time; only those are touched. Its length is not measured.
5. **Floors 1 to 9:** runs recorded beforehand end with the same ticks, Health and drops. Two contestants signing on different ticks hash alike in Node and Safari's engine.

## Order of work

Each piece lands alone; 2 to 6 show nothing before Floor 12.

1. The cap, also in the mark. **Before Floor 11 goes live.**
2. `second` in the sheet, `derive`, the save and `way-back`.
3. Offer, signing, teaching by floor.
4. Countersigned, in the practice room. **If it is not fun there, stop.**
5. The table, Skills tab, HUD, look and sound.
6. Gear for either class; the 552 fights.

**The Floor 12 builder provides:** `fair: true`; a `careers` desk, with a villager at it, in the room contestants arrive in; monsters tuned for about level 51 with two new skills, yet beatable with one class. Floors 13 to 18 have the desk too.

## For Jake (all three picks approved)

1. **Is Countersigned how two classes work together?** Pick: yes, tried in the practice room first.
2. **All 15 or 16 classes on the table, or five again?** Pick: all; other races' classes stay shut.
3. **Is the second signature for good, like the first?** Pick: yes.
