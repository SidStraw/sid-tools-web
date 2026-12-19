import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import {
  applyEnding,
  dynamicPricing,
  installmentFee,
  platformCompare,
  shopeeFee,
  subscriptionPricing,
  targetPrice,
} from './pricing';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const values = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  run(spec, overrides).metrics.map((m) => m.value);

describe('shopee fee', () => {
  test('computes fees, net and target price with defaults', () => {
    // 590 × 6% = 35.4 → 35; 590 × 2.5% = 14.75 → 15; 590 × 6.5% = 38.35 → 38; total 88
    // net 590 − 88 = 502; profit 502 − 250 − 15 = 237; margin 237 / 590 = 40.2%
    // target price (250 + 15) / (1 − 0.06 − 0.065 − 0.025 − 0.2) = 265 / 0.65 = 407.7
    expect(values(shopeeFee)).toEqual(['NT$502', 'NT$237', '40.2%', 'NT$88', 'NT$408']);
    const rows = run(shopeeFee).tables?.[0]?.rows;
    expect(rows?.[0]).toEqual(['成交手續費', '6%', 'NT$590', 'NT$35']);
    expect(rows?.[1]).toEqual(['金流與系統處理費', '2.5%', 'NT$590', 'NT$15']);
  });
  test('charges the payment fee on buyer-paid shipping too', () => {
    // payment (1000 + 60) × 2.5% = 26.5 → 27; 60 + 27 + 65 = 152; net 848
    const result = run(shopeeFee, { price: '1000', shipping: '60' });
    expect(result.metrics[0]?.value).toBe('NT$848');
    // target price (265 + 0.025 × 60) / 0.65 = 266.5 / 0.65 = 410
    expect(result.metrics[4]?.value).toBe('NT$410');
  });
  test('caps the commission base at NT$35,000 per item', () => {
    // commission 35,000 × 6% = 2,100; payment 40,000 × 2.5% = 1,000; program 2,600 → 5,700
    const result = run(shopeeFee, { price: '40000' });
    expect(result.metrics[3]?.value).toBe('NT$5,700');
    expect(result.notes?.join('')).toContain('上限');
  });
  test('flags losses and unreachable targets', () => {
    const loss = run(shopeeFee, { price: '200' });
    // fees 12 + 5 + 13 = 30; profit 200 − 30 − 265 = −95
    expect(loss.metrics[1]).toMatchObject({ value: '-NT$95', tone: 'bad' });
    expect(loss.notes?.[0]).toContain('虧');
    expect(run(shopeeFee, { target: '85' }).metrics[4]?.value).toBe('無法達到');
  });
  test('rejects zero price and fee rates of 100%', () => {
    expect(() => run(shopeeFee, { price: '0' })).toThrow(InputError);
    expect(() => run(shopeeFee, { commission: '90', payment: '10' })).toThrow('100%');
    expect(() => run(shopeeFee, { payment: '120' })).toThrow('不能大於 100');
  });
});

describe('platform compare', () => {
  test('ranks platforms by profit', () => {
    // 官網: fees 1000 × 4.89% + 1 = 49.9; profit 1000 − 49.9 − 415 = 535.1
    // 酷澎: 145 → 440; 蝦皮: 150 → 435; gap 535.1 − 435 = 100.1
    expect(values(platformCompare)).toEqual(['NT$535', '53.5%', 'NT$100', '3 個']);
    const rows = run(platformCompare).tables?.[0]?.rows;
    expect(rows?.map((r) => r[0]?.slice(0, 2))).toEqual(['官網', '酷澎', '蝦皮']);
    // 蝦皮 floor 415 / 0.85 = 488.2; match best (535.1 + 415) / 0.85 = 1117.8
    expect(rows?.[2]?.slice(6)).toEqual(['NT$488', 'NT$1,118']);
  });
  test('uses a per-platform price and skips the header line', () => {
    const result = run(platformCompare, {
      platforms: '平台,費率,固定費,售價\nA,10,0\nB,10,0,1200',
    });
    // A: 1000 − 100 − 415 = 485; B: 1200 − 120 − 415 = 665
    expect(result.metrics[0]).toMatchObject({ value: 'NT$665', note: 'B' });
    expect(result.metrics[2]?.value).toBe('NT$180');
  });
  test('reports losing platforms', () => {
    const result = run(platformCompare, { price: '450' });
    // 蝦皮 450 × 0.85 − 415 = −32.5
    expect(result.notes?.some((n) => n.includes('虧') && n.includes('NT$488'))).toBe(true);
  });
  test('rejects empty lists and bad rates', () => {
    expect(() => run(platformCompare, { platforms: '' })).toThrow('至少要填一個平台');
    expect(() => run(platformCompare, { platforms: 'A,100' })).toThrow('第 1 行');
    expect(() => run(platformCompare, { platforms: 'A,10\nB,abc' })).toThrow(
      '第 2 行的「費率合計」要填數字',
    );
    expect(() => run(platformCompare, { price: '0' })).toThrow(InputError);
  });
});

