// Two contracts, told apart without their colours, as two classes may have nearly the same one: what
// belongs to the first is round, and what belongs to the second has four corners. It is so at the
// contestant's feet and hands, on the skill bar and in the panels.

const ROWS = Object.freeze({
  round: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
  cornered: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
});
const SIZE = 7;

/** 'round' for a sheet's first class, 'cornered' for its second, and null for any other or while there is one contract. */
export function markOf({ cls, second }, id) {
  if (!second || !id) return null;
  return id === cls ? 'round' : id === second ? 'cornered' : null;
}

/** Draw a mark with its middle at a point, in a dark edge that keeps it clear of what is behind it. */
export function drawMark(ctx, mark, x, y, cell, color) {
  const at = (offset) => Math.round(offset - (SIZE * cell) / 2);
  for (const [style, grow] of [['rgba(8,10,16,0.95)', cell], [color, 0]]) {
    ctx.fillStyle = style;
    ROWS[mark].forEach((row, i) => {
      const from = row.indexOf('#');
      const long = row.lastIndexOf('#') - from + 1;
      ctx.fillRect(at(x) + from * cell - grow, at(y) + i * cell - grow, long * cell + grow * 2, cell + grow * 2);
    });
  }
}
