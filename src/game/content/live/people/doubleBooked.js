// Lesser Haven's fifth visit, Floor 15, "Double Booked": what its residents say there, the two who are only met
// there, the favours, the signs and the choice. lesserHaven.js and index.js join the residents' part to theirs.
//
// It is night. The other show has come down in the Far Field, on the landing light that somebody has been sweeping
// round. It is No Strings: everybody wins, there is confetti, and nobody has ever signed a thing. They are kind, and
// they mean it. The hedge has been in to look. What is the matter with them is only that nothing is written down:
// whoever went along last time had a lovely evening, and nobody can say where they are.
//
// Eight acts of the village's own are on the bill of both shows (billing.js), and most of them are somebody's:
//   Bram      flock    His sheep, whom the Follow Spot has been rehearsing.
//   Posy      mill     Where her flour comes from. It has a star on it now, and no flour.
//   Vesper    bean     It is on her plot, which she had lent to the beans.
//   Nettle    hedge    It reads minds. It always did, and used to be polite about it.
//   Hollis    troll    Hums under the bridge, and did not know that it could be heard.
//   Tansy     armour   The ruler's, worn once, to a party. The ruler does her dishes now.
//   Quill     crier    Reads aloud at the crossroads of an evening. People bring a stool.
//   Oswin     band     Had nineteen drums and gave them all away.
// The others: Wren of the post, who would like to go. Pim, who saw the light first and is early for a good place.
// Cobb, who has read the contract at last. Turnip, a till, who has been offered a job. And two who are new:
//   The Sweeper      keeps the landing light. A sister, Linnet, went along with No Strings the last time.
//   Jubilee          is one of theirs, and has come out for some air. Has been asked something for the first time.
//
// The choice is Wren's: `f15:told:go`, `f15:told:stay` or `f15:told:own`, by whoever is asked first and for the whole
// run. All three are right in some way, each gets the same present and the same thanks, and none makes any fight harder
// or easier. What each leaves for Floor 18: go, a post that writes every week, with a date on it, to a village from a
// show that has never written anything down; stay, somebody for a letter to come to; own, nobody knows, Wren included.
// The favours leave their usual entries: `f15_linnet`, for whom Jubilee has begun a list, and `haven_pages`.
//
// Of the eight acts a person knows `act`, and of how the bill stands `bill` (talk.js).

import { deepFreeze } from '../../../../core/freeze.js';

const done = (floor, id) => `f${floor}:favour:${id}:done`;
const OATS = done(3, 'haven_oats');
const LETTERS = done(3, 'haven_letters');
const LIGHT = done(3, 'haven_light');
const PETITION = done(6, 'haven_petition');
const TOLL = done(6, 'haven_toll');
const BAKING = 'f6:told:baking';
const PAGE = done(9, 'haven_page');
const REGISTER = done(12, 'haven_register');
const SPOON = done(12, 'haven_spoon');
const LEASE = 'f12:told:lease';
const HELD_OVER = 'f12:told:held_over';

/** What was said to Wren. */
export const GO = 'f15:told:go';
export const STAY = 'f15:told:stay';
export const OWN = 'f15:told:own';
const UNDECIDED = Object.freeze({ not: { any: [{ record: GO }, { record: STAY }, { record: OWN }] } });

const STAGE = 'The Stage of No Strings';

/** Said at the first talk, or the second if the first was about something that could not wait. */
const MET = Object.freeze({ talked: [0, 1] });
/** A greeting for whoever has a record of something, and the one for whoever has not. */
const greeting = (record, known, others) => [
  { id: 'f15_hello', when: { ...MET, record }, ...known },
  { id: 'f15_hello_late', when: { ...MET, not: { record } }, ...others },
];
/** Something said once, `after` so many talks. */
const chat = (id, after, lines, more = {}) => ({ id: `f15_${id}`, once: true, when: { talked: [after] }, lines, ...more });
/** What somebody says of their act: once it is the contestants', and once it is No Strings'. */
const onAct = (act, ours, theirs) => [
  { id: 'f15_ours', once: true, when: { act: { [act]: 'ours' } }, lines: ours },
  { id: 'f15_theirs', once: true, when: { act: { [act]: 'theirs' } }, lines: theirs },
];
/** What somebody says of Wren, whichever it was. */
const onWren = (go, stay, own) => [
  { id: 'f15_go', once: true, when: { record: GO }, lines: go },
  { id: 'f15_stay', once: true, when: { record: STAY }, lines: stay },
  { id: 'f15_own', once: true, when: { record: OWN }, lines: own },
];
/** And once the last show of the night is over. */
const after = (...lines) => ({ id: 'f15_after', once: true, when: { cleared: STAGE }, lines });
/** The same present whichever it was. */
const FOR_THE_ROAD = Object.freeze({ items: { travel_meteor: 1 } });

