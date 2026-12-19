import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import {
  competitorCompare,
  conversionFunnel,
  revenueTargetBackcast,
  storeCheckup,
  storeEfficiency,
} from './operations';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('conversion-funnel', () => {
  test('finds the product-to-cart bottleneck and its upside', () => {
    // 700 ÷ 11,000 = 6.36% vs 12% target → 47% gap. Raising it to 12%: 220 × (12% ÷ 6.36%) − 220 = 194.9 orders.
    const result = run(conversionFunnel);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '看商品頁 → 加入購物車',
      '1.10%',
      '195 筆',
      'NT$292,286',
    ]);
    expect(result.notes?.[0]).toBe('「加入購物車」這一步流失最多：93.6%（10,300 人）。');
    expect(result.tables?.[0]?.rows.map((r) => r[5])).toEqual([
      '達標',
      '瓶頸',
      '達標',
      '略低於目標',
    ]);
  });
  test('reports no bottleneck when every gap is under the threshold', () => {
    const result = run(conversionFunnel, { carts: '1320', checkouts: '754', purchases: '415' });
    expect(result.metrics[0]?.value).toBe('沒有明顯瓶頸');
    expect(result.metrics[2]?.value).toBe('—');
  });
  test('stage counts must not grow', () => {
    expect(() => run(conversionFunnel, { checkouts: '800' })).toThrow(
      '「進入結帳」不能多於上一關「加入購物車」',
    );
  });
});

describe('revenue-target-backcast', () => {
  test('back-calculates levers from a 1.51× target', () => {
    // Current 360,000 + 455,000 + 180,000 = 995,000; target 1,500,000 → 1.5075×, cube root 1.1467.
    const result = run(revenueTargetBackcast);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '要多個槓桿一起動',
      '1.51 倍',
      'NT$995,000',
      'NT$505,000',
      '14.7%',
    ]);
    // Shopee alone: (455,000 + 505,000) ÷ 455,000 = 2.11×, the smallest multiple.
    expect(result.tables?.[0]?.rows[0]?.[0]).toBe('蝦皮');
    expect(result.tables?.[0]?.rows[0]?.[6]).toBe('2.11 倍');
  });
  test('reached and out-of-reach targets', () => {
    expect(run(revenueTargetBackcast, { target: '900000' }).metrics[0]?.value).toBe('已經達標');
    const far = run(revenueTargetBackcast, { target: '3000000' });
    expect(far.metrics[0]?.value).toBe('單靠優化很難達成');
    expect(far.notes?.at(-1)).toContain('超過現況兩倍');
  });
  test('reads conversion rates as percents with or without the sign', () => {
    const result = run(revenueTargetBackcast, {
      channels: '通路,月流量,轉換率,客單價\n官網,10000,2,500',
    });
    expect(result.metrics[2]?.value).toBe('NT$100,000');
    expect(() =>
      run(revenueTargetBackcast, { channels: '通路,月流量,轉換率,客單價\n官網,10000,0,500' }),
    ).toThrow('合計是 0');
  });
});

describe('store-efficiency', () => {
  test('computes sales per ping and colours each slot', () => {
    // Weekly 243,000 → monthly 1,053,000 → 35,100 per ping. Fixed 120,000 × 12 ÷ 52 = 27,692 a week.
    const result = run(storeEfficiency);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$35,100／坪',
      'NT$307,267',
      'NT$1,053,000',
      'NT$2,893',
      'NT$1,030',
      '1 個',
    ]);
    // Afternoon: 12,000 × 60% − 2 × 20 × 200 = −800 (red); evening: 12,600 − 12,000 = 600 < 6,593 (yellow).
    expect(result.tables?.[0]?.rows.map((r) => [r[5], r[7]])).toEqual([
      ['NT$28,000', '綠'],
      ['-NT$800', '紅'],
      ['NT$600', '黃'],
      ['NT$70,800', '綠'],
    ]);
  });
  test('rejects zero-hour slots', () => {
    expect(() =>
      run(storeEfficiency, { slots: '時段,每週時數,每週營收,在班人數\n早上,0,100,1' }),
    ).toThrow('要大於 0');
  });
});

describe('store-checkup', () => {
  test('scores the answers out of 100 and lists the weakest areas', () => {
    const result = run(storeCheckup);
    expect(result.metrics[0]?.value).toBe('50 分');
    expect(result.metrics[2]?.value).toBe('內容經營');
    expect(result.notes?.[0]).toContain('每週發一篇商品使用教學');
  });
  test('perfect and empty answers, with advice for physical stores', () => {
    const all = (v: string) =>
      Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`q${i + 1}`, v]));
    const perfect = run(storeCheckup, all('3'));
    expect(perfect.metrics[0]?.value).toBe('100 分');
    expect(perfect.metrics[0]?.note).toBe('優秀');
    const empty = run(storeCheckup, { ...all('0'), type: 'store' });
    expect(empty.metrics[0]?.note).toBe('優先處理');
    expect(empty.notes?.[0]).toContain('招牌');
    expect(empty.notes?.at(-1)).toContain('還沒開始的項目');
  });
});

describe('competitor-compare', () => {
  test('computes share, rank and SWOT against the competitor medians', () => {
    const result = run(competitorCompare);
    // 850 ÷ 7,150 = 11.9%; revenue 339,150 ÷ 2,492,850 = 13.6%.
    expect(result.metrics.map((m) => m.value)).toEqual([
      '11.9%',
      '13.6%',
      '第 4 名',
      '第 2 名',
      '第 3 便宜',
    ]);
    const swot = result.tables?.[1]?.rows;
    expect(swot?.[0]?.[1]).toBe('評分 4.70，競品中位數 4.55');
    expect(swot?.[2]?.[1]).toContain('晨光濾掛');
    expect(swot?.[3]?.[1]).toContain('木子濾掛');
  });
  test('needs your product and at least one competitor', () => {
    expect(() =>
      run(competitorCompare, { products: '名稱,售價,評分,評價數,月銷量\nA,1,4,1,1' }),
    ).toThrow('至少要有你的商品和一個競品');
  });
});
