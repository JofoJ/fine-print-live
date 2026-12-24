// When to point the way: a contestant with somewhere to go has done nothing new for a while.

export const NUDGE_SECONDS = 20;

export class Nudge {
  #doing = null;
  #since = 0;

  /**
   * Whether to point now. `doing` is anything that changes when something gets done, and
   * null means there is nowhere to point: a fight, a panel, a card.
   */
  due(time, doing) {
    if (doing === null || doing !== this.#doing || time < this.#since) {
      this.#doing = doing;
      this.#since = time;
    }
    return doing !== null && time - this.#since >= NUDGE_SECONDS;
  }
}

/** The point `ahead` metres on along a path from where one stands, or its end. */
export function alongPath(from, points, ahead) {
  let left = ahead;
  let last = from;
  for (const point of points) {
    const step = Math.hypot(point.x - last.x, point.z - last.z);
    if (step >= left) return { x: last.x + ((point.x - last.x) * left) / step, z: last.z + ((point.z - last.z) * left) / step };
    left -= step;
    last = point;
  }
  return { x: last.x, z: last.z };
}

/**
 * Where on the screen an arrow stands and which way it points, clockwise from up. All in
 * pixels. Over the `target` when that is in view, or else at the edge, on the `way` there.
 */
export function arrowTo(target, way, { width, height, margin }) {
  const { side, top, bottom, over } = margin;
  if (target.x >= side && target.x <= width - side && target.y >= top && target.y <= height - bottom) {
    return { x: target.x, y: target.y - over, angle: Math.PI };
  }
  const middle = { x: width / 2, y: height / 2 };
  const [dx, dy] = [way.x - middle.x, way.y - middle.y];
  const reach = Math.min(
    dx === 0 ? Infinity : (middle.x - side) / Math.abs(dx),
    dy === 0 ? Infinity : (middle.y - (dy < 0 ? top : bottom)) / Math.abs(dy),
  );
  if (!Number.isFinite(reach)) return { ...middle, angle: 0 };
  return { x: middle.x + dx * reach, y: middle.y + dy * reach, angle: Math.atan2(dx, -dy) };
}
