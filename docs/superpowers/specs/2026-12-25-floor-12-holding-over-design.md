# Floor 12, Lesser Haven: Holding Over

2026-12-25. **Jake's:** the title and theme ("both": fantasy and sci-fi), every third floor a somewhat larger visit to the same place, people worth talking to, a second class signed for here, Floors 1 to 9 stay as hard as they are, one floor live at a time. **All else is Claude's**, names too, and can be overruled.

To hold over is to stay on after the lease has ended. That is what the villagers have done.

## The occasion

The lease ran out on Floor 9 and nobody left. The show went, and did not take its machines. Three floors later the village has put them to work: a camera crane hangs out the washing, a till robot sells turnips and gives receipts, half a revolve turns the mill, a spotlight brings on the beans. It suits everybody. So the show has appointed **the Receiver**, who is to take possession of all of it, politely.

Fantasy town, science-fiction tools, mended by people who do not know what they are for. Nothing is explained as broken: it works, for something else.

## The rule: the towns are yours to hold

`src/game/holding.js`, state `game.holding`, null on a floor whose rooms name no `holds`. It is the turf war of Floor 7 turned about (`turf.js`): the contestants' side has the blocks, and they are come for. Take the raid from there as far as it goes; share code where it is the same thing and do not bend `turf.js` for it.

- **Three towns can be lost**: the Lower Town, Keepside, and Makeshift, which is new. Each has a **green** beside it, an open region like any other. Lesser Haven is never come for: contestants arrive there, and the Career Fair is there.
- **A green is fought for once** as an ordinary room. Then the town is *held*, and its **machine** is started: it does something for contestants from then on.
- **A Notice of Possession** is served after the second, the fourth and the fifth country room is won: by progress, never by a clock. It names **two** greens that are held, and gives 75 seconds. Contestants go and stand in one of them; the movers come to it and it is a fight like a raid. **The other is held by the neighbours, if it has enough hands**, and is lost if not.
- **Hands** are plain to see on the map and on the notice, 0 to 3, and two hold a green; for the last notice, three (measured 25 Dec: with two for all of them no notice ever left both greens short, so there was nothing to choose). One for each person of that town who was helped on Floors 3, 6 and 9 (the record), one for each country room of this floor that belongs to it. A run that starts here has no record and can still get two for any town by its rooms.
- **A lost town** is sealed: its stations are shut and its machine is the Receiver's. It is never lost for good: walk onto the green and take it back, against holdouts, as a block is on Floor 7.
- With fewer than two greens held no notice is served. Never two notices at once, none while anybody is in a fight, none once the last door is open to them and they are at it.
- A choice, then: go where the hands are few, or where the machine is that you want at the end. Nobody has to win every notice.

| Town | Machine | While it is held | In the last fight |
|---|---|---|---|
| The Lower Town | The Weather, Second-Hand (a fog and rain machine that waters the beans) | Whoever rests at its cot leaves Refreshed | It rains on the Receiver's movers: they are Soaked at each wave |
| Keepside | The Follow Spot (finds lost sheep) | Shows what is in every room yet to be opened | It finds the Receiver: now and then it stands dazzled for 2 s |
| Makeshift | The Big Crane (hangs the washing) | A quick way between the towns that are held | It sets down cover once each quarter |

In the last fight each machine that was lost does its work for the Receiver instead, in a milder form that is always shown on the floor first. Work out each of the six with what is there: `neighbours.js`, fields, statuses, `summon`. The numbers are the builder's to measure.

## The map

The realm as it stood on Floor 9, in `demisedPremises.js`, with ground added and nothing moved. About 1.15 times the ground of Floor 9, not more: opening is what suffers, and must stay under a quarter of a second above Floor 9 on the same Mac.

- **Makeshift** is where the south side of the hill was: the hollow the association left, built up out of flats, crates and lighting rigs. New ground, 'c' for Floor 12, in `LEASES`.
- The survey line of Floor 9 is gone. In its place the villagers' own stakes, with bunting. What was across it and in sight is walked now, and something new is in sight for Floor 15: a landing light in the far field, being swept.
- The Keep is let to whoever fits. The Deed Hall is the exit, now with the Receiver at the long table.
- Three greens, six country rooms (two to a town), a key room, the last room, and three or four safe rooms (Lesser Haven, the Lower Town, Keepside, Makeshift). Any order. The Toll House opens after any five of the nine, two of them greens, so that nobody goes by without a notice. The key is had from the **Second-in-Possession**, who has set up in the Toll House.
- `fair: true` and a station `careers` in Lesser Haven, with a villager at it who has run it since the Show left, and has read none of it.

