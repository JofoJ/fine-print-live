// The real-time half of every class's skills, class by class: see skills.js for what an
// entry holds. A class's first two skills are all it has for its first seven levels, so
// between them they are its loop. Besides what skills.js lists, an entry may have:
//   does     what it does, in plain words, for its card
//   repeat   deals its damage this many times over, for strikes
//   merge    one damage effect of the powers of all of them
//   without  kinds of the copied effects that Live leaves out
//   onSelf   what does not damage goes to the caster
//   bonus    fields for each damage effect: against, each, finish, missing, release, crit
//   also     a second record that lands beside it: `at` the 'aim', the 'start', or its caster
//   trail    a record left behind on the floor, along a dash or where a projectile bursts

const HALF = Math.PI;

const damage = (type, power, stat, more = {}) => ({ kind: 'damage', type, power, stat, ...more });
const status = (id, seconds) => ({ kind: 'status', id, seconds, to: 'target' });
const onSelf = (id, seconds) => ({ kind: 'status', id, seconds, to: 'self' });
const knock = (force) => ({ kind: 'knockback', force });
const shove = (force) => ({ kind: 'shove', force });
const pull = (reach, gap) => ({ kind: 'pull', reach, ...(gap !== undefined && { gap }) });
const slow = (seconds) => ({ kind: 'slow', seconds, to: 'target' });
const rush = (seconds) => ({ kind: 'rush', seconds, to: 'self' });
const hasten = (seconds, when) => ({ kind: 'hasten', seconds, to: 'self', ...(when && { when }) });
const refund = { kind: 'refund', to: 'self', when: 'kill' };
const interrupt = { kind: 'interrupt' };
const give = (bars, when) => ({ kind: 'restore', hp: 0, mp: 0, sp: 0, ...bars, to: 'self', ...(when && { when }) });
const heal = (power, stat = 'smarts') => ({ kind: 'heal', power, stat, seconds: 0 });
const vow = (share, seconds) => ({ kind: 'vow', share, seconds });
const decoy = (count, seconds, spread = 0, power = 1.1) => ({
  kind: 'decoy', count, seconds, spread, to: 'self',
  burst: [damage('emotional', power, 'reflex'), knock(5), status('demoralized', 4)],
});

const round = (radius) => ({ kind: 'circle', radius, range: 0 });
const aura = (radius, duration, tick, blades = 0) => ({ kind: 'circle', radius, range: 0, duration, tick, follow: true, blades });
const SELF = { kind: 'self' };

const BOUNCER = {
  halt_mortal: {
    does: 'Drags everyone within 5 metres to you and hits them with whatever your Shield has soaked up.',
    cost: 10, cooldown: 6, times: [0.2, 0.1, 0.25], shape: round(5),
    share: 0.6, bonus: { release: 1 }, extras: [pull(7), interrupt], heavy: true, hitPause: 0.06, shake: 0.35,
  },
  ward_of_warding: {
    does: 'Shields you and allies near you for 5 seconds. Hits on your Shield are stored.',
    cost: 8, cooldown: 9, times: [0.1, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 5 },
  },
  stonewall: {
    does: 'A wide shove that lets out what your Shield has soaked up, and slows.',
    cost: 12, cooldown: 7, times: [0.2, 0.14, 0.3], shape: { kind: 'arc', range: 2.4, arcHalf: HALF * 0.5 },
    bonus: { release: 1.5 }, extras: [knock(9)], heavy: true, hitPause: 0.07, shake: 0.4,
  },
  stand_there: {
    does: 'Shields you for 4 seconds, and everyone near backs off, slowed.',
    cost: 10, cooldown: 11, times: [0.15, 0, 0.1], shape: SELF, hits: 'self', seconds: { shielded: 4 },
    also: { shape: round(3), effects: [shove(9), slow(3)] },
  },
  brief_petrify: {
    does: 'Turns everyone in front of you to stone for 2 seconds.',
    cost: 14, cooldown: 11, times: [0.3, 0.1, 0.25], shape: { kind: 'cone', range: 4, arcHalf: HALF * 0.25 },
    seconds: { stunned: 2 }, shake: 0.2,
  },
  indoor_earthquake: {
    does: 'A ring of broken floor that rolls out 6 metres, hurting and demoralizing.',
    cost: 18, cooldown: 12, times: [0.35, 0.1, 0.35], shape: { kind: 'wave', radius: 6.5, speed: 10, width: 0.9 },
    extras: [knock(5), interrupt], heavy: true, shake: 0.5,
  },
  bulwark: {
    does: 'Shields everyone near you, and four stones circle you, hitting whoever comes close.',
    cost: 16, cooldown: 16, times: [0.25, 0, 0.15], shape: round(4), hits: 'allies',
    also: { shape: aura(2.1, 6, 0.5, 4), effects: [damage('blunt', 0.35, 'brawn'), knock(3)] },
  },
  banish: {
    does: 'One enormous push. Lets out your stored hits and throws them across the room.',
    cost: 24, cooldown: 14, times: [0.4, 0.14, 0.3], shape: { kind: 'arc', range: 2.4, arcHalf: HALF * 0.3 },
    bonus: { release: 2 }, extras: [knock(26)], heavy: true, hitPause: 0.14, shake: 0.8,
  },
};

const SENTINEL = {
  barrier_bash: {
    does: 'Fires a wall of light that carries everyone along, with all your Shield has soaked up.',
    cost: 9, cooldown: 5, times: [0.2, 0, 0.25],
    shape: { kind: 'projectile', speed: 9, range: 6, radius: 1.1, burst: 0, pierce: true, wall: 2.4 },
    bonus: { release: 1.2 }, extras: [knock(9)], heavy: true, shake: 0.25,
  },
  attention_beacon: {
    does: 'Pulls everyone within 5 metres a step closer, and Shields you for 3 seconds.',
    cost: 9, cooldown: 8, times: [0.15, 0, 0.1], shape: round(5), extras: [pull(3), interrupt, onSelf('shielded', 3)],
  },
  personal_field: {
    does: 'Clears every ailment, Shields you for 6 seconds and pushes everyone off.',
    cost: 8, cooldown: 12, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', seconds: { shielded: 6 },
    also: { shape: round(2.6), effects: [shove(11)] },
  },
  kinetic_rebuke: {
    does: 'Gives back twice what your Shield has soaked up, to everyone in front.',
    cost: 12, cooldown: 7, times: [0.18, 0.12, 0.25], shape: { kind: 'cone', range: 4, arcHalf: HALF * 0.25 },
    bonus: { release: 2 }, extras: [knock(8)], heavy: true, hitPause: 0.08, shake: 0.45,
  },
  safe_passage: {
    does: 'Shields you and allies near you, and you run and recharge faster for 4 seconds.',
    cost: 12, cooldown: 20, times: [0.1, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 4 }, extras: [rush(4)],
  },
  repulsor_wave: {
    does: 'A ring of light that pushes the whole room back.',
    cost: 14, cooldown: 10, times: [0.25, 0, 0.25], shape: { kind: 'wave', radius: 7, speed: 13, width: 0.7 },
    extras: [knock(12), interrupt], shake: 0.3,
  },
  firm_redirect: {
    does: 'A beam that throws a whole line of them back, and slows them.',
    cost: 14, cooldown: 9, times: [0.25, 0, 0.2], shape: { kind: 'beam', range: 9, width: 1.1, pierce: true },
    without: ['shove'], extras: [damage('blunt', 1, 'grit', { release: 1 }), knock(18)], shake: 0.3,
  },
  stasis_field: {
    does: 'A dome on the floor for 6 seconds. Nothing in it moves quickly.',
    cost: 24, cooldown: 20, times: [0.4, 0, 0.2], shape: { kind: 'circle', radius: 3.6, range: 6, duration: 6, tick: 0.5 },
    extras: [damage('blunt', 0.2, 'grit')],
  },
};

