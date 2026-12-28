# The Season: design

**Changed since:** a run is three floors, with eight sponsors, Endorsements and one desk for each choice. See
`2026-12-26-three-floors-and-sponsors-design.md`, which wins where the two differ.

Agreed 2026-12-25. A second mode beside the show as it is today, which keeps working unchanged.

A season is a run in the manner of a traditional roguelite: one room at a time, a choice of doors after each,
upgrades that last until you die, and dying quickly followed by starting again. This document covers the
**test floor**, one floor that answers one question: after dying, does a player start another run without
being told to?

A clickable mock of the doors and the upgrades: https://claude.ai/artifact/2y7Vgqa9vW2R8nj54WRR4L (private to its owner).

## Settled

- The mode is beside the current game and does not replace it.
- The class is picked before the run, and so is the first sponsor.
- Prep moves to reading the door. The Curtain and thrown traps stay for the mini-boss and the boss.
- The Term, a floor clock, is a switch Backstage, off by default. All fine print is always fully readable.
- Health carries from room to room. Nothing refills it for free but the safe room, which gives 30%.
- No mouse. Every fight, door and menu works on a keyboard alone or a controller alone.
- Attacks go where the contestant faces. Narrow ones bend up to 20 degrees toward the nearest foe ahead.
- Points from levels go to the class's main stat by themselves. There is no stat screen, bank or locker.

## Names

| Name | What it is |
| --- | --- |
| The Season | The whole mode, and one run of it |
| Backstage | The room between runs: pick a class, a sponsor and the Term. Its design: `2026-12-26-backstage-room-design.md` |
| Addendum, plural Addenda | An upgrade from a sponsor, in one of five slots: Attack, Dodge, Skill, Opening, Encore |
| Opening | The slot that fires as a fight begins |
| Encore | The finisher the crowd charges up, and its slot |
| Joint Venture | A bonus for holding Addenda from two particular sponsors |
| Fine print, or clause | The condition on a door that changes the fight inside |
| The Term | The optional floor clock |
| Coaching | Door reward: learn a class skill |
| Upgrade | Door reward: raise an Addendum's rarity |
| First Aid | Door reward: get Health back |
| Royalties | Currency kept between runs, spent Backstage |
| Additional Terms | Later: penalties added after winning, for better pay |

The Temp's perk is already called Addendum. It becomes **Footnote** when that class joins the mode.

## The run

Backstage, fights 1 to 4, the mini-boss (The Performance Review), the safe room, fights 5 to 8, the boss (The
Regional Manager). About 11 minutes: 8 rooms at 45 seconds, 1 minute, 2 minutes, and short stops. That is an
estimate from today's room targets, not a measurement.

Death ends the run at once. A card says how far it went and waits: go again with the same class and sponsor, or go
Backstage. (The first draft went straight Backstage. One press less stands between dying and the next run, which is
what the first pass mark measures.)

As built:

- **Backstage** is a room, where you pick the class at a mark and the first room's sponsor by its door. It remembers the class
  and the Term.
- **The doors to the mini-boss** all lead to it. They differ in what beating it pays, always a rarity up: Addenda of
  two sponsors, and an Upgrade if there is a third. The way to the safe room and the way to the boss are one door each.
- **The mini-boss and the boss** are entered through the Curtain, so they can be looked at and lobbed at first.
- **The safe room** has a cot (30% Health, once), a shop and a mail slot. It has no bank and no locker.
- **Milestone perks** are picked at that cot, before or after the rest, and last the run. (They were counted and shown from the
  start, but until 2026-12-26 nothing let anybody pick one.)
- **Gold and Parcels** are offered only before it, as nothing takes them after. **Coaching** is offered twice at most.

### Rooms

Floor 1 has nine rooms to fight in, besides the two bosses'. A run uses eight, none twice. Who is inside is
drawn separately from the room:

