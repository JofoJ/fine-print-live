# Backstage, a room: design

2026-12-26. Approved and built 2026-12-27; the last section says what changed on the way. The Season starts in a safe room you walk about in, not on a menu.

## What was asked for

- A run starts in a safe room, where you choose a class.
- More classes than the three there are.
- What carries over between runs is dealt with there, for that character, and not on a menu screen.
- It looks unlike the floors.

## The room

It keeps the name **Backstage**, and is the show's own place, not Floor 1's: black boards, red velvet, brass, rows of bulbs,
and past the edge of the stage the dark, where the audience's eyes are. The Break Room halfway through a run stays as it is.

| In the room | What it does | Replaces |
| --- | --- | --- |
| Eight marks on the boards, a figure on each | Walk up and its card opens: how it plays, weapon, two skills. Interact, and you are that class | The three cards |
| A dummy | Hit it. Try K and L before you choose. It pays nothing | Nothing: this is new |
| Your File, a desk | Royalties, Retainers and the other ways to start, opened on the class you are | The Your File page |
| A clock on the wall | The Term, on or off | The switch |
| Four doors, a sponsor's crest over each | Go through one: it pays for the first room, and the run begins | The row of sponsors |

- You come in as the class you were last, so the shortest way is straight to a door.
- **Go again on the results card stays one press.** The room is for a first run, for changing class and for spending.
- All of it works by keyboard alone or controller alone, as now.

## Classes

All 24 classes already have eight skills each that work in real time, so a class costs a pair of first skills, two weapons, a
balance pass and a place in the room. Each was tried with its first two skills and a likely weapon, 40 runs, by the bot that
plays like a person. The three there are won 34, 38 and 39.

| Class | Won of 40 | Plays by | |
| --- | --- | --- | --- |
| Phase Runner | 40 | Blinking from one to the next | **Add**, weakened |
| Psion | 37 | Healing off a crowd it hurts | **Add** |
| Tidecaller | 36 | Moving the whole room with water | **Add** |
| War Bard | 35 | Stunning on the beat, up close | **Add** |
| Void Assassin | 32 | Waiting, one kill, then the next | **Add** |
| Hardlight Sentinel | 40 | Shields that push back | Later: much like the Bouncer |
| Cleric | 34 | Holding one patch of ground | Later |
| Electrician | 28 | Chained lightning | Later, with a better pair |
| Plaguebringer | 10 | Poison, and walking away | Not with this pair |
| Illusionist | 4 | Decoys | Not with this pair |

40 runs are enough to tell 4 from 35, not 32 from 36. The other eleven were not tried.

## What carries over, by character

Proposed: **one purse, a career for each class.** Royalties are earned by whoever you play and spent on whom you like. The other
weapon, the other first skill, runs, finishes and furthest room belong to the class. Retainers are shared.

The alternative is a purse for each class. It makes each one a character of its own, but a new class then starts with
nothing, which is a reason not to try the five new ones.

Either way the rule of `2026-12-26-after-the-run-design.md` holds: a choice, not a bigger number.

## How it would be built

- **A stop before the first**, so the room is a chamber like the rest, and the room system, the views and the bot run on it. It
  needs a look and furniture of its own. `theaterCurtain`, `auditorium`, `brassTrim` and `bulbs` exist already.
- **Class, Royalties and the Term become commands on the Intent**, as every other choice is, so that a recording replays.
  Today the page makes those choices before the rules start.
- **Files kept already are read as they are.** Runs and the furthest room were never counted by class, so those start at nought.

| Step | You can play | Done when |
| --- | --- | --- |
| 1 | The room, the three classes and the four doors | A run starts from it with a keyboard or a controller alone, and a replay gives the same state |
| 2 | Your File at its desk, the clock and the dummy | Nothing is left on the old page, which goes |
| 3 | The five classes | Each wins within 10 in 100 of the three, over 300 runs |

## Settled

1. One purse of Royalties, and a career for each class. Jake.
2. These five classes. Jake.

## As built, and what changed

- **The clock stands by the desk,** not between the doors. A door takes a press before anything else does, so a hand put
  out for the clock could have begun the run. A test keeps everything in here out of reach of the doors.
- **The Phase Runner goes in with Target Lock and Fast-Forward.** With Blink Strike bots won 98 to 100 of 100, whatever went
  with it, because a kill has it ready again. Coaching can still teach it in a run, but it is not one to start with.
- **A desk order, a class and the Term are on the Intent,** and a recording of the room and the run after it replays to the
  same state. The run is the same, step for step, as one begun without the room.
- **The dummy pays nothing, and nothing is used up in here:** Health and MP come back by themselves, and the run begins
  with a full pack.
- **Leave the building**, on the pause card, goes to the first screen. In a run it is Leave the run, and goes Backstage.
- **The numbers by class** are at the desk, and those of one class on the card at its mark.

- **There is a door for each of the eight sponsors.** The live game went from four to eight while this was being built, all of
  them to be picked Backstage. The stage is 25 metres wide for it: six doors upstage and two in the wing. The desk and the clock
  are down by the footlights, away from all of them.

## Balance

These are from when a run was eleven rooms on one floor. The section after this has the three-floor run.


Runs won by the bot that plays like a person. The first three win 84 to 92 in 100 as measured the same way, so the limit
of 10 either way is met by all five. The other weapons were run on the first 150 of the same seeds, and the limit is 5.

| Class | Goes in with | Won of 300 | Other weapon | Won of 150, against the usual |
| --- | --- | --- | --- | --- |
| Phase Runner | Dagger; Target Lock, Fast-Forward | 270 | Low-Tide Staff | 137 against 135 |
| Psion | Wand; Mind Probe, Psychic Wail | 275 | Dagger | 129 against 132 |
| Tidecaller | Low-Tide Staff; Water Jet, Lifeline | 254 | Dagger | 131 against 127 |
| War Bard | Arc Lance; Sonic Spike, Fanfare | 264 | Stun Baton | 135 against 132 |
| Void Assassin | Dagger; Marked for Later, Lie in Wait | 269 | Arc Lance | 140 against 133 |

- 150 runs leave a margin of about 7 in 100, so those are likely inside the limit, not proven to be.
- **Another first skill was not measured for these five.** It missed its limit for two of the first three.
- A bot says who wins, not who is fun. That is for people to say.

### In the three-floor run

40 runs a class by the same bot, first weapon and first two skills, no tuning since the run grew from eleven rooms to 24.

| Class | Won of 40 | | Class | Won of 40 |
| --- | --- | --- | --- | --- |
| Bouncer | 35 | | Psion | 38 |
| Stunt Double | 21 | | Tidecaller | 32 |
| Pyromancer | 20 | | Phase Runner | 27 |
| | | | Void Assassin | 22 |
| | | | War Bard | 14 |

40 runs leave a margin of about 15 in 100. The War Bard is likely the hardest now and the Psion among the easiest. **Not settled.**
