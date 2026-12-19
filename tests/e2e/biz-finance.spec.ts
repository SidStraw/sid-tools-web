import { expect, test } from '@playwright/test';

interface Case {
  id: string;
  /** Main result with default values. */
  before: string;
  /** Field label to change and its new value. */
  label: string;
  value: string;
  /** Main result after the change. */
  after: string;
}

const cases: readonly Case[] = [
  // finance/pricing.ts
  { id: 'shopee-fee', before: 'NT$502', label: '售價', value: '1000', after: 'NT$850' },
  { id: 'platform-compare', before: 'NT$535', label: '售價', value: '500', after: 'NT$60' },
  { id: 'target-price', before: 'NT$579', label: '商品成本', value: '400', after: 'NT$739' },
  { id: 'installment-fee', before: 'NT$4,640', label: '售價', value: '10000', after: 'NT$2,700' },
  { id: 'dynamic-pricing', before: 'NT$656', label: '庫存', value: '200', after: 'NT$704' },
  {
    id: 'subscription-pricing',
    before: '年付',
    label: '年付價格',
    value: '4000',
    after: '月付',
  },
  // finance/promo.ts
  { id: 'coupon-roi', before: '74.0%', label: '增量訂單比例', value: '10', after: '-34.0%' },
  { id: 'promo-stack', before: '-NT$100', label: '商品成本', value: '600', after: 'NT$100' },
  {
    id: 'free-shipping-threshold',
    before: '滿 NT$1,500 免運',
    label: '自付運費的棄單率',
    value: '35',
    after: '全館免運',
  },
  { id: 'points-cost', before: '0.60%', label: '兌換率', value: '80', after: '0.80%' },
  { id: 'line-oa-cost', before: 'NT$6,600', label: '每月群發次數', value: '1', after: 'NT$1,800' },
  // finance/growth.ts
  { id: 'ad-kpi-plan', before: 'NT$25,000', label: '轉換率', value: '1', after: '-NT$12,500' },
  { id: 'kol-roi', before: '-10.4%', label: '毛利率', value: '60', after: '19.4%' },
  { id: 'ltv-cac', before: 'NT$2,880', label: '客單價', value: '1500', after: 'NT$3,600' },
  { id: 'booth-pnl', before: 'NT$39,450', label: '現場成交率', value: '4', after: 'NT$16,350' },
  { id: 'hourly-rate', before: 'NT$481', label: '目標年薪', value: '2080000', after: 'NT$1,000' },
  {
    id: 'cashflow-forecast',
    before: '-NT$100,000',
    label: '每月固定支出',
    value: '250000',
    after: 'NT$460,000',
  },
  // finance/accounting.ts
  {
    id: 'pnl-statement',
    before: 'NT$75,000',
    label: '本月銷貨成本',
    value: '400000',
    after: 'NT$65,000',
  },
  {
    id: 'prepaid-sessions',
    before: 'NT$26,191',
    label: '售出紀錄',
    value: '甲,10堂方案,2026-12-01,0',
    after: 'NT$7,200',
  },
  {
    id: 'business-tax',
    before: 'NT$1,200',
    label: '每月銷售貨物金額',
    value: '250000',
    after: 'NT$9,500',
  },
  {
    id: 'remit-match',
    before: '2 筆',
    label: '訂單清單',
    value: 'A1,甲,100,11111',
    after: '1 筆',
  },
  // finance/logistics.ts
  { id: 'landed-cost', before: 'NT$89,853', label: '匯率', value: '30', after: 'NT$84,606' },
  {
    id: 'cross-border-profit',
    before: '新加坡 NT$167',
    label: '商品成本',
    value: '400',
    after: '新加坡 NT$67',
  },
  {
    id: 'shipping-compare',
    before: 'NT$60（超商店到店）',
    label: '高',
    value: '60',
    after: 'NT$120（郵局包裹）',
  },
  { id: 'fulfillment-capacity', before: '4 天', label: '打包人數', value: '5', after: '3 天' },
  { id: 'stock-planner', before: '330 件', label: '日均銷量', value: '40', after: '659 件' },
];

const startsWith = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

for (const c of cases) {
  test(`${c.id} recalculates when 「${c.label}」 changes`, async ({ page }) => {
    await page.goto(`./biz/${c.id}/`);
    // The main value may be followed by a small note inside the same <dd>.
    const main = page.locator('.biz-metric-main dd');
    await expect(main).toHaveText(startsWith(c.before));
    // The SSG view stays inert until the client mounts the tool.
    await expect(page.locator('[inert]')).toHaveCount(0);
    await page.getByLabel(c.label, { exact: true }).fill(c.value);
    await expect(main).toHaveText(startsWith(c.after));
    await expect(page.locator('#biz-error')).toBeHidden();
  });
}
