import { expect, test, type Page } from '../helpers/test';

const main = (page: Page) => page.locator('.biz-metric-main dd');
const metric = (page: Page, label: string) =>
  page
    .locator('.biz-metric')
    .filter({ has: page.locator('dt', { hasText: label }) })
    .locator('dd');
const field = (page: Page, label: string) =>
  page.locator('#biz-form').getByLabel(label, { exact: true });

/** Opens a tool and waits until the route module has mounted, so typing is not lost. */
async function open(page: Page, id: string) {
  await page.goto(`./biz/${id}/`, { waitUntil: 'networkidle' });
  await expect(page.locator('#app-view')).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('#app-view')).not.toHaveAttribute('inert', /.*/);
}

test('payroll switches rate tables by month and lists official sources', async ({ page }) => {
  await open(page, 'payroll-insurance');
  await expect(main(page)).toContainText('NT$34,493');
  await expect(page.locator('.biz-notes')).toContainText('還沒公告 2027 年');
  await field(page, '計薪月份').fill('2026-06-01');
  await field(page, '月薪資總額').fill('30000');
  await expect(main(page)).toContainText('NT$28,772');
  await expect(page.locator('.biz-notes')).not.toContainText('還沒公告');
  await page.getByText('支援範圍與限制').click();
  await expect(
    page.locator('#biz-limits a[href="https://www.bli.gov.tw/Files/26671"]'),
  ).toBeVisible();
});

test('overtime pay checks the monthly cap and the relaxed cap', async ({ page }) => {
  await open(page, 'overtime-pay');
  await expect(main(page)).toHaveText('NT$9,000');
  await field(page, '出勤紀錄').fill('平日, 12, 12');
  await expect(metric(page, '計入上限的延長工時')).toHaveText('48 / 46 小時');
  await field(page, '已經工會或勞資會議同意延長上限').check();
  await expect(metric(page, '計入上限的延長工時')).toHaveText('48 / 54 小時');
});

test('annual leave prorates the calendar-year system', async ({ page }) => {
  await open(page, 'annual-leave');
  await expect(main(page)).toHaveText('14 天');
  await field(page, '特休制度').selectOption('calendar');
  await field(page, '到職日').fill('2017-07-01');
  await field(page, '計算基準日').fill('2018-05-01');
  await expect(main(page)).toHaveText('6.5 天');
});

test('shift check reports violations and clears them for a legal week', async ({ page }) => {
  await open(page, 'shift-check');
  await expect(main(page)).toHaveText('2 處');
  await expect(page.locator('table').first()).toContainText('第 34 條');
  await field(page, '班表').fill(
    ['14', '15', '16', '17', '18'].map((d) => `小美, 2026-12-${d}, 09:00, 18:00, 60`).join('\n'),
  );
  await expect(main(page)).toHaveText('0 處');
  await expect(page.locator('.biz-notes')).toContainText('沒有發現');
});

test('ship date skips Lunar New Year 2027', async ({ page }) => {
  await open(page, 'ship-date');
  await expect(main(page)).toHaveText('2026/12/28（一）');
  await field(page, '下單日').fill('2027-02-03');
  await field(page, '備貨工作天').fill('1');
  await expect(main(page)).toHaveText('2027/02/11（四）');
  await expect(page.locator('.biz-notes')).toContainText('5 天國定假日');
});

test('shipping SLA switches between workdays and calendar days', async ({ page }) => {
  await open(page, 'ship-sla');
  await expect(main(page)).toContainText('66.7%');
  await expect(metric(page, '逾期未出貨')).toHaveText('1 筆');
  await field(page, '天數算法').selectOption('calendar');
  await expect(metric(page, '逾期未出貨')).toHaveText('2 筆');
  await expect(metric(page, '今明兩天到期')).toHaveText('1 筆');
});

test('invoice lottery checks built-in and manual winning numbers', async ({ page }) => {
  await open(page, 'invoice-lottery');
  await expect(main(page)).toHaveText('NT$10,005,000');
  await field(page, '期別').selectOption('custom');
  await expect(page.getByRole('alert')).toHaveText('選了自行輸入，請至少填一組中獎號碼。');
  await field(page, '特別獎號碼').fill('12345678');
  await field(page, '發票號碼').fill('AA-12345678\nBB-00000000');
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(main(page)).toHaveText('NT$10,000,000');
});
