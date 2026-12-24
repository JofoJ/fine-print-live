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
    id: 'stapler',
    name: 'Pointy End',
    pays: 'stamina',
    cost: 8,
    cooldown: 3,
    times: [0.1, 0.22, 0.2],
    shape: { kind: 'dash', distance: 3, width: 0.5, speed: 14 },
    effects: [{ kind: 'damage', type: 'sharp', amount: 16 }],
  }),
  skill({
    id: 'walk_it_off',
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
    id: 'localized_weather',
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
    id: 'make_a_scene',
    name: 'Make a Scene',
    pays: 'stamina',
    cost: 12,
    cooldown: 9,
    times: [0.15, 0.1, 0.3],
    shape: { kind: 'circle', radius: 3, range: 0 },
    effects: [
      { kind: 'damage', type: 'emotional', amount: 6 },
      { kind: 'status', id: 'demoralized', seconds: 5 },
      { kind: 'interrupt' },
    ],
  }),
  skill({
    id: 'cleave_allegedly',
    name: 'Cleave, Allegedly',
    pays: 'stamina',
    cost: 12,
    cooldown: 5,
    times: [0.22, 0.14, 0.35],
    shape: { kind: 'arc', range: 2.2, arcHalf: Math.PI * 0.8 },
    effects: [
      { kind: 'damage', type: 'sharp', amount: 18 },
      { kind: 'knockback', force: 6 },
    ],
  }),
  skill({
    id: 'filing_cabinet',
    name: 'Summon Anvil',
    pays: 'stamina',
    cost: 16,
    cooldown: 14,
    times: [0.3, 0, 0.3],
    shape: { kind: 'circle', radius: 1.6, range: 7, delay: 1 },
    effects: [
      { kind: 'damage', type: 'blunt', amount: 30 },
      { kind: 'status', id: 'stunned', seconds: 2 },
    ],
  }),
  skill({
    id: 'shield_bash',
    name: 'Shield Bash, No Shield',
    pays: 'stamina',
    cost: 10,
    cooldown: 6,
    times: [0.08, 0.18, 0.25],
    shape: { kind: 'dash', distance: 1.8, width: 0.7, speed: 12 },
    heavy: true,
    effects: [
      { kind: 'damage', type: 'blunt', amount: 12 },
      { kind: 'status', id: 'stunned', seconds: 1 },
    ],
  }),
  skill({
    id: 'tectonic_stomp',
    name: 'Tectonic Stomp',
    pays: 'stamina',
    cost: 14,
    cooldown: 10,
    times: [0.35, 0.1, 0.4],
    shape: { kind: 'circle', radius: 2.8, range: 0 },
    effects: [
      { kind: 'damage', type: 'blunt', amount: 18 },
      { kind: 'knockback', force: 5 },
      { kind: 'interrupt' },
    ],
  }),
  skill({
    id: 'cheap_shot',
    name: 'Cheap Shot',
    pays: 'stamina',
    cost: 6,
    cooldown: 4,
    times: [0.06, 0.08, 0.16],
    shape: { kind: 'arc', range: 1.5, arcHalf: Math.PI * 0.2 },
    effects: [
      { kind: 'damage', type: 'sharp', amount: 12, behind: 1.5 },
      { kind: 'status', id: 'bleeding', seconds: 5 },
    ],
  }),
  skill({
    id: 'phase_step',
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
    id: 'hot_coffee',
    name: 'Budget Fireball',
    pays: 'mp',
    cost: 10,
    cooldown: 4,
    times: [0.35, 0, 0.2],
    rooted: true,
    shape: { kind: 'projectile', speed: 12, range: 9, radius: 0.25, burst: 1.6 },
    effects: [
      { kind: 'damage', type: 'fire', amount: 18 },
      { kind: 'status', id: 'burning', seconds: 4 },
    ],
  }),
  skill({
    id: 'extension_cord',
    name: 'Secondhand Lightning',
    pays: 'mp',
    cost: 14,
    cooldown: 7,
    times: [0.3, 0, 0.25],
    rooted: true,
    shape: { kind: 'chain', range: 8, jumps: 2, jumpRange: 4 },
    effects: [{ kind: 'damage', type: 'shock', amount: 20 }],
  }),
  skill({
    id: 'strongly_worded',
    name: 'Strongly Worded Curse',
    pays: 'mp',
    cost: 9,
    cooldown: 6,
    times: [0.3, 0, 0.2],
    rooted: true,
    shape: { kind: 'cone', range: 4.5, arcHalf: Math.PI * 0.22 },
    effects: [
      { kind: 'damage', type: 'emotional', amount: 16 },
      { kind: 'status', id: 'demoralized', seconds: 6 },
    ],
  }),
  skill({
    id: 'vote_of_confidence',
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
  'stapler': { level: 1 },
  'walk_it_off': { level: 1 },
  'localized_weather': { level: 2 },
  'make_a_scene': { level: 4 },
  'cleave_allegedly': { stat: 'brawn', at: 8 },
  'filing_cabinet': { stat: 'brawn', at: 12 },
  'shield_bash': { stat: 'grit', at: 8 },
  'tectonic_stomp': { stat: 'grit', at: 12 },
  'cheap_shot': { stat: 'reflex', at: 8 },
  'phase_step': { stat: 'reflex', at: 12 },
  'hot_coffee': { stat: 'smarts', at: 8 },
  'extension_cord': { stat: 'smarts', at: 12 },
  'strongly_worded': { stat: 'charm', at: 8 },
  'vote_of_confidence': { stat: 'charm', at: 12 },
});

/** The record with this id, or null. */
export function skillById(id) {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
}
