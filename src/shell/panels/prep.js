// Who you are and what you carry (Tab): the sheet on the left; skills, gear and the belt
// on the right, a tab each. Clear at a glance, and every change is one or two presses.

import { SKILL_SLOTS } from '../../core/intent.js';
import { GEAR, ITEMS, SKILLS, hasId, liveRecord } from '../../game/content/index.js';
import { HELD_SLOTS, ENDORSEMENT } from '../../game/content/live/addenda.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { GEAR_SLOTS } from '../../game/derive.js';
import { layByContract } from '../../game/sheet.js';
import { betterThanWorn } from '../../game/gearFit.js';
import { actionOf, nameFor } from '../../input/keys.js';
import { el } from '../dom.js';
import { addendumBlock, changeTags, classOf, cornerKey, crestIcon, gearBlock, itemIcon, keyFor, keysFor, markFor, nameOf, secondOf, skillBlock, skillIcon } from './kit.js';
import { sheetColumn } from './sheetColumn.js';
import { beltSlotOf, gearChanges, gearLines, itemDoes } from './words.js';

const SLOT_NAMES = Object.freeze({ weapon: 'Weapon', head: 'Head', body: 'Body', feet: 'Feet', trinket1: 'Trinket', trinket2: 'Trinket' });
const kindOf = (slot) => (slot.startsWith('trinket') ? 'trinket' : slot);
const TABS = Object.freeze([['skills', 'Skills'], ['gear', 'Gear'], ['belt', 'Belt']]);
/** Only in a season, where the sheet holds them. */
const ADDENDA_TAB = Object.freeze(['addenda', 'Addenda']);
const BELT = Object.freeze([['restorative', 'Restorative'], ['gadget', 'Gadget']]);

/** How many of a piece of gear are not worn in another slot. */
function spare(sheet, slot, gearId) {
  const elsewhere = Object.entries(sheet.equipped).filter(([worn, id]) => worn !== slot && id === gearId).length;
  return sheet.gear[gearId] - elsewhere;
}

/** Both bars in the order they are kept in, whichever is at hand: eight slots, 4 to a bar. */
const eightOf = ({ loadout, spare, bar }) => (bar === 0 ? [...loadout, ...spare] : [...spare, ...loadout]);
const firstEmpty = (slots) => slots.indexOf(null);

