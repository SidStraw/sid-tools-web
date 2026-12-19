import { expect, test, type Page } from '../helpers/test';
import { tools } from '../../packages/biz/src/ai/crm';
import { entries } from '../../packages/biz/src/catalog/ai-crm';
import { defaultValues } from '../../packages/biz/src/format';

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

async function configure(page: Page) {
  await page.getByLabel('API 金鑰').fill('sk-test-123');
  await page.getByLabel('API 金鑰').blur();
  await page.getByLabel('模型').fill('gpt-test');
  await page.getByLabel('模型').blur();
  await expect(page.locator('#ai-summary')).toHaveText('OpenAI · gpt-test');
}

type Body = { messages: { role: string; content: string }[] };

for (const entry of entries) {
  test(`${entry.id}: page opens and sends the default data`, async ({ page }) => {
    const spec = tools.find((t) => t.id === entry.id)!;
    await page.goto(`./biz/${entry.id}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(entry.title);
    await configure(page);
    let body: Body | undefined;
    await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({
        headers: { 'content-type': 'text/event-stream' },
        body: sse(['測試', '輸出']),
      });
    });
    await page.getByRole('button', { name: '產生內容' }).click();
    await expect(page.locator('.ai-text')).toHaveText('測試輸出');
    const prompt = spec.prompt(defaultValues(spec.fields));
    expect(body?.messages[0]?.content).toBe(prompt.system);
    expect(body?.messages[1]?.content).toBe(prompt.user);
    expect(body?.messages[0]?.content).toContain('〔待補：');
    await page.locator('details', { hasText: '支援範圍與限制' }).first().click();
    await expect(page.getByText(spec.limits?.[0] ?? 'missing').first()).toBeVisible();
  });
}

test('birthday campaign sends edited budget and brand', async ({ page }) => {
  await page.goto('./biz/birthday-campaign/');
  await configure(page);
  await page.getByLabel('品牌名稱').fill('測試茶舖');
  await page.getByLabel('每位會員的優惠預算').fill('320');
  let body: Body | undefined;
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(['階段一：預告\n', '階段二：當天']),
    });
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('階段一：預告\n階段二：當天');
  expect(body?.messages[1]?.content).toContain('品牌名稱：測試茶舖');
  expect(body?.messages[1]?.content).toContain('每位會員的優惠預算：320元');
});

test('member journey follows the chosen flow', async ({ page }) => {
  await page.goto('./biz/member-journey/');
  await configure(page);
  await page.getByLabel('要規劃的流程').selectOption('welcome');
  let body: Body | undefined;
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(['第 1 天：問興趣']),
    });
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('第 1 天：問興趣');
  expect(body?.messages[0]?.content).toContain('第 1 到第 7 天');
  expect(body?.messages[1]?.content).toContain('要規劃的流程：LINE 新好友 7 日流程');
});

test('dormant member query asks for the table schema and shows missing-field errors', async ({
  page,
}) => {
  await page.goto('./biz/dormant-member-query/');
  await configure(page);
  await page.getByLabel('平台').selectOption('custom');
  await page.getByLabel('資料表或欄位名稱').fill('users(uid, last_buy_at)');
  let body: Body | undefined;
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(['SELECT uid FROM users;']),
    });
  });
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('SELECT uid FROM users;');
  expect(body?.messages[0]?.content).toContain('依使用者的結構調整');
  expect(body?.messages[1]?.content).toContain('users(uid, last_buy_at)');

  await page.getByLabel('沉睡天數').fill('');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toContainText('沉睡天數');
});
