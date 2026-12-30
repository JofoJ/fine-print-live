import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RULE_FOLDERS = ['src/core', 'src/game', 'src/world'].map((folder) => join(ROOT, folder));
/** Copied data, whose texts may say "window.": contentCopy.test.mjs holds it to data only, a stronger rule. */
const COPIED = join('src', 'game', 'content', 'copied', sep);

const IMPURE = /from\s+['"]three['"]|\bdocument\.|\bwindow\.|\bnavigator\.|requestAnimationFrame|\bMath\.random\b|\bDate\.now\b|\bperformance\.now\b|\bnew\s+Date\b|\bsetTimeout\b|\bsetInterval\b|\bcrypto\??\.|\bglobalThis\??\.|\brandomSeed\s*\(/;
const SEED_SOURCES = /\bMath\.random\b|\bDate\.now\b|\bglobalThis\.crypto\b|\bfunction randomSeed\(/g;
const IMPORT = /\b(?:from|import)\s*\(?\s*['"]([^'"\n]+)['"]/g;

const ruleFiles = RULE_FOLDERS.flatMap((folder) => readdirSync(folder, { recursive: true })
  .filter((name) => name.endsWith('.js'))
  .map((name) => {
    const path = join(folder, name);
    return { path, name: relative(ROOT, path), lines: readFileSync(path, 'utf8').split('\n') };
  }))
  .filter(({ name }) => !name.startsWith(COPIED));

/** The lines of `randomSeed`, its first included, the one place a seed may come from outside. */
function insideRandomSeed({ name, lines }, index) {
  if (name !== join('src', 'core', 'rng.js')) return false;
  const start = lines.findIndex((line) => line.startsWith('export function randomSeed('));
  const end = lines.indexOf('}', start);
  return start >= 0 && index >= start && index < end;
}

test('the purity check notices every forbidden use', () => {
  const uses = [
    "import * as THREE from 'three';", 'document.title', 'window.name', 'navigator.language',
    'requestAnimationFrame(fn)', 'Math.random()', 'Date.now()', 'performance.now()', 'new Date()',
    'setTimeout(fn, 1)', 'setInterval(fn, 1)', 'crypto.randomUUID()', 'globalThis.name', 'seed ?? randomSeed()',
  ];
  assert.deepEqual(uses.filter((line) => !IMPURE.test(line)), []);
});

test('the rules never touch the renderer, the browser, a clock or Math.random', () => {
  assert.ok(ruleFiles.length > 0);
  const found = [];
  for (const file of ruleFiles) {
    file.lines.forEach((line, index) => {
      const checked = insideRandomSeed(file, index) ? line.replace(SEED_SOURCES, '') : line;
      if (IMPURE.test(checked)) found.push(`${file.name}:${index + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(found, []);
});

test('the rules import only each other', () => {
  const found = [];
  for (const file of ruleFiles) {
    for (const [, target] of file.lines.join('\n').matchAll(IMPORT)) {
      const path = resolve(dirname(file.path), target);
      const isRule = target.startsWith('.') && RULE_FOLDERS.some((folder) => path.startsWith(folder + sep));
      if (!isRule) found.push(`${file.name}: ${target}`);
    }
  }
  assert.deepEqual(found, []);
});
