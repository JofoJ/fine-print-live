import test from 'node:test';
import assert from 'node:assert/strict';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { PARCEL_TIERS } from '../../src/game/parcels.js';
import { MILESTONES } from '../../src/game/subscriberPerks.js';
import { SHOW_EVENTS, showLine } from '../../src/shell/showLines.js';

test('every milestone, Parcel and sponsor has a line of its own, short enough to read in a fight', () => {
  const lines = [
    ...MILESTONES.map(({ at }) => showLine('milestoneReached', { at })),
    ...PARCEL_TIERS.flatMap((tier) => [showLine('parcelGranted', { tier, from: 'boss' }), showLine('parcelOpened', { tier })]),
    ...Object.keys(SPONSORS).flatMap((sponsorId) => [
      showLine('sponsorOffer', { offers: [{ id: sponsorId, liked: true }] }),
      ...['sponsorSigned', 'sponsorDropped', 'sponsorDelivery', 'liveDrop'].map((type) => showLine(type, { sponsorId })),
    ]),
    showLine('sponsorOffer', { offers: [{ id: 'vex', liked: false }] }),
    showLine('parcelRefused'),
    showLine('stoodUp'),
  ];
  assert.equal(lines.length, MILESTONES.length + 12 + 40 + 3);
  assert.equal(new Set(lines).size, lines.length);
  for (const line of lines) {
    assert.ok(line.length <= 110, `${line.length}: ${line}`);
    assert.doesNotMatch(line, /[!?]{2}|\bViews\b/);
  }
});

test("a sponsor's Parcel is announced once, and an event with no line has none", () => {
  assert.equal(showLine('parcelGranted', { tier: 'priority', from: 'vex' }), null);
  assert.equal(showLine('kill', {}), null);
  assert.equal(showLine('milestoneReached', { at: 7 }), null);
  assert.ok(SHOW_EVENTS.includes('liveDrop'));
});
