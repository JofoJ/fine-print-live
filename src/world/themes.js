// Visual and gameplay themes by depth. T13 uses the metadata and old-hall
// rendering; T31 fills in the remaining theme dressing.

export const THEME_ORDER = ['oldHalls', 'floodedCells', 'boneCrypt', 'emberForge'];

export const THEMES = Object.freeze({
  oldHalls: {
    id: 'oldHalls',
    name: 'Old Halls',
    stoneTint: 0xb9b6ae,
    floorTint: 0xffffff,
    ambientTint: 0xffffff,
    flameTint: 0xffa54b,
    coldTint: 0x3f7dff,
    fog: null,
  },
  floodedCells: {
    id: 'floodedCells',
    name: 'Flooded Cells',
    stoneTint: 0x9fb2c2,
    floorTint: 0xb8c6d4,
    ambientTint: 0xd8e6ff,
    flameTint: 0xff9340,
    coldTint: 0x4f9cff,
    fog: null,
  },
  boneCrypt: {
    id: 'boneCrypt',
    name: 'Bone Crypt',
    stoneTint: 0xb8b6a4,
    floorTint: 0xc8c3b0,
    ambientTint: 0xc8ddd2,
    flameTint: 0xf0b25a,
    coldTint: 0x6fd0b8,
    fog: null,
  },
  emberForge: {
    id: 'emberForge',
    name: 'Ember Forge',
    stoneTint: 0xa8968a,
    floorTint: 0xb8a696,
    ambientTint: 0xffd2b0,
    flameTint: 0xff7a2a,
    coldTint: 0xffb060,
    fog: null,
  },
});

export function themeKeyForDepth(depth) {
  const d = Math.max(1, Math.floor(depth));
  if (d <= 2) return 'oldHalls';
  const cycleIndex = Math.floor((d - 3) / 3);
  return THEME_ORDER[(cycleIndex + 1) % THEME_ORDER.length];
}

export function themeForDepth(depth) {
  const d = Math.max(1, Math.floor(depth));
  const key = themeKeyForDepth(d);
  const theme = THEMES[key];
  const decayCycle = d <= 2 ? 0 : Math.floor((d - 3) / 12);
  return {
    ...theme,
    depth: d,
    cycle: decayCycle,
    darker: Math.min(0.35, decayCycle * 0.07),
    colder: Math.min(0.3, decayCycle * 0.06),
    crowded: Math.min(0.5, decayCycle * 0.1),
  };
}