const PILOT = {
  servo_punch: {
    does: 'A slow, long, very heavy punch.',
    cost: 9, cooldown: 3.5, times: [0.32, 0.12, 0.3], shape: { kind: 'arc', range: 2.1, arcHalf: HALF * 0.28 },
    bonus: { against: { slowed: 1.4 } }, extras: [knock(10)], heavy: true, hitPause: 0.12, shake: 0.55,
  },
  tractor_beam: {
    does: 'Drags everyone in a line up to you and leaves them slowed, ready for the punch. Your plating closes for 3 seconds.',
    cost: 8, cooldown: 5, times: [0.2, 0, 0.15], shape: { kind: 'beam', range: 9, width: 1.8, pierce: true },
    extras: [damage('blunt', 0.35, 'brawn'), pull(8), interrupt, onSelf('shielded', 3)],
  },
  proximity_alarm: {
    does: 'Three alarms go off round you as you walk, hurting and demoralizing.',
    cost: 12, cooldown: 10, times: [0.1, 0, 0.1], shape: aura(3, 2, 1), share: 0.5,
  },
  antigrav_lift: {
    does: 'Leap 6 metres. You land Shielded, and whoever you land on is pushed off and slowed.',
    cost: 10, cooldown: 10, times: [0.12, 0.45, 0.2], shape: { kind: 'leap', range: 6, radius: 2 }, hits: 'self',
    without: ['shove'], also: { shape: round(2.4), effects: [damage('blunt', 0.7, 'brawn'), knock(8), slow(3)] },
  },
  containment_foam: {
    does: 'A blob of foam that sets everyone it catches solid for 2 seconds.',
    cost: 14, cooldown: 10, times: [0.25, 0, 0.2],
    shape: { kind: 'projectile', speed: 10, range: 8, radius: 0.35, burst: 2 }, seconds: { stunned: 2 },
  },
  gravity_shove: {
    does: 'Turns gravity sideways for everyone in front of you.',
    cost: 13, cooldown: 8, times: [0.25, 0.1, 0.25], shape: { kind: 'cone', range: 4.5, arcHalf: HALF * 0.28 },
    without: ['shove'], extras: [knock(20)], heavy: true, shake: 0.5,
  },
  overclock: {
    does: 'For 7 seconds you hit harder, move faster and recharge twice as fast.',
    cost: 12, cooldown: 20, times: [0.15, 0, 0.1], shape: SELF, hits: 'self', seconds: { hyped: 7 }, extras: [rush(7)],
  },
  all_the_gravity: {
    does: 'Drags everyone near a spot into a pile, then drops all the gravity there is on it.',
    cost: 26, cooldown: 16, times: [0.4, 0, 0.3], shape: { kind: 'circle', radius: 2.6, range: 7, delay: 1.1 },
    seconds: { stunned: 2 }, heavy: true, hitPause: 0.16, shake: 1,
    also: { at: 'aim', shape: { kind: 'circle', radius: 5, range: 7, duration: 1, tick: 0.2 }, effects: [pull(1.6, 0.3)] },
  },
};

const RUNNER = {
  blink_strike: {
    does: 'Appear behind the nearest enemy and cut it. If it dies, this is ready again.',
    cost: 5, cooldown: 2.2, times: [0.04, 0, 0.12], shape: { kind: 'shadow', range: 6.5, miss: 3 },
    behind: 1.3, extras: [refund, onSelf('shielded', 1)], hitPause: 0.03,
  },
  wrong_dimension: {
    does: 'Pass straight through everyone in your way, leaving them hurt and slow. You come out Shielded.',
    cost: 6, cooldown: 3, times: [0.04, 0.2, 0.08], shape: { kind: 'dash', distance: 5, width: 1.2, speed: 34, through: true },
    extras: [onSelf('shielded', 2)],
  },
  fast_forward: {
    does: 'Two and a half seconds off every cooldown, then 4 seconds of running and recharging faster.',
    cost: 8, cooldown: 13, times: [0.05, 0, 0.05], shape: SELF, hits: 'self', extras: [rush(4)],
  },
  target_lock: {
    does: 'Appear behind one enemy, from further off, and mark it to take more damage.',
    cost: 8, cooldown: 5, times: [0.05, 0, 0.12], shape: { kind: 'shadow', range: 9, miss: 3 }, seconds: { flagged: 8 },
  },
  terminal_velocity: {
    does: 'Come down on them from a considerable height, and stun whoever is there.',
    cost: 10, cooldown: 7, times: [0.05, 0.35, 0.15], shape: { kind: 'leap', range: 7, radius: 2 },
    seconds: { stunned: 1.2 }, extras: [knock(5)], heavy: true, shake: 0.45, hitPause: 0.07,
  },
  everywhere_at_once: {
    does: 'Five strikes in half a second, each behind a different enemy.',
    cost: 14, cooldown: 9, times: [0.06, 0.56, 0.12], shape: { kind: 'shadow', range: 7 },
    repeat: 5, strikes: [0, 0.13, 0.26, 0.39, 0.52], hitPause: 0.02,
  },
  phase_blades: {
    does: 'Three blades circle you for 5 seconds. Run at people.',
    cost: 14, cooldown: 12, times: [0.08, 0, 0.08], shape: aura(1.8, 5, 0.4, 3), merge: true, share: 0.2, seconds: { bleeding: 3 },
  },
  arrives_yesterday: {
    does: 'Four cuts on one enemy, one from every side. If it dies, this is ready again.',
    cost: 22, cooldown: 12, times: [0.06, 0.4, 0.15], shape: { kind: 'shadow', range: 8, same: true },
    strikes: [0, 0.12, 0.24, 0.36], bonus: { finish: 1.5 }, extras: [refund], hitPause: 0.05, shake: 0.2,
  },
};

const REPO = {
  shadow_hand: {
    does: 'A long shadow that takes 5 gold and some Health from an enemy, for you, and drags it over.',
    cost: 6, cooldown: 3, times: [0.12, 0, 0.15], shape: { kind: 'beam', range: 7, width: 0.7 },
    extras: [pull(6), give({ share: 0.1 })],
  },
  shadowstep: {
    does: 'Step behind an enemy. Hits twice as hard, recharges the rest, and Shields you.',
    cost: 7, cooldown: 5, times: [0.05, 0, 0.15], shape: { kind: 'shadow', range: 7, miss: 4 }, behind: 1.6,
    extras: [status('stunned', 1.3), onSelf('shielded', 2)], hitPause: 0.05,
  },
  creeping_dread: {
    does: 'Something slow and dark that follows an enemy until it catches it.',
    cost: 11, cooldown: 6, times: [0.25, 0, 0.15],
    shape: { kind: 'projectile', speed: 5.5, range: 16, radius: 0.35, burst: 1.4, turn: 5 },
  },
  frontstab: {
    does: 'A lunge into whoever is ahead. Double damage to anyone stunned.',
    cost: 9, cooldown: 4, times: [0.08, 0.2, 0.15], shape: { kind: 'dash', distance: 3.5, width: 0.7, speed: 18 },
    bonus: { against: { stunned: 1.6 } }, seconds: { bleeding: 6 }, heavy: true, hitPause: 0.06, shake: 0.25,
  },
  unmask: {
    does: 'Takes away what protects them, and their courage, in front of everybody.',
    cost: 9, cooldown: 9, times: [0.2, 0, 0.15], shape: { kind: 'cone', range: 5, arcHalf: HALF * 0.25 },
    extras: [status('flagged', 6)],
  },
  arcane_mugging: {
    does: 'Knocks them senseless and takes 5 gold from each.',
    cost: 14, cooldown: 9, times: [0.15, 0.1, 0.2], shape: { kind: 'arc', range: 2.1, arcHalf: HALF * 0.4 },
    seconds: { stunned: 1.6 }, heavy: true, hitPause: 0.08, shake: 0.35,
  },
  vanishing_act: {
    does: 'You leave, quickly. What they are looking at now is not you, and it goes off.',
    cost: 12, cooldown: 15, times: [0.05, 0, 0.05], shape: SELF, hits: 'self',
    extras: [rush(5), { ...decoy(1, 4), burst: [damage('blunt', 1.4, 'brawn'), knock(8)] }],
  },
  daylight_robbery: {
    does: 'Appears behind two of them, one after the other, cuts both and takes the takings.',
    cost: 22, cooldown: 12, times: [0.08, 0.3, 0.15], shape: { kind: 'shadow', range: 8 }, strikes: [0, 0.25],
    behind: 1.4, extras: [refund], hitPause: 0.08, shake: 0.35,
  },
};

