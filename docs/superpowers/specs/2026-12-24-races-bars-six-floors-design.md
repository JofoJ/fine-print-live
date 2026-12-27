# Twelve races, two skill bars, classes on Floor 3, and Floors 4 to 6

Written on 2026-12-24, after Jake finished a full run of the `demo` build with an outside reviewer. It changes the design of 2026-12-23 where the two differ.

## What was asked for

- Picking a race is the first choice of a run. There are more of them, each with a perk worth having and a price.
- Some classes belong to one race only.
- The class comes later, on Floor 3, and the whole skill tree can be read before signing.
- Two sets of four skills to swap between, because most skills were never tried.
- Floors 4, 5 and 6, leaning further into fantasy and sci-fi.
- Noted, and not to be balanced now: a Gargoyle Hardlight Sentinel was hard to hurt.

**Jake decided:** Floors 1 and 2 are played with today's shared skills, and a race changes only stats and perks. Twelve races with reworked perks and drawbacks, eight of them with a class of their own.

**Everything else here is Claude's call**, made while Jake was away, and can be overruled.

**Not in this work:** balancing one class against another, companions, saved runs, new classes, races with skills of their own.

## Approaches

**The second bar.** One long loadout of eight with a pointer into it, or a second list beside the first that swaps places with it. The second was picked: everything that reads the four slots today (casting, aim help, the HUD, the bot) keeps reading the bar at hand and needs no change.

**The new floors.** Generated maps, or maps drawn by hand as Floors 1 to 3 are. By hand was picked: the first three floors are liked for their rooms, and the generator has none of that.

**Where races differ.** A skill of its own for each race, or perks alone. Jake picked perks alone.

## Two skill bars

- A contestant has two bars of four skills. **R** swaps them at any time, in a fight too, for free.
- `sheet.loadout` is the bar at hand, `sheet.spare` the other, `sheet.bar` (0 or 1) which of the two is at hand. A swap exchanges the lists.
- A cooldown belongs to its skill, so both bars recharge whichever is at hand.
- The same skill may be on both bars, but not twice on one.
- Both bars are set before a room, and are locked while it is live, as one bar is today.
- A new skill takes the first empty slot at hand, then the first empty one on the other bar.
- A skill key pressed too early is kept as it is today. A swap pressed while one is kept waits for it, so that `4` and then `R` does both.
- The HUD shows the other bar as four small icons with their cooldowns, beside the bar at hand, under the letter R.
- The bot swaps when it has nothing ready at hand and something ready on the other bar.
- Signing for a class puts its first two skills at hand, and what they push out goes to the other bar if there is room.

## Classes on Floor 3

- The desk in Guest Services goes. The Career Fair, at the entrance to Floor 3, is where one signs. The entrance of each later floor keeps a desk, for whoever walked past.
- What tells a contestant to sign asks whether there is a desk, never which floor it is.
- Five offers, as now. The class made for the contestant's race is always the fifth.
- An offer opens on the class's whole tree: eight skills in order, each with its icon, level, cost, cooldown, what it does in plain numbers, then the perk and the promotion.
- **Levels.** A run reaches about level 9 at the end of Floor 1, 13 after Floor 2 and 20 after Floor 3. The eight skills come at 1, 1, 13, 15, 17, 19, 21 and 23, and the promotion at 18, so that the tree is still filling on Floor 5.
- Floor 2 is now played without a class. If the bot finds it much harder than it was, its tuning comes down.

## The races

The race is a screen of its own, before the look and the name: twelve portraits, and for the one picked its model, stats, perk, drawback and own class, whose tree can be opened there.

| Race | Perk | Drawback | Class of its own |
|---|---|---|---|
| Human | Each kill takes 2 s off all cooldowns. 10% more XP | Shop prices 15% higher | Temp |
| Ratfolk | The first hit on each monster deals 40% more and shakes 3 gold out of it. Shop prices 15% lower | Max Health 15% lower | Repo Agent |
| Gargoyle | Hits do not push you, make you flinch or stop your swing. Blunt is resisted. No bleeding | Dodge goes 30% less far and costs more | Hardlight Sentinel |
| Mothfolk | Dodge goes 35% further and costs less. Each hit you dodge takes 1 s off cooldowns | Fire hurts more | |
| Bog Goblin | Each kill heals 6% of max Health. Toxic is resisted. No poison | Emotional damage hurts more | Plaguebringer |
| Automaton | Stamina comes back twice as fast. No bleeding, never Demoralized | Healing does 35% less. Shock hurts more | Mech Pilot |
| Nanite Swarm | Each swing hits twice, at 62% each | Shock and fire hurt more | |
| Hologram | Starts each fight Hyped for 6 s, and each kill adds 3 s | Max Health 20% lower | Influencer |
| Closet Skeleton | Once a room, a hit that would down you leaves you standing at 25% Health. Sharp is resisted | Blunt hurts more. Healing does 20% less | |
| Potted Dryad | Whoever hits you up close takes 15% of it back and is Slowed. Heals 1% a second out of a fight and in | Walks 12% slower. Fire hurts more | |
| Changeling | After a kill, wears its hide until the room ends: that monster's damage type is resisted | Takes 15% more damage until the first kill of a room | Illusionist |
| Overdue Ghost | A dodge goes through monsters, and leaves each one it passes Demoralized for 3 s | Cannot be Shielded. Max Health 10% lower | Void Assassin |

