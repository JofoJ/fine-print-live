# Full House, and milestones to the end: design

2026-12-27. Jake asked for it, and picked "Milestones + Full House" out of three.

## Why

Viewers and subscribers stopped mattering early. The last of five milestones was at 5,000, which is passed about
Floor 2, and Jake had 68,532. After it a crowd did nothing.

**It works if** there is something left to win on every floor there is, and a fight is played differently for being
watched. **It fails if** a perk is always on, is a trap, or if a save made before it is offered its old choices again.

## Approaches

| Way | For and against |
| --- | --- |
| Milestones alone | Least work. Viewers still do nothing in a fight |
| **Milestones and Full House** (picked) | One choice in each set asks for a crowd, so viewers matter in every fight |
| Both, and the vote of The Season | Sends help or trouble into every fight on every floor. The most to get wrong |

## Full House

A crowd is as big as what is on: more monsters and a boss draw more by themselves. So a **Full House is more viewers than
the fight alone would draw**: 14 times the resting crowd more. It ends under 10 times more, or with the fight.
What brings them in is what `excitement` counts already: kills, overkills, combos, dodges, big hits. A bot
with a class, the gear of the floor above and the level for it was in one for 24% to 70% of its fights, on six floors
from 2 to 14, and 45% on the whole. A first figure of four times was on for 92% of them, which is no moment at all.

`audience.full` is true or false. A bar under the viewers fills towards it, for somebody with a perk that asks for one.

## The eight milestones

One of three at each, at a cot, for good.

| Subscribers | In a Full House | Steady | Changes how you play |
| --- | --- | --- | --- |
| 10,000 | Roar of the Crowd: 15% more damage | Merch Golem: a cleared room pays gold by its viewers | Stunt Insurance: the first hit of a fight does nothing |
| 25,000 | Sustained by Applause: 1% of Health a second | Arcane Volume License: skills cost 20% less MP | Meet and Greet: sponsors' favor counts double |
| 50,000 | Flash Photography: stuns all near as it starts | Plot Armor, Enchanted: 10% more Health | Rerun in Syndication: 12% of aimed skills repeat |
| 100,000 | Standing Ovation: cooldowns 25% faster | Critical Acclaim: 12% more critical hits | A Fourth Signature: a fourth sponsor |
| 175,000 | Lightning Round: strikes the nearest three every 10 seconds | Prop Department: 25% to keep a used item | Director's Cut: 35% more under 30% Health |
| 300,000 | Crowd Surfing: dodges cost no Stamina | Seven-League Tour Boots: 10% faster on foot | Cliffhanger: under 30% Health, 30% more damage and twice the viewers |
| 500,000 | Prime Time: 20% less damage taken | Finale Clause: 25% more to bosses | Tenth Caller: every tenth kill readies every skill |
| 800,000 | Sold Out, All Realms: starts sooner, its perks are 50% stronger, 15% more damage | Household Name: 15% more damage | Renewed Again: stands up once more a floor |

The last one's 15% is a call made in the building: without it the perk did nothing for somebody who held no other.

The figures were set from a bot kept on its feet through part of nine floors, which passes 10,000 on Floor 3 and
800,000 on Floor 14. Floors 15 to 18 bring their own milestones.

## What must hold

- A save from before has five places for Format Changes and is given empty ones for the rest. It is not dealt again.
- What makes cooldowns faster also does so while a hit stops the clock.
- A Season has the first five milestones alone. A bot has 6,000 to 29,000 subscribers by its cot, so the next two would
  be offered there, and a season is a few rooms long with no sponsors to sign. Its balance stays as it was.
- Monsters are as they were. Later floors get easier for whoever chooses well, and by how much is measured.

## What it does to difficulty

A bot on five floors, four runs of each, with a class, a level and gear for the floor. Each column is against the same
runs with no late perk, as the game was. It is a rough measure: a few percent either way is chance.

| Floor (perks held) | Full House perks | Steady perks | The third column |
| --- | --- | --- | --- |
| 4 (1) | kills 2% faster, 5% less Health lost | the same | kills 5% slower, 40% less Health lost |
| 6 (2) | 7% slower, 3% less | 11% slower, 8% less | 6% slower, 18% less |
| 9 (4) | 6% faster, 9% more | 6% faster, 18% less | 6% faster, 55% less |
| 11 (5) | 22% faster, 14% less | 4% faster, 29% less | 14% faster, 57% less |
| 14 (7) | 2% faster, 40% less | 2% faster, 5% less | 5% faster, 40% less |

Stunt Insurance is most of the third column. Fights are at most about a fifth shorter, and safer.
