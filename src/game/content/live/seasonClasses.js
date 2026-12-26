// The classes a season can be played as, and what each goes in with: a weapon, the `other` one that Royalties
// buy, and two skills. That pair has to stand on its own for a whole run: one that is paid for in Health comes with
// one that gives some back. Royalties also buy a choice of the first, and never of the second, which is what holds
// the pair up: with both free, bots won 18 runs in 100 fewer.

import { deepFreeze } from '../../../core/freeze.js';

export const SEASON_CLASSES = deepFreeze({
  bouncer: { weapon: 'starter_club', other: 'tide_staff', skills: ['halt_mortal', 'ward_of_warding'] },
  pyrotechnician: { weapon: 'mostly_fire_wand', other: 'arc_lance', skills: ['cinder_bolt', 'scatterflame'] },
  stunt_double: { weapon: 'brass_knuckles', other: 'dull_dagger', skills: ['blood_price', 'scar_tissue'] },
});
