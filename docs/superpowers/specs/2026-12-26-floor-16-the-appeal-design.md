# Floor 16: The Appeal

2026-12-26. **Jake's** (approved 2026-12-25): the title, that it is fantasy, a court for things that cannot die, that you have asked for your contract to be read again, that what you did is evidence, that those you spared, helped or finished off speak for you or against you, that each juror won takes one move away from the boss, and the Presiding Horror. **All else is Claude's**, names too, and can be overruled. Live floors stay as hard as they are.

For contestants who arrive at about level 65, alone or as two, with one class or two. The yardstick is Floor 15 as it is released, measured with the same bots **and the gear that the crates of the floors before give**: on Floor 14 a bare build made a boss look twice as long as it was.

## Intent

Nobody has read the contract twice before. You asked, and it turns out that there is a court for it. It has been sitting since before there were contestants, because nobody in it can die, and no case has ever been closed. They are delighted. You are the first thing on the list in four hundred years.

It is a grand, cold, candle-lit place that takes itself seriously, and everybody in it is dead and rather good company. The joke is procedure. The feeling under it is that somebody is, at last, reading what you did.

**It must not feel like the Archive** (Floor 4: paper, dust, a library) **or the Eviction** (Floor 9: a siege). Black and white marble, bone, dark blue velvet, red wax, thousands of candles, and a very long way up. The whole floor goes up one hill of steps, and the scales over the last door can be seen from the first room. They hang level when you come in, and they move.

**Not wanted:** a sermon. Whoever finishes off everything they meet has a good floor and a fair fight. Nothing here says that they are wrong. No dialogue exam, no wait, and nobody is judged for a thing they could not have known.

## The rule: at your mercy

`src/game/mercy.js`, state `game.trial`, null on a floor whose drawing has no `court`. Plain data, no chance in it.

- **Nothing here dies of being beaten.** A monster of the court whose Health is gone **goes down**: to a heap of bones, a folded sheet, a helmet that says "oh". It lies there for 5 seconds in a ring that runs down.
- **Hit it again, and it is finished.** Any blow does it, a burn or a puddle too. That is what happens to whoever never thinks about it, and it is quite all right. It leaves its effects: a Health Orb's worth of Health, small, for whoever finished it.
- **Press E by it, and it is let go.** No time is taken, only the way there. It gets up, bows, and leaves by the nearest wall. It cannot be hurt from the moment of the press.
- **Do neither, and it gets up** with a third of its Health, once. The second time it is finished by itself. So a room always ends.
- **Each room has one juror**, who sits up in the gallery in plain sight, and has a name and a face. When the room is won they vote: **for you if at least half were let go**, and against if not. A lamp by their seat says how it stands all the while, green round or red square, so that it is never a surprise.
- **What you did before counts.** Each juror has **one thing on file about you** from an earlier floor, read out as the room begins: a favour done, somebody helped, somebody beaten who had it coming, a thing said. It counts as two let go, or as two finished, in that room. With nothing on file it counts as nothing. It is always true, and it is taken from the record that the saved world keeps (`f13:told:wake`, `f14:told:laid`, `f9:beat:the_undersigned`, and so on). None is against you for a thing that the game told you to do.
- **What a juror is worth: one move of the last boss**, named on their lamp from the start. Win them and the move is struck out, and the boss is told so in the middle of using it. Five jurors for five moves out of nine; four are always his.
- **What the others are worth.** Whoever finishes has been given Health all the way up, and a juror against you gives your side something as well: **their seat is empty in the last room, and falls down when he strikes the bench**, on whoever is below, him too, twice. So both ways lead to a fair fight, and mercy to a calmer one. Measure it: a fight with five jurors won should take less Health, by a fifth, and no less time.
- **Events:** `atMercy { id, seconds }`, `letGo { id, by }`, `finished { id, by }`, `jurorVotes { juror, roomId, vote }`, `moveStruckOut { move }`, `evidence { juror, line }`.
- **State:** `game.trial = { jurors: [{ id, roomId, vote: null | 'for' | 'against', move }], down: { [enemyId]: { left, again } }, tally: { [roomId]: { go, done } } }`. Saved as `trial`: only the votes. Worlds saved before it have none.
- **Two contestants** have one trial between them. Either may let somebody go. What is on file is anything that either did.
- **The bot** plays it by `ai.mercyWay`: 'finish' (as if it knew nothing), 'spare' (goes to whoever is down if it is less than 4 m), or 'usual', which spares what is within 2 m.

