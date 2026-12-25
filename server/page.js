// The built page. It is read once and shared by every visitor, and a browser that has it is told so.

import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';

/** Vercel serves the page itself, so `vercel.json` sends the framing rule and `nosniff` too. */
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  // Kept, but asked for again each time: one ordinary reload always brings the newest build.
  'cache-control': 'no-cache',
  'content-security-policy': "frame-ancestors 'none'",
};

async function read(file) {
  const html = await readFile(file);
  // Weak, as the host's edge compresses the page: what arrives is the same page, but not the same bytes.
  return { html, etag: `W/"${createHash('sha256').update(html).digest('hex').slice(0, 32)}"` };
}

/** Whether the browser has this one. It may name several, and an edge may have dropped or added the `W/`. */
function has(req, etag) {
  const bare = (tag) => tag.trim().replace(/^W\//, '');
  const tags = (req.headers['if-none-match'] ?? '').split(',').map(bare);
  return tags.includes(bare(etag)) || tags.includes('*');
}

/** Answers with a status, a body and headers. It fails as `readFile` does when there is no page. */
export function createPage(file) {
  let version = null;
  let kept = null;

  return async (req) => {
    // Looked at each time, so that a new build shows without a restart.
    const { mtimeMs, size } = await stat(file);
    if (version !== `${mtimeMs} ${size}`) {
      version = `${mtimeMs} ${size}`;
      const mine = read(file);
      kept = mine;
      mine.catch(() => { if (kept === mine) version = null; });
    }
    const { html, etag } = await kept;
    const headers = { ...HEADERS, etag };
    return has(req, etag) ? [304, Buffer.alloc(0), headers] : [200, html, headers];
  };
}
