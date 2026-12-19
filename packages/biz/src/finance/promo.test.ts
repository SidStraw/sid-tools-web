import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import { couponRoi, freeShippingThreshold, lineOaCost, pointsCost, promoStack } from './promo';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const values = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  run(spec, overrides).metrics.map((m) => m.value);

describe('coupon-roi', () => {
  test('computes ROI from incremental gross profit', () => {
    // redeemed 2000 × 15% = 300, discount 150 → cost 45,000
    // incremental 120 × 1300 × 0.45 = 70,200; base 180 × (1300 − 1200) × 0.45 = 8,100
    // net 78,300 − 45,000 = 33,300 → ROI 74.0%
    // break-even orders 300 × (150 − 45) ÷ (1200 × 0.45) = 58.33 → 59 (19.4%)
    // coupon margin (585 − 150) ÷ 1150 = 37.8%
    expect(values(couponRoi)).toEqual(['74.0%', 'NT$33,300', 'NT$45,000', '59 筆', '37.8%']);
    expect(run(couponRoi).metrics[0]?.tone).toBe('good');
  });
  test('flags a losing coupon and scans other discounts', () => {
    // incremental 30 × 585 = 17,550; base 270 × 45 = 12,150 → net −15,300 → −34.0%
    const result = run(couponRoi, { incremental: '10' });
    expect(result.metrics[0]?.value).toBe('-34.0%');
    expect(result.notes?.[0]).toContain('虧錢');
    // fixed 50: cost 15,000, net 63,300, ROI 422.0%, break-even 300 × 5 ÷ 540 = 2.78 → 0.9%
    expect(run(couponRoi).tables?.[0]?.rows[0]).toEqual([
      '折 NT$50',
      'NT$63,300',
      '422.0%',
      '0.9%',
    ]);
  });
  test('supports percent discounts', () => {
    // discount 1300 × 10% = 130, cost 39,000, net 39,300 → 100.8%; break-even 300 × 85 ÷ 540 = 47.2 → 48
    const result = values(couponRoi, { type: 'percent' });
    expect(result[0]).toBe('100.8%');
    expect(result[3]).toBe('48 筆');
  });
  test('reports coupons that can never pay back', () => {
    // break-even 300 × (1000 − 45) ÷ 540 = 530.6 > 300 redeemed
    const result = run(couponRoi, { amount: '1000' });
    expect(result.metrics[3]?.value).toBe('無法回本');
    expect(result.notes?.[0]).toContain('回不了本');
  });
  test('rejects unusable input', () => {
    expect(() => run(couponRoi, { amount: '0' })).toThrow('「折抵金額」要大於 0');
    expect(() => run(couponRoi, { amount: '1300' })).toThrow(InputError);
    expect(() => run(couponRoi, { issued: '0' })).toThrow('都要大於 0');
    expect(() => run(couponRoi, { type: 'percent', percent: '0' })).toThrow('「折扣幅度」要大於 0');
    expect(() => run(couponRoi, { redemption: '120' })).toThrow('不能大於 100');
  });
});

