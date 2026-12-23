# Accounts and Contestants Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A player signs in to an account on Live's own server, makes a contestant with a race and a look, and that contestant is the one on the floor.

**Architecture:** Race and look data and their checks are pure rules under `src/game`, imported by both the page and a new Node server in `server/` (only `node:http`, `node:sqlite`, `node:crypto`). The page gets a new entry, `src/boot.js`, which runs three HTML screens and then loads `src/main.js` with the picked seed and contestant; `createSim` takes the contestant. The hooded model is replaced by one built from a look and a race.

**Tech Stack:** Plain JavaScript ES modules, Node 22.13+, Three.js, esbuild, `node:test`, Playwright. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-23-accounts-and-contestants-design.md`. Read it and `CLAUDE.md` before any task.

## Global Constraints

- No new runtime dependency. The server uses only `node:http`, `node:sqlite`, `node:crypto`, `node:fs`, `node:path`.
- `npm run build` still writes the one file `dist/fine-print-live.html`. The page finds the server at `/api` on its own origin.
- Everything under `src/core`, `src/game`, `src/world` passes `tests/unit/purity.test.mjs`: no Three.js, DOM, clock, `Math.random`, `crypto`, and imports only other rule files.
- With no `contestant` given, `createSim` behaves as today: stats of 5, the two starting skills, empty `weak`, `resist`, `immune`.
- The renderer, HUD and screens never change rule state. No rule reads the network, browser storage or the clock.
- A password, or anything that can be turned back into one, is never stored or logged. Request bodies and `Authorization` headers are never logged.
- A name a player sees is 26 characters at most and follows `docs/THEME.md`. No Torchlight Depths name and no office-supply name on any new screen.
- The main Fine Print repo (`DCC_RPG`) is read-only reference. Nothing there is changed.
- Several sessions share the main checkout. Work in a git worktree. Commit with explicit paths (`git add <paths>`), never `git add -A`, never stash or reset.
- Nothing is deployed. No Render service or Vercel project is created.

## Review Focus

1. **The server cannot be reached** when the page opens or a form is sent (fetch rejects, or the answer is not JSON). The screen stays up, shows "The server cannot be reached." and can be retried. Pinned in Task 6 (client) and Task 7 (browser).
2. **A saved sign-in that is no longer good** (expired, ended elsewhere, or garbage in local storage). The page forgets it and shows Sign in with no error. Pinned in Task 5 (401), Task 6 (token cleared) and Task 7 (browser).
3. **Bodies the server did not expect**: not JSON, a JSON array, over 10 KB, a race named `__proto__` or `constructor`, a look with an unknown key or a number out of range. Each is refused with `{error, message}`; the process keeps running. Pinned in Task 1 and Task 5.
4. **A button pressed twice** while its request is in flight (Create account, Create contestant, Sign here). One account, one contestant, one sim. Pinned in Task 7.
5. **A stored look with parts missing** (a row written by an older version, or by hand). Missing parts read as choice 0; nothing throws. Pinned in Task 1, Task 3 and Task 4.

## File map

| File | Responsibility |
|---|---|
| `src/game/races.js` (new) | The five races, their perks and tones; `startingStats` |
| `src/game/looks.js` (new) | The ten look parts, their limits and colors; `isLook`, `fullLook`, `randomLook` |
| `src/game/validation.js` (new) | Checks on a username, password, contestant name, race and look |
| `src/game/statuses.js`, `stats.js`, `contestantBody.js`, `enemies.js`, `combat.js` | Immunity; the dodge discount |
| `src/game/contestants.js`, `sim.js`, `game.js` | Starting skills; `createSim` takes a contestant; name, race and look in `state()` |
| `server/db.js`, `passwords.js`, `accounts.js`, `roster.js` (new) | The database, password hashing, accounts and sign-ins, contestants |
| `server/throttle.js`, `app.js`, `index.js`, `reset-password.js` (new) | Failed sign-in limit, the routes, the program, the reset script |
| `src/shell/api.js`, `raceCard.js` (new) | The page's client for `/api`; what a race card says |
| `src/boot.js`, `src/shell/bootOptions.js`, `screens.js`, `signInScreen.js`, `rosterScreen.js`, `newContestantScreen.js` (new) | The new entry, and the three screens |
| `src/render/contestantRig.js` (renamed from `heroRig.js`) | The model built from a look and a race |
| `src/shell/modelPreview.js` (new) | The turning model and the roster portraits |
| `render.yaml`, `vercel.json` (new) | Hosting |

---

### Task 0: Workspace

**Files:** none changed.

- [ ] **Step 1: Check the base.** In `/Users/jakeoshea/Developer/FinePrintLive` run `git status --short`. No tracked file may be modified. If one is (another session's work in progress), **stop and tell Jake**: the spec says this work starts after that is committed. Untracked files that belong to another session are left alone.
- [ ] **Step 2: Commit the spec and this plan** on `floor-1`, those two paths only:

```bash
git add docs/superpowers/specs/2026-12-23-accounts-and-contestants-design.md docs/superpowers/plans/2026-12-23-accounts-and-contestants.md
git commit -m "docs: accounts and contestants design and plan"
```

- [ ] **Step 3: Make the worktree** with superpowers:using-git-worktrees: branch `accounts-and-contestants` from `floor-1`. Run `npm ci`, `npm run test:unit`, `npm run build`, `npm run test:e2e` there and record that all pass before any change.

---

### Task 1: Races, looks and checks

**Files:**
- Create: `src/game/races.js`, `src/game/looks.js`, `src/game/validation.js`
- Test: `tests/unit/races.test.mjs`, `tests/unit/looks.test.mjs`, `tests/unit/validation.test.mjs`

**Interfaces — Produces:**

```js
// src/game/races.js  (frozen with deepFreeze from ../core/freeze.js)
export const RACE_IDS;            // ['human','mallrat','gargoyle','mothfolk','bog_goblin']
export const RACES;               // id → { id, name, text, stats, perk, tones }
                                  //   stats: only the stats that change, e.g. { reflex: 3, charm: 2, grit: -1 }
                                  //   perk: { id, name, text, resist, weak, immune, dodgeDiscount, xpMult, priceMult, pending }
                                  //   tones: { main, shade } hex strings, or null for human
export function raceById(id);     // the record, or null. Uses Object.hasOwn.
export function startingStats(raceId); // createStats() plus the race's changes; null → all 5

// src/game/looks.js
export const LOOK_PARTS;          // [{ key, label, kind: 'style'|'color', names, colors? }] in screen order
export const LOOK_KEYS;           // ['body','skin','hair','hairColor','hat','top','color','legs','extra','accent']
export const LOOK_LIMITS;         // { body:4, skin:6, hair:6, hairColor:8, hat:8, top:6, color:8, legs:8, extra:6, accent:8 }
export function isLook(value);    // a plain object; `body` and `color` present; no unknown key;
                                  // every present value a whole number with 0 <= n < its limit
export function fullLook(look);   // a new object with all ten keys, a missing one as 0
export function randomLook(next); // next() returns [0,1); a full look

