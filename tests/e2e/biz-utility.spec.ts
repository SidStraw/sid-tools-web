import { expect, test, type Page } from '../helpers/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const fixture = (name: string) => resolve('tests/fixtures', name);
const main = (page: Page) => page.locator('.biz-metric-main dd');

// Waits for the tool script to mount; SSG markup is visible (and inert) before that.
async function open(page: Page, id: string) {
  await page.goto(`./biz/${id}/`);
  await expect(page.locator('#route-loading')).toBeHidden();
}

async function downloadOf(page: Page, click: () => Promise<void>) {
  const saved = page.waitForEvent('download');
  await click();
  const download = await saved;
  const path = await download.path();
  return { name: download.suggestedFilename(), bytes: await readFile(path) };
}

test.describe('form tools', () => {
  test('robots.txt check counts blocked AI crawlers per path', async ({ page }) => {
    await open(page, 'robots-ai-check');
    await expect(main(page)).toHaveText('3 / 14 隻');
    await page.getByLabel('檢查的路徑').fill('/cart/1');
    await expect(main(page)).toHaveText('14 / 14 隻');
    await expect(page.locator('.biz-table tbody tr')).toHaveCount(16);
  });

  test('tax ID check flags wrong check digits', async ({ page }) => {
    await open(page, 'tax-id-check');
    await expect(main(page)).toHaveText('3 / 4 筆');
    await page.getByLabel('統一編號').fill('22099131\n00000005');
    await expect(main(page)).toHaveText('2 / 2 筆');
    await expect(page.locator('.biz-table')).toContainText('只符合 2023 年起的新檢查規則。');
  });

  test('test tax IDs follow the requested count', async ({ page }) => {
    await open(page, 'tax-id-test');
    await expect(page.locator('.biz-table tbody tr')).toHaveCount(10);
    await page.getByLabel('產生數量').fill('5');
    await expect(page.locator('.biz-table tbody tr')).toHaveCount(5);
  });

  test('ID and carrier check detects kinds and explains errors', async ({ page }) => {
    await open(page, 'id-number-check');
    await expect(main(page)).toHaveText('6 / 7 筆');
    await page.getByLabel('號碼', { exact: true }).fill('A123456788');
    await expect(page.locator('.biz-table')).toContainText('第 10 碼檢查碼應為 9。');
  });

  test('UTM builder makes one link per KOL', async ({ page }) => {
    await open(page, 'utm-builder');
    await expect(page.locator('.biz-table')).toContainText('utm_source=instagram');
    await page.getByLabel('推廣管道').selectOption('kol');
    await page.getByLabel('KOL 名單').fill('Amy Chen\nBen');
    await expect(main(page)).toHaveText('2 條');
    await expect(page.locator('.biz-table')).toContainText('utm_source=amy-chen');
    const csv = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 CSV' }).first().click(),
    );
    expect(csv.name).toBe('utm-links.csv');
  });
});