const COOK = {
  thousand_cuts: {
    does: 'Three quick chops. They bleed, and you eat: 4% of your Health. A combo takes a second off your cooldowns.',
    cost: 8, cooldown: 3.5, times: [0.08, 0.26, 0.12], shape: { kind: 'arc', range: 1.9, arcHalf: HALF * 0.35 },
    share: 0.36, repeat: 3, strikes: [0, 0.11, 0.22], extras: [hasten(1, 'combo'), give({ share: 0.04 })], hitPause: 0.02,
  },
  sear: {
    does: 'A tongue of flame that sets everyone in front alight, and hits the bleeding harder.',
    cost: 9, cooldown: 4, times: [0.18, 0, 0.18], shape: { kind: 'cone', range: 4, arcHalf: HALF * 0.2 },
    seconds: { burning: 6 }, bonus: { against: { bleeding: 1.4 } }, shake: 0.15,
  },
  stoke: {
    does: 'Three seconds off every cooldown, 4 seconds Shielded, and you are on fire, in a way that suits you.',
    cost: 9, cooldown: 12, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', extras: [onSelf('shielded', 4)],
    also: { shape: aura(1.8, 5, 0.5), effects: [damage('fire', 0.22, 'smarts'), status('burning', 3)] },
  },
  small_flaming_sword: {
    does: 'A cut, then the same cut on fire, which throws them back. It feeds you 4% of your Health.',
    cost: 12, cooldown: 5, times: [0.1, 0.3, 0.15], shape: { kind: 'arc', range: 2.2, arcHalf: HALF * 0.45 },
    strikes: [0, 0.2], extras: [hasten(1, 'combo'), give({ share: 0.04 }), knock(8)], heavy: true, hitPause: 0.04, shake: 0.2,
  },
  wildfire: {
    does: 'Lights six burners on the floor in front of you.',
    cost: 17, cooldown: 11, times: [0.3, 0, 0.2],
    shape: { kind: 'circle', radius: 1.4, range: 4, duration: 4, tick: 0.8, marks: 6, spread: 2.3, gap: 0.08 }, share: 0.3,
    seconds: { burning: 3 },
  },
  cleave: {
    does: 'One wide, heavy cut. Much worse for anyone burning.',
    cost: 14, cooldown: 7, times: [0.22, 0.14, 0.25], shape: { kind: 'arc', range: 2.6, arcHalf: HALF * 0.55 },
    bonus: { against: { burning: 1.4 } }, extras: [knock(5)], heavy: true, hitPause: 0.1, shake: 0.5,
  },
  hearthfire: {
    does: 'A hot meal on the floor for 5 seconds. It heals you and burns them.',
    cost: 15, cooldown: 16, times: [0.3, 0, 0.15], shape: { kind: 'circle', radius: 2.8, range: 0, duration: 5, tick: 1 },
    hits: 'allies', share: 0.3,
    also: {
      shape: { kind: 'circle', radius: 2.8, range: 0, duration: 5, tick: 1 },
      effects: [damage('fire', 0.35, 'smarts'), status('burning', 3)],
    },
  },
  too_many_swords: {
    does: 'Three swords circle you for 7 seconds. You still have the one you are holding.',
    cost: 24, cooldown: 18, times: [0.25, 0, 0.2], shape: aura(2.4, 7, 0.35, 3), merge: true, share: 0.16, shake: 0.2,
    seconds: {}, extras: [knock(1.5)],
  },
};

const DUELIST = {
  lacerate: {
    does: 'A darting cut that goes straight through them. A critical hit takes 2 seconds off your cooldowns.',
    cost: 5, cooldown: 2.2, times: [0.04, 0.16, 0.08], shape: { kind: 'dash', distance: 3, width: 0.9, speed: 22, through: true },
    extras: [hasten(2, 'crit')], hitPause: 0.03,
  },
  flurry: {
    does: 'Four fast cuts, narrow and close. A critical hit takes a second off your cooldowns.',
    cost: 9, cooldown: 4, times: [0.05, 0.34, 0.1], shape: { kind: 'arc', range: 2, arcHalf: HALF * 0.18 },
    repeat: 1, strikes: [0, 0.11, 0.22], extras: [hasten(1, 'crit')], hitPause: 0.025,
  },
  dread_whisper: {
    does: 'Said to one of them, across the room. It loses heart, and shows you where to cut.',
    cost: 8, cooldown: 7, times: [0.15, 0, 0.1], shape: { kind: 'beam', range: 8, width: 0.6 },
    extras: [status('flagged', 6), interrupt],
  },
  elective_bloodletting: {
    does: 'Clears every ailment, gives back 30 Stamina and takes 2 seconds off your cooldowns.',
    cost: 0, cooldown: 13, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', extras: [{ ...give({ sp: 30 }), to: 'self' }],
  },
  precise_incision: {
    does: 'One thin line, 6 metres long, through everyone on it.',
    cost: 11, cooldown: 5, times: [0.18, 0, 0.18], shape: { kind: 'beam', range: 6, width: 0.45, pierce: true },
    bonus: { against: { bleeding: 1.3 } }, extras: [hasten(1.5, 'crit')], hitPause: 0.06, shake: 0.25,
  },
  hamstring: {
    does: 'A low cut that slows them for 5 seconds. Half as hard again from behind.',
    cost: 9, cooldown: 6, times: [0.06, 0.1, 0.12], shape: { kind: 'arc', range: 2.1, arcHalf: HALF * 0.3 }, behind: 1.5,
    extras: [hasten(1.5, 'crit')],
  },
  bloodlust: {
    does: 'For 6 seconds you hit harder, run faster and recharge twice as fast.',
    cost: 11, cooldown: 18, times: [0.08, 0, 0.08], shape: SELF, hits: 'self', seconds: { hyped: 6 }, extras: [rush(6)],
  },
  the_usual: {
    does: 'You stand still. Then you are 7 metres away, and everyone between has been cut. Always critical.',
    cost: 22, cooldown: 13, times: [0.45, 0.2, 0.3], rooted: true,
    shape: { kind: 'dash', distance: 7, width: 1.6, speed: 48, through: true }, hitPause: 0.16, shake: 0.7, heavy: true,
  },
};

const PLAGUE = {
  miasma: {
    does: 'A pool on the floor that poisons whoever stands in it.',
    cost: 9, cooldown: 4.5, times: [0.25, 0, 0.15],
    shape: { kind: 'circle', radius: 1.8, range: 7, delay: 0.4, duration: 4, tick: 1, lobbed: true }, share: 0.35,
  },
  quagmire: {
    does: 'A bog, for 4 seconds and a half. It holds them where the poison is.',
    cost: 9, cooldown: 12, times: [0.25, 0, 0.15], shape: { kind: 'circle', radius: 2.6, range: 7, duration: 4.5, tick: 1 },
    share: 0.4, without: ['slow'], extras: [pull(0.3, 0.4)],
  },
  wasting_curse: {
    does: 'A curse that finds its own way to somebody, and poisons and demoralizes everyone near.',
    cost: 11, cooldown: 8, times: [0.2, 0, 0.15],
    shape: { kind: 'projectile', speed: 6.5, range: 16, radius: 0.35, burst: 1.8, turn: 6 }, seconds: { demoralized: 1 },
  },
  plague_cloud: {
    does: 'You walk about in a cloud for 6 seconds. Nobody else enjoys it.',
    cost: 15, cooldown: 12, times: [0.2, 0, 0.1], shape: aura(2.7, 6, 1), share: 0.4,
  },
  bone_snare: {
    does: 'Jaws come up under them: bleeding, and stunned for a second.',
    cost: 12, cooldown: 7, times: [0.2, 0, 0.15], shape: { kind: 'circle', radius: 1.5, range: 8, delay: 0.5 },
    seconds: { stunned: 1 }, bonus: { against: { poisoned: 1.4 } }, heavy: true, shake: 0.3,
  },
  chitin_shell: {
    does: 'Clears every ailment, Shields you for 6 seconds and poisons whoever is close.',
    cost: 11, cooldown: 14, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', seconds: { shielded: 6 },
    also: { shape: round(2.6), effects: [status('poisoned', 6), shove(7)] },
  },
  pestilence: {
    does: 'A ring that goes through the whole room and leaves all of it poisoned.',
    cost: 19, cooldown: 16, times: [0.35, 0, 0.2], shape: { kind: 'wave', radius: 11, speed: 8, width: 1 },
  },
  undiluted_venom: {
    does: 'One flask. More than half as hard again on anyone poisoned already.',
    cost: 24, cooldown: 12, times: [0.3, 0, 0.25],
    shape: { kind: 'circle', radius: 2, range: 8, delay: 0.5, lobbed: true }, bonus: { against: { poisoned: 1.6 } },
    heavy: true, hitPause: 0.1, shake: 0.6,
  },
};

