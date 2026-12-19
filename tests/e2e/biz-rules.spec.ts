import { expect, test, type Page } from '@playwright/test';
import { bizCatalog } from '@sid-tools/biz/catalog';

const entries = bizCatalog.filter((e) => e.module === 'rules');

interface Case {
  id: string;
  change: (page: Page) => Promise<unknown>;
  /** Text expected in the main metric, or in the whole result when `where` is 'result'. */
  expected: string;
  where?: 'main' | 'result';
}

const select = (page: Page, label: string, option: string) =>
  page.getByLabel(label, { exact: true }).selectOption({ label: option });
const fill = (page: Page, label: string, value: string) =>
  page.getByLabel(label, { exact: true }).fill(value);

const cases: Case[] = [
  {
    id: 'ad-budget-split',
    change: (p) => fill(p, '單一通路上限', '30'),
    expected: 'NT$60,000',
    where: 'result',
  },
  { id: 'ad-fatigue', change: (p) => fill(p, '每段最少曝光', '20000'), expected: '0 支' },
  { id: 'search-terms-review', change: (p) => fill(p, '報表天數', '14'), expected: 'NT$9,429' },
  { id: 'kol-deal', change: (p) => select(p, '合作方式', '銷售分潤'), expected: 'NT$2,160' },
  { id: 'promo-compare', change: (p) => fill(p, '組合包折扣', '40'), expected: '滿額折抵' },
  { id: 'tier-discount', change: (p) => fill(p, '平均客單價', '870'), expected: 'NT$1,100' },
  {
    id: 'promo-calendar',
    change: async (p) => {
      await select(p, '年份', '2026 年');
      await fill(p, '今天', '2026-12-20');
    },
    expected: '準備中，剩 5 天',
    where: 'result',
  },
  { id: 'title-score', change: (p) => fill(p, '商品標題', '特價保溫瓶'), expected: '22 分' },
  {
    id: 'product-schema',
    change: (p) => fill(p, '型號', ''),
    expected: '山嵐 真空保溫瓶 500ml 316 不鏽鋼 辦公通勤',
  },
  {
    id: 'listing-check',
    change: (p) => fill(p, '上架資料', '編號,名稱,售價\nC1,山嵐 真空保溫瓶 500ml,890'),
    expected: '0 個',
  },
  { id: 'reorder-point', change: (p) => fill(p, '安全庫存天數', '30'), expected: '5 項' },
  { id: 'product-stage', change: (p) => fill(p, '衰退門檻', '30'), expected: '成熟期' },
  {
    id: 'menu-matrix',
    change: (p) => select(p, '分界方式', '中位數'),
    expected: 'NT$98',
    where: 'result',
  },
  { id: 'bundle-pricing', change: (p) => fill(p, '目標毛利率', '90'), expected: '達不到目標毛利' },
  {
    id: 'ad-landing-match',
    change: async (p) => fill(p, '到達頁文字', await p.getByLabel('廣告文案').inputValue()),
    expected: '0 項',
  },
  { id: 'ad-wording-check', change: (p) => select(p, '商品類別', '化粧品'), expected: '中' },
  {
    id: 'tracking-inventory',
    change: (p) => p.getByLabel('有歐盟訪客或在歐盟銷售').check(),
    expected: '歐盟規定提醒',
    where: 'result',
  },
  { id: 'chat-ad-copy-check', change: (p) => fill(p, '標題字數上限', '5'), expected: '1 項' },
  {
    id: 'campaign-countdown',
    change: (p) => fill(p, '衝刺期天數', '2'),
    expected: '衝刺期只有 2 天',
    where: 'result',
  },
  { id: 'chat-ad-staffing', change: (p) => fill(p, '每日預算', '6000'), expected: '4 人' },
  {
    id: 'audience-list-check',
    change: (p) => p.getByLabel('排除公司共用信箱').uncheck(),
    expected: '5 筆',
  },
  {
    id: 'referral-funnel',
    change: (p) => select(p, '獎勵對象', '只給推薦人'),
    expected: 'NT$12,000',
    where: 'result',
  },
  {
    id: 'brand-archetype',
    change: (p) => fill(p, '品牌名稱', '測試品牌'),
    expected: '替「測試品牌」寫文案時',
    where: 'result',
  },
  {
    id: 'workflow-checklist',
    change: async (p) => {
      await select(p, '範本', '換季清倉（21 天）');
      await fill(p, '開始日期', '2027-01-04');
    },
    expected: '2027-01-25（一）',
  },
];

test('every rules tool has an e2e case', () => {
  expect(cases.map((c) => c.id).sort()).toEqual(entries.map((e) => e.id).sort());
});

for (const c of cases) {
  test(`${c.id} recalculates when an input changes`, async ({ page }) => {
    await page.goto(`./biz/${c.id}/`);
    await page.waitForLoadState('networkidle');
    const entry = entries.find((e) => e.id === c.id)!;
    await expect(page.locator('h1')).toHaveText(entry.title);
    await expect(page.locator('#biz-error')).toBeHidden();
    const target =
      c.where === 'result' ? page.locator('#biz-result') : page.locator('.biz-metric-main dd');
    await expect(target).not.toContainText(c.expected);
    await c.change(page);
    await expect(target).toContainText(c.expected);
    await expect(page.locator('#biz-error')).toBeHidden();
  });
}

test('rules tools report fixable input errors', async ({ page }) => {
  await page.goto('./biz/listing-check/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('上架資料', { exact: true }).fill('名稱,售價\n保溫瓶,890');
  await expect(page.getByRole('alert')).toHaveText(
    '第一列要有「商品編號」欄位名稱，請確認標題列。',
  );
  await page.getByRole('button', { name: '恢復預設值' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('regulation tools show their sources and limits', async ({ page }) => {
  await page.goto('./biz/ad-wording-check/');
  await page.getByText('計算方式與限制').click();
  await expect(page.locator('.biz-limits')).toContainText('不是法律意見');
  await expect(page.locator('.biz-limits a', { hasText: '藥事法第 69 條' })).toHaveAttribute(
    'href',
    'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=L0030001&flno=69',
  );
});
