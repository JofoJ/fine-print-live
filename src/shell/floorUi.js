// Everything laid over the floor in HTML: Clause's strip, the card at a door, the panels
// and the pause card. The canvas HUD draws what changes every frame; this is what is read.
// It reads state, listens to events and queues commands. It never changes state.

import { GANGS } from '../game/content/live/gangs.js';
import { blockOf } from '../game/turf.js';
import { isFirstEased } from '../game/hardship.js';
import { countOf } from '../game/pack.js';
import { rewardFor } from '../game/objective.js';
import { SPONSORS } from '../game/content/live/sponsors.js';
import { careerOf, startOf } from '../game/seasonFile.js';
import { roomOf } from '../game/season.js';
import { venturesFor } from '../game/content/live/addenda.js';
import { CLAUSES } from '../game/content/live/clauses.js';
import { CROWD_ACTS } from '../game/content/live/crowdActs.js';
import { GOALS } from '../game/content/live/goals.js';
import { canPay, priceName } from '../game/price.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { RIDERS } from '../game/content/live/riders.js';
import { PLAYS } from '../game/plays/index.js';
import { actionOf, codeFor, nameFor } from '../input/keys.js';
import { foesInside, roomCard } from '../game/roomCard.js';
import { roomToRead } from '../game/screening.js';
import { covers, telegraphOf } from '../game/telegraph.js';
import { TERM_SECONDS } from '../game/term.js';
import { CLASSES, SKILLS } from '../game/content/index.js';
import { arenaName } from '../world/floors/chambers.js';
import { FLOORS } from '../world/floors/index.js';
import { milestoneOf, tallyOf } from '../render/boardView.js';
import { BILLING_EVENTS, createBillingTeller } from './billingLines.js';
import { createBossHint, hintFor } from './bossHint.js';
import { CLAUSE_LINES } from './clauseLines.js';
import { perksOf } from '../game/subscriberPerks.js';
import { createClauseStrip } from './clauseStrip.js';
import { COOK_EVENTS, cookLines } from './cookLines.js';
import { el } from './dom.js';
import { contractDue, deskFloor } from '../game/careers.js';
import { roomLine } from './fileLines.js';
import { createFairCall } from './fairCall.js';
import { createFloorTitle } from './floorTitle.js';
import { countedOut, gravityLine } from './gravityLines.js';
import { GROWTH_EVENTS, growthLine } from './growthLines.js';
import { HOLDING_EVENTS, holdingLine } from './holdingLines.js';
import { createHudBand } from './hudBand.js';
import { createHudStrip } from './hudStrip.js';
import { createLobAim } from './lobAim.js';
import { listenForMenuKeys } from './menuKeys.js';
import { createNotices } from './notices.js';
import { listenForNews } from './notify.js';
import { bankPanel } from './panels/bank.js';
import { careersPanel } from './panels/careers.js';
import { filePanel } from './panels/file.js';
import { cotPanel } from './panels/cot.js';
import { createPanelHost } from './panels/host.js';
import { lockerPanel } from './panels/locker.js';
import { offerPanel } from './panels/offer.js';
import { mailPanel } from './panels/mail.js';
import { prepPanel } from './panels/prep.js';
import { shopPanel } from './panels/shop.js';
import { createPauseCard } from './pauseCard.js';
import { portraitOf } from './portraits.js';
import { createPrompts } from './prompts.js';
import { createResultsCard } from './resultsCard.js';
import { createRoomCardView } from './roomCardView.js';
import { createNoticeCard } from './noticeCard.js';
import { createSegmentCard, offerCard, playCard } from './segmentCard.js';
import { SHOW_EVENTS, cameFor, showLine } from './showLines.js';
import { createTermClock } from './termClock.js';
import { createWorldUi } from './worldUi.js';

/** The kinds of station that open a panel, which has the same name. */
const STATION_PANELS = Object.freeze(['cot', 'bank', 'shop', 'locker', 'mail', 'careers', 'file']);

