import test from 'node:test';
import assert from 'node:assert/strict';

import { CLAUSES, CLAUSE_IDS, PLAIN_HOUSE } from '../../src/game/content/live/clauses.js';
import { GOALS } from '../../src/game/content/live/goals.js';
import { ADDENDUM_SPONSORS } from '../../src/game/content/live/addenda.js';
import { changeSheet } from '../../src/game/contestants.js';
import { pickDoor } from '../../src/game/botSeason.js';
import { houseOf } from '../../src/game/house.js';
import { fullLook } from '../../src/game/looks.js';
import { SEASON_STOPS, STOPS, drawSeason, floorOf, nextRoom, seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { arenasFor, buildChamber, isDark } from '../../src/world/floors/chambers.js';
import { clearIntent } from '../../src/core/intent.js';
import { killMonsters, local, monstersIn, press, stepFor } from './helpers.mjs';

/** A season whose first room is under a clause, or none. `seed` picks the room. */
function under(clause, { seed = 'clause', cls = 'bouncer', later = [], monsters = null, reward = null, ...options } = {}) {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
  const sim = createSim({ seed, map: 'season', contestant, ...options });
  const { contract } = sim.game.season;
  Object.assign(contract, { clause, premium: clause === null ? 0 : 1, later, ...(monsters && { monsters }), ...(reward && { reward }) });
  sim.restartFloor(); // The room is built from its contract.
  const me = local(sim);
  me.body.hurtInvuln = 0;
  return { sim, me, foes: monstersIn(sim, 0) };
}
const heard = (sim, type) => {
  const told = [];
  sim.game.events.on(type, (event) => told.push(event));
  return told;
};
/** Leave everyone alone for this. */
const holdOff = (foes) => { for (const foe of foes) Object.assign(foe, { attackCooldown: 999, hp: 5000, maxHp: 5000 }); };

test('each clause has its sentence, what it does, and something that it changes', () => {
  assert.equal(CLAUSE_IDS.length, 12);
  for (const { id, fine, text, house, room } of Object.values(CLAUSES)) {
    assert.match(fine, /^[A-Z].*\.$/, id);
    assert.ok(text.length > 0 && text.length < 80 && !text.endsWith('.'), id);
    assert.deepEqual(Object.keys(house), Object.keys(PLAIN_HOUSE), id);
    const changed = Object.keys(house).some((rule) => house[rule] !== PLAIN_HOUSE[rule]);
    assert.ok(changed || Object.keys(room).length > 0, id);
  }
});

test('one door of every set is clean, each other has fine print, a price or a rated group, and no clause comes twice running', () => {
  const met = new Set();
  for (let i = 0; i < 150; i += 1) {
    const seed = `print ${i}`;
    let run = drawSeason(seed, 1);
    assert.equal(run.contract.clause, null, 'the first room is clean');
    for (let stop = 0; stop < SEASON_STOPS - 1; stop += 1) {
      const { contracts, stops } = run;
      const clauses = contracts.map(({ clause }) => clause).filter(Boolean);
      if (STOPS[stop + 1] !== 'fight') {
        assert.deepEqual(clauses, [], 'only a fight has fine print');
        assert.ok(contracts.every(({ price, goal, rated }) => !price && !goal && !rated));
        run = nextRoom(seed, { ...run, leaving: { seconds: 0, contract: i % contracts.length } });
        continue;
      }
      const terms = contracts.map(({ clause, price, rated }) => [clause, price, rated].filter(Boolean).length);
      assert.deepEqual([...terms].sort(), [0, 1, 1].slice(0, terms.length));
      assert.equal(new Set(clauses).size, clauses.length);
      assert.ok(run.contract.clause === null || !clauses.includes(run.contract.clause));
      for (const { clause, monsters, later, reward, inside, premium, price, rated, goal } of contracts) {
        assert.equal(premium, clause || rated ? 1 : price ? (price.kind === 'addendum' ? 2 : 1) : 0);
        const star = GOALS[goal]?.brings?.[floorOf(stop + 1)] ?? null;
        const drawn = inside.split(',').length + (star ? 1 : 0);
        assert.ok(!GOALS[goal]?.clashes.includes(clause), `${goal} with ${clause}`);
        if (clause === null) {
          assert.deepEqual([monsters.join(), later], [[...(star ? [star] : []), inside].join(), []]);
          continue;
        }
        met.add(clause);
        const { clashes, room } = CLAUSES[clause];
        assert.ok(!clashes.includes(reward.kind), `${clause} with ${reward.kind}`);
        assert.equal(monsters.length, drawn + (room.guests ?? 0) + (room.rated ? 1 : 0));
        assert.equal(later.length, room.later ?? 0);
        assert.ok(!(room.dark && isDark(stops[stop + 1])), 'that one is dark already');
        if (reward.kind === 'gold') assert.equal(reward.amount % 5, 0);
      }
      run = nextRoom(seed, { ...run, leaving: { seconds: 0, contract: i % contracts.length } });
    }
  }
  assert.deepEqual([...met].sort(), [...CLAUSE_IDS].sort(), 'every clause turns up');
});

test('what a clause puts in a room fits in every room, clear of the walls and the doors', () => {
  const crowd = ['executive_assistant', 'executive_assistant', 'poster', 'intern', 'intern', 'reply_all'];
  for (const id of arenasFor('fight')) {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const { plans, doors, rooms, entry } = buildChamber({ arena: id, monsters: crowd, contracts: 3, terms: { spikes: 4, trapPace: 2, dark: true }, seed });
      const { spawnSlots, trapSlots } = plans.get(0);
      assert.ok(spawnSlots.length >= crowd.length, `${id}: ${spawnSlots.length} posts`);
      const lent = trapSlots.filter((slot) => slot.lent);
      assert.equal(lent.length, 4, id);
      assert.equal(rooms[0].dark, true);
      for (const { x, z } of lent) {
        for (const door of doors) assert.ok(Math.hypot(door.x - x, door.z - z) > 2, `${id}: a spike at a door`);
        assert.ok(Math.hypot(entry.x - x, entry.z - z) > 1.5, `${id}: a spike at the way in`);
      }
      const far = spawnSlots.slice(0, crowd.length).filter(({ x, z }) => Math.hypot(entry.x - x, entry.z - z) < 2);
      assert.deepEqual(far, [], `${id}: on top of whoever comes in`);
    }
  }
});

