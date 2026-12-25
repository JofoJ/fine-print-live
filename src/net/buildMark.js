/** Which build a page is, from its script: two different ones would not play the same game. */
export function buildMark(text) {
  // Not `crypto.subtle`, which a page on a plain address in a home network does not have.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}-${(hash >>> 0).toString(16)}`;
}