describe('target price', () => {
  test('applies price endings', () => {
    expect(applyEnding(571.43, '9')).toBe(579);
    expect(applyEnding(579, '9')).toBe(579);
    expect(applyEnding(571.43, '0')).toBe(580);
    expect(applyEnding(571.43, '90')).toBe(590);
    expect(applyEnding(571.43, '99')).toBe(599);
    expect(applyEnding(571.43, 'none')).toBe(572);
  });
  test('reverses price from cost, fee and target margin', () => {
    // raw 360 / (1 − 0.12 − 0.25) = 571.4 → 579; profit 579 × 0.88 − 360 = 149.5
    // break-even 360 / 0.88 = 409.1; max discount 1 − 409.1 / 579 = 29%
    expect(values(targetPrice)).toEqual([
      'NT$579',
      'NT$150',
      '25.8%',
      'NT$409',
      '29% off',
      '-NT$220',
    ]);
    // 30% off: 405.3 × 0.88 − 360 = −3.3
    expect(run(targetPrice).tables?.[0]?.rows[5]).toEqual(['30% off', 'NT$405', '-NT$3', '-0.8%']);
    expect(run(targetPrice).notes?.[0]).toContain('漲價空間');
  });
  test('warns when priced above competitors', () => {
    // raw 460 / 0.63 = 730.2 → 739, 7.5% below 799
    expect(run(targetPrice, { cost: '400' }).metrics[0]?.value).toBe('NT$739');
    const high = run(targetPrice, { cost: '600', competitor: '700' });
    // raw 660 / 0.63 = 1047.6 → 1049; break-even 750 > 700
    expect(high.metrics[0]?.value).toBe('NT$1,049');
    expect(high.notes?.join('')).toContain('比競品高');
    expect(high.notes?.join('')).toContain('會賠錢');
  });
  test('omits the competitor gap when none is given', () => {
    expect(run(targetPrice, { competitor: '0' }).metrics).toHaveLength(5);
  });
  test('rejects impossible targets', () => {
    expect(() => run(targetPrice, { fee: '50', target: '50' })).toThrow('低於 100%');
    expect(() => run(targetPrice, { cost: '0', other: '0' })).toThrow(InputError);
    expect(() => run(targetPrice, { target: '100' })).toThrow('不能大於 99');
  });
});

describe('installment fee', () => {
  test('merchant absorbs the fee', () => {
    // 3 期: fee 12,000 × 3% = 360; profit 11,640 − 7,000 = 4,640; extra 100 × 360 / 4,640 = 7.8 → 8
    // 24 期: fee 1,200; net 10,800; 500 per installment
    expect(values(installmentFee)).toEqual(['NT$4,640', 'NT$5,000', 'NT$10,800', 'NT$500']);
    const rows = run(installmentFee).tables?.[0]?.rows;
    expect(rows?.[0]?.at(-1)).toBe('8 筆');
    // 24 期 extra 100 × 1,200 / 3,800 = 31.6 → 32
    expect(rows?.[3]?.at(-1)).toBe('32 筆');
    expect(run(installmentFee).notes?.[0]).toContain('NT$840');
  });
  test('customer pays a grossed-up total', () => {
    // 3 期: 12,000 / 0.97 = 12,371.1; merchant keeps 12,000 on every term
    const result = run(installmentFee, { bearer: 'customer' });
    expect(result.metrics[0]).toMatchObject({ value: 'NT$5,000' });
    expect(result.metrics[0]?.note).toContain('3 期');
    expect(result.tables?.[0]?.rows[0]?.slice(2, 3)).toEqual(['NT$12,371']);
    expect(result.tables?.[0]?.rows[0]?.at(-1)).toBe('0 筆');
    // 24 期: 12,000 / 0.9 = 13,333.3, 11.1% above list
    expect(result.notes?.join('')).toContain('NT$1,333');
  });
  test('splitting the fee halves the surcharge', () => {
    // 3 期: total 12,000 / 0.985 = 12,182.7; fee 365.5; net 11,817.3
    expect(run(installmentFee, { bearer: 'split' }).metrics[0]?.value).toBe('NT$4,817');
  });
  test('flags terms that lose money', () => {
    const result = run(installmentFee, { cost: '11000' });
    // 24 期 net 10,800 < 11,000; 3 期 still positive 640
    expect(result.metrics[0]?.value).toBe('NT$640');
    expect(result.notes?.[0]).toContain('24 期');
    expect(run(installmentFee, { cost: '13000' }).metrics[0]?.value).toBe('每期都虧錢');
  });
  test('rejects bad input', () => {
    expect(() => run(installmentFee, { price: '0' })).toThrow(InputError);
    expect(() => run(installmentFee, { rate12: '60' })).toThrow('不能大於 50');
  });
});

