import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import { abTestResult, abTestSampleSize, sampleSizePerGroup, twoProportionTest } from './ab';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const metric = (spec: ToolSpec, label: string, overrides: Record<string, string> = {}) =>
  run(spec, overrides).metrics.find((m) => m.label === label)?.value;

describe('two-proportion z test', () => {
  test('matches the textbook example of 100/1000 vs 130/1000', () => {
    // p̄ = 0.115, SE = √(0.115 × 0.885 × 0.002) = 0.014267, z = 0.03 / 0.014267 = 2.1027
    const { z, p } = twoProportionTest(100, 1000, 130, 1000);
    expect(z).toBeCloseTo(2.1027, 4);
    expect(p).toBeCloseTo(0.03549, 5);
  });
  test('returns p = 1 when both groups have no variance', () => {
    expect(twoProportionTest(0, 100, 0, 100)).toEqual({ z: 0, p: 1 });
  });
  test('Fleiss sample size reproduces hand calculations', () => {
    // 2.5% → 3.0%, α 0.05, power 80%: (0.45329 + 0.19462)² ÷ 0.005² = 16,791.6
    expect(sampleSizePerGroup(0.025, 0.03, 0.05, 0.8)).toBe(16792);
    expect(sampleSizePerGroup(0.025, 0.03, 0.05, 0.9)).toBe(22479);
    expect(sampleSizePerGroup(0.03, 0.036, 0.05, 0.8)).toBe(13914);
  });
});

describe('ab-test-result', () => {
  test('declares B the winner for 300/10,000 vs 360/10,000', () => {
    const result = run(abTestResult);
    // p̄ = 0.033, SE = 0.0025263, z = 2.375, p = 0.0175
    expect(result.metrics.map((m) => m.value)).toEqual([
      'B 版勝出',
      '0.0175',
      '98.2%',
      '20.0%',
      '0.10% ～ 1.10%',
      'NT$216,000',
    ]);
    expect(result.metrics[0]?.tone).toBe('good');
    expect(result.notes?.some((n) => n.includes('每組約需 13,914 人'))).toBe(true);
  });
  test('reports no significant difference and skips the revenue estimate', () => {
    const result = run(abTestResult, { conversionsB: '310', revenueB: '372000' });
    expect(result.metrics[0]?.value).toBe('差異不顯著');
    expect(result.metrics[1]?.value).toBe('0.6809');
    expect(result.metrics[5]?.value).toBe('—');
  });
  test('names A when the control converts better', () => {
    expect(metric(abTestResult, '結果', { conversionsB: '240' })).toBe('A 版勝出');
  });
  test('a stricter confidence level turns the default result non-significant', () => {
    expect(metric(abTestResult, '結果', { confidence: '99' })).toBe('差異不顯著');
  });
  test('warns about short tests and uneven traffic splits', () => {
    const notes = run(abTestResult, { days: '5', visitorsB: '9000' }).notes ?? [];
    expect(notes.some((n) => n.includes('不到 7 天'))).toBe(true);
    expect(notes.some((n) => n.includes('分流可能有問題'))).toBe(true);
  });
  test('rejects impossible counts', () => {
    expect(() => run(abTestResult, { conversionsA: '20000' })).toThrow(InputError);
    expect(() => run(abTestResult, { visitorsB: '0' })).toThrow('不能小於 1');
  });
});

describe('ab-test-sample-size', () => {
  test('2.5% baseline, 20% lift, 500 visitors a day needs 16,792 per group and 68 days', () => {
    const result = run(abTestSampleSize);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '16,792 人',
      '68 天',
      '33,584 人',
      '3.00%',
    ]);
    expect(result.tables?.[0]?.rows[4]).toEqual(['50%', '3.75%', '3,041', '13 天']);
    expect(result.tables?.[1]?.rows).toHaveLength(3);
  });
  test('higher power and more groups lengthen the test', () => {
    expect(metric(abTestSampleSize, '每組需要的訪客數', { power: '90' })).toBe('22,479 人');
    const result = run(abTestSampleSize, { groups: '3' });
    expect(result.metrics[1]?.value).toBe('101 天');
    expect(result.metrics[1]?.tone).toBe('bad');
    expect(result.notes?.some((n) => n.includes('3 組同時比較'))).toBe(true);
  });
  test('rejects a target conversion rate of 100% or more', () => {
    expect(() => run(abTestSampleSize, { baseline: '60', lift: '100' })).toThrow('超過 100%');
  });
});
