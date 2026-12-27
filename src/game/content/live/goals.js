// What a season's room may ask for besides being cleared. A goal is drawn with the contract, so the
// door says what it is. `brings` is the kind of monster that comes with it on each floor, first on the room's
// list: what that one does is its own traits, and no rule here asks for it by name. A goal
// with `seconds` is a clock instead: more come in for as long as it runs, and the room is over with it.

const goal = (id, name, text, objective, more = {}) => [id, Object.freeze({
  id, name, text, objective, seconds: null, ...more, brings: more.brings ? Object.freeze(more.brings) : null, clashes: Object.freeze(more.clashes ?? []),
})];

/** `clashes` has the clauses that a goal makes nonsense of, or cruel. */
export const GOALS = Object.freeze(Object.fromEntries([
  goal('hold', 'Stand Your Ground', 'Last 30 seconds while more arrive', 'Last until the clock runs out', {
    seconds: 30, clashes: ['staggered', 'guests'],
  }),
  goal('courier', 'Stop the Courier', 'Beat it within its three stops, for a better reward', 'Stop the Courier before it leaves', {
    brings: { 1: 'courier', 2: 'cabin_courier', 3: 'midway_courier' }, clashes: ['guests'],
  }),
  goal('revive', 'Nobody Quits', 'The fallen get up again until the picture is broken', 'Break the picture, or nobody stays down', {
    brings: { 1: 'perseverance', 2: 'captains_portrait', 3: 'grand_prize' }, clashes: ['guests', 'staggered'],
  }),
]));

export const GOAL_IDS = Object.freeze(Object.keys(GOALS));
