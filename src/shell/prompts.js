// The first few things to press, for somebody new: one at a time, each when it is of use,
// and gone for good once it has been done.

import { el } from './dom.js';
import { keysFor } from './panels/kit.js';

/** What each says, and the action or the group of them it is about. */
const PROMPTS = Object.freeze({
  move: { keys: 'moves', text: 'Walk' },
  hit: { keys: 'attacks', text: 'Swing the way you face. The mouse never aims' },
  dodge: { keys: 'dodge', text: 'Dodge. Nothing touches you while you do' },
  curtain: { text: 'That is the Curtain. Read who is in there, then walk through it' },
  skill: { keys: 'skill1', text: 'Use a skill. The number on it is what it costs' },
  swap: { keys: 'swap', text: 'Swap to your other four skills. Both bars recharge at once' },
  belt: { keys: 'restorative', text: 'Step away and eat something. A hit stops you' },
  red: { keys: 'dodge', text: 'Red on the floor is about to hurt. Dodge out of it' },
});
/** Whether somebody has yet to fight at all, whatever level a saved world lifted them to. */
export const isNew = ({ xp, skills }) => xp === 0 && Object.values(skills).every((uses) => uses === 0);

const WALK = 2.5; // metres
const HURT = 0.6;

/**
 * The prompt for this moment, or null. `done` has those that have been done, and `now` is
 * { live, atCurtain, health, hasFood, warned, hasSpare, basics }: `hasSpare` once the other bar has a skill on it, `basics` false once they are no longer new, `warned` once a blow has been seen coming. In a fight only what helps in it is worth a glance.
 */
export function promptFor(done, { live, atCurtain, health, hasFood, warned = false, hasSpare = false, basics = true }) {
  if (!basics) return hasSpare && !done.has('swap') ? 'swap' : null;
  const wanted = live
    ? [warned && 'red', hasFood && health < HURT && 'belt', 'hit', 'skill', hasSpare && 'swap']
    : [atCurtain && 'curtain', 'move', 'hit', 'dodge', hasSpare && 'swap'];
  return wanted.find((id) => id && !done.has(id)) ?? null;
}

/** `known` has the prompts there is no need of. */
export function createPrompts({ parent, game, isMe, known = [] }) {
  const root = el('div', { id: 'prompt', hidden: true, role: 'status', data: { ui: 'prompt' } });
  parent.prepend(root);
  const done = new Set(known);
  let shown = null;
  let walked = 0;
  let last = null;
  let warned = false; // whether red has been under this contestant yet
  let live = false;

  const finishes = (type, id) => game.events.on(type, (event) => { if (isMe(event)) done.add(id); });
  finishes('dodge', 'dodge');
  game.events.on('dodge', (event) => { if (isMe(event) && warned && live) done.add('red'); });
  finishes('skillCast', 'skill');
  finishes('barSwapped', 'swap');
  finishes('itemUsed', 'belt');
  finishes('potionDrunk', 'belt');
  finishes('roomLive', 'curtain');

  function show(id) {
    if (id === shown) return;
    shown = id;
    root.hidden = !id;
    if (!id) return;
    const { keys, text } = PROMPTS[id];
    root.replaceChildren(...(keys ? [keysFor(keys)] : []), el('span', {}, text));
  }

  return {
    /**
     * `now` is what `promptFor` asks for, with `inTheRed` in place of `warned`, or null while there
     * is something better to look at.
     */
    sync(now) {
      live = Boolean(now?.live);
      warned ||= Boolean(now?.inTheRed);
      const { x, z, attack } = game.local().body;
      if (attack) done.add('hit');
      if (last) walked += Math.min(0.5, Math.hypot(x - last.x, z - last.z)); // a step, not a leap across the floor
      last = { x, z };
      if (walked >= WALK) done.add('move');
      show(now && promptFor(done, { ...now, warned }));
    },
    get text() { return shown ? root.textContent : null; },
  };
}
