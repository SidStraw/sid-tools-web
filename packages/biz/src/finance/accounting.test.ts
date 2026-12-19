import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import { addMonths, businessTax, pnlStatement, prepaidSessions, remitMatch } from './accounting';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const values = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  run(spec, overrides).metrics.map((m) => m.value);
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const iso = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);

describe('pnl statement', () => {
  test('builds the statement and compares with last month', () => {
    // revenue 320,000 + 450,000 + 60,000 = 830,000; last month 750,000
    // gross 830,000 - 390,000 = 440,000 (53.0%)
    // opex 365,000 → operating 75,000 (9.0%); last month 405,000 - 335,500 = 69,500
    expect(values(pnlStatement)).toEqual([
      'NT$75,000',
      '9.0%',
      'NT$830,000',
      '53.0%',
      '9.0%',
      '44.0%',
    ]);
    const result = run(pnlStatement);
    expect(result.metrics[0]?.note).toBe('上月 NT$69,500');
    expect(result.tables?.[0]?.headers).toHaveLength(5);
    const net = result.tables?.[0]?.rows.at(-1);
    // 75,000 - 69,500 = 5,500, 5,500 / 69,500 = 7.9%
    expect(net).toEqual(['稅前淨利', 'NT$75,000', '9.0%', 'NT$69,500', '+NT$5,500（+7.9%）']);
    expect(result.notes).toContain('最大的營業費用是「人事」，占營收 14.5%。');
    expect(result.notes).toContain('「廣告」比上月增加 NT$26,000，是增加最多的費用。');
    // 75,000 / 830,000 = 9.04% vs 69,500 / 750,000 = 9.27%
    expect(result.notes).toContain('營業利益率比上月下降 0.2 個百分點。');
  });
  test('shows only this month without previous revenue and adds other income', () => {
    const result = run(pnlStatement, {
      revenue: '通路,本月,上月\n官網,100000',
      cogs: '40000',
      expenses: '廣告,70000',
      other: '-5000',
    });
    // 100,000 - 40,000 - 70,000 - 5,000 = -15,000
    expect(result.metrics[0]?.value).toBe('-NT$15,000');
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.tables?.[0]?.headers).toEqual(['項目', '本月', '占營收']);
    expect(result.notes?.[0]).toBe('本月稅前虧損 NT$15,000。');
  });
  test('rejects missing or invalid rows', () => {
    expect(() => run(pnlStatement, { revenue: '' })).toThrow('請填寫「各通路營收」');
    expect(() => run(pnlStatement, { revenue: '官網,0' })).toThrow('營收合計要大於 0');
    expect(() => run(pnlStatement, { expenses: '廣告,100\n包材,abc' })).toThrow(
      '第 2 行的「本月」要填數字',
    );
    expect(() => run(pnlStatement, { expenses: ',100' })).toThrow('缺少名稱');
    expect(() => run(pnlStatement, { cogs: '-1' })).toThrow(InputError);
  });
});

