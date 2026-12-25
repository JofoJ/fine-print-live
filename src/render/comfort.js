// What the player asked to have easier on the eyes. The page says it once, and again when it is
// changed; whatever is drawn asks here. It is the view's own: no rule reads it.

export const comfort = {
  shake: 1, // how much of the camera's shake is left: 0 for none
  flash: 1, // how much of a flash is left. What a flash says is said by something else too
  large: false, // larger text on the HUD
};

const SHAKES = Object.freeze({ full: 1, half: 0.5, off: 0 });

/** `settings` are the player's, from src/shell/settings.js. */
export function useComfort({ shake, flashes, text }) {
  comfort.shake = SHAKES[shake];
  comfort.flash = flashes === 'reduced' ? 0.4 : 1;
  comfort.large = text === 'large';
}
