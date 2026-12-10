import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';

const sizes = [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]] as const;
async function noOverflow(page: Page) {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect.poll(async () => page.evaluate(() => {
    const root = document.documentElement;
    return Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
  }), { message: `Horizontal overflow: ${page.url()}` }).toBeLessThanOrEqual(1);
}
for (const [width,height] of sizes) {
  test(`G2 ${width}x${height} public layout and navigation`, async ({page,browserName}) => {
    test.setTimeout(120000);
    assertE2eEnvironment();
    await page.setViewportSize({width,height});
    const response = await page.goto('/');
    expect(response?.ok()).toBe(true);
    await expect(page.locator('#nav-logo')).toBeVisible();
    await noOverflow(page);
    const mobile = page.getByRole('button',{name:'Mở menu điều hướng',exact:true});
    const desktop = page.getByRole('navigation',{name:'Điều hướng chính',exact:true});
    if(width < 1280) {
      await expect(desktop).toBeHidden();
      await mobile.click();
      const drawer = page.getByRole('dialog',{name:'Menu điều hướng di động'});
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole('navigation',{name:'Điều hướng di động'})).toBeVisible();
      await noOverflow(page);
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(mobile).toBeFocused();
      await mobile.click();
      await drawer.getByRole('button',{name:'Đóng menu',exact:true}).click();
      await expect(drawer).toBeHidden();
    } else {
      await expect(desktop).toBeVisible();
      await expect(mobile).toBeHidden();
    }
    for (const path of ['/login','/register','/forgot-password']) {
      const r = await page.goto(path);
      expect(r?.ok()).toBe(true);
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('button[type="submit"]')).toBeVisible();
      await noOverflow(page);
    }
    console.log(`G2 PASS ${browserName} ${width}x${height}`);
  });
}
