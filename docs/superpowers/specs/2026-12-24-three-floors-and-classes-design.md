# Three floors and classes: the demo build — design

Date: 2026-12-24. Jake set the scope tonight and handed over the how. Lines marked **(Jake)** are his. Everything
else is the lead session's call and can be overruled.

It adds to `2026-12-23-systems-and-floor-1-design.md` ("the systems spec") and
`2026-12-23-audience-and-sponsors-design.md` ("the audience spec"). Where they differ, this wins. Plan 3
(`plans/2026-12-23-fine-print-live-03-rooms.md`) still says how rooms, items, death and safe rooms work.

## Intent

**(Jake)** The game is pitched to reviewers on 2026-12-24. He plays first, then they do. It should reach the third
floor, with class selection very similar in shape to the main game's. Class and race selection, good combat and
interesting playstyles are the highlight. **It being fun is what matters most.** Then floor content, and builds shaped
by how somebody likes to play: race, class, sponsors, perks, gear, Parcels and the shop.

## Decisions

- **(Jake)** Three floors tonight. Classes are signed for in the safe room below Floor 1, not at Floor 3.
- **(Jake)** Companions are put off. No Gary, and nothing that needs one.
- **(Jake)** Co-op is the long-term vision. Playing online with one other person is tonight's stretch goal.
- **(Jake)** Hosting on Render's free plan if two players work. Orlie is fine with it being online.
- Floor 2 is the main game's **Lido Deck**, the cruise ship *Non-Refundable*, not the older Food Court. The audience
  spec's "Food Court, Entrance" is its Guest Services. Floor 3 is **the Fairgrounds**.

## What a run is

1. **Pick a race** and a look on New Contestant.
2. **Floor 1, Orientation.** Ends at the Regional Manager, about level 7. Ten minutes or so.
3. **The stairs** show the results card, then put you in Floor 2's entrance, a safe room. There you sign for a class,
   spend points, open Parcels, change gear, shop, and sign a sponsor.
4. **Floor 2, the Lido Deck.** Ends at the Cruise Director, about level 11.
5. **Floor 3, the Fairgrounds.** Ends at the Ringmaster, about level 15. Then the last card: a verdict from Clause and
   the line that Floor 4 is with Legal.

Sheet, carried gold, banked gold, items, Parcels, perks and sponsors go down with you. Bars are full on arrival. Death
wakes you by the last cot you used on that floor, or in its starting safe room if you have used none.

## Classes

- **The offer** is the main game's `careerOffer.ts`, ported: from the points placed, the skills used and the habits
  counted, **five classes**: three that fit best, one sideways, and the one only your race can sign for, or a fourth
  fit. Each says why it was offered. The race does not change.
- Each card shows name, role, text, signing bonus, day-one perk, and its first two skills with their icons. Signing is
  permanent and asks once.
- **All 25 are copied; as many as can be are live, best first.** An offer never holds one that is not live. Every
  department needs at least two. Dog Walker needs companions and stays out.
- **The tree comes four levels sooner,** because signing does: skills at 1, 1, 8, 9, 11, 13, 15 and 18, promotion at 12.
- **What makes a class fun is that it plays differently in the hands.** A tank wants to be hit, a Phase Runner never
  stands still, a Duelist fishes for criticals, a Stunt Double lives at half Health. If two feel the same, change
  their shapes, times and cooldowns until they do not.
- A perk's turn-based effect gets a live meaning. The ones that matter most: `crit`, `speedMult` (cooldowns and
  walking), `opener`, `cheatDeath`, `partyLeech`, `perStatus`, `swing`, `echo`, `freeCast`, `loadout` (Temp's fifth
  slot is left out unless it is easy), `reach` (longer arcs), `startGauge` (Hastened as a room goes live), `guardMult`
  (a dodge leaves you Shielded for a moment), `statusTurns`.

## Floors

`src/world/floors/` holds one file for each drawn floor and `index.js`, with what they share taken out of
`src/world/office.js`. A floor is data: rows of marks, rooms, objects, a theme. Rooms are sealed and corridors empty, as
on Floor 1, so the main game's open maps become closed rooms with corridors between them. Each has an entrance safe room
with every station, one more safe room, five or six ordinary rooms, a mini-boss who drops the key, a boss, crates, signs
and people. Two floors must not look like one another from a screenshot: palette, floor tiles, walls, props, light.

