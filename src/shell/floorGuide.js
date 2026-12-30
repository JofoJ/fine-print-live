// Where to go: a small map of the floor with the objective under it, bottom right, and an
// arrow for whoever has been stuck. M or a click makes the map large, and small again. It
// reads state and never changes it. The map is drawn again only when what it shows changes.

import { CLAUSES } from '../game/content/live/clauses.js';
import { objectiveFacts, objectiveOf } from '../game/objective.js';
import { FLOORS } from '../world/floors/index.js';
import { drawMap, fitMap, headingOnMap, mapOf, tilesOf, toMap } from '../render/hud/floorMap.js';
import { paintWorldMap } from '../render/hud/worldMap.js';
import { Nudge, alongPath, arrowTo } from '../render/hud/nudge.js';
import { actionOf } from '../input/keys.js';
import { el } from './dom.js';
import { keyFor } from './panels/kit.js';

const LOOK_SECONDS = 0.1; // between two looks at what the map and the objective say
const PATH_SECONDS = 0.4;
const AHEAD = 7; // how far along the way the arrow points, in metres
const LEGEND = Object.freeze([
  ['unfought', 'Not cleared'], ['cleared', 'Cleared'], ['live', 'Fighting'], ['safe', 'Safe'],
  ['shut', 'Shut door'], ['locked', 'Locked door'], ['unleased', 'Not leased'],
  ['held', 'Held'], ['lost', 'Lost'], ['notice', 'Notice'], ['hand', 'Hands'],
  ['theirs', 'No Strings'], ['headliner', 'Headliner'],
]);
const isTyping = (node) => node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;

