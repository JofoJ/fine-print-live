// What a following is worth: at each milestone a contestant chooses one of two perks,
// for good. Whole records, joined to the copied perks in `content/index.js` and read
// through `derive` like a race's or a trinket's.

export const MILESTONES = [
  { at: 100, perks: ['loyalty_discount', 'tip_jar'] },
  { at: 400, perks: ['crowdfunded_vitality', 'educational_programming'] },
  { at: 1000, perks: ['advance_screening', 'front_row_seats'] },
  { at: 2500, perks: ['walk_on_music', 'bulk_mail'] },
  { at: 5000, perks: ['renewed_for_a_season', 'superfan_supplies'] },
];

export const SUBSCRIBER_PERKS = {
  loyalty_discount: {
    id: 'loyalty_discount',
    name: 'Loyalty Discount',
    text: 'Shop prices are 10% lower. The loyalty is theirs. The discount is yours.',
    priceMult: 0.9,
  },
  tip_jar: {
    id: 'tip_jar',
    name: 'Tip Jar, Enchanted',
    text: 'Monsters pay 20% more gold. The jar has begun making eye contact.',
    goldMult: 1.2,
  },
  crowdfunded_vitality: {
    id: 'crowdfunded_vitality',
    name: 'Crowdfunded Vitality',
    text: 'Your max Health is 8% higher. Backers have been promised updates.',
    hpMult: 1.08,
  },
  educational_programming: {
    id: 'educational_programming',
    name: 'Educational Programming',
    text: 'You earn 10% more XP. A regulator insisted that somebody learn something.',
    xpMult: 1.1,
  },
  advance_screening: {
    id: 'advance_screening',
    name: 'Advance Screening',
    text: "Read a room's card from outside its shut door. Spoilers are a benefit of membership.",
    previewRooms: true,
  },
  front_row_seats: {
    id: 'front_row_seats',
    name: 'Front-Row Seats',
    text: 'Your viewers are up 20%. Those closest should expect to get wet.',
    viewsMult: 1.2,
  },
  walk_on_music: {
    id: 'walk_on_music',
    name: 'Walk-On Music',
    text: 'For the first 5 seconds of a fight you move faster and your cooldowns run twice as fast.',
    startGauge: 250,
  },
  bulk_mail: {
    id: 'bulk_mail',
    name: 'Bulk Mail',
    text: 'Every Parcel holds one more item. The postage has been added to your tab.',
    parcelItems: 1,
  },
  renewed_for_a_season: {
    id: 'renewed_for_a_season',
    name: 'Renewed for a Season',
    text: 'Once a floor, you stand up at 30% Health instead of dying. The ratings insisted.',
    standUp: 0.3,
  },
  superfan_supplies: {
    id: 'superfan_supplies',
    name: 'Superfan Supplies',
    text: 'Your items are 20% stronger. Each comes with a letter you should not read.',
    itemMult: 1.2,
  },
};
