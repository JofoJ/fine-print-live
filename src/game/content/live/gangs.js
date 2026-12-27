// Who fights over The Blocks, and by what numbers. Which block is whose at the start is the
// floor's own drawing (world/floors/theBlocks.js); the rule is game/turf.js.

import { deepFreeze } from '../../../core/freeze.js';

/**
 * By id: the gang's `name`, who comes to take a block back (`raid`), who keeps one that has been
 * lost to it again (`holdouts`), and whom it sends to stand by the Kingpin while it is unbroken.
 */
export const GANGS = deepFreeze({
  warranties: {
    name: 'The Void Warranties', raid: ['aftermarket', 'tinkerer', 'stringer'], holdouts: ['aftermarket', 'aftermarket', 'tinkerer'], bodyguard: 'aftermarket',
  },
  change: {
    name: 'Exact Change', raid: ['vendetta', 'expired_meter', 'stringer'], holdouts: ['vendetta', 'expired_meter', 'expired_meter'], bodyguard: 'expired_meter',
  },
  choir: {
    name: 'The Static Choir', raid: ['backup_singer', 'backup_singer', 'stringer'], holdouts: ['feedback', 'backup_singer', 'backup_singer'], bodyguard: 'backup_singer',
  },
});

/**
 * `needed` blocks held at once unseal the tower. A gang raids `raids` times and no more. The first
 * raid may come `first` seconds after a block is taken and the next `every` seconds after the last is
 * over; one is answered within `answer` seconds, of which none pass while anybody is in a fight.
 * A stall takes `off` this share of what the shop asks. Whoever has fallen `advised` times to a leader
 * is told of a block that would cost him a guard.
 */
export const TURF_TUNING = deepFreeze({ needed: 4, raids: 2, first: 45, every: 100, answer: 75, off: 0.2, advised: 2 });
