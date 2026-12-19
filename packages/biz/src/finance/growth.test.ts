import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import { adKpiPlan, boothPnl, cashflowForecast, hourlyRate, kolRoi, ltvCac } from './growth';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('ad KPI plan', () => {
  test('projects traffic, orders and profit', () => {
    // clicks 50000 / 8 = 6250; orders 6250 × 2% = 125; revenue 125 × 1200 = 150000
    // CPA 8 / 0.02 = 400; gross/order 600; net/order 200; net 150000 × 0.5 − 50000 = 25000
    const result = run(adKpiPlan);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$25,000',
      '值得投',
      '125 筆',
      '6,250 次',
      'NT$150,000',
      'NT$400',
      'NT$200',
      '3.00 倍',
    ]);
    expect(result.metrics[0]?.tone).toBe('good');
    // break-even CVR 8 / 600 = 1.33%; safe 8 / 420 = 1.90%; CPC cap 0.02 × 600 = 12
    // AOV floor 400 / 0.5 = 800; safe 400 / 0.35 = 1142.9
    const [cpa, cvr, cpc, aov] = result.tables![0]!.rows;
    expect(cpa).toEqual(['CPA 上限', 'NT$400', 'NT$600', 'NT$420']);
    expect(cvr).toEqual(['轉換率下限', '2.00%', '1.33%', '1.90%']);
    expect(cpc).toEqual(['CPC 上限', 'NT$8', '12 元', '8.4 元']);
    expect(aov).toEqual(['客單價下限', 'NT$1,200', 'NT$800', 'NT$1,143']);
    const grid = result.tables![1]!.rows;
    expect(grid[2]?.[3]).toBe('NT$25,000');
    // CVR 2.8%, CPC 4.8 → 10416.67 clicks × 0.028 × 600 − 50000 = 125000
    expect(grid[4]?.[1]).toBe('NT$125,000');
  });
  test('grades thin and losing plans', () => {
    // margin 40%: gross 480, net/order 80 < 30% of 480 → thin; net 60000 − 50000
    const thin = run(adKpiPlan, { margin: '40' });
    expect(thin.metrics[1]?.value).toBe('利潤偏薄');
    expect(thin.metrics[0]?.value).toBe('NT$10,000');
    // CVR 1%: CPA 800 > gross 600 → lose 200 per order; net 75000 × 0.5 − 50000 = −12500
    const losing = run(adKpiPlan, { cvr: '1' });
    expect(losing.metrics[0]?.value).toBe('-NT$12,500');
    expect(losing.metrics[1]?.value).toBe('會虧錢');
    expect(losing.notes?.[0]).toContain('每多一筆訂單虧 NT$200');
  });
  test('handles zero margin', () => {
    const result = run(adKpiPlan, { margin: '0' });
    expect(result.metrics[1]?.value).toBe('會虧錢');
    expect(result.tables![0]!.rows[1]?.[2]).toBe('—');
  });
  test('rejects zero CPC, zero CVR and out-of-range input', () => {
    expect(() => run(adKpiPlan, { cpc: '0' })).toThrow(InputError);
    expect(() => run(adKpiPlan, { cvr: '0' })).toThrow('「轉換率」要大於 0。');
    expect(() => run(adKpiPlan, { cvr: '101' })).toThrow('不能大於 100');
    expect(() => run(adKpiPlan, { budget: '' })).toThrow('請填寫');
  });
});

