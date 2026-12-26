# Floor 13: The Glasshouse

The theme, that it closes behind you except where there is light, and the Perennial, who dies and comes up again in another bed, are what Jake approved on 2026-12-25. Everything else here is Claude's proposal. Floors 1 to 12 stay as hard as they are. Tuned for contestants who **arrive at about level 56 and leave at about 59**, alone or as two, with one class or two.

## Intent

The garden of a starship that set out with ten thousand people asleep and a garden to feed them. Nobody has woken. The garden did very well. Its robot gardeners are still at it, centuries behind, unfailingly kind to anything with leaves, and they have you down as a pest.

**It must not feel like the other green or tin places.** Lesser Haven is a village in the open air; this is all indoors, under ribs and panes, with stars where the sky should be and dew on everything. Low Orbit is small, white and lived in; this is vast, wet and warm, and nobody has been here at all.

What makes it one place is **the light**. It is dim and green when you come. Every room you win gets its lamp back, and it can be seen from everywhere: the way you have been is a string of gold behind you, and the last room has a bed for each.

**Not wanted:** a maze, a wait, a way that is ever shut, or a lamp that is a chore. Nobody has to light anything to get through.

## The rule: growth and light

`src/game/growth.js`, state `game.growth`, null on a floor whose drawing gives no `lamps`. Plain data, no randomness but from the run seed.

- **Lamps.** `dungeon.lamps`: `{ id, roomId, x, z, reach }`. A room that is fought in has two or three; a hall has one here and there; the last room has five, one to a bed. Interact within 2 m lights one, in a fight or out of it. It clears a circle of `reach` (4.5 m) at once.
- **Growth** is all ground of a room, or a hall, that no lit lamp reaches. It is not a tile map: `isGrown(growth, roomId, x, z)` answers from the lamps, and from `cut`.
- **In a fight there is power for one lamp in a room at a time, and two for two contestants.** To light another puts out the oldest. So the lamp is the ground you hold, and you move it as the fight moves.
- **What growth does in a fight.** It creeps in from the walls over the first 6 s, so that nobody starts in it. A contestant in it walks at 0.8 of their pace (never less with any other slow: the lower of the two). A plant (`plant: true` on its kind) in it mends 1.5% of its Health a second, never a boss, and never while it was hurt in the last 2 s. A robot does neither. *Added when it was measured, as a lamp was worth nothing in an ordinary room:* the leaves take a third of every blow at a plant that stands in them, and **a lamp that a contestant lights dazzles every plant it reaches** for 2.5 s, each once in 10 s. Never a boss. Nothing here has seen a lamp in four hundred years. So a lamp is something to lure them to.
- **Fire cuts it.** A burning field or a blow that leaves somebody Inflamed clears a circle of 2 m for 8 s (`cut`, at most 12, the oldest goes).
- **A room that is won has all its lamps lit, for good.**
- **It closes behind you.** A hall grows over 10 s after the last contestant has left it, unless a lamp in it is lit. One that has grown over is walked at 0.7 of the pace, and is not shut: any blow opens it for as long as somebody is there. No monster is ever in a hall for it.
- **Events:** `lampLit { lampId, roomId, x, z, by }`, `lampOut { …, why }`, `growthCut { roomId, x, z }`, `hallGrown { corridorId }`.
- **A save** holds which hall lamps are lit, by name. All else follows from which rooms are won. A world saved before has none.
- **The bot** lights the lamp nearest to where it means to stand if it has none, and never crosses a room for one.

What makes it a choice in every fight: plants are better fought in the light, robots do not care, and one of the robots puts lamps out. The better use of lamps should be worth a tenth to a quarter of a fight's time, and the bots measure it (`ai.lampWay`: 'use', 'never'). *Measured on 25 December in the seven rooms, two builds, six starts each:* with lamps they take 3% less time and lose 7% and 14% less Health, so less than was meant. More than half of the Health in these rooms is robots', one build clears its own growth by fire, and the bot does not go for what is dazzled as a person would. The Perennial takes from a third to a half less time with its beds lit.

## The map

`src/world/floors/theGlasshouse.js`. One long nave with a glass roof, and beds, galleries and wings off it, so there are always two ways round. Seven rooms to fight in, the key room, the last room, two safe rooms (where you arrive, and halfway).

| Room | Role | What it is |
|---|---|---|
| The Potting Shed | start | Shop, cot and the rest. It is the only shed on a starship |
| The Seed Library | fight | Drawers to the roof. Everything is overdue |
| The Long Border | fight | A border four hundred metres long, of which this is the tidy end |
| The Mushroom Decks | fight, dark | Racks in the dark, lit by what grows on them |
| The Orchard, Sideways | fight | It was planted while the ship was turning |
| The Lily Tanks | fight | Pools (they Soak, as on Floor 10) and leaves one can stand on |
| The Compost Core | fight, rank 1 | The warm heart of the ship. It is what the engines run on |
| The Cold Drawers | safe | Where the passengers are, asleep. Shop, cot |
| The Tool Room | key | The Head Gardener's |
| The Night Garden | exit | Five beds in a ring under the great dome |

