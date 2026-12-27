# Three floors and eight sponsors: design

2026-12-26. Changes to The Season (`2026-12-25-the-season-design.md`). Where the two differ, this one wins.

Jake asked for three things: sponsors that are more distinct and offer more variety, a run of three floors of
enemies, and sponsors, with what they give, as a clearer part of play. The guide was how a run in Hades makes plain
who is offering, what they are about and what each choice does. The numbers, names and lines here are Claude's, open to change.

## A run is three floors

- Floors 1, 2 and 3 of the show, in order, each with its own rooms, monsters, mini-boss and boss.
- Each floor has eight stops: three fights, the mini-boss, a safe room, two fights, the boss. That is 24 rooms.
- `ENCOUNTERS` has a list for each floor: before its safe room, after it, and with a rated monster.
- The Term is 26 minutes for the whole run.
- Beating a floor's boss leads to the next floor with everything you hold. Beating the third wins.

- On Floors 2 and 3 there are more monsters to a room, and they are tougher (`MIGHT` in `season.js`): ordinary ones have
  1.8 and 2.6 times the Health and hit for 1.4 and 1.8 times as much. Bosses go up by less, to 1.4 and 1.2 times on Floor 3.
  The show's numbers were weighed for a contestant with no Addenda, and against a build a fight took 12 seconds.

48 bot runs, 16 a class, finished 24. The Bouncer won 12 of 16, the Pyromancer and the Stunt Double 6 each. A run that is
won takes 11 to 12 minutes at the median. The losses are spread over Floors 2 and 3, and the mini-bosses take the most. A bot is not a
person, so this compares classes and floors and does not say how hard a run is. **Not settled:** a bot that wins still
has about 2,000 gold it had no use for, so the last safe room could sell something dear.

With the live game merged in, 48 more runs finished 21: the Bouncer 12 of 16, the Pyromancer 7 and the Stunt Double 2. The
last is luck more than change. On the same 28 seeds the Stunt Double finished 8 before the merge and 7 after it, about one
run in four, so it is the hardest of the three classes and was before. The strength of the monsters is as it was.
With Floor 14's code in as well, 36 runs finished 14: 9 of 12, 3 and 2. The Bouncer is well ahead of the other two. **Not settled.**

## Eight sponsors, each about one thing

- All eight can be picked Backstage for the first room. Before, there were four.
- Each has a theme, a sentence on what they deal in, a colour, a crest, a portrait and a voice.
- Each has the same eight Addenda: one for each of the five slots, and three **Endorsements**.
- An **Endorsement** takes no slot. It adds to all you have, so a build goes on growing once the slots are full.
- Five sponsors back a run: the one you picked and four drawn from the seed. Only they have doors, so a build can
  gather. Each of them has a Joint Venture with at least one other.
- At most one of three things offered is an Endorsement while you have an empty slot.

## One desk, and one clear choice

Before, three things lay on the floor and the prompt had to say what each did. Now a cleared room has **one desk**.

- **On the door:** the sponsor's crest, name and theme. The card at the door has what they deal in.
- **In the room:** their crest in a beam of their colour, and the objective names them.
- **At the desk,** E opens a panel and nothing attacks:
  - left: portrait, theme, what they deal in, what you hold of theirs, and who they share Joint Ventures with;
  - top: a line in their own voice. It depends on whether you have dealt before, are badly hurt, or have a Joint Venture coming;
  - right: three cards. Each has its slot and key, rarity, effect with the numbers set apart, and **New**,
    **Swap** (with what you would lose) or **Rarer** (with the numbers before and after);
  - foot: what each status named on the cards does.
- Escape leaves it all on the desk. The doors stay barred until you choose.
- Upgrade and Coaching use the same desk and panel.
- Keyboard or controller alone works for all of it.

## The sponsors and their Addenda

What each does at common.

### The Duchess of Static

**Water and lightning.** Soaks enemies, then sends lightning from one to the next.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Damp Handshake | Your third hit leaves enemies Soaked for 4 seconds. |
| Dodge | Loose Connection | Each dodge leaves a burst of shock behind, at 100% power. |
| Skill | Billed by the Bolt | Using a skill also throws lightning at the 2 nearest enemies. |
| Opening | Weather Advisory | As a fight begins, every enemy is Soaked for 6 seconds. |
| Encore | Grand Overture | Lightning strikes every enemy at 200% power, and jumps from each Soaked one to the next at half that. |
| Endorsement | Old Money | Your combos deal 15% more. |
| Endorsement | Lingering Weather | What you leave on enemies lasts 2 seconds longer. Being stunned does not. |
| Endorsement | Static Build-Up | You regain 10% of your MP every 10 seconds. |