// src/game/validation.js
export const MAX_CONTESTANTS = 8;
export function checkUsername(value);       // null, or the message
export function checkPassword(value);
export function checkContestantName(value); // checks the trimmed text
export function checkRace(value);
export function checkLook(value);
```

Exact values, all from the spec's Races and Look tables:

- Race texts: Human "Standard issue. Reads slightly more of the terms than average, which is to say, some." · Ratfolk "Raised in the walls of a market that sells everything. Knows the price of all of it and pays less." · Gargoyle "Decorative stonework that got tired of being looked at. Slow, heavy and difficult to argue with." · Mothfolk "Soft, quick and unable to ignore a lamp. Hard to hit; easy to distract." · Bog Goblin "Will eat it. Has eaten worse. Is fine."
- Perks:

| id | name | text | fields that are not the default |
|---|---|---|---|
| `read_the_terms` | Read the Terms | You earn 10% more XP. | `xpMult: 1.1`, `pending: true` |
| `five_finger` | Five-Finger Discount | Shop prices are 15% lower. | `priceMult: 0.85`, `pending: true` |
| `load_bearing` | Load-Bearing | Blunt damage is resisted. You cannot bleed. | `resist: ['blunt']`, `immune: ['bleeding']` |
| `drawn_to_light` | Drawn to the Light | Dodging costs 2 less Stamina. Fire hurts more. | `dodgeDiscount: 2`, `weak: ['fire']` |
| `swamp_gut` | Swamp Gut | Toxic damage is resisted. You cannot be poisoned. | `resist: ['toxic']`, `immune: ['poisoned']`, `pending: true` |

  Defaults: `resist: []`, `weak: []`, `immune: []`, `dodgeDiscount: 0`, `xpMult: 1`, `priceMult: 1`, `pending: false`.
- Tones: the spec's "What a race adds" table.
- Look colors, on the color parts as `colors`: `skin` `#f0c8a0 #fbe3cf #d9a066 #a8703f #6b4226 #8fd17a`; `hairColor` `#3b3547 #6b4423 #a8432a #e8c95a #b9b5c4 #e86aa6 #4a7ae8 #4fae5b`; `color` and `accent` `#e05a5a #e0a03c #d8d84a #5ac86e #4ab8c8 #5a7ae0 #a45ae0 #e0e0e0`; `legs` `#4a4658 #2f3f7a #5b7fb5 #b8a36a #6f7a3a #7a2f3a #6a3f7a #e6dcc0`.
- Messages: `Username must be 3–20 letters, digits or underscores.` (`/^[A-Za-z0-9_]{3,20}$/`) · `Password must be 8–72 characters.` · `Contestant name must be 1–16 letters, digits or spaces.` (`/^[A-Za-z0-9 ]{1,16}$/` on the trimmed text) · `Pick a race.` · `Pick a valid look.` A value that is not a string fails its check with the same message.

- [ ] **Step 1: Write the failing tests.**

```js
// races.test.mjs
test('the five races have the main game\'s stat changes', () => {
  assert.deepEqual(RACE_IDS, ['human', 'mallrat', 'gargoyle', 'mothfolk', 'bog_goblin']);
  assert.deepEqual(startingStats('human'), { brawn: 6, reflex: 6, grit: 6, smarts: 6, charm: 6 });
  assert.deepEqual(startingStats('mallrat'), { brawn: 5, reflex: 8, grit: 4, smarts: 5, charm: 7 });
  assert.deepEqual(startingStats('gargoyle'), { brawn: 7, reflex: 3, grit: 9, smarts: 5, charm: 5 });
  assert.deepEqual(startingStats('mothfolk'), { brawn: 5, reflex: 7, grit: 4, smarts: 8, charm: 5 });
  assert.deepEqual(startingStats('bog_goblin'), { brawn: 6, reflex: 5, grit: 7, smarts: 7, charm: 4 });
  assert.deepEqual(startingStats(null), createStats());
});
test('each perk carries its numbers', () => {
  assert.equal(RACES.human.perk.xpMult, 1.1);
  assert.equal(RACES.mallrat.perk.priceMult, 0.85);
  assert.deepEqual([RACES.gargoyle.perk.resist, RACES.gargoyle.perk.immune], [['blunt'], ['bleeding']]);
  assert.deepEqual([RACES.mothfolk.perk.weak, RACES.mothfolk.perk.dodgeDiscount], [['fire'], 2]);
  assert.deepEqual([RACES.bog_goblin.perk.resist, RACES.bog_goblin.perk.immune], [['toxic'], ['poisoned']]);
  assert.deepEqual(RACE_IDS.filter((id) => RACES[id].perk.pending), ['human', 'mallrat', 'bog_goblin']);
});
test('a race that is not one of the five is no race', () => {
  for (const id of ['elf', '__proto__', 'constructor', 'toString', '', null, 3]) assert.equal(raceById(id), null);
});
test('every name a player sees fits in 26 characters', () => {
  for (const { name, perk } of Object.values(RACES)) assert.ok(name.length <= 26 && perk.name.length <= 26);
});

// looks.test.mjs
test('the ten parts are the main game\'s, in its order', () => {
  assert.deepEqual(LOOK_KEYS, ['body', 'skin', 'hair', 'hairColor', 'hat', 'top', 'color', 'legs', 'extra', 'accent']);
  for (const part of LOOK_PARTS) {
    assert.equal(part.names.length, LOOK_LIMITS[part.key]);
    if (part.kind === 'color') assert.equal(part.colors.length, part.names.length);
  }
  assert.deepEqual(LOOK_PARTS.find(({ key }) => key === 'hat').names,
    ['no hat', 'cap', 'beanie', 'top hat', 'hard hat', 'headband', 'crown', 'party hat']);
});
test('a look needs a build and a top color, and nothing it has may be out of range', () => {
  assert.equal(isLook({ body: 0, color: 0 }), true);
  assert.equal(isLook({ body: 3, color: 7, hat: 7 }), true);
  for (const bad of [null, [], 'x', {}, { body: 0 }, { body: 4, color: 0 }, { body: 0, color: 0, hat: 8 },
    { body: 0, color: 0, wings: 1 }, { body: 1.5, color: 0 }, { body: '1', color: 0 }, { body: -1, color: 0 }]) {
    assert.equal(isLook(bad), false, JSON.stringify(bad));
  }
});
test('a look with parts missing reads them as the first choice', () => {
  assert.deepEqual(fullLook({ body: 2, color: 5 }),
    { body: 2, skin: 0, hair: 0, hairColor: 0, hat: 0, top: 0, color: 5, legs: 0, extra: 0, accent: 0 });
});
test('a random look is a look, at both ends of the generator', () => {
  assert.equal(isLook(randomLook(() => 0)), true);
  assert.deepEqual(randomLook(() => 0.999999), Object.fromEntries(LOOK_KEYS.map((key) => [key, LOOK_LIMITS[key] - 1])));
});

// validation.test.mjs
test('the checks give the main game\'s messages', () => {
  assert.equal(checkUsername('jake_1'), null);
  for (const bad of ['ab', 'a'.repeat(21), 'has space', 'é', 5, undefined]) {
    assert.equal(checkUsername(bad), 'Username must be 3–20 letters, digits or underscores.');
  }
  assert.equal(checkPassword('12345678'), null);
  for (const bad of ['1234567', 'x'.repeat(73), null]) assert.equal(checkPassword(bad), 'Password must be 8–72 characters.');
  assert.equal(checkContestantName('  Marlow 2  '), null);
  for (const bad of ['', '   ', 'x'.repeat(17), 'Mar-low', 7]) {
    assert.equal(checkContestantName(bad), 'Contestant name must be 1–16 letters, digits or spaces.');
  }
  assert.equal(checkRace('mothfolk'), null);
  assert.equal(checkRace('__proto__'), 'Pick a race.');
  assert.equal(checkLook({ body: 0, color: 0 }), null);
  assert.equal(checkLook({ body: 9, color: 0 }), 'Pick a valid look.');
});
```