test('a clean room is as it was', () => {
  const { sim, me } = under(null);
  stepFor(sim, 0.2);
  assert.equal(houseOf(sim.game), PLAIN_HOUSE);
  assert.equal(me.body.house, PLAIN_HOUSE);
});

test('wet floor: everyone is Soaked, and again after a shock has used it, until the room is clear', () => {
  const { sim, me, foes } = under('wet_floor');
  holdOff(foes);
  stepFor(sim, 0.1);
  for (const body of [me.body, ...foes]) assert.ok(hasStatus(body, 'soaked'), body.id);
  sim.combat.removeStatus(foes[0], 'soaked');
  stepFor(sim, 0.1);
  assert.ok(hasStatus(foes[0], 'soaked'));
  assert.equal(sim.combat.applyStatus(foes[0], 'burning', 3), false);
  killMonsters(sim, 0);
  stepFor(sim, 8);
  assert.equal(hasStatus(me.body, 'soaked'), false);
});

test('lights out: the room is dark, and a highlight is worth twice as much', () => {
  const worth = (clause) => {
    const { sim, me } = under(clause);
    const told = heard(sim, 'highlight');
    stepFor(sim, 0.05);
    const [foe] = monstersIn(sim, 0);
    me.audience.viewers = 1000;
    sim.combat.hurt(foe, { amount: foe.hp, type: 'blunt', source: me.body, x: foe.x, z: foe.z });
    return { dark: sim.floor.dungeon.rooms[0].dark, gained: told.find(({ kind }) => kind === 'kill').gained, charge: me.encore.charge };
  };
  const [plain, dark] = [worth(null), worth('lights_out')];
  assert.deepEqual([plain.dark, dark.dark], [false, true]);
  assert.ok(Math.abs(dark.gained - 2 * plain.gained) < 1e-9);
  assert.ok(Math.abs(dark.charge - 2 * plain.charge) < 1e-9);
});

