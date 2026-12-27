// What a following is worth: at each milestone a contestant chooses one of two perks, or
// from 10,000 up one of three, for good. The first of the three asks for a Full House
// (fullHouse.js), and its `full` is what it does in one. Whole records, joined to the copied perks in `content/index.js` and read
// through `derive` like a race's or a trinket's.

import { DAMAGE_TYPES } from '../../statuses.js';

export const MILESTONES = [
  { at: 100, perks: ['loyalty_discount', 'tip_jar'] },
  { at: 400, perks: ['crowdfunded_vitality', 'educational_programming'] },
  { at: 1000, perks: ['advance_screening', 'front_row_seats'] },
  { at: 2500, perks: ['walk_on_music', 'bulk_mail'] },
  { at: 5000, perks: ['renewed_for_a_season', 'superfan_supplies'] },
  { at: 10000, perks: ['roar_of_the_crowd', 'merch_golem', 'stunt_insurance'] },
  { at: 25000, perks: ['applause', 'volume_license', 'meet_and_greet'] },
  { at: 50000, perks: ['flash_photography', 'plot_armor', 'syndication'] },
  { at: 100000, perks: ['standing_ovation', 'critical_acclaim', 'fourth_signature'] },
  { at: 175000, perks: ['lightning_round', 'prop_department', 'directors_cut'] },
  { at: 300000, perks: ['crowd_surfing', 'tour_boots', 'cliffhanger'] },
  { at: 500000, perks: ['prime_time', 'finale_clause', 'tenth_caller'] },
  { at: 800000, perks: ['sold_out', 'household_name', 'renewed_again'] },
];

const OF_ALL_TYPES = (mult) => Object.fromEntries(DAMAGE_TYPES.map((type) => [type, mult]));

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
  roar_of_the_crowd: {
    id: 'roar_of_the_crowd',
    name: 'Roar of the Crowd',
    text: 'In a Full House you deal 15% more. The front stalls have been issued with earplugs.',
    full: { dealt: 0.15 },
  },
  merch_golem: {
    id: 'merch_golem',
    name: 'Merch Golem',
    text: 'A room you clear pays gold for everyone watching, up to 100. The golem also does tote bags.',
    gatePay: 100,
  },
  stunt_insurance: {
    id: 'stunt_insurance',
    name: 'Stunt Insurance',
    text: 'The first hit you take in each fight does nothing. The premium was paid by a stranger.',
    waiver: true,
  },
  applause: {
    id: 'applause',
    name: 'Sustained by Applause',
    text: 'In a Full House you get back 1% of your Health a second. Clapping has been reclassified as medicine.',
    full: { regen: 0.01 },
  },
  volume_license: {
    id: 'volume_license',
    name: 'Arcane Volume License',
    text: 'Skills cost 20% less MP. You are now licensed for up to nine wizards.',
    mpCost: 0.8,
  },
  meet_and_greet: {
    id: 'meet_and_greet',
    name: 'Meet and Greet',
    text: 'You earn twice the favor with sponsors, so their Parcels come twice as often. Bring a pen.',
    favorMult: 2,
  },
  flash_photography: {
    id: 'flash_photography',
    name: 'Flash Photography',
    text: 'As a Full House starts, everyone near you is Stunned for 1.5 seconds. Flash photography is strictly encouraged.',
    full: { flash: 1.5 },
  },
  plot_armor: {
    id: 'plot_armor',
    name: 'Plot Armor, Enchanted',
    text: 'Your max Health is 10% higher. You are needed for the next episode.',
    hpMult: 1.1,
  },
  syndication: {
    id: 'syndication',
    name: 'Rerun in Syndication',
    text: '12% of your aimed skills happen twice. Residuals are payable to somebody.',
    echo: 0.12,
  },
  standing_ovation: {
    id: 'standing_ovation',
    name: 'Standing Ovation',
    text: 'In a Full House your cooldowns run 25% faster. Those in the balcony were standing already.',
    full: { recharge: 0.25 },
  },
  critical_acclaim: {
    id: 'critical_acclaim',
    name: 'Critical Acclaim',
    text: '12% more of your hits are critical. The critics were not harmed.',
    crit: 0.12,
  },
  fourth_signature: {
    id: 'fourth_signature',
    name: 'A Fourth Signature',
    text: 'You may sign one more sponsor. There was room at the bottom of the page.',
    moreSponsors: 1,
  },
  lightning_round: {
    id: 'lightning_round',
    name: 'Lightning Round',
    text: 'Every 10 seconds of a Full House, lightning strikes the nearest three enemies. No conferring.',
    full: { bolts: 10 }, triggers: [{ on: 'house', type: 'shock', power: 5, radius: 9, bolts: 3 }],
  },
  prop_department: {
    id: 'prop_department',
    name: 'Prop Department',
    text: '25% of the items you use are not used up. They were props.',
    itemSave: 0.25,
  },
  directors_cut: {
    id: 'directors_cut',
    name: "Director's Cut",
    text: 'You deal 35% more to enemies under 30% Health. It is longer, and everybody dies.',
    execute: 1.35,
  },
  crowd_surfing: {
    id: 'crowd_surfing',
    name: 'Crowd Surfing',
    text: 'In a Full House your dodges cost no Stamina. Please pass the contestant forward.',
    full: { freeDodge: true },
  },
  tour_boots: {
    id: 'tour_boots',
    name: 'Seven-League Tour Boots',
    text: 'You move 10% faster on foot. Six of the leagues were sold separately.',
    walkMult: 1.1,
  },
  cliffhanger: {
    id: 'cliffhanger',
    name: 'Cliffhanger',
    text: 'Under 30% Health you deal 30% more and draw twice the viewers. To be continued.',
    lowHpDealt: 1.3, brinkViews: 2,
  },
  prime_time: {
    id: 'prime_time',
    name: 'Prime Time',
    text: 'In a Full House you take 20% less damage. Nothing that bad may be shown at this hour.',
    full: { guard: 0.2 },
  },
  finale_clause: {
    id: 'finale_clause',
    name: 'Finale Clause',
    text: 'You deal 25% more to bosses. They have read the script, and are not happy with it.',
    bossDealt: 1.25,
  },
  tenth_caller: {
    id: 'tenth_caller',
    name: 'Tenth Caller',
    text: 'Every tenth enemy you beat readies all your skills. Please stay on the line.',
    tenth: true,
  },
  sold_out: {
    id: 'sold_out',
    name: 'Sold Out, All Realms',
    text: 'A Full House starts sooner, what your perks do in one is half as strong again, and you deal 15% more in one. Touts will be hexed.',
    full: { sooner: 0.75, boost: 1.5, plain: 0.15 },
  },
  household_name: {
    id: 'household_name',
    name: 'Household Name',
    text: 'You deal 15% more. Some of the households are haunted.',
    dealt: OF_ALL_TYPES(1.15),
  },
  renewed_again: {
    id: 'renewed_again',
    name: 'Renewed Again',
    text: 'Once more a floor, you stand up at 30% Health instead of dying. The network has stopped asking.',
    standUp: 0.3,
  },
};
