/** The slots with these skills in: the empty ones first, and then the last that hold something else. */
export function slotsWith(loadout, skillIds) {
  const slots = [...loadout];
  const waiting = skillIds.filter((id) => !slots.includes(id));
  while (waiting.length > 0 && slots.includes(null)) slots[slots.indexOf(null)] = waiting.shift();
  while (waiting.length > 0) {
    const at = slots.findLastIndex((id) => !skillIds.includes(id));
    if (at < 0) break;
    slots[at] = waiting.pop();
  }
  return slots;
}
