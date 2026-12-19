import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolResult } from '../format';
import { payroll } from './payroll';

const run = (overrides: Record<string, string> = {}) =>
  payroll.compute({ ...defaultValues(payroll.fields), ...overrides });

/** Row cells of the premium table keyed by the item's leading word. */
function rows(result: ToolResult) {
  const table = result.tables![0]!;
  return Object.fromEntries(table.rows.map((r) => [r[0]!.split('（')[0]!, r.slice(1)]));
}

describe('payroll insurance', () => {
  test('2026 full-time 30,000 matches the BLI and NHI share tables', () => {
    const result = run({ month: '2026-06-01', salary: '30000' });
    const r = rows(result);
    // BLI 115 table, grade 30,300: labor 697 / 2,439, employment 61 / 212
    expect(r['勞保普通事故']).toEqual(['NT$30,300', 'NT$697', 'NT$2,439']);
    expect(r['就業保險']).toEqual(['NT$30,300', 'NT$61', 'NT$212']);
    // NHI 115 table grade 30,300: employee 470; employer 30,300 × 5.17% × 60% × 1.56 = 1,466.25
    expect(r['健保']).toEqual(['NT$30,300', 'NT$470', 'NT$1,466']);
    // retail 0.17% × 30,300 = 51.5; fund 0.025% × 30,300 = 7.6; pension 6% × 30,300
    expect(r['職災保險']?.[2]).toBe('NT$52');
    expect(r['積欠工資墊償基金']?.[2]).toBe('NT$8');
    expect(r['勞退']).toEqual(['NT$30,300', 'NT$0', 'NT$1,818']);
    // employee 697 + 61 + 470 = 1,228; employer 2,439 + 212 + 52 + 8 + 1,466 + 1,818 = 5,995
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$28,772',
      'NT$35,995',
      'NT$1,228',
      'NT$5,995',
    ]);
    expect(result.notes?.join('')).not.toContain('還沒公告');
  });

  test('2027 rates follow the BLI 116 table and flag the unannounced NHI table', () => {
    const result = run();
    const r = rows(result);
    // BLI 116 table, grade 36,300, 30 days: employee 944, employer 3,303 (labor + employment)
    const employee =
      Number(r['勞保普通事故']![1]!.replace(/\D/g, '')) +
      Number(r['就業保險']![1]!.replace(/\D/g, ''));
    const employer =
      Number(r['勞保普通事故']![2]!.replace(/\D/g, '')) +
      Number(r['就業保險']![2]!.replace(/\D/g, ''));
    expect([employee, employer]).toEqual([944, 3303]);
    expect(result.notes?.[0]).toContain('還沒公告 2027 年的投保金額分級表');
  });

  test('2027 minimum grade is 30,900 for labor and health insurance', () => {
    const r = rows(run({ salary: '29000' }));
    expect(r['勞保普通事故']?.[0]).toBe('NT$30,900');
    expect(r['健保']?.[0]).toBe('NT$30,900');
    expect(r['勞退']?.[0]).toBe('NT$29,500');
  });

  test('health premiums count at most three dependants', () => {
    // NHI 115 table grade 29,500: 458 per person; three dependants 1,832
    const two = rows(run({ month: '2026-01-31', salary: '29500', dependants: '2' }));
    expect(two['健保']?.[1]).toBe('NT$1,374');
    const result = run({ month: '2026-01-31', salary: '29500', dependants: '5' });
    expect(rows(result)['健保']?.[1]).toBe('NT$1,832');
    expect(result.notes?.join('')).toContain('最多算 3 人');
  });

  test('part-time workers use the lower labor grades but not for health or occupational', () => {
    const result = run({ month: '2026-03-01', type: 'part', salary: '12000' });
    const r = rows(result);
    expect(r['勞保普通事故']).toEqual(['NT$12,540', 'NT$288', 'NT$1,009']);
    expect(r['就業保險']).toEqual(['NT$12,540', 'NT$25', 'NT$88']);
    expect(r['職災保險']).toEqual(['NT$29,500', 'NT$0', 'NT$50']);
    expect(r['健保']?.slice(0, 2)).toEqual(['NT$29,500', 'NT$458']);
    expect(r['勞退']?.[0]).toBe('NT$12,540');
    expect(result.notes?.join('')).toContain('兼職也一樣');
  });

  test('high salaries cap at the top grade of each scheme', () => {
    const r = rows(run({ month: '2026-03-01', salary: '200000' }));
    expect(r['勞保普通事故']).toEqual(['NT$45,800', 'NT$1,053', 'NT$3,687']);
    expect(r['職災保險']?.[0]).toBe('NT$72,800');
    expect(r['健保']?.[0]).toBe('NT$204,500');
    expect(r['勞退']).toEqual(['NT$150,000', 'NT$0', 'NT$9,000']);
  });

  test('voluntary pension, custom rates and opt-outs', () => {
    const r = rows(
      run({
        month: '2026-03-01',
        salary: '40000',
        voluntary: '6',
        industry: 'custom',
        customRate: '0.25',
        employment: 'false',
        health: 'false',
      }),
    );
    expect(r['勞退']).toEqual(['NT$40,100', 'NT$2,406', 'NT$2,406']);
    expect(r['職災保險']?.[2]).toBe('NT$100');
    expect(r['就業保險']).toEqual(['未參加', 'NT$0', 'NT$0']);
    expect(r['健保']).toEqual(['不在此加保', 'NT$0', 'NT$0']);
  });

  test('manual health grade overrides the table', () => {
    const r = rows(run({ healthGrade: '40100' }));
    // 40,100 × 5.17% × 30% = 621.9
    expect(r['健保']?.slice(0, 2)).toEqual(['NT$40,100', 'NT$622']);
  });

  test('dates outside the data say so', () => {
    const result = run({ month: '2028-03-01' });
    expect(result.notes?.join('')).toContain('資料只涵蓋 2026-01-01 到 2027-12-31');
  });

  test('warns about full-time pay below the minimum wage', () => {
    expect(run({ month: '2026-03-01', salary: '20000' }).notes?.join('')).toContain('低於最低工資');
  });

  test('rejects unusable input', () => {
    expect(() => run({ salary: '0' })).toThrow(InputError);
    expect(() => run({ month: '' })).toThrow('請填寫「計薪月份」');
    expect(() => run({ month: '2026-13-01' })).toThrow('要填日期');
    expect(() => run({ voluntary: '7' })).toThrow('不能大於 6');
  });
});
