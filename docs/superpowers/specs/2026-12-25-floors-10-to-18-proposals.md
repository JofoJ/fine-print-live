# Floors 10 to 18

Written on 2026-12-25. **Jake approved the themes of all nine that day**, after asking for a mix of fantasy and sci-fi. The recurring world on 12, 15 and 18, and that Floor 18 is the last, are Jake's from 2026-12-22. The names, rules and bosses are Claude's proposals. One floor goes live at a time.

**10. Undertow.** *Fantasy.* A drowned temple town, run by whoever stayed when the sea moved in.
*Rule:* the tide. It comes and goes on a clock you can see; low water opens the short ways, high water shuts them and soaks whoever is in it.
*Boss:* the High Tide, who is only on the floor for half of it.
Design: `2026-12-25-floor-10-undertow-design.md`.

**11. Low Orbit.** *Sci-fi.* The show's own space station.
*Rule:* each room has a gravity switch. With it down, a hit throws everybody further, contestants included.
*Boss:* Mission Control, who is always counting down.

**12. Lesser Haven: Holding Over.** *Both.* The show left its machines behind, and the villagers have put them to work.
*Rule:* the towns are yours to hold. You choose which to stand in, and the neighbours you helped hold the others.
*Boss:* the Receiver, appointed to take possession of everything, politely.

**13. The Glasshouse.** *Sci-fi.* The garden of a starship, centuries overgrown, with its robot gardeners still at it.
*Rule:* it closes behind you, except where there is light.
*Boss:* the Perennial, who dies, and comes up again in another bed.

**14. The Giant's Kitchen.** *Fantasy.* You are an inch high. It is nearly dinner.
*Rule:* the Cook looks in. You hear the steps first; whoever is in the open when the door opens is put back on the board, monsters too.
*Boss:* Second Helping, which is what was left of the first.

**15. Lesser Haven: Double Booked.** *Both.* The rival show has landed its ship in the village, for the same night.
*Rule:* a rival crew takes places on the map while you do. What they reach first is theirs, and has to be won from them.
*Boss:* the Other Host, who is having a wonderful time.

**16. The Appeal.** *Fantasy.* A court for things that cannot die. You have asked for your contract to be read again.
*Rule:* what you did is evidence. Those you spared, helped or finished off speak for or against you, and each juror won takes one move away from the boss.
*Boss:* the Presiding Horror.

**17. Previous Contestants.** *Sci-fi.* A vault where past players are kept frozen. It is thawing.
*Rule:* they fight as contestants do, with real skills, combos and a dodge.
*Boss:* the Reigning Champion.

**18. Lesser Haven: Out of Contract.** *Both.* The door in the hill shows the machinery behind the world.
*Rule:* each town won over signs you out; how many have is how the last fight begins.
*Boss:* the Counterparty, the other name on your contract.

**Spares:** *The Weatherworks* (each room has a valve that sets the weather for both sides). *The Observatory* (light a constellation and the floor leans toward it). *The Clockworks* (every room plays its last ten seconds again, with you still in it).

Later skills come from a **second signing**, which is Jake's choice (2026-12-25): a contestant signs a second class. It is designed and built apart from the floors, on `team/second-class`, with the level cap. Jake has approved its design. Floor 10 needs neither. What it asks of the floors:

- The level cap goes to 99 before Floor 11 goes live.
- The second class's skills come by the floor entered, 12 to 17, and not by level.
- Floor 12 has `fair: true` and a `careers` desk, with a villager at it, in the room contestants arrive in. Its monsters are for about level 51 with two new skills, and can be beaten with one class.
- Floors 13 to 18 have the desk too.

## What limits the game at eighteen floors

| What | Now | At eighteen floors |
|---|---|---|
| Levels | `MAX_LEVEL` is 50. Two test players left Floor 9 at level 44 | An estimate from the XP of Floors 8 and 9: 50 comes during Floor 11, and seven floors give no level. The cap goes to 99 |
| Class skills | The last of the eight is learned at level 23, on Floor 4 | Fourteen floors teach no class skill. Filled by the second signing: skills on Floors 12 to 17 |
| Numbers by floor | Shop prices, monster health, gear, riders, segments and songs each have an entry for every floor | A test now asks each table for each floor and names what is missing (branch `night/eighteen`) |
| The save | The server took 32 KB for a world, and takes 64 from Floor 10 on. Two contestants who own everything there is come to 30.6 KB | About 41 KB with twelve new pieces a floor, so it fits. 64 KB can never be raised: a browser sends no more on the way out of the page. A test fails at 56 |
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
