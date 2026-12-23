# Skill bar icons

Approved by Jake on 2026-12-23.

## Intent

The skill bar at the bottom of the screen shows each skill as a square icon, the way
a World of Warcraft action bar does, instead of a box of text. The cooldown stays on
the icon.

## Goals

- Four square slots, centred at the bottom, each with its key number in the top-left
  corner.
- One 16×16 pixel-art icon for each of the 14 starting skills.
- A skill that is cooling has a dark clock-wipe that sweeps off the icon, with the
  seconds left in the middle.
- A skill the contestant cannot pay for is grey.
- An empty slot is a dark frame with its key number.
- The skill's name shows above a slot while the mouse is over it.

## Non-goals

- Belt slots. They are not on the bar yet.
- Clicking a slot to cast. Hover only reads the mouse.
- Icons for skills that do not exist yet.

## Anti-goals

- An image file, a web font or an emoji. The game stays one offline HTML file in its
  own pixel look.
- A rule that knows about icons. Icons are pictures: they live under `src/render`.

## Approaches

1. **Pixel grids in code (picked).** Each icon is sixteen strings of sixteen
   characters and a small palette, drawn as integer-sized rectangles like the pixel
   font. No assets, crisp at any integer scale, and a unit test can check every skill
   has one.
2. **Image files embedded at build time.** Needs an art pipeline and a build step
   the project does not have.
3. **Emoji or a web font.** Looks different on every machine and clashes with the
   pixel font.

## Left to the builder

- The art of each icon.
- The colours of the frame, the wipe and the grey.
- How the HUD learns where the mouse is, as long as it only reads.
- What telemetry reports for the bar, as long as the tests can still tell which skill
  is in which slot and how long it has left.
