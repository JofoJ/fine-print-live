// The fine print a season's contract may carry: one clause, in force from the moment the room
// is walked into until it is clear. `fine` is Clause's sentence, `text` says what it does, and
// `house` has the rules it changes, which `houseOf` reads. A clause that alters who or what is
// in the room says so in `room`, and the room is drawn and built with it.

/** The share of its Health that a rated monster comes with as a guest: the rest of the room is there too. */
export const GUEST_HEALTH = 0.4;

/** The rules of a room whose contract has no fine print. */
export const PLAIN_HOUSE = Object.freeze({
  soaked: false, // Everyone is kept Soaked.
  dark: false, // The lights are out.
  watched: 1, // What a highlight is worth, in subscribers and to the Encore.
  healing: true, // Anyone may gain Health.
  pace: 1, // How fast everyone walks, winds up and swings.
  dealt: 1, // What every blow is multiplied by.
  dodgeCost: 1, // What a dodge's Stamina is multiplied by.
  swingMp: true, // A swing gives MP back.
  pays: true, // The monsters in it are worth gold and XP.
});

const clause = (id, fine, text, { house = {}, room = {}, clashes = [] }) => [id, Object.freeze({
  id, fine, text, house: Object.freeze({ ...PLAIN_HOUSE, ...house }), room: Object.freeze(room), clashes: Object.freeze(clashes),
})];

/** `clashes` has the kinds of reward that a clause makes nonsense of. */
export const CLAUSES = Object.freeze(Object.fromEntries([
  clause('wet_floor', 'The floor is wet for all parties.', 'Everyone stays Soaked, you included', { house: { soaked: true } }),
  clause('lights_out', 'Lighting is not included.', 'A dark room. Highlights count double, for your Encore too', { house: { watched: 2 }, room: { dark: true } }),
  clause('guests', 'Additional guests have been invited.', 'Three more ordinary monsters', { room: { guests: 3 } }),
  clause('hazards', 'Hazards are part of the furniture.', 'Four more floor spikes, twice as fast, and they hurt monsters too', { room: { spikes: 4, trapPace: 2 } }),
  clause('no_refunds', 'No refunds on Health.', 'Nobody heals until the room is clear, monsters included', { house: { healing: false } }),
  clause('haste', 'Haste is implied.', 'Everyone moves and strikes 25% faster', { house: { pace: 1.25 } }),
  clause('special_guest', 'A special guest may appear.', 'A rated monster joins the room, at 40% Health', { room: { rated: true } }),
  clause('handle_with_care', 'Handle with care.', 'Everyone deals 50% more damage', { house: { dealt: 1.5 } }),
  clause('no_running', 'No running.', 'Dodges cost double', { house: { dodgeCost: 2 } }),
  clause('staggered', 'Admission is staggered.', 'Two more monsters arrive once the first are down', { room: { later: 2 } }),
  clause('quiet', 'Quiet, please.', 'Swings give back no MP', { house: { swingMp: false } }),
  clause('no_gratuity', 'Gratuity not included.', 'The monsters are worth no gold and no XP', { house: { pays: false }, clashes: ['gold'] }),
]));

export const CLAUSE_IDS = Object.freeze(Object.keys(CLAUSES));
