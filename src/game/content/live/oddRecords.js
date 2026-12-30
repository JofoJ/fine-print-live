// The attacks that a perk or a piece of gear sets off by itself, as records like a
// skill's. The power of their damage is the perk's, and its stat the wearer's best, but for
// what a weapon sets off, which has its own.

import { deepFreeze } from '../../../core/freeze.js';

const record = (id, shape, effects, rest = {}) => ({
  id, hits: 'foes', heavy: false, hitPause: 0, shake: 0, aoe: true, shape, effects, ...rest,
});

export const ODD_RECORDS = deepFreeze({
  understudy: record('understudy', { kind: 'circle', radius: 2.2, range: 0 }, [{ kind: 'damage', type: 'emotional' }]),
  low_tide: record('low_tide', { kind: 'circle', radius: 5, range: 0 }, [{ kind: 'pull', reach: 4.5, gap: 0.5 }]),
  in_orbit: record('in_orbit', {
    kind: 'circle', radius: 1.9, range: 0, duration: 5, tick: 0.5, follow: true, blades: 3,
  }, [{ kind: 'damage', type: 'sharp' }]),
  carrying_voice: record('carrying_voice', {
    kind: 'projectile', speed: 13, range: 8, radius: 0.7, burst: 0, pierce: true, wall: 1.7,
  }, [{ kind: 'damage', type: 'shock' }, { kind: 'knockback', force: 3 }]),
  // What standing your ground does to whoever is near it.
  stood_ground: record('stood_ground', { kind: 'circle', radius: 3.4, range: 0 }, [{ kind: 'damage', type: 'blunt' }, { kind: 'knockback', force: 5 }]),
  own_rain: record('own_rain', { kind: 'circle', radius: 3, range: 0, duration: 3, tick: 1 }, [{ kind: 'status', id: 'soaked', seconds: 3, to: 'target' }]),
  claimed_ground: record('claimed_ground', { kind: 'circle', radius: 3.2, range: 0, duration: 5, tick: 0.5 }, [{ kind: 'damage', type: 'emotional' }]),
  // What a swing leaves for later, on the ground it cut: its damage is a share of the swing's own.
  late_cut: record('late_cut', { kind: 'circle', radius: 1.5, range: 0, delay: 1.2 }, [{ kind: 'damage', type: 'sharp' }, { kind: 'knockback', force: 1.5 }], { shake: 0.12 }),
  // The ground a dodge leaves behind, which lasts longer for whoever is on it than for anybody else.
  slow_minute: record('slow_minute', { kind: 'circle', radius: 2.8, range: 0, duration: 3, tick: 0.5 }, [{ kind: 'damage', type: 'emotional' }, { kind: 'slow', seconds: 1 }]),
  // Whoever's foot it is, it is a moment behind the hit that brought it down.
  tread: record('tread', { kind: 'circle', radius: 2.7, range: 0, delay: 0.55 }, [{ kind: 'damage', type: 'blunt' }, { kind: 'knockback', force: 4 }], { heavy: true, hitPause: 0.05, shake: 0.35 }),
  // Where a skill was used from: nothing by itself, until whoever used it is back.
  lap_mark: record('lap_mark', { kind: 'circle', radius: 1.1, range: 0, duration: 6, tick: 6 }, []),
  lap_run: record('lap_run', { kind: 'circle', radius: 4.4, range: 0 }, [{ kind: 'damage', type: 'shock' }, { kind: 'knockback', force: 3 }], { shake: 0.2 }),
  // The other half of a hit. It has the type that the hit had.
  sent_back: record('sent_back', {
    kind: 'projectile', speed: 17, range: 11, radius: 0.55, burst: 0, pierce: true, wall: 1.1,
  }, [{ kind: 'damage', type: 'blunt' }, { kind: 'knockback', force: 4 }]),
  // What a wheel gives that is not kept.
  first_prize: record('first_prize', { kind: 'circle', radius: 3.2, range: 0, delay: 0.35 }, [{ kind: 'damage', type: 'fire' }, { kind: 'knockback', force: 3 }], { heavy: true, shake: 0.25 }),
  // What the third hit of a hammer that quakes sends along the floor: swings.js says what it deals.
  aftershock: record('aftershock', { kind: 'wave', radius: 3.4, speed: 9, width: 0.7 }, [
    { kind: 'damage', type: 'blunt' }, { kind: 'knockback', force: 2.4 },
  ]),
});
