import { test, expect } from '@playwright/test';

/**
 * Smoke test against a server started with deterministic demo data
 * (DEMO_SEED=1, configured in playwright.config.ts). Verifies the public page
 * renders real states and the JSON API agrees.
 */

test('renders the status banner and service cards', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/Status Page Lite/);

  // Demo data includes an outage, so the overall banner reflects it.
  await expect(page.locator('.page-head h1')).toContainText('Active outage');

  // Four demo services: API, Web App, Background Worker, CDN.
  const cards = page.locator('.card');
  await expect(cards).toHaveCount(4);

  await expect(page.locator('.card[data-service-id="api"] .badge')).toContainText('Operational');
  await expect(page.locator('.card[data-service-id="web"] .badge')).toContainText('Degraded');
  await expect(page.locator('.card[data-service-id="worker"] .badge')).toContainText('Outage');
  await expect(page.locator('.card[data-service-id="cdn"] .badge')).toContainText('Unknown');
});

test('shows uptime and latency metrics for an operational service', async ({ page }) => {
  await page.goto('/');
  const api = page.locator('.card[data-service-id="api"]');
  await expect(api.locator('.metrics')).toContainText('%');
  await expect(api.locator('.metrics')).toContainText('ms');
});

test('exposes a JSON status API consistent with the page', async ({ request }) => {
  const response = await request.get('/api/status');
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(Array.isArray(body.services)).toBe(true);
  expect(body.services).toHaveLength(4);
  const cdn = body.services.find((s: { service: { id: string } }) => s.service.id === 'cdn');
  expect(cdn.currentState).toBe('unknown');
  expect(cdn.uptimePercent).toBeNull();
});

test('health endpoint responds ok', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).status).toBe('ok');
});
