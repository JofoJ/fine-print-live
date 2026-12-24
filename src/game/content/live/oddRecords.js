// The attacks that a perk or a piece of gear sets off by itself, as records like a
// skill's. The power of their damage is the perk's, and its stat the wearer's best.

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
});
