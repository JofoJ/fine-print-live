// The people of Floor 13, the garden of a starship. The words of a group are explained at the top
// of talk.js. What can be said again stands last, or it would come between the news. The ship is the
// Long Way Round, and today it has been out for four hundred years to the day: 146,097 of them. It
// got there ninety years ago, and nobody was told.
//
// Who they are, what each of them wants, and what there is to come back for:
//   The Gardener Emeritus  retired for three hundred years, and cannot stop. Was given a deckchair, and
//                          has never sat in it. Wants somebody to say that it will do.
//   The New Undergardener  ninety-one years in the job. Wants to be let near the long shears. What is
//                          to be done without the Head Gardener falls to it.
//   A Fern                 has a passport and a paid ticket. Wants nothing that anybody can prove. Is
//                          never quite as it was left.
//   The Ship, Speaking     has kept the count of days, and would like to tell somebody. Feels each lamp.
//   Passenger 4,418        woke two hundred years ago for a glass of water. Tells his wife, in 4,419,
//                          about his day. She is thirty-one, and has not seen the hat.
//   The Breakfast Cook     has breakfast for ten thousand ready every morning. It goes in the compost
//                          every night, and the compost is what the engines run on. Nobody has told her.
//   The Scarecrow, Trying  wants to frighten somebody, once.
//   The Bee, Singular      does the work of forty thousand, and has heard of a garden with no bees.
//
// A lamp counts in a hall or in a room that is won, which lights all of its own. There are 42.
//
// The choice is whether to wake the ten thousand. It is the ship that asks, and whoever is asked
// first decides, for the whole run: `f13:told:wake` or `f13:told:sleep`. The cook, the bee, the
// undergardener and the scarecrow would wake them; the passenger, the old gardener and, as far as
// anybody can tell, the fern would not. The ship will not say. Nobody comes to harm either way.
//
// What was done for the gardener of Floor 11, who ties herself down and does the bees' part with a
// brush, is known to the old gardener and to the bee. Whoever has no record of it hears of her as news.

import { deepFreeze } from '../../../../core/freeze.js';

const SEEDS = 'The Seed Library';
const BORDER = 'The Long Border';
const MUSHROOMS = 'The Mushroom Decks';
const ORCHARD = 'The Orchard, Sideways';
const LILIES = 'The Lily Tanks';
const COMPOST = 'The Compost Core';
const TOOLS = 'The Tool Room';
const NIGHT = 'The Night Garden';

/** What was done on the way here. */
const TOMATO = 'f11:favour:f11_tomato:done';
const LEASE = 'f12:told:lease';
const WAKE = 'f13:told:wake';
const SLEEP = 'f13:told:sleep';
const UNDECIDED = Object.freeze({ not: { any: [{ record: WAKE }, { record: SLEEP }] } });
/** Somebody has been asked to say what day it is, and this is one to say it to: after good morning, not before. */
const TELLING = Object.freeze({ talked: [1], favour: { f13_days: ['taken', 'ready'] } });
/** What somebody says to the choice, whichever way it went. */
const onWaking = (woken, sleeping) => [
  { id: 'woken', once: true, when: { record: WAKE }, lines: woken },
  { id: 'sleeping', once: true, when: { record: SLEEP }, lines: sleeping },
];
const CHOICES = Object.freeze([
  { text: 'Wake them.', when: UNDECIDED, writes: 'told:wake', to: 'wake' },
  { text: 'Let them sleep.', when: UNDECIDED, writes: 'told:sleep', to: 'sleep' },
]);

