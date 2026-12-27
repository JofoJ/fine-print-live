# Floor 11: Low Orbit

The theme, the gravity switch in every room and a boss who is always counting down are Jake's choice (2026-12-25). Everything else here is Claude's proposal. Difficulty of Floors 1 to 9 does not change. The level cap goes to 99 before this floor is live, in work of its own, and **this floor is tuned for a contestant who arrives at about level 48 and leaves at about 51, with one class and the skills there are today**. New skills begin on Floor 12.

What is written so far stands by itself and is joined to nothing: `src/game/gravity.js`, `src/world/floors/lowOrbit.js`, `src/game/content/live/orbitMonsters.js`, `tests/unit/gravity.test.mjs`. "What is still to be joined" says which line asks what.

## Intent

The show is sent out from somewhere, and this is it: a station that goes round once every ninety minutes with its lights on and nobody at the desks. It has kept going by itself. The equipment does the work of the crew, and has begun to have views.

**It must not feel like Departures again.** Floor 5 is a public place full of queues, luggage and people going somewhere. This is a workplace in a very small tin, where somebody lived: dinners, socks, tomatoes, a gym that was compulsory. Nothing here leaves. No uniform, no gate, no conveyor, no ship.

What makes it one place and not rooms in a row is **the wheel**. A hub, four spokes and a rim, so there are always two ways to anywhere and the planet is always on the outer side. And **one count for the whole station**: the boards in every hall show Mission Control's number, which reaches nothing, says so, and starts again. By the time you meet it you have heard it for half an hour.

**Not wanted:** a switch that is a chore, or a right answer that never changes. Nobody waits for it, nobody is shut in by it, and nobody has to touch it to get through the floor.

## The gravity switch

`src/game/gravity.js`, with `game.gravity` as plain data: `{ switches, adrift, slammed }`, all three empty on every other floor. Each of `switches` is `{ id, roomId, x, z, starts, light, turning, lock, by }`, from `dungeon.switches`, which the drawing gives. A switch goes by its room's name.

**Who throws it, and how.** Any living contestant who presses Interact within 2.0 m of it, in a fight or out of it: no cast, no cost, no Stamina. It is a post in the open middle of the room, so a second's walk from anywhere, and at least 4.5 m from every door and crate, as a press goes to the nearest thing. A press is refused to whoever is down or stunned, as any other is.

| | Seconds | What it is |
|---|---|---|
| Change | 0.5 | From the press until the room is the other way. The post says who threw it |
| Lock | 4 | From the press until anybody can throw it again, whoever they are |

**What a light room changes.** Light is less grip, and no more speed. A blow is exactly what it was and dies away slower.

| | With its weight | Light |
|---|---|---|
| A push dies away by, a second | 7 | 2.8, so 2.5 times as far |
| Of a kind that `floats` | 7 | 1.9, so 3.7 times as far |
| A push of 5 / 9 / 16 on a monster | 0.7 / 1.3 / 2.3 m | 1.8 / 3.2 / 5.7 m |
| The same on a contestant | 0.6 / 1.1 / 1.9 m | 1.5 / 2.7 / 4.8 m |
| A dodge | as ever | a quarter further, in the same 0.36 s, with the same i-frames |
| What is `lobbed`, or `falls` | as ever | its warning is 1.5 times as long, **the contestant's own too** |
| Being thrown into something solid | nothing | a **slam** |

- **A slam** is meeting a wall, a post or a piece of furniture at 3.2 m/s or more, straight at it. A monster loses 4% of its Health and is stunned 0.8 s; a boss loses 1% and is not. For a contestant it takes 2.4 m/s of drift, in practice a blow of 5 or more with a wall close behind. It costs 5% of maximum Health, adds no flinch, and **never takes the last point**. The same body is let off for 2.5 s afterwards, so nobody is held against a wall. It goes to the credit of whoever hit it last, and sets off no combo and no gear.
- **A contestant never loses hold for longer.** The flinch is 0.26 s as ever. The rest of the throw is a *drift*: it can be walked against (it is 4.5 m/s at most for a blow of 9, against a walk of 7.6), and **a dodge ends it**. A steady contestant has none.
- **What it must not change:** damage, walking, projectiles, the shape of any warning, i-frames, charges and leaps, gold and items. A hall and a safe room always have their weight.
- **Nobody ends up off their room's ground or in what is solid.** Whoever is thrown goes in pieces no longer than their own radius, each through `collision.moveCircle` (`stepCircle` for a contestant, as in their own steps), and never onto a tile that is no floor. At 60 steps a second a contestant's radius is outrun above 15.6 m/s, and a blow that kills can be 26, so this is needed. As in a flinch, a push takes nobody into a Curtain. The test throws every kind from every post, corner and side, sixteen ways, at up to 90 m/s, with the doors shut.
- **If the switch goes over in the middle of a throw**, the throw goes on by the new grip from that step. What is already in the air keeps the time it was thrown with, as its warning is on the floor.

