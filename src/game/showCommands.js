// The commands of the show around the fight: a milestone's perk at a cot, and Parcels and
// sponsors at the mail slot. In a sandbox, anywhere. Each returns null, or why not.

import { applySheet } from './contestants.js';
import { stationNear } from './safeRooms.js';
import { pickPerk } from './subscriberPerks.js';

const away = (ctx, contestant, station) => !ctx.game.sandbox && !stationNear(ctx, contestant, station);

export const SHOW_COMMANDS = {
  pickPerk: (ctx, contestant, { perkId }) => {
    if (away(ctx, contestant, 'cot')) return 'away';
    const { sheet, reason } = pickPerk(contestant.sheet, perkId);
    if (reason) return reason;
    applySheet(ctx, contestant, sheet);
    return null;
  },
};
