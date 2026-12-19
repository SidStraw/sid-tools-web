import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import {
  customerScoreFormulas,
  loyaltyCardPlan,
  memberHealthReport,
  memberKpi,
  repurchaseUplift,
} from './member';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('repurchase-uplift', () => {
  test('5,000 members, 3 points, 2 repeats, NT$1,200, 45% margin, NT$150,000 cost', () => {
    // Per point: 5,000 × 1% × 2 × 1,200 = 120,000 revenue, × 45% = 54,000 profit.
    const result = run(repurchaseUplift);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$12,000',
      '8.0%',
      '2.78 個百分點',
      'NT$120,000',
      'NT$54,000',
      'NT$360,000',
    ]);
  });
  test('flags loss-making plans and zero margin', () => {
    const loss = run(repurchaseUplift, { uplift: '1' });
    expect(loss.metrics[0]?.value).toBe('-NT$96,000');
    expect(loss.metrics[0]?.tone).toBe('bad');
    expect(run(repurchaseUplift, { margin: '0' }).metrics[2]?.value).toBe('無法打平');
    expect(() => run(repurchaseUplift, { rate: '99', uplift: '2' })).toThrow('不能超過 100%');
  });
});

describe('loyalty-card-plan', () => {
  test('designs three tiers from AOV, margin and cycle', () => {
    const result = run(loyaltyCardPlan);
    // 800 ÷ 100 = 8 points per order; monthly 1,000 × 800 × 5% × 40% = 16,000.
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$16,000',
      'NT$192,000',
      '8 點',
      '450 天',
      '15.0%',
    ]);
    expect(result.tables?.[0]?.rows.map((r) => r.slice(2, 7))).toEqual([
      ['24 點', 'NT$2,400', 'NT$120', 'NT$120', '10.0%'],
      ['48 點', 'NT$4,800', 'NT$288', 'NT$288', '12.0%'],
      ['80 點', 'NT$8,000', 'NT$600', 'NT$600', '15.0%'],
    ]);
  });
  test('gift rewards cost the product cost only', () => {
    const result = run(loyaltyCardPlan, { reward: 'gift' });
    expect(result.metrics[0]?.value).toBe('NT$8,000');
    expect(result.tables?.[0]?.rows[0]?.[5]).toBe('NT$60');
  });
  test('warns when rewards exceed gross profit and rejects unreachable points', () => {
    const result = run(loyaltyCardPlan, { rate: '40' });
    expect(result.metrics[4]?.tone).toBe('bad');
    expect(() => run(loyaltyCardPlan, { unit: '1000' })).toThrow('不能大於平均客單價');
  });
});

describe('member-kpi', () => {
  test('computes the standard member metrics', () => {
    // AOV 420, repeat 28%, CAC 300, active 30%, 6 orders a year, LTV 6,300, gross 2,520 → 8.4.
    const result = run(memberKpi);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '8.4 : 1',
      '28.0%',
      '30.0%',
      'NT$420',
      'NT$300',
      'NT$6,300',
      '13.3%',
    ]);
    expect(result.metrics[1]?.tone).toBe('warn');
    expect(result.notes?.[0]).toContain('回購率比目標低 2 個百分點');
  });
  test('flags acquisition that loses money', () => {
    const result = run(memberKpi, { marketing: '2400000' });
    expect(result.metrics[0]?.value).toBe('0.8 : 1');
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.notes?.[0]).toContain('LTV:CAC 只有 0.8 倍');
  });
  test('rejects inconsistent counts', () => {
    expect(() => run(memberKpi, { repeat: '3000' })).toThrow('不能大於「購買人數」');
    expect(() => run(memberKpi, { active: '7000' })).toThrow('不能大於「會員總數」');
  });
});

describe('member-health-report', () => {
  test('scores four KPIs against the warning lines', () => {
    // Active 25/30 × 25 = 20.83, churn 5/6 × 25 = 20.83, repeat 25, LTV:CAC 25 → 92.
    const result = run(memberHealthReport);
    expect(result.metrics.map((m) => m.value)).toEqual(['92 分', '2 項', '2 項', '0 項']);
    expect(result.notes?.some((n) => n.includes('每月少流失 80 人'))).toBe(true);
  });
  test('a weak member base scores low and lists the issue', () => {
    const result = run(memberHealthReport, {
      active: '10',
      churn: '15',
      repeat: '10',
      issue: '新客不回購',
    });
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.metrics[3]?.value).toBe('3 項');
    expect(result.notes?.at(-1)).toBe('你提到的問題：新客不回購');
  });
});

describe('customer-score-formulas', () => {
  test('builds spreadsheet formulas and a sample CLV', () => {
    // 1,200 × 3 × 40% × (1 ÷ 30%) = 4,800.
    const result = run(customerScoreFormulas);
    expect(result.metrics[0]?.value).toBe('NT$4,800');
    const formulas = result.tables?.[0]?.rows ?? [];
    expect(formulas[3]?.[1]).toBe('=MIN(100,ROUND((TODAY()-C2)/60/3*100,0))');
    expect(formulas[6]?.[1]).toContain('IF(G2>=100,"已流失"');
  });
  test('places score columns after the last input column', () => {
    const result = run(customerScoreFormulas, { totalCol: 'z' });
    expect(result.tables?.[0]?.rows[2]?.[0]).toBe('CLV（放在 AA 欄）');
    expect(result.tables?.[0]?.rows[3]?.[0]).toBe('流失風險（放在 AB 欄）');
  });
  test('rejects duplicate or invalid columns', () => {
    expect(() => run(customerScoreFormulas, { lastCol: 'B' })).toThrow('不能重複');
    expect(() => run(customerScoreFormulas, { countCol: '4' })).toThrow('欄位字母');
  });
});
