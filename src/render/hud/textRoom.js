// Room for the words and numbers over a fight. Whatever is placed first stays where it
// belongs, and what would lie on it moves up until it can be read.

const GAP = 2; // pixels between two texts

export class TextRoom {
  constructor() {
    this.taken = []; // { left, right, top, bottom }
  }

  /** Something that stays where it is, whatever lies there. */
  reserve({ left, top, width, height }) {
    this.taken.push({ left, right: left + width, top, bottom: top + height });
  }

  /** The top of a text of this size that would like to start at `top`, once it is clear of the rest. Null if that is over `most` pixels up. */
  place({ x, top, width, height, most = Infinity }) {
    const [left, right] = [x - width / 2, x + width / 2];
    // From the lowest up, each looked at once: a search until nothing is in the way may never end, for a rounding error.
    const inTheWay = this.taken.filter((other) => left < other.right + GAP && right > other.left - GAP).sort((a, b) => b.bottom - a.bottom);
    let at = top;
    for (const other of inTheWay) {
      if (at < other.bottom + GAP && at + height > other.top - GAP) at = Math.min(at, other.top - GAP - height);
    }
    if (top - at > most) return null;
    this.taken.push({ left, right, top: at, bottom: at + height });
    return at;
  }
}
