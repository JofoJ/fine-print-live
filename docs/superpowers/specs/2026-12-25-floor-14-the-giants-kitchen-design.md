# Floor 14: The Giant's Kitchen

The theme, that the Cook looks in and puts back on the board whoever is in the open, monsters too, and Second Helping, which is what was left of the first, are what Jake approved on 2026-12-25. Everything else here is Claude's proposal. Floors 1 to 13 stay as hard as they are. Tuned for contestants who **arrive at about level 59 and leave at about 62**, alone or as two, with one class or two.

## Intent

You are an inch high, and it is nearly dinner. The kitchen belongs to a giant who has no idea that there is a show on, or a you. She is not cruel. She is cooking, she is a little short-sighted, and she likes things to be where she left them.

**It must not feel like the last garden or the last ship.** The Glasshouse is dim, green and wet; this is warm, bright and dry: scrubbed wood, blue and white china, copper, steam and evening sun through one enormous window. Its size is the joke and the wonder: a teapot is a chapel, a bread knife is a bridge, a cookery book is a wall.

What makes it one place is **the worktop**. The whole floor is one long top that goes round three sides of the kitchen, and the same few giant things are seen from everywhere: the window over the sink, the kettle on the hob, the dresser, and the table with one lamp over it, where dinner is to be. A blackboard in the first hall has **the menu**: each room won is a course crossed off it.

**Not wanted:** a wait, a hiding game, a death out of nowhere, or a rule that only hurts. Nobody has to hide to get through, and being caught never takes any Health.

## The rule: the Cook looks in

`src/game/cook.js`, state `game.cook`, null on a floor whose drawing gives no `covers`. Plain data; its clock has no randomness.

- **When.** In a room that is being fought in, and nowhere else. First after 6 s, then every 14 s (built as 12 and 16: with the gear a contestant has by then a room was over before she came twice, and hiding was worth nothing). Nothing happens in a hall, a won room or a safe one.
- **It is told of, three times over.** 4 s before: steps, each louder than the last, crumbs that jump at each, and a mark at the top of the screen that fills. In the last second the light under the door goes across the floor. With the sound off it is as plain.
- **Then the door opens, for a moment.** Whoever is **in the open**, contestant or monster, is picked up and **put back on the board**: the chopping board in the middle of every room. They are set down in a ring on it, a contestant stunned for 1 s and a monster for 1.8 s. No Health is lost by it. **If no contestant is caught**, the monsters lie there for 4.5 s and take 1.4 times the damage until they wake. (Built and measured on 25 December: with the seconds first written here, hiding was worth 2%.)
- **Cover.** `dungeon.covers`: `{ id, roomId, x, z, radius }`, three or four in a room, the nearest about 6 m from its board: an upturned cup, a colander, a lettuce leaf, a sieve. Whoever is under one is not seen. It is no wall: one walks under, and it is drawn see-through while anybody of yours is there. Room for all of two contestants.
- **Vermin know.** A kind with `scuttles: true` makes for cover as the steps begin, if one is near and nobody is in the way. Food does not: it has never been looked at in any other way.
- **A boss** is too big to be put anywhere. Hers have uses of their own for it, below.
- **What it is for.** Get under something and the room is served to you: everything else in a ring on the board, asleep for four and a half seconds. Be caught, and you are on it with them, and awake first. So both are something, and one is better.
- **Events:** `cookComes { roomId, seconds }`, `cookLooks { roomId, caught: [ids] }`.
- **A save** holds nothing of it: no fight is ever saved.
- **The bot** plays it by `ai.cookWay`: 'hide' (under the nearest cover if it can be there in time), or 'never'. Hiding should be worth a tenth to a quarter of a fight's time, as the lamps are.

## The map

`src/world/floors/theGiantsKitchen.js`. The worktop goes round three sides in a horseshoe, with a shelf over it that is the second way round, by strings, spoons and a tea towel. Seven rooms to fight in, the key room, the last room, two safe rooms.

| Room | Role | What it is |
|---|---|---|
| The Bread Bin | start | Where the small people of the kitchen live. Shop, cot and the rest |
| The Draining Board | fight | Cups upside down, all of them cover. Puddles Soak |
| The Spice Rack | fight | Walls of jars, and pepper on the floor |
| The Cutlery Drawer | fight, dark | Long and divided. Light comes in where it was not quite shut |
| The Fruit Bowl | fight | Round, blue and white. An orange is as big as a cottage |
| The Cookery Books | fight | One lies open. The floor is a recipe, and it is worrying |
| The Cold Shelf | fight | Butter, cheese and frost. Cheese is good cover |
| The Hob | fight, rank 1 | Four rings. One at a time glows, and then is hot |
| The Tea Caddy | safe | Halfway. It smells wonderful. Shop, cot |
| The Dresser, Top Shelf | key | The Mouse in Residence's, among the best plates |
| The Dinner Table | exit | A white cloth, one lamp, one place laid |

The key opens the way to the table. Any four courses off the menu open the Dresser (`permit`, as on Floors 12 and 13).

## Monsters