- [ ] **Step 2: Run** `node --test tests/unit/races.test.mjs tests/unit/looks.test.mjs tests/unit/validation.test.mjs`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement the three files** to the Interfaces block and the values above.
- [ ] **Step 4: Run** the three tests and `node --test tests/unit/purity.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** the six files: `feat: races, looks and their checks`.

---

### Task 2: Immunity and the dodge discount

Read the Combat section of `docs/ARCHITECTURE.md` first.

**Files:**
- Modify: `src/game/statuses.js` (`applyStatus`), `src/game/stats.js` (`dodgeCost`), `src/game/contestantBody.js` (constructor, `#payForDodge`), `src/game/enemies.js` (the combatant made near `weak: [], resist: []`), `src/game/combat.js` (`spawnDummy`)
- Test: `tests/unit/statuses.test.mjs`, `tests/unit/stats.test.mjs`, `tests/unit/combat.test.mjs`

**Interfaces — Produces:**
- Every combatant (contestant body, monster, dummy) has `immune: string[]` beside `weak` and `resist`.
- `applyStatus(target, id, seconds, options)` returns `false` and changes nothing when `target.immune.includes(id)`.
- `dodgeCost({ reflex }, discount = 0)` is today's price, floor of 4 included, minus `discount`.
- `new ContestantBody({ ..., weak = [], resist = [], immune = [], dodgeDiscount = 0 })` copies the three lists and keeps `this.dodgeDiscount`; a dodge is priced with it.
- `combat.spawnDummy({ ..., immune = [] })`.

- [ ] **Step 1: Write the failing tests.** In `statuses.test.mjs`, give every bare target the file builds an `immune: []`, then add:

```js
test('a status a combatant is immune to is never applied', () => {
  const target = { alive: true, statuses: {}, weak: [], resist: [], immune: ['bleeding'] };
  assert.equal(applyStatus(target, 'bleeding', 5), false);
  assert.equal(hasStatus(target, 'bleeding'), false);
  assert.equal(applyStatus(target, 'poisoned', 5), true);
});
```

In `stats.test.mjs`:

```js
test('a discount comes off the price of a dodge, below the floor too', () => {
  assert.equal(dodgeCost({ reflex: 5 }), 10);
  assert.equal(dodgeCost({ reflex: 7 }, 2), 7);
  assert.equal(dodgeCost({ reflex: 30 }), 4);
  assert.equal(dodgeCost({ reflex: 30 }, 2), 2);
});
```

In `combat.test.mjs`, in that file's own setup style: a dummy spawned with `immune: ['poisoned']` — `combat.applyStatus(dummy, 'poisoned', 5)` is `false`, and the Infected combo (a toxic hit on a bleeding target, which `combat.js` follows with `poisoned`) leaves it bleeding and without `poisoned`.

- [ ] **Step 2: Run** the three files. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Then `grep -rn "dodgeCost(" src` and make every caller that prices a contestant's dodge pass that body's `dodgeDiscount`.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS, all files.
- [ ] **Step 5: Commit** the changed files: `feat: immunity to a status, and a discount on the dodge`.

---

### Task 3: `createSim` takes a contestant

**Files:**
- Modify: `src/game/contestants.js`, `src/game/sim.js` (`createSim`), `src/game/game.js` (`state()`)
- Test: `tests/unit/raceSim.test.mjs` (new), `tests/unit/contestants.test.mjs`, `tests/unit/determinism.test.mjs`

**Interfaces:**
- Consumes: Task 1's `RACES`, `startingStats`, `fullLook`, `checkContestantName`, `checkRace`, `checkLook`; Task 2's body options.
- Produces:

```js
// src/game/contestants.js
export function startingSkills(stats);   // { known: string[], loadout: [a, b, c, d] }
export function createContestant({ id, body, name = null, race = null, look = null });
//   the entry gains name, race, look; known and loadout come from startingSkills(body.stats)

// src/game/sim.js
createSim({ seed, fixture, ai, sandbox, contestant = null });
//   contestant: { name, race, look }. race may be null (a guest). Throws TypeError with the
//   check's message when the name or look is bad, or the race is neither null nor one of the five.
```

`startingSkills`: start from `['pointy-end', 'walk-it-off']` in slots 0 and 1. Then, in the order `LEARNED` lists them, each skill with a `stat` whose value is at least its `at` is known and takes the next empty slot; with no slot left it is only known. A sandbox still replaces both lists afterwards, as today.

With a contestant, the body is made with `stats: startingStats(race)` and the perk's `weak`, `resist`, `immune`, `dodgeDiscount`; the entry gets the trimmed `name`, the `race` and `fullLook(look)`. `game.state()` adds `name`, `race` and a copy of `look` to each contestant. `game.snapshot()` already spreads the entry, so all three are in the state hash: that settles the spec's open question.

- [ ] **Step 1: Write the failing tests** in `raceSim.test.mjs`, using `practiceSim`, `local`, `press`, `stepFor` from `tests/unit/helpers.mjs`:

