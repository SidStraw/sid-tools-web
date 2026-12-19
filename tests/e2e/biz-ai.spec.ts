import { expect, test, type Page } from '@playwright/test';
import { origin } from '../helpers/origin';

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

async function configureOpenAi(page: Page) {
  await page.route('https://api.openai.com/v1/models', (route) =>
    route.fulfill({ json: { data: [{ id: 'gpt-test' }, { id: 'gpt-other' }] } }),
  );
  await page.getByLabel('API 金鑰').fill('sk-test-123');
  await page.getByLabel('API 金鑰').blur();
  await page.getByRole('button', { name: '載入模型清單' }).click();
  await expect(page.getByText('找到 2 個模型')).toBeVisible();
  await page.getByLabel('模型').fill('gpt-test');
  await page.getByLabel('模型').blur();
  await expect(page.locator('#ai-summary')).toHaveText('OpenAI · gpt-test');
}

test('without a key the page asks for settings instead of sending anything', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(origin)) external.push(r.url());
  });
  await page.goto('./biz/product-copy/');
  await expect(page.locator('#ai-settings')).toHaveAttribute('open', '');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('請先在 AI 設定填寫金鑰並選擇模型。');
  expect(external.filter((u) => !u.includes('cloudflareinsights'))).toEqual([]);
});

test('OpenAI: preview matches the request, output streams, copy and stop work', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./biz/product-copy/');
  await configureOpenAi(page);
  await page.getByLabel('商品名稱').fill('測試保溫杯');
  await page.locator('.ai-preview summary').click();
  await expect(page.locator('#ai-prompt')).toContainText('商品名稱：測試保溫杯');
  let body: { model: string; messages: { role: string; content: string }[] } | undefined;
  let auth = '';
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    body = route.request().postDataJSON();
    auth = (await route.request().allHeaders()).authorization ?? '';
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(['保溫杯', '標題\n', '・不鏽鋼']),
    });
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('保溫杯標題\n・不鏽鋼');
  await expect(page.locator('#biz-status')).toHaveText('已完成');
  expect(auth).toBe('Bearer sk-test-123');
  expect(body?.model).toBe('gpt-test');
  expect(body?.messages[1]?.content).toContain('商品名稱：測試保溫杯');
  const preview = await page.locator('#ai-prompt').textContent();
  expect(preview).toContain(body?.messages[0]?.content ?? 'missing');
  await page.getByRole('button', { name: '複製結果' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('保溫杯標題');
});

test('provider errors become plain-language messages', async ({ page }) => {
  await page.goto('./biz/customer-reply/');
  await configureOpenAi(page);
  await page.route('https://api.openai.com/v1/chat/completions', (route) =>
    route.fulfill({ status: 401, json: { error: { message: 'Incorrect API key' } } }),
  );
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toContainText('金鑰無效或沒有權限');
  await expect(page.getByRole('alert')).toContainText('Incorrect API key');
  await page.route('https://api.openai.com/v1/chat/completions', (route) => route.abort());
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toContainText('CORS');
});

test('Anthropic requests carry the browser-access header and the chosen model', async ({
  page,
}) => {
  await page.goto('./biz/review-reply/');
  await page.getByLabel('服務').selectOption('anthropic');
  await page.getByLabel('API 金鑰').fill('sk-ant-test');
  await page.getByLabel('模型').fill('claude-test');
  await page.getByLabel('模型').blur();
  let headers: Record<string, string> = {};
  await page.route('https://api.anthropic.com/v1/messages', async (route) => {
    headers = await route.request().allHeaders();
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: `event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: '版本一：謝謝你' } })}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n`,
    });
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('版本一：謝謝你');
  expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
  expect(headers['x-api-key']).toBe('sk-ant-test');
});

test('keys stay in this tab by default, can persist, and clear removes them', async ({ page }) => {
  await page.goto('./biz/product-copy/');
  await configureOpenAi(page);
  const stored = () =>
    page.evaluate(() => ({
      session: sessionStorage.getItem('sid-tools:ai-settings'),
      local: localStorage.getItem('sid-tools:ai-settings'),
    }));
  expect((await stored()).session).toContain('sk-test-123');
  expect((await stored()).local).toBeNull();
  await page.getByLabel('在這個瀏覽器，下次不用再填').check();
  expect((await stored()).local).toContain('sk-test-123');
  expect((await stored()).session).toBeNull();
  await page.reload();
  await expect(page.locator('#ai-summary')).toHaveText('OpenAI · gpt-test');
  await expect(page.locator('#ai-settings')).not.toHaveAttribute('open', '');
  await page.locator('#ai-settings summary').click();
  await page.getByRole('button', { name: '清除金鑰' }).click();
  expect(await stored()).toEqual({ session: null, local: null });
  await expect(page.locator('#ai-summary')).toHaveText('尚未設定金鑰');
});

test('stop cancels a request that is still waiting for the provider', async ({ page }) => {
  await page.goto('./biz/product-copy/');
  await configureOpenAi(page);
  let release = () => {};
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await route.abort().catch(() => {});
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('button', { name: '停止' })).toBeVisible();
  await page.getByRole('button', { name: '停止' }).click();
  await expect(page.getByRole('alert')).toHaveText('已停止產生。');
  await expect(page.getByRole('button', { name: '產生內容' })).toBeVisible();
  release();
});
