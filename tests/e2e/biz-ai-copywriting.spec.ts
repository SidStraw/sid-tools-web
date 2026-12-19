import { expect, test, type Page } from '@playwright/test';
import { tools } from '@sid-tools/biz/ai';
import { bizCatalog } from '@sid-tools/biz/catalog';

const copywritingIds = [
  'brand-name',
  'brand-story',
  'brand-voice-extract',
  'brand-tone-guide',
  'message-house',
  'landing-copy',
  'product-faq',
  'hero-image-copy',
  'title-variants',
  'image-alt-text',
  'testimonial-copy',
  'seo-article',
  'press-release',
  'supplier-negotiation',
  'edm-copy',
  'edm-sequence',
  'flash-sale-copy',
  'groupbuy-posts',
  'launch-countdown-posts',
  'price-change-notice',
  'push-check',
  'sales-content-matrix',
  'social-post',
  'post-remix',
  'reels-hook',
  'short-video-script',
  'video-repurpose',
  'video-breakdown',
  'live-script',
  'live-clip-script',
];

const sse = (pieces: string[]) =>
  pieces
    .map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`)
    .join('') + 'data: [DONE]\n\n';

interface ChatBody {
  model: string;
  messages: { role: string; content: string }[];
}

/** Seeds a ready-to-use OpenAI connection and records each request body. */
async function connect(page: Page, reply = ['完成']) {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'sid-tools:ai-settings',
      JSON.stringify({
        provider: 'openai',
        keys: { openai: 'sk-test-123' },
        models: { openai: 'gpt-test' },
        baseUrl: '',
      }),
    );
  });
  const bodies: ChatBody[] = [];
  await page.route('https://api.openai.com/v1/chat/completions', async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({
      headers: { 'content-type': 'text/event-stream' },
      body: sse(reply),
    });
  });
  return bodies;
}

/** Opens a tool page and waits until its script has mounted (the preview is filled). */
async function open(page: Page, id: string) {
  await page.goto(`./biz/${id}/`);
  await expect(page.locator('#ai-prompt')).not.toBeEmpty();
}

test('the copywriting batch is complete and every tool has a spec', () => {
  const specIds = new Set(tools.map((t) => t.id));
  for (const id of copywritingIds) {
    expect(specIds.has(id), id).toBe(true);
    expect(bizCatalog.find((e) => e.id === id)?.module, id).toBe('ai');
  }
});

for (const id of copywritingIds) {
  test(`${id}: page opens and sends its default data`, async ({ page }) => {
    const spec = tools.find((t) => t.id === id);
    const entry = bizCatalog.find((e) => e.id === id);
    expect(spec).toBeDefined();
    const bodies = await connect(page);
    await open(page, id);
    await expect(page.locator('h1')).toHaveText(entry?.title ?? '');
    await page.getByRole('button', { name: '產生內容' }).click();
    await expect(page.locator('.ai-text')).toHaveText('完成');
    expect(bodies).toHaveLength(1);
    const message = bodies[0]?.messages[1]?.content ?? '';
    for (const field of spec?.fields ?? []) {
      if ((field.kind === 'text' || field.kind === 'textarea') && field.default) {
        expect(message, `${id}.${field.key}`).toContain(field.default);
      }
    }
    expect(bodies[0]?.messages[0]?.content).toContain('正體中文');
  });
}

test('brand-name: edited input is sent and the streamed answer is shown', async ({ page }) => {
  const bodies = await connect(page, ['1. 日常', '手沖\n', '2. Slow Morning']);
  await open(page, 'brand-name');
  await page.getByLabel('品類').fill('寵物零食');
  await page.getByLabel('品牌定位').fill('給小型犬的低敏點心');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('1. 日常手沖\n2. Slow Morning');
  await expect(page.locator('#biz-status')).toHaveText('已完成');
  expect(bodies[0]?.messages[1]?.content).toContain('品類：寵物零食');
  expect(bodies[0]?.messages[1]?.content).toContain('給小型犬的低敏點心');
  expect(bodies[0]?.messages[0]?.content).toContain('經濟部智慧財產局');
});

test('launch-countdown-posts: dates are counted back from the launch day', async ({ page }) => {
  const bodies = await connect(page, ['D-7 貼文']);
  await open(page, 'launch-countdown-posts');
  await page.getByLabel('開賣日').fill('2027-02-01');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('D-7 貼文');
  const message = bodies[0]?.messages[1]?.content ?? '';
  expect(message).toContain('D-7：1/25（週一）');
  expect(message).toContain('D-Day：2/1（週一）');
});

test('seo-article: the chosen length reaches the system prompt', async ({ page }) => {
  const bodies = await connect(page, ['# 標題']);
  await open(page, 'seo-article');
  await page.getByLabel('長度').selectOption('long');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.locator('.ai-text')).toHaveText('# 標題');
  expect(bodies[0]?.messages[0]?.content).toContain('3,000');
  expect(bodies[0]?.messages[1]?.content).toContain('長度：約 3,000 字');
});

test('an empty required field shows its label and sends nothing', async ({ page }) => {
  const bodies = await connect(page);
  await open(page, 'message-house');
  await page.getByLabel('已確認的事實').fill('');
  await page.getByRole('button', { name: '產生內容' }).click();
  await expect(page.getByRole('alert')).toHaveText('請填寫「已確認的事實」。');
  expect(bodies).toHaveLength(0);
});
