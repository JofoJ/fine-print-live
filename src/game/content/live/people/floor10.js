// The people of Floor 10, the temple town under the sea. The words of a group are explained at
// the top of talk.js. Whoever the services are for has no name here, and nobody says it aloud.
//
// Who they are to each other:
//   The Ferryman brings people to the town. He has never taken one back, and has stopped being asked.
//   The Candlewright lights each candle from the one before. The first went out of the door with the water.
//   The Bell Ringer rang for forty years, and then his rope left. He is not as deaf as he says.
//   The Cartographer draws the town as it was, so that it will know what to go back to.
//   The Lost Property Clerk has the shoes that were left at the temple door on the day the sea came.
// They all stayed. Each of them would tell you that somebody had to.

import { deepFreeze } from '../../../../core/freeze.js';

const MARKET = 'The Drowned Market';
const HALL = 'The Votive Hall';
const BELFRY = 'The Sunken Belfry';
const CISTERN = 'The Cistern';
const POOL = "The Oracle's Pool";
const SEA_DOOR = 'The Sea Door';
/** The Gate Guard of Lesser Haven read the whole lease out, or nobody did and it only ran out. */
const LEASE_READ = 'f9:favour:haven_page:done';
const AS_IT_IS = 'f10:told:drawn_as_is';

