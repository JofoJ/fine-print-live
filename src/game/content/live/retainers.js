// The Retainers of The Season: what a contestant may bring into a run once it has been bought with
// Royalties. One at a time, so somebody who has them all is no stronger than somebody with one.
// `perk` is a perk record, which `derive` reads; `items` and `gold` are more to begin with.

import { deepFreeze } from '../../../core/freeze.js';

const retainer = (id, name, price, text, aside, more) => [id, { id, name, price, text, aside, perk: null, items: {}, gold: 0, ...more }];

export const RETAINERS = deepFreeze(Object.fromEntries([
  retainer('catering', 'Catering', 10, 'Start with one more Healing Potion', 'Dietary requirements were noted, then lost.',
    { items: { healing_potion: 1 } }),
  retainer('petty_cash', 'Petty Cash', 10, 'Start with 60 gold', 'Receipts are expected. So is disappointment.', { gold: 60 }),
  retainer('warm_up_act', 'Warm-Up Act', 15, 'Start with your Encore half full', 'They clapped for somebody else. You may keep it.',
    { perk: { startEncore: 0.5 } }),
  retainer('second_reading', 'Second Reading', 20, 'Once a run, swap the Addenda on offer for three from another sponsor',
    'Nobody has ever asked for a second one before.', { perk: { redraws: 1 } }),
  retainer('stunt_insurance', 'Stunt Insurance', 25, 'Once a run, stand up at 10% Health instead of going down',
    'The excess is everything you own.', { perk: { standUp: 0.1 } }),
]));