- 3 Unpaid Interns
- 2 Interns, 1 Motivational Poster
- 2 Reply-All Swarms, 1 Poster
- 1 Possessed Shredder, 1 Swivel Chair
- 1 Toner Wraith, 2 Interns
- 2 Executive Assistants, 1 Poster
- 1 Shredder, 1 Toner Wraith
- 2 Swivel Chairs, 1 Intern

## Doors

- Two or three after each fight. Each shows its reward, who is inside and its fine print.
- You walk up to one, its contract opens, and Interact signs it.
- One door in every set is clean. A clause raises the reward by one rarity, or pays half as much gold again, or
  First Aid of 50%. It is over once the room is clear.
- At least one offers an Addendum, and no two match.

Rewards: an **Addendum** (one of three from the named sponsor), **Coaching** (one of three class skills), a
**Parcel** (sealed until the safe room), an **Upgrade**, **gold**, or **First Aid** (30% Health).

### What a better door costs

Added 2026-12-26, so that rooms differ and a door is a choice. One door of a set is always clean. Each other pays
better for one of these.

| On the door | What it is | Pays |
| --- | --- | --- |
| Fine print | One of the twelve clauses below | One step up |
| Costs Health | 20% of your maximum on signing, 25% after the safe room | One step up |
| Costs gold | 60 on signing, 150 after the safe room | One step up |
| Costs an Addendum | The least rare one you hold. After the safe room, and only for another Addendum | Two steps up |
| Rated | A mini-boss kind of monster with company, on one door in each of the last two fights | One step up |

A step is a rarity, a level of Coaching, half as much gold again, or 20% more First Aid. One door of a set at most has a
price, from the third room on, and a door you cannot pay for does not open.

### Goals

Any door to a fight after the first may have one, and the card says so. About half have none.

| Goal | What happens |
| --- | --- |
| Stand Your Ground | Last 30 seconds. More keep arriving while fewer than three are standing, worth nothing. Whoever is left goes home |
| Stop the Courier | The Interoffice Courier makes three stops and leaves. Beat it first and the reward goes up a step |
| Nobody Quits | Whoever falls is up again in 5 seconds at half Health, until Perseverance, Framed is broken |

No group of monsters is met twice in a run. The Performance Review and The Regional Manager are the same every run.

### The audience

It votes on what lands in the next fight, and its sponsors dare you to do things. That has a design of its own:
`2026-12-26-the-audience-acts-design.md`.

### Clauses

A clause that no build wants is cut.

| Fine print | What it does | Who signs gladly | Work |
| --- | --- | --- | --- |
| The floor is wet for all parties. | Everyone stays Soaked, you included. | Shock builds. Fire builds should not. | Small |
| Lighting is not included. | A dark room. Viewers count double. | Anyone chasing Encore. | Small |
| Additional guests have been invited. | Three more ordinary monsters. | Crowd and area builds. | Small |
| Hazards are part of the furniture. | Four more floor spikes, twice as fast, and they hurt monsters too. Only two of the nine rooms have any of their own. | Pulls and knockback. | Small |
| No refunds on Health. | Nobody heals in this room, monsters included. | Anyone who does not get hit. | Small |
| Haste is implied. | Everyone moves and strikes 25% faster. | Dodge builds. | Small |
| A special guest may appear. | A rated monster joins the room at 40% Health. At full Health it cost a bot a whole bar. | Single huge hits. | Small |
| Handle with care. | Everyone deals 50% more damage. | Low-Health and first-hit builds. | Small |
| No running. | Dodges cost double. | The Bouncer. | Small |
| Admission is staggered. | Two more monsters arrive once the first are down. Splitting the same ones in two would make the room easier. | Kill chains, and Opening Addenda: they fire for each wave. | New rule |
| Quiet, please. | Swings give back no MP. | Builds that pay in Health or Stamina. | Small |
| Gratuity not included. | The room pays no gold or XP. | Anyone with a full purse. | Small |

## Addenda

A new one replaces what is in its slot, with no refund. Numbers are common / uncommon / rare. Fighting the way
a sponsor likes makes its next Addenda rarer, at most five times a room.

