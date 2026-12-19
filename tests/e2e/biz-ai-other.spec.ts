import { expect, test, type Page } from '@playwright/test';
import { tools } from '@sid-tools/biz/ai';
import { defaultValues } from '@sid-tools/biz/format';

const ids = [
  'listing-converter',
  'listing-translator',
  'page-doctor',
  'photo-guide',
  'product-scene-prompt',
  'subscription-designer',
  'subscription-box-recommender',
  'ai-visibility-monitor',
  'checkout-flow-audit',
  'competitor-price-watch',
  'ga4-translator',
  'geo-checker',
  'sentiment-analyzer',
  'restaurant-content-calendar',
  'restaurant-quiz-funnel',
  'restaurant-reservation',
  'restaurant-review-reply',
  'restaurant-segment-broadcast',
  'restaurant-welcome',
  'hotel-inquiry-sop',
  'lowseason-occupancy',
  'ota-review-reply',
  'beauty-booking-sop',
  'project-kickoff',
  'run-of-show',
  'weekly-planner',
  'ai-delegation-audit',
  'soho-pricing',
];

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

async function configureOpenAi(page: Page) {
  await page.route('https://api.openai.com/v1/models', (route) =>
    route.fulfill({ json: { data: [{ id: 'gpt-test' }] } }),
  );
  await page.getByLabel('API 金鑰').fill('sk-test-123');
  await page.getByLabel('API 金鑰').blur();
  await page.getByLabel('模型').fill('gpt-test');
  await page.getByLabel('模型').blur();
  await expect(page.locator('#ai-summary')).toHaveText('OpenAI · gpt-test');
}

type Body = { messages: { role: string; content: string }[] };

/** Answers the next chat request with `reply` and resolves with the request body. */
function captureRequest(page: Page, reply: string[]) {
  return new Promise<Body>((resolve) => {
    void page.route('https://api.openai.com/v1/chat/completions', async (route) => {
      resolve(route.request().postDataJSON() as Body);
      await route.fulfill({ headers: { 'content-type': 'text/event-stream' }, body: sse(reply) });
    });
  });
}

test('the list of tested ids matches the AI-5 specs', () => {
  const known = new Set(tools.map((t) => t.id));
  for (const id of ids) expect(known.has(id), id).toBe(true);
});

for (const id of ids) {
  test(`${id}: page opens and sends the default data`, async ({ page }) => {
    const spec = tools.find((t) => t.id === id)!;
    const expected = spec.prompt(defaultValues(spec.fields));
    await page.goto(`./biz/${id}/`);
    await expect(page.locator('h1')).not.toHaveText('');
    await configureOpenAi(page);
    const request = captureRequest(page, ['完成']);
    await page.getByRole('button', { name: '產生內容' }).click();
    const body = await request;
    expect(body.messages[0]?.content).toBe(expected.system);
    expect(body.messages[1]?.content).toBe(expected.user);
    await expect(page.locator('.ai-text')).toHaveText('完成');
  });
}

test('lowseason-occupancy: the price floor follows the cost and commission fields', async ({
  page,
}) => {
  await page.goto('./biz/lowseason-occupancy/');
  await configureOpenAi(page);
  await page.locator('.ai-preview summary').click();
  await expect(page.locator('#ai-prompt')).toContainText(
    '價格底線（變動成本 ÷ (1 − 佣金率)）：NT$765',
  );
  await page.getByLabel('訂房平台佣金').fill('20');
  await expect(page.locator('#ai-prompt')).toContainText('NT$813');
  const request = captureRequest(page, ['淡季類型：平日型', '\n做法一：包裝連住方案']);
  await page.getByRole('button', { name: '產生內容' }).click();
  const body = await request;
  expect(body.messages[1]?.content).toContain('NT$813');
  await expect(page.locator('.ai-text')).toHaveText('淡季類型：平日型\n做法一：包裝連住方案');
  await expect(page.locator('#biz-status')).toHaveText('已完成');
});

test('restaurant-content-calendar: dates come from the tool and the reply streams in', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./biz/restaurant-content-calendar/');
  await configureOpenAi(page);
  await page.getByLabel('每週篇數').fill('2');
  await page.getByLabel('週數').fill('1');
  const request = captureRequest(page, ['第 1 週\n', '2027-01-05 幕後故事']);
  await page.getByRole('button', { name: '產生內容' }).click();
  const body = await request;
  expect(body.messages[1]?.content).toContain('2027-01-05（週二）招牌與新品');
  expect(body.messages[1]?.content).toContain('2027-01-08（週五）幕後故事');
  expect(body.messages[1]?.content).not.toContain('2027-01-11');
  await expect(page.locator('.ai-text')).toHaveText('第 1 週\n2027-01-05 幕後故事');
  await page.getByRole('button', { name: '複製結果' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('幕後故事');
});

test('ota-review-reply: an empty review asks for it and nothing is sent', async ({ page }) => {
  let sent = 0;
  await page.route('https://api.openai.com/v1/chat/completions', (route) => {
    sent += 1;
    return route.abort();
  });
  await page.goto('./biz/ota-review-reply/');
  await configureOpenAi(page);
  await page.getByLabel('評論內容').fill('');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('請填寫「評論內容」。');
  expect(sent).toBe(0);
});

test('project-kickoff: milestone problems reach the prompt before it is sent', async ({ page }) => {
  await page.goto('./biz/project-kickoff/');
  await configureOpenAi(page);
  await page.locator('.ai-preview summary').click();
  await expect(page.locator('#ai-prompt')).toContainText('2027-03-19 上線：超出結案日 7 天');
  await page.getByLabel('結案日').fill('2027-01-01');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toContainText('不能早於');
});