describe('promo-stack', () => {
  test('finds the worst stack and the losing combinations', () => {
    // 6 offers, 新客折 and 滿千折 share a group → 64 − 16 = 48 combinations
    // worst: 9 折 + 滿千折 + 免運 + 購物金 + 滿額贈 → paid 1350 − 150 − 200 = 1000
    // profit 950 − 800 − 20 − 80 − 150 = −100; baseline 1425 − 820 = 605
    // losing: {9 折, 滿千折, 購物金, 滿額贈} −20, {新客折, 9 折, 購物金, 免運, 滿額贈} −52.5, worst −100
    // break-even k = 582.5 ÷ 482.5 → 1500 × 1.20725 = 1,811
    const result = run(promoStack);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '-NT$100',
      'NT$605',
      '3 / 48 種',
      'NT$1,811',
    ]);
    expect(result.metrics[0]?.note).toBe('全館 9 折 + 滿千折 150 + 滿千免運 + 購物金 + 滿額贈');
    expect(result.tables?.[0]?.rows[0]?.[2]).toBe('-NT$100');
  });
  test('suggests the exclusivity pair that lifts the worst case most', () => {
    // separating 購物金 and 滿額贈 leaves {9 折, 滿千折, 購物金, 免運} at 950 − 900 = 50
    const notes = run(promoStack).notes ?? [];
    expect(notes[0]).toContain('48 種可以疊用的組合裡，有 3 種');
    expect(notes[1]).toBe(
      '把「購物金」和「滿額贈」設成不能併用，最壞情況會從 -NT$100 變成 NT$50。',
    );
    expect(notes[2]).toContain('NT$1,811');
  });
  test('switches combining and ordering rules', () => {
    const base = { price: '1000', cost: '0', fee: '0', fixed: '0' };
    // multiply: 1000 × 0.9 × 0.95 = 855; add: 1000 × 0.85 = 850
    const percents = 'A, 折扣, 10\nB, 折扣, 5';
    expect(values(promoStack, { ...base, offers: percents })[0]).toBe('NT$855');
    expect(values(promoStack, { ...base, offers: percents, combine: 'add' })[0]).toBe('NT$850');
    // percent first: 900 − 100 = 800; fixed first: 900 × 0.9 = 810
    const mixed = 'A, 折扣, 10\nB, 折抵, 100';
    expect(values(promoStack, { ...base, offers: mixed })[0]).toBe('NT$800');
    expect(values(promoStack, { ...base, offers: mixed, order: 'fixed-first' })[0]).toBe('NT$810');
  });
  test('applies thresholds on the original or discounted amount', () => {
    const base = { price: '1000', cost: '0', fee: '0', fixed: '0' };
    // 滿千折 needs 1000; after 9 折 the discounted amount is 900, so the stack is skipped
    const offers = 'A, 折扣, 10\nB, 折抵, 100, 1000';
    expect(values(promoStack, { ...base, offers })[0]).toBe('NT$800');
    expect(values(promoStack, { ...base, offers, thresholdBase: 'discounted' })[0]).toBe('NT$900');
  });
  test('reports when every stack stays profitable', () => {
    const result = run(promoStack, { offers: '名稱, 類型, 數值\n小折扣, 折抵, 50' });
    // header row skipped; 1425 − 47.5 − 820 = 557.5 → 1500 − 50 = 1450 × 0.95 = 1377.5 − 820
    expect(result.metrics[0]?.value).toBe('NT$558');
    expect(result.notes?.[0]).toBe('所有可以疊用的組合都還有利潤。');
  });
  test('rejects malformed offers', () => {
    expect(() => run(promoStack, { offers: '' })).toThrow('至少填一筆');
    expect(() => run(promoStack, { offers: 'A, 打折, 10' })).toThrow('第 1 行的類型');
    expect(() => run(promoStack, { offers: 'A, 折扣, 120' })).toThrow('不能大於 100');
    expect(() => run(promoStack, { offers: 'A, 折抵, 10\nB, 折抵, abc' })).toThrow(
      '第 2 行的「數值」要填數字',
    );
    const nine = Array.from({ length: 9 }, (_, i) => `O${i}, 折抵, 10`).join('\n');
    expect(() => run(promoStack, { offers: nine })).toThrow('最多 8 筆');
  });
});

describe('free-shipping-threshold', () => {
  test('picks the threshold with the highest net gross profit', () => {
    // threshold 1500: 2250 bucket free 300 × 900 − 24,000 = 246,000
    // 1250 bucket: top-up 0.5 × (1 − 250/1250) = 0.4 → 300 orders → 300 × 600 − 24,000 = 156,000;
    //   rest 450 × (1 − 0.25 × 0.64) × 500 = 189,000
    // 800 bucket: top-up 0.0625 → 65.625 → 39,375 − 5,250 = 34,125; rest 984.375 × 0.75 × 320 = 236,250
    // 300 bucket: no top-up; abandon 0.25 × 2.5 → 337.5 × 120 = 40,500 → total 901,875
    // all free 1,089,000 − 240,000 = 849,000; none 843,750; break-even 80 ÷ (907.5 × 0.4) = 22.0%
    expect(values(freeShippingThreshold)).toEqual([
      '滿 NT$1,500 免運',
      'NT$901,875',
      'NT$849,000',
      'NT$843,750',
      '22.0%',
    ]);
    const notes = run(freeShippingThreshold).notes ?? [];
    expect(notes[1]).toContain('NT$250～NT$700');
  });
  test('prefers free shipping for everyone when abandonment is high', () => {
    // abandon 35%: threshold 1000 → 837,000 < all free 849,000
    expect(values(freeShippingThreshold, { abandon: '35' })[0]).toBe('全館免運');
  });
  test('prefers no free shipping when nobody abandons', () => {
    const result = run(freeShippingThreshold, { abandon: '0', topUp: '0' });
    // no abandonment: everyone keeps buying, so paying shipping only loses money
    expect(result.metrics[0]?.value).toBe('不給免運');
    expect(result.notes?.at(-1)).toContain('不給免運');
  });
  test('validates the distribution', () => {
    expect(() => run(freeShippingThreshold, { buckets: '0, 600, 50\n600, 1000, 40' })).toThrow(
      '合計是 90%',
    );
    expect(() => run(freeShippingThreshold, { buckets: '600, 500, 100' })).toThrow(
      '上限要大於下限',
    );
    expect(() => run(freeShippingThreshold, { buckets: '' })).toThrow('至少填一段');
    expect(() => run(freeShippingThreshold, { orders: '0' })).toThrow('不能小於 1');
  });
});

