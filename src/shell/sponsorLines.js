// What a sponsor says as somebody comes to its desk in The Season, in its own voice and not in
// Clause's. Pure: who is asked, and how it stands with them, give one line.

import { ADDENDA, ADDENDUM_SPONSORS, readAddendum } from '../game/content/live/addenda.js';

const LOW = 0.35;

/** For each: as they meet for the first time in a run, as it comes back, as it sees somebody badly hurt, and with a Joint Venture to offer. */
const LINES = {
  duchess: {
    meet: ['Do not shake my hand, darling. People have tried.', 'You are dry. We shall see to that.'],
    again: ['You again. Your hair is finally doing something.', 'I had the weather brought round.', 'They conduct so beautifully once they are wet.'],
    hurt: ['You look dreadful. Stand near something metal.'],
    joint: ['I have brought a guest. Try not to touch us both at once.'],
  },
  vex: {
    meet: ['Your left foot is late. The rest of you can be saved.', 'I have watched the tape. We start with your feet.'],
    again: ['Better. Nobody hit you while I was looking.', 'Still flinching. Flinch sideways and we can use it.', 'Move late. Hit once. Go home.'],
    hurt: ['That is what standing still costs. Take one of these.'],
    joint: ['I do not work with partners. This one asked nicely.'],
  },
  kindly_void: {
    meet: ['Oh, hello. You look cold. Come nearer.', 'I made room for you. I made room for everybody.'],
    again: ['You came back! Hardly anything does.', 'I have been thinking of you, at a great distance.', 'I will hold them. You take your time.'],
    hurt: ['You are hurt. I will have a word with them. They will not enjoy it.'],
    joint: ['I made a friend. We made you something together.'],
  },
  brazen_choir: {
    meet: ['ONE, two, three, FOUR. That was the audition. You are in.', 'We are twelve voices and one very large bang.'],
    again: ['AGAIN, from the top, and LOUDER.', 'The tenors loved the last room. There is very little of it left.', 'You were flat. So were they. WELL DONE.'],
    hurt: ['You sound FAINT, dear. Allow us to cover for you.'],
    joint: ['A DUET! We have been told to share the microphone.'],
  },
  grubb: {
    meet: ['Freshly bottled! My daughter did the labels. Read the labels.', 'First one is free. The rest is also free. It is a trial.'],
    again: ['Back for more! Any swelling? Good swelling, or the other sort?', 'She has improved the recipe. It moves less.', 'Do shake it first. Then stand well back from it.'],
    hurt: ['Look at the state of you! Our favorite kind of customer.'],
    joint: ['We have gone into business with somebody. Mind the fumes.'],
  },
  ossuary: {
    meet: ['Come in, dear. Everything here belonged to somebody.', 'One previous owner. They will not be back for it.'],
    again: ['You bring me such lovely stock.', 'Do finish your work, dear. I dislike leftovers.', 'I have kept something by. It was still warm.'],
    hurt: ['No, no, dear. I am not measuring you. I am only looking.'],
    joint: ['A joint estate, dear. Both of us will be at the reading.'],
  },
  unit_7: {
    meet: ['GREETINGS, VALUED CUSTOMER. MINIMUM ORDER: EVERYBODY.', 'UNIT 7 CANNOT SHIP ONE. UNIT 7 HAS TRIED.'],
    again: ['REPEAT CUSTOMER DETECTED. CRATE SIZE INCREASED.', 'YOUR LAST ORDER ARRIVED ON FIRE. AS ORDERED.', 'UNIT 7 HAS COUNTED THE NEXT ROOM. IT IS A BULK ORDER.'],
    hurt: ['CUSTOMER IS DAMAGED. RETURNS ARE NOT ACCEPTED. PLEASE CONTINUE.'],
    joint: ['TWO SENDERS. ONE CRATE. THIS SIDE UP.'],
  },
  murn: {
    meet: ['You will be crossing a few bridges. I own them.', 'Let us talk about what your money does while you are fighting.'],
    again: ['Your account is in good order. Theirs is about to close.', 'Spend nothing. It suits you.', 'I took the liberty of billing the next room.'],
    hurt: ['You are a poor risk today. I like the rates on a poor risk.'],
    joint: ['A merger. My half is the half with the money in it.'],
  },
};

const pick = (lines, turn) => lines[turn % lines.length];

/**
 * A line from `sponsor` for whoever stands at its desk: `addenda` is what they hold, `health` the share they have left,
 * `joint` whether a Joint Venture is on the desk and `turn` any number that changes from room to room.
 */
export function greetingOf(sponsor, { addenda = {}, health = 1, joint = false, turn = 0 } = {}) {
  const lines = LINES[sponsor];
  if (joint) return pick(lines.joint, turn);
  if (health <= LOW) return pick(lines.hurt, turn);
  return pick(heldOf(sponsor, addenda).length > 0 ? lines.again : lines.meet, turn);
}

/** What somebody holds of a sponsor's, as a player reads it. */
export const heldOf = (sponsor, addenda = {}) => Object.values(addenda).filter(({ id }) => ADDENDA[id]?.sponsor === sponsor).map(readAddendum);

/** Every line there is, for a test. */
export const allGreetings = () => ADDENDUM_SPONSORS.flatMap((id) => Object.values(LINES[id]).flat());
