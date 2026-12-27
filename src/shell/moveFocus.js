// The arrows, over anything laid out in two dimensions: the focus goes to whatever is nearest that way.

export const ARROWS = Object.freeze({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] });

const ANOTHER_ROW = 10000;

/** The focusable thing nearest in a direction: straight ahead counts for more than off to the side, and sideways a row comes before all else. */
function nearestAlong(from, others, [dx, dy]) {
  const middle = (node) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2, top, bottom: top + height };
  };
  const start = middle(from);
  let best = null;
  let bestCost = Infinity;
  for (const node of others) {
    if (node === from) continue;
    const at = middle(node);
    const ahead = (at.x - start.x) * dx + (at.y - start.y) * dy;
    if (ahead < 2) continue;
    const aside = Math.abs((at.x - start.x) * dy) + Math.abs((at.y - start.y) * dx);
    const strays = dx !== 0 && (at.bottom <= start.top || at.top >= start.bottom);
    const cost = ahead + aside * 2.5 + (strays ? ANOTHER_ROW : 0);
    if (cost < bestCost) [best, bestCost] = [node, cost];
  }
  return best;
}

/** Move the focus inside `root`, or put it there if it is somewhere else. A slider takes left and right for itself. */
export function moveFocus(root, direction) {
  const all = [...root.querySelectorAll('button:enabled, input:enabled')].filter((node) => node.offsetParent !== null);
  if (all.length === 0) return;
  const from = document.activeElement;
  if (from.type === 'range' && direction[0] !== 0 && root.contains(from)) {
    if (direction[0] > 0) from.stepUp();
    else from.stepDown();
    from.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const next = all.includes(from) ? nearestAlong(from, all, direction) : all[0];
  next?.focus();
  next?.scrollIntoView({ block: 'nearest' });
}

/** The arrows move about a card that has the focus, and nothing behind it hears them. */
export function arrowsMoveIn(root) {
  root.addEventListener('keydown', (event) => {
    const direction = ARROWS[event.code];
    if (!direction || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    moveFocus(root, direction);
  });
}
