import { origin } from '../helpers/origin';
import { expect, test } from '../helpers/test';
import { bizCatalog } from '@sid-tools/biz/catalog';
import { navigateTool } from '../helpers/navigation';

test('business index lists every catalog tool and search filters them', async ({ page }) => {
  await page.goto('./biz/');
  await expect(page.locator('h1')).toHaveText('商業工具');
  await expect(page.locator('.biz-cards li')).toHaveCount(bizCatalog.length);
  await page.getByLabel('搜尋工具').fill('ROAS');
  await expect(page.locator('.biz-cards li:visible')).toHaveCount(
    bizCatalog.filter((t) => `${t.title} ${t.label} ${t.summary}`.toLowerCase().includes('roas'))
      .length,
  );
  await page.getByLabel('搜尋工具').fill('不存在的工具名稱');
  await expect(page.getByText('找不到符合的工具。')).toBeVisible();
});

test('sidebar reaches a group page and its tool inside one SPA document', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
  await navigateTool(page, '財務計算');
  await expect(page).toHaveURL(/\/biz\/finance\/$/);
  await page.getByRole('link', { name: /廣告 ROAS 計算/ }).click();
  await expect(page).toHaveURL(/\/biz\/roas\/$/);
  await expect(page.locator('h1')).toHaveText('廣告 ROAS 計算');
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
  await expect(page.locator('.tool-nav [aria-current="page"]')).toHaveText('財務計算');
});

test('ROAS recalculates as inputs change and reports fixable input errors', async ({ page }) => {
  await page.goto('./biz/roas/');
  const main = page.locator('.biz-metric-main dd');
  await expect(main).toHaveText('4.00 倍');
  await page.getByLabel('廣告帶來的營收').fill('60000');
  await expect(main).toHaveText('2.00 倍');
  await expect(page.locator('.biz-notes')).toContainText('虧錢');
  await page.getByLabel('廣告花費').fill('0');
  await expect(page.getByRole('alert')).toHaveText('「廣告花費」要大於 0。');
  await page.getByRole('button', { name: '恢復預設值' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(main).toHaveText('4.00 倍');
});

test('copy puts a plain-text summary on the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./biz/discount-profit/');
  await page.getByRole('button', { name: '複製結果' }).click();
  await expect(page.getByRole('status').filter({ hasText: '已複製' })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('折扣利潤試算');
  expect(text).toContain('每單利潤：NT$97');
});

test('every business tool page renders its default result without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const tool of bizCatalog) {
    const response = await page.goto(`${origin}/biz/${tool.id}/`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveText(tool.title);
    if (tool.module === 'ai') {
      await expect(page.getByRole('button', { name: '產生內容' })).toBeVisible();
      continue;
    }
    await expect(page.locator('.biz-metric-main')).toBeVisible();
    await expect(page.locator('#biz-error')).toBeHidden();
  }
  await context.close();
});

test('result tables download as CSV and code blocks copy and download', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./biz/ship-sla/');
  const csvButton = page.getByRole('button', { name: '下載 CSV' }).first();
  await expect(csvButton).toBeVisible();
  const csvDownload = page.waitForEvent('download');
  await csvButton.click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toMatch(/\.csv$/);
  const csvText = (await (await csv.createReadStream()).toArray()).join('');
  expect(csvText.startsWith('﻿單號,物流商,出貨期限,狀態\r\n')).toBe(true);

  await page.goto('./biz/product-schema/');
  const block = page.locator('.biz-code').filter({ hasText: 'JSON-LD' });
  await block.getByRole('button', { name: '複製' }).click();
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))['@type']).toBe(
    'Product',
  );
  const jsonDownload = page.waitForEvent('download');
  await block.getByRole('button', { name: '下載' }).click();
  expect((await jsonDownload).suggestedFilename()).toBe('product-schema.json');
});

test('order merge downloads every merged order as a UTF-8 CSV', async ({ page }) => {
  await page.goto('./biz/order-merge/');
  const block = page.locator('.biz-code').filter({ hasText: '全部合併後訂單' });
  const download = page.waitForEvent('download');
  await block.getByRole('button', { name: '下載' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('merged-orders.csv');
  const text = (await (await file.createReadStream()).toArray()).join('');
  expect(text.startsWith('﻿會員,日期,金額,訂單編號,平台\r\n')).toBe(true);
});