test.describe('custom pages', () => {
  test('group page opens a custom tool inside the SPA and mounts it', async ({ page }) => {
    await open(page, 'utility');
    await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
    await page
      .getByRole('link', { name: /QR Code 產生/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/biz\/qr-code\/$/);
    await expect(page.locator('h1')).toHaveText('QR Code 產生');
    await expect(page.locator('#qr-preview canvas')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
    await page.getByRole('link', { name: '通用工具' }).first().click();
    await expect(page).toHaveURL(/\/biz\/utility\/$/);
  });

  test('QR Code updates and downloads PNG and SVG', async ({ page }) => {
    await open(page, 'qr-code');
    await expect(page.locator('#qr-version')).toContainText('第 3 版');
    await page.getByLabel('網址或文字').fill('hi');
    await expect(page.locator('#qr-version')).toContainText('第 1 版');
    await expect(page.locator('#qr-length')).toHaveText('2 字元');
    const png = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 PNG' }).click(),
    );
    expect(png.bytes.subarray(1, 4).toString()).toBe('PNG');
    const svg = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 SVG' }).click(),
    );
    expect(svg.bytes.toString()).toContain('<svg');
    await page.getByLabel('網址或文字').fill('');
    await expect(page.getByRole('alert')).toHaveText('請輸入要放進 QR Code 的網址或文字。');
  });

  test('WiFi QR escapes special characters and validates passwords', async ({ page }) => {
    await open(page, 'wifi-qr');
    await page.getByLabel('密碼', { exact: true }).fill('pa;ss:word');
    await expect(page.locator('#wifi-payload')).toHaveText(
      'WIFI:T:WPA;S:Coffee_Guest;P:pa\\;ss\\:word;;',
    );
    await expect(page.locator('#wifi-card-qr')).toHaveAttribute('src', /^data:image\/png/);
    await page.getByLabel('密碼', { exact: true }).fill('short');
    await expect(page.getByRole('alert')).toHaveText('WPA 密碼要 8 到 63 個字元。');
  });

  test('EAN-13 completes the check digit and rejects a wrong one', async ({ page }) => {
    await open(page, 'ean13-barcode');
    await expect(page.locator('#ean-full')).toContainText('4710000000011');
    await expect(page.locator('#ean-preview svg rect')).not.toHaveCount(0);
    await page.getByLabel('條碼號碼').fill('4006381333932');
    await expect(page.getByRole('alert')).toHaveText('檢查碼應為 1，你輸入的是 2。');
    await page.getByLabel('條碼號碼').fill('4006381333931');
    await expect(page.locator('#ean-prefix')).toHaveText('德國');
    const svg = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 SVG' }).click(),
    );
    expect(svg.name).toBe('ean13-4006381333931.svg');
  });

  test('shipping labels render a barcode per order', async ({ page }) => {
    await open(page, 'shipping-label');
    await expect(page.locator('.bc-label')).toHaveCount(3);
    await expect(page.locator('.bc-label svg')).toHaveCount(3);
    await page.getByLabel('訂單清單').fill('單號\n訂單一,王');
    await expect(page.getByRole('alert')).toContainText('條碼無法編碼');
    await expect(main(page)).toHaveText('0 張');
  });

  test('PII masking swaps values for placeholders and restores replies', async ({ page }) => {
    await open(page, 'pii-mask');
    const output = page.locator('#pii-output');
    await expect(output).toHaveValue(/收件人：【姓名A】/);
    await expect(output).not.toHaveValue(/0912/);
    await page.getByLabel('AI 回覆').fill('請聯絡【姓名A】，電話【電話A】。');
    await expect(page.locator('#pii-restored')).toHaveValue('請聯絡王小明，電話0912-345-678。');
    await page.getByLabel(/也標出需要你確認的項目/).uncheck();
    await expect(page.locator('#pii-guess-count')).toHaveText('0 處');
  });

  test('prompt builder scores completeness and lists missing parts', async ({ page }) => {
    await open(page, 'prompt-builder');
    await expect(main(page)).toHaveText('100 分');
    await page.getByLabel('限制').fill('');
    await expect(main(page)).toHaveText('80 分');
    await expect(page.locator('#prompt-advice')).toContainText('限制');
    await page.getByLabel('套用範例').selectOption('reply');
    await expect(page.locator('#prompt-output')).toHaveValue(/^你是網路商店的資深客服。/);
  });

  test('simplified to Taiwan traditional lists replacements that can be kept', async ({ page }) => {
    await open(page, 's2tw');
    const output = page.locator('#s2tw-output');
    await expect(output).toHaveValue(/行動電源/);
    await expect(output).toHaveValue(/台灣/);
    await expect(output).toHaveValue(/滑鼠/);
    await page.getByLabel('充電寶 → 行動電源').uncheck();
    await expect(output).toHaveValue(/充電寶/);
    await page.getByLabel('轉換方式').selectOption('chars');
    await expect(output).toHaveValue(/鼠標/);
  });

  test('HEIC photos convert to JPG in a worker', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await open(page, 'heic-convert');
    await page.locator('#heic-files').setInputFiles(fixture('biz/sample.heic'));
    await expect(main(page)).toHaveText('1 張', { timeout: 30_000 });
    await expect(page.locator('#heic-list')).toContainText('sample.jpg');
    const jpg = await downloadOf(page, () => page.getByRole('link', { name: '下載' }).click());
    expect([...jpg.bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect(errors).toEqual([]);
  });

  test('HEIC converter reports files it cannot decode', async ({ page }) => {
    await open(page, 'heic-convert');
    await page.locator('#heic-files').setInputFiles(fixture('photo.jpg'));
    await expect(page.locator('#heic-failed')).toHaveText('1 張', { timeout: 30_000 });
  });

  test('image metadata cleaner removes EXIF without re-encoding', async ({ page }) => {
    await open(page, 'image-metadata');
    await page.locator('#meta-files').setInputFiles(fixture('orientation-6.jpg'));
    await expect(main(page)).not.toHaveText('尚未選擇圖片');
    await expect(page.locator('#meta-results')).toContainText('EXIF');
    const original = await readFile(fixture('orientation-6.jpg'));
    const cleaned = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載清除後的圖片' }).click(),
    );
    expect(cleaned.name).toBe('orientation-6-clean.jpg');
    expect(cleaned.bytes.length).toBeLessThanOrEqual(original.length);
    expect([...cleaned.bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  });

  test('signature pad draws, undoes and exports a cropped PNG', async ({ page }) => {
    await open(page, 'signature-pad');
    const box = (await page.locator('#sig-canvas').boundingBox())!;
    await page.mouse.move(box.x + 40, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 140, { steps: 8 });
    await page.mouse.move(box.x + 200, box.y + 90, { steps: 8 });
    await page.mouse.up();
    await expect(main(page)).toHaveText('1 筆');
    const png = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 PNG' }).click(),
    );
    expect(png.bytes.subarray(1, 4).toString()).toBe('PNG');
    const svg = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 SVG' }).click(),
    );
    expect(svg.bytes.toString()).toContain('<path');
    await page.getByRole('button', { name: '復原一筆' }).click();
    await expect(main(page)).toHaveText('0 筆');
    await expect(page.getByRole('button', { name: '下載 PNG' })).toBeDisabled();
  });

  test('launch checklist tracks progress and keeps it after reload', async ({ page }) => {
    await open(page, 'launch-checklist');
    await page.getByLabel('頁面類型').selectOption('lead');
    const required = page.locator('.bc-item:has(.bc-tag[data-tone="warn"]) input[data-id]');
    const count = await required.count();
    for (let i = 0; i < count; i++) await required.nth(i).check();
    await expect(main(page)).toHaveText('可以上線');
    await page.reload();
    await expect(page.locator('#route-loading')).toBeHidden();
    await expect(page.getByLabel('頁面類型')).toHaveValue('lead');
    await expect(main(page)).toHaveText('可以上線');
    await required.first().uncheck();
    await expect(main(page)).toHaveText('還不能上線');
    const csv = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 CSV' }).click(),
    );
    expect(csv.bytes.toString()).toContain('分類,項目,類型,狀態,備註');
  });

  test('share preview checks the image and generates meta tags', async ({ page }) => {
    await open(page, 'og-preview');
    await expect(main(page)).toHaveText('1 項');
    await page.getByLabel('分享圖網址').fill('https://example.com/og.jpg');
    await expect(main(page)).toHaveText('沒有問題');
    await expect(page.locator('#og-tags')).toHaveValue(
      /<meta property="og:image" content="https:\/\/example.com\/og.jpg">/,
    );
  });

  test('structured data switches type and reports missing fields', async ({ page }) => {
    await open(page, 'schema-jsonld');
    const output = page.locator('#schema-output');
    await expect(output).toHaveValue(/"@type": "Product"/);
    await page.getByLabel('商品名稱').fill('');
    await expect(page.getByRole('alert')).toHaveText('請填寫「商品名稱」。');
    await page.getByLabel('資料類型').selectOption('FAQPage');
    await expect(output).toHaveValue(/"@type": "FAQPage"/);
    await expect(page.getByRole('alert')).toBeHidden();
  });

  test('voice-over script becomes SRT and VTT files', async ({ page }) => {
    await open(page, 'srt-subtitle');
    await expect(page.locator('#srt-output')).toHaveValue(/^1\n00:00:00,000 --> /);
    await page.getByLabel('語速').selectOption('video');
    await page.getByLabel('影片長度').fill('30');
    await expect(main(page)).toHaveText('0 分 30 秒');
    const srt = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 SRT' }).click(),
    );
    expect(srt.name).toBe('subtitles.srt');
    const vtt = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 VTT' }).click(),
    );
    expect(vtt.bytes.toString().startsWith('WEBVTT')).toBe(true);
  });

  test('lucky draw picks distinct winners', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'lucky-draw');
    await expect(main(page)).toHaveText('7 位');
    await page.getByLabel('抽出人數').fill('7');
    await page.getByRole('button', { name: '開始抽獎' }).click();
    const winners = page.locator('#draw-winners li');
    await expect(winners).toHaveCount(7);
    const names = await winners.allTextContents();
    expect(new Set(names).size).toBe(7);
    await page.getByLabel('抽出人數').fill('8');
    await page.getByRole('button', { name: '開始抽獎' }).click();
    await expect(page.getByRole('alert')).toContainText('不能超過');
    const png = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載結果圖' }).click(),
    );
    expect(png.bytes.subarray(1, 4).toString()).toBe('PNG');
  });

  test('social cover switches platform size and downloads without guides', async ({ page }) => {
    await open(page, 'social-cover');
    await expect(main(page)).toHaveText('1200 × 630');
    await page.getByLabel('尺寸').selectOption('youtube');
    await expect(main(page)).toHaveText('2560 × 1440');
    await expect(page.locator('#cover-safe')).toContainText('1546 × 423');
    const png = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載 PNG' }).click(),
    );
    expect(png.name).toBe('cover-youtube.png');
    expect(png.bytes.readUInt32BE(16)).toBe(2560);
  });

  test('LINE avatar exports the chosen size', async ({ page }) => {
    await open(page, 'line-avatar');
    await page.getByLabel('輸出尺寸').selectOption('1080');
    await expect(main(page)).toHaveText('1080 × 1080');
    const png = await downloadOf(page, () =>
      page.getByRole('button', { name: '下載大頭貼' }).click(),
    );
    expect(png.bytes.readUInt32BE(16)).toBe(1080);
  });
});
