import { expect, test, type Page } from '@playwright/test';
import { bizCatalog } from '@sid-tools/biz/catalog';

type Input = { label: string; fill: string } | { label: string; select: string };

interface Case {
  id: string;
  input: Input;
  /** Metric label to read; defaults to the main metric. */
  metric?: string;
  expected: string;
}

const cases: Case[] = [
  { id: 'ab-test-result', input: { label: 'B 組轉換數', fill: '310' }, expected: '差異不顯著' },
  {
    id: 'ab-test-sample-size',
    input: { label: '想偵測的相對提升', fill: '50' },
    expected: '3,041 人',
  },
  {
    id: 'conversion-funnel',
    input: { label: '加入購物車', fill: '1320' },
    expected: '加入購物車 → 進入結帳',
  },
  {
    id: 'meta-adset-diagnosis',
    input: { label: '目標 ROAS', fill: '1' },
    metric: '建議減碼或暫停',
    expected: '1 組',
  },
  {
    id: 'ad-post-engagement',
    input: { label: '廣告報表', fill: '名稱,花費,曝光,互動\nA,100,1000,100\nB,300,1000,50' },
    expected: '1 篇',
  },
  {
    id: 'line-ads-objective',
    input: { label: '目標每位好友成本', fill: '30' },
    expected: '轉換_A',
  },
  {
    id: 'ga4-page-diagnosis',
    input: { label: '高跳出率門檻', fill: '90' },
    metric: '高跳出頁面',
    expected: '0 頁',
  },
  { id: 'ga4-event-plan', input: { label: '網站類型', select: 'lead' }, expected: '4 個' },
  {
    id: 'gsc-quick-wins',
    input: { label: '目標名次', select: '1-3' },
    metric: '目標點閱率',
    expected: '7.50%',
  },
  {
    id: 'gsc-drop-diagnosis',
    input: { label: '排名下滑名次', fill: '6' },
    metric: '最主要的原因',
    expected: '點閱率下滑',
  },
  {
    id: 'ai-visibility-score',
    input: { label: '你的品牌名稱', fill: '晨光咖啡' },
    expected: '75.0%',
  },
  {
    id: 'channel-revenue',
    input: { label: '彙整單位', select: 'week' },
    metric: '2026-11-30 當週 營收',
    expected: 'NT$1,050,000',
  },
  { id: 'weekly-ops-report', input: { label: '本期營收', fill: '400000' }, expected: 'NT$400,000' },
  {
    id: 'revenue-target-backcast',
    input: { label: '目標月營收', fill: '900000' },
    expected: '已經達標',
  },
  {
    id: 'order-time-heatmap',
    input: { label: '訂單資料', fill: '下單時間\n2026/11/03 10:00' },
    expected: '星期二 10:00',
  },
  {
    id: 'order-merge',
    input: { label: '一單多列的金額', select: 'line' },
    metric: '總金額',
    expected: 'NT$7,080',
  },
  { id: 'return-rate', input: { label: '同期銷售數量', fill: '' }, expected: '—' },
  {
    id: 'competitor-compare',
    input: {
      label: '商品資料',
      fill: '名稱,售價,評分,評價數,月銷量\n我們,100,4.5,10,100\n對手,100,4.5,10,300',
    },
    expected: '25.0%',
  },
  { id: 'store-efficiency', input: { label: '坪數', fill: '60' }, expected: 'NT$17,550／坪' },
  { id: 'store-checkup', input: { label: '回購經營', select: '3' }, expected: '57 分' },
  {
    id: 'rfm-segments',
    input: { label: '評分方式', select: 'custom' },
    metric: '分群數',
    expected: '5 群',
  },
  {
    id: 'single-customer-view',
    input: { label: '計算基準日', fill: '2027-06-01' },
    metric: '計算基準日',
    expected: '2027-06-01',
  },
  {
    id: 'cohort-retention',
    input: { label: '追蹤月數', fill: '2' },
    metric: '第 2 個月平均回購率',
    expected: '28.6%',
  },
  { id: 'churn-risk', input: { label: '高風險門檻', fill: '2' }, expected: '2 人' },
  {
    id: 'repurchase-cycle',
    input: { label: '推播時間點', fill: '100' },
    metric: '建議推播時間',
    expected: '購買後第 26 天',
  },
  { id: 'repurchase-uplift', input: { label: '預計提升', fill: '1' }, expected: '-NT$96,000' },
  {
    id: 'promo-new-customer',
    input: { label: '檔期毛利率', fill: '-100' },
    metric: '檔期新客平均每人毛利',
    expected: '-NT$680',
  },
  { id: 'member-kpi', input: { label: '行銷費用', fill: '2400000' }, expected: '0.8 : 1' },
  { id: 'member-health-report', input: { label: '月流失率', fill: '3' }, expected: '96 分' },
  { id: 'customer-score-formulas', input: { label: '年流失率', fill: '60' }, expected: 'NT$2,400' },
  { id: 'loyalty-card-plan', input: { label: '每月訂單數', fill: '2000' }, expected: 'NT$32,000' },
];

