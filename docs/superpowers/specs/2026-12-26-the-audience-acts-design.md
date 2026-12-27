# The audience acts: design

2026-12-26. Approved, and built. Where the numbers below differ from the ones first proposed, they are the ones in the game.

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

> **VEX DARES YOU** Dodge through 2 attacks · 1/2 · +50% Encore

- **When:** 2 seconds into three fights of a run, never the first. One at a time.
- **Taking it:** you do it. There is nothing to accept, and ignoring it costs nothing.
- **It ends** with the fight, and says whether it was met.
- **Who asks:** one of the four sponsors of Addenda, more often one you already hold an Addendum from.

| Dare | Pays |
| --- | --- |
| Vex Halloran: Dodge through 2 attacks | Encore, half full |
| Vex Halloran: Take no hit for 10 seconds | 40 gold |
| Vex Halloran: Beat one with a trap | 40 gold |
| The Duchess: Set off 2 combos | Encore, half full |
| The Duchess: Beat 2 within 3 seconds | 40 gold |
| Brazen Choir: Land an overkill | 40 gold |
| Brazen Choir: Win without a skill | Its next three Addenda, a rarity up |
| The Kindly Void: Win at half Health or less | 15% of Health |
| The Kindly Void: Win without a potion | Its next three Addenda, a rarity up |

Gold is 80 after the safe room. A dare that the room or the build cannot meet is never made: no trap dare without a
trap, no combo dare before anybody has set one off, no potion dare to somebody who has none or needs none.

Changed in the building: two dodges and two combos in place of three, as half of the fights are over in 16 seconds; and
the overkill, so that each sponsor has two.

## The vote

A two-sided bar beside the viewers, **HELP** and **TROUBLE**, that moves as you fight. When the room clears, the side
that is ahead wins, and the result is named at the doors. It lands 3 seconds into the next fight, after a warning.

**What moves it.** The crowd wants a close fight:

- Winning easily, or doing nothing for 8 seconds, moves it to trouble.
- Being hurt, by how much of your Health it took, moves it to help. So does every second under 30% Health.

So it also evens out a run, in the open, where you can see it and play to it.

| Help | Trouble |
| --- | --- |
| A Healing Potion is thrown in | Two ordinary monsters join. Both pay |
| Lightning hits every monster once | The lights go out for 10 seconds. Viewers count double |
| Every monster is Demoralized for 6 seconds | One monster becomes the crowd's favorite: half as much Health again, and it drops gold |
| Your Encore fills by half | The floor is wet for 10 seconds |

- **When:** a vote is open in every other fight, so that it stays an event: rooms 1, 3, 7 and 9.
- **Limits:** trouble never lands on anyone under 25% Health; it waits. No result comes twice in a run, and none that a
  door's fine print already does. Help is never needed to win.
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
- What lands uses what is there: the house numbers of the clauses, `admitGuests`, statuses and the Encore's charge.
- The dares count the events that sponsors' likes are counted from already.
- Bots ignore dares and live with votes. 300 bot runs before and after say what it does to difficulty.

All three steps are built.

| Step | You can play |
| --- | --- |
| 1 | The vote, with all eight results |
| 2 | Dares |
| 3 | Clause's lines for both, and tuning |

## Later, and speculative

Because a vote is one value with two sides, a real one could stand in for it. A streamer's chat could do the voting.
Dead Cells has a mode in which chat votes on a run. It would need the vote on the Intent, so that a recording still
replays, and a connection to the chat service. Not part of this.

## Decided

The next fight; yes, but under 25% Health and not 30%; and yes. The questions were:

1. **Does the vote land in the next fight, or in this one?** I recommend the next. Fights here often last 10 to 16
   seconds in bot runs, too short to watch a bar, see the result and use it. It also makes the doors matter more.
2. **Should trouble be possible at all without asking for it?** I recommend yes, because it always pays and never lands
   on anyone who is nearly down.
3. **Are the names right?**
