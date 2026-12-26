// What Clause says as things happen, by event. Lines take turns, so a contestant hears
// each before any again. `{name}`, `{monster}`, `{class}`, `{block}`, `{gang}`, `{green}` and
// `{other}`, a second green, are filled in by `clauseLine`.

export const CLAUSE_LINES = Object.freeze({
  runStarted: [
    'Welcome, {name}. Your consent was gathered while you were still deciding.',
    '{name} joins the program. Please locate the exits; they are decorative.',
  ],
  roomLive: [
    'By passing the Curtain you accept all risks, including the ones Clause is saving for later.',
    'The doors are locked. This is for the room’s protection.',
    'Combat has begun. Please keep all limbs inside the hazard at all times.',
    'Hostilities commence now. Initial here, here, and over there.',
    'Contestants are reminded that this encounter is billed as a learning opportunity.',
  ],
  riderLive: [
    'One party in this room has a Rider attached: {monster}. The terms are over its head.',
    'Please note the Rider, {monster}. It was added after you signed. It pays accordingly.',
    'A Rider applies in here: {monster}. Clause recommends reading it before it reads you.',
  ],
  // From the fourth try at a room: hardship.js. It says what is given, so it is one line and always the same.
  hardshipLive: [
    'The Hardship Clause applies, {name}. Monsters in this room hit softer, and you own two heals or more.',
  ],
  segmentOffered: [
    'A segment has opened in this room. Taking part is voluntary. The sign says what else it is.',
    'We have some airtime to fill, {name}. The sign is lit. Nobody is making you.',
    'Bonus content is available at the sign. The bonus is defined in the small print.',
  ],
  segmentStarted: [
    'Thank you for volunteering. Clause has it in writing.',
    'Participation confirmed. The clock is ours, and the consequences are yours.',
    'We are rolling. Do try to look as if you read it.',
  ],
  // Those that are a play of their own open with a line of their own: `segmentStarted.` and which.
  'segmentStarted.delivery': [
    'Four boxes, {name}. What is in them is insured. You are not.',
    'Carry the box as you would your rights: briefly, and with both hands.',
  ],
  'segmentStarted.rows': [
    'We are clearing the set. It did not come up that you were standing on it.',
    'The red parts of the floor are ours, {name}. So is whatever stands on them.',
  ],
  'segmentStarted.runner': [
    'The prize has read its contract and is leaving. Please bring it back.',
    'That strongbox is in breach, {name}. It would like a head start.',
  ],
  'segmentStarted.recital': [
    'Kindly read it back to us. Clause will check it against the original.',
    'Four plates, one order. Every step you take is binding, {name}.',
  ],
  segmentWon: [
    'Paid in full. The audience would like its money back and will not get it.',
    'A win for {name}. Clause is reviewing the footage for irregularities.',
    'That went well, which was not budgeted for.',
  ],
  segmentLost: [
    'And we are out of time. The sign did mention time.',
    'No award on this occasion. Your enthusiasm has been noted and filed.',
    'We cut away before the end, {name}. It was kinder.',
  ],
  bossLive: [
    '{monster} will see you now, {name}. The exits have been informed.',
    'The audience asked for {monster}. {name} was included at no extra charge.',
    'All liability for {monster} ends at this door, {name}. So does the coverage.',
  ],
  // A boss with a line of its own: `bossLive.` and which.
  'bossLive.life_support': ['{monster} has kept this station going for years, {name}. Please end that, and then breathe normally.'],
  'bossLive.mission_control': ['{monster} would like a go or a no-go from you, {name}. It has never stopped for either.'],
  bossPhase: [
    '{monster} has amended the agreement. The amendments are mostly physical.',
    'Please note: {monster} is now operating under section two.',
  ],
  // Whoever has come to the last fight, by what they do there: neighbours.js.
  'neighbour.cart': ['{name} has been put on a cart and brought back. The cart is not ours. Nor is the horse.'],
  'neighbour.town': [
    'There is cheering outside. It is not the audience. Clause has checked twice.',
    'The town is at its gates, {name}. Nobody told them to be. That is the irregular part.',
    'That noise is three towns with nothing left to sign.',
  ],
  'neighbour.bell': [
    'A bell. {monster} has stopped to listen. Clause finds that it has, too.',
    'The bell again. One does not stop, it seems, until they come home.',
  ],
  'neighbour.hedge': ['Reinforcements are in the hedge, {name}. The hedge has read their papers and has questions.'],
  'neighbour.bridge': ['Some of the staff are held up at a bridge. The toll, they say, is a conversation.'],
  'neighbour.lease': ['Somebody is reading the lease out loud, to the end. {monster} had not heard it before. Nor had we.'],
  // Where the floor has a tide, the first time of each: tide.js.
  tideTurned: ['The water is in, {name}. The short ways are running. You did not sign for a dry floor.'],
  causewayRidden: ['{name} has been moved by the current. This is classed as transport, and is non-refundable.'],
  bossEbbed: ['{monster} has stepped out, {name}. Beat whoever has been left in charge, and the wait is over.'],
  bossStayed: ['The tide has gone out without {monster}. She is staying, {name}. So, contractually, are you.'],
  bossReturned: ['{monster} is back. The break was unpaid.'],
  roomCleared: [
    'The room is clear. Clause is mildly disappointed on behalf of the room.',
    'Encounter closed in your favor. This is not a promise of future outcomes.',
    'Victory logged. Please do not ask what it was worth.',
    'All hostile parties have been dismissed. Applause is optional but noted.',
  ],
  // Where the rooms have gravity switches, the first time of each: gravityLines.js.
  switchThrown: ['{name} has waived gravity in this room, on behalf of everybody in it. It can be reinstated the same way.'],
  // Floor 13, whose garden closes over whatever is not lit, the first time of each: growthLines.js.
  lampLit: ['{name} has put a light on. What it reaches is yours for as long as it is lit. The rest belongs to the leaves.'],
  lampOut: ['There is power for one lamp a head, {name}. The older one has been let go, without notice.'],
  hallGrown: ['The hall behind you has grown over, {name}. It is still a way through. It is no longer in any hurry.'],
  'lampLit.bed': ['That bed is lit, {name}, and is therefore taken. There are others. The Perennial is aware of the others.'],
  'lampOut.put': ['A lamp has been put out. It was not you, {name}. Somebody here is saving electricity, and has been for centuries.'],
  leavesTook: ['The leaves look after their own, {name}. They take a third of every blow. In the light there is no such arrangement.'],
  plantsDazzled: ['Nothing here has seen a lamp in four hundred years. It cannot see {name} now either. This will not last.'],
  growthCut: ['{name} has cleared some of the garden by fire. It will grow back. It has asked Clause to write down your name.'],
  'bossLive.head_gardener': ['{monster} is ever so sorry about this, {name}. It has ten thousand people to look after, and has you down as a weed.'],
  'bossCleared.head_gardener': ['{monster} has been put down gently, {name}, or that is what we will be telling the garden. It was only looking after them.'],
  'bossCleared.the_perennial': ['{monster} is over, {name}. Clause has looked in all five beds, and then, for its own peace of mind, again.'],
  // Floor 12, whose towns are held or lost: holdingLines.js has which is said when.
  'bossLive.second_in_possession': ['{monster} will see you now, {name}. It has the key, the list and the better chair.'],
  'bossLive.the_receiver': ['{monster} thanks you for coming, {name}. It will be taking the room, a little at a time. Do keep what you can.'],
  // Floor 13, whose last boss comes up again: perennial.js.
  'bossLive.the_perennial': ['{monster} is in flower, {name}. It has five beds and only needs one. The lamps are over there.'],
  bossWilted: ['{monster} has died, {name}, as it does each year. It has reserved another bed. It cannot use one with a light on.'],
  bossRegrown: ['{monster} is back. This is what the word means, {name}. Clause did look it up.'],
  // Floor 14, whose Cook looks in, the first time of each: cookLines.js.
  cookLooks: ['That was the Cook. She is not with the show. What she sees, she puts back on the board. She does not look under things.'],
  'cookLooks.back': ['{name} was in the open, and has been put back. No harm was meant. There is room for two under most of the crockery.'],
  'cookLooks.served': ['She saw them, {name}, and did not see you. They are served, and will be soft until they wake. Grace is optional.'],
  pieceOff: ['A piece of {monster} is on the cloth. Any blow will clear it. Do see to it before somebody tidier does.'],
  piecesBack: ['The Cook has tidied up. What was on the cloth is back on {monster}, which feels a good deal better.'],
  secondHelping: ['{monster} is up. This is what the name was for. It cannot be sent back, {name}, and there is no third.'],
  'bossLive.resident_mouse': ['{monster} wants to know who let you in, {name}. He has been a tenant for years. We have yet to see a lease.'],
  'bossCleared.resident_mouse': ['{monster} has vacated the Dresser. His deposit was a piece of cheese. There are some deductions.'],
  'bossLive.second_helping': ['Dinner is {monster}, {name}. It has been looked forward to. Whatever comes off it, do not leave it lying about.'],
  // Floor 15, which another show has booked as well: billingLines.js has which is said when.
  'actWon.ours': [
    '{block} goes on with us, {name}. It is in the running order now, in ink. Theirs is in glitter.',
    '{block} is yours. It was asked, it was won, and it was written down. Clause would like that to be noticed.',
    '{block} is with us tonight. Clause has sent it a contract. No Strings had sent it a hug.',
    'That settles {block}. They are clapping for you, over there. Clause does not know how to make them stop.',
  ],
  'actWon.back': [
    '{block} is back with us, {name}. They gave it up with a cheer. Nobody has ever cheered when we do it.',
    '{block} has changed its mind. It may. That is one of a great many things that they never wrote down.',
    'Returned to us: {block}, and some glitter. Clause will be finding it in the paperwork for years.',
  ],
  'actWon.theirs': [
    'It goes by places, {name}, and never by the clock. You win one, and they take one: {block}. Next is {other}.',
    'No Strings have {block}. No contract, no terms, and a lovely time is being had there. The van is at {other}.',
    '{block} has gone to No Strings, gladly, for nothing. Clause had offered it dental. Their van is at {other}.',
    'They have {block}. You may win it back, and they will say well done. It is unbearable. Next is {other}.',
  ],
  'actWon.last': ['They have {block}, and there is nothing left to take. Whatever is theirs can be won back, {name}. They would be thrilled.'],
  crewPutOut: [
    'You beat them to it. Their crew misses its next go, and is taking it wonderfully. The van is off to {other}.',
    'Their crew sits the next one out, {name}. They have brought cake for it. The van has gone to {other}.',
    'They lose their next go, and have written to thank you. It is not dated. The van is at {other}.',
  ],
  'crewPutOut.last': ['Their crew is out, {name}, and there is nothing left for it to go to. It has gone to look at the stars.'],
  vanWaits: ['Their van is at {other}, with its lamps on. Nothing moves until you do, {name}. Do stop and talk to people.'],
  starEnters: [
    'Double booked, {name}. Their van got here as well, so {monster} walks on. Win, and their crew misses its next go.',
    '{monster}, everybody. Clause was not consulted about the music. It is catchy. That is not a compliment.',
    'Here is {monster}. No contract, no rider and no fee. Clause asked what was in it for them. They said "you".',
    '{monster} walks on to applause. You walked on to a disclaimer, {name}. Clause did what it could.',
  ],
  'headlinerWorked.flock.ours': ['The Flock has been through on your behalf, {name}. It did not stop to read the room. It is a flock.'],
  'headlinerWorked.flock.theirs': ['Mind the Flock, {name}. It is with them. It lights its lane first, which is more notice than we would give.'],
  'headlinerWorked.mill.ours': ['The Mill is setting {monster} down in the light, for you. He will thank it. He thanks everything.'],
  'headlinerWorked.mill.theirs': ['That floor belongs to the Mill, and the Mill is with them. It is in no hurry. Walk off it, {name}.'],
  'headlinerWorked.bean.ours': ['The Big Bean has left something out for {name}. It is to drink. Clause would have charged.'],
  'headlinerWorked.bean.theirs': ['That is confetti, {name}. There is no harm in it. It only asks you to stay for longer than you meant to.'],
  'bossLive.the_warm_up': ['{monster} has two heads for it and one microphone, {name}. Whichever is not holding it can be hurt.'],
  'bossCleared.the_warm_up': ['{monster} is over. Each says that the other was the funny one. Nobody has said that to Clause. It is only noting it.'],
  'bossLive.the_other_host': ['Clause has met {monster}. He said that he LOVES its work. Clause has been over it twice, and there is nothing in it.'],
  'bossCleared.the_other_host': ['You won, and he has asked you along. Get it in writing, {name}. Clause has never so disliked being right.'],
  'bossCleared.second_helping': ['The table is clear, {name}. Clause has looked under the cloth. Somebody will be in shortly to sit down.'],
  noticeServed: [
    'Notice of Possession: {green} and {other}. Objections are made in person, and so in one place at a time.',
    'Possession is sought of {green} and {other}. Objections are heard standing up, on the grass.',
    'Due notice, {name}: {green}, and {other}. It is all in order. Clause checked, and was a little sorry.',
  ],
  noticeAnswered: [
    'An objection has been lodged at {green}. The movers will hear it now.',
    'Somebody is standing on {green}, which counts as a reply. The movers have been told to bring pens.',
    'The objection at {green} is noted, {name}. So are you, by several people with a van.',
  ],
  'greenHeld.contestants': [
    'Possession of {green} stays with whoever was standing on it. Clause thanks the parties for standing.',
    'The objection at {green} is upheld. The movers have been moved.',
    'Title to {green} is unchanged. It was never written down, which made it very hard to take.',
  ],
  'greenHeld.neighbours': [
    '{green} was held by the neighbours, {name}. Nobody had asked them to. Clause has no form for that.',
    'A second objection was raised at {green}, by the people who live there. It was sustained, largely with a ladder.',
    'The neighbours have kept {green}. They would like you to know that they did it without a permit.',
  ],
  greenLost: [
    '{green} has been taken into possession. It is where you left it, with a ribbon round it.',
    'Possession of {green} has passed to the Receiver. You could walk on and dispute it. Clause did not say so.',
  ],
  greenRetaken: [
    '{green} is back with the people who live there. The ribbon was only on loan, and has been asked for.',
    'Repossession of {green} is itself repossessed. The paperwork is going to be beautiful.',
  ],
  'machineStarted.weather': ['The Weather, Second-Hand, is in use by persons it was never licensed to. Rain is expected at four.'],
  'machineStarted.spot': ['The Follow Spot is on, {name}, and is looking into every room before you do. It was built to find talent.'],
  'machineStarted.crane': ['The Big Crane is in service. For the purposes of liability, passengers are laundry.'],
  // What the Receiver's people do that is unlike the rest, the first time of each.
  tagged: ['You are tagged for removal, {name}, and they are all coming for the tag. A good roll would shake it off. That was not advice.'],
  turnedOver: ['The Follow Spot has had a word with {monster}. For the moment it reads to its own side.'],
  'slammed.monster': ['{monster} has met the station. Damage to the wall will be itemized.'],
  'slammed.contestant': ['{name} has been introduced to a wall. Both parties are holding up.'],
  switchHeld: ['The parties disagree about down. Down is therefore postponed.'],
  countOut: ['The count has come to nothing, {name}. It was always going to. It will now begin again.'],
  // A way back, by its `says`.
  fire_stairs: ['The Fire Stairs are open. Clause had them down as decorative.'],
  service_corridor: ['The Service Corridor is open. Staff may now leave in either direction.'],
  crew_gates: ['The Crew Gates are up. You are not crew. Clause has stopped checking.'],
  ride_permit: ['Ride Operations is open. Two places cleared, as required. Clause had hoped you would lose count.'],
  toll_house: ['The Toll House will see you now. You were expected in ones and twos, and you have come in numbers.'],
  pass_door: ['The Pass Door is open. Art may now mingle with the public, at its own risk.'],
  sluice: ['The Sluice is open, and will stay open. The Oracle saw it coming and still did not duck.'],
  tool_room: ['The Tool Room is open. The Head Gardener was going to come out and thank you, and has thought better of it.'],
  dresser: ['The Dresser is open. Four courses have been served, and nobody has said a word about the washing-up.'],
  crew_stairs: ['The Crew Stairs are open. They are quicker, and were never mentioned.'],
  inner_hatch: ['The Inner Hatch is open. It is the shortest way back, and the only thing up here that is straight.'],
  floorHalfWon: [
    'Half of this floor has been settled. Clause had it down for later in the week.',
    'You have won half of the floor, {name}. The other half has been told.',
  ],
  floorAllButOne: [
    'One room left on this floor. It has been reading your file.',
    'Everything else here is settled, {name}. There is a single outstanding item, and it is large.',
  ],
  bossCleared: [
    'The audience is on its feet for {name}. The Show is checking whether that was permitted.',
    'The waiver did not allow for this and will be amended. Congratulations, {name}.',
  ],
  blockTaken: [
    '{block} is now yours, {name}. You are liable for the plumbing.',
    'Title to {block} has passed. The previous owner has passed too, in a sense.',
    'Possession of {block} is nine tenths of the law. Clause is the other tenth.',
  ],
  gangBroken: [
    'That concludes {gang}. No creditors came forward. They were in no state to.',
    'The business of {gang} is wound up. Its members are between engagements.',
  ],
  towerUnsealed: [
    'Four blocks, one holder. The tower is unsealed, and the Kingpin has been told to expect you.',
  ],
  raidCalled: [
    'Your title to {block} is disputed by {gang}. Notice has been served. It is quite short.',
    'A claim on {block} has been filed by {gang}. They are filing it in person.',
  ],
  raidWon: [
    'The claim on {block} is dismissed. So are the claimants.',
    'Your title to {block} is upheld. Costs were awarded, and mopped up.',
  ],
  blockLost: [
    '{block} has passed to {gang}. You were given notice. Everyone always is.',
  ],
  combo: [
    'Two conditions, one contestant, zero permits. The audience approves.',
    'That was not in the brochure. It will be in the highlights.',
    'Clause has no form for what just happened, and is drafting one.',
  ],
  contestantDied: [
    'This concludes today’s attempt. Please collect your belongings and your dignity.',
    'The Show regrets nothing. See clause 9,412.',
    '{name} has been medically excused from the next few minutes.',
    '{name} has fallen. The ground was there first, and has witnesses.',
  ],
  escaped: ['Retreat noted. Courage was never on the itemized list.', '{name} ran. The contract calls this cardio.'],
  reviveUsed: [
    'Resuscitation successful. Clause is as surprised as you are.',
    '{name} rises again. The contract permits this, to a point.',
  ],
  rested: [
    'You may sleep here. Clause will watch, as a service.',
    'Rest is provided as a courtesy and may be revoked.',
    'The cot is clean, by the standards of this dungeon.',
  ],
  deposited: [
    'Funds received. The Show holds them in trust and in contempt.',
    'Your savings are now safe from everything except the bank.',
  ],
  floorChanged: [
    'The stairs lead downward. The brochure describes this as advancement.',
    'Please mind the next floor. It has not been inspected.',
  ],
  careersOpen: [
    'Five positions are available. The Show has read your file. Nobody has read theirs.',
  ],
  classSigned: [
    '{name} is now a {class}. There is no cooling-off period. There is barely a floor.',
    'Signed, sealed, and already regretted by someone. Welcome aboard, {class}.',
  ],
  careersSecond: [
    'One contract was meant to be enough. The Show has reviewed your survival and would like a second signature.',
  ],
  classSignedSecond: [
    '{name} is now a {class} as well. The first contract has not been told.',
    'A {class}, on top of everything else. {name} may now be blamed under two headings.',
  ],
  victory: [
    'Every floor we have, one contestant, and no refunds. Clause finds {name} in breach of every expectation it had.',
  ],
});

