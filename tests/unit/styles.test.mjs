// The stylesheets go into one page, one after the other, so a brace left open in the first
// takes every rule after it away without a word.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for (const file of ['src/styles.css', 'src/shell/ui.css', 'src/shell/band.css', 'src/shell/guide.css']) {
  test(`every block of ${file} is closed`, async () => {
    const css = (await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, (note) => note.replace(/[^\n]/g, ''));
    let depth = 0;
    css.split('\n').forEach((line, i) => {
      for (const mark of line.match(/[{}]/g) ?? []) depth += mark === '{' ? 1 : -1;
      assert.ok(depth >= 0, `line ${i + 1} closes what is not open`);
      // A selector at the left edge begins a block of its own.
      if (/^[#.@:a-z][^{}]*\{\s*$/.test(line)) assert.equal(depth, 1, `something before line ${i + 1} is still open`);
    });
    assert.equal(depth, 0);
  });
}