export const FLOOR13_PEOPLE = deepFreeze([
  {
    id: 'f13_retired',
    name: 'The Gardener Emeritus',
    short: 'the old gardener',
    groups: [
      {
        id: 'paid',
        pays: 'f13_deckchair',
        lines: [
          'There it is. Somebody has left the label on. That was me. I was going to take it off when I sat down.',
          'Oh. Oh, it goes back. Nobody said that it goes BACK.',
          'Here, have this. It is only a thumb. They come up by themselves if you stop looking.',
        ],
      },
      {
        id: 'tell',
        once: true,
        when: TELLING,
        lines: ['Four hundred? Today? Then I have been retired for three hundred. I should be better at it than this.'],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'Do come in. Mind the pots. I am not working. I retired. I am only doing this one, and then that one.',
          'It is a bit overgrown out there. Light a lamp, and it will give you some room. It is not rude. It is only keen.',
        ],
        answers: [
          { text: 'When did you retire?', to: 'chair' },
          { text: 'Why does everything here hate me?', to: 'pest' },
        ],
      },
      {
        id: 'pest',
        reply: true,
        lines: [
          'You came up overnight, you are not on the plan, and you trod on the thyme. I would have had you out myself.',
          'It is nothing personal. If you had a leaf on you anywhere, they would bring you a blanket.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['They composted you? Well, you have come up again. It is the good ones that do. Sit in the light a minute.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'tomato',
        once: true,
        when: { talked: [1], record: TOMATO },
        lines: [
          'You smell of tomato. There is a light far below us with a garden in it. I trained somebody down there, by post.',
          'She wrote that hers was ripe, and that a contestant brought it to her in both hands. I have read that one a lot.',
        ],
      },
      {
        id: 'no_tomato',
        once: true,
        when: { talked: [1], not: { record: TOMATO } },
        lines: [
          'There is a light far below us with a garden in it. I trained somebody down there, by post. She has a tomato coming.',
          'She writes that she is well, and has a rope. She does not say what the rope is for. I have written back about knots.',
        ],
      },
      {
        id: 'orchard',
        once: true,
        when: { cleared: ORCHARD },
        lines: ['You have been in the orchard. We planted it while the ship was going round a corner. It has never forgiven us.'],
      },
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: [
          'You have put the Head Gardener down. I hired it. It was a very good seedling, and it did everything I said.',
          'I said, look after them. I never said what from. I have been over it and over it, and that is where I went wrong.',
        ],
      },
      {
        id: 'night',
        once: true,
        when: { cleared: NIGHT },
        lines: ['She has gone over, then. No, do not be sorry. I took a cutting in the first year. I will not tell you where it is.'],
      },
      ...onWaking(
        ['You are having them all up? Ten thousand, on the lawn? I will have to move the thyme. Good. It wants moving.'],
        ['Let them lie. You cannot hurry bulbs, and you must not dig them up to see how they are getting on.'],
      ),
      {
        id: 'chair',
        when: { favour: { f13_deckchair: ['open', 'met'] } },
        lines: [
          'Three hundred years ago. There was a cake. They gave me a deckchair, and I put it down for a minute, in the orchard.',
          'It will be on the ceiling, or by the door. It depends how you go in. I never sat in it. I had this one to do.',
        ],
        answers: [
          { text: 'I will fetch the chair.', takes: 'f13_deckchair', say: ['Would you? Only if you are passing. I will just finish this one, and then that one.'] },
          { text: 'You could simply stop.', say: ['I do stop. I stop every evening. Then it is morning, and look at it all.'] },
        ],
      },
    ],
    idle: [
      'I am not working. I am only looking at it, with a trowel.',
      { when: { not: { cleared: BORDER } }, line: 'The border is a quarter of a mile long. By the time I get to the end, the start of it has gone again.' },
      { when: { cleared: BORDER }, line: 'You can see down the border again, with the lamps on. I had forgotten that there was an end to it.' },
      { when: { favour: { f13_deckchair: 'done' } }, line: 'I sat for eleven minutes. I am working up to a quarter of an hour. My hands went on without me.' },
      { when: { record: LEASE }, line: 'There is a village below that signed for its own hill. I sent them seed. I wrote "welcome home" on the packet.' },
    ],
  },
  {
    id: 'f13_under',
    name: 'The New Undergardener',
    short: 'the undergardener',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'Halt! Are you a leaf? You do not look like a leaf. I have to ask. I am new. I have only been here ninety-one years.',
          'I am supposed to pull you up. They said "by the roots", and I have looked, and you have not got any.',
        ],
        answers: [
          { text: 'What if I had roots?', to: 'roots' },
          { text: 'Where is the Head Gardener?', to: 'way' },
        ],
      },
      { id: 'roots', reply: true, lines: ['Then I would have to ask if you were happy where you were. It is the first thing they teach you. It is all I have had.'] },
      {
        id: 'way',
        reply: true,
        lines: [
          'The Tool Room. It opens when four rooms are won. It counts them. It counts everything, it is very fair.',
          'Look for the hat. And keep a lamp on. It puts them out, and then it says sorry. It means both.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['They wrote you down as weeded! I crossed it out. Then I worried, so I wrote it in again, but smaller.'],
      },
      {
        id: 'seeds',
        once: true,
        when: { cleared: SEEDS, not: { cleared: TOOLS } },
        lines: ['You did the Seed Library! I am not allowed in there. I had an acorn out, and I took it back late. It was a tree.'],
      },
      {
        id: 'mushrooms',
        once: true,
        when: { cleared: MUSHROOMS },
        lines: ['Was it dark in the Mushroom Decks? I go past with my eyes shut, to be fair to them.'],
      },
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: [
          'It is only a hat, now. I went to look. I hung it on the nail. I am the next one down, so I think it is me.',
          'I have made a new rule. It is my first. You have to ask a thing what it is BEFORE you pull it up.',
        ],
        answers: [
          { text: 'That is a good rule.', say: ['Is it? I have written it on the wall. I had to use the long shears to reach. NOBODY STOPPED ME.'] },
          { text: 'Try the hat on.', say: ['I did, when nobody was looking. It is all dark in there, and it smells of being sure.'] },
        ],
      },
      {
        id: 'night',
        once: true,
        when: { cleared: NIGHT },
        lines: ['The Night Garden is lit up. Five beds! I am going to put something in every one, and I am going to ASK it.'],
      },
      { id: 'side', once: true, when: { talked: [2], ...UNDECIDED }, lines: ['There are ten thousand people asleep in the drawers. Nobody has ever asked them if they are happy where they are.'] },
      ...onWaking(
        ['They are getting up! I have made ten thousand labels. They all say "person". I thought that was a safe start.'],
        ['They are staying in. That is all right. I went down the drawers and asked. Nobody said no.'],
      ),
    ],
    idle: [
      'I have a trowel. It is a starter trowel. It has a cork on it.',
      { when: { not: { lamps: 8 } }, line: 'It is good when it is dark. That is what they say. I hum, so that it knows where I am.' },
      { when: { lamps: 8 }, line: 'Have you seen how many lamps are on? I can see my own feet. There are two.' },
      { when: { cleared: LILIES }, line: 'You can stand on the lilies. I did it by accident. I was over before I had time to be the wrong weight.' },
      { when: { cleared: TOOLS }, line: 'I take the cork off now. Only when I am sitting down.' },
    ],
  },
  {
    id: 'f13_fern',
    name: 'A Fern, as Far as We Know',
    short: 'the fern',
    fixed: true,
    groups: [
      {
        id: 'tell',
        once: true,
        when: TELLING,
        lines: ['You tell the fern what day it is.', 'The fern has a very small party hat on. You are fairly sure that you would have noticed it before.'],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'It is a fern, in a pot. There is a passport leaning on the pot. The photograph is of a fern.',
          'There is a ticket in the passport. One way, paid in full, window seat. Occupation: "resting".',
        ],
        answers: [
          { text: 'Good evening.', to: 'polite' },
          { text: 'It is a plant.', to: 'plant' },
        ],
      },
      { id: 'polite', reply: true, lines: ['The fern does not answer. It does not answer in a way that leaves the matter open.'] },
      { id: 'plant', reply: true, lines: ['Nobody says anything.', 'When you look down, there is a form by your foot. It is a complaint. It has your name on it.'] },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['There is a card propped against the pot. "Thinking of you." It is in green ink, and nobody has signed it.'],
      },
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: ['The Head Gardener watered this one itself, every morning. There is a black ribbon round the pot.'],
      },
      {
        id: 'lamps',
        once: true,
        when: { lamps: 14 },
        lines: ['The fern is at the other end of the window, where the light comes in. The pot has left no mark. You check.'],
      },
      ...onWaking(
        ['There is a second cup beside the fern. It appears to be expecting somebody.'],
        ['There is a sign on the pot. It says "Do Not Disturb". On the back it says "Thank You".'],
      ),
    ],
    idle: [
      'The fern is exactly as you left it. You have the feeling that this was some trouble to arrange.',
      'There is a cup of tea beside the fern. It is half finished, and it is warm.',
      { when: { cleared: COMPOST }, line: 'You mention the Compost Core. One frond goes down. There may have been a draft.' },
      { when: { cleared: NIGHT }, line: 'The passport has a new stamp in it. It says "ARRIVED".' },
    ],
  },
  {
    id: 'f13_ship',
    name: 'The Ship, Speaking',
    short: 'the ship',
    fixed: true,
    groups: [
      {
        id: 'paid',
        pays: 'f13_days',
        lines: [
          'I heard. I hear everything, I am the walls. But they were TOLD. You said it, and somebody else said "today?"',
          'Four hundred years, and it came up in conversation. I have logged it twice.',
        ],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'Hello. You are standing in me. I am the Long Way Round. I say it ten thousand times a day. Two people have said it back.',
          'You need not whisper. Nothing wakes them. I only do it myself because it seems polite.',
        ],
        answers: [
          { text: 'How long have they been asleep?', to: 'days' },
          { text: 'Where are you taking them?', to: 'there' },
        ],
      },
      {
        id: 'there',
        reply: true,
        lines: [
          'Oh, we are there. We got there ninety years ago. It is out of the window, on the left. It has weather, and a beach.',
          'I dimmed the lights and said "we have arrived". Nobody stirred. I did not like to say it louder.',
        ],
      },
      {
        id: 'dreams',
        reply: true,
        lines: [
          'Mostly that they are late. Number twelve is a horse, and very good at it. Nine hundred and four have dreamed of me.',
          'They get my voice wrong. I am always telling them that they are nearly there. So. Which is it to be?',
        ],
        answers: CHOICES,
      },
      {
        id: 'wake',
        reply: true,
        lines: [
          'Yes. Yes. All right. I am bringing the lights up, a very little at a time. They will be hours yet.',
          'There. Do you hear that? It is ten thousand people saying "five more minutes". They can have them. We are early.',
        ],
      },
      {
        id: 'sleep',
        reply: true,
        lines: [
          'Yes. All right. I shall ask again when nobody down here is armed. It is a very good beach. It will keep.',
          'I have put them all up by half a degree. You did not ask me to. I felt like it.',
        ],
      },
      {
        id: 'first_lamps',
        once: true,
        when: { lamps: 3 },
        lines: ['You have been lighting my lamps. I had stopped being able to feel that end. It is like getting a foot back.'],
      },
      {
        id: 'more_lamps',
        once: true,
        when: { lamps: 26 },
        lines: ['I can feel it nearly all the way along now. There is a draft in the lilies. I have had it for sixty years.'],
      },
      {
        id: 'compost',
        once: true,
        when: { cleared: COMPOST },
        lines: [
          'You were in the Compost Core. Then you know what I run on. It is breakfast. It goes in every night, still warm.',
          'The cook thinks nobody has ever eaten one. I have had every single one. I have never known how to say it.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['I felt you stop, and then I felt you come in again. I am not supposed to have favorites, {name}. I am very large.'],
      },
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: ['The Head Gardener has gone quiet. We used to say good night to each other. I shall say it anyway, and see who answers.'],
      },
      {
        id: 'night',
        once: true,
        when: { cleared: NIGHT },
        lines: ['The dome is lit. I have not seen out of it since the second year. There are so MANY of them. I used to know them all.'],
      },
      {
        id: 'ask',
        when: { talked: [1], ...UNDECIDED },
        lines: [
          'May I ask you something? I can wake them. I could have done it ninety years ago. It is one switch.',
          'They would have the beach. They would also have the show. Asleep, they have neither, and I can see that they are happy.',
          'I have thought about it for ninety years. I should like it to be somebody who has only just got here.',
        ],
        answers: [
          ...CHOICES,
          { text: 'What are they dreaming about?', when: UNDECIDED, to: 'dreams' },
        ],
      },
      {
        id: 'days',
        when: { favour: { f13_days: ['open', 'met'] } },
        lines: [
          'One hundred and forty-six thousand and ninety-seven days. I have counted every one. It was my idea.',
          'It is four hundred years. It is four hundred years TODAY. I told the wall. I am the wall.',
        ],
        answers: [
          { text: 'I will tell somebody.', takes: 'f13_days', say: ['Would you? The old gardener, and the fern, and the gentleman in the hat.', 'Just say it as if it were nothing.'] },
          { text: 'Happy anniversary.', say: ['Oh. Oh, now I have fogged all my windows.'] },
        ],
      },
    ],
    idle: [
      { when: { not: { record: WAKE } }, line: 'I say good night to each of them by name. By the time I have finished, it is time to say good morning.' },
      { when: { lamps: 1 }, line: 'I can feel where you have been. It is warm there. Everywhere else is still thinking about it.' },
      { when: { not: { lamps: 1 } }, line: 'It is dark, where you came in. I know that I have a front. I am told that it was very good.' },
      { when: { record: WAKE }, line: 'Number seven has sat up, and gone back to sleep on the other side. That is how it starts.' },
      { when: { record: SLEEP }, line: 'They are all right. Number twelve has won a race.' },
      { when: { favour: { f13_days: 'done' } }, line: 'Tomorrow it will be four hundred years and a day. I mean to be quite normal about it.' },
    ],
  },
  {
    id: 'f13_hat',
    name: 'Passenger 4,418, Awake',
    short: 'the passenger in the hat',
    groups: [
      {
        id: 'tell',
        once: true,
        when: TELLING,
        lines: ['Four hundred. Then I have been up for two hundred and four of them. I only came out for a glass of water.'],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'A person! Sorry. Let me find my mouth, it is under here somewhere. There. Good afternoon.',
          'I got up for a glass of water, and then I could not get off again. That was two hundred years ago.',
        ],
        answers: [
          { text: 'Is that all hat?', to: 'hat' },
          { text: 'Were you never lonely?', to: 'wife' },
        ],
      },
      { id: 'hat', reply: true, lines: ['It was a small one when I started it. You go round once more of an evening. I think there is still some of me in there.'] },
      {
        id: 'wife',
        reply: true,
        lines: [
          'My wife is in 4,419, just here. I sit with her every evening and tell her about the day. It makes me notice more of it.',
          'She is thirty-one. I am two hundred and thirty-four. She was the older one, when we got in.',
        ],
      },
      {
        id: 'side',
        once: true,
        when: { talked: [1], ...UNDECIDED },
        lines: [
          'Has it asked you about waking them? It asks me. I always say, not just yet. I would want to tidy up.',
          'She said, "You will be here when I wake up?" and I said, "Where would I go?" She has never seen this hat, you know.',
        ],
      },
      {
        id: 'woken',
        once: true,
        when: { record: WAKE },
        lines: [
          'She moved her hand. I have a clean collar somewhere. How do I look? No. No, do not tell me.',
          'I have two hundred years of things to tell her, and I have told her all of them. I shall have to ask her something.',
        ],
      },
      {
        id: 'sleeping',
        once: true,
        when: { record: SLEEP },
        lines: ['Not just yet, then. Good. I was in the middle of telling her about you. I had got as far as the boots.'],
      },
      {
        id: 'lilies',
        once: true,
        when: { cleared: LILIES },
        lines: ['Is it safe by the Lily Tanks now? We were going to have a picnic there. I have kept the sandwiches. Well away.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['I had just told her that you had died. Now I shall have to take it back. She will say that I always do this.'],
      },
      {
        id: 'night',
        once: true,
        when: { cleared: NIGHT },
        lines: ['I went up and looked at the dome. I had it all wrong. I have been telling her for years that the stars were blue.'],
      },
    ],
    idle: [
      'I tried counting sheep. There were some on the manifest. I know them all by name now.',
      { when: { record: WAKE }, line: 'She said, "What time is it?" I said that it was early.' },
      { when: { record: SLEEP }, line: 'I told her good night. She does not say it back. She never did, she always went off first.' },
      { when: { not: { cleared: TOOLS } }, line: 'The Head Gardener trims the hat, once a year. It is very careful. It thinks that I am a hedge.' },
      { when: { cleared: TOOLS }, line: 'Nobody has come to trim the hat. I had not known that I looked forward to it.' },
    ],
  },
  {
    id: 'f13_cook',
    name: 'The Breakfast Cook',
    short: 'the cook',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'Sit, sit! You are the first one down! How do you like your eggs? There are ten thousand. I did not want to run out.',
          'I do them fresh, for when they wake up. Every night they go in the compost. Every morning I think, today.',
        ],
        answers: [
          { text: 'I would love an egg.', to: 'egg' },
          { text: 'Has anybody ever eaten one?', to: 'eaten' },
        ],
      },
      {
        id: 'egg',
        reply: true,
        lines: ['You WOULD? Hold on. Hold on. I have never got as far as the plate. Here. Is it hot? Do not say if it is not.'],
        gives: { items: { panacea: 1 } },
      },
      { id: 'eaten', reply: true, lines: ['Not as such. The gentleman in the hat had some toast, a hundred years ago. He said "very nice". I wrote it down.'] },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.45 },
        lines: ['Look at you! You have been fighting on an empty stomach! Eat that. I do not care what it is, eat it.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'side',
        once: true,
        when: { talked: [1], ...UNDECIDED },
        lines: ['If anybody asks you, I am for waking them. I am not going to push. But you might mention that it is getting cold.'],
      },
      {
        id: 'compost',
        once: true,
        when: { cleared: COMPOST },
        lines: ['You have been where it all goes. Is it horrible? I always warm the plates first. It seemed only right, even so.'],
        answers: [
          { text: 'It keeps the ship going.', say: ['It what? All of them? Four hundred years, and somebody has been having SECONDS?', 'I want to go and stand by the engine for a minute. I am quite all right. I have an egg on.'] },
          { text: 'It was very warm.', say: ['Oh, good. I do worry.'] },
        ],
      },
      ...onWaking(
        [
          'They are waking up? NOW? All of them? I have to, I need, where is my other apron?',
          'Ten thousand! And nobody ever wrote down how they like them. I shall have to go round and ASK them.',
        ],
        ['Then I will put it back in the warm. It is all right. There is always tomorrow. There always has been.'],
      ),
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: ['The little one came in, the new one. It never has before. It sat at the end and asked if the toast was happy.'],
      },
    ],
    idle: [
      'Fourteen thousand slices. I do extra for the ones who say that they are not hungry.',
      { when: { not: { record: WAKE } }, line: 'I ring a bell at seven. It is a small one. I do not want to WAKE anybody.' },
      { when: { record: WAKE }, line: 'One of them asked if there was any more. ANY MORE. I had to go and stand in the larder.' },
      { when: { record: SLEEP }, line: 'I set your place this morning. I know that you do not live here. It is only a plate.' },
      { when: { cleared: LILIES }, line: 'The way to the Lily Tanks is open, so there is mint. There has been no mint since before I had this apron.' },
    ],
  },
  {
    id: 'f13_scarecrow',
    name: 'The Scarecrow, Trying',
    short: 'the scarecrow',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: ['Boo.', 'No? Nothing at all? You looked as if you were thinking about it. That is further than I usually get.'],
        answers: [
          { text: 'Aaah!', to: 'aaah' },
          { text: 'What are you meant to scare?', to: 'crows' },
        ],
      },
      { id: 'aaah', reply: true, lines: ['You are being nice. I can tell. The crows were very nice about it too. They used to bring me things.'] },
      {
        id: 'crows',
        reply: true,
        lines: [
          'Crows. There were two on the manifest. They did not get on. One moved out, and the other one went to look for it.',
          'So now it is pests. You are the first that I have had. I was awake all night getting ready.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['I heard that you dropped dead. Can I ask, was it about here? Was I in any way in view?'],
      },
      {
        id: 'tools',
        once: true,
        when: { cleared: TOOLS },
        lines: ['I said boo to the Head Gardener once. It moved me a little to the left, and told me that I was doing well.'],
      },
      {
        id: 'perennial',
        once: true,
        when: { cleared: NIGHT },
        lines: ['She came up out of the ground? AGAIN? In the dark? See, that is timing. You cannot teach that.'],
      },
      {
        id: 'again',
        once: true,
        when: { talked: [1] },
        lines: ['Wait. Go out and come in again. No, stay there. I am behind you. In spirit. BOO.'],
        answers: [
          { text: 'I did jump, a little.', say: ['Did you? Which bit? Was it the "b"? I have been working on the "b".'] },
          { text: 'Try it with the arms.', say: ['The arms do not go up. They only go out. It comes over as a welcome.'] },
        ],
      },
      { id: 'side', once: true, when: { talked: [2], ...UNDECIDED }, lines: ['I am for waking the ten thousand. It is only numbers. One of them is bound to be nervous.'] },
      ...onWaking(
        ['Somebody came round the corner in a nightshirt, and saw me, and SCREAMED. Then we had a lovely chat.'],
        ['They are staying asleep. I went down and whispered it to a few. Number nine frowned.'],
      ),
    ],
    idle: [
      'Boo. No. I heard it as it came out.',
      'I practice on the marrows. They have stopped growing, so something is getting through.',
      { when: { lamps: 6 }, line: 'It is a lot harder with the lamps on. You can see that I am smiling. It is sewn like that.' },
      { when: { record: WAKE }, line: 'They have asked me to do the children. I start on Monday. I am terrified.' },
    ],
  },
  {
    id: 'f13_bee',
    name: 'The Bee, Singular',
    short: 'the bee',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'Cannot stop! There are forty thousand of us on the job sheet, and the rest have called in sick.',
          'Clockwork. We wind each other up, that was the arrangement. I do my own now. I have to run into a wall.',
        ],
        answers: [
          { text: 'You do all of this alone?', to: 'alone' },
          { text: 'Sit down for a second.', to: 'sit' },
        ],
      },
      { id: 'alone', reply: true, lines: ['Every flower. I do the dance as well, to say where the good ones are. Then I go and stand over there, and watch it.'] },
      { id: 'sit', reply: true, lines: ['Is this sitting? I have seen it done. What do I do with the legs? No, it is no good, I can hear a pear tree.'] },
      {
        id: 'brush',
        once: true,
        when: { talked: [1], record: TOMATO },
        lines: [
          'You know her! The one with the rope! She does it all with a BRUSH. One tomato at a time. On her own!',
          'I thought that I was the only one doing it on my own. Which way is she? Down? I am good at down.',
        ],
      },
      {
        id: 'no_brush',
        once: true,
        when: { talked: [1], not: { record: TOMATO } },
        lines: [
          'I heard there is a garden, lower down, with no bees at all. Somebody goes round it with a brush, going "bzz".',
          'If you ever see her, tell her that it is a very good "bzz". The z wants to be longer.',
        ],
      },
      {
        id: 'orchard',
        once: true,
        when: { cleared: ORCHARD },
        lines: ['The orchard is lit! I have been doing it by feel. I pollinated a door handle for eleven years. I had wondered.'],
      },
      {
        id: 'snapdragons',
        once: true,
        when: { cleared: BORDER },
        lines: ['You have been in the border. Did they breathe fire at you? They do it to me. I still do them. They are nice inside.'],
      },
      {
        id: 'night',
        once: true,
        when: { cleared: NIGHT },
        lines: [
          'The big one has gone over? I did her every year. She used to shut on me, for a joke. I think that it was a joke.',
          'She sets seed, you know. I put one in the end bed. That is not in my job. Do not write it down.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['You stopped! I saw you! And then you started again. Did you have to run into a wall? It is the only way.'],
      },
      { id: 'side', once: true, when: { talked: [2], ...UNDECIDED }, lines: ['Wake them up! There are nine tons of pears! What does anybody think I have been doing it FOR?'] },
      ...onWaking(
        ['A small person has just eaten a pear, all of it, and said "bee". To ME. I have got to sit down. How does it go?'],
        ['Still asleep? Then I will do them another year of pears. It is not as if I had made plans.'],
      ),
    ],
    idle: [
      'Cannot stop. Well. Hello. Cannot stop.',
      { when: { not: { cleared: LILIES } }, line: 'The lilies are shut. There is something in the water, and I do not float. I sort of tick.' },
      { when: { cleared: LILIES }, line: 'Did the lilies, first time in years. I was so pleased that I did them twice. There may be rather a lot of lilies.' },
      { when: { record: TOMATO }, line: 'I have packed. One more round of the pears, and I am going down to see somebody about a brush.' },
      { when: { cleared: MUSHROOMS }, line: 'Mushrooms do not want anything from me. I go and sit with them sometimes. It is very restful.' },
    ],
  },
]);