describe('KOL ROI', () => {
  test('ranks creators by gross-profit ROI', () => {
    // 小安: cost 33000, gross 96000 × 45% = 43200, net 10200, ROI 30.9% → renew
    // 阿凱: cost 16500, gross 18000, net 1500, ROI 9.1% → watch
    // Mia: cost 55000, gross 32400, net −22600, ROI −41.1% → drop
    // total: cost 104500, gross 93600, net −10900, ROI −10.4%; break-even 104500 / 0.45
    const result = run(kolRoi);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '-10.4%',
      '-NT$10,900',
      'NT$104,500',
      'NT$208,000',
      'NT$232,222',
      'NT$402',
    ]);
    expect(result.metrics[0]?.tone).toBe('bad');
    const rows = result.tables![0]!.rows;
    expect(rows.map((r) => [r[0], r[4], r[7]])).toEqual([
      ['小安', '30.9%', '續約'],
      ['阿凱', '9.1%', '再觀察'],
      ['Mia', '-41.1%', '不續約'],
    ]);
    expect(result.notes).toHaveLength(3);
    expect(result.notes?.[0]).toMatch(/^小安：/);
  });
  test('responds to margin changes', () => {
    // 60%: gross 124800, net 20300, ROI 20300 / 104500 = 19.4%
    const result = run(kolRoi, { margin: '60' });
    expect(result.metrics[0]?.value).toBe('19.4%');
    expect(result.metrics[0]?.tone).toBe('warn');
  });
  test('skips a header row and handles zero-cost creators', () => {
    const result = run(kolRoi, {
      rows: '名稱\t合作費\t贈品成本\t訂單數\t營收\n自來\t0\t0\t0\t5000',
    });
    expect(result.metrics[0]?.value).toBe('—');
    expect(result.metrics[5]?.value).toBe('—');
    expect(result.tables![0]!.rows).toEqual([
      ['自來', 'NT$0', 'NT$5,000', 'NT$2,250', '—', 'NT$0', '—', '續約'],
    ]);
  });
  test('reports row errors with line numbers', () => {
    expect(() => run(kolRoi, { rows: '' })).toThrow('至少一位');
    expect(() => run(kolRoi, { rows: '小安,30000,3000' })).toThrow('第 1 行要有 5 欄');
    expect(() => run(kolRoi, { rows: '小安,1,1,1,1\n阿凱,abc,0,1,1' })).toThrow(
      '第 2 行的「合作費」要填數字。',
    );
    expect(() => run(kolRoi, { rows: '小安,-1,0,1,1' })).toThrow('不能小於 0');
  });
});

describe('LTV and CAC', () => {
  test('computes LTV, ratio and payback', () => {
    // LTV 1200 × 3 × 2 × 40% = 2880; ratio 2880 / 800 = 3.6
    // monthly gross 1200 × 3 × 0.4 / 12 = 120; payback 800 / 120 = 6.7 months
    const result = run(ltvCac);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$2,880',
      '3.60 倍',
      '6.7 個月',
      'NT$7,200',
      'NT$960',
    ]);
    expect(result.metrics[1]?.tone).toBe('good');
    expect(result.tables![0]!.rows).toEqual([
      ['目前', 'NT$2,880', '3.60 倍', '6.7 個月'],
      // 1320 × 3 × 2 × 0.4 = 3168; payback 800 / 132
      ['客單價提高 10%', 'NT$3,168', '3.96 倍', '6.1 個月'],
      ['每年多買 1 次', 'NT$3,840', '4.80 倍', '5.0 個月'],
      ['多留存 1 年', 'NT$4,320', '5.40 倍', '6.7 個月'],
      ['毛利率提高 5 個百分點', 'NT$3,240', '4.05 倍', '5.9 個月'],
      ['獲客成本降低 20%', 'NT$2,880', '4.50 倍', '5.3 個月'],
    ]);
  });
  test('grades weak ratios and late payback', () => {
    // CAC 1500: ratio 1.92 → warn
    expect(run(ltvCac, { cac: '1500' }).metrics[1]?.tone).toBe('warn');
    // CAC 3000: ratio 0.96; payback 25 months > 24 months retained
    const losing = run(ltvCac, { cac: '3000' });
    expect(losing.metrics[1]?.tone).toBe('bad');
    expect(losing.metrics[2]?.value).toBe('25.0 個月');
    expect(losing.notes?.join('')).toContain('回本前就流失');
    expect(run(ltvCac, { aov: '1500' }).metrics[0]?.value).toBe('NT$3,600');
  });
  test('handles zero CAC and zero frequency', () => {
    const free = run(ltvCac, { cac: '0' });
    expect(free.metrics[1]?.value).toBe('—');
    expect(free.metrics[2]?.value).toBe('—');
    expect(run(ltvCac, { frequency: '0' }).metrics[2]?.value).toBe('無法回本');
  });
  test('rejects invalid input', () => {
    expect(() => run(ltvCac, { margin: '-1' })).toThrow('不能小於 0');
    expect(() => run(ltvCac, { years: 'x' })).toThrow('要填數字');
  });
});