## Monsters

Two fit the realm and five are new. Levels 41 to 43, the key 46, the boss 49. Contestants arrive at 51 or 52, and with **one class or two**: beatable alone with one class and no second bar of skills to thank. The yardstick is Floor 11 as it is live, measured with the same bots; one small step on.

Whoever comes is the Receiver's: removers with manners, some of them things, some of them the show's own machines not yet given away. Clauses for their attacks. Every one with one thing to learn, seen on the floor before it lands. At least:

- one that **tags** (a contestant or a neighbour's cover) and whose tag is come for by the others,
- one that carries things off: takes a gadget off the belt or a field off the floor, and drops it when beaten,
- one that queues, and is weak while it waits its turn,
- one of the show's machines, which a villager's machine can turn to our side in the last fight,
- one that apologises: a blow that is announced long before, and very large.

**The Receiver** is polite, tall, made up of a coat, a clipboard and a great many hands. It takes possession of the room: marks a part of the floor as its own (in ribbon), and whoever stands there is billed a little while they do. The part grows with the fight and is taken back by beating whoever stands guard over it. Never more than half of the floor. Everything it says is courteous.

## People

The residents of Floors 3, 6 and 9, three floors older, each with a machine they have an opinion of. Whoever was helped remembers. At least six with something to say that changes over the floor, two favours, one conversation that ends in a choice, and one of the show's machines that has been given a name and answers to it. Voices are in `docs/THEME.md`: somebody first and a joke second.

They speak of the notices: who is holding what, by name. When a green is held without you, somebody from there tells you how it went.

## Gear

Six to eight pieces in the manner of `orbitGear.js`: village things with the show's parts in them. One each that makes something of standing your ground, of rain, of light, of cover. No plain number raisers. Two of them wanted by a pair of classes.

## Looks and sound

Late summer afternoon turning to evening as the towns are held. Bunting, washing lines on a camera crane, strings of set lamps between thatched roofs. Three machines that move, with their own hum. A green that is held has its lamps lit; one that is lost has the Receiver's ribbon round it and its lamps out: told at a glance and without colour alone. Music: the Lesser Haven tune with the show's brass section played by people who found the instruments.

## Rules for whoever builds

- `CLAUDE.md` and `docs/THEME.md` first, then *The Premises*, *The turf war* and *The gravity switch* in `docs/ARCHITECTURE.md`.
- The state is plain data, in the hash and in the save (additive: a world without it opens). Two contestants at every point: one at each green is allowed, and is how two can hold both.
- Keep out of `careers.js`, `sheet.js`, `hudStrip.js`, the class panels and `MAX_LEVEL`: they are the second class's (`team/second-class`), which is live before this floor.
- Every table that has a row for each floor: `tests/unit/everyFloor.test.mjs` names what is missing. `npm run floor-names` when rooms change. A reel build has to start here, and the reel's table does not fit twelve floors: it needs a better layout.
- Rock in a cut corner is no floor (`floorAtWorld`). Plays, raids and notices have to be winnable in every room at any time.
- One bot that stands where it is told, one that never goes to a notice, and one as the usual: all three finish the floor.

## Who builds what

| Branch | What |
|---|---|
| `night/holding-rule` | `holding.js`, the map, notices, the save, the bot, the HUD's data, the machines' effects |
| `night/holding-creatures` | The monsters and both bosses, their models and tuning |
| `night/holding-people` | People, favours, signs, Clause's lines, gear |
| `night/holding-sights` | Theme, furniture and machine models, lamps and ribbon, the notice on screen, sound and music, the reel's layout |

Each is merged to `night/holding-over`. Names to join them by, so that nobody waits: rooms `the_lower_green`, `keepside_green`, `makeshift_green`; machines `weather`, `spot`, `crane`; events `noticeServed { greens, seconds }`, `noticeAnswered { roomId }`, `greenHeld { roomId, by: 'contestants' | 'neighbours' }`, `greenLost { roomId }`, `greenRetaken { roomId }`, `machineStarted { machine, roomId }`; state `game.holding = { greens: [{ roomId, town, machine, state: 'new' | 'held' | 'lost', hands }], notice: { greens, left } | null, served }`; bosses `second_in_possession`, `the_receiver`.
