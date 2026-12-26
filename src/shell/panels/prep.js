// Who you are and what you carry (Tab): the sheet on the left; skills, gear and the belt
// on the right, a tab each. Clear at a glance, and every change is one or two presses.

import { GEAR, ITEMS, SKILLS, hasId, liveRecord } from '../../game/content/index.js';
import { HELD_SLOTS, ENDORSEMENT } from '../../game/content/live/addenda.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { GEAR_SLOTS } from '../../game/derive.js';
import { betterThanWorn } from '../../game/gearFit.js';
import { button, el } from '../dom.js';
import { addendumBlock, changeTags, crestIcon, gearBlock, itemIcon, key, nameOf, skillBlock, skillIcon } from './kit.js';
import { sheetColumn } from './sheetColumn.js';
import { beltSlotOf, gearChanges, gearLines, itemDoes } from './words.js';

const SLOT_NAMES = Object.freeze({ weapon: 'Weapon', head: 'Head', body: 'Body', feet: 'Feet', trinket1: 'Trinket', trinket2: 'Trinket' });
const kindOf = (slot) => (slot.startsWith('trinket') ? 'trinket' : slot);
const TABS = Object.freeze([['skills', 'Skills'], ['gear', 'Gear'], ['belt', 'Belt']]);
/** Only in a season, where the sheet holds them. */
const ADDENDA_TAB = Object.freeze(['addenda', 'Addenda']);
const BELT = Object.freeze([['restorative', 'Q', 'Restorative'], ['gadget', '5', 'Gadget']]);

/** How many of a piece of gear are not worn in another slot. */
function spare(sheet, slot, gearId) {
  const elsewhere = Object.entries(sheet.equipped).filter(([worn, id]) => worn !== slot && id === gearId).length;
  return sheet.gear[gearId] - elsewhere;
}

