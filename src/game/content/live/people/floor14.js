// The people of Floor 14, a giant's kitchen, where everybody is an inch high. The words of a group are
// explained at the top of talk.js. What can be said again stands last, or it would come between the news.
// Dinner is being made by the Cook, who is a giant, and has no idea that any of them are there.
//
// Who they are, what each of them wants, and what there is to come back for:
//   The Underloafs, All Five     Nan, Crust, Rye, Bap and little Heel, of the Bread Bin. Proud of their crumbs.
//                                Want the one with the raisin back. Nan does the talking.
//   The Breakfast Cook, Abroad   up from the Glasshouse by a hatch in the compost. Has only ever done breakfast,
//                                and wants the page with the dinner on it.
//   The Spoon, in Confidence     has been in everything and repeats all of it. Wants to be told one thing that
//                                it could keep to itself.
//   The Cat, Off Duty            too large to be all in one place. Wants not to be involved. Has the other chair.
//   Somebody's Lost Thimble      a contestant of eleven seasons ago, who sat down under it to get his breath.
//                                Still has one subscriber. Wants to be sure that it is over, or that it is not.
//   The Shepherdess, Chipped     an ornament off the Dresser. Wants somebody with hands to say what they would do.
//   The Sugar Mouse, Not Him     wants the other mouse gone. Is not sure that he wants him hurt.
//   The Egg Timer, Hard-Boiled   finds things out, and has four minutes to do it in. Wants to get to the end of one.
//
// The choice is whether to put out the second plate. It is the Shepherdess that asks, and whoever is asked first
// decides, for the whole run: `f14:told:laid` or `f14:told:left`. It is done as one goes by the top shelf, so most
// speak of it once that is won. It changes what is said, and nothing about how hard the floor is.
//
// Nobody here quotes the Cook, and nobody has heard her speak. She says one thing on the whole floor, after all the
// rest of it, and it is the same thing whatever was chosen: cookLines.js.

import { deepFreeze } from '../../../../core/freeze.js';

const SPICE = 'The Spice Rack';
const DRAWER = 'The Cutlery Drawer';
const BOOKS = 'The Cookery Books';
const DRAINER = 'The Draining Board';
const HOB = 'The Hob';
const FRUIT = 'The Fruit Bowl';
const COLD = 'The Cold Shelf';
const TOP_SHELF = 'The Dresser, Top Shelf';
const TABLE = 'The Dinner Table';

/** What was done on the way here. */
const LEASE = 'f12:told:lease';
const WAKE = 'f13:told:wake';
const SLEEP = 'f13:told:sleep';
const DECKCHAIR = 'f13:favour:f13_deckchair:done';
const DAYS = 'f13:favour:f13_days:done';
/** And what is chosen here. */
export const LAID = 'f14:told:laid';
export const LEFT = 'f14:told:left';
const UNDECIDED = Object.freeze({ not: { any: [{ record: LAID }, { record: LEFT }] } });
/** What somebody says of the plate once it is on the table, or is not. */
const onPlate = (laid, left) => [
  { id: 'laid', once: true, when: { record: LAID, cleared: TOP_SHELF }, lines: laid },
  { id: 'left', once: true, when: { record: LEFT, cleared: TOP_SHELF }, lines: left },
];
const CHOICES = Object.freeze([
  { text: 'I would put it out.', when: UNDECIDED, writes: 'told:laid', to: 'out' },
  { text: 'I would leave it where it is.', when: UNDECIDED, writes: 'told:left', to: 'leave' },
]);

