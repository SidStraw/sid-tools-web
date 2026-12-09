import { test, expect } from '@playwright/test';

test('ecom catalog lists every external tool and filters by group and keyword', async ({
  page,
}) => {
  const calls: string[] = [];
  page.on('request', (r) => calls.push(r.url()));
  await page.goto('tools/ecom/');
  await expect(page.locator('#route-loading')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('電商營運工具目錄');
  const tools = page.locator('.ecom-list a');
  await expect(tools).toHaveCount(233);
  await expect(page.locator('.ecom-group')).toHaveCount(9);
  const roas = page.getByRole('link', { name: /廣告 ROAS 計算器/ });
  await expect(roas).toHaveAttribute('href', 'https://ecom.atmarketing.tw/ad-calc');
  await expect(roas).toHaveAttribute('target', '_blank');
  await expect(roas).toHaveAttribute('rel', 'noopener noreferrer');

  await page.getByRole('button', { name: /^餐飲/ }).click();
  await expect(page.getByRole('button', { name: /^餐飲/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ecom-list a:visible')).toHaveCount(7);
  await expect(page.locator('#ecom-count')).toHaveText('顯示 7 / 233 個工具');

  await page.getByRole('button', { name: /^全部/ }).click();
  await page.getByLabel('搜尋工具').fill('rfm');
  await expect(page.locator('.ecom-list a:visible').first()).toContainText('RFM');
  await page.getByLabel('搜尋工具').fill('不存在的工具關鍵字');
  await expect(page.locator('#ecom-empty')).toBeVisible();
  await expect(page.locator('.ecom-group:visible')).toHaveCount(0);

  expect(calls.some((u) => u.includes('atmarketing.tw'))).toBe(false);
});

test('ecom catalog is static HTML without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:4173/tools/ecom/');
  await expect(page.locator('.ecom-list a')).toHaveCount(233);
  await expect(page.locator('#ecom-filters')).toBeHidden();
  await context.close();
});
