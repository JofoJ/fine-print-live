# Floors 10 to 18: proposals

Written on 2026-12-25 for Jake to choose from. Nothing here is built.

**Already Jake's** (recurring world design, 2026-12-22): Floors 12, 15 and 18 are the same world as 3, 6 and 9, larger each time and with more towns. Floor 18 is the last floor of the game. **Everything else below is Claude's proposal.**

## The floors

**10. Undertow.** A drowned temple town, run by whoever stayed when the sea moved in.
*Rule:* the tide. It comes and goes on a clock you can see; low water opens the short ways, high water shuts them and soaks whoever is in it.
*Boss:* the High Tide, who is only on the floor for half of it.

**11. The Weatherworks.** The plant where the show makes its storms, and bottles the ones that went well.
*Rule:* each room has a valve. Whoever turns it sets the weather for both sides: rain soaks, frost slows, lightning looks for the tallest.
*Boss:* the Long Range Forecast, who says what comes next and is right.

**12. Lesser Haven: Holding Over.** The lease ran out on Floor 9 and nobody left. The show is gone from town, and so are its stalls. Four towns.
*Rule:* the towns are yours to hold. You choose which to stand in, and the neighbours you helped hold the others.
*Boss:* the Receiver, appointed to take possession of everything, politely.

**13. The Glasshouse.** A jungle under one roof, planted by somebody who meant to come back.
*Rule:* it grows. Ways you cut close behind you, and nothing grows where you have put a light.
*Boss:* the Perennial, who dies, and comes up again in another bed.

**14. The Giant's Kitchen.** You are an inch high. It is nearly dinner.
*Rule:* the Cook looks in. You hear the steps first; whoever is in the open when the door opens is put back on the board, monsters too.
*Boss:* Second Helping, which is what was left of the first.

**15. Lesser Haven: Double Booked.** Another show has booked the same town for the same night. Five towns.
*Rule:* a rival crew takes places on the map while you do. What they reach first is theirs, and has to be won from them.
*Boss:* the Other Host, who is having a wonderful time.

**16. The Appeal.** A court for things that cannot die. You have asked for your contract to be read again.
*Rule:* what you did is evidence. Those you spared, helped or finished off speak for or against you, and each juror won takes one move away from the boss.
*Boss:* the Presiding Horror.

**17. Previous Contestants.** Where the show keeps everybody who got this far, on plinths.
*Rule:* they fight as contestants do, with real skills, combos and a dodge.
*Boss:* the Reigning Champion, who has your own bars, as you wore them down from Floor 16.

**18. Lesser Haven: Out of Contract.** The whole map. The survey line is gone and there is a door in the far hill. Six towns.
*Rule:* the way out needs signatures. Each town has one to give; how many you bring is how the last fight begins.
*Boss:* the Counterparty, the other name on your contract. Clause has to read it out, and may read it your way.

**Spares, to swap in anywhere between:** *The Observatory* (light a constellation and the floor leans toward it). *The Clockworks* (every room plays its last ten seconds again, with you still in it).

## Questions only Jake can answer

1. Which of 10, 11, 13, 14, 16 and 17 stay, go, or change places?
2. Is the last boss the Counterparty, with Clause taking a side at the end? It gives the narrator a part in the ending.
3. Floor 9 is written as the last visit to Lesser Haven. If the show goes on to 18, its last lines need to leave the door open. Is that all right?

## What limits the game at eighteen floors

| What | Now | At eighteen floors |
|---|---|---|
| Levels | `MAX_LEVEL` is 50. Two test players left Floor 9 at level 44 | An estimate from the XP of Floors 8 and 9: 50 comes during Floor 11, and seven floors give no level. Needs a higher cap or another reward |
| Class skills | The last of the eight is learned at level 23, on Floor 4 | Fourteen floors teach no class skill. **This is the larger gap.** Jake's to decide: later skills, a second class, or upgrades |
| Numbers by floor | Shop prices, monster health, gear, riders, segments and songs each have an entry for every floor | A test now asks each table for each floor and names what is missing (branch `night/eighteen`) |
| The save | The server takes 32 KB for a world. Two contestants who own everything there is come to 30.6 KB | **Too large in that worst case:** 36.6 KB with today's gear, 41.1 KB with twelve new pieces a floor. An ordinary save is far smaller. The limit, or how gear is written down, has to change before Floor 10 |
| The record of what happened | 159 entries of 400 at most | 366 at most. It fits, and filling it is no longer silent (branch `night/eighteen`) |
| Segments | Nine, one a floor and none twice. Eight are used | None are left from Floor 11 on. Needs new ones, or leave to repeat |
| The download | 850 KB gzipped, against 726 KB for the six floors that are live | About 1.1 to 1.2 MB, if the next nine cost what these did |
| Opening Lesser Haven | The rules' part of opening Floor 9 took 157 ms on a busy Mac | Ground of twice the size took 549 to 636 ms, about four times as long. The fences round open ground are the part that grows worse than the area, and can be made quicker |
| Length | A good test player takes about an hour for nine floors | About two hours. A person takes longer |

## Later class skills: three ways, for Jake to choose from

Nothing of this is built. Each makes contestants stronger, so whatever is chosen should start on Floor 10: before that it would make the floors that are there easier, and Jake wants those left alone. The new floors are then tuned for it.

1. **A second signing.** The Career Fair is back in Lesser Haven on Floor 12, and you sign for a second class. Its eight skills come at levels 45 to 60, into the same two bars.
   *Cost:* smallest, as the skills are there. The work is in how pairs of classes play together, and in the level cap.
2. **Amendments (my pick).** From Floor 10 on, once a floor, you change one of your own skills, one of two ways each time: wider, twice, leaves a field, costs Health in place of MP.
   *Cost:* medium. About ten amendments that fit any skill of the right shape, and a panel to choose in. It makes the skills you know new again, one at a time, and needs no higher level.
3. **New skills for every class.** Two more each, on Floors 10 and 14.
   *Cost:* largest. About fifty new skills with icons, effects and tests, and two bars that are full already.

No difficulty is changed by any of this: Jake's word of 2026-12-25 is that what is live stays as it is.