describe('booth P&L', () => {
  test('matches the worked example', () => {
    // fixed 8000 + 2×1800×2 + 4500 + 2500 + 12×400 = 27000
    // unit gross 350 × 55% = 192.5; on-site 3000 × 8% × 192.5 = 46200
    // leads 300 × 15% × 900 × 50% = 20250; real 46200 + 20250 − 27000 = 39450
    // person-hours 2 × 9 × 2 = 36 → 1095.8; break-even ceil(27000 / 192.5) = 141 → 4.70%
    // with leads ceil(6750 / 192.5) = 36 → 1.20%
    const result = run(boothPnl);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$39,450',
      'NT$46,200',
      'NT$20,250',
      'NT$27,000',
      'NT$1,096',
      '141 份',
      '4.70%',
    ]);
    expect(result.metrics[6]?.note).toBe('算進名單價值是 1.20%');
    expect(result.tables![0]!.rows[1]).toEqual(['人力', 'NT$7,200', '26.7%']);
    expect(result.tables![0]!.rows[5]).toEqual(['合計', 'NT$27,000', '100.0%']);
    expect(result.tables![1]!.rows[0]).toEqual(['4.00%', '120 份', 'NT$23,100', 'NT$16,350']);
    expect(result.notes?.[0]).toContain('現場銷售就能回本');
  });
  test('flags when only leads cover the cost', () => {
    // 4%: on-site 23100 < 27000; real 16350
    const result = run(boothPnl, { conversion: '4' });
    expect(result.metrics[0]?.value).toBe('NT$16,350');
    expect(result.notes?.[0]).toContain('只看現場銷售會虧 NT$3,900');
  });
  test('reports a loss and the conversion needed', () => {
    // 1000 visitors: on-site 15400, leads 100 → 6750; real −4850
    // ceil((27000 − 6750) / 192.5) = 106 → 10.60%
    const result = run(boothPnl, { visitors: '1000' });
    expect(result.metrics[0]?.value).toBe('-NT$4,850');
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.notes?.[0]).toBe('扣掉固定成本後虧 NT$4,850；成交率要達到 10.60% 才回本。');
  });
  test('handles zero margin and rejects bad input', () => {
    const result = run(boothPnl, { margin: '0' });
    expect(result.metrics[5]?.value).toBe('無法回本');
    expect(() => run(boothPnl, { days: '0' })).toThrow('不能小於 1');
    expect(() => run(boothPnl, { staff: '1.5' })).toThrow('整數');
  });
});

describe('hourly rate', () => {
  test('converts a yearly target to rates', () => {
    // 8 × 5 × 52 = 2080 h; 1000000 / 2080 = 480.77; daily 3846.2; monthly 83333
    // current 300 × 2080 = 624000; weekly needed 1000000 / 300 / 52 = 64.1 h
    // meeting 300 × 6 × 1 = 1800, weekly for a year 93600
    const result = run(hourlyRate);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$481',
      'NT$3,846',
      'NT$83,333',
      '2,080 小時',
      'NT$624,000',
      '64.1 小時',
      'NT$1,800',
    ]);
    expect(result.metrics[6]?.note).toBe('每週一場，一年 NT$93,600');
    expect(result.notes?.[1]).toContain('時薪提高 60.3%');
    const table = result.tables![0]!.rows;
    expect(table).toHaveLength(12);
    // 4 h × 4 d × 52 = 832 h → 1201.9
    expect(table[0]).toEqual(['4 小時', '4 天', '832 小時', 'NT$1,202', '—']);
    expect(run(hourlyRate, { target: '2080000' }).metrics[0]?.value).toBe('NT$1,000');
  });
  test('flags rates below the minimum wage', () => {
    // 300000 / 2080 = 144.2 < 196
    const result = run(hourlyRate, { target: '300000' });
    expect(result.metrics[0]?.value).toBe('NT$144');
    expect(result.metrics[0]?.tone).toBe('warn');
    expect(result.notes?.join('')).toContain('低於最低工資 NT$196');
    // 10 h × 6 d × 52 = 3120 h → 96.2
    expect(result.tables![0]!.rows[11]?.[4]).toBe('低於最低工資');
  });
  test('handles zero current rate and reached targets', () => {
    expect(run(hourlyRate, { current: '0' }).metrics[5]?.value).toBe('—');
    expect(run(hourlyRate, { current: '500' }).notes?.[0]).toContain('已經達到目標');
  });
  test('rejects impossible schedules', () => {
    expect(() => run(hourlyRate, { daysPerWeek: '8' })).toThrow('不能大於 7');
    expect(() => run(hourlyRate, { hoursPerDay: '0' })).toThrow('不能小於 0.5');
    expect(() => run(hourlyRate, { weeks: '' })).toThrow('請填寫');
  });
});