const PYRO = {
  cinder_bolt: {
    does: 'A bolt that bursts, and leaves the floor burning where it did.',
    cost: 7, cooldown: 2, times: [0.15, 0, 0.12], shape: { kind: 'projectile', speed: 15, range: 9, radius: 0.25, burst: 1.3 },
    trail: {
      shape: { kind: 'circle', radius: 1.3, range: 0, duration: 3, tick: 1 },
      effects: [damage('fire', 0.2, 'smarts'), status('burning', 3)],
    },
    shake: 0.12,
  },
  scatterflame: {
    does: 'Throws five fires at once. They land where they like and keep burning.',
    cost: 11, cooldown: 6, times: [0.2, 0, 0.2],
    shape: {
      kind: 'circle', radius: 1.25, range: 5.5, delay: 0.35, duration: 3, tick: 1, marks: 5, spread: 1.6, gap: 0.09, lobbed: true,
    },
    share: 0.6, extras: [status('burning', 3)], shake: 0.1,
  },
  thunderclap: {
    does: 'Blows everyone round you off their feet.',
    cost: 12, cooldown: 9, times: [0.12, 0, 0.25], shape: round(3), seconds: { stunned: 1 }, extras: [knock(11), interrupt],
    heavy: true, hitPause: 0.06, shake: 0.6,
  },
  smokescreen: {
    does: 'Smoke where you stand for 5 seconds. You are Shielded in it, and they are slow.',
    cost: 10, cooldown: 17, times: [0.1, 0, 0.1], shape: { kind: 'circle', radius: 2.8, range: 0, duration: 5, tick: 0.5 },
    hits: 'allies', seconds: { shielded: 1.2 },
    also: { shape: { kind: 'circle', radius: 2.8, range: 0, duration: 5, tick: 0.5 }, effects: [slow(1.2)] },
  },
  firestorm: {
    does: 'Seven fireballs out of the ceiling, one after another.',
    cost: 17, cooldown: 11, times: [0.35, 0, 0.25],
    shape: { kind: 'circle', radius: 1.7, range: 7, delay: 0.5, marks: 7, spread: 2.5, gap: 0.16 }, share: 0.7,
    seconds: { burning: 6 }, heavy: true, shake: 0.3,
  },
  short_fuse: {
    does: 'Drop something with a short fuse and run. Two and a half seconds off every cooldown.',
    cost: 11, cooldown: 10, times: [0.05, 0, 0.05], shape: SELF, hits: 'self', extras: [rush(2)],
    also: {
      at: 'start', shape: { kind: 'circle', radius: 3, range: 0, delay: 1 }, heavy: true, shake: 0.6, hitPause: 0.06,
      effects: [damage('fire', 1.4, 'smarts'), knock(9), status('burning', 6)],
    },
  },
  steam_vent: {
    does: 'Scalding steam in front of you. It soaks them and throws them back.',
    cost: 14, cooldown: 9, times: [0.2, 0.1, 0.2], shape: { kind: 'cone', range: 5, arcHalf: HALF * 0.25 },
    extras: [damage('blunt', 0.8, 'smarts'), knock(10)],
  },
  small_supernova: {
    does: 'A full second of warning, and then everything within 6 metres is on fire.',
    cost: 28, cooldown: 20, times: [0.9, 0.1, 0.2], rooted: true, shape: round(6), share: 4,
    extras: [knock(12), status('burning', 9)], heavy: true, hitPause: 0.18, shake: 1,
  },
};

const NOTARY = {
  rune_of_doubt: {
    does: 'A rune under them that goes off: damage, and they lose heart for 12 seconds.',
    cost: 6, cooldown: 3, times: [0.2, 0, 0.15], shape: { kind: 'circle', radius: 1.7, range: 8, delay: 0.45 },
    bonus: { each: 0.15 }, shake: 0.12,
  },
  binding_seal: {
    does: 'A seal on the floor that draws them in and holds them for 4 seconds.',
    cost: 8, cooldown: 7, times: [0.2, 0, 0.15], shape: { kind: 'circle', radius: 2.6, range: 7, duration: 4, tick: 0.4 },
    extras: [damage('emotional', 0.12, 'smarts'), pull(0.7, 0.3)],
  },
  fine_print: {
    does: 'A line of very small text through everyone ahead. More for each curse on them.',
    cost: 8, cooldown: 5, times: [0.2, 0, 0.15], shape: { kind: 'beam', range: 9, width: 0.6, pierce: true },
    bonus: { each: 0.25 },
  },
  seal_of_approval: {
    does: 'Clears every ailment and Shields you, and allies near you, for 6 seconds.',
    cost: 9, cooldown: 14, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 6 },
  },
  compulsion: {
    does: 'An order that passes along up to four of them. Each stands still for 2 seconds.',
    cost: 15, cooldown: 11, times: [0.25, 0, 0.15], shape: { kind: 'chain', range: 8, jumps: 3, jumpRange: 5 },
    seconds: { stunned: 2 },
  },
  bulk_curse: {
    does: 'A ring of curses: damage, lost heart, and a mark that makes them take more.',
    cost: 17, cooldown: 10, times: [0.3, 0, 0.2], shape: { kind: 'wave', radius: 7, speed: 10, width: 0.8 },
    extras: [status('flagged', 5)],
  },
  binding_circle: {
    does: 'A great circle for 7 seconds. Whoever is party to it moves slowly and takes damage.',
    cost: 17, cooldown: 15, times: [0.35, 0, 0.2], shape: { kind: 'circle', radius: 4.2, range: 5, duration: 7, tick: 0.7 },
    extras: [damage('emotional', 0.2, 'smarts')],
  },
  null_and_void: {
    does: 'Voids one of them. Two fifths more for each curse it carries, and then they are gone.',
    cost: 24, cooldown: 12, times: [0.4, 0, 0.25], shape: { kind: 'chain', range: 9, jumps: 0 },
    bonus: { each: 0.4 }, extras: [{ kind: 'collect' }, { ...give({ mp: 24 }), when: 'kill' }],
    heavy: true, hitPause: 0.14, shake: 0.7,
  },
};

const ORACLE = {
  evil_eye: {
    does: 'A look that passes along three of them. Each is marked, and takes more from everything.',
    cost: 8, cooldown: 5, times: [0.15, 0, 0.12], shape: { kind: 'chain', range: 8, jumps: 2, jumpRange: 5 },
  },
  ill_omen: {
    does: 'An omen that follows somebody. Two fifths more for each ailment it finds on them.',
    cost: 8, cooldown: 2.5, times: [0.15, 0, 0.12],
    shape: { kind: 'projectile', speed: 10, range: 13, radius: 0.3, burst: 1, turn: 7 }, bonus: { each: 0.4 },
    seconds: { demoralized: 6 }, hitPause: 0.03, shake: 0.1,
  },
  foreseen_delay: {
    does: 'You know where they will be. In a second, it hurts to be there, and they are slow for 5.',
    cost: 11, cooldown: 7, times: [0.15, 0, 0.12], shape: { kind: 'circle', radius: 2.3, range: 8, delay: 0.9 },
    seconds: {}, extras: [interrupt], share: 1.4, shake: 0.25,
  },
  prophecy_of_knives: {
    does: 'Seven knives come down, as foretold, and leave them bleeding.',
    cost: 13, cooldown: 8, times: [0.2, 0, 0.15],
    shape: { kind: 'circle', radius: 0.95, range: 8, delay: 0.45, marks: 7, spread: 1.4, gap: 0.07 }, share: 0.4,
    seconds: { bleeding: 6 },
  },
  clarity: {
    does: 'Clears every ailment, gives back 16 MP and takes 2 seconds off your cooldowns.',
    cost: 0, cooldown: 18, times: [0.2, 0, 0.1], shape: round(4), hits: 'allies', extras: [hasten(2)],
  },
  third_eye: {
    does: 'A ring that finds everyone in the room and marks them.',
    cost: 14, cooldown: 14, times: [0.25, 0, 0.15], shape: { kind: 'wave', radius: 12, speed: 16, width: 1 },
    seconds: { flagged: 9 }, extras: [damage('emotional', 0.4, 'smarts')],
  },
  terrible_truth: {
    does: 'One sentence, in a straight line. A quarter more for each ailment on whoever hears it.',
    cost: 16, cooldown: 7, times: [0.25, 0, 0.2], shape: { kind: 'beam', range: 11, width: 0.7, pierce: true },
    bonus: { each: 0.25 }, heavy: true, hitPause: 0.08, shake: 0.4,
  },
  final_reckoning: {
    does: 'Collects every ailment within 8 metres, all at once. Half as much again for each.',
    cost: 26, cooldown: 16, times: [0.5, 0, 0.3], shape: round(8), share: 0.75, bonus: { each: 0.5 },
    without: ['status'], extras: [{ kind: 'collect' }], heavy: true, hitPause: 0.18, shake: 0.9,
  },
};