*Data*: the perk system can run it today. *Trigger*: needs triggers that also fire as a room goes live or on a
third hit, and that can pull or leave a status. *New rule*: its own code; four are Encores, which share one system.

**The Duchess of Static** likes combos, and killing what already suffers.

| Name | Slot | Does | Work |
| --- | --- | --- | --- |
| Damp Handshake | Attack | Your third hit leaves enemies Soaked for 4 / 5 / 7 seconds. | Data |
| Loose Connection | Dodge | Each dodge leaves a burst of shock at 100 / 140 / 180% power. | Data |
| Billed by the Bolt | Skill | Casting a skill also throws 2 / 3 / 4 bolts at enemies nearby. | Data |
| Weather Advisory | Opening | As a room goes live, everything in it is Soaked for 6 / 8 / 11 seconds. | Trigger |
| Grand Overture | Encore | Lightning strikes everyone. It jumps between the Soaked. | New rule |

**Vex Halloran, Retired** likes dodging through an attack.

| Name | Slot | Does | Work |
| --- | --- | --- | --- |
| Second Opinion | Attack | Your hits are critical 12 / 17 / 23% of the time. | Data |
| Missed Appointment | Dodge | Dodging through an attack takes 1 / 1.5 / 2 seconds off your cooldowns. | Data |
| First Impression | Skill | Your first hit on each enemy deals 35 / 50 / 70% more. | Data |
| Professional Entrance | Opening | For the first 4 / 5 / 7 seconds of a room you move and recharge faster. | Data |
| Curtain Call | Encore | Vanish, then strike each enemy once from behind. | New rule |

**The Kindly Void** likes taking a big hit and living.

| Name | Slot | Does | Work |
| --- | --- | --- | --- |
| Gentle Suggestion | Attack | Your third hit pulls enemies in from 3 / 4 / 5 metres. | Trigger |
| Polite Absence | Dodge | Each dodge leaves you Shielded for 1.6 / 2.2 / 3 seconds. | Data |
| Sympathy Pains | Skill | After a hit lands on you, your next skill deals 40 / 55 / 75% more. | New rule |
| Warm Welcome | Opening | As a room goes live, everyone comes for you and you are Shielded for 5 / 7 / 9 seconds. | Trigger |
| The Void Says Hello | Encore | A well opens and drags in the whole room. | New rule |

**Brazen Choir Armaments** likes one hit for a third of a monster's Health.

| Name | Slot | Does | Work |
| --- | --- | --- | --- |
| Heavy Percussion | Attack | Your third hit sets off a blast at 80 / 110 / 150% power. | Trigger |
| Recoil | Dodge | Every 3 seconds, a dodge fires a cannon at your feet: 200 / 270 / 350% power. | Data |
| Twelve-Part Harmony | Skill | Skills repeat themselves 15 / 21 / 28% of the time. | Data |
| Opening Salvo | Opening | As a room goes live, a shell lands on 2 / 3 / 4 enemies. | Trigger |
| Full Broadside | Encore | Twelve shells, one for each cannon, across the room. | New rule |

### Joint Ventures

Offered once you hold an Addendum from both sponsors. Outside the five slots, one a run.

| Name | Sponsors | Does |
| --- | --- | --- |
| Slippery When Grounded | The Duchess of Static + Vex Halloran, Retired | Dodging through an attack Soaks every enemy within 4 metres, and your next hit is shock. |
| Resonant Frequency | The Duchess of Static + Brazen Choir Armaments | Your Encore, and all that your Addenda set off, is shock, and conducts through the Soaked. |
| After You | The Kindly Void + Vex Halloran, Retired | A hit that lands on you readies your dodge. That one is free, and goes half as far again. |
| Come Closer | The Kindly Void + Brazen Choir Armaments | Enemies you pull take double from your next blast or skill within 4 seconds. |

Two are stronger than first written. The Choir's blasts are blunt, which combines with Stunned alone, so letting them
combine would have done little; they turn to shock instead. And 50% was less than a rare First Impression gives.

