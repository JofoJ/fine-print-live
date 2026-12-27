# One world, its people, and more to hold

Written on 2026-12-24 for the overnight work on the `overnight` branch.

## What was asked for

Jake, before leaving it running for the night:

- Keep improving the game: more floors, items, mechanics.
- Early on there are few weapon options. Change it or keep it, Claude's choice.
- Few people are worth talking to, and the world feels lifeless: one room after another. Make a floor feel like one cohesive place.
- Every third floor should be a somewhat larger version of the last third floor's world, after the turn-based game.

The turn-based game's design for that is `2026-12-22-fine-print-recurring-world-design.md` in its own repository, approved by Jake. This is that design fitted to a real-time game. **Everything below that it does not say is Claude's call** and can be overruled.

**Not in this work:** balancing one class against another, saved runs, anything on the server, a push to `demo`.

## 1. Every third floor is one place

**The Demised Premises**, "the Premises" in play: a small fantasy realm the show holds on a lease. Its first town is **Lesser Haven**. Floors 3, 6 and 9 are visits to it. Each time the lease has been extended and more of it is open.

- **Geography is permanent, the occasion is not.** Town, river, hill, woods and roads are in the same place on every visit. What the show has booked changes: on Floor 3 the midnight fair, on Floor 6 a homeowners association (the Gated Community), on Floor 9 something new.
- **It is open country.** One continuous outdoor map with no sealed boxes: a town of streets and houses, roads, regions around it. A region's fight stands in the open and is seen from outside. Walking onto its ground starts it, and the Curtain goes up round the edge until it is won.
- **A town is the safe room**, at the size of a place, with the stations as its buildings and residents in its streets.
- **The survey line.** Where the lease ends, stakes and tape close the road, drawn just where the world will open next. A few things are in sight and out of reach, for a later visit.
- **More than one way.** The regions can be taken in several orders. The key and the boss still end the floor.
- **M** shows the world map, with what is not yet leased hatched out.
- What the contestants did is remembered (section 2) and shows on the next visit.

| Floor | Size against Floor 3 | Towns | The booking |
|---|---|---|---|
| 3 | 1 | 1 | The midnight fair |
| 6 | about 1.6 | 2 | The Gated Community |
| 9 | about 2.2 | 3 | To be designed |

Size is earned: ground with nothing to fight, find, read or notice is cut. Each return adds a faster way over old ground.

Rejected: a separate map per visit drawn apart from the others (nothing would hold them in agreement), and flipping between screens (this game's camera already follows, and a flip in a fight would cost sight of it).

## 2. The record

What happened in a run, kept from floor to floor, as plain data.

- `src/game/record.js`. `game.record` is a sorted array of unique strings such as `f3:beat:ringmaster`, `f1:favour:desmond:done`, `f3:cleared:the_midway`. Nothing else goes in it.
- `hasRecord(game, id)` and `writeRecord(game, id)`, which emits `recordWritten`. It is part of the state hash and lasts as long as the run.
- A fallen boss or mini-boss, a cleared room, and a finished favour each write one.
- A floor's map is settled on arrival, from the record as it stands then.

## 3. People worth talking to

- **A person has things to say by what has happened.** Their lines are groups with a condition (`when`): facts in the record, this room or that one cleared, the contestant's race, class, Health, what they hold, how often they have talked. The first group that holds is said. Nobody repeats a greeting.
- **A conversation can ask something.** Up to three short answers, chosen by the keyboard through the Intent like every other choice.
- **Favours.** Some want a thing done on the floor: put down a kind of monster, bring something back, look in on somebody, clear a room a certain way. Taken by an answer, shown on the HUD, paid by the person. Two or three a floor. Never needed to go on.
- **People move.** Someone hiding in a dangerous room goes to the safe room once it is cleared, so a safe room fills up over a floor. On the Premises the same residents are there on the next visit and remember.
- The rules of voice in `docs/THEME.md` hold. A person is somebody first and a joke second.

## 4. A floor that is one place

For the floors that are not the Premises, starting with 1 and 2.

- Halls are part of the place: furnished, lit, with things to notice, and windows or openings onto rooms to come.
- A cleared room changes for good: lights come up, people come back to it, something is put right.
- Loops and shortcuts: a way back opens as the floor is won, so it is walked as a building and not as a string.
- Small harmless life that belongs to the floor, drawn only and never part of the rules.
- What happens in one place is heard of in another.

## 5. More to hold, early

- A choice of weapon before the first fight, and more families of weapon on Floors 1 and 2, each with a swing that plays differently.
- A weapon's difference is felt in its rhythm, reach and shape, not only in its numbers.
- Early finds still matter: better pieces come later, and no early weapon is the answer to everything.

## Later rounds

### The three visits tell one story

The realm's last ruler signed the sponsorship deal without reading it, and has not been seen since. In town they call the ruler **the Undersigned**. Their keep stands dark on the far hill, in sight from Floor 3 and beyond the survey line.

| Visit | The booking | What has become of Lesser Haven |
|---|---|---|
| Floor 3 | The midnight fair | A small town trying to like its guests. The bridge north is out. |
| Floor 6 | The Gated Community | An association has bought the hill and sends the town letters about its hedges. The bridge is mended, with a toll. A second town, for those priced out of the first. |
| Floor 9 | **The Eviction** | The lease is up. The keep's windows are lit, and the show and the Undersigned both say that everyone is to leave. A third town, under the keep. Its boss is the Undersigned. |

What was done for the residents on Floors 3 and 6 decides who stands with the contestants on Floor 9, and what they bring.

### Floor 7, The Blocks

Jake chose this theme and its mechanic for the turn-based game on 2026-12-23 (`2026-12-23-fine-print-floor-5-design.md` there): a neon city in the rain, three gangs with two blocks each, and no set route. Fitted to real time:

- A street through the middle that belongs to nobody, with six blocks off it, a noodle bar and a capsule hotel as the safe rooms, and the tower at the end.
- Beating who holds a block takes it: its lights change, a stall and a shortcut open.
- A gang that is left standing raids a set number of times, never a block that could not be answered in time.
- Who was finished off and who was not changes the last fight.
- Nothing in it is an office, and nothing in it is a subscription.

### Floor 8, Backstage

The show's own understage: the prop store, the scene dock and the machinery that moves the floors, full of what was struck from the seven above.

- Sets from earlier floors, stood on their ends and half painted, so a run walks back through itself.
- Its rule is **the revolve**: parts of the floor turn on cue and change which way is open.
- Its monsters are props, rigging and stand-ins. Its boss is **The Prop Master**, who has one of everything that was used on the contestant.

### Other pieces, as there is time

Games to play at the fair. What playtests turn up. The bosses' second look: whether each floor's last fight is its best one.

## How it is worked

- `overnight` is the branch everything is merged to, here only. It starts at `dffdd99` on `six-floors`, and takes in later commits of that branch.
- Each piece is built on a branch of its own by an agent, tests first, and merged when it passes.
- The rules in `CLAUDE.md` for co-op hold everywhere: rules without pictures, contestants as a list, all input as an Intent, determinism, plain data.
- Every change a player sees is looked at in the browser before it is called done.