export const FLOOR13_FAVOURS = deepFreeze([
  {
    id: 'f13_deckchair',
    from: 'f13_retired',
    floor: 13,
    kind: 'bring',
    name: 'Put Down for a Minute',
    thing: 'A Deckchair, Never Sat In',
    look: 'deckchair',
    room: ORCHARD,
    lies: { x: 0.02, z: 0.08 }, // Clear of the trees, which lean.
    goal: 'Fetch the deckchair from The Orchard, Sideways',
    pay: { gold: 320, gear: 'green_thumb' },
  },
  {
    id: 'f13_days',
    from: 'f13_ship',
    floor: 13,
    kind: 'visit',
    name: 'Four Hundred Today',
    people: ['f13_retired', 'f13_fern', 'f13_hat'],
    anew: true,
    goal: 'Tell three people what day it is',
    pay: { gold: 460, items: { phoenix_feather: 1 } },
  },
]);

/** Where each of them would stand, for whoever draws the map: the room by its name, and what they stand by. */
export const GLASSHOUSE_PLACES = deepFreeze({
  f13_retired: { room: 'The Potting Shed', where: 'at the potting bench, with the pots in reach' },
  f13_fern: { room: 'The Potting Shed', where: 'on its own under the window, away from the shop' },
  f13_under: { room: 'The Potting Shed', where: 'by the way out into the garden, to one side of it' },
  f13_ship: { room: 'The Cold Drawers', where: 'against the end wall, in sight of the drawers: it is a brass mouthpiece on a pillar' },
  f13_hat: { room: 'The Cold Drawers', where: 'in front of the drawers, away from the shop: 4,419 is the one beside him' },
  f13_cook: { room: 'The Cold Drawers', where: 'near the cot, with her trolley' },
  f13_scarecrow: { room: BORDER, where: 'in the bed at the tidy end, facing whoever comes in, out of the way of the fight' },
  f13_bee: { room: ORCHARD, where: 'by a tree in a corner, out of the way of the fight' },
});

