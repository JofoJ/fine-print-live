# Weapons and Fisticuffs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Contestants start with their fists, which level up with use, and can equip weapons of five kinds that change how the default attack hits, reaches and looks.

**Architecture:** Each weapon record names a kind, a stat and a power. `derive(sheet).attack` works out the one attack in hand, and the pure `swingsFor(attack)` turns it into three attack records. The body swings whatever records it holds; the bot, effects and sounds read them from the body. Nothing else knows about weapons.

**Tech Stack:** Plain JavaScript ES modules, Three.js, `node:test`, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-weapons-and-fisticuffs-design.md`. Also read `CLAUDE.md`, `docs/THEME.md` and the Combat section of `docs/ARCHITECTURE.md`.

## When each part is built

| Part | Tasks | Needs | Branch |
|---|---|---|---|
| A. Records and swings | 1–3 | nothing more than `contestants-and-content` at `9b9342e` | `weapons`, merged back into `contestants-and-content` before that branch starts its Task 4 |
| B. In the game | 4–7 | stage 1 (`contestants-and-content`) and the accounts work both on `floor-1` | `weapons`, brought up to `floor-1` |
| C. The shop | 8 | stage 2 (`rooms-and-prep`) on `floor-1` | the same |

"The content plan" is `2026-12-23-contestants-and-content.md`. Another session is building it. Part A edits two of its tasks before they start, and touches no file it is changing. If a part's need is not met, **stop and tell Jake**.

The crates (spec, "On Floor 1") have no task here: the plans for stages 3 and 4 own them and do not exist yet.

## Global Constraints

- `src/game` imports nothing from Three.js or the DOM. No `Math.random`, clock or frame time. Rule state is plain data and is hashed.
- `src/game/content/copied/` is never edited by hand.
- No rule reads gear except through `derive`.
- Nothing about a hit is random. Damage is rounded once, at the end.
- The attack keeps the id `attack`. Ids are never shown to a player.
- A name a player sees is 26 characters at most and follows `docs/THEME.md`. No office joke on a weapon.
- Numbers here are starting values: use them exactly, so the tests agree.
- Work in a git worktree. Commit with explicit paths, never `git add -A`, never stash or reset. Commit messages end with the session's `Co-Authored-By` line. Every task ends with `npm run test:unit` passing in full.

## Review Focus

1. **A third hit that kills the room's last monster** still counts towards Fisticuffs, though the room is cleared by it. Pinned in Task 4.
2. **Changing weapon in the middle of a swing or a combo.** The swing finishes as it began; the next one is the new weapon's. Pinned in Task 4.
3. **`attack` sent as a skill to slot**, from a command or the address. Refused, and nothing throws. Pinned in Task 2.
4. **`fisticuffs=abc`, `0`, `-3`, `99` or `4.5` in the address.** The practice room opens; the bad value is ignored. Pinned in Task 7.
5. **A ranged weapon fired while touching a monster, or with one against a wall.** It hits. Pinned in Task 3's amendment to the content plan and Task 5.

## File map

| File | Responsibility |
|---|---|
| `src/game/content/live/gear.js` (new) | Live's own two weapons, and the kind, stat and power of all fifteen |
| `src/game/content/index.js`, `live/text.js` | Join them; the name Fisticuffs |
| `src/game/derive.js`, `src/game/sheet.js` | The attack in hand, Fisticuffs' level and uses |
| `src/game/swings.js` (new) | The five kinds, and `swingsFor` |
| `src/game/contestantBody.js`, `contestants.js`, `ai.js` | Swinging what is in hand, counting uses, the bot |
| `src/render/weaponParts.js` (new) | Weapon models |
| `src/render/contestantRig.js`, `vfx.js`, `src/audio/audio.js` | Hands, punches, sweep, sounds |
| `src/shell/practiceContestant.js` | `fisticuffs` in the address |
| `src/game/shop.js`, `commands.js` and the panels | Buying a weapon, comparing two |

---

## Part A: records and swings

### Task 1: The weapon records

**Files:**
- Create: `src/game/content/live/gear.js`
- Modify: `src/game/content/index.js` (the `GEAR` table), `src/game/content/live/text.js`
- Test: `tests/unit/content.test.mjs`

**Interfaces:**
- Produces: `GEAR[id].attack = { kind, type, stat, power }` for all 15 weapons, `kind` one of `fists blade heavy spear ranged`. The copied `melee` is dropped: `kind === 'ranged'` says it. `GEAR[id].kind` stays the slot's kind, `'weapon'`. `SKILLS.attack.name === 'Fisticuffs'`.

- [ ] **Step 1: Write the failing tests** in `content.test.mjs`:

```js
const WEAPONS = {
  brass_knuckles: ['fists', 'blunt', 'brawn', 1.15], preheated_gauntlets: ['fists', 'fire', 'brawn', 1.25],
  dull_dagger: ['blade', 'sharp', 'brawn', 1.15], starter_club: ['heavy', 'blunt', 'brawn', 1.7],
  tide_staff: ['spear', 'blunt', 'brawn', 1.25], stun_baton: ['blade', 'shock', 'smarts', 1.25],
  ooze_sprayer: ['ranged', 'toxic', 'smarts', 1.1], warm_sword: ['blade', 'fire', 'brawn', 1.4],
  opinion_horn: ['ranged', 'emotional', 'charm', 1.1], warhammer_dented: ['heavy', 'blunt', 'brawn', 2],
  spear_shortened: ['spear', 'sharp', 'brawn', 1.35], arc_lance: ['spear', 'shock', 'smarts', 1.5],
  mostly_fire_wand: ['ranged', 'fire', 'smarts', 1.35], swung_shield: ['heavy', 'blunt', 'brawn', 2.1],
  sceptre_of_applause: ['ranged', 'emotional', 'charm', 1.6],
};
```

  - `every weapon has a kind, a stat and a power`: the ids of `GEAR` with `kind === 'weapon'` are exactly this table's keys, and each `attack` deep-equals its row.
  - `a weapon is ranged exactly when the main game's is`: for each weapon in `copied/gear.js`, `(kind === 'ranged') === !attack.melee`, and the type is the copied one.
  - `Live's own weapons`: `brass_knuckles` is `{ name: 'Knuckles, Mostly Brass', rarity: 'common', floor: 1, price: 30, stats: { grit: 1 }, live: true }` and `preheated_gauntlets` is `{ name: 'Gauntlets, Preheated', rarity: 'uncommon', floor: 1, price: 90, stats: { brawn: 1 }, live: true }`, with the spec's texts. Neither id is in `copied/gear.js`.
  - `SKILLS.attack.name` is `Fisticuffs`, and `SKILLS.attack.live` is false: it is no skill to slot.
