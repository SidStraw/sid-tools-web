import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError } from './format';
import { discountProfit, roas } from './finance';

const run = (spec: typeof roas, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('roas', () => {
  test('computes ROAS, break-even and net profit', () => {
    const result = run(roas);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '4.00 倍',
      '2.50 倍',
      'NT$18,000',
      'NT$100',
      '60.0%',
    ]);
    expect(result.metrics[0]?.tone).toBe('good');
  });
  test('flags campaigns below break-even', () => {
    const result = run(roas, { revenue: '60000' });
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.notes?.[0]).toContain('虧錢');
  });
  test('handles zero margin and zero orders', () => {
    const result = run(roas, { margin: '0', orders: '0' });
    expect(result.metrics[1]?.value).toBe('無法打平');
    expect(result.metrics[3]?.value).toBe('—');
  });
  test('rejects zero spend and out-of-range input', () => {
    expect(() => run(roas, { spend: '0' })).toThrow(InputError);
    expect(() => run(roas, { margin: '120' })).toThrow('不能大於 100');
    expect(() => run(roas, { orders: '1.5' })).toThrow('整數');
    expect(() => run(roas, { revenue: '' })).toThrow('請填寫');
    expect(() => run(roas, { revenue: 'abc' })).toThrow('要填數字');
  });
  test('accepts thousands separators', () => {
    expect(run(roas, { spend: '30,000' }).metrics[0]?.value).toBe('4.00 倍');
  });
});

describe('discount profit', () => {
  test('computes per-order profit after a 20% discount', () => {
    // sale 479.2, fees 57.504, fixed 325 → profit 96.696
    const result = run(discountProfit);
    expect(result.metrics[0]?.value).toBe('NT$97');
    expect(result.metrics[2]?.value).toBe('NT$479');
    // break-even 325 / 0.88 = 369.3; max discount 1 - 369.3/599 = 38%
    expect(result.metrics[3]?.value).toBe('NT$369');
    expect(result.metrics[4]?.value).toBe('38% off');
  });
  test('reports when no discount is possible', () => {
    const result = run(discountProfit, { cost: '600' });
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.metrics[4]?.value).toBe('不能打折');
  });
  test('rejects fee rates that consume the whole price', () => {
    expect(() => run(discountProfit, { platform: '98', payment: '2' })).toThrow(InputError);
  });
});

describe('tableCsv', () => {
  test('quotes separators, quotes and newlines', async () => {
    const { tableCsv } = await import('./format');
    const csv = tableCsv({
      caption: 'x',
      headers: ['名稱', '說明'],
      rows: [
        ['a,b', 'say "hi"'],
        ['來源', 'line1\nline2'],
      ],
    });
    expect(csv).toBe('﻿名稱,說明\r\n"a,b","say ""hi"""\r\n來源,"line1\nline2"\r\n');
  });
});
