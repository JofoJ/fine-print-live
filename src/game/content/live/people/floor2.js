// The people of Floor 2, the ship. The words of a group are explained at the top of talk.js.
//
// Who they are to each other:
//   The Winner has been aboard nine years and only wants to know when it lands.
//   The Captain's Intercom says "shortly". It has never known how to stop saying it.
//   The First Mate steers by memory, and has begun to wonder about the wheel.
//   The Stowaway eats the chocolates off the Winner's pillow, and is ashamed of it.
//   The Lobster was on the Head Waiter's menu until the Inspector issued it a certificate.
//   The Steward folds towels. The Pianist knows one song, and the machines know forty.
// The Winner, the Stowaway and the Lobster end up in the Interior Stateroom, if they can.

import { deepFreeze } from '../../../../core/freeze.js';

const BRIDGE = 'The Bridge';
const POOL = 'Adult Swim';

export const FLOOR2_PEOPLE = deepFreeze([
  {
    id: 'f2_greeter',
    name: 'The Automatic Door',
    fixed: true,
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'WELCOME! I sensed you from four whole steps away! It is the best part of my day!',
          'Something out there is frozen AND awake! Do not offer it a hug! Offer it FIRE!',
        ],
        answers: [
          { text: 'How are you, Door?', to: 'asked' },
          { text: 'Goodbye.', say: ['GOODBYE! I will be right here! I am bolted to the floor!'] },
        ],
      },
      {
        id: 'asked',
        reply: true,
        lines: [
          'How am... I. Nobody has. I am a DOOR! I am very open! That is a joke I have been saving for nine years!',
          'I would like to see where people GO, sometimes. Only ever get the start of it. Sorry! WELCOME!',
        ],
        writes: 'told:door',
      },
      {
        id: 'unsensed',
        once: true,
        when: { race: ['overdue_ghost', 'stock_model'] },
        lines: ['You came through and I did not FEEL it! No, it is fine! I opened anyway! I am choosing to believe in you!'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['You came BACK! Nobody has ever gone out and come IN again! So that is where people go! They go and they COME BACK!'],
        gives: { gold: 20 },
      },
      {
        id: 'dining',
        once: true,
        when: { cleared: 'The Dining Room' },
        lines: ['The people with the trays have stopped coming at me! I had been opening for them! I did not KNOW!'],
      },
      { id: 'hurt', once: true, when: { healthBelow: 0.4 }, lines: ['You are leaning on me! You can lean! I will not open! I am holding very STILL!'] },
    ],
    idle: [
      'WELCOME! AGAIN! It is just as good!',
      'I am closing now! Only a bit! Just to do the opening again!',
      'The piano man walks past me on purpose! I think we have a THING!',
      { when: { record: 'f2:told:door' }, line: 'I am very open! Ha! Still good!' },
    ],
  },
  {
    id: 'f2_pianist',
    name: 'The Lounge Pianist',
    short: 'the Pianist',
    groups: [
      {
        id: 'paid',
        pays: 'f2_quiet',
        lines: [
          'Listen. No, listen. That is what a room sounds like. I had forgotten there was an underneath.',
          'I know a second song. I wrote it. I have never once been able to hear if it was any good.',
          'It is only gold. The song I will play you when I can do it without my face going.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'They hired me for the crossing. One set, two hours. I am on my nine-thousandth encore.',
          'I know one song. The machines know forty, all at once, and in every one of them somebody is leaving somebody.',
        ],
        answers: [
          { text: 'I could switch them off.', takes: 'f2_quiet', say: [
            'Three of them. Two in the theater, one by the pool bar. Something blunt. They skip, and then they stop.',
          ] },
          { text: 'Play me the one you know.', to: 'song' },
          { text: 'I like karaoke.', say: ['Everybody does, for four minutes.'] },
        ],
      },
      {
        id: 'song',
        reply: true,
        lines: ['...That is it. It goes up at the end because I ran out of piano. People take it for hope.'],
      },
      {
        id: 'ask',
        when: { favour: { f2_quiet: ['open', 'met'] } },
        lines: ['Three karaoke machines. I am not asking for revenge. I am asking for a rest, in the musical sense.'],
        answers: [
          { text: 'Consider it done.', takes: 'f2_quiet', say: ['Two in the theater, one by the pool bar. Do not let them get to the chorus.'] },
          { text: 'Maybe later.', say: ['Later is my whole repertoire.'] },
        ],
      },
      {
        id: 'bard',
        once: true,
        when: { cls: ['roadie', 'grief_counselor'] },
        lines: ['You are in the trade. I can tell by how you stand near things that are loud. Union rules: you hum, I pretend not to.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['The Director is gone? She used to stand behind me and clap on one and three. I have dreamed about it.'],
      },
    ],
    idle: [
      { when: { not: { favour: { f2_quiet: 'done' } } }, line: 'If you want it slower, I can play it slower. I cannot play it over.' },
      { when: { favour: { f2_quiet: 'done' } }, line: 'I am working on the bridge. The musical kind. The other one has a boss on it.' },
      'That door has been trying to catch my eye. I do not know which part of it is the eye.',
    ],
  },
  {
    id: 'f2_stage_manager',
    name: 'The Stage Manager',
    short: 'the Stage Manager',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'You are early. Or it is nine years late. I have stopped calling the half.',
          'The audience is out there. It is always out there. The seats are only for show.',
          'The machines know forty songs. Hit one with something blunt and it skips to the end.',
        ],
        answers: [
          { text: 'What is the show about?', to: 'about' },
          { text: 'Who is watching?', to: 'watching' },
        ],
      },
      { id: 'about', reply: true, lines: ['It was a musical about a lighthouse. Then a sponsor asked for conflict. Now it is about whoever comes in.'] },
      {
        id: 'watching',
        reply: true,
        lines: [
          'Something bored, with a great many eyes. I have run shows for worse. You learn to play to the ones who came alone.',
        ],
      },
      {
        id: 'theater',
        once: true,
        when: { cleared: 'The Theater' },
        lines: [
          'House lights. HOUSE LIGHTS. Do you know how long I have waited to say that and have them stay up?',
          'That was a finish. You hit your light and you did not look at it. I gave the audience a bow on your behalf.',
        ],
        gives: { gold: 20 },
      },
      {
        id: 'illusion',
        once: true,
        when: { cls: ['rodeo_clown', 'roadie', 'process_server'] },
        lines: ['Somebody with stagecraft. Good. Your left side is your good side. Your exit needs work. Everybody\'s does.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['Strike the Cruise Director. I have been waiting to write that in the book. Look. I used the good pen.'],
      },
    ],
    idle: [
      'Quiet in the wings, please. That includes the wings.',
      'If you die, do it downstage. I will not have it said that I let somebody be upstaged by a towel.',
      'There is an anchor along the deck, with bulbs in it. Another one lights whenever you win a room. I approve.',
      { when: { cleared: 'The Theater' }, line: 'I have let the lighthouse people go home. One of them lived here. He is just sitting down.' },
    ],
  },
  {
    id: 'f2_head_waiter',
    name: 'The Head Waiter',
    short: 'the Head Waiter',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0], not: { cleared: 'The Dining Room' } },
        lines: [
          'There is a seating at six, a seating at eight, and a seating nobody has left. Yours is the third.',
          'The bread is decorative. The guests who tested this have been very quiet since.',
        ],
        answers: [
          { text: 'What is good tonight?', to: 'menu' },
          { text: 'Who are you hiding from?', to: 'hiding' },
        ],
      },
      { id: 'hello_late', when: { talked: [0, 0] }, lines: ['You cleared my dining room. Every table at once. I have not seen service like it since I was a boy with a tray.'] },
      {
        id: 'menu',
        reply: true,
        lines: ['The lobster was good. Then the lobster obtained paperwork. Now there is soup, and the soup knows what it did.'],
      },
      {
        id: 'hiding',
        reply: true,
        lines: ['A head waiter does not hide. He stands somewhere discreet until the staff have stopped eating the guests.'],
      },
      {
        id: 'lobster',
        once: true,
        when: { record: 'f2:met:lobster' },
        lines: [
          'You have met it. Does it... speak of me? I named it, you know. One should not name them. I had a quiet month.',
          'Tell it the tank is still its tank. I change the water. A person needs something to do at eight.',
        ],
        writes: 'told:tank',
      },
      {
        id: 'cook',
        once: true,
        when: { cls: 'line_cook' },
        lines: ['A cook. Thank heaven. No, do not tell me what you can do with a stapler. Let me have this.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['The Captain\'s table is free. I have never seated anybody at it. Would you care to? Just a minute. I have the cloth here.'],
        gives: { items: { fruit_basket: 1 } },
      },
    ],
    idle: [
      'Elbows, contestant.',
      { when: { not: { cleared: 'The Dining Room' } }, line: 'If one of them offers you an appetizer, it is not an offer.' },
      { when: { cleared: 'The Dining Room' }, line: 'I have laid forty places. It is a habit. One of them is yours, by the porthole that is only painted on.' },
    ],
  },
  {
    id: 'f2_inspector',
    name: 'The Health Inspector',
    short: 'the Inspector',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Four thousand and eleven violations. I came aboard for an hour. They cannot legally sail until I sign, so I have not.',
          'Grease burns, contestant. That is a violation, and in your position I would also call it a strategy.',
        ],
        answers: [
          { text: 'You stopped the ship?', to: 'stopped' },
          { text: 'You could just sign it.', to: 'sign' },
        ],
      },
      { id: 'stopped', reply: true, lines: ['I had thought so. Then I looked out of a porthole and it was painted. I have written that up as well.'] },
      { id: 'sign', reply: true, lines: ['People have offered me money. People have offered me soup. My mother cleaned kitchens. I will sign when it is CLEAN.'] },
      {
        id: 'galley',
        once: true,
        when: { cleared: 'The Galley' },
        lines: [
          'You extinguished the midnight buffet. I ran a finger along the counter. It came back as a finger.',
          'I am awarding a pass. To one room. I have not used this stamp before. I have been carrying it like a photograph.',
        ],
        gives: { items: { decon_mist: 1 }, gold: 15 },
      },
      {
        id: 'gates',
        once: true,
        when: { cleared: 'Deck 1, Cabins' },
        lines: ['The crew gates have opened. They were shut for safety. I asked whose, and they said they would get back to me.'],
      },
      {
        id: 'ines',
        once: true,
        when: { record: 'f1:favour:ines_headcount:done' },
        lines: ['There is a letter about you, from an Ines, fire warden. It says only "Walks briskly. Counts people." High praise.'],
      },
      {
        id: 'goblin',
        once: true,
        when: { race: ['bog_goblin', 'mallrat', 'trenchcoat_bees'] },
        lines: ['I am going to be professional about this. You may enter the galley. You may be the cleanest thing in it.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['Four thousand and ten. I struck out "Cruise Director, unsanitary enthusiasm". It is a start. It is a very good start.'],
      },
    ],
    idle: [
      'The carving blade has been left running. So has the carver. I have noted both.',
      'Do not touch the ice sculpture. It touched me first, and I have it in writing.',
      'The gulls are up to code. They are the only ones aboard who are. I have told them so.',
      { when: { record: 'f2:met:lobster' }, line: 'The lobster is a registered comfort animal. Whose comfort was left blank. It was mine.' },
    ],
  },
  {
    id: 'f2_lobster',
    name: 'A Lobster, Reprieved',
    short: 'the Lobster',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Easy. I have a certificate. It is laminated. Read it before you do anything with butter.',
          'I was Table Nine, eight o\'clock. The Inspector asked me my name. Nobody had. I did not have one, so I said "Appeal".',
        ],
        writes: 'met:lobster',
        answers: [
          { text: 'Pleased to meet you, Appeal.', to: 'pleased' },
          { text: 'You are out of water.', to: 'water' },
        ],
      },
      {
        id: 'pleased',
        reply: true,
        lines: ['Look at that. It works. You say it and I look round. Have a thing off the shelf. I am not tall, I only know where it is.'],
        gives: { items: { slushie: 1 } },
      },
      { id: 'water', reply: true, lines: ['I am a contestant\'s dinner with a legal opinion. I am holding my breath and hoping it catches on.'] },
      {
        id: 'tank',
        once: true,
        when: { record: 'f2:told:tank' },
        lines: ['He changes the WATER? He never said. He used to stand there at night and tell me about the soup. I took it for a threat.'],
      },
      {
        id: 'moved',
        once: true,
        when: { moved: true },
        lines: ['Dry land, more or less. I walked here myself. Sideways, and with witnesses. The one from the laundry held the door.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['The Director had me down for a themed evening. I had seen the poster. I was not in it. My arm was.'],
      },
    ],
    idle: [
      'I am told I was market price. I would like to know what the market was thinking.',
      'This claw is for crushing. This one is for paperwork.',
      { when: { moved: true }, line: 'They gave me a bed. I am under it. It is the best bed I have ever been under.' },
    ],
    moves: [{ when: { cleared: 'The Galley' }, to: { room: 'safe', x: 2, z: 3, facing: 0.6 } }],
  },
  {
    id: 'f2_winner',
    name: 'The Winner, Cabin 14',
    short: 'the Winner',
    groups: [
      {
        id: 'paid',
        pays: 'f2_postcard',
        lines: [
          'It said that? "I do not know." In those words? Nine years, and that is the first thing it has told me that I believe.',
          'Well then. If nobody knows, I need not pack. I need not have been packed ALL THIS TIME.',
          'Have this. It was for the taxi home. Go on. I am going to put my things in the drawers.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Congratulations. That is what they said to me. I bought one ticket, at a church fete. I wanted the lamp.',
          'First prize was a cruise for life. I laughed. You do laugh. Nine years I have been first prize.',
        ],
        answers: [
          { text: 'I could ask when we land.', to: 'ask' },
          { text: 'Who got the lamp?', to: 'lamp' },
        ],
      },
      { id: 'lamp', reply: true, lines: ['Pauline. She does not even read. I have written her four hundred postcards and I mention it in every one.'] },
      {
        id: 'ask',
        when: { favour: { f2_postcard: 'open' } },
        lines: ['There is a speaker outside the Bridge. It says "shortly". Ask it when we land. Ask as if you were owed an answer.'],
        answers: [
          { text: 'I will ask it.', takes: 'f2_postcard', say: ['Tell it Cabin 14. Tell it I have been very patient, and that I am about to stop.'] },
          { text: 'I have my own problems.', say: ['Of course you do, dear. You are bleeding on a prize.'] },
        ],
      },
      {
        id: 'moved',
        once: true,
        when: { moved: true },
        lines: ['A man from the laundry has handed me nine years of pillow chocolates, in a sock. I have decided to be charmed.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['She used to announce my birthday. Every day. I never had the heart to say. I am either sixty-one or three thousand.'],
      },
      {
        id: 'working',
        once: true,
        when: { favour: { f2_postcard: 'taken' } },
        lines: ['The speaker is in the passage aft, by the Bridge door. It crackles when it is lying. It crackles a good deal.'],
      },
    ],
    idle: [
      'The view is a painting. It is quite a good painting. They change the gull.',
      'Second prize was a ham. I think about the ham.',
      { when: { favour: { f2_postcard: 'done' } }, line: 'I have put my cardigans in a DRAWER. I live here. It is very different from being stuck here.' },
    ],
    moves: [{ when: { cleared: 'Deck 1, Cabins' }, to: { room: 'safe', x: 4, z: 7, facing: 0.5 } }],
  },
  {
    id: 'f2_stowaway',
    name: 'The Stowaway',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'You did not see me. I am a pile of towels. The good kind, that lies still.',
          'Everybody aboard signed something. I climbed in through the laundry. Nobody has ANYTHING on me. It is a great feeling.',
          'I was only going as far as the next port.',
        ],
        answers: [
          { text: 'You never signed? At all?', to: 'unsigned' },
          { text: 'What do you eat?', to: 'eat' },
        ],
      },
      {
        id: 'unsigned',
        reply: true,
        lines: ['Not so much as a towel slip. If you ever need somebody who is not a party to it, whatever it is, come and find me.'],
      },
      {
        id: 'eat',
        reply: true,
        lines: ['A lady in Cabin 14 never eats her pillow chocolate. I have been taking it. I keep a tally. I keep the wrappers.'],
      },
      {
        id: 'moved',
        once: true,
        when: { moved: true, record: 'f2:cleared:deck_1_cabins' },
        lines: [
          'She was HERE. The chocolate lady. I gave it all back. She laughed so much that she had to hold on to the bunk.',
          'We are playing cards later. I have not been expected anywhere in nine years.',
        ],
        gives: { items: { smoke_pellet: 1 } },
      },
      {
        id: 'swan',
        once: true,
        when: { favour: { f2_swan: ['taken', 'ready', 'done'] } },
        lines: ['The first swan? It lived on the top shelf. It never bit anybody. I used to say good night to it.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['They will want to know who was aboard. You say one lobster, one lady, and some towels. Thank you.'],
      },
    ],
    idle: [
      'Towels. Just towels, talking.',
      'I know every vent on this ship. None of them goes outside. I have stopped saying so to the vents.',
      { when: { moved: true }, line: 'I slept in a bed and I kept one eye open. The bed was fine. It is the eye that needs time.' },
    ],
    moves: [{ when: { cleared: 'The Laundry' }, to: { room: 'safe', x: 8, z: 3, facing: 0 } }],
  },
  {
    id: 'f2_steward',
    name: 'The Cabin Steward',
    short: 'the Steward',
    groups: [
      {
        id: 'paid',
        pays: 'f2_swan',
        lines: [
          'You found her. Sorry. Hello. Hello, you. Oh, look, she still has her neck.',
          'She was the first one. I was nice about her. I think I got quicker after that, and less nice, and they noticed.',
          'Would you take her? She should see somewhere. She does not bite. She leans, a bit. It is a compliment.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          "Hi, sorry, don't mind the towels. I folded them into animals, to be nice, and they took it badly.",
          'You can sleep here. The cot is made. I did the corners. You do not have to say anything about the corners.',
        ],
        answers: [
          { text: 'Good corners.', to: 'corners' },
          { text: 'Why did they go bad?', to: 'why' },
        ],
      },
      { id: 'corners', reply: true, lines: ['Oh. Thank you. Sorry. I am going to go and stand by the wall for a second. Thank you.'] },
      {
        id: 'why',
        when: { favour: { f2_swan: ['open', 'met'] } },
        lines: [
          'I did four hundred a night. By the end I was not folding them, I was just finishing them. You can feel that, I think.',
          "The first one was a swan. She's still in the laundry, on the top shelf. If she's all right, maybe I could be, sort of.",
        ],
        answers: [
          { text: 'I will fetch the swan.', takes: 'f2_swan', say: ["Really? The laundry is occupied, sort of. Knock first. It doesn't help, but it's polite."] },
          { text: 'It is a towel.', say: ['Yes. No, yes. Sorry. That is what I tell the others.'] },
        ],
      },
      {
        id: 'full',
        once: true,
        when: { cleared: ['The Galley', 'The Laundry', 'Deck 1, Cabins'] },
        lines: ['There are three guests in here. One is under the bed, and it is a lobster, and it said good morning. I am so happy.'],
      },
      {
        id: 'dot',
        once: true,
        when: { record: 'f1:cleared:the_corner_office' },
        lines: ['There was a note with the linens. From a Dot. "This one reads the signs. Give them the good pillow." So I have.'],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.5 },
        lines: ['You are hurt. Sorry. I have this, it is for guests, you are a guest. Please hold it on there, and please sit.'],
        gives: { items: { recovery_gel: 1 } },
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['She is gone? She used to grade our smiles. Mine was a six. I did not mind the six. I minded the clipboard.'],
      },
    ],
    idle: [
      'Sorry. No, nothing. I just say it.',
      { when: { cleared: 'Deck 1, Cabins' }, line: 'There are crew out on the deck below again. I waved. One of them waved back. Sorry. I had to tell somebody.' },
      'If one of them is hanging from a hook, do not make eye contact. They have googly ones.',
      { when: { favour: { f2_swan: 'done' } }, line: 'I made a very small elephant today. I took an hour. He is asleep on the shelf.' },
    ],
  },
  {
    id: 'f2_first_mate',
    name: 'First Mate, Acting',
    short: 'the First Mate',
    groups: [
      {
        id: 'hello',
        when: { talked: [0, 0], not: { cleared: BRIDGE } },
        lines: [
          'Mind the deck, it is on a heading. I have us at about fourteen knots. I have us at about everything.',
          'They locked me off the Bridge in the second year. I have been steering from out here. In my head. It is tiring.',
        ],
        answers: [
          { text: 'Where are we?', to: 'where' },
          { text: 'Where is the Captain?', to: 'captain' },
        ],
      },
      { id: 'hello_late', when: { talked: [0, 0] }, lines: ['You have been on the Bridge. I have only one question, and I want you to take your time with it. The wheel.'], answers: [
        { text: 'It is not attached to anything.', to: 'wheel' },
        { text: 'It is a very nice wheel.', to: 'wheel_nice' },
      ] },
      {
        id: 'where',
        reply: true,
        lines: ['Same gull, every morning, off the port side. Either it is following us or we are not doing what I think we are doing.'],
      },
      {
        id: 'captain',
        reply: true,
        lines: ['I have served under him nine years and never seen him. A voice. Good voice. I would follow that voice into the sea.'],
      },
      { id: 'wheel', reply: true, lines: ['No. I had wondered. Nine years, and it never once pulled back. A ship pulls. Ha. Well. Hard to port, then.'] },
      { id: 'wheel_nice', reply: true, lines: ['You are kind. That is the way you say it when it is not attached to anything.'] },
      {
        id: 'pool',
        once: true,
        when: { cleared: POOL, not: { cleared: BRIDGE } },
        lines: [
          'You have the invitation off the Lifeguard. That opens the Bridge. The Director smiles before she hits. Watch the smile.',
          'Harsh words slide off her. A sharp edge does not. And bank your gold first. She calls it a gratuity.',
        ],
      },
      {
        id: 'after',
        once: true,
        when: { cleared: BRIDGE },
        lines: ['The Bridge is open. I have been standing in the doorway. I thought I would run in. I find I would like to knock.'],
      },
      {
        id: 'tide',
        once: true,
        when: { cls: 'lifeguard' },
        lines: ['A Tidecaller. Would you give it a push? Just a small sea. I would like to know if the floor notices.'],
      },
    ],
    idle: [
      { when: { not: { cleared: BRIDGE } }, line: 'Steady. Steady. ...That was me, not you.' },
      'I look through that telescope every morning. It is very good on the rail. The rail is in excellent condition.',
      'Our anchor is up on the promenade, with light bulbs in it. I did ask what was holding us, in that case.',
      { when: { not: { cleared: BRIDGE } }, line: 'No running by the pool. The Lifeguard does not blow the whistle to warn you. It is to start himself off.' },
      { when: { cleared: BRIDGE }, line: 'I am going to learn to swim. It seems the least a sailor could do.' },
    ],
  },
  {
    id: 'f2_intercom',
    name: "The Captain's Intercom",
    short: 'the Intercom',
    fixed: true,
    groups: [
      {
        id: 'cabin_14',
        once: true,
        when: { favour: { f2_postcard: 'taken' } },
        lines: [
          'KRRK. Cabin 14 asks when we land. We land shortly. We land shor... KRRK.',
          'She has asked every week, and I have said shortly every week, because she sounded so pleased the first time.',
          'I do not know. Would you tell her that? I do not know. That is the Captain speaking. KRRK.',
        ],
        writes: 'told:captain',
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'KRRK. This is not the Captain. The Captain is unavailable, and has been since we left port. KRRK.',
          "KRRK. Anybody seated at the Captain's table should bank their gold first. KRRK.",
        ],
        answers: [
          { text: 'You sound like a Captain.', to: 'sounds' },
          { text: 'Is anybody steering?', to: 'steering' },
        ],
      },
      { id: 'sounds', reply: true, lines: ['KRRK. That is a very common voice. I got it from a very common throat. Please move along. KRRK.'] },
      {
        id: 'steering',
        reply: true,
        lines: ['KRRK. The First Mate is steering. He does it from the corridor. I have never had the heart. KRRK.'],
      },
      {
        id: 'bridge',
        once: true,
        when: { cleared: BRIDGE },
        lines: [
          'KRRK. She put me in here. Said guests like a voice and are put off by a man. That was before the first dinner.',
          'I can see the whole Bridge from in here. I am going to ask the First Mate in, to steer. He has earned a go. KRRK.',
        ],
        gives: { gold: 30 },
      },
      {
        id: 'stairs',
        once: true,
        when: { cleared: POOL, not: { cleared: BRIDGE } },
        lines: ['KRRK. The crew stairs are now open. They come out by the anchor. Guests may use them. I have just decided that. KRRK.'],
      },
      {
        id: 'electric',
        once: true,
        when: { cls: ['electrician', 'forklift_operator'], not: { cleared: BRIDGE } },
        lines: ['KRRK. You know about wiring. Behind this panel you would find a chair, and a sandwich. Please do not look. KRRK.'],
      },
    ],
    idle: [
      'KRRK. The weather is fine. It has been painted fine. KRRK.',
      'KRRK. Guests are reminded. KRRK.',
      { when: { record: 'f2:told:captain' }, line: 'KRRK. I said "I do not know" to three more people today. It gets easier. It is quite addictive. KRRK.' },
    ],
  },
]);

export const FLOOR2_FAVOURS = deepFreeze([
  {
    id: 'f2_quiet',
    from: 'f2_pianist',
    floor: 2,
    kind: 'beat',
    name: 'A Rest, Musically',
    monster: 'neon_sign',
    count: 3,
    pay: { gold: 60, items: { pocket_storm: 1 } },
  },
  {
    id: 'f2_swan',
    from: 'f2_steward',
    floor: 2,
    kind: 'bring',
    name: 'The First Swan',
    thing: 'The First Swan',
    look: 'swan',
    room: 'The Laundry',
    goal: 'Fetch the first swan from the Laundry',
    pay: { gold: 25, gear: 'loyal_swan' },
  },
  {
    id: 'f2_postcard',
    from: 'f2_winner',
    floor: 2,
    kind: 'visit',
    name: 'Shortly',
    people: ['f2_intercom'],
    anew: true,
    goal: "Ask the Captain's Intercom when it lands",
    pay: { gold: 45, items: { phoenix_feather: 1 } },
  },
]);
