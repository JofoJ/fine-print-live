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
| Cast a skill the way you face, onto the nearest foe ahead | `1` to `4` | |
| Swap to your other four skills, in a fight too | `R` | |
| Drink potion | `Q` | Button 2 (X / Square) |
| Interact: open a door or a crate | `E` | Button 3 (Y / Triangle) |

A door opens only when you press `E` at it. The Curtain then hangs in the doorway of a room with monsters in it: you can walk in through it, but not back out. Walking in starts the fight, and the doors stay barred until the room is clear. One door is locked, and a monster on the floor has the key.

Skills cost MP or Stamina, rolls cost Stamina, and Stamina refills by itself. Hold the mouse over a skill on the bar to read its name, and its level from 2 on. A new contestant knows Pointy End on `1` and Walk It Off on `2`. Some races start with a third skill on `3`, which the race screen names. The `5` key (gadget) is read but does nothing yet. A touch screen can take over from the bot, but cannot move or attack. The `click for sound` button in the corner turns on audio.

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
