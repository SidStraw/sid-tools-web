import { expect, test, type Page } from '@playwright/test';
import { tools } from '@sid-tools/biz/ai';
import { defaultValues } from '@sid-tools/biz/format';

const serviceIds = [
  'complaint-triage',
  'compliance-check',
  'crisis-sop',
  'cs-knowledge-base',
  'cs-sop',
  'customer-roleplay',
  'faq-extractor',
  'legal-letter',
  'line-auto-reply-tree',
  'objection-handler',
  'payment-reminder',
  'post-purchase',
  'post-purchase-friction',
  'return-analyzer',
  'return-policy',
  'review-alert',
  'review-request-designer',
  'subscription-save-flow',
  'survey-builder',
];

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

interface ChatBody {
  messages: { role: string; content: string }[];
}

/** Fills the provider settings and captures the next chat request. */
async function captureRequest(page: Page, reply: string[]) {
  await page.getByLabel('API 金鑰').fill('sk-test-123');
  await page.getByLabel('API 金鑰').blur();
  await page.getByLabel('模型').fill('gpt-test');
  await page.getByLabel('模型').blur();
  const captured: { body?: ChatBody } = {};
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    captured.body = route.request().postDataJSON();
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(reply),
    });
  });
  return captured;
}

test.describe('each service tool sends its default data', () => {
  for (const id of serviceIds) {
    test(id, async ({ page }) => {
      const spec = tools.find((t) => t.id === id);
      expect(spec).toBeDefined();
      const prompt = spec?.prompt(defaultValues(spec.fields));
      await page.goto(`./biz/${id}/`);
      await expect(page.locator('h1')).toBeVisible();
      const captured = await captureRequest(page, ['草稿', '內容']);
      await page.getByRole('button', { name: '產生內容' }).click();
      await expect(page.locator('.ai-text')).toHaveText('草稿內容');
      const userMessage = captured.body?.messages[1]?.content ?? '';
      expect(userMessage).toBe(prompt?.user);
      expect(captured.body?.messages[0]?.content).toBe(prompt?.system);
    });
  }
});

test('complaint mode and pasted complaints change what is sent', async ({ page }) => {
  await page.goto('./biz/complaint-triage/');
  const captured = await captureRequest(page, ['完成']);
  await page.getByLabel('分析方式').selectOption('cluster');
  await page.getByLabel('客訴內容').fill('顧客甲：出貨太慢\n顧客乙：包裝破損');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('完成');
  expect(captured.body?.messages[0]?.content).toContain('3 到 7 個主題群組');
  expect(captured.body?.messages[1]?.content).toContain('顧客乙：包裝破損');
  await page.locator('.ai-preview summary').click();
  await expect(page.locator('#ai-prompt')).toContainText('顧客甲：出貨太慢');
});

test('legal letter keeps the disclaimer rule and shows a missing-field error', async ({ page }) => {
  await page.goto('./biz/legal-letter/');
  const captured = await captureRequest(page, ['本內容為草稿，不是法律意見。']);
  await page.getByLabel('事情經過').fill('');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('請填寫「事情經過」。');
  expect(captured.body).toBeUndefined();
  await page.getByLabel('事情經過').fill('對方 12 月 1 日未交貨。');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toContainText('不是法律意見');
  expect(captured.body?.messages[0]?.content).toContain('不是法律意見');
  expect(captured.body?.messages[1]?.content).toContain('對方 12 月 1 日未交貨。');
});

test('payment reminder schedule follows the hold time', async ({ page }) => {
  await page.goto('./biz/payment-reminder/');
  const captured = await captureRequest(page, ['三則訊息']);
  await page.getByLabel('訂單保留時間').selectOption('48');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('三則訊息');
  expect(captured.body?.messages[0]?.content).toContain('第 12 小時');
  expect(captured.body?.messages[1]?.content).toContain('48 小時');
});

test('tools that read customer records warn about personal data', async ({ page }) => {
  await page.goto('./biz/return-analyzer/');
  await expect(page.locator('li', { hasText: '貼上前先去識別化' })).toHaveCount(1);
});
