// Everything laid over the floor in HTML: Clause's strip, the card at a door, the panels
// and the pause card. The canvas HUD draws what changes every frame; this is what is read.
// It reads state, listens to events and queues commands. It never changes state.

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
import { foesInside, roomCard } from '../game/roomCard.js';
import { roomToRead } from '../game/screening.js';
import { covers, telegraphOf } from '../game/telegraph.js';
import { TERM_SECONDS } from '../game/term.js';
import { CLASSES, SKILLS } from '../game/content/index.js';
import { arenaName } from '../world/floors/chambers.js';
import { FLOORS } from '../world/floors/index.js';
import { perksOf } from '../game/subscriberPerks.js';
import { createClauseStrip } from './clauseStrip.js';
import { el } from './dom.js';
import { roomLine } from './fileLines.js';
import { createFairCall } from './fairCall.js';
import { createFloorTitle } from './floorTitle.js';
import { createHudBand } from './hudBand.js';
import { createHudStrip } from './hudStrip.js';
import { listenForMenuKeys } from './menuKeys.js';
import { createNotices } from './notices.js';
import { listenForNews } from './notify.js';
import { bankPanel } from './panels/bank.js';
import { careersPanel } from './panels/careers.js';
import { filePanel } from './panels/file.js';
import { cotPanel } from './panels/cot.js';
import { createPanelHost } from './panels/host.js';
import { lockerPanel } from './panels/locker.js';
import { mailPanel } from './panels/mail.js';
import { prepPanel } from './panels/prep.js';
import { shopPanel } from './panels/shop.js';
import { createPadMenu } from './padMenu.js';
import { createPauseCard } from './pauseCard.js';
import { portraitOf } from './portraits.js';
import { createPrompts } from './prompts.js';
import { createResultsCard } from './resultsCard.js';
import { createRoomCardView } from './roomCardView.js';
import { SHOW_EVENTS, showLine } from './showLines.js';
import { createTermClock } from './termClock.js';

/** The kinds of station that open a panel, which has the same name. */
const STATION_PANELS = Object.freeze(['cot', 'bank', 'shop', 'locker', 'mail', 'careers', 'file']);

/**
 * `again` is the way to somebody else, { text, go }, and `toReel` the way to the Highlight Reel;
 * null when there is none. `sound` is how loud the player wants it, from settings.js; `play`
 * makes one of the panels' sounds. `keepFile` is told of the contestant's file as a run of The Season ends and whenever it changes Backstage, and `keepPicks` of the class and the Term as one begins. `arrived` is whether the page starts as if from the stairs.
 */
