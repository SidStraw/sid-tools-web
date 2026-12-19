import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolResult } from '../format';
import { shiftCheck } from './shift';

const run = (overrides: Record<string, string> = {}) =>
  shiftCheck.compute({ ...defaultValues(shiftCheck.fields), ...overrides });

const findings = (result: ToolResult) =>
  result.tables
    ?.find((t) => t.caption === '檢查結果')
    ?.rows.map((r) => `${r[0]} ${r[1]} ${r[3]}`) ?? [];

const week = (name: string, days: number, from = 21, hours = ['09:00', '18:00', '60']) =>
  Array.from({ length: days }, (_, i) => `${name}, 2026-12-${from + i}, ${hours.join(', ')}`).join(
    '\n',
  );

describe('shift check', () => {
  test('defaults: two violations and four reminders', () => {
    const result = run();
    expect(result.metrics.map((m) => m.value)).toEqual(['2 處', '4 處', '3 人', '82 小時']);
    expect(findings(result)).toEqual([
      '違反 阿哲 第 34 條',
      '違反 小芳 第 35 條',
      '提醒 小美 第 30 條',
      '提醒 小美 第 36 條',
      '提醒 阿哲 第 30、24 條',
      '提醒 小美 第 39 條',
    ]);
  });

  test('a clean five-day week passes', () => {
    const result = run({ shifts: week('小美', 5, 14) });
    expect(result.metrics[0]).toMatchObject({ value: '0 處', tone: 'good' });
    expect(result.metrics[1]?.value).toBe('0 處');
    expect(result.notes?.[0]).toContain('沒有發現');
  });

  test('seven straight days break the weekly rest rule', () => {
    const result = run({ shifts: week('阿哲', 7, 14, ['10:00', '15:00', '30']) });
    expect(findings(result)).toContain('違反 阿哲 第 36 條');
  });

  test('more than 12 hours in a day is a violation', () => {
    const result = run({ shifts: '阿哲, 2026-12-14, 08:00, 22:00, 60' });
    expect(findings(result)).toEqual(['違反 阿哲 第 32 條']);
  });

  test('overnight shifts and the 11-hour gap', () => {
    const result = run({
      shifts: '小芳, 2026-12-14, 22:00, 06:00, 60\n小芳, 2026-12-15, 17:00, 23:00, 30',
    });
    // 22:00 → 06:00 is 7 h of work; next shift 11 h later is allowed
    expect(findings(result)).toEqual([]);
    expect(result.tables?.at(-1)?.rows[0]?.[2]).toBe('22:00–06:00（跨夜）');
    const tight = run({
      shifts: '小芳, 2026-12-14, 22:00, 06:00, 60\n小芳, 2026-12-15, 16:00, 23:00, 30',
    });
    expect(findings(tight)).toEqual(['違反 小芳 第 34 條']);
  });

  test('split shifts on the same day are one workday', () => {
    const result = run({
      shifts:
        '姓名, 日期, 上班, 下班, 休息\n小美, 2026-12-14, 10:00, 14:00, 0\n小美, 2026-12-14, 17:00, 21:00, 0',
    });
    expect(findings(result)).toEqual([]);
    expect(result.metrics[3]?.value).toBe('8 小時');
  });

  test('a lower weekly limit for part-time staff', () => {
    const result = run({ shifts: week('小芳', 4, 14), weeklyHours: '24' });
    expect(findings(result)).toEqual(['提醒 小芳 第 30 條']);
  });

  test('rejects unreadable rows', () => {
    expect(() => run({ shifts: '' })).toThrow(InputError);
    expect(() => run({ shifts: '小美, 2026-12-14, 9點, 18:00' })).toThrow('24 小時制');
    expect(() => run({ shifts: '小美, 12/14, 09:00, 18:00' })).toThrow('日期');
    expect(() => run({ shifts: '小美, 2026-12-14, 09:00, 10:00, 90' })).toThrow('沒有工作時間');
  });
});