describe('cashflow forecast', () => {
  test('finds the low point with default seasonality', () => {
    // Revenue (k): 720 640 800 800 800 720 720 800 800 880 1280 1200; previous Dec 1200
    // Cash in = half this month + half last month (15-day payout)
    // Purchases = 55% of revenue two months ahead; fixed 330k
    // Net (k): Jan 960 − 440 − 330 = 190 … Oct 840 − 660 − 330 = −150
    // Balances (k): 390 300 250 324 398 388 338 284 50 −100 254 812
    const result = run(cashflowForecast);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '-NT$100,000',
      'NT$812,000',
      'NT$812,000',
      '1 個月',
    ]);
    expect(result.metrics[0]?.note).toBe('10 月月底');
    const rows = result.tables![0]!.rows;
    expect(rows[0]).toEqual([
      '1 月',
      'NT$720,000',
      'NT$960,000',
      'NT$440,000',
      'NT$330,000',
      'NT$190,000',
      'NT$390,000',
    ]);
    expect(rows[8]?.[3]).toBe('NT$704,000');
    expect(result.notes?.[0]).toBe(
      '10 月月底現金是負的，最多缺 NT$100,000，要在 10 月前準備好資金。',
    );
    // Sep pays 704k vs normal 440k → 60% more
    expect(result.notes?.[1]).toBe('9 月要先付 NT$704,000 備貨，比平常多 60.0%。');
  });
  test('lower fixed costs keep cash positive', () => {
    // fixed 250k: Jan 470k, Feb 460k is the low point
    const result = run(cashflowForecast, { fixed: '250000' });
    expect(result.metrics[0]?.value).toBe('NT$460,000');
    expect(result.metrics[0]?.tone).toBe('good');
    expect(result.notes?.[0]).toContain('12 個月現金都是正的');
  });
  test('shifts purchases and payouts by month', () => {
    // Flat month: 100k in, 60k goods, 30k fixed → +10k; January doubles sales
    // Jan: in 200k, pays Feb goods 60k → +110k; Dec pays next Jan goods 120k → −50k
    const result = run(cashflowForecast, {
      opening: '0',
      revenue: '100000',
      margin: '40',
      fixed: '30000',
      payoutDays: '0',
      leadMonths: '1',
      season: '2 1 1 1 1 1 1 1 1 1 1 1',
    });
    const balances = result.tables![0]!.rows.map((r) => r[6]);
    expect(balances[0]).toBe('NT$110,000');
    expect(balances[10]).toBe('NT$210,000');
    expect(balances[11]).toBe('NT$160,000');
    expect(result.metrics[0]?.value).toBe('NT$110,000');
    // 45-day payout: 1.5 months → Feb receives half of Jan (200k) and half of Dec (100k)
    const delayed = run(cashflowForecast, {
      revenue: '100000',
      payoutDays: '45',
      season: '2 1 1 1 1 1 1 1 1 1 1 1',
    });
    expect(delayed.tables![0]!.rows[1]?.[2]).toBe('NT$150,000');
    // Start in November: first row is November
    expect(run(cashflowForecast, { start: '11' }).tables![0]!.rows[0]?.[0]).toBe('11 月');
  });
  test('rejects malformed seasonality', () => {
    expect(() => run(cashflowForecast, { season: '1 1 1' })).toThrow('目前有 3 個');
    expect(() => run(cashflowForecast, { season: '1 1 1 1 1 1 1 1 1 1 1 x' })).toThrow(
      '第 12 個要填數字',
    );
    expect(() => run(cashflowForecast, { season: '1 1 1 1 1 1 1 1 1 1 1 11' })).toThrow(
      '介於 0 到 10',
    );
    expect(() => run(cashflowForecast, { start: '13' })).toThrow(InputError);
    expect(() => run(cashflowForecast, { leadMonths: '7' })).toThrow('不能大於 6');
  });
});