- [ ] **Step 2: Run** `node --test tests/unit/content.test.mjs`. Expected: FAIL, `attack` has no `kind`.
- [ ] **Step 3: Implement.** `live/gear.js` exports `LIVE_GEAR` (two whole records, in the copied records' shape without `attack.melee`) and `WEAPON_ATTACKS` (id → `{ kind, stat, power }`). `table` is called with `{ ...copiedGear, ...LIVE_GEAR }`. A weapon with no entry in `WEAPON_ATTACKS` is not live. Any existing test that counts the joined table by the copied one goes to 62.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: only `derive.test.mjs`, `a worn weapon sets the attack…`, fails. Task 2 replaces it.
- [ ] **Step 5: Do not commit yet.** Tasks 1 and 2 are one commit, made in Task 2, so that no commit has a failing test.

### Task 2: The attack in hand, and Fisticuffs' level

**Files:**
- Modify: `src/game/derive.js`, `src/game/sheet.js`
- Test: `tests/unit/derive.test.mjs`, `tests/unit/sheet.test.mjs`

**Interfaces:**
- Produces:

```js
// derive.js
export const ATTACK_ID = 'attack';
derive(sheet).attack        // { weapon: gearId | null, kind, type, stat, power }
export function attackName(attack);   // 'Fisticuffs' for the fists kind, else the weapon's name
// sheet.js
export function usesForLevel(level);  // 4 × (level − 1)²
sheetAtLevel({ ..., fisticuffs = 1 }) // skills.attack = usesForLevel(fisticuffs), when above 1
addUse(sheet, 'attack')               // counts though the sheet has no such key yet
```

**Rules:**
- Bare hands: `{ weapon: null, kind: 'fists', type: 'blunt', stat: 'brawn', power: 1 }`.
- `attack.stat` is the better of Brawn and the weapon's own, by `derive`'s final stats. A tie is Brawn.
- `skillLevels.attack`: for fists `skillLevelOf(sheet.skills.attack ?? 0)`, for any other kind 1; then the gear's levels as now, 10 at most.
- `mods.potency.attack`: `(19 + level) / 20` for every kind, as for every other skill: 1 at level 1 and 1.45 at 10.
- `known` never holds `attack`. That is what makes `setLoadout` refuse it.
- A new sheet has no `attack` key, so it still matches the main game's.

- [ ] **Step 1: Write the failing tests.** `derive.test.mjs`:

| Sheet | `attack` | Level, potency |
|---|---|---|
| guest | bare hands | 1, 1 |
| guest, 36 uses | bare hands | 4, 1.15 |
| guest, 324 uses, `brass_knuckles` | `brass_knuckles`, fists, blunt, brawn, 1.15 | 10, 1.45 |
| guest, 324 uses, `dull_dagger` | `dull_dagger`, blade, sharp, brawn, 1.15 | 1, 1 |
| guest, `dull_dagger`, `whetstone_pendant` | the same | 2, 1.05 |
| guest, `preheated_gauntlets`, `ember_charm` | fists, fire, brawn, 1.25 | 2, 1.05 |
| guest, `stun_baton` | blade, shock, **smarts**, 1.25 | 1, 1 |
| guest with own Brawn 9, `stun_baton` | the same but **brawn** | 1, 1 |

  - `known` for a sheet with `skills.attack` 36 has no `attack`.
  - `attackName`: bare hands and knuckles `Fisticuffs`; dagger `Dagger, Pre-Dulled`.
  - `every weapon hits harder than untrained fists` (spec goal 3): for each of the five starters and a guest, with 0 or 12 points put in each one of the five stats, and each of the 15 weapons, `round(0.6 × (6 + 2 × stats[attack.stat] + level) × power)` is more than the same for bare hands at Fisticuffs 1.

  `sheet.test.mjs`:
  - `addUse(newSheet(), 'attack')` gives `skills.attack === 1`; four give level 2. `addUse` of an unknown skill still changes nothing.
  - `setLoadout(sheet, ['attack', null, null, null])` is null, before and after a use (Review Focus 3).
  - `sheetAtLevel({ fisticuffs: 10 })` has 324 uses, level 10, and no `attack` in its loadout. `sheetAtLevel({})` has no `attack` key.
  - Uses survive: 36 uses, equip the dagger, take it off, level 4 again.
- [ ] **Step 2: Run** both files. Expected: FAIL.
- [ ] **Step 3: Implement.** The old test `a worn weapon sets the attack, and type levels follow it` is replaced by the table.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit** Tasks 1 and 2: `feat: weapons have a kind, and Fisticuffs has levels`.

### Task 3: The five kinds of swing

**Files:**
- Create: `src/game/swings.js`, `tests/unit/swings.test.mjs`
- Modify: `docs/superpowers/plans/2026-12-23-contestants-and-content.md` (its Tasks 5 and 8)

**Interfaces:**
- Consumes: `derive(sheet).attack`.
- Produces:

```js
export const SWING_POWERS;            // [0.6, 0.6, 1.2]
export function swingsFor({ kind, type, stat, power });   // three frozen attack records
export const BARE_SWINGS;             // swingsFor of bare hands
// each: { id: 'attack', swing: kind, step, pays: null, cost: 0, cooldown: 0, windup, active, recovery,
//   rooted: true, shape, effects: [{ kind: 'damage', type, power, stat }, { kind: 'knockback', force }],
//   hits: 'foes', heavy, hitPause, shake, lunge }
```

**Numbers.** Blade is today's `BASIC_ATTACK` and `LUNGE`, value for value. The rest, by step:

| | Times | Range | `arcHalf` | Knockback | Lunge |
|---|---|---|---|---|---|
| fists | blade × 0.9 | 1.25, 1.25, 1.25 | blade's | blade × 0.7 | blade's |
| heavy | blade × 1.4 | 1.65, 1.65, 1.85 | blade × 1.25 | blade × 1.6 | blade's |
| spear | blade × 1.1 | 2.2, 2.2, 2.4 | blade × 0.45 | blade's | blade's |
| ranged | blade × 1.1 | `{ kind: 'projectile', range: 7, speed: 14, radius: 0.2, burst: 0 }` | | blade × 0.5 | 0 |

`heavy`, `hitPause` and `shake` are the blade's for every kind; the third step alone is `heavy: true`. Times are rounded to 4 places. A step's damage power is `SWING_POWERS[step] × power`, not rounded.

- [ ] **Step 1: Write the failing tests:**
  - `a blade is today's swing`: times, ranges, arcs, knockback, hit pause and shake equal `BASIC_ATTACK`'s, imported, step by step. (The import goes when `BASIC_ATTACK` does; the literal values take its place.)
  - The table above for the four other kinds, first and third steps.
  - `swingsFor(attack)` is frozen all the way down, survives `structuredClone`, and gives the same object for equal input. An unknown kind throws a `TypeError`.
  - `the numbers keep the spec's balance`: rate = `(6 + 2 × stat + level) × power × potency ÷ blended time`, where blended time is the kind's three steps' total ÷ the blade's. With `derive` of a guest at levels 1, 4, 7 and 10, with none, a third and all of the points earned put into the weapon's own stat: at Fisticuffs 1, knuckles are 0.95 to 1.1 times the dagger and gauntlets the same to the Stun Baton; bare hands at 10 are 0.8 to 1.1 times `warm_sword`; gauntlets at 10 are 1.1 to 1.34 times the best weapon that is not of the fists kind.
- [ ] **Step 2: Run** `node --test tests/unit/swings.test.mjs`. Expected: FAIL, no such module.
- [ ] **Step 3: Implement.** One table of kinds, applied to the blade's three steps.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Amend the content plan**, so that its builder never makes `flailFor`:
  - Task 5, Interfaces: `FLAIL_POWERS` and `flailFor` go. In their place: "Consumes `swingsFor` and `BARE_SWINGS` from `swings.js`. `BASIC_ATTACK` and `LUNGE` are deleted. The body holds `swings`, `BARE_SWINGS` until Task 8, and `body.attack.record` is the record being swung. Every reader of `BASIC_ATTACK` (`ai.js`, `vfx.js`, `main.js`) reads `body.swings`."
  - Task 5, Rules: the two Flail bullets become "The attack in hand is `swings.js`'s. A swing finishes with the record it began with. A combo keeps its step when `swings` changes."
  - Task 5, tests: 10, 10, 20 stays. The two `flailFor` tests become: with `body.swings = swingsFor({ kind: 'blade', type: 'sharp', stat: 'brawn', power: 1.15 })` and Brawn 6, a dummy takes 13, 13, 26 sharp; with a ranged fire one, a dummy 5 m off is hit for fire and the body has not moved; the same ranged swing hits a dummy that touches the body, and one with its back to a wall (Review Focus 5).
  - Task 8, Interfaces: `applyDerived` sets `swings = swingsFor(derived.attack)` where it said `flail`.
  - Every remaining `Flail` in that plan reads "the basic attack".
- [ ] **Step 6: Commit** `feat: five kinds of swing`, then the plan alone: `docs: the content plan uses the weapon kinds`. Merge `weapons` into `contestants-and-content` with a merge commit, run `npm run test:unit` there, and send the session building the content plan one message: what landed, and which of its tasks changed.

---

## Part B: in the game

**Before Task 4:** `floor-1` holds both the accounts work and the whole of stage 1. Merge it into `weapons`. Check these names against the code, and correct this file if one differs: `changeSheet`, `inLiveRoom`, `body.swings`, `body.attack.record`, `skillLevelUp`, `createSim({ contestant })`, `practiceContestant`, `ContestantRig`.

### Task 4: Using your fists makes them better

**Files:**
- Modify: `src/game/contestantBody.js`, `src/game/contestants.js` (beside the code that counts `effectsLanded`)
- Test: `tests/unit/fisticuffs.test.mjs` (new)

**Interfaces:**
- Produces: event `comboLanded { id, kind, live, hits }`, emitted by the body when a third hit lands on one foe or more. `live` is `inLiveRoom` as it was **before** the hit was resolved. `hits` leaves out blocked ones.

**Rules:** `kind === 'fists'`, `live` and `hits > 0` make one `addUse(sheet, 'attack')` through `changeSheet`. A new level emits the same `skillLevelUp { id, skillId: 'attack', level }` as any skill. This replaces the content plan's "`attack` counts nothing". `attack` is counted only from `comboLanded`, never from `effectsLanded`. A basic attack's projectile has no `castId` and never emits `effectsLanded`.

- [ ] **Step 1: Write the failing tests**, through real swings in a sim whose room counts as live:
  - A combo whose third hit lands is one use. On two dummies at once: one. The first and second hits: none. A third hit on air, or blocked by a skeleton's guard: none. With the dagger: none. A wand's third hit: none. Outside a live room: none.
  - Four landed combos: one `skillLevelUp` to 2, and the next first hit deals 11 where it dealt 10.
  - A third hit that kills the only monster of a room to clear counts, though the room is then cleared (Review Focus 1).
  - `equip` of the dagger during a second swing: that swing deals blunt damage with the fists' reach, the next is the dagger's third (Review Focus 2).
  - The spec's damage tables, dealt to a 0-Grit dummy: bare hands, knuckles and gauntlets at levels 1, 4, 5 and 10, and all 13 others.
  - Two contestants with different weapons in one sim each swing and level their own.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: fists get better with use`.

### Task 5: The bot fights with anything

**Files:**
- Modify: `src/game/ai.js`
- Test: `tests/unit/ai.test.mjs`, `tests/unit/determinism.test.mjs`

**Interfaces:**
- Consumes: `body.swings`.

**Rules:** the bot swings when the foe is within the next swing's `shape.range` and turned to within its `arcHalf`; for a projectile, within 0.12 radians. It keeps walking to its present melee distance with every kind, or 5 m with a ranged one and a clear line.

- [ ] **Step 1: Write the failing tests:** with a weapon of each of the five kinds, the bot kills a skeleton in the practice room within 40 s. With the wand it lands its first hit from more than 3 m away. With the wand and a skeleton against a wall, it still kills it (Review Focus 5). `determinism.test.mjs`: a run with a weapon of each kind, changing between two in a cleared room, hashes the same twice.
- [ ] **Step 2: Run.** Expected: FAIL for the ranged kind at least.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the bot uses the reach of what it holds`.

### Task 6: What is in the hand

**Files:**
- Create: `src/render/weaponParts.js`, `tests/unit/weaponParts.test.mjs`
- Modify: `src/render/contestantRig.js`, `src/render/vfx.js`, `src/audio/audio.js`, `src/main.js`, `src/game/attacks.js` (the swing events gain `swing` and `type`), `src/render/fieldView.js`
- Test: `tests/unit/contestantRig.test.mjs`, `tests/unit/fieldView.test.mjs` (new)

**Interfaces:**
- Produces:

```js
// weaponParts.js
export function buildWeapon({ weapon, kind }, materials);   // THREE.Group along +Y from the grip, or null for bare hands
// ContestantRig
rig.setWeapon({ weapon, kind });   // does nothing when neither has changed; disposes of the old model
```

**Rules:**
- Own models: `brass_knuckles`, `preheated_gauntlets`, `dull_dagger`, `starter_club`, `stun_baton`. The other ten share one plain model for their kind. Fist weapons go on both hands.
- With the fists kind, steps 0, 1 and 2 are a right straight, a left, and a two-handed overhead. The left moves the shoulder and body, and keeps the torch flame within 0.25 m of where it rests, so the light does not jump. Heavy swings are the present poses over the longer time. The spear thrusts. Ranged points and recoils.
- `main.js` passes the local body's attack to the rig each time the pose is drawn; the rig works out whether it has changed.
- The sweep on the floor is built from the swinging record's own `shape`, tinted by its damage type with the colors `combatView.js` uses for types. A ranged swing has none.
- A ranged shot is colored by its own damage type. `fieldView.js` finds a color through `skillById(skillId)`, which gives nothing for `attack`: read it from the projectile's own damage effect.
- Sounds: `fists` higher and shorter, `heavy` lower and longer than today's; the rest are today's.

- [ ] **Step 1: Write the failing tests:** each of the 15 weapons builds a group with at least one mesh, bare hands build null, and an unknown weapon of a known kind builds the kind's plain model. A new rig shows no sword. `setWeapon` twice with the same weapon keeps the same group; a change disposes of the old geometries. The torch stays within 0.25 m through a whole punch combo. In `fieldView.test.mjs`, a fire shot and a toxic one differ in color.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit && npm run build`. Expected: PASS.
- [ ] **Step 5: Look.** In the practice room, screenshot bare hands and each of the five Floor 1 weapons, at rest and mid-swing, from the game's camera. Each is told apart from the others at that distance. Fix what is not.
- [ ] **Step 6: Commit**: `feat: punches, and a model for what is held`.

### Task 7: The address, the notice and the docs

**Files:**
- Modify: `src/shell/practiceContestant.js`, `src/game/sim.js` (passes `fisticuffs` to `sheetAtLevel`), the shell's notices, `tests/e2e/smoke.spec.js`, `docs/ARCHITECTURE.md`, `docs/THEME.md`, `README.md`
- Test: `tests/unit/practiceContestant.test.mjs`

- [ ] **Step 1: Write the failing tests:**
  - `fisticuffs` of `7` is 7. `abc`, `0`, `-3`, `4.5` and nothing are 1; `99` is 10 (Review Focus 4). `gear=brass_knuckles` works like any gear.
  - Browser: the practice room with `gear=preheated_gauntlets&fisticuffs=5` reports `attack.kind` `fists` and level 5, and a landed first hit on a dummy is 17. With no gear it reports bare hands.
  - A `skillLevelUp` for `attack` shows `FISTICUFFS` and the level, by the same notice every skill uses. If stage 1 built none, add one for every skill.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, and write the docs:
  - `ARCHITECTURE.md`, Combat: weapons, kinds, `swings.js`, and that `body.swings` is the only thing that says what the attack is. Its tests, with what they do not guard.
  - `THEME.md`: the Flail line under "Names that predate the rule" goes, and the decision log gains Jake's rulings of 2026-12-23: weapons on Floor 1, kinds, Fisticuffs.
  - `README.md`: `fisticuffs` and a weapon in the practice room's address.
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: try any weapon in the practice room`.

---

## Part C: the shop

### Task 8: Buying a weapon, and comparing two

**Before it:** `rooms-and-prep` is on `floor-1`. Merge `floor-1` in.

**Files:**
- Modify: `src/game/shop.js`, `src/game/commands.js`, the shop, prep and cot panels in `src/shell/`, `docs/superpowers/specs/2026-12-23-systems-and-floor-1-design.md` (its Gear and shop paragraphs point to the weapons design)
- Test: `tests/unit/shop.test.mjs`, the panels' tests

**Interfaces:**
- Produces: `shopGear()` → `['brass_knuckles', 'dull_dagger', 'starter_club']`, kept in `live/gear.js`; command `buy { gearId }` beside `buy { itemId }`, refused with `'away'`, `'not_sold'` or `'gold'`; `attackLine(sheet, gearId)` in `derive.js` → `{ kind, type, stat, hits: [n, n, n] }`, the hits worked out by `power.js` on a target with no Grit, as if that weapon were worn.

- [ ] **Step 1: Write the failing tests:** a guest with 30 gold (Charm 5) buys knuckles, owns one, wears none and has 0 gold. A second is `'gold'`. `buy { gearId: 'warm_sword' }`, `'constructor'` and a command with both ids are `'not_sold'`. `attackLine` for a guest: bare hands 10, 10, 20; dagger 13, 13, 26; club 17, 17, 35. The gear panel shows kind, type, stat and three hits for what is worn and what is chosen; the skill list opens with Fisticuffs and its level, marked as the attack and not a slot button.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the shop sells knuckles, a dagger and a club`.