### The Term

12 minutes for the run, on a switch Backstage that is remembered. It runs at the doors too, stands still in the safe
room, and stops with the pause. It is said at 2 minutes and at 30 seconds. Once it is up, each second takes 3% of maximum
Health, which nothing dodges, so a last fight can still be won. A bot that wins needs 5 minutes at the median and 10 at
most, and reads nothing. How long a person needs is a guess until some have played.

## Classes

| Class | Starts with | Learns by Coaching | Plays by |
| --- | --- | --- | --- |
| Bouncer | Halt, Mortal, Ward of Warding | Stonewall; Stand There Menacingly; Petrify, Briefly; Earthquake, Indoors; Bulwark; Banish, Forcefully | Soaks hits, stores them, gives them back |
| Pyromancer | Cinder Bolt, Scatterflame | Thunderclap; Smokescreen; Firestorm; Short Fuse; Steam Vent; Small Supernova | Burns the floor, then one big blast |
| Stunt Double | Blood Price, Scar Tissue | Bonebreaker; Burn With Me; Transfusion; Open Vein; Blood Oath; This Will Hurt Us Both | Spends Health to hit harder |

The Stunt Double was to start with Bonebreaker. Both skills then cost Health, nothing gave any back between rooms, and
a bot finished 15 runs of 100. With Scar Tissue, which shields and gives back 15%, it finishes 82; the Bouncer finishes
88 and the Pyromancer 87. A bot is not a person, so these compare the classes and say nothing of how hard the mode is.

## Encore

Filled by the show's highlights: kills, combos, close calls. It fills about every third room, carries between
rooms and has its own button. With no Encore Addendum it is a plain shockwave that interrupts.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick |
| Attack | J or F | A |
| Dodge | Space | B |
| Skills 1 to 4 | K, L, U, I | LB, RB, LT, RT |
| Potion | Q | X |
| Gadget | O | D-pad up |
| Interact | E | Y |
| Encore | R | Y, during a fight |
| Menus | Arrows, E or Enter, Escape | D-pad or stick, A, B |
| Pause | Escape | Start |

## How it is built

- **A chamber is a floor of one room.** It is cut from Floor 1's drawing, with a hall to come in by and a door
  to leave by. The room system, the monsters, the traps and the views then work on it as they do on any floor.
- **Moving on is not a new floor.** Loading a floor fills every bar and renews what works once a floor.
  A chamber does neither: `chamberChanged` is an event of its own, and `floorChanged` still means a new floor.
- **The run is plain data** on the game, drawn from the run's seed, so a recording replays to the same state.
  Choices go out on the Intent.

## Order of work

| Stage | You can play | Done when |
| --- | --- | --- |
| 1. Rooms and controls | Eight fights, room to room, on keyboard or controller | A room loads in under half a second, a replayed run gives the same result, and all of it works with the mouse unplugged |
| 2. Doors | The same, choosing doors, with gold and First Aid as rewards | A bot finishes 100 seeded runs without hanging |
| 3. Addenda | Builds, with all 20 Addenda and rarity | Each does what its text says, tested one by one |
| 4. Clauses and Encore | The full loop with fine print | Each clause helps at least one build in bot runs |
| 5. The run | Backstage, mini-boss, safe room, boss, death and renew | Two people play it from the first screen with no help, one of them on a controller |
| 6. Tune, then test | Joint Ventures and the Term, then eight testers | The pass marks are met, or we know why not |

What a run leaves for the next, Royalties among it, has its own design, built since: `2026-12-26-after-the-run-design.md`.

## Pass marks

Judgement, not data, and agreed before testing.

- 6 of 8 testers start a second run within a minute of dying, unprompted. Below 4, rework the core.
- 3 of 8 play a third.
- 1 in 3 doors taken carries a clause, or more.

## Left out of the test

Additional Terms, story beyond Clause's lines, two players, Floors 2 and 3, the other classes and
the other four sponsors.
