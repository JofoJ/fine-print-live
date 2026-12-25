// A frame is some thirty views, one after another, and the next frame is asked for at the end of it.
// So one fault in a hint or a flourish would stop the picture and the game for good. Each view is
// run by this: what fails is told once, is left out, and is tried again with the next frame.
//
// The rules are not run by it. A step that failed halfway is no state to go on from.

/** `safely(name, work)`: does the work, and tells of the first fault under each name. */
export function createSafely(tell) {
  const told = new Set();
  return (name, work) => {
    try {
      work();
    } catch (error) {
      if (told.has(name)) return;
      told.add(name);
      tell(error, name);
    }
  };
}

/** Tells of a fault as if nobody had caught it, so that the console and the tests see it as they did. */
export const throwLater = (error) => { setTimeout(() => { throw error; }); };
