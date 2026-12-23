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
    id: 'pointy-end',
    name: 'Pointy End',
    pays: 'stamina',
    cost: 8,
    cooldown: 3,
    times: [0.1, 0.22, 0.2],
    shape: { kind: 'dash', distance: 3, width: 0.5, speed: 14 },
    effects: [{ kind: 'damage', type: 'sharp', base: 6, stat: 'brawn', scale: 2 }],
  }),
  skill({
    id: 'walk-it-off',
    name: 'Walk It Off',
    pays: 'mp',
    cost: 10,
    cooldown: 12,
    times: [0.4, 0, 0.1],
    rooted: true,
    shape: { kind: 'self' },
    hits: 'self',
    effects: [{ kind: 'heal', amount: 24, seconds: 4 }],
  }),
  skill({
    id: 'localized-weather',
    name: 'Localized Weather',
    pays: 'mp',
    cost: 8,
    cooldown: 10,
    times: [0.35, 0, 0.15],
    rooted: true,
    shape: { kind: 'circle', radius: 2.5, range: 7, duration: 6, tick: 0.5 },
    hits: 'all',
    effects: [{ kind: 'status', id: 'soaked', seconds: 2 }],
  }),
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
    id: 'cleave-allegedly',
    name: 'Cleave, Allegedly',
    pays: 'stamina',
    cost: 12,
    cooldown: 5,
    times: [0.22, 0.14, 0.35],
    shape: { kind: 'arc', range: 2.2, arcHalf: Math.PI * 0.8 },
    effects: [
      { kind: 'damage', type: 'sharp', base: 6, stat: 'brawn', scale: 2.4 },
      { kind: 'knockback', force: 6 },
    ],
  }),
  skill({
    id: 'summon-anvil',
    name: 'Summon Anvil',
    pays: 'stamina',
    cost: 16,
    cooldown: 14,
    times: [0.3, 0, 0.3],
    shape: { kind: 'circle', radius: 1.6, range: 7, delay: 1 },
    effects: [
      { kind: 'damage', type: 'blunt', base: 10, stat: 'brawn', scale: 4 },
      { kind: 'status', id: 'stunned', seconds: 2 },
    ],
  }),
  skill({
    id: 'shield-bash-no-shield',
    name: 'Shield Bash, No Shield',
    pays: 'stamina',
    cost: 10,
    cooldown: 6,
    times: [0.08, 0.18, 0.25],
    shape: { kind: 'dash', distance: 1.8, width: 0.7, speed: 12 },
    heavy: true,
    effects: [
      { kind: 'damage', type: 'blunt', base: 4, stat: 'grit', scale: 1.6 },
      { kind: 'status', id: 'stunned', seconds: 1 },
    ],
  }),
  skill({
    id: 'tectonic-stomp',
    name: 'Tectonic Stomp',
    pays: 'stamina',
    cost: 14,
    cooldown: 10,
    times: [0.35, 0.1, 0.4],
    shape: { kind: 'circle', radius: 2.8, range: 0 },
    effects: [
      { kind: 'damage', type: 'blunt', base: 6, stat: 'grit', scale: 2.4 },
      { kind: 'knockback', force: 5 },
      { kind: 'interrupt' },
    ],
  }),
  skill({
    id: 'cheap-shot',
    name: 'Cheap Shot',
    pays: 'stamina',
    cost: 6,
    cooldown: 4,
    times: [0.06, 0.08, 0.16],
    shape: { kind: 'arc', range: 1.5, arcHalf: Math.PI * 0.2 },
    effects: [
      { kind: 'damage', type: 'sharp', base: 4, stat: 'reflex', scale: 1.6, behind: 1.5 },
      { kind: 'status', id: 'bleeding', seconds: 5 },
    ],
  }),
  skill({
    id: 'phase-step',
    name: 'Phase Step',
    pays: 'mp',
    cost: 8,
    cooldown: 6,
    times: [0.05, 0, 0.1],
    shape: { kind: 'blink', distance: 5 },
    hits: 'self',
    effects: [],
  }),
  skill({
    id: 'budget-fireball',
    name: 'Budget Fireball',
    pays: 'mp',
    cost: 10,
    cooldown: 4,
    times: [0.35, 0, 0.2],
    rooted: true,
    shape: { kind: 'projectile', speed: 12, range: 9, radius: 0.25, burst: 1.6 },
    effects: [
      { kind: 'damage', type: 'fire', base: 6, stat: 'smarts', scale: 2.4 },
      { kind: 'status', id: 'burning', seconds: 4 },
    ],
  }),
  skill({
    id: 'secondhand-lightning',
    name: 'Secondhand Lightning',
    pays: 'mp',
    cost: 14,
    cooldown: 7,
    times: [0.3, 0, 0.25],
    rooted: true,
    shape: { kind: 'chain', range: 8, jumps: 2, jumpRange: 4 },
    effects: [{ kind: 'damage', type: 'shock', base: 6, stat: 'smarts', scale: 2.8 }],
  }),
  skill({
    id: 'strongly-worded-curse',
    name: 'Strongly Worded Curse',
    pays: 'mp',
    cost: 9,
    cooldown: 6,
    times: [0.3, 0, 0.2],
    rooted: true,
    shape: { kind: 'cone', range: 4.5, arcHalf: Math.PI * 0.22 },
    effects: [
      { kind: 'damage', type: 'emotional', base: 4, stat: 'charm', scale: 2.4 },
      { kind: 'status', id: 'demoralized', seconds: 6 },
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

/** How a contestant comes to know each skill: at a level, or with a stat at a value. */
export const LEARNED = deepFreeze({
  'pointy-end': { level: 1 },
  'walk-it-off': { level: 1 },
  'localized-weather': { level: 2 },
  'make-a-scene': { level: 4 },
  'cleave-allegedly': { stat: 'brawn', at: 8 },
  'summon-anvil': { stat: 'brawn', at: 12 },
  'shield-bash-no-shield': { stat: 'grit', at: 8 },
  'tectonic-stomp': { stat: 'grit', at: 12 },
  'cheap-shot': { stat: 'reflex', at: 8 },
  'phase-step': { stat: 'reflex', at: 12 },
  'budget-fireball': { stat: 'smarts', at: 8 },
  'secondhand-lightning': { stat: 'smarts', at: 12 },
  'strongly-worded-curse': { stat: 'charm', at: 8 },
  'vote-of-confidence': { stat: 'charm', at: 12 },
});

/** The record with this id, or null. */
export function skillById(id) {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
}
