// The residents of Lesser Haven, the first town of the Demised Premises. They are there on
// Floors 3, 6, 9, 12 and 15, and remember. What they say on Floor 12 is in holdingOver.js, and on Floor 15 in
// doubleBooked.js. HAVEN_PLACES says where each of them stands on which
// visit, and a visit has them there with `residentsOn(floor)` from index.js.
//
// The realm is held on a lease. Its last ruler signed for that without reading it, and has not
// been seen since: the town says "the Undersigned". The keep stands dark on the far hill.
//
//   Floor 3, the fair        The town tries to like its guests. The bridge north is out.
//   Floor 6, the association It has bought the hill, and writes to the town about its hedges.
//                            The bridge is mended, with a toll. Some have been priced out.
//   Floor 9, the Eviction    The lease is up. The keep is lit, and everybody is to leave.
//
//   Floor 12, holding over   Nobody left. The show did, without its machines, and wants them back.
//   Floor 15, double booked  Another show has come down in the Far Field, for the same night.
//
// What each of them goes through over the first three:
//   Tansy, innkeeper   Keeps the ruler's supper table laid; is told to charge for it; sits down at it.
//   Oswin, shop        Admires the show's prices; is undersold by them; gives everything away.
//   Bram, ostler       Loses his quiet; loses the green; has horses enough to carry a town.
//   Wren, the post     Takes letters to a keep that never answers; brings bad ones; gets a reply.
//   Hollis, the bridge A troll with no bridge; with a bridge and no toll; with a side to hold.
//   Quill, the gate    Told the ruler to sign; guards a line of tape; opens the gate the other way.
//   Vesper, the bell   A bell with no tongue; a bell under a quiet order; rings it anyway.
//   Posy, baker        Always second at the fair; is told that bread smells; feeds both sides.
//   Nettle, hedges     A hedge that listens; a hedge that has been cited; a hedge that shuts.
//   Pim, aged nine     Has seen one light in the keep; is not believed; sees them all, and is not glad.
//
// Three people saw the signing and each tells it differently: Tansy (they were laughing),
// Quill (they asked for somebody to read it out) and Hollis (they walked north, alone).
//
// A favour done here writes `f3:favour:<id>:done` or `f6:favour:<id>:done`. HAVEN_STANDS
// lists what each of those is worth on Floor 9: who stands with the contestants, and what
// they bring. neighbours.js has what comes of it in the last fight.

import { deepFreeze } from '../../../../core/freeze.js';
import { BOOKED_MOVES, withBooked } from './doubleBooked.js';
import { HOLDING_FAVOURS, HOLDING_MOVES, HOLDING_WORDS } from './holdingOver.js';

const FAIR_WON = 'f3:beat:ringmaster';
const done = (floor, id) => `f${floor}:favour:${id}:done`;
const OATS = done(3, 'haven_oats');
const LETTERS = done(3, 'haven_letters');
const BELL = done(3, 'haven_bell');
const PETITION = done(6, 'haven_petition');
const TOLL = done(6, 'haven_toll');
const PAGE = done(9, 'haven_page');
const LIGHT = done(3, 'haven_light');

/** Groups, or small lines, that belong to one visit. */
const on = (floor, groups) => groups.map((group) => ({ ...group, when: { floor, ...group.when } }));
const small = (floor, ...lines) => lines.map((line) => ({ when: { floor }, line }));
const FIRST = Object.freeze({ talked: [0, 0] });
/** For the three with a letter coming: it may be brought before they have been met. */
const LETTER_FIRST = Object.freeze({ talked: [0, 1] });
/** What Pim is answered, whether or not he has just been believed. */
const PIM_ASKS = [
  {
    text: 'I will go up and look.',
    takes: 'haven_light',
    say: ['It is past the Midway, as far west as it goes. There is a sign. Read the sign, and then look over the top of it.'],
  },
  { text: 'Not tonight.', say: ['It is always tonight, here. The fair did that.'] },
];

/** What Tansy is answered about the ruler's table, whether or not she knows who put the fair out. */
const TABLE_ASKS = [
  { text: 'Let it to me.', to: 'f6_let' },
  { text: 'Clear the table.', to: 'f6_clear' },
];
/** And Wren about the letters from the hill. */
const POST_ASKS = [
  { text: 'Lose a few of them.', to: 'f6_lose' },
  { text: 'It is not you they mind.', to: 'f6_mind' },
];

/** Somebody with what they say on Floor 12 after what they said before it. */
function withHolding(person) {
  const { groups, idle } = HOLDING_WORDS[person.id];
  const alone = idle.map((entry) => (typeof entry === 'string' ? { line: entry } : entry));
  return { ...person, groups: [...person.groups, ...on(12, groups)], idle: [...person.idle, ...on(12, alone)] };
}