describe('prepaid sessions', () => {
  test('adds months and clamps to the month end', () => {
    expect(iso(addMonths(day('2026-08-31'), 6))).toBe('2027-02-28');
    expect(iso(addMonths(day('2027-11-30'), 3))).toBe('2028-02-29');
    expect(iso(addMonths(day('2026-07-05'), 6))).toBe('2027-01-05');
  });
  test('computes unearned amount and expiring customers', () => {
    // 10堂: 7,200 / 11 = 654.55 per session; 20堂: 13,000 / 22 = 590.91
    // remaining: 王 5, 陳 2, 林 12, 張 21, 李 1 (800), 黃 2 (expired 2026-11-10)
    // 7 × 654.55 + 2 × 654.55 + 33 × 590.91 + 800 = 26,190.91
    expect(values(prepaidSessions)).toEqual(['NT$26,191', '43 堂', '3 人', '2 堂', '6 套']);
    const result = run(prepaidSessions);
    // expiring by 2027-01-19: 陳 12-28, 李 01-01, 王 01-05 → 2 × 654.55 + 800 + 5 × 654.55
    expect(result.metrics[2]?.note).toBe('8 堂、NT$5,382');
    expect(result.metrics[3]?.note).toBe('NT$1,309');
    expect(result.tables?.[1]?.rows.map((r) => r[0])).toEqual(['陳美玲', '李志豪', '王小明']);
    expect(result.tables?.[0]?.rows[1]).toEqual([
      '10堂方案',
      'NT$655',
      'NT$355',
      '3 套',
      '9 堂',
      'NT$5,891',
    ]);
  });
  test('treats the expiry day as still usable', () => {
    const result = run(prepaidSessions, { asOf: '2026-12-28' });
    expect(result.tables?.[1]?.rows.map((r) => r[0])).toEqual(['陳美玲', '李志豪', '王小明']);
    const later = run(prepaidSessions, { asOf: '2026-12-29' });
    expect(later.metrics[2]?.value).toBe('2 人');
    expect(later.metrics[3]?.value).toBe('4 堂');
  });
  test('warns when the per-session price is below cost', () => {
    const result = run(prepaidSessions, {
      plans: '方案,售價,堂數,效期,成本\n促銷,1000,5,3,300',
      sales: '甲,促銷,2026-12-01,0',
    });
    expect(result.metrics[0]?.value).toBe('NT$1,000');
    expect(result.notes?.some((n) => n.includes('低於每堂成本'))).toBe(true);
  });
  test('rejects inconsistent records', () => {
    expect(() => run(prepaidSessions, { sales: '甲,不存在,2026-01-01,0' })).toThrow('不在方案清單');
    expect(() => run(prepaidSessions, { sales: '甲,10堂方案,2026-02-30,0' })).toThrow('購買日');
    expect(() => run(prepaidSessions, { sales: '甲,10堂方案,2026-02-01,12' })).toThrow(
      '超過方案的 11 堂',
    );
    expect(() => run(prepaidSessions, { plans: 'A,100,1,1,0\nA,200,2,1,0' })).toThrow('重複');
    expect(() => run(prepaidSessions, { plans: 'A,100,1.5,1,0' })).toThrow('整數');
    expect(() => run(prepaidSessions, { asOf: '' })).toThrow('基準日');
  });
});

describe('business tax', () => {
  test('uses the small business rate below NT$200,000 a month', () => {
    // 150,000 × 1% = 1,500, minus 10% of input tax 3,000 = 1,200; quarterly 3,600
    expect(values(businessTax)).toEqual([
      'NT$1,200',
      'NT$3,600',
      '小規模營業人，稅率 1%',
      '150%',
      '0.80%',
    ]);
    const table = run(businessTax).tables?.[0];
    // general: 150,000 × 5% - 3,000 = 4,500
    expect(table?.rows.at(-1)).toEqual(['應納', 'NT$4,500', 'NT$1,200']);
  });
  test('switches to the general rate at NT$200,000', () => {
    // 250,000 × 5% - 6,000 = 6,500; per two months 13,000
    const result = run(businessTax, { goods: '250000', inputTax: '6000' });
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual([
      'NT$6,500',
      'NT$13,000',
      '一般稅額，稅率 5%',
    ]);
    expect(run(businessTax, { goods: '200000' }).metrics[2]?.value).toBe('一般稅額，稅率 5%');
    expect(run(businessTax, { goods: '199999' }).metrics[2]?.value).toBe('小規模營業人，稅率 1%');
  });
  test('reports excess input tax as a credit', () => {
    const result = run(businessTax, { goods: '250000', inputTax: '20000' });
    expect(result.metrics[0]?.value).toBe('NT$0');
    // 20,000 - 12,500 = 7,500
    expect(result.metrics.at(-1)).toMatchObject({ label: '留抵稅額', value: 'NT$7,500' });
  });
  test('combines goods and services against the threshold', () => {
    const below = run(businessTax, { goods: '80000' });
    expect(below.metrics[0]?.value).toBe('NT$0');
    expect(below.metrics[2]?.value).toBe('未達起徵點，免徵營業稅');
    expect(below.tables).toEqual([]);
    // 60,000 / 100,000 + 20,000 / 50,000 = 100% → taxable: 800 - 300 = 500
    const mixed = run(businessTax, { goods: '60000', services: '20000' });
    expect(mixed.metrics[3]?.value).toBe('100%');
    expect(mixed.metrics[0]?.value).toBe('NT$500');
    expect(run(businessTax, { services: '49999', goods: '0' }).metrics[0]?.value).toBe('NT$0');
  });
  test('honours a chosen method and floors the small business tax at zero', () => {
    const forced = run(businessTax, { type: 'general' });
    expect(forced.metrics[0]?.value).toBe('NT$4,500');
    expect(forced.notes?.some((n) => n.includes('國稅局核定'))).toBe(true);
    expect(run(businessTax, { type: 'small', inputTax: '20000' }).metrics[0]?.value).toBe('NT$0');
    expect(() => run(businessTax, { goods: '-1' })).toThrow(InputError);
    expect(() => run(businessTax, { inputTax: '' })).toThrow('請填寫');
  });
});