The way to the last room opens with the key. Any four of the seven rooms open the Tool Room (`permit`, as on Floor 12).

**Each fight room but the first two has a bed in the Night Garden**: five rooms, five beds. Win the room and its bed is lit when you come to the last fight.

## Monsters

Levels 43 to 45, the key 48, the boss 51. Plants and gardeners, each with one thing to learn, seen on the floor before it lands.

| Id | Name | | What it is for |
|---|---|---|---|
| `the_climber` | The Climber | plant | Stands off and takes hold of you down a line, and reels you out of the light |
| `delayed_bulb` | Bulb, Delayed | plant | Small, several. Digs in, and comes up under you a moment after a ring shows where |
| `full_snapdragon` | Snapdragon, Full Size | plant | A cone of fire, which cuts the growth it breathes over: stand it where you want it |
| `nodding_poppy` | The Nodding Poppy | plant | A cloud that makes whoever stays in it Drowsy (a slow), and Stunned if they stay longer |
| `the_pruner` | The Pruner | robot | Two quick blades and a rest. Takes one off the end of whatever you are doing |
| `heavy_can` | Watering Can, Heavy | robot | Armoured. Waters plants near it (a heal, shown first, that a hard blow stops) and Soaks you |
| `the_dimmer` | The Dimmer | robot | Goes to a lit lamp and puts it out, 1.8 s in the open. An emotional blow stops it |

**The Head Gardener** (`head_gardener`, key). Tall, slow, with a hat. It is saving the garden from you. *Deadheading* is a wide arc; *Tidy Edges* is the rim of the room, then the middle; *Mind the Seedlings* plants three bulbs; *Lights Out, Please* puts out every lamp after a long warning. At half Health it stops being polite about it.

**The Perennial** (`the_perennial`, exit). A flower as tall as the dome, in one bed at a time. It has roots for lines, petals that fall and land twice, a wave of pollen with a gap in it, and a bite for whoever stands under it. **When it is beaten it dies, and comes up in another bed that is not lit**, after 3 s, with 0.45 of its Health, and says so. Light its next bed first and it must take another. **When there is no unlit bed it is dead.** So lighting a bed is the way to win and each costs a moment in the open; the Dimmer it sends for puts them out again. It comes up three times at most, whatever is lit, and always at least once, so that everybody sees it happen. Its beds' lamps do not count against the power for one lamp.

Meant: a minute and a half to two and a half for one contestant, three beds lit on the way in or none.

## People

Eight, of whom at least five have something to say that changes, two favours, and one conversation that ends in a choice. To begin with: a gardener who has retired and cannot stop; the voice of the ship, who has kept the count of days and would like to tell somebody; one passenger who woke early, two hundred years ago, and is now mostly hat; a fern in a pot that is a person as far as anybody can prove. The choice: whether to wake the ten thousand. Whatever is said, they are warm and asleep when you leave, or warm and yawning.

What was done for the Tomato Module's gardener on Floor 11 comes up here.

## What everybody builds to

| Part | Files it owns |
|---|---|
| Rule, save, bot, what is drawn of it | `src/game/growth.js`, `src/render/growthView.js`, hooks in the shared files, `tests/unit/growth*.mjs` |
| Map and furniture | `src/world/floors/theGlasshouse.js`, `src/render/glasshouseFurniture.js`, `tests/unit/glasshouseFloor.test.mjs` |
| Monsters and both bosses | `src/game/content/live/glasshouseMonsters.js`, `src/render/glasshouseFigures.js`, `tests/unit/glasshouseMonsters.test.mjs` |
| People, lines, signs, gear | `src/game/content/live/people/floor13.js`, `src/game/content/live/glasshouseGear.js`, `tests/unit/glasshousePeople.test.mjs`, `tests/unit/glasshouseGear.test.mjs` |

Names to join them by: `growthOf(game)`; `isGrown(growth, roomId, x, z)`; `lampsOf(growth, roomId)`, each `{ id, roomId, x, z, reach, lit, bed }`; `sim.growth.light(lampId, by)` and `sim.growth.putOut(lampId, why)`; a room's `bed: 'orchard'`, and the same `bed` on a lamp of the last room; `plant: true` on a kind; a move's `dims: true`; a boss's `perennial: { share: 0.45, times: 3, after: 3 }`.
