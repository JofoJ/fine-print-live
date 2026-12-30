// The people of a floor: what they say, the favours they ask, and where they go. What is
// said is picked in talk.js and what a favour is worth is in favours.js; this file keeps the
// count of what has happened on the floor, and does what a word leads to.
//
// What is a contestant's own is on their sheet: `talks`, { times, said, last } by the person's
// id, and `favours`. Both are of the floor they are on. All else follows from the rooms: who
// has moved, what lies about to be found, and which of the monsters are dead. So a floor can
// be put back as it was with no events, and `#settleIn` finds everything in its place.

import { applySheet } from './contestants.js';
import { FAVOURS, PEOPLE } from './content/live/people/index.js';
import { hasId } from './content/index.js';
import { OWED, favourLines, handOver, payFavour, setFavour, stateOfFavour } from './favours.js';
import { isDown } from './gravity.js';
import { isManned } from './holding.js';
import { spendItem } from './pack.js';
import { clearedEntry, noteDown, writeRecord } from './record.js';
import { countFor } from './shortcuts.js';
import { answersOf, holds, mayGive, nextWords, spoken, wordsNow } from './talk.js';
import { floorAtWorld } from '../world/dungeon.js';

const WALK = Object.freeze({ wait: 6, speed: 2.7, unseen: 15, step: 0.3 });
/** How much floor each thing keeps to itself when somebody looks for a place to stand. */
const STAND = Object.freeze({ step: 0.5, reach: 5, free: 0.45, station: 1.4, door: 1.9, speaker: 1.3, chest: 1.3, contestant: 1, offer: 1.7 });

/** Where in its room a thing to be fetched lies, as shares of the room from its middle, unless its favour says with `lies`. */
const LIES = Object.freeze({ x: 0.22, z: 0.2 });

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const newTalk = () => ({ times: 0, said: [], last: null });
const onlyThose = (table, test) => Object.fromEntries(Object.entries(table).filter(([id]) => test(id)));

