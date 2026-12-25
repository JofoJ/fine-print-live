// The built page. It is read once and shared by every visitor, and a browser that has it is told so.
//
// It goes out as two files: a small page, asked for every time, and its script, which a browser keeps for good and
// shares between the page's addresses. The built file itself stays whole, for `file://`, for Vercel, and for `?whole`,
// which is where the small page goes by itself when anything is wrong with its script.

import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

const squeeze = promisify(brotliCompress);
const QUALITY = { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } };

const HTML = {
  'content-type': 'text/html; charset=utf-8',
  // Kept, but asked for again each time: one ordinary reload always brings the newest build.
  'cache-control': 'no-cache',
};
const SCRIPT = {
  'content-type': 'text/javascript; charset=utf-8',
  'cache-control': 'public, max-age=31536000, immutable',
};

const digest = (body, as) => createHash('sha256').update(body).digest(as);

/**
 * Runs in the player's browser, not here: it is sent as text, so it can use nothing outside itself.
 * The game's script goes into the page as it stands in the built file, so a game for two takes the small page and
 * the whole one for the same build (`buildOf` in friendScreens.js).
 */
async function openGame(src, integrity) {
  document.currentScript.remove();
  // The browser refuses what is cut short, changed on the way or not there, by its hash.
  const load = (cache) => fetch(src, { integrity, cache }).then((answer) => answer.text());
  let text;
  try {
    text = await load('default').catch(() => load('reload'));
  } catch {
    // Nothing is tried again here, and the whole page has none of this in it, so there can be no loop.
    const whole = new URL(location.href);
    whole.searchParams.set('whole', '1');
    location.replace(whole);
    return;
  }
  if (document.readyState === 'loading') await new Promise((ready) => { document.addEventListener('DOMContentLoaded', ready); });
  const game = document.createElement('script');
  game.textContent = text;
  document.body.append(game);
}

/** The small page and its script, or null for a page that is not built as expected: that one is only sent whole. */
export function split(html) {
  const [open, close, head] = ['<script>', '</script>', '<title>'];
  const at = html.indexOf(open);
  const end = html.lastIndexOf(close);
  const top = html.indexOf(head);
  // One script and no other, after the head. The game's own text may name the tag, so the first one of any kind counts.
  if (top < 0 || at < top || end < at || html.indexOf('<script') !== at || html.indexOf(close) !== end) return null;
  const script = html.subarray(at + open.length, end);
  const path = `/app.${digest(script, 'hex').slice(0, 32)}.js`;
  // First of all, so that the script is on its way before the styles are.
  const loader = `${open}(${openGame})("${path}", "sha256-${digest(script, 'base64')}")${close}\n  `;
  return {
    path,
    script,
    page: Buffer.concat([html.subarray(0, top), Buffer.from(loader), html.subarray(top, at), html.subarray(end + close.length)]),
  };
}

/** One file as it is sent. */
function sent(body, headers) {
  // Weak, as the page may be compressed on the way: what arrives is the same page, but not the same bytes.
  return { plain: body, small: null, etag: `W/"${digest(body, 'hex').slice(0, 32)}"`, headers };
}

/** Until this is done, and if it fails, a file goes out plain, and the host's edge compresses it. */
async function compress(files) {
  // One at a time, as each takes tens of megabytes while it lasts.
  for (const file of files) file.small = await squeeze(file.plain, QUALITY);
}

/** The files of the built page, by address. */
async function read(file) {
  const html = await readFile(file);
  const whole = sent(html, HTML);
  const parts = split(html);
  if (!parts) return { whole, page: whole, scripts: new Map() };
  const [page, script] = [sent(parts.page, HTML), sent(parts.script, SCRIPT)];
  compress([page, script]).catch(console.error);
  return { whole, page, scripts: new Map([[parts.path, script]]) };
}

/** Whether the browser has this one. It may name several, and an edge may have dropped or added the `W/`. */
function has(req, etag) {
  const bare = (tag) => tag.trim().replace(/^W\//, '');
  const tags = (req.headers['if-none-match'] ?? '').split(',').map(bare);
  return tags.includes(bare(etag)) || tags.includes('*');
}

/** Whether `br` is asked for by name, and not with a weight of nothing. */
const takesBrotli = (req) => (req.headers['accept-encoding'] ?? '').split(',')
  .some((one) => /^\s*br\s*(;\s*q=(1|0?\.\d*[1-9])\S*\s*)?$/i.test(one));

function answer(req, { plain, small, etag, headers: own }) {
  // Vercel serves the page itself, so `vercel.json` sends the framing rule and `nosniff` too.
  const headers = { ...own, 'content-security-policy': "frame-ancestors 'none'", vary: 'accept-encoding', etag };
  if (has(req, etag)) return [304, Buffer.alloc(0), headers];
  if (small && takesBrotli(req)) return [200, small, { ...headers, 'content-encoding': 'br' }];
  return [200, plain, headers];
}

/** Answers with a status, a body and headers, or null for a script it has not got. It fails as `readFile` does when there is no page. */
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
    const { whole, page, scripts } = await kept;
    const { pathname, searchParams } = new URL(req.url, 'http://page');
    if (pathname.startsWith('/app.')) return scripts.has(pathname) ? answer(req, scripts.get(pathname)) : null;
    return answer(req, searchParams.has('whole') ? whole : page);
  };
}
