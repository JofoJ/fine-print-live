# Floor 15, Lesser Haven: Double Booked

2026-12-26. **Jake's:** the title and theme (fantasy and sci-fi), that the rival show lands in the village for the same night, that a rival crew takes places while you do and what they reach first has to be won from them, the Other Host, that every third floor is a somewhat larger visit to the same place, people worth talking to, one floor live at a time, and that live floors stay as hard as they are. **All else is Claude's**, names too, and can be overruled.

For contestants who arrive at about level 62, alone or as two, with one class or two. The yardstick is Floor 14 as it is released, measured with the same bots.

## The occasion

The far field had a landing light in it, and somebody sweeping round it. Now a ship has come down on it. It is the other show: **No Strings**. Everybody wins, there is confetti, and nobody has ever signed a thing. It has the village booked for tonight. So does ours.

They are not villains. They are kind, loud and tireless, and they mean it. The catch is what it says on the ship: with nothing signed, nothing is promised. Whoever went with them last time had a lovely evening, and nobody can say where they are. **The joke is that Clause, for once, is right, and cannot bear how it sounds.** The worry under it is for Floor 18: there is another name on your contract.

It must not feel like the evening of Floor 12, which was bunting and brass. It is night. The realm is lit by a ship: pink and turquoise from one side, lanterns from the other, and the line between them moves over the country as places change hands.

**Not wanted:** a race against a clock, a rule that punishes whoever stops to talk, Floor 12's notices again, or rivals who fight as contestants do. That last one is Floor 17's.

## The rule: the running order

`src/game/billing.js`, state `game.billing`, null on a floor whose drawing has no `acts`. Plain data.

- **Eight places in the country are open.** Each has an act: somebody or something of the village that both shows want.
- **It goes by turns, never by time.** You win a place, then they take one. Nothing moves while you talk, shop, sleep or look at the view.
- **Where they go next is always known.** Their van stands at the last place they took, and goes to the nearest one that is open. The map shows it with an arrow, and in the country the van is seen to wait there with its lamps on. No chance in it: the same floor and the same choices give the same van.
- **Get there first and it is double booked.** The place has its own monsters, and part of the way through one of their **stars** walks on, in a spotlight, to music. Win it and the place is yours, and their crew is put out: **they miss their next turn**.
- **Leave it, and it is theirs.** Then it has their lights on it, a star who has settled in and a crew. It can be won back at any time, for more gold, and pays the first-time things once only, as a block of Floor 7 does. Winning one back is a turn too.
- **The last door opens at five places that are yours**, by either way. Whoever always looks away has four when the country is full, and has one to win back. Whoever always races gets there with few of theirs on the map. Both should take about as long: measure it.
- **Falling costs no place.** Whoever falls in a place that was double booked finds it still open, and the van still waiting.

| Way of playing | What it is like |
|---|---|
| Race them | Harder rooms, fewer of them, and their crew is seldom seen anywhere else |
| Look away | Quieter rooms first, then one or two strong places to take back, which pay more |
| Do not think about it | Works. The nearest place is a good choice about as often as not |

**Three of the eight are headliners**, marked with a star on the map from the start. Whoever has a headliner at the end has it in the last fight. Each does one thing that helps whoever has it; for him it is a milder form that is always drawn on the floor first. The others pay when they are won, and are only for the count.

| Headliner | For you in the last fight | For him |
|---|---|---|
| The Flock, Now Synchronized | Runs through the room, and what it runs into is thrown | Runs along a lane that is lit first |
| The Mill, Going Round | A part of the floor turns, with him on it, and puts him where it is lit | Turns with you on it, slower |
| The Big Bean | Drops a Healing Potion, twice | Drops confetti that Slows |

- **Events:** `actWon { roomId, by }`, `vanSent { from, to }`, `vanWaits { roomId }`, `starEnters { roomId, kind }`, `crewPutOut { turns }`.
- **State:** `game.billing = { places: [{ id, roomId, act, headliner, by: 'open' | 'ours' | 'theirs' }], van: { at, to }, out, turn }`. `sim.billing.record()` and `restore(record)`, as the field `billing` of a saved world, which older worlds lack. It is saved as a place changes hands.
- **Two contestants** have one running order between them. No room asks for both.
- **The bot** plays it by `ai.billWay`: 'race', 'away', or 'near' as the usual. All three finish the floor, and none of them takes half as long again as another.
- Share with `turf.js` and `holding.js` what is the same thing (a place held by others, won back, paid for once). Bend neither for it. Floors 7 and 12 stay the same bit for bit.

## The map

`src/world/floors/doubleBooked.js`: the realm as it stands on Floor 12, with **the Far Field** added, which could be seen from there and not walked to. About 1.1 times the ground of Floor 12. Opening it takes no more than a quarter of a second longer than Floor 12 does on the same Mac: that floor is the biggest there is, so measure the opening first and leave something out before anything is made small.

- **The Far Field** is new ground: mown in rings round the ship, with their stage on it. The ship is the tallest thing in the realm and is seen from every town, over the roofs.
- **Four safe towns:** Lesser Haven, the Lower Town, Keepside, Makeshift. Contestants arrive in Lesser Haven, where the Career Fair is (`fair: true`, a `careers` desk).
- **The eight places** are the realm's own, and none is the same fight in the same shape as on Floor 12. Four are places that were halls or towns' edges then: ground that contestants have walked past and not fought on.
- **The key room is backstage of No Strings**, in a wing of their ship: the first time the show's own machinery is seen that is not ours. It is clean, soft and has no doors that lock.
- **The last room is their stage in the Far Field**, under the ship. It is the first last room of Lesser Haven with no roof and no keep round it.
- For Floor 18: a door in the hill, in sight, with a light under it and no handle.