describe('points-cost', () => {
  test('computes effective discount and liability', () => {
    // member revenue 12,000,000 × 70% = 8,400,000 → 84,000 points
    // rebate 1 ÷ 100 = 1%, effective 1% × 60% = 0.60%, liability 50,400
    // share of gross profit 50,400 ÷ 5,400,000 = 0.93%
    expect(values(pointsCost)).toEqual(['0.60%', '84,000 點', 'NT$50,400', 'NT$50,400', '0.93%']);
    // lift 50,400 ÷ (0.45 − 0.006) = 113,513.5
    expect(run(pointsCost).notes?.[0]).toContain('NT$113,514');
  });
  test('compares three rebate levels', () => {
    const rows = run(pointsCost).tables?.[0]?.rows ?? [];
    expect(rows.map((r) => r[3])).toEqual(['NT$25,200', 'NT$50,400', 'NT$100,800']);
  });
  test('values goods redemption at cost', () => {
    // 50,400 × (1 − 0.45) = 27,720
    expect(values(pointsCost, { mode: 'goods' })[3]).toBe('NT$27,720');
    expect(values(pointsCost, { redemption: '80' })[0]).toBe('0.80%');
  });
  test('warns when the rebate reaches the margin', () => {
    const result = run(pointsCost, { spendPerPoint: '1' });
    expect(result.notes?.[0]).toContain('已經達到毛利率');
    expect(result.metrics[4]?.tone).toBe('bad');
    expect(result.tables?.[0]?.rows[1]?.[5]).toBe('無法補回');
  });
  test('rejects invalid input', () => {
    expect(() => run(pointsCost, { spendPerPoint: '0' })).toThrow('不能小於 0.01');
    expect(() => run(pointsCost, { redemption: '' })).toThrow('請填寫');
  });
});

describe('line-oa-cost', () => {
  test('prices the cheapest plan and compares full and segmented sends', () => {
    // 8,000 × 4 = 32,000 messages → high plan 1,400 + 26,000 × 0.2 = 6,600
    // full: 12,800 × 0.0006 + 19,200 × 0.0006 × 0.3 = 11.136 orders → 13,363.2 × 0.4 − 6,600 = −1,254.7
    // segmented: 12,800 → 1,400 + 6,800 × 0.2 = 2,760; 7.68 orders → 3,686.4 − 2,760 = 926.4
    // 20 orders ÷ 0.0006 = 33,334 messages → 1,400 + 27,334 × 0.2 = 6,866.8
    expect(values(lineOaCost)).toEqual([
      'NT$6,600',
      '32,000 則',
      '-NT$1,255',
      'NT$926',
      '33,334 則',
    ]);
    const result = run(lineOaCost);
    expect(result.metrics[4]?.note).toBe('費用 NT$6,867，每筆 NT$343');
    expect(result.notes?.[0]).toBe('分眾發送每月淨利多 NT$2,181。');
    expect(result.notes?.[1]).toContain('低於損益兩平的 2.50 倍');
  });
  test('uses the tiered add-on price and lighter plans', () => {
    // 8,000 → 1,400 + 2,000 × 0.2 = 1,800
    expect(values(lineOaCost, { sends: '1' })[0]).toBe('NT$1,800');
    // 2,000 messages fit the mid plan
    expect(run(lineOaCost, { friends: '2000', sends: '1' }).metrics[0]?.note).toBe(
      '中用量方案，未稅',
    );
    // 200 messages fit the free plan
    expect(values(lineOaCost, { friends: '100', sends: '2' })[0]).toBe('NT$0');
    // 100,000 → 1,400 + 50,000 × 0.2 + 44,000 × 0.15 = 18,000
    expect(values(lineOaCost, { friends: '100000', sends: '1' })[0]).toBe('NT$18,000');
  });
  test('lists every plan for the full send volume', () => {
    const rows = run(lineOaCost).tables?.[1]?.rows ?? [];
    expect(rows.map((r) => r[4])).toEqual(['超過上限', '超過上限', 'NT$6,600']);
  });
  test('handles zero rates and invalid input', () => {
    expect(values(lineOaCost, { ctr: '0' })[4]).toBe('—');
    expect(() => run(lineOaCost, { segment: '0' })).toThrow('不能小於 1');
    expect(() => run(lineOaCost, { friends: '1.5' })).toThrow('整數');
  });
});
