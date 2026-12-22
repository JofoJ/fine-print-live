import zlib from 'node:zlib';

// Minimal PNG reader for 8-bit non-interlaced screenshots produced by Chromium.
// Used by visual guardrail tests (shadow motion, tilt-shift sharpness, luminance).
export function decodePng(buffer) {
  const signature = buffer.subarray(0, 8);
  if (signature.toString('hex') !== '89504e470d0a1a0a') throw new Error('Not a PNG');

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let bitDepth = 0;
  let interlace = 0;
  const idat = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    }
    offset += 12 + length;
  }

  if (bitDepth !== 8 || interlace !== 0) throw new Error('Unsupported PNG format');
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 0;
  if (!channels) throw new Error(`Unsupported PNG color type ${colorType}`);

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const data = Buffer.alloc(height * stride);
  let position = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[position];
    position += 1;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[position];
      position += 1;
      const left = x >= channels ? data[y * stride + x - channels] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft = x >= channels && y > 0 ? data[(y - 1) * stride + x - channels] : 0;
      let predictor;
      if (filter === 0) predictor = 0;
      else if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      data[y * stride + x] = (value + predictor) & 0xff;
    }
  }

  return { width, height, channels, data };
}

export function luminanceAt(image, x, y) {
  const i = (y * image.width + x) * image.channels;
  return 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2];
}

export function imageLumaStats(image) {
  let sum = 0;
  let min = 255;
  let max = 0;
  let clipped = 0;
  let dark = 0;
  const pixels = image.width * image.height;
  for (let i = 0; i < pixels; i += 1) {
    const index = i * image.channels;
    const l = 0.2126 * image.data[index] + 0.7152 * image.data[index + 1] + 0.0722 * image.data[index + 2];
    sum += l;
    min = Math.min(min, l);
    max = Math.max(max, l);
    if (l < 6) dark += 1;
    if (image.data[index] >= 250 && image.data[index + 1] >= 250 && image.data[index + 2] >= 250) clipped += 1;
  }
  return {
    mean: sum / pixels,
    min,
    max,
    clippedFraction: clipped / pixels,
    darkFraction: dark / pixels,
  };
}

/**
 * Mean absolute RGB difference over an optional normalized region.
 */
export function meanAbsDiff(a, b, region = { x0: 0, y0: 0, x1: 1, y1: 1 }) {
  if (a.width !== b.width || a.height !== b.height) throw new Error('Image sizes differ');
  const x0 = Math.floor(region.x0 * a.width);
  const y0 = Math.floor(region.y0 * a.height);
  const x1 = Math.floor(region.x1 * a.width);
  const y1 = Math.floor(region.y1 * a.height);
  let total = 0;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const ia = (y * a.width + x) * a.channels;
      const ib = (y * b.width + x) * b.channels;
      total += Math.abs(a.data[ia] - b.data[ib])
        + Math.abs(a.data[ia + 1] - b.data[ib + 1])
        + Math.abs(a.data[ia + 2] - b.data[ib + 2]);
      count += 3;
    }
  }
  return count ? total / count : 0;
}

export function meanLumaInRegion(image, { x0 = 0, y0 = 0, x1 = 1, y1 = 1 } = {}) {
  const left = Math.floor(x0 * image.width);
  const top = Math.floor(y0 * image.height);
  const right = Math.floor(x1 * image.width);
  const bottom = Math.floor(y1 * image.height);
  let total = 0;
  let count = 0;
  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      total += luminanceAt(image, x, y);
      count += 1;
    }
  }
  return count ? total / count : 0;
}

/**
 * Mean absolute horizontal + vertical luminance gradient in a normalized band.
 * Higher means a sharper image.
 */
export function sharpnessInBand(image, y0Fraction, y1Fraction) {
  const y0 = Math.max(1, Math.floor(y0Fraction * image.height));
  const y1 = Math.min(image.height - 2, Math.floor(y1Fraction * image.height));
  let total = 0;
  let count = 0;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = 1; x < image.width - 1; x += 1) {
      const center = luminanceAt(image, x, y);
      const gx = Math.abs(luminanceAt(image, x + 1, y) - luminanceAt(image, x - 1, y));
      const gy = Math.abs(luminanceAt(image, x, y + 1) - luminanceAt(image, x, y - 1));
      total += (gx + gy) * 0.5;
      count += 1;
    }
  }
  return count ? total / count : 0;
}
