import { test, expect } from '@playwright/test';

for (const width of [360, 390, 1024]) {
  test(`G3G navigation resize ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');

    const toggle = page.locator('#nav-mobile-menu-btn');
    const drawer = page.getByRole('dialog', {
      name: 'Menu điều hướng di động',
    });

    await expect(toggle).toBeVisible();

    const originalOverflow = await page.evaluate(
      () => document.body.style.overflow
    );

    await toggle.click();
    await expect(drawer).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await expect.poll(
      () => page.evaluate(() => document.body.style.overflow)
    ).toBe('hidden');

    await page.setViewportSize({ width: 1440, height: 900 });

    await expect(drawer).toHaveCount(0);
    await expect(toggle).toBeHidden();

    await expect.poll(
      () => page.evaluate(() => document.body.style.overflow)
    ).toBe(originalOverflow);

    await page.setViewportSize({ width, height: 800 });

    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer).toHaveCount(0);

    await toggle.click();
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(drawer).toHaveCount(0);
    await expect(toggle).toBeFocused();

    await expect.poll(
      () => page.evaluate(() => document.body.style.overflow)
    ).toBe(originalOverflow);

    await expect.poll(
      () => page.evaluate(() =>
        Math.max(
          document.documentElement.scrollWidth,
          document.body.scrollWidth
        ) - document.documentElement.clientWidth
      )
    ).toBeLessThanOrEqual(1);
  });
}
