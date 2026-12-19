import { origin } from '../helpers/origin';
import { navigateTool } from '../helpers/navigation';
import { test, expect, type Page } from '../helpers/test';
import { readFile } from 'node:fs/promises';
import type { EnvComparison } from '@sid-tools/core/env-check';

/** Samples sit in a SampleMenu; open it before choosing one. */
async function loadDemo(page: Page, id: string) {
  await page.locator('#workspace .ui-menu > summary').click();
  await page.locator(`#${id}`).click();
}

test('env inputs start masked, support keyboard paste/edit and explicit reveal; parsed assignment values stay out of reports/downloads', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('tools/env-check/');
  await expect(page.locator('#route-loading')).toBeHidden();
  const requests: string[] = [],
    errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (
      /^https?:/.test(url.protocol) &&
      (url.origin !== origin || !url.pathname.startsWith('/assets/') || r.method() !== 'GET')
    )
      requests.push(r.url());
  });
  const secret = 'synthetic-secret-DO-NOT-EXPORT';
  const template = `# private-comment\nTOKEN=template-only-secret\nREQUIRED=placeholder\nEMPTY=placeholder\nDUP=placeholder`;
  const candidate = `TOKEN=${secret}\nEMPTY=""\nDUP=first-private-value\nDUP=second-private-value\nEXTRA=extra-private-value`;
  await expect(page.locator('#reveal')).toHaveAttribute('aria-pressed', 'false');
  for (const id of ['template', 'candidate']) {
    await expect(page.locator(`#${id}`)).toHaveClass(/\benv-masked\b/);
    expect(
      await page
        .locator(`#${id}`)
        .evaluate((input) => getComputedStyle(input).getPropertyValue('-webkit-text-security')),
    ).toBe('disc');
  }
  await page.locator('#template').fill(template);
  await page.evaluate((text) => navigator.clipboard.writeText(text), candidate);
  await page.locator('#candidate').focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(page.locator('#candidate')).toHaveValue(candidate);
  await page.keyboard.press('End');
  await page.keyboard.type('x');
  await expect(page.locator('#candidate')).toHaveValue(candidate + 'x');
  await page.locator('#reveal').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#reveal')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#candidate')).not.toHaveClass(/\benv-masked\b/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#candidate')).toHaveClass(/\benv-masked\b/);
  await page.locator('#run').click();
  await expect(page.locator('#output')).toBeVisible();
  for (const text of [
    secret,
    'template-only-secret',
    'private-comment',
    'first-private-value',
    'second-private-value',
    'extra-private-value',
  ])
    await expect(page.locator('#output')).not.toContainText(text);
  const missing = page.locator('.env-finding[data-code=missing]');
  await expect(missing).toContainText('REQUIRED');
  await expect(missing).toContainText('範本 第 3 行');
  await missing.getByRole('button', { name: '範本 第 3 行' }).click();
  await expect(page.locator('#template')).toBeFocused();
  expect(
    await page
      .locator('#template')
      .evaluate((input) => (input as HTMLTextAreaElement).selectionStart),
  ).toBe(template.indexOf('REQUIRED='));
  await expect(page.locator('.env-finding[data-code=extra]')).toContainText('待檢查檔 第 5 行');
  await expect(page.locator('.env-finding[data-code=duplicate]')).toContainText('待檢查檔 第 4 行');
  await expect(page.locator('.env-finding[data-code=duplicate]')).toContainText('首次出現行：3');
  await expect(page.locator('.env-finding[data-code=empty]')).toContainText('待檢查檔 第 2 行');
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  const file = await (await download).path();
  if (!file) throw new Error('Missing download');
  const raw = await readFile(file, 'utf8');
  const data = JSON.parse(raw) as Pick<EnvComparison, 'summary' | 'keys'>;
  expect(data.summary).toMatchObject({ missing: 1, extra: 1, duplicate: 1, empty: 1, errors: 0 });
  expect(data.keys.find((key) => key.key === 'DUP')?.candidateLines).toEqual([3, 4]);
  for (const value of [
    secret,
    'template-only-secret',
    'private-comment',
    'first-private-value',
    'second-private-value',
    'extra-private-value',
  ])
    expect(raw).not.toContain(value);
  expect(raw).toContain('REQUIRED');
  expect(raw).toContain('locationRule');
  expect(
    await page.evaluate(() => [
      localStorage.length,
      sessionStorage.length,
      location.search,
      location.hash,
    ]),
  ).toEqual([0, 0, '', '']);
  await page.locator('#candidate').fill('TOKEN=edited');
  await expect(page.locator('#output')).toBeHidden();
  await page.locator('#reveal').click();
  await page.locator('#clear').click();
  await expect(page.locator('#template')).toHaveValue('');
  await expect(page.locator('#candidate')).toHaveValue('');
  await expect(page.locator('#reveal')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#candidate')).toHaveClass(/\benv-masked\b/);
  await expect(page.locator('#output')).toBeHidden();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('unquoted synthetic PEM is incomplete and its body is absent from findings, keys and exported JSON', async ({
  page,
}) => {
  await page.goto('tools/env-check/');
  await page.locator('#template').fill('APP=\nPRIVATE_KEY=');
  await page
    .locator('#candidate')
    .fill(
      'APP=ok\nPRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nSyntheticBodyNoEquals\nSyntheticFragmentAbc123=\n-----END PRIVATE KEY-----',
    );
  await page.locator('#run').click();
  await expect(page.locator('#output')).toBeVisible();
  await expect(page.locator('#result')).toContainText('暫定結果');
  const issue = page.locator('.env-finding[data-code=unsupported-syntax]');
  await expect(issue).toContainText('PRIVATE_KEY');
  await expect(issue).toContainText('多行 PEM／PGP／OpenSSH 必須加引號');
  await expect(page.locator('#candidate')).toHaveClass(/\benv-masked\b/);
  await expect(page.locator('#reveal')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('.env-key-inventory summary').click();
  await expect(page.locator('.env-key-row')).toHaveCount(2);
  for (const fragment of ['SyntheticBodyNoEquals', 'SyntheticFragmentAbc123']) {
    await expect(page.locator('#output')).not.toContainText(fragment);
    await expect(page.locator('.env-key-inventory')).not.toContainText(fragment);
  }
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  const file = await (await download).path();
  if (!file) throw new Error('Missing PEM report download');
  const raw = await readFile(file, 'utf8');
  const data = JSON.parse(raw) as Pick<EnvComparison, 'summary' | 'keys'>;
  expect(data.summary.complete).toBe(false);
  expect(data.keys.map((key) => key.key)).toEqual(['APP', 'PRIVATE_KEY']);
  for (const fragment of [
    'SyntheticBodyNoEquals',
    'SyntheticFragmentAbc123',
    '-----BEGIN PRIVATE KEY-----',
    '-----END PRIVATE KEY-----',
  ])
    expect(raw).not.toContain(fragment);
  await expect(page.locator('.env-guide')).toContainText('分享報告前請檢查');
});

test('all four env examples are reproducible and unsupported syntax stays provisional without executing input', async ({
  page,
}) => {
  await page.goto('tools/env-check/');
  await loadDemo(page, 'demo');
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText('沒有發現問題');
  await page.locator('.env-key-inventory summary').click();
  await expect(page.locator('.env-key-row')).toHaveCount(4);
  await loadDemo(page, 'demo-missing');
  await page.locator('#run').click();
  await expect(page.locator('.env-finding[data-code=missing]')).toContainText('API_TOKEN');
  await expect(page.locator('.env-finding[data-code=missing]')).toContainText('範本 第 4 行');
  await expect(page.locator('.env-finding[data-code=empty]')).toContainText('API_URL');
  await expect(page.locator('.env-finding[data-code=extra]')).toContainText('EXTRA_FLAG');
  await loadDemo(page, 'demo-duplicate');
  await page.locator('#run').click();
  await expect(page.locator('.env-finding[data-code=duplicate]')).toContainText('APP_NAME');
  await expect(page.locator('.env-finding[data-code=duplicate]')).toContainText('待檢查檔 第 7 行');
  await loadDemo(page, 'demo-malformed');
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText('暫定結果');
  await expect(page.locator('.env-finding[data-code=unsupported-interpolation]')).toContainText(
    '待檢查檔 第 2 行',
  );
  await expect(page.locator('.env-finding[data-code=trailing-content]')).toContainText(
    '待檢查檔 第 3 行',
  );
  await expect(page.locator('.env-finding[data-code=unterminated-quote]')).toContainText(
    '待檢查檔 第 4–5 行',
  );
  await page
    .locator('#candidate')
    .fill(
      'API_TOKEN=$(window.envPwned=true)\nAPI_URL="<img src=x onerror=alert(1)>"\nAPP_NAME=demo\nNOTES=ready',
    );
  await page.locator('#run').click();
  await expect(page.locator('#output')).toBeVisible();
  expect(await page.evaluate(() => 'envPwned' in window)).toBe(false);
  await expect(page.locator('#output img')).toHaveCount(0);
  await expect(page.locator('#output')).not.toContainText('<img');
  await expect(page.locator('.env-guide')).toContainText('也不執行任何輸入');
  await expect(page.locator('.env-guide')).toContainText('空白值和缺少的鍵分開列出');
});

test('env resource limits do not invent missing keys and findings are paginated without losing report entries', async ({
  page,
}) => {
  await page.goto('tools/env-check/');
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText('範本沒有可辨識的鍵');
  await expect(page.locator('#result')).not.toContainText('沒有發現問題');
  await page.locator('#template').fill('REQUIRED=placeholder');
  await page.locator('#candidate').fill('A=' + 'x'.repeat(10_001));
  await page.locator('#run').click();
  await expect(page.locator('#result')).toContainText('沒有比對缺少和多餘的鍵');
  await expect(page.locator('.env-finding[data-code=line-length-limit]')).toContainText(
    '待檢查檔 第 1 行',
  );
  await expect(page.locator('.env-finding[data-code=missing]')).toHaveCount(0);
  const text = Array.from({ length: 105 }, (_, i) => `KEY_${i}=`).join('\n');
  await page.locator('#template').fill(text);
  await page.locator('#candidate').fill(text);
  await page.locator('#run').click();
  const findings = page.getByRole('region', { name: '問題與原始位置', exact: true });
  await expect(findings.locator('.env-finding')).toHaveCount(100);
  await findings.getByRole('button', { name: '下一頁' }).click();
  await expect(findings).toContainText('101–200 / 210 筆');
  await findings.getByRole('button', { name: '下一頁' }).click();
  await expect(findings.locator('.env-finding')).toHaveCount(10);
});

test('env page remains one responsive SPA, disposes inputs and reveal state, and ignores cleared slow computation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('./');
  await expect(page.locator('#route-loading')).toBeHidden();
  await page.evaluate(() => {
    document.documentElement.dataset.envSession = 'same';
  });
  await navigateTool(page, '.env 預檢');
  await expect(page).toHaveURL(/tools\/env-check\/$/);
  await expect(page.locator('#route-loading')).toBeHidden();
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/env-check-*.js', async (route) => {
    await gate;
    await route.continue();
  });
  await loadDemo(page, 'demo');
  await page.locator('#run').click();
  await expect(page.locator('#status')).toHaveText('處理中…');
  await page.locator('#clear').click();
  release();
  await expect(page.locator('#output')).toBeHidden();
  await expect(page.locator('#candidate')).toHaveValue('');
  await loadDemo(page, 'demo-missing');
  await page.locator('#run').click();
  await expect(page.locator('#output')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#reveal').click();
  await navigateTool(page, 'SemVer 範圍');
  await expect(page).toHaveURL(/tools\/semver\/$/);
  await page.goBack();
  await expect(page.locator('#candidate')).toHaveValue('');
  await expect(page.locator('#reveal')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#output')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.dataset.envSession)).toBe('same');
  await page.reload();
  await expect(page.locator('#template')).toHaveValue('');
});
