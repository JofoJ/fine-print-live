# The audience: viewers, subscribers and sponsors — design

**Status:** approved by Jake on 2026-12-23, with "The climb" added from what he
said then.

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

### The climb

**(Jake)** Think of it as close to a roguelike, but not the same. You make a
contestant on Floor 1 and try to get all the way out, through **Floor 18**,
building up their skills, following and style of play as you go. Progress comes
in the safe rooms on each floor. Death sends you back to the floor's starting
safe room and costs the gold and Parcels you were holding. Sponsors change how
you play, and a new contestant can take different ones for a different run.

So three things must hold: the numbers have to last 18 floors, a death must
never cost subscribers, perks or sponsors, and two playthroughs must not be
offered the same sponsors.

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
2. Playing with style on Floor 1 earns clearly more than playing plainly does.
   Playing plainly still gets a perk and a sponsor.
3. Charm is worth points to someone who never casts a Charm skill.
4. A sponsor gives you a reason to fight differently, and a new contestant is
   offered different ones.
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

`target = (200 + 5 × √subscribers) × (1 + stage + excitement) × viewer perks`

The square root is what lets this last 18 floors. Taking a share of subscribers
instead makes them grow on themselves, into the millions.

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

Measured in the built game: the bot plays the main path of the real office.

| Contestant | Subscribers from Floor 1 | Highest viewers |
|---|---|---|
| Charm 5, seven seeds | 747 to 912 | 3,900 to 4,400 |
| Charm 8, two seeds | 1,003 and 1,038 | 4,200 to 4,400 |
| Charm 12, one seed | 1,312 | 4,700 |
| Charm 5, starting with 1,000, two seeds | 1,094 and 1,132 more | 5,300 to 5,600 |

In one run the crowd peaked at about 1,050 in the first room, 2,500 at the
Performance Review and 4,300 at the Regional Manager. Nearly half the bot's
kills were overkills.

**What these numbers are not.** The bot had twenty times normal Health, so
nobody was ever in danger. It sets off no combos and visits no rated rooms, and
no person has played it yet. Adding combos and close calls to recordings of the
bot suggested about 500 more for a showy contestant.

If every floor paid like Floor 1, plain play would reach about 6,000 by Floor 5
and 39,000 by Floor 18, and showy play about 11,000 and 75,000.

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

A plain Floor 1 reaches the second milestone and a showy one the third. After
5,000 the milestones go on at 10,000, 20,000, 40,000 and 80,000, about one every
two or three floors. Their pairs are designed with those floors.

(Since 2026-12-27 they go on to 800,000: `2026-12-27-full-house-design.md`.)

## Sponsors

Three at most. A slot opens at **150, 500 and 1,500** subscribers. In a plain
run the first opens after the Open Plan, well before the Break Room, and the
second at the end of the floor.

**Being courted.** When a slot opens, three sponsors each leave a contract at the
mail slot. You sign one in any safe room, or none yet.

- **One already likes you.** Every sponsor counts, from the start, how often you
  do the thing it likes. This is the one with the highest count.
- **Two are drawn from the run's seed.** They want something you may not be
  doing. If every offer matched your habits, sponsors would never change how you
  play, and every contestant you made would sign the same three.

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

**Dropping one.** You can end a contract in a safe room, which opens the slot to
three new offers. That sponsor does not come back for this contestant. Over 18
floors this is how you change direction.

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
- **Death sends you back to it (Jake),** without the gold and Parcels you were
  holding. It was the last safe room you had entered. Subscribers, perks,
  sponsors, levels and banked gold are kept, and cleared rooms stay cleared.
  The Break Room is still a place to open mail, bank and rest on the way.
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
- **Two facts were missing from combat** and came with stage 1: `evaded`, once a
  dodge, for a hit the dodge's own window avoided; and `overkill` on `kill`.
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
- Each sponsor's "likes" from real events, five a room at most; one offer by interest and
  two by seed, never one sponsor twice; favor,
  the turns deliveries take, one live drop a room and one a floor; never a
  fourth sponsor.
- Two runs of the same Intents give the same hash. A saved sheet loads the same.
- Every name fits 26 characters and every shelf item exists.
- Two contestants in one room keep separate counts.

## Order of work

1. **Viewers and subscribers** (built 2026-12-23): the two missing events, the rules, the HUD.
   Needs nothing from the unfinished branches. Ends with a count you can watch
   move on today's Floor 1. A death still starts the whole run over there, so it
   clears subscribers too, until stage 2 builds death.
2. **Perks and the stairs room.** Needs the character sheet in the game
   (stage 1) and the safe room panels (stage 2).
3. **Sponsors.** Needs the backpack and Parcels.
4. **Sound, Clause's lines and tuning** by play.

## Calls to check

1. **"Views" goes.** Viewers and subscribers replace it. Two counters are
   enough to follow.
2. **Subscribers never drop,** not even when you die.
3. **Perks are a choice of two,** not a fixed reward.
4. **You sign sponsors yourself** from three offers: one that likes how you
   fight, two drawn fresh for each contestant.
5. **Sponsor deliveries can be lost** if you die before a mail slot.
6. **Live drops** reach you in the middle of a fight.
7. **The eight sponsors:** names, characters and tastes.
8. **The results card stays,** shown between the stairs and the safe room, but
   it no longer restarts the floor. Replaying Floor 1 takes a new contestant.

## Left to the builder

The exact numbers, once people have played it. Crests, layout and sounds.
Clause's lines, within `docs/THEME.md`. The look of the one Food Court room.