Encounters, crates, people, signs and lines are the main game's (`packages/shared/src/maps/lidoDeck.ts`, `floor3.ts`,
`content/encounters.ts`), rewritten where a line describes the turn-based game.

Out: Floor 3's three stall games, the Rider and its secret door, Floor 2's stage act and courses, quests, companions.

## The demo

- **The Highlight Reel**, from the first screen and at `?reel=1`: start at any floor's entrance, or at any boss's door,
  as one of a few ready-made builds with levels, class, gear and items to match. No sign-in. For showing something in
  seconds.
- **For somebody new:** the first room teaches with short prompts (move, hit, dodge, a skill, the Curtain), shown once
  each. Floor 1's first two rooms are gentle.
- **Balance:** a contestant is fast to understand and fun at level 1. Ordinary rooms take 20 to 60 seconds, a mini-boss
  about 60, a boss 90 to 150. A new player who learns to dodge gets through Floor 1 with a death or two.

## Two players

Lockstep. The rules are deterministic and take only Intents, so each browser runs the whole game and a small relay on
the game's own server passes Intents, tick by tick. Every second they compare a hash of the state. No game rule runs on
the server yet; the same modules can run there later, which is the way to a server that decides.

## Not tonight

Saving a run's progress, companions, knacks, furniture lifting, achievements, quests, touch.

## Shared contracts

Names here are fixed, so that people can build against each other's work before it lands.

| What | Shape | Owner |
|---|---|---|
| Which floor | `createSim({ seed, contestant, floor = 1, map })`; `game.floorNumber`; `sim.goToFloor(n)`; event `floorChanged { floor, … }`. `map: 'generated'` stays for tests | floors |
| A floor | `FLOORS[n]` = `{ number, name, build({ seed }), theme, shop, gearFloor }` in `src/world/floors/index.js` | floors |
| Stations | kinds `cot`, `bank`, `shop`, `locker`, `mail`, `careers`. Interact emits `stationUsed { id, roomId, station }`. Every entrance has the first five; Floors 2 and 3 also have `careers` | floors place, rooms rule |
| Commands | `intent.command = { type, … }`, answered by `commandDone { id, type }` or `commandRejected { id, type, reason }`; plan 3's names, and those below. One table, `COMMANDS` in `src/game/commands.js`; each system adds its own from its own file | rooms |
| Pack | `addItem`, `spendItem`, `stowItem`, `takeItem` in `src/game/pack.js`; `sheet.items`, `sheet.locker`, `sheet.belt` | rooms |
| Gold | `sheet.gold` (carried) and `sheet.banked`, one purse each, not `game.gold` | rooms |
| Classes | `classOffer(sheet)` → `[{ cls, slot, reasons }]` in `src/game/careers.js`; command `signClass { cls }` at `careers`; event `classSigned { id, cls }` | classes |
| Parcels | `sheet.parcels: [{ id, tier, from }]`; `grantParcel(ctx, contestant, tier, from)` in `src/game/parcels.js`; command `openParcel { parcelId }` at `mail`; event `parcelOpened { id, parcelId, tier, contents }` | show |
| Perks | `sheet.subscribers`, `sheet.subscriberPerks`; command `pickPerk { perkId }` at `cot`; event `milestoneReached { id, at }` | show |
| Sponsors | `sheet.sponsors: [{ id, favor, deliveries }]`, `sheet.offers`; commands `signSponsor { sponsorId }`, `dropSponsor { sponsorId }` at `mail`; events `sponsorOffer`, `sponsorSigned`, `sponsorDelivery`, `liveDrop` | show |
| Panels | `src/shell/panels/`, one file each, reading state and writing commands. Panels never change state | screens |

## Order

1. Side by side: rooms (plan 3 tasks 4, 5, 8, 9, 11), classes, floors, monsters, screens (plan 3 tasks 7 and 12), show.
2. All on one branch, then play it, and tune what is not fun.
3. Two players. The Highlight Reel, first-room prompts, polish and sound beside it.
4. Host it.

## Testing

As the systems spec: rules in `node:test`, written first. A bot that finishes each floor. Determinism on each floor and
with a class signed. Every live class: each skill does what its text says, and the bot clears a room with it.
