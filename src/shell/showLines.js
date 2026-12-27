// What Clause says about the show around the fight: milestones, Parcels and sponsors.
// Pure: an event's name and what it carries give one line, or null for one with none.

import { SPONSORS } from '../game/content/live/sponsors.js';

const MILESTONES = {
  100: 'One hundred subscribers. They have asked for something in return, and it is at the cot.',
  400: 'Four hundred people now follow your career. Several believe it is scripted. Choose a perk at the cot.',
  1000: 'One thousand subscribers. You are legally a program. There is a perk waiting at the cot.',
  2500: 'Two thousand five hundred. The merchandise has your face on it. Your cut is a perk, at the cot.',
  5000: 'Five thousand subscribers. The Show can no longer afford to lose you quietly. See the cot.',
  10000: 'Ten thousand subscribers. From here on, a full house does something. See the cot.',
  25000: 'Twenty-five thousand. You have a fan club, and it has a schism. Pick a perk at the cot.',
  50000: 'Fifty thousand subscribers. You may no longer be described as an unknown. The cot has terms.',
  100000: 'One hundred thousand. A small kingdom has declared you its principal export. See the cot.',
  175000: 'One hundred and seventy-five thousand. Your action figure has outlived two of you. To the cot.',
  300000: 'Three hundred thousand subscribers. Your dodges are being studied. There is a perk at the cot.',
  500000: 'Half a million. The Show has begun to say it discovered you. Collect a perk at the cot.',
  800000: 'Eight hundred thousand subscribers. There is nobody left to impress, and one more perk at the cot.',
};

const GRANTED = {
  crumpled: 'A Parcel has arrived. It has had a difficult journey, and would like you to know.',
  standard: 'A Standard Parcel, handled with the standard amount of care. Open it at a mail slot.',
  priority: 'A Priority Parcel. The priority was not specified. Open it at a mail slot.',
  express: 'An Express Parcel. It passed you twice on the way here. Open it at a mail slot.',
  certified: 'A Certified Parcel. Somebody has sworn, under oath, that it is a parcel.',
  notarized: 'A Notarized Parcel. Three witnesses signed for it. Two are still with us.',
};

const OPENED = {
  crumpled: 'Contents may have settled. So may your expectations.',
  standard: 'Opened. The Show considers this matter, and this Parcel, closed.',
  priority: 'Somebody packed that in a hurry, and somebody else will hear about it.',
  express: 'Overnight delivery. Nobody has said which night.',
  certified: 'Everything in there is authentic. The certificate is a copy.',
  notarized: 'Signed, sealed, and mostly legal. Enjoy it before the appeal.',
};

