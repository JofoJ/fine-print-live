// What Clause says as things happen, by event. Lines take turns, so a contestant hears
// each before any again. `{name}`, `{monster}`, `{class}` and `{count}` are filled in by `clauseLine`.

export const CLAUSE_LINES = Object.freeze({
  voteHelp: [
    'The crowd votes Help. Clause abstained, loudly.',
    'Help it is. The audience has grown attached, {name}. Clause has asked it to stop.',
    'The ballots say Help. A recount was requested and, regrettably, held.',
  ],
  voteTrouble: [
    'The crowd votes Trouble. It feels you were getting comfortable, {name}.',
    'Trouble, by a comfortable margin. The margin was the last comfortable thing.',
    'The people have spoken, {name}. They would like to see you work for it.',
  ],
  crowdHelped: [
    'A gift from the audience. It is taxable.',
    'The audience has intervened. Clause will be reviewing the seating.',
  ],
  crowdTroubled: [
    'As voted. Complaints may be addressed to several thousand people.',
    'The audience sends its regards, and something else.',
  ],
  dareMade: [
    'A sponsor has made a suggestion, {name}. You are free to ignore it. They will remember.',
    'That is a dare, not a term. Clause would have charged more.',
  ],
  dareMet: [
    'Dare met. The sponsor pays, and Clause takes note of who can be talked into things.',
    'Done as dared. Payment is immediate, which Clause considers a poor habit.',
  ],
  // The rest of these are of the file: see fileLines.js.
  fileShort: [
    'A short run. Clause has filed it under samples.',
    'One room, {name}. The paperwork took longer.',
    'That was over before the sponsors had found their seats.',
  ],
  fileSame: [
    '{monster} again, {name}. Clause is starting to think it is personal.',
    '{monster}, twice running or more. A pattern has been noted.',
    'Clause sees the name {monster} twice running, and has moved it to speed dial.',
  ],
  fileBoss: [
    'That makes {count} losses to {monster}. The diary now keeps a space for you.',
    '{monster}: {count}. {name}: under review.',
  ],
  fileStreak: [
    '{count} in a row, {name}. The audience has started to root for you, which Clause calls a conflict of interest.',
    '{count} consecutive losses. Clause admires a contestant who honors a pattern.',
  ],
  fileBest: [
    'Room {count}. That is further than ever, and Clause had already printed the old number.',
    'Your furthest yet, {name}. Clause had not set aside this much ink.',
    'A personal best. Clause is told to be encouraging, and has now been.',
  ],
  fileFinish: [
    'Clause has reread the contract. It appears you were allowed to do that.',
    'A first finish for {name}. The form for this had never been needed, and is blank.',
  ],
  fileFinishAgain: [
    '{count} finishes now. Clause has stopped calling the first one an error.',
    'Finished again, {name}. The show is reviewing its doors.',
  ],
  fileBack: [
    'You will remember this room. It has kept your deposit.',
    'Back where it went wrong, {name}. Nothing has been moved, out of respect.',
    'This is where you stopped last time. The stain has been itemized.',
  ],
  fileFurther: [
    'This is new territory, {name}. Clause has no paperwork for it yet.',
    'You have never been this far. Neither has the insurance.',
  ],
  fileRematch: [
    'A rematch with {monster}. Clause has it in writing.',
    '{monster} remembers you, {name}. Fondly, as one remembers lunch.',
  ],
  rematchWon: [
    'Settled out of court. Barely.',
    'The matter is closed, and so is the other party.',
    'Grievance resolved, {name}. Clause had backed the other side.',
  ],
  dareLost: [
    'Dare missed. Nothing is owed, except perhaps an apology.',
  ],
  classTaken: [
    '{class}, is it. Your previous occupation has been notified.',
    '{name} is the {class} tonight. The costume is on loan.',
    'The {class}. Clause has read the reviews, and wishes you well.',
  ],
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
  bossLive: [
    '{monster} will see you now, {name}. The exits have been informed.',
    'The audience asked for {monster}. {name} was included at no extra charge.',
    'All liability for {monster} ends at this door, {name}. So does the coverage.',
  ],
  bossPhase: [
    '{monster} has amended the agreement. The amendments are mostly physical.',
    'Please note: {monster} is now operating under section two.',
  ],
  roomCleared: [
    'The room is clear. Clause is mildly disappointed on behalf of the room.',
    'Encounter closed in your favor. This is not a promise of future outcomes.',
    'Victory logged. Please do not ask what it was worth.',
    'All hostile parties have been dismissed. Applause is optional but noted.',
  ],
  bossCleared: [
    'The audience is on its feet for {name}. The Show is checking whether that was permitted.',
    'The waiver did not allow for this and will be amended. Congratulations, {name}.',
  ],
  contractSigned: [
    'Signed. Clause notes that you moved your lips while reading.',
    'A binding signature. The door was hoping you would pick the other one.',
    'Agreed, witnessed and filed, in that order, before you touched the handle.',
  ],
  waveArrived: [
    'The second sitting is seated. Kindly do not mention the first.',
    'Late arrivals are admitted at the discretion of the management, who are not in the room.',
    'More guests. Their invitations were in a very small font.',
  ],
  courierStopped: [
    'Interfering with the post is a serious matter. The parcel is yours, and so is the matter.',
    'Delivery attempted. Recipient regrettably present.',
  ],
  courierLeft: [
    'The Courier has completed its round. Clause has left you a card.',
    'Delivered elsewhere. The better half of your reward sends its regards.',
  ],
  reviverBroken: [
    'Perseverance has given up. Everybody else may now follow its example.',
    'Morale has been removed from the wall. The floor will do for the rest.',
  ],
  groundHeld: [
    'Time. The remaining parties have remembered another appointment.',
    'You were asked to stay, and you stayed. Clause finds this suspicious.',
  ],
  termWarning: [
    'Your Term is nearly up. An extension was granted, to somebody else.',
    'Please conclude your business, {name}. The building has another booking.',
  ],
  termLapsed: [
    'The Term has lapsed. The floor is being repossessed, and you are standing on it.',
    'Time, {name}. Health will now be collected by the second. Receipts on request.',
  ],
  encoreBegan: [
    'An encore was not scheduled. It has been billed to the room.',
    'The audience demanded more. Clause demanded a form. The audience won.',
    'Everything that follows is a performance, and therefore nobody’s fault.',
  ],
  addendumSigned: [
    'An addendum has been attached to the contract, and the contract to you.',
    'Initialled. The sponsor thanks you, and would like you to stand where the cameras are.',
    'The other two have been shredded. They knew the risks.',
  ],
  provisoTaken: [
    'So amended. The other draft never existed, and Clause has the ashes to prove it.',
    'Provided that. Two small words, and already somebody is bleeding.',
    'A skill has been redrafted. Nobody asked the skill.',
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
  victory: [
    'Three floors, one contestant, and no refunds. Clause finds {name} in breach of every expectation it had.',
  ],
});

/** 'a' or 'an', whichever goes before a name. */
export const articleFor = (name) => (/^[aeiou]/i.test(name) ? 'an' : 'a');

/** The line for the `count`th time, from 0, that something has happened; null for what has no line. */
export function clauseLine(event, count = 0, { name = 'the contestant', monster = 'opposition', cls = 'contestant', count: times = 0 } = {}) {
  const lines = Object.hasOwn(CLAUSE_LINES, event) ? CLAUSE_LINES[event] : null;
  if (!lines) return null;
  const line = lines[count % lines.length];
  return line
    // Only a sentence may start with a monster's "The".
    .replaceAll('{monster}', (_, at) => (/(^|[.!?:] )$/.test(line.slice(0, at)) ? monster : monster.replace(/^The /, 'the ')))
    .replaceAll('{name}', name)
    .replaceAll('{count}', String(times))
    .replaceAll('a {class}', `${articleFor(cls)} ${cls}`)
    .replaceAll('{class}', cls)
    .replace(/^./, (first) => first.toUpperCase());
}
