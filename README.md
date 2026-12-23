# Fine Print: Live

Fine Print is a turn-based browser RPG about a dungeon-crawl game show, and Fine Print: Live is a second, separate game in the same world that is played in real time. It is about one loop, repeated room by room: look, prepare, commit, fight, collect.

It is a fork of [Torchlight Depths](https://github.com/orliesaurus/torchlight-depths) by orlie, and is at an early stage: for now it plays much as the original does. What it is becoming is in the [design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md).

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
| Attack toward the cursor (3-hit combo) | Left mouse button | Button 0 (A / Cross) |
| Dodge roll | `Space` | Button 1 (B / Circle) |
| Drink potion | `Q` | Button 2 (X / Square) |
| Interact | `E` | Button 3 (Y / Triangle) |
| Aim | Mouse | |

The `1` to `4` (skills) and `5` (gadget) keys are read but do nothing yet. A touch screen can take over from the bot, but cannot move or attack. The `click for sound` button in the corner turns on audio.

## Docs

- [Design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md)
- [Theme guide](docs/THEME.md)
- [docs/upstream/](docs/upstream/) holds the original project's documents. They describe Torchlight Depths, not this game.
