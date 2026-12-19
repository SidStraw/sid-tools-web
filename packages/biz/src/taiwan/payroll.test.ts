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

const amount = (cell: string | undefined) => Number((cell ?? '').replace(/\D/g, ''));

describe('every grade matches the official share tables', () => {
  // BLI 115 share table: ordinary-accident premium [grade, employee, employer], 30 days
  const labor2026 = [
    [11100, 255, 894],
    [12540, 288, 1009],
    [13500, 311, 1087],
    [15840, 364, 1275],
    [16500, 380, 1328],
    [17280, 397, 1391],
    [17880, 411, 1439],
    [19047, 438, 1533],
    [20008, 460, 1611],
    [21009, 483, 1691],
    [22000, 506, 1771],
    [23100, 531, 1860],
    [24000, 552, 1932],
    [25250, 581, 2033],
    [26400, 607, 2125],
    [27600, 635, 2222],
    [28590, 658, 2301],
    [29500, 679, 2375],
    [30300, 697, 2439],
    [31800, 731, 2560],
    [33300, 766, 2681],
    [34800, 800, 2801],
    [36300, 835, 2922],
    [38200, 879, 3075],
    [40100, 922, 3228],
    [42000, 966, 3381],
    [43900, 1010, 3534],
    [45800, 1053, 3687],
  ] as const;
  test('2026 labor grades', () => {
    const actual = labor2026.map(([grade]) => {
      const r = rows(run({ month: '2026-05-01', type: 'part', salary: String(grade) }));
      return r['勞保普通事故']!.map(amount);
    });
    expect(actual).toEqual(labor2026.map((x) => [...x]));
  });

  // BLI 116 share table, 30 days: ordinary accident plus employment [grade, employee, employer]
  const labor2027 = [
    [11100, 288, 1010],
    [28590, 743, 2602],
    [29500, 767, 2685],
    [30900, 804, 2812],
    [31800, 827, 2894],
    [33300, 866, 3030],
    [34800, 905, 3167],
    [36300, 944, 3303],
  ] as const;
  test('2027 labor and employment grades', () => {
    const actual = labor2027.map(([grade]) => {
      const r = rows(run({ month: '2027-05-01', type: 'part', salary: String(grade) }));
      const sum = (col: number) => amount(r['勞保普通事故']![col]) + amount(r['就業保險']![col]);
      return [grade, sum(1), sum(2)];
    });
    expect(actual).toEqual(labor2027.map((x) => [...x]));
  });

  // NHI 115 table: employee share for the insured alone at each of the 58 grades
  const health2026 = [
    [29500, 458],
    [30300, 470],
    [31800, 493],
    [33300, 516],
    [34800, 540],
    [36300, 563],
    [38200, 592],
    [40100, 622],
    [42000, 651],
    [43900, 681],
    [45800, 710],
    [48200, 748],
    [50600, 785],
    [53000, 822],
    [55400, 859],
    [57800, 896],
    [60800, 943],
    [63800, 990],
    [66800, 1036],
    [69800, 1083],
    [72800, 1129],
    [76500, 1187],
    [80200, 1244],
    [83900, 1301],
    [87600, 1359],
    [92100, 1428],
    [96600, 1498],
    [101100, 1568],
    [105600, 1638],
    [110100, 1708],
    [115500, 1791],
    [120900, 1875],
    [126300, 1959],
    [131700, 2043],
    [137100, 2126],
    [142500, 2210],
    [147900, 2294],
    [150000, 2327],
    [156400, 2426],
    [162800, 2525],
    [169200, 2624],
    [175600, 2724],
    [182000, 2823],
    [189500, 2939],
    [197000, 3055],
    [204500, 3172],
    [212000, 3288],
    [219500, 3404],
    [228200, 3539],
    [236900, 3674],
    [245600, 3809],
    [254300, 3944],
    [263000, 4079],
    [273000, 4234],
    [283000, 4389],
    [293000, 4544],
    [303000, 4700],
    [313000, 4855],
  ] as const;
  test('2026 health grades', () => {
    const actual = health2026.map(([grade]) => {
      const r = rows(run({ month: '2026-05-01', salary: String(grade) }));
      return r['健保']!.slice(0, 2).map(amount);
    });
    expect(actual).toEqual(health2026.map((x) => [...x]));
  });
});
