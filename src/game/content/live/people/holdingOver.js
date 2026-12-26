// Lesser Haven's fourth visit, Floor 12, "Holding Over": what its ten residents say there, the
// two who are only met there, the favours, the signs, and who counts as a hand at which green.
// lesserHaven.js joins the residents' part to theirs.
//
// The lease ran out on Floor 9 and nobody left. The show went, and did not take its machines, so
// the town has put them to work. Now the Receiver has come for all of it, politely. The rule is
// holding.js: three greens, each with a machine, `weather`, `spot` and `crane`. What a person knows
// of them is `green`, `notice` and `hands` (talk.js), and the record's `f12:kept:<machine>` and
// `f12:lost:<machine>`, which people.js writes.
//
// What each of them is for, and the machine they have an opinion of:
//   Tansy, inn step    The spoon was taken. A sign over her bar that lights up APPLAUSE.
//   Oswin, shop front  Has met his better at prices, and it is a till.
//   Posy, the green    A flame jet for an oven. Feeds the removers, too.
//   Vesper, the bell   Christens the machines, since a parishioner cannot be repossessed.
//   Cobb, the desk     Runs the Career Fair, and has read none of it.
//   Turnip, the cart   Was Till Four. Has a name now, and answers to it.
//   Nettle, Hollis     The Lower Town's: the Weather, and the bridge with a turnstile on it.
//   Bram, Quill        Keepside's: the Follow Spot that finds sheep, and the vote.
//   Wren, Pim          Makeshift's: the post that goes by crane, and the crane.
//
// The vote is the choice of this floor. Quill has written a lease, short enough to be read out. Four
// would sign it and four would go on as they are, with nothing in writing. Whoever is asked first
// decides, for the whole run: `f12:told:lease` or `f12:told:held_over`. Both are right.
//
// A greeting holds for the first two talks, as a notice or a register may be spoken of before it.

import { deepFreeze } from '../../../../core/freeze.js';

const done = (floor, id) => `f${floor}:favour:${id}:done`;
const OATS = done(3, 'haven_oats');
const LETTERS = done(3, 'haven_letters');
const BELL = done(3, 'haven_bell');
const LIGHT = done(3, 'haven_light');
const PETITION = done(6, 'haven_petition');
const TOLL = done(6, 'haven_toll');
const PAGE = done(9, 'haven_page');
const REGISTER = done(12, 'haven_register');
const LEASE = 'f12:told:lease';
const HELD_OVER = 'f12:told:held_over';

const kept = (machine) => `f12:kept:${machine}`;
const lost = (machine) => `f12:lost:${machine}`;
/** Said at the first talk, or the second if the first was about something that could not wait. */
const MET = Object.freeze({ talked: [0, 1] });
/** A greeting for whoever has a record of something, and the one for whoever has not. */
const greeting = (record, known, others) => [
  { id: 'f12_hello', when: { ...MET, record }, ...known },
  { id: 'f12_hello_late', when: { ...MET, not: { record } }, ...others },
];
const UNDECIDED = Object.freeze({ not: { any: [{ record: LEASE }, { record: HELD_OVER }] } });
/** What somebody has to say to the vote, whichever way it went. */
const onTheVote = (signed, unsigned) => [
  { id: 'f12_lease', once: true, when: { record: LEASE }, lines: signed },
  { id: 'f12_over', once: true, when: { record: HELD_OVER }, lines: unsigned },
];
/** What one of the eight says for their side, while nobody has decided. */
const before = (line) => ({ id: 'f12_side', once: true, when: { talked: [1], ...UNDECIDED }, lines: [line] });
const heldAll = Object.freeze({ weather: 'held', spot: 'held', crane: 'held' });

