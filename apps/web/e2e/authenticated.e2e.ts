import { test, expect } from '@playwright/test';

import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';

import {
  registerAndLogin,
  getCurrentUser,
  logout,
} from './support/auth';

import {
  listCampaigns,
  getCampaignDetail,
} from './support/campaign';

test.beforeAll(() => {
  assertE2eEnvironment();
});

test(
  'C05-C10 - Authenticated browser lifecycle',
  async ({ context, page, browserName }) => {
    const fixture = createUserFixture();

    // C05: Anonymous access
    const anonymous = await context.request.get(
      '/api/auth/me',
    );

    expect(anonymous.status()).toBe(401);

    console.log(`PASS C05 - ${browserName}`);

    // C06: Register and login
    const user = await registerAndLogin(
      context,
      fixture,
    );

    console.log(`FIXTURE USER ID: ${user.id}`);
    console.log(`FIXTURE EMAIL: ${fixture.email}`);

    console.log(`PASS C06 - ${browserName}`);

    // C07: Browser shares authenticated cookie
    const documentResponse = await page.goto('/', {
        waitUntil: 'domcontentloaded',
    });

    expect(documentResponse?.ok()).toBe(true);

    await expect(page.locator('body')).toBeVisible();

    expect(new URL(page.url()).origin).toBe(
        'http://localhost:3002',
    );

    const browserMe = await page.evaluate(async () => {
        const response = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'include',
            cache: 'no-store',
        });

        return {
            status: response.status,
            body: await response.json(),
        };
    });

    expect(browserMe.status).toBe(200);
    expect(browserMe.body.success).toBe(true);
    expect(browserMe.body.data.id).toBe(user.id);

    console.log(`PASS C07 - ${browserName}`);

    // C08: Read campaign catalog
    const campaigns = await listCampaigns(context);
    
    expect(campaigns.length).toBeGreaterThan(0);

    console.log(
      `PUBLISHED CAMPAIGNS: ${campaigns.length}`,
    );

    for (const campaign of campaigns) {
      expect(campaign.id).toBeTruthy();
      expect(campaign.releases.length).toBeGreaterThan(0);
    }

    if (campaigns.length > 0) {
      const detail = await getCampaignDetail(
        context,
        campaigns[0].id,
      );

      expect(detail.id).toBe(campaigns[0].id);
      expect(detail.releases.length).toBeGreaterThan(0);
      expect(
        Array.isArray(detail.releases[0].nodes),
      ).toBe(true);
    } else {
      console.log(
        'CAMPAIGN DETAIL NOT EXERCISED: no published campaigns',
      );
    }

    console.log(`PASS C08 - ${browserName}`);

    // C09: Session survives browser reload
    await page.reload({
        waitUntil: 'domcontentloaded',
    });

    await expect(page.locator('body')).toBeVisible();

    const reloadedMe = await page.evaluate(async () => {
        const response = await fetch('/api/auth/me', {
            credentials: 'include',
            cache: 'no-store',
        });

        return {
            status: response.status,
            body: await response.json(),
        };
    });

    expect(reloadedMe.status).toBe(200);
    expect(reloadedMe.body.success).toBe(true);
    expect(reloadedMe.body.data.id).toBe(user.id);

    const current = await getCurrentUser(context);

    expect(current.id).toBe(user.id);

    console.log(`PASS C09 - ${browserName}`);

    // C10: Logout clears browser session
    await logout(context);

    await page.goto('/', {
        waitUntil: 'domcontentloaded',
    });

    await expect(page.locator('body')).toBeVisible();

    const afterLogout = await page.evaluate(async () => {
        const response = await fetch('/api/auth/me', {
            credentials: 'include',
            cache: 'no-store',
        });

        return response.status;
    });

    expect(afterLogout).toBe(401);

    console.log(`PASS C10 - ${browserName}`);
  },
);