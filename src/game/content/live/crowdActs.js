// What the crowd of a season may send into a fight, once it has voted. `text` says what it is, on
// the doors, and `cry` what is called out as it lands. `does` is one thing done as it lands, and `house` the rules it
// changes for `seconds`, which `houseOf` lays over those of the fine print.

const act = (id, side, name, text, cry, { does = null, house = null, seconds = 0, clashes = [], dark = false }) => [id, Object.freeze({
  id, side, name, text, cry, does: does && Object.freeze(does), house: house && Object.freeze(house), seconds, clashes: Object.freeze(clashes), dark,
})];

/**
 * `clashes` has the clauses that make nonsense of one, and `dark` says that a dark room does. Trouble always pays:
 * in monsters that are worth something, in gold, or in highlights that count double.
 */
export const CROWD_ACTS = Object.freeze(Object.fromEntries([
  act('potion', 'help', 'A Healing Potion', 'A Healing Potion is thrown in', 'A potion from the crowd', { does: { kind: 'item', itemId: 'healing_potion' }, clashes: ['no_refunds'] }),
  act('lightning', 'help', 'Lightning', 'Lightning hits every monster', 'Lightning from the crowd', { does: { kind: 'strike', type: 'shock', share: 0.25 } }),
  act('jeers', 'help', 'Jeers', 'Every monster is Demoralized', 'The crowd boos them', { does: { kind: 'status', id: 'demoralized', seconds: 6 } }),
  act('applause', 'help', 'Applause', 'Your Encore fills by half', 'The crowd is on its feet', { does: { kind: 'encore', amount: 0.5 } }),
  act('walk_ons', 'trouble', 'Walk-Ons', 'Two more monsters, and both pay', 'Two more walk on', { does: { kind: 'guests', count: 2 }, clashes: ['guests'] }),
  act('blackout', 'trouble', 'Blackout', 'Lights out for 10 seconds. Highlights count double', 'Lights out', {
    house: { dark: true, watched: 2 }, seconds: 10, clashes: ['lights_out'], dark: true,
  }),
  act('crowd_favorite', 'trouble', 'Crowd Favorite', 'One monster has half as much Health again, and drops gold', 'The crowd has a favorite', {
    does: { kind: 'favorite', health: 1.5, gold: { 1: 30, 2: 60, 3: 90 } },
  }),
  act('spilled_drinks', 'trouble', 'Spilled Drinks', 'A wet floor for 10 seconds. Highlights count double', 'The crowd spills its drinks', {
    house: { soaked: true, watched: 2 }, seconds: 10, clashes: ['wet_floor'],
  }),
]));

/** Seconds into a fight at which it lands: long enough to be told. */
export const LANDS_AFTER = 3;
