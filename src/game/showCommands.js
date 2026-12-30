// The commands of the show around the fight: a milestone's perk at a cot, and Parcels and
// sponsors at the mail slot. In a sandbox, anywhere. Each returns null, or why not.

import { applySheet } from './contestants.js';
import { openParcel } from './parcels.js';
import { stationNear } from './safeRooms.js';
import { dropSponsor, signSponsor } from './sponsors.js';
import { pickPerk } from './subscriberPerks.js';

const away = (ctx, contestant, station) => !ctx.game.sandbox && !stationNear(ctx, contestant, station);
const seedsOf = ({ game }, { id }) => ({ runSeed: game.runSeed, contestantId: id });

function tellOffers({ events }, { id, sheet }) {
  if (sheet.offers.length) events.emit('sponsorOffer', { id, offers: sheet.offers });
}

export const SHOW_COMMANDS = {
  pickPerk: (ctx, contestant, { perkId }) => {
    if (away(ctx, contestant, 'cot')) return 'away';
    const { sheet, reason } = pickPerk(contestant.sheet, perkId);
    if (reason) return reason;
    applySheet(ctx, contestant, sheet);
    return null;
  },
  openParcel: (ctx, contestant, { parcelId }) => {
    if (away(ctx, contestant, 'mail')) return 'away';
    const opened = openParcel(ctx, contestant, parcelId);
    if (!opened) return 'none';
    applySheet(ctx, contestant, opened.sheet);
    const { tier, from } = opened.parcel;
    ctx.events.emit('parcelOpened', { id: contestant.id, parcelId, tier, from, contents: opened.contents });
    return null;
  },
  signSponsor: (ctx, contestant, { sponsorId }) => {
    if (away(ctx, contestant, 'mail')) return 'away';
    const { sheet, gift, reason } = signSponsor(contestant.sheet, sponsorId, seedsOf(ctx, contestant));
    if (reason) return reason;
    applySheet(ctx, contestant, sheet);
    ctx.events.emit('sponsorSigned', { id: contestant.id, sponsorId, gift });
    tellOffers(ctx, contestant);
    return null;
  },
  dropSponsor: (ctx, contestant, { sponsorId }) => {
    if (away(ctx, contestant, 'mail')) return 'away';
    const { sheet, reason } = dropSponsor(contestant.sheet, sponsorId, seedsOf(ctx, contestant));
    if (reason) return reason;
    applySheet(ctx, contestant, sheet);
    ctx.events.emit('sponsorDropped', { id: contestant.id, sponsorId });
    tellOffers(ctx, contestant);
    return null;
  },
};
