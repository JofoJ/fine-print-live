// How loud the crowd is and what makes it cheer. Pure, so that it can be tested without a
// speaker; audio.js makes the noise. The crowd is whoever watches the local contestant.

/** With this many or fewer nobody is heard, and with the most it is as loud as it gets. */
const HEARD_FROM = 300;
const LOUDEST_AT = 6000;
/** How big a crowd each highlight takes to cheer, and how hard it does, 0 to 1. A plain kill takes a full house. */
const CHEERS = Object.freeze({
  kill: { from: 3500, force: 0.35 },
  first: { from: 1000, force: 0.6 },
  overkill: { from: 1200, force: 0.6 },
  combo: { from: 1000, force: 0.8 },
  closeCall: { from: 500, force: 1 },
});

/** 0 in silence to 1 at a full house. Each doubling of the crowd adds the same again. */
export function crowdLevel(viewers) {
  const share = Math.log(Math.max(viewers, HEARD_FROM) / HEARD_FROM) / Math.log(LOUDEST_AT / HEARD_FROM);
  return Math.min(1, share);
}

/** How hard the crowd cheers a highlight, 0 for not at all. */
export function cheerFor(kind, viewers) {
  const cheer = Object.hasOwn(CHEERS, kind) ? CHEERS[kind] : null;
  if (!cheer || viewers < cheer.from) return 0;
  return cheer.force * (0.4 + 0.6 * crowdLevel(viewers));
}
