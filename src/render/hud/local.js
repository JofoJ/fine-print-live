/** The contestant this screen belongs to, or null. */
export function localEntry(state) {
  return state.contestants.find(({ id }) => id === state.localId) ?? null;
}
