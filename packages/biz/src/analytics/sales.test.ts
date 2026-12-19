import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import { channelRevenue, orderMerge, orderTimeHeatmap, returnRate, weeklyOpsReport } from './sales';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('channel-revenue', () => {
  test('summarises the latest month against the previous one', () => {
    const result = run(channelRevenue);
    // Dec 1,050,000 vs Nov 1,040,000 = +1.0%; AOV 1,050,000 ÷ 1,170 orders = 897.
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$1,050,000',
      '+1.0%',
      'NT$897',
      'NT$3,000,000',
      '3 個',
    ]);
    expect(result.tables?.[0]?.rows.map((r) => [r[0], r[5]])).toEqual([
      ['蝦皮', '-11.5%'],
      ['官網', '+8.6%'],
      ['momo', '+23.5%'],
    ]);
  });
  test('groups by Monday-based weeks and by day', () => {
    const data = '日期,通路,營收\n2026-12-14,官網,100\n2026-12-20,官網,200\n2026-12-21,官網,50';
    const weekly = run(channelRevenue, { data, period: 'week' });
    expect(weekly.metrics[0]).toMatchObject({ label: '2026-12-21 當週 營收', value: 'NT$50' });
    expect(weekly.metrics[1]?.value).toBe('-83.3%');
    expect(run(channelRevenue, { data, period: 'day' }).metrics[3]?.note).toBe('3 期');
  });
  test('asks for the channel column', () => {
    expect(() => run(channelRevenue, { data: '日期,營收\n2026-12,1' })).toThrow('找不到「通路」欄');
  });
});

describe('weekly-ops-report', () => {
  test('compares this period with the last and flags large changes', () => {
    const result = run(weeklyOpsReport);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$520,000',
      'NT$1,268',
      '5.78 倍',
      '3.0%',
      '45.5%',
    ]);
    expect(result.metrics[0]?.note).toBe('和上期比較 +8.3%');
    expect(result.notes?.[0]).toBe('注意：退貨金額增加 62.5%（NT$9,600 → NT$15,600）。');
    expect(result.notes).toContain('「LINE」營收成長 33.3%。');
    expect(result.tables?.[0]?.rows[4]).toEqual(['退貨率', '3.0%', '2.0%', '+1 個百分點']);
  });
  test('works without channels and notes mismatched channel totals', () => {
    const empty = run(weeklyOpsReport, { channels: '' });
    expect(empty.tables).toHaveLength(1);
    const mismatch = run(weeklyOpsReport, {
      channels: '通路,本期營收,上期營收\n官網,500000,480000',
    });
    expect(mismatch.notes?.some((n) => n.includes('相差 NT$20,000'))).toBe(true);
  });
});

describe('order-time-heatmap', () => {
  test('counts orders by weekday and hour', () => {
    // 2026-11-02 is a Monday.
    const orders =
      '下單時間,金額\n2026/11/02 21:10,100\n2026/11/02 21:40,100\n2026/11/09 下午 9:05,300\n2026/11/03 10:00,900\n2026-11-04,50';
    const result = run(orderTimeHeatmap, { orders });
    expect(result.metrics.map((m) => m.value)).toEqual([
      '星期一 21:00',
      '21:00',
      '星期一',
      '2026-11',
      '5 筆',
    ]);
    expect(result.notes).toContain('推播建議排在 20:00，也就是下單最多的 21:00 前一小時。');
    expect(result.notes?.some((n) => n.includes('營收最高卻在 10:00'))).toBe(true);
    expect(result.notes?.some((n) => n.includes('1 筆訂單只有日期'))).toBe(true);
    expect(result.tables?.[0]?.rows[0]?.[22]).toBe('3');
  });
  test('switches to day-first dates for the whole column', () => {
    const orders = '下單時間\n13/11/2026 10:00\n02/11/2026 10:00';
    const result = run(orderTimeHeatmap, { orders });
    expect(result.tables?.find((t) => t.caption === '各月份')?.rows[0]?.[1]).toBe('2');
  });
  test('reports the line of a bad date', () => {
    expect(() => run(orderTimeHeatmap, { orders: '下單時間\n2026-11-02\n不知道' })).toThrow(
      '第 3 列',
    );
  });
});

