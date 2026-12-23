/** Freeze a plain value and everything inside it. Returns the value. */
export function deepFreeze(value) {
  if (value === null || typeof value !== 'object') return value;
  for (const entry of Object.values(value)) deepFreeze(entry);
  return Object.freeze(value);
}
