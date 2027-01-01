import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (file) => path.join(root, 'src', file);
const outFile = path.join(root, 'dist', 'fine-print-live.html');

const [template, css, uiCss, bandCss, guideCss, paperCss, result] = await Promise.all([
  readFile(src('index.html'), 'utf8'),
  readFile(src('styles.css'), 'utf8'),
  readFile(src('shell/ui.css'), 'utf8'),
  readFile(src('shell/band.css'), 'utf8'),
  readFile(src('shell/guide.css'), 'utf8'),
  readFile(src('shell/paper.css'), 'utf8'),
  build({
    entryPoints: [src('boot.js')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2022'],
    minify: true,
    legalComments: 'none',
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  }),
]);

const js = result.outputFiles[0].text;
const escapeClosingTag = (text) => text.replace(/<\/script/gi, '<\\/script');
// The page is one file, so each font the stylesheets name in src/fonts goes in as data.
const allCss = `${css}\n${uiCss}\n${bandCss}\n${guideCss}\n${paperCss}`;
const fontUrls = [...new Set(allCss.match(/url\('fonts\/[\w.-]+\.woff2'\)/g) ?? [])];
const fonts = await Promise.all(fontUrls.map(async (url) => {
  const file = url.slice("url('".length, -"')".length);
  const data = await readFile(src(file));
  return [url, `url(data:font/woff2;base64,${data.toString('base64')})`];
}));
const cssInline = escapeClosingTag(fonts.reduce((text, [url, inline]) => text.replaceAll(url, inline), allCss));
const jsInline = escapeClosingTag(js);

if (!template.includes('/*__APP_CSS__*/') || !template.includes('/*__APP_JS__*/')) {
  throw new Error('src/index.html is missing the CSS or JS inline marker');
}

const html = template
  .replace('/*__APP_CSS__*/', () => cssInline)
  .replace('/*__APP_JS__*/', () => jsInline);

await mkdir(path.dirname(outFile), { recursive: true });
await writeFile(outFile, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${path.relative(root, outFile)} (${kb} KB)`);
