import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError } from '../format';
import { annualLeaveDays } from './data';
import { annualLeave } from './leave';

const run = (overrides: Record<string, string> = {}) =>
  annualLeave.compute({ ...defaultValues(annualLeave.fields), ...overrides });

describe('article 38 tiers', () => {
  test.each([
    [5, 0],
    [6, 3],
    [11, 3],
    [12, 7],
    [23, 7],
    [24, 10],
    [36, 14],
    [59, 14],
    [60, 15],
    [119, 15],
    [120, 16],
    [132, 17],
    [288, 30],
    [360, 30],
  ])('%i months of service give %i days', (months, days) => {
    expect(annualLeaveDays(months)).toBe(days);
  });
});

describe('annual leave', () => {
  test('anniversary system: 3 years 5 months gives 14 days', () => {
    const result = run();
    expect(result.metrics.map((m) => m.value)).toEqual([
      '14 天',
      '12 天',
      '2026/07/01（三） – 2027/06/30（三）',
      '3 年 5 個月',
      // 12 days × 36,000 ÷ 30
      'NT$14,400',
    ]);
  });

  test('the six-month boundary', () => {
    const before = run({ hired: '2026-06-20', asOf: '2026-12-19', used: '0' });
    expect(before.metrics[0]?.value).toBe('0 天');
    expect(before.notes?.[0]).toContain('2026/12/20');
    const on = run({ hired: '2026-06-20', asOf: '2026-12-20', used: '0' });
    expect(on.metrics[0]?.value).toBe('3 天');
    expect(on.metrics[2]?.value).toBe('2026/12/20（日） – 2027/06/19（六）');
  });

  test('month-end hire dates clamp to the shorter month', () => {
    const result = run({ hired: '2025-08-31', asOf: '2026-02-28', used: '0' });
    expect(result.metrics[0]?.value).toBe('3 天');
  });

  test('calendar-year system matches the MOL example for a July 1 hire', () => {
    // 2018: 3 days (6 months) + 7 × 184/365 = 6.5; 2019: 7 × 181/365 + 10 × 184/366 = 8.5
    expect(
      run({ hired: '2017-07-01', asOf: '2018-05-01', system: 'calendar', used: '0' }).metrics[0]
        ?.value,
    ).toBe('6.5 天');
    const result = run({ hired: '2017-07-01', asOf: '2019-03-01', system: 'calendar', used: '0' });
    expect(result.metrics[0]?.value).toBe('8.5 天');
    expect(result.metrics[2]?.value).toBe('2019/01/01（二） – 2019/12/31（二）');
    expect(result.tables?.[0]?.rows).toHaveLength(2);
  });

  test('part-time leave converts to hours by weekly hours', () => {
    const result = run({ weeklyHours: '20', payType: 'hourly', pay: '200', used: '0' });
    // 14 days × 8 h × 50% = 56 h; payout 14 × 200 × 4 h
    expect(result.metrics[0]?.value).toBe('14 天（56 小時）');
    expect(result.metrics[4]?.value).toBe('NT$11,200');
  });

  test('daily pay and over-used leave', () => {
    const result = run({ payType: 'daily', pay: '1500', used: '15' });
    expect(result.metrics[1]?.value).toBe('0 天');
    expect(result.metrics[4]?.value).toBe('NT$0');
    expect(result.notes?.join('')).toContain('超過這一期');
  });

  test('rejects a base date before the hire date', () => {
    expect(() => run({ asOf: '2023-01-01' })).toThrow(InputError);
    expect(() => run({ hired: 'abc' })).toThrow('要填日期');
  });
});
