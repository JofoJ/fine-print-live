import { defineConfig } from 'playwright/test';

// On a Mac the graphics card draws the pages, as it does for a player. Drawn by software they run
// at about 3 frames a second and hold up every other program. SOFTWARE=1 asks for that all the same.
const byCard = process.platform === 'darwin' && !process.env.SOFTWARE;

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './artifacts/test-results',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    headless: true,
    launchOptions: { args: byCard ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [] },
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
