// The first AudioContext is made in the player's first key press on a floor, and in Chromium the page stands
// still while the browser's audio service starts to answer it. This has it start before, while nothing is going on.

/** A sound of two silent samples. */
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';

/**
 * Once the page has drawn something and is idle, loads a silent sound and never plays it. Chromium starts the service
 * to find out what the speakers take, and the page goes on meanwhile. No permission is needed and no device is listed.
 * `setSinkId('')` starts it too, but not for free: the call returns at once, and the task it leaves behind then holds
 * the page until the service answers, a quarter of a second or more.
 * Other browsers are left alone: it is not known to help there.
 */
export function wakeAudio(page = globalThis) {
  if (!page.navigator?.userAgentData) return; // only Chromium has it
  const wake = () => {
    try {
      new page.Audio(SILENCE); // Kept by nobody. One that will not load says so in an event, and nobody listens.
    } catch {
      // Then the first key waits, as it would have.
    }
  };
  page.requestAnimationFrame(() => page.requestIdleCallback(wake));
}
