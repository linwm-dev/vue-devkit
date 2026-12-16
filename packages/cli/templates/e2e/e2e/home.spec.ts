import { expect, test } from '@playwright/test';

test('首页可以打开并响应点击', async ({ page }) => {
  await page.goto('./');

  const button = page.getByRole('button');
  await expect(button).toContainText('0');

  await button.click();

  await expect(button).toContainText('1');
});
