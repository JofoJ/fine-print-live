// The HUD's words and icons are drawn once, dot by dot, and stamped from then on. A stamp may only
// stand in where it gives the very pixels the dots would: tests/e2e/stamps.spec.js compares those.

import test from 'node:test';
import assert from 'node:assert/strict';

import { PIXEL_FONT, drawPixelText } from '../../src/render/pixelFont.js';
import { ICON_SIZE, drawSkillIcon } from '../../src/render/skillIcons.js';
import { MOST_STAMPS, stampsKept } from '../../src/render/stamps.js';

/** A context that counts, with this many device pixels to one of the page's. */
function counter(ratio = 1, more = {}) {
  const ctx = {
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    fillStyle: null,
    rects: 0,
    images: [],
    getTransform: () => ({ a: ratio, b: 0, c: 0, d: ratio, e: 0, f: 0 }),
    fillRect() { this.rects += 1; },
    drawImage(...args) { this.images.push(args); },
    ...more,
  };
  return ctx;
}

let made = 0;
/** What the stamps are drawn on. */
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');
    made += 1;
    const canvas = { width: 0, height: 0, ctx: counter() };
    canvas.getContext = () => canvas.ctx;
    return canvas;
  },
};

test('every character is 7 rows of 5 dots, as a stamp takes it to be', () => {
  for (const [character, rows] of Object.entries(PIXEL_FONT)) {
    assert.equal(rows.length, 7, character);
    assert.ok(rows.every((row) => row.length === 5), character);
  }
});

test('words and icons are drawn once and stamped after that', () => {
  const ctx = counter(2);
  const before = made;
  for (let i = 0; i < 3; i += 1) {
    drawPixelText(ctx, 'Depth 3', 10, 20, { scale: 3 });
    drawSkillIcon(ctx, 'stapler', 10, 20, 3);
  }
  assert.equal(made - before, 2);
  assert.equal(ctx.rects, 0);
  assert.equal(ctx.images.length, 6);
  const [text, x, y, width, height] = ctx.images[0];
  assert.deepEqual([x, y, width, height], [10, 20, (7 * 6 - 1 + 1) * 3, 8 * 3]); // one dot more for the shadow
  assert.deepEqual([text.width, text.height], [42, 8]);
  assert.deepEqual(ctx.images[1].slice(1), [10, 20, ICON_SIZE * 3, ICON_SIZE * 3]);
});

test('each colour, shadow and greyness has a stamp of its own', () => {
  const ctx = counter();
  drawPixelText(ctx, 'own', 0, 0, { color: '#112233' });
  drawPixelText(ctx, 'own', 0, 0, { color: '#112234' });
  drawPixelText(ctx, 'own', 0, 0, { color: '#112233', shadow: null });
  drawPixelText(ctx, 'own', 0, 0, { color: '#112233', shadow: 'rgba(0,0,0,0.9)' });
  drawSkillIcon(ctx, 'hot_coffee', 0, 0, 1);
  drawSkillIcon(ctx, 'hot_coffee', 0, 0, 1, { grey: true });
  assert.equal(new Set(ctx.images.map(([image]) => image)).size, 6);
});

test('a cooling icon is wiped over its stamp, a strip at a time', () => {
  const ctx = counter();
  drawSkillIcon(ctx, 'stapler', 0, 0, 1, { cooling: 1 });
  assert.equal(ctx.images.length, 1);
  assert.equal(ctx.rects, ICON_SIZE);
});

test('the canvas is left as it was found', () => {
  const ctx = counter();
  drawSkillIcon(ctx, 'stapler', 0, 0, 1);
  assert.equal(ctx.imageSmoothingEnabled, true);
  assert.equal(ctx.globalAlpha, 1);
});

// What a stamp could get wrong is drawn dot by dot, as it always was.
const dotted = (ctx, draw) => {
  draw(ctx);
  assert.equal(ctx.images.length, 0);
  assert.ok(ctx.rects > 0);
};
const words = (options) => (ctx) => drawPixelText(ctx, 'Overdue', 11, 20, options);
const icon = (cell = 3, x = 10) => (ctx) => drawSkillIcon(ctx, 'stapler', x, 20, cell);

test('dots that do not fall on whole pixels of the screen are drawn as they were', () => {
  for (const ratio of [1.25, 1.1, 1.7]) dotted(counter(ratio), words({ scale: 2 }));
  dotted(counter(1.5), words({ scale: 2 })); // each dot is 3 wide, but the first starts on a half
  dotted(counter(1.5), icon());
  dotted(counter(1), icon(1.5));
  dotted(counter(1), icon(3, 10.5));
});

test('on a ratio that is not whole, what does fall on whole pixels is stamped', () => {
  const ctx = counter(1.5);
  drawPixelText(ctx, 'Overdue', 10, 20, { scale: 2 });
  assert.equal(ctx.rects, 0);
  assert.equal(ctx.images.length, 1);
});

test('faded words and icons are drawn as they were: their shadow shows through them', () => {
  dotted(counter(1), words({ alpha: 0.5 }));
  dotted(counter(1, { globalAlpha: 0.5 }), words());
  dotted(counter(1, { globalAlpha: 0.5 }), icon());
  dotted(counter(1), words({ color: 'rgba(255,255,255,0.5)' }));
});

test('a turned canvas, or one that cannot say how it stands, is drawn on as it was', () => {
  dotted(counter(1, { getTransform: () => ({ a: 0, b: 1, c: -1, d: 0, e: 0, f: 0 }) }), words());
  dotted(counter(1, { getTransform: undefined }), words());
  dotted(counter(1, { getTransform: undefined }), icon());
});

test('no more than so many stamps are kept, and what is on the screen stays', () => {
  const ctx = counter();
  drawPixelText(ctx, 'always here', 0, 0);
  const [[kept]] = ctx.images;
  for (let i = 0; i < MOST_STAMPS * 3; i += 1) {
    drawPixelText(ctx, `number ${i}`, 0, 0);
    drawPixelText(ctx, 'always here', 0, 0);
    assert.ok(stampsKept() <= MOST_STAMPS);
  }
  assert.equal(ctx.images.at(-1)[0], kept);
});
