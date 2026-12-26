// The end of the show: who got out, as what, with which skills and past whom. It is the whole
// screen, for it is what everything before it was for.

import { FLOORS } from '../world/floors/index.js';
import { el } from './dom.js';
import { createModelPreview } from './modelPreview.js';
import { confetti, paint } from './panels/flair.js';
import { classOf, classWords, raceOf, secondOf, skillIcon } from './panels/kit.js';
import { SKILLS } from '../game/content/index.js';

/** The bosses beaten, in the order of their floors: only the ones this contestant met this run. */
export const conquests = (beaten) => [...beaten].sort(([a], [b]) => a - b)
  .map(([number, boss]) => ({ floor: `Floor ${number}: ${FLOORS[number]?.name ?? 'Unlisted'}`, boss }));

/**
 * The nodes of the finish. `me` is the local contestant, `facts` are [what, value] pairs, `verdict`
 * is Clause's, `lastWord` what comes after it, if anything does, and `actions` are the buttons. `dispose()` gives the model back.
 */
export function finishOf({ me, name, facts, beaten, verdict, actions, lastWord = null, makePreview = createModelPreview }) {
  const { sheet, derived, look } = me;
  const cls = classOf(sheet);
  const signed = [cls, secondOf(sheet)].filter(Boolean);
  let preview = null;
  try {
    preview = makePreview({ width: 380, height: 600 });
    preview?.show({ look: look ?? {}, race: sheet.race, wearing: { sheet, derived } });
  } catch (error) {
    console.warn('The model could not be drawn.', error);
  }
  const skills = [...new Set([...sheet.loadout, ...sheet.spare])].filter(Boolean);
  const met = conquests(beaten);
  const node = el('div', { className: 'finish' },
    el('div', { className: 'rays' }),
    el('div', { className: signed.length > 1 ? 'winner two' : 'winner' }, ...(preview ? [preview.canvas] : []), el('p', { className: 'winner-name' }, name),
      ...signed.map((each) => {
        const line = el('p', { className: 'winner-class' }, each.name);
        paint(line, each);
        return line;
      }),
      signed.length === 0 ? el('p', { className: 'winner-class' }, 'Unsigned to the end') : null),
    el('section', {},
      el('p', { className: 'stamp-mark' }, 'Released'),
      el('small', {}, 'Certificate of Release'),
      el('h2', {}, 'You got out'),
      el('p', { className: 'who' }, `${name}, level ${sheet.level} ${[raceOf(sheet)?.name, classWords(sheet) ?? 'unsigned'].filter(Boolean).join(' ')}`),
      el('dl', {}, ...facts.map(([what, value]) => el('div', {}, el('dt', {}, what), el('dd', {}, value)))),
      met.length > 0 ? el('ul', { className: 'met' }, ...met.map(({ floor, boss }) => el('li', {}, el('span', {}, floor), el('strong', {}, `${boss}, beaten`)))) : null,
      skills.length > 0 ? el('ul', { className: 'with' }, ...skills.map((id) => el('li', {}, skillIcon(id), SKILLS[id].name))) : null,
      el('p', { className: 'verdict' }, el('b', {}, 'Clause'), ` ${verdict}`),
      el('p', { className: 'legal' }, `Floor ${Math.max(...Object.keys(FLOORS)) + 1} is with Legal.`),
      lastWord,
      el('div', { className: 'actions' }, ...actions)),
    ...confetti(cls?.color ?? '#d6a060'));
  paint(node, cls ?? {});
  return { node, dispose: () => preview?.dispose() };
}
