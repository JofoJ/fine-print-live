// The show's skills: attack records, as attacks.js describes them, by id. The
// records are frozen. The catalogue itself is not, so a test can add its own.

import { deepFreeze } from '../core/freeze.js';

function skill({ times: [windup, active, recovery], ...fields }) {
  return deepFreeze({
    windup, active, recovery, rooted: false, hits: 'foes', heavy: false, hitPause: 0, shake: 0, ...fields,
  });
}

const RECORDS = [
  skill({
    id: 'make-a-scene',
    name: 'Make a Scene',
    pays: 'stamina',
    cost: 12,
    cooldown: 9,
    times: [0.15, 0.1, 0.3],
    shape: { kind: 'circle', radius: 3, range: 0 },
    // The interrupt is last: a skeleton whose wind-up is gone would block the damage.
    effects: [
      { kind: 'damage', type: 'emotional', base: 2, stat: 'charm', scale: 0.8 },
      { kind: 'status', id: 'demoralized', seconds: 5 },
      { kind: 'interrupt' },
    ],
  }),
  skill({
    id: 'vote-of-confidence',
    name: 'Vote of Confidence',
    pays: 'mp',
    cost: 12,
    cooldown: 20,
    times: [0.25, 0, 0.1],
    rooted: true,
    shape: { kind: 'self' },
    hits: 'self',
    effects: [{ kind: 'status', id: 'hyped', seconds: 8 }],
  }),
];

export const SKILLS = Object.fromEntries(RECORDS.map((record) => [record.id, record]));

/** The record with this id, or null. */
export function skillById(id) {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
}
