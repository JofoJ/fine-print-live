// The link that asks somebody into a world, and how a link is copied.

/** The address that asks somebody into a world. */
export function linkToWorld(code) {
  const link = new URL(window.location.pathname, window.location.href);
  link.search = `?world=${code}`;
  return link.href;
}

/** Gives what the button is to say. A plain address has no clipboard: then select the link, and one key does the rest. */
export async function copyLink(link) {
  try {
    await navigator.clipboard.writeText(link);
    return 'Copied';
  } catch {
    return 'Press copy';
  }
}
