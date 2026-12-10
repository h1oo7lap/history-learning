import { test, expect } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';

test.beforeAll(() => {
  assertE2eEnvironment();
});

test('C02 - Real API authentication guard', async ({
  request,
  browserName,
}) => {
  const response = await request.get(
    'http://localhost:4002/api/auth/me',
  );

  expect(response.status()).toBe(401);

  console.log(`PASS C02 - ${browserName}`);
});

test('C03 - Frontend API proxy', async ({
  page,
  browserName,
}) => {
  const response = await page.goto('/api/auth/me');

  expect(response).not.toBeNull();
  expect(response?.status()).toBe(401);

  console.log(`PASS C03 - ${browserName}`);
});

test('C04 - Frontend application loads', async ({
  page,
  browserName,
}) => {
  const response = await page.goto('/');

  expect(response).not.toBeNull();
  expect(response?.ok()).toBe(true);

  await expect(page.locator('body')).toBeVisible();

  console.log(`PASS C04 - ${browserName}`);
});