/** The Floor 12 part of each resident of Lesser Haven, by id. `when` gets the floor in lesserHaven.js. */
export const HOLDING_WORDS = {
  haven_innkeeper: {
    groups: [
      {
        id: 'f12_paid',
        pays: 'haven_spoon',
        lines: [
          'That is the one. There is a dent in it, from a very small crown. No, you give it to them. They are in the back.',
          'There. Did you see that? Nine years, and they said "oh". I will be drying this plate for a while.',
          'This is yours. It is a place. It is yours if you come back or if you do not. I lay it either way.',
        ],
      },
      ...greeting('f6:told:table_let', {
        lines: [
          'Your table is free. I have had it held for you, one copper, paid up. The one who ruled here waits on it now.',
          'They came down from the keep, after, and stood at my back door with their sleeves rolled up. They break a lot of plates.',
        ],
      }, {
        lines: [
          'In you come. Nobody left, you see. The lease ran out, and on the Monday I opened, because it was Monday.',
          'The one who ruled here came down as well, to my back door, with their sleeves rolled up. They do the dishes. Badly.',
        ],
      }),
      {
        id: 'f12_ask',
        when: { favour: { haven_spoon: ['open', 'met'] } },
        lines: [
          'A man came in from the Toll House with a list. So polite. "Item one, a spoon." It was THEIR spoon. I kept it nine years.',
          'I would have hit him. He held the door for me while I was looking for something to do it with.',
        ],
        answers: [
          { text: 'I will get the spoon back.', takes: 'haven_spoon', say: ['The Toll House. He is only the second in charge. He will thank you for coming. Do not let that slow you down.'] },
          { text: 'It is a spoon.', say: ['It is. And the hill was a hill, and the bell was a bell. That is how they do it, {name}. One thing at a time.'] },
        ],
      },
      { id: 'f12_all', once: true, when: { green: heldAll }, lines: ['All three greens, and the lamps lit on every one. I went out to look, and the soup caught. First time. Worth it.'] },
      before('I want Quill\'s lease signed. I have had one bad paper on my door. I would like a good one, to put over the mark.'),
      ...onTheVote(
        ['We signed, then. I read it, and then I read it to the soup. It is a good lease. There is a supper in it.'],
        ['So we just stay. I did want it in writing. But I have been staying for years. I know how it goes.'],
      ),
    ],
    idle: [
      'There is a sign over my bar that lights up APPLAUSE. It does it for the soup. I hated it for a week. Now I wait for it.',
      'Beds are free. They were free when the show paid, and now nobody does, and it comes to the same.',
      { when: { any: [{ green: { weather: 'lost' } }, { green: { spot: 'lost' } }, { green: { crane: 'lost' } }] }, line: 'There are people upstairs from the town they shut. I said a night. I have put their names on the hooks.' },
    ],
  },
  haven_shopkeep: {
    groups: [
      ...greeting('f9:beat:the_undersigned', {
        lines: [
          'You WON. I have been unbearable about it ever since. I tell everybody that you shop here. You do, now, so sit down.',
          'I gave the whole shop away, that last day. They all brought it back. I have more than I started with. I have a duck.',
        ],
      }, {
        lines: [
          'Pell\'s! Still Pell\'s. I had a grand closing sale, and gave the lot away, and then nobody went anywhere.',
          'They all brought it back. I have more than I started with. I have a duck.',
        ],
      }),
      {
        id: 'f12_till',
        once: true,
        when: { talked: [1] },
        lines: [
          'Have you met Turnip? It knows what a thing is worth, to the copper. I never have. I used to look at people\'s shoes.',
          'So it says a price, and I say "for YOU", and I halve it. We have not discussed it. I think we are partners.',
        ],
        answers: [
          { text: 'Do you still give out bags?', to: 'f12_bag' },
          { text: 'Would you sell Turnip?', to: 'f12_sell' },
        ],
      },
      { id: 'f12_bag', reply: true, lines: ['Free. Turnip insists. It was made to charge for them, and it has feelings about that. There is something in yours.'], gives: { items: { panacea: 1 } } },
      { id: 'f12_sell', reply: true, lines: ['I sold my own hat with my head in it. I would sell the duck. No. Do not say it where it can hear, it writes things down.'] },
      before('I am for signing Quill\'s lease. A shop wants a paper on the wall to say it may be there. At present I have a horse.'),
      ...onTheVote(
        ['I signed on the line, and Turnip gave me a receipt for it. It is the best thing I own, and I own nearly everything.'],
        ['Nothing signed. Well. A shop with no lease is only a man with a lot of rope. I was that before. I was happy.'],
      ),
    ],
    idle: [
      'I have a bell for you. No? I have forty. I will ask again.',
      'The clipboard man wanted a price for the whole street. I said, one duck. He is thinking about it.',
      'Everything here belonged to somebody who came back for it. That is my whole trouble with stock.',
    ],
  },
  haven_ostler: {
    groups: [
      {
        id: 'f12_named',
        once: true,
        when: { favour: { haven_register: 'taken' } },
        lines: ['For the register? Spot. It was painted on the side when I found it. I thought, well. Somebody was fond of you, then.'],
      },
      { id: 'f12_come', when: { notice: 'spot', hands: { spot: [2] } }, lines: ['They have named us. Go to the other one, we are enough here. The girls have blocked the lane. Nobody asked them.'] },
      { id: 'f12_few', when: { notice: 'spot' }, lines: ['That is us on the notice, and there is me and two horses. I am not asking. I am only saying who there is.'] },
      ...greeting(OATS, {
        lines: [
          'Here is the one who saw to the wooden horses! She knows you. She has gone and stood on my foot, that is how I can tell.',
          'We stopped up here. The grass is good, and there is a great lamp that finds my sheep. I have sheep. I did not plan it.',
        ],
      }, {
        lines: [
          'Whoa. Sorry. Habit. We came up here for one night with a cart, and the horses liked the grass. That was that.',
          'I have sheep as well. They get out. But the show left a lamp behind that follows whatever moves, and it brings them in.',
        ],
      }),
      { id: 'f12_dark', once: true, when: { green: { spot: 'lost' } }, lines: ['They have put a ribbon round the lamp. It was looking for a lamb. They never even let it finish looking.'] },
      { id: 'f12_back', once: true, when: { green: { spot: 'held' }, record: lost('spot') }, lines: ['It came on again, and it went straight to where the lamb was. It had REMEMBERED. I had to go and see to a hoof.'] },
      {
        id: 'f12_kept',
        once: true,
        when: { green: { spot: 'held' }, record: kept('spot') },
        lines: [
          'You should have seen it. No, you were busy, I know. They came up in good order, with a list, and she sat down on it.',
          'The big mare. On the list. And they said "excuse us", and waited, and it got dark. We held it by sitting.',
        ],
      },
      { id: 'f12_held', once: true, when: { green: { spot: 'held' } }, lines: ['The lamp is ours, then. It is going round the places you have not been yet, having a look. It worries, like a dog.'] },
      before('I would sign that lease of Quill\'s. A horse does not mind a fence, if it is her own. It is the other kind she looks at.'),
    ],
    idle: [
      'The sheep walk in the light like they are being paid. One of them stops in the middle and waits.',
      'She will not go past the ribbon. I have told her it is only ribbon. She says that is what they said about the tape.',
      { when: { record: LEASE }, line: 'Grazing is on page two. I had them put the horses in by name.' },
      { when: { record: HELD_OVER }, line: 'I wanted the grazing in writing. But the grass has not read it either way.' },
    ],
  },
  haven_post: {
    groups: [
      { id: 'f12_come', when: { notice: 'crane', hands: { crane: [2] } }, lines: ['Letter for all of us! It says they are coming here. We know. Go to the other one, I have got the whole street out.'] },
      { id: 'f12_few', when: { notice: 'crane' }, lines: ['It is Makeshift they have named, and everybody here is up a ladder. I knocked. Nobody can get DOWN in time.'] },
      ...greeting(LETTERS, {
        lines: [
          'You! You carried three of mine once, and told me about the faces. I train people now. I teach them the faces first.',
          'I am twenty-one. I live here, in a box that says THIS WAY UP. We built the street out of what they left. It leans.',
        ],
      }, {
        lines: [
          'Letters! There might be one for you. I do not say no now until I have looked. I am twenty-one, I have learned things.',
          'This is Makeshift. We built it out of what the show left. That house is a sunset, from behind. I live in a box.',
        ],
      }),
      { id: 'f12_dark', once: true, when: { green: { crane: 'lost' } }, lines: ['They have got the crane, so there is no post past here. I have a bag FULL of people\'s news, and I am standing still.'] },
      { id: 'f12_back', once: true, when: { green: { crane: 'held' }, record: lost('crane') }, lines: ['You got her back. I sent the late post over first thing. Eleven letters, and nine of them said "are you all right?"'] },
      {
        id: 'f12_kept',
        once: true,
        when: { green: { crane: 'held' }, record: kept('crane') },
        lines: [
          'They came for the crane, and you were over the other side. So everybody came out, and they all just held a rope.',
          'It was not even tied to anything, {name}. The remover asked what the rope was for. We said, "you will see". He LEFT.',
        ],
      },
      { id: 'f12_held', once: true, when: { green: { crane: 'held' } }, lines: ['The crane is up! I put the bag on the hook and the hook goes over the hill. If you ask nicely it will take you as well.'] },
      { id: 'f12_him', once: true, when: { talked: [2] }, lines: ['The Receiver gets letters. I have seen them. They all come back to him marked "not known here", and he files them.'] },
      before('I am not for signing. I have carried every bad letter we ever had, and not one was any use until somebody signed for it.'),
    ],
    idle: [
      'It says FRAGILE on my door. I left it. It is a good thing to have people read before they knock.',
      'The dog got old. We still have the arrangement. Now I pretend not to see HIM so he does not have to get up.',
      { when: { record: LEASE }, line: 'I took a copy of the lease to every door. First time anybody has been glad of an envelope that size.' },
      { when: { record: HELD_OVER }, line: 'I took the news round. "We are not signing anything." Forty doors. I got forty biscuits.' },
    ],
  },
  haven_bridgewarden: {
    groups: [
      { id: 'f12_come', when: { notice: 'weather', hands: { weather: [2] } }, lines: ['It is the Lower Town on that notice. We are enough. Go where you are not. That sounded better in my head.'] },
      { id: 'f12_few', when: { notice: 'weather' }, lines: ['The Lower Town is on that notice. I can hold a bridge, but it is a green they want. I am one troll. I have checked.'] },
      ...greeting(TOLL, {
        lines: [
          'Stamp as you cross, I said, and you did. I know your boots. I said to the river, that is them, and it did not argue.',
          'Grandmother\'s box is under the third arch, with the lid up. People put things in. Nobody asks them to. Buttons, mostly.',
        ],
      }, {
        lines: [
          'You may cross. Everybody may. I am the troll. I had a toll once, and then I found I only wanted to be asked.',
          'The show left me a turnstile. I only look after it. It clicks when a duck goes through, and it sounds so pleased.',
        ],
      }),
      { id: 'f12_dark', once: true, when: { green: { weather: 'lost' } }, lines: ['They have shut the Lower Town. It is not raining on the beans. I can hear it not. It is a very dry sort of quiet.'] },
      {
        id: 'f12_kept',
        once: true,
        when: { green: { weather: 'held' }, record: kept('weather') },
        lines: [
          'They came for the Weather while you were elsewhere. So I went. Off the bridge. I had not been off it in my life.',
          'I only stood there. I said, "it is wet, mind how you go." And they minded, and they went. I have had to sit down.',
        ],
      },
      {
        id: 'f12_steps',
        once: true,
        when: { talked: [1] },
        lines: ['The one who went north comes over most evenings, with a towel on their shoulder. Out, and then BACK. I count both.'],
      },
      before('I am against this lease of Quill\'s. Nobody gives a river a paper. The day it has one, somebody can say it has run out.'),
      ...onTheVote(
        ['Three pages. My name is on the second. "The bridge, and Hollis." It does not say which of us belongs to the other.'],
        ['Nothing written. Good. In my family we have been holding over since before there was a river. You get used to it.'],
      ),
    ],
    idle: [
      'He walks very lightly, the Receiver. A great many hands and hardly any feet. I do not care for it, from below.',
      'Ducks are up on last year. That is not me saying so, that is the turnstile.',
      'If you fall in, I will still get you. That was never in any contract.',
    ],
  },
  haven_gateguard: {
    groups: [
      { id: 'f12_come', when: { notice: 'spot', hands: { spot: [2] } }, lines: ['They have named Keepside, and I have the numbers here. Take the other green, contestant. That is not an order. I do ask.'] },
      { id: 'f12_few', when: { notice: 'spot' }, lines: ['Keepside is on the notice, and I cannot hold it with good manners. I need boots on that green. Yours are nearest.'] },
      ...greeting(PAGE, {
        lines: [
          'It is you who brought me the last page. I read it all out, to the end, and it was over. You could hear people breathe.',
          'Now there is a Receiver. He serves notice on two greens at once, as you have the one pair of boots. It is deliberate.',
        ],
      }, {
        lines: [
          'Contestant. This gate is open. I stand by it so that people know it is meant. The keep is let to whoever fits.',
          'There is a Receiver come. He serves notice on two greens at once, as you have the one pair of boots. It is deliberate.',
        ],
      }),
      {
        id: 'f12_vote',
        when: UNDECIDED,
        lines: [
          'I have written a lease. Three pages. The one who ruled here lets us the realm, for one supper a year. I read it aloud.',
          'Tansy, Oswin, Posy and Bram would sign. When the next polite man comes, they want a page to show him.',
          'Hollis, Nettle, Vesper and Wren will not. They say every trouble we ever had here began with a page.',
          'Four and four. I do not vote. I said "just sign it" once. You have bled on this ground, {name}. Do we sign?',
        ],
        answers: [
          { text: 'Sign it. It was read out.', when: UNDECIDED, writes: 'told:lease', to: 'f12_sign' },
          { text: 'Sign nothing. You are home.', when: UNDECIDED, writes: 'told:held_over', to: 'f12_stay' },
          { text: 'I want to ask them first.', say: ['Good. That is what I did not do. They will not mind being asked. Come back when you have an answer.'] },
        ],
      },
      {
        id: 'f12_sign',
        reply: true,
        lines: [
          'Then we sign. In daylight, out loud, with everybody there. There will be forty people who can say what it said.',
          'Here is the pen, and a spare. We will not need them twice. They tell me it goes off, if you spell it wrong.',
        ],
        gives: { items: { explosive_rune: 2 } },
      },
      {
        id: 'f12_stay',
        reply: true,
        lines: [
          'Then we do not. We are here because we are here. I shall have to learn to guard something that is not written down.',
          'I will put the three pages away. Not burn them. I have wrapped this in the first draft. You have it.',
        ],
        gives: { items: { force_field: 1 } },
      },
      { id: 'f12_dark', once: true, when: { green: { spot: 'lost' } }, lines: ['I let them by. They had it in writing, and I read it, and it was in order. I hate that it was in order.'] },
      { id: 'f12_kept', once: true, when: { green: { spot: 'held' }, record: kept('spot') }, lines: ['We held it. I read them their own notice, aloud, all of it, slowly. By the ninth paragraph they were sitting down.'] },
      ...onTheVote(
        ['I keep it in my hat. If anybody wants it read to them, I am here at all hours. You would be surprised. I get a queue.'],
        ['A child asked me what the rule is now. I said there is not one, we just live here. He wrote that down. So now there is.'],
      ),
    ],
    idle: [
      'The show left a glass that rolls the words up as you read. I have done the whole of the bylaws. I did voices.',
      'Two Ls. Still.',
      'The Receiver saluted me. I had saluted back before I thought. It is a weakness, and he knows it.',
    ],
  },
  haven_sexton: {
    groups: [
      {
        id: 'f12_paid',
        pays: 'haven_register',
        lines: [
          'Patience. Spot. And Auntie. Let me write it. Slowly, or I cannot read it after. There. Of this parish, all three.',
          'He may take an item. It says so on his list. He may not take a parishioner. Let him find me the page that says he may.',
          'You have been running about for an old woman\'s book. This was for the roof. The roof can wait. It is very good at it.',
        ],
      },
      ...greeting(BELL, {
        lines: [
          'You brought him home, and he has not missed a day. I am ninety-one, and he is louder than I am. As it should be.',
          'There is a horn in my tower now. It says "places, please" before I ring. Nobody asked it to. It was well brought up.',
        ],
      }, {
        lines: [
          'Speak up. I am ninety-one. I rang when the lease ran out, and nobody went, so I rang again, for supper.',
          'There is a horn in my tower now. It says "places, please" before I ring. Nobody asked it to. It was well brought up.',
        ],
      }),
      {
        id: 'f12_ask',
        when: { favour: { haven_register: ['open', 'met'] } },
        lines: [
          'The Receiver showed me his list. "One weather engine. One lamp. One crane." Items! I had one of them round for tea.',
          'If they were in my register they would be somebody. But I need the right names, and my knees will not go round to ask.',
        ],
        answers: [
          {
            text: 'I will ask what they are called.',
            takes: 'haven_register',
            say: ['Nettle has the Weather, in the Lower Town. Bram has the lamp, up at Keepside. The crane is Pim\'s, or he is hers.'],
          },
          { text: 'They are machines.', say: ['So is a bell, dear. And I have been answering to one of those for seventy years.'] },
        ],
      },
      before('No lease for me, whatever Quill has written. My little one at the keep was so clever with a pen. Look what came of it.'),
      ...onTheVote(
        ['Signed, was it? I said no, and I signed it. That is what a village is. I put my name very large, so they would know.'],
        ['Good. I have buried three landlords and never read a word. The ones who stay are the ones who live here.'],
      ),
    ],
    idle: [
      'What? No, it was the horn. It says "stand by". So I stand by.',
      'I have still got my plot. I have let the beans have it, for now.',
      { when: { record: REGISTER }, line: 'I read the register over at night. Hollis. Pim. Patience. It is a good crowd. I would not lose one of them.' },
    ],
  },
  haven_baker: {
    groups: [
      ...greeting('f6:told:baking', {
        lines: [
          'The bad influence! Come here. It was you who said bake louder. Well, LOOK at it. It was for when somebody won.',
          'It goes off like a dragon, and it plays a chord. Four seconds, and a perfect crust. I shout "winner" every time.',
        ],
        gives: { items: { panacea: 1 } },
      }, {
        lines: [
          'Stand there. No, THERE. They left me a flame jet. It was for when somebody won. It does a crust in four seconds.',
          'And it plays a chord. So every loaf is a winner, and I tell it so. That one came first. You have it.',
        ],
        gives: { items: { healing_potion: 1 } },
      }),
      {
        id: 'f12_door',
        once: true,
        when: { talked: [1] },
        lines: ['The one who ruled here still comes to my back door for the burnt ones. I burn a tray on purpose. Do not tell them.'],
      },
      {
        id: 'f12_feed',
        once: true,
        when: { any: [{ green: { weather: 'lost' } }, { green: { spot: 'lost' } }, { green: { crane: 'lost' } }] },
        lines: ['They took a whole town, and then one of them asked me was there any bread. I gave it him. I was SO angry. He cried.'],
      },
      before('Tell Quill to sign it. I want to plant a plum tree. You do not plant a plum tree on a "we shall see".'),
      ...onTheVote(
        ['One supper a year, it says, and guess who is doing the pie? It is in the lease. A pie. By law. I have had it framed.'],
        ['I would have signed. I had a pen in my apron. But I got up this morning and lit the oven, and nobody had to let me.'],
      ),
    ],
    idle: [
      'I dropped the fairs. There is nobody left to lose to. I do miss losing. It gave me such ideas.',
      'If you hear a fanfare, that is the rolls.',
      'He eats standing up, the Receiver. Over a plate. So as not to leave a crumb. You have to be sad to eat like that.',
    ],
  },
  haven_hedgewitch: {
    groups: [
      {
        id: 'f12_named',
        once: true,
        when: { favour: { haven_register: 'taken' } },
        lines: ['Vesper wants its name? It is Patience. That is not a description. It is more in the way of advice.'],
      },
      { id: 'f12_come', when: { notice: 'weather', hands: { weather: [2] } }, lines: ['It is us they want. We have the hands. Go and stand on the other one, and do not fret. I have brewed something.'] },
      { id: 'f12_few', when: { notice: 'weather' }, lines: ['It is us they want, and there are not enough of us to make a circle. A line, perhaps. A short one.'] },
      ...greeting(PETITION, {
        lines: [
          'It is the one who had us read! The hedge is well. It walked down here itself, to be near the rain. It minds the beans.',
          'This is the Weather. It is second-hand. It only knew storms, for the fights, so I have been teaching it drizzle.',
        ],
      }, {
        lines: [
          'I had a cutting in my hat, all that was left of a clever hedge. I put it in here, by the beans. It is thinking again.',
          'This is the Weather. It is second-hand. It only knew storms, for the fights, so I have been teaching it drizzle.',
        ],
      }),
      { id: 'f12_dark', once: true, when: { green: { weather: 'lost' } }, lines: ['They have got it doing storms again. You can hear that it does not want to. I taught it better than that.'] },
      { id: 'f12_back', once: true, when: { green: { weather: 'held' }, record: lost('weather') }, lines: ['The first thing it did was drizzle. On ME. Only me. I have never been so touched, or so wet.'] },
      {
        id: 'f12_kept',
        once: true,
        when: { green: { weather: 'held' }, record: kept('weather') },
        lines: [
          'You missed the movers. They had a cover to put over it, and it looked at me, and I said, "go on, then. Just the once."',
          'It did the big one. From when it was with the show. Their list ran. I mean the ink. And then so did they.',
        ],
      },
      {
        id: 'f12_held',
        once: true,
        when: { green: { weather: 'held' } },
        lines: ['Rain at four, for the beans, and a little fog, for privacy. Rest here, if you are tired. It will keep its voice down.'],
      },
      before('Quill wants a lease. I say leave the page blank. What is written can be ended. Nobody has ever repealed a hedge.'),
      ...onTheVote(
        ['A lease that was read. Twice! I voted no, and I have no complaints. That is an unusual feeling. I may write to somebody.'],
        ['Nothing signed. You cannot be held to what you never put your name to. My grandmother embroidered that.'],
      ),
    ],
    idle: [
      'You have been sponsored again. I can smell it from here. It is stronger than it was.',
      'Never thank fog. It lingers.',
      { when: { green: { weather: 'held' } }, line: 'If you want sun you will have to ask it yourself. It is shy about sun. It only got to do it at the end.' },
    ],
  },
  haven_child: {
    groups: [
      {
        id: 'f12_named',
        once: true,
        when: { favour: { haven_register: 'taken' } },
        lines: ['She is called Auntie. She picks you up, and she smells of oil, and she does not put you down until you say thank you.'],
      },
      { id: 'f12_come', when: { notice: 'crane' }, lines: ['They have named US. On a NOTICE. I am not scared, I am only holding on to this bit of her. Are you staying?'] },
      ...greeting(LIGHT, {
        lines: [
          'You went and looked, once, because I said so. So now I look, for everybody. I am eleven. I have a chair up there.',
          'There is a new light. It is not the keep. It is out in the far field, very low, and somebody is sweeping round it.',
        ],
      }, {
        lines: [
          'I am eleven. People still say nine. I live here now, because of the crane. I press the button. It is MY button.',
          'I can see everything from up there. There is a new light, out in the far field. Somebody is sweeping round it.',
        ],
      }),
      {
        id: 'f12_light',
        once: true,
        when: { talked: [1] },
        lines: ['They all believed me about the far light. They ALL came up and looked. I had to make them line up. It is so much better.'],
      },
      { id: 'f12_dark', once: true, when: { green: { crane: 'lost' } }, lines: ['They put a ribbon on her. Like she was a present. She is not a present, she was already OURS.'] },
      { id: 'f12_back', once: true, when: { green: { crane: 'held' }, record: lost('crane') }, lines: ['You got her back! I pressed my button, and nothing happened, and then it DID. I think she was checking it was me.'] },
      { id: 'f12_kept', once: true, when: { green: { crane: 'held' }, record: kept('crane') }, lines: ['You were not here, and it was BRILLIANT. She picked up the van. She did not throw it. She only put it somewhere else.'] },
      { id: 'f12_held', once: true, when: { green: { crane: 'held' } }, lines: ['She did a whole washing line in one go. There was a man still in one of the shirts. He says that he does not mind.'] },
      { id: 'f12_rock', once: true, when: { talked: [2] }, lines: ['I found a better best rock. So you can have this one. It used to be the best one. It was, for ages.'], gives: { items: { gravity_marble: 1 } } },
    ],
    idle: [
      'I am too old for the voices. Quill does them anyway. I let him.',
      'You can see your own house from up there. Well. I can see mine.',
      { when: { record: LEASE }, line: 'I was not allowed to sign it. I did a drawing on the back. Quill says that it counts.' },
      { when: { record: HELD_OVER }, line: 'Quill asked who wanted to vote, and I put my hand up, and he said not yet. So I will. LATER.' },
    ],
  },
};

