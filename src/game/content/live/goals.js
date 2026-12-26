// What a season's room may ask for besides being cleared. A goal is drawn with the contract, so the
// door says what it is. `brings` is the kind of monster that comes with it, first on the room's
// list: what that one does is its own traits, and no rule here asks for it by name. A goal
// with `seconds` is a clock instead: more come in for as long as it runs, and the room is over with it.

const goal = (id, name, text, objective, more = {}) => [id, Object.freeze({
  id, name, text, objective, brings: null, seconds: null, ...more, clashes: Object.freeze(more.clashes ?? []),
})];

/** `clashes` has the clauses that a goal makes nonsense of, or cruel. */
export const GOALS = Object.freeze(Object.fromEntries([
  goal('hold', 'Stand Your Ground', 'Last 30 seconds while more arrive', 'Last until the clock runs out', {
    seconds: 30, clashes: ['staggered', 'guests'],
  }),
  goal('courier', 'Stop the Courier', 'Beat it within its three stops, for a better reward', 'Stop the Courier before it leaves', {
    brings: 'courier', clashes: ['guests'],
  }),
  goal('revive', 'Nobody Quits', 'The fallen get up again until Perseverance is broken', 'Break Perseverance, or nobody stays down', {
    brings: 'perseverance', clashes: ['guests', 'staggered'],
  }),
]));

export const GOAL_IDS = Object.freeze(Object.keys(GOALS));