export const FLOOR10_PEOPLE = deepFreeze([
  {
    id: 'f10_ferryman',
    name: 'The Ferryman',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Mind the step. That was the crossing. No charge. It is one way, so I take it out of the other half.',
          'When the bells go, the water is coming in. It is in for less time than you would think. So is everybody.',
        ],
        answers: [
          { text: 'Can you take me back?', to: 'back' },
          { text: 'What does the water do?', to: 'water' },
        ],
      },
      {
        id: 'back',
        reply: true,
        lines: [
          'No. I have been asked by kings. One of them offered me half of what he had, and I said, which half?',
          'It is not a rule. I went back for somebody once. They were not there, and I had lost my place.',
        ],
      },
      {
        id: 'water',
        reply: true,
        lines: [
          'It runs in the three short ways. It will take you down one as fast as you like, and it will not take you up.',
          'It never hurt anybody by itself. It gets you wet, and then something with a spark in it sees you standing there.',
        ],
      },
      {
        id: 'shoes',
        once: true,
        when: { talked: [1], favour: { f10_shoes: ['taken', 'ready'] } },
        lines: ['Mine. I left them on the temple step when I ran for the boat. I have worked in socks since. Tell the Clerk they fit.'],
      },
      {
        id: 'lease_read',
        once: true,
        when: { talked: [1], record: LEASE_READ },
        lines: [
          'You are from the town that was let go. I heard it read out, the whole lease, from right across the water. Good voice.',
          'This town had one of those as well. It was with the sea, and nobody read that one either.',
        ],
      },
      {
        id: 'lease_unread',
        once: true,
        when: { talked: [1], not: { record: LEASE_READ } },
        lines: ['There was a town that lost its lease. This one had a lease too. It was with the sea, and nobody had read it.'],
      },
      {
        id: 'oracle',
        once: true,
        when: { cleared: POOL },
        lines: ['The Oracle is out of her bell? She told me I would have a quiet year. I ought to have asked her which one.'],
      },
      {
        id: 'sea_door',
        once: true,
        when: { cleared: SEA_DOOR },
        lines: ['So she has gone out, and stayed out. It is very flat, without her. I may have to learn to walk to work.'],
      },
    ],
    idle: [
      'No returns. It is painted on the side. I painted it on the inside as well, for the ones who sit facing me.',
      'I never ask what anybody is going for. They always tell me, about halfway.',
      { when: { cleared: MARKET }, line: 'You have been through the market. Did they give you the right change? It is worse now that it floats.' },
      { when: { favour: { f10_shoes: 'done' } }, line: 'Dry feet. I had forgotten there were two of them.' },
    ],
  },
  {
    id: 'f10_candlewright',
    name: 'The Candlewright',
    groups: [
      {
        id: 'paid',
        pays: 'f10_first_candle',
        lines: [
          'Still lit. Of course it is. I only said I was worried so that you would hurry.',
          'Hold still. There. Now that one is yours, and it is the same flame, all the way back. Do not ask me how. I make the wax.',
          'If you ever have to leave somebody in the dark, light theirs from it first. That is the whole of the religion, really.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'If you are here to tell me that candles do not burn under water, you are the ninetieth, and they do.',
          'You light each from the one before. As long as nobody has told the first one, none of them will notice.',
        ],
        answers: [
          { text: 'Who are they for?', to: 'who_for' },
          { text: 'Where is the first one?', to: 'first' },
        ],
      },
      {
        id: 'who_for',
        reply: true,
        lines: [
          'We do not say the name. We did once, all together, and we were given to understand it had been HEARD.',
          'So now we hum it. The thing in the hall with a candle on its head does not hum. Do not go up to that one.',
        ],
      },
      {
        id: 'first',
        when: { favour: { f10_first_candle: ['open', 'met'] } },
        lines: [
          'It went out by the door on the first day, bobbing, very dignified. It will be in the Cistern. Everything is, in the end.',
          'It is dark down there, so you will see it. What you will not see is the rest of what is down there.',
        ],
        answers: [
          { text: 'I will bring it back.', takes: 'f10_first_candle', say: ['Both hands, and do not shelter it. It finds that insulting.'] },
          { text: 'Can you not light another?', say: ['From what?'] },
        ],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.45 },
        lines: ['You are guttering. Drink this and stand up straight, you will burn more evenly.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'hall',
        once: true,
        when: { cleared: HALL },
        lines: ['You have been in the hall. Three candles went out, and every one of them came back. You are walking softly. Good.'],
      },
      {
        id: 'sea_door',
        once: true,
        when: { cleared: SEA_DOOR },
        lines: ['She is gone, and they are all still lit. So it was never the water that kept them. I shall have to sit down with that.'],
      },
    ],
    idle: [
      'Beeswax. Do not ask me where I find bees. I leave the window open and I do not look.',
      'People light one and want something at once. It is a candle. It is not a lever.',
      'If an acolyte is blessing the furniture, see to the acolyte first. The furniture only gets back up.',
      { when: { favour: { f10_first_candle: 'done' } }, line: 'It is on the high shelf. I say good night to it. I always did, I only had to say it louder.' },
    ],
  },
  {
    id: 'f10_bell_ringer',
    name: 'The Bell Ringer, Retired',
    groups: [
      {
        id: 'paid',
        pays: 'f10_rope',
        lines: [
          "Three of them? I only ever had the one. It's met somebody, then. Good. I was never much company.",
          "I can hear the difference. I can! That's the bell on its own, that is. It's missing me on the third beat.",
          "Here. They gave me this when I stopped. I said, what would I want with that? And they said, NO, NOT YET.",
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          "You'll have to speak up. Forty years, I rang that bell. I say I rang it. I held the rope and it did as it liked.",
          "It still goes, before the water. When you hear it, get out of the low places. It's not a hymn, it's a warning.",
        ],
        answers: [
          { text: 'Who rings it now?', to: 'rope' },
          { text: 'I SAID, HELLO.', to: 'hear' },
        ],
      },
      {
        id: 'hear',
        reply: true,
        lines: ["No need to shout. I hear everything, me. I only say I don't because then they write it down for me, and I like a letter."],
      },
      {
        id: 'rope',
        when: { favour: { f10_rope: ['open', 'met'] } },
        lines: [
          "Nobody. I came in one morning, and the bell was going by itself, and my rope was up in the corner, LOOKING at me.",
          "It's in the Belfry, and it's got a spark in it now. Fight it with dry feet. Something sharp will shut it up a while.",
        ],
        answers: [
          { text: 'I will see to the rope.', takes: 'f10_rope', say: ["Be quick with it. It was a good rope. It never once let go first."] },
          { text: 'Do you want it back?', say: ["After what it called me? No. But I'd not like it to be cold."] },
        ],
      },
      {
        id: 'shoes',
        once: true,
        when: { talked: [1], favour: { f10_shoes: ['taken', 'ready'] } },
        lines: ["My good shoes! I took them off so I'd not scuff the ladder. Last time I ever climbed it. They've kept the shape of me."],
      },
      {
        id: 'belfry',
        once: true,
        when: { cleared: BELFRY },
        lines: ["You've been up my tower. Did you see where I scratched the days? I lost count early and kept going. It's a pattern now."],
      },
      {
        id: 'sea_door',
        once: true,
        when: { cleared: SEA_DOOR },
        lines: ["It's stopped. No, listen. Nothing coming in. I've not heard nothing since I was a boy. It's a bit loud, isn't it?"],
      },
    ],
    idle: [
      "What? No, you didn't say anything. I like to get in first.",
      "Every bell's got one note it's saving. I never found ours. I wasn't going to tell them that at the party.",
      { when: { cleared: POOL }, line: "That was a bell too, that she was sat in. Cracked. I'd never have told her. She'd have known I was going to." },
      { when: { favour: { f10_rope: 'done' } }, line: "I've bought a bit of string. Just to hold. We'll see how it goes." },
    ],
  },
  {
    id: 'f10_cartographer',
    name: 'The Cartographer',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Do not step on the bakery. There. By your left foot. It is a map, so it is only a small bakery.',
          'I draw the town as it was. The sea has it at present, but the sea is careless. It will want to know where things go.',
        ],
        answers: [
          { text: 'What is there now?', to: 'now' },
          { text: 'How do I get to the end?', to: 'way' },
        ],
      },
      {
        id: 'way',
        reply: true,
        lines: [
          'It goes round. Either side brings you to the Oracle, and she has the only key to the Sluice. After her it stays open.',
          'Three short ways go across the middle. They are streets, and only wet some of the time, so I have left them in.',
        ],
      },
      {
        id: 'now',
        when: { not: { record: AS_IT_IS } },
        lines: [
          'Now? Water, with a market in it. A cistern that used to be a square. I have not been out to measure.',
          'I could draw that. I have the paper. But if I draw it as it is, then it is, you see.',
        ],
        answers: [
          { text: 'Draw it as it is.', to: 'as_is' },
          { text: 'Draw it as it was.', say: ['Yes. Thank you. Somebody has to be able to complain about the changes, and for that you need a before.'] },
        ],
      },
      {
        id: 'as_is',
        reply: true,
        writes: 'told:drawn_as_is',
        lines: [
          'One copy, then. In pencil. Oh, look at that. It has a very good coastline, now that I let it have one.',
          'You had better take something for the road. I have no use for it. It gets one home, and I appear to be there.',
        ],
        gives: { items: { travel_meteor: 1 } },
      },
      {
        id: 'shoes',
        once: true,
        when: { talked: [1], favour: { f10_shoes: ['taken', 'ready'] } },
        lines: ['My other pair. The map still has them on the temple step. Eleven years, it has said that. I shall have to move them.'],
      },
      {
        id: 'oracle',
        once: true,
        when: { cleared: POOL },
        lines: ['The Sluice is open? She told me it would be. She told me the day, too, and I wrote it down and drew a fish on it.'],
      },
      {
        id: 'sea_door',
        once: true,
        when: { cleared: SEA_DOOR },
        lines: ['She has left? Then it will be going back down. All of it. I have it ready. I have it READY. I need a bigger table.'],
      },
    ],
    idle: [
      'That is the well. It is under a good deal of water now, which I would have thought it would enjoy.',
      'Everybody asks where they are. Hardly anybody asks where it is.',
      { when: { cleared: CISTERN }, line: 'You went down into the Cistern? Then you have stood in the square. There was a very good bench.' },
      { when: { record: AS_IT_IS }, line: 'I have put you on the new one. You are the only thing on it that I did not have to rub out first.' },
    ],
  },
  {
    id: 'f10_lost_property',
    name: 'The Lost Property Clerk',
    groups: [
      {
        id: 'paid',
        pays: 'f10_shoes',
        lines: [
          'All three. That leaves one thousand and six pairs. Do not look like that. It was one thousand and nine.',
          'They were all left at the door, you know. Then the sea came, and nobody went back out that way.',
          'Nobody has claimed this in a year and a day, so it is yours. I do not make the rules. I only love them.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Lost something? No? People generally say no. Then they see the shelf.',
          'I have umbrellas, a leg, two weddings, and shoes. It is mostly the shoes.',
        ],
        answers: [
          { text: 'Why so many shoes?', to: 'shoes' },
          { text: 'What do I do about the tide?', to: 'tide' },
        ],
      },
      {
        id: 'tide',
        reply: true,
        lines: [
          'The one at the Sea Door? She steps out, just as you were getting on. She leaves a few of hers to mind the place.',
          'See to all of them, and she has to come straight back. If you only wait, she takes her time. I have her umbrella.',
        ],
      },
      {
        id: 'shoes',
        when: { favour: { f10_shoes: ['open', 'met'] } },
        lines: [
          'You leave them at the door of the temple. Everybody had, on the day. There was a service on. It was very well attended.',
          'Three I could put a name to: the Ferryman, the Bell Ringer, the Cartographer. They think I would be sad to see them go.',
        ],
        answers: [
          { text: 'I will take them round.', takes: 'f10_shoes', say: ['Sign here. And here. It says that you are now responsible for some shoes.'] },
          { text: 'Do you have them in my size?', say: ['I do. You would have to have lost them.'] },
        ],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.5 },
        lines: ['You appear to be losing some of that. I cannot take it in, there is no shelf for it. Put this on it instead.'],
        gives: { items: { recovery_gel: 1 } },
      },
      {
        id: 'market',
        once: true,
        when: { cleared: MARKET },
        lines: ['You came by the market. Did you see a small boat, with LUCK on the side? It was handed in twice, and it left both times.'],
      },
      {
        id: 'sea_door',
        once: true,
        when: { cleared: SEA_DOOR },
        lines: ['They can get to the door, now. I had better put the shoes out. In pairs. Somebody might come.'],
      },
    ],
    idle: [
      'A hat came in today. It was very upset. I have put it beside another hat.',
      'We keep everything for a year and a day. Then we keep it anyway, but we stop writing to people.',
      { when: { record: AS_IT_IS }, line: 'The Cartographer came by and asked how high the water is. Asked! I gave him a ruler out of the box marked HOPE.' },
      { when: { favour: { f10_shoes: 'done' } }, line: 'Somebody came in on their own account this morning. Size nine, brown. We both had to have a cup of tea.' },
    ],
  },
]);

export const FLOOR10_FAVOURS = deepFreeze([
  {
    id: 'f10_first_candle',
    from: 'f10_candlewright',
    floor: 10,
    kind: 'bring',
    name: 'The One Before That',
    thing: 'The First Candle',
    look: 'first_candle',
    room: CISTERN,
    goal: 'Fetch the first candle from the Cistern',
    pay: { gold: 240, gear: 'passed_flame' },
  },
  {
    id: 'f10_rope',
    from: 'f10_bell_ringer',
    floor: 10,
    kind: 'beat',
    name: 'For Whom It Tolled',
    monster: 'live_bell_rope',
    count: 3,
    pay: { gold: 320, items: { phoenix_feather: 1 } },
  },
  {
    id: 'f10_shoes',
    from: 'f10_lost_property',
    floor: 10,
    kind: 'visit',
    name: 'Three of the Shoes',
    people: ['f10_ferryman', 'f10_bell_ringer', 'f10_cartographer'],
    anew: true,
    goal: 'Take three pairs of shoes back to their owners',
    pay: { gold: 360, items: { panacea: 1 } },
  },
]);
