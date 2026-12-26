// The mark of a version: a short string made from the names of all that a saved world can hold.
// `worldSave.js` drops what it does not know, so a page of another version than the server's could
// go into a world, lose what is new and file the rest. The server lets in a page with its own mark
// only. A new id, field or room changes the mark by itself; nobody has to raise a number.

import { hashSeed } from '../core/rng.js';
import { FLOORS } from '../world/floors/index.js';
import { outlineOf } from '../world/floors/outline.js';
import { CLASSES, GEAR, ITEMS, PARCELS, PERKS, RACES, SKILLS, liveRecord } from './content/index.js';
import { FORMATS } from './content/live/formats.js';
import { FAVOURS, PEOPLE } from './content/live/people/index.js';
import { SEGMENTS } from './content/live/segments.js';
import { SPONSORS } from './content/live/sponsors.js';
import { GEAR_SLOTS, MAX_LEVEL, newSheet } from './sheet.js';
import { STAT_NAMES } from './stats.js';
import { MILESTONES } from './subscriberPerks.js';
import { SAVE_VERSION, newWorld } from './worldSave.js';

const live = (table) => Object.keys(table).filter((id) => liveRecord(table, id));

/** Lists by name: whatever `readSheet` and `readSave` check against, and the fields they read. */
export const contents = () => ({
  version: [SAVE_VERSION],
  sheet: Object.keys(newSheet()),
  world: Object.keys(newWorld('')),
  levels: [MAX_LEVEL], // `readSheet` refuses a sheet above it whole.
  stats: [...STAT_NAMES],
  slots: [...GEAR_SLOTS],
  milestones: MILESTONES.map(({ at }) => at),
  gear: Object.keys(GEAR),
  liveGear: live(GEAR), // One not live is kept, but not worn. So for the next two, on the belt and the keys.
  items: Object.keys(ITEMS),
  liveItems: live(ITEMS),
  skills: Object.keys(SKILLS),
  liveSkills: live(SKILLS),
  classes: live(CLASSES),
  perks: live(PERKS),
  races: Object.keys(RACES),
  parcels: Object.keys(PARCELS),
  sponsors: Object.keys(SPONSORS),
  formats: Object.keys(FORMATS),
  segments: Object.keys(SEGMENTS),
  people: Object.keys(PEOPLE),
  favours: Object.keys(FAVOURS),
  rooms: Object.values(FLOORS).flatMap((floor) => outlineOf(floor).rooms.map(({ name }) => `${floor.number}: ${name}`)),
});

/** Sorted by code unit, as `sort` does by itself, so that it is the same in every engine and language. */
export const markOf = (lists) => hashSeed(JSON.stringify(
  Object.entries(lists).map(([name, list]) => [name, list.map(String).sort()]),
)).toString(36);

let mark = null;

/** This version's mark, worked out once. */
export function contentMark() {
  mark ??= markOf(contents());
  return mark;
}
