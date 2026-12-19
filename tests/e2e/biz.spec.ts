import { origin } from '../helpers/origin';
import { expect, test } from '../helpers/test';
import { bizCatalog } from '@sid-tools/biz/catalog';
import { navigateTool } from '../helpers/navigation';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';

/** Visible text under #app-view smaller than 12px or below 4.5:1 contrast. */
function unreadableText(page: Page) {
  return page.locator('#app-view').evaluate((root) => {
    const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r = 0, g = 0, b = 0]: number[]) =>
      [r, g, b]
        .map((v) => v / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const background = (el: Element | null): number[] => {
      for (let node = el; node; node = node.parentElement) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c.length === 3 || (c[3] ?? 0) > 0) return c;
      }
      return [255, 255, 255];
    };
    const out: string[] = [];
    for (const el of root.querySelectorAll('*')) {
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim())
        .join('');
      if (!text || !(el as HTMLElement).checkVisibility()) continue;
      const style = getComputedStyle(el);
      const [a, b] = [lum(parse(style.color)), lum(background(el))].sort((x, y) => y - x);
      const ratio = (a! + 0.05) / (b! + 0.05);
      if (ratio < 4.5 || parseFloat(style.fontSize) < 12)
        out.push(`${text.slice(0, 40)}: ${ratio.toFixed(2)} ${style.fontSize}`);
    }
    return out;
  });
}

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

test('business pages use the tool page template with readable text at desktop and phone widths', async ({
  page,
}) => {
  for (const [width, height, maxInputTop] of [
    [1440, 900, 260],
    [390, 844, 320],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of ['biz/', 'biz/finance/', 'biz/roas/', 'biz/product-copy/', 'biz/qr-code/']) {
      await page.goto(path);
      await expect(page.locator('#route-loading')).toBeHidden();
      await expect(page.locator('.tool-page > .ui-page-header h1')).toHaveCSS(
        'font-size',
        width > 800 ? '28px' : '24px',
      );
      expect(await unreadableText(page), path).toEqual([]);
    }
    for (const path of ['biz/roas/', 'biz/qr-code/']) {
      await page.goto(path);
      await expect(page.locator('#route-loading')).toBeHidden();
      const input = page.locator('#workspace.ui-panel').locator('input, textarea, select').first();
      expect((await input.boundingBox())!.y, path).toBeLessThanOrEqual(maxInputTop);
    }
  }
  await page.goto('biz/roas/');
  await expect(page.locator('.ui-eyebrow a')).toHaveText(['商業工具', '財務計算']);
  await expect(page.locator('.ui-readout .biz-metric-main .ui-readout-value')).toHaveCSS(
    'font-size',
    '28px',
  );
  const limits = page.locator('#workspace .ui-disclosure');
  await expect(limits.getByRole('heading', { name: '支援範圍與限制', level: 3 })).toBeVisible();
  await expect(limits.locator('.ui-disclosure-body')).toBeHidden();
  await limits.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(limits.locator('.ui-disclosure-body')).toBeVisible();
  await page.goto('biz/product-copy/');
  await expect(page.locator('#output')).toBeHidden();
  expect(await page.locator('body').innerText()).not.toMatch(/資料留在你的瀏覽器|結果會顯示在這裡/);
});

test('business styles take every color from tokens', async () => {
  for (const file of ['apps/web/src/biz/biz.css', 'apps/web/src/biz/custom/lib/custom.css']) {
    const css = (await readFile(resolve(file), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css, file).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    expect(css, file).not.toMatch(
      /var\(--(?!color-|font-|text-|leading-|weight-|space-|radius-|border-|focus-|control-|chip-|layout-|shadow-|duration-|ease-|measure-|icon-)/,
    );
  }
});
