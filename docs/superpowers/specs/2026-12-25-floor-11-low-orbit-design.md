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

- **Of the seven kinds, three are better fought light, three with their weight, and one touches the switch itself.** Every room but the Tomato Module has some of each, so the answer is who to go for first, and it changes when they are down.
- **Three rooms are light when you come in**, so leaving it alone is a choice too, and not always the same one.
- **It is never needed.** Every monster can be beaten either way up. The aim is that the better way is worth about a tenth to a quarter of the fight's time, and the bots measure it (below). If one way is best in every room, the numbers are wrong and not the players.

## The map

A wheel. The Spindle is the hub, with the Airlock south of it, the Big Board north, and the rim all round. Entrance to key by the west: the Reheating Bay, the Tomato Module, the Bunk Room, the Breathing Room. Then the Inner Hatch opens and the Gallery drops straight back to the Spindle, looking in at the Big Window as it goes. The east half and the Unlit Module nobody need have been in.

| Room | Role | Switch | Who |
|---|---|---|---|
| The Airlock | start | none | Shop, cot and the rest, and the Career Fair |
| The Reheating Bay | fight | up | six dinners, a suit |
| The Tomato Module | fight | **down** | a tether, two suits, a vacuum |
| The Mandatory Gym | fight | up | two ballasts, a suit, a night shift |
| Sock Recovery | fight | up | a dinner, two vacuums, a satellite, a night shift |
| The Big Window | fight, rank 1 | **down** | two satellites, a tether, a ballast, a night shift |
| The Unlit Module | fight, rank 2, dark | **down** | a ballast, a tether, a vacuum, a satellite, a night shift |
| The Bunk Room | safe | none | Shop, cot |
| The Breathing Room | key | up | Life Support |
| The Big Board | exit | up | Mission Control |

- The Reheating Bay is the lesson: come in with weight, four small things run at you, and one wide blow with the switch down puts all of them into the lockers. The Tomato Module is the other half of it: come in light, with everything in there that light is good for, and put it up.
- Every room that is fought in has posts, tanks, racks or tables standing in the open, as something to throw at. The two last rooms have four posts each and otherwise clear floor.
- The Inner Hatch is a gate, open for good once Life Support is beaten. Both ways round from the Airlock are open from the start, and no way ever shuts behind anybody.
- Loot is drawn with items and gold only. `gear` for the rooms is to be filled in with `orbitGear.js`.

## Monsters

