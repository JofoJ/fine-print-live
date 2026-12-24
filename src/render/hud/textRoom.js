// Room for the words and numbers over a fight. Whatever is placed first stays where it
// belongs, and what would lie on it moves up until it can be read.

const GAP = 2; // pixels between two texts

export class TextRoom {
  constructor() {
    this.taken = []; // { left, right, top, bottom }
  }

  /** The top of a text of this size that would like to start at `top`, once it is clear of the rest. Null if that is over `most` pixels up. */
  place({ x, top, width, height, most = Infinity }) {
    const [left, right] = [x - width / 2, x + width / 2];
    let at = top;
    for (;;) {
      const under = this.taken.find((other) => left < other.right + GAP && right > other.left - GAP && at < other.bottom + GAP && at + height > other.top - GAP);
      if (!under) break;
      at = under.top - GAP - height;
    }
    if (top - at > most) return null;
    this.taken.push({ left, right, top: at, bottom: at + height });
    return at;
  }
}
