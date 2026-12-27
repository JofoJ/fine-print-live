// The classes a season can be played as, and what each goes in with: a weapon, the `other` one that Royalties
// buy, and two skills. That pair has to stand on its own for a whole run: one that is paid for in Health comes with
// one that gives some back. Royalties also buy a choice of the first, and never of the second, which is what holds
// the pair up: with both free, bots won 18 runs in 100 fewer. `never` is what may
// not be that first one: beside Scar Tissue, Transfusion makes a second skill that gives Health back, and with Blink
// Strike, which a kill has ready again, bots won 98 runs in 100 or more. `less` is what
// is left out of the pack for the other weapon, and `lessText` says so: up close, bots won 8 runs in 100 more with the Arc Lance.

import { deepFreeze } from '../../../core/freeze.js';

export const SEASON_CLASSES = deepFreeze({
  bouncer: { weapon: 'starter_club', other: 'tide_staff', skills: ['halt_mortal', 'ward_of_warding'], never: [], less: {} },
  pyrotechnician: { weapon: 'mostly_fire_wand', other: 'arc_lance', skills: ['cinder_bolt', 'scatterflame'], never: [], less: { healing_potion: 1 }, lessText: 'One Healing Potion fewer.' },
  stunt_double: { weapon: 'brass_knuckles', other: 'dull_dagger', skills: ['blood_price', 'scar_tissue'], never: ['transfusion'], less: {} },
  courier: { weapon: 'dull_dagger', other: 'tide_staff', skills: ['target_lock', 'fast_forward'], never: ['blink_strike'], less: {} },
  grief_counselor: { weapon: 'mostly_fire_wand', other: 'dull_dagger', skills: ['probing_question', 'psychic_wail'], never: [], less: {} },
  lifeguard: { weapon: 'tide_staff', other: 'dull_dagger', skills: ['water_jet', 'lifeline'], never: [], less: {} },
  roadie: { weapon: 'arc_lance', other: 'stun_baton', skills: ['sonic_spike', 'fanfare'], never: [], less: {} },
  process_server: { weapon: 'dull_dagger', other: 'arc_lance', skills: ['marked_for_later', 'lie_in_wait'], never: [], less: {} },
});
