import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import { promoNewCustomer } from './promo';
import { rfmSegments, segmentOf, singleCustomerView } from './rfm';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const memberRow = (spec: ToolSpec, id: string, overrides: Record<string, string> = {}) =>
  run(spec, overrides)
    .tables?.flatMap((t) => t.rows)
    .find((r) => r[0] === id);

describe('rfm-segments', () => {
  test('quintile scores rank members against each other', () => {
    // C05: 12 days (5 of 9 are older → R 1 + ⌊25/9⌋ = 3), 3 orders (6 fewer → F 4), NT$9,000 (top → M 5).
    expect(memberRow(rfmSegments, 'C05')?.slice(4)).toEqual(['3', '4', '5', '忠實顧客']);
    // C01: 6 days → R 4, 5 orders → F 5, NT$6,150 → M 4.
    expect(memberRow(rfmSegments, 'C01')?.slice(4)).toEqual(['4', '5', '4', '核心顧客']);
    const result = run(rfmSegments);
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual(['1 人', '9 人', 'NT$25,780']);
  });
  test('custom thresholds score by fixed cut points', () => {
    const custom = { method: 'custom' };
    // C03: 145 days passes 30/60/90 → R 2; 1 order → F 1; NT$2,500 ≥ 1,000 and 2,000 → M 3.
    expect(memberRow(rfmSegments, 'C03', custom)?.slice(4)).toEqual(['2', '1', '3', '快要沉睡']);
    expect(memberRow(rfmSegments, 'C01', custom)?.slice(4)).toEqual(['5', '4', '4', '核心顧客']);
  });
  test('segment rules cover every score combination in order', () => {
    expect(segmentOf(1, 1, 1).name).toBe('已流失');
    expect(segmentOf(2, 4, 1).name).toBe('高價值待挽回');
    expect(segmentOf(5, 1, 5).name).toBe('新顧客');
    expect(segmentOf(5, 2, 1).name).toBe('潛力顧客');
    expect(segmentOf(3, 2, 2).name).toBe('需要關注');
    expect(segmentOf(2, 3, 1).name).toBe('有流失風險');
    expect(segmentOf(2, 2, 5).name).toBe('快要沉睡');
    expect(segmentOf(1, 3, 1).name).toBe('沉睡顧客');
    expect(segmentOf(4, 4, 3).name).toBe('忠實顧客');
    expect(segmentOf(4, 4, 4).name).toBe('核心顧客');
    for (let r = 1; r <= 5; r++)
      for (let f = 1; f <= 5; f++)
        for (let m = 1; m <= 5; m++) expect(segmentOf(r, f, m)).toBeDefined();
  });
  test('rejects malformed thresholds', () => {
    expect(() => run(rfmSegments, { method: 'custom', rCuts: '30, 20, 10, 5' })).toThrow(
      '由小到大',
    );
    expect(() => run(rfmSegments, { method: 'custom', fCuts: '1, 2' })).toThrow('要填 4 個');
    expect(() => run(rfmSegments, { orders: '會員,日期\nA,2026-01-01' })).toThrow(
      '找不到「金額」欄',
    );
  });
});

describe('single-customer-view', () => {
  test('merges emails case-insensitively and scores each person', () => {
    const result = run(singleCustomerView);
    // Gaps 15,38,42,42,52,69,97,97 → cycle (42 + 52) ÷ 2 = 47 days.
    expect(result.metrics.map((m) => m.value)).toEqual([
      '6 人',
      'NT$6,864',
      '3 人',
      '47 天',
      '2026-12-05',
    ]);
    // amy: 5 orders, NT$10,400, 278 days → 6.565 a year; CLV 2,080 × 6.565 × 3 × 40% = 16,386.
    expect(memberRow(singleCustomerView, 'amy@example.com')).toEqual([
      'amy@example.com',
      '2026-12-05',
      '5',
      'NT$10,400',
      'NT$16,386',
      '0',
      '忠誠',
      '官網、蝦皮',
    ]);
    // dan: one order 41 days ago; tenure floor 90 days → CLV 990 × 365/90 × 1.2 = 4,818; risk 41 ÷ 141 = 29.
    expect(memberRow(singleCustomerView, 'dan@example.com')?.slice(4, 7)).toEqual([
      'NT$4,818',
      '29',
      '新客',
    ]);
    expect(memberRow(singleCustomerView, 'cathy@example.com')?.slice(5, 7)).toEqual([
      '100',
      '流失',
    ]);
  });
});

describe('promo-new-customer', () => {
  test('compares the campaign cohort with normal new customers', () => {
    const result = run(promoNewCustomer);
    // 90 days: campaign P1, P3 repurchase (2/5 = 40%); normal N1, N2, N3, N5 (4/5 = 80%); N4's repeat was cancelled.
    // Profit: (4,300 × 25% + 2,000 × 45%) ÷ 5 = NT$395.
    expect(result.metrics.slice(0, 4).map((m) => m.value)).toEqual([
      '調整後再辦',
      '0.50 倍',
      'NT$395',
      '5 人',
    ]);
    expect(result.tables?.[0]?.rows[0]).toEqual([
      '週年慶',
      '5',
      '0.0%（5 人）',
      '20.0%（5 人）',
      '40.0%（5 人）',
      'NT$860',
    ]);
    expect(result.notes?.[0]).toContain('只供參考');
  });
  const base = defaultValues(promoNewCustomer.fields).orders!;
  test('recommends repeating a campaign whose customers come back as often', () => {
    const orders = `${base}\nP2,2026-09-01,500,完成\nP4,2026-09-05,500,完成`;
    expect(run(promoNewCustomer, { orders }).metrics[0]?.value).toBe('值得再辦');
  });
  test('advises against a loss-making campaign with poor retention', () => {
    const orders = base.replace('P3,2026-10-20,1100,完成\n', '');
    const result = run(promoNewCustomer, { orders, campaignMargin: '-100' });
    expect(result.metrics[0]?.value).toBe('不建議再辦');
    expect(result.metrics[1]?.value).toBe('0.25 倍');
  });
  test('checks campaign dates', () => {
    expect(() =>
      run(promoNewCustomer, { campaigns: '檔期,開始日,結束日\nA,2026-08-07,2026-08-01' }),
    ).toThrow('結束日早於開始日');
    expect(() => run(promoNewCustomer, { campaigns: '檔期,開始日\nA,2026-08-07' })).toThrow(
      '找不到「結束日」欄',
    );
  });
});
