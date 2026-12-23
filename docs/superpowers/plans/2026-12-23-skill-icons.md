# Skill Bar Icons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The skill bar shows each skill as a square pixel-art icon with its cooldown drawn on it.

**Architecture:** Icons are pixel grids in a new render module, drawn as integer-sized rectangles like the pixel font. The HUD draws four square slots from them and reads the mouse through a function it is handed, the way it is handed `labels`. No rule changes.

**Tech Stack:** Plain JavaScript ES modules, Canvas 2D, `node --test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-skill-icons-design.md`

## Global Constraints

- One offline HTML file: no image file, web font or emoji.
- `src/core`, `src/game` and `src/world` are not touched. Icons live under `src/render`.
- The HUD reads state and the mouse. It never changes state.
- A name a player sees is 26 characters at most, and no Torchlight Depths name appears.
- An icon is 16 rows of 16 characters.

## Review Focus

- A skill added to the catalogue with no icon: the slot shows a plain frame with its key number, and the game does not throw.
- A narrow window (under 260 px wide): the four slots stay on screen.
- The mouse has never moved, or has left the window: no name shows.
- A cooldown of 10 seconds or more: the number fits inside the icon.
- A name of 26 characters hovered on slot 1 or slot 4: the name stays on screen.

---

### Task 1: The icons

**Files:**
- Create: `src/render/skillIcons.js`
- Test: `tests/unit/skillIcons.test.mjs`

**Interfaces:**
- Produces:
  - `ICON_SIZE = 16`
  - `ICON_PALETTE`: frozen `{ [char]: '#rrggbb' }`. `.` is not in it and means "show the back".
  - `SKILL_ICONS`: frozen `{ [skillId]: { back: '#rrggbb', rows: string[16] } }`
  - `iconFor(id) -> icon | null`
  - `wipeCovers(col, row, cooling) -> boolean`: whether the clock-wipe still covers that cell. `cooling` is the share of the cooldown left, 0 to 1. The wipe clears clockwise from 12 o'clock.
  - `drawSkillIcon(ctx, id, x, y, cell, { grey = false, cooling = 0 } = {})`: draws a `16 * cell` square at `x, y`. Returns `false` and draws nothing when the skill has no icon.

- [ ] **Step 1: Write the failing tests**

```js
test('every skill has an icon', () => {
  assert.deepEqual(Object.keys(SKILLS).filter((id) => !iconFor(id)), []);
});
test('an icon is 16 rows of 16 known characters', () => {
  for (const [id, { back, rows }] of Object.entries(SKILL_ICONS)) {
    assert.match(back, /^#[0-9a-f]{6}$/, id);
    assert.equal(rows.length, ICON_SIZE, id);
    for (const row of rows) {
      assert.equal(row.length, ICON_SIZE, `${id}: "${row}"`);
      for (const char of row) assert.ok(char === '.' || char in ICON_PALETTE, `${id}: "${char}"`);
    }
  }
});
test('no two icons are the same picture', () => {
  const seen = new Set(Object.values(SKILL_ICONS).map(({ rows }) => rows.join('')));
  assert.equal(seen.size, Object.keys(SKILL_ICONS).length);
});
test('an unknown skill has no icon', () => {
  assert.equal(iconFor('no-such-skill'), null);
  assert.equal(iconFor('toString'), null);
});
test('the wipe clears clockwise from the top', () => {
  assert.equal(wipeCovers(8, 0, 0), false);      // ready: nothing covered
  assert.equal(wipeCovers(8, 0, 1), true);       // just cast: all covered
  assert.equal(wipeCovers(12, 4, 0.5), false);   // right half clear at half way
  assert.equal(wipeCovers(3, 4, 0.5), true);     // left half still covered
});
test('drawing an unknown skill draws nothing', () => {
  const ctx = { fillRect() { throw new Error('drew'); } };
  assert.equal(drawSkillIcon(ctx, 'no-such-skill', 0, 0, 3), false);
});
```

- [ ] **Step 2: Run `npm run test:unit` and see them fail** on the missing module.
- [ ] **Step 3: Write `src/render/skillIcons.js`.** Grey is each colour's luminance, darkened. The wipe is drawn cell by cell so it stays in the pixel look.
- [ ] **Step 4: Run `npm run test:unit` and see them pass.**
- [ ] **Step 5: Look at all 14 icons** in a contact sheet rendered from the grids, and redraw any that do not read.

### Task 2: The bar

**Files:**
- Modify: `src/render/hud.js` (`skillEntries`, `#drawSkillBar`, constructor, `getInfo`)
- Modify: `src/main.js:161` (hand the HUD the pointer)
- Modify: `tests/e2e/smoke.spec.js` (the three tests that read the bar from `visibleText`)

**Interfaces:**
- Consumes: `drawSkillIcon`, `ICON_SIZE` from Task 1.
- Produces:
  - `new Hud({ canvas, game, labels, pointer })`: `pointer()` returns `{ x, y }` in CSS pixels from the canvas's top left corner, or `null`.
  - `getInfo().skills`: `{ slot, id, key, name, cooldown, dim, hovered }[]`. `key` is `'1'`..`'4'`; `name` is upper case or `null`; `cooldown` is the text on the icon or `null`.
  - `getInfo().skillSlots`: `{ x, y, size }[]` in CSS pixels, so a test can hover one.
  - `visibleText` holds, per slot, the key, then the cooldown when there is one, then the name when hovered.

**Decisions:**
- Cell size is `scale + 1` (a 48 px icon at HUD scale 2, 64 px at 3), shrunk to fit four slots in the window, never under 1.
- Frame: one HUD pixel wide. Gap between slots: `2 * scale`.
- Cooldown text: whole seconds, rounded up, at 10 or more; one decimal, rounded up, under 10.
- The hovered name sits above its slot on a dark panel, clamped to the window. The toast and the combo sit above it.

- [ ] **Step 1: Change the e2e tests** to read `telemetry().hud.skills`, and add one that hovers slot 1 and expects its name in `visibleText`, then moves away and expects it gone.
- [ ] **Step 2: Run `npm run build && npm run test:e2e` and see those fail.**
- [ ] **Step 3: Write the bar.**
- [ ] **Step 4: Run all three commands and see them pass.**
- [ ] **Step 5: Look at the bar in the browser**: ready, cooling, cannot pay, empty and hovered.