test('hazards: four more spikes at twice the pace, which hurt anyone and go down with the room', () => {
  const { sim, me, foes } = under('hazards', { monsters: ['intern'] });
  holdOff(foes);
  const lent = sim.floor.traps.traps.filter((trap) => trap.lent);
  assert.equal(lent.length, 4);
  const sprung = heard(sim, 'trapTriggered');
  const [trap] = lent;
  const before = foes[0].hp;
  for (let i = 0; i < 60 * 2.2; i += 1) {
    Object.assign(foes[0], { x: trap.x, z: trap.z });
    me.body.hurtInvuln = 1;
    sim.game.step();
  }
  assert.equal(sprung.filter(({ trapId }) => trapId === trap.id).length, 2, 'twice in the time of once');
  assert.ok(foes[0].hp < before);
  killMonsters(sim, 0);
  stepFor(sim, 0.5);
  sprung.length = 0;
  stepFor(sim, 5);
  assert.deepEqual(sprung.filter(({ trapId }) => lent.some(({ id }) => id === trapId)), []);
});

test('no refunds: nobody gains Health, a potion stays in the pack, and First Aid is paid once it is over', () => {
  const { sim, me, foes } = under('no_refunds', { reward: { kind: 'first_aid' }, monsters: ['intern', 'intern'] });
  holdOff(foes);
  stepFor(sim, 0.1);
  me.body.hp = 10;
  me.body.regen = { perSecond: 20, time: 1, owed: 0 };
  foes[0].hp = 100;
  sim.combat.heal(me.body, 50);
  sim.combat.heal(foes[0], 50);
  const failed = heard(sim, 'itemFailed');
  press(sim, 'restorativePressed');
  stepFor(sim, 1.5);
  assert.deepEqual([me.body.hp, foes[0].hp], [10, 100]);
  assert.deepEqual(failed.map(({ reason }) => reason).slice(0, 1), ['no_refunds']);
  assert.equal(me.sheet.items.healing_potion, 2);
  const paid = heard(sim, 'rewardPaid');
  killMonsters(sim, 0);
  stepFor(sim, 0.1);
  assert.deepEqual(paid, [{ id: me.id, kind: 'first_aid', amount: Math.round(me.body.maxHp * 0.5) }], 'half, for signing');
});

test('haste: everyone walks, winds up and swings a quarter faster, and no roll or step goes further', () => {
  const measure = (clause) => {
    const { sim, me, foes } = under(clause);
    holdOff(foes);
    stepFor(sim, 0.1);
    const { body, intent } = me;
    press(sim, 'attackPressed');
    let steps = 0;
    const from = { x: body.x, z: body.z };
    do { sim.game.step(); clearIntent(intent); steps += 1; } while (body.action === 'attack' && steps < 200);
    return { steps, lunge: Math.hypot(body.x - from.x, body.z - from.z), pace: body.house.pace };
  };
  const [plain, fast] = [measure(null), measure('haste')];
  assert.equal(fast.pace, 1.25);
  assert.ok(Math.abs(plain.steps / fast.steps - 1.25) < 0.12, `${plain.steps} and ${fast.steps}`);
  assert.ok(Math.abs(plain.lunge - fast.lunge) < 0.05, `${plain.lunge} and ${fast.lunge}`);
});

test('handle with care: every blow is half as hard again, given or taken', () => {
  const measure = (clause) => {
    const { sim, me, foes } = under(clause);
    holdOff(foes);
    stepFor(sim, 0.05);
    me.body.hurtInvuln = 0;
    const given = sim.combat.hurt(foes[0], { amount: 40, type: 'shock', x: 0, z: 0 }).damage;
    const taken = sim.combat.hurt(me.body, { amount: 20, type: 'shock', x: 0, z: 0 }).damage;
    return [given, taken];
  };
  const [plain, harsh] = [measure(null), measure('handle_with_care')];
  assert.deepEqual(harsh, plain.map((damage) => damage * 1.5));
});

test('no running: a roll costs twice the Stamina', () => {
  const spent = (clause) => {
    const { sim, me, foes } = under(clause);
    holdOff(foes);
    stepFor(sim, 0.1);
    const { stamina } = me.body;
    press(sim, 'dodgePressed');
    sim.game.step();
    return stamina - me.body.stamina;
  };
  assert.ok(spent(null) > 0);
  assert.ok(Math.abs(spent('no_running') - 2 * spent(null)) < 1e-9);
});