export class PeopleSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.floor = null; // { dungeon, interactables, navGrid }
    this.bodies = new Map(); // person's id -> the collider they stand in
    this.slain = {}; // how many of each kind have died since the floor began
    this.fights = {}; // room id -> { since, downed } of the fight going on in it
    this.time = 0;
    this.came = { floor: null, deaths: 0 }; // the floor, and how often everyone had gone down when they came to it
    const { events } = ctx;
    events.on('kill', ({ kind }) => {
      if (kind !== 'dummy') this.slain[kind] = (this.slain[kind] ?? 0) + 1;
      this.#check();
    });
    events.on('roomLive', ({ roomId }) => { this.fights[roomId] = { since: this.time, downed: [] }; });
    events.on('roomReset', ({ roomId }) => { delete this.fights[roomId]; });
    events.on('contestantDied', ({ id }) => {
      for (const { downed } of Object.values(this.fights)) if (!downed.includes(id)) downed.push(id);
    });
    events.on('roomCleared', ({ roomId }) => this.#onCleared(roomId));
    // Whoever stood there says so for the rest of the floor, whatever becomes of the green after.
    events.on('greenHeld', ({ roomId, by }) => { if (by === 'neighbours') this.#noteGreen(roomId, 'kept'); });
    events.on('greenLost', ({ roomId }) => this.#noteGreen(roomId, 'lost'));
    events.on('floorChanged', () => this.#settleIn());
    // Or they would wait for good on one who is not there to hear the end of it.
    events.on('contestantLeft', ({ id }) => { delete this.floor?.interactables.reading[id]; });
  }

  /** Start on a floor, before anything on it is put back as it was. */
  load({ dungeon, interactables, navGrid }) {
    const { floorNumber, deaths } = this.ctx.game;
    if (this.came.floor !== floorNumber || deaths < this.came.deaths) this.came = { floor: floorNumber, deaths };
    this.floor = { dungeon, interactables, navGrid };
    this.slain = {};
    this.fights = {};
    this.time = 0;
    this.bodies.clear();
    const { colliders } = this.ctx.collision;
    for (const speaker of interactables.speakers) {
      if (!this.personOf(speaker)) continue;
      Object.assign(speaker, { stage: 0, wait: 0, walk: null });
      this.bodies.set(speaker.id, colliders.find(({ type, x, z }) => type === 'circle' && x === speaker.x && z === speaker.z) ?? null);
    }
  }

  /** Once the floor is as it was left, or new: whoever has gone somewhere is there, and what was in the cleared rooms is dead. */
  #settleIn() {
    const { dungeon, interactables: { speakers } } = this.floor;
    const { contestants, floorNumber } = this.ctx.game;
    for (const contestant of contestants) {
      const { sheet } = contestant;
      // The people of Lesser Haven are on three floors. A save from before the number was kept has 0.
      const isOfHere = !sheet.talksOn || sheet.talksOn === floorNumber;
      const talks = onlyThose(sheet.talks, (id) => isOfHere && speakers.some((speaker) => speaker.id === id));
      const favours = onlyThose(sheet.favours, (id) => hasId(FAVOURS, id) && FAVOURS[id].floor === floorNumber);
      const isAsWas = (kept, was) => Object.keys(kept).length === Object.keys(was).length;
      const talksOn = Object.keys(talks).length > 0 ? floorNumber : sheet.talksOn; // Of nothing said there is no floor to keep.
      if (talksOn === sheet.talksOn && isAsWas(talks, sheet.talks) && isAsWas(favours, sheet.favours)) continue;
      contestant.sheet = { ...sheet, talks, talksOn, favours };
    }
    for (const room of dungeon?.rooms ?? []) {
      if (this.ctx.rooms.byId(room.id).state !== 'cleared') continue;
      for (const kind of room.monsters ?? []) this.slain[kind] = (this.slain[kind] ?? 0) + 1;
    }
    for (const speaker of speakers) {
      if (!this.personOf(speaker)) continue;
      for (let to = this.#nextPlace(speaker); to; to = this.#nextPlace(speaker)) this.#arrive(speaker, to);
    }
  }

  personOf({ kind, id }) {
    return kind === 'person' && hasId(PEOPLE, id) ? PEOPLE[id] : null;
  }

  // ---- What a condition may ask --------------------------------------------------

  /** A room of the floor by its name, or by what it is for: 'safe', 'key' or 'exit'. */
  #roomNamed(name) {
    const { rooms, safeRoomId, keyRoomId, exitRoomId } = this.floor.dungeon;
    const id = { safe: safeRoomId, key: keyRoomId, exit: exitRoomId }[name];
    return id === undefined ? rooms.find((room) => room.name === name) ?? null : rooms[id] ?? null;
  }

  #roomState(name) {
    const room = this.#roomNamed(name);
    return room && this.ctx.rooms.byId(room.id).state;
  }

  /** How many of a kind have died on this floor or are there to. */
  #countOf(monster) {
    const { enemies } = this.ctx.rooms;
    const living = [...enemies.enemies.values()].filter(({ alive, kind }) => alive && kind === monster).length;
    return (this.slain[monster] ?? 0) + living;
  }

  /** Whether a room of this floor has been cleared. The record knows of one that is being fought in again. */
  #isCleared(name) {
    return this.#roomState(name) === 'cleared' || this.ctx.game.record.includes(clearedEntry(this.ctx.game.floorNumber, name));
  }

  /** Whether a room has been left without its weight. One with no switch never is, and nor is any on most floors. */
  #isLight(name) {
    const room = this.#roomNamed(name);
    return (this.ctx.game.gravity?.switches ?? []).some((each) => each.roomId === room?.id && isDown(each));
  }

  /** The green a machine stands on, whether a notice that is out now names it and whether its hands would hold it; null where there is none. */
  #greenOf(machine) {
    const { holding } = this.ctx.game;
    const green = holding?.greens.find((each) => each.machine === machine);
    return green ? { ...green, named: Boolean(holding.notice?.greens.includes(green.roomId)), manned: isManned(holding, green) } : null;
  }

  /** `f12:kept:spot` is a green the neighbours held alone, and `f12:lost:spot` one that was taken. */
  #noteGreen(roomId, what) {
    const { game } = this.ctx;
    const green = game.holding?.greens.find((each) => each.roomId === roomId);
    if (green) noteDown(game, `f${game.floorNumber}:${what}:${green.machine}`);
  }

  favourState(id, contestant) {
    return stateOfFavour(id, contestant, {
      slain: this.slain,
      floor: this.ctx.game.floorNumber,
      roomState: (name) => this.#roomState(name),
      countOf: (monster) => this.#countOf(monster),
      isHere: (personId) => this.floor.interactables.speakers.some((speaker) => speaker.id === personId),
    });
  }

  #facts(speaker, contestant) {
    const { game } = this.ctx;
    const { sheet, body } = contestant;
    return {
      record: game.record,
      isCleared: (name) => this.#isCleared(name),
      isLight: (name) => this.#isLight(name),
      greenOf: (machine) => this.#greenOf(machine),
      floor: game.floorNumber,
      deaths: game.deaths,
      fell: game.deaths - this.came.deaths,
      sideOf: (act) => game.billing?.places.find((place) => place.act === act)?.by ?? null,
      actsOf: (side) => (game.billing?.places ?? []).filter(({ by }) => by === side).length,
      lamps: (game.growth?.lamps ?? []).filter(({ lit }) => lit).length,
      company: game.contestants.length > 1,
      race: sheet.race,
      cls: sheet.cls,
      second: sheet.second,
      held: [...Object.keys(sheet.items), ...Object.keys(sheet.gear)],
      health: body.hp / body.maxHp,
      talked: sheet.talks[speaker.id]?.times ?? 0,
      moved: speaker.stage > 0,
      favourState: (id) => this.favourState(id, contestant),
    };
  }

  #contestant(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id);
  }

  // ---- Talking -------------------------------------------------------------------

  /** Whether somebody of these can be talked to: not in a fight, nor on their way. Anybody else always can. */
  mayTalk(body, speaker) {
    return !this.personOf(speaker) || (!speaker.walk && !this.ctx.rooms.isLive(body));
  }

  /** What a press starts: { lines, group, answers }, with whatever comes of its being said. Null for a speaker with plain lines. */
  begin(contestantId, speaker) {
    const person = this.personOf(speaker);
    const contestant = this.#contestant(contestantId);
    if (!person) {
      this.#visited(contestant, speaker.id); // A favour may be to go and read a sign.
      if (speaker.now) return { lines: wordsNow(speaker.now, this.#facts(speaker, contestant)) };
      return speaker.gate ? { lines: this.#countedWords(speaker) } : null;
    }
    const next = nextWords(person, this.#facts(speaker, contestant), contestant.sheet.talks[speaker.id]);
    const says = next?.group ? this.#say(contestant, speaker, next.group)
      : { lines: next ? [spoken(next.idle, contestant.name)] : [], group: null, answers: [] };
    const { times } = this.#talkOf(contestant, speaker);
    this.#setTalk(contestant, speaker, { times: times + 1, ...(next?.idle && { last: null }) });
    this.#visited(contestant, speaker.id);
    return says;
  }

  /** What the sign by a barrier says now: how many are cleared, or that it is open. */
  #countedWords({ gate, lines, openLines }) {
    const { shortcuts: { shortcuts }, rooms } = this.ctx;
    const shortcut = shortcuts.find(({ id }) => id === gate);
    return shortcut.open ? [...openLines] : lines.map((line) => line.replace('{count}', countFor(shortcut, rooms.rooms)));
  }

  #talkOf({ sheet }, { id }) {
    return sheet.talks[id] ?? newTalk();
  }

  #setTalk(contestant, speaker, changes) {
    const { sheet } = contestant;
    contestant.sheet = {
      ...sheet, talks: { ...sheet.talks, [speaker.id]: { ...this.#talkOf(contestant, speaker), ...changes } }, talksOn: this.ctx.game.floorNumber,
    };
  }

  /** The words of a group, once what they hand over has been handed over. */
  #say(contestant, speaker, group) {
    const { id, lines, once, pays } = group;
    const { said } = this.#talkOf(contestant, speaker);
    this.#setTalk(contestant, speaker, { last: id, ...(once && !said.includes(id) && { said: [...said, id] }) });
    const answers = answersOf(group, this.#facts(speaker, contestant));
    if (pays && OWED.includes(this.favourState(pays, contestant))) payFavour(this.ctx, contestant, pays);
    this.#doAs(contestant, speaker, group);
    return { lines: lines.map((line) => spoken(line, contestant.name)), group: id, answers };
  }

  /** What a group and an answer may both do besides speak. */
  #doAs(contestant, speaker, { gives, writes }) {
    if (gives) {
      handOver(this.ctx, contestant, gives);
      this.ctx.events.emit('personGave', { id: contestant.id, personId: speaker.id, gives: structuredClone(gives) });
    }
    if (writes) writeRecord(this.ctx.game, `f${this.ctx.game.floorNumber}:${writes}`);
  }

  /** A question was left with no answer. One with a favour in it is asked again at the next press; of the rest, once was enough. */
  left(contestantId, { id, group }) {
    const { answers } = PEOPLE[id].groups.find((each) => each.id === group);
    if (answers.some(({ takes }) => takes)) this.#setTalk(this.#contestant(contestantId), { id }, { last: null });
  }

  /** An answer to the question somebody has just asked this contestant. Returns why not, or null. */
  answer(contestant, { speaker: speakerId, group, choice }) {
    const { interactables } = this.floor;
    const asked = interactables.questionFor(contestant.id);
    if (!asked || asked.id !== speakerId) return 'nobody';
    if (asked.group !== group) return 'choice'; // A second press, meant for the question before.
    if (!asked.answers.some((answer) => answer.choice === choice)) return 'choice';
    const speaker = interactables.speakers.find(({ id }) => id === speakerId);
    const person = this.personOf(speaker);
    const answer = person.groups.find(({ id }) => id === asked.group).answers[choice];
    // Asked again now: since the question, a partner may have made it too late. Then they hear how things stand, and the old question goes.
    if (!mayGive(answer, this.#facts(speaker, contestant))) {
      interactables.reply(contestant.id, speaker, this.begin(contestant.id, speaker));
      return 'gone';
    }
    if (answer.spends) applySheet(this.ctx, contestant, spendItem(contestant.sheet, answer.spends));
    this.#doAs(contestant, speaker, answer);
    if (answer.takes) this.#take(contestant, answer.takes);
    const owed = answer.takes && OWED.includes(this.favourState(answer.takes, contestant))
      ? person.groups.find(({ pays, when }) => pays === answer.takes && holds(when, this.#facts(speaker, contestant))) : null; // Done before it was asked.
    const next = owed ?? person.groups.find(({ id }) => id === answer.to);
    interactables.reply(contestant.id, speaker, next ? this.#say(contestant, speaker, next)
      : { lines: (answer.say ?? []).map((line) => spoken(line, contestant.name)), group: null, answers: [] });
    return null;
  }

  /** Whether this person has something for a contestant: 'pay', 'favour', 'news', or null. */
  has(contestant, speaker) {
    const person = this.personOf(speaker);
    if (!person || speaker.walk) return null;
    const facts = this.#facts(speaker, contestant);
    const { group } = nextWords(person, facts, contestant.sheet.talks[speaker.id]) ?? {};
    if (!group) return null;
    if (group.pays) return 'pay';
    if (answersOf(group, facts).some(({ choice }) => group.answers[choice].takes)) return 'favour';
    return group.once ? 'news' : null;
  }

  // ---- Favours -------------------------------------------------------------------

  #take(contestant, id) {
    const met = this.favourState(id, contestant) === 'met';
    const { people = [], anew } = FAVOURS[id];
    const seen = anew ? [] : people.filter((personId) => contestant.sheet.talks[personId]);
    setFavour(contestant, id, { state: met ? 'ready' : 'taken', seen });
    this.ctx.events.emit('favourTaken', { id: contestant.id, favourId: id, met });
  }

  #done(contestant, id, state = 'ready') {
    setFavour(contestant, id, { state });
    this.ctx.events.emit('favourReady', { id: contestant.id, favourId: id, short: state === 'short' });
  }

  /** The favours of a kind that are being done, as [{ contestant, favour, entry }]. */
  #onHand(kind) {
    return this.ctx.game.contestants.flatMap((contestant) => Object.entries(contestant.sheet.favours)
      .filter(([id, { state }]) => state === 'taken' && FAVOURS[id].kind === kind)
      .map(([id, entry]) => ({ contestant, favour: FAVOURS[id], entry })));
  }

  /** Whether enough have been put down for anybody. */
  #check() {
    for (const { contestant, favour } of this.#onHand('beat')) {
      if ((this.slain[favour.monster] ?? 0) >= favour.count) this.#done(contestant, favour.id);
    }
  }

  /** Somebody was talked to, or a sign read, whether or not that was asked for. */
  #visited(contestant, personId) {
    for (const [id, entry] of Object.entries(contestant.sheet.favours)) {
      const { kind, people } = FAVOURS[id];
      if (kind !== 'visit' || entry.state !== 'taken' || !people.includes(personId) || entry.seen.includes(personId)) continue;
      const seen = [...entry.seen, personId];
      setFavour(contestant, id, { seen });
      if (seen.length === people.length) this.#done(contestant, id);
    }
  }

  #onCleared(roomId) {
    const { since = this.time, downed = [] } = this.fights[roomId] ?? {};
    delete this.fights[roomId];
    for (const { contestant, favour } of this.#onHand('clear')) {
      if (this.#roomNamed(favour.room)?.id !== roomId) continue;
      const asAsked = this.time - since <= (favour.within ?? Infinity) && !(favour.standing && downed.includes(contestant.id));
      this.#done(contestant, favour.id, asAsked ? 'ready' : 'short');
    }
  }

  /** Lay out what somebody was asked to bring, once its room is cleared, and take away what nobody is after. */
  #layFinds() {
    const { interactables } = this.floor;
    const wanted = new Map();
    for (const { contestant, favour } of this.#onHand('bring')) {
      if (this.#roomState(favour.room) !== 'cleared') continue;
      wanted.set(favour.id, [...(wanted.get(favour.id) ?? []), contestant.id]);
    }
    interactables.finds = interactables.finds.filter(({ favourId }) => wanted.has(favourId));
    for (const [favourId, forIds] of wanted) {
      const find = interactables.finds.find((each) => each.favourId === favourId);
      if (find) {
        find.forIds = forIds;
        continue;
      }
      const { thing, look, lies = LIES } = FAVOURS[favourId];
      const room = this.#roomNamed(FAVOURS[favourId].room);
      const want = { x: room.cx + room.width * lies.x, z: room.cz + room.depth * lies.z };
      interactables.finds.push({ id: `find-${favourId}`, kind: 'find', favourId, name: thing, look, roomId: room.id, ...this.#spotNear(want, room.id), forIds });
    }
  }

  /** A press on one of those: it is theirs, and whoever asked is waiting for it. */
  pickUp(contestantId, { favourId, x, z }) {
    const contestant = this.#contestant(contestantId);
    if (contestant.sheet.favours[favourId]?.state !== 'taken') return;
    this.ctx.events.emit('thingFound', { id: contestantId, favourId, x, z });
    this.#done(contestant, favourId);
  }

  linesFor(contestant) {
    return favourLines(contestant, this.slain);
  }

  /** Going down: whoever was still owed is paid, so that nobody has to walk back from the stairs. */
  settle() {
    for (const contestant of this.ctx.game.contestants) {
      for (const [id, { state }] of Object.entries(contestant.sheet.favours)) {
        if (OWED.includes(state)) payFavour(this.ctx, contestant, id, { sent: true });
      }
    }
  }

  // ---- Going somewhere -------------------------------------------------------------

  /** Where a person is to go next, or null while nothing sends them anywhere. */
  #nextPlace(speaker) {
    const move = this.personOf(speaker).moves?.[speaker.stage];
    const { record, floorNumber, deaths } = this.ctx.game;
    const facts = { record, isCleared: (name) => this.#isCleared(name), floor: floorNumber, deaths };
    return move && holds(move.when, facts) ? move : null;
  }

  /** The free spot of a room nearest to a point, clear of whatever else stands there; or the point. `self` is not in its own way. */
  #spotNear(want, roomId, self = null) {
    const { interactables } = this.floor;
    const { rooms, collision, game } = this.ctx;
    const things = [
      ...interactables.stations.map((thing) => [thing, STAND.station]), ...interactables.doors.map((thing) => [thing, STAND.door]),
      ...interactables.speakers.filter((thing) => thing !== self).map((thing) => [thing, STAND.speaker]), ...interactables.chests.map((thing) => [thing, STAND.chest]),
      ...[...interactables.offers, ...interactables.finds, interactables.sign].filter(Boolean).map((thing) => [thing, STAND.offer]),
      ...game.contestants.map(({ body }) => [body, STAND.contestant]),
    ];
    const steps = Math.round(STAND.reach / STAND.step);
    let best = null;
    for (let i = -steps; i <= steps; i += 1) {
      for (let j = -steps; j <= steps; j += 1) {
        const spot = { x: want.x + i * STAND.step, z: want.z + j * STAND.step };
        if (best && gapBetween(spot, want) >= gapBetween(best, want)) continue;
        if (rooms.roomAt(spot)?.id !== roomId || things.some(([thing, clear]) => gapBetween(thing, spot) < clear)) continue;
        if (collision.isFree(spot.x, spot.z, STAND.free, { as: 'contestant' })) best = spot;
      }
    }
    return best ?? { x: want.x, z: want.z };
  }

  /** Whoever walks round a spot may do so again, or no longer. */
  #refreshNav({ x, z }) {
    const { navGrid, dungeon } = this.floor;
    const { collision } = this.ctx;
    const from = navGrid.worldToCell(x - 1, z - 1);
    const to = navGrid.worldToCell(x + 1, z + 1);
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        const at = navGrid.cellToWorld(ix, iz);
        if (Math.hypot(at.x - x, at.z - z) > 1) continue;
        const open = floorAtWorld(dungeon, at.x, at.z) && collision.isFree(at.x, at.z, navGrid.clearance)
          && collision.isFree(at.x, at.z, navGrid.clearance, { as: 'monster' });
        navGrid.setBlocked(ix, iz, !open);
      }
    }
  }

  /** Nobody stands where a person was. */
  #stepOut(speaker) {
    const body = this.bodies.get(speaker.id);
    if (!body) return;
    this.ctx.collision.remove(body);
    this.bodies.set(speaker.id, null);
    this.#refreshNav(speaker);
  }

  #arrive(speaker, move) {
    this.#stepOut(speaker);
    const room = this.#roomNamed(move.to.room);
    const spot = this.#spotNear({ x: room.x + move.to.x + 0.5, z: room.z + move.to.z + 0.5 }, room.id, speaker);
    Object.assign(speaker, spot, {
      roomId: room.id, facing: move.to.facing ?? 0, name: move.name ?? speaker.name, stage: speaker.stage + 1, wait: 0, walk: null,
    });
    this.bodies.set(speaker.id, this.ctx.collision.add({ type: 'circle', ...spot, radius: 0.34 }));
    this.#refreshNav(spot);
    this.ctx.events.emit('personMoved', { personId: speaker.id, roomId: room.id, ...spot });
  }

  #setOff(speaker, move) {
    const room = this.#roomNamed(move.to.room);
    const goal = { x: room.x + move.to.x + 0.5, z: room.z + move.to.z + 0.5 };
    const from = { x: speaker.x, z: speaker.z };
    this.#stepOut(speaker);
    const { points } = this.floor.navGrid.findPath(from, goal, { allowPartial: true });
    speaker.walk = { points: points.map(({ x, z }) => ({ x, z })), at: 0 };
    speaker.roomId = null;
    this.ctx.events.emit('personLeft', { personId: speaker.id, ...from });
  }

  /** Whether somebody on foot can go through here: not a shut door, nor a room nobody has cleared. */
  #isOpen(point) {
    const { rooms } = this.ctx;
    const room = rooms.roomAt(point);
    if (room && !['safe', 'cleared'].includes(room.state)) return false;
    return !this.floor.interactables.doors.some((door) => door.collider && gapBetween(door, point) < 1.1);
  }

  /** One step along the way. Out of everybody's sight, or at a door that is shut to them, they are there. */
  #walkOn(speaker, dt) {
    const { walk } = speaker;
    let left = WALK.speed * dt;
    while (left > 0 && walk.at < walk.points.length) {
      const next = walk.points[walk.at];
      const gap = gapBetween(speaker, next);
      if (gap > 0.01) speaker.facing = Math.atan2(next.x - speaker.x, next.z - speaker.z);
      const share = gap <= left ? 1 : left / gap;
      speaker.x += (next.x - speaker.x) * share;
      speaker.z += (next.z - speaker.z) * share;
      if (share < 1) break;
      left -= gap;
      walk.at += 1;
    }
    const ahead = { x: speaker.x + Math.sin(speaker.facing) * WALK.step, z: speaker.z + Math.cos(speaker.facing) * WALK.step };
    const seen = this.ctx.game.contestants.some(({ body }) => gapBetween(body, speaker) < WALK.unseen);
    return walk.at >= walk.points.length || !seen || !this.#isOpen(ahead);
  }

  update(dt) {
    if (!this.floor.dungeon) return;
    this.time += dt;
    this.#layFinds();
    for (const speaker of this.floor.interactables.speakers) {
      if (!this.personOf(speaker)) continue;
      const move = this.#nextPlace(speaker);
      if (!move) continue;
      if (speaker.walk) {
        if (this.#walkOn(speaker, dt)) this.#arrive(speaker, move);
        continue;
      }
      const heard = Object.values(this.floor.interactables.reading).some(({ id }) => id === speaker.id);
      if (heard) continue; // Nobody leaves in the middle of a word.
      speaker.wait += dt;
      if (speaker.wait >= WALK.wait) this.#setOff(speaker, move);
    }
  }

  snapshot() {
    return structuredClone({ slain: this.slain, fights: this.fights, time: this.time, came: this.came });
  }
}

export const PEOPLE_COMMANDS = {
  /** `group` is the question, and `choice` the answer's place in its list. Both come with the question. */
  answer: ({ people }, contestant, { speaker, group, choice }) => people.answer(contestant, { speaker, group, choice }),
};
