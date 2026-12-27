# Fine Print: Live

Fine Print is a turn-based browser RPG about a dungeon-crawl game show, and Fine Print: Live is a second, separate game in the same world that is played in real time. It is about one loop, repeated room by room: look, prepare, commit, fight, collect. Before the floor, you sign in and make a contestant: one of twelve races, a name and a look. There are six floors, and you sign for a class on the third.

It is a fork of [Torchlight Depths](https://github.com/orliesaurus/torchlight-depths) by orlie, and is at an early stage: the eight floors, their monsters, the races, classes, bars, skills, statuses and combos are new, while the generated floors behind `?floor=generated` are still much as in the original. What it is becoming is in the [design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md).

## Build and test

You need Node.js 22.13 or later.

```bash
npm install
npx playwright install chromium   # first time only
npm run build                     # writes dist/fine-print-live.html
npm run test:unit                 # rule tests (node:test)
npm run test:e2e                  # browser tests, run a build first
```

To play, run `npm start` (see the next section) and open `http://localhost:8787` in a desktop browser with WebGL2.

The built file also runs from disk, with `?guest=1` on the end of its address. It then goes straight to the floor and makes no network requests. Without it, the file opens on Sign in, which needs the server.

## Accounts and the server

```bash
npm start   # builds, then serves the game at http://localhost:8787
```

`npm run server` serves what is already built. `PORT` changes the port.

You create an account with a username and a password. Worlds Under Contract then lists your saved worlds. For a "New world", make a contestant on New Contestant, pick it on Contestants on File and press "Sign here". An account holds up to 8 contestants and 20 worlds. The sign-in is kept in the browser for 30 days.

A world is saved after each room and between fights, not during one: quit in a fight and you do that room again. "Go in" brings you back to the floor's starting safe room. Each world has a six-character code, and a friend can join with it or its link. One of you plays it, or two together: see [Playing with a friend](#playing-with-a-friend).

Adding `?guest=1` to the address skips all of that: no server is asked, and the contestant is called Contestant, has no race and is not saved.

The server keeps accounts, contestants and worlds in one SQLite file, `data/fine-print-live.db`, or wherever `DB_PATH` points. `data/` is not committed.

A player cannot reset a password. Whoever runs the server does, on the machine that holds the database and with the same `DB_PATH`:

```bash
node server/reset-password.js <username>
```

It asks for the new password, and ends that account's sign-ins.

### Deploying

The game is live at https://fine-print-live-server.onrender.com. One service on Render serves the page, the accounts and games for two from one address, and deploys again on every push to `demo`. [`render.yaml`](render.yaml) describes it: Node 22, the starter plan, and a 1 GB disk at `/var/data` for the database.

- **Accounts are kept on the disk.** `DB_PATH` must point inside `/var/data`: anything written elsewhere is gone at the next restart or deploy. Render takes a snapshot of the disk once a day and keeps it for 7 days.
- **A deploy takes the server down for a few seconds.** A service with a disk stops before the new one starts, and cannot run as more than one instance.
- **A restart ends games for two.** They are held in memory only. Both players may carry on alone from where they were. A saved world goes on being saved for the first of the two to reach the server again.

Render sends WebSockets to the service with nothing more to set up. [`vercel.json`](vercel.json) can serve the page from Vercel instead and forwards `/api` to `https://fine-print-live-server.onrender.com`, but Vercel does not forward WebSockets, so playing with a friend works only from the server's own address.

The address a sign-in comes from is read from a header that a client can write itself, so the limit of 5 wrong passwords a minute for one address can be got round. Two limits do not depend on it: 20 wrong passwords a minute for one username, and 30 new accounts a minute for the whole server.

## Playing with a friend

Run the server, open its address and choose "Play with a friend". One player starts a game and sends the link or the 5-character code; the other opens it. Neither needs an account, and the game is not saved.

To play a saved world together, press "With a friend" on it and send that link. Both need an account. When both are ready they go in from the last save, and the world is saved for both. If one leaves, it is still saved for the other.

Both players must use the server's own address. A page opened from disk has no relay, and neither does a host that serves only the page.

## Controls

You have control as soon as the floor starts. Adding `?ai=1` to the address lets a bot play instead. It is a test tool: your first key, click, tap or gamepad input takes over from the bot, and it resumes after 4 seconds with no input.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move (screen-relative) | `WASD` or arrow keys | Left stick or D-pad |
| Attack the way you face (3-hit combo) | `J`, `F` or left mouse button | Button 0 (A / Cross) |
| Dodge roll | `Space` | Button 1 (B / Circle) |
| Cast a skill the way you face, onto the nearest foe ahead | `1` to `4`; in The Season also `K`, `L`, `U`, `I` | Buttons 4 to 7 (the shoulders and triggers) |
| Swap to your other four skills, in a fight too | `R` | Button 11 (press the right stick) |
| Drink potion | `Q` | Button 2 (X / Square) |
| Interact: open a door or a crate | `E` | Button 3 (Y / Triangle) |
| Use the gadget on the belt | `5`; in The Season also `O` | Button 10 (press the left stick); in The Season also D-pad up |
| Encore, in a fight of The Season | `R` | Button 3 (Y / Triangle) |
| Skills, gear and belt | `Tab` | Button 8 (Select / Create) |
| Pause | `Escape` | Button 9 (Start / Options) |
| In a menu: move, choose, go back | Arrow keys, `E` or `Enter`, `Escape` | Left stick or D-pad, button 0, button 1 |

A controller has to be plugged in and one button pressed before a browser tells the page about it.

### The Season

"The Season" on the first screen, or `?season=1`, is a run through three floors as a Bouncer, a Pyromancer or a Stunt Double. Each floor has its own monsters and eight rooms: three fights, a mini-boss, a safe room, two more fights and the boss. Backstage you pick the class, and which of eight sponsors pays for the first room; it remembers both. Four more sponsors, drawn for the run, back you on the way. Health carries over from room to room, and a level does not refill it. Clear a room and two or three doors open. Each says what the next room pays, an Addendum, an Upgrade, Coaching (one of three skills of your class), a Parcel, gold or First Aid, and who is inside; pressing Interact at one signs for it. No group of monsters comes twice in a run. One door is always clean. The others pay better, an Addendum a rarity up or half as much gold again, and there is a catch: fine print, one of twelve clauses that change the next fight, such as a wet floor, no healing or a rated guest; a price, in Health, gold or an Addendum you hold; or, near the end, a rated group. A room may also have a goal: last 30 seconds, stop a Courier before it leaves, or break the poster that has everyone else up again. The viewers act too. In every other fight they vote, Help or Trouble, on a bar beside their number: coast and they lean to Trouble, struggle and they lean to Help. What wins is named before you sign for the next room and lands three seconds into it, a potion or lightning, two more monsters or the lights out, and Trouble always pays. In two fights of each floor a sponsor dares you to do something, such as winning without a skill, and pays at once if you do. Neither happens at the mini-boss or the boss. Each sponsor is about one thing, such as water and lightning or gold, and the door says who is paying and what they deal in. An Addendum is what a sponsor adds to you for the rest of the run. Go to the desk in the cleared room and press `E`: the sponsor is there with three to choose from, and each card says what it does and what it would replace. Most are for one slot (Attack, Dodge, Skill, Opening or Encore) and replace what the slot held; an Endorsement takes no slot and adds to the rest. They come common, uncommon and rare, and fighting the way a sponsor likes makes its next ones rarer. Hold Addenda of two sponsors who get on and one of them brings a Joint Venture, one a run, beside the slots; the door says so. Tab lists what you hold. Kills, combos and close calls fill your Encore, about once in three rooms: `R`, or Y on a controller, spends it in a fight on a shock wave, or on what a sponsor has put in its place. First Aid gives back 30% of maximum Health. The safe room on each floor has a cot for 30% of your Health, once, a shop, and a mail slot that opens Parcels. The mini-boss and the boss can be looked at from the door before you go in. Going down ends the run, on a card that says how far it went: go again at once, or go Backstage. A lost run leaves something for the next. The card lists the Addenda you held, and picking one starts the next run with it on offer in the first room. Whoever downed you is behind one door of that run, a Rematch, for a bounty. Every run pays Royalties, 1 for each 100 subscribers, and Your File, a page Backstage, spends them on five Retainers, of which you bring one, and on another weapon and another first skill for each class to start with. It also has your record, which Clause brings up. All of that is kept in the browser you play in. The Term, a switch Backstage that starts off, puts a clock of 26 minutes on the run; once it is up, every second costs Health. The whole mode is played with the keyboard alone or a controller alone. [Its design](docs/superpowers/specs/2026-12-25-the-season-design.md) [its three floors and eight sponsors](docs/superpowers/specs/2026-12-26-three-floors-and-sponsors-design.md) and [what carries over](docs/superpowers/specs/2026-12-26-after-the-run-design.md) are built; what is left of it is testing with people.

A door opens only when you press `E` at it. The Curtain then hangs in the doorway of a room with monsters in it: you can walk in through it, but not back out. Walking in starts the fight, and the doors stay barred until the room is clear. One door is locked, and a monster on the floor has the key.

Skills cost MP or Stamina, rolls cost Stamina, and Stamina refills by itself. Hold the mouse over a skill on the bar to read its name, and its level from 2 on. A new contestant knows Pointy End on `1` and Walk It Off on `2`. Some races start with a third skill on `3`, which the race screen names. A touch screen can take over from the bot, but cannot move or attack. The `click for sound` button in the corner turns on audio.

## Practice room

Add `?fixture=test-room` to the address for a closed room with five dummies, two of them with a weakness and one with a resistance. There MP refills by itself, every skill is available unless the address says who you are (below), and a dead dummy stands up again after 3 seconds. It skips the screens as `?guest=1` does, so it also works from disk.

`&loadout=a,b,c,d` picks the skills on `1` to `4` by id, for example:

```
fine-print-live.html?fixture=test-room&loadout=bolt_from_the_blue,sudden_floor,gravity_assist,phase_step
```

Leave a place empty for an empty slot. Four more ids fill the other bar. A list with an unknown id, the same skill twice on a bar or more than eight places is refused, and the usual loadout stays. The ids are in [`src/game/content/live/skills.js`](src/game/content/live/skills.js). Outside the practice room only skills the contestant knows are accepted.

The address can also say who you are and what else is in the room:

| Parameter | What it takes |
| --- | --- |
| `race` | `human`, `mallrat`, `gargoyle`, `mothfolk`, `bog_goblin`, `animatronic`, `trenchcoat_bees`, `stock_model`, `closet_skeleton`, `potted_dryad`, `off_brand_mascot` or `overdue_ghost` |
| `class` | `electrician`, the only class so far |
| `level` | A whole number from 1 to 50. One outside that is held to it, and anything else is 1 |
| `gear` | Gear ids with commas between them, each worn if there is a slot free for it |
| `monsters` | 0 to 4 skeletons, so that Slow and Taunt have something to act on. They stand again when the floor restarts |

```
fine-print-live.html?fixture=test-room&race=human&class=electrician&level=22&gear=ember_charm,static_keychain&monsters=2
```

An id that is not in the game, or not live yet, is ignored. Given any of race, class, gear or a level above 1, the contestant knows only what it has earned, though `loadout` still takes any skill and teaches it.

## Docs

- [Design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md)
- [Accounts and contestants design](docs/superpowers/specs/2026-12-23-accounts-and-contestants-design.md)
- [Saved worlds design](docs/superpowers/specs/2026-12-24-saved-worlds-design.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Theme guide](docs/THEME.md)
- [docs/upstream/](docs/upstream/) holds the original project's documents. They describe Torchlight Depths, not this game.