/** Waits until the router has mounted the tool, so typed input is not lost to an inert view. */
async function open(page: Page, id: string) {
  await page.goto(`./biz/${id}/`);
  await page.waitForLoadState('networkidle');
  const view = page.locator('#app-view');
  await expect(view).not.toHaveAttribute('aria-busy', 'true');
  await expect(view).not.toHaveAttribute('inert', /.*/);
}

async function apply(page: Page, input: Input) {
  const control = page.locator('#biz-form').getByLabel(input.label, { exact: true });
  if ('select' in input) await control.selectOption(input.select);
  else await control.fill(input.fill);
}

const metricValue = (page: Page, label?: string) =>
  label
    ? page
        .locator('.biz-metric')
        .filter({ has: page.getByText(label, { exact: true }) })
        .locator('dd')
    : page.locator('.biz-metric-main dd');

test('every analytics and CRM catalog entry has an e2e case', () => {
  const ids = bizCatalog.filter((t) => t.module === 'analytics').map((t) => t.id);
  expect(ids).toHaveLength(32);
  const covered = new Set([...cases.map((c) => c.id), 'attribution-models']);
  expect(ids.filter((id) => !covered.has(id))).toEqual([]);
});

for (const c of cases) {
  test(`${c.id} recalculates when an input changes`, async ({ page }) => {
    await open(page, c.id);
    await expect(page.locator('.biz-metric-main')).toBeVisible();
    await apply(page, c.input);
    await expect(metricValue(page, c.metric)).toContainText(c.expected);
    await expect(page.locator('#biz-error')).toBeHidden();
  });
}

test('attribution models react to the lookback window and report missing columns', async ({
  page,
}) => {
  await open(page, 'attribution-models');
  const firstClick = page
    .locator('.biz-table')
    .first()
    .locator('tr', { hasText: 'IG' })
    .locator('td')
    .nth(2);
  await expect(firstClick).toHaveText('NT$800');
  await page.getByLabel('回溯天數', { exact: true }).fill('10');
  await expect(firstClick).toHaveText('NT$2,800');
  await page.getByLabel('接觸點資料', { exact: true }).fill('user_id,channel,value\nU1,FB,100');
  await expect(page.getByRole('alert')).toContainText('找不到「時間」欄');
  await page.getByRole('button', { name: '恢復預設值' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('pasted tab-separated spreadsheet data works in the RFM tool', async ({ page }) => {
  await open(page, 'rfm-segments');
  await page
    .getByLabel('訂單資料', { exact: true })
    .fill('會員\t日期\t金額\nA\t2026/12/01\t"1,200"\nA\t2026/12/08\t800\nB\t115/11/02\t500');
  await expect(metricValue(page, '會員數')).toHaveText('2 人');
  await expect(metricValue(page, '總營收')).toHaveText('NT$2,500');
});