const TRADER = {
  lucky_guess: {
    does: 'A guess, thrown hard. It takes 5 gold off each enemy the first time it lands.',
    cost: 6, cooldown: 1.8, times: [0.12, 0, 0.1], shape: { kind: 'projectile', speed: 15, range: 9, radius: 0.25, burst: 0.8 },
    extras: [{ kind: 'steal' }],
  },
  violent_transmutation: {
    does: 'A shotgun, loaded with your gold. Without the gold, it is loaded with your Health.',
    cost: 8, cooldown: 3, times: [0.12, 0, 0.22],
    shape: { kind: 'projectile', speed: 17, range: 6, radius: 0.22, burst: 0.3, count: 7, fan: 0.8 }, share: 0.4,
    extras: [knock(5)], shake: 0.35, heavy: true,
  },
  pick_an_element: {
    does: 'It lands. What it is made of is decided on the way down.',
    cost: 10, cooldown: 5, times: [0.2, 0, 0.15], shape: { kind: 'circle', radius: 2, range: 8, delay: 0.5, lobbed: true },
    shake: 0.25,
  },
  charmed_life: {
    does: 'Clears every ailment and Shields you for 6 seconds. Nothing bad can happen now.',
    cost: 9, cooldown: 14, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', seconds: { shielded: 6 },
    extras: [vow(0.15, 6)],
  },
  beginners_luck: {
    does: 'You and allies near you hit harder for 8 seconds, and you run faster for 4.',
    cost: 11, cooldown: 18, times: [0.1, 0, 0.1], shape: round(4), hits: 'allies', seconds: { hyped: 8 }, extras: [rush(4)],
  },
  expensive_jinx: {
    does: 'Paid for in gold. Passes along four of them: marked, and out of heart.',
    cost: 15, cooldown: 9, times: [0.2, 0, 0.15], shape: { kind: 'chain', range: 8, jumps: 3, jumpRange: 5 },
  },
  wishing_well: {
    does: 'Throw in 20 gold and get back 30 MP and 30 Stamina.',
    cost: 20, cooldown: 15, times: [0.2, 0, 0.1], shape: round(4), hits: 'allies',
  },
  wheel_of_misfortune: {
    does: 'Forty gold. Nine things land round you, one after another. Each is worth anything.',
    cost: 40, cooldown: 18, times: [0.35, 0, 0.3],
    shape: { kind: 'circle', radius: 1.9, range: 3, delay: 0.3, marks: 9, spread: 2.6, gap: 0.12 }, share: 0.9,
    heavy: true, shake: 0.35, hitPause: 0.04,
  },
};

const ASSASSIN = {
  marked_for_later: {
    does: 'Step out of nothing behind one of them and cut, which slows it. If it dies, do it again, and 10 MP back.',
    cost: 8, cooldown: 4.5, times: [0.06, 0, 0.16], shape: { kind: 'shadow', range: 8, miss: 4 }, behind: 1.5,
    extras: [refund, give({ mp: 10 }, 'kill'), slow(3)], hitPause: 0.07, shake: 0.2,
  },
  lie_in_wait: {
    does: 'Two seconds off your cooldowns, 3 seconds Shielded, and 5 of hitting harder.',
    cost: 8, cooldown: 11, times: [0.05, 0, 0.05], shape: SELF, hits: 'self', seconds: { hyped: 5 }, extras: [rush(3), onSelf('shielded', 3)],
  },
  shoulder_tap: {
    does: 'A tap that stuns for a second and a half. Twice as hard from behind.',
    cost: 9, cooldown: 6, times: [0.08, 0.1, 0.12], shape: { kind: 'arc', range: 2, arcHalf: HALF * 0.3 }, behind: 2,
    seconds: { stunned: 1.5 }, hitPause: 0.06,
  },
  sever: {
    does: 'Three slivers of nothing that cut away whatever protects them.',
    cost: 9, cooldown: 4, times: [0.12, 0, 0.12],
    shape: { kind: 'projectile', speed: 18, range: 9, radius: 0.22, burst: 0.3, count: 3, fan: 0.35 }, share: 0.55,
  },
  summons: {
    does: 'Pulls one of them out of the crowd and to you, marked.',
    cost: 11, cooldown: 7, times: [0.12, 0, 0.12], shape: { kind: 'chain', range: 10, jumps: 0 },
    extras: [status('flagged', 5), interrupt],
  },
  stab_then_stab: {
    does: 'Behind one, then behind the next. If either dies, it is ready again.',
    cost: 13, cooldown: 8, times: [0.06, 0.3, 0.14], shape: { kind: 'shadow', range: 8 }, strikes: [0, 0.24], behind: 1.4,
    extras: [refund, give({ mp: 8 }, 'kill')], hitPause: 0.06, shake: 0.2,
  },
  void_cloak: {
    does: 'You stop being there. They hit what is left of you, and it swallows them.',
    cost: 11, cooldown: 14, times: [0.05, 0, 0.05], shape: SELF, hits: 'self', seconds: { shielded: 4 },
    extras: [{ ...decoy(1, 3), burst: [damage('emotional', 1.2, 'smarts'), pull(2), slow(3)] }],
  },
  oblivion: {
    does: 'Behind one of them, in person. Twice as hard on anyone below 35% Health. If it dies, ready again.',
    cost: 24, cooldown: 14, times: [0.3, 0, 0.25], shape: { kind: 'shadow', range: 10 }, behind: 1.4,
    bonus: { finish: 2 }, extras: [refund, give({ mp: 24 }, 'kill')], heavy: true, hitPause: 0.18, shake: 0.8,
  },
};

const TEMP = {
  entry_level_smite: {
    does: 'A small bolt of wrath on whoever is near, and it stings whoever is next to them.',
    cost: 7, cooldown: 3, times: [0.12, 0, 0.12], shape: { kind: 'circle', radius: 1.5, range: 3.5, delay: 0.15 },
    extras: [knock(5)], heavy: true, shake: 0.2, hitPause: 0.04,
  },
  mana_trickle: {
    does: 'Gives back 16 MP and takes a second off your cooldowns.',
    cost: 0, cooldown: 10, times: [0.12, 0, 0.08], shape: round(4), hits: 'allies',
  },
  mend_sort_of: {
    does: 'Heals you and allies near you, more or less.',
    cost: 9, cooldown: 11, times: [0.25, 0, 0.1], shape: round(4), hits: 'allies', share: 0.75,
  },
  minor_ward: {
    does: 'Clears every ailment and Shields you for 3 seconds.',
    cost: 9, cooldown: 14, times: [0.12, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 3 },
  },
  mild_dread: {
    does: 'Everyone in front of you feels they left something on. It hurts, and it slows them.',
    cost: 12, cooldown: 6, times: [0.2, 0, 0.15], shape: { kind: 'cone', range: 5, arcHalf: HALF * 0.27 }, extras: [slow(3)],
  },
  volunteer_target: {
    does: 'Everyone within 5 metres comes to you, and you are Shielded for when they do.',
    cost: 10, cooldown: 9, times: [0.12, 0, 0.1], shape: round(5), extras: [pull(5)],
  },
  group_cantrip: {
    does: 'A little Health, a little MP, a little Stamina.',
    cost: 8, cooldown: 14, times: [0.2, 0, 0.1], shape: round(4), hits: 'allies',
  },
  jack_of_all_spells: {
    does: 'Hits it, insults it, and moves on early.',
    cost: 20, cooldown: 9, times: [0.1, 0.3, 0.12], shape: { kind: 'cone', range: 3.5, arcHalf: HALF * 0.35 }, strikes: [0, 0.2],
    extras: [knock(7), status('burning', 3), slow(3)], heavy: true, hitPause: 0.06, shake: 0.35,
  },
};

