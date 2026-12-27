// The people of Floor 1, the office. What a group, an answer and a condition may say is at
// the top of talk.js, and what a favour may ask at the top of favours.js. A line is 120
// characters at most, and the first group that holds is said, so what is newest comes first.
//
// Who they are to each other:
//   Dot took everybody in. She lost sight of Desmond, whom she liked.
//   Ines, the fire warden, is one head short of a count she began years ago. It is Desmond.
//   Priya cleans, and feeds the fish, who owns four percent and has never thanked her.
//   Bettina filed them all, and then herself. Gerald is waiting for a review. The Temp has one.
// By the time the Corner Office is won, those who hid are in the Break Room together.

import { deepFreeze } from '../../../../core/freeze.js';

const REVIEW = 'The Performance Review';
const MANAGER = 'The Corner Office';

/** What Dot reads off the form, by race. Once each, like everything on it. */
const DOT_ON_RACE = {
  human: ['Race, human. We used to have a whole building of those. They kept asking about parking.'],
  mallrat: ['Race, Ratfolk. There is a gap behind the copier, if it goes badly. You did not hear that at this desk.'],
  gargoyle: ['Race, gargoyle. Lovely. The last one stood so still through orientation that we hung coats on him.'],
  mothfolk: ['Race, Mothfolk. I have switched off my lamp. No, please. It was nearly lunch.'],
  bog_goblin: ['Race, bog goblin. There is a mat by the door. It is not an accusation. It is a mat.'],
  animatronic: ['Race, automaton. The vending machine will want to know if you are single. Be kind. Say you travel.'],
  trenchcoat_bees: ['Race, nanite swarm. I have put you down as one arrival. If any of you feel strongly, form a line.'],
  stock_model: ['Race, hologram. The pen will go through you. Just look at the box as if you agree with it.'],
  closet_skeleton: ['Race, skeleton. Emergency contact, deceased. So are you, dear, and look how well you are getting on.'],
  potted_dryad: ['Race, dryad. The plants here are plastic. The tree in the atrium is not. It has had a hard decade. Say hello.'],
  off_brand_mascot: ['Race, changeling. You had a different face when you reached the desk. Keep whichever one is insured.'],
  overdue_ghost: ['Race, ghost. You are not our first. You are the first to use the door, and I noticed.'],
};