/** For each sponsor: as it offers because it likes what it saw, as it signs, as it sends, as it throws, as it is let go. */
const BY_SPONSOR = {
  grubb: {
    offer: 'Grubb & Daughter have watched you nearly die, repeatedly, and see a customer.',
    signed: 'Signed with Grubb & Daughter. Please go on bleeding. It is wonderful for the brand.',
    delivery: 'Grubb & Daughter have sent something. The daughter would like the bottle back.',
    drop: 'Grubb & Daughter! A potion, incoming. Stand clear of the cork.',
    dropped: 'Grubb takes it badly. The daughter had already printed the labels.',
  },
  ossuary: {
    offer: 'Madame Ossuary admires how thoroughly you finish things. She would like the leftovers.',
    signed: 'Signed with Madame Ossuary. She has asked for your measurements. Do not ask which.',
    delivery: 'Something from Madame Ossuary. The previous owner no longer needs it.',
    drop: 'Madame Ossuary sends her regards, at speed. Mind your head.',
    dropped: 'Madame Ossuary understands. She will see you again regardless. Everyone does.',
  },
  kindly_void: {
    offer: 'The Kindly Void has expressed an interest in your continued existence. This is new for it.',
    signed: 'Signed with the Kindly Void. It hugged the contract. We are drafting another contract.',
    delivery: 'The Kindly Void has sent you a present. It hopes that you are eating.',
    drop: 'The Kindly Void saw that, and is worried. Something is falling out of it.',
    dropped: 'The Kindly Void says that it is fine. The lights on nine floors say otherwise.',
  },
  vex: {
    offer: 'Vex Halloran has notes on your footwork. Vex has notes on everybody. Yours are shorter.',
    signed: 'Signed with Vex Halloran. She says to bend your knees. She has said it four times.',
    delivery: 'A package from Vex Halloran. The note reads, in full, "Better."',
    drop: 'Vex Halloran has thrown you something. She expects you to catch it properly.',
    dropped: 'Vex Halloran nods once and leaves. You were not meant to see her go.',
  },
  brazen_choir: {
    offer: 'The Brazen Choir heard you hit something. All twelve of them would like to harmonize.',
    signed: 'Signed with the Brazen Choir. You will receive twelve invoices, in four-part harmony.',
    delivery: 'The Brazen Choir has delivered. Do not hold it near a flame, or a chorus.',
    drop: 'Incoming, from the Brazen Choir. That whistling is the second verse.',
    dropped: 'The Brazen Choir has stopped singing. The silence will be billed separately.',
  },
  duchess: {
    offer: 'The Duchess of Static finds your chemistry amusing. She does not find much amusing.',
    signed: 'Signed with the Duchess of Static. Do not shake on it. Somebody shook on it once.',
    delivery: 'A delivery from the Duchess of Static. The courier is being treated for it.',
    drop: 'The Duchess of Static has dropped something on purpose. It is the only way she drops things.',
    dropped: 'The Duchess of Static was never here. Your hair suggests that she was.',
  },
  unit_7: {
    offer: 'Unit 7 has observed that you work in volume. Unit 7 has no other criteria.',
    signed: 'Signed with Unit 7, Bulk Division. Your one signature has been rounded up to a gross.',
    delivery: 'Unit 7 has shipped. It regrets that it could not send fewer.',
    drop: 'Unit 7 has dispatched supplies overhead. There is no smaller size.',
    dropped: 'Unit 7 has processed your cancellation, forty-eight times.',
  },
  murn: {
    offer: 'Murn has noticed how much gold you walk around with. Murn is a friend to the trusting.',
    signed: 'Signed with Murn. He would prefer that you did not visit the bank. No reason was given.',
    delivery: 'A payment from Murn. He describes it as interest. So do we.',
    drop: 'Murn is protecting an investment. Please look up.',
    dropped: 'Murn accepts, and reminds you that there is a toll on the way out.',
  },
};

const lineOf = (sponsorId, kind) => (Object.hasOwn(BY_SPONSOR, sponsorId) ? BY_SPONSOR[sponsorId][kind] : null);

const LINES = {
  milestoneReached: ({ at }) => MILESTONES[at],
  parcelGranted: ({ tier, from }) => (Object.hasOwn(SPONSORS, from) ? null : GRANTED[tier]), // sponsorDelivery says it.
  parcelRefused: () => 'Your mail slot is full. The Parcel has been returned to somebody who wanted it.',
  parcelOpened: ({ tier }) => OPENED[tier],
  sponsorOffer: ({ offers }) => {
    const keen = offers.find(({ liked }) => liked);
    return keen ? lineOf(keen.id, 'offer') : 'Three sponsors have left contracts at the mail slot. None of them has read yours.';
  },
  sponsorSigned: ({ sponsorId }) => lineOf(sponsorId, 'signed'),
  sponsorDropped: ({ sponsorId }) => lineOf(sponsorId, 'dropped'),
  sponsorDelivery: ({ sponsorId }) => lineOf(sponsorId, 'delivery'),
  liveDrop: ({ sponsorId }) => lineOf(sponsorId, 'drop'),
  stoodUp: () => 'You were dead for a moment. The ratings disagreed, and the ratings have a lawyer.',
};

/** The events that have a line, for whoever shows them. Each carries its contestant's `id`. */
export const SHOW_EVENTS = Object.freeze(Object.keys(LINES));

/** Clause's line for one of the show's events, or null. */
export function showLine(type, payload = {}) {
  return (Object.hasOwn(LINES, type) ? LINES[type](payload) : null) ?? null;
}

/** Whom a neighbour came for, as Clause names them to everybody: the cart takes up one contestant, the rest are for all. */
export function cameFor({ id }, contestants) {
  const taken = contestants.find((contestant) => contestant.id === id);
  return taken ? { name: taken.name ?? 'the contestant' } : {};
}