const GROUND = { kind: 'circle', radius: 2.8, range: 0, duration: 6, tick: 1 };
const CLERIC = {
  healing_light: {
    does: 'Holy ground under you for 6 seconds. Every second it heals you and burns whoever is on it.',
    cost: 11, cooldown: 9, times: [0.25, 0, 0.12], shape: GROUND, hits: 'allies', share: 0.06,
    also: { shape: GROUND, effects: [damage('fire', 0.4, 'smarts')] },
  },
  cleansing_touch: {
    does: 'A burst of light. Clears your ailments, heals you and pushes everyone else off.',
    cost: 8, cooldown: 6.5, times: [0.15, 0, 0.12], shape: round(3), hits: 'allies', share: 0.12,
    also: { shape: round(3), shake: 0.2, effects: [damage('fire', 0.9, 'smarts'), knock(5)] },
  },
  not_yet: {
    does: 'For 25 seconds, a hit that would end you or an ally near you leaves 30% of your Health instead.',
    cost: 14, cooldown: 45, times: [0.3, 0, 0.1], shape: round(5), hits: 'allies', without: ['revive'], extras: [vow(0.3, 25)],
    also: { hits: 'downed', shape: round(5), effects: [{ kind: 'revive', share: 0.5 }] },
  },
  radiance: {
    does: 'Light in every direction: healing for you, and damage for the rest of the room.',
    cost: 14, cooldown: 9, times: [0.3, 0, 0.15], shape: round(6), hits: 'allies', share: 0.2,
    also: { shape: { kind: 'wave', radius: 6.5, speed: 12, width: 0.9 }, effects: [damage('fire', 1.1, 'smarts'), knock(4)] },
  },
  quicken: {
    does: 'Three seconds off your cooldowns, and 5 seconds of running and recharging faster.',
    cost: 11, cooldown: 16, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies', extras: [rush(5)],
  },
  do_some_harm: {
    does: 'A needle of light through everyone ahead. Harder on the burning.',
    cost: 11, cooldown: 4.5, times: [0.2, 0, 0.15], shape: { kind: 'beam', range: 9, width: 0.5, pierce: true },
    seconds: { bleeding: 6 },
  },
  sanctuary: {
    does: 'Four metres of holy ground for 9 seconds. Nothing on it can hold you, and they burn.',
    cost: 24, cooldown: 24, times: [0.45, 0, 0.2], shape: { ...GROUND, radius: 4, duration: 9 }, hits: 'allies', share: 0.25,
    also: { shape: { ...GROUND, radius: 4, duration: 9 }, effects: [damage('fire', 0.45, 'smarts'), slow(1.5)] },
  },
  death_appealed: {
    does: 'For 40 seconds, a hit that would end you or an ally near you fills your Health instead.',
    cost: 26, cooldown: 80, times: [0.5, 0, 0.2], shape: round(6), hits: 'allies', without: ['revive'], extras: [vow(1, 40)],
    also: { hits: 'downed', shape: round(6), effects: [{ kind: 'revive', share: 1 }] },
  },
};

const TIDE = {
  water_jet: {
    does: 'A jet that goes through everyone, soaks them and pushes them back.',
    cost: 6, cooldown: 2.2, times: [0.1, 0, 0.12],
    shape: { kind: 'projectile', speed: 18, range: 9, radius: 0.45, burst: 0, pierce: true },
    extras: [knock(9)], bonus: { against: { soaked: 1.6 } },
  },
  lifeline: {
    does: 'Heals and Shields you, and a wave rolls out from your feet.',
    cost: 10, cooldown: 9, times: [0.2, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 3 },
    also: { shape: { kind: 'wave', radius: 4, speed: 9, width: 0.7 }, effects: [damage('blunt', 0.5, 'smarts'), knock(8), status('soaked', 6)] },
  },
  compact_tidal_wave: {
    does: 'A wave as wide as a corridor. It takes them all with it.',
    cost: 13, cooldown: 8, times: [0.3, 0, 0.2],
    shape: { kind: 'projectile', speed: 8.5, range: 10, radius: 1.7, burst: 0, pierce: true, wall: 3.6 },
    extras: [knock(20)], share: 1.6, bonus: { against: { soaked: 1.6 } }, heavy: true, shake: 0.5,
  },
  wash_ashore: {
    does: 'The tide takes you 6 metres off, clean and healed, and soaks whoever you left.',
    cost: 11, cooldown: 9, times: [0.08, 0, 0.1], shape: { kind: 'blink', distance: 6 }, hits: 'self', without: ['shove'],
    also: { at: 'start', shape: round(3), effects: [damage('blunt', 0.6, 'smarts'), status('soaked', 6), knock(7)] },
  },
  breath_of_life: {
    does: 'For 25 seconds, a hit that would end you or an ally near you leaves 60% of your Health.',
    cost: 16, cooldown: 45, times: [0.3, 0, 0.1], shape: round(5), hits: 'allies', without: ['revive'], extras: [vow(0.6, 25)],
    also: { hits: 'downed', shape: round(5), effects: [{ kind: 'revive', share: 0.6 }] },
  },
  undertow: {
    does: 'A whirlpool for 3 seconds. Everyone within 5 metres of it ends up in the middle.',
    cost: 13, cooldown: 10, times: [0.25, 0, 0.15], shape: { kind: 'circle', radius: 4.6, range: 6, duration: 3, tick: 0.3 },
    without: ['pull'], extras: [pull(1.1, 0.3)], share: 0.22, seconds: { soaked: 6 },
  },
  slippery_when_cursed: {
    does: 'A wet floor for 7 seconds. It slows them, frightens them and bruises them.',
    cost: 14, cooldown: 13, times: [0.25, 0, 0.15], shape: { kind: 'circle', radius: 3.8, range: 5, duration: 7, tick: 0.7 },
    extras: [damage('blunt', 0.16, 'smarts')],
  },
  high_tide: {
    does: 'The sea comes in. All of it, all round, and it takes the room with it.',
    cost: 24, cooldown: 18, times: [0.5, 0, 0.3], shape: { kind: 'wave', radius: 12, speed: 9, width: 1.6 },
    extras: [damage('blunt', 1.4, 'smarts', { against: { soaked: 1.6 } }), knock(18)], heavy: true, shake: 0.9, hitPause: 0.05,
  },
};

const PHARMACIST = {
  combat_stim: {
    does: 'For 8 seconds you hit harder, and for 4 you run and recharge faster.',
    cost: 9, cooldown: 14, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies', seconds: { hyped: 8 }, extras: [rush(4)],
  },
  side_effects: {
    does: 'A bottle that breaks into a puddle: poison, gloom and further side effects.',
    cost: 8, cooldown: 3.5, times: [0.18, 0, 0.12],
    shape: { kind: 'circle', radius: 1.8, range: 8, delay: 0.4, duration: 3, tick: 1, lobbed: true }, share: 0.45,
  },
  tranq_dart: {
    does: 'A dart, very fast. Whoever it hits sleeps for a second and wakes up slow.',
    cost: 9, cooldown: 5, times: [0.08, 0, 0.12], shape: { kind: 'projectile', speed: 24, range: 12, radius: 0.22, burst: 0.3 },
    extras: [damage('sharp', 0.9, 'smarts'), status('stunned', 1.2)],
  },
  generic_potion: {
    does: 'Drink half, throw half. It heals you at once.',
    cost: 9, cooldown: 9, times: [0.25, 0, 0.1], shape: round(4), hits: 'allies', share: 0.7,
  },
  mana_tonic: {
    does: 'Gives back 28 MP. Stains the teeth.',
    cost: 0, cooldown: 20, times: [0.25, 0, 0.1], shape: round(4), hits: 'allies',
  },
  bottled_paralysis: {
    does: 'A bottle that stops everyone round it for 2 seconds.',
    cost: 14, cooldown: 11, times: [0.18, 0, 0.12], shape: { kind: 'circle', radius: 2.2, range: 8, delay: 0.45, lobbed: true },
    seconds: { stunned: 2 },
  },
  acid_flask: {
    does: 'A flask that bursts hard, and then goes on eating the floor. Worse for the poisoned.',
    cost: 15, cooldown: 8, times: [0.2, 0, 0.15],
    shape: { kind: 'circle', radius: 2.3, range: 8, delay: 0.5, duration: 3, tick: 1, lobbed: true }, share: 0.45,
    heavy: true, shake: 0.35, bonus: { against: { poisoned: 1.3 } },
  },
  untested_panacea: {
    does: 'Heals you, clears you and makes you hit harder. Whoever is near finds out what is in it.',
    cost: 24, cooldown: 20, times: [0.35, 0, 0.15], shape: round(5), hits: 'allies', seconds: { hyped: 8 },
    also: { shape: round(5), shake: 0.4, effects: [damage('random', 1.6, 'smarts'), knock(6)] },
  },
};

