// The built page. It is read once and shared by every visitor, and a browser that has it is told so.

import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

/** Vercel serves the page itself, so `vercel.json` sends the framing rule and `nosniff` too. */
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  // Kept, but asked for again each time: one ordinary reload always brings the newest build.
  'cache-control': 'no-cache',
  'content-security-policy': "frame-ancestors 'none'",
};

function read(file) {
  const html = readFileSync(file);
  // Weak, as the host's edge compresses the page: what arrives is the same page, but not the same bytes.
  return { html, etag: `W/"${createHash('sha256').update(html).digest('hex').slice(0, 32)}"` };
}

/** Whether the browser has this one. It may name several, and an edge may have dropped or added the `W/`. */
function has(req, etag) {
  const bare = (tag) => tag.trim().replace(/^W\//, '');
  const tags = (req.headers['if-none-match'] ?? '').split(',').map(bare);
  return tags.includes(bare(etag)) || tags.includes('*');
}

/**
 * Answers with a status, a body and headers. It fails as `readFileSync` does when there is no page.
 * The file is looked at in place, not with a promise: those wait on the few threads that hash
 * passwords, behind everybody who is signing in.
 */
export function createPage(file) {
  let version = null;
  let kept = null;

  return (req) => {
    // Looked at each time, so that a new build shows without a restart.
    const { mtimeMs, size } = statSync(file);
    if (version !== `${mtimeMs} ${size}`) {
      kept = read(file);
      version = `${mtimeMs} ${size}`; // After the read, so that one that fails is tried again.
    }
    const { html, etag } = kept;
    const headers = { ...HEADERS, etag };
    return has(req, etag) ? [304, Buffer.alloc(0), headers] : [200, html, headers];
  };
}