It works with every build, and that has to be looked at: fire, thorns and companions finish things for their owner. For them the press must be worth the walk, or simply not be missed. Nothing in a skill changes for it.

## The map

`src/world/floors/theAppeal.js`. One hill, all of steps and landings, in three turns, with a second way up at the back for those who work there. Seven rooms to fight in, the key room, the last room, two safe rooms. About the ground of Floor 14.

| Room | Role | What it is |
|---|---|---|
| The Night Porter's Lodge | start | You are given a number. It is a very long number. Shop, cot, Career Fair |
| Lost and Unclaimed | fight | Umbrellas, crowns, a horse |
| The Long Queue | fight | Ropes that lead round and round. Some have been in it for centuries, and let you through |
| The Ossuary, Alphabetized | fight | Bones, filed. Walls that can be broken |
| The Robing Room | fight | Mirrors, and robes with nobody in them |
| The Bell Loft | fight, open | The way outside: wind, a bell, and the whole hill below |
| Exhibits A to M | fight | Things from every floor so far in glass cases, labelled wrongly |
| The Candle Gallery | fight, rank 1 | One candle for each case still open |
| The Cloister | safe | A garden for those with time. Somebody has kept it for nine hundred years |
| The Clerk's Office | key | A desk with a sword in it |
| The Court of Last Resort | exit | The bench, the scales, twelve seats |

Any five jurors heard, whichever way they voted, open the Clerk's Office. The key opens the court.

## Monsters

Seven kinds and two bosses, levels 63 to 65, the key 67, the boss 69. `appealMonsters.js`. Old bones with good manners. Each has its own way of going down, told by its outline.

| Id | Name | What it is for |
|---|---|---|
| `bony_bailiff` | The Bailiff, Mostly Bone | Holds out an arm that is not joined on. The arm goes on by itself |
| `veiled_witness` | The Witness, Veiled | Points at somebody, and all the others go for them |
| `sworn_candle` | The Candle, Sworn In | Small, several. Each is blown out by a dodge through it |
| `robe_with_nobody` | The Robe With Nobody In It | What hits it from in front goes through. From behind it is held up by a hook |
| `gargoyle_usher` | The Usher, of Stone | Slow, and shuts a way across the room with a rope for four seconds |
| `long_deceased` | The Long Deceased | Brings one who is down back up. Beat it first, or let them go before it gets there |
| `flying_objection` | The Objection, Sustained | A word with wings. It is louder each time that it comes back |

**The Clerk of the Court** (`the_clerk`, key). Four arms, four pens, and one of them is a sword. She writes on the floor, and what is written there happens when she has finished the line: read it, and stand elsewhere. *Struck From the Record* rubs out the safest corner of the room. She goes down once, like anybody: **finish her or let her go, and the last door is opened by it either way**, with a different line.

**The Presiding Horror** (`presiding_horror`, exit). As tall as the room, robed, with a wig that is an animal and is asleep. Nobody has seen what is under the robe, and he would rather that it stayed so. He is fair. He is very fair, and he is enormous.

