# Stage 3, "The office" — plan

Design: `docs/superpowers/specs/2026-12-23-systems-and-floor-1-design.md`, "The floor", "Monsters" and "Order of work" 3.

**Goal:** Floor 1 is a drawn office, with its own monsters, and can be walked from the lobby to the stairs.

Built on merges of `rooms-and-prep`, `weapons` and `accounts-and-contestants` as they stood on 2026-12-23. Those are still moving, so
this stage adds files and touches shared ones as little as it can.

## Calls made

- `createSim({ map: 'office' })` loads the drawn floor. Without it a sim still generates one, because the tests of the
  other stages run there. The page asks for the office; `?floor=generated` asks for the old one.
- The rated rooms' monsters and both bosses are built here, not in stage 4: a move is data, and without them the floor
  has no end.
- A monster's damage is `power × (6 + 2 × stat + level) × 0.8`. The 0.8 is a starting contestant's Grit, and goes when
  stage 1's `power.js` lands. Health is the copied number.
- `pace.js` has the signatures stage 1's plan gives it. Slowed contestants move at 0.6.

## Tasks, each test-first

1. **The map.** `src/world/office.js`: rows of characters and what the marks stand for → the structure `dungeon.js`
   gives, and a plan for each room. Corridors may branch. Tests: every room reached on foot, every object can be stood
   beside, monsters clear of doors, the keycard opens the last door.
2. **Shapes.** Lines, a wave that spreads, a homing projectile, `hits: 'allies'`.
3. **Monsters.** `content/live/monsters.js` (how each stands, moves and attacks) and `monsterBrain.js` (what runs it).
   Tests: every move warns for 0.4 s, hits where it is drawn, and misses elsewhere; each special rule.
4. **Hazards, crates, people and signs.**
5. **The bot** clears the floor in a test with a strong contestant.
6. **The look.** Carpet, partitions, furniture, office doors and crates, fourteen monsters, three people, five notices.
7. **The page.** The office by default, Records dark, a line of speech on the screen. `docs/ARCHITECTURE.md`.

## Left for later stages

Lifting furniture and knacks (need stage 2's items), Gary, Parcels, Views, achievements, results, saving, and the items
in a crate: until there is a pack, a crate gives its gold and its healing potions.