**Two who disagree.** The last to press has it, for four seconds, and the first in `game.contestants` if both press on one step. The other's press gives `switchHeld`, and the post shows whose it is and how long. No vote and no asking: a vote is a wait, and four seconds is long enough to use what you threw it for and short enough to be put right. Neither state shuts anybody out of anything.

**When a room is left.** A room that is `unseen` or `hold` has its switch as it was drawn, so a fight that is begun again begins the same. A cleared room keeps what it was left at, and it still works: it is a toy by then, and the Gardener would like hers left down.

**Events:** `switchThrown { switchId, roomId, x, z, by, light, seconds }`, `gravitySet { …, light }`, `switchHeld { id, …, seconds }`, `slammed { targetId, kind, x, z, into, contestant }`.

**A save** holds `gravity: [{ id, light }]`, a list that worlds saved before now lack: read as `[]`, like `revolves`, with no higher save version. One caught on its way over is saved as where it was going. Who is adrift, who was slammed and the lock are let go. One that the floor does not have is passed over.

**Both engines:** `gravity.js` uses `exp`, `hypot`, `sin` and `cos`, which `net/exactMath.js` has, and else only what every engine rounds alike; a test reads the file for it. There is no randomness in it. On other floors `carryThrown` answers false before anything moves, so no step of theirs changes by a bit.

### What makes it worth a thought in every fight

Light is good and bad at once, for the same reason: everything goes further. It gives walls to throw at, room to dodge and time under what falls. It takes away whoever you were in the middle of hitting, and hands them the same walls. Then the room decides, and the answer moves as the fight does:

- **Of the seven kinds, three are better fought light, three with their weight, and one touches the switch itself.** That way up a blow does them 1.4 times as much (`softer`), a Ballast and a dinner 1.7 times. Distance and slams alone did not do it: see the measure. The Bay, the Gym and the Big Window are better light, the Tomato Module, Sock Recovery and the Unlit Module with their weight.
- **Three rooms are light when you come in**, so leaving it alone is a choice too, and not always the same one.
- **It is never needed.** Every monster can be beaten either way up. The aim is that the better way is worth about a tenth to a quarter of the fight's time, and the bots measure it (below). If one way is best in every room, the numbers are wrong and not the players.

## The map

A wheel. The Spindle is the hub, with the Airlock south of it, the Big Board north, and the rim all round. Entrance to key by the west: the Reheating Bay, the Tomato Module, the Bunk Room, the Breathing Room. Then the Inner Hatch opens and the Gallery drops straight back to the Spindle, looking in at the Big Window as it goes. The east half and the Unlit Module nobody need have been in.

| Room | Role | Switch | Who |
|---|---|---|---|
| The Airlock | start | none | Shop, cot and the rest, and the Career Fair |
| The Reheating Bay | fight | up | six dinners, a satellite |
| The Tomato Module | fight | **down** | a tether, two suits, a vacuum |
| The Mandatory Gym | fight | up | two ballasts, a suit, a night shift |
| Sock Recovery | fight | up | two vacuums, a dinner, two night shifts |
| The Big Window | fight, rank 1 | **down** | two ballasts, two satellites, a night shift |
| The Unlit Module | fight, rank 2, dark | **down** | two tethers, a vacuum, a suit, a satellite |
| The Bunk Room | safe | none | Shop, cot |
| The Breathing Room | key | up | Life Support |
| The Big Board | exit | up | Mission Control |

