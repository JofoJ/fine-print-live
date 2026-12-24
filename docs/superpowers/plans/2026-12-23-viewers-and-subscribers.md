# Viewers and subscribers — plan

Design: `docs/superpowers/specs/2026-12-23-audience-and-sponsors-design.md`, "Viewers", "Subscribers", "Screen" and
"Order of work" 1.

**Goal:** a viewer count you can watch move on today's Floor 1, and subscribers that a cleared room pays.

Built while stages 1 and 2 are still on their own branches, so it adds files and touches shared ones as little as it can.

## Calls made

- The numbers live on `contestant.audience`, plain data, until the character sheet is in the game. `subscribers` then
  moves to the sheet, and the perk and gear multiplier `viewsMult` is read from `derive`.
- What waits on a room is lost by dying, not by standing in its doorway. Leaving by Smoke Pellet is for the task that
  builds it.
- A boss in the floor's exit room is the boss. Any other boss is a mini-boss.
- A restart clears the audience with everything else, until stage 2 builds death.
- In the practice room nobody watches, so the HUD shows no count.

## Tasks, each test-first

1. **Two facts combat does not tell.** `evaded`, once a dodge, when a dodge's own window is what stopped a hit.
   `overkill` on `kill`: at least twice the Health that was left, and never by a status.
2. **The rules.** `src/game/audience.js`: what each part of the count is worth, the chase, highlights, what a room
   pays, death, boredom. A system after room clears.
3. **The HUD.** `src/render/audienceHud.js`, drawn under gold and slain: viewers, subscribers with what is waiting, and
   the last few highlights. Two lines on the results card.
4. **The check.** The bot plays the floor; what it earns is compared with the design's table.
5. `docs/ARCHITECTURE.md`.

## Left for later

Perks, sponsors, the Food Court's entrance, sound, notices and saving.