Levels 46 to 48, the key 51, the boss 54. Vermin, who hide, and food, which does not.

| Id | Name | | What it is for |
|---|---|---|---|
| `knighted_silverfish` | The Silverfish, Knighted | vermin | Charges down a line with a cocktail stick, and has to turn round |
| `larder_moth` | The Larder Moth | vermin | Flies. Shakes flour down in a cloud, and goes to whatever is brightest: a contestant that burns, or the lamp |
| `loose_peppercorn` | Peppercorn, One of Many | food | Small, several, and they roll. Each bursts, and the burst can be sent back among them |
| `unset_jelly` | Jelly, Not Yet Set | food | Slow and big. Blunt blows only wobble it; a chill sets it, and then they do not |
| `unattached_lid` | The Lid, Unattached | food's friend | Stands before the others and turns what comes from in front. Go round it |
| `bitter_gingerbread` | Gingerbread, Embittered | food | Comes to pieces as it is hurt, and throws them |
| `overworked_whisk` | The Whisk, Overworked | utensil | Goes round and round over a widening ring, then is dizzy for two seconds |

**The Mouse in Residence** (`resident_mouse`, key). As big as a horse, in a thimble and half a colander, with a fork. A tenant, he says, of long standing. *Forked Tongue* is three thrusts; *Best China* rolls plates across the shelf in lanes; *Under Glass* drops a tumbler over where you stand, seen first. **He runs for cover when the Cook comes, and there is only so much of it**: be under it first and it is he who is put on the board, for four seconds.

**Second Helping** (`second_helping`, exit). It is a pie, more or less, as wide as a pond, and it has been looked forward to. As it is hurt, **pieces come off it and lie on the cloth**, one for each tenth of its Health. A blow clears a piece away. When the Cook looks in she tidies: **every piece still lying there goes back on the pie**, with a third of the Health it came off with. And when it is beaten, **what is left on the cloth gets up**, and that is Second Helping: a third of the first's Health, and a twentieth more for each piece, so a clean table makes a short second course. It comes up once, always. It has gravy in lines, steam from under the crust in a ring, blackbirds out of the top (four, and there is a rhyme), and a spoon the size of an oar that comes down where a shadow was.

It is not the Perennial again: there the choice is where to stand before she returns, here it is what to tidy while it lasts.

Meant: a minute and a half to two and a half for one contestant.

## People

Eight, of whom at least five have something to say that changes, two favours, and one conversation that ends in a choice. To begin with: a family of the small people in the Bread Bin, who are very proud of the crumbs; the Cat, Off Duty, who is far too large to be all in the picture and will not be involved; a spoon that has heard everything; a sugar mouse who does not get on with the other one; somebody's lost thimble, who turns out to be a contestant.

**The choice:** the table has been laid for one for a very long time. There is a second plate at the back of the dresser. You may put it out or leave it where it is. Whatever is done, the last line of the floor is hers, and it is the only thing she says.

What was done in the Glasshouse comes up here: the Breakfast Cook would like the recipe, and word of the ten thousand has got as far as the bread bin.

## What Floor 13 taught

- Whatever stands on the floor is to be plain against it. The boards are pale and quiet, so monsters are strong in colour and have a dark edge. Judge every kind on the real floor and not in the practice room.
- Count triangles and draw calls in the worst fight as soon as there is one, and beside the floor before.
- Not `glasshouse`-sized counts in tests: a new floor adds one weapon to derive.test and one build to reel.spec, and has a row in every table everyFloor.test asks for.
- One set of Clause's lines, owned by the people part. The rule part gives events, and no words.
- What is `fixed` about a person is said on the person, not on their place.

## What everybody builds to

| Part | Files it owns |
|---|---|
| Rule, bot, what is drawn of it | `src/game/cook.js`, `src/game/botCook.js`, `src/render/cookView.js`, hooks in the shared files, `tests/unit/cook*.mjs` |
| Map and furniture | `src/world/floors/theGiantsKitchen.js`, `src/render/kitchenFurniture.js`, `tests/unit/kitchenFloor.test.mjs` |
| Monsters and both bosses | `src/game/content/live/kitchenMonsters.js`, `src/game/helpings.js`, `src/render/kitchenFigures.js`, `tests/unit/kitchenMonsters.test.mjs` |
| People, lines, signs, gear | `src/game/content/live/people/floor14.js`, `src/game/content/live/kitchenGear.js`, `src/shell/cookLines.js`, `tests/unit/kitchenPeople.test.mjs`, `tests/unit/kitchenGear.test.mjs` |
| Music and the steps | `src/audio/kitchenSongs.js`, the sounds of the two events |

Names to join them by: `cookOf(game)`; `isCovered(cook, roomId, x, z)`; `coversOf(cook, roomId)`, each `{ id, roomId, x, z, radius }`; `dungeon.covers` and `dungeon.boards`, `{ roomId, x, z, radius }`; `scuttles: true` on a kind; the two events above; a boss's `helpings: { pieces: 10, back: 0.33, second: 0.33, each: 0.05 }`.
