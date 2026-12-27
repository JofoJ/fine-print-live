// Red on the floor means get out, and only the monsters may use it. A contestant's own
// color that comes near it is turned until it cannot be taken for a warning.

/** The red of everything that is about to hurt a contestant. */
export const DANGER = '#ff4326';

/** How near to that red a hue may come, in degrees: on the side of orange, and on the side of pink. */
const ORANGE_SIDE = 28;
const PINK_SIDE = 38;
/** What is this far to the pink of it goes on to pink, and all the rest to amber. */
const TURNS_PINK = 12;
/** Under this much color nothing looks red. */
const GRAY = 0.2;

function hslOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const spread = most - least;
  const light = (most + least) / 2;
  if (spread === 0) return { hue: 0, saturation: 0, light };
  const sixth = most === r ? (g - b) / spread : most === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
  return { hue: (sixth * 60 + 360) % 360, saturation: spread / (1 - Math.abs(2 * light - 1)), light };
}

function hexOf({ hue, saturation, light }) {
  const reach = saturation * Math.min(light, 1 - light);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    return Math.round((light - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

const RED = hslOf(DANGER).hue;

/** How far round from the warning red a color is, from -180 to 180: over 0 toward orange. Null for a gray. */
export function fromDanger(hex) {
  const { hue, saturation } = hslOf(hex);
  return saturation < GRAY ? null : ((hue - RED + 540) % 360) - 180;
}

const known = new Map();
/** A color as the contestants' side may show it: itself, or the nearest that is clear of the warning red. */
export function ours(hex) {
  if (!known.has(hex)) {
    const off = fromDanger(hex);
    const near = off !== null && off > -PINK_SIDE && off < ORANGE_SIDE;
    const turned = off < -TURNS_PINK ? -PINK_SIDE : ORANGE_SIDE;
    known.set(hex, near ? hexOf({ ...hslOf(hex), hue: (RED + turned + 360) % 360 }) : hex);
  }
  return known.get(hex);
}
