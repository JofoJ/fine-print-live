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
  head_start: { hpMult: 1.25, text: 'For the first 10 seconds of a fight you move faster and your cooldowns run twice as fast. Your max Health is 25% higher.' },
  on_duty: { text: 'For the first 6 seconds of a fight you move faster and your cooldowns run twice as fast. The tide waits for no one.' },
  early_bird: { text: 'For the first 6 seconds of a fight you move faster and your cooldowns run twice as fast. The worm has retained counsel.' },
  showboat: { text: 'Your viewers are up 25%. Your dignity is paid out separately, in full, to someone else.' },
  engagement: { text: 'Your viewers are up 50%. Some of them are even people.' },
  // ---- The classes ---------------------------------------------------------------
  thick_neck: { text: 'Your max Health is 25% higher. Most of it is neck.' },
  regulars: { text: 'Whoever hits you up close takes twice as much back. The regulars stopped trying.' },
  right_of_way: { text: 'A dodge leaves you Shielded for 1.6 seconds. The plating is under warranty review.' },
  hand_signals: { text: 'Each hit you take while Shielded takes 2 seconds off your cooldowns. Every hit you stop is kept, and spent.' },
  certified: { hpMult: 1.4, text: 'Your swings reach a third further, and your max Health is 40% higher. The off switch was extra.' },
  residual: { hpMult: 0.75, text: 'Burning, poison and bleeding you cause deal 50% more. Your max Health is 25% lower. It is very loyal.' },
  mise_en_place: { hpMult: 1.45, text: 'Your fire and sharp damage are 15% higher, and your max Health by 45%. You taste as you go.' },
  same_day: { hpMult: 1.4, text: 'You move and recharge 15% faster, and have 40% more max Health. You skip the parts of the room that are in the way.' },
  tips_appreciated: { text: 'Each kill takes 2.5 seconds off your cooldowns. You leave through the gap they left.' },
  clean_getaway: { text: 'Dodging costs less Stamina, and nothing can slow you. The engine was left on.' },
  off_the_top: { text: '15% of your hits are critical, for half as much again. The duel is to first blood.' },
  straight_razor: { text: 'Your critical hits deal double damage. The flourish was not strictly necessary. Neither was the duel.' },
  infestation: { text: 'When an enemy you poisoned goes down, the poison moves to the nearest one. It had always wanted to travel.' },
  encore: { text: 'Each kill gives you 8 MP. Everything burns. Some of it burns usefully.' },
  binding_language: { text: 'Ailments you cause last 3 seconds longer, except Stunned. The wording was very thorough.' },
  addendum: { text: 'Each skill that is not the one you used last takes a second off your cooldowns. It was in smaller letters.' },
  on_call: { text: 'You regain MP all the time, without hitting anything. The deity has asked you to pace yourself.' },
  generic_brand: { text: 'Items you use do 50% more. Same ingredients, plainer label, fewer promises.' },
  free_samples: { text: 'Items have a 30% chance not to be used up. Please do not ask about the first batch.' },
  talk_therapy: { partyLeech: 0.06, text: 'Some of the damage you deal heals you, or whoever near you needs it more. Their pain has been rehomed.' },
  one_more_song: { text: 'Your skills have a 20% chance to cost nothing. It is never one more song.' },
  backline: { text: 'Your max MP is 25% higher. There is always another verse. The audience has checked.' },
  going_viral: { text: 'Each kill and each combo adds 6% to your damage for the fight, up to 30%. It is contagious.' },
  going_twice: { text: 'A quarter of your aimed skills repeat at half strength. Going three times was ruled excessive.' },
  fast_talker: { text: 'You move and recharge 10% faster. Nobody has found the place to interrupt.' },
  take_two: { text: 'Once a fight, a hit that would down you leaves you at 1 Health. The first take was unusable.' },
  own_stunts: { text: 'Below half Health, you deal 40% more damage. The insurers have asked not to be told.' },
  crowd_favorite: { text: 'Each hit you dodge takes 1.5 seconds off your cooldowns. While they looked over there, you got on with it.' },
  summary_judgment: { text: 'You deal 30% more to enemies below 30% Health. Past a certain point there is no coming back. You are the point.' },
};