Levels 39 and 40; the mini-boss 43, the boss 46. New row in `MONSTER_TUNING.FLOORS`: health 13.4, damage 2.2, helps 13.4, boss health 1 (as on every floor: a boss's is in `KINDS`), boss damage 2.55; in `KINDS`: `freeze_dried_dinner` 0.65, `life_support` 16, `mission_control` 20. They are in `ORBIT_TUNING`, one step on from Floor 10's design as that is from Floor 9. Meant: a minute and a half to two minutes for a boss and one contestant.

How that was reached: a level is worth about 2% of a blow and of Health when all points are spent, so level 48 has some 8% of each over level 44, which is what comes to Floor 10. The records' own Health stays as on Floors 8 to 10 (about 245), and the floor's row goes up by its usual step, which is that 8%. The monsters are worth 5,748 XP in all, and it takes 4,410 to go from 48 to 51 and 5,940 to 52: whoever fights everything leaves at 51, and so does whoever passes by the two optional rooms (4,716). For that an ordinary monster here is worth somewhat less than one on Floor 10; if that is not liked, the way out is a higher number and leaving at 52. Favours are not counted.

| Id | Name | Fight it | What it is for |
|---|---|---|---|
| `unoccupied_suit` | The Unoccupied Suit | heavy | Ordinary. A slow glove; light, *One Small Step*, a leap onto you |
| `the_vacuum` | The Vacuum | heavy | A cone that pulls, and then what the pull was for. Light, the pull brings you all the way |
| `slack_tether` | The Slack Tether | heavy | Stands off and reels you in down a line. Light, from right across the room |
| `the_ballast` | The Ballast | light | Armoured and hard to shift, with a wave round it. Light, it `floats`: no wave, no guard, and it flies |
| `freeze_dried_dinner` | Dinner, Freeze-Dried | light | Small, three or four at a time. Light, they all go at one blow |
| `lapsed_satellite` | The Lapsed Satellite | light | Stands off, slips away, and drops things. Light, they take half as long again to land |
| `night_shift` | The Night Shift | either | Puts the switch back how it was, 1.5 s in the open. Only if you have moved it. An emotional hit stops it |

**Life Support** (`life_support`, key). Out, and in. *Breathe Out* is a cone that pushes hard, and in a light room pushes Life Support back as hard (`recoils`): with a wall or a tank behind it within about three metres, it stuns itself for 1.8 s, which is the only stun there is for it. That is the lesson of the floor, and the price is that the same breath throws you. With its weight it stands where it is, and so do you: longer, and safer. *Breathe In* pulls, and *Filter Change* is what for. *All Eleven Vents* is a lattice. At half Health, *Holding Its Breath*: the room goes light, and it lets go in a wave.

**Mission Control** (`mission_control`, exit). A bank of desks on wheels, forty live headsets and nobody under any. **It is always counting down**, from fourteen, out loud and on the great board behind it, and at nothing one of two things comes. **The switch says which:**
- **Light: Liftoff.** One wave through the whole room with a push of 13. What hurts is the wall behind you: keep floor behind you, or dodge through the ring.
- **With weight: Splashdown.** Fire on every other square of the floor and then on the others, four times over. Nothing pushes; it is all in the feet.

So the count is a time to decide by, and not a time to wait out: everything else it does goes on under the count, and with two contestants it has to be the same answer for both. It stands still while Mission Control is stunned, and while the move at nothing is made. If it reaches nothing in the middle of something else it waits there, and **the switch is read as the move begins to wind up**, so the last to press before that has chosen. At half Health, *Skipping a Few*: the switch goes over by itself, and the count is from ten, dropping to ten at once if it was above. Between counts: a ring with a safe middle, three lines, circles that land again a moment later, debris that falls, a turning sweep, and twice it sends for somebody from the desks.
The rule is `stepCount` in `gravity.js`, and the number a view shows is `Math.ceil(enemy.count)`.

## What is still to be joined

Line numbers are of this branch at 1602719. `combat.gravity` and `ctx.gravity` are the one `GravitySystem`.

| Where | What it asks |
|---|---|
| `game.js:55` | `this.gravity = newGravity(null)` |
| `sim.js:49`, `328`, `420`, `487`, `697`, `860` | As for the revolves: import; `new GravitySystem(ctx)`, with `ctx.gravity` and `combat.gravity`; `gravity.load(dungeon)`; give it to `restoreFloor`; `gravity.update(dt)` after `revolves.update`; hand it out |
| `sim.js:618` | `events.on('switchUsed', ({ id, switchId }) => gravity.press(id, switchId))`, beside `stationUsed` |
| `sim.js`, in `wake()` | `gravity.still()` |
| `combat.js`, constructor | `this.gravity = null`, and leave it out of `snapshot()` at l. 502 |
| `combat.js:335` | After `target.takeDamage(…)`: `if (!dot) this.gravity?.throwOff(target, direction, knockback)`. Not in `contestantBody.js`: the flinch is as it was |
| `combat.js:446` | `if (target.vx !== 0 \|\| target.vz !== 0)` also asks `&& !this.gravity?.carryThrown(target, step)`. What is there now is then only run with weight, unchanged |
| `combat.js:475` | After the loop over the targets: `this.gravity?.settle()` |
| `effects.js:64` | For a `pull` only, the speed is divided by `gravity?.furtherBy(target) ?? 1`, or a light pull goes past whoever pulls. A shove is left alone: it is meant to go further. `move` has to be given `ctx.combat` for it, by its one caller |
| `fields.js:75` | `const delay = warning * (this.combat.gravity?.hangOf(record.shape, { x, z }) ?? 1) + wait` |
| `interactables.js:8`, `109`, `227`, `231`, `397`, `407` | `switch: 2.0` in `REACH`; `this.switches`, of `kind: 'switch'`, from `dungeon.switches`; those of the body's room in the list of things, for which `roomId` at l. 227 is also wanted where there are switches and no stations; `switchUsed { id, roomId, switchId }`, for each press in the contestants' order; and `'switch'` in the list of what is no door or crate |
| `monsterBrain.js:72` | In `isUsable`: not if `!ctx.gravity.allows(move, enemy.roomId)`, nor if `move.needs && !ctx.gravity.mayCue(enemy.roomId, move.throws)` |
| `monsterBrain.js:265` | In `release`: `if (move.throws) ctx.gravity.cue(enemy.roomId, move.throws, enemy.id)`, and `if (move.recoils) ctx.gravity.recoil(enemy, move.recoils)` |
| `monsterBrain.js:493` | After `countDown`: for a kind that `counts` and has nothing `queued`, `stepCount(enemy, live.counts, ctx.gravity.isLightRoom(enemy.roomId), step)`, and what it gives is `enemy.queued = { move, wait: 0, near: false }`. So the signature goes first if both come at once |
| `monsterBrain.js:541` | `enemy.guarding` also asks that it does not `floats` in a light room |
| `worldSave.js:61`, `315`, `346`, `430`; `worldRestore.js:28`, `37` | The field `gravity`, as `revolves` is there |
| `checkpoints.js:34` | Leave `gravity` out of the hash beside `revolves`: playing with a switch is no news. It is saved with whatever is next |
| `ai.js` | The bot has to weigh it up: see Tests |
| `main.js:1125`, `render/`, `audio/` | The key's prompt at a switch, the view, the sounds |

And what every new floor needs: `floors/index.js`, `themes.js` (`LOW_ORBIT_THEME` is in `lowOrbit.js` until then), `monsters.js` (records and the list of kinds, eleventh in order, so after Floor 10's), `monsterTuning.js`, gear, shop, songs, people (`person()` in `lowOrbit.js` becomes `personMark`), figures, furniture, looks, and each table that `everyFloor.test.mjs` names. `monsters.js` keeps fields it does not know, so `when`, `throws`, `floats` and the rest need nothing there but a line in its header.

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

Once it is joined: `gravityRun.test.mjs`: a press through the Intent in a live room, two on one step, the same stream of Intents twice, a save put back, a pull that ends beside whoever pulls, a contestant thrown by a real move. `orbitMonsters.test.mjs`: each move warns, hits who stands and misses who steps out, **light and with weight**, as `backstageMonsters.test.mjs` does; the Night Shift; Life Support and a wall; both ends of the count. `orbitRun.test.mjs`: one bot and two through the floor. And what holds for every floor.

**Whether the switch is worth it is measured, not argued.** Three bots over ten seeds for each room: one that never touches it, one that always has it light, and one that weighs it up. The last goes by who is left standing: a kind that is better light counts for light by its share of the Health left, and the reverse, and it goes over when the balance does and the switch is within six metres. It should win in at least five of the six rooms, and neither of the other two in all of them.

### A first measure

In a copy that is thrown away, with the hooks above joined and the floor in Floor 10's place, the bot of today fought each room once from a light start and once from a heavy one (seed `a`, level 48, two builds of the reel in gear of Floor 8 and before, Health refilled each step). **It does not know the switch**, so this is only whether one way is best throughout. One seed is a hint and no more.

| Seconds to clear, light / heavy | Bay | Tomato | Gym | Sock | Window | Unlit | Key | Exit |
|---|---|---|---|---|---|---|---|---|
| `one_take` (melee) | 21 / 20 | 23 / 22 | 36 / 34 | 41 / 32 | 37 / 46 | 37 / 37 | 38 / 39 | 55 / 57 |
| `forecast` (from afar) | not run | 22 / 27 | 14 / 22 | 28 / 27 | 45 / 48 | 34 / 27 | 37 / 36 | 148 / 144 |

Neither way wins overall: close up, weight is a little quicker; from afar, light is. Nobody left a room or stood in anything solid. Life Support, at 35 to 39 s, is short of what was meant. With the same bot at level 42 The Undersigned took 43 s and 76 s, so Mission Control is longer by a third for the one and by nearly double for the other.

## Approaches weighed

- *One switch for the whole station.* It would make it one place. But then it is thrown once, for the boss, and in between it is somebody else's room that changes.
- *Lighter means faster: a harder push.* Looks better for a tenth of a second, and then nobody can read where they are going. It would also need bounds on speed everywhere. Less grip gives the same distance from the same blow.
- *A longer flinch for a contestant.* Simplest to build. It takes the hands off the keys for most of a second, in fights that are already the hardest.
- *Light by a clock, as the tide is.* Floor 10 has that. This one is yours to decide.
- *Both contestants have to agree.* Fair, and a wait in the middle of a fight, on whoever is slower to find the key.
- *Bodies that hurt each other when they collide.* Tempting: a monster thrown into four others. Left out of the first build, as it needs every monster asked about every other on every step of a throw, and has to be fair for contestants too. The place for it is `glide`.
- ***A switch in each room, less grip, and walls that count (chosen).*** One rule, on both sides, that a player has understood after one blow.
