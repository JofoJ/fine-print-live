// The real-time half of each live skill, by the main game's id. A skill with no
// entry here is not live. index.js joins these to the copied records.
//
// An entry, with defaults in brackets: cost, cooldown, times: [windup, active,
// recovery], shape, rooted [false], hits ['foes'], heavy [false], hitPause [0],
// shake [0], extras [[]], seconds [{}], healSeconds [0], share [1],
// strikes [null], needs [null], behind [null].
//   extras   Live's own effects (knockback, interrupt), put after the damage
//   seconds  replaces a status's time by id, where the rule plays badly
//   share    multiplies every power, for a patch that lands several times
//   behind   goes on the first damage effect

export const LIVE_SKILLS = {
  stapler: {
    cost: 8,
    cooldown: 3,
    times: [0.1, 0.22, 0.2],
    shape: { kind: 'dash', distance: 3, width: 0.5, speed: 14 },
  },
  walk_it_off: {
    cost: 10,
    cooldown: 12,
    times: [0.4, 0, 0.1],
    rooted: true,
    shape: { kind: 'circle', radius: 4, range: 0 },
    hits: 'allies',
    healSeconds: 4,
  },
  localized_weather: {
    cost: 8,
    cooldown: 10,
    times: [0.35, 0, 0.15],
    rooted: true,
    shape: { kind: 'circle', radius: 2.5, range: 7, duration: 6, tick: 0.5 },
  },
  make_a_scene: {
    cost: 12,
    cooldown: 9,
    times: [0.15, 0.1, 0.3],
    shape: { kind: 'circle', radius: 3, range: 0 },
    extras: [{ kind: 'interrupt' }],
  },
  cleave_allegedly: {
    cost: 12,
    cooldown: 5,
    times: [0.22, 0.14, 0.35],
    shape: { kind: 'arc', range: 2.2, arcHalf: Math.PI * 0.8 },
    extras: [{ kind: 'knockback', force: 6 }],
  },
  filing_cabinet: {
    cost: 16,
    cooldown: 14,
    times: [0.3, 0, 0.3],
    shape: { kind: 'circle', radius: 1.6, range: 7, delay: 1 },
  },
  shield_bash: {
    cost: 10,
    cooldown: 6,
    times: [0.08, 0.18, 0.25],
    shape: { kind: 'dash', distance: 1.8, width: 0.7, speed: 12 },
    heavy: true,
  },
  tectonic_stomp: {
    cost: 14,
    cooldown: 10,
    times: [0.35, 0.1, 0.4],
    shape: { kind: 'circle', radius: 2.8, range: 0 },
    extras: [{ kind: 'knockback', force: 5 }, { kind: 'interrupt' }],
  },
  cheap_shot: {
    cost: 6,
    cooldown: 4,
    times: [0.06, 0.08, 0.16],
    shape: { kind: 'arc', range: 1.5, arcHalf: Math.PI * 0.2 },
    behind: 1.5,
  },
  phase_step: {
    cost: 8,
    cooldown: 6,
    times: [0.05, 0, 0.1],
    shape: { kind: 'blink', distance: 5 },
    hits: 'self',
  },
  hot_coffee: {
    cost: 10,
    cooldown: 4,
    times: [0.35, 0, 0.2],
    rooted: true,
    shape: { kind: 'projectile', speed: 12, range: 9, radius: 0.25, burst: 1.6 },
  },
  extension_cord: {
    cost: 14,
    cooldown: 7,
    times: [0.3, 0, 0.25],
    rooted: true,
    shape: { kind: 'chain', range: 8, jumps: 2, jumpRange: 4 },
  },
  strongly_worded: {
    cost: 9,
    cooldown: 6,
    times: [0.3, 0, 0.2],
    rooted: true,
    shape: { kind: 'cone', range: 4.5, arcHalf: Math.PI * 0.22 },
  },
  vote_of_confidence: {
    cost: 12,
    cooldown: 20,
    times: [0.25, 0, 0.1],
    rooted: true,
    shape: { kind: 'circle', radius: 4, range: 0 },
    hits: 'allies',
  },
};
