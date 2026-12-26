// Everything laid over the floor in HTML: Clause's strip, the card at a door, the panels
// and the pause card. The canvas HUD draws what changes every frame; this is what is read.
// It reads state, listens to events and queues commands. It never changes state.

import { GANGS } from '../game/content/live/gangs.js';
import { blockOf } from '../game/turf.js';
import { isFirstEased } from '../game/hardship.js';
import { countOf } from '../game/pack.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { RIDERS } from '../game/content/live/riders.js';
import { PLAYS } from '../game/plays/index.js';
import { actionOf, codeFor, nameFor } from '../input/keys.js';
import { roomCard } from '../game/roomCard.js';
import { roomToRead } from '../game/screening.js';
import { covers, telegraphOf } from '../game/telegraph.js';
import { SKILLS } from '../game/content/index.js';
import { FLOORS } from '../world/floors/index.js';
import { milestoneOf, tallyOf } from '../render/boardView.js';
import { BILLING_EVENTS, createBillingTeller } from './billingLines.js';
import { createBossHint, hintFor } from './bossHint.js';
import { CLAUSE_LINES } from './clauseLines.js';
import { createClauseStrip } from './clauseStrip.js';
import { COOK_EVENTS, cookLines } from './cookLines.js';
import { el } from './dom.js';
import { contractDue, deskFloor } from '../game/careers.js';
import { createFairCall } from './fairCall.js';
import { createFloorTitle } from './floorTitle.js';
import { countedOut, gravityLine } from './gravityLines.js';
import { GROWTH_EVENTS, growthLine } from './growthLines.js';
import { HOLDING_EVENTS, holdingLine } from './holdingLines.js';
import { createHudStrip } from './hudStrip.js';
import { createLobAim } from './lobAim.js';
import { createNotices } from './notices.js';
import { listenForNews } from './notify.js';
import { bankPanel } from './panels/bank.js';
import { careersPanel } from './panels/careers.js';
import { cotPanel } from './panels/cot.js';
import { createPanelHost } from './panels/host.js';
import { lockerPanel } from './panels/locker.js';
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
import { createWorldUi } from './worldUi.js';

/** The kinds of station that open a panel, which has the same name. */
const STATION_PANELS = Object.freeze(['cot', 'bank', 'shop', 'locker', 'mail', 'careers']);

/**
 * `again` is the way to somebody else, { text, go }, and `toReel` the way to the Highlight Reel;
 * null when there is none. `sound` is how loud the player wants it, from settings.js; `settingsCard` is where it is changed; `play`
 * makes one of the panels' sounds. `teach` is for somebody new, who is told the keys. `arrived` is whether
 * the page starts as if from the stairs.
 * `visit` is the visit to a saved world, { keeper, code }, or null. `two` is what drives a game for two, from duo.js.
 */