describe('dynamic pricing', () => {
  test('steps down when stock lasts longer than the target', () => {
    // 600 / (100 / 7) = 42 days > 30 × 1.2; 690 vs 650 is +6.2% → extra −2%
    // 690 × 0.95 = 655.5 → 656; × 0.92 = 634.8 → 635; × 0.89 = 614.1 → 614
    expect(values(dynamicPricing)).toEqual(['NT$656', 'NT$614', 'NT$572', '42 天', '+6.2%']);
    expect(run(dynamicPricing).tables?.[0]?.rows[1]?.[2]).toBe('NT$635');
  });
  test('steps up when stock sells out early', () => {
    // 200 / (100 / 7) = 14 days < 24; 690 × 1.02 = 703.8 → 704; × 1.06 = 731.4
    expect(values(dynamicPricing, { stock: '200' }).slice(0, 2)).toEqual(['NT$704', 'NT$731']);
  });
  test('holds the price near the target', () => {
    // 400 / (100 / 7) = 28 days, within 24–36
    expect(values(dynamicPricing, { stock: '400' }).slice(0, 2)).toEqual(['NT$690', 'NT$690']);
  });
  test('never drops below the margin floor', () => {
    // floor 400 / 0.7 = 571.4 → 572; 600 × 0.97 = 582, × 0.94 = 564 → 572
    const result = run(dynamicPricing, { price: '600', competitor: '0' });
    expect(result.tables?.[0]?.rows.map((r) => r[2])).toEqual(['NT$582', 'NT$572', 'NT$572']);
    expect(result.notes?.join('')).toContain('毛利下限');
  });
  test('treats zero weekly sales as unsellable stock', () => {
    const result = run(dynamicPricing, { weekly: '0' });
    expect(result.metrics[3]?.value).toBe('賣不完');
    expect(result.metrics[0]?.value).toBe('NT$656');
  });
  test('rejects bad input', () => {
    expect(() => run(dynamicPricing, { price: '0' })).toThrow(InputError);
    expect(() => run(dynamicPricing, { days: '0' })).toThrow('不能小於 1');
    expect(() => run(dynamicPricing, { stock: '1.5' })).toThrow('整數');
  });
});

describe('subscription pricing', () => {
  test('compares monthly, quarterly and annual plans', () => {
    // monthly: 349 × Σ0.92^t (t = 0..11) = 349 × 7.904 = 2,758.5 − 600 = 2,158.5
    // quarterly: 840 × (1 + 0.92³ + 0.92⁶ + 0.92⁹) = 840 × 2.857 = 2,400 − 600 = 1,800
    // annual: 6,990 − 4,200 − 600 = 2,190
    // parity discount 1 − (4,200 + 2,758.5) / 8,388 = 17.0%; floor 1 − 4,200 / 8,388 = 49.9%
    expect(values(subscriptionPricing)).toEqual(['年付', '第 2 個月', '17.0%', '49.9%', '36.8%']);
    const rows = run(subscriptionPricing).tables?.[0]?.rows;
    expect(rows?.map((r) => r.at(-1))).toEqual(['NT$2,159', 'NT$1,800', 'NT$2,190']);
    expect(run(subscriptionPricing).notes?.[0]).toContain('不會少賺');
  });
  test('switches the best plan when the annual discount is too deep', () => {
    const result = run(subscriptionPricing, { annual: '4000' });
    expect(result.metrics[0]?.value).toBe('月付');
    expect(result.notes?.[0]).toContain('少賺');
  });
  test('handles zero churn and plans that are not offered', () => {
    // no churn: monthly 349 × 12 − 600 = 3,588 > annual 2,190
    const result = run(subscriptionPricing, { churn: '0', quarterly: '0', annual: '0' });
    expect(result.metrics[0]).toMatchObject({ value: '月付', note: '每位訂戶 NT$3,588' });
    expect(result.tables?.[0]?.rows).toHaveLength(1);
  });
  test('reports plans that never break even', () => {
    const result = run(subscriptionPricing, { monthly: '300' });
    expect(result.metrics[1]?.value).toBe('超過 12 個月');
    expect(result.notes?.join('')).toContain('越久虧越多');
  });
  test('rejects bad input', () => {
    expect(() => run(subscriptionPricing, { monthly: '0' })).toThrow(InputError);
    expect(() => run(subscriptionPricing, { churn: '100' })).toThrow('不能大於 99');
  });
});
