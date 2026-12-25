// A contestant on a screen is made of the same stuff as on the floor: the few textures the small
// renderer draws are, pixel for pixel and setting for setting, those of the whole library.

import { build } from 'esbuild';
import { expect, test } from 'playwright/test';
import { ROOT } from './helpers.js';

test('the small renderer has the floor\'s own textures', async ({ page }) => {
  const { outputFiles: [file] } = await build({
    stdin: { contents: "export * from './src/render/textures.js';", resolveDir: ROOT },
    bundle: true, format: 'iife', globalName: 'Textures', write: false,
  });
  await page.addScriptTag({ content: file.text });
  const [kit, floor] = await page.evaluate(() => {
    const { createKitTextures, createTextureLibrary } = window.Textures;
    const [some, all] = [createKitTextures().textures, createTextureLibrary().textures];
    const told = (textures) => Object.keys(some).map((key) => {
      const { image, name, colorSpace, wrapS, wrapT, minFilter, magFilter, generateMipmaps, anisotropy } = textures[key];
      return { key, name, colorSpace, wrapS, wrapT, minFilter, magFilter, generateMipmaps, anisotropy, picture: image.toDataURL() };
    });
    return [told(some), told(all)];
  });
  expect(kit).toHaveLength(4);
  expect(new Set(kit.map(({ picture }) => picture)).size).toBe(4);
  expect(kit).toEqual(floor);
});
