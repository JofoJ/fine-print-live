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

The game starts by playing itself. The first key, click, tap or gamepad input hands the current run to you without doing anything else, and after 4 seconds with no input it takes over again.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move (screen-relative) | `WASD` or arrow keys | Left stick or D-pad |
| Attack (3-hit combo) | `Space` | Button 0 (A / Cross) |
| Dodge roll | `Shift` | Button 1 (B / Circle) |
| Drink potion | `Q` | Button 2 (X / Square) |
| Interact | `E` | Button 3 (Y / Triangle) |

With a mouse or touch screen, once you have control, press and drag to move. The `click for sound` button in the corner turns on audio.

## Docs

- [Design](docs/superpowers/specs/2026-12-23-fine-print-live-design.md)
- [Theme guide](docs/THEME.md)
- [docs/upstream/](docs/upstream/) holds the original project's documents. They describe Torchlight Depths, not this game.
