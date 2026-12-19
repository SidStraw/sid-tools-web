import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import { churnRisk, cohortRetention, repurchaseCycle } from './retention';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('churn-risk', () => {
  test('scores the sample against a 42.5-day cycle', () => {
    // Gaps 29,30,30,33,41,44,46,49,62,103 → median (41 + 44) ÷ 2 = 42.5 days.
    const result = run(churnRisk);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '1 人',
      '2 人',
      '6 人',
      '42.5 天',
      '2026-12-10',
    ]);
    // C03: 145 days ÷ 42.5 = 3.4; C06: 92 ÷ 42.5 = 2.2; C04: own cycle 44, 86 ÷ 44 = 2.0.
    expect(result.tables?.[0]?.rows.map((r) => [r[0], r[4], r[5]])).toEqual([
      ['C03', '3.4 倍', '高'],
      ['C06', '2.2 倍', '中'],
      ['C04', '2.0 倍', '中'],
    ]);
  });
  test('thresholds and the reference date move members between levels', () => {
    expect(run(churnRisk, { high: '2' }).metrics[0]?.value).toBe('2 人');
    // 30 days later C03 stays high and C04 (116 ÷ 44 = 2.6) is still medium; C06 (122 ÷ 42.5 = 2.9) too.
    const later = run(churnRisk, { asOf: '2027-01-09' });
    expect(later.metrics[4]?.value).toBe('2027-01-09');
    expect(later.metrics[0]?.value).toBe('1 人');
  });
  test('rejects bad thresholds, early reference dates and data without repeat buyers', () => {
    expect(() => run(churnRisk, { high: '1' })).toThrow('要大於');
    expect(() => run(churnRisk, { asOf: '2026-12-01' })).toThrow('不能早於');
    expect(() =>
      run(churnRisk, { orders: '會員,日期,金額\nA,2026-01-01,1\nB,2026-01-02,1' }),
    ).toThrow('沒有人買過兩次以上');
    expect(() => run(churnRisk, { orders: '會員,時間點,金額\nA,2026-01-01,1' })).toThrow(
      '找不到「日期」欄',
    );
    expect(() => run(churnRisk, { orders: '會員,日期,金額\nA,昨天,1' })).toThrow(InputError);
  });
});

describe('cohort-retention', () => {
  test('groups customers by first purchase month', () => {
    const result = run(cohortRetention);
    const rows = result.tables?.[0]?.rows ?? [];
    // July: C01, C02, C03. Aug has C01 and C02 (67%), Sep C01, Oct nobody, Nov C01, Dec C01 and C02.
    expect(rows[0]).toEqual(['2026-07', '3', '67%', '33%', '0%', '33%', '67%']);
    expect(rows[1]).toEqual(['2026-08', '2', '50%', '50%', '50%', '0%', '—']);
    // Weighted month 1: (2 + 1 + 0 + 1 + 0) ÷ 8 = 50%.
    expect(rows.at(-1)?.slice(0, 3)).toEqual(['加權平均', '9', '50%']);
    expect(result.metrics[0]?.value).toBe('50.0%');
    expect(result.metrics[2]?.value).toBe('6 個');
  });
  test('works without an amount column and with a shorter window', () => {
    const result = run(cohortRetention, {
      orders: '顧客,日期\nA,2026-01-05\nA,2026-02-10\nB,2026-01-20\nB,2026-03-01',
      months: '2',
    });
    expect(result.tables?.[0]?.rows[0]).toEqual(['2026-01', '2', '50%', '50%']);
  });
});

describe('repurchase-cycle', () => {
  test('computes per-category medians and push dates', () => {
    const result = run(repurchaseCycle);
    // All 10 gaps: 20,21,21,21,24,28,30,30,32,67 → median 26; push at round(26 × 0.8) = 21.
    expect(result.metrics.map((m) => m.value)).toEqual([
      '26 天',
      '購買後第 21 天',
      '3 人',
      '10 個',
    ]);
    expect(result.tables?.[0]?.rows).toEqual([
      ['保養', '4', '31 天', '30～40.75 天', '第 25 天'],
      ['咖啡', '6', '21 天', '21～23.25 天', '第 17 天'],
    ]);
    const c04 = result.tables?.[1]?.rows.find((r) => r[0] === 'C04');
    expect(c04).toEqual(['C04', '保養', '2026-09-25', '2026-10-20', '2026-10-26', '7 天內']);
  });
  test('without a category column everything shares one cycle', () => {
    const result = run(repurchaseCycle, {
      orders: '會員,日期\nA,2026-01-01\nA,2026-01-11\nB,2026-01-01\nB,2026-01-21',
      lead: '100',
    });
    expect(result.metrics[0]?.value).toBe('15 天');
    expect(result.tables?.[0]?.rows[0]?.[0]).toBe('全部');
  });
});
