// The floor's look: its name, palette, and light tints.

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