- Nine moves. **Four are always his**: the gavel (a ring that starts where he strikes), a sweep of the sleeve, *Approach the Bench* (he pulls, and it is best to be behind something), and *Order* (all is still for a second, and whoever attacks in it is stunned: told of by the candles standing up straight).
- **Five belong to the jurors**, one each: chains in lines, a cage dropped where you stand, the dead of the gallery thrown as skulls, the dark that comes in from the walls, and the double sentence, which is any of the others twice.
- When a juror for you hears their move begin, they stand up and say no. It is stopped, and he is open for two seconds, the first time. From then on it is struck out.
- **At a third of his Health the wig wakes up.** It has not been told about any of this.
- He goes down, like everybody. **You may let him go.** No one ever has. It is the last thing asked on the floor.

Meant: a minute and a half to two and a half for one contestant, with either way of getting there.

## People

At least eight with something to say that changes, two favours, and the choice at the end. To begin with: the Night Porter, who remembers everybody's number; somebody who has been in the queue for so long that they have a family in it; the keeper of the cloister; the wig's owner, who would like it back; five jurors, who can be talked to afterwards, whichever way they voted, and say why.

**Your counsel is the Lobster from Floor 2.** He told the Inspector that his name was Appeal, because nobody had asked him before, and it turns out that a name like that gets you a good many letters. He has read law in the tank. Whoever never met him has never met him, and he introduces himself.

**Clause is called as a witness.** It is Clause's own contract that is being read. For the first time somebody asks it a question that it has to answer, on oath, in front of everybody: whether it has ever read the last page. Its answer is the shortest line that Clause has in the game. This leads to Floor 18, where there is another name on that page, and to Floor 17: the court has the list of all who signed before you.

**What the judgment is** depends on nothing but what you choose at the end, and it is good either way. The contract stands. One line of it is struck out, and Clause does not say which.

## Gear

Twelve pieces, `appealGear.js`, fantasy and sci-fi, things that were handed in as evidence. New perks, none a copy: something for letting go and something for finishing (they must be worth the same), for standing still, for being the last one hit, for a second chance at a move. No more than about 10% above the best of Floors 14 and 15, by the gear bench. Each of the seven rooms' crates has one.

## Looks and sound

Marble in black and white is hard on monsters: pale bone on white disappears. The floor is dark blue and grey, white only at the edges of steps, and every monster has a dark outline and one strong colour, red wax or gold. Judge them on the real floor. Candles are the light, and there are hundreds: one mesh for all of them, no lamp each. Who is down has a ring, and the ring is the only round thing on the floor.

Music: an organ that is enjoying itself, a choir of those who have time to practise, a clock. When a juror votes for you one more voice joins the choir, and stays until the end.

## Who builds what

| Branch | What |
|---|---|
| `night/ap-rule` | `mercy.js`, votes, evidence out of the record, the save, the bot, what the HUD and the map say |
| `night/ap-map` | `theAppeal.js`, the hill, the gallery and the seats, furniture, candles |
| `night/ap-monsters` | Seven kinds, the Clerk, the Presiding Horror and the wig |
| `night/ap-people` | People, evidence lines, favours, Clause on oath, gear |
| `night/ap-songs` | Music, the voices that join, the sounds of the events |

Names to join by: those of the state and events above; a room's `juror: { id, move }`; `dungeon.court`; a kind's `mercy: true`; the bosses `the_clerk` and `presiding_horror`.

- `CLAUDE.md`, `docs/THEME.md`, the common brief, and what Floors 13 to 15 taught. Run `npm run floor-names` again when the real monsters take the place of stand-ins: on Floor 14 the Highlight Reel still had the bosses of Floor 13.
- Keep out of `careers.js`, `sheet.js`, `hudStrip.js`, the class panels and `MAX_LEVEL`.
- A way back is written before it goes out.

## Least sure of

Whether a press of E in the middle of a fight is a pleasure or a chore: **build this first, with stand-ins, and play it before anything else is made.** If it is a chore, a dodge through somebody who is down lets them go instead. Whether five seconds is long enough for whoever fights from far off. Whether evidence from earlier floors is understood without being explained.
