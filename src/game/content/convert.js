// The rules that turn the main game's turn-based effects into real-time ones.
// An effect's `to` is 'target' or 'self', and its times are in seconds.

export const TURN_SECONDS = 3;
export const HASTE_SECONDS = 5; // a full gauge given to yourself or an ally
export const SLOW_SECONDS = 10; // a full gauge taken from an enemy
export const RECOVERY_SECONDS = 1; // a full gauge taken from yourself
export const SLOW_PACE = 0.6;
export const DODGE_POINTS_PER_STAMINA = 4;
export const PULL_REACH = 7; // metres a pull can drag someone
export const SHOVE_FORCE = 10; // metres a second, soon slowed: about a metre and a half

/** To three places, so that 2 × 3 × 0.35 is 2.1. */
const seconds = (value) => Math.round(value * 1000) / 1000;

function gauge({ amount, on }) {
  if (amount > 0) return { kind: 'hasten', seconds: seconds(amount * HASTE_SECONDS), to: on };
  if (on === 'self') return { kind: 'recovery', seconds: seconds(-amount * RECOVERY_SECONDS) };
  return { kind: 'slow', seconds: seconds(-amount * SLOW_SECONDS), to: on };
}

/** By the main game's kind: the fields it may carry besides `kind`, and the live effect. */
const CONVERSIONS = {
  damage: {
    fields: ['type', 'power', 'stat', 'crit'],
    convert: ({ type, power, stat, crit }) => ({ kind: 'damage', type, power, stat, ...(crit && { crit }) }),
  },
  status: {
    fields: ['status', 'turns', 'chance', 'on'],
    convert: ({ status, turns, chance, on }) => ({ kind: 'status', id: status, seconds: seconds(turns * TURN_SECONDS * chance), to: on }),
  },
  heal: { fields: ['power', 'stat'], convert: ({ power, stat = 'smarts' }) => ({ kind: 'heal', power, stat, seconds: 0 }) },
  gauge: { fields: ['amount', 'on'], convert: gauge },
  cleanse: { fields: ['on'], convert: ({ on = 'target' }) => ({ kind: 'cleanse', to: on }) },
  strip: { fields: [], convert: () => ({ kind: 'strip', to: 'target' }) },
  revive: { fields: ['hpPct'], convert: ({ hpPct }) => ({ kind: 'revive', share: hpPct }) },
  row: { fields: ['to'], convert: ({ to }) => (to === 'front' ? { kind: 'pull', reach: PULL_REACH } : { kind: 'shove', force: SHOVE_FORCE }) },
  steal: { fields: [], convert: () => ({ kind: 'steal' }) },
  // Live's costs in MP and Stamina are about twice the main game's.
  restore: {
    fields: ['mp', 'sp', 'hpPct'],
    convert: ({ mp = 0, sp = 0, hpPct = 0 }) => ({ kind: 'restore', mp: mp * 2, stamina: sp * 2, hp: hpPct }),
  },
};

export const CONVERTED_KINDS = Object.freeze(Object.keys(CONVERSIONS));

/** The live effects for a main game skill's effects, one each. Throws on a kind or a field it does not know. */
export function convertEffects(effects) {
  return effects.map((effect) => {
    if (!Object.hasOwn(CONVERSIONS, effect.kind)) throw new Error(`no live rule for the effect kind ${effect.kind}`);
    const { fields, convert } = CONVERSIONS[effect.kind];
    const unknown = Object.keys(effect).filter((key) => key !== 'kind' && !fields.includes(key));
    if (unknown.length) throw new Error(`no live rule for ${unknown.join(', ')} on a ${effect.kind} effect`);
    return convert(effect);
  });
}