export function createFloorUi({ sim, input, hud, sound, settingsCard, two = false, play = () => {}, again = null, toReel = null, teach = false, arrived = false, visit = null }) {
  const { game } = sim;
  const root = el('div', { id: 'ui' });
  const lower = el('div', { className: 'lower' });
  root.append(lower);
  document.body.append(root);
  // The HUD's own words go over Clause's.
  new ResizeObserver(() => { hud.lift = lower.offsetHeight; }).observe(lower);
  const world = visit && createWorldUi({ parent: root, lower, sim, input, goodbye: two?.goodbye, ...visit });
  const speech = document.getElementById('speech');
  const clause = createClauseStrip(lower);
  if (speech) lower.append(speech);
  const card = createRoomCardView(root);
  const segmentCard = createSegmentCard(root);
  const possession = createNoticeCard(root, { game, dungeonOf: () => sim.floor.dungeon });
  const strip = createHudStrip({ parent: root, game });
  const notices = createNotices(root);
  const bossHint = createBossHint(root);
  const title = createFloorTitle(root);
  const results = createResultsCard({
    parent: root, game, again,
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
    parent: root, onSettings: settingsCard.open, two, together, world: world && {
      code: world.code, link: world.link, onLeave: () => world.leave(),
      undoes() {
        if (world.unsaved) return null; // The room is the friend's now, and nothing in it is undone.
        if (together()) return sim.rooms.rooms.some(({ state }) => state === 'live') ? 'apart' : null;
        const room = sim.rooms.fightOf(game.local().body);
        return room && (room.encore ? 'segment' : 'room');
      },
    },
  });

  const doorOnHold = () => sim.rooms.onHoldNear(game.local().body);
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
    say(isFirstEased(game, roomId) ? 'hardshipLive' : boss ? (Object.hasOwn(CLAUSE_LINES, own) ? own : 'bossLive') : rider ? 'riderLive' : 'roomLive', { monster: bossRoom?.monster ?? RIDERS[rider]?.name });
  });
  game.events.on('roomCleared', ({ roomId }) => {
    const boss = bossRoom?.roomId === roomId ? bossRoom : null;
    const own = `bossCleared.${boss?.kind}`;
    if (!blockOf(game.turf, roomId)) say(boss ? (Object.hasOwn(CLAUSE_LINES, own) ? own : 'bossCleared') : milestoneOf(tallyOf(game.rooms)) ?? 'roomCleared', { monster: boss?.monster });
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
    if (game.sandbox || game.mode !== 'player' || game.gameState !== 'playing' || panels.name || pause.paused) return null;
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
  announceFloor();
  if (arrived) fairCall.arrive();
  game.events.on('stationUsed', ({ id, roomId, station }) => {
    if (id !== game.localId || !STATION_PANELS.includes(station) || pause.shown) return;
    if (station === 'careers' && !contractDue(game.local().sheet, deskFloor(game))) {
      hud.pushToast(game.local().sheet.second ? 'YOU HAVE SIGNED TWICE. THE DESK IS WORRIED FOR YOU.' : 'YOU HAVE ALREADY SIGNED. ONCE WAS PLENTY.');
      return;
    }
    const at = sim.floor.interactables.stations.find((entry) => entry.roomId === roomId && entry.station === station);
    panels.show(station, { station: at });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat || panels.name || game.gameState !== 'playing' || game.mode !== 'player') return;
    pause.toggle();
  });
  window.addEventListener('keydown', (event) => {
    if (actionOf(event.code) !== 'mute' || event.repeat || event.metaKey || event.ctrlKey || event.target.matches?.('input:not([type=range]), textarea')) return;
    sound.set({ muted: !sound.now.muted });
    hud.pushToast(sound.now.muted ? `SOUND OFF. ${nameFor('mute')} FOR SOUND.` : 'SOUND ON');
  }, true); // Before the panels, which keep the keys they are open for.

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
    const near = game.gameState === 'playing' && !panels.modal ? roomToRead(sim.rooms, game.local()) : null;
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
      strip.sync({ sides: hud.skillBarSides ?? [0, 0], visible: playing && !game.sandbox });
      notices.sync(game.time, { hold: !playing || Boolean(panels.name) || Boolean(root.querySelector('#boss-card:not([hidden])')) || sim.rooms.isLive(game.local().body) });
      title.sync(game.time, playing && !panels.name && !sim.rooms.isLive(game.local().body));
      bossHint.sync(playing && !panels.name ? hintFor(sim.floor.enemies?.enemies.values() ?? []) : null);
      results.sync(state);
      prompts?.sync(lesson());
      root.classList.toggle('panel-open', Boolean(panels.name));
      root.classList.toggle('over', results.shown);
      root.classList.toggle('downed', state.gameState === 'deathCard');
    },
    getInfo: () => ({
      strip: strip.getInfo(), notice: notices.text, noticed: notices.said, results: results.shown, prompt: prompts?.text ?? null, panel: panels.name, clause: clause.text, roomCard: card.text(), segment: segmentCard.text(), possession: possession.text(), paused: pause.paused,
    }),
  };
}
