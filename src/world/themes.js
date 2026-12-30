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

/** Backstage of The Season: the show's own place, under its own lamps. Floor 8 is another place of that name. */
export const STAGE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'stage',
  name: 'Backstage',
  look: 'stage',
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

/** The library after closing: candles, green glass, and shelves that go on down. */
export const ARCHIVE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'archive',
  name: 'The Archive',
  look: 'archive',
  ambientTint: 0x86a08c,
  coldTint: 0x9affd0,
});

export const DEPARTURES_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'departures',
  name: 'Departures',
  look: 'departures',
  ambientTint: 0x8fa8c8,
  coldTint: 0x6fe8ff,
});

/** A city block at night, in sponsored rain: wet street, and every sign lit. */
export const BLOCKS_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'blocks',
  name: 'The Blocks',
  look: 'blocks',
  ambientTint: 0x7088c8,
  coldTint: 0xff5ac8,
});

export const ESTATE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'estate',
  name: 'The Gated Community',
  look: 'estate',
  ambientTint: 0xc0a888,
  coldTint: 0xc8a0ff,
});

/** What is behind the other seven: work lamps, dust, and whatever comes through the painted cloth. */
export const BACKSTAGE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'backstage',
  name: 'Backstage',
  look: 'backstage',
  ambientTint: 0x8c7c74,
  coldTint: 0xffc98a,
});

export const EVICTION_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'eviction',
  name: 'The Eviction',
  look: 'eviction',
  ambientTint: 0x9fb8c4,
  coldTint: 0xffc890,
});

/** A temple town under a little water: green light from above, and candles that do not mind. */
export const UNDERTOW_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'undertow',
  name: 'Undertow',
  look: 'undertow',
  ambientTint: 0x7fa89a,
  coldTint: 0x6fe0c8,
});

/** The show's own station: the planet's light from under the windows, and strips along the floor. */
export const LOW_ORBIT_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'low_orbit',
  name: 'Low Orbit',
  look: 'orbit',
  ambientTint: 0x9fb4d8,
  coldTint: 0xffb070,
});

/** The same town in late summer, three floors after it was to be empty. `ambientLate` is what the tint has come to once its towns are held. */
export const HOLDING_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'holding_over',
  name: 'Holding Over',
  look: 'holding',
  ambientTint: 0xcfc49a,
  ambientLate: 0x9a86b0,
  ambientScale: 1.35,
  coldTint: 0xffb46a,
});

/** The garden of a starship, by starlight through wet glass: dim and green, until a lamp is lit. */
export const GLASSHOUSE_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'glasshouse',
  name: 'The Glasshouse',
  look: 'glasshouse',
  ambientTint: 0x86b89c,
  coldTint: 0xffd27a,
});

/** A giant's kitchen in the last of the sun, with dinner on: warm, bright and dry. */
export const KITCHEN_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'giants_kitchen',
  name: 'The Giant\'s Kitchen',
  look: 'kitchen',
  ambientTint: 0xf6ead8,
  ambientScale: 1.2,
  coldTint: 0xa8ccff,
});

/** Lesser Haven at night, with two shows in it: `ambientTint` on the lanterns' side, and `ambientLate` on the ship's. */
export const BOOKED_THEME = Object.freeze({
  ...FLOOR_THEME,
  id: 'double_booked',
  name: 'Double Booked',
  look: 'booked',
  ambientTint: 0x9a8cb4,
  ambientLate: 0xb088c8,
  ambientScale: 1.15,
  coldTint: 0x4ae8dc,
});
