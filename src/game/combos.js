// The eight combos: damage of one type landing on a combatant with one status.
// This is the table; CombatSystem.hurt does what each one does besides.

export const COMBOS = Object.freeze([
  { id: 'conducted', name: 'Conducted', type: 'shock', on: 'soaked', factor: 1.5 },
  { id: 'steamed', name: 'Steamed', type: 'fire', on: 'soaked', factor: 0.75 },
  { id: 'flare_up', name: 'Flare-Up', type: 'fire', on: 'poisoned', factor: 1.4 },
  { id: 'reopened', name: 'Reopened', type: 'sharp', on: 'bleeding', factor: 1.3 },
  { id: 'kicked_while_down', name: 'Kicked While Down', type: 'blunt', on: 'stunned', factor: 1.5 },
  { id: 'piling_on', name: 'Piling On', type: 'emotional', on: 'demoralized', factor: 1.3 },
  { id: 'infected', name: 'Infected', type: 'toxic', on: 'bleeding', factor: 1 },
  { id: 'overdose', name: 'Overdose', type: 'toxic', on: 'poisoned', factor: 1.3 },
].map(Object.freeze));

/** The first combo this damage type sets off on this target, or null. */
export function comboFor(type, target) {
  return COMBOS.find((combo) => combo.type === type && Object.hasOwn(target.statuses, combo.on)) ?? null;
}
