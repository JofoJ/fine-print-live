// The people of Floor 11, the station the show is sent out from. The words of a group are explained
// at the top of talk.js. Nobody here is going anywhere, and nobody says how long they have been up.
//
// Who they are to each other:
//   The Airlock Attendant minds two doors, and is proud of the one nobody has seen opened.
//   The Relief Crew is one of six, nine years early, and will not start before the time on the form.
//   The Voice From the Ground is on a screen, with a delay. It worked with Mission Control, and misses it.
//   The Gardener has tied herself to the spindle, as everybody else drifted and she had things to water.
//   The Off-Duty Astronaut has been about to go to bed since the count began.
// What each has to say of an earlier floor is among the small things, which no save has to hold.

import { deepFreeze } from '../../../../core/freeze.js';

const TOMATOES = 'The Tomato Module';
const BREATHING = 'The Breathing Room';
const BOARD = 'The Big Board';
/** What was done on the way here. Whoever has no record of it is told the same news as news. */
const SEA_DOOR = 'f10:cleared:the_sea_door';
const LEASE = 'f9:beat:the_undersigned';
const AUTOPILOT = 'f5:beat:autopilot';
const HEDGES = 'f6:beat:chairdragon';
const KINGPIN = 'f7:beat:kingpin';
/** Whoever is asked to sign has not been met only now, and the form is on its way round. */
const SIGNING = { talked: [1], favour: { f11_form: ['taken', 'ready'] } };