- No rule asks which race anyone is: each perk is a kind on a perk record, read through `derive`, as today.
- The other thirteen races stay in the content, unseen.
- A contestant on file keeps its race: the first five keep their ids.

## Floors 4 to 6

Each follows Floor 3's pattern: an entrance with every station, a second safe room half way, six fighting rooms, a mini-boss who has the key, a boss. Each has seven kinds of monster, each with one thing to learn, a new rule of its own, its own palette, furniture, floor and wall surfaces, music, signs and people. Two people on each floor say in passing what its monsters are weak to.

XP adds up to about 1,900, 2,200 and 2,500, so that a run ends near level 28.

### Floor 4, The Archive

An infinite library after closing. Candlelight, vellum, green glass, ink. The shelves move when nobody is reading.

- **New rule: Reshelving.** A wall of shelves slides across the room with a gap in it: stand in the gap.
- **Rooms.** The Front Desk (safe). The Stacks. The Card Catalog. The Scriptorium. Periodicals. The Map Room. The Restricted Section, which is dark. The Reading Nook (safe). Special Collections (mini-boss). The Rotunda (boss).
- **Monsters.** Loose Page: a small flock that dives one after another. Grimoire: snaps at who is near, and reads a page of fire aloud at who is not. Ink Blot: leaves ink that Slows, and splits. Bookend: stone, comes in pairs, charges. Shusher: a junior librarian whose shush breaks off a cast. Reading Lamp: keeps away and shines a beam; goes up in flames when put out. Footnote: small, hides behind others and marks the ground under you.
- **Mini-boss: The Index.** A golem of card drawers that looks you up: it fires its drawers, and files you.
- **Boss: The Head Librarian.** Very quiet. Reshelving in both halves, with two walls in the second, a hunting Overdue mark, a grid of falling books, and at half Health, Closing Time.

### Floor 5, Departures

A starport where every ship has been delayed since it opened. Cold white light, cyan and amber signs, black glass and stars.

- **New rule: the moving walkway.** Strips of floor that carry whoever stands on them, both sides.
- **Rooms.** Check-In (safe). Security. Duty-Free. Baggage Claim. The Concourse. The Observation Deck, open to the stars. Gate 41, Delayed. The Transit Lounge (safe). Customs (mini-boss). The Launch Pad (boss).
- **Monsters.** Carry-On: a case that lies shut until somebody is near, and bites. Scanner Drone: a beam that sweeps. Unattended Bag: walks up slowly and goes off; put it down from a distance. Gate Agent: an android who calls the others forward. Grey Tourist: takes a picture, which stuns. Jet Lag: hits where you were, and again a second later. Cargo Loader: a heavy machine with a magnet.
- **Mini-boss: The Customs Officer.** Six arms, each with a stamp.
- **Boss: The Autopilot.** Has never landed anything. Satellites round the pad, runway lights in a grid, gravity that pulls to the middle, and at half Health, Brace for Impact.

### Floor 6, The Gated Community

An estate of castles run by a homeowners association. Golden evening, clipped green, white stone, purple banners, torches.

- **New rule: Not Finished.** Some of what goes down here gets up once, unless it is hit again while it lies there.
- **Rooms.** The Gatehouse (safe). The Topiary Garden. The Cul-de-Sac. Wizards' Row. The Moat Walk. The Show Castle. The Shared Crypt, which is dark. The Clubhouse (safe). The Drawbridge (mini-boss). The Great Hall (boss).
- **Monsters.** Hedge Knight: clipped from a bush, holds a guard. Lawn Gnome: a pack that throws tools. Neighborhood Watch: a floating eye with a long beam. Retired Wizard: lightning on a grid, and is elsewhere when you arrive. Crypt Tenant: gets up again. Garden Hydra: three hoses that sweep and soak. Lawn Unicorn: charges, and turns.
- **Mini-boss: The Toll Troll.** Takes the bridge, and gold.
- **Boss: The Chairdragon.** Chair of the board, and a dragon. Breath that sweeps, a tail, fines that land as marks, a flight over the hall that leaves fire, and at half Health, Any Other Business.

Beating Floor 6 is the end of the run for now.

### Gear and shops

Floors 4 to 6 each sell and drop gear made for a way of playing, as Floors 2 and 3 do: eight new pieces a floor with a perk each, an epic from each boss, and a shop of what is already in the content.

## How it is checked

- Unit tests first, for each rule: the bars, each race's perk and drawback, the levels, the desk. The tests that hold for every floor run on all six.
- The bot clears each floor from its entrance, and beats each boss.
- Every new monster's move warns, lands on who stands still and misses who steps out.
- Two runs of the same seed and Intents give the same hash, with the new Intent field in them.
- The whole thing is looked at in the browser: the race screen, the class tree, both bars, and every room of the three floors.