export function createFloorUi({ sim, input, hud, sound, two = false, play = () => {}, again = null, toReel = null, teach = false, arrived = false, keepFile = () => {}, keepPicks = () => {} }) {
  const slotKeys = () => input.keyNames().skills;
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
  const speech = document.getElementById('speech');
  const clause = createClauseStrip(lower);
  if (speech) lower.append(speech);
  const card = createRoomCardView(root);
  const beaten = new Map(); // floor number -> the boss that was beaten there, this run
  const band = createHudBand({ parent: root, game, audience: hud.audience, portraitOf });
  const strip = createHudStrip({ band, game, keyNames: () => input.keyNames() });
  const notices = createNotices(root);
  const title = createFloorTitle(root);
  const results = createResultsCard({
    parent: root, game, again, toReel, beaten, downedBy: () => hud.downedBy, command: (given) => input.queueCommand(given),
    // The stairs are the interact key, so the button is one more way to press it.
    press: () => window.dispatchEvent(Object.assign(new KeyboardEvent('keydown', { code: 'KeyE' }), { fromPad: input.device === 'pad' })),
  });
  const pause = createPauseCard({ parent: root, sound, input, season: Boolean(sim.game.season), two, isBackstage: () => Boolean(sim.game.season?.backstage) });
  const cut = el('div', { id: 'cut', 'aria-hidden': 'true' }); // the black between two rooms of a season
  document.body.append(cut);

  const doorOnHold = () => sim.rooms.onHoldNear(game.local().body);
  const term = createTermClock(root);
  const say = (event, vars = {}) => clause.say(event, { name: game.local().name ?? 'the contestant', ...vars });
  let lastOpened = null; // the last Parcel of the local contestant's, and what was in it
  const panels = createPanelHost({
    parent: root, sim, input, play, toast: (text) => hud.pushToast(text),
    makers: {
      prep: (given) => prepPanel({ ...given, portrait: portraitOf, lobAt: doorOnHold }),
      bank: bankPanel,
      shop: shopPanel,
      locker: lockerPanel,
      mail: (given) => mailPanel({ ...given, lastOpened: () => lastOpened }),
      careers: (given) => careersPanel({ ...given, say }),
      file: filePanel,
      cot: (given) => cotPanel({ ...given, skillName: (id) => SKILLS[id].name }),
    },
  });

  // ---- What Clause has to say -------------------------------------------------
  const isMe = ({ id }) => id === game.localId;
  const bossIn = (roomId) => [...(sim.floor.enemies?.enemies.values() ?? [])].find((monster) => monster.boss && monster.roomId === roomId);
  let bossRoom = null; // { roomId, monster } of the boss being fought
  game.events.on('roomLive', ({ roomId }) => {
    const boss = bossIn(roomId);
    bossRoom = boss ? { roomId, monster: boss.bossName ?? boss.name } : null;
    const fine = CLAUSES[game.season?.contract.clause]?.fine;
    const remembered = game.season && roomLine(game.local().file, {
      name: game.local().name, stop: game.season.stop + 1, arena: roomOf(game.season), rematch: game.season.contract.rematch ? game.season.rematch : null,
    });
    if (remembered) clause.sayLine('roomLive', remembered.text);
    else if (fine) clause.sayLine('roomLive', fine);
    else say(boss ? 'bossLive' : 'roomLive', { monster: bossRoom?.monster });
  });
  game.events.on('roomCleared', ({ roomId }) => {
    const boss = bossRoom?.roomId === roomId ? bossRoom : null;
    if (boss) beaten.set(game.floorNumber, boss.monster);
    say(boss ? 'bossCleared' : 'roomCleared', { monster: boss?.monster });
  });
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
  listenForNews({ game, notices, isMe, slotKeys, keyNames: () => input.keyNames() });
  const prompts = teach ? createPrompts({ parent: lower, game, isMe }) : null;
  /** Whether a monster is winding up a blow that would land here. */
  const aboutToHurt = (body) => [...(sim.floor.enemies?.enemies.values() ?? [])]
    .some((enemy) => enemy.alive && telegraphOf(enemy).some((area) => !area.helps && covers(area, body)));
  /** What the prompts go by, or null once the contestant is past needing any. */
  function lesson() {
    const { body, sheet } = game.local();
    if (game.sandbox || game.season || game.mode !== 'player' || game.gameState !== 'playing' || panels.name || pause.paused) return null;
    if (game.floorNumber > 1 || sheet.level > 2) return null;
    const { restorative } = sheet.belt;
    return {
      live: sim.rooms.isLive(body), inTheRed: aboutToHurt(body), atCurtain: Boolean(doorOnHold()),
      health: body.hp / body.maxHp, hasFood: Boolean(restorative) && countOf(sheet.items, restorative) > 0,
    };
  }
  game.events.on('runStarted', () => {
    beaten.clear();
    clause.clear();
    notices.clear();
    panels.close({ quiet: true });
  });
  /** Only the show's own floors have a name to put up. */
  const announceFloor = () => {
    if (game.season) {
      if (game.season.backstage) {
        title.showBackstage(`Eleven rooms, one take. Who is ${game.local().name} tonight?`, game.time);
        return;
      }
      const { season } = game.state();
      const foot = { safe: 'Nothing in here is trying to kill you', keeper: 'Look in first. The door shuts behind you', boss: 'Look in first. The door shuts behind you' };
      title.showRoom(season, sim.floor.dungeon.rooms[0].name, foot[season.kind] ?? GOALS[season.goal]?.objective ?? `Clear it for ${rewardFor(season.reward)}`, game.time);
      return;
    }
    if (!game.sandbox && sim.floor.dungeon?.theme === FLOORS[game.floorNumber]?.theme) title.show(game.floorNumber, game.time);
  };
  const fairCall = createFairCall({
    sim,
    free: () => game.gameState === 'playing' && game.mode === 'player' && !panels.name && !pause.paused,
    open: () => panels.show('careers'),
  });
  game.events.on('floorChanged', () => {
    panels.close({ quiet: true });
    announceFloor();
    fairCall.arrive();
  });
  game.events.on('chamberChanged', () => {
    notices.clear(); // What was still waiting to be said was of the last room.
    announceFloor();
  });
  announceFloor();
  if (arrived) fairCall.arrive();
  game.events.on('stationUsed', ({ id, roomId, station }) => {
    if (id !== game.localId || !STATION_PANELS.includes(station)) return;
    // Points spend themselves in a season, so without a perk to pick or to read there is only the rest.
    const { picked, waiting } = perksOf(game.local().sheet);
    if (game.season && station === 'cot' && picked + waiting === 0) return;
    if (station === 'careers' && game.local().sheet.cls) {
      hud.pushToast('YOU HAVE ALREADY SIGNED. ONCE WAS PLENTY.');
      return;
    }
    const at = sim.floor.interactables.stations.find((entry) => entry.roomId === roomId && entry.station === station);
    panels.show(station, { station: at });
  });

  /** The menu that is up, or null. */
  const openMenu = () => (panels.name ? panels.root : pause.shown ? pause.root : results.shown ? results.root : null);
  listenForMenuKeys(() => (panels.name ? null : openMenu())); // The panels hold their own keys.
  createPadMenu({
    openMenu,
    canPause: () => game.gameState === 'playing' && game.mode === 'player',
    whileOpen: () => input.leavePad(),
  });
  input.leavePad(); // What chose the last screen is not the first swing.

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat || panels.name || game.gameState !== 'playing' || game.mode !== 'player') return;
    pause.toggle();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyN' || event.repeat || event.metaKey || event.ctrlKey || event.target.matches?.('input:not([type=range]), textarea')) return;
    sound.set({ muted: !sound.now.muted });
    hud.pushToast(sound.now.muted ? 'SOUND OFF. N FOR SOUND.' : 'SOUND ON');
  }, true); // Before the panels, which keep the keys they are open for.

  /** The contract on the door at hand, as the card shows it, or null. */
  function contractAtHand() {
    const door = game.gameState === 'playing' && !game.season.leaving && !panels.modal ? sim.floor.interactables.doorInReach(game.local().body) : null;
    if (door?.way !== 'out' || door.contract === null) return null;
    const { contracts, stops, stop } = game.season;
    const { monsters, reward, premium, clause: signed, later, goal, price, rated, rematch } = contracts[door.contract];
    const me = game.local();
    return { foes: foesInside(monsters), contract: { reward, premium, venture: reward.kind === 'addendum' && venturesFor(reward.sponsor, game.contestants.map(({ sheet }) => sheet)).length > 0, clause: signed, later, goal, rated, rematch: rematch ? game.season.rematch : null, crowd: game.season.verdict, deals: game.season.backstage && SPONSORS[reward.sponsor].deals, price: price && { text: priceName(price, me), short: !canPay(price, me) }, room: arenaName(stops[stop + 1]), key: input.keyNames().interact } };
  }

  /** The class whose mark is at hand Backstage, as the card shows it, or null. */
  function partAtHand() {
    if (!game.season.backstage || panels.name) return null;
    const { body, file, sheet } = game.local();
    const { station, cls } = sim.floor.interactables.thingInReach(body) ?? {};
    if (station !== 'mark') return null;
    const { weapon, skills } = startOf(file, cls);
    return { part: { cls, weapon, skills, career: careerOf(file, cls), own: cls === sheet.cls, keys: input.keyNames() } };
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
    get menuOpen() { return openMenu() !== null; },
    /** Whether the clock stands still. It never does for two: the other one is still fighting. */
    get paused() { return pause.paused && !two; },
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
      if (two && pause.shown && sim.rooms.isLive(game.local().body)) pause.set(false);
      clause.sync(game.time);
      syncRoomCard();
      fairCall.sync();
      panels.sync(game.time);
      const state = game.state();
      const playing = state.gameState === 'playing';
      strip.sync({ visible: playing && !game.sandbox });
      band.sync({ state, sides: hud.skillBarSides ?? [0, 0], foot: hud.skillBarFoot ?? 0, counting: playing && !game.sandbox, covered: openMenu() !== null });
      notices.sync(game.time, { hold: !playing || Boolean(panels.name) || sim.rooms.isLive(game.local().body) });
      title.sync(game.time, playing && !panels.name && (Boolean(game.season) || !sim.rooms.isLive(game.local().body)));
      term.sync(playing ? game.season?.term ?? null : null, state.season?.kind === 'safe');
      cut.classList.toggle('shut', Boolean(game.season?.leaving));
      results.sync(state);
      prompts?.sync(lesson());
      root.classList.toggle('panel-open', Boolean(panels.name));
      root.classList.toggle('over', results.shown);
    },
    getInfo: () => ({
      strip: strip.getInfo(), band: band.getInfo(), notice: notices.text, noticed: notices.said, results: results.shown, prompt: prompts?.text ?? null, panel: panels.name, clause: clause.text, roomCard: card.text(), paused: pause.paused,
    }),
  };
}
