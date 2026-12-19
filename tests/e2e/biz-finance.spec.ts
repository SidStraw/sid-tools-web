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
