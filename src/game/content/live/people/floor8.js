// The people of Floor 8, backstage. The words of a group are explained at the top of talk.js.
//
// Who they are to each other:
//   The Doorkeeper writes down everybody who comes in. Nobody has ever signed the page for going out.
//   The Fly Hand lets the floors down on ropes, and misses the weights he used to do it with.
//   The Prompter knows what everybody says next, or did until her book went through the floor.
//   The Set Painter once painted a door so well that somebody left by it.
//   The Dresser keeps the costumes that went on without anybody in them.
// Each has something in a part of the floor that nobody has to go to.

import { deepFreeze } from '../../../../core/freeze.js';

const WARDROBE = 'The Wardrobe';
const DOCK = 'The Scene Dock';
const TRAPS = 'The Trap Room';
const LAST_ROOM = 'The Wrong Side of the Set';

export const FLOOR8_PEOPLE = deepFreeze([
  {
    id: 'f8_doorkeeper',
    name: 'The Doorkeeper',
    groups: [
      {
        id: 'paid',
        pays: 'f8_sign_out',
        lines: [
          'Four names. Look at that. The Prompter has written hers very small, and then corrected it.',
          'Not one of them has gone. That is all right. It is a different thing, staying, once there is a page for the other thing.',
          'Now, this was in lost property. It should be with somebody who is on their way somewhere.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'Name? Never mind, {name}, I have it. Everybody comes in past me, and I write each of them down.',
          'There is a page for going out, as well. It is a lovely page. It is very clean.',
        ],
        answers: [
          { text: 'Has nobody ever left?', to: 'nobody_left' },
          { text: 'What is this place?', to: 'place' },
        ],
      },
      {
        id: 'place',
        reply: true,
        lines: [
          'The back of all the others, dear. Everything that has ever tried to kill you was carried out through here by two people.',
          'The key is the long way round, by the props and the tower. The short way has a door on it that thinks for itself.',
        ],
      },
      {
        id: 'nobody_left',
        when: { favour: { f8_sign_out: ['open', 'met'] } },
        lines: [
          'They come in to help for the one show. Then there is another show. Four of them are in tonight.',
          'If each of them signed the page, they could go home any night they liked. They have only got to be asked.',
        ],
        answers: [
          { text: 'I will ask them.', takes: 'f8_sign_out', say: [
            'Three are out at the crossing. The Dresser is in the green room, past the rehearsal. Refuse the portrait.',
          ] },
          { text: 'And you?', say: ['I am the door, dear. Near enough.'] },
        ],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.4 },
        lines: ['Sit. That is not advice, that is a chair. And drink this. It was left for somebody who went on without it.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'greeter',
        once: true,
        when: { record: 'f2:told:door' },
        lines: ['There is a door on the second floor who sends me a card every year. It says WELCOME. I have kept all of them.'],
      },
      {
        id: 'last_room',
        once: true,
        when: { cleared: LAST_ROOM },
        lines: ['He is down? He signed in before I did. I will leave his page where it is. I would not know what to write on it.'],
      },
    ],
    idle: [
      'Mind the step. There is no step. It keeps people careful.',
      'I can hear the whole building from here. Tonight it is mostly you.',
      { when: { favour: { f8_sign_out: 'done' } }, line: 'Somebody has put "back soon" beside their name. I do not mind telling you that I had to sit down.' },
    ],
  },
  {
    id: 'f8_fly_hand',
    name: 'The Fly Hand',
    groups: [
      {
        id: 'paid',
        pays: 'f8_weights',
        lines: [
          "Quiet up there. You hear that? That's rope, just being rope.",
          "I'll hang new ones, and I'll be kinder. I counted the old ones out loud every night and never once asked how they were.",
          'Take this. It comes down where you tell it to. I found that very soothing, for a while.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          "I drop the floors in. All of them. You ever feel one wobble as you landed? That's me, waving.",
          "Weights come down where you were. So be somewhere you weren't, then go back and hit it.",
        ],
        answers: [
          { text: 'I felt it. Thank you.', to: 'wave' },
          { text: 'Why are the weights angry?', to: 'weights' },
        ],
      },
      {
        id: 'wave',
        reply: true,
        lines: ["You did? Nobody's ever said. Right. I'll do a bigger one for the next floor, then. Hold on to something."],
      },
      {
        id: 'signs',
        once: true,
        when: { talked: [1], favour: { f8_sign_out: ['taken', 'ready'] } },
        lines: ["Going out? I've only ever done coming down. Go on, give it here. Is that how you spell Hand?"],
      },
      {
        id: 'weights',
        when: { favour: { f8_weights: ['open', 'met'] } },
        lines: [
          "They were good weights. Every one of them held something up. Then one night I pulled, and they pulled back.",
          "Now they hang about in the dark and drop on people. I can't go up and look at them. I'd want to say sorry.",
        ],
        answers: [
          { text: 'I will bring them down.', takes: 'f8_weights', say: [
            "Four ought to do it. Two in the tower, two by the big drum. Wait for the thud. After the thud it's you.",
          ] },
          { text: 'Have you tried talking to them?', say: ["I have. They're weights."] },
        ],
      },
      {
        id: 'castle',
        once: true,
        when: { record: 'f6:beat:chairdragon' },
        lines: ["You did for the dragon in the castle? I flew that castle in. The moat came down last, in one go. I still hear it."],
      },
      {
        id: 'last_room',
        once: true,
        when: { cleared: LAST_ROOM },
        lines: ["You've stopped the counting. I didn't know I could hear it until it wasn't there. Have to do my own numbers now."],
      },
    ],
    idle: [
      "Don't stand there. No, there's fine. It was fine before, too. I just like to say it.",
      "Rope's the only honest thing in the building. It's holding, or it isn't.",
      { when: { favour: { f8_weights: 'done' } }, line: "I've named the first of the new ones. She's called Up." },
    ],
  },
  {
    id: 'f8_prompter',
    name: 'The Prompter',
    groups: [
      {
        id: 'paid',
        pays: 'f8_prompt_book',
        lines: [
          "That's my hand, in the margins. Let me find your place. Oh, there you are. You're doing very well.",
          "It's blank after him, you know. I used to think somebody had torn the end out. I think they hadn't got to it.",
          "There. I've put a line in for you. You'll know it when you need it. Nobody ever does, but it's nice to say.",
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          "I've whispered to every contestant we've had. Mostly it's \"behind you\".",
          'That curtain out there is iron, and only at the front. Go round. Better yet, let the floor go round.',
        ],
        answers: [
          { text: 'What happens next?', to: 'book' },
          { text: 'That was you?', to: 'voice' },
        ],
      },
      {
        id: 'voice',
        reply: true,
        lines: ["It was. You were very good about it. One man on the ship said \"behind YOU\" back to me, and he was right."],
      },
      {
        id: 'signs',
        once: true,
        when: { talked: [1], favour: { f8_sign_out: ['taken', 'ready'] } },
        lines: ["Sign out. That's not in the book. I'd have remembered. Well, I'll pencil it in, very small."],
      },
      {
        id: 'book',
        when: { favour: { f8_prompt_book: ['open', 'met'] } },
        lines: [
          "I don't know. I always know. I had the book, with everything that anybody says in it, and I put it down for one second.",
          "There was a hatch under it, and then there wasn't. It'll be in the Trap Room, in the dark, with the rest of them.",
        ],
        answers: [
          { text: 'I will fetch the book.', takes: 'f8_prompt_book', say: [
            "It's red, and it has your name in it. Don't read ahead. People walk into things.",
          ] },
          { text: 'You could make something up.', say: ['...', '...Line?'] },
        ],
      },
      {
        id: 'last_room',
        once: true,
        when: { cleared: LAST_ROOM },
        lines: ["That was his cue to stand down, and he took it. First time in all these years. I nearly clapped. I'm not supposed to."],
      },
    ],
    idle: [
      'Behind you. Sorry. Habit. There is nothing behind you. There was.',
      "You're on. You've been on since you came in, dear.",
      { when: { favour: { f8_prompt_book: 'done' } }, line: "You said that last time, too. It's here. Page four hundred. You say it beautifully." },
    ],
  },
  {
    id: 'f8_set_painter',
    name: 'The Set Painter',
    groups: [
      {
        id: 'paid',
        pays: 'f8_brush',
        lines: [
          "Still soft. I washed it before I walked off, then. I'd forgotten I was ever that sensible.",
          "Have this. It goes to the door. I painted a key as well, in case, and never told anybody there was one.",
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          "Nobody looks at the back. I've signed every one of them. The castle took me an afternoon.",
          "If a hatch in the floor looks new, it isn't a hatch. I'd know, I'd have painted it.",
        ],
        answers: [
          { text: 'I looked at the back.', to: 'back' },
          { text: 'Which one is your best?', to: 'best' },
        ],
      },
      {
        id: 'back',
        reply: true,
        lines: ["Did you? Then you saw the fish. There's one on each. I put it where only somebody who was lost would ever find it."],
      },
      {
        id: 'signs',
        once: true,
        when: { talked: [1], favour: { f8_sign_out: ['taken', 'ready'] } },
        lines: ["To go home? I'd have to paint one first. No, I'll sign. I sign everything. Usually nobody finds it."],
      },
      {
        id: 'best',
        when: { favour: { f8_brush: ['open', 'met'] } },
        lines: [
          'A door. For nothing, for practice. It was only flat, and I did it so well that somebody opened it and went.',
          "I've not painted one since. I left the brush in the Scene Dock, and I've gone the long way round it from that day.",
        ],
        answers: [
          { text: 'I will get your brush.', takes: 'f8_brush', say: [
            'Mind the big revolve in there. It has the fair on one side and the library on the other, and it cannot choose.',
          ] },
          { text: 'Where did they go?', say: ['I never found out. They did not come back to complain.'] },
        ],
      },
      {
        id: 'dock',
        once: true,
        when: { cleared: DOCK },
        lines: ["You've been in the dock. Are they all right, the sets? They look a bit lost from behind. It's only the angle."],
      },
      {
        id: 'last_room',
        once: true,
        when: { cleared: LAST_ROOM },
        lines: ['He had the whole library in there, you know, facing the wrong way. I never had the heart to tell him.'],
      },
    ],
    idle: [
      'Two coats and nobody asks. One coat and nobody asks either. I do two.',
      "I'd paint you, but you keep moving. It's good. Don't stop.",
      { when: { favour: { f8_brush: 'done' } }, line: "I've started on a window. Just a small one. I've left it open." },
    ],
  },
  {
    id: 'f8_dresser',
    name: 'The Dresser',
    groups: [
      {
        id: 'paid',
        pays: 'f8_silks',
        when: { favour: { f8_silks: 'ready' } },
        lines: [
          'Not a mark on the velvet. Or one, and you have had the manners to stand in front of it.',
          'They have hung themselves back up. All of them, in order of size. I did not know they knew the order.',
        ],
      },
      {
        id: 'paid_short',
        pays: 'f8_silks',
        lines: [
          'You fell on the velvet. I can see which part of you. It is all right. It will brush out. Most of you has.',
          'They are back on the rails, though, and that is what I asked for. Here. Less the cleaning.',
        ],
      },
      {
        id: 'hello',
        when: { talked: [0, 0] },
        lines: [
          'I had you down as a medium. Hold still. No? They never hold still.',
          'You are through the rehearsal, then. It does everything twice. I have let out its shoulders twice.',
        ],
        answers: [
          { text: 'I am not a medium.', to: 'medium' },
          { text: 'What is in the Wardrobe?', to: 'wardrobe' },
        ],
      },
      { id: 'medium', reply: true, lines: ['You are in the middle of something. That is all it means. It is a compliment to be measured at all.'] },
      {
        id: 'signs',
        once: true,
        when: { talked: [1], favour: { f8_sign_out: ['taken', 'ready'] } },
        lines: ['A page for going out. And what does one wear? Never mind. I will sign it, and then I will think of something.'],
      },
      {
        id: 'wardrobe',
        when: { favour: { f8_silks: 'open' } },
        lines: [
          'Costumes. We were short one night, so they went on with nobody in them, and they got a very good hand.',
          'They have not hung up since. And now you will go in there, swinging and bleeding, among my silks.',
        ],
        answers: [
          { text: 'I will keep it tidy.', takes: 'f8_silks', say: [
            'Stay on your feet, that is all I ask. It is when people fall over that the velvet suffers.',
          ] },
          { text: 'Your silks will cope.', say: ['My silks have coped with opera. Do not talk to me about coping.'] },
        ],
      },
      {
        id: 'been_in',
        once: true,
        when: { cleared: WARDROBE, favour: { f8_silks: 'gone' } },
        lines: ['You have been in my Wardrobe already. I can hear it from here. It is very quiet, and it is very upset. Thank you.'],
      },
      {
        id: 'hurt',
        once: true,
        when: { healthBelow: 0.5 },
        lines: ['You are coming apart at the side. This will hold you. It is only gel, but I have put it in a nice bottle.'],
        gives: { items: { recovery_gel: 1 } },
      },
      {
        id: 'last_room',
        once: true,
        when: { cleared: LAST_ROOM },
        lines: ['He never let me near that coat. Nine sizes, and every one of them somebody else. Did it look well, when it fell?'],
      },
    ],
    idle: [
      'Arms up. Lovely. Arms down. You see, that is the whole of it.',
      { when: { cleared: TRAPS }, line: 'You have cobweb on you from under the floor. Leave it. It suits you.' },
      'I have a costume in here for the winner. I take it in a little every year.',
      { when: { favour: { f8_silks: 'done' } }, line: 'One of the coats waved at me this morning. Only the one sleeve. It is a start.' },
    ],
  },
]);

