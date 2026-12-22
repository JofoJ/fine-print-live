// Installs the single supported test surface: window.__game.
// It must be available as soon as the game boots and must never render UI.

export function installTestApi(game, target = window) {
  const api = Object.freeze({
    state: () => game.state(),
    act: (name, args) => game.act(name, args),
    telemetry: () => game.telemetry(),
  });

  Object.defineProperty(target, '__game', {
    value: api,
    configurable: true,
    enumerable: false,
    writable: false,
  });

  return api;
}
