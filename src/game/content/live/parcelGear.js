// What the copied Parcels do not say: the chance that one holds gear, and how rare it is.
// The numbers are the main game's.

export const PARCEL_GEAR = {
  crumpled: { chance: 0.1, rarity: { common: 100 } },
  standard: { chance: 0.35, rarity: { common: 80, uncommon: 20 } },
  priority: { chance: 0.6, rarity: { common: 40, uncommon: 50, rare: 10 } },
  express: { chance: 1, rarity: { uncommon: 60, rare: 40 } },
  certified: { chance: 1, rarity: { rare: 80, epic: 20 } },
  notarized: { chance: 1, rarity: { rare: 40, epic: 60 } },
};
