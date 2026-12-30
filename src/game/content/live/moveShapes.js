// The shapes a monster's move may have, by short names, for the tables of live monsters.

export const line = (length, width, more) => ({ kind: 'line', length, width, ...more });
export const arc = (range, arcHalf) => ({ kind: 'arc', range, arcHalf });
export const cone = (range, arcHalf) => ({ kind: 'cone', range, arcHalf });
export const around = (radius) => ({ kind: 'circle', range: 0, radius });
export const circle = (range, radius, more) => ({ kind: 'circle', range, radius, ...more });
export const wave = (radius, speed, width, more) => ({ kind: 'wave', radius, speed, width, ...more });
export const bolt = (speed, range, radius, burst, more) => ({ kind: 'projectile', speed, range, radius, burst, ...more });
/** Runs at its foe in a straight line. */
export const charge = (distance, width, speed, more) => ({ kind: 'charge', distance, width, speed, ...more });
/** Goes to one of its own and does its effects to it. */
export const aid = (range, more) => ({ kind: 'aid', range, ...more });

/** Everything from `inner` to `outer` metres off is hit, and within `inner` is safe. */
export const ring = (inner, outer, more) => ({ kind: 'circle', range: 0, radius: outer, inner, ...more });
/** Runs once round a circle that its foe stands on the far side of, between `least` and `most` metres in radius. */
export const loop = (least, most, width, speed, more) => ({ kind: 'loop', least, most, width, speed, ...more });
/** Runs round itself `turns` times, wider each time, from `least` to `most` metres out, and is `dizzy` for so many seconds after it. */
export const whirl = (least, most, width, speed, turns, dizzy) => ({ kind: 'whirl', least, most, width, speed, turns, dizzy });
/** Goes `legs` straight ways one after another, each past where its foe stood as the first was drawn: noStrings.js. */
export const dance = (legs, length, width, speed) => ({ kind: 'dance', legs, length, width, speed });
/** Strips out of itself, one for each of `angles`, that turn at `turn` radians a second for `seconds`. */
export const sweep = (length, width, turn, seconds, more) => ({ kind: 'sweep', length, width, turn, seconds, angles: [0], ...more });
/** Circles on a square grid that land in turn: the even ones, then the odd ones, `beats` times in all. */
export const lattice = (cells, step, radius, more) => ({ kind: 'lattice', range: 20, cells, step, radius, ...more });
/** Sends in the next of its `acts`, a list of kinds each, while fewer than `most` of those it sent still stand. */
export const summon = (acts, times, most) => ({ kind: 'summon', acts, times, most });
/** Takes possession of a lot of the room: see possession.js. */
export const claim = () => ({ kind: 'claim' });
/** Puts out a lamp within `range`, or with `all` every one of its room: see gardeners.js. */
export const dim = (range, more) => ({ kind: 'dim', range, ...more });
/** Sets something moving that hurts to touch: see hazards.js. */
export const hazard = (path, more) => ({ kind: 'hazard', path, ...more });
