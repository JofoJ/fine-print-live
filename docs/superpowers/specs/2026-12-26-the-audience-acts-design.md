# The audience acts: design

2026-12-26. For approval. Nothing here is built.

## The idea

Today viewers are a number in the corner. They fill the Encore and turn into subscribers, but they never do
anything. This gives them two ways into a fight:

1. **A dare.** A sponsor asks for something, during the fight, and pays if you do it.
2. **The vote.** The crowd decides what lands in your next fight: help or trouble.

How you fight decides both. Neither is a dice roll that happens to you.

## Settled already

- The Performance Review and The Regional Manager stay as they are. No dare is made there and no vote lands there.
- No mouse. Neither one needs a button of its own.

## Dares

One line under the viewers, with the sponsor's name, a count and what it pays:

> **VEX DARES YOU** Dodge through 3 attacks · 1/3 · Encore +50%

- **When:** 2 seconds into about one fight in three. One at a time.
- **Taking it:** you do it. There is nothing to accept, and ignoring it costs nothing.
- **It ends** with the fight.
- **Who asks:** one of the four sponsors of Addenda, more often one you already hold an Addendum from.

| Dare | Pays |
| --- | --- |
| Dodge through 3 attacks | Encore, half full |
| Set off 3 combos | Encore, half full |
| Finish without a potion | That sponsor's next three Addenda, a rarity up |
| Take no hit for 10 seconds | 40 gold |
| Beat 2 within 3 seconds | 40 gold |
| Finish under half Health | First Aid, 15% |
| Finish without a skill | That sponsor's next three Addenda, a rarity up |
| Beat one with a trap or the floor | 40 gold |

A dare that the room or the build cannot meet is never made: no "dodge" dare without an attacker, no "trap" dare
without a trap. All the numbers here are first guesses, to be measured.

## The vote

A two-sided bar beside the viewers, **HELP** and **TROUBLE**, that moves as you fight. When the room clears, the side
that is ahead wins, and the result is named at the doors. It lands 3 seconds into the next fight, after a warning.

**What moves it.** The crowd wants a close fight:

- Winning easily, or doing nothing for 8 seconds, moves it to trouble.
- Being under 30% Health, or a close call, moves it to help.

So it also evens out a run, in the open, where you can see it and play to it.

| Help | Trouble |
| --- | --- |
| A Healing Potion is thrown in | Two ordinary monsters join. Both pay |
| Lightning hits every monster once | The lights go out for 10 seconds. Viewers count double |
| Every monster is Demoralized for 6 seconds | One monster becomes the crowd's favorite: half as much Health again, and it drops gold |
| Your Encore fills by half | The floor is wet for 10 seconds |

- **When:** a vote is open in every other fight, so that it stays an event.
- **Limits:** trouble never lands on anyone under 30% Health. Help is never needed to win.
- **Trouble always pays**, so a strong player can go looking for it.
- **With the doors:** the result is known before you sign, so it changes which door is best. A wet floor is good news
  if you carry lightning.

## Names

| Name | What it is |
| --- | --- |
| Dare | What a sponsor asks for during a fight |
| The Vote | The crowd's choice for your next fight |
| Help, Trouble | Its two sides |
| Crowd Favorite | The monster that the crowd has made stronger |

## How it would be built

- Rules in `src/game`, seeded, as plain data on the season: `season.dare` and `season.vote`. A recorded run replays.
- What lands uses what is there: the house numbers of the clauses, `admitGuest`, statuses and the Encore's charge.
- The dares count the events that sponsors' likes are counted from already.
- Bots ignore dares and live with votes. 300 bot runs before and after say what it does to difficulty.

| Step | You can play |
| --- | --- |
| 1 | The vote, with all eight results |
| 2 | Dares |
| 3 | Clause's lines for both, and tuning |

## Later, and speculative

Because a vote is one value with two sides, a real one could stand in for it. A streamer's chat could do the voting.
Dead Cells has a mode in which chat votes on a run. It would need the vote on the Intent, so that a recording still
replays, and a connection to the chat service. Not part of this.

## To decide

1. **Does the vote land in the next fight, or in this one?** I recommend the next. Fights here often last 10 to 16
   seconds in bot runs, too short to watch a bar, see the result and use it. It also makes the doors matter more.
2. **Should trouble be possible at all without asking for it?** I recommend yes, because it always pays and never lands
   on anyone who is nearly down.
3. **Are the names right?**