export function prepPanel({
  game, me, send, close, refresh, input, play, portrait = () => null, lobAt = () => null, tab: firstTab = 'skills', piece = null,
}) {
  let tab = firstTab;
  let slot = Math.max(0, me().sheet.loadout.indexOf(null));
  let gearSlot = 'weapon';
  if (piece) gearSlot = betterThanWorn(me().sheet, piece)?.slot ?? GEAR_SLOTS.find((each) => kindOf(each) === GEAR[piece].kind);
  let aimed = null; // the skill last pointed at or reached by keyboard, which a number key is for
  let lob = null; // the item in hand, waiting for a place to be thrown

  const go = (change) => () => {
    change();
    play('press');
    refresh();
  };

  // ---- Skills ----------------------------------------------------------------
  function place(skillId, at) {
    const slots = [...me().sheet.loadout];
    const from = slots.indexOf(skillId);
    if (from === at) return;
    if (from >= 0) slots[from] = slots[at]; // the two change places
    slots[at] = skillId;
    send({ type: 'setLoadout', slots });
    play('slot');
    const empty = slots.indexOf(null);
    slot = empty >= 0 ? empty : at;
    refresh();
  }
  function skillsTab({ loadout, known, levels }) {
    return [
      el('div', { className: 'slots', role: 'group', 'aria-label': 'Skill slots' }, ...loadout.map((id, i) => el('button', {
        type: 'button', 'aria-pressed': String(i === slot), data: { slot: i, key: `slot-${i}` }, onclick: go(() => { slot = i; }), onfocus: () => { aimed = null; },
        ondblclick: () => {
          const slots = [...me().sheet.loadout];
          slots[i] = null;
          send({ type: 'setLoadout', slots });
        },
      }, key(String(i + 1)), skillIcon(id), el('span', {}, id ? SKILLS[id].name : 'Empty')))),
      el('p', { className: 'tip' }, 'Pick a slot, then a skill. Or press ', key('1'), ' to ', key('4'), ' on a skill.'),
      el('div', { className: 'list two', data: { scroll: 'skills' } }, ...known.map((id) => {
        const at = loadout.indexOf(id);
        return el('button', {
          type: 'button', className: 'row', 'aria-pressed': String(at >= 0), data: { skill: id, key: `skill-${id}` },
          onclick: () => place(id, slot),
          onpointerover: () => { aimed = id; },
          onpointerleave: () => { aimed = null; },
          onfocus: () => { aimed = id; },
        }, ...skillBlock(id, { level: levels[id] }), ...(at >= 0 ? [el('span', { className: 'worn' }, `In ${at + 1}`)] : []));
      })),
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
        ...BELT.flatMap(([which, keyName, title]) => [
          el('h3', {}, key(keyName), ` ${title}`, el('small', {}, belt[which] ? nameOf(belt[which]) : 'Empty')),
          el('div', { className: 'choices two', role: 'group', 'aria-label': title, data: { belt: which } },
            ...fits(which).map((entry) => itemButton(entry, belt[which] === entry.id ? [el('span', { className: 'worn' }, `On ${keyName}`)] : [], {
              'aria-pressed': String(belt[which] === entry.id),
              onclick: () => {
                send({ type: 'setBelt', ...belt, [which]: belt[which] === entry.id ? null : entry.id });
                play('slot');
              },
            })),
            ...(fits(which).length === 0 ? [el('p', { className: 'empty' }, 'You carry nothing for this key.')] : [])),
        ]),
        ...(placed.length === 0 ? [] : [
          el('h3', {}, 'To lob', el('small', {}, door ? 'Pick one, then click past the Curtain' : 'At an open door, before you walk in')),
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
    lob = itemId;
    input.onFloorClick((point) => {
      send({ type: 'lob', itemId, x: point.x, z: point.z });
      return true;
    });
    play('press');
    refresh();
  }
  function disarm() {
    lob = null;
    input.onFloorClick(null);
    refresh();
  }

  return {
    title: 'You, on paper',
    first: piece ? `button[data-wear="${piece}"]:enabled` : `button[data-slot="${slot}"]`,
    data() {
      const { sheet, derived } = me();
      const items = Object.entries(sheet.items).filter(([id, count]) => count > 0 && hasId(ITEMS, id)).map(([id, count]) => ({ id, count }));
      if (lob && !(sheet.items[lob] > 0)) disarm();
      return {
        tab, slot, gearSlot, lob, items, sheet, known: derived.known, levels: derived.skillLevels, loadout: sheet.loadout,
        belt: sheet.belt, door: Boolean(lobAt()), stats: derived.stats,
      };
    },
    draw(data) {
      if (lob) {
        return [el('div', { className: 'lobbing' }, itemIcon(lob),
          el('span', { className: 'words' }, el('strong', {}, nameOf(lob)), el('span', { className: 'does' }, 'Click the floor past the Curtain to throw it in.')),
          button('keep', 'Keep it', { data: { ui: 'keep', key: 'keep' }, onclick: disarm }))];
      }
      return [
        sheetColumn(me(), { portrait }),
        el('div', { className: 'side' },
          el('div', { className: 'tabs', role: 'tablist' }, ...[...TABS, ...(data.sheet.addenda ? [ADDENDA_TAB] : [])].map(([id, text]) => el('button', {
            type: 'button', role: 'tab', 'aria-selected': String(id === tab), data: { tab: id, key: `tab-${id}` },
            onclick: go(() => { tab = id; }),
          }, text)), el('button', { type: 'button', className: 'shut', data: { ui: 'close', key: 'close' }, onclick: () => close() }, key('Tab'), ' Close')),
          ...{ skills: skillsTab, gear: gearTab, belt: beltTab, addenda: addendaTab }[tab](data)),
      ];
    },
    escape() {
      if (!lob) return false;
      disarm();
      return true;
    },
    key({ code, repeat }) {
      const at = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
      if (at < 0 || repeat || tab !== 'skills') return false;
      if (aimed) place(aimed, at);
      else go(() => { slot = at; })();
      return true;
    },
    onDone({ type }) {
      if (type === 'lob' && lob) disarm();
    },
    close: () => input.onFloorClick(null),
  };
}

