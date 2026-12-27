// What a sponsor may dare a contestant to do in a season's fight. A dare is taken by doing it.
//
// How each is judged is its `kind`:
//   count    `need` of what it `counts`, and with `within`, all of them in so many seconds
//   last     `need` seconds without what it `counts`
//   abstain  the room cleared without what it `counts`
//   finish   the room cleared by somebody at `below` that share of their Health, or less
// `asks` is what there has to be for it to be made at all, by the names `factsOf` in dares.js gives.
// `pays` is { kind: 'encore' | 'first_aid', amount }, { kind: 'gold' } or { kind: 'favor' }: the
// sponsor's next three Addenda come a rarity up.

const dare = (id, sponsor, text, kind, more) => [id, Object.freeze({
  id, sponsor, text, kind, counts: null, need: 1, within: null, below: null, ...more, asks: Object.freeze(more.asks ?? []), pays: Object.freeze(more.pays),
})];

export const DARES = Object.freeze(Object.fromEntries([
  dare('dodge', 'vex', 'Dodge through 2 attacks', 'count', { counts: 'evaded', need: 2, asks: ['attackers'], pays: { kind: 'encore', amount: 0.5 } }),
  dare('untouched', 'vex', 'Take no hit for 10 seconds', 'last', { counts: 'hurt', need: 10, asks: ['attackers', 'crowd'], pays: { kind: 'gold' } }),
  dare('trap', 'vex', 'Beat one with a trap', 'count', { counts: 'trapped', asks: ['traps'], pays: { kind: 'gold' } }),
  dare('combos', 'duchess', 'Set off 2 combos', 'count', { counts: 'combo', need: 2, asks: ['combined'], pays: { kind: 'encore', amount: 0.5 } }),
  dare('double', 'duchess', 'Beat 2 within 3 seconds', 'count', { counts: 'kill', need: 2, within: 3, asks: ['crowd'], pays: { kind: 'gold' } }),
  dare('overkill', 'brazen_choir', 'Land an overkill', 'count', { counts: 'overkill', pays: { kind: 'gold' } }),
  dare('bare_hands', 'brazen_choir', 'Win without a skill', 'abstain', { counts: 'skill', asks: ['skills'], pays: { kind: 'favor' } }),
  dare('brink', 'kindly_void', 'Win at half Health or less', 'finish', { below: 0.5, pays: { kind: 'first_aid', amount: 0.15 } }),
  dare('dry', 'kindly_void', 'Win without a potion', 'abstain', { counts: 'potion', asks: ['potion', 'hurting'], pays: { kind: 'favor' } }),
]));

/** Seconds into a fight at which it is made. */
export const DARED_AFTER = 2;
/** The gold one pays, before the safe room and after it. */
export const DARE_GOLD = Object.freeze({ early: 40, late: 80 });
