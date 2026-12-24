# The audience: viewers, subscribers and sponsors — design

**Status:** draft for Jake's approval. Nothing here is built.

This replaces the "Views" paragraph and the Sponsor Parcel milestones of
`2026-12-23-systems-and-floor-1-design.md`, and changes what the stairs do.
Lines marked **(Jake)** are Jake's words. Every other choice is Claude's, and
the ones worth checking are listed at the end.

## Intent

**(Jake)** A live viewer count that goes up when you are around more enemies,
dealing more damage or fighting a boss. A subscriber count that builds slowly
and unlocks perks. Charm makes it easier to turn viewers into subscribers.
Sponsors are separate: three at most, characters in their own right, who send
premium Parcels or particular items to the contestants they back.

*Fine Print* is a show, and today nobody is watching. This gives a fight a
second question. The first is "can I win this?" The second is "can I win it in
a way worth watching?"

## In one picture

```
 what is happening ──► VIEWERS ──► a highlight ──► SUBSCRIBERS ──► perks, for good
 (crowded, bossy,      live,        (kill, first,   only go up      and sponsor slots
  hard hits, danger)   up and down   combo...)                          │
                          │                                             ▼
                          └──────── what each one likes ──────► SPONSORS, 3 at most
                                                                items and Parcels
```

- **Viewers** are the multiplier. They rise and fall by the second.
- **Highlights** cash viewers in. The same kill is worth more in front of a
  bigger crowd.
- **Subscribers** are what you keep.
- **Sponsors** each want one particular kind of show.

So the best play is to build a crowd, then do something in front of it.

## Goals

1. You can feel the count move because of what you just did, without reading a
   rule.
2. Playing with style on Floor 1 earns about twice what playing plainly does.
   Playing plainly still gets a perk and a sponsor.
3. Charm is worth points to someone who never casts a Charm skill.
4. Two contestants who fight differently are courted by different sponsors.
5. A later floor adds sponsors and perks as records, not rules.

## Non-goals

- Chat, donations, or viewers who vote on what happens.
- Losing subscribers, or sponsors who walk out.
- Real people watching. The audience is part of the game's rules.

## Anti-goals

- **Stalling pays.** Leaving the last intern alive to farm the crowd must
  never beat killing it.
- **Dying pays.** A death is good television once, not a strategy.
- **A second job.** Nothing here asks to be managed during a fight.

## Approaches