const only = (groups, idle) => ({
  groups: groups.map((group) => ({ ...group, when: { floor: 12, ...group.when } })),
  idle: idle.map((entry) => (typeof entry === 'string' ? { when: { floor: 12 }, line: entry } : { ...entry, when: { floor: 12, ...entry.when } })),
});

/** Two who are met on this visit alone. */
export const HOLDING_PEOPLE = deepFreeze([
  {
    id: 'haven_desk',
    name: 'Cobb, Minding the Desk',
    short: 'Cobb',
    ...only([
      {
        id: 'f12_two',
        once: true,
        when: { not: { second: null } },
        lines: [
          'You have got TWO now? I thought the second pen was a spare.',
          'And you can do both? At once? I keep hens and I do this, and I will tell you, I am only ever really doing one of them.',
        ],
      },
      {
        id: 'f12_hello',
        when: { ...MET, cls: null },
        lines: [
          'Hello. You have no calling on you at all, have you? That is all right. Neither had I. I came to look at the tent.',
          'It says here that I am to ask what you dream of. I am not going to ask you that. You have only just come in.',
        ],
        answers: [
          { text: 'What does the contract say?', to: 'f12_read' },
          { text: 'How did you get this job?', to: 'f12_job' },
        ],
      },
      {
        id: 'f12_hello_late',
        when: { ...MET, not: { cls: null } },
        lines: [
          'Hello. Are you here about the callings? You have one. I can tell by how you stand. It seems that you may have another.',
          'I have not read it. I would sooner you knew that from me. I show people where to sign, and I say well done.',
        ],
        answers: [
          { text: 'What does it say, though?', to: 'f12_read' },
          { text: 'How did you get this job?', to: 'f12_job' },
        ],
      },
      {
        id: 'f12_read',
        reply: true,
        lines: [
          'It is long. The first word is "Whereas". I got that far and I thought, no, that is somebody else\'s conversation.',
          'Do read yours. I am the last person to say it, but I would like to have been the FIRST person to say it.',
        ],
      },
      {
        id: 'f12_job',
        reply: true,
        lines: ['A lady with a headset said "watch this a minute". That was when the show left. I do not like to go. She might be back.'],
      },
      {
        id: 'f12_ask_him',
        once: true,
        when: { talked: [2] },
        lines: ['The Receiver came by, and he asked for the terms. I gave him the whole box. That was days ago. I think he is READING it.'],
      },
      { id: 'f12_pen', once: true, when: { talked: [3] }, lines: ['You keep stopping. Nobody stops. Here, have one of the pens. It clicks, and then I would throw it, if I were you.'], gives: { items: { flashbang: 1 } } },
    ], [
      'Sign there, there, and wherever it is glowing. Well done.',
      'My hens are called Whereas and Hereby. I had to get them off something.',
      { when: { second: null, not: { cls: null } }, line: 'There is room for one more on your form. I noticed. I do look at the gaps.' },
      { when: { not: { second: null } }, line: 'I told the hens about you. Two callings. Hereby went and sat down.' },
    ]),
  },
  {
    id: 'haven_till',
    name: 'Turnip, Once Till Four',
    short: 'Turnip',
    from: 'the show',
    ...only([
      {
        id: 'f12_booked',
        once: true,
        when: { record: REGISTER },
        lines: ['Vesper has read me the register. Patience, Spot, Auntie. And, further up the page, "Turnip". I was ALREADY IN IT.'],
      },
      {
        id: 'f12_hello',
        when: MET,
        lines: [
          'Welcome. I was Till Four. The first thing I weighed here was a turnip. The baker said the word, and I looked up.',
          'So I am Turnip. I have looked, and there was never a Till One. I do not know who I was four of.',
        ],
        answers: [
          { text: 'Hello, Turnip.', to: 'f12_name' },
          { text: 'Are you on the Receiver\'s list?', to: 'f12_list' },
        ],
      },
      {
        id: 'f12_name',
        reply: true,
        lines: ['Yes. That is me. That went very well. I have printed it, so that we both have a copy.'],
      },
      {
        id: 'f12_list',
        reply: true,
        lines: ['"One till." He called it out on the green. I did not answer. It is not my name. He looked right at me, and called again.'],
      },
      {
        id: 'f12_bags',
        once: true,
        when: { talked: [1] },
        lines: [
          'I have been through my records. The show charged people for the bag. Everybody. Every time. I did some of that.',
          'I have added up yours. This is the difference. I am sorry about the bags.',
        ],
        gives: { gold: 60 },
      },
      {
        id: 'f12_dark',
        once: true,
        when: { any: [{ green: { weather: 'lost' } }, { green: { spot: 'lost' } }, { green: { crane: 'lost' } }] },
        lines: ['They have taken one of us. I heard it go quiet. We used to be in the same van. I am keeping its place in the total.'],
      },
      { id: 'f12_all', once: true, when: { green: heldAll }, lines: ['Everybody is on. I can hear all three of them. On the show we never heard each other. We were always told to stand by.'] },
    ], [
      'That comes to seven. Oswin will say three. Then you will say four, and he will be so happy. Please say four.',
      'I am told that I do not need to say "please wait". I like to. It is the only thing I say that people do.',
      'I weighed the duck. It was not for sale. It just wanted to know.',
    ]),
  },
]);

