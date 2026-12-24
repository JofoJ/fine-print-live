// What Live adds to a copied perk: rules of its own beside the main game's numbers, and
// a text that says so, or that says in Live's words what a gauge or a View was. The five starting races each get something to feel in the first
// room they walk into. The keys are kinds of perk like any other: `derive` reads them,
// and no rule asks what race anyone is.

export const LIVE_PERKS = {
  read_the_terms: {
    text: 'You earn 10% more XP. Each kill takes 2 seconds off all your cooldowns, as per clause 4.',
    killCooldown: 2,
  },
  five_finger: {
    text: 'Your first hit on each monster shakes 2 gold out of it. Shop prices are 15% lower.',
    pickpocket: 2,
  },
  load_bearing: {
    text: 'Hits do not push you, make you flinch or stop your swing. Blunt damage is resisted. You cannot bleed.',
    steady: true,
  },
  drawn_to_light: {
    text: 'Your dodge carries you 35% further and costs 2 less Stamina. Fire hurts more.',
    rollMult: 1.35,
  },
  swamp_gut: {
    text: 'Each kill feeds you 6% of your max Health. Toxic damage is resisted. You cannot be poisoned.',
    killHeal: 0.06,
  },
  quick_draw: { text: 'For the first 4 seconds of a fight you move faster and your cooldowns run twice as fast. Apologies can be drafted later.' },
  head_start: { text: 'For the first 10 seconds of a fight you move faster and your cooldowns run twice as fast. Notice was given, to nobody.' },
  on_duty: { text: 'For the first 6 seconds of a fight you move faster and your cooldowns run twice as fast. The tide waits for no one.' },
  early_bird: { text: 'For the first 6 seconds of a fight you move faster and your cooldowns run twice as fast. The worm has retained counsel.' },
  showboat: { text: 'Your viewers are up 25%. Your dignity is paid out separately, in full, to someone else.' },
  engagement: { text: 'Your viewers are up 50%. Some of them are even people.' },
};
