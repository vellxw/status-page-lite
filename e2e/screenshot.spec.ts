import { test } from '@playwright/test';

/**
 * Captures the README screenshot from the seeded demo page. Run explicitly:
 *   npm run screenshot
 * It is excluded from the default smoke run via the grep in package.json.
 */
test('@screenshot capture status page', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 800 });
  await page.goto('/');
  await page.waitForSelector('.card');
  await page.screenshot({ path: 'docs/screenshot.png', fullPage: true });
});