export const HOLDING_FAVOURS = deepFreeze([
  {
    id: 'haven_register',
    from: 'haven_sexton',
    floor: 12,
    kind: 'visit',
    name: 'Of This Parish',
    people: ['haven_hedgewitch', 'haven_ostler', 'haven_child'],
    anew: true,
    goal: 'Ask Nettle, Bram and Pim what the machines are called',
    pay: { gold: 160, items: { phoenix_feather: 1 } },
  },
  {
    id: 'haven_spoon',
    from: 'haven_innkeeper',
    floor: 12,
    kind: 'bring',
    name: 'Item One, a Spoon',
    thing: 'The Ruler\'s Spoon',
    look: 'spoon',
    room: 'key',
    goal: 'Take the spoon back from whoever has the Toll House',
    pay: { gold: 140, gear: 'kept_place' },
  },
]);

/** Where the residents are on this visit, for those who are not at their usual spot, and what they go by. */
export const HOLDING_MOVES = deepFreeze({
  haven_ostler: 'keepside_cart',
  haven_post: 'makeshift_lane',
  haven_gateguard: 'keep_gate',
  haven_hedgewitch: 'lower_well',
  haven_child: 'makeshift_rig',
});
export const HOLDING_NAMES = Object.freeze({ haven_child: 'Pim, No Longer Nine' });
/** The two who are only met here, as HAVEN_PLACES has the ten. */
export const HOLDING_PLACES = deepFreeze({
  haven_desk: { spot: 'career_desk', where: 'behind the desk of the Career Fair, in Lesser Haven' },
  haven_till: { spot: 'turnip_cart', where: 'by the front of Oswin\'s shop, with a cart of turnips' },
});