- The Reheating Bay is the lesson: come in with weight, six small things run at you, and one wide blow with the switch down puts all of them into the lockers. The Tomato Module is the other half of it: come in light, with everything in there that light is good for, and put it up.
- Every room that is fought in has posts, tanks, racks or tables standing in the open, as something to throw at. The two last rooms have four posts each and otherwise clear floor.
- The Inner Hatch is a gate, open for good once Life Support is beaten. Both ways round from the Airlock are open from the start, and no way ever shuts behind anybody.
- Every room but the last has a piece of `orbitGear.js` in it.
- **All six dinners of the Off-Duty Astronaut's favour are in the Reheating Bay**, as Sock Recovery is not on the way.

## Monsters

Levels 39 and 40; the mini-boss 43, the boss 46. New row in `MONSTER_TUNING.FLOORS`: health 14.4, damage 2.4, helps 14.4, boss health 1 (as on every floor: a boss's is in `KINDS`), boss damage 2; in `KINDS`: `freeze_dried_dinner` 0.65, `life_support` 16, `mission_control` 18. One step on from Floor 10's design as that is from Floor 9. Meant: a minute and a half to two minutes for a boss and one contestant.

How that was reached: a level is worth about 2% of a blow and of Health when all points are spent, so level 48 has some 8% of each over level 44, which is what comes to Floor 10. The records' own Health stays as on Floors 8 to 10 (about 245), and the floor's row goes up by its usual step, which is that 8%. The monsters are worth 5,748 XP in all, and it takes 4,410 to go from 48 to 51 and 5,940 to 52: whoever fights everything leaves at 51, and so does whoever passes by Sock Recovery and the Unlit Module (4,760). For that an ordinary monster here is worth somewhat less than one on Floor 10; if that is not liked, the way out is a higher number and leaving at 52. Favours are not counted.

| Id | Name | Fight it | What it is for |
|---|---|---|---|
| `unoccupied_suit` | The Unoccupied Suit | heavy | Ordinary. A slow glove; light, *One Small Step*, a leap onto you |
| `the_vacuum` | The Vacuum | heavy | A cone that pulls, and then what the pull was for. Light, the pull brings you more than twice as far, and never past it |
| `slack_tether` | The Slack Tether | heavy | Stands off and reels you in down a line. Light, from right across the room |
| `the_ballast` | The Ballast | light | Armoured and hard to shift, with a wave round it. Light, it `floats`: no wave, no guard, and it flies |
| `freeze_dried_dinner` | Dinner, Freeze-Dried | light | Small, six at a time. Light, they all go at one blow |
| `lapsed_satellite` | The Lapsed Satellite | light | Stands off, slips away, and drops things. Light, they take half as long again to land |
| `night_shift` | The Night Shift | either | Puts the switch back how it was, 1.5 s in the open. Only if you have moved it. An emotional hit stops it |

**Life Support** (`life_support`, key). Out, and in. *Breathe Out* is a cone that pushes hard, and in a light room pushes Life Support back as hard (`recoils`): with a wall or a tank behind it within about three metres, it stuns itself for 1.8 s, which is the only stun there is for it. That is the lesson of the floor, and the price is that the same breath throws you. With its weight it stands where it is, and so do you: longer, and safer. *Breathe In* pulls, and *Filter Change* is what for. *All Eleven Vents* is a lattice. At half Health, *Holding Its Breath*: the room goes light, and it lets go in a wave.

**Mission Control** (`mission_control`, exit). A bank of desks on wheels, forty live headsets and nobody under any. **It is always counting down**, from fourteen, out loud and on the great board behind it, and at nothing one of two things comes. **The switch says which:**
- **Light: Liftoff.** One wave through the whole room with a push of 13. What hurts is the wall behind you: keep floor behind you, or dodge through the ring.
- **With weight: Splashdown.** Fire on every other square of the floor and then on the others, four times over. Nothing pushes; it is all in the feet.

So the count is a time to decide by, and not a time to wait out: everything else it does goes on under the count, and with two contestants it has to be the same answer for both. It stands still while Mission Control is stunned, and while the move at nothing is made. If it reaches nothing in the middle of something else it waits there, and **the switch is read as the move begins to wind up**, so the last to press before that has chosen. At half Health, *Skipping a Few*: the switch goes over by itself, and the count is from ten, dropping to ten at once if it was above. Between counts: a ring with a safe middle, three lines, circles that land again a moment later, debris that falls, a turning sweep, and twice it sends for somebody from the desks.
The rule is `stepCount` in `gravity.js`, and the number a view shows is `Math.ceil(enemy.count)`.

## Where it is joined

`docs/ARCHITECTURE.md`, "The gravity switch", has the hooks and what each does. Of the save only `gravity` is new; the state's hash has all of it.

## Gear, people, look, sound

**Gear** is the show's or the contestant's, and so not of the station. Floor 8's were pieces of the sky, Floor 9's borrowed sizes, Floor 10's things that were promised. Floor 11's is **things that ought to weigh nothing, sold by weight**: *Grudge, Eleven Pounds*; *Half an Ounce of Thunder*; *Silence, per Ounce*; *A Second Thought, Boxed*. Nine pieces and two weapons in `orbitGear.js`, of the powers there are, no stronger a step from Floor 10 than that is from 9: uncommon 1160, rare 2320, epic 4850, where Floor 10 has 940, 1880 and 3950. One rare may touch the rule from outside it, as it makes sense on Floor 4 too: whoever you push goes a fifth further, anywhere. The boss's is epic, the mini-boss's rare.

**People** (five, with three favours of the kinds there are):

| Id | Name | Who |
|---|---|---|
| `f11_attendant` | The Airlock Attendant | Opens the door for you. Has not opened the other one, and would like that noticed. Warns whoever is hurt, and gives a potion once |
| `f11_relief` | The Relief Crew, Early | One person, nine years early for a crew of six. Will not start before the time on the form. Favour, `visit`: have the other four sign the handover |
| `f11_ground` | The Voice From the Ground | On a screen, with a delay: answers what you asked the time before. Knows what Mission Control used to be like |
| `f11_gardener` | The Gardener, Tethered | Tied on, on purpose. Her tomatoes do better light. Favour, `bring`: the first tomato, from the Tomato Module. One more line if that room was left light |
| `f11_sleeper` | The Off-Duty Astronaut | Has been about to go to bed since the count began. Favour, `beat`: six dinners, all in the Reheating Bay, as nobody else is going to |

What each says of earlier floors is one line, with a form for an empty record.

**Look:** `orbit`. White panels gone cream, labels on everything, orange handholds, cable tied up neatly and then not. The planet comes in blue under the portholes and moves. The switch is an orange post with a lever as long as an arm and a lamp on top, readable from across the room. **You see which way a room is without looking at the switch:** light, the dust hangs, cables and loose straps stand up, and a thin blue line is lit round the foot of the walls, on everything that a slam would hurt against; with weight, all of it lies down, over the half second of the change. Nothing floats in front of a warning.

**Sound:** a song for the floor and one for each boss: something slow over a pulse that is nearly the count, and a radio's edge on it. Thrown, the switch is a clunk and the air of the room going up or down a third. Light, blows ring on a little. A slam is a panel. The count is said, low, in the halls, and out loud in the last room.

**Clause** has lines for the first time a contestant throws a switch, the first slam of each kind, the first `switchHeld` between two contestants (*"The parties disagree about down. Down is therefore postponed."*), the first count that comes to nothing, and coming in.

## Tests

`gravity.test.mjs` is written, and has what can be asked of the rule alone: the switch, the lock, two on one step, how far each is thrown, that nobody leaves a room or ends in anything, slams, drift and dodge, the save, the count, and the Math.

`gravityRun.test.mjs`: a press through the Intent in a live room, two on one step, the same run twice, a save put back, a pull that ends beside whoever pulls, and the bot at a switch. `orbitMonsters.test.mjs`: each move warns, hits who stands and misses who steps out, light and with weight; the Night Shift; both ends of the count. `orbitRun.test.mjs`: one bot and two through the floor. `orbitBosses.test.mjs`: both bosses fall to a bot from close by and from afar, and to the two together.

**Whether the switch is worth it is measured, not argued.** Three bots over ten seeds for each room: one that never touches it, one that always has it light, and one that weighs it up (`botSwitch.js`). The last should be the quickest, or level with it, in at least five of the six rooms, and neither of the other two in all of them.

### The measure

Seconds to clear a room at level 48, the mean of ten seeds, Health refilled each step, by two builds of the reel (`one_take` from close by, `forecast` from afar). In the three rooms that are found light, never touching the switch and always having it light are one and the same.

| Room, and the switch as it is found | `one_take`: never / always light / weighs | `forecast`: never / always light / weighs |
|---|---|---|
| The Reheating Bay, up | 20.7 / 14.5 / 14.5 | 25.2 / 21.4 / 21.4 |
| The Mandatory Gym, up | 36.6 / 33.7 / 33.4 | 24.8 / 20.3 / 19.8 |
| Sock Recovery, up | 26.8 / 35.8 / 26.8 | 14.9 / 19.3 / 14.9 |
| The Tomato Module, down | 25.3 / 25.3 / 18.9 | 22.1 / 22.1 / 18.5 |
| The Big Window, down | 35.9 / 35.9 / 35.9 | 31.1 / 31.1 / 31.1 |
| The Unlit Module, down | 29.6 / 29.6 / 27.3 | 27.0 / 27.0 / 32.3 |

The bot that weighs is the quickest, or level with it, in all six rooms for the one and in five for the other: in the Unlit Module `forecast` loses more by the walk to the post than it gains. Never touching it is as good or better in two rooms for the one and three for the other, and always light in two and three. Without `softer` a blow was worth the same either way up, and then a Ballast was quicker beaten with its weight by all three builds that were tried: whoever is thrown is out of reach for a while, and a slam does not make up for it.

**Measured before the ordinary monsters were made a little harder** (from health 13.4 and damage 2.2)**, whoever pushes nobody and never touches a switch** (all knockback taken from the same two bots, two seeds a room, at levels 40, 44 and 48) takes a mean of 21 and 19 s for a fight on Floor 9, 32 and 28 s on Floor 10 and 28 and 25 s here, and loses 0.23 and 0.31, 0.39 and 0.44, and 0.25 and 0.26 of their Health in one. So this floor is no harder than Floor 10 for them, and somewhat easier.

**The bosses**, alone with their own Health and three potions, at level 48, as last tuned. Mission Control: `one_take`, `verified`, `moon_rig` and `patient_zero` 37 to 59 s, `forecast` and `supernova` 60 to 76 s, `riptide` 104 to 120 s, `encore`, `the_door` and `unsigned` 158 to 222 s, three fights each and all won. `blink` won 6 of 8, in 85 to 102 s, and `served`, with 251 Health, 1 of 3; five pairs won twice each, in 28 to 58 s. Life Support: 24 to 111 s, all won but by `served` alone. As first drawn Mission Control was weak to emotional and resisted blunt: `verified` was through it in 15 s, a Bouncer took 299 s, and `blink` lost more than it won. So it has more Health and hits less hard, is weak to shock, its button gives one, and it asks one desk at a time.

**A door says it.** On the card of a room with a switch, a kind that is `softer` one way up has a line: "Hurt more: switch down", or up, in the words of the notice in the Airlock.

## Approaches weighed

- *One switch for the whole station.* It would make it one place. But then it is thrown once, for the boss, and in between it is somebody else's room that changes.
- *Lighter means faster: a harder push.* Looks better for a tenth of a second, and then nobody can read where they are going. It would also need bounds on speed everywhere. Less grip gives the same distance from the same blow.
- *A longer flinch for a contestant.* Simplest to build. It takes the hands off the keys for most of a second, in fights that are already the hardest.
- *Light by a clock, as the tide is.* Floor 10 has that. This one is yours to decide.
- *Both contestants have to agree.* Fair, and a wait in the middle of a fight, on whoever is slower to find the key.
- *Bodies that hurt each other when they collide.* Tempting: a monster thrown into four others. Left out of the first build, as it needs every monster asked about every other on every step of a throw, and has to be fair for contestants too. The place for it is `glide`.
- ***A switch in each room, less grip, and walls that count (chosen).*** One rule, on both sides, that a player has understood after one blow.