/** 'a' or 'an', whichever goes before a name. */
export const articleFor = (name) => (/^[aeiou]/i.test(name) ? 'an' : 'a');

/** The line for the `count`th time, from 0, that something has happened; null for what has no line. */
export function clauseLine(event, count = 0, { name = 'the contestant', monster = 'opposition', cls = 'contestant', block = 'the block', gang = 'the gang', green = 'the green', other = 'the other green' } = {}) {
  const lines = Object.hasOwn(CLAUSE_LINES, event) ? CLAUSE_LINES[event] : null;
  if (!lines) return null;
  const line = lines[count % lines.length];
  // Only a sentence may start with a name's "The".
  const placed = (title) => (_, at, whole) => (/(^|[.!?:] )$/.test(whole.slice(0, at)) ? title : title.replace(/^The /, 'the '));
  return line
    .replaceAll('{monster}', placed(monster))
    .replaceAll('{block}', placed(block))
    .replaceAll('{gang}', placed(gang))
    .replaceAll('{green}', placed(green))
    .replaceAll('{other}', placed(other))
    .replaceAll('{name}', name)
    .replaceAll('a {class}', `${articleFor(cls)} ${cls}`)
    .replaceAll('{class}', cls)
    .replace(/^./, (first) => first.toUpperCase());
}
