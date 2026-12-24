# Fine Print: Live

Fine Print is a turn-based browser RPG about a dungeon-crawl game show, and Fine Print: Live is a second, separate game in the same world that is played in real time. It is about one loop, repeated room by room: look, prepare, commit, fight, collect.

It is a fork of [Torchlight Depths](https://github.com/orliesaurus/torchlight-depths) by orlie, and is at an early stage: the floors and monsters are still much as in the original, while the bars, skills, statuses and combos are new. What it is becoming is in the [design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md).

## Build and test

You need Node.js 20 or later.

```bash
npm install
npx playwright install chromium   # first time only
npm run build                     # writes dist/fine-print-live.html
npm run test:unit                 # rule tests (node:test)
npm run test:e2e                  # browser smoke tests, run a build first
```

Open `dist/fine-print-live.html` in a desktop browser with WebGL2. It runs from disk and makes no network requests.

## Controls

You have control from the start. Adding `?ai=1` to the address lets a bot play instead. It is a test tool: your first key, click, tap or gamepad input takes over from the bot, and it resumes after 4 seconds with no input.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move (screen-relative) | `WASD` or arrow keys | Left stick or D-pad |
| Attack the way you face (3-hit combo) | `J`, `F` or left mouse button | Button 0 (A / Cross) |
| Dodge roll | `Space` | Button 1 (B / Circle) |
| Cast a skill the way you face, onto the nearest foe ahead | `1` to `4` | |
| Drink potion | `Q` | Button 2 (X / Square) |
| Interact: open a door or a crate | `E` | Button 3 (Y / Triangle) |

A door opens only when you press `E` at it. The Curtain then hangs in the doorway of a room with monsters in it: you can walk in through it, but not back out. Walking in starts the fight, and the doors stay barred until the room is clear. One door is locked, and a monster on the floor has the key.

Skills cost MP or Stamina, rolls cost Stamina, and Stamina refills by itself. A new contestant knows two skills: Pointy End on `1` and Walk It Off on `2`. The `5` key (gadget) is read but does nothing yet. A touch screen can take over from the bot, but cannot move or attack. The `click for sound` button in the corner turns on audio.

## Practice room

Add `?fixture=test-room` to the address for a closed room with five dummies, two of them with a weakness and one with a resistance. There MP refills by itself, every skill is available, and a dead dummy stands up again after 3 seconds.

`&loadout=a,b,c,d` picks the skills on `1` to `4` by id, for example:

```
fine-print-live.html?fixture=test-room&loadout=summon-anvil,shield-bash-no-shield,cheap-shot,phase-step
```

Leave a place empty for an empty slot. A list with an unknown id, the same skill twice or more than four places is refused, and the usual loadout stays. The ids are in [`src/game/skills.js`](src/game/skills.js). Outside the practice room only skills the contestant knows are accepted.

## Docs

- [Design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Theme guide](docs/THEME.md)
- [docs/upstream/](docs/upstream/) holds the original project's documents. They describe Torchlight Depths, not this game.