```js
const LOOK = { body: 1, color: 2 };
const sim = (race, extra = {}) => practiceSim({ contestant: { name: 'Marlow', race, look: LOOK }, ...extra });

test('a race sets the stats and the bars that follow from them', () => {
  const { body } = local(sim('gargoyle'));
  assert.deepEqual(body.stats, { brawn: 7, reflex: 3, grit: 9, smarts: 5, charm: 5 });
  assert.equal(body.maxHp, 30 + 6 * 9 + 4);
  assert.equal(body.hp, body.maxHp);
});
test('Load-Bearing resists blunt and cannot bleed', () => {
  const s = sim('gargoyle');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['blunt'], ['bleeding']]);
  assert.equal(s.combat.applyStatus(body, 'bleeding', 5), false);
});
test('Swamp Gut resists toxic and cannot be poisoned', () => {
  const s = sim('bog_goblin');
  const { body } = local(s);
  assert.deepEqual([body.resist, body.immune], [['toxic'], ['poisoned']]);
  assert.equal(s.combat.applyStatus(body, 'poisoned', 5), false);
});
test('Drawn to the Light is weak to fire and dodges for 2 less', () => {
  const s = sim('mothfolk');
  const { body } = local(s);
  assert.deepEqual(body.weak, ['fire']);
  const before = body.stamina;
  press(s, 'dodgePressed');
  stepFor(s, 1 / 60);
  assert.equal(before - body.stamina, 7); // reflex 7: 9, less 2
});
test('a race\'s stats teach its skill at creation', () => {
  const loadout = (race) => local(sim(race)).loadout;
  assert.deepEqual(loadout('mothfolk'), ['pointy-end', 'walk-it-off', 'budget-fireball', null]);
  assert.deepEqual(loadout('mallrat'), ['pointy-end', 'walk-it-off', 'cheap-shot', null]);
  assert.deepEqual(loadout('gargoyle'), ['pointy-end', 'walk-it-off', 'shield-bash-no-shield', null]);
  assert.deepEqual(loadout('human'), ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual(loadout('bog_goblin'), ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual(local(sim('mothfolk')).known, ['pointy-end', 'walk-it-off', 'budget-fireball']);
});
test('the name, race and full look are on the entry and in the state', () => {
  const s = practiceSim({ contestant: { name: '  Marlow  ', race: 'mothfolk', look: LOOK } });
  const full = { body: 1, skin: 0, hair: 0, hairColor: 0, hat: 0, top: 0, color: 2, legs: 0, extra: 0, accent: 0 };
  assert.deepEqual([local(s).name, local(s).race, local(s).look], ['Marlow', 'mothfolk', full]);
  const [shown] = s.game.state().contestants;
  assert.deepEqual([shown.name, shown.race, shown.look], ['Marlow', 'mothfolk', full]);
});
test('a guest has a name and a look and no race', () => {
  const me = local(practiceSim({ contestant: { name: 'Contestant', race: null, look: LOOK } }));
  assert.deepEqual([me.race, me.body.stats, me.body.immune], [null, createStats(), []]);
});
test('with no contestant nothing changes', () => {
  const me = local(practiceSim());
  assert.deepEqual([me.name, me.race, me.look], [null, null, null]);
  assert.deepEqual(me.body.stats, createStats());
  assert.deepEqual(me.loadout, ['pointy-end', 'walk-it-off', null, null]);
  assert.deepEqual([me.body.weak, me.body.resist, me.body.immune, me.body.dodgeDiscount], [[], [], [], 0]);
});
test('a contestant that fails a check is refused', () => {
  const make = (contestant) => () => practiceSim({ contestant });
  assert.throws(make({ name: '', race: 'human', look: LOOK }), /Contestant name/);
  assert.throws(make({ name: 'Ok', race: 'elf', look: LOOK }), /Pick a race/);
  assert.throws(make({ name: 'Ok', race: 'human', look: { body: 9, color: 0 } }), /valid look/);
});
```

In `contestants.test.mjs`: `startingSkills` with a stat of 12 knows both of that stat's skills, and with three stats at 8 fills slots 2 and 3 and only knows the third. In `determinism.test.mjs`, beside the existing `run`: a run of 3600 ticks with `contestant: { name: 'Marlow', race: 'mothfolk', look: { body: 1, color: 2 } }` gives the same hashes twice, and not the hashes of the same seed with no contestant.

- [ ] **Step 2: Run** the three files. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: a sim takes a contestant with a race and a look`.

---

### Task 4: Accounts, sign-ins and contestants in a database

**Files:**
- Create: `server/db.js`, `server/passwords.js`, `server/accounts.js`, `server/roster.js`
- Test: `tests/unit/serverAccounts.test.mjs`, `tests/unit/serverRoster.test.mjs`

**Interfaces — Produces:** every fallible function returns `{ ok: true, value }` or `{ ok: false, error, message }`. `now` is milliseconds and is always passed in; these files never read the clock.

```js
// server/db.js
export function openDb(path = ':memory:');   // a node:sqlite DatabaseSync, migrated; foreign keys on; WAL for a file

// server/passwords.js
export function hashPassword(password);            // Promise<'scrypt$<saltHex>$<hashHex>'>, 16-byte salt, 32-byte key
export function verifyPassword(password, stored);  // Promise<boolean>, timingSafeEqual
export const DUMMY_HASH;                           // verified against when the username is unknown

// server/accounts.js
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export function register(db, { username, password }, now);  // Promise<Result<{ token, username }>>  invalid | username_taken
export function login(db, { username, password }, now);     // Promise<Result<{ token, username }>>  bad_credentials
export function logout(db, token);                          // ends that sign-in; unknown tokens are ignored
export function accountForToken(db, token, now);            // { id, username } | null; an expired row is deleted
export function setPassword(db, username, password);        // Promise<boolean>; also ends every sign-in of the account