test('staggered: the room is not clear until the second lot is down, and an Opening greets both', () => {
  const { sim, me, foes } = under('staggered', { later: ['intern', 'chair'], monsters: ['intern', 'intern'] });
  changeSheet(me.body.ctx, me, { ...me.sheet, addenda: { opening: { id: 'opening_salvo', rarity: 0 } } });
  const [cleared, waves] = [heard(sim, 'roomCleared'), heard(sim, 'waveArrived')];
  assert.equal(foes.length, 2);
  stepFor(sim, 0.1);
  killMonsters(sim, 0);
  sim.game.step();
  assert.deepEqual([cleared.length, waves.length], [0, 1]);
  const second = monstersIn(sim, 0).filter(({ alive }) => alive);
  assert.deepEqual(second.map(({ kind }) => kind).sort(), ['chair', 'intern']);
  for (const foe of second) {
    assert.ok(!foe.held);
    assert.ok(Math.hypot(foe.x - me.body.x, foe.z - me.body.z) > 3, 'not on top of anyone');
  }
  const [hp] = [second.reduce((sum, foe) => sum + foe.hp, 0)];
  for (const foe of second) foe.attackCooldown = 999;
  stepFor(sim, 3);
  assert.ok(second.reduce((sum, foe) => sum + foe.hp, 0) < hp, 'the Opening went off again');
  killMonsters(sim, 0);
  stepFor(sim, 0.1);
  assert.equal(cleared.length, 1);
});

test('quiet: a swing gives no MP back, and the end of the fight still does', () => {
  const gained = (clause) => {
    const { sim, me, foes } = under(clause);
    holdOff(foes);
    stepFor(sim, 0.05);
    const { body } = me;
    Object.assign(foes[0], { x: body.x + Math.sin(body.facing), z: body.z + Math.cos(body.facing) });
    body.mp = 5;
    press(sim, 'attackPressed');
    stepFor(sim, 0.4);
    return body.mp - 5;
  };
  assert.ok(gained(null) > 0);
  assert.equal(gained('quiet'), 0);
});

test('no gratuity: the monsters are worth nothing, and what the door says is still paid', () => {
  const paid = (clause) => {
    const { sim, me } = under(clause);
    const told = heard(sim, 'roomPaid');
    stepFor(sim, 0.05);
    for (const foe of monstersIn(sim, 0)) sim.combat.hurt(foe, { amount: 9999, type: 'blunt', source: me.body, x: foe.x, z: foe.z });
    stepFor(sim, 1); // A kill holds the clock for a moment.
    return { ...told[0], offers: sim.floor.interactables.offers.length };
  };
  const [plain, none] = [paid(null), paid('no_gratuity')];
  assert.ok(plain.xp > 0);
  assert.deepEqual([none.xp, none.gold, none.items], [0, 0, []]);
  assert.equal(none.offers, 3);
});

test('fine print pays: an Addendum comes a rarity up, and no higher than rare', () => {
  for (const sponsor of ADDENDUM_SPONSORS) {
    const offered = (clause) => {
      const { sim } = under(clause, { seed: `pay ${sponsor}`, reward: { kind: 'addendum', sponsor } });
      killMonsters(sim, 0);
      stepFor(sim, 0.1);
      return sim.floor.interactables.offers.map(({ addendum }) => addendum);
    };
    const [plain, lifted] = [offered(null), offered('no_running')];
    assert.deepEqual(lifted, plain.map(({ id, rarity }) => ({ id, rarity: Math.min(2, rarity + 1) })));
  }
});

test('a clause is in the state, and a room under each replays the same', () => {
  for (const clause of CLAUSE_IDS) {
    const play = () => {
      const { sim } = under(clause, { ai: true, later: CLAUSES[clause].room.later ? ['intern', 'chair'] : [] });
      stepFor(sim, 6);
      return hashSim(sim);
    };
    assert.equal(play(), play(), clause);
  }
  assert.equal(under('haste').sim.game.state().season.clause, 'haste');
});

test('a bot signs for fine print when it is well, not when it is hurt, and never for fire on a wet floor', () => {
  const doors = [0, 1].map((contract) => ({ way: 'out', collider: {}, barred: false, contract }));
  const reward = { kind: 'addendum', sponsor: 'vex' };
  const picks = (clause, share, cls = 'bouncer') => pickDoor(doors, { contracts: [{ reward, clause: null, premium: 0 }, { reward, clause, premium: 1 }] }, {
    body: { hp: share * 100, maxHp: 100 }, sheet: { cls },
  }).contract;
  assert.equal(picks('haste', 1), 1);
  assert.equal(picks('haste', 0.2), 0);
  assert.equal(picks('special_guest', 0.6), 0);
  assert.equal(picks('wet_floor', 1), 1);
  assert.equal(picks('wet_floor', 1, 'pyrotechnician'), 0);
});
