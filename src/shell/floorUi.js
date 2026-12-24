// Everything laid over the floor in HTML: Clause's strip, the card at a door, the panels
// and the pause card. The canvas HUD draws what changes every frame; this is what is read.
// It reads state, listens to events and queues commands. It never changes state.

import { roomCard } from '../game/roomCard.js';
import { SKILLS } from '../game/content/index.js';
import { createClauseStrip } from './clauseStrip.js';
import { el } from './dom.js';
import { cotPanel } from './panels/cot.js';
import { createPanelHost } from './panels/host.js';
import { prepPanel } from './panels/prep.js';
import { createPauseCard } from './pauseCard.js';
import { portraitOf } from './portraits.js';
import { createRoomCardView } from './roomCardView.js';

/** The panel each kind of station opens. */
const STATION_PANELS = Object.freeze({ cot: 'cot' });

/** `sound` is how loud the player wants it, from settings.js; `play` makes one of the panels' sounds. */
export function createFloorUi({ sim, input, hud, sound, play = () => {} }) {
  const { game } = sim;
  const root = el('div', { id: 'ui' });
  const lower = el('div', { className: 'lower' });
  root.append(lower);
  document.body.append(root);
  const speech = document.getElementById('speech');
  const clause = createClauseStrip(lower);
  if (speech) lower.append(speech);
  const card = createRoomCardView(root);
  const pause = createPauseCard({ parent: root, sound });

  const doorOnHold = () => (sim.rooms.onHoldNear ? sim.rooms.onHoldNear(game.local().body) : null);
  const panels = createPanelHost({
    parent: root, sim, input, play, toast: (text) => hud.pushToast(text),
    makers: {
      prep: (given) => prepPanel({ ...given, portrait: portraitOf, lobAt: doorOnHold }),
      cot: (given) => cotPanel({ ...given, skillName: (id) => SKILLS[id].name }),
    },
  });

  // ---- What Clause has to say -------------------------------------------------
  const isMe = ({ id }) => id === game.localId;
  const bossIn = (roomId) => [...(sim.floor.enemies?.enemies.values() ?? [])].find((monster) => monster.boss && monster.roomId === roomId);
  const say = (event, vars = {}) => clause.say(event, { name: game.local().name ?? 'the contestant', ...vars });
  let bossRoom = null; // { roomId, monster } of the boss being fought
  game.events.on('roomLive', ({ roomId }) => {
    const boss = bossIn(roomId);
    bossRoom = boss ? { roomId, monster: boss.bossName ?? boss.name } : null;
    say(boss ? 'bossLive' : 'roomLive', { monster: bossRoom?.monster });
  });
  game.events.on('roomCleared', ({ roomId }) => {
    const boss = bossRoom?.roomId === roomId ? bossRoom : null;
    say(boss ? 'bossCleared' : 'roomCleared', { monster: boss?.monster });
  });
  game.events.on('combo', (event) => { if (!event.by || event.by === game.localId) say('combo'); });
  for (const type of ['contestantDied', 'escaped', 'reviveUsed', 'rested', 'deposited']) {
    game.events.on(type, (event) => { if (isMe(event)) say(type); });
  }
  game.events.on('runStarted', () => {
    clause.clear();
    panels.close({ quiet: true });
  });
  game.events.on('floorChanged', () => panels.close({ quiet: true }));
  game.events.on('stationUsed', ({ id, roomId, station }) => {
    if (id !== game.localId || !STATION_PANELS[station]) return;
    const at = sim.floor.interactables.stations.find((entry) => entry.roomId === roomId && entry.station === station);
    panels.show(STATION_PANELS[station], { station: at });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat || panels.name || game.gameState !== 'playing' || game.mode !== 'player') return;
    pause.toggle();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyN' || event.repeat || event.metaKey || event.ctrlKey || event.target.matches?.('input:not([type=range]), textarea')) return;
    sound.set({ muted: !sound.now.muted });
    hud.pushToast(sound.now.muted ? 'SOUND OFF. N FOR SOUND.' : 'SOUND ON');
  }, true); // Before the panels, which keep the keys they are open for.

  function syncRoomCard() {
    const near = game.gameState === 'playing' && !panels.modal ? doorOnHold() : null;
    const room = near?.room;
    card.sync(
      room ? roomCard({ floor: sim.floor, placed: sim.placedIn?.(room.id) ?? [] }, room) : null,
      room ? sim.floor.dungeon.rooms.find(({ id }) => id === room.id)?.name : null,
    );
  }

  return {
    panels,
    clause,
    get paused() { return pause.paused; },
    sync() {
      // The skill bar is drawn on the canvas, so what stands over it asks where it is.
      const top = hud.skillBarTop;
      if (top && root.dataset.barTop !== String(top)) {
        root.dataset.barTop = String(top);
        root.style.setProperty('--over-bar', `${Math.round(window.innerHeight - top)}px`);
      }
      clause.sync(game.time);
      syncRoomCard();
      panels.sync(game.time);
      root.classList.toggle('panel-open', Boolean(panels.name));
    },
    getInfo: () => ({ panel: panels.name, clause: clause.text, roomCard: card.text(), paused: pause.paused }),
  };
}