/** The Floor 15 part of whoever is met in Lesser Haven on other visits too, by id. */
export const BOOKED_WORDS = {
  haven_innkeeper: {
    groups: [
      ...greeting(SPOON, {
        lines: [
          'Your place is laid. The spoon has its dent to the left. The one who ruled here lays it now, and they get it right.',
          'We are full. Not one of them brought a bag. They asked me what a night costs, and then they told ME it was free.',
        ],
      }, {
        lines: [
          'In you come. We are full, and nobody has a bag. They asked where they sign, and laughed, and hung up their own coats.',
          'I said that a night here is free. They said that EVERYTHING is. I had been rather proud of it, until then.',
        ],
      }),
      after('They came in after, the lot of them, to thank me for having them. They had LOST. I have not been so cross in years.'),
      ...onAct('armour', [
        'You kept the armour. It is theirs, from before, from the one out the back. They wore it once. It was to a party.',
        'They went up to see it stand there, lit. They said "I looked well in that". And then they came home and did the pans.',
      ], [
        'No Strings have the armour dancing. There is nobody in it, so there is nobody to say no. That is what I do not care for.',
      ]),
      chat('crew', 1, [
        'They clear their own plates, singing. I went in the back to be annoyed about it, and the back had been swept.',
        'I asked the pink one where she was from. "Here!" she said. I think that they say it everywhere they stop.',
      ], {
        answers: [
          { text: 'Do you mind them?', to: 'f15_mind' },
          { text: 'And our show?', to: 'f15_ours_is' },
        ],
      }),
      { id: 'f15_mind', reply: true, lines: ['I mind how much I do not. They ate, they laughed, they meant it. Not one of them asked what was in the soup.'] },
      { id: 'f15_ours_is', reply: true, lines: ['It is a dreadful show. But if it says that a thing is going to happen to you, then it does. You can lay a table by that.'] },
      ...onWren(
        ['So Wren is going. I have packed her a pie that will not keep, so that she will have to eat it with somebody.'],
        ['You told Wren to stay. I was glad, and I did not like how glad. I have given her the chair by the fire.'],
        ['Hers to say? I do not think that anybody ever told that girl a thing was hers. She came in and had two suppers.'],
      ),
    ],
    idle: [
      'The APPLAUSE sign went on when they came in, and it has not gone off. It thinks that it has been found.',
      'Beds are free. They always come round to free in the end. I have stopped writing it up.',
      { when: { record: LEASE }, line: 'The supper is in the lease, so they come to the front door for it. They still go round the back, after.' },
      { when: { record: HELD_OVER }, line: 'Three years with nothing in writing. I look at the ceiling, some nights. It has not come down.' },
    ],
  },
  haven_shopkeep: {
    groups: [
      ...greeting(LEASE, {
        lines: [
          'Pell\'s! By lease! It is up on the wall, behind the duck. The duck is the only one who ever goes and reads it.',
          'No Strings came in and said that everything is free. I said, "so is mine". And we just stood there, being generous.',
        ],
      }, {
        lines: [
          'Pell\'s! By nobody\'s leave! I painted that over the door. Turnip has been out to correct the spelling.',
          'A man in turquoise said that everything is free. I said, "in here too!" It was the longest sale I ever did not make.',
        ],
      }),
      after('Who won, then? Everybody? AND you? I had a hat on for each side. I can sell you either. I can give you either.'),
      ...onAct(
        'band',
        ['The band is yours! They play louder for whoever clapped last. I have been clapping since supper, to be safe.'],
        ['They have my drums. They thanked me for each one. Nineteen times. I could not get in between them to say no.'],
      ),
      chat('drums', 1, [
        'They asked what the village plays. I had nineteen drums and a flute, and the flute had somebody\'s name on it.',
        'So that is the band. I have never heard anything like it. Nor has Hollis, and he has a RIVER in his ears.',
      ]),
      chat('prize', 2, [
        'I won a prize off them. First prize! A year of spoons. So did the man behind me. He gave me his. I have two years.',
      ], {
        answers: [
          { text: 'Are you not pleased?', to: 'f15_pleased' },
          { text: 'What would you want?', to: 'f15_want' },
        ],
      }),
      { id: 'f15_pleased', reply: true, lines: ['I am ALWAYS pleased. It is my whole trouble with trade. But I did look round to see who came second. Nobody had.'] },
      {
        id: 'f15_want',
        reply: true,
        lines: ['Somebody to say, "no, Oswin, that is too much." Turnip does it. I would not swap that for a ship. Here, I won this too.'],
        gives: { items: { pocket_storm: 1 } },
      },
      chat('turnip', 3, ['They have offered Turnip a post. I said, "you must do as you like", and it printed that, and has it pinned to its front.']),
      ...onWren(
        ['Wren is off. I gave her a bell. So I have thirty-nine now, and there is one out there that I would know anywhere.'],
        ['She is staying, and I am being very calm about it. I have only given the postbox a hat.'],
        ['You left it to her! I leave everything to everybody, and I have never once thought to do it with a PERSON.'],
      ),
    ],
    idle: [
      'They wanted the worst hat I had, for a prize. I said I could not choose. We were an hour at it. Lovely people.',
      'The duck has been up to see the ship. It came home with a balloon on its foot. It will not discuss it.',
      'I shut at nine, usually. But it is so LIGHT out. I have sold an umbrella, against the pink.',
    ],
  },
  haven_ostler: {
    groups: [
      ...greeting(OATS, {
        lines: [
          'She heard your boots! She has put her ears up, and that is more than she did for the ship. It came right over her.',
          'It is pink. And the girls looked at it, and then they looked at me, as if I had ordered it.',
        ],
      }, {
        lines: [
          'Evening. Mind the trough. A ship came down, and the horses did not lift their heads, so I did not lift mine.',
          'I was shaking, mind. I was doing it quietly. You have to, with horses.',
        ],
      }),
      after('They came by to say goodnight to the horses. By NAME. They had gone and learned the names, {name}. After losing.'),
      ...onAct(
        'flock',
        ['You have the flock! Put them in front of somebody, and they go straight through him. They do it to me most mornings.'],
        ['They have got my sheep in ribbons. The sheep LIKE it. One looked at me as if I had never taken her anywhere.'],
      ),
      chat('flock', 1, [
        'It is Spot that has done it. He puts the light on, and they walk in it, all together, and stop. I thought it a habit.',
        'It is an ACT. It has a star by its name. They are down on the fields road now, in step, and two shows are after them.',
      ]),
      chat('asked', 2, ['I will say this for the pink lot. They went along the stalls, and they asked each horse. Nobody from ours ever did.']),
      ...onWren(
        ['I said to Wren, have the grey. She said there are no horses on a ship. I said, then it is not much of a ship.'],
        ['Wren is stopping, then. That will please the grey. She has been stood at the gate since supper, in case.'],
        ['You left it to Wren. It is how I do it with the mare. You leave the gate open, and you go and see to something else.'],
      ),
    ],
    idle: [
      'Confetti is paper, and a sheep will eat paper. I have said no more about it. Nor have the sheep, since.',
      'Two suns up, and neither of them is one. The cock has gone off twice, and now he will not come out.',
      { when: { record: LEASE }, line: 'It says in the lease that the horses may graze. It does not say that a ship may. I had Quill look.' },
      { when: { record: HELD_OVER }, line: 'We have nothing in writing about where a ship can go. Well. You do not think of a ship.' },
    ],
  },
  haven_post: {
    groups: [
      ...greeting(LETTERS, {
        lines: [
          'You carried three of mine, once. I was fifteen. I am twenty-four, and I have had the same bag the whole time.',
          'There is a ship behind my house. It is the first thing I ever saw arrive here that did not want a signature.',
        ],
      }, {
        lines: [
          'None for you tonight. I did look. I am twenty-four, and I have had this same bag since I was fifteen.',
          'A ship came down behind my house, and nobody had to sign for it. I keep going out to see if it is still there.',
        ],
      }),
      {
        id: 'f15_choice',
        when: UNDECIDED,
        lines: [
          'They said that I could come along. I have carried a letter from everywhere there is, and I have never been to any of it.',
          'But nobody who went has ever written. I would know. I AM the post. So they are too happy, or it is something else.',
          'I am not asking you what is safe, {name}. Look at you. I am asking what you would say, if it was you I asked.',
        ],
        answers: [
          { text: 'Go. And write to them.', when: UNDECIDED, writes: 'told:go', to: 'f15_tell_go' },
          { text: 'Stay. They would miss you.', when: UNDECIDED, writes: 'told:stay', to: 'f15_tell_stay' },
          { text: 'That is not for me to say.', when: UNDECIDED, writes: 'told:own', to: 'f15_tell_own' },
        ],
      },
      {
        id: 'f15_tell_go',
        reply: true,
        lines: [
          'Then I will. And I will write every week, and put the DATE on it. They have never written one. They will have to learn.',
          'The girl I trained last can have the round. She knows the faces. Have this. I was keeping it for if I went anywhere.',
        ],
        gives: FOR_THE_ROAD,
      },
      {
        id: 'f15_tell_stay',
        reply: true,
        lines: [
          'I hoped it would be a good reason, and it is. If anybody out there ever does write, somebody has to be here to get it.',
          'I am not sad. I am only looking at it. Have this. I was keeping it for if I went anywhere.',
        ],
        gives: FOR_THE_ROAD,
      },
      {
        id: 'f15_tell_own',
        reply: true,
        lines: [
          'No. It is not, is it? Everybody else had an answer ready. Tansy had two, and they were different.',
          'I will know when the ship starts up. I think that I will be surprised. Have this. I was keeping it for if I went.',
        ],
        gives: FOR_THE_ROAD,
      },
      { id: 'f15_after_go', once: true, when: { record: GO, cleared: STAGE }, lines: ['They go at first light, or when they next find some. I have packed. It is one bag. It was only ever one bag.'] },
      { id: 'f15_after_stay', once: true, when: { record: STAY, cleared: STAGE }, lines: ['They asked again, and I said no, thank you, and they HUGGED me. I do not think that anybody has told them no before.'] },
      { id: 'f15_after_own', once: true, when: { record: OWN, cleared: STAGE }, lines: ['It is warming up. I can hear it from here. No, do not ask me yet. It is such a nice feeling, not being asked.'] },
      chat('ramp', 1, ['I went up their ramp to deliver, and there is no letterbox. I asked who lives here, and they said, "everybody!"']),
      chat('job', 2, ['The bad letters say who sent them, and when, and what they mean to do about it. That is a kind of manners, I think.']),
    ],
    idle: [
      'A letter is only somebody saying where they are. It is all that any of them ever say. The rest is weather.',
      'The old dog has a puppy now, to do his barking. I pretend not to see either of them. It takes the whole morning.',
      'There is a balloon on the crane. Nobody can say how it got up there. Pim can say how.',
    ],
  },
  haven_bridgewarden: {
    groups: [
      ...greeting(TOLL, {
        lines: [
          'Your boots! I said "that is them" before you were over the hill. The river owes me a button.',
          'I am on a bill. "The Troll, In Concert." I only hum. But it does go a long way, under a bridge.',
        ],
      }, {
        lines: [
          'You may cross. Mind the drums. They have put me on a bill tonight, and left off the name. "The Troll, In Concert."',
          'I only hum. I did not know that anybody could hear it. It was between me and the arches.',
        ],
      }),
      after('They came over to say goodbye, all at once, and out of step. A bridge likes that. It is marching that it cannot bear.'),
      ...onAct(
        'troll',
        ['I am on for you, then. I will do the one that my grandmother did to the cows. It is low. You may feel it in the knees.'],
        ['They have put my humming through a machine, and it comes out cheerful. I was not being cheerful. It is about a flood.'],
      ),
      chat('asked', 1, [
        'I told them that I only ever wanted to be asked. And they said, "but that is what we are DOING!" And it was.',
        'I have thought about that all night. I cannot see what is the matter with it. There is something. It has an echo.',
      ]),
      chat('count', 2, ['Ninety of them came over my bridge tonight to see the ship, and I have counted eighty-eight back. I will wait up.']),
      ...onWren(
        ['Wren told me. I said, if you go, go by the bridge, so that I have you in the count. And then come BACK by the bridge.'],
        ['Wren is stopping. I heard her walk home over me. I did not say anything. The turnstile did.'],
        ['You told her it was hers to say. Grandmother did that with the toll, once. Nobody ever paid so well, before or since.'],
      ),
    ],
    idle: [
      'If you fall in, I will get you. If THEY fall in, I will get them. It is not that sort of river.',
      'The ducks have been up to see it. They went by my turnstile, there and back. They did not need to. They like the click.',
      { when: { record: HELD_OVER }, line: 'I asked the river which show it was with. It said "downhill". Nobody has it in writing, either.' },
      { when: { record: LEASE }, line: 'My name is still on page two. The pink lady asked if she could see it. She read it with her finger.' },
    ],
  },
  haven_gateguard: {
    groups: [
      {
        id: 'f15_paid',
        pays: 'haven_pages',
        lines: [
          'All three. There is glitter on the supper. It will not come off, and I suppose that makes it history.',
          'Here. It is a footnote. It holds up a good deal more than you would think. Nobody reads one, and that is its strength.',
        ],
      },
      ...greeting(PAGE, {
        lines: [
          'Contestant. Good. You are the one who fetches pages. I would not ask twice of just anybody.',
          'I read aloud, evenings, at the crossroads. People bring a stool. Tonight I find that I am an ACT, and am sought after.',
        ],
      }, {
        lines: [
          'Contestant. The gate is open. A man in turquoise has asked me to say "wow" to whoever comes by. I decline.',
          'I read aloud at the crossroads of an evening. There are stools. It has a sign over it tonight, with my trade on it.',
        ],
      }),
      after('So they lost, and they cheered. I have read out a great many endings, and I do not know what voice I would do that in.'),
      {
        id: 'f15_ask',
        when: { record: LEASE, favour: { haven_pages: ['open', 'met'] } },
        lines: [
          'They admired my hat. I said, "you may hold it." The LEASE is in my hat. They are backstage, making confetti.',
          'One page is the supper, one is the horses, and one is all our names. I would like it back before it is festive.',
        ],
        answers: [
          { text: 'I will get it back.', takes: 'haven_pages', to: 'f15_fetch' },
          { text: 'It would make good confetti.', to: 'f15_confetti' },
        ],
      },
      {
        id: 'f15_ask_late',
        when: { not: { record: LEASE }, favour: { haven_pages: ['open', 'met'] } },
        lines: [
          'They wanted old paper, for the confetti, and I gave them a box of it. My lease was in it. The one that we never signed.',
          'Nobody needs it. We all said so. I find that I cannot bear to have it thrown over people who are not listening.',
        ],
        answers: [
          { text: 'I will get it back.', takes: 'haven_pages', to: 'f15_fetch' },
          { text: 'It would make good confetti.', to: 'f15_confetti' },
        ],
      },
      { id: 'f15_fetch', reply: true, lines: ['It will be backstage, in the wing of that ship. There is no lock. Knock anyway. One of the two shows should.'] },
      { id: 'f15_confetti', reply: true, lines: ['It would make EXCELLENT confetti. It is laid paper. That is neither here nor there, contestant.'] },
      ...onAct(
        'crier',
        ['The crossroads are yours. I shall read what is on the page. It is what I am for. Somebody has come with a second stool.'],
        ['They have me off the script. "Say what you FEEL, Quill!" I stood there. In the end I felt the bylaws, aloud, to the end.'],
      ),
      chat('sign', 1, ['"There is nothing to sign." I said, then there is nothing to read out. They were so sorry for me. I am not over it.']),
      ...onWren(
        ['Wren goes, then. I asked them for a date of return, and they clapped. I have put "they clapped" in the book.'],
        ['Wren stays. I would have told her to, and so I kept quiet. I gave somebody advice at a signing, once.'],
        ['You said that it was hers to say. I wish somebody had stopped me with that, the day that I said "just sign it".'],
      ),
    ],
    idle: [
      'They have put me on the poster with one L. ONE. I have been out to it with a pen.',
      'He saluted me, the turquoise one. With the wrong hand, and with such joy. I had saluted back before I thought.',
      { when: { record: LEASE }, line: 'We have a lease, and it was read. It is the only reason that I sleep.' },
      { when: { record: HELD_OVER }, line: 'The rule is, "we just live here". I had it painted up. It is the shortest law that I have ever enforced.' },
    ],
  },
  haven_sexton: {
    groups: [
      {
        id: 'f15_linnet',
        once: true,
        when: { favour: { f15_linnet: 'taken' } },
        lines: [
          'Linnet? Wait. Here she is. "Linnet. Sings when she sweeps." Born, and named, and then the page is clean.',
          'I put down who comes in, and I put down who goes out, and I never knew which she was. Ask at the ship.',
        ],
      },
      ...greeting(REGISTER, {
        lines: [
          'There you are. Patience, Spot and Auntie all send their regards. One of them has just rained on me.',
          'I am ninety-four. I rang for supper tonight, and that ship said "wow". Nobody has ever said it before. So I rang again.',
        ],
      }, {
        lines: [
          'Speak up, I am ninety-four. I rang for supper just now, and the ship said "wow".',
          'In seventy-odd years nobody ever said that. So I rang again, to see. I am not proud of it.',
        ],
      }),
      after('Is it over? And who won? Everybody? Well. That is a great many people to write down.'),
      ...onAct(
        'bean',
        ['The big one is ours? Good. Stand near it, if you are poorly. It drops things on people. It was always a giving plant.'],
        ['They have hung lights on my bean. It is very handsome. I am to be buried there, and I had hoped that it would be darker.'],
      ),
      chat('bean', 1, ['I lent the beans my plot, only for now, and one of them took it to heart. You will have seen it. One can, from anywhere.']),
      chat('likes', 2, ['I like them. There, I have said it. At ninety-four you like whoever carries the chair without being asked.']),
      ...onWren(
        ['I have put Wren down as "out". Not gone. Out. There is a space left after it, and she knows what it is for.'],
        ['She is staying. I am a selfish old woman, and I am glad. I like to know who it will be that brings the bad news.'],
        ['Hers to say. Quite right. I have had my pen over her page all night, and do you know, it is rather exciting.'],
      ),
    ],
    idle: [
      'What? No, it was the ship. It says "you are all wonderful". I told it to speak for itself.',
      'The one who ruled here came to see their page. They read the whole of it. It is a habit, once you get into it.',
      'The roof is still waiting. It has been so good about it that I have thought of putting it in the book.',
    ],
  },
  haven_baker: {
    groups: [
      ...greeting(BAKING, {
        lines: [
          'It is the bad influence! Smell that? No. EXACTLY. There is no flour. My mill has gone and become an attraction.',
          'And I won, {name}. First prize. FIRST. I looked round, and they were giving one to the man who had my coat.',
        ],
      }, {
        lines: [
          'Do not ask me for bread. There is no flour. My mill has a star on it, and two shows want it for going round.',
          'I won first prize tonight. All my life I have waited. And then they gave one to the man who was holding my coat.',
        ],
      }),
      after('They loved the pie, so I said that it had a secret. They said "WOW", and never asked what. It has quite upset me.'),
      ...onAct(
        'mill',
        ['You have the mill! It only goes round, but it goes round HARD. Get somebody to stand on it, and think about his life.'],
        ['They have it playing a tune, with no grain in it. I never saw that mill work so hard at nothing. It looked so HAPPY.'],
      ),
      chat('second', 1, [
        'I have been second at everything since I was six. I know what first is worth. It is worth eleven seconds and a dragon.',
        'If everybody gets it, then what was I losing for, all those years? It was GOOD losing. I was proud of it.',
      ], {
        answers: [
          { text: 'You would have won anyway.', to: 'f15_won' },
          { text: 'Give the prize back, then.', to: 'f15_back' },
        ],
      }),
      {
        id: 'f15_won',
        reply: true,
        lines: ['I would NOT. The middle was damp. But you are a terrible liar, and that is worth more than the ribbon. Have this.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'f15_back',
        reply: true,
        lines: ['I tried. They gave me a prize for giving it back. I cannot get to the BOTTOM of these people. Here, you have one.'],
        gives: { items: { healing_potion: 1 } },
      },
      ...onWren(
        ['Wren is going. I will burn one extra, the day she would have come by. I always do one for whoever is not there.'],
        ['Wren is staying, so I still get my letters. They are all from me. I send off for things. It is nice to have them come.'],
        ['You did not tell her what to do? I told her. I told her both. I said go, and take a scarf, and do not you dare.'],
      ),
    ],
    idle: [
      'They gave my flame jet a round of applause. It has been showing off ever since. I have no eyebrows.',
      'There is still a burnt tray at the back door. You do not stop that for a ship.',
      { when: { record: LEASE }, line: 'The plum tree is taller than Pim was. It is in the lease, by name.' },
      { when: { record: HELD_OVER }, line: 'I put the plum tree in anyway. Nobody signed a thing. It has not noticed.' },
    ],
  },
  haven_hedgewitch: {
    groups: [
      ...greeting(PETITION, {
        lines: [
          'You had us read before we signed, once. So read that sign. "There is nothing to sign." I went over it for the catch.',
          'Nine times, with a candle. There is no catch in it. I have never been so uneasy in my life.',
        ],
      }, {
        lines: [
          'Careful of the hedge, it is thinking. It has been thinking about that ship ever since it came down.',
          'I have read their sign nine times, looking for the catch. There is not one. That is what is the matter with it.',
        ],
      }),
      after('Gone off happy, have they? The hedge says that they were. It says that it was like reading a clean plate.'),
      ...onAct(
        'hedge',
        ['It will read for your side. It says that you are thinking about your feet. Everybody is, it says. It finds that restful.'],
        ['It is telling fortunes for them. "You are going to have a LOVELY one!" It can do so much more than that, poor thing.'],
      ),
      chat('minds', 1, [
        'It could always read minds. It was only being polite about it. Now it has a stage, and stools, and no manners.',
        'It read the pink one. It said that there is nothing unkind in there at all. It went round twice, to be sure.',
      ]),
      ...onWren(
        ['I gave Wren a cutting. It knows the way home. That is not a saying. It does know, and it will nag.'],
        ['Wren asked the hedge as well, after you. It said that she had known since Tuesday, and that it was nice to be asked.'],
        ['You gave that girl her own mind to make up. I charge for that. It comes in a small bottle, and it is mostly water.'],
      ),
    ],
    idle: [
      'The Weather has seen a ship now, and wants to do pink. I have told it that pink is not weather. It is sulking, lightly.',
      'I do not take a balloon from a stranger. There is no reason for it. I only like to have a rule.',
      'The fog came down to look at the lights. I did not thank it. I said "evening", and left it at that.',
    ],
  },
  haven_child: {
    groups: [
      ...greeting(LIGHT, {
        lines: [
          'You believed me about a light, once. So I have kept you a place. It is a good one. You can see right up the ship.',
          'I am fourteen. Vesper has me as fourteen, and Quill has me as twelve. I added it up myself. I am having fourteen.',
        ],
      }, {
        lines: [
          'I got here at three o\'clock, so this is the best place. You can stand in it as well, if you do not talk.',
          'I am fourteen, before you ask. Quill has me down as twelve. I did the sum again, slower, and it was fourteen.',
        ],
      }),
      after('That was the BEST one. He asked if anybody wanted to come along, and I looked at my feet as hard as I could.'),
      { id: 'f15_three', once: true, when: { bill: { ours: 3 } }, lines: ['That is three for you! I am keeping score on my arm. I have only got the two arms, so do not hang about.'] },
      { id: 'f15_two', once: true, when: { bill: { theirs: 2 } }, lines: ['They have got two. They wave at me every time, and I wave back before I think. I am still for you. My HAND is not.'] },
      chat('light', 1, [
        'I saw this light first. I said that somebody was sweeping round it, and there WAS. So I went and met them.',
        'It was never for us. They were keeping it lit for somebody to find the way back down. And then all THIS came down.',
      ]),
      chat('nicer', 2, ['Theirs is nicer. Yours is better. I have watched both of them from a crane, and I have had time to think about it.']),
      chat('stone', 3, ['I am too old for rocks now. This is not a rock. It is a STONE. You can have it, I have got a better one.'], { gives: { items: { gravity_marble: 1 } } }),
      ...onWren(
        ['If Wren goes, then I get to do the post AND the button. I always wanted that. I would sooner have Wren.'],
        ['Wren is staying. I said that I did not mind either way, and then I had to go up the crane for a bit.'],
        ['You told her that it was up to her. Nobody says that to me. They say "we will see". I am FOURTEEN.'],
      ),
    ],
    idle: [
      'I left the light on for Auntie, up at Makeshift, so she can watch. She likes the bits where things go up.',
      'They have given me nine balloons. I can feel it in my shoes.',
      { when: { record: LEASE }, line: 'I am on the lease now. They had to write it in. It says "and Pim", and an arrow, and then my drawing.' },
      { when: { record: HELD_OVER }, line: 'I got to vote. It was about the well. I voted YES, and it went through, and now there is a lid.' },
    ],
  },
  haven_desk: {
    groups: [
      {
        id: 'f15_hello',
        when: { ...MET, cls: null },
        lines: [
          'You have still got no calling on you. At this time of night! I would not hurry it. I have been years at this desk.',
          'I read it, you know. The contract. All of it. It took me two winters, and I had to buy a lamp.',
        ],
        answers: [
          { text: 'And what does it say?', to: 'f15_says' },
          { text: 'Did the lady come back?', to: 'f15_lady' },
        ],
      },
      {
        id: 'f15_hello_late',
        when: { ...MET, not: { cls: null } },
        lines: [
          'It is you. There, there, and where it is glowing. I say it in my sleep now. The hens have learned to go and stand there.',
          'I read it, you know. The contract. All of it. It took me two winters. "Whereas" is only how it clears its throat.',
        ],
        answers: [
          { text: 'And what does it say?', to: 'f15_says' },
          { text: 'Did the lady come back?', to: 'f15_lady' },
        ],
      },
      {
        id: 'f15_says',
        reply: true,
        lines: [
          'What they are going to do to you, and when, and to which foot. I was angry for a week. And then I thought, they SAID.',
          'The other lot gave me a balloon. I looked all over it for the small print. It is just a balloon. That was worse.',
        ],
      },
      {
        id: 'f15_lady',
        reply: true,
        lines: [
          'She did! With the other lot. She has the same headset. She said, "oh, are you still watching it? You are SO good."',
          'So I asked her what to do about the desk. And she said, "what desk?" I have not known what to do with my hands since.',
        ],
      },
      after('They folded up very nicely. Nobody handed in a thing, as nobody had been given a thing. I had cleared a drawer for it.'),
      ...onWren(
        ['Wren had me write her a paper, so that they would have one thing with her name on. The pink lady held it to her chest.'],
        ['Wren came and sat by the desk, and said that she was staying. I nearly gave her a form. I gave her a hen to hold.'],
        ['Wren wanted to know which box is for "not decided". There is not one. So I drew one. It is the best thing on the form.'],
      ),
      chat('two', 2, ['Whoever signs for a second calling asks me if it hurts. I say that I have read it, and it does not say. That is new.']),
    ],
    idle: [
      'Whereas has had chicks. Heretofore, Notwithstanding, and one that I have not got to yet.',
      'Do read it before you sign. I can wait. I have a chair now.',
      'She is a different lady, I think. But it is the same headset.',
    ],
  },
  haven_till: {
    groups: [
      ...greeting(REGISTER, {
        lines: [
          'You are in my records. "Asked what the machines were called." I have you under "friend". I had to make the heading.',
          'No Strings have offered me a post. "You will never have to charge anybody again!" I said, "please wait."',
        ],
      }, {
        lines: [
          'Welcome. I was Till Four. I have been Turnip for longer now, by one day. I have weighed a cake for it.',
          'I have been offered a job, by the pink people. "You need never add up again!" I said, "please wait."',
        ],
      }),
      after('I have the total for tonight. Nobody owes anybody. I did it from both ends. I did not know that it could do that.'),
      chat('offer', 1, [
        'I asked them what it pays, and they said "everything!" So I entered everything, and it came to nought. I did it twice.',
        'They were so kind about it. But I LIKE adding up. It is how I know that you were here.',
      ], {
        answers: [
          { text: 'Will you take it?', to: 'f15_take' },
          { text: 'What does Oswin say?', to: 'f15_oswin' },
        ],
      }),
      {
        id: 'f15_take',
        reply: true,
        lines: ['No. I wrote them a receipt for the offer. They had never seen one. They are going to frame it. They have not got a wall.'],
      },
      {
        id: 'f15_oswin',
        reply: true,
        lines: ['That I must do as I like. And then he went and tidied the shop, for an hour. He does not know where anything goes.'],
      },
      chat('change', 2, [
        'You never came back for your change. It was eleven coppers. I have kept it warm, and there is interest on it now.',
      ], { gives: { gold: 90 } }),
      { id: 'f15_taken', once: true, when: { bill: { theirs: 1 } }, lines: ['They have had one of the places. No money changed hands. I do not know how to enter that. I have put "taken", and "?".'] },
      ...onWren(
        ['I have sold Wren a stamp for each week. I did charge her. I think that she will need to owe somebody something.'],
        ['I had Wren under "outgoings". I have moved her back. It is my favorite sum of the whole evening.'],
        ['Wren has not been entered yet. I have left a line for it. It is not like me to leave a line.'],
      ),
    ],
    idle: [
      'That comes to six. Oswin will say two, and you will say three. This is my favorite part.',
      'The ship told me that I am a winner. I asked it by how much.',
      'I say "please wait" to them, and they say "YAY". And then they do wait. It is very hard to be cross.',
    ],
  },
};

/** Somebody of an earlier visit, with what they say on this one after it. */
export function withBooked(person) {
  const words = BOOKED_WORDS[person.id];
  if (!words) return person;
  const here = (entry) => ({ ...entry, when: { floor: 15, ...entry.when } });
  const small = words.idle.map((entry) => here(typeof entry === 'string' ? { line: entry } : entry));
  return { ...person, groups: [...person.groups, ...words.groups.map(here)], idle: [...person.idle, ...small] };
}

/** The two who are only met here. */
export const BOOKED_PEOPLE = deepFreeze([
  {
    id: 'f15_sweeper',
    name: 'The Sweeper, Still At It',
    short: 'the Sweeper',
    from: 'the Far Field',
    groups: [
      {
        id: 'paid',
        pays: 'f15_linnet',
        lines: [
          'She was sweeping? After the party, with nobody asking her to? That is her. That is EXACTLY her. I taught her that.',
          'And she got down where there was a light on. Well. There is one here, now. I had better go and do the glass.',
          'This is yours. I had it put by, to give to whoever told me. I have been nineteen years saving up for that.',
        ],
      },
      {
        id: 'hello',
        when: MET,
        lines: [
          'Mind the edge, I have just done it. Yes, I know. Nineteen years I have swept this field, and there is a ship on it.',
          'I got the light off your show, when it left. It was so that somebody could find the way back down. Well. Somebody did.',
        ],
        answers: [
          { text: 'Who are you waiting for?', to: 'who' },
          { text: 'It is a very clean field.', say: ['Thank you. Nobody says. They say "ooh, a ship".'] },
        ],
      },
      {
        id: 'who',
        reply: true,
        lines: ['My sister, Linnet. She went along with them, the last time. It was a lovely evening. I was there. I never saw her so happy.'],
      },
      after('They will lift off soon, and then the whole field will want doing. Good. I would not know what to do with a clean one.'),
      {
        id: 'ask',
        when: { favour: { f15_linnet: ['open', 'met'] } },
        lines: [
          'One of them has come out by the ship, for some air. She would know, if anybody does. About Linnet.',
          'I cannot ask. I have had nineteen years to think how I would put it. I get as far as "excuse me", and then I sweep.',
        ],
        answers: [
          { text: 'I will ask about Linnet.', takes: 'f15_linnet', say: ['Ask Vesper as well, by the bell. She has a page with Linnet on it. And ask nicely, at the ship. THEY are nice.'] },
          { text: 'And if she does not know?', say: ['Then that is a thing that I would know. I would have it swept up by morning.'] },
        ],
      },
      chat('cross', 2, ['People ask am I not angry with them. They asked her, and she said yes. It was done so nicely. That is what I sweep AT.']),
      ...onWren(
        ['The girl with the post is going. I told her what I never told Linnet. Write it DOWN. Where, and what day. Anything.'],
        ['The post is staying. Then if a letter comes, there will be somebody for it to come to. I had thought about that a lot.'],
        ['You did not tell her what to do. I did not tell Linnet, either. I have been over it with a broom. I think we were right.'],
      ),
    ],
    idle: [
      'Confetti does not rake. People think that it rakes.',
      'A light wants cleaning more than it wants watching. That is most of what I know.',
      'It came down on a wood, that ship, and it said sorry to it. Linnet would have liked that.',
    ],
  },
  {
    id: 'f15_jubilee',
    name: 'Jubilee, Getting Some Air',
    short: 'Jubilee',
    from: 'No Strings',
    groups: [
      {
        id: 'linnet',
        once: true,
        when: { favour: { f15_linnet: 'taken' } },
        lines: [
          'Linnet. Linnet! She swept up, after. Nobody asks for that, there is always more confetti. She used to sing, doing it.',
          'She got down somewhere. There was a light on, and she said, "oh, somebody is up." I waved. I did not write it down.',
          'Do we write it down? We have not got a list. We always say that nobody is left out. How would we KNOW?',
        ],
      },
      {
        id: 'list',
        once: true,
        when: { favour: { f15_linnet: ['ready', 'done'] }, talked: [1] },
        lines: [
          'I have started a list. It is only first names. It is on a balloon, as we have no paper, and I have to write smaller.',
          'There are such a lot of them, {name}. They were all so happy. I am sure that they are. I would just like it to SAY.',
        ],
      },
      {
        id: 'hello',
        when: MET,
        lines: [
          'Hello! You are wonderful! I am just getting some air. It is the same as the air inside. I only like to check.',
          'I am Jubilee! I chose it. I must have had one before that. Nobody ever asked me, so I had not noticed.',
        ],
        answers: [
          { text: 'Where are you from?', to: 'from' },
          { text: 'What is the catch?', to: 'catch' },
        ],
      },
      {
        id: 'from',
        reply: true,
        lines: ['The last place! And before that, the place before. All lovely. I could not tell you one thing about them. Is that odd?'],
      },
      {
        id: 'catch',
        reply: true,
        lines: [
          'People do ask! There is not one. We looked. You come along, and it is lovely, and then it is the next place.',
          'I suppose, if you were to ask me where somebody IS. But nobody does. I would not know where to look that up.',
        ],
      },
      {
        id: 'after',
        once: true,
        when: { cleared: STAGE },
        lines: ['Did he ask you to come along? He means it. He always means it. Only, if you do, would you tell me where you get off?'],
      },
      { id: 'three', once: true, when: { bill: { ours: 3 } }, lines: ['You keep winning! We are so PLEASED for you! He says there is plenty of village. I do not think anybody has counted.'] },
      chat('voice', 1, [
        'That voice of yours is so cross! And it tells you how it ENDS. Before you have even begun. Even when it is bad.',
        'It says when, and it says who, and it says your name. I think that is the kindest thing I ever heard. Do not tell it.',
      ]),
      ...onWren(
        ['Wren is coming with us! She told me how to put her. First name, last name, and where she gets her letters. I wrote it!'],
        ['Wren said no, thank you. I did not know what comes next. So I said "all right", and it WAS all right. Did you know that?'],
        ['Wren does not know yet! I said, so what happens? She said, "we will see." It is like a show, but nobody has the script.'],
      ),
    ],
    idle: [
      'Have a balloon! Oh. I said that without meaning to. I do mean it. I just did not MEAN to.',
      'Nobody has ever once booed us. Is it awful? It sounds as if they would have to be listening.',
      'It is dark, out past the lamps, is it not? We never see that part. We bring our own.',
    ],
  },
]);

export const BOOKED_FAVOURS = deepFreeze([
  {
    id: 'f15_linnet',
    from: 'f15_sweeper',
    floor: 15,
    kind: 'visit',
    name: 'Last Seen Sweeping',
    people: ['haven_sexton', 'f15_jubilee'],
    anew: true,
    goal: 'Ask Vesper, and the one of No Strings, about Linnet',
    pay: { gold: 220, items: { phoenix_feather: 1 } },
  },
  {
    id: 'haven_pages',
    from: 'haven_gateguard',
    floor: 15,
    kind: 'bring',
    name: 'Before It Is Festive',
    thing: 'Quill\'s Three Pages',
    look: 'papers',
    room: 'key',
    goal: 'Fetch Quill\'s three pages from backstage at No Strings',
    pay: { gold: 160, gear: 'footnote' },
  },
]);

/** Where the residents are on this visit, for those who are not at their usual spot, and what they go by. */
export const BOOKED_MOVES = deepFreeze({
  haven_ostler: 'keepside_cart',
  haven_post: 'makeshift_lane',
  haven_gateguard: 'keep_gate',
  haven_baker: 'lower_well',
  haven_hedgewitch: 'field_gate',
  haven_child: 'stage_side',
});
export const BOOKED_NAMES = Object.freeze({ haven_child: 'Pim, Having Fourteen' });
/** And who is not drawn as they were. */
export const BOOKED_LOOKS = Object.freeze({ haven_child: 'f15_pim' });
/** Whoever else is met here, as HAVEN_PLACES has the ten. */
export const BOOKED_PLACES = deepFreeze({
  haven_desk: { spot: 'career_desk', where: 'by the desk of the Career Fair' },
  haven_till: { spot: 'post_counter', where: 'on the High Street where the post was' },
  f15_sweeper: { spot: 'landing_light', where: 'by the landing light' },
  f15_jubilee: { spot: 'ship_foot', where: 'at the foot of the ship, out of the light' },
});

/** One act on the bill, as it stands now. */
const billed = (act, name) => ({
  when: { act: { [act]: 'ours' } }, line: `${name}: ours.`, else: { when: { act: { [act]: 'theirs' } }, line: `${name}: "THEIRS! YAY!"`, else: `${name}: unconfirmed.` },
});

const SIGNS = [
  {
    id: 'f15_sign_bill',
    name: 'Tonight\'s Running Order',
    at: { x: 158, z: 104 },
    where: 'the east road out of Lesser Haven, before the first place',
    lines: ['TONIGHT. Eight acts, two shows, one pencil.'],
    now: [
      ['TONIGHT. Eight acts, two shows, one pencil.'],
      [billed('flock', 'FLOCK'), billed('mill', 'MILL'), billed('bean', 'BEAN')],
      [billed('hedge', 'HEDGE'), billed('troll', 'TROLL'), billed('armour', 'ARMOUR')],
      [billed('crier', 'CRIER'), billed('band', 'BAND')],
    ],
  },
  {
    id: 'f15_sign_troll',
    name: 'The Troll, Tonight',
    at: { x: 146, z: 52 },
    where: 'over the bridge, on the way to the far bank',
    lines: ['THE TROLL HUMS AT NINE. Kindly do not clap along. He loses his place, and then the river does.'],
  },
  {
    id: 'f15_sign_mill',
    name: 'The Mill',
    at: { x: 94, z: 47 },
    where: 'the road from Keepside to the mill',
    lines: ['THE MILL. It goes round. It has always gone round. The star is new.', 'Under that, in flour: "NO BREAD. ASK THEM."'],
  },
  {
    id: 'f15_sign_light_way',
    name: 'The Light Way',
    at: { x: 104, z: 151 },
    where: 'the road from Makeshift to the landing light',
    lines: ['THE LIGHT WAY. Cut by hand. If it goes dark, stand still and call out. Somebody will come, with a broom.'],
  },
  {
    id: 'f15_sign_band',
    name: 'The Bandstand',
    at: { x: 118, z: 100 },
    where: 'the west road, by the band',
    lines: ['BANDSTAND. Nineteen drums. If you have a flute with you, then you are the tune.'],
  },
  {
    id: 'f15_sign_flock',
    name: 'Quiet, Please: Sheep',
    at: { x: 186, z: 112 },
    where: 'the fields road, below the flock',
    lines: ['SHEEP REHEARSING. Please do not count them. We have lost two shepherds that way.'],
  },
  {
    id: 'f15_sign_bean',
    name: 'Bean, and Armour',
    at: { x: 66, z: 95 },
    where: 'the road between the bean and the armour',
    lines: ['NORTH: one bean. It is as big as that. SOUTH: armour, with nobody in it. Do not ask it to dance. It will.'],
  },
  {
    id: 'f15_sign_next',
    name: 'What Happens Next?',
    at: { x: 160, z: 156 },
    where: 'beside the stage of No Strings',
    lines: ['WHAT HAPPENS NEXT? More! And after that? You are so sweet to ask.'],
    now: [[{
      when: { cleared: STAGE },
      line: 'WHAT HAPPENS NEXT? The next place! Under it, new, and very small: "Where?"',
      else: 'WHAT HAPPENS NEXT? More! And after that? You are so sweet to ask.',
    }]],
  },
];

/** Signs for the floor's map to put up, beside those it has of its own: each is whole but for the mark it is at. By id. */
export const BOOKED_SIGNS = deepFreeze(Object.fromEntries(SIGNS.map(({ at, where, ...sign }) => [sign.id, { kind: 'sign', post: true, ...sign }])));
/** Which of the map's SIGN_SPOTS the words of each are about, and why. */
export const BOOKED_SIGN_SPOTS = deepFreeze(Object.fromEntries(SIGNS.map(({ id, at, where }) => [id, { ...at, where }])));
