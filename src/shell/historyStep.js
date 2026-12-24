// New Contestant's step in the browser's history, so that the browser's Back leaves
// the screen and not the site. The address stays as it is.

const NAME = 'new-contestant';

/** `onBack` and `onForward` hear of the steps the player takes in the browser, and not of `leave`. */
export function createHistoryStep({ onBack, onForward }) {
  /** While the page itself is stepping back: { promise, resolve }. */
  let leaving = null;
  const isHere = () => window.history.state?.screen === NAME;

  function onPopState() {
    if (isHere()) {
      onForward();
    } else if (leaving) {
      leaving.resolve();
      leaving = null;
    } else {
      onBack();
    }
  }
  window.addEventListener('popstate', onPopState);

  return {
    isHere,
    enter() {
      if (!isHere()) window.history.pushState({ screen: NAME }, '');
    },
    /** Settles once the step is behind. The browser takes a moment over it. */
    leave() {
      if (!isHere()) return Promise.resolve();
      if (!leaving) {
        leaving = {};
        leaving.promise = new Promise((resolve) => { leaving.resolve = resolve; });
        window.history.back();
      }
      return leaving.promise;
    },
    end() {
      window.removeEventListener('popstate', onPopState);
    },
  };
}