### Vex Halloran, Retired

**Dodges and crits.** Rewards a dodge at the last moment, and makes your hits critical.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Second Opinion | 12% of your hits are critical, for half as much again. |
| Dodge | Missed Appointment | Dodging through an attack takes 1 second off your cooldowns. |
| Skill | First Impression | Your first hit on each enemy deals 35% more. Leave one alone for 5 seconds and it counts again. |
| Opening | Professional Entrance | For the first 4 seconds of a fight you move faster and your cooldowns run twice as fast. |
| Encore | Curtain Call | You vanish, then strike each enemy once from behind. Each strike is critical, at 160% power. |
| Endorsement | Where It Hurts | Your critical hits deal 80% more, rather than 50%. |
| Endorsement | Bend Your Knees | Dodging costs 2 less Stamina. |
| Endorsement | On a Roll | Each kill and each combo adds 4% to your damage until the fight ends, up to 30%. |

### The Kindly Void

**Pulls and Shields.** Drags enemies in where you want them, and keeps you safe among them.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Gentle Suggestion | Your third hit pulls in every enemy within 3 metres. |
| Dodge | Polite Absence | Each dodge leaves you Shielded for 1.6 seconds. |
| Skill | Sympathy Pains | After a hit lands on you, your next skill that strikes enemies deals 40% more. |
| Opening | Warm Welcome | As a fight begins, every enemy comes for you, and you are Shielded for 5 seconds. |
| Encore | The Void Says Hello | A well opens ahead of you, drags in the whole room and shuts on it, at 260% power. |
| Endorsement | Equal and Opposite | Enemies who hit you from up close take 100% of that hit back. |
| Endorsement | More of You | Your maximum Health is 8% higher. |
| Endorsement | A Quiet Word | Every 4 seconds, using a skill leaves you Shielded for 1 second. |

### Brazen Choir Armaments

**Blasts and Encores.** Sets off blasts around you, and brings your Encore back sooner.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Heavy Percussion | Your third hit sets off a blast where it lands, at 80% power. |
| Dodge | Recoil | Every 3 seconds, a dodge fires a cannon at your feet, at 200% power. |
| Skill | Twelve-Part Harmony | Skills that strike enemies repeat at half strength 15% of the time. |
| Opening | Opening Salvo | As a fight begins, a shell lands on each of 2 enemies. |
| Encore | Full Broadside | Twelve shells come down across the room, at 100% power each. |
| Endorsement | Full Volume | Skills that strike an area deal 15% more. |
| Endorsement | By Popular Demand | Your Encore charges 20% faster. |
| Endorsement | Final Chord | Enemies you finish go off with a blast, at 60% power. |

### Grubb & Daughter, Potions

**Poison and potions.** Poisons whoever you touch, and gets more out of every bottle you drink.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Leaking Flask | Your third hit leaves enemies Poisoned for 5 seconds. |
| Dodge | Dropped Bottle | Each dodge breaks a bottle behind you, at 40% power. It leaves enemies Poisoned for 3 seconds. |
| Skill | Side Effects | Your hits deal 10% more for each ailment the enemy has, up to four. |
| Opening | Morning Dose | As a fight begins, you heal 6% of your Health. |
| Encore | Last Orders | You heal 20% of your Health, and everyone within 5 metres is thrown back at 170% power and Poisoned for 8 seconds. |
| Endorsement | The Daughter’s Recipe | Potions, food and drink give you 25% more. |
| Endorsement | Extra Strength | Poisoned, Burning and Bleeding deal 30% more. |
| Endorsement | It Is Catching | Enemies you finish burst, at 30% power. The burst leaves the rest Poisoned for 5 seconds. |

### Madame Ossuary

