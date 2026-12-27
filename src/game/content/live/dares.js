// What a sponsor may dare a contestant to do in a season's fight. A dare is taken by doing it.
//
// How each is judged is its `kind`:
//   count    `need` of what it `counts`, and with `within`, all of them in so many seconds
//   last     `need` seconds without what it `counts`
//   abstain  the room cleared without what it `counts`
//   finish   the room cleared by somebody at `below` that share of their Health or less, or at `above` it or more
// `asks` is what there has to be for it to be made at all, by the names `factsOf` in dares.js gives.
// `pays` is { kind: 'encore' | 'first_aid', amount }, { kind: 'gold' } or { kind: 'favor' }: the
// sponsor's next three Addenda come a rarity up.

const dare = (id, sponsor, text, kind, more) => [id, Object.freeze({
  id, sponsor, text, kind, counts: null, need: 1, within: null, below: null, above: null, ...more, asks: Object.freeze(more.asks ?? []), pays: Object.freeze(more.pays),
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
  dare('dose', 'grubb', 'Drink a potion', 'count', { counts: 'potion', asks: ['potion', 'hurting'], pays: { kind: 'favor' } }),
  dare('ailing', 'grubb', 'Beat 2 that have an ailment', 'count', { counts: 'ailing', need: 2, asks: ['crowd', 'ailments'], pays: { kind: 'encore', amount: 0.5 } }),
  dare('thorough', 'ossuary', 'Land 2 overkills', 'count', { counts: 'overkill', need: 2, asks: ['crowd'], pays: { kind: 'gold' } }),
  dare('spree', 'ossuary', 'Beat 3 within 8 seconds', 'count', { counts: 'kill', need: 3, within: 8, asks: ['many'], pays: { kind: 'encore', amount: 0.5 } }),
  dare('volume', 'unit_7', 'Use 3 skills', 'count', { counts: 'skill', need: 3, asks: ['skills'], pays: { kind: 'encore', amount: 0.5 } }),
  dare('expedite', 'unit_7', 'Use an item', 'count', { counts: 'item', asks: ['item'], pays: { kind: 'favor' } }),
  dare('solvent', 'murn', 'Win at 3/4 Health or more', 'finish', { above: 0.75, asks: ['attackers', 'whole'], pays: { kind: 'gold' } }),
  dare('thrifty', 'murn', 'Win without an item', 'abstain', { counts: 'item', asks: ['item'], pays: { kind: 'gold' } }),
]));

/** Seconds into a fight at which it is made. */
export const DARED_AFTER = 2;
/** The gold one pays, by floor. */
export const DARE_GOLD = Object.freeze({ 1: 40, 2: 80, 3: 120 });
