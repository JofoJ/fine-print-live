// Tiny synchronous event bus used to decouple gameplay from presentation,
// audio, telemetry, and tests.

export class EventBus {
  #listeners = new Map();

  on(type, handler) {
    if (typeof handler !== 'function') throw new TypeError('Event handler must be a function');
    let set = this.#listeners.get(type);
    if (!set) {
      set = new Set();
      this.#listeners.set(type, set);
    }
    set.add(handler);
    return () => this.off(type, handler);
  }

  once(type, handler) {
    const unsubscribe = this.on(type, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  off(type, handler) {
    const set = this.#listeners.get(type);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) this.#listeners.delete(type);
  }

  emit(type, payload) {
    const set = this.#listeners.get(type);
    if (!set || set.size === 0) return 0;
    let called = 0;
    for (const handler of [...set]) {
      handler(payload);
      called += 1;
    }
    return called;
  }

  listenerCount(type) {
    if (type !== undefined) return this.#listeners.get(type)?.size ?? 0;
    let total = 0;
    for (const set of this.#listeners.values()) total += set.size;
    return total;
  }

  clear(type) {
    if (type === undefined) this.#listeners.clear();
    else this.#listeners.delete(type);
  }
}
