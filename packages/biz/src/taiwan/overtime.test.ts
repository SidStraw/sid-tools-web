import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError } from '../format';
import { overtimeForDay, overtimePay } from './overtime';

const run = (overrides: Record<string, string> = {}) =>
  overtimePay.compute({ ...defaultValues(overtimePay.fields), ...overrides });

describe('overtime bands', () => {
  // hourly 150 (36,000 ÷ 30 ÷ 8)
  test('weekday: hours 9–10 at 4/3, 11–12 at 5/3', () => {
    expect(overtimeForDay('weekday', 8, 150, true).pay).toBe(0);
    expect(overtimeForDay('weekday', 10, 150, true).pay).toBeCloseTo(400);
    expect(overtimeForDay('weekday', 12, 150, true).pay).toBeCloseTo(900);
  });
  test('rest day: 4/3, 5/3, then 8/3 from the ninth hour', () => {
    expect(overtimeForDay('rest', 2, 150, true).pay).toBeCloseTo(400);
    expect(overtimeForDay('rest', 8, 150, true).pay).toBeCloseTo(1900);
    expect(overtimeForDay('rest', 12, 150, true)).toMatchObject({ capHours: 12 });
    expect(overtimeForDay('rest', 12, 150, true).pay).toBeCloseTo(3500);
  });
  test('holiday: monthly pay adds a full day, hourly pay adds hours worked', () => {
    expect(overtimeForDay('holiday', 4, 150, true).pay).toBeCloseTo(1200);
    expect(overtimeForDay('holiday', 4, 200, false).pay).toBeCloseTo(800);
    const long = overtimeForDay('holiday', 10, 150, true);
    expect(long.pay).toBeCloseTo(1600);
    expect(long.capHours).toBe(2);
  });
});

describe('overtime pay', () => {
  test('defaults: 8 weekday, 2 rest-day and 1 holiday shift', () => {
    // 8 × 400 + 2 × 2,300 + 1,200
    const result = run();
    expect(result.metrics.map((m) => m.value)).toEqual(['NT$9,000', '34 / 46 小時', '150 元']);
    expect(result.metrics[1]?.tone).toBe('good');
    expect(result.tables?.[0]?.rows[1]?.[3]).toBe('2 小時 × 4/3 + 6 小時 × 5/3 + 1 小時 × 8/3');
  });

  test('flags the monthly cap and the relaxed 54-hour cap', () => {
    const over = run({ rows: '平日, 12, 12' });
    expect(over.metrics[1]).toMatchObject({ value: '48 / 46 小時', tone: 'bad' });
    const relaxed = run({ rows: '平日, 12, 12', extended: 'true' });
    expect(relaxed.metrics[1]).toMatchObject({ value: '48 / 54 小時', tone: 'good' });
    expect(relaxed.notes?.join('')).toContain('138');
  });

  test('hourly workers and days over 12 hours', () => {
    const result = run({ payType: 'hourly', pay: '200', rows: '平日, 13, 1' });
    // 2 × 200 × 4/3 + 2 × 200 × 5/3 + 1 × 200 × 5/3
    expect(result.metrics[0]?.value).toBe('NT$1,533');
    expect(result.notes?.[0]).toContain('12 小時的上限');
  });

  test('accepts annual leave rows and a missing day count', () => {
    expect(run({ rows: '特休, 8' }).metrics[0]?.value).toBe('NT$1,200');
  });

  test('rejects rows it cannot read', () => {
    expect(() => run({ rows: '' })).toThrow(InputError);
    expect(() => run({ rows: '例假, 8, 1' })).toThrow('日別');
    expect(() => run({ rows: '平日, abc, 1' })).toThrow('工作時數');
    expect(() => run({ rows: '平日, 10, 0' })).toThrow('天數');
  });
});
