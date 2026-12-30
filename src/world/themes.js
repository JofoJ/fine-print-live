// Each floor's look: its name, palette, and light tints.

export const FLOOR_THEME = Object.freeze({
  id: 'orientation',
  name: 'Orientation',
  stoneTint: 0xb9b6ae,
  floorTint: 0xffffff,
  capTint: 0x6d6a64,
  ambientTint: 0x8299c2,
  ambientScale: 1,
  flameTint: 0xffa54b,
  coldTint: 0x3f7dff,
  coldKind: 'rune',
  decal: 'rune',
  fog: null,
});

/** The drawn office: daylight tubes in place of flames. */
export const OFFICE_THEME = Object.freeze({
  ...FLOOR_THEME,
  look: 'office',
  ambientTint: 0xc4d2dc,
  flameTint: 0xdff4ff,
  coldTint: 0x9fe8ff,
});

/** Backstage: the show's own place, under its own lamps. */
export const BACKSTAGE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'backstage',
  name: 'Backstage',
  look: 'backstage',
  ambientTint: 0xb98a9a,
  coldTint: 0xffd27a,
});

/** The cruise ship: a warm evening that has gone on too long. */
export const LIDO_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'lido_deck',
  name: 'The Lido Deck',
  look: 'lido',
  ambientTint: 0xb07ae8,
  coldTint: 0x45e0ff,
});

/** The county fair: midnight, and every bulb is on. */
export const FAIR_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'fairgrounds',
  name: 'The Fairgrounds',
  look: 'fair',
  ambientTint: 0x6f86d8,
  coldTint: 0xffc060,
});
