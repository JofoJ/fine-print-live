// What lies all over a floor, in square plots. A mesh is drawn whole if any of it is on the screen,
// so one for each plot keeps what is far off from costing anything.

/** How long a side of a plot is, in metres: a little less than the screen shows. */
const PLOT = 14;

/** `{ name: [{ x, z }] }` as a list of the same, one for each plot that has any of it. A plot may be of another size, for what is thin on the ground. */
export function byPlot(lists, side = PLOT) {
  const plots = new Map();
  for (const [name, things] of Object.entries(lists)) {
    for (const thing of things) {
      const key = `${Math.floor(thing.x / side)},${Math.floor(thing.z / side)}`;
      if (!plots.has(key)) plots.set(key, Object.fromEntries(Object.keys(lists).map((each) => [each, []])));
      plots.get(key)[name].push(thing);
    }
  }
  return [...plots.values()];
}
