// What Clause says as things happen, by event. Lines take turns, so a contestant hears
// each before any again. `{name}`, `{monster}`, `{class}`, `{block}` and `{gang}` are filled in by `clauseLine`.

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
  'slammed.monster': ['{monster} has met the station. Damage to the wall will be itemized.'],
  'slammed.contestant': ['{name} has been introduced to a wall. Both parties are holding up.'],
  switchHeld: ['The parties disagree about down. Down is therefore postponed.'],
  countOut: ['The count has come to nothing, {name}. It was always going to. It will now begin again.'],
  // A way back, by its `says`.
  fire_stairs: ['The Fire Stairs are open. Clause had them down as decorative.'],
  service_corridor: ['The Service Corridor is open. Staff may now leave in either direction.'],
  crew_gates: ['The Crew Gates are up. You are not crew. Clause has stopped checking.'],
  ride_permit: ['Ride Operations is open. Two places cleared, as required. Clause had hoped you would lose count.'],
  pass_door: ['The Pass Door is open. Art may now mingle with the public, at its own risk.'],
  sluice: ['The Sluice is open, and will stay open. The Oracle saw it coming and still did not duck.'],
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
export function clauseLine(event, count = 0, { name = 'the contestant', monster = 'opposition', cls = 'contestant', block = 'the block', gang = 'the gang' } = {}) {
  const lines = Object.hasOwn(CLAUSE_LINES, event) ? CLAUSE_LINES[event] : null;
  if (!lines) return null;
  const line = lines[count % lines.length];
  // Only a sentence may start with a name's "The".
  const placed = (title) => (_, at, whole) => (/(^|[.!?:] )$/.test(whole.slice(0, at)) ? title : title.replace(/^The /, 'the '));
  return line
    .replaceAll('{monster}', placed(monster))
    .replaceAll('{block}', placed(block))
    .replaceAll('{gang}', placed(gang))
    .replaceAll('{name}', name)
    .replaceAll('a {class}', `${articleFor(cls)} ${cls}`)
    .replaceAll('{class}', cls)
    .replace(/^./, (first) => first.toUpperCase());
}