export const FLOOR14_PEOPLE = deepFreeze([
  {
    id: 'f14_family',
    name: 'The Underloafs, All Five',
    short: 'the Underloafs',
    girth: 0.75, // How far they keep people off, in metres: there are five of them.
    groups: [
      {
        id: 'paid',
        pays: 'f14_raisin',
        lines: [
          'That is it. That is the one with the raisin. Nobody touch it. Rye, stand up straight, it can see you.',
          'My mother would have cried, and said that it was the dust. We do not have dust. We have stock.',
          'You take this. It has been in the family longer than the family has. You will find that it holds your chin up.',
        ],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'Wipe your feet. Not there, that is a Tuesday. We are the Underloafs. There are five of us, and nine hundred crumbs.',
          'That one is off a wedding cake. We do not ask whose. Nobody in this kitchen asks whose.',
        ],
        answers: [
          { text: 'Who is that walking about?', to: 'her' },
          { text: 'Nine hundred?', to: 'crumbs' },
        ],
      },
      {
        id: 'her',
        reply: true,
        lines: [
          'That is only Herself, seeing to the dinner. She has never noticed us, and we have never liked to mention it.',
          'If you hear her coming, get under something. She means no harm. She likes a thing to be where she left it.',
        ],
      },
      {
        id: 'crumbs',
        reply: true,
        lines: ['Nine hundred and eleven. It was nine hundred and twelve, but Bap was two at the time, and nobody had explained.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['You were swept up? It happens in the best families. It is how we got Uncle Rusk. Sit. Have a crumb. Not that one.'],
        gives: { items: { healing_potion: 1 } },
      },
      {
        id: 'woken',
        once: true,
        when: { record: WAKE },
        lines: [
          'It was in the paper. The butter comes in it. Ten thousand people got out of bed all at once, on a boat.',
          'And who was standing there? YOU were. We have cut it out. There is butter on you, but it is a good likeness.',
        ],
      },
      {
        id: 'sleeping',
        once: true,
        when: { record: SLEEP },
        lines: ['It was in the paper that the butter comes in. "Ship asleep. Nobody woken." Crust says it is the kindest one he has read.'],
      },
      {
        id: 'drawer',
        once: true,
        when: { cleared: DRAWER },
        lines: ['You have done the Cutlery Drawer? We have cousins in there. Very polished. They only ever come out for company.'],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['The Mouse is out of the Dresser? We had him to dinner once. He ate it. Then he ate the table. He is always going to pay.'],
      },
      ...onPlate(
        ['The other plate is out. We all went up on the lid to look. Nobody said anything. Heel waved at it.'],
        ['The other plate has not moved. We went up on the lid and looked. It has always been there. It is company, of a kind.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['You finished the pie? BOTH helpings? Crust, get the good sheet. There will be crumbs like COTTAGES.'],
      },
      {
        id: 'raisin',
        when: { favour: { f14_raisin: ['open', 'met'] } },
        lines: [
          'There ought to be one with a raisin in it. My mother put it down on The Cold Shelf, so that it would keep.',
          'She never could get back in for it. She has passed on, mind. But she is still cross.',
        ],
        answers: [
          { text: 'I will bring it back.', takes: 'f14_raisin', say: ['Both hands. Raisin side up. If anybody in there asks, it is spoken for.'] },
          { text: 'It is a crumb.', say: ['Rye. Cover your brother\'s ears.'] },
        ],
      },
    ],
    idle: [
      'I count them when I cannot sleep. Then I am too proud to sleep.',
      { when: { cleared: SPICE }, line: 'You have pepper on you. Do not sneeze in here. We lost a whole Sunday that way.' },
      { when: { favour: { f14_raisin: 'done' } }, line: 'Nine hundred and twelve. Come and look at it from this side. No, this side.' },
      { when: { record: LEASE }, line: 'There is a village that signed for its own hill. We have thought about signing for the bin. Bap ate the pen.' },
    ],
  },
  {
    id: 'f14_cook',
    name: 'The Breakfast Cook, Abroad',
    short: 'the breakfast cook',
    groups: [
      {
        id: 'half',
        pays: 'f14_recipe',
        when: { favour: { f14_recipe: 'short' } },
        lines: [
          'She had gone over it already? Well, half is more than I had. It goes as far as "and then simply".',
          'And then WHAT? Simply WHAT? No, it is a help. It is. I shall do that much of a dinner, and see who notices.',
        ],
      },
      {
        id: 'paid',
        pays: 'f14_recipe',
        lines: [
          'You got ALL of it? Read it to me. No, do not, I shall cry. "Serves two." Two! I shall have to do it five thousand times!',
          'And look, in the margin, somebody has put "more pepper". It is not her hand. And under it, in hers, "no".',
          'I am going to keep that bit in. I do not know why. It seems to be part of how you make it.',
        ],
      },
      {
        id: 'hello',
        once: true,
        lines: [
          'Sit, sit! Have you eaten? There is a hatch at the back of the compost. I smelled onions, and I followed them up.',
          'I have only ever done breakfast. And here is somebody doing a DINNER. Look at her feet. She has been standing all day.',
        ],
        answers: [
          { text: 'Who is doing the breakfasts?', to: 'minding' },
          { text: 'Does she know that you are here?', to: 'knows' },
        ],
      },
      {
        id: 'minding',
        reply: true,
        lines: ['I left a note, and ten thousand boiled eggs. Nobody can go wrong with a boiled egg. I have thought of four ways since.'],
      },
      {
        id: 'knows',
        reply: true,
        lines: ['Not as such. She picked me up, and put me down again by the salt. She was ever so careful. She has warm hands.'],
      },
      {
        id: 'woken',
        once: true,
        when: { record: WAKE },
        lines: [
          'They came DOWN! All ten thousand! They ate every bit of it, and then a little boy said, "What is for dinner?"',
          'Dinner! Four hundred years, and I never once thought of dinner! So I said that I would just go and see.',
        ],
      },
      {
        id: 'sleeping',
        once: true,
        when: { record: SLEEP },
        lines: ['They are still in bed, bless them. So there is time. When they do come down, I want there to be a dinner as well.'],
      },
      {
        id: 'undecided',
        once: true,
        when: { not: { any: [{ record: WAKE }, { record: SLEEP }] } },
        lines: ['The ship has not made up its mind about waking them. It said that I was hovering. So I have come to hover up here.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['That is what comes of fighting a dinner on no breakfast. Here. It is an egg. It has been to space.'],
        gives: { items: { panacea: 1 } },
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['That mouse had a go at my notebook. He ate Wednesday. Whatever you did to him, thank you, and was he hungry?'],
      },
      {
        id: 'side',
        once: true,
        when: { talked: [1], ...UNDECIDED },
        lines: ['If anybody asks you about a plate, put it out. You always put out one more than you need. I put out ten thousand.'],
      },
      ...onPlate(
        ['It is laid for two! Good. You can always send a dinner back. You cannot eat one that is not there.'],
        ['It is laid for one. I did not say anything. I went up when nobody was looking, and gave the one a polish.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['You had the pie, and you had SECONDS? Was it nice? Did you tell anybody that it was nice? Nobody ever tells you.'],
      },
      {
        id: 'recipe',
        when: { favour: { f14_recipe: ['open', 'met'] } },
        lines: [
          'It is open in The Cookery Books, at the page. I can read the top from the door. "Take one." One WHAT?',
          'There are things living in it now, and she will be wanting the next page. It needs somebody quick.',
        ],
        answers: [
          { text: 'I will get you the page.', takes: 'f14_recipe', say: ['A hundred seconds, I make it, from when you go in. I time eggs. I have never been wrong about an egg.'] },
          { text: 'Could you not make it up?', say: ['Make it UP? What if they LIKED it? I would have to do it the same again!'] },
        ],
      },
    ],
    idle: [
      'She does the onions first. ALL of the onions. I would never have dared.',
      { when: { not: { cleared: HOB } }, line: 'I cannot get near that hob. Four rings! I have one, and I have to ask it nicely.' },
      { when: { cleared: HOB }, line: 'I stood on the hob while it was off. I am not proud of it. Well. I am, a bit.' },
      { when: { record: DECKCHAIR }, line: 'The old gardener has sat DOWN. In a chair! I took him some toast, and he was cross that I had seen.' },
    ],
  },
  {
    id: 'f14_spoon',
    name: 'The Spoon, in Confidence',
    short: 'the spoon',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'I have been in everything, dear. Soup. Jam. Other people\'s business. I never repeat a word of it.',
          'Ask anybody. Ask the sugar mouse. He cries at night. You did not hear that from me.',
        ],
        answers: [
          { text: 'What else have you not said?', to: 'more' },
          { text: 'What do you know about the Cook?', to: 'cook' },
        ],
      },
      {
        id: 'more',
        reply: true,
        lines: [
          'There is a man in that thimble. The cat is not off duty, it was let go. The egg timer has never solved a thing.',
          'And I shall say no more. I said that to each of them, too.',
        ],
      },
      {
        id: 'cook',
        reply: true,
        lines: ['I have heard everybody in this kitchen but her. She hums. She has not said a word since. Since what? Well. Since.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['I heard that you were dead, dear. I had told three people before I thought to look.'],
      },
      {
        id: 'cups',
        once: true,
        when: { talked: [1] },
        lines: [
          'I will tell you one thing. I used to do two cups. One with no sugar, and one with two.',
          'Nobody has asked me for two sugars in years. I still go round twice, out of habit.',
        ],
      },
      {
        id: 'woken',
        once: true,
        when: { record: WAKE },
        lines: ['Ten thousand people woke up, I hear, and no two of them take it the same way. I would have given my handle to be there.'],
      },
      {
        id: 'sleeping',
        once: true,
        when: { record: SLEEP },
        lines: ['There are ten thousand people asleep, and you know why. I have not told a soul. I told a fork.'],
      },
      {
        id: 'drainer',
        once: true,
        when: { cleared: DRAINER },
        lines: ['You have been through the washing-up. Did it ask for me? I have been leaning here so as not to be in it.'],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['They will tell you that the Mouse has moved out. He was MOVED. I said it first, if it should come up.'],
      },
      ...onPlate(
        ['It is out, then. I have got a thing to say, and I am not going to say it. There. That is what that feels like.'],
        ['You left it up there. That is one I can keep, dear. People think that I cannot. It is only that nobody gives me one.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['The pie got up again? I could have told you that. I did tell everybody else.'],
      },
    ],
    idle: [
      'I could tell you about the ladle. I will not. It was twice.',
      'Between ourselves, the Underloafs did have nine hundred and twelve. There was an incident with a toddler.',
      { when: { favour: { f14_recipe: 'done' } }, line: 'The breakfast cook showed me the page. "More pepper." That went on for years. They both enjoyed it.' },
      { when: { cleared: COLD }, line: 'The jelly has been saying that it will set by the weekend. It has said so to me since I was a twig.' },
    ],
  },
  {
    id: 'f14_cat',
    name: 'The Cat, Off Duty',
    short: 'the cat',
    fixed: true,
    girth: 0.95, // How far it keeps people off, in metres: there is a lot of it.
    groups: [
      {
        id: 'hello',
        once: true,
        lines: ['There is a very large cat here. This is the front of it. The rest goes on for some time.', '"No," says the Cat.'],
        answers: [
          { text: 'I have not asked you anything.', to: 'yet' },
          { text: 'Could you move over a little?', to: 'move' },
        ],
      },
      { id: 'yet', reply: true, lines: ['"You were going to. There is a mouse. I am aware that there is a mouse. I am off duty."'] },
      { id: 'move', reply: true, lines: ['The Cat considers this. It closes one eye. You feel that you have been considered as well.'] },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['"You fell over," says the Cat. "I saw. I push things over sometimes. I had not touched you."'],
      },
      {
        id: 'chair',
        once: true,
        when: { talked: [1] },
        lines: ['"There are two chairs," says the Cat. "That one is hers. I have the other. It was still warm when I got it."'],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['"You have seen to the Mouse. I would have got round to it. He paid me not to, in cheese. Do not look at me like that."'],
      },
      {
        id: 'side',
        once: true,
        when: { talked: [2], ...UNDECIDED },
        lines: ['"They will ask you about a plate," says the Cat. "If there is a plate, somebody will want the chair. That is all."'],
      },
      ...onPlate(
        ['Both of the Cat\'s ears are pointing at the door. The rest of the Cat is asleep. It says so, twice.'],
        ['"Good," says the Cat. And then, after some time, "I would have moved, you know." It is asleep before you can answer.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['"You had all of it?" says the Cat. "There is usually a bit for me. No. No, it is fine. I was asleep."'],
      },
    ],
    idle: [
      'The Cat is asleep. One ear is not.',
      'A paw comes down beside you, very slowly, and stays there. You decide that this is friendly.',
      { when: { cleared: HOB }, line: '"It is warmer by the hob," says the Cat. "I notice these things. I do not say thank you for them."' },
      { when: { any: [{ record: WAKE }, { record: SLEEP }] }, line: '"I met a fern once," says the Cat. "It had papers. We did not discuss it."' },
    ],
  },
  {
    id: 'f14_thimble',
    name: 'Somebody\'s Lost Thimble',
    short: 'the thimble',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'Walk on. This is a thimble. There is nobody in it. That was the thimble speaking.',
          'Is it still on? The show? Keep your voice down. They think that I am missing. I am VERY good at it.',
        ],
        answers: [
          { text: 'You are a contestant.', to: 'was' },
          { text: 'It is still on.', to: 'on' },
        ],
      },
      {
        id: 'was',
        reply: true,
        lines: ['I was. I was doing well. Then I sat down under this to get my breath. That was eleven seasons ago. I have nearly got it.'],
      },
      {
        id: 'on',
        reply: true,
        lines: ['I knew it. I hear them, some nights, when somebody goes down. They cheer. Then they go very quiet, and look for a snack.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: [
          'You went down. I heard you. And you just got UP again? They let you do that?',
          'Nobody told me that. I have been so careful.',
        ],
      },
      {
        id: 'one',
        once: true,
        when: { talked: [1] },
        lines: [
          'I still have a subscriber. One. I look every night. It has never gone down to none.',
          'I do not know who it is. I try to do a little something for them each day. Today I tapped.',
        ],
      },
      {
        id: 'back',
        once: true,
        when: { cleared: FRUIT },
        lines: [
          'Did she put you back, in the Fruit Bowl? She has put me back four hundred times. I used to mind.',
          'Once I got as far as the sewing box. She looked for me for a week, with the lamp on. She had thought that I was hers.',
        ],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['He wears a thimble? On his HEAD? He can walk about in it, and look at things? Well. It takes all sorts.'],
      },
      ...onPlate(
        ['Is somebody new coming? There is a second plate out. I saw it, under the rim. I will tidy up, in case they look in.'],
        ['There is a plate that nobody uses, up there, and she has never thrown it out. I think about that a good deal, in here.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['You have won. So the stairs are open. They have been open before. I always think, I will go after this one.'],
        answers: [
          { text: 'Come with me.', say: ['I have only just got it how I like it. But thank you. Would you ask me again? Nobody had.'] },
          { text: 'What would you miss?', say: ['It is quiet, and it fits. And when I tap, it rings. Listen. You do not get that with a floor.'] },
        ],
      },
    ],
    idle: [
      'Clause writes to me. "Please indicate whether you are alive." I have not decided what to put.',
      'Tap. Tap, tap. That was tonight\'s. You may go, or you may stay for the repeat.',
      { when: { cleared: DRAWER }, line: 'You left the drawer open a crack. There is a draft. No, do not shut it. It is a bit like having weather.' },
      { when: { talked: [6] }, line: 'It might be you. Is it you? The one? No. Do not tell me. I would only start doing it for you.' },
    ],
  },
  {
    id: 'f14_plate',
    name: 'The Shepherdess, Chipped',
    short: 'the shepherdess',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'Do not touch. No, I do not mind it. It is only what people say to you when you are china. One gets into the way of it.',
          'I had the second shelf, by the gravy boat. I came down for a better look. Nobody has told me how one goes up.',
        ],
        answers: [
          { text: 'What could you see from up there?', to: 'see' },
          { text: 'What happened to your hand?', to: 'hand' },
        ],
      },
      {
        id: 'see',
        reply: true,
        lines: ['The table. Every night it was laid for two. Then one night, for one. I am an ornament. Nobody comes and tells you.'],
      },
      {
        id: 'hand',
        reply: true,
        lines: ['It came off in the dusting. Somebody sat up late and glued it on. Not her. It is a little crooked. I like it so.'],
      },
      {
        id: 'whose',
        reply: true,
        lines: [
          'I could tell you who washed, who dried, and what they sang. I could not tell you a name. Nobody tells an ornament.',
          'So. You will be going up there. What would you do?',
        ],
        answers: CHOICES,
      },
      {
        id: 'out',
        reply: true,
        lines: [
          'Yes. All right. It goes on the left, a little back from the edge. You will see where. The cloth is less worn there.',
          'I shall not look until it is down. If it is wrong, then it was two of us. I have never been two of anything.',
        ],
      },
      {
        id: 'leave',
        reply: true,
        lines: [
          'No. Perhaps not. It is not ours to move. It knows where it is, and so does she.',
          'Nod to it as you go by, if you would. Somebody always used to.',
        ],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['You broke. And here you are, and I cannot find the join. Who does yours? They are very good.'],
      },
      {
        id: 'chair',
        once: true,
        when: { talked: [2] },
        lines: ['The Cat has the other chair, before dinner. It says that it is for the warmth. It gets down if she looks at it long.'],
      },
      {
        id: 'laid',
        once: true,
        when: { record: LAID, cleared: TOP_SHELF },
        lines: ['I heard it go down on the cloth. One knows that sound. I had begun to wonder if I had made it up.'],
      },
      {
        id: 'left',
        once: true,
        when: { record: LEFT, cleared: TOP_SHELF },
        lines: ['You were up there with it. I saw you stop. Then I saw you go on. I think that I would have done just the same.'],
      },
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['That is dinner, then. She will be in to sit down. I would be there, if I had legs. I have a skirt, and then a stand.'],
      },
      {
        id: 'ask',
        when: { talked: [1], ...UNDECIDED },
        lines: [
          'There is a second plate, at the back of the top shelf. It goes with the one that is out. It has not been down in years.',
          'I have thought about it on the table. I have thought of her coming in, and seeing it. I cannot tell which way it goes.',
          'I cannot lift it, either. We would both chip. But you have hands. What would you do?',
        ],
        answers: [
          ...CHOICES,
          { text: 'Whose plate was it?', when: UNDECIDED, to: 'whose' },
        ],
      },
    ],
    idle: [
      'I did have a sheep. It was separate. One should never buy the kind where the sheep is separate.',
      { when: { not: { cleared: TOP_SHELF } }, line: 'The Mouse eats off the best plates, and does not wash them. I have had to stand there and watch him not do it.' },
      { when: { cleared: TOP_SHELF }, line: 'It is quiet up there. I had not known how much of the noise was him.' },
      { when: { cleared: BOOKS }, line: 'You have been in the Cookery Books? One of them has a flower in it, pressed flat. I have never asked. One would not.' },
    ],
  },
  {
    id: 'f14_sugar',
    name: 'The Sugar Mouse, Not Him',
    short: 'the sugar mouse',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'No, the OTHER one. Everybody asks. I am the sugar one. I have string for a tail, and I pay my way.',
          'HE is up the Dresser with a fork. People have met one mouse, and they think that they have met me.',
        ],
        answers: [
          { text: 'Are you two related?', to: 'related' },
          { text: 'Why do you live in the tea?', to: 'dry' },
        ],
      },
      {
        id: 'related',
        reply: true,
        lines: ['RELATED? He is fur all the way down! He looked at me once, at Christmas, and he said, "Later." I have not slept since.'],
      },
      {
        id: 'dry',
        reply: true,
        lines: ['It is dry. I have to think of these things. I was left out in the steam once, and I came home without my ears.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['They said that you went all to pieces. I do that. The trick is to do it somewhere dry, and to know how many there were.'],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['He is out? He is really out? Good. GOOD. Is he all right? I am only asking. There are not many of us.'],
      },
      {
        id: 'spoon',
        once: true,
        when: { talked: [1] },
        lines: ['Has the Spoon been talking? I do NOT cry at night. It is condensation. It is a very well-known thing in sugar.'],
      },
      {
        id: 'drainer',
        once: true,
        when: { cleared: DRAINER },
        lines: ['You have been in the sink. You are dripping. Could you stand over there? A bit further. I am so sorry. It is not you.'],
      },
      ...onPlate(
        ['There are TWO plates out? What if there is a pudding? I am not worried. I am only going to stand behind the tea.'],
        ['One plate again tonight, they say. I am glad. I mean, I am sorry. I mean, I am small, and I am mostly for afters.'],
      ),
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['You got past the pie! Did anybody mention pudding? You can tell me. Say it quickly.'],
      },
    ],
    idle: [
      'I was for Christmas. I did not like to ask which.',
      { when: { not: { cleared: TOP_SHELF } }, line: 'He calls me "the imitation". I have thought of eleven replies. I shall have one ready by spring.' },
      { when: { cleared: TOP_SHELF }, line: 'I went and shouted a reply up the Dresser. Nobody shouted back. I had not thought about that part.' },
      { when: { cleared: COLD }, line: 'Did you see a jelly, in The Cold Shelf? We were close. It said that it would come round when it was set.' },
    ],
  },
  {
    id: 'f14_tea',
    name: 'The Egg Timer, Hard-Boiled',
    short: 'the egg timer',
    groups: [
      {
        id: 'hello',
        once: true,
        lines: [
          'It was four o\'clock in the Caddy. It is always four o\'clock in the Caddy. You walked in. I had three minutes of sand.',
          'I find things out. Then the sand goes through, somebody stands me on my head, and I have to start the case again.',
        ],
        answers: [
          { text: 'What is the case?', to: 'case' },
          { text: 'What have you got so far?', to: 'far' },
        ],
      },
      {
        id: 'case',
        reply: true,
        lines: [
          'Every day at four the lid comes off. Two scoops of tea go out. Then she stops, and she puts one of them back.',
          'Two out, one back. Every day. I knew what it meant, once. Then I was upside down.',
        ],
      },
      {
        id: 'far',
        reply: true,
        lines: ['A spoon that talks. A mouse that sweats. A cat in somebody else\'s chair. It adds up. I never get to the end of the sum.'],
      },
      {
        id: 'fell',
        once: true,
        when: { fell: 1 },
        lines: ['So you ran out. It happens to me every four minutes. Somebody stands you up the other way, and off you go.'],
      },
      {
        id: 'mouse',
        once: true,
        when: { cleared: TOP_SHELF },
        lines: ['I had the Mouse down for it for years. He had the motive, he had the fork. It was not him. He was only ever a mouse.'],
      },
      {
        id: 'laid',
        once: true,
        when: { record: LAID, cleared: TOP_SHELF },
        lines: [
          'Two plates out tonight. So that is who the other scoop was for. I have solved it. I had thought I would feel taller.',
          'I have about a minute left. I am not going to write it down.',
        ],
      },
      {
        id: 'left',
        once: true,
        when: { record: LEFT, cleared: TOP_SHELF },
        lines: ['One plate. One scoop put back. I have got it, this time. Some cases you close, kid. Some you put the lid on, quietly.'],
      },
      {
        id: 'pie',
        once: true,
        when: { cleared: TABLE },
        lines: ['So the pie got up again. They do that. You think that it is over, and there it is in the doorway, with a crust on.'],
      },
    ],
    idle: [
      'There was rain on the window, and it was the kettle. It is usually the kettle.',
      'I have been lied to by harder eggs than you.',
      { when: { talked: [3] }, line: 'Have we met? You walk like somebody that I have met. It has been a long three minutes.' },
      { when: { record: DAYS }, line: 'Somebody told a ship what day it was, and never sent a bill. I would like to shake that person by the hand.' },
    ],
  },
]);