const PSION = {
  probing_question: {
    does: 'A probe through every mind in a line. Some of the damage heals you.',
    cost: 8, cooldown: 3, times: [0.18, 0, 0.12], shape: { kind: 'beam', range: 8, width: 0.8, pierce: true }, shake: 0.12,
  },
  psychic_wail: {
    does: 'Everyone round you hears it. The more of them there are, the better you feel.',
    cost: 10, cooldown: 4, times: [0.2, 0, 0.18], shape: round(3.6), extras: [interrupt], hitPause: 0.04, shake: 0.35,
  },
  projection: {
    does: 'Hands your ailments and your gloom to four of them.',
    cost: 10, cooldown: 9, times: [0.15, 0, 0.12], shape: { kind: 'chain', range: 8, jumps: 3, jumpRange: 5 },
    extras: [damage('emotional', 0.5, 'smarts')],
  },
  intrusive_thought: {
    does: 'A thought that will not leave somebody alone. It marks them, and whoever is close.',
    cost: 11, cooldown: 6, times: [0.15, 0, 0.12],
    shape: { kind: 'projectile', speed: 8, range: 15, radius: 0.3, burst: 1.8, turn: 7 }, bonus: { against: { demoralized: 1.3 } },
  },
  mind_shield: {
    does: 'Shields you, and for 6 seconds your thoughts are loud enough to hurt.',
    cost: 13, cooldown: 14, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies',
    also: { shape: aura(2.6, 6, 0.6), effects: [damage('emotional', 0.28, 'smarts')] },
  },
  five_stages: {
    does: 'Five blows to the mind of everyone round you, one after another, without a break.',
    cost: 19, cooldown: 10, times: [0.2, 0.62, 0.15], shape: round(3.8), strikes: [0, 0.15, 0.3, 0.45, 0.6], shake: 0.2,
  },
  weaponized_calm: {
    does: 'You hit harder and are Shielded for 6 seconds. Something nearby starts to sweat.',
    cost: 11, cooldown: 18, times: [0.2, 0, 0.1], shape: SELF, hits: 'self', seconds: { hyped: 6, shielded: 6 },
    also: { shape: round(4), effects: [status('demoralized', 6)] },
  },
  ego_death: {
    does: 'Folds everyone round a point into it, and then reads out how they end.',
    cost: 26, cooldown: 15, times: [0.35, 0, 0.25], shape: { kind: 'circle', radius: 2.4, range: 7, delay: 0.9 },
    bonus: { against: { demoralized: 1.3 } }, heavy: true, hitPause: 0.15, shake: 0.8,
    also: { at: 'aim', shape: { kind: 'circle', radius: 4.4, range: 7, duration: 0.8, tick: 0.2 }, effects: [pull(1.4, 0.3)] },
  },
};

const BARD = {
  sonic_spike: {
    does: 'The opening note: a narrow blast that goes through everyone ahead and stuns.',
    cost: 8, cooldown: 3, times: [0.14, 0, 0.14], shape: { kind: 'cone', range: 6, arcHalf: HALF * 0.1 },
    seconds: { stunned: 0.8 }, extras: [hasten(0.8)], hitPause: 0.03, shake: 0.15,
  },
  fanfare: {
    does: 'You hit harder for 7 seconds, and the noise of it pushes them back.',
    cost: 9, cooldown: 11, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies', seconds: { hyped: 7 },
    also: { shape: { kind: 'wave', radius: 4, speed: 12, width: 0.6 }, effects: [damage('shock', 0.7, 'smarts'), knock(8)] },
  },
  dissonance: {
    does: 'Two notes, as a ring, through everyone within 7 metres.',
    cost: 12, cooldown: 5, times: [0.2, 0, 0.15], shape: { kind: 'wave', radius: 7, speed: 11, width: 0.8 },
    extras: [hasten(1)], shake: 0.2,
  },
  healing_frequency: {
    does: 'Heals and Shields you and allies near you.',
    cost: 11, cooldown: 11, times: [0.25, 0, 0.1], shape: round(5), hits: 'allies', seconds: { shielded: 5 },
  },
  resonance: {
    does: 'Gives back 24 MP and 24 Stamina, to you and allies near you.',
    cost: 0, cooldown: 22, times: [0.3, 0, 0.1], shape: round(6), hits: 'allies',
  },
  wall_of_sound: {
    does: 'A wall of noise, 4 metres wide, that takes the front row with it.',
    cost: 17, cooldown: 9, times: [0.25, 0, 0.2],
    shape: { kind: 'projectile', speed: 10, range: 9, radius: 1.8, burst: 0, pierce: true, wall: 3.8 },
    extras: [knock(17)], heavy: true, shake: 0.5,
  },
  crescendo: {
    does: 'Four beats round you as you move. Each heals you, hits them and hurries you.',
    cost: 15, cooldown: 14, times: [0.15, 0, 0.1], shape: aura(3.2, 3, 1), hits: 'allies', share: 0.5,
    also: { shape: aura(3.2, 3, 1), effects: [damage('shock', 0.55, 'smarts'), knock(5)] },
  },
  drop_the_bass: {
    does: 'You jump. You land. So does the lowest note there is, on everyone within 5 metres.',
    cost: 26, cooldown: 17, times: [0.2, 0.5, 0.3], shape: { kind: 'leap', range: 4, radius: 5 },
    seconds: { stunned: 1.8 }, extras: [knock(9)], heavy: true, hitPause: 0.18, shake: 1,
  },
};

const INFLUENCER = {
  withering_glance: {
    does: 'A look, in a line, through everyone it is meant for. They lose heart.',
    cost: 7, cooldown: 2.6, times: [0.12, 0, 0.12], shape: { kind: 'beam', range: 9, width: 0.6, pierce: true },
    seconds: { demoralized: 6 }, extras: [give({ mp: 5 }, 'kill')],
  },
  dazzle: {
    does: 'A flash that burns and slows everyone in front. A kill takes 2 seconds off your cooldowns.',
    cost: 9, cooldown: 4.5, times: [0.12, 0, 0.15], shape: { kind: 'cone', range: 4.5, arcHalf: HALF * 0.27 },
    extras: [hasten(2, 'kill'), interrupt], hitPause: 0.04, shake: 0.2,
  },
  borrowed_glory: {
    does: 'You hit harder for 7 seconds and run faster for 3.',
    cost: 10, cooldown: 14, times: [0.12, 0, 0.1], shape: round(4), hits: 'allies', seconds: { hyped: 7 }, extras: [rush(3)],
  },
  prismatic_surprise: {
    does: 'Five colours, thrown wide. Each is something different, and none of them is a compliment.',
    cost: 11, cooldown: 5, times: [0.15, 0, 0.15],
    shape: { kind: 'projectile', speed: 13, range: 8, radius: 0.28, burst: 0.8, count: 5, fan: 0.9 }, share: 0.32,
  },
  mass_envy: {
    does: 'Everyone within 6 metres comes for a closer look, and regrets it.',
    cost: 13, cooldown: 8, times: [0.25, 0, 0.18], shape: round(6), extras: [pull(5)], hitPause: 0.05, shake: 0.35,
  },
  bask: {
    does: 'Costs nothing. Gives back 24 MP while they watch.',
    cost: 0, cooldown: 18, times: [0.4, 0, 0.1], shape: SELF, hits: 'self',
    also: { shape: round(3), effects: [status('demoralized', 4), slow(3)] },
  },
  scorching_remark: {
    does: 'A reply so hot it bursts twice.',
    cost: 15, cooldown: 7, times: [0.2, 0, 0.18], shape: { kind: 'projectile', speed: 15, range: 10, radius: 0.35, burst: 2 },
    seconds: { burning: 6 }, heavy: true, hitPause: 0.08, shake: 0.4,
  },
  fall_from_grace: {
    does: 'Somebody was up there. In a second they will be down here, on top of these people.',
    cost: 25, cooldown: 14, times: [0.3, 0, 0.25], shape: { kind: 'circle', radius: 2.6, range: 8, delay: 0.9 },
    extras: [hasten(5, 'kill')], heavy: true, hitPause: 0.16, shake: 0.9,
  },
};