export const FLOOR11_PEOPLE = deepFreeze([
  {
    id: 'f11_attendant',
    name: 'The Airlock Attendant',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'I opened the door for you. That one. I have not opened the other one, and I would like that noticed.',
          'Most rooms have a switch. With it down, whoever is hit keeps going until something stops them. That goes for you.',
        ],
        answers: [
          { text: 'What is behind the other one?', to: 'other' },
          { text: 'Which way do I go?', to: 'way' },
        ],
      },
      {
        id: 'other',
        reply: true,
        lines: [
          'Everything else. It goes on for some time.',
          'Nobody has ever thanked me for it. You would not know, you see. That is how you can tell that I am doing it.',
        ],
      },
      {
        id: 'way',
        reply: true,
        lines: [
          'It is a wheel. Go round by the west, past the galley and the garden, and Life Support has the key at the far side.',
          'After that the Inner Hatch opens, and it is one straight hall back. That is also a door. It is not one of mine.',
        ],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.45 },
        lines: ['You are letting something out. I know about that. Drink this and press here. It is only another sort of door.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'sign',
        once: true,
        when: SIGNING,
        lines: ['Sign, to say that it is all as I found it? It is. Two doors, one opened. I will put that in, if there is space.'],
      },
      {
        id: 'air',
        once: true,
        when: { cleared: BREATHING },
        lines: ['Life Support has stopped? Then what air we have is what we have. I shall be more careful, if there is room to be.'],
      },
      {
        id: 'board',
        once: true,
        when: { cleared: BOARD },
        lines: ['It has stopped counting. All this time I thought that it was counting to me, and to the other door.'],
      },
    ],
    idle: [
      'Still shut. I checked. I did not touch it. I looked at it, firmly.',
      { when: { record: SEA_DOOR }, line: 'You have been to the Sea Door. They left theirs open, and look. I only mention it.' },
      { when: { not: { record: SEA_DOOR } }, line: 'There is a town below us that left one door open, once, and got the sea. I think about it a good deal.' },
      { when: { cleared: TOMATOES }, line: 'You have some garden on your boots. Leave it on. It is nice to see something come in.' },
    ],
  },
  {
    id: 'f11_relief',
    name: 'The Relief Crew, Early',
    groups: [
      {
        id: 'paid',
        pays: 'f11_form',
        lines: [
          'Four signatures. Then it is official. Everybody here has been relieved, and in nine years it will take effect.',
          'No, they need not stop. They only needed somebody to come and say that they could.',
          'Here. The stores were packed for six of us. There is a very great deal of everything.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Relief crew! All six of us. The other five are not due for nine years. Nor am I.',
          'I like to be early. I had not understood that I would be the whole of it.',
        ],
        answers: [
          { text: 'Could you not start now?', to: 'start' },
          { text: 'Is there anything you need?', to: 'form' },
        ],
      },
      {
        id: 'start',
        reply: true,
        lines: [
          'Before the time on the form? Then who would be fresh in nine years?',
          'So I watch. I saw Life Support begin to go wrong on my very first day. I have excellent notes.',
        ],
      },
      {
        id: 'form',
        when: { favour: { f11_form: ['open', 'met'] } },
        lines: [
          'Nobody has handed over. You cannot relieve somebody who has not said that they are tired. It is only manners.',
          'There are four of them: the door, the garden, the ground, and the one in the bunks who is nearly asleep.',
        ],
        answers: [
          { text: 'I will have them sign it.', takes: 'f11_form', say: ['In ink, please. The Voice From the Ground may need a moment with the ink.'] },
          { text: 'And who relieves you?', say: ['...', 'I had not turned that page over.'] },
        ],
      },
      {
        id: 'air',
        once: true,
        when: { cleared: BREATHING },
        lines: ['You have seen to Life Support? That was to be my first job. Well. I have nine years to think of another.'],
      },
      {
        id: 'board',
        once: true,
        when: { cleared: BOARD },
        lines: ['No count? I had set my watch by it. It says nothing o\'clock. It has said that before, but never for so long.'],
      },
    ],
    idle: [
      'I brought six toothbrushes. I use them all. It seemed unkind not to.',
      'Eight years, eleven months, and some days. I do not count the days. That is how it gets you.',
      { when: { record: LEASE }, line: 'You were in that town for the last morning of its lease. I would have been there the night before.' },
      { when: { not: { record: LEASE } }, line: 'There was a town whose lease ran out in one morning. People do leave things so late.' },
      { when: { favour: { f11_form: 'done' } }, line: 'The Astronaut put the date down as "tomorrow". I have let it stand.' },
    ],
  },
  {
    id: 'f11_ground',
    name: 'The Voice From the Ground',
    // Each answer is to the question before, so there is one question at a time.
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Hello, station. This is the ground. There is a delay, so I will be answering whatever you said before.',
          'You have not said anything before. So this is only hello.',
        ],
        answers: [{ text: 'What is the count for?', to: 'well' }],
      },
      {
        id: 'well',
        reply: true,
        lines: ['Very well, thank you. It rained this morning. I put a hand out of the window, for all of you.'],
        answers: [{ text: 'What was Mission Control like?', to: 'count' }],
      },
      {
        id: 'count',
        reply: true,
        lines: [
          'The count? It was so that everybody could get ready. Now it gets to nothing, looks round, and starts again.',
          'What comes at nothing goes by the switch. Light, it throws you. With weight, it falls on you. Do not let it choose.',
        ],
        answers: [{ text: 'Are you all right down there?', to: 'control' }],
      },
      {
        id: 'control',
        reply: true,
        lines: [
          'Like? Kind. It asked forty people if they were ready, one by one, and it waited for every one of them to say yes.',
          'Then they went home, one by one. It did not stop asking.',
        ],
      },
      {
        id: 'late',
        once: true,
        when: { talked: [1] },
        lines: ['All right? Yes, thank you, we are all right down here. Somebody up there asked, and I wanted it to get to them.'],
      },
      {
        id: 'sign',
        once: true,
        when: SIGNING,
        lines: ['Hold it up to the screen. The other way up. There, that is my name. It will be with you in a moment.'],
      },
      {
        id: 'air',
        once: true,
        when: { cleared: BREATHING },
        lines: ['I have a light on my desk for Life Support, and it has gone out. No, do not be sorry. It had been red for eleven years.'],
      },
      {
        id: 'board',
        once: true,
        when: { cleared: BOARD },
        lines: ['It has stopped. I had the sound on the whole time, you know. I thought, while I can hear it, it has company.'],
      },
    ],
    idle: [
      'Yes.',
      'No, that is the garden. The one that is flashing is also the garden.',
      'I wave when you go over. It is every ninety minutes. My arm is fine, thank you for asking.',
      { when: { record: AUTOPILOT }, line: 'So it was you who saw to the Autopilot, at Departures. It used to ring me up. It was always just about to leave.' },
      { when: { not: { record: AUTOPILOT } }, line: 'There is a port on the fifth floor where nothing has ever left. Now that, I tell people, is a delay.' },
    ],
  },
  {
    id: 'f11_gardener',
    name: 'The Gardener, Tethered',
    groups: [
      {
        id: 'paid',
        pays: 'f11_tomato',
        lines: [
          'Oh, look at you. The tomato, I mean. You look dreadful.',
          'I grew that from one seed. There was no up when I put it in, so it had to decide. I sat with it while it did.',
          'This is from the same packet. Put it anywhere. It has made up its mind.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Never mind the rope. I tied it myself. Everybody else up here drifted, and I had things to water.',
          'I keep the garden, round to the west. It does better light. So does everything, until it meets a wall.',
        ],
        answers: [
          { text: 'Why does it do better light?', to: 'light' },
          { text: 'What are you growing?', to: 'tomato' },
        ],
      },
      {
        id: 'light',
        reply: true,
        lines: [
          'With their weight on, they lie down and sulk. Light, they go every way at once, and they are so pleased about it.',
          'If you are in there, leave the switch down after you. If you think of it. They would not say anything.',
        ],
      },
      {
        id: 'tomato',
        when: { favour: { f11_tomato: ['open', 'met'] } },
        lines: [
          'Tomatoes. One of them is ripe. It is the very first. I can smell it from here.',
          'The rope goes as far as this. I measured it myself, on a day when I did not trust myself.',
        ],
        answers: [
          { text: 'I will bring it to you.', takes: 'f11_tomato', say: ['It is the red one. Do not squeeze it. Everybody squeezes.'] },
          { text: 'Could you not untie the rope?', say: ['People ask me that on their way past. They never ask it on their way back.'] },
        ],
      },
      {
        id: 'sign',
        once: true,
        when: SIGNING,
        lines: ['I sign for the beds, the water and the bees. There are no bees. I do that part with a brush. Write that down.'],
      },
      {
        id: 'left_light',
        once: true,
        when: { cleared: TOMATOES, light: TOMATOES },
        lines: ['You left it light in there. I can tell. They have a smell when they are happy, and it has come all the way here.'],
      },
      {
        id: 'air',
        once: true,
        when: { cleared: BREATHING },
        lines: ['Life Support is off, is it? Then it is me and the tomatoes. Between us, we had been doing most of it.'],
      },
      {
        id: 'board',
        once: true,
        when: { cleared: BOARD },
        lines: ['No more count? Good. You cannot hurry a tomato, and I think it had begun to listen.'],
      },
    ],
    idle: [
      'Water goes wherever it likes up here. I put it on a sponge, and we have a word.',
      { when: { record: HEDGES }, line: 'You have been to that estate where they clip the hedges into knights. I hope that somebody apologized to the hedge.' },
      { when: { not: { record: HEDGES } }, line: 'There is an estate where they clip the hedges into knights. I read about it, and I had to go and sit with the beans.' },
      { when: { favour: { f11_tomato: 'done' } }, line: 'We all had a slice. I kept the seeds, and I have let the rope out by a foot. I am not ready to talk about it.' },
    ],
  },
  {
    id: 'f11_sleeper',
    name: 'The Off-Duty Astronaut',
    groups: [
      {
        id: 'paid',
        pays: 'f11_meals',
        lines: [
          'Is that all six? I heard the last one from here. It was saying what was in it. They have to, by law.',
          'I find I am not hungry now. That is the trouble with dinner. By the time it has been seen to, you have been up too long.',
          'You have this. I was keeping it for the morning, and I can see how that was going to go.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Good night. No, sorry. Hello. I was just off to bed.',
          'I was just off to bed when the count began. And you do not lie down at nine, do you? You wait and see.',
        ],
        answers: [
          { text: 'When did the count begin?', to: 'since' },
          { text: 'Have you had anything to eat?', to: 'dinner' },
        ],
      },
      {
        id: 'since',
        reply: true,
        lines: ['What year is it? No. Do not tell me. I would only have to work out how tired I am.'],
      },
      {
        id: 'dinner',
        when: { favour: { f11_meals: ['open', 'met'] } },
        lines: [
          'I put the water in, I went to look for a fork, and when I came back it had left. All of them have.',
          'They are in the galley, and in among the socks. Nobody else is going to see to them. They are mostly my fault.',
        ],
        answers: [
          { text: 'I will see to dinner.', takes: 'f11_meals', say: ['Six ought to do. Put the switch down first. They are very light, and they have never got over it.'] },
          { text: 'You could just go to bed.', say: ['With nothing inside me? And THAT going on?'] },
        ],
      },
      {
        id: 'sign',
        once: true,
        when: SIGNING,
        lines: ['To say that I am off duty? I have been off duty for years. I am only waiting for somebody to stop me doing it.'],
      },
      {
        id: 'air',
        once: true,
        when: { cleared: BREATHING },
        lines: ['So that is what it was. In, and out, and in, all night, through that wall. I had thought it was me.'],
      },
      {
        id: 'board',
        once: true,
        when: { cleared: BOARD },
        lines: ['It has stopped. Then there is nothing to wait up for. Good. Good night. I have never been so awake.'],
      },
    ],
    idle: [
      'Five more minutes. There were more of us when I started saying that.',
      'I put my socks out for the morning, and they went. They all go. There is a room for it.',
      { when: { record: KINGPIN }, line: 'They say it is quieter in the Blocks since you were there. I could sleep there. I say that about most places.' },
      { when: { not: { record: KINGPIN } }, line: 'There is a city on the seventh floor where nobody sleeps. I sent them a card. I did not know what to put.' },
      { when: { favour: { f11_meals: 'done' } }, line: 'I lay down for a bit. It was very nice. Somebody ought to have told me about it.' },
    ],
  },
]);

export const FLOOR11_FAVOURS = deepFreeze([
  {
    id: 'f11_form',
    from: 'f11_relief',
    floor: 11,
    kind: 'visit',
    name: 'Relieved, in Writing',
    people: ['f11_attendant', 'f11_ground', 'f11_gardener', 'f11_sleeper'],
    anew: true,
    goal: 'Have the other four sign the handover',
    pay: { gold: 420, items: { panacea: 1 } },
  },
  {
    id: 'f11_tomato',
    from: 'f11_gardener',
    floor: 11,
    kind: 'bring',
    name: 'Ripe, and Out of Reach',
    thing: 'The First Tomato',
    look: 'first_tomato',
    room: TOMATOES,
    goal: 'Fetch the first tomato from the Tomato Module',
    pay: { gold: 280, gear: 'decided_seed' },
  },
  {
    id: 'f11_meals',
    from: 'f11_sleeper',
    floor: 11,
    kind: 'beat',
    name: 'Dinner for Six',
    monster: 'freeze_dried_dinner',
    count: 6, // All in the Reheating Bay, which is on the way. There is a seventh in Sock Recovery.
    pay: { gold: 370, items: { phoenix_feather: 1 } },
  },
]);