1. **One counter that only climbs** (the main game's Views). Simple, but a
   kill is worth the same in an empty corridor as at the boss, and nothing
   moves live.
2. **Subscribers trickle in for every second watched.** It reads well, and it
   pays for stalling: the longer the fight, the more it earns.
3. **Viewers multiply, highlights convert.** Chosen. A room holds a limited
   number of highlights, so time earns nothing by itself, and the crowd still
   matters every second.

## Viewers

Each contestant has their own count. It chases a target, quickly up and slowly
down: most of the way up in about 1.5 seconds, most of the way down in about 6.

`target = (200 + 10% of subscribers) × (1 + stage + excitement) × viewer perks`

**Stage** is what is in front of the camera. It counts only in a live room.

| In a live room | Adds |
|---|---|
| The room is live | 0.5 |
| Each monster alive in it, up to eight | 0.25 |
| A rated room | 1 for each rank |
| The mini-boss | 3 |
| The boss | 6 |
| You are under 30% Health | 1.5 |

**Excitement** is what you just did. It halves every 5 seconds.

| You | Adds |
|---|---|
| Deal damage | damage ÷ (50 + 10 × your level) |
| Kill something | 0.5 |
| Overkill: a hit of at least twice the Health it had left | 0.75 |
| Set off a combo | 0.75 |
| Dodge through an attack that would have hit | 0.5 |
| Kill a kind of monster for the first time | 1 |

**Boredom.** With no hit given or taken for 8 seconds in a live room, the stage
counts for half until there is one. Out of a live room the count settles to its
resting number: the first bracket of the formula.

A monster that was sent in or split off counts towards the crowd, but killing
it is not a highlight. That is the Floor 1 design's rule for XP and drops.

## Subscribers

A highlight turns viewers into subscribers:

`gained = weight × viewers ÷ 1,000 × Charm`

The weights are the main game's Views numbers, already copied into
`content/copied/views.js`.

| Highlight | Weight | How often |
|---|---|---|
| A kill | 5 | each monster |
| The first of its kind | 25 | once each kind |
| An overkill | 10 | each monster |
| A combo | 15 | each combo, once on each monster |
| Clearing a room at 20% Health or less | 20 | once a room |
| Your death | 30 | once a room, however often you die there |

- **Charm** multiplies it by `1 + 8% × (Charm − 5)`, and never by less than
  half. The main game uses 4%. Twice that is what makes three points noticeable.
- **A room pays when it is cleared,** like XP and gold. Until then the HUD shows
  the number waiting. Dying in the room or leaving by Smoke Pellet loses it.
  A death's own subscribers are paid at once.
- **Subscribers never go down.**

### What a floor earns

Worked out from recordings of the bot playing the real office, with this
formula applied afterwards. Three seeds, main path only.

| Contestant | Subscribers from Floor 1 | Highest viewers |
|---|---|---|
| Plays plainly, Charm 5 | 442 to 475 | about 2,900 |
| Plays plainly, Charm 8 | 558 to 602 | about 3,000 |
| Showy, Charm 5 | 939 to 1,010 | about 3,500 |
| Showy, Charm 8 | 1,211 to 1,307 | about 3,800 |
| Plain, but at half the speed | 358 to 374 | about 2,500 |
| Plain, starting with 1,000 | 663 to 713 more | about 4,400 |

The crowd in one plain run peaked at about 850 in the first room, 1,600 at the
Performance Review and 3,000 at the Regional Manager.

**What these numbers are not.** The bot had twenty times normal Health, so
nobody was ever in danger. It sets off no combos: "showy" adds a combo on every
second monster, an overkill on every fourth kill and two close calls to the
recording. Dodges, rated rooms, deaths and people are not in it. They are a
starting point for tuning by play.

## Subscriber perks

At each milestone you choose **one of two**, at a cot, where stat points are
spent. The choice is permanent. A perk is a record read by `derive`, like a
race's or a trinket's.

| Subscribers | One | Or the other |
|---|---|---|
| 100 | **Loyalty Discount.** Shop prices are 10% lower | **Tip Jar, Enchanted.** 20% more gold |
| 400 | **Crowdfunded Vitality.** 8% more Health | **Educational Programming.** 10% more XP |
| 1,000 | **Advance Screening.** Read a room's card from outside its shut door | **Front-Row Seats.** 20% more viewers |
| 2,500 | **Walk-On Music.** Hasted for the first 5 seconds of a live room | **Bulk Mail.** Each Parcel holds one more item |
| 5,000 | **Renewed for a Season.** Once a floor, stand up at 30% Health instead of dying | **Superfan Supplies.** Your items are 20% stronger |

A plain Floor 1 reaches the second milestone and a showy one about the third.
The last two are for later floors, and are written now so the ladder has
somewhere to go.

## Sponsors

Three at most. A slot opens at **150, 500 and 1,500** subscribers. In a plain
run the first opens around the Copy Room, just before the Break Room, and the
second at the end of the floor.

**Being courted.** Every sponsor watches from the start and counts how often
you do the thing it likes. When a slot opens, the three most interested each
leave a contract at the mail slot. You sign one in any safe room, or none yet.
Ties go by the run's seed.

**Being backed.** Signing gets you one of the sponsor's items at once. From then
on each thing it likes adds **favor**: 1 for every 1,000 viewers watching, and
never less than 0.5 or more than 3. The first delivery takes 5 favor and each
one after takes 10.

**No farming.** A sponsor counts what it likes at most five times a room, both
for interest and for favor. Dodging one monster for ten minutes pleases nobody.

- Deliveries take turns: an item from the sponsor's shelf, then a **Sponsor
  Parcel**. Its first Parcel is Priority, its second Express, and the rest
  Certified. Each also holds something from the shelf.
- They go to your sealed Parcels, so they open at a mail slot and are lost if
  you die first.
- **Live drop.** Once a floor, each sponsor may throw you an item from its
  shelf in the middle of a fight. It happens when you fall under 30% Health with
  at least 1,500 viewers watching. One drop a room, at your feet, from the
  sponsor with the most favor.

**Dropping one.** You can end a contract in a safe room. That sponsor does not
come back for this contestant.

### The roster

Eight to begin with, all able to appear on Floor 1. Sponsors travel, so they
are fantasy and sci-fi, never office.

| Sponsor | Who | Likes | Shelf |
|---|---|---|---|
| **Grubb & Daughter, Potions** | Goblin alchemists. The daughter does the labels and most of the work | Highlights made under 30% Health | Potion of Adequacy, Sponsor's Recovery Gel |
| **Madame Ossuary** | A lich with a second-hand shop. Every item has one previous owner | Overkills | Summoning Circle, Whetstone Pendant |
| **The Kindly Void** | A hole in the universe with lovely manners. It worries about you | Taking a hit of 15% of your Health or more, and living | Gravity Marble, Borrowed Hourglass |
| **Vex Halloran, Retired** | Won an arena season nobody else survived. Has notes on your footwork | Dodging through an attack | Smoke Pellet, Pocket Force Field |
| **Brazen Choir Armaments** | Twelve enchanted cannons that sing in harmony and invoice separately | One hit for a third of a monster's Health | Refurbished Grenade, Explosive Rune |
| **The Duchess of Static** | Storm fae, old money. Has never touched a door handle | Combos | Pocket Thunderstorm, Leashed Rain Cloud |
| **Unit 7, Bulk Division** | A warehouse golem that cannot ship one of anything | Kills with three or more other monsters alive | Three Throwing Knives, two Canned Quagmires |
| **Murn, Tolls & Holdings** | A bridge troll who moved into finance | Clearing a room with 50 gold or more unbanked | 60 gold, Lucky Coin |

Murn is the odd one on purpose: he pays you to carry money you could lose.

Every shelf item is already in the copied catalog, so a sponsor needs no new
item. Offers and deliveries come with a line in Clause's voice, for example:
"The Kindly Void has expressed an interest in your continued existence. This is
new for it."

## The stairs lead to a safe room

**(Jake)** Going down the stairs puts you straight into a safe room for the
next floor: the easy time to open Parcels, level up and update your contestant.

- **Every floor starts with a safe room.** Floor 1's is the Lobby.
- Taking the stairs shows the results card, then puts you in
  **The Food Court, Entrance**: cot, mail slot, bank, shop and locker.
- **Unopened Parcels come with you.** The Regional Manager's Express Parcel is
  opened here.
- Bars are restored on arrival. Milestone choices, contracts, stat points and
  gear are all waiting.
- The stairs are one way. The door onward is shut: Floor 2 is under
  construction. The contestant is saved here, ready for the day it opens.
- The results card's restart goes with this. Playing Floor 1 again means a new
  contestant. Until the room is built, the card restarts the floor as it does now.

This adds one room of Floor 2 to a build that had none.

## Screen

```
                                                      1,284 ▲  viewers
                                                        168    subscribers  +22
                                                      [G] [V] [ ]  sponsors
```

- **Top right:** viewers, with an arrow while they climb or fall. Subscribers
  under them, with the number waiting on the room. Three sponsor crests, each
  filling as favor builds, and empty frames for slots not yet open.
- **A highlight** flashes its name by the count: "FIRST KILL +9".
- **When a room clears,** the waiting number counts into the total.
- **Sound:** a murmur that swells with the crowd, and a cheer for a highlight
  above 1,500 viewers. It follows the game's sound setting.
- **Notices** in Clause's voice for a milestone, a contract and a delivery, one
  at a time and never over the middle of a live room.
- **Mail panel:** contracts beside the Parcels. **Cot panel:** milestone picks.
- **Results card:** subscribers gained, highest viewers, sponsors signed.

## How it fits the code

- **Rules** in `src/game/audience.js`: a system stepped after rooms, with no
  Three.js or DOM. It listens to the events combat and rooms already send, as
  `RoomSystem` does. It rolls nothing except ties, from the run's seed.
- **Two events are missing.** A hit that a dodge avoided sends nothing today:
  `combat.hurt` returns early. The new event is for the dodge's own window only,
  not the moment of safety after being hurt, and counts once a dodge. And `hit`
  does not say how much was dealt past zero, which overkill needs.
- **Records** in `src/game/content/live/sponsors.js` and
  `src/game/content/live/subscriberPerks.js`, frozen and checked like the rest.
- **On the sheet, and saved:** `subscribers`, `subscriberPerks`, `sponsors`
  (a list of id, favor and deliveries made), `offers`, `interest` and `dropped`.
  `views` and the `sponsors` number go.
- **On the contestant, not saved:** viewers, excitement, and what is waiting on
  the room. All of it is in the state hash.
- **`viewsMult`** now multiplies viewers. The perks Showboat and Engagement and
  the Exposure knack say "Views" in their copied text, so each gets a Live line
  that says "viewers".
- **Co-op.** Every contestant in a live room shares its stage. Excitement,
  highlights, subscribers and sponsors belong to whoever did the thing.

## Testing

- The viewer target for each row of both tables, and the climb and fall.
- Each highlight pays once as often as its table says, scaled by viewers and
  Charm. A room lost pays nothing. A second death in a room pays nothing.
- **Stalling:** the same fight with a minute of waiting added earns no more.
- Each milestone offers its pair once, and a pick changes `derive`.
- Each sponsor's "likes" from real events, five a room at most; offers in order of interest; favor,
  the turns deliveries take, one live drop a room and one a floor; never a
  fourth sponsor.
- Two runs of the same Intents give the same hash. A saved sheet loads the same.
- Every name fits 26 characters and every shelf item exists.
- Two contestants in one room keep separate counts.

## Order of work

1. **Viewers and subscribers:** the two missing events, the rules, the HUD.
   Needs nothing from the unfinished branches. Ends with a count you can watch
   move on today's Floor 1.
2. **Perks and the stairs room.** Needs the character sheet in the game
   (stage 1) and the safe room panels (stage 2).
3. **Sponsors.** Needs the backpack and Parcels.
4. **Sound, Clause's lines and tuning** by play.

## Calls to check

1. **"Views" goes.** Viewers and subscribers replace it. Two counters are
   enough to follow.
2. **Subscribers never drop,** not even when you die.
3. **Perks are a choice of two,** not a fixed reward.
4. **You sign sponsors yourself** from up to three offers, and how you fight
   decides who offers.
5. **Sponsor deliveries can be lost** if you die before a mail slot.
6. **Live drops** reach you in the middle of a fight.
7. **The eight sponsors:** names, characters and tastes.
8. **The results card stays,** shown between the stairs and the safe room, but
   it no longer restarts the floor. Replaying Floor 1 takes a new contestant.

## Left to the builder

The exact numbers, once people have played it. Crests, layout and sounds.
Clause's lines, within `docs/THEME.md`. The look of the one Food Court room.
