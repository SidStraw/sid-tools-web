import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError } from '../format';
import {
  addMonths,
  addWorkdays,
  formatDay,
  isWorkday,
  parseDay,
  workdaysInMonth,
} from './calendar';
import { latestOrderDay, shipDate, shipSla } from './shipping';

const day = (text: string) => parseDay(text)!;
const ship = (overrides: Record<string, string> = {}) =>
  shipDate.compute({ ...defaultValues(shipDate.fields), ...overrides });
const sla = (overrides: Record<string, string> = {}) =>
  shipSla.compute({ ...defaultValues(shipSla.fields), ...overrides });

describe('calendar', () => {
  test('parses and validates dates', () => {
    expect(formatDay(day('2026/2/3'))).toBe('2026/02/03（二）');
    expect(parseDay('2026-02-30')).toBeNull();
    expect(parseDay('20260203')).toBeNull();
  });
  test('adds months with month-end clamping', () => {
    expect(formatDay(addMonths(day('2024-08-31'), 6))).toBe('2025/02/28（五）');
    expect(formatDay(addMonths(day('2023-08-31'), 6))).toBe('2024/02/29（四）');
  });
  test('off days match the DGPA totals: 120 in 2026, 121 in 2027', () => {
    const offDays = (year: number) => {
      let count = 0;
      for (let d = day(`${year}-01-01`); d <= day(`${year}-12-31`); d++) if (!isWorkday(d)) count++;
      return count;
    };
    expect(offDays(2026)).toBe(120);
    expect(offDays(2027)).toBe(121);
  });
  test('February 2026 has 14 workdays after Lunar New Year and 228', () => {
    expect(workdaysInMonth(2026, 2)).toBe(14);
  });
});

describe('workday counting', () => {
  test('skips the 2027 Lunar New Year holidays', () => {
    const result = addWorkdays(day('2027-02-03'), 1, false);
    expect(formatDay(result.day)).toBe('2027/02/11（四）');
    expect(result.holidaysSkipped).toHaveLength(5);
    expect(result.outside).toBe(false);
  });
  test('zero days on a holiday moves to the next workday', () => {
    expect(formatDay(addWorkdays(day('2026-10-09'), 0, false).day)).toBe('2026/10/12（一）');
    expect(formatDay(addWorkdays(day('2026-10-08'), 0, false).day)).toBe('2026/10/08（四）');
  });
  test('the order day can count as day one', () => {
    expect(formatDay(addWorkdays(day('2026-12-21'), 1, true).day)).toBe('2026/12/21（一）');
    expect(formatDay(addWorkdays(day('2026-12-19'), 1, true).day)).toBe('2026/12/21（一）');
  });
  test('latest order day before Lunar New Year 2027', () => {
    expect(formatDay(latestOrderDay(day('2027-02-10'), 3, false)!)).toBe('2027/01/31（日）');
  });
});

describe('ship date', () => {
  test('defaults skip the Constitution Day holiday', () => {
    const result = ship();
    expect(result.metrics.map((m) => m.value)).toEqual([
      '2026/12/28（一）',
      '6 天',
      '2027/01/31（日）',
    ]);
    expect(result.notes?.[0]).toContain('2026/12/25');
    expect(result.tables?.[0]?.rows[0]).toEqual([
      '2026 年 12 月',
      '22 天',
      '2026/12/25（五） 行憲紀念日',
    ]);
  });
  test('the target date is optional', () => {
    expect(ship({ target: '' }).metrics).toHaveLength(2);
  });
  test('says when the count runs past the holiday data', () => {
    const result = ship({ ordered: '2027-12-29', days: '5' });
    expect(result.metrics[0]?.value).toBe('2028/01/06（四）');
    expect(result.notes?.join('')).toContain('只涵蓋 2026-01-01 到 2027-12-31');
  });
  test('rejects bad input', () => {
    expect(() => ship({ ordered: '' })).toThrow(InputError);
    expect(() => ship({ days: '91' })).toThrow('不能大於 90');
    expect(() => ship({ target: '2027-02-31' })).toThrow('要填日期');
  });
});

describe('shipping SLA', () => {
  test('defaults: one overdue, two due soon, one late', () => {
    const result = sla();
    expect(result.metrics.map((m) => m.value)).toEqual(['66.7%', '1 筆', '2 筆', '2.67 天']);
    expect(result.tables?.[0]?.rows).toEqual([
      ['A1003', '黑貓', '2026/12/18（五）', '逾期 3 天'],
      ['A1005', '新竹物流', '2026/12/22（二）', '明天到期'],
      ['A1006', '郵局', '2026/12/22（二）', '明天到期'],
    ]);
    expect(result.tables?.[1]?.rows).toEqual([
      ['A1002', '新竹物流', '2026/12/18（五）', '晚 3 天出貨'],
    ]);
  });
  test('calendar days and no cutoff', () => {
    const result = sla({ dayType: 'calendar', cutoff: '' });
    // A1002 counts from 12-15 → deadline 12-17; A1006 from 12-18 → 12-20, overdue
    expect(result.metrics[1]?.value).toBe('3 筆');
  });
  test('rejects unreadable rows and times', () => {
    expect(() => sla({ cutoff: '25:00' })).toThrow('截單時間');
    expect(() => sla({ orders: 'A1, 2026-12-01 10:00\nA2, yesterday' })).toThrow('第 2 行');
    expect(() => sla({ orders: '單號, 下單時間' })).toThrow('至少一筆');
    expect(() => sla({ orders: 'A1, 2026-12-01, 12/02' })).toThrow('出貨時間');
  });
});