describe('order-merge', () => {
  test('merges multi-row orders, drops duplicates and links customers', () => {
    const result = run(orderMerge);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '7 筆',
      '5 人',
      '1 筆',
      'NT$6,190',
      '1 列',
    ]);
    expect(result.tables?.[0]?.rows).toEqual([
      ['第 1 份表格', '3', '2', '0', '2', 'NT$1,340'],
      ['第 2 份表格', '4', '3', '0', '3', 'NT$2,650'],
      ['第 3 份表格', '3', '3', '1', '2', 'NT$2,200'],
    ]);
    // SP002 has only a phone; WEB102 links that phone to ben@example.com.
    const orders = result.tables?.[1]?.rows ?? [];
    expect(orders.find((r) => r[3] === 'SP002')?.[0]).toBe('ben@example.com');
    expect(orders.find((r) => r[3] === 'WEB102')?.[2]).toBe('800');
    expect(result.tables?.[2]?.rows[0]).toEqual(['amy@example.com', '2026-11-05', '2', 'NT$2,090']);
  });
  test('line-subtotal mode adds every row of an order', () => {
    expect(run(orderMerge, { amountMode: 'line' }).metrics[3]?.value).toBe('NT$7,080');
    // Whole-order mode counts WEB102 once at its first row (300 instead of 300 + 500).
    expect(run(orderMerge, { amountMode: 'order' }).metrics[3]?.value).toBe('NT$5,690');
  });
  test('does not link through a phone shared by more than five emails', () => {
    const rows = Array.from(
      { length: 6 },
      (_, i) => `O${i},2026-11-0${i + 1},100,u${i}@x.com,0911000000`,
    );
    const files = `訂單編號,日期,金額,email,手機\n${rows.join('\n')}`;
    const result = run(orderMerge, { files });
    expect(result.metrics[1]?.value).toBe('6 人');
    expect(result.notes?.some((n) => n.includes('超過 5 個'))).toBe(true);
  });
  test('lists unreadable rows instead of failing', () => {
    const files = '訂單編號,日期,金額\nA1,2026-11-01,100\nA2,明天,200\nA3,2026-11-02,abc';
    const result = run(orderMerge, { files });
    expect(result.metrics[0]?.value).toBe('1 筆');
    expect(result.tables?.find((t) => t.caption === '異常列')?.rows.map((r) => r[3])).toEqual([
      '日期無法辨識：明天',
      '金額無法辨識：abc',
    ]);
  });
});

describe('return-rate', () => {
  test('summarises reasons, product rates and months', () => {
    const result = run(returnRate);
    // 12 returns ÷ 255 sold = 4.7%.
    expect(result.metrics.map((m) => m.value)).toEqual(['4.7%', '12 件', '尺寸不合', '亞麻襯衫']);
    expect(result.tables?.[0]?.rows.map((r) => [r[0], r[1]])).toEqual([
      ['尺寸不合', '5'],
      ['品質問題', '3'],
      ['描述不符', '1'],
      ['物流問題', '1'],
      ['主觀因素', '1'],
      ['出貨錯誤', '1'],
    ]);
    expect(result.tables?.[1]?.rows[0]).toEqual(['羊毛圍巾', '3', '30', '10.0%', '品質問題']);
    expect(result.tables?.[2]?.rows).toEqual([
      ['2026-10', '4'],
      ['2026-11', '3'],
      ['2026-12', '5'],
    ]);
  });
  test('works without sales or quantity columns', () => {
    const result = run(returnRate, {
      returns: '商品,原因,月份\nA,太小,2026-11\nA,其他理由,2026-11',
      sales: '',
    });
    expect(result.metrics[0]?.value).toBe('—');
    expect(result.tables?.[0]?.rows.map((r) => r[0])).toEqual(['尺寸不合', '其他']);
  });
});