const AUCTIONEER = {
  word_of_warning: {
    does: 'A quick word that marks whoever it hits. One in four is said twice.',
    cost: 5, cooldown: 1.4, times: [0.08, 0, 0.1], shape: { kind: 'projectile', speed: 17, range: 9, radius: 0.25, burst: 0.9 },
    seconds: { flagged: 5 },
  },
  word_of_force: {
    does: 'A word that comes down on everyone in front of you.',
    cost: 7, cooldown: 2.8, times: [0.12, 0.08, 0.14], shape: { kind: 'cone', range: 3.2, arcHalf: HALF * 0.3 },
    seconds: { stunned: 0.7 }, extras: [knock(9)], heavy: true, hitPause: 0.06, shake: 0.35,
  },
  boast: {
    does: 'You hit harder for 6 seconds. They hear why, and lose heart.',
    cost: 9, cooldown: 10, times: [0.12, 0, 0.1], shape: { kind: 'cone', range: 6, arcHalf: HALF * 0.35 },
  },
  unpronounceable_word: {
    does: 'Goes off under them. Nobody, including you, knows as what.',
    cost: 9, cooldown: 4, times: [0.12, 0, 0.12], shape: { kind: 'circle', radius: 1.8, range: 8, delay: 0.3 }, shake: 0.2,
  },
  tongue_twister: {
    does: 'Passes along three of them, getting harder to say. Each is slowed.',
    cost: 9, cooldown: 4.5, times: [0.12, 0, 0.12], shape: { kind: 'chain', range: 8, jumps: 2, jumpRange: 5 },
  },
  word_of_unbinding: {
    does: 'Straight through everyone ahead, and whatever was protecting them.',
    cost: 11, cooldown: 5, times: [0.15, 0, 0.12], shape: { kind: 'beam', range: 8, width: 0.9, pierce: true },
    extras: [knock(6)], shake: 0.25,
  },
  kind_word: {
    does: 'Heals you and Shields you for 6 seconds.',
    cost: 11, cooldown: 13, times: [0.15, 0, 0.1], shape: round(4), hits: 'allies', seconds: { shielded: 6 },
  },
  echo_echo: {
    does: 'Sold. The room shakes. Sold again.',
    cost: 23, cooldown: 11, times: [0.25, 0.5, 0.15], shape: round(4.5), strikes: [0, 0.42],
    extras: [knock(9)], heavy: true, hitPause: 0.12, shake: 0.8,
  },
};

const STUNT = {
  blood_price: {
    does: 'Throw yourself at them. Up to twice as hard the less Health you have. A kill gives 10% back.',
    cost: 0.06, cooldown: 2.6, times: [0.06, 0.2, 0.14], shape: { kind: 'dash', distance: 4.5, width: 1, speed: 20 },
    bonus: { missing: 1 }, extras: [give({ share: 0.1 }, 'kill'), knock(7)], heavy: true, hitPause: 0.09, shake: 0.45,
  },
  bonebreaker: {
    does: 'Jump on them. It breaks something, stuns them, and stays hurt in proportion.',
    cost: 0.08, cooldown: 6, times: [0.08, 0.4, 0.2], shape: { kind: 'leap', range: 5.5, radius: 2.1 },
    bonus: { missing: 1 }, seconds: { stunned: 1.4 }, extras: [give({ share: 0.1 }, 'kill')],
    heavy: true, hitPause: 0.1, shake: 0.6,
  },
  scar_tissue: {
    does: 'Shields you for 7 seconds, and gives back 15% of your Health.',
    cost: 10, cooldown: 13, times: [0.08, 0, 0.08], shape: SELF, hits: 'self', seconds: { shielded: 7 },
    extras: [give({ share: 0.15 })],
  },
  burn_with_me: {
    does: 'Set yourself on fire for 6 seconds and stand near people.',
    cost: 0.1, cooldown: 12, times: [0.1, 0, 0.1], shape: aura(2.4, 6, 0.5), share: 0.3, bonus: { missing: 1 },
    seconds: { burning: 3 },
  },
  transfusion: {
    does: 'Clears every ailment and gives back 30% of your Health.',
    cost: 14, cooldown: 22, times: [0.3, 0, 0.1], shape: SELF, hits: 'self',
  },
  open_vein: {
    does: 'A wide cut, harder the less Health you have. They bleed for 9 seconds.',
    cost: 0.08, cooldown: 4.5, times: [0.12, 0.12, 0.18], shape: { kind: 'arc', range: 2.5, arcHalf: HALF * 0.5 },
    bonus: { missing: 1 }, seconds: { bleeding: 9 }, extras: [give({ share: 0.08 }, 'kill')],
    heavy: true, hitPause: 0.07, shake: 0.35,
  },
  blood_oath: {
    does: 'Everyone within 6 metres comes at you, and for 8 seconds you hit harder.',
    cost: 0.05, cooldown: 13, times: [0.12, 0, 0.1], shape: round(6), seconds: { hyped: 8 }, extras: [pull(5)], shake: 0.25,
  },
  hurt_us_both: {
    does: 'A fifth of your Health, and everything within 4 metres. One take.',
    cost: 0.2, cooldown: 14, times: [0.4, 0.12, 0.25], shape: round(4), bonus: { missing: 1 },
    extras: [give({ share: 0.12 }, 'kill'), knock(14)], heavy: true, hitPause: 0.2, shake: 1,
  },
};

const ILLUSIONIST = {
  over_here: {
    does: 'You are over there now. The one they are hitting is not you, and it explodes.',
    cost: 8, cooldown: 6, times: [0.05, 0, 0.1], shape: { kind: 'blink', distance: 4.5 }, hits: 'self', without: ['status'],
    extras: [decoy(1, 2.7)],
  },
  conjure_puddle: {
    does: 'A puddle that was not there. They are soaked, slow and embarrassed by it.',
    cost: 7, cooldown: 5, times: [0.15, 0, 0.12], shape: { kind: 'circle', radius: 2.1, range: 7, duration: 5, tick: 0.5 },
    share: 0.35, extras: [slow(1.5)],
  },
  several_of_me: {
    does: 'Three more of you, all round. Each one they hit goes off in their faces.',
    cost: 10, cooldown: 13, times: [0.1, 0, 0.1], shape: SELF, hits: 'self', without: ['status'],
    extras: [onSelf('shielded', 2), decoy(3, 4, 1.9)],
  },
  phantom_pie: {
    does: 'A pie. It is not real. What it does to their confidence is.',
    cost: 9, cooldown: 4, times: [0.12, 0, 0.12], shape: { kind: 'circle', radius: 1.8, range: 8, delay: 0.4, lobbed: true },
    share: 1.4, shake: 0.2,
  },
  hex_of_tripping: {
    does: 'Four of them fall over the same nothing.',
    cost: 12, cooldown: 10, times: [0.2, 0, 0.12], shape: { kind: 'chain', range: 8, jumps: 3, jumpRange: 5 },
    seconds: { stunned: 1.4 }, extras: [damage('blunt', 0.5, 'reflex')],
  },
  cruel_jest: {
    does: 'Told to a whole row of them. Hurts more if they had lost heart already.',
    cost: 11, cooldown: 5.5, times: [0.18, 0, 0.14], shape: { kind: 'cone', range: 5.5, arcHalf: HALF * 0.2 },
    bonus: { against: { demoralized: 1.4 } }, hitPause: 0.05, shake: 0.25,
  },
  switcheroo: {
    does: 'Six metres off in an instant, two seconds off your cooldowns, and two of you left behind.',
    cost: 13, cooldown: 11, times: [0.05, 0, 0.08], shape: { kind: 'blink', distance: 6.5 }, hits: 'self', without: ['shove'],
    extras: [decoy(2, 4, 0.8)],
  },
  grand_illusion: {
    does: 'Seven of you. The whole arena is illusionist, and all of it explodes.',
    cost: 24, cooldown: 24, times: [0.3, 0, 0.15], shape: SELF, hits: 'self', without: ['status'],
    extras: [rush(6), decoy(7, 8, 3, 1.5)], shake: 0.5,
  },
};

/**
 * How much of its damage each class's skills keep, to bring the classes level. These are
 * the only numbers to change for that: `node scripts/balance.mjs` measures what they do.
 */
export const CLASS_WEIGHT = {
  crossing_guard: 1.95, forklift_operator: 1.4, bouncer: 1, repo_agent: 0.72, courier: 1.05,
  line_cook: 0.72, barber: 1.3, exterminator: 0.68, pyrotechnician: 0.75,
  notary: 2, auditor: 0.74, day_trader: 0.7, temp: 2.9, process_server: 1.05,
  lifeguard: 2.35, pharmacist: 0.68, grief_counselor: 1.25, paramedic: 1.05,
  roadie: 0.78, influencer: 1.75, auctioneer: 0.88, stunt_double: 0.68, rodeo_clown: 0.82,
};

export const CLASS_SKILLS = {
  ...BOUNCER, ...SENTINEL, ...PILOT, ...RUNNER, ...REPO,
  ...COOK, ...DUELIST, ...PLAGUE, ...PYRO,
  ...NOTARY, ...ORACLE, ...TRADER, ...ASSASSIN, ...TEMP,
  ...CLERIC, ...TIDE, ...PHARMACIST, ...PSION,
  ...BARD, ...INFLUENCER, ...AUCTIONEER, ...STUNT, ...ILLUSIONIST,
};