export const HAVEN_PEOPLE = deepFreeze([
  {
    id: 'haven_innkeeper',
    name: 'Tansy Marrow, Innkeeper',
    short: 'Tansy',
    groups: [
      ...on(3, [
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'In you come. Boots are fine. We had a dragon in here once, and he wiped his feet, so I know it can be done.',
            'Beds are free this week, on account of the fair. The show says so. It says a good deal, the show.',
          ],
          answers: [
            { text: 'Who is the laid table for?', to: 'f3_table' },
            { text: 'Do you like the fair?', to: 'f3_fair' },
          ],
        },
        {
          id: 'f3_table',
          reply: true,
          lines: [
            'The one that ruled here. They ate at that table the night they signed. Soup went cold. They were laughing.',
            'People ask if they looked worried. That is the part I keep. They were laughing, and they left a good tip.',
          ],
        },
        { id: 'f3_fair', reply: true, lines: ['It is very loud and it never gets to be morning. But they do say please. We are trying to like them.'] },
        {
          id: 'f3_won',
          once: true,
          when: { record: FAIR_WON },
          lines: ['The music has stopped. I had been walking in time to it. I dropped a whole tray, just from the quiet. Drink, {name}?'],
          gives: { items: { lemonade: 1 } },
        },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: { ...FIRST, record: FAIR_WON },
          lines: [
            'It is you, who put the music out! I could hear the soup, after. Your table still wobbles, and it is still yours.',
            'I have had a letter. An empty table is "unlet frontage". I am to let the laid one by Friday or pay for it.',
          ],
          answers: TABLE_ASKS,
        },
        {
          id: 'f6_hello_late',
          when: FIRST,
          lines: [
            'You came back. Nobody the show brings comes back. Your table is still the one that wobbles, you never complained of it.',
            'I have had a letter. An empty table is "unlet frontage". I am to let it by Friday or pay for it.',
          ],
          answers: TABLE_ASKS,
        },
        {
          id: 'f6_let',
          reply: true,
          lines: ['For a copper. Done. Then you own a supper that belongs to somebody else. Welcome to the realm. That is how it all works.'],
          writes: 'told:table_let',
        },
        { id: 'f6_clear', reply: true, lines: ['No. I thought about it, and I had the cloth in my hand. No. They have the hill. They are not having the spoon.'] },
      ]),
      ...on(9, [
        {
          id: 'f9_hello',
          when: { ...FIRST, record: 'f6:told:table_let' },
          lines: [
            'There is a notice on my door. Everybody out, by order of the Undersigned. I know that hand. I have it on a bill.',
            'You still have the table, you know. One copper. I looked it up. They cannot evict a sitting guest. So sit.',
          ],
          gives: { items: { healing_potion: 1 } },
        },
        {
          id: 'f9_hello_late',
          when: FIRST,
          lines: [
            'There is a notice on my door. Everybody out, by order of the Undersigned. I know that hand. I have it on a bill.',
            'Nine years I kept that soup bowl. When you get up there, ask them if they want it warmed.',
          ],
        },
        {
          id: 'f9_page',
          once: true,
          when: { record: PAGE },
          lines: ['So it could always have been read out. By anybody. I wish they had asked the kitchen. I have a very carrying voice.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'Upstairs, second left. If the stair creaks, creak back. It is only lonely.', 'We do a pie. Posy does it. I carry it across the green and look proud.'),
      ...small(6, 'They want the sign repainted. Beige. For an INN.', 'You have got thinner, or armored. It is hard to tell which.'),
      ...small(9, 'I have packed one bag. It has the good ladle in it. I have not got further than that.', 'I sat at the table last night. It is a nice table. You can see the keep.'),
    ],
  },
  {
    id: 'haven_shopkeep',
    name: 'Oswin Pell, Sundries',
    short: 'Oswin',
    groups: [
      ...on(3, [
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'Pell\'s. Rope, wicks, small bells, large bells, and a thing I bought from a wizard who has never come back for it.',
            'I have been studying the show\'s stall, on the green. They charge for the BAG. It is genius. I went home and lay down.',
          ],
          answers: [
            { text: 'What is the wizard\'s thing?', to: 'f3_thing' },
            { text: 'You should charge for the bag.', to: 'f3_bag' },
          ],
        },
        { id: 'f3_thing', reply: true, lines: ['It hums if you owe money. It has hummed since I got it. I keep it facing the hill, and it hums louder.'] },
        { id: 'f3_bag', reply: true, lines: ['I tried. Old Vesper looked at me, and I gave her the bag. And then I gave her a bell.'] },
        { id: 'f3_won', once: true, when: { record: FAIR_WON }, lines: ['They have left all their prizes behind. I am not saying I have a cart. I am saying it is a big cart.'], gives: { gold: 25 } },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: FIRST,
          lines: [
            'Look who it is! I am this side of the river now. They opened a boutique on the hill. It sells ONE candle.',
            'I do not sell, down here. I swap. I had a chair this morning. I have been as far as a duck, and I am back to the chair.',
          ],
          answers: [
            { text: 'How much is that rope?', to: 'f6_rope' },
            { text: 'Come down in price.', to: 'f6_price' },
          ],
        },
        { id: 'f6_rope', reply: true, lines: ['You do not need rope. You are being kind. It is four coppers, or a duck. Take some string as well. Please.'], gives: { items: { warding_chalk: 1 } } },
        { id: 'f6_price', reply: true, lines: ['I am at nothing already. I could pay people, I suppose. That is what the candle place does, I think, in a way.'] },
      ]),
      ...on(9, [
        {
          id: 'f9_hello',
          when: FIRST,
          lines: [
            'Everything must go! I always wanted to shout that. I did not think it would be me as well.',
            'No, put your purse away. What would I spend it on? Take it. If you win, you can owe me, and I shall be UNBEARABLE.',
          ],
          gives: { items: { panacea: 1, explosive_rune: 1 } },
        },
        {
          id: 'f9_thing',
          once: true,
          lines: ['The wizard\'s thing has stopped humming. Whoever owed it, {name}, has come to pay, or has come to collect.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'Small bells are popular. It is the size.', 'If it is broken I sell it as "for parts". If it is all parts, I sell it as a clock.'),
      ...small(6, 'That is the last wick. I am not selling it. I am looking at it.', 'I heard they charge to ask the price.'),
      ...small(9, 'Take a bell. Everybody take a bell. It will annoy them terribly.', 'I kept the sign. "Pell\'s". It is only one word, it is easy to carry.'),
    ],
  },
  {
    id: 'haven_ostler',
    name: 'Bram Oatley, Ostler',
    short: 'Bram',
    groups: [
      ...on(3, [
        {
          id: 'f3_paid',
          pays: 'haven_oats',
          lines: [
            'Hear that? Chewing. That is three real horses with nobody grinning at them through the fence.',
            'I will not forget it, and nor will they. A horse only pretends to, so that you will bring the oats twice.',
          ],
        },
        {
          id: 'f3_letter',
          once: true,
          when: { favour: { haven_letters: 'taken' } },
          lines: ['Post? For ME? It is my sister. She says the horses look thin. She has never met the horses. It is how she says hello.'],
        },
        {
          id: 'f3_hello',
          when: LETTER_FIRST,
          lines: [
            'Whoa. Sorry. Habit. I have not talked to a two-legged one since breakfast.',
            'The wooden horses got off the carousel. They come down at night and eat my oats. They have no stomachs. It is spite.',
          ],
          answers: [
            { text: 'I will see to them.', takes: 'haven_oats', say: ['Three would do. The rest will get the idea. Come at them from the side. In front is the teeth, behind is the pole.'] },
            { text: 'Have you asked them to stop?', to: 'f3_asked' },
          ],
        },
        { id: 'f3_asked', reply: true, lines: ['I shouted "shoo". One of them played a tune at me. I have not slept right since.'] },
        {
          id: 'f3_ask',
          when: { favour: { haven_oats: ['open', 'met'] } },
          lines: ['Three carousel horses fewer, and mine would eat again. They have gone off their feed. It is the smiling.'],
          answers: [
            { text: 'I will see to them.', takes: 'haven_oats', say: ['From the side, mind. And do not get on one. It never stops at the same place.'] },
            { text: 'Not now.', say: ['No, no. I will put a blanket over the gate. It helps if they cannot see.'] },
          ],
        },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: { ...FIRST, record: OATS },
          lines: [
            'Look, girl, it is the one that did for the wooden ones. She remembers. She is only looking away to be polite.',
            'We are off the green. "No livestock on the amenity." So they are in the chapel, down here. They like the windows.',
          ],
        },
        {
          id: 'f6_hello_late',
          when: FIRST,
          lines: [
            'Whoa. Sorry. You are from the show. You were here for the fair. I had three horses then.',
            'We are off the green. "No livestock on the amenity." I sold one to pay the fine for the other two.',
          ],
        },
        { id: 'f6_fine', once: true, lines: ['They sent a man to measure her. She is one hand over what is permitted. I said, which hand? He wrote that down.'] },
      ]),
      ...on(9, [
        {
          id: 'f9_stands',
          when: { ...FIRST, record: OATS },
          lines: [
            'I heard you were going up the hill. So I asked the girls, and they said they would come.',
            'Nobody walks out of this town while I have got a cart, and nobody walks UP it either. You did right by us at the fair.',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: ['Two horses, forty people, and uphill whichever way. I have been doing the sum since the notice came. It gets no better.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'You can pat that one. Not that one. That one has opinions.', 'A real horse is afraid of paper. I say that shows judgment.'),
      ...small(6, 'She misses the green. She just stands and faces it.', 'The letter called her "the vehicle".'),
      ...small(9, 'Hold her a minute? You do not have to do anything. It is for you, more than her.', 'I have put bells on the harness. Oswin was giving them away.'),
    ],
  },
  {
    id: 'haven_post',
    name: 'Wren, Who Has the Post',
    short: 'Wren',
    groups: [
      ...on(3, [
        {
          id: 'f3_paid',
          pays: 'haven_letters',
          lines: [
            'All three? And they opened them while you were THERE? What did they do with their faces? Tell me about the faces.',
            'Nobody sees that part, on the post. You knock and you go. Here. It is my own money. I am fifteen, I am very well off.',
          ],
        },
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'Letters! Not for you. Sorry. I say it to everybody. I have the whole realm, both ends, except the end that is taped off.',
            'I took one up to the keep every week, till the bridge went. It is only the light bill. The box was full. I used a stick.',
          ],
          answers: [
            { text: 'Do you want a hand?', to: 'f3_ask' },
            { text: 'Who writes to the keep?', to: 'f3_keep' },
          ],
        },
        { id: 'f3_keep', reply: true, lines: ['Me, a bit. Not on the light bill, on the back of it. "Hope you are well." It seemed rude not to.'] },
        {
          id: 'f3_ask',
          when: { favour: { haven_letters: 'open' } },
          lines: ['I have three left, and I am late for all of them. Bram, old Vesper, and Hollis, if he is still under what he is under.'],
          answers: [
            {
              text: 'Give them here.',
              takes: 'haven_letters',
              say: [
                'You are the best person in this whole field. Bram first, he goes to bed with the horses. Not like that. Near them.',
                'Hollis is right up the North Road, where the bridge was. There is no door to knock on. Cough.',
              ],
            },
            { text: 'I am in a hurry too.', say: ['Everybody is. That is why there are letters.'] },
          ],
        },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: { ...FIRST, record: LETTERS },
          lines: [
            'You! Three by hand, and you told me about their faces. I still think of the faces. It got me through a winter.',
            'Now it is all from the hill, and it all starts "It has come to our attention". I am eighteen and I am bad weather.',
          ],
          answers: POST_ASKS,
        },
        {
          id: 'f6_hello_late',
          when: FIRST,
          lines: [
            'Letters. Do not look pleased. They are all from the hill, and they all start "It has come to our attention".',
            'I used to run. People came to the gate. Now I see the curtains move. I am eighteen and I am bad weather.',
          ],
          answers: POST_ASKS,
        },
        { id: 'f6_lose', reply: true, lines: ['Lose the POST? ...There is a very deep puddle by the bridge. I am only describing the road.'] },
        { id: 'f6_mind', reply: true, lines: ['I know. I do know. Posy gave me a bun and said "that is for you, not for the letter". I ate it in a ditch. I was fine.'] },
        {
          id: 'f6_keep',
          once: true,
          lines: ['Somebody has emptied the box at the keep. The light bill, my notes, the stick. I have not told anybody. I have told you.'],
        },
      ]),
      ...on(9, [
        {
          id: 'f9_stands',
          when: { ...FIRST, record: LETTERS },
          lines: [
            'I have been to every door in three towns. I told them who is going up there, and who carried their letters once.',
            'They are coming out, {name}. Nobody asked them to. They have come out to their gates.',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: ['I had to take the notices round. Forty doors. I put each one in very slowly, in case somebody stopped me.'],
        },
        {
          id: 'f9_reply',
          once: true,
          lines: [
            'I got a reply. From the keep. On the back of the light bill, very small. It says "I was not, but thank you for asking."',
          ],
        },
      ]),
    ],
    idle: [
      ...small(3, 'If you see a dog, no you did not. We have an arrangement.', 'I know everybody\'s birthday. It is a terrible burden and I love it.'),
      ...small(6, 'They have a brass letterbox up there. It BITES. I think it is meant to.', 'Do not fold it. It says do not fold. I have folded all of them.'),
      ...small(9, 'My bag is empty. It has never been empty. It is so light that I keep checking I have it.', 'If you want to send something, I would do it today.'),
    ],
  },
  {
    id: 'haven_bridgewarden',
    name: 'Hollis, of the Bridge',
    short: 'Hollis',
    groups: [
      ...on(3, [
        {
          id: 'f3_letter',
          once: true,
          when: { favour: { haven_letters: 'taken' } },
          lines: ['That is my name on it, spelled right. Hold on. "Dear Hollis." Well, that will do me. I will have the rest on Sunday.'],
        },
        {
          id: 'f3_hello',
          when: LETTER_FIRST,
          lines: [
            'Bridge is out. I am the troll. I would stop you, but as you can see I have been overtaken by events.',
            'My family has been under it six hundred years. You cannot think how draughty it is without a top.',
          ],
          answers: [
            { text: 'What took it down?', to: 'f3_down' },
            { text: 'What is over there?', to: 'f3_over' },
          ],
        },
        { id: 'f3_down', reply: true, lines: ['Survey men. Said it was "beyond the extent". They were so polite. They asked me to hold one end of the tape.'] },
        {
          id: 'f3_over',
          reply: true,
          lines: [
            'The keep. Nobody in it. The ruler went over the night they signed, on foot, by themselves, not laughing at all.',
            'I know every step in this realm from underneath. Those went north. They have never come back over. I would have heard.',
          ],
        },
        { id: 'f3_won', once: true, when: { record: FAIR_WON }, lines: ['You have put the fair out. The river is loud again. I had missed it. We do not talk, but I had missed it.'] },
      ]),
      ...on(6, [
        {
          id: 'f6_paid',
          pays: 'haven_toll',
          lines: [
            'That is my grandmother\'s box. They had it on a shelf. With a little card.',
            'Then the bridge is mine, and I say who pays, and nobody does. Stamp as you cross. It lets me know you are well.',
            'Here. A piece of the old one. It has held up worse than you.',
          ],
        },
        {
          id: 'f6_hello',
          when: FIRST,
          lines: [
            'They mended the bridge. It is a very good bridge. There is a troll at the far end of it, in a hat. He is from an AGENCY.',
            'The toll box is my grandmother\'s. They said the box came with the bridge. I said, so did I. They wrote me a letter.',
          ],
          answers: [
            { text: 'Where is the box now?', to: 'f6_ask' },
            { text: 'Eat the one in the hat.', to: 'f6_eat' },
          ],
        },
        { id: 'f6_eat', reply: true, lines: ['We have not done that since great-uncle Marl, and he was never well after. No. I wave at him. It bothers him more.'] },
        {
          id: 'f6_ask',
          when: { favour: { haven_toll: ['open', 'met'] } },
          lines: ['Whoever holds the key up there holds the box. I cannot go. I am not permitted above the waterline. Paragraph six.'],
          answers: [
            { text: 'I will bring you the box.', takes: 'haven_toll', say: ['It is iron. It has teeth marks on one corner. Those are mine. I was very small.'] },
            { text: 'I will think about it.', say: ['Do. I am good for another four hundred years.'] },
          ],
        },
      ]),
      ...on(9, [
        {
          id: 'f9_stands',
          when: { ...FIRST, record: TOLL },
          lines: [
            'Everybody who is leaving crosses free. Everybody who has come to make them leave may discuss it with me.',
            'I put the box in the middle of the bridge, and I am going to sit on it. Go up. Nobody is coming in behind you.',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: ['Bailiffs over the bridge since dawn, forty pair of boots. I counted. I am not allowed to do anything else but count.'],
        },
        {
          id: 'f9_steps',
          once: true,
          lines: ['I heard them last night. The same step, as far as the middle. They stood there an hour. Then they went back.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'I do a riddle, if you like. No? They are mostly about bridges.', 'You could swim it. The river would rather you did not.'),
      ...small(6, 'He has a little stool, the one in the hat. I made the river splash it.', 'You walk heavier than you did. That is not a rude thing, from below.'),
      ...small(9, 'Six hundred years, and I am only now on top of the thing. It is a nice view. Bit exposed.', 'If you fall in, I will get you. I would like that understood.'),
    ],
  },
  {
    id: 'haven_gateguard',
    name: 'Serjeant Quill, the Gate',
    short: 'Quill',
    groups: [
      ...on(3, [
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'That is the survey line. Stakes and tape. You may not go past it. I may not either, and it is my gate.',
            'I had a wall to guard, once, and a door, and a ruler behind it. I will not lie to you. It is mostly tape now.',
          ],
          answers: [
            { text: 'What happened to the ruler?', to: 'f3_ruler' },
            { text: 'Tape? Really?', to: 'f3_tape' },
          ],
        },
        {
          id: 'f3_ruler',
          reply: true,
          lines: [
            'I was in the room. It was as thick as a loaf. They asked, would somebody read it out? Somebody with good eyes?',
            'We were tired. We had been winning a war for a week. I said, just sign it. I said that. I have the good eyes.',
          ],
        },
        { id: 'f3_tape', reply: true, lines: ['I leaned on it, the first day. I woke up in First Aid with my boots on the wrong feet. It is very good tape.'] },
        { id: 'f3_won', once: true, when: { record: FAIR_WON }, lines: ['Ringmaster down, and you did it properly, from the front. If I still had a guard I would offer you a place in it.'] },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: FIRST,
          lines: [
            'Contestant. The line has moved. I moved with it. They have given me half a gatehouse, and a list of who to keep out.',
            'Half of them were born here. So I read the list out loud. All of it. Slowly. It holds the queue up something terrible.',
          ],
          answers: [
            { text: 'You read it all now?', to: 'f6_read' },
            { text: 'Lose the list.', to: 'f6_list' },
          ],
        },
        { id: 'f6_read', reply: true, lines: ['Every word. Soup tins. I read Pim a boundary notice at bedtime. He said it had no story. It has a villain, though.'] },
        { id: 'f6_list', reply: true, lines: ['I swore to keep a gate, not to keep it shut. I looked that up as well. You would be amazed how short an oath is.'] },
        {
          id: 'f6_keep',
          once: true,
          when: { talked: [1] },
          lines: ['There was a candle in the keep on Tuesday. I saluted it. My hand was up before I had thought.'],
        },
      ]),
      ...on(9, [
        {
          id: 'f9_paid',
          pays: 'haven_page',
          lines: [
            'The last page. Give me a moment. I have good eyes, but they are not at their best.',
            '"This agreement lapses on being read aloud, in full, to all of those it binds." It was on the last PAGE.',
            'I will start at page one. I have a parade voice, {name}. They will hear it in the keep. Take this. It was my oath.',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: [
            'The windows are lit. All of them. The Undersigned is home, and the first order in all these years is that we go.',
            'I have the lease here. I have read it eleven times. The last page is gone. Whoever guards the key up there tore it out.',
          ],
          answers: [
            { text: 'I will bring you the page.', takes: 'haven_page', say: ['Then I will open the gate. Outwards. It is a gate, it does go both ways. I had forgotten that.'] },
            { text: 'What will you do up there?', to: 'f9_do' },
          ],
        },
        { id: 'f9_do', reply: true, lines: ['Say sorry, I think. I gave them bad counsel, and they have been alone with it. Then stop them. In that order.'] },
        {
          id: 'f9_ask',
          when: { favour: { haven_page: ['open', 'met'] } },
          lines: ['One page. It is with whoever has the key to the keep. I would ask nobody else to fetch me something to READ.'],
          answers: [
            { text: 'I will bring it.', takes: 'haven_page', say: ['Do not read it on the way. No. What am I saying? Read it on the way.'] },
            { text: 'Not yet.', say: ['I will be here. I am always here. It is a gate.'] },
          ],
        },
      ]),
    ],
    idle: [
      ...small(3, 'Halt. No, sorry. Carry on. I like to keep it warm.', 'The keep is out past the west wood. No lights. I walk up to the Lookout every night, in case.'),
      ...small(6, 'You are on the list. You are on it twice. I have put a tick by both.', 'They sent me a new helmet. It has a slogan. I am wearing it backwards.'),
      ...small(9, 'Mind the tape. I cut it. It is slippery.', 'If they ask who let you by, my name is spelled with two Ls.'),
    ],
  },
  {
    id: 'haven_sexton',
    name: 'Old Vesper, at the Bell',
    short: 'Vesper',
    groups: [
      ...on(3, [
        {
          id: 'f3_paid',
          pays: 'haven_bell',
          lines: [
            'That is him. That is his voice. Feel the weight. They had him hitting a PAD for prizes.',
            'I shall not ring it tonight. They would think it was part of the fair. But I shall know that I could.',
            'Here. That is a note of it, that my mother caught in a bottle. You shake it when you need to be somewhere else.',
          ],
        },
        {
          id: 'f3_letter',
          once: true,
          when: { favour: { haven_letters: 'taken' } },
          lines: ['Read it out, dear. No? Quite right, somebody should look first. It is the chapel roof. It is always the chapel roof.'],
        },
        {
          id: 'f3_hello',
          when: LETTER_FIRST,
          lines: [
            'Speak up. I rang that bell for sixty years, and it rang me back.',
            'It has no tongue now. The ride people borrowed it for their strength machine. I pull the rope and it only sighs.',
          ],
          answers: [
            { text: 'I will get it back.', takes: 'haven_bell', say: ['Whoever keeps the key to the big tent has it. You will know it. It is the only honest thing they own.'] },
            { text: 'What was the bell for?', to: 'f3_for' },
          ],
        },
        { id: 'f3_for', reply: true, lines: ['Weddings, fires, and lost children. One pull, two pulls, and then you do not stop until they come home.'] },
        {
          id: 'f3_ask',
          when: { favour: { haven_bell: ['open', 'met'] } },
          lines: ['It is so quiet at six o\'clock. You would not notice. You would have to have been the one making the noise.'],
          answers: [
            { text: 'I will find the clapper.', takes: 'haven_bell', say: ['Good. Look for whoever has the key to the big tent. And eat something, you look like a candle.'] },
            { text: 'Another time.', say: ['It is always another time, dear, without a bell.'] },
          ],
        },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: { ...FIRST, record: BELL },
          lines: [
            'The one who brought him home! I rang him the morning after the fair went. People came out in their nightshirts.',
            'There is a quiet order now, from the hill. So I go up at six, and I hold the rope, and I THINK it at them.',
          ],
        },
        {
          id: 'f6_hello_late',
          when: FIRST,
          lines: ['Speak up. No, louder. There is a quiet order. My bell has no tongue, so I would like YOU to break it.'],
        },
        {
          id: 'f6_keep',
          once: true,
          when: { talked: [1] },
          lines: ['I christened the Undersigned, you know. Six pounds, and gripped the pen when we signed the book. We said, how clever.'],
        },
      ]),
      ...on(9, [
        {
          id: 'f9_stands',
          when: { ...FIRST, record: BELL },
          lines: [
            'One pull for a wedding. Two for a fire. And for a lost child you do not stop until they come home.',
            'You go up to that keep, {name}, and I shall ring the whole time. They will know what it means. I taught it to them.',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: ['I went up to ring for a lost child, with nothing to ring. So I shouted. I am eighty-eight. It did not carry.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'What? No, it was me. I say "what" to keep people company.', 'That boy Pim counts the keep\'s windows. Somebody should. I used to.'),
      ...small(6, 'They measured the tower. It is "over-tall". I said, for WHAT?', 'Oswin gave me a bell. A small one. I wear it. It is not a bell, officer, it is a brooch.'),
      ...small(9, 'I am not leaving. I have a plot here. I have been looking forward to it.', 'What? Ha. No. Nothing. Go on.'),
    ],
  },
  {
    id: 'haven_baker',
    name: 'Posy Hearth, Baker',
    short: 'Posy',
    groups: [
      ...on(3, [
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'Second place! Eleven fairs. This year I lost to something deep-fried that was still moving. It gave a speech.',
            'I put a feather in the crust. A whole phoenix one. The judge said "warm". WARM.',
          ],
          answers: [
            { text: 'I would vote for yours.', to: 'f3_vote' },
            { text: 'Fry it.', to: 'f3_fry' },
          ],
        },
        { id: 'f3_vote', reply: true, lines: ['You have not even... Sit. Eat that. All of it. Look at that face. That is my ribbon, that is, right there on your chin.'], gives: { items: { healing_potion: 1 } } },
        { id: 'f3_fry', reply: true, lines: ['I am going to forgive you, because you are from away and you have clearly been hit.'] },
        { id: 'f3_won', once: true, when: { record: FAIR_WON }, lines: ['The ribbons were just lying there, after. I looked at the first-place one. I left it. It smelled of the fryer.'] },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: FIRST,
          lines: [
            'Stand upwind, quick. They have fined me for the smell. "Persistent baking." I am to bake things that smell of nothing.',
            'I tried. It was a sort of a square. Bram\'s horse would not have it. She put it down and moved it away with her foot.',
          ],
          answers: [
            { text: 'Bake louder.', to: 'f6_louder' },
            { text: 'Can I have the square?', to: 'f6_square' },
          ],
        },
        { id: 'f6_louder', reply: true, writes: 'told:baking', lines: ['Cinnamon. At night. With the windows OPEN. And the wind goes uphill. {name}, you are a bad influence, have a bun.'], gives: { items: { healing_mist: 1 } } },
        { id: 'f6_square', reply: true, lines: ['You are a very brave person. Drink this after. And during.'], gives: { items: { focus_tonic: 1 } } },
      ]),
      ...on(9, [
        {
          id: 'f9_hello',
          when: { ...FIRST, record: 'f6:told:baking' },
          lines: [
            'You remember the cinnamon? They came DOWN. At two in the morning, in their dressing gowns, and asked for some.',
            'Some of them have stayed to help. You cannot hate a street once you have eaten its buns. That one is for your climb.',
          ],
          gives: { items: { panacea: 1 } },
        },
        {
          id: 'f9_hello_late',
          when: FIRST,
          lines: ['I am baking for both sides. A bailiff is only somebody\'s boy with a bad job. That one is for you. Go on. For the climb.'],
          gives: { items: { healing_potion: 1 } },
        },
        {
          id: 'f9_keep',
          once: true,
          lines: ['The Undersigned used to come to my back door. Seven years old, crown on, asking for the burnt ones. I have kept some by.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'It is not a pie until somebody has burned their mouth.', 'Tansy says I am too proud to enter in Fried. I am. It is the best thing about me.'),
      ...small(6, 'Do I smell of anything? Be honest. Oh, GOOD.', 'The fine is eight coppers. The buns are nine. I am ahead.'),
      ...small(9, 'If you see them up there, and it goes the way it could go, tell them the back door is open.', 'Eleven seconds and one first. I pinned it on myself. Nobody argued.'),
    ],
  },
  {
    id: 'haven_hedgewitch',
    name: 'Nettle, Hedge-Witch',
    short: 'Nettle',
    groups: [
      ...on(3, [
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'Do not touch the hedge. It is thinking. It has been thinking since my grandmother, and I believe it is nearly there.',
            'You have been cursed. Oh, no. Sponsored. It gives off the same smell.',
          ],
          answers: [
            { text: 'Can you take it off?', to: 'f3_off' },
            { text: 'What is the hedge thinking?', to: 'f3_hedge' },
          ],
        },
        { id: 'f3_off', reply: true, lines: ['I could loosen it, if you had read it. That is always the trouble. Nobody ever knows what they are under.'] },
        { id: 'f3_hedge', reply: true, lines: ['It does not like the stakes they have put in. It says they have no roots, and that they talk as if they had.'] },
        { id: 'f3_dryad', once: true, when: { race: 'potted_dryad' }, lines: ['The hedge leaned over when you walked in. It has not done that for anybody. It would like to know who does your bark.'], gives: { items: { healing_mist: 1 } } },
      ]),
      ...on(6, [
        {
          id: 'f6_paid',
          pays: 'haven_petition',
          lines: [
            'Three names. And they read it first? Every one of them? Then that is worth more than their whole hill.',
            'The hedge would like to shake your hand. Just let it. It is only testing. There. It says it knows you now.',
          ],
        },
        {
          id: 'f6_hello',
          when: FIRST,
          lines: [
            'My hedge has had a letter. It is over-height, and it is "of a hostile character". It read that and grew a foot.',
            'It bit one of them. It was a very small bite, and he was a very large man, and he was holding shears.',
          ],
          answers: [
            { text: 'Can they make you cut it?', to: 'f6_ask' },
            { text: 'Good hedge.', to: 'f6_good' },
          ],
        },
        { id: 'f6_good', reply: true, lines: ['It heard that. Look. Flowers. In this season. You have made a friend with four hundred thorns.'] },
        {
          id: 'f6_ask',
          when: { favour: { haven_petition: ['open', 'met'] } },
          lines: ['Not if three of the town object. Tansy, Oswin and Hollis would sign. But I will not have it signed unread. Not here.'],
          answers: [
            { text: 'I will see that they read it.', takes: 'haven_petition', say: ['It is one page. I kept it to one page on purpose. It says "Leave the hedge alone", and then it says why.', 'Oswin is over the river now, in the Lower Town. Hollis is wherever there is bridge.'] },
            { text: 'I am bad with paperwork.', say: ['So was a certain person with a crown. Think it over.'] },
          ],
        },
      ]),
      ...on(9, [
        {
          id: 'f9_stands',
          when: { ...FIRST, record: PETITION },
          lines: [
            'It has finished thinking. Last night. It stood up. I did not know that it could do that, and nor, I think, did it.',
            'It will shut the road behind you. It asked who was coming. I said, the one who had us read. It said "ah". It SAID "ah".',
          ],
        },
        {
          id: 'f9_hello',
          when: FIRST,
          lines: ['They cut it down, you know. In the spring. It had very nearly got to the end of the thought. I have a cutting in my hat.'],
        },
        {
          id: 'f9_keep',
          once: true,
          lines: ['That is no curse on the keep. I went and smelled it. It is somebody who has been sorry for so long that it has set.'],
        },
      ]),
    ],
    idle: [
      ...small(3, 'If a mushroom offers you a deal, it is the wrong mushroom.', 'I do love charms, warts, and wills. Read the will.'),
      ...small(6, 'Do not lean there. That is its good side.', 'I sent them a toad. They sent it back with a form.'),
      ...small(9, 'Take the left path. The right one has gone to be with its family.', 'I have a spell for this. It takes a year and a goose.'),
    ],
  },
  {
    id: 'haven_child',
    name: 'Pim, Aged Nine',
    short: 'Pim',
    groups: [
      ...on(3, [
        {
          id: 'f3_paid',
          pays: 'haven_light',
          lines: [
            'You went UP there? Did it look back? It does that. It is not a bad look. It is only a long one.',
            'So that is two of us. This fell out of the sky, by the well. It was hot for a week. You have it, for looking.',
          ],
        },
        {
          id: 'f3_hello',
          when: FIRST,
          lines: [
            'There is a light in the keep. I have seen it four times. It is in the small window, and it goes along, like walking.',
            'Nobody believes me. Serjeant Quill wrote it in his book, but he did it in pencil.',
          ],
          answers: [
            { text: 'I believe you.', to: 'f3_believe' },
            { text: 'It could be the fair.', to: 'f3_reflection' },
          ],
        },
        {
          id: 'f3_believe',
          reply: true,
          writes: 'told:believed',
          lines: ['Really? You are the first. You can have my second-best rock. It is only second because the best one is a secret.'],
          gives: { gold: 7 },
          answers: PIM_ASKS,
        },
        { id: 'f3_reflection', reply: true, lines: ['That is what Tansy said. But the fair is red and yellow. This was a candle. It looked like it was up past its bedtime.'] },
        { id: 'f3_moth', once: true, when: { race: ['mothfolk', 'gargoyle', 'closet_skeleton', 'bog_goblin'] }, lines: ['Are you a monster? You can say. I am not scared. I am only asking because I want to be one.'] },
        { id: 'f3_won', once: true, when: { record: FAIR_WON }, lines: ['You beat the RINGMASTER. I saw it from up the bell. I am going to be you for the whole of tomorrow.'] },
        {
          id: 'f3_ask',
          when: { favour: { haven_light: 'open' } },
          lines: ['I am not allowed up to the Lookout, since the fair came. Somebody ought to look at the keep. Somebody tall.'],
          answers: PIM_ASKS,
        },
      ]),
      ...on(6, [
        {
          id: 'f6_hello',
          when: { ...FIRST, record: 'f3:told:believed' },
          lines: [
            'It is you! You believed me! I am nine still. It has been a very long nine.',
            'It is two windows now. One goes along and one stays. I think the one that stays is where they read.',
          ],
        },
        {
          id: 'f6_hello_late',
          when: FIRST,
          lines: ['I am not supposed to play here. It is an amenity now. If anybody asks, I am a very small resident.'],
        },
        {
          id: 'f6_looked',
          once: true,
          when: { record: LIGHT },
          lines: ['I am let up to the Lookout now, because you went and came back. Quill holds on to my coat. I can see it fine.'],
        },
        { id: 'f6_ball', once: true, lines: ['My ball went over their fence, and they sent it back with a letter. It says my ball is a nuisance. It is a GOOD ball.'] },
      ]),
      ...on(9, [
        {
          id: 'f9_looked',
          when: { ...FIRST, record: LIGHT },
          lines: [
            'I am ten. Every window is lit now, and everybody believes me. You went and LOOKED, when there was only the one.',
            'I waved with a candle, and the small one went off, and on again. So they are not all bad. Will you tell them it was me?',
          ],
        },
        {
          id: 'f9_hello',
          when: { ...FIRST, record: 'f3:told:believed' },
          lines: [
            'I am ten. Every window is lit now, all of them. Everybody believes me. I liked it better when it was only you.',
            'I waved with a candle, and the small one went off, and on again. So they are not all bad. Will you tell them it was me?',
          ],
        },
        {
          id: 'f9_hello_late',
          when: FIRST,
          lines: ['I am ten. The keep is all lit up. I said so when I was nine, and nobody listened. Now we have to live somewhere else.'],
        },
        { id: 'f9_rock', once: true, lines: ['This is the BEST rock. It is for throwing, but only if you have to. Bring it back.'], gives: { items: { stasis_plate: 1 } } },
      ]),
    ],
    idle: [
      ...small(3, 'I can hold my breath until I forget I am doing it.', 'Hollis let me hold the other end of a fish.'),
      ...small(6, 'I am drawing a map. I put you on it. You are the one with the big feet.', 'Quill does the voices when he reads the notices.'),
      ...small(9, 'Vesper says if I get lost she will ring until I come back. So I am allowed to go anywhere, really.', 'I packed. It is mostly rocks.'),
    ],
  },
].map(withHolding).map(withBooked));

export const HAVEN_FAVOURS = deepFreeze([
  {
    id: 'haven_light',
    from: 'haven_child',
    floor: 3,
    kind: 'visit',
    name: 'A Light in the Keep',
    people: ['f3_survey_lookout'], // The sign there. The world puts one wherever a road leaves the lease.
    anew: true,
    goal: 'Go up to the Lookout, west of the Midway, and read the sign',
    pay: { gold: 30, items: { travel_meteor: 1 } },
  },
  {
    id: 'haven_oats',
    from: 'haven_ostler',
    floor: 3,
    kind: 'beat',
    name: 'Off Their Oats',
    monster: 'carousel_horse',
    count: 3,
    pay: { gold: 60, items: { gumption_elixir: 1 } },
  },
  {
    id: 'haven_letters',
    from: 'haven_post',
    floor: 3,
    kind: 'visit',
    name: 'Three by Hand',
    people: ['haven_ostler', 'haven_sexton', 'haven_bridgewarden'], // The last is at the broken bridge, which is on the way to nothing.
    anew: true,
    goal: 'Take the post to Bram, Vesper, and Hollis at the bridge',
    pay: { gold: 45, items: { fan_mail: 1 } },
  },
  {
    id: 'haven_bell',
    from: 'haven_sexton',
    floor: 3,
    kind: 'bring',
    name: 'The Tongue of the Bell',
    thing: 'The Bell\'s Tongue',
    look: 'clapper',
    room: 'key',
    goal: 'Win back the bell\'s tongue from whoever has the key',
    pay: { gold: 40, gear: 'bottled_note' },
  },
  {
    id: 'haven_petition',
    from: 'haven_hedgewitch',
    floor: 6,
    kind: 'visit',
    name: 'Read, Then Signed',
    people: ['haven_innkeeper', 'haven_shopkeep', 'haven_bridgewarden'],
    anew: true,
    goal: 'Have Tansy, Oswin and Hollis read the petition',
    pay: { gold: 90, items: { recovery_gel: 2 } },
  },
  {
    id: 'haven_toll',
    from: 'haven_bridgewarden',
    floor: 6,
    kind: 'bring',
    name: 'Grandmother\'s Toll Box',
    thing: 'An Iron Toll Box',
    look: 'chest',
    room: 'key',
    goal: 'Win the toll box back from whoever has the key',
    pay: { gold: 70, gear: 'bridge_stone' },
  },
  {
    id: 'haven_page',
    from: 'haven_gateguard',
    floor: 9,
    kind: 'bring',
    name: 'The Last Page',
    thing: 'The Last Page',
    look: 'papers',
    room: 'key',
    goal: 'Take the last page from whoever has the key',
    pay: { gold: 120, gear: 'gate_oath' },
  },
  ...HOLDING_FAVOURS,
]);

/**
 * Where each resident stands: a spot of the Demised Premises (demisedPremises.js), the same on
 * every visit but those that `moved` names, by floor. `where` is what the place is, or should
 * be if a map has no such spot.
 */
export const HAVEN_PLACES = deepFreeze({
  haven_innkeeper: { spot: 'inn_step', where: 'the inn, by its step' },
  haven_shopkeep: { spot: 'store_front', moved: { 6: 'swap_shop' }, where: 'the front of the shop' },
  haven_ostler: { spot: 'well', moved: { 6: 'chapel_yard', 9: 'keepside_cart', 12: HOLDING_MOVES.haven_ostler, 15: BOOKED_MOVES.haven_ostler }, where: 'by the well, or wherever the horses are' },
  haven_post: { spot: 'post_counter', moved: { 9: 'keepside_well', 12: HOLDING_MOVES.haven_post, 15: BOOKED_MOVES.haven_post }, where: 'outside the post office, or on the last of the round' },
  haven_bridgewarden: { spot: 'bridge_foot', where: 'the town\'s side of the bridge north' },
  haven_gateguard: { spot: 'south_lane', moved: { 6: 'estate_gate', 9: 'keep_gate', 12: HOLDING_MOVES.haven_gateguard, 15: BOOKED_MOVES.haven_gateguard }, where: 'the gate, or wherever the survey line is' },
  haven_sexton: { spot: 'bell', where: 'by the bell' },
  haven_baker: { spot: 'green', moved: { 12: HOLDING_MOVES.haven_baker, 15: BOOKED_MOVES.haven_baker }, where: 'the green, across from the inn' },
  haven_hedgewitch: { spot: 'back_gardens', moved: { 12: HOLDING_MOVES.haven_hedgewitch, 15: BOOKED_MOVES.haven_hedgewitch }, where: 'the last garden in town, by a hedge' },
  haven_child: { spot: 'high_street_west', moved: { 12: HOLDING_MOVES.haven_child, 15: BOOKED_MOVES.haven_child }, where: 'the end of town that looks at the hill' },
});

/** Who stands with the contestants on Floor 9, by what was done for them, and what they bring: `does` is neighbours.js's. */
export const HAVEN_STANDS = deepFreeze([
  { person: 'haven_ostler', record: OATS, does: 'cart', brings: 'horses, and a cart for whoever goes down' },
  { person: 'haven_post', record: LETTERS, does: 'town', brings: 'the town, out at its gates' },
  { person: 'haven_sexton', record: BELL, does: 'bell', brings: 'the bell, which the Undersigned stops to hear' },
  { person: 'haven_hedgewitch', record: PETITION, does: 'hedge', brings: 'the hedge, which shuts the road behind them' },
  { person: 'haven_bridgewarden', record: TOLL, does: 'bridge', brings: 'the bridge, held against anybody who comes after' },
  { person: 'haven_gateguard', record: PAGE, does: 'lease', brings: 'the lease, read out loud to the end' },
]);
