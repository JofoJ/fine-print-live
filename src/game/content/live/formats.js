// Format Changes: perks that change how a contestant plays, not how much of anything it
// has. One stands beside the two perks of three of the milestones, dealt from the run seed,
// so two runs do not offer the same. What each key does is oddPerks.js's; `solo` is derive's too.

export const FORMATS = {
  contact_sport: {
    id: 'contact_sport',
    name: 'Contact Sport',
    text: 'Your dodge hits everyone you roll through, and each takes 1 second off your cooldowns. Nobody has said which sport.',
    rollHit: { power: 0.8, hasten: 1 },
  },
  billable_swings: {
    id: 'billable_swings',
    name: 'Billable Swings',
    text: 'Each enemy a swing lands on takes 0.4 seconds off your cooldowns. Swings are rounded up to the nearest hour.',
    swingHaste: 0.4,
  },
  one_trick_contract: {
    id: 'one_trick_contract',
    name: 'One-Trick Contract',
    text: 'Key 1 of your first bar hits 40% harder and recharges twice as fast. If it is one that hits, the others recharge at half speed. The pony has signed too.',
    solo: { potency: 1.4, own: 2, others: 0.5 },
  },
  standing_engagement: {
    id: 'standing_engagement',
    name: 'Standing Engagement',
    text: 'Stand still for a second and you deal 35% more until you walk. Attacking is not walking. The floor has agreed to hold.',
    planted: { after: 1, dealt: 1.35 },
  },
  pay_per_cast: {
    id: 'pay_per_cast',
    name: 'Pay Per Cast',
    text: 'Each skill you use costs 4 gold, and you deal 30% more for 3 seconds. No gold, no bonus. Change is not given.',
    paid: { gold: 4, dealt: 1.3, seconds: 3 },
  },
};

/** The keys that oddPerks.js acts on, in formats and in gear. */
export const ODD_KEYS = Object.freeze([
  'rollHit', 'swingHaste', 'solo', 'planted', 'paid', 'understudy', 'dragBack', 'orbit', 'carry', 'joined',
  'stance', 'rain', 'limelight', 'cover', 'alternate', 'claim',
  'late', 'defer', 'minute', 'undo', 'again',
  'far', 'tread', 'crowded', 'small', 'kept', 'fall', 'large',
  'other', 'lap', 'sendback', 'firsts', 'applause', 'wheel',
]);