// server/roster.js
export function listContestants(db, accountId);   // [{ id, name, race, look, createdAt }], oldest first, look as fullLook
export function addContestant(db, accountId, { name, race, look }, now);  // Result<contestant>  invalid | contestant_limit
```

Schema, as migration 1 (migrations are an ordered list applied past `PRAGMA user_version`):

```sql
CREATE TABLE accounts (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE contestants (id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL, race TEXT NOT NULL, look TEXT NOT NULL, created_at INTEGER NOT NULL,
  data TEXT NOT NULL DEFAULT '{}');
CREATE INDEX contestants_by_account ON contestants(account_id);
```

A token is 32 random bytes as hex; only its SHA-256 hex is stored. Messages: `That username is already taken.` · `Wrong username or password.` (the same for an unknown username and a wrong password; an unknown username still runs one `verifyPassword` against `DUMMY_HASH`) · `That account already has 8 contestants.` · validation failures use Task 1's messages with `error: 'invalid'`. The stored name is trimmed and the stored look is `fullLook(look)`.

- [ ] **Step 1: Write the failing tests**, each on its own `openDb()`:

`serverAccounts.test.mjs`:
- `register` returns a 64-hex token and the username as typed; `accountForToken` with it returns that account.
- The database holds neither the password nor the token: `JSON.stringify` of every row of `accounts` and `sessions` contains neither string; `password_hash` matches `/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/`.
- `register` of `JAKE` after `jake` → `username_taken`. `register` with `ab` / `short` → `invalid` with Task 1's messages.
- `login` with `JAKE` and the right password succeeds; a wrong password and an unknown username both → `bad_credentials`, same message.
- A token is good at `now + SESSION_TTL_MS - 1` and `null` at `now + SESSION_TTL_MS`, after which its row is gone.
- `logout` ends one sign-in and leaves a second sign-in of the same account good. `accountForToken` of `''`, `'nope'`, `undefined` → `null`.
- `setPassword` makes the old password fail, the new one work, and ends earlier sign-ins; it returns `false` for an unknown username.

`serverRoster.test.mjs`:
- `addContestant` returns `{ id, name: 'Marlow', race: 'mothfolk', look: <all ten keys>, createdAt: now }` for name `'  Marlow  '` and look `{ body: 1, color: 2 }`; the row's `data` is `'{}'`.
- Refused as `invalid`: name `''`, race `'elf'`, race `'__proto__'`, look `{ body: 9, color: 0 }`, look `{ body: 0, color: 0, wings: 1 }`.
- Eight succeed; the ninth → `contestant_limit`; `listContestants` has eight, oldest first.
- One account never lists another's.
- A row whose `look` was stored as `{"body":2,"color":5}` lists with all ten keys.

- [ ] **Step 2: Run** `node --test tests/unit/serverAccounts.test.mjs tests/unit/serverRoster.test.mjs`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement the four files.** `scrypt` is the async `node:crypto` call, promisified.
- [ ] **Step 4: Run** both files. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: accounts, sign-ins and contestants in SQLite`.

---

### Task 5: The server

**Files:**
- Create: `server/throttle.js`, `server/app.js`, `server/index.js`, `server/reset-password.js`
- Modify: `package.json` (scripts `"server": "node server/index.js"`, `"start": "npm run build && npm run server"`; `"engines": { "node": ">=22.13" }`; the description loses "offline"), `.gitignore` (add `data/`), `.claude/launch.json` (the `live` entry runs `node server/index.js` on port 8787)
- Test: `tests/unit/serverRoutes.test.mjs`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```js
// server/throttle.js
export function createThrottle({ limit = 5, windowMs = 60_000 } = {});
//   → { blocked(key, now): boolean, fail(key, now): void, clear(key): void }
//   blocked once `limit` failures lie inside the window; old failures are dropped as they age out

// server/app.js
export function createApp({ db, pagePath = null, now = Date.now, throttle = createThrottle() });
//   → async (req, res) => void, for http.createServer
```

Routes and answers:

| Request | Success | Failures |
|---|---|---|
| `GET /api/health` | 200 `{ ok: true }` | |
| `POST /api/register` `{username, password}` | 201 `{ token, username }` | 400 `invalid`, 409 `username_taken` |
| `POST /api/login` `{username, password}` | 200 `{ token, username }` | 400 `invalid`, 401 `bad_credentials`, 429 `rate_limited` |
| `POST /api/logout` | 200 `{ ok: true }`, with or without a good token | |
| `GET /api/contestants` | 200 `{ username, contestants }` | 401 `bad_token` |
| `POST /api/contestants` `{name, race, look}` | 201 `{ contestant }` | 401 `bad_token`, 400 `invalid`, 409 `contestant_limit` |
| `GET /` or `/fine-print-live.html` | 200 the file at `pagePath`, `text/html; charset=utf-8`, `cache-control: no-store`, read on each request | 404 when `pagePath` is null or missing |
| anything else | | 404 `not_found` "No such route." |

Failures are `{ error, message }`. Other messages: `Username and password are required.` (either is not a string) · `Request body must be valid JSON.` · `Request body must be a JSON object.` · `Request body is too large.` (413 `too_large`, over 10 240 bytes) · `Sign in again.` · `Too many attempts. Try again in a minute.` · `Something went wrong.` (500 `server_error`; the thrown error goes to `console.error`, never to the client). The token is read from `Authorization: Bearer <token>`.

The throttle key is the first entry of `x-forwarded-for` when that header is present (Render and Vercel set it), otherwise the socket's address. A blocked address gets 429 before the password is looked at; a failed login counts; a successful one clears.

`server/index.js`: `PORT` (default 8787), `DB_PATH` (default `data/fine-print-live.db`, parent folder created), page at `dist/fine-print-live.html`; deletes expired sessions once at start; logs one line per request with method, path and status only. `server/reset-password.js <username>`: reads the new password from stdin, not from the arguments; checks it with `checkPassword`; calls `setPassword`; prints whether the account was found.

- [ ] **Step 1: Write the failing tests.** One helper starts `http.createServer(createApp({ db: openDb(), now: () => clock.now, pagePath }))` on port 0 and returns `{ call(method, path, { body, token, headers }), clock, close }` using the global `fetch`. Tests:
  - Health is 200 `{ ok: true }`.
  - Register → 201; the token lists contestants as `{ username, contestants: [] }`.
  - Register twice → 409 `username_taken`; a bad username → 400 with Task 1's message; `{ username: 5 }` → 400 "Username and password are required."
  - Login right → 200; wrong password and unknown user → 401, identical bodies.
  - Five wrong logins, then the right password → 429 `rate_limited`; after `clock.now += 60_000` the right password → 200. A different `x-forwarded-for` is not blocked meanwhile.
  - `GET /api/contestants` with no header, `Bearer nope`, and a token after `clock.now += SESSION_TTL_MS` → 401 `bad_token`.
  - Logout → 200, then that token → 401; logout with no token → 200.
  - `POST /api/contestants` → 201 with the full look; listed afterwards; the ninth → 409; another account's list is empty.
  - Bodies: `not json` → 400 "Request body must be valid JSON."; `[1]` → 400 "Request body must be a JSON object."; 11 000 bytes → 413; `{ name: 'A', race: '__proto__', look: { body: 0, color: 0 } }` → 400 "Pick a race."; and after each, health still answers 200.
  - `GET /nope` and `DELETE /api/contestants` → 404 `not_found`.
  - With `pagePath` at a temp file holding `<p>hi</p>`: `GET /` → 200, `text/html`, that text. With `pagePath: null` → 404.
- [ ] **Step 2: Run** `node --test tests/unit/serverRoutes.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the four files and the three config edits.
- [ ] **Step 4: Run** `npm run test:unit`. Expected: PASS. Then `npm run build && PORT=8799 DB_PATH=/private/tmp/fpl-plan-check.db node server/index.js &`, `curl -s localhost:8799/api/health` → `{"ok":true}`, `curl -sI localhost:8799/` → 200 `text/html`; stop that process by its id and delete the temp database.
- [ ] **Step 5: Commit**: `feat: the server, with accounts and contestants at /api`.

---

### Task 6: The page's API client and the race card

**Files:**
- Create: `src/shell/api.js`, `src/shell/raceCard.js`
- Test: `tests/unit/shellApi.test.mjs`, `tests/unit/raceCard.test.mjs`

**Interfaces:**
- Consumes: Task 5's routes; Task 1's `RACES`; `SKILLS` and `startingSkills`.
- Produces:

```js
// src/shell/api.js — touches no global: fetch and storage are passed in
export const TOKEN_KEY = 'fine-print-live.token';
export function createApi({ fetch, storage, base = '/api' });
//   → {
//     hasToken(),                          // boolean
//     register(username, password),        // Promise<Result<{ username }>>; keeps the token
//     login(username, password),           // the same
//     logout(),                            // Promise<void>; forgets the token even if the request fails
//     listContestants(),                   // Promise<Result<{ username, contestants }>>; forgets the token on bad_token
//     createContestant({ name, race, look }),  // Promise<Result<contestant>>
//   }
// Result is { ok: true, value } or { ok: false, error, message }.
// A rejected fetch, or an answer that is not JSON, is
//   { ok: false, error: 'offline', message: 'The server cannot be reached.' }

// src/shell/raceCard.js
export const PENDING_LINE = 'Benefit pending. The Show will advise when it takes effect.';
export function raceCard(raceId);
//   → { name, text, statLine, perkName, perkText, pending, skillName, clause }
```

`statLine`: the changed stats, largest change first, ties in `STAT_NAMES` order, capitalized, two spaces between, a real minus sign (U+2212): Mothfolk is `Smarts +3  Reflex +2  Grit −1`. `pending` is `PENDING_LINE` or `null`. `skillName` is the name of the skill `startingSkills(startingStats(raceId))` adds in slot 2, or `null`. `clause` is fixed per race, with the race's name filled in:

| Race | Line |
|---|---|
| `human` | `{race}: an informed choice, assuming someone informed you.` |
| `mallrat` | `One {race}, coming up. Please initial the box marked No Refunds.` |
| `gargoyle` | `The file now reads {race}. The file does not take corrections lightly.` |
| `mothfolk` | `Ah, {race}. The insurance premium has been adjusted accordingly.` |
| `bog_goblin` | `{race}. Noted, filed, and held against you.` |

- [ ] **Step 1: Write the failing tests.** `shellApi.test.mjs` uses a fake `fetch` that records `(url, init)` and answers from a queue, and a `Map`-backed storage with `getItem`, `setItem`, `removeItem`:
  - `login` posts JSON to `/api/login`, stores the token under `TOKEN_KEY`, returns `{ ok: true, value: { username } }`; the next call sends `authorization: Bearer <token>`.
  - A 401 `bad_token` from `listContestants` returns that failure and removes the token; `hasToken()` is then `false`.
  - `logout` removes the token when fetch rejects.
  - A rejected fetch, and a 404 whose body is `not found` text, both give the `offline` failure; the token is kept.
  - A 409 passes `error` and `message` through unchanged.

  `raceCard.test.mjs`: the five `statLine`s (`Brawn +1  Reflex +1  Grit +1  Smarts +1  Charm +1`, `Reflex +3  Charm +2  Grit −1`, `Grit +4  Brawn +2  Reflex −2`, `Smarts +3  Reflex +2  Grit −1`, `Grit +2  Smarts +2  Brawn +1  Charm −1`); `pending` set for human, mallrat and bog_goblin only; `skillName` is `Budget Fireball`, `Cheap Shot`, `Shield Bash, No Shield` for the three that have one (read the expected names from `SKILLS`) and `null` for the others; the Mothfolk `clause` is `Ah, Mothfolk. The insurance premium has been adjusted accordingly.`; no `clause` contains `Floor 3`.
- [ ] **Step 2: Run** both files. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** both files. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: the page's client for the server, and the race card`.

---

### Task 7: The screens, and the boot behind them

**Files:**
- Create: `src/boot.js`, `src/shell/bootOptions.js`, `src/shell/screens.js`, `src/shell/signInScreen.js`, `src/shell/rosterScreen.js`, `src/shell/newContestantScreen.js`, `tests/e2e/accounts.spec.js`
- Modify: `scripts/build.mjs` (entry point `src/boot.js`), `src/index.html` (add `<div id="screens" hidden></div>` before the script), `src/styles.css`, `src/main.js` (the lines that read the seed and call `createSim`), `tests/e2e/helpers.js`, `tests/e2e/smoke.spec.js`

**Interfaces:**
- Consumes: Task 3's `createSim({ contestant })`, Task 6's `createApi` and `raceCard`, Task 1's `LOOK_PARTS`, `randomLook`, `fullLook`, `RACE_IDS`, `RACES`, `MAX_CONTESTANTS`.
- Produces:

```js
// src/shell/bootOptions.js
export const boot = { seed: null, contestant: null };   // written by boot.js before main.js is loaded

// src/shell/screens.js
export function runScreens({ root, api, initialSeed });  // Promise<{ seed, contestant: { name, race, look } }>
//   seed is the trimmed text of the seed field, or '' for a new one
```

**How it boots.** `src/boot.js` is the bundle's entry. It reads the address: with `guest=1` or `fixture=test-room` it sets `boot.contestant = { name: 'Contestant', race: null, look: fullLook({ body: 0, color: 0 }) }` and loads the floor at once, with no request to `/api`. Otherwise it unhides `#screens`, awaits `runScreens({ root, api: createApi({ fetch: window.fetch.bind(window), storage: window.localStorage }), initialSeed: params.get('seed') ?? '' })`, writes `boot.seed` and `boot.contestant`, hides `#screens`, and loads the floor. Loading the floor is `await import('./main.js')`: esbuild keeps a dynamically imported module unevaluated until then, so `main.js` stays a file that boots as it loads and changes by two lines: the seed is `boot.seed || initialSeed()`, and `createSim` is passed `contestant: boot.contestant`. `window.__game` therefore exists only once the floor has started.

**The flow** (`screens.js`): with a saved token, call `listContestants`; success shows Contestants on File, `bad_token` shows Sign in with no message, `offline` shows Sign in with the offline message. Sign in and Create account both lead to Contestants on File. Sign out calls `logout` and shows Sign in. New contestant shows New Contestant; Create goes back to the list with the new one picked; Back goes back with nothing changed. "Sign here" resolves the promise once.

**The DOM the tests and later tasks rely on** (inside `#screens`; `#screens` covers the whole window, above `#sound-hint`, in Live's dark palette; `[hidden]` hides it):

| Screen | Elements |
|---|---|
| `section[data-screen="sign-in"]`, heading `FINE PRINT: LIVE` | `input[name=username]`, `input[name=password][type=password]`, `button[data-ui=sign-in]` "Sign in", `button[data-ui=create-account]` "Create account", `[data-ui=message]` |
| `section[data-screen="roster"]`, heading `CONTESTANTS ON FILE` | `[data-ui=signed-in-as]` "signed in as jake", `button[data-ui=sign-out]` "Sign out", one `[data-ui=contestant][data-id]` per contestant reading "Marlow · Mothfolk" with `button[data-ui=pick]` (`aria-pressed`), `button[data-ui=new-contestant]` "New contestant" (disabled at 8), `[data-ui=used]` "3 of 8 used", `input[name=seed]` with the label "Seed" and placeholder "blank for a new one", `button[data-ui=sign-here]` "Sign here" (disabled until one is picked), `[data-ui=message]` |
| `section[data-screen="new-contestant"]`, heading `NEW CONTESTANT` | `button[data-race=<id>]` for the five (`aria-pressed`), `[data-ui=race-card]` filled from `raceCard`, one row per look part with its label and a `button[data-part=<key>][data-choice=<n>]` per choice (a style part's button reads the choice's name; a color part's is a swatch of its hex with the name as `title` and `aria-label`), `button[data-ui=surprise]` "Surprise me", `input[name=name][maxlength=16]`, `button[data-ui=create]` "Create contestant", `button[data-ui=back]` "Back", `[data-ui=message]` |

New Contestant starts with no race picked and every part at choice 0. Create with no race shows "Pick a race."; a bad name shows Task 1's message; both without a request. "Surprise me" sets the look from `randomLook(Math.random)` and leaves the race and name. The race card shows the name and text, the stat line, "Perk — <name>: <text>", the pending line when there is one, "Starts with <skill>." when there is one, and "Clause: “<line>”". While any request is in flight every button on the screen is disabled, and re-enabled when it settles.

- [ ] **Step 1: Make the old browser tests ask for a guest.** In `tests/e2e/helpers.js`, every helper that opens the built page without `fixture=test-room` (`openFile`, `openHttp`) adds `guest=1` to the address; do the same for any address `smoke.spec.js` builds by hand. Add:

```js
/** The real server on a free port, with a database that lives as long as it does. */
export async function startGameServer();   // → { origin, close() }
//   http.createServer(createApp({ db: openDb(), pagePath: BUILT_FILE })) on 127.0.0.1:0
```

- [ ] **Step 2: Write the failing browser tests** in `tests/e2e/accounts.spec.js`. Each test starts its own `startGameServer()`, pushes its origin onto `diag.allowedOrigins`, and ends with `assertClean(diag)` unless it expects a failed request.
  1. **Create, play.** Open `origin/`. Sign-in screen is shown and `window.__game` is undefined. Type `jake_test` and `correct horse`, press Create account. Roster shows "signed in as jake_test", "0 of 8 used", Sign here disabled. New contestant → press Mothfolk; the card contains "Smarts +3  Reflex +2  Grit −1", "Drawn to the Light", "Starts with Budget Fireball."; press `[data-part=hat][data-choice=3]`, `[data-part=color][data-choice=5]`, `[data-part=body][data-choice=1]`; name `Marlow`; Create contestant. Roster shows one row "Marlow · Mothfolk", "1 of 8 used". Pick it, press Sign here. Wait for `window.__game`; `#screens` is hidden; `state().contestants[0]` has `name: 'Marlow'`, `race: 'mothfolk'`, `look.hat: 3`, `look.color: 5`, `look.body: 1`, `stats.smarts: 8`, `loadout[2]: 'budget-fireball'`.
  2. **Come back.** After test 1's steps, reload: the roster is shown with Marlow and no sign-in form. Sign out: Sign in is shown. Wrong password → "Wrong username or password." Right password → roster with Marlow.
  3. **The seed.** Open `origin/?seed=abc`: after signing in the seed field holds `abc`; after Sign here `window.__game.telemetry().runSeed` is `abc`.
  4. **Checks on the form.** Create contestant with no race → "Pick a race."; with a race and name `Mar-low` → the name message; no row is added.
  5. **Pressed twice.** `dblclick` Create account, then on New Contestant `dblclick` Create contestant with valid choices: the roster has exactly one row and "1 of 8 used".
  6. **A sign-in that is no longer good.** Set `localStorage['fine-print-live.token'] = 'garbage'` then reload: Sign in is shown, `[data-ui=message]` is empty, and the key is gone.
  7. **No server.** Open the page from `startStaticServer()` (it has no `/api`) without `guest=1`: Sign in is shown; pressing Sign in with any values shows "The server cannot be reached." and the buttons work again.
  8. **A guest.** Open `origin/?guest=1`: `window.__game` appears, `#screens` stays hidden, the contestant is `name: 'Contestant'`, `race: null`, and no request went to a path starting `/api`.
- [ ] **Step 3: Run** `npm run build && npx playwright test tests/e2e/accounts.spec.js`. Expected: FAIL (no screens).
- [ ] **Step 4: Implement** the entry, the boot options, the three screens and their flow, the styles, the two-line change in `main.js`, and the build entry.
- [ ] **Step 5: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS, the old browser tests included.
- [ ] **Step 6: Look at it.** Start the `live` preview, create an account and a contestant, and screenshot each of the three screens and the floor at 1280×720 and at the `mobile` preset. Fix anything cut off or unreadable.
- [ ] **Step 7: Commit**: `feat: sign in and make a contestant before the floor`.

---

### Task 8: The contestant model

**Files:**
- Rename: `src/render/heroRig.js` → `src/render/contestantRig.js` (`git mv`)
- Modify: `src/main.js` (the import and `new HeroRig(materials)`), any other importer `grep -rn "heroRig\|HeroRig" src tests` finds
- Test: `tests/unit/contestantRig.test.mjs`

**Interfaces:**
- Consumes: Task 1's `LOOK_PARTS`, `LOOK_LIMITS`, `fullLook`, `RACES`.
- Produces:

```js
export class ContestantRig {
  constructor(materials, { look = null, race = null } = {});   // look null → fullLook({ body: 0, color: 0 })
  setAppearance({ look, race });   // rebuilds the pieces; disposes the geometries and materials it made
  dispose();
  parts;   // { build, hair, hat, top, legs, extra, race }: one THREE.Group each, empty when the choice adds nothing
  // unchanged from HeroRig: group, height, facing, update(dt, time, anim), getTorchAnchor(), getSwordTipWorld(), getInfo()
}
```

`main.js` builds it from the local contestant: `new ContestantRig(materials, { look: game.local().look, race: game.local().race })`.

**What stays.** `update()` is not edited: the pose code, `rollPivot`, `body`, `leftLeg`, `rightLeg`, `head`, `torchArm`, `torchAnchor`, `swordArm`, `sword`, `swordTip` keep their names, positions and pivots. `this.cloak` and `this.mantle` stay as groups that `update()` can turn; they are empty unless the Extra is the cape. The sword and the torch-arm hardware keep their materials.

**What is built from the look.** A colored piece uses a `THREE.MeshStandardMaterial` of the part's hex (roughness 0.86, metalness 0, `userData.matte = true`, as the library makes a mesh material), one per color, made and disposed by the rig. Skin: head, hands, and forearms where the top has short sleeves. Top color: the torso and sleeves. Trousers color: the legs. Trim color: the hat, the Extra, and each top's detail. Shapes and sizes are the builder's; each must read at the game's camera distance as what its name says:

| Part | Choices |
|---|---|
| Build | scales `group` (x, y, z): lanky (0.9, 1.06, 0.9), round (1.2, 0.97, 1.2), broad (1.18, 1, 1), small (0.86, 0.86, 0.86). `height` is `1.64 × y`. |
| Hair | bald: nothing · short: a cap of hair · long: to the shoulders at the back and sides · spiky: cones · bun: short plus a ball at the back · big: a wide round mass |
| Hat | none · cap: dome and a brim forward · beanie: close dome and a cuff · top hat: cylinder and a flat brim · hard hat: dome, ridge, brim all round · headband: a thin band, hair shows above · crown: a ring with points · party hat: a cone with a ball on top |
| Top | tee: short sleeves · striped shirt: trim-colored bands · jacket: open front over a pale shirt, trim collar · suit and tie: dark lapels, trim tie · overalls: bib and straps in the trousers color over the top color · contestant bib: a pale square on chest and back with a trim band |
| Extra | nothing · shades: a dark bar over the eyes · scarf: a ring at the neck and a tail · cape: hangs from the shoulders (this is `cloak`) · lanyard: a loop and a badge at the chest · belt: a band at the waist with a buckle |

Hair under a cap, beanie, top hat, hard hat, crown or party hat never shows above the hat.

**What a race adds**, in its two tones, in `parts.race`: Ratfolk round ears high on the sides of the head and a thin tail from the back of the hips; Gargoyle small wings behind the shoulders and a heavy brow; Mothfolk feathered antennae from the sides of the forehead and a ruff at the neck; Bog Goblin long pointed ears. Each sits clear of every hat.

`getInfo().parts` becomes `{ hasSword, hasTorchAnchor, look, race }`.

- [ ] **Step 1: Write the failing tests.** Make a material library in Node the way `tests/unit/materials.test.mjs` does. A helper `describe(group)` walks a group and returns, for each mesh, `[geometry.type, position, scale, material.color.getHexString()]` rounded to 3 places; `box(group)` is `new THREE.Box3().setFromObject(group)` after `rig.group.updateWorldMatrix(true, true)`.
  - Every choice of every part changes the model: for each part and each pair of its choices, `describe(rig.group)` differs between two rigs that differ only there (for `hairColor` use hair `short`; for `accent` use hat `cap`).
  - Colors are the tables': with `{ skin: 3, color: 5, legs: 2, hairColor: 4, hair: 1, hat: 1, accent: 6 }` the hex strings `a8703f`, `5a7ae0`, `5b7fb5`, `b9b5c4`, `a45ae0` each appear on some mesh.
  - `parts.hat`, `parts.hair`, `parts.extra`, `parts.race` have no meshes for choice 0 / no race / human; `parts.race` has meshes in the race's two tones for the other four.
  - A race sits clear of every hat: for the four races × hats 1–7, `box(parts.race).intersectsBox(box(parts.hat))` is `false`.
  - Hair stays under a covering hat: for hair 1–5 × hats 1, 2, 3, 4, 6, 7, `box(parts.hair).max.y <= box(parts.hat).max.y`.
  - The cape is the cloak: `rig.cloak` has a mesh only for extra 3; `rig.update(1 / 60, 1, { speed: 1, action })` for each action `update()` handles (`idle`, `walk`, `attack`, `cast`, `roll`, `flinch`) runs without throwing for a look with and without a cape.
  - `height` is `1.64 × 1.06` for lanky and `1.64 × 0.86` for small.
  - `setAppearance` to a new look gives the same `describe` as a fresh rig with that look, and the torch anchor is the same object as before.
- [ ] **Step 2: Run** `node --test tests/unit/contestantRig.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Rename, then replace the legs, torso, cloak and head builders; leave `update()` alone.
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Look at it.** With the `live` preview, put four contestants on the floor in turn (one per non-human race, each with a different hat, top and extra) and screenshot each; open `?guest=1` and screenshot. Fix anything that does not read as what it is named, floats, or pokes through.
- [ ] **Step 6: Commit**: `feat: the contestant on the floor is built from its look and race`.

---

### Task 9: The turning model and the portraits

**Files:**
- Create: `src/shell/modelPreview.js`
- Modify: `src/shell/newContestantScreen.js`, `src/shell/rosterScreen.js`, `src/shell/screens.js`, `src/styles.css`, `tests/e2e/accounts.spec.js`

**Interfaces:**
- Consumes: Task 8's `ContestantRig`; `createTextureLibrary`, `createMaterialLibrary`.
- Produces:

```js
export function createModelPreview();   // null when a WebGL context cannot be made
//   → { canvas,                                  // 220×300 CSS px, data-ui="preview"
//       show({ look, race }),                    // sets canvas.dataset.look (JSON of the full look) and dataset.race ('' for none)
//       portrait({ look, race }, size = 96),     // a PNG data URL, the model from the front
//       dispose() }
```

One preview is made by `screens.js` and shared: its own small `THREE.WebGLRenderer`, scene, two lights and material library, apart from the game's. The model turns at about 0.6 rad/s on `requestAnimationFrame` while its canvas is in the page. New Contestant puts the canvas beside the look rows and calls `show` on every change of race or look. Each roster row gets `img[data-ui=portrait]` from `portrait`. `screens.js` calls `dispose()` when "Sign here" resolves, before the floor loads. When `createModelPreview()` returns null the screens work without the canvas and the portraits.

- [ ] **Step 1: Add the failing browser tests** to `accounts.spec.js`:
  - On New Contestant, `canvas[data-ui=preview]` is visible; after pressing Gargoyle and `[data-part=hat][data-choice=6]`, its `dataset.race` is `gargoyle` and `JSON.parse(dataset.look).hat` is `6`; a screenshot of the canvas is not one flat color (use `tests/e2e/image.js`).
  - After creating the contestant, its roster row's `img[data-ui=portrait]` has `naturalWidth > 0`.
  - After Sign here the floor renders: the existing canvas checks the smoke tests use pass, and `assertClean(diag)` holds (no lost-context errors).
- [ ] **Step 2: Run** `npm run build && npx playwright test tests/e2e/accounts.spec.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Look at it** in the `live` preview at desktop and `mobile` sizes; screenshot New Contestant and the roster with two contestants.
- [ ] **Step 6: Commit**: `feat: the model turns on New Contestant and shows on the roster`.

---

### Task 10: Hosting files and docs

**Files:**
- Create: `render.yaml`, `vercel.json`
- Modify: `README.md`, `docs/superpowers/specs/2026-12-23-fine-print-live-design.md`, `docs/THEME.md`, `docs/ARCHITECTURE.md`, `CLAUDE.md`

`render.yaml`:

```yaml
services:
  - type: web
    name: fine-print-live-server
    runtime: node
    plan: starter
    buildCommand: npm ci --include=dev && npm run build
    startCommand: npm run server
    healthCheckPath: /api/health
    envVars:
      - key: NODE_VERSION
        value: 22.17.1
      - key: DB_PATH
        value: /var/data/fine-print-live.db
    disk:
      name: fine-print-live-data
      mountPath: /var/data
      sizeGB: 1
```

`vercel.json`:

```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://fine-print-live-server.onrender.com/api/:path*" },
    { "source": "/", "destination": "/fine-print-live.html" }
  ]
}
```

- [ ] **Step 1: Write both files.** Check them: `node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8'))"` exits 0, and `render.yaml`'s `startCommand`, `healthCheckPath` and `DB_PATH` match Task 5.
- [ ] **Step 2: README.** A section "Accounts and the server": `npm start` builds and serves the game at `http://localhost:8787`; `?guest=1` plays with no server and no saved contestant; `node server/reset-password.js <username>` resets a password; where the database file lives and that `data/` is not committed; deploying (Render from `render.yaml`, Vercel from `vercel.json`; if Render gives the service another address, change it in `vercel.json`), marked as not done yet and Jake's to start.
- [ ] **Step 3: The Live design**, the four edits the spec lists under "What this changes in the Live design".
- [ ] **Step 4: `docs/THEME.md`.** Add the screen names Contestants on File, New Contestant and "Sign here" to "The show's words", and one decision-log line dated 2026-12-23 marking them Claude's proposals.
- [ ] **Step 5: `docs/ARCHITECTURE.md`.** In "Where things live": `server/`, `src/shell/`, `src/boot.js`, and that `src/game/races.js`, `looks.js`, `validation.js` are shared with the server. In "Stats and bars": race changes, perks, immunity, the dodge discount, skills learned at creation. In "State and its hash": name, race and look are on the contestant's entry and in the hash. In the co-op table: what the new tests guard (a race in the determinism test; the purity test over the new rule files) and what they do not (nothing checks that the server and the page agree on a contestant beyond sharing the checks).
- [ ] **Step 6: `CLAUDE.md`.** The first paragraph's "one offline HTML file" becomes one HTML file and a small Node server for accounts. Rule 2's list of what a contestant has gains "a name, a race, a look". Add `npm start` to "Build and test".
- [ ] **Step 7: Run** `npm run test:unit && npm run build && npm run test:e2e`. Expected: PASS.
- [ ] **Step 8: Commit**: `docs: hosting files, and the docs for accounts and contestants`.

---

## After the last task

Run superpowers:verification-before-completion, then superpowers:finishing-a-development-branch. Tell Jake what is left to him: creating the Render service and the Vercel project, which cost money and are not started by this plan.
