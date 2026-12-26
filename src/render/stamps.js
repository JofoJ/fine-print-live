// The HUD is drawn afresh every frame, and its words and icons are dots: thousands of them.
// A picture made of dots is drawn here once, a dot to a pixel, and stamped at its size from then
// on. Only where that gives the very same pixels: anything else is still drawn dot by dot.

/** How many are kept. A busy fight shows about 50 at once. */
export const MOST_STAMPS = 256;

const stamps = new Map(); // key -> canvas, the one used longest ago first

export function stampsKept() {
  return stamps.size;
}

function stampOf(key, width, height, paint) {
  let canvas = stamps.get(key);
  if (canvas) {
    stamps.delete(key);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    paint(ctx);
    if (stamps.size >= MOST_STAMPS) stamps.delete(stamps.keys().next().value);
  }
  stamps.set(key, canvas);
  return canvas;
}

/**
 * Whether dots `size` wide, the first at (x, y), each cover whole pixels of the screen and hide
 * what they are drawn on. On a screen with 1.5 pixels to one of the page's, about half do not.
 */
function isExact(ctx, x, y, size) {
  if (ctx.globalAlpha !== 1) return false;
  const at = ctx.getTransform?.();
  return Boolean(at) && at.b === 0 && at.c === 0
    && Number.isInteger(at.a * size) && Number.isInteger(at.d * size)
    && Number.isInteger(at.a * x + at.e) && Number.isInteger(at.d * y + at.f);
}

/**
 * Draw what `paint(ctx)` draws, `width` by `height` dots of one pixel each, at (x, y) with dots
 * `size` wide. `key` names the picture. Returns false, having drawn nothing, where the pixels
 * could differ from those of the dots themselves.
 */
export function stamp(ctx, key, x, y, width, height, size, paint) {
  if (!isExact(ctx, x, y, size)) return false;
  const canvas = stampOf(key, width, height, paint);
  if (!canvas) return false;
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, x, y, width * size, height * size);
  ctx.imageSmoothingEnabled = smoothing;
  return true;
}
