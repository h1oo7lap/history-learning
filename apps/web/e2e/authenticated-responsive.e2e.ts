import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';
import { registerAndLogin, getCurrentUser, logout } from './support/auth';

async function noOverflow(page: Page, label: string) {
  await page.evaluate(async () => { await document.fonts.ready; });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    root: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(Math.max(dimensions.root, dimensions.body) - dimensions.viewport,
    `${label}: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(1);
}

for (const [width, height] of [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
  test(`G3A ${width}x${height} authenticated layout`, async ({page, context, browserName}) => {
    test.setTimeout(120000);
    assertE2eEnvironment();
    const tag = process.env.HL_E2E_RUN_ID;
    if (!tag || !/^hl-e2e-g3a-[a-f0-9]{32}$/.test(tag)) throw Error('Invalid G3A run ID');
    await page.setViewportSize({width,height});
    const fixture = createUserFixture();
    fixture.email = `${tag}-${browserName}-${width}@example.com`;
    const user = await registerAndLogin(context, fixture);
    console.log(`G3A USER ${user.id} ${fixture.email}`);
    const response = await page.goto('/profile');
    expect(response?.ok()).toBeTruthy();
    const heading = page.getByRole('heading',{name:'Hồ sơ cá nhân',exact:true});
    await expect(heading).toBeVisible();
    await expect(page.getByText(fixture.email,{exact:true})).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();
    await noOverflow(page,'profile');
    const desktop = page.getByRole('navigation',{name:'Điều hướng chính',exact:true});
    const mobile = page.locator('#nav-mobile-menu-btn');
    const account = page.locator('#nav-user-menu-btn');
    await expect(account).toBeVisible();
    if (width < 1280) {
      await expect(desktop).toBeHidden();
      await expect(mobile).toBeVisible();
      await mobile.click();
      const drawer = page.getByRole('dialog',{name:'Menu điều hướng di động'});
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole('link',{name:'Hành trình',exact:true})).toBeVisible();
      await expect(drawer.getByText(fixture.email,{exact:true})).toBeVisible();
      await noOverflow(page,'mobile drawer');
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(mobile).toBeFocused();
      await mobile.click();
      await drawer.getByRole('button',{name:'Đóng menu',exact:true}).click();
      await expect(drawer).toBeHidden();
    } else {
      await expect(mobile).toBeHidden();
      await expect(desktop.getByRole('link',{name:'Hành trình',exact:true})).toBeVisible();
    }
    await page.goto('/dashboard');
    await expect(account).toBeVisible();
    await account.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByText(fixture.email,{exact:true})).toBeVisible();
    await noOverflow(page,'account dropdown');
    await menu.getByRole('menuitem',{name:'Hồ sơ cá nhân',exact:true}).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(heading).toBeVisible();
    await page.reload();
    await expect(heading).toBeVisible();
    expect((await getCurrentUser(context)).id).toBe(user.id);
    await noOverflow(page,'profile reload');
    await logout(context);
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    console.log(`G3A PASS ${browserName} ${width}x${height}`);
  });
}
