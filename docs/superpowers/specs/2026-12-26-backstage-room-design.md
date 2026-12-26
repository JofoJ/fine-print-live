# Backstage, a room: design

2026-12-26. **For approval. None of it is built.** The Season starts in a safe room you walk about in, not on a menu.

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

## To settle

1. One purse, or one for each class?
2. These five classes?