## Monsters

Seven kinds and two bosses, levels 60 to 62, the key 64, the boss 66. `src/game/content/live/bookedMonsters.js`. The village's own are few; most are No Strings' crew: rounded, bright, padded, smiling, in pink and turquoise, and each a thing or a person that is far too pleased. Nothing about them is broken or cruel. Each teaches one thing, seen on the floor before it lands:

- one that **gives you something**: a parcel lands by you, with a ring that runs down. Leave it and it goes off; pick it up in time and throw it back,
- one that **hugs**: comes with its arms wide, slow and quite sure, and holds whoever it reaches. A dodge or a friend's hit breaks it,
- one that **counts in** the others: they move on its beat. Beat it first and they are out of step,
- one that **is the scenery**: a big soft letter that walks to stand between you and whoever you are after,
- one that **hands out prizes to the others**: a monster with a balloon is lighter, hits harder and is thrown twice as far,
- the **stars**, of which there are two: one who dances through the room in a line that is drawn before, and one who sings, and is the only thing in the room that gets louder.

**The key: the Warm-Up Act.** Two of them, who finish each other's lines, and each is only open to blows while the other has the microphone. It is thrown from one to the other, and can be hit out of the air.

**The boss: the Other Host.** Delighted to meet you. He has a big round stage, a wheel and a heap of prizes, and he never once says anything unkind.

- **The applause** goes one way or the other, from three for him to three for you, on a big plain dial at the back of the stage and on the bar over his Health. It goes to you for a combo, a dodge through something, or a star's turn stopped; it goes to him when you are hit. With it on his side he is hurt by a third less. With it on yours he bows, which he cannot help, and is open for as long as it lasts. It never needs to be thought of to win, and thinking of it should be worth a fifth of the fight.
- **The Wheel** has four things on it, all shown. It is spun, slows down over three seconds in plain sight, and what it stops at happens to everybody, him too. Whoever stands by it as it slows can knock it on by one.
- **At half Health he gives away the ship's lights**: the stage goes dark but for spotlights that wander, and he is always in one.
- **His end is no defeat to him.** He has had a wonderful time. He asks once more whether you would like to come along.

Rooms of four take about as long and cost about as much Health as Floor 14's. The Warm-Up Act 50 to 100 s, the Other Host 90 to 150 s in all, with one contestant, a person's habits and one class.

## People

The residents of Floors 3, 6, 9 and 12, three floors older, plus **the Sweeper** of the landing light, met for the first time, and **one of No Strings'** who has begun to wonder. At least eight with something to say that changes over the floor, and two favours. They have two shows in town and an opinion of each. Some of them like the other one better, with reasons, and are not wrong. Turnip has been offered a job.

**The choice:** they will take anybody who wants to go, with nothing to sign. One resident would like to. You may tell them to go, ask them to stay, or say that it is not for you to say; all three are right in some way, all three are remembered on Floor 18, and none changes how hard anything is. No Strings keeps its word, as far as it has given one.

Clause is jealous, and explains the running order in two lines, the first time a place is taken by them and the first time one is double booked.

## Gear

Twelve pieces, `bookedGear.js`: fantasy and sci-fi **prizes**, each a thing that a person wins and does not know what to do with (a year's supply, a lifetime of something, the runner-up's crown). New perks, none a copy: something for going first, for coming back to a place, for what is thrown back, for being applauded. No more than about 10% above Floors 13 and 14's best.

## Looks and sound

Night with two suns, neither of them real: the ship on one side, lanterns on the other. A place that is theirs has their light, a big soft sign and round lamps; ours has lanterns and bunting; one that is open is dark with a marked star on the ground. Told by shape and not by colour alone, on the map as well. Confetti falls where they have been and is swept up when a place is won back.

Music: No Strings have a tune, very catchy, in a major key. The Lesser Haven tune is still under it. In a place that is double booked both are played at once and fit. The builder checks the notes.

## Rules for whoever builds

- `CLAUDE.md`, `docs/THEME.md`, the brief for the floor, then *The turf war* and *Holding Over* in `docs/ARCHITECTURE.md`.
- Keep out of `careers.js`, `sheet.js`, `hudStrip.js`, the class panels and `MAX_LEVEL`.
- Every table that has a row for each floor: `tests/unit/everyFloor.test.mjs` names what is missing. `npm run floor-names`. A reel build starts here.
- What earlier floors taught: a new rule is worth nothing until it has been measured with it and without; say so in numbers. Several builds and at least six starts before a number is called good. No plain function on the bot or the state. Every view has its own `safely()`. Ordinary rooms draw no more than 250 calls and 300k triangles in a full fight. Nobody stands where a door opens. A way back is written before it goes out.

## Who builds what

| Branch | What |
|---|---|
| `night/db-rule` | `billing.js`, turns, the van, the stars' entrance, the save, the bot, headliners in the last fight, what the map says |
| `night/db-map` | `doubleBooked.js`, the Far Field, the ship, furniture, the two lights |
| `night/db-monsters` | Seven kinds, the Warm-Up Act, the Other Host, their figures and tuning |
| `night/db-people` | People, favours, signs, Clause's lines, gear |
| `night/db-songs` | Music and the sounds of the events |

The rule and the map first, at the same time. All are merged to `night/double-booked`. Names to join them by: those of the state and events above; a room's `act: { id, headliner }`; bosses `the_warm_up` and `the_other_host`; the acts `flock`, `mill`, `bean`.

## Least sure of

That missing a turn is felt to be a reward. That two bodies as one key boss can be told apart at a glance. Whether the realm can bear any more ground at all. If it cannot, the Far Field takes the place of Makeshift's outskirts.