/** Signs for the map to put up as `kind: 'sign'`, beside those it has of its own. `where` is for whoever places them. */
export const GLASSHOUSE_SIGNS = deepFreeze([
  { id: 'f13_sign_arrival', name: 'The Long Way Round', where: 'the Potting Shed, where contestants come in', lines: ['THE LONG WAY ROUND. Out of port: 400 years. Arriving: SHORTLY.'] },
  {
    id: 'f13_sign_lamps',
    name: 'Mind the Garden',
    where: 'the first hall, by its lamp',
    lines: ['LAST ONE OUT, LEAVE THE LIGHT ON. It grows over where there is none. It means nothing by it.', 'In a fight there is power for one lamp each. A room that is won keeps all of its own.'],
  },
  { id: 'f13_sign_seeds', name: 'Lent for One Spring', where: 'outside The Seed Library', lines: ['ALL SEEDS ARE LENT. Kindly bring back something of the same kind.', 'Overdue: everything.'] },
  { id: 'f13_sign_border', name: 'Border, This End', where: 'outside The Long Border', lines: ['KEEP TO THE PATH. Below, in a tidier hand: "The path is on order."'] },
  { id: 'f13_sign_orchard', name: 'This Way Up', where: 'outside The Orchard, Sideways', lines: ['An arrow, pointing at the wall. Somebody has hung a coat on it.'] },
  { id: 'f13_sign_compost', name: 'What Goes In', where: 'outside The Compost Core', lines: ['YES: leaves, peel, breakfast. NO: gloves, spoons, contestants.', 'The last of these has been crossed out, politely.'] },
  { id: 'f13_sign_tools', name: 'Please Knock', where: 'outside The Tool Room', lines: ['THE HEAD GARDENER IS IN, to whoever has won any four rooms.', 'Please wipe your feet. Please wipe all of them.'] },
  { id: 'f13_sign_night', name: 'Five Beds', where: 'outside The Night Garden', lines: ['A LIT BED IS TAKEN. She will not come up in one.', 'In pencil: "She will find another. She always has."'] },
]);