/**
 * `again` is the way to somebody else, { text, go }, and `toReel` the way to the Highlight Reel;
 * null when there is none. `sound` is how loud the player wants it, from settings.js; `settingsCard` is where it is changed; `play`
 * makes one of the panels' sounds. `teach` is for somebody new, who is told the keys. `arrived` is whether
 * the page starts as if from the stairs.
 * `visit` is the visit to a saved world, { keeper, code }, or null. `keepFile` is told of the contestant's file as a run of The Season ends and whenever it changes Backstage, and `keepPicks` of the class and the Term as one begins.
 * `two` is what drives a game for two, from duo.js.
 */
export function createFloorUi({ sim, input, hud, sound, settingsCard, two = false, play = () => {}, again = null, toReel = null, teach = false, arrived = false, visit = null, keepFile = () => {}, keepPicks = () => {} }) {
  const { game } = sim;
  const root = el('div', { id: 'ui' });
  const lower = el('div', { className: 'lower' });
  root.append(lower);
  document.body.append(root);
  // The HUD's own words go over Clause's, and over whatever of the band holds those up.
  const liftWords = () => {
    const { bottom, height } = lower.getBoundingClientRect();
    hud.lift = height + Math.max(0, (hud.skillBarTop ?? bottom) - bottom);
  };
  const watch = new ResizeObserver(liftWords);
  for (const each of [lower, root]) watch.observe(each);
  const band = createHudBand({ parent: root, game, audience: hud.audience, portraitOf });
  const world = visit && createWorldUi({ parent: root, corner: band.corner, sim, input, goodbye: two?.goodbye, ...visit });
  const speech = document.getElementById('speech');
  const clause = createClauseStrip(lower);
  if (speech) lower.append(speech);
  const card = createRoomCardView(root);
  const segmentCard = createSegmentCard(root);
  const possession = createNoticeCard(root, { game, dungeonOf: () => sim.floor.dungeon });
  const strip = createHudStrip({ band, game });
  const notices = createNotices(root);
  const bossHint = createBossHint(root);
  const title = createFloorTitle(root);
  const results = createResultsCard({
    parent: root, game, again, downedBy: () => hud.downedBy, command: (given) => input.queueCommand(given),
    toReel: world && toReel ? () => world.leave(toReel) : toReel,
    toWorlds: world && (() => world.leave()),
    // The stairs are the interact key, so the button is one more way to press it.
    press: () => window.dispatchEvent(new KeyboardEvent('keydown', { code: codeFor('interact') })),
  });
  // The rules let the key pass on the last card of a saved world, so what it does there is done here.
  if (world) {
    sim.onBeforeStep(() => {
      if (game.gameState === 'results' && game.nextFloor === null && game.local().intent.interactPressed) world.leave();
    });
  }
  /** Whether the friend is in there still. Whoever is left has the clock to themselves. */
  const together = () => game.contestants.length > 1;
  const pause = createPauseCard({
    parent: root, onSettings: settingsCard.open, season: Boolean(game.season), isBackstage: () => Boolean(game.season?.backstage), two, together, world: world && {
      code: world.code, link: world.link, onLeave: () => world.leave(),
      undoes() {
        if (world.unsaved) return null; // The room is the friend's now, and nothing in it is undone.
        if (together()) return sim.rooms.rooms.some(({ state }) => state === 'live') ? 'apart' : null;
        const room = sim.rooms.fightOf(game.local().body);
        return room && (room.encore ? 'segment' : 'room');
      },
    },
  });
  const cut = el('div', { id: 'cut', 'aria-hidden': 'true' }); // the black between two rooms of a season
  document.body.append(cut);

  const doorOnHold = () => sim.rooms.onHoldNear(game.local().body);
  const term = createTermClock(root);
  const say = (event, vars = {}) => clause.say(event, { name: game.local().name ?? 'the contestant', ...vars });
  let lastOpened = null; // the last Parcel of the local contestant's, and what was in it
  const panels = createPanelHost({
    parent: root, sim, input, play, toast: (text) => hud.pushToast(text),
    makers: {
      prep: (given) => prepPanel({ ...given, portrait: portraitOf, atDoor: () => Boolean(doorOnHold()), aimLob: (itemId) => createLobAim({ sim, itemId }) }),
      bank: bankPanel,
      shop: shopPanel,
      locker: lockerPanel,
      mail: (given) => mailPanel({ ...given, lastOpened: () => lastOpened }),
      careers: (given) => careersPanel({ ...given, say, again: () => panels.show('careers', { station: given.station }) }),
      file: filePanel,
      offer: offerPanel,
      cot: (given) => cotPanel({ ...given, skillName: (id) => SKILLS[id].name }),
    },
  });

  // ---- What Clause has to say -------------------------------------------------
  const isMe = ({ id }) => id === game.localId;
  const bossIn = (roomId) => [...(sim.floor.enemies?.enemies.values() ?? [])].find((monster) => monster.boss && monster.roomId === roomId);
  let bossRoom = null; // { roomId, kind, monster } of the boss being fought
  game.events.on('roomLive', ({ roomId }) => {
    const boss = bossIn(roomId);
    bossRoom = boss ? { roomId, kind: boss.kind, monster: boss.bossName ?? boss.name } : null;
    const rider = [...sim.floor.enemies.enemies.values()].find((monster) => monster.rider && monster.roomId === roomId)?.rider;
    const own = `bossLive.${boss?.kind}`;
    const fine = CLAUSES[game.season?.contract.clause]?.fine;
    const remembered = game.season && roomLine(game.local().file, {
      name: game.local().name, stop: game.season.stop + 1, arena: roomOf(game.season), rematch: game.season.contract.rematch ? game.season.rematch : null,
    });
    if (remembered) clause.sayLine('roomLive', remembered.text);
    else if (fine) clause.sayLine('roomLive', fine);
    else say(isFirstEased(game, roomId) ? 'hardshipLive' : boss ? (Object.hasOwn(CLAUSE_LINES, own) ? own : 'bossLive') : rider ? 'riderLive' : 'roomLive', { monster: bossRoom?.monster ?? RIDERS[rider]?.name });
  });
  game.events.on('roomCleared', ({ roomId }) => {
    const boss = bossRoom?.roomId === roomId ? bossRoom : null;
    const own = `bossCleared.${boss?.kind}`;
    if (!blockOf(game.turf, roomId)) say(boss ? (Object.hasOwn(CLAUSE_LINES, own) ? own : 'bossCleared') : (game.season ? null : milestoneOf(tallyOf(game.rooms))) ?? 'roomCleared', { monster: boss?.monster });
  });
  // On a floor that gangs hold, what changes hands.
  for (const type of ['blockTaken', 'gangBroken', 'towerUnsealed', 'raidCalled', 'raidWon', 'blockLost']) {
    game.events.on(type, ({ roomId, gang }) => say(type, { block: sim.floor.dungeon.rooms[roomId].name, gang: GANGS[gang]?.name }));
  }
  // On the floor whose towns are come for, what is held and what is lost.
  for (const type of HOLDING_EVENTS) {
    game.events.on(type, (event) => {
      const line = holdingLine(type, event, sim.floor.dungeon.rooms);
      say(line.event, line.vars);
    });
  }
  game.events.on('guardLeft', ({ roomId, gang, left }) => {
    const { name, bossName = name } = bossIn(roomId);
    notices.push({
      kind: 'guards', title: `${bossName} is a guard short`, seconds: 4, names: [bossName],
      join: ({ names }) => ({ title: `${names.length + 1} gang leaders are a guard short`, names: [...names, bossName], text: [...names, bossName].join(', ') }),
      text: `${sim.floor.dungeon.rooms[roomId].name}, ${GANGS[gang].name}. ${left === 0 ? 'No guards are left.' : `${left === 1 ? 'One guard is' : `${left} guards are`} left.`}`,
    });
  });
  game.events.on('shortcutOpened', ({ says }) => say(says));
  // What the water does is news once. A time that something else was being said does not count.
  const heard = new Set();
  const sayOnce = (event, vars) => { if (!heard.has(event) && say(event, vars)) heard.add(event); };
  game.events.on('tideTurned', ({ to }) => { if (to === 'high') sayOnce('tideTurned'); });
  game.events.on('causewayRidden', (event) => { if (isMe(event)) sayOnce('causewayRidden'); });
  for (const type of ['bossEbbed', 'bossReturned', 'bossStayed']) {
    game.events.on(type, ({ kind, first }) => { if (!first) sayOnce(type, { monster: LIVE_MONSTERS[kind].name }); }); // As she first comes in she is not back.
  }
  game.events.on('tagged', (event) => { if (isMe(event)) sayOnce('tagged'); });
  game.events.on('turnedOver', ({ kind }) => sayOnce('turnedOver', { monster: LIVE_MONSTERS[kind].name }));
  for (const type of ['switchThrown', 'switchHeld', 'slammed']) {
    game.events.on(type, (event) => {
      const line = gravityLine(type, event, game.contestants);
      if (line) sayOnce(line.event, line.vars);
    });
  }
  for (const type of GROWTH_EVENTS) {
    game.events.on(type, (event) => {
      const line = growthLine(type, event, game.contestants);
      if (line) sayOnce(line.event, line.vars);
    });
  }
  for (const type of COOK_EVENTS) {
    game.events.on(type, (event) => {
      const line = cookLines(type, event, game.contestants).find(({ event: about }) => !heard.has(about));
      if (line) sayOnce(line.event, line.vars);
    });
  }
  // Whose place is whose, on the floor that two shows have booked.
  const billingLine = createBillingTeller();
  for (const type of BILLING_EVENTS) {
    game.events.on(type, (event) => {
      const line = billingLine(type, event, { billing: game.billing, rooms: sim.floor.dungeon.rooms, bossName: bossRoom?.monster });
      (line.once ? sayOnce : say)(line.event, line.vars);
    });
  }
  game.events.on('neighbourCame', (event) => say(`neighbour.${event.does}`, { ...cameFor(event, game.contestants), monster: bossRoom?.monster }));
  game.events.on('segmentOffered', () => say('segmentOffered'));
  game.events.on('segmentStarted', ({ segment }) => say(Object.hasOwn(PLAYS, segment) ? `segmentStarted.${segment}` : 'segmentStarted'));
  game.events.on('segmentOver', ({ won }) => say(won ? 'segmentWon' : 'segmentLost'));
  for (const type of ['contractSigned', 'waveArrived', 'courierStopped', 'courierLeft', 'reviverBroken', 'groundHeld', 'termWarning', 'termLapsed']) game.events.on(type, () => say(type));
  game.events.on('voteClosed', ({ side }) => say(side === 'help' ? 'voteHelp' : 'voteTrouble'));
  game.events.on('crowdActed', ({ act, side }) => {
    hud.pushToast(CROWD_ACTS[act].cry.toUpperCase());
    say(side === 'help' ? 'crowdHelped' : 'crowdTroubled');
  });
  for (const type of ['dareMade', 'dareMet', 'dareLost']) game.events.on(type, () => say(type));
  game.events.on('rematchWon', ({ royalties }) => {
    hud.pushToast(`REMATCH WON: ${royalties} ROYALTIES`);
    say('rematchWon');
  });
  game.events.on('offersRedrawn', ({ id }) => { if (id === game.localId) hud.pushToast('A SECOND READING'); });
  // What the run leaves is kept as it ends, and again once an Addendum has been picked to come back.
  for (const type of ['runEnded', 'runStarted', 'fileChanged']) game.events.on(type, () => { if (game.season) keepFile(game.local().file); });
  game.events.on('runStarted', () => { if (game.season) keepPicks({ cls: game.local().sheet.cls, term: game.season.term !== null }); });
  game.events.on('classTaken', (event) => { if (isMe(event)) say('classTaken', { cls: CLASSES[event.cls].name }); });
  game.events.on('termSet', ({ on }) => hud.pushToast(on ? `THE TERM IS ON: ${TERM_SECONDS / 60} MINUTES, THEN THE FLOOR COLLECTS HEALTH` : 'THE TERM IS OFF'));
  game.events.on('signRefused', () => hud.pushToast('YOU CANNOT PAY WHAT THAT DOOR ASKS'));
  game.events.on('pricePaid', (event) => { if (isMe(event)) hud.pushToast(`PAID: ${event.paid.toUpperCase()}`); });
  for (const type of ['addendumSigned', 'encoreBegan']) game.events.on(type, (event) => { if (isMe(event)) say(type); });
  game.events.on('combo', (event) => { if (event.sourceId === game.localId || !game.contestants.some(({ id }) => id === event.sourceId)) say('combo'); });
  for (const type of ['contestantDied', 'escaped', 'reviveUsed', 'rested']) {
    game.events.on(type, (event) => { if (isMe(event)) say(type); });
  }
  game.events.on('commandDone', (event) => { if (isMe(event) && event.type === 'deposit') say('deposited'); });
  for (const type of SHOW_EVENTS) {
    game.events.on(type, (event) => { if (isMe(event)) clause.sayLine(type, showLine(type, event)); });
  }
  game.events.on('parcelOpened', (event) => { if (isMe(event)) lastOpened = event; });
  listenForNews({ game, notices, isMe });
  // Whoever comes back to a saved world is told of the second bar once there is something on it, and of nothing else.
  const knowsSwap = !teach && game.local().sheet.spare.some(Boolean);
  const prompts = teach || visit ? createPrompts({ parent: lower, game, isMe, known: knowsSwap ? ['swap'] : [] }) : null;
  /** Whether a monster is winding up a blow that would land here. */
  const aboutToHurt = (body) => [...(sim.floor.enemies?.enemies.values() ?? [])]
    .some((enemy) => enemy.alive && telegraphOf(enemy).some((area) => !area.helps && covers(area, body)));
  /** What the prompts go by, or null once the contestant is past needing any. */
  function lesson() {
    const { body, sheet } = game.local();
    if (game.sandbox || game.season || game.mode !== 'player' || game.gameState !== 'playing' || panels.name || pause.paused) return null;
    const { restorative } = sheet.belt;
    return {
      basics: game.floorNumber === 1 && (visit ? teach : sheet.level <= 2), // A world lifts a newcomer to its own level.
      hasSpare: sheet.spare.some(Boolean),
      live: sim.rooms.isLive(body), inTheRed: aboutToHurt(body), atCurtain: Boolean(doorOnHold()),
      health: body.hp / body.maxHp, hasFood: Boolean(restorative) && countOf(sheet.items, restorative) > 0,
    };
  }
  game.events.on('runStarted', () => {
    clause.clear();
    notices.clear();
    panels.close({ quiet: true });
  });
  /** Only the show's own floors have a name to put up. */
  const announceFloor = () => {
    if (game.season) {
      if (game.season.backstage) {
        title.showBackstage(`Three floors, one take. Who is ${game.local().name} tonight?`, game.time);
        return;
      }
      const { season } = game.state();
      const foot = { safe: 'Nothing in here is trying to kill you', keeper: 'Look in first. The door shuts behind you', boss: 'Look in first. The door shuts behind you' };
      title.showRoom({ ...season, floor: game.floorNumber }, sim.floor.dungeon.rooms[0].name, foot[season.kind] ?? GOALS[season.goal]?.objective ?? `Clear it for ${rewardFor(season.reward)}`, game.time);
      return;
    }
    if (!game.sandbox && sim.floor.dungeon?.theme === FLOORS[game.floorNumber]?.theme) title.show(game.floorNumber, game.time);
  };
  const fairCall = createFairCall({
    sim,
    // For two the clock runs on behind the pause card, so that it stands still does not say whether the card is up.
    free: () => game.gameState === 'playing' && game.mode === 'player' && !panels.name && !pause.shown && !pause.paused,
    open: () => panels.show('careers'),
  });
  game.events.on('floorChanged', () => {
    panels.close({ quiet: true });
    announceFloor();
    fairCall.arrive();
  });
  game.events.on('seasonFloor', () => say('floorChanged'));
  game.events.on('chamberChanged', () => {
    notices.clear(); // What was still waiting to be said was of the last room.
    announceFloor();
  });
  announceFloor();
  if (arrived) fairCall.arrive();
  game.events.on('stationUsed', ({ id, roomId, station }) => {
    if (id !== game.localId || !STATION_PANELS.includes(station) || pause.shown) return;
    // Points spend themselves in a season, so without a perk to pick or to read there is only the rest.
    const { picked, waiting } = perksOf(game.local().sheet);
    if (game.season && station === 'cot' && picked + waiting === 0) return;
    if (station === 'careers' && !contractDue(game.local().sheet, deskFloor(game))) {
      hud.pushToast(game.local().sheet.second ? 'YOU HAVE SIGNED TWICE. THE DESK IS WORRIED FOR YOU.' : 'YOU HAVE ALREADY SIGNED. ONCE WAS PLENTY.');
      return;
    }
    const at = sim.floor.interactables.stations.find((entry) => entry.roomId === roomId && entry.station === station);
    panels.show(station, { station: at });
  });

  game.events.on('deskOpened', ({ id, roomId }) => {
    if (id === game.localId) panels.show('offer', { station: sim.floor.interactables.offers.find((offer) => offer.desk && offer.roomId === roomId) });
  });

  /** The card that is up, or null. The panels hold their own keys. */
  const openMenu = () => (panels.name ? null : pause.shown ? pause.root : results.shown ? results.root : null);
  if (game.season) listenForMenuKeys(openMenu, { arrows: false });

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat || panels.name || game.gameState !== 'playing' || game.mode !== 'player') return;
    pause.toggle();
  });
  window.addEventListener('keydown', (event) => {
    if (actionOf(event.code) !== 'mute' || event.repeat || event.metaKey || event.ctrlKey || event.target.matches?.('input:not([type=range]), textarea')) return;
    sound.set({ muted: !sound.now.muted });
    hud.pushToast(sound.now.muted ? `SOUND OFF. ${nameFor('mute')} FOR SOUND.` : 'SOUND ON');
  }, true); // Before the panels, which keep the keys they are open for.

  /** The contract on the door at hand, as the card shows it, or null. */
  function contractAtHand() {
    const door = game.gameState === 'playing' && !game.season.leaving && !panels.modal ? sim.floor.interactables.doorInReach(game.local().body) : null;
    if (door?.way !== 'out' || door.contract === null) return null;
    const { contracts, stops, stop } = game.season;
    const { monsters, reward, premium, clause: signed, later, goal, price, rated, rematch } = contracts[door.contract];
    const me = game.local();
    return { foes: foesInside(monsters), contract: { reward, premium, venture: reward.kind === 'addendum' && venturesFor(reward.sponsor, game.contestants.map(({ sheet }) => sheet)).length > 0, clause: signed, later, goal, rated, rematch: rematch ? game.season.rematch : null, crowd: game.season.verdict, deals: game.season.backstage && SPONSORS[reward.sponsor].deals, price: price && { text: priceName(price, me), short: !canPay(price, me) }, room: arenaName(stops[stop + 1]) } };
  }

  /** The class whose mark is at hand Backstage, as the card shows it, or null. */
  function partAtHand() {
    if (!game.season.backstage || panels.name) return null;
    const { body, file, sheet } = game.local();
    const { station, cls } = sim.floor.interactables.thingInReach(body) ?? {};
    if (station !== 'mark') return null;
    const { weapon, skills } = startOf(file, cls);
    return { part: { cls, weapon, skills, career: careerOf(file, cls), own: cls === sheet.cls } };
  }
  function syncSegment() {
    const floor = game.floorNumber;
    const { segment } = game;
    const playing = game.gameState === 'playing';
    possession.sync(playing);
    const alive = segment ? [...sim.floor.enemies.enemies.values()].filter((monster) => monster.alive && monster.roomId === segment.roomId).length : 0;
    segmentCard.sync(
      playing && !panels.modal ? offerCard({ sign: sim.floor.interactables.sign, floor, contestant: game.local(), contestants: game.contestants }) : null,
      playing ? playCard({ segment, floor, alive }) : null,
    );
  }

  function syncRoomCard() {
    const signing = game.season && (contractAtHand() ?? partAtHand());
    if (signing) {
      card.sync(signing);
      return;
    }
    // In a season they start at the door, so its card waits for the title to go.
    const near = game.gameState === 'playing' && !panels.modal && !(game.season && title.up) ? roomToRead(sim.rooms, game.local()) : null;
    const room = near?.room;
    card.sync(
      room ? roomCard({ floor: sim.floor, placed: sim.placedIn?.(room.id) ?? [] }, room) : null,
      room ? sim.floor.dungeon.rooms.find(({ id }) => id === room.id)?.name : null,
    );
  }

  return {
    panels,
    clause,
    world,
    /** Whether the clock stands still. The pause card does not stop it for two: the other one is still fighting. */
    get paused() { return pause.paused || Boolean(world?.stopped); },
    /** Whether a panel hides the whole floor. */
    get covers() { return Boolean(panels.modal); },
    sync() {
      // The skill bar is drawn on the canvas, so what stands over it asks where it is.
      const top = hud.skillBarTop;
      if (top && root.dataset.barTop !== String(top)) {
        root.dataset.barTop = String(top);
        root.style.setProperty('--over-bar', `${Math.round(window.innerHeight - top)}px`);
        liftWords();
      }
      // Nobody reads a list of keys with something coming at them.
      if (together() && pause.shown && sim.rooms.isLive(game.local().body)) {
        settingsCard.close();
        pause.set(false);
      }
      pause.sync();
      clause.sync(game.time);
      if (!heard.has('countOut') && countedOut(sim.floor.enemies?.enemies.values() ?? [])) sayOnce('countOut');
      syncRoomCard();
      syncSegment();
      fairCall.sync();
      panels.sync(game.time);
      const state = game.state();
      const playing = state.gameState === 'playing';
      strip.sync({ visible: playing && !game.sandbox });
      band.sync({ state, sides: hud.skillBarSides ?? [0, 0], foot: hud.skillBarFoot ?? 0, counting: playing && !game.sandbox, covered: openMenu() !== null });
      notices.sync(game.time, { hold: !playing || Boolean(panels.name) || Boolean(root.querySelector('#boss-card:not([hidden])')) || sim.rooms.isLive(game.local().body) });
      title.sync(game.time, playing && !panels.name && (Boolean(game.season) || !sim.rooms.isLive(game.local().body)));
      term.sync(playing ? game.season?.term ?? null : null, state.season?.kind === 'safe');
      cut.classList.toggle('shut', Boolean(game.season?.leaving));
      bossHint.sync(playing && !panels.name ? hintFor(sim.floor.enemies?.enemies.values() ?? []) : null);
      results.sync(state);
      prompts?.sync(lesson());
      root.classList.toggle('panel-open', Boolean(panels.name));
      root.classList.toggle('over', results.shown);
      root.classList.toggle('downed', state.gameState === 'deathCard');
    },
    getInfo: () => ({
      strip: strip.getInfo(), band: band.getInfo(), notice: notices.text, noticed: notices.said, results: results.shown, prompt: prompts?.text ?? null, panel: panels.name, clause: clause.text, roomCard: card.text(), segment: segmentCard.text(), possession: possession.text(), paused: pause.paused,
    }),
  };
}
