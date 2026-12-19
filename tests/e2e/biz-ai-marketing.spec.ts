import { expect, test, type Page } from '@playwright/test';
import { tools } from '@sid-tools/biz/ai';
import { bizCatalog } from '@sid-tools/biz/catalog';
import { defaultValues } from '@sid-tools/biz/format';

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

const marketingIds = [
  'ad-automation-check',
  'ad-metrics-diagnosis',
  'ad-audience-plan',
  'ad-creative-review',
  'meta-placement-plan',
  'negative-keyword-list',
  'keyword-shortlist',
  'landing-page-audit',
  'cart-recovery-scripts',
  'email-flow-design',
  'lead-magnet-plan',
  'line-group-posts',
  'quiz-flow-design',
  'trend-reaction-check',
  'holiday-campaign-plan',
  'gamification-plan',
  'unboxing-plan',
  'kol-brief',
  'lottery-checklist',
  'cobrand-review',
  'referral-program-design',
  'okr-plan',
  'competitor-map',
  'persona-builder',
  'persona-compare',
  'platform-choice',
  'interview-guide',
];

async function configureOpenAi(page: Page) {
  await page.getByLabel('API 金鑰').fill('sk-test-123');
  await page.getByLabel('API 金鑰').blur();
  await page.getByLabel('模型').fill('gpt-test');
  await page.getByLabel('模型').blur();
  await expect(page.locator('#ai-summary')).toHaveText('OpenAI · gpt-test');
}

async function mockCompletion(page: Page, pieces: string[]) {
  const sent: { messages: { role: string; content: string }[] }[] = [];
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ headers: { 'content-type': 'text/event-stream' }, body: sse(pieces) });
  });
  return sent;
}

test('the marketing batch covers every id in the catalog', () => {
  const ids = bizCatalog.filter((e) => e.module === 'ai').map((e) => e.id);
  for (const id of marketingIds) expect(ids).toContain(id);
  for (const id of marketingIds) expect(tools.some((t) => t.id === id)).toBe(true);
});

for (const id of marketingIds) {
  test(`${id} opens and sends its default inputs to the model`, async ({ page }) => {
    const entry = bizCatalog.find((e) => e.id === id);
    const spec = tools.find((t) => t.id === id);
    if (!entry || !spec) throw new Error(`Missing ${id}`);
    const sent = await mockCompletion(page, ['完成']);
    await page.goto(`./biz/${id}/`);
    await expect(page.locator('h1')).toHaveText(entry.title);
    await configureOpenAi(page);
    await page.getByRole('button', { name: '產生內容' }).click();
    await expect(page.locator('.ai-text')).toHaveText('完成');
    expect(sent).toHaveLength(1);
    const [system, user] = sent[0]?.messages ?? [];
    expect(system?.role).toBe('system');
    expect(system?.content).toContain('正體中文');
    const values = defaultValues(spec.fields);
    for (const field of spec.fields) {
      expect(user?.content).toContain(field.label);
      if (values[field.key] && field.kind !== 'select') {
        expect(user?.content).toContain(values[field.key]);
      }
    }
  });
}

test('cart recovery: edited input reaches the model, output streams and copies', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sent = await mockCompletion(page, ['【1 小時】', '你的購物車還在', '\n【24 小時】']);
  await page.goto('./biz/cart-recovery-scripts/');
  await configureOpenAi(page);
  await page.getByLabel('商品', { exact: true }).fill('測試保溫杯 500ml');
  await page.getByLabel('棄單原因').selectOption('shipping');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('【1 小時】你的購物車還在\n【24 小時】');
  await expect(page.locator('#biz-status')).toHaveText('已完成');
  expect(sent[0]?.messages[1]?.content).toContain('商品：測試保溫杯 500ml');
  expect(sent[0]?.messages[1]?.content).toContain('棄單原因：運費太高');
  await page.getByRole('button', { name: '複製結果' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('你的購物車還在');
});

test('referral design sends the computed viral coefficient and rejects bad numbers', async ({
  page,
}) => {
  const sent = await mockCompletion(page, ['K 小於 1']);
  await page.goto('./biz/referral-program-design/');
  await configureOpenAi(page);
  await page.getByLabel('發出邀請的會員比例').fill('20');
  await page.getByLabel('每人平均邀請人數').fill('5');
  await page.getByLabel('受邀者首購率').fill('40');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('K 小於 1');
  expect(sent[0]?.messages[1]?.content).toContain('= 0.4');
  await page.getByLabel('毛利率').fill('150');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('「毛利率」不能大於 100。');
  expect(sent).toHaveLength(1);
});

test('lottery checklist asks for the rules and sends a prompt that avoids legal conclusions', async ({
  page,
}) => {
  const sent = await mockCompletion(page, ['這是檢查清單，不是法律意見。']);
  await page.goto('./biz/lottery-checklist/');
  await configureOpenAi(page);
  await page.getByLabel('活動辦法').fill('');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('請填寫「活動辦法」。');
  expect(sent).toHaveLength(0);
  await page.getByLabel('活動辦法').fill('留言抽 1 名送咖啡豆');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toContainText('不是法律意見');
  expect(sent[0]?.messages[0]?.content).toContain('不是法律意見');
  expect(sent[0]?.messages[1]?.content).toContain('留言抽 1 名送咖啡豆');
});

test('keyword shortlist includes pasted search data in what is sent', async ({ page }) => {
  const sent = await mockCompletion(page, ['先做三個詞']);
  await page.goto('./biz/keyword-shortlist/');
  await configureOpenAi(page);
  await page.getByLabel('你已有的搜尋資料').fill('冷萃咖啡 1,300 次搜尋');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('先做三個詞');
  expect(sent[0]?.messages[1]?.content).toContain('冷萃咖啡 1,300 次搜尋');
  expect(sent[0]?.messages[0]?.content).toContain('〔需自行查證〕');
});