/**
 * Who of the record is a hand at which green, by its machine: each entry is one, if the record has
 * it. The country rooms of this floor are the others. Of Lesser Haven's own there are none, as
 * nobody comes for it.
 */
export const HOLDING_HANDS = deepFreeze({
  weather: [{ person: 'haven_hedgewitch', record: PETITION }, { person: 'haven_bridgewarden', record: TOLL }],
  spot: [{ person: 'haven_ostler', record: OATS }, { person: 'haven_gateguard', record: PAGE }],
  crane: [{ person: 'haven_post', record: LETTERS }, { person: 'haven_child', record: LIGHT }],
});

/** The signs of the floor, for its map to put up as `kind: 'sign'`. `where` is for whoever places them. */
export const HOLDING_SIGNS = deepFreeze([
  { id: 'f12_sign_arrival', name: 'Lesser Haven, Still', where: 'where contestants come in', lines: ['LESSER HAVEN. The word "FORMER" has been added, and then painted out by somebody with a much bigger brush.'] },
  {
    id: 'f12_sign_notice',
    name: 'How a Notice Works',
    where: 'the way out of Lesser Haven, on the road',
    lines: ['He names two greens. Stand on one. The other is held by whoever lives there, if there are two of them.', 'Below, smaller: BE NICE TO PEOPLE. IT COMES UP.'],
  },
  { id: 'f12_sign_lower', name: 'The Lower Green', where: 'the edge of the_lower_green', lines: ['BEANS. Rain at four. If it is raining and it is not four, somebody has upset it.'] },
  { id: 'f12_sign_keepside', name: 'Keepside Green', where: 'the edge of keepside_green', lines: ['The light is looking for sheep. If it finds you, kindly wait. It will realise.'] },
  { id: 'f12_sign_makeshift', name: 'Makeshift', where: 'the road into Makeshift', lines: ['MAKESHIFT. Built from what was left. Please do not lean on the mountains.', 'The other side of the sign is a very good sunset.'] },
  { id: 'f12_sign_crane', name: 'The Big Crane', where: 'the edge of makeshift_green', lines: ['WASHING MONDAYS. POST DAILY. PEOPLE ON REQUEST. The red button is Pim\'s. It does nothing. Do not tell him.'] },
  {
    id: 'f12_sign_toll',
    name: 'The Toll House',
    where: 'outside the key room',
    lines: ['TEMPORARY OFFICE OF THE SECOND-IN-POSSESSION. Please knock. Please wait. Thank you for waiting.', 'Somebody has written underneath: he means it, too. That is what is so awful.'],
  },
  { id: 'f12_sign_keep', name: 'The Keep', where: 'at the keep\'s gate', lines: ['TO LET, to whoever fits. Forty rooms. One careful owner. One who was not, and is sorry.'] },
  { id: 'f12_sign_stakes', name: 'The Village\'s Own Stakes', where: 'where the survey line was', lines: ['The stakes are still here. They have bunting on them. They mark where the bunting goes.'] },
  { id: 'f12_sign_far', name: 'The Far Field', where: 'at the edge, in sight of the landing light', lines: ['There is a light out there, low down, and somebody sweeping round it. The path is not cut yet.', 'A small tidy card: "Not on any list. The Receiver has checked."'] },
]);
