# Contestants and Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A contestant in Live is the main game's character sheet, with its races, classes, skills, perks and gear, playable in the practice room as any starter race or as an Electrician at any level.

**Architecture:** A script copies the main game's records into `src/game/content/copied/`. Hand-written entries in `content/live/` add shapes, times and costs; `content/index.js` joins the two, turns turn-based effects into real-time ones, and marks what is live. A contestant holds a plain `sheet`; the pure `derive(sheet)` works out stats, bars, perks and skill levels, and combat reads only its result.

**Tech Stack:** Plain JavaScript ES modules, Node 22.13+, esbuild, Three.js, `node:test`, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-systems-and-floor-1-design.md`, stage 1 of its "Order of work". Read it, `CLAUDE.md`, `docs/THEME.md` and the Combat section of `docs/ARCHITECTURE.md` before any task.

## Global Constraints

- Plain JavaScript ES modules, no new runtime dependency, one built HTML file.
- `src/game/content/` is rules code: it must pass the purity test, and copied data holds no functions.
- `combat.hurt` stays the only way to lose Health. Health is always whole.
- The main game's repo (`DCC_RPG`) is read-only. Nothing there is changed.
- Ids are the main game's, even where they are old. No id is ever shown to a player.
- A name a player sees is 26 characters at most and follows `docs/THEME.md`. No Torchlight Depths name.
- No live text mentions turns, the gauge or rows.
- The five co-op rules in `CLAUDE.md` hold. Every new field on a contestant, body, monster or field is plain data and is hashed.
- No rule reads race, class or gear except through `derive`. A perk never names a skill, a class or a race.
- Nothing about a hit is random.
- Several sessions share the main checkout. Work in a git worktree. Commit with explicit paths, never `git add -A`, never stash or reset. Commit messages end with the session's `Co-Authored-By` line.
- Every task ends with `npm run test:unit` passing in full, not only its own files.

## Review Focus

1. **Nonsense in the address bar**: `race=constructor`, `class=__proto__`, `level=abc`, `-5` or `9999`, `gear=nothing`, a loadout with an old id. The practice room opens with the bad part ignored. Pinned in Task 9.
2. **A leap or a dash through that would end in a wall, off the floor or inside a crate.** The contestant stops at the last clear spot. Pinned in Task 7.
3. **One cast that hits many things, or lands several times** (rain, two strikes, a chain, a projectile that lands after the caster has moved on). It is one use, and what it does to the caster happens once. Pinned in Tasks 6 and 8.
4. **Gear that gives a skill is taken off while that skill is in a slot, cooling down or being cast.** The slot empties, the cast ends, nothing throws. Pinned in Task 8.
5. **The one who taunted a monster dies, or leaves, before the Taunt ends.** The monster goes back to the nearest living contestant. Pinned in Task 6.

## What this stage leaves for later

- XP is not paid by anything yet; rooms pay in stage 2. The rule and its events are built and tested here.
- Points and gear can be changed only in the practice room until stage 2 builds safe rooms.
- Items are copied and not live. Stuffed exists as a status; the belt gives it its meaning in stage 2.
- The effect kinds `steal`, `row` and `restore`, and a `crit` on a damage effect, are not converted. No record live in this stage uses one. A record that does is not live.
- The fork's monsters keep their fixed damage, with no Grit in it, until stage 3 replaces them.
- Slowed works on monsters only. Nothing slows a contestant until stage 3.
- Race cards keep the "not yet in effect" line on Human, Ratfolk and Bog Goblin until something pays XP, sells, or poisons. Stage 2 and 3 take it off, and the knack goes on the card when stage 3 builds it. The spec says both happen; this is only when.

Stage 2's plan (`2026-12-23-fine-print-live-03-rooms.md`) was written before this one and guesses some names from this stage. The names here win; its Task 1 corrects them there.

## File map

| File | Responsibility |
|---|---|
| `scripts/copy-content.mjs` (new) | Reads a main game checkout, writes `copied/` |
| `src/game/content/copied/*.js` (new, generated) | The main game's records, one table a file |
| `src/game/content/convert.js` (new) | Turns, gauge and chance into seconds. The tuning constants |
| `src/game/content/live/skills.js` (new) | Shape, times, cooldown and cost of each live skill |
| `src/game/content/live/text.js` (new) | Shorter names, rewritten texts |
| `src/game/content/index.js` (new) | Joins, decides what is live, freezes. The only thing the rest reads |
| `src/game/skills.js` | Becomes the catalogue of live skill records, from content |
| `src/game/derive.js` (new) | `derive(sheet)` |
| `src/game/sheet.js` (new) | New sheets, XP, learning, points, loadout, gear |
| `src/game/power.js` (new) | The damage and healing formula, Grit, `NO_MODS` |
| `src/game/statuses.js`, `combos.js`, `combat.js` | Eleven statuses, eight combos, damage over time as a share |
| `src/game/pace.js` (new) | Slowed and Hastened |
| `src/game/attacks.js`, `fields.js`, `casting.js`, `targeting.js`, `enemies.js` | New effects, new shapes, refusals, Taunted |
| `src/game/contestants.js`, `contestantBody.js`, `sim.js`, `game.js`, `races.js` | The sheet on the contestant |
| `src/shell/practiceContestant.js` (new) | Reads race, class, level and gear from the address |
| `src/render/skillIcons.js`, `combatView.js`, `hud.js`, `fieldView.js`, `vfx.js`, `src/audio/audio.js` | Icons, marks, the new shapes |

---

### Task 0: Workspace

- [ ] **Step 1: Check the base.** `git log --oneline floor-1` must contain the merge of `accounts-and-contestants`, and `src/game/races.js`, `src/game/looks.js`, `src/boot.js` must exist on `floor-1`. If not, **stop and tell Jake**: the spec puts the accounts work first.
- [ ] **Step 2: Commit the spec and this plan** on `floor-1`, those two paths only: `docs: systems and Floor 1 design, stage 1 plan`.
- [ ] **Step 3: Make the worktree** with superpowers:using-git-worktrees: branch `contestants-and-content` from `floor-1`. Run `npm ci`, `npm run test:unit`, `npm run build`, `npm run test:e2e`. Record that all pass before any change.
- [ ] **Step 4: Read what the accounts work left** in `races.js`, `contestants.js`, `contestantBody.js`, `sim.js`, `game.js`, `raceCard.js`, `boot.js` and `server/`. This plan was written from its plan, not its code. Where a name differs, the merged name wins; note it in the task's commit message.

---

### Task 1: The copy

**Files:**
- Create: `scripts/copy-content.mjs`, `src/game/content/copied/*.js` (by running it), `tests/unit/contentCopy.test.mjs`
- Modify: `tests/unit/purity.test.mjs`, `package.json` (script `copy-content`)

**Interfaces:**
- Produces:

```js
// scripts/copy-content.mjs   usage: node scripts/copy-content.mjs <main game checkout>
export async function buildContent(checkout);   // Promise<{ [fileName]: text }>. Reads only.
// Throws if git reports changes under packages/shared/src, or a record holds a function or undefined.

// src/game/content/copied/<file>.js: a header comment, then `export const <NAME> = <JSON>;`
```

| File | Export | Records |
|---|---|---|
| `source.js` | `SOURCE` `{ commit }` | the full commit hash read |
| `races.js` `classes.js` `departments.js` | `RACES` `CLASSES` `DEPTS` | 25, 25, 5 |
| `perks.js` `knacks.js` `skills.js` | `PERKS` `KNACKS` `SKILLS` | 86, 25, 341 |
| `items.js` `gear.js` `monsters.js` | `ITEMS` `GEAR` `MONSTERS` | 66, 60, 38 |
| `encounters.js` | `ENCOUNTERS` | 15: those with `floor === 1` |
| `parcels.js` `achievements.js` | `PARCELS` `ACHIEVEMENTS` | 6, 31 |
| `shops.js` `companions.js` | `SHOPS` `COMPANIONS` | 3; Gary only |
| `views.js` | `VIEWS` | one object of the numbers whose export names start `VIEWS_`, `SPONSOR_`, `EXPOSURE_VIEWS` or `CHARM_VIEWS_STEP`, keyed by export name |

**How.** esbuild's `stdin` with `resolveDir` at `<checkout>/packages/shared/src`, re-exporting `./content`, `./parcels`, `./views`, `./shop`, `./companions`; `bundle`, `format: 'esm'`, `write: false`, `external: ['zod']`. This was tried against the checkout below and works: no `zod` import survives. Import the result from a `data:` URL. JSON is written with two-space indent, in the source's key order. The header says the file is generated, by what, and not to edit it.

**Purity.** Two race texts end in "window.", which the purity test reads as browser code. The test skips `src/game/content/copied/`, and the test below takes its place there with a stronger rule: data only.

- [ ] **Step 1: Write the failing tests** in `contentCopy.test.mjs`:
  - `every copied file is one export of plain data`: for each file, drop the comment lines; the rest matches `/^export const [A-Z_]+ = ([\s\S]*);\n$/` and the capture passes `JSON.parse`.
  - `the tables have the main game's counts`: the table above.
  - `every id a copied record refers to exists`: race → perk, knack; class → dept, perk, promotion, each of its 8 skills; class skill → `cls`; gear → perk, skill, keys of `skillLevels`; encounter → its monsters; monster → its skills and drops; Parcel table, shop stock, achievement Parcel tier, Gary's skills. A record's key equals its `id`.
  - `the copy is what the main game says`: skipped unless `FINE_PRINT_CHECKOUT` is set and its `HEAD` equals `SOURCE.commit`. Then `buildContent` twice gives the same text both times, equal to the committed files.
- [ ] **Step 2: Run** `node --test tests/unit/contentCopy.test.mjs`. Expected: FAIL, no such module.
- [ ] **Step 3: Implement the script and run it** on `/Users/jakeoshea/Developer/DCC_RPG/.worktrees/floor-welcome`. The spec was written from commit `204e7484af77948a09a8ee21c5f02a95630ad038`. If that checkout has moved on, `git clone` it into a temporary folder and check that commit out there; do not touch the main game's worktrees.
- [ ] **Step 4: Run** `FINE_PRINT_CHECKOUT=<checkout> npm run test:unit`. Expected: PASS, nothing skipped. Then `git -C <checkout> status --short` prints what it printed before.
- [ ] **Step 5: Commit**: `feat: copy the main game's content`.

---

### Task 2: The live layer and the join

**Files:**
- Create: `src/game/content/convert.js`, `src/game/content/live/skills.js`, `src/game/content/live/text.js`, `src/game/content/index.js`
- Test: `tests/unit/convert.test.mjs`, `tests/unit/content.test.mjs`

Nothing in the game reads content yet. Task 6 switches over.

**Interfaces:**
- Consumes: Task 1's tables.
- Produces:

```js
// convert.js
export const TURN_SECONDS = 3;
export const HASTE_SECONDS = 5;       // a full gauge given to yourself or an ally
export const SLOW_SECONDS = 10;       // a full gauge taken from an enemy
export const RECOVERY_SECONDS = 1;    // a full gauge taken from yourself
export const SLOW_PACE = 0.6;
export const DODGE_POINTS_PER_STAMINA = 4;
export const CONVERTED_KINDS;         // ['damage','status','heal','gauge','cleanse','strip','revive']
export function convertEffects(effects);   // Effect[]; throws on a kind or a field it does not know

// index.js. Every table is id → record, joined and deeply frozen, each record with `live: boolean`
export { RACES, CLASSES, DEPTS, PERKS, KNACKS, SKILLS, ITEMS, GEAR, MONSTERS, ENCOUNTERS, PARCELS,
         ACHIEVEMENTS, SHOPS, COMPANIONS, VIEWS };
export const LIVE_PERK_KINDS;
export function liveRecord(table, id);   // the record when it exists by Object.hasOwn and is live, else null
```

**Effects after conversion.** `to` is `'target'` or `'self'`.

| Main game | Live effect |
|---|---|
| `damage` | `{ kind: 'damage', type, power, stat }` |
| `heal` | `{ kind: 'heal', power, stat: stat ?? 'smarts', seconds: 0 }` |
| `status` | `{ kind: 'status', id, seconds: turns × 3 × chance, to }` |
| `gauge` up | `{ kind: 'hasten', seconds: amount × 5, to }` |
| `gauge` down, on target | `{ kind: 'slow', seconds: amount × 10, to: 'target' }` |
| `gauge` down, on self | `{ kind: 'recovery', seconds: amount × 1 }` |
| `cleanse`, `strip` | `{ kind, to: 'target' }` |
| `revive` | `{ kind: 'revive', share: hpPct }` |

Seconds are rounded to 3 places so that `2 × 3 × 0.35` is `2.1`.

**A live skill entry** (defaults in brackets): `{ cost, cooldown, times: [windup, active, recovery], shape, rooted [false], hits ['foes'], heavy [false], hitPause [0], shake [0], extras [[]], seconds [{}], healSeconds [0], share [1], strikes [null], needs [null], behind [null] }`.

- `extras` are Live's own effects (`knockback`, `interrupt`), put straight after the damage.
- `seconds` replaces a status's time by id, where the rule plays badly.
- `share` multiplies every `power`, for a patch that lands several times.
- `behind` goes on the first damage effect as it does today.

**The joined skill record**: `{ id, name, text, live, learnAt, learnStat, video, cls, pays, cost, cooldown, windup, active, recovery, rooted, shape, effects, hits, heavy, hitPause, shake, aoe, strikes, needs }`. `pays` is `'stamina'` when the copied `sp` is above 0, else `'mp'`. `recovery` includes the seconds of a `recovery` effect, which is then dropped. `aoe` is whether the copied `target` is `all_enemies`. A skill with no entry keeps its copied fields and `live: false`.

**What is live.** A skill: has an entry. A perk: its keys are `id`, `name`, `text` and `LIVE_PERK_KINDS` = `resist weak immune priceMult xpMult dodge dealt spreadMult viewsMult healMult hpMult mpMult goldMult dotMult comboMult itemMult aoeMult`. A race: its perk is. A class: both its perks and all eight skills are. Gear: its perk and skill are, and it has no `wayfinding`. Everything else: `false` in this stage.

**The fourteen entries.** Live's own numbers for shapes, times, cooldowns, `heavy`, `hitPause`, `shake`, knockback and interrupts are those in `src/game/skills.js` today. Only what is listed changes.

| Id | Was | Changes from today's record |
|---|---|---|
| `stapler` | pointy-end | |
| `walk_it_off` | walk-it-off | shape circle radius 4 range 0, hits `allies`, `healSeconds` 4 |
| `localized_weather` | localized-weather | hits `foes`: its text promises clear skies for you |
| `make_a_scene` | make-a-scene | no damage |
| `cleave_allegedly` | cleave-allegedly | |
| `filing_cabinet` | summon-anvil | no Stun |
| `shield_bash` | shield-bash-no-shield | |
| `tectonic_stomp` | tectonic-stomp | |
| `cheap_shot` | cheap-shot | |
| `phase_step` | phase-step | cost 8, paid in Stamina |
| `hot_coffee` | budget-fireball | |
| `extension_cord` | secondhand-lightning | |
| `strongly_worded` | strongly-worded-curse | |
| `vote_of_confidence` | vote-of-confidence | shape circle radius 4 range 0, hits `allies` |

**Names and texts** (`live/text.js`, `{ table: { id: { name?, text? } } }`):

| Record | Becomes |
|---|---|
| gear `ring_everything` | Ring of Mild Everything |
| gear `left_earbud` | Left Earbud, Noise-Proof |
| gear `laminated_clover` | Laminated Four-Leaf Clover |
| items `video_*` | "Video: " in place of "Training Video: " |
| achievement `first_chest` | Finders, Keepers, Audited |
| perk `drawn_to_light` | "Dodging costs 2 less Stamina. Fire hurts more." |
| perk `lucky` | "Dodging costs a little less Stamina. Past luck does not guarantee future limbs." |
| perk `barrel_man` | "Dodging costs less Stamina. It hit the one of you that was not." |

- [ ] **Step 1: Write the failing tests.** `convert.test.mjs`:

```js
const one = (effect) => convertEffects([effect])[0];
assert.deepEqual(one({ kind: 'status', status: 'bleeding', turns: 2, chance: 0.35, on: 'target' }),
  { kind: 'status', id: 'bleeding', seconds: 2.1, to: 'target' });
assert.deepEqual(one({ kind: 'gauge', amount: 0.25, on: 'self' }), { kind: 'hasten', seconds: 1.25, to: 'self' });
assert.deepEqual(one({ kind: 'gauge', amount: -0.35, on: 'target' }), { kind: 'slow', seconds: 3.5, to: 'target' });
assert.deepEqual(one({ kind: 'gauge', amount: -0.4, on: 'self' }), { kind: 'recovery', seconds: 0.4 });
assert.deepEqual(one({ kind: 'heal', power: 1.2 }), { kind: 'heal', power: 1.2, stat: 'smarts', seconds: 0 });
for (const kind of ['steal', 'row', 'restore']) assert.throws(() => one({ kind }));
assert.throws(() => one({ kind: 'damage', type: 'sharp', power: 1, stat: 'brawn', crit: 0.2 }));
```

  `content.test.mjs`:
  - `the live skills are the ones with an entry`: the fourteen ids. Tasks 7 and 9 extend this list.
  - `the join`: `SKILLS.stapler` is live, `pays: 'stamina'`, `cost: 8`, `cooldown: 3`, `windup: 0.1`, effects damage sharp 1.3 brawn then Bleeding 2.1 s; `SKILLS.filing_cabinet.recovery` is 0.5; `SKILLS.make_a_scene.effects` is `[interrupt, taunted 6 s target, shielded 9 s self]`; `SKILLS.pep_talk.live` is false.
  - `perks, races, classes and gear are live when all they use is`: 40 live perks; the five starters are live; no class is live yet; all 15 Floor 1 trinkets are live; `map_scrap` is not.
  - `every entry in live/ names a copied record`, and every key it sets is one of the keys above.
  - `names fit`: every name in every table is 26 characters or fewer.
  - `no live text talks about turns`: no live record's `text` matches `/\b(turns?|gauge|rows?)\b|points of dodge/i`, except `handheld_emp`, whose "Turns off" is a verb and is allowed by id.
  - `content is frozen and has no functions`; `liveRecord(RACES, 'constructor')`, `'__proto__'`, `undefined` and an id that is not live all give `null`.
- [ ] **Step 2: Run** both files. Expected: FAIL, no such module.
- [ ] **Step 3: Implement** the four files.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS, purity included.
- [ ] **Step 5: Commit**: `feat: join the copied content with its live half`.

---

### Task 3: `derive` and the sheet

**Files:**
- Create: `src/game/derive.js`, `src/game/sheet.js`
- Test: `tests/unit/derive.test.mjs`, `tests/unit/sheet.test.mjs`

**Interfaces:**
- Consumes: content; `maxHealth`, `maxMp`, `maxStamina`, `createStats` from `stats.js`.
- Produces:

```js
// derive.js
export function derive(sheet);
// → { stats, maxHp, maxMp, maxStamina, weak, resist, immune, dodgeDiscount,
//     xpMult, priceMult, viewsMult, goldMult, itemMult,
//     mods: { dealt: { [type]: n }, spreadMult, healMult, dotMult, comboMult, aoeMult, potency: { [skillId]: n } },
//     attack: { weapon, kind, type, stat, power }, perks: [ids], known: [ids], skillLevels: { [skillId]: n }, slots: 4 }
export function ownStats(sheet);               // race and class counted, gear not
export function skillLevelOf(uses);            // min(10, 1 + floor(sqrt(uses / 4)))

// sheet.js. Pure: each returns a new sheet and leaves the one it was given alone
export const GEAR_SLOTS = ['weapon', 'head', 'body', 'feet', 'trinket1', 'trinket2'];
export function newSheet(raceId = null);
export function sheetAtLevel({ race = null, cls = null, level = 1, gear = [] });
export function xpToNext(level);               // 30 × level
export function pointsEarned(level);           // (level − 1) × 3
export function grantXp(sheet, amount);        // { sheet, levelsGained, learned: [ids] }
export function learnEarned(sheet);            // { sheet, learned }
export function teachSkill(sheet, skillId);    // { sheet, learned }; for a video
export function addUse(sheet, skillId);        // sheet
export function allocateStats(sheet, points);  // { sheet, learned }, or null when it is not allowed
export function setLoadout(sheet, slots);      // sheet, or null
export function addGear(sheet, gearId);        // sheet
export function equip(sheet, slot, gearId);    // sheet, or null. gearId null takes the slot's gear off
```

**The sheet**: `{ level, xp, race, cls, stats, unspent, skills, loadout, items, locker, belt, gold, banked, parcels, gear, equipped, views, sponsors, achievements, counters, seen, companions }`. A new one is level 1, stats all 5, `loadout` four entries with `null` for empty, `items` `{ stale_bagel: 2, smelling_salts: 1, stasis_plate: 1 }`, `belt` `{ restorative: 'stale_bagel', gadget: null }`, `gear` id → count owned, `equipped` slot → id. The rest is 0, `[]` or `{}`. `race` may be null: a guest.

**Rules the signatures do not settle:**
- `stats` = own + race + class + worn, each at least 1. Maximums are the formula plus worn `hp`, `mp`, `sp`, then × `hpMult` or `mpMult`, rounded.
- Perks: race, class perk, promotion from level 16, worn gear; each counted once. Multipliers multiply; `dodge` adds; `dodgeDiscount` is points of dodge ÷ 4.
- `known` = keys of `sheet.skills`, then skills worn gear gives. It leaves out `attack`.
- `skillLevels` covers `attack` and every known skill: `skillLevelOf(uses)` + worn `skillLevels` + worn `typeLevels` for a damage type the skill deals, 10 at most. `potency` = 1 + 0.05 × (level − 1); the attack's, with fists, is 1 + 0.08 × (level − 1). Uses raise the attack's level only with fists; with any other weapon it starts at 1.
- `attack` is the worn weapon's, else bare hands. Its fields, and the attack's level, are in Task 2 of `2026-12-23-weapons-and-fisticuffs.md`.
- Learned, in this order: general skills by `learnAt`, general skills by `learnStat` against `ownStats`, class skills at levels 1, 1, 12, 13, 15, 17, 19, 22. Only live ones. A learned skill starts at 0 uses and takes the first empty slot. `sheetAtLevel` with a class fills the slots with class skills first.
- `sheetAtLevel` leaves `unspent` at `pointsEarned(level)`, and puts each of `gear` in its slot, a second trinket in `trinket2`; what does not fit is owned and not worn.
- `allocateStats` refuses anything but whole numbers of 0 or more in the five stats, summing to 1 to `unspent`.
- `setLoadout` refuses a repeat, an unknown skill, or a length other than 4.
- `equip` refuses gear that is not owned (one copy per slot), is not live, or is the wrong kind for the slot. Slots whose skill nothing gives any more become null.

- [ ] **Step 1: Write the failing tests.** `derive.test.mjs`, exact values from the main game's own code:

| Sheet | B/R/G/S/C | Health / MP / Stamina |
|---|---|---|
| guest, 1 | 5/5/5/5/5 | 64 / 32 / 32 |
| human, 1 | 6/6/6/6/6 | 70 / 36 / 36 |
| mallrat, 1 | 5/8/4/5/7 | 58 / 32 / 28 |
| gargoyle, 1 | 7/3/9/5/5 | 88 / 32 / 48 |
| mothfolk, 1 | 5/7/4/8/5 | 58 / 44 / 28 |
| bog_goblin, 1 | 6/5/7/7/4 | 76 / 40 / 40 |
| human electrician, 1 | 6/7/6/8/6 | 70 / 44 / 36 |
| the same, 15 / 16 / 22 | as above | 126/72/64, 130/74/66, 154/86/78 |

  - The Electrician at 15 has perks `read_the_terms, live_wire`, `dealt.shock` 1.2 and `spreadMult` 1; at 16 adds `up_to_code` and `spreadMult` 2. The test builds its sheet by hand, since the class is not live until Task 9: `derive` reads a class whether or not it is live.
  - Starter perks: human `xpMult` 1.1; mallrat `priceMult` 0.85; gargoyle resists blunt, immune to bleeding; mothfolk `dodgeDiscount` 2, weak to fire; bog_goblin resists toxic, immune to poisoned.
  - Each Floor 1 trinket on a level 1 human, one row each, with what it changes and nothing else: for example `support_rock` Grit 7, 86/36/40; `spare_battery` 85/42/42; `spare_lung` Brawn 7, Stamina 48; `dragonscale_fob` 76/36/40, resists sharp; `left_earbud` immune to demoralized; `laminated_clover` `dodgeDiscount` 1.25; `ring_everything` all 7, 76/40/40; `medic_badge` Walk It Off at level 3, potency 1.1; `whetstone_pendant` Pointy End at level 2.
  - All together: human electrician 16 wearing `tide_staff`, `static_keychain`, `spare_battery` is 6/7/7/9/6, 151/84/76, knows `damp_smite`. (`damp_smite` is live from Task 7; until then `equip` is bypassed by writing `equipped` directly.)
  - `skillLevelOf` of 0, 3, 4, 15, 16, 36, 323, 324, 9999 is 1, 1, 2, 2, 3, 4, 9, 10, 10.
  - `derive` twice gives equal results and does not change a frozen sheet.

  `sheet.test.mjs`:
  - New sheets know: guest and human `stapler, walk_it_off`; mallrat adds `cheap_shot`; gargoyle `shield_bash`; mothfolk `hot_coffee`; bog_goblin nothing more.
  - `grantXp(newSheet('human'), 658)`: level 7, `xp` 28, 6 levels gained, 18 unspent, learned `make_a_scene` (and `cpr_probably`, from Task 7 on). `grantXp(sheet, 0)`, a negative and `NaN` change nothing.
  - `allocateStats` with `{ brawn: 2 }` on a human with 3 unspent: own Brawn 7, `ownStats` 8, learns `gravity_assist` (asserted from Task 7 on). `{ brawn: 1.5 }`, `{ brawn: -1 }`, `{ luck: 1 }`, `{}` and 4 points give null.
  - A stat from gear does not teach: a human wearing `ring_strength` has Brawn 8 and learns nothing.
  - `equip`: not owned, wrong slot, one copy in both trinket slots, and a gear id of `constructor` are null; taking off the gear that gives a slotted skill leaves null in that slot.
  - `setLoadout`: a repeat, five slots and an unknown skill are null.
- [ ] **Step 2: Run** both. Expected: FAIL, no such module.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the character sheet and what is worked out from it`.

---

### Task 4: Eleven statuses, eight combos

**Files:**
- Modify: `src/game/statuses.js`, `src/game/combos.js`, `src/game/combat.js`, `src/game/attacks.js` and `src/game/fields.js` (status effects no longer carry an amount), `src/render/combatView.js` (`STATUS_COLORS`)
- Test: `tests/unit/statuses.test.mjs`, `tests/unit/combos.test.mjs`, `tests/unit/combat.test.mjs`

**Interfaces:**
- Produces:

```js
// statuses.js
export const STATUS_IDS;     // burning soaked poisoned bleeding stunned demoralized taunted flagged shielded hyped stuffed
export const DOT_SHARE = { burning: 0.08, poisoned: 0.06, bleeding: 0.05 };   // of max Health, every 3 s
export const KEPT_BY_CLEANSE = ['shielded', 'hyped', 'stuffed'];
export function takenFactor(target);     // shielded 0.7 × flagged 1.25
// a status entry is now { time, sourceId, tick, owed, mult }

// combat.js
combat.applyStatus(target, id, seconds, { source = null } = {});   // source: { id, side, mods }
combat.cleanse(target);    // removes every status not in KEPT_BY_CLEANSE
combat.strip(target);      // ends shielded and hyped
```

**Rules:**
- `hurt` multiplies, in this order, and rounds once at the end, 1 at least: amount × weak 1.5 or resist 0.5 × `dealtFactor(source)` × `takenFactor(target)` × combo factor × (combo ? `source.mods.comboMult` : 1). A source without `mods` counts as all 1. `#absorb` and the shield's amount go.
- Damage over time: `owed` grows by `DOT_SHARE[id] × maxHp × mult / 3` a second, a third of that for a target with `boss` or `miniBoss`. At each whole second, and when the status ends, `floor(owed + 1e-6)` is dealt through `hurt` with `dot: true` and taken off `owed`; nothing is dealt when that is 0. `mult` is the applier's `mods.dotMult`. A tick feels weak, resist and nothing else.
- Applying a status again keeps the longer time, as now, and the newer source and `mult`.
- Overdose: `{ id: 'overdose', name: 'Overdose', type: 'toxic', on: 'poisoned', factor: 1.3 }`, in the main game's place in the order. Combo ids become the main game's: `flare_up`, `kicked_while_down`, `piling_on`. Infected poisons for 9 s. Conducted deals `round(0.5 × spreadMult × dealt)`.
- Colors: taunted `#ff9a6a`, flagged `#ff5fa8`, stuffed `#c9b48a`.

- [ ] **Step 1: Write the failing tests**, replacing those that pin a flat tick or an absorbed amount:
  - 100 sharp damage: Shielded 70; Flagged 125; both 88; Shielded, weak to sharp 105.
  - Burning for 1.8 s on 600 Health takes 16 at 1 s and 12 at the end: 28. Poisoned for 6.3 s takes 75. On 36 Health, Bleeding for 3 s takes 1, not 3.
  - The same Burning on a target with `boss: true`: 9 in all. With `mult` 1.5: 43.
  - Overdose: 100 toxic on a Poisoned target is 130 and leaves it Poisoned; Infected still comes first in the order where both could apply.
  - `source.mods.comboMult` 1.5 raises a combo's hit and not a plain one; `spreadMult` 2 makes Conducted pass on all of what was dealt; one tick of Burning on a Demoralized source or a Shielded target is unchanged.
  - `cleanse` with all eleven leaves shielded, hyped, stuffed; `strip` ends the first two.
  - The label over a target shows each of the eleven in its color: every id in `STATUS_IDS` has one.
- [ ] **Step 2: Run** the three files. Expected: FAIL on the new values.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the main game's statuses and combos`.

---

### Task 5: Power, Grit and the basic attack

**Files:**
- Create: `src/game/power.js`
- Modify: `src/game/attacks.js`, `src/game/fields.js`, `src/game/contestantBody.js` (reads the basic attack it is given), `src/game/ai.js`, `src/render/vfx.js`, `src/main.js`
- Test: `tests/unit/power.test.mjs`, `tests/unit/attacks.test.mjs`, `tests/unit/fields.test.mjs`, `tests/unit/swings.test.mjs`, `tests/unit/casting.test.mjs`, `tests/unit/monsterHits.test.mjs`

**Interfaces:**
- Consumes: Task 4's `hurt`.
- Consumes `swingsFor` and `BARE_SWINGS` from `swings.js`. `BASIC_ATTACK` and `LUNGE` are deleted. The body holds `swings`, `BARE_SWINGS` until Task 8, and `body.attack.record` is the record being swung. A swing already in progress may not be in `body.swings`, since the weapon may have changed. Code about the swing in progress reads `body.attack.record`: the body's `#updateAttack` and `getInfo`, the bot's dodge check near `ai.js:715`, the sweep near `vfx.js:420`. Code about the next swing reads `body.swings`: the body's `#startAttack` and combo length, the bot's reach checks, `main.js`'s `feel.combo`.
- Produces:

```js
// power.js
export const NO_MODS;                                   // deeply frozen: every multiplier 1, dealt {}, potency {}
export function modsOf(combatant);                      // combatant?.mods ?? NO_MODS
export function powerOf(effect, source, skillId);       // power × (6 + 2·stat + level) × potency
export function gritFactor(target);                     // 20 / (20 + (target.stats?.grit ?? 0))
export function damageOf(effect, { source, record });   // before Grit: powerOf × dealt[type] × (record.aoe ? aoeMult : 1)
export function settle(effect, { source, record });     // { kind: 'damage', type, amount, grit: true } for a field
```

**Rules:**
- A damage effect is `{ type, power, stat }`, or `{ type, amount }`, which is fixed: no stat, level or Grit. `base` and `scale` are gone. Today's fourteen records in `skills.js` keep working until Task 6 by being rewritten to `amount` at their current value for a stat of 5; that file is replaced there.
- `applyEffects` multiplies by `gritFactor(target)` unless the amount is fixed, then calls `hurt`.
- Fields keep a plain copy of the caster's `mods` beside `sourceId` and `side`, and hand `{ id, side, mods }` on as the source, so a perk works after its owner has died or changed gear.
- The attack in hand is `swings.js`'s. A swing finishes with the record it began with. A combo keeps its step when `swings` changes.

- [ ] **Step 1: Write the failing tests**:
  - `swings.test.mjs` imports `BASIC_ATTACK`. When the constant is deleted, `a blade is today's swing` keeps its check, with the literal times, ranges, arcs, knockback, hit pause and shake in the import's place. Do not drop the test: it is what pins a blade to today's sword.
  - A guest's basic attack on a 0-Grit dummy: 10, 10, 20, all blunt. At Brawn 10: 16, 16, 32. On a target with 20 Grit: 5, 5, 10.
  - With `body.swings = swingsFor({ kind: 'blade', type: 'sharp', stat: 'brawn', power: 1.15 })` and Brawn 6, a dummy takes 13, 13, 26 sharp; with a ranged fire one, a dummy 5 m off is hit for fire and the body has not moved; the same ranged swing hits a dummy that touches the body, and one with its back to a wall (Review Focus 5 of `2026-12-23-weapons-and-fisticuffs.md`).
  - `damageOf` for power 1.4 shock on Smarts 8: level 1 with `dealt.shock` 1.2 is 38.64; level 22 is 73.92. With `aoeMult` 1.5 only a record with `aoe` changes. Potency 1.05 multiplies.
  - A fixed 40 is 40 whatever the source's stats and the target's Grit.
  - A projectile fired with `dealt.fire` 2 still doubles after `body.mods` is replaced in flight.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, and change `blunt(base)` in the test helpers to `{ kind: 'damage', type: 'blunt', amount }`.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: damage from power, Grit and perks`.

---

### Task 6: The fourteen skills move to content

**Files:**
- Create: `src/game/pace.js`, `tests/unit/pace.test.mjs`
- Modify: `src/game/skills.js`, `attacks.js`, `fields.js`, `casting.js`, `combat.js`, `targeting.js`, `enemies.js`, `contestants.js` and `sim.js` (ids), `src/render/skillIcons.js` (keys), `README.md`; every test and `tests/e2e/smoke.spec.js` where an old id appears
- Test: `tests/unit/skills.test.mjs`, `casting.test.mjs`, `contestants.test.mjs`, `monsterHits.test.mjs`

**Interfaces:**
- Consumes: Tasks 2, 4, 5.
- Produces:

```js
// skills.js
export const SKILLS;                 // id → joined record, live ones only, `attack` left out. Unfrozen object, so a test can add one
export function skillById(id);       // Object.hasOwn, else null

// pace.js
export function hasten(contestant, seconds);     // takes seconds off every running cooldown, 0 at least
export function slow(target, seconds);           // target.slowed = max(target.slowed, seconds)
export function paceOf(target);                  // 0.6 while slowed, else 1
export function tickPace(target, dt);

// attacks.js: `hits` gains 'allies' (your side, you included) and 'downed' (your side, at 0 Health)
// combat.js
combat.downed(side);  combat.revive(target, share);
combat.spawnDummy({ ..., side = 'monster', grit = 0 });   // a stand-in ally until stage 4 brings Gary
// casting.js: skillFailed reasons gain 'nobody' and 'not_live'
// events: hastened { id, seconds }, slowed { targetId, seconds }, revived { targetId, hp }, effectsLanded { id, castId, skillId, hits }
```

**Rules:**
- Potency multiplies damage, healing, Hastened and the time of every status but Stun. It does not touch Slowed, recovery, strip, cleanse or revive.
- Healing = `powerOf` × `healMult`, rounded, over `healSeconds`.
- An effect `to: 'self'` happens once a cast, when the skill first lands, whether or not it hit. Hastened from a skill that hits foes needs a foe hit.
- `effectsLanded` is emitted once a cast: for a skill that hits foes, the first time one is hit; for any other, when it resolves. Zones and projectiles carry `castId`, a number from a counter on the game, and a flag that they have reported.
- A basic attack's projectile has no `castId` and never emits `effectsLanded`.
- Slowed monsters move at `paceOf` and their wind-ups advance at it: in every state of `enemies.js` that compares `stateTime` with a wind-up. Swings and recoveries are not slowed. A boss is slowed like anything else. `slowed` is a field on the monster, not a status: cleanse and combos ignore it, death clears it.
- Taunted: `pickTarget(from, contestants)` returns the living contestant whose id is `from.statuses.taunted.sourceId`, before looking for the nearest. It wakes a monster, as every status from a contestant does.
- `revive` sets Health to `max(1, round(share × maxHp))`, clears statuses and emits. It is for combatants held by `combat`; standing a contestant up is co-op's.
- `refusal` gains, before the cost is paid: `hits: 'downed'` with none in reach → `'nobody'`; `needs: 'live_room'` when `inLiveRoom` is false → `'not_live'`. A refused cast costs nothing and starts no cooldown.
- `inLiveRoom(ctx, contestant)`, in `casting.js`: true in a sandbox; else the contestant's room is one of the floor's `roomsToClear`. Stage 2's room states replace its body.

- [ ] **Step 1: Write the failing tests.** `skills.test.mjs` is a table of the live skills, cast by a guest at a 600-Health, 0-Grit dummy, or for an ally skill beside a hurt stand-in ally. This stage's rows, all through the real cast:

| Skill | Damage or healing | Leaves |
|---|---|---|
| `stapler` | 22 | Bleeding 2.1 s |
| `walk_it_off` | heals 20 over 4 s, you and an ally 3.9 m off, not one 4.6 m off | |
| `localized_weather` | 0 | Soaked 4.8 s on a foe inside, never on you |
| `make_a_scene` | 0 | Taunted 6 s; you Shielded 9 s; a wind-up broken |
| `cleave_allegedly` | 17 | Bleeding 1.8 s |
| `filing_cabinet` | 41 | recovery 0.5 s |
| `shield_bash` | 22 | Stunned 0.75 s |
| `tectonic_stomp` | 14 | Slowed 2 s |
| `cheap_shot` | 12 | Hastened 1.25 s; on a miss, not |
| `phase_step` | 0 | Shielded 3 s, Hastened 2.5 s; paid in Stamina |
| `hot_coffee` | 17 | Burning 1.8 s |
| `extension_cord` | 24 | Stunned 0.75 s |
| `strongly_worded` | 26 | Demoralized 2.4 s |
| `vote_of_confidence` | 0 | Shielded 6 s, Hastened 2.5 s, you and an ally |

  - The old `TABLE` of costs and times stays, under the new ids. No test or source file but a comment holds an old id: a test greps `src`, `tests` and `README.md` for the fourteen.
  - `pace.test.mjs`: a Slowed skeleton covers 60% of the ground in 1 s and its wind-up takes 1/0.6 as long; a second, shorter Slow does not shorten the first; `hasten` 2.5 on cooldowns 4 and 1 leaves 1.5 and 0.
  - Taunted, with two contestants: the monster goes for the farther one who taunted it; when that one dies, for the nearer (Review Focus 5); with a `sourceId` nobody has, for the nearer.
  - Two dummies in Localized Weather for 6 s give one `effectsLanded`; a skill that hits foes and misses gives none (Review Focus 3).
  - Potency: with `body.mods.potency.stapler` 1.05, 23 damage and Bleeding 2.205 s; `shield_bash` keeps its 0.75 s Stun.
- [ ] **Step 2: Run** `npm run test:unit`. Expected: FAIL across the renamed files.
- [ ] **Step 3: Implement.** Rename ids first with the table in Task 2 and make the suite load, then the new effects.
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS. In `smoke.spec.js` the damage the lightning test expects becomes what 1.4 × 17 on a target weak to shock and Conducted gives.
- [ ] **Step 5: Commit**: `feat: skills come from the content, with Slow, Haste and Taunt`.

---

### Task 7: The rest of the general pool

**Files:**
- Modify: `src/game/content/live/skills.js`, `src/game/attacks.js`, `casting.js`, `contestantBody.js`, `fields.js`; `src/render/skillIcons.js`, `fieldView.js`, `vfx.js`; `src/audio/audio.js`
- Test: `tests/unit/skills.test.mjs`, `tests/unit/shapesNew.test.mjs` (new), `tests/unit/sight.test.mjs`, `content.test.mjs`, `skillIcons.test.mjs`

**Interfaces:**
- Consumes: Task 2's entry format, Task 6's effects and refusals.
- Produces the shapes:

| Shape | Fields | Meaning |
|---|---|---|
| `leap` | `range, radius` | During `active` the body travels in a straight line to `castPoint`, over foes, then lands a circle of `radius` round itself |
| `dash` | gains `through: true` | Does not stop at a foe. Hits each foe it passes once |
| `beam` | `range, width, pierce [false]` | A line from the caster, at once. The first foe on it, or all of them. Emits `beam { points, skillId }` |
| `circle` | gains `lobbed: true` | A delayed circle, drawn as something thrown from the caster. No rule reads it |

  and `strikes: [seconds, …]` on a record: the i-th damage effect lands at the i-th time after `active` starts, everything else with the last.

**The entries.** Times are wind-up, active, recovery, before any recovery the copied effects add.

| Id | Cost | Cooldown | Times | Shape and the rest |
|---|---|---|---|---|
| `cpr_probably` | 14 MP | 20 | .6, 0, .2 rooted | circle radius 4 range 0, hits `downed` |
| `gravity_assist` | 12 | 7 | .15, .4, .3 | leap range 5 radius 1.6, knockback 4 |
| `meteor_hand_thrown` | 20 | 16 | .5, 0, .3 | circle radius 2 range 8 delay .7 lobbed, heavy |
| `second_wind` | 14 | 15 | .3, 0, .1 rooted | self, `healSeconds` 2, `needs: 'live_room'` |
| `last_one_standing` | 20 | 16 | .45, .15, .4 | arc range 2.4 arcHalf π·.45, heavy, knockback 6 |
| `sudden_floor` | 10 | 9 | .25, 0, .2 | circle radius 1.8 range 6 duration 3 tick 1, `share` .25 |
| `two_for_one` | 10 | 5 | .1, .3, .15 | arc range 1.9 arcHalf π·.3, `strikes` [0, .18] |
| `before_you_blink` | 16 | 9 | .08, .25, .15 | dash distance 5 width .7 speed 20 through |
| `expired_yogurt` | 9 MP | 6 | .3, 0, .2 | circle radius 1.4 range 7 delay .5 lobbed |
| `fire_drill` | 16 MP | 12 | .4, .1, .3 rooted | cone range 6 arcHalf π·.3 |
| `charm_offensive` | 12 MP | 8 | .25, .1, .25 | circle radius 3 range 0 |
| `loophole` | 13 MP | 8 | .3, 0, .2 rooted | beam range 9 width .4 |
| `damp_smite` | 10 | 6 | .2, .1, .25 | arc range 1.8 arcHalf π·.3 |

A lingering circle lands as it starts, each tick and at its end, so Sudden Floor lands four times; a quarter each is the main game's power in all.

**Sight and walls.** A leap ends at `lastInSight` of its aim, then steps back along its line until the body fits; so does a dash through, which stops at the first wall. A beam stops where a projectile would. `MELEE_SHAPES` stays `arc` and `dash`: a leap and a beam go past a guard.

- [ ] **Step 1: Write the failing tests.** Rows for the skills table, same guest and dummy: `gravity_assist` 29; `meteor_hand_thrown` 48, Stunned 1.05 s, recovery 0.7 s; `second_wind` heals 17; `last_one_standing` 34, you Shielded 6 s; `sudden_floor` 3 each at 0, 1, 2, 3 s, Slowed 2.5 s; `two_for_one` 12 then 12, Bleeding 2.4 s after the second; `before_you_blink` 22, Hastened 2 s; `expired_yogurt` 14, Poisoned 6.3 s; `fire_drill` 14, Burning 1.8 s; `charm_offensive` 12, Demoralized 1.8 s; `loophole` 32, Slowed 3 s; `damp_smite` 17, Soaked 9 s. `cpr_probably` stands a downed 600-Health ally up at 180.
  - Refusals: `cpr_probably` with nobody down is `'nobody'`; `second_wind` outside a sandbox in a cleared room is `'not_live'`; both leave the bars and cooldowns alone.
  - `shapesNew.test.mjs`: a leap passes over a foe between and hits the one at its end; a leap at a wall, at the floor's edge and onto a crate ends where the body fits, on the near side (Review Focus 2); a dash through hits three foes in a line once each and stops at a wall; a beam hits only the nearer of two in line, and both with `pierce`; a stun during a leap leaves the body on open floor.
  - `sight.test.mjs`: leap, beam and dash through, each with and without a wall.
  - `content.test.mjs`: the live list is now 27, which is the spec's table without the basic attack plus Damp Smite. Every skill in that table is live.
  - `skillIcons.test.mjs` as it stands demands an icon for each new id: 16 rows of 16, all pictures different. Draw what the name says.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the entries, shapes, icons, then the drawing: a beam as the chain's bolt, a lobbed circle as a ball on an arc over its shadow, a leap as the roll's pose raised to 1 m at its middle, a dash through as the dash. Sounds reuse the nearest existing one.
- [ ] **Step 4: Run** `npm run test:unit && npm run build`. Expected: PASS. Then open the practice room in the browser preview, cast each new skill by `?loadout=`, and fix any that cannot be read at the game's camera distance.
- [ ] **Step 5: Commit**: `feat: the rest of the general skills`.

---

### Task 8: The contestant is a sheet

**Files:**
- Modify: `src/game/contestants.js`, `contestantBody.js`, `sim.js`, `game.js`, `casting.js`, `races.js`, `src/shell/raceCard.js`, `src/render/hud.js`; `server/` only if a test shows it needs it
- Test: `tests/unit/contestants.test.mjs`, `stats.test.mjs`, `races.test.mjs`, `raceSim.test.mjs`, `sim.test.mjs`, `casting.test.mjs`, `helpers.mjs`, `tests/unit/progress.test.mjs` (new)

**Interfaces:**
- Consumes: Task 3 whole; `swingsFor` from `swings.js`; Task 6's `effectsLanded`, `inLiveRoom`.
- Produces:

```js
// contestants.js
export function createContestant({ id, body, name, look, sheet });
//   → { id, name, look, intent, body, sheet, derived, cooldowns, cast }
export function changeSheet(ctx, contestant, sheet, { fill = false } = {});
//   the only way a sheet changes: sets it, derives, updates the body, ends a cast whose skill is gone
export function awardXp(ctx, contestant, amount);   // round(amount × xpMult); a level fills all three bars
// contestantBody.js
body.applyDerived(derived, level, { fill });        // stats, maximums, weak, resist, immune, dodgeDiscount, mods, swings = swingsFor(derived.attack)
// sim.js
createSim({ ..., contestant: { name, race, look, cls = null, level = 1, gear = [] } });
// Intent commands, beside setLoadout
{ type: 'spendPoints', points: { brawn: 1 } }   { type: 'equip', slot: 'trinket1', gearId: 'ember_charm' }
// events: levelUp { id, level }, skillLearned { id, skillId }, skillLevelUp { id, skillId, level }
```

**Rules:**
- `stats`, `known`, `loadout` and `race` leave the contestant entry; readers go through `derived` and `sheet`. `state()` keeps reporting `stats`, `level`, `race`, `loadout` and adds `cls`, `xp`, `unspent`, `known`, `skillLevels`.
- When a maximum changes, its bar moves by the same amount, up or down, never above the maximum or below 0, and a living body keeps at least 1 Health. The main game only clamps on the way down, which would let a trinket put on and taken off heal for nothing.
- A sheet made by a level, race, class or gear knows only what it has earned. A sandbox given none of those keeps what it has today: every live skill, and `SANDBOX_LOADOUT` under the new ids. In any sandbox the `setLoadout` command still takes any live skill, known or not.
- A use is counted on `effectsLanded` when `inLiveRoom` is true. `attack` counts nothing. Task 4 of `2026-12-23-weapons-and-fisticuffs.md` later counts `attack` from its own `comboLanded` event and from nothing else.
- `spendPoints` and `equip` are accepted only in a sandbox, by one function `mayPrepare(game)`, which stage 2 replaces.
- `createSim` throws a `TypeError` for a race or class that is not live and a level that is not a whole number from 1 to 50.
- `races.js` keeps every export and shape the accounts work made (`RACE_IDS`, `RACES`, `raceById`, `startingStats`, `tones`, `perk` with its `pending`), now built from content. Only `tones` and the three `pending` ids are written by hand there. `startingSkills` is replaced by `newSheet`.

- [ ] **Step 1: Write the failing tests**:
  - `races.test.mjs` as the accounts work left it passes with only skill ids changed. This is the check that the screens and the server see no difference.
  - Each starter race through `createSim`: bars from Task 3's table, and the first swing of a gargoyle (Brawn 7) deals 13, of a human 11.
  - A gargoyle takes half from blunt and cannot bleed; a mothfolk's dodge costs 2 less than the same Reflex without the perk; a mothfolk takes 1.5× from fire.
  - `awardXp` 28 to a human at 0 XP is 31 with the perk: level 2, 1 XP, bars full from 1 Health and 0 MP, one `levelUp`. A gargoyle given 180 XP is level 4 and hears `skillLearned` for `make_a_scene`, which takes the empty slot.
  - Uses: four casts of Pointy End that each hit raise it to level 2 with one `skillLevelUp`; a cast that hits three dummies is one use; six seconds of rain on two dummies is one; a miss is none; outside a live room, none (Review Focus 3).
  - Gear: `equip` of `tide_staff`, then `damp_smite` slotted and cast; `equip` null during the wind-up ends the cast and empties the slot, and its cooldown does no harm; with it cooling down, the same (Review Focus 4). `support_rock` on at 40 of 70 Health gives 56 of 86; off again, 40 of 70.
  - `spendPoints` for more than `unspent`, and either command outside a sandbox, change nothing and emit `commandRejected`.
  - Snapshots hold the whole sheet as plain data, and the hash changes with `sheet.gold`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS, `accounts.spec.js` included.
- [ ] **Step 5: Commit**: `feat: a contestant is a character sheet`.

---

### Task 9: The Electrician, and the practice room's address

**Files:**
- Create: `src/shell/practiceContestant.js`, `tests/unit/practiceContestant.test.mjs`, `tests/unit/electrician.test.mjs`
- Modify: `src/game/content/live/skills.js`, `src/render/skillIcons.js`, `src/boot.js`, `src/main.js`, `src/game/sim.js`, `tests/unit/content.test.mjs`, `tests/e2e/helpers.js`, `tests/e2e/smoke.spec.js`

**Interfaces:**
- Consumes: Task 8's `createSim` options; Task 7's shapes.
- Produces:

```js
// practiceContestant.js: pure. Reads URLSearchParams, never throws
export function practiceContestant(params);   // { race, cls, level, gear, monsters }
```

**The address**, in the practice room only: `race`, `class`, `level` (1 to 50, clamped; not a whole number → 1), `gear` (ids split by commas), `loadout` as now (an old or unknown id refuses the whole loadout, and the default stays), and `monsters` (0 to 4, default 0), which stands that many of the fork's skeletons in the room so that Slow and Taunt have something to act on. An id that is not live is ignored.

**The entries**:

| Id | MP | Cooldown | Times | Shape and the rest |
|---|---|---|---|---|
| `bolt_from_the_blue` | 9 | 4 | .3, 0, .2 | circle radius 1 range 8 delay .35 |
| `static_cling` | 9 | 6 | .25, 0, .15 | projectile speed 14 range 9 radius .25 burst .6 |
| `forked_lightning` | 14 | 8 | .35, 0, .25 rooted | chain range 8 jumps 5 jumpRange 5 |
| `jump_start` | 12 | 14 | .2, 0, .1 | circle radius 4 range 0, hits `allies` |
| `plasma_lance` | 16 | 9 | .4, 0, .3 rooted | beam range 10 width .4 pierce |
| `handheld_emp` | 14 | 10 | .25, .1, .2 | cone range 4 arcHalf π·.2 |
| `unsafe_voltage` | 20 | 14 | .35, 0, .2 rooted | chain range 7 jumps 0; `seconds: { stunned: 1 }` |
| `ion_storm` | 30 | 24 | .5, .1, .4 rooted | circle radius 5 range 0 |

Unsafe Voltage's rule gives 3 seconds of Stun on yourself, which among monsters is a death sentence. One second is the `live/` layer's correction, and the first number here to tune.

- [ ] **Step 1: Write the failing tests.** `electrician.test.mjs`, a level 1 human Electrician unless said, on a 0-Grit dummy:
  - Damage: `bolt_from_the_blue` 39 and Stunned 0.6 s; `static_cling` 19, Slowed 3.5 s; `unsafe_voltage` 66, you Stunned 1 s. At 22: bolt 74, `forked_lightning` 37 on each of six dummies, `plasma_lance` 95 on two in a line, `ion_storm` 69 on all within 5 m, Slowed 3 s.
  - `handheld_emp` ends Shielded and Hyped, Stuns 1.8 s. `jump_start` ends Burning, keeps Hyped, and takes 1.5 s off every running cooldown.
  - On a Soaked dummy with another Soaked within 3 m, Conducted passes on half at level 15 and all of it at 16.
  - Skills known at 1: `stapler, walk_it_off, hot_coffee, bolt_from_the_blue, static_cling`; the class's come at 1, 1, 12, 13, 15, 17, 19, 22 and not a level sooner. The slots at 1 are `bolt_from_the_blue, static_cling, stapler, walk_it_off`; at 22 the class's first four.
  - `CLASSES.electrician` is live and is the only class that is.
  - `practiceContestant.test.mjs` (Review Focus 1): the spec's address gives human, electrician, 22. `race=constructor`, `class=__proto__` and any class that is not live → null. `level` of `abc`, nothing, `-5`, `0`, `9999`, `3.5` → 1, 1, 1, 1, 50, 1. `gear=ember_charm,nothing,medic_badge,constructor` → the two real ones. Every result makes a sim without throwing.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the entries, eight icons, the reader, and the change in `boot.js`: in the practice room the contestant is the guest's name and look with `practiceContestant`'s race, class, level and gear.
- [ ] **Step 4: Browser test** in `smoke.spec.js`: open `?fixture=test-room&race=human&class=electrician&level=22`; `state().contestants[0]` has `cls` `electrician`, level 22, 154 Health; the bar shows the class's four; pressing `1` at the shock dummy takes Health off it. Open the same with the nonsense values above: the room opens with no console error.
- [ ] **Step 5: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 6: Commit**: `feat: the Electrician, and any race and level in the practice room`.

---

### Task 10: Marks, determinism and the documents

**Files:**
- Modify: `src/render/combatView.js`, `src/render/hud.js`, `tests/unit/determinism.test.mjs`, `tests/e2e/smoke.spec.js`, `README.md`, `docs/ARCHITECTURE.md`, `docs/superpowers/specs/2026-12-23-fine-print-live-design.md`, `docs/superpowers/specs/2026-12-23-accounts-and-contestants-design.md`

**Interfaces:**
- Consumes: `hastened`, `slowed`, `skillFailed`; `state()` from Task 8.
- Produces: nothing later stages must match by name.

- [ ] **Step 1: Write the failing tests.**
  - `combatLabels` gives a Slowed target a last line `SLOWED` in `#9fb4c8`, after its statuses.
  - HUD, through telemetry: `hud.skills[i].level` is the skill's level and `hud.skills[i].flash` is above 0 for 0.4 s after `hastened`. The name under the mouse reads `POINTY END · 2` from level 2 on, and only the name at level 1.
  - `determinism.test.mjs`: `LOADOUTS` covers every live skill. A new run: a human Electrician at 16 with `static_keychain` and `tide_staff`, in the practice room with 3 monsters, a recorded stream that casts, dodges, spends points and changes gear; twice from one seed gives the same hash at every second, and another race gives another hash.
  - A test that the live skill count in `docs/ARCHITECTURE.md` equals `Object.keys(SKILLS).length`, so the sentence cannot go stale.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the marks and the flash.
- [ ] **Step 4: Update the documents.**
  - `ARCHITECTURE.md`: a Content section (the three layers, how to run the copy, what makes a record live, how to add a skill, a perk kind); the Combat table (records, eleven statuses, eight combos, `power.js`, `pace.js`, new shapes with their line in the sight table); Stats and bars becomes the sheet, `derive` and `changeSheet`; the co-op table's rows that named fourteen skills; the damaging-zone caveat now points at Sudden Floor.
  - `README.md`: the practice room's address with `race`, `class`, `level`, `gear`, `monsters`, and new ids in the `loadout` example.
  - The Live design: under its status line, a note naming the sections the new design replaces, as that design lists them ("What this changes in other documents"). Its text is not rewritten.
  - The accounts design: its races table says they come from the content; its "not yet in effect" paragraph says which stage takes the line off each card and when the knack goes on.
- [ ] **Step 5: Run everything**: `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS. Note the size of `dist/fine-print-live.html` before and after in the commit message; the copied data is about 300 KB of text.
- [ ] **Step 6: Play it.** In the browser preview: each starter race at level 1, an Electrician at 1 and 22 with `monsters=3`, and a guest on a generated floor for two minutes. Look for a skill that cannot be read, a Slow that cannot be seen, and a fight that is much longer or shorter than before. Write down what the numbers feel like; do not tune beyond a plain mistake.
- [ ] **Step 7: Commit**: `docs: the content layers and the character sheet`.