/** `project(x, y, z)` says where a point is drawn, in fractions of the screen from its bottom left corner. */
export function createFloorGuide({ sim, project, parent = document.body }) {
  const { game } = sim;
  const canvas = el('canvas', {});
  const pins = el('div', { className: 'pins' });
  const goal = el('i', { className: 'goal', hidden: true });
  pins.append(goal);
  const title = el('b', { className: 'title' });
  const map = el('div', { className: 'map', data: { ui: 'map' }, title: 'Map' },
    title, canvas, pins, keyFor('map'),
    el('p', { className: 'legend' }, ...LEGEND.map(([kind, text]) => el('span', { className: kind }, text))));
  const words = el('p', { className: 'objective', role: 'status', data: { ui: 'objective' } });
  const favours = el('ul', { className: 'favours', hidden: true, data: { ui: 'favours' } });
  const small = el('p', { className: 'fine-print', hidden: true, data: { ui: 'fine-print' } });
  const root = el('div', { id: 'guide', hidden: true }, map, words, small, favours);
  const arrow = el('div', { id: 'way', hidden: true, 'aria-hidden': 'true' }, el('i', {}));
  root.classList.toggle('no-map', Boolean(game.season));
  parent.append(root, arrow);

  let large = false;
  let tiles = null; // of the floor below
  let dungeon = null;
  let land = null; // and what they lie on, if it is out of doors
  let fit = null;
  let drawn = ''; // what the map last showed
  let asked = ''; // what the favours last said
  let draws = 0;
  let objective = null;
  let doing = null;
  let looked = -Infinity;
  let path = { at: -Infinity, points: [] };
  const nudge = new Nudge();
  const pinOf = new Map(); // contestant id -> its pin

  function setLarge(next) {
    large = next;
    root.classList.toggle('large', large);
    looked = -Infinity;
  }
  map.addEventListener('click', () => setLarge(!large));
  window.addEventListener('keydown', (event) => {
    if (root.hidden || game.season || event.repeat || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
    if (actionOf(event.code) === 'map') setLarge(!large);
    else if (event.code === 'Escape' && large) {
      setLarge(false);
      event.stopImmediatePropagation(); // it shut the map, so it does not pause as well
    }
  }, true);
  game.events.on('roomLive', () => { if (large) setLarge(false); }); // a fight needs the whole screen

  /** Whether anything else has the screen. */
  const covered = () => game.gameState !== 'playing' || game.sandbox || !sim.floor.dungeon
    || Boolean(document.querySelector('#ui.panel-open, #ui.over'));

  /** Under the objective, and never in its place: what people have asked for, and who waits to pay. */
  function showFavours(lines) {
    const says = JSON.stringify(lines);
    if (says === asked) return;
    asked = says;
    favours.hidden = lines.length === 0;
    favours.replaceChildren(...lines.map(({ text, ready }) => el('li', { className: ready ? 'ready' : '' }, text)));
  }

  function look() {
    if (sim.floor.dungeon !== dungeon) {
      dungeon = sim.floor.dungeon;
      tiles = tilesOf(dungeon);
      land = dungeon.world ? paintWorldMap(dungeon) : null;
      root.classList.toggle('land', Boolean(land));
      drawn = '';
    }
    const { doors, stairs, chests } = sim.floor.interactables;
    const facts = objectiveFacts(sim);
    objective = objectiveOf(facts);
    root.classList.toggle('holding', Boolean(game.holding));
    root.classList.toggle('booked', Boolean(game.billing));
    // Whoever is under the map in a fight must be seen, and hit by a click on them.
    root.classList.toggle('fight', facts.rooms.some(({ state }) => state === 'live'));
    if (words.textContent !== (objective?.text ?? '')) words.textContent = objective?.text ?? '';
    // For as long as it is in force.
    const clause = facts.rooms.some(({ state }) => state === 'live') ? CLAUSES[game.season?.contract.clause] : null;
    small.hidden = !clause;
    if (clause && small.textContent !== clause.text) small.textContent = clause.text;
    const lines = sim.people.linesFor(game.local());
    showFavours(lines);
    const { sheet } = game.local();
    doing = objective?.target && game.mode === 'player' ? JSON.stringify([
      objective.id, game.floorNumber, game.slain, sheet.gold, sheet.parcels.length, sheet.items,
      facts.rooms.map(({ state }) => state), chests.filter(({ opened }) => opened).length,
      sim.floor.interactables.readingOf(game.localId), lines,
    ]) : null;

    const shown = mapOf({ dungeon, rooms: sim.rooms.rooms, doors, stairs, hasKey: game.hasKey, shortcuts: sim.shortcuts.shortcuts, turf: game.turf, holding: game.holding, billing: game.billing, monsters: [...sim.floor.enemies.enemies.values()] });
    const { clientWidth: width, clientHeight: height } = canvas;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    const says = JSON.stringify([shown, width, height, sharp, large]);
    if (says === drawn || width === 0 || game.season) return;
    drawn = says;
    draws += 1;
    const floor = FLOORS[game.floorNumber];
    title.textContent = floor?.theme === dungeon.theme ? floor.name : dungeon.theme.name;
    const em = parseFloat(getComputedStyle(root).fontSize);
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
    fit = fitMap(shown, tiles, { width, height, most: em * (large ? 1.1 : 0.42), whole: Boolean(land) });
    const ctx = canvas.getContext('2d');
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    drawMap(ctx, shown, tiles, fit, {
      width, height, text: large ? em * 0.9 : 0, land, places: dungeon.world?.towns.map(({ name, x, z, rows }) => ({ name, x: x + rows[0].length / 2 + 5, z: z + rows.length + 5 })),
    });
  }

  const pin = (node, point, turn = '') => {
    const at = toMap(point);
    const says = `translate(${(at.x * fit.scale + fit.x).toFixed(1)}px, ${(at.y * fit.scale + fit.y).toFixed(1)}px)${turn}`;
    if (node.style.transform !== says) node.style.transform = says;
  };

  function movePins() {
    for (const [id, node] of pinOf) {
      if (game.contestants.some((contestant) => contestant.id === id)) continue;
      node.remove();
      pinOf.delete(id);
    }
    for (const { id, body } of game.contestants) {
      if (!pinOf.has(id)) {
        pinOf.set(id, el('i', { className: id === game.localId ? 'me' : 'partner' }));
        pins.append(pinOf.get(id));
      }
      const node = pinOf.get(id);
      node.classList.toggle('down', body.dead);
      pin(node, body, ` rotate(${headingOnMap(body.facing).toFixed(2)}rad)`);
    }
    goal.hidden = !objective?.target;
    if (objective?.target) pin(goal, objective.target);
  }

  function pointTheWay(hidden) {
    const due = nudge.due(game.time, hidden || large ? null : doing);
    arrow.hidden = !due;
    if (!due) return;
    const { body } = game.local();
    if (game.time < path.at || game.time - path.at >= PATH_SECONDS) {
      const { points } = sim.floor.navGrid.findPath(body, objective.target, { allowPartial: true });
      path = { at: game.time, points: [...points, objective.target] };
    }
    const { innerWidth: width, innerHeight: height } = window;
    const onScreen = (point) => {
      const at = project(point.x, 1, point.z);
      return { x: at.x * width, y: (1 - at.y) * height };
    };
    const { x, y, angle } = arrowTo(onScreen(objective.target), onScreen(alongPath(body, path.points, AHEAD)), {
      width, height, // Clear of the notices, the card at a door and the map.
      margin: { side: width * 0.29, top: height * 0.24, bottom: height * 0.24, over: height * 0.07 },
    });
    arrow.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(3)}rad)`;
  }

  return {
    sync() {
      const hidden = covered();
      if (root.hidden !== hidden) root.hidden = hidden;
      if (hidden) {
        if (large) setLarge(false);
      } else {
        if (game.time < looked || game.time - looked >= LOOK_SECONDS) {
          looked = game.time;
          look();
        }
        if (fit) movePins();
      }
      pointTheWay(hidden);
    },
    getInfo: () => ({
      shown: !root.hidden, large, draws, objective: objective?.text ?? null, target: objective?.target ?? null, pointing: !arrow.hidden,
    }),
  };
}
