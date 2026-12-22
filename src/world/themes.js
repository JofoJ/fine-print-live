// Visual and gameplay themes by depth. T13 uses the metadata and old-hall
// rendering; T31 fills in the remaining theme dressing: stone/floor palettes,
// ambient shifts, flame tints, themed cold accents, and extra props.

export const THEME_ORDER = ['oldHalls', 'floodedCells', 'boneCrypt', 'emberForge'];

const EMPTY_DRESSING = Object.freeze({
  puddles: [0, 0],
  grates: [0, 0],
  bones: [0, 0],
  bonePiles: [0, 0],
  cobwebs: [0, 0],
  forgeBeds: [0, 0],
  rubble: [0, 0],
});

export const THEMES = Object.freeze({
  oldHalls: {
    id: 'oldHalls',
    name: 'Old Halls',
    stoneTint: 0xb9b6ae,
    floorTint: 0xffffff,
    capTint: 0x6d6a64,
    ambientTint: 0x8299c2,
    ambientScale: 1,
    flameTint: 0xffa54b,
    coldTint: 0x3f7dff,
    coldKind: 'rune',
    decal: 'rune',
    dressing: EMPTY_DRESSING,
    fog: null,
  },
  floodedCells: {
    id: 'floodedCells',
    name: 'Flooded Cells',
    stoneTint: 0xcfe0ee,
    floorTint: 0xbcd0e2,
    capTint: 0x9bb6ce,
    ambientTint: 0xb9d4ff,
    ambientScale: 0.93,
    flameTint: 0xff923e,
    coldTint: 0x4fa8ff,
    coldKind: 'moon',
    decal: 'moon',
    dressing: Object.freeze({
      puddles: [2, 3],
      grates: [1, 2],
      cobwebs: [0, 1],
    }),
    fog: null,
  },
  boneCrypt: {
    id: 'boneCrypt',
    name: 'Bone Crypt',
    stoneTint: 0xded9c2,
    floorTint: 0xcfc8b0,
    capTint: 0xa6a188,
    ambientTint: 0xb6dccd,
    ambientScale: 0.89,
    flameTint: 0xf0b45c,
    coldTint: 0x6fd6ba,
    coldKind: 'rune',
    decal: 'runeCrypt',
    dressing: Object.freeze({
      bones: [2, 3],
      bonePiles: [1, 2],
      cobwebs: [1, 1],
      rubble: [0, 1],
    }),
    fog: null,
  },
  emberForge: {
    id: 'emberForge',
    name: 'Ember Forge',
    stoneTint: 0xdcbca6,
    floorTint: 0xccae98,
    capTint: 0xa47e68,
    ambientTint: 0xffc79e,
    ambientScale: 0.86,
    flameTint: 0xff7a2a,
    coldTint: 0xffa040,
    coldKind: 'forge',
    decal: 'forge',
    dressing: Object.freeze({
      forgeBeds: [1, 2],
      grates: [1, 1],
      rubble: [1, 2],
      bones: [0, 1],
    }),
    fog: null,
  },
});

const MATERIAL_SUFFIX = Object.freeze({
  floodedCells: 'Flooded',
  boneCrypt: 'Crypt',
  emberForge: 'Forge',
});

export function themeKeyForDepth(depth) {
  const d = Math.max(1, Math.floor(depth));
  if (d <= 2) return 'oldHalls';
  const cycleIndex = Math.floor((d - 3) / 3);
  return THEME_ORDER[(cycleIndex + 1) % THEME_ORDER.length];
}

function decayedDressing(dressing, cycle) {
  const result = {};
  const entries = { ...EMPTY_DRESSING, ...(dressing ?? {}) };
  for (const [key, range] of Object.entries(entries)) {
    const [min, max] = Array.isArray(range) ? range : [0, 0];
    result[key] = [min, max > 0 ? max + Math.min(2, cycle) : 0];
  }
  return Object.freeze(result);
}

export function themeForDepth(depth) {
  const d = Math.max(1, Math.floor(depth));
  const key = themeKeyForDepth(d);
  const theme = THEMES[key];
  const decayCycle = d <= 2 ? 0 : Math.floor((d - 3) / 12);
  const ambientScale = Math.max(0.72, (theme.ambientScale ?? 1) - decayCycle * 0.025);
  return {
    ...theme,
    depth: d,
    cycle: decayCycle,
    darker: Math.min(0.35, decayCycle * 0.07),
    colder: Math.min(0.3, decayCycle * 0.06),
    crowded: Math.min(0.5, decayCycle * 0.1),
    ambientScale,
    dressing: decayedDressing(theme.dressing, decayCycle),
  };
}

/** Names of the static geometry materials used to dress a theme. */
export function themeMaterialNames(theme) {
  const id = typeof theme === 'string' ? theme : theme?.id;
  const suffix = MATERIAL_SUFFIX[id] ?? '';
  return {
    wall: `stoneWall${suffix}`,
    cap: `stoneLight${suffix}`,
    floor: `flagstone${suffix}`,
    rubble: [`stoneWall${suffix}`, 'stoneDark', `stoneLight${suffix}`],
  };
}

/** Floor-decal material and radius for a themed cold/forge accent. */
export function themeDecalFor(theme, kind = 'rune') {
  const id = typeof theme === 'string' ? theme : theme?.id;
  const decal = typeof theme === 'string' ? THEMES[id]?.decal : theme?.decal;
  if (kind === 'moon') return { material: 'moonPool', radius: 1.35 };
  if (kind === 'forge') return { material: 'forgePool', radius: 1.15 };
  if (decal === 'moon') return { material: 'moonPool', radius: 1.1 };
  if (decal === 'forge') return { material: 'forgePool', radius: 1.0 };
  if (decal === 'runeCrypt') return { material: 'runeCrypt', radius: 0.7 };
  return { material: 'rune', radius: 0.62 };
}
