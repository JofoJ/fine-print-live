// The first AudioContext is made in the player's first key press on a floor, and in Chromium the page stands
// still while the browser's audio service starts to answer it. This has it start before, while nothing is going on.

/**
 * Once the page has drawn something and is idle, tells a player of no sound to use the speakers it would use anyway.
 * Chromium starts the service for that and the page does not wait. Nothing is heard, no permission is needed and no
 * device is listed. Other browsers are left alone: it is not known to help there.
 */
export function wakeAudio(page = globalThis) {
  if (!page.navigator?.userAgentData) return; // only Chromium has it
  const wake = () => {
    try {
      new page.Audio().setSinkId?.('').catch(() => {});
    } catch {
      // Then the first key waits, as it would have.
    }
  };
  page.requestAnimationFrame(() => page.requestIdleCallback(wake));
}
