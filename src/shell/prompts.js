// The first few things to press, for somebody new: one at a time, each when it is of use,
// and gone for good once it has been done.

import { el } from './dom.js';
import { key } from './panels/kit.js';

/** What each says, and its keys. */
const PROMPTS = Object.freeze({
  move: { keys: ['W', 'A', 'S', 'D'], text: 'Walk' },
  hit: { keys: ['Click'], text: 'Swing at whatever you point at' },
  dodge: { keys: ['Space'], text: 'Dodge. Nothing touches you while you do' },
  curtain: { keys: [], text: 'That is the Curtain. Read who is in there, then walk through it' },
  skill: { keys: ['1'], text: 'Use a skill. They only work in a fight' },
  belt: { keys: ['Q'], text: 'Eat something. You are leaking' },
});
const WALK = 2.5; // metres
const HURT = 0.6;

/**
 * The prompt for this moment, or null. `done` has those that have been done, and `now` is
 * { live, atCurtain, health, hasFood }. In a fight only what helps in it is worth a glance.
 */
export function promptFor(done, { live, atCurtain, health, hasFood }) {
  const wanted = live
    ? [hasFood && health < HURT && 'belt', 'hit', 'skill']
    : [atCurtain && 'curtain', 'move', 'hit', 'dodge'];
  return wanted.find((id) => id && !done.has(id)) ?? null;
}

export function createPrompts({ parent, game, isMe }) {
  const root = el('div', { id: 'prompt', hidden: true, role: 'status', data: { ui: 'prompt' } });
  parent.prepend(root);
  const done = new Set();
  let shown = null;
  let walked = 0;
  let last = null;

  const finishes = (type, id) => game.events.on(type, (event) => { if (isMe(event)) done.add(id); });
  finishes('dodge', 'dodge');
  finishes('skillCast', 'skill');
  finishes('itemUsed', 'belt');
  finishes('potionDrunk', 'belt');
  finishes('roomLive', 'curtain');

  function show(id) {
    if (id === shown) return;
    shown = id;
    root.hidden = !id;
    if (id) root.replaceChildren(...PROMPTS[id].keys.map(key), el('span', {}, PROMPTS[id].text));
  }

  return {
    /** `now` is what `promptFor` asks for, or null while there is something better to look at. */
    sync(now) {
      const { x, z, attack } = game.local().body;
      if (attack) done.add('hit');
      if (last) walked += Math.min(0.5, Math.hypot(x - last.x, z - last.z)); // a step, not a leap across the floor
      last = { x, z };
      if (walked >= WALK) done.add('move');
      show(now && promptFor(done, now));
    },
    get text() { return shown ? root.textContent : null; },
  };
}