export const FLOOR14_FAVOURS = deepFreeze([
  {
    id: 'f14_raisin',
    from: 'f14_family',
    floor: 14,
    kind: 'bring',
    name: 'Raisin Side Up',
    thing: 'The Crumb With a Raisin In',
    look: 'raisin_crumb',
    room: COLD,
    lies: { x: 0.3, z: 0.06 },
    goal: 'Fetch the crumb with a raisin in from The Cold Shelf',
    pay: { gold: 340, gear: 'justified_pride' },
  },
  {
    id: 'f14_recipe',
    from: 'f14_cook',
    floor: 14,
    kind: 'clear',
    name: 'Serves Two',
    room: BOOKS,
    within: 100,
    goal: 'Win The Cookery Books within 100 seconds',
    pay: { gold: 490, items: { phoenix_feather: 1 } },
    short: { gold: 245 },
  },
]);

const course = (name, room) => ({ when: { cleared: room }, line: `${name}: SERVED.`, else: `${name}: ${room}.` });

/**
 * The signs, by what they stand at. One with `now` says how things stand as it is read: people.js. Its lines are
 * lists of parts, each a text or { when, line, else }. `lines` is then what it says before anything is won.
 */
const SIGNS = {
  arrival: {
    name: 'Bread Bin Rules',
    lines: [
      'PLEASE KEEP THE LID SHUT. This is not a matter of manners.',
      'IF YOU HEAR STEPS, get under something. What is seen is put back on the board. Let it be somebody else.',
    ],
  },
  menu: {
    name: 'The Menu',
    now: [
      ['TODAY.', course('Soup', DRAINER), course('Savory', SPICE), course('Fish', DRAWER), course('Something to read', BOOKS)],
      [course('Fruit', FRUIT), course('Jelly', COLD), course('The roast', HOB)],
      [{
        when: { cleared: TOP_SHELF },
        line: 'THE GOOD PLATES ARE DOWN.',
        else: 'ANY FOUR COURSES, and the dresser is opened for the good plates.',
      }, 'To follow: pie. To follow that: pie.'],
    ],
  },
  spice: { name: 'In Order, More or Less', lines: ['IN ALPHABETICAL ORDER. The pepper has asked not to be.', 'Under that, very small: "Nobody asked the salt."'] },
  sink: { name: 'Left to Dry', lines: ['LEFT TO DRY. Please do not put anything back wet, yourself included.'] },
  hob: { name: 'One Ring at a Time', lines: ['ONE RING AT A TIME IS HOT. It glows first. Take that as notice.'] },
  cold: { name: 'Shut the Door After You', lines: ['KEEPS FOR A WEEK. Contestants, rather less.'] },
  dresser: {
    name: 'The Good Plates',
    gate: 'dresser',
    lines: ['SHUT UNTIL FOUR COURSES HAVE BEEN SERVED. So far: {count}.', 'They are only for company. Kindly do not be company.'],
    openLines: ['THE GOOD PLATES. Eleven, and one at the back that is not to be moved. It does not say by whom.'],
  },
  table: {
    name: 'Dinner Is at Eight',
    now: [
      [{ when: { record: LAID, cleared: TOP_SHELF }, line: 'LAID FOR TWO. You are neither of them.', else: 'LAID FOR ONE. You are not the one.' }],
    ],
  },
  caddy: { name: 'Tea Is at Four', lines: ['HALFWAY. Somebody comes for tea at four, and always has.'] },
};
const before = (now) => now.map((parts) => parts.map((part) => part.else ?? part).join(' '));

/** Each as the map puts it up, but for the mark it is at and whether it stands on a post. */
export const KITCHEN_SIGNS = deepFreeze(Object.fromEntries(Object.entries(SIGNS).map(([id, sign]) => [id, {
  kind: 'sign', id: `f14_sign_${id}`, ...sign, lines: sign.lines ?? before(sign.now),
}])));
