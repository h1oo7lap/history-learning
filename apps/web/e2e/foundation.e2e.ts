import { test, expect } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';

test.beforeAll(() => {
  assertE2eEnvironment();
});

test('C01 - Browser runtime can launch', async ({
  page,
  browserName,
}) => {
  await page.setContent(`
    <!DOCTYPE html>
    <html lang="vi">
      <head>
        <title>History Learning E2E</title>
      </head>
      <body>
        <main>
          <h1>Browser Foundation</h1>
          <button id="check">Kiểm tra</button>
          <p id="result"></p>
        </main>
        <script>
          document
            .getElementById('check')
            .addEventListener('click', () => {
              document.getElementById('result')
                .textContent = 'PASS';
            });
        </script>
      </body>
    </html>
  `);

  await expect(page).toHaveTitle(
    'History Learning E2E',
  );

  await expect(
    page.getByRole('heading', {
      name: 'Browser Foundation',
    }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Kiểm tra' })
    .click();

  await expect(
    page.locator('#result'),
  ).toHaveText('PASS');

  console.log(`PASS C01 - ${browserName}`);
});