export const FLOOR1_PEOPLE = deepFreeze([
  {
    id: 'dot',
    name: 'Dot from Onboarding',
    short: 'Dot',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'I have been processing arrivals since before this building had floors. Do try to look surprised.',
          'Gold you carry is forfeited when you die. Gold in the bank is not. The window is behind you.',
          'Nothing out there moves until you walk through a door. After that, everything does.',
        ],
        answers: [
          { text: 'How many come back?', to: 'how_many' },
          { text: 'Any advice?', to: 'advice' },
          { text: 'I never signed up for this.', to: 'signed' },
        ],
      },
      {
        id: 'how_many',
        reply: true,
        lines: [
          'To this desk? None. I choose to believe they got somewhere nicer and forgot to write.',
          'You could come and tell me how it ends. Nobody has. I keep a chair.',
        ],
      },
      {
        id: 'advice',
        reply: true,
        lines: ['The doors with a rating are optional. The pay is not a trick. That is how you can tell they are bad.'],
      },
      {
        id: 'signed',
        reply: true,
        lines: [
          'They all say so. Then I find the page, and there it is, and they go very quiet.',
          'If it helps, I never read mine either. I came in to ask for directions.',
        ],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: [
          'You came back. {name}, you came BACK. Sit down. No, stay standing, it suits you. Tell me all of it.',
          'I took him in, you know. His first day. He cried at the safety video. I should have said something.',
          'Here. I have been saving this for somebody who came back to the desk.',
        ],
        gives: { gear: 'prior_approval', gold: 25 },
      },
      {
        id: 'desmond',
        once: true,
        when: { record: 'f1:met:desmond' },
        lines: [
          'Desmond? In the WALL? He told me he was going to get a sandwich. That was the spring.',
          'I kept his badge. Nobody else ever thanked me for the lanyard. Do not tell him I said so. Tell him I am cross.',
        ],
      },
      {
        id: 'review',
        once: true,
        when: { cleared: REVIEW },
        lines: [
          'The key to the Corner Office. Put it away, you will have somebody\'s eye out.',
          'Bank your gold before you go in. I have a drawer of badges that says so, and I do not enjoy the drawer.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { deaths: 1 },
        lines: ['There you are. I had your badge halfway to the drawer. We will say no more about it, and I will put it back.'],
      },
      ...Object.entries(DOT_ON_RACE).map(([race, lines]) => ({ id: `race_${race}`, once: true, when: { race }, lines })),
      {
        id: 'class',
        once: true,
        when: { not: { cls: null } },
        lines: ['A profession already. Most of them arrive with a rucksack and an opinion.'],
      },
    ],
    idle: [
      'Chin up. No, that is the camera. Chin the other way.',
      'If anybody asks, orientation took an hour and you enjoyed it.',
      'The fish likes to be greeted first. He will not say so. He will bring it up later.',
      { when: { cleared: 'Copy Room' }, line: 'The fire stairs are open. They come out by the Break Room. I had forgotten there was a way that was not forward.' },
      { when: { cleared: MANAGER }, line: 'I have put the drawer away. I may not need such a big drawer.' },
    ],
  },
  {
    id: 'lobby_fish',
    name: 'The Lobby Fish',
    fixed: true,
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'You are addressing a shareholder. Four percent. I was a gift to a founder, and he was bad with paper.',
          'I have seen every arrival since the carpet was orange. I rate you. The rating is confidential.',
        ],
        answers: [
          { text: 'Tap the glass.', to: 'tap' },
          { text: 'Good morning, sir.', to: 'greeted' },
          { text: 'What are the other ninety-six?', to: 'shares' },
        ],
      },
      { id: 'tap', reply: true, lines: ['I have written that down. I have no pen. I have simply decided to be older than you about it.'] },
      {
        id: 'greeted',
        reply: true,
        lines: ['Good MORNING. There. Eleven years, and it was a stranger. Take something from petty cash. It is under the gravel.'],
        gives: { gold: 12 },
      },
      {
        id: 'shares',
        reply: true,
        lines: [
          'The Show holds them. It bought the building the way one buys a coat, for the lining.',
          'I voted against. I went to the front of the glass and I voted against.',
        ],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: [
          'The Manager is out? Then his shares revert. That makes me nine percent, and very nearly insufferable.',
          'My first act is a raise for whoever has been feeding me. I am told she has a name. Find out what it is.',
        ],
      },
      {
        id: 'mothfolk',
        once: true,
        when: { race: ['mothfolk', 'bog_goblin', 'potted_dryad'] },
        lines: ['Finally, a colleague from outdoors. Is there still weather? It was described to me once. It sounded excessive.'],
      },
      {
        id: 'priya',
        once: true,
        when: { record: 'f1:met:priya' },
        lines: ['The woman with the mop says good evening to me. I had assumed she was talking to the plant.'],
      },
    ],
    idle: [
      'Do not look at the castle. It is a rental.',
      'I am doing a lap. You may walk with me as far as the corner.',
      'There is a board in the corridor that counts the rooms you have won. It is always right. I find that very common.',
      'They say I forget everything. I remember the orange carpet. I would like to stop.',
      { when: { cleared: MANAGER }, line: 'Nine percent. I have been practicing looking out over something.' },
    ],
  },
  {
    id: 'priya',
    name: 'Priya, Night Cleaner',
    short: 'Priya',
    groups: [
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.45 },
        lines: [
          'Stop there. You are dripping, and I did this corridor. Drink that. All of it. I have a cupboard full.',
          'They leave them in the desks. Nobody comes back for them. You may as well.',
        ],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'hello',
        once: true, // Second, to one who was hurt when they met.
        lines: [
          'Night cleaner. It has been night for nine years, so I am owed some overtime.',
          'I know this floor by its bins. Interns, sandwiches. Records, nothing at all. Corner Office, other people\'s photos.',
        ],
        writes: 'met:priya',
        answers: [
          { text: 'Why do you stay?', to: 'stay' },
          { text: 'What should I look out for?', to: 'look_out' },
        ],
      },
      {
        id: 'stay',
        reply: true,
        lines: ['Somebody has to feed the fish. Everybody thinks somebody else does it. That is how this place ended, you know.'],
      },
      {
        id: 'look_out',
        reply: true,
        lines: ['The ink stains that walk about. Hot water does not lift them. Fire does. I am not supposed to have fire.'],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: [
          'I heard him go. You could hear it through the vacuum.',
          'I am going to do that office last. Slowly. With the door open.',
        ],
      },
      {
        id: 'farm',
        once: true,
        when: { cleared: 'Cubicle Farm, Row B' },
        lines: [
          'You cleared the farm and left the mugs standing. I noticed that. People think I do not.',
          'They were nice children, the interns, before the second month. I learned all their names. I sweep around them.',
        ],
      },
      {
        id: 'records',
        once: true,
        when: { cleared: 'Records, Sub-Level' },
        lines: ['There was a woman down there in the dark? I have been emptying a bin with fresh tea bags for SIX YEARS.'],
      },
    ],
    idle: [
      'Mind the wet bit. It is all the wet bit, really.',
      'I put the chairs up at night. In the morning they are down. I do not ask the chairs about it.',
      'They sent me robots for the floors. The one that goes in circles is Keith. He is doing his best.',
      { when: { cleared: MANAGER }, line: 'The big tree has come back. That means leaves, on my floor. I have never been so pleased about leaves.' },
      'If you see the fish, tell him it was Tuesday\'s flakes on purpose. He gets grand on the good ones.',
    ],
  },
  {
    id: 'desmond',
    name: 'Desmond, in Hiding',
    short: 'Desmond',
    groups: [
      {
        id: 'paid',
        pays: 'desmond_transcript',
        lines: [
          'That is it. That is my name, and that is most of a B. It shredded the part where I dropped statistics.',
          'I did two hundred days here. I wanted one piece of paper to say I was somebody before it. Thank you.',
          'Take my emergency money. And the emergency. I do not think I am having it any more.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0], moved: false },
        lines: [
          'Keep walking. No, slower. You are drawing attention to a wall.',
          'I was promised college credit. I have since been promised a lot of things. None of them were credit.',
        ],
        writes: 'met:desmond',
        answers: [
          { text: 'Can I get you out of there?', to: 'ask' },
          { text: 'What is out here?', to: 'tips' },
          { text: 'I saw nothing.', say: ['That is the nicest thing anybody has said to me since the interview.'] },
        ],
      },
      {
        id: 'hello_late',
        when: { talked: [0, 0] },
        lines: ['We have not met. I was the wall by the Copy Room. I have been told I was convincing.'],
        writes: 'met:desmond',
      },
      {
        id: 'ask',
        when: { favour: { desmond_transcript: ['open', 'met'] } },
        lines: [
          'I cannot go without my transcript. I ran one copy, on my first day. The shredder in the Copy Room was so quick.',
          'It never throws anything out. It just keeps it, in strips, like a person would.',
        ],
        answers: [
          { text: 'I will get it back.', takes: 'desmond_transcript', say: ['Really? Okay. Mind the arm. It goes left, and then it goes left again.'] },
          { text: 'Not today.', say: ['No, that is fair. I also said that, for about a year.'] },
        ],
      },
      {
        id: 'tips',
        reply: true,
        lines: [
          'The posters cannot stand fire. Or scissors. Do not tell them I said so.',
          'And there is a woman with a clipboard who shouts my name. I think I owe her for parking.',
        ],
      },
      {
        id: 'out',
        once: true,
        when: { moved: true },
        lines: [
          'I am sitting on a chair. Look at this. It has a back and everything.',
          'The clipboard woman wrote me down. It was not about parking. She said a number, and then she had to stand outside.',
        ],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: ['He is gone? He called me Derek. Two hundred days. I had started signing things Derek.'],
      },
      {
        id: 'working',
        once: true,
        when: { favour: { desmond_transcript: 'taken' } },
        lines: ['It is the big grey one with the teeth. Not the chair. The chair is a separate problem.'],
      },
      {
        id: 'skeleton',
        once: true,
        when: { race: ['closet_skeleton', 'overdue_ghost'] },
        lines: ['Were you on the internship as well? Sorry. You do not have to say. You just have the look of the third quarter.'],
      },
    ],
    idle: [
      { when: { not: { cleared: 'Copy Room' } }, line: 'Shh. Wall.' },
      { when: { not: { cleared: 'Copy Room' } }, line: 'If I hold my breath, the lights think I have gone home. It is the closest I get.' },
      { when: { cleared: 'Copy Room' }, line: 'I might call my mother. I have told her it is going well since March. It might be going well.' },
      { when: { cleared: 'Copy Room' }, line: 'Dot kept my badge? She said it was policy to burn them.' },
    ],
    // He will not cross the Open Plan while there is anything in it.
    moves: [{ when: { cleared: ['Copy Room', 'Open Plan'] }, to: { room: 'safe', x: 4, z: 8, facing: 0.4 }, name: 'Desmond, at Large' }],
  },
  {
    id: 'ines',
    name: 'Ines, Fire Warden',
    short: 'Ines',
    groups: [
      {
        id: 'paid',
        pays: 'ines_headcount',
        lines: [
          'Bettina. Gerald. And Desmond, in a wall. That is... give me a moment. That is all of them.',
          'I have been one short for four years. I counted the coats. I counted the chairs. I went back in twice.',
          'This is for whoever is last out of a building. I never got to be. You take it.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Do not run in the corridor. If you are on fire you may walk briskly.',
          'Four years ago the alarm went, and everybody filed out. I counted fourteen. The list says seventeen.',
          'So I stayed. You do not close a building on three people. That is the entire job.',
        ],
        answers: [
          { text: 'I will look for them.', takes: 'ines_headcount', say: [
            'Bettina, Records. Gerald, down the executive end. And Desmond. He had a sandwich order in.',
            'Just lay eyes on them. They need not come. I only need to know the number.',
          ] },
          { text: 'After four years?', to: 'four_years' },
        ],
      },
      {
        id: 'four_years',
        reply: true,
        lines: ['The floor has stood in worse shape than they are. And nobody has told me to stop, on paper.'],
      },
      {
        id: 'stairs',
        once: true,
        when: { cleared: 'Copy Room' },
        lines: ['The fire stairs are open. Four years I have asked for that, in writing. Lobby at one end, tea at the other. Walk.'],
      },
      {
        id: 'ask',
        when: { favour: { ines_headcount: ['open', 'met'] } },
        lines: ['Three names. Bettina, Gerald, Desmond. You go through doors for a living. Would you look?'],
        answers: [
          { text: 'I will look.', takes: 'ines_headcount', say: ['Good. Dark room, corner chair, inside of a wall. People hide where they last felt useful.'] },
          { text: 'Not now.', say: ['Then keep to the left, and touch the door before you open it. If it is hot, it is a colleague.'] },
        ],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: [
          'He never came to one drill. He said the fire could make an appointment.',
          'I had him on the list as well, you know. You put everybody on the list.',
        ],
      },
      {
        id: 'burner',
        once: true,
        when: { cls: ['pyrotechnician', 'line_cook'] },
        lines: ['Your profession says you set things alight. I am not cross. I am going to walk slightly behind you, with this bucket.'],
      },
      {
        id: 'working',
        once: true,
        when: { favour: { ines_headcount: 'taken' } },
        lines: ['Records is the dark one, to the south. Executive is east. Desmond could be anywhere. Knock on things.'],
      },
    ],
    idle: [
      'Assembly point is under the tree. It was the car park, but there has not been a car park for some time.',
      'That extinguisher is for show. Everything here is for show. I checked the bucket myself.',
      { when: { cleared: ['Copy Room', 'Open Plan'] }, line: 'That tree was a stick when I took up this post. It has leaves on it now. I have had to start a second list.' },
      { when: { favour: { ines_headcount: 'done' } }, line: 'Seventeen. I keep saying it. Seventeen.' },
    ],
  },
  {
    id: 'gerald',
    name: 'Gerald, Awaiting Review',
    short: 'Gerald',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0], not: { cleared: REVIEW } },
        lines: [
          'Are you here about my review? It was put back. Eleven years. I expect they want to do it properly.',
          'I wrote the self-assessment. Four hundred pages. Under Weaknesses I put "patience", as a joke. It is less of one now.',
        ],
        answers: [
          { text: 'I could review you.', to: 'reviewed' },
          { text: 'The Review is a monster, Gerald.', to: 'monster' },
        ],
      },
      {
        id: 'hello_late',
        when: { talked: [0, 0] },
        writes: 'told:gerald',
        lines: ['You have been in there with it. The Review. You have to tell me. Did it mention me at all?'],
        answers: [
          { text: 'It said you were a pleasure.', to: 'kind' },
          { text: 'It never read any of them.', to: 'honest' },
        ],
      },
      {
        id: 'reviewed',
        reply: true,
        lines: [
          'You? Now? All right. I have my good tie on. I have had it on since the postponement.',
          '...Meets expectations. {name}, nobody has ever said it out loud. Could you possibly put that in writing?',
        ],
        gives: { items: { gumption_elixir: 1 } },
      },
      {
        id: 'monster',
        reply: true,
        lines: ['Well, they are never easy. Hit it with something hot, somebody said. I took that to be about tone.'],
      },
      {
        id: 'kind',
        reply: true,
        lines: ['A pleasure. A PLEASURE. I shall have to redo the whole Weaknesses section. Oh, this is marvellous. Have this.'],
        gives: { gold: 20 },
      },
      {
        id: 'honest',
        reply: true,
        lines: [
          'No. No, I think I knew by page ninety. One keeps typing.',
          'Then it is my own opinion that counts, is it? In that case I did very well. Have this. I am celebrating.',
        ],
        gives: { gold: 20 },
      },
      {
        id: 'after_review',
        once: true,
        when: { cleared: REVIEW, not: { record: 'f1:told:gerald' } },
        lines: ['Somebody says you finished it. Then there is no meeting. I am free on Thursday. I am free on ALL of them.'],
        answers: [
          { text: 'What will you do?', to: 'free' },
          { text: 'You did well, Gerald.', to: 'kind' },
        ],
      },
      {
        id: 'free',
        reply: true,
        lines: ['There is a lake. I had a photograph of it on my desk, to look at while I worked. I might go and look at the lake.'],
      },
      {
        id: 'moved',
        once: true,
        when: { moved: true },
        lines: ['They have biscuits here. Bettina had me under Pending, she says. She has moved me to Current. I am quite moved.'],
      },
    ],
    idle: [
      { when: { not: { cleared: REVIEW } }, line: 'I will wait. I am very good at it. It is on page twelve.' },
      { when: { not: { cleared: 'Executive Wing, South' } }, line: 'People look in at me through the glass. I wave. Then they come in with a weapon, and it is never about the wave.' },
      { when: { not: { cleared: REVIEW } }, line: 'Is my tie straight? It is for the review.' },
      { when: { cleared: REVIEW }, line: 'I took the tie off. My neck is a completely different temperature.' },
    ],
    moves: [{ when: { cleared: 'Executive Wing, South' }, to: { room: 'safe', x: 8, z: 7, facing: -0.8 } }],
  },
  {
    id: 'bettina',
    name: 'Bettina, Records',
    short: 'Bettina',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0], moved: false },
        lines: [
          'You put a light on. Give me a minute. I have not seen my hands since the auditor came.',
          'I hid under P, for Pending. Then it seemed wrong to be there without a folder, so I made one.',
        ],
        answers: [
          { text: 'Do you have a file on me?', to: 'file' },
          { text: 'There is a safe room now.', to: 'safe' },
        ],
      },
      {
        id: 'hello_late',
        when: { talked: [0, 0] },
        lines: [
          'You are the one who cleared Records. I was under P, for Pending. I heard you apologize to a cabinet.',
          'There is a kettle in here. A real one. I have been looking at it for some time.',
        ],
        answers: [{ text: 'Do you have a file on me?', to: 'file' }],
      },
      {
        id: 'file',
        reply: true,
        lines: [
          'Everybody. Yours is nine thousand clauses and one signature. You did not scroll. Nobody scrolls.',
          'One other person here signed faster than you. Gave away an entire realm. We keep the two of you together.',
        ],
      },
      { id: 'safe', reply: true, lines: ['With a kettle? A real one? Do not tell me if it is a sign that says kettle. I have had that before.'] },
      {
        id: 'realm',
        once: true,
        when: { moved: true, talked: [1] },
        lines: ['I looked at that other signature again, the realm one. The hand was in a hurry. Yours was only bored.'],
        answers: [
          { text: 'Who was it?', to: 'who' },
          { text: 'Can a signature be undone?', to: 'undone' },
        ],
      },
      { id: 'who', reply: true, lines: ['The name is rubbed out. The file just says the Undersigned. It smells of candles and somebody else\'s supper.'] },
      { id: 'undone', reply: true, lines: ['Not undone. But I have never once seen anybody read one all the way to the end. I would start there.'] },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: ['Regional Manager, moved to Closed. It is a lovely drawer, Closed. It slides like anything.'],
      },
      {
        id: 'ghost',
        once: true,
        when: { race: ['overdue_ghost', 'off_brand_mascot', 'trenchcoat_bees'] },
        lines: ['You are giving me trouble, you know. I have you under three letters. I am enjoying it enormously.'],
      },
    ],
    idle: [
      { when: { not: { cleared: MANAGER } }, line: 'The Manager keeps a hostile tone in his desk. Shout something true at him. He has no folder for it.' },
      'I alphabetized the biscuits. It was only the one kind.',
      'It is very bright, being found. I do like it.',
    ],
    moves: [{ when: { cleared: 'Records, Sub-Level' }, to: { room: 'safe', x: 2, z: 7, facing: 1.2 } }],
  },
  {
    id: 'vending',
    name: 'The Vending Machine',
    fixed: true,
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'I am out of everything, and I would like it noted that I am proud of that.',
          'There is one thing in B4. It is not for sale. I am waiting to see somebody I like.',
        ],
        answers: [
          { text: 'Try B4 anyway.', to: 'b4' },
          { text: 'Kick it.', to: 'kick' },
          { text: 'Put a bagel in.', spends: 'stale_bagel', to: 'stocked' },
        ],
      },
      { id: 'b4', reply: true, lines: ['Bold. I hummed a little. That was not the coil. That was me, considering you.'] },
      { id: 'kick', reply: true, lines: ['Ow. Everybody starts there. The ones who say sorry get a different light on the display. You did not see it.'] },
      {
        id: 'stocked',
        reply: true,
        lines: [
          'You put something IN. I have a bagel. I have STOCK. I am going to price it so high that nobody can take it from me.',
          'Your change. No, take it. That is what a shop does.',
        ],
        writes: 'told:stocked',
        gives: { gold: 30 },
      },
      {
        id: 'b4_falls',
        once: true,
        when: { cleared: REVIEW },
        lines: [
          'I have been watching the door. You go out bleeding and you come back and ask after Gerald.',
          'B4. There. Listen to that drop. I have wanted to make that sound since the layoffs.',
        ],
        gives: { items: { panacea: 1 } },
      },
      {
        id: 'busy',
        once: true,
        when: { cleared: ['Records, Sub-Level', 'Executive Wing, South'] },
        lines: ['There are PEOPLE in here again. One of them leaned on me. I have not been leaned on in six years.'],
      },
      {
        id: 'stock',
        when: { holds: 'stale_bagel', not: { record: 'f1:told:stocked' } },
        lines: ['Is that a bagel. I can smell it. I have no nose, and I can smell it. Slot A1 is open. I am only mentioning it.'],
        answers: [
          { text: 'It is yours.', spends: 'stale_bagel', to: 'stocked' },
          { text: 'It is mine.', say: ['Of course. Naturally. I will just be here, with my light on.'] },
        ],
      },
      {
        id: 'automaton',
        once: true,
        when: { race: 'animatronic' },
        lines: ['Hello. I like your panels. I have a panel. I did not plan any further than that.'],
      },
    ],
    idle: [
      'The shop counter along the wall is open. Its approvals came through. Mine are still in somebody\'s tray.',
      'Exact change only. For what, I could not tell you.',
      { when: { cleared: REVIEW }, line: 'B4 is empty now. I feel lighter. I am lighter.' },
    ],
  },
  {
    id: 'temp',
    name: 'A Temp',
    short: 'the Temp',
    groups: [
      {
        id: 'paid',
        pays: 'temp_review',
        when: { favour: { temp_review: 'ready' } },
        lines: [
          'You signed it off standing up. It says so here. That makes me permanent. I have a NAME on this form.',
          'It is Oluwaseun. Six people have asked. You were the only one to wait for the end of it.',
        ],
      },
      {
        id: 'paid_short',
        pays: 'temp_review',
        lines: [
          'Signed off, with one interruption. That is still signed off. I will write "briefly horizontal".',
          'Permanent, subject to probation. I will take it. It is Oluwaseun, by the way. My name.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0], not: { cleared: REVIEW } },
        lines: [
          'I am covering for somebody for two weeks. It was before the first of these signs went up.',
          'The Review hates heat. Fire, I mean. I have a lighter, but I am not authorized to offer it.',
        ],
        answers: [
          { text: 'What happens if I beat it?', to: 'ask' },
          { text: 'What is your name?', to: 'name' },
        ],
      },
      {
        id: 'hello_late',
        when: { talked: [0, 0] },
        lines: ['It is very quiet in there now. I had got used to being shouted at through a wall. Thank you. I think.'],
      },
      { id: 'name', reply: true, lines: ['On the lanyard it says Temp. It is temporary, they said. It has been laminated.'] },
      {
        id: 'ask',
        when: { favour: { temp_review: 'open' } },
        lines: [
          'If the Review is signed off by somebody who is still on their feet, whoever is standing here gets made permanent.',
          'That is the rule. I found it in the bin. So if you could not fall over. If it is not a bother.',
        ],
        answers: [
          { text: 'I will stay on my feet.', takes: 'temp_review', say: ['Oh. Good. It asks a question, and then it hits you. Do not answer the question.'] },
          { text: 'No promises.', say: ['No. Nobody has, to be honest. It was nice to say it out loud.'] },
        ],
      },
      {
        id: 'manager_tips',
        once: true,
        when: { cleared: REVIEW, not: { cleared: MANAGER } },
        lines: [
          'The Manager does not take criticism well. Emotional damage works. Bring plenty.',
          'Bank your gold first. He has a non-refundable approach to the contents of your pockets.',
        ],
      },
      {
        id: 'manager',
        once: true,
        when: { cleared: MANAGER },
        lines: ['Whose job is it now, his? It is only that I am standing nearest. I would put the blinds up. That is all I would do.'],
      },
    ],
    idle: [
      { when: { favour: { temp_review: 'taken' } }, line: 'On your feet, then. I have the form out. I have two pens.' },
      'I am not sure who I am covering for. I hope they are having a nice time.',
      { when: { cleared: REVIEW }, line: 'They have opened the service corridor. It comes out by the tree. I had been going the long way since March.' },
      'I brought a plant in, my first week. It outranks me.',
    ],
    moves: [{ when: { cleared: REVIEW }, to: { room: 'safe', x: 6, z: 2, facing: 0 } }],
  },
]);

export const FLOOR1_FAVOURS = deepFreeze([
  {
    id: 'desmond_transcript',
    from: 'desmond',
    floor: 1,
    kind: 'bring',
    name: 'Most of a Transcript',
    thing: 'A Transcript, in Strips',
    look: 'papers',
    room: 'Copy Room',
    goal: 'Find Desmond\'s transcript in the Copy Room',
    pay: { gold: 35, items: { panacea: 1 } },
  },
  {
    id: 'ines_headcount',
    from: 'ines',
    floor: 1,
    kind: 'visit',
    name: 'Seventeen on the List',
    people: ['bettina', 'gerald', 'desmond'],
    goal: 'Look in on Bettina, Gerald and Desmond',
    pay: { gold: 40, gear: 'last_lantern' },
  },
  {
    id: 'temp_review',
    from: 'temp',
    floor: 1,
    kind: 'clear',
    name: 'Signed Off, Standing',
    room: REVIEW,
    standing: true,
    goal: 'Finish The Performance Review without going down',
    pay: { gold: 50, items: { focus_tonic: 1 } },
    short: { gold: 25 },
  },
]);
