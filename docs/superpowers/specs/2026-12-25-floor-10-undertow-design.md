# Floor 10: Undertow

The theme is Jake's choice (2026-12-25). Everything else here is Claude's. Difficulty of Floors 1 to 9 does not change, and nothing here needs a higher level or a new skill.

## Intent

A temple town the sea moved into. The people who would not leave are still holding services. It is the first floor after the lease ran out, so it should feel like somewhere else: green light from above, candles that burn under water, bells.

What makes it a place and not a row of rooms is **one tide for the whole floor**. It is the same water in the halls, in the rooms and in the last fight, on one clock that everybody can see.

**Not wanted:** waiting. Whatever the tide does, there is something to do at once. **Nobody is ever shut in by it.**

## The tide

`src/game/tide.js`, with `game.tide` as plain data, null on every other floor: `{ phase, clock }`, `phase` one of `low`, `rising`, `high`, `falling`, and `clock` the seconds left of it.

| Phase | Seconds | What it is |
|---|---|---|
| `low` | 24 | The short ways are dry, and the pools are |
| `rising` | 4 | The warning. Water shows and nothing happens yet. Bells |
| `high` | 18 | The short ways run, and whoever stands in low ground is Soaked |
| `falling` | 2 | It lets go at once; this is only for the eye |

`waterOf(tide)` gives the level from 0 to 1, for pictures alone. Events: `tideTurning { to, seconds }` as it starts to rise or fall, and `tideTurned { to }` as it is `high` or `low`. It runs whenever the floor is played, in a fight or out of it, on the step of the sim. A floor starts at `low`, with all of its 24 seconds.

`dungeon.tidal` has the low ground, from the floor's drawing: `{ id, roomId, x, z, width, depth, flow }`, in tiles, `roomId` null in a hall, `flow` null in a room or `{ x, z }` in metres a second in a causeway.

- **A causeway at high water is a current, and no wall.** It carries every contestant in it at 11 m/s, against a walk of 7.6, always to its dry end by the entrance side. So it cannot be gone up, can be ridden down, and puts out whoever it catches. That is what shuts it. No collider moves, nobody is shut in, and no contestant is ever parted from another for longer than the long way round takes. Each causeway has a long way round that is always dry. `carry` in `shapes.js` does it, as for a walkway.
- **A pool in a room at high water** Soaks everybody in it, both sides, again each second. That alone is no harm: Conducted makes shock hit the Soaked half as hard again and spreads it. The floor's shock is the Bell Rope's, and the contestant's own.
- **The grid** has a causeway's cells blocked while the water is high or rising, so that the bot goes round. Monsters never walk in halls.
- **A save** holds `tide: { phase, clock }`, null for a world that has none; it is a field that worlds saved before now lack, and they open at low water. No higher save version.
- `ctx.tide.cue(to)` starts it rising or falling at once, for the boss.

## The map

A ring with three short ways across it. Entrance in the south, the last room in the north, over the sea.

| Room | Role | Who |
|---|---|---|
| The Landing Steps | start | Shop, cot and the rest, and the Career Fair |
| The Drowned Market | fight | limpets, acolytes, a hermit |
| The Salt Cloister | fight | pews, an angler, an acolyte |
| The Votive Hall | fight | anglers, jelly, acolytes |
| The Sunken Belfry | fight | bell ropes, limpets, a pew |
| The Reliquary | fight, rank 1 | hermits, jelly, a bell rope |
| The Cistern | fight, rank 2, dark | bell ropes, angler, hermit, limpets |
| The Dry Chapel | safe | Shop, cot |
| The Oracle's Pool | key | the Diving Oracle |
| The Sea Door | exit | the High Tide |

Causeways: Market to Belfry, Cloister to Chapel, and Votive Hall to the Oracle's Pool. The Sluice, a gate, opens for good once the Oracle is dead. Every fight room but the Belfry and the Votive Hall has at least one pool, and no pool covers a door or a monster's whole room.

## Monsters

Ids, names and what each does. Levels 36 to 38; the mini-boss 40, the boss 43. New row in `MONSTER_TUNING.FLOORS`: health 12.4, damage 2.1, helps 12.4, boss damage 2.45. Reckon the bosses to a minute and a half to two minutes for one contestant.