describe('remittance matching', () => {
  test('sorts deposits into paid, duplicate, mismatch, amount-only and orphan', () => {
    // A1001/A1002 exact, second 560 is a duplicate, A1003 paid 2,000 of 2,400,
    // 990 without digits matches A1004 by amount, 300 has no order,
    // A1005 + A1006 = 2,250 unpaid
    expect(values(remitMatch)).toEqual(['2 筆', '2 筆', '1 筆', '1 筆', '1 筆', '1 筆', '0 筆']);
    const result = run(remitMatch);
    expect(result.metrics[0]?.note).toBe('NT$2,250');
    expect(result.tables?.[0]?.rows.map((r) => r[3])).toEqual([
      '已付',
      '已付',
      '金額不符',
      '已付（請確認）',
      '未付',
      '未付',
    ]);
    expect(result.tables?.[0]?.rows[2]?.[5]).toBe('少付 NT$400');
    expect(result.tables?.[1]?.rows.map((r) => r[3])).toEqual(['重複匯款', '找不到訂單']);
    expect(result.notes?.[0]).toBe('未付名單：A1005 李志豪、A1006 黃怡君。');
  });
  test('recognises split payments and full account numbers', () => {
    const result = run(remitMatch, {
      orders: '訂單編號\t姓名\t金額\t後五碼\nB1\t甲\t1,000\t0123456789012',
      deposits: '日期\t金額\t帳號\n12/1\t400\t***89012\n12/2\t600\t89012',
    });
    expect(result.tables?.[0]?.rows[0]?.slice(3, 6)).toEqual([
      '分次付清（請確認）',
      'NT$1,000',
      '分 2 次匯入，合計剛好',
    ]);
    expect(result.metrics[0]?.value).toBe('0 筆');
  });
  test('refuses to guess between orders with the same amount', () => {
    const result = run(remitMatch, {
      orders: 'C1,甲,500,\nC2,乙,500,',
      deposits: '12/1,500,',
    });
    expect(result.metrics[6]?.value).toBe('1 筆');
    expect(result.tables?.[0]?.rows.map((r) => r[3])).toEqual(['無法判定', '無法判定']);
    expect(result.tables?.[1]?.rows[0]?.[4]).toBe('可能是 C1、C2');
  });
  test('rejects malformed lists', () => {
    expect(() => run(remitMatch, { orders: '' })).toThrow('請填寫「訂單清單」');
    expect(() => run(remitMatch, { deposits: '' })).toThrow('請填寫「銀行入帳明細」');
    expect(() => run(remitMatch, { orders: 'A1,甲,100\nA1,乙,200' })).toThrow('重複');
    expect(() => run(remitMatch, { deposits: '12/1,abc\n12/2,abc' })).toThrow(
      '第 2 行的「入帳金額」要填數字',
    );
    expect(() => run(remitMatch, { orders: ',甲,100' })).toThrow('缺少訂單編號');
  });
});