export function prepPanel({
  game, me, send, close, refresh, input, play, portrait = () => null, aimLob = () => null, atDoor = () => false, tab: firstTab = 'skills', piece = null, skill = null,
}) {
  let tab = firstTab;
  let slot = Math.max(0, firstEmpty(eightOf(me().sheet))); // of the eight
  let inHand = skill; // a skill just learned, first in the list until it has a key
  if (skill && SKILLS[skill].cls === me().sheet.second && slot < SKILL_SLOTS) slot = SKILL_SLOTS; // The second bar is the second contract's, as it is laid out.
  let gearSlot = 'weapon';
  if (piece) gearSlot = betterThanWorn(me().sheet, piece)?.slot ?? GEAR_SLOTS.find((each) => kindOf(each) === GEAR[piece].kind);
  let aimed = null; // the skill last pointed at or reached by keyboard, which a skill key is for
  let lob = null; // the item in hand, waiting for a place to be thrown

  const go = (change) => () => {
    change();
    play('press');
    refresh();
  };

  // ---- Skills ----------------------------------------------------------------
  function sendEight(slots) {
    const bars = [slots.slice(0, SKILL_SLOTS), slots.slice(SKILL_SLOTS)];
    const { bar } = me().sheet;
    send({ type: 'setLoadout', slots: bars[bar], spare: bars[1 - bar] });
  }
  /** Put a skill in one of the eight. On its own bar the two change places; it may be on the other bar as well. */
  function place(skillId, at) {
    const slots = eightOf(me().sheet);
    const first = at - (at % SKILL_SLOTS);
    const from = slots.slice(first, first + SKILL_SLOTS).indexOf(skillId) + first;
    if (from === at) return;
    if (from >= first) slots[from] = slots[at];
    slots[at] = skillId;
    sendEight(slots);
    play('slot');
    if (skillId === inHand) inHand = null;
    const empty = firstEmpty(slots);
    slot = empty >= 0 ? empty : at;
    refresh();
  }
  /** A bar for each contract, its first skills on the keys. What is on a key already keeps one. */
  function layOut() {
    const { loadout, spare } = layByContract(me().sheet);
    const { bar } = me().sheet;
    send({ type: 'setLoadout', slots: [loadout, spare][bar], spare: [loadout, spare][1 - bar] });
    play('slot');
  }
  /** The skills there are, under a heading each: what is in hand, those of either contract, and the rest. With one contract there are no headings. */
  function groupsOf(known, sheet) {
    const rest = known.filter((id) => id !== inHand);
    const hand = inHand && known.includes(inHand) ? [{ title: ['Just learned. ', keysFor('skills'), ' puts it on a key'], ids: [inHand] }] : [];
    if (!sheet.second) return [...hand, { title: hand.length ? ['The rest'] : null, ids: rest }];
    const under = (cls, shape) => ({ title: [markFor(shape, cls), cls.name], ids: rest.filter((id) => SKILLS[id].cls === cls.id) });
    return [
      ...hand, under(classOf(sheet), 'round'), under(secondOf(sheet), 'cornered'),
      { title: ['Under no contract'], ids: rest.filter((id) => ![sheet.cls, sheet.second].includes(SKILLS[id].cls)) },
    ].filter(({ ids }) => ids.length > 0);
  }
  function skillsTab({ eight, bar, known, levels, sheet }) {
    const slotButton = (id, i) => el('button', {
      type: 'button', 'aria-pressed': String(i === slot), data: { slot: i, key: `slot-${i}` }, onclick: go(() => { slot = i; }), onfocus: () => { aimed = null; },
      ondblclick: () => {
        const slots = eightOf(me().sheet);
        slots[i] = null;
        sendEight(slots);
      },
    }, cornerKey(`skill${(i % SKILL_SLOTS) + 1}`), skillIcon(id), el('span', {}, id ? SKILLS[id].name : 'Empty'));
    const barRow = (which) => el('div', { className: 'bar-row', data: { bar: which } },
      el('span', { className: 'bar-name' }, el('b', {}, which === 0 ? 'First bar' : 'Second bar'), el('small', {}, ...(which === bar ? ['At hand'] : [keyFor('swap'), ' to swap']))),
      el('div', { className: 'slots', role: 'group', 'aria-label': `Skill slots, ${which === 0 ? 'first' : 'second'} bar` },
        ...eight.slice(which * SKILL_SLOTS, (which + 1) * SKILL_SLOTS).map((id, i) => slotButton(id, which * SKILL_SLOTS + i))));
    const whereOn = (id) => eight.flatMap((each, i) => (each === id ? [`${i < SKILL_SLOTS ? 'First' : 'Second'} ${nameFor(`skill${(i % SKILL_SLOTS) + 1}`)}`] : []));
    return [
      barRow(0),
      barRow(1),
      el('div', { className: 'tip-row' }, el('p', { className: 'tip' }, 'Pick a slot, then a skill. Or press ', keysFor('skills'), ' on a skill.'),
        sheet.second ? el('button', { type: 'button', data: { ui: 'by-contract', key: 'by-contract' }, onclick: layOut }, 'Lay out by contract') : null),
      el('div', { className: 'list two', data: { scroll: 'skills' } }, ...groupsOf(known, sheet).flatMap(({ title, ids }) => [title && el('h3', {}, ...title), ...ids.map((id) => {
        const on = whereOn(id);
        return el('button', {
          type: 'button', className: 'row', 'aria-pressed': String(on.length > 0), data: { skill: id, key: `skill-${id}` },
          onclick: () => place(id, slot),
          onpointerover: () => { aimed = id; },
          onpointerleave: () => { aimed = null; },
          onfocus: () => { aimed = id; },
        }, ...skillBlock(id, { level: levels[id], extra: on.length > 0 ? [el('span', { className: 'on-bars' }, on.join(', '))] : [] }));
      })])),
    ];
  }

  // ---- Gear ------------------------------------------------------------------
  function gearTab({ sheet }) {
    const kind = kindOf(gearSlot);
    const owned = Object.keys(sheet.gear).filter((id) => GEAR[id]?.kind === kind && liveRecord(GEAR, id));
    const worn = sheet.equipped[gearSlot] ?? null;
    return [
      el('div', { className: 'gear' },
        el('div', { className: 'gear-slots', role: 'group', 'aria-label': 'What you wear' }, ...GEAR_SLOTS.map((name) => {
          const id = sheet.equipped[name];
          return el('button', {
            type: 'button', 'aria-pressed': String(name === gearSlot), data: { gear: name, key: `gear-${name}` },
            onclick: go(() => { gearSlot = name; }),
          }, itemIcon(id), el('span', { className: 'words' }, el('small', {}, SLOT_NAMES[name]),
            el('strong', { data: { rarity: id ? GEAR[id].rarity : 'none' } }, id ? GEAR[id].name : name === 'weapon' ? 'Bare fists' : 'Nothing')));
        })),
        el('div', { className: 'list', data: { scroll: `gear-${kind}` } },
          ...(worn ? [el('button', {
            type: 'button', className: 'row', data: { key: 'take-off', 'takeOff': gearSlot },
            onclick: () => { send({ type: 'equip', slot: gearSlot, gearId: null }); play('slot'); },
          }, itemIcon(null), el('span', { className: 'words' }, el('strong', {}, 'Take it off'), changeTags(gearChanges(sheet, gearSlot, null))))] : []),
          ...owned.map((id) => {
            const on = worn === id;
            const free = spare(sheet, gearSlot, id) > 0;
            return el('button', {
              type: 'button', className: 'row', disabled: !on && !free, 'aria-pressed': String(on), data: { wear: id, key: `wear-${id}` },
              onclick: () => {
                if (on) return;
                send({ type: 'equip', slot: gearSlot, gearId: id });
                play('slot');
              },
            }, ...(on ? [itemIcon(id), el('span', { className: 'words' }, el('strong', { data: { rarity: GEAR[id].rarity } }, GEAR[id].name),
              el('span', { className: 'does' }, gearLines(id).join(' · ')))] : gearBlock(id, { sheet, slot: gearSlot })),
            ...(on ? [el('span', { className: 'worn' }, 'Worn')] : free ? [] : [el('span', { className: 'worn' }, 'In use')]));
          }),
          ...(owned.length === 0 ? [el('p', { className: 'empty' }, `Nothing for this slot yet. ${kind === 'weapon' ? 'Fists are free.' : 'The dungeon provides. Eventually.'}`)] : []))),
    ];
  }

  // ---- Belt and what is lobbed --------------------------------------------------
  function beltTab({ items, belt, door }) {
    const fits = (which) => items.filter(({ id }) => beltSlotOf(id) === which);
    const placed = items.filter(({ id }) => ITEMS[id].use === 'placed');
    const rest = items.filter(({ id }) => !beltSlotOf(id) && ITEMS[id].use !== 'placed');
    const itemButton = ({ id, count }, extra, props) => el('button', {
      type: 'button', className: 'row', ...props, data: { item: id, key: `item-${id}`, ...props.data },
    }, itemIcon(id), el('span', { className: 'words' }, el('strong', {}, nameOf(id), el('em', {}, ` ×${count}`)), el('span', { className: 'does' }, itemDoes(id))), ...extra);
    return [
      el('div', { className: 'list', data: { scroll: 'belt' } },
        ...BELT.flatMap(([which, title]) => [
          el('h3', {}, keyFor(which), ` ${title}`, el('small', {}, belt[which] ? nameOf(belt[which]) : 'Empty')),
          el('div', { className: 'choices two', role: 'group', 'aria-label': title, data: { belt: which } },
            ...fits(which).map((entry) => itemButton(entry, belt[which] === entry.id ? [el('span', { className: 'worn' }, `On ${nameFor(which)}`)] : [], {
              'aria-pressed': String(belt[which] === entry.id),
              onclick: () => {
                send({ type: 'setBelt', ...belt, [which]: belt[which] === entry.id ? null : entry.id });
                play('slot');
              },
            })),
            ...(fits(which).length === 0 ? [el('p', { className: 'empty' }, 'You carry nothing for this key.')] : [])),
        ]),
        ...(placed.length === 0 ? [] : [
          el('h3', {}, 'To lob', el('small', {}, door ? 'Pick one, then a place past the Curtain' : 'At an open door, before you walk in')),
          el('div', { className: 'choices two' }, ...placed.map((entry) => itemButton(entry, [], {
            disabled: !door, data: { lob: entry.id }, onclick: () => arm(entry.id),
          }))),
        ]),
        ...(rest.length === 0 ? [] : [el('h3', {}, 'Also carried'), el('div', { className: 'choices two' },
          ...rest.map((entry) => itemButton(entry, [], { disabled: true })))])),
    ];
  }

  // ---- Addenda -----------------------------------------------------------------
  const addendaTab = ({ sheet: { addenda } }) => [
    el('div', { className: 'run-backers' }, el('small', {}, 'Backing this run'), ...game.season.backers.map((id) => el('span', { title: SPONSORS[id].deals }, crestIcon(SPONSORS[id]), SPONSORS[id].short))),
    el('div', { className: 'list', data: { scroll: 'addenda' } },
    ...Object.entries(HELD_SLOTS).filter(([id, title]) => title !== ENDORSEMENT || addenda[id]).map(([id, title]) => el('div', { className: 'row held', data: { addendum: id } },
      ...(addenda[id] ? addendumBlock(addenda[id]) : [el('span', { className: 'icon empty' }), el('span', { className: 'words' },
        el('strong', {}, title), el('span', { className: 'does' }, id === 'venture' ? 'Hold Addenda of two sponsors who get on, and one of them brings it.' : 'Unsigned. A sponsor\u2019s door has something for it.'))]))))];

  function arm(itemId) {
    const aim = aimLob(itemId);
    if (!aim) return;
    lob = {
      itemId,
      ...aim,
      get spot() { return aim.spot; },
      throw() {
        const { x, z } = aim.spot;
        send({ type: 'lob', itemId, x, z });
      },
      back: disarm,
    };
    input.aimWith(lob);
    play('press');
    refresh();
  }
  function disarm() {
    lob = null;
    input.aimWith(null);
    refresh();
  }

  return {
    title: 'You, on paper',
    first: piece ? `button[data-wear="${piece}"]:enabled` : skill ? `button[data-skill="${skill}"]` : `button[data-slot="${slot}"]`,
    data() {
      const { sheet, derived } = me();
      const items = Object.entries(sheet.items).filter(([id, count]) => count > 0 && hasId(ITEMS, id)).map(([id, count]) => ({ id, count }));
      if (lob && !(sheet.items[lob.itemId] > 0 && atDoor())) disarm();
      return {
        tab, slot, inHand, gearSlot, lob: lob?.itemId, items, sheet, known: derived.known, levels: derived.skillLevels, eight: eightOf(sheet), bar: sheet.bar,
        belt: sheet.belt, door: atDoor(), stats: derived.stats,
      };
    },
    draw(data) {
      if (lob) {
        return [el('div', { className: 'lobbing' }, itemIcon(lob.itemId),
          el('span', { className: 'words' }, el('strong', {}, nameOf(lob.itemId)),
            el('span', { className: 'does' }, keysFor('moves'), ' Aim'), el('span', { className: 'does' }, keysFor('attacks'), ' Throw it in')),
          el('button', { type: 'button', data: { ui: 'keep', key: 'keep' }, onclick: disarm }, keyFor('back'), ' Keep it'))];
      }
      return [
        sheetColumn(me(), { portrait }),
        el('div', { className: 'side' },
          el('div', { className: 'tabs', role: 'tablist' }, ...[...TABS, ...(data.sheet.addenda ? [ADDENDA_TAB] : [])].map(([id, text]) => el('button', {
            type: 'button', role: 'tab', 'aria-selected': String(id === tab), data: { tab: id, key: `tab-${id}` },
            onclick: go(() => { tab = id; }),
          }, text)), el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, keyFor('prep'), ' Close')),
          ...{ skills: skillsTab, gear: gearTab, belt: beltTab, addenda: addendaTab }[tab](data)),
      ];
    },
    escape() {
      if (!lob) return false;
      disarm();
      return true;
    },
    aiming: () => Boolean(lob),
    key({ code, repeat }) {
      if (lob && code === 'Enter') { // It is what picked the item, so it throws it as well.
        if (!repeat) lob.throw();
        return true;
      }
      const action = actionOf(code);
      const at = ['skill1', 'skill2', 'skill3', 'skill4'].indexOf(action);
      if (repeat || tab !== 'skills' || (at < 0 && action !== 'swap')) return false;
      const first = slot - (slot % SKILL_SLOTS);
      if (action === 'swap') go(() => { slot = (slot + SKILL_SLOTS) % (2 * SKILL_SLOTS); })();
      else if (aimed) place(aimed, first + at);
      else go(() => { slot = first + at; })();
      return true;
    },
    onDone({ type }) {
      if (type === 'lob' && lob) disarm();
    },
    close: () => input.aimWith(null),
  };
}

