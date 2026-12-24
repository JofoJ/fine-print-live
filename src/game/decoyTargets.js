/** The decoys among the targets: likenesses of a contestant, which decoys.js makes and bursts. */
export function decoysOf(combat) {
  return [...combat.targets.values()].filter(({ kind }) => kind === 'decoy');
}