| Id | Name | What it is for |
|---|---|---|
| `damp_acolyte` | The Damp Acolyte | Ordinary. A staff blow, and blesses one of its own: heals it, so go for the acolyte |
| `rehoused_hermit` | The Hermit, Rehoused | A crab in a font. `folds`, armoured, opens with a pinch all round |
| `votive_angler` | The Votive Angler | Stands off. A candle on a line: a long narrow pull, then a bite for whoever it brought |
| `live_bell_rope` | The Bell Rope, Live | An eel that rings. Shock in a line and a turning sweep; the one to fight on dry floor |
| `limpet_choir` | The Limpet Choir | Small, four at a time, `chorus`: each note a ring round itself, one after another |
| `rose_window` | The Rose Window | A jelly of stained glass. A fan of slow bolts, and `spills` a pool of light that burns |
| `barnacled_pew` | The Pew, Barnacled | A charge the width of a pew. A wall stuns it |

**The Diving Oracle** (`diving_oracle`, key). In a brass bell on a chain, who sees what comes next and says so. Its moves land where you *will* be: circles that `lead`, a lattice called out beforehand, the bell brought down (`leaps`), the chain swept round. At half Health, *As Foretold*: a pattern shown whole, once, then done.

**The High Tide** (`the_high_tide`, exit). She comes in with the water and goes out with it. In a live Sea Door the floor's tide keeps other times: `low` 12, `high` 22.
- **High water:** she is there. Waves across the room, pillars of water, a pull to the middle, a long sweep.
- **Low water:** she is out. `ebbed` is true on her and she is `held`: she does nothing, nothing reaches her, no bar is lost. She has left behind up to three of the floor's own, the ones on the way out worth nothing. **Beating all of them turns the tide at once**, so nobody waits for her. Otherwise it turns by the clock.
- **As built, so that a quick contestant and a slow one meet the same fight** (Claude's call, measured with every build of the reel at level 44): the first thing in a fight is her, as low water is over at once until she has been in. A quarter of her Health lost in one visit turns the tide early. Whoever she left goes as she returns. She goes out three times, and after that the water leaves without her.
- **At half Health** the signature, *Spring Tide*: from then on the pool of the Sea Door is wider.
- She never moves while she is out, and comes back at a post of the room that is free. If the room is live and she is the last alive she cannot be out for longer than one low water: a test holds that for every state of the clock.
- The trait is `ebbs`, in `monsterTraits.js`, for whoever may want it later.

## Gear, people, sound

**Gear** is the show's or the contestant's and so not of the sea: borrowed sizes, as on Floor 9, are done. Floor 10's is **things that were promised**: a birthright, a destiny (second-hand), a wish with one left. Nine pieces and two weapons in `undertowGear.js`, of the powers there are or their like, priced uncommon 760, rare 1520, epic 3250, no stronger a step from Floor 9 than Floor 9 is from 8. The boss's is epic, the mini-boss's rare.

**People** (five, with three favours): the Ferryman, who will not take you back; the Candlewright, whose candles stay lit; the Bell Ringer, retired, whose rope left; the Cartographer, still drawing the town as it was; the Lost Property Clerk of the temple, who has a great many shoes. The record may be read for one line about the Eviction, with a form for an empty record.

**Look:** `undertow`. Wet green stone, gold leaf gone black, candle light, light from above that moves. High water in low ground is one sheet with a shader or a scrolled texture, lit at the rim before it rises. Nothing covers a telegraph: warnings are drawn over the water.

**Sound:** a song for the floor and one for each boss, in the form of `backstageSongs.js`: slow, a bell on the off beat, minor. Bells ring as the tide turns.

**Clause** has lines for the first tide, the first ride down a causeway, the first time the High Tide goes out, and coming in.

## Tests

`tide.test.mjs` (the clock, what is carried and Soaked, every causeway ends dry and has a way round, the boss's rule, nobody shut in at any phase), `tideSave.test.mjs`, `undertowMonsters.test.mjs` (each move warns, hits who stands and misses who steps out), `undertowRun.test.mjs` (one bot and two through the floor), and what holds for every floor: `everyFloor`, `strays`, `floors`, `content`, `checkpoints`, the draws and both engines.

## Approaches weighed

- *A wall of water at each mouth.* Plain to read, but whoever is inside when it shuts has to be put somewhere, and a monster or a coin may be there too. It is the kind of dead end Floor 9 had.
- *Water that hurts.* Makes the clock a chore. Soaked is a reason to care about it without that.
- ***A current (chosen).*** It shuts the way for whoever comes from below, moves everybody to dry ground by itself, and is fun to ride.