export const FLOOR8_FAVOURS = deepFreeze([
  {
    id: 'f8_sign_out',
    from: 'f8_doorkeeper',
    floor: 8,
    kind: 'visit',
    name: 'The Page for Going Out',
    people: ['f8_fly_hand', 'f8_prompter', 'f8_set_painter', 'f8_dresser'],
    anew: true,
    goal: 'Ask all four of the crew to sign out',
    pay: { gold: 280, items: { phoenix_feather: 1 } },
  },
  {
    id: 'f8_weights',
    from: 'f8_fly_hand',
    floor: 8,
    kind: 'beat',
    name: 'What Came Down',
    monster: 'counterweight',
    count: 4,
    pay: { gold: 240, items: { travel_meteor: 1 } },
  },
  {
    id: 'f8_prompt_book',
    from: 'f8_prompter',
    floor: 8,
    kind: 'bring',
    name: 'Line, Please',
    thing: 'The Prompt Book',
    look: 'prompt_book',
    room: TRAPS,
    goal: 'Fetch the prompt book from the Trap Room',
    pay: { gold: 320, items: { panacea: 1 } },
  },
  {
    id: 'f8_brush',
    from: 'f8_set_painter',
    floor: 8,
    kind: 'bring',
    name: 'The Best Door There Was',
    thing: "The Painter's First Brush",
    look: 'brush',
    room: DOCK,
    goal: 'Fetch the first brush from the Scene Dock',
    pay: { gold: 180, gear: 'painted_key' },
  },
  {
    id: 'f8_silks',
    from: 'f8_dresser',
    floor: 8,
    kind: 'clear',
    name: 'Mind the Velvet',
    room: WARDROBE,
    standing: true,
    goal: 'Clear the Wardrobe without going down',
    pay: { gold: 260, items: { stim_injector: 1 } },
    short: { gold: 130 },
  },
]);
