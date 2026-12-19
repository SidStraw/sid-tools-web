import { navigateTool } from '../helpers/navigation';
import { test, expect } from '../helpers/test';
import { buildBundlePair } from '../helpers/bundle-build';

test('real build pair compares privately with source drilldown, incompatibility, export, invalidation and SPA cleanup', async ({
  page,
}, testInfo) => {
  const pair = await buildBundlePair();
  try {
    const errors: string[] = [],
      requests: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('tools/bundle-diff/');
    await expect(page.locator('#route-loading')).toBeHidden();
    page.on('request', (request) => {
      if (!new URL(request.url()).pathname.startsWith('/assets/')) requests.push(request.url());
    });
    const input = (value: unknown) => ({
      name: 'report.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(value)),
    });
    await page.locator('#base-file').setInputFiles(input(pair.before));
    await page.locator('#candidate-file').setInputFiles(input(pair.after));
    await page.locator('#budget').fill('0');
    await page.locator('#compare').click();
    await expect(page.locator('#comparability')).toHaveText('已記錄的量測條件一致，可以比較。');
    await expect(page.locator('#budget-result')).toContainText('超過');
    await expect(page.locator('#totals')).toContainText('Brotli');
    await page.locator('#items summary').first().click();
    await expect(page.locator('#items')).toContainText('SHA256');
    await page.locator('#group').selectOption('modules');
    await page.locator('#search').fill('main.js');
    await expect(page.locator('#count')).toContainText('1 筆符合');
    await page.locator('#items summary').click();
    await expect(page.locator('#items')).toContainText('新版 chunk');
    await page.locator('#group').selectOption('packages');
    await page.locator('#search').fill('sample-package');
    await expect(page.locator('#items')).toContainText('sample-package');
    const pending = page.waitForEvent('download');
    await page.locator('#download').click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe('bundle-comparison.json');
    await download.saveAs(testInfo.outputPath('comparison.json'));
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
    expect(requests).toEqual([]);
    await page.setViewportSize({ width: 320, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('bundle-mobile.png'), fullPage: true });
    await page.locator('#candidate-file').setInputFiles(input({ ...pair.after, environment: {} }));
    await expect(page.locator('#output')).toBeHidden();
    await page.locator('#compare').click();
    await expect(page.locator('#comparability')).toContainText('不能直接比較');
    await expect(page.locator('#budget-result')).toContainText('未判定');
    await page.locator('#candidate-file').setInputFiles(input({ invalid: true }));
    await page.locator('#compare').click();
    await expect(page.locator('#error')).toBeVisible();
    await expect(page.locator('#output')).toBeHidden();
    await expect(page.locator('#download')).toBeDisabled();
    await page.locator('#clear').click();
    await expect(page.locator('#base-file')).toHaveValue('');
    await expect(page.locator('#environment')).toBeEmpty();
    await expect(page.locator('#totals')).toBeEmpty();
    await page.locator('#base-file').setInputFiles(input(pair.before));
    await page.locator('#candidate-file').setInputFiles(input(pair.after));
    await page.locator('#compare').click();
    await expect(page.locator('#output')).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.dataset.bundleSession = 'same';
    });
    await navigateTool(page, 'Cron 預覽');
    await expect(page).toHaveURL(/tools\/cron\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/tools\/bundle-diff\/$/);
    await expect(page.locator('#output')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.dataset.bundleSession)).toBe('same');
    expect(errors).toEqual([]);
  } finally {
    await pair.cleanup();
  }
});
test('local report tools follow the tool page template with styled file and select controls', async ({
  page,
}) => {
  for (const tool of [
    'bundle-diff',
    'component-docs',
    'dependency-graph',
    'dockerfile-review',
    'unused-review',
  ])
    for (const [width, height, maxInputTop] of [
      [1440, 900, 260],
      [390, 844, 320],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`tools/${tool}/`);
      await expect(page.locator('#route-loading')).toBeHidden();
      const view = page.locator('#app-view');
      await expect(view.locator('.ui-page-header h1')).toHaveCSS(
        'font-size',
        width > 800 ? '28px' : '24px',
      );
      await expect(view.locator('.tool-intro, .intro-tags, .utility-panel')).toHaveCount(0);
      expect((await view.locator('.ui-filepicker').first().boundingBox())!.y).toBeLessThanOrEqual(
        maxInputTop,
      );
      expect(
        await view.evaluate((root) => ({
          nativeFiles: root.querySelectorAll('input[type=file]:not(.ui-filepicker-input)').length,
          nativeSelects: root.querySelectorAll('select:not(.ui-select > select)').length,
        })),
      ).toEqual({ nativeFiles: 0, nativeSelects: 0 });
      await expect(page.getByRole('heading', { name: '支援範圍與限制' })).toBeAttached();
      if (width < 800) {
        const heights = await page
          .locator('#workspace :is(.ui-button, input:not([type=file]), select, textarea, summary)')
          .evaluateAll((nodes) =>
            nodes
              .filter((node) => node.getClientRects().length)
              .map((node) => node.getBoundingClientRect().height),
          );
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
      }
      expect(await page.locator('body').innerText()).not.toMatch(/資料不上傳|本頁記憶體/);
    }
});