**Bleeding and last hits.** Opens wounds, then pays you for finishing what you started.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Second-Hand Blade | Your third hit leaves enemies Bleeding for 5 seconds. |
| Dodge | Bone to Pick | Each dodge throws a bone at the nearest enemy, at 50% power. It leaves them Bleeding for 4 seconds. |
| Skill | Estate Sale | Your hits deal 35% more to enemies under 30% Health. |
| Opening | Reading of the Will | As a fight begins, every enemy loses 12% of its Health. A boss loses a third of that. |
| Encore | Final Viewing | Every enemy is struck at 160% power, up to double the less Health it has, and left Bleeding for 8 seconds. |
| Endorsement | Hand-Me-Downs | Each enemy you finish heals you by 1.5% of your Health. |
| Endorsement | Quick Burial | Each enemy you finish takes 0.6 seconds off your cooldowns. |
| Endorsement | Deep Cuts | Your sharp and blunt damage is 12% higher. |

### Unit 7, Bulk Division

**Fire, by the crate.** Sets everyone alight at once. The more of them there are, the better.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Flammable Contents | Your third hit leaves enemies Burning for 4 seconds. |
| Dodge | Left on the Doorstep | Each dodge leaves a crate behind. A second later it goes up, at 140% power, and leaves enemies Burning for 4 seconds. |
| Skill | Bulk Rate | Your hits deal 6% more for each other enemy that is up, to five. |
| Opening | Everyone Gets One | As a fight begins, a crate lands on every enemy, at 60% power, and leaves them Burning for 4 seconds. |
| Encore | Bulk Delivery | Two dozen crates come down across the room, at 60% power each, and leave enemies Burning for 4 seconds. |
| Endorsement | Rounded Up | Every Parcel you open has 1 more item in it. |
| Endorsement | Overstock | 20% of the time, an item you use is not used up. |
| Endorsement | Chain of Custody | Enemies you finish catch fire, at 40% power, and leave those near them Burning for 4 seconds. |

### Murn, Tolls & Holdings

**Gold and Flagged.** Turns the gold you carry into damage, and marks enemies to take more.

| Slot | Addendum | Common |
| --- | --- | --- |
| Attack | Weight of Gold | Your swings deal 3% more for every 50 gold on you, up to 400 gold. |
| Dodge | Exit Fee | Dodging through an attack leaves every enemy within 4 metres Flagged for 4 seconds. |
| Skill | Late Fee | Using a skill also throws a coin at the 2 nearest enemies, at 25% power. It leaves them Flagged for 4 seconds. |
| Opening | Opening Balance | As a fight begins, every enemy is Flagged for 5 seconds. |
| Encore | Hostile Takeover | Every enemy is struck at 150% power, and more for every 50 gold on you: double with 400. |
| Endorsement | Compound Interest | Clearing a room pays you 8% of the gold on you, up to 50. |
| Endorsement | Preferred Rates | Everything in the shop costs 15% less. |
| Endorsement | Small Claims | Your first hit on each enemy knocks 2 gold out of it. |

## Joint Ventures

| Joint Venture | Between | Does |
| --- | --- | --- |
| Slippery When Grounded | The Duchess and Vex Halloran | Dodging through an attack Soaks every enemy within 4 metres, and your next hit is shock. |
| Resonant Frequency | The Duchess and Brazen Choir | Your Encore, and all that your Addenda set off, is shock, and conducts through the Soaked. |
| After You | The Kindly Void and Vex Halloran | A hit that lands on you readies your dodge. That one is free, and goes half as far again. |
| Come Closer | The Kindly Void and Brazen Choir | Enemies you pull take double from your next blast or skill within 4 seconds. |
| Bedside Manner | The Kindly Void and The Grubbs | In a fight, being Shielded heals you by 1.5% of your Health a second. |
| Gas Leak | The Grubbs and Brazen Choir | All that your Addenda set off also leaves enemies Poisoned for 5 seconds. |
| Cause of Death | The Grubbs and Madame Ossuary | Your hits deal 12% more for each ailment the enemy has, and Poisoned passes to another when its holder falls. |
| Cut to the Bone | Vex Halloran and Madame Ossuary | Your critical hits leave enemies Bleeding for 5 seconds. |
| Estate Tax | Madame Ossuary and Murn | An enemy left with less than 12% of its Health by your hit is finished. A boss is not. |
| Pressure Cooker | The Duchess and Unit 7 | Fire on a Soaked enemy deals half as much again, rather than less. |
| Buy One, Get One | Unit 7 and Brazen Choir | Every shell and crate that your Addenda bring down comes down twice. |
| Volume Discount | Unit 7 and Murn | Each enemy you finish pays 3 gold and takes half a second off your cooldowns. |
| Loyalty Card | The Grubbs and Murn | Items give a quarter more and are kept a quarter of the time, and each enemy you finish heals you by 1%. |
