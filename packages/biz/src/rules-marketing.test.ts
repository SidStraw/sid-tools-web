import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from './format';
import {
  adBudget,
  adFatigue,
  cappedSplit,
  kolDeal,
  promoCalendar,
  promoCompare,
  searchTermsReview,
  tierDiscount,
} from './rules';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('ad budget split', () => {
  test('gives core budget by revenue share and splits exploration evenly', () => {
    const result = run(adBudget);
    const rows = result.tables![0]!.rows;
    // core 180,000 by revenue 320k/250k/110k of 680k
    expect(rows.map((r) => `${r[0]}:${r[2]}:${r[3]}`)).toEqual([
      'Meta:主力:NT$84,706',
      'Google 搜尋:主力:NT$66,176',
      'LINE LAP:探索:NT$10,000',
      'TikTok:探索:NT$10,000',
      '蝦皮廣告:主力:NT$29,118',
    ]);
    expect(result.metrics[0]?.value).toBe('NT$872,853');
    expect(result.metrics[1]?.value).toBe('4.36 倍');
  });
  test('caps a channel and re-spreads the excess', () => {
    expect(cappedSplit(100, [8, 1, 1], 50).map(Math.round)).toEqual([50, 25, 25]);
    expect(cappedSplit(100, [1, 1], 30)).toEqual([30, 30]);
    const result = run(adBudget, { cap: '30' });
    const rows = result.tables![0]!.rows;
    expect(rows[0]?.[3]).toBe('NT$60,000');
    expect(rows[1]?.[3]).toBe('NT$60,000');
    expect(rows[4]?.[3]).toBe('NT$60,000');
    expect(result.notes).toContain('蝦皮廣告 已經到單一通路上限 30%。');
  });
  test('treats channels without spend as exploration and merges exploration when all qualify', () => {
    const rows = run(adBudget, { data: '通路,花費,營收\nMeta,100,500\n新通路,0,0' }).tables![0]!
      .rows;
    expect(rows[1]?.slice(1, 4)).toEqual(['新通路', '探索', 'NT$20,000']);
    const all = run(adBudget, {
      data: '通路,花費,營收\nMeta,100,500\nGoogle,100,400',
      target: '1',
    });
    expect(all.metrics[3]?.value).toBe('NT$0');
    expect(all.notes?.[0]).toContain('探索預算併入主力預算');
  });
  test('rejects when no channel reaches the target', () => {
    expect(() => run(adBudget, { target: '10' })).toThrow('沒有通路達到目標 ROAS');
    expect(() => run(adBudget, { data: '通路,花費\nMeta,1' })).toThrow('營收');
  });
});

describe('ad fatigue', () => {
  test('applies each rule to the sample report', () => {
    const rows = run(adFatigue).tables![0]!.rows;
    expect(rows.map((r) => `${r[0]}:${r[1]}`)).toEqual([
      '春季新品-影片A:換素材',
      '春季新品-圖片B:檢查頁面與結帳',
      '再行銷-輪播:判斷不了',
    ]);
    expect(rows[0]?.slice(2, 6)).toEqual([
      '1.30 → 2.00',
      '1.95% → 1.30%',
      'NT$207 → NT$300',
      '2026-12-05',
    ]);
  });
  const report = (rows: [number, number, number, number, number][]) =>
    [
      '日期,廣告名稱,曝光次數,連結點擊次數,花費金額,成果,頻率',
      ...rows.map(
        ([imp, clicks, spend, results, freq], i) =>
          `2026-12-0${i + 1},A,${imp},${clicks},${spend},${results},${freq}`,
      ),
    ].join('\n');
  const flat: [number, number, number, number, number] = [5000, 100, 1000, 10, 1.2];
  test('recommends audience change or budget cut when frequency and cost rise', () => {
    const rising: [number, number, number, number, number] = [5000, 100, 1000, 5, 1.6];
    const audience = run(adFatigue, { data: report([flat, flat, flat, flat, rising, rising]) });
    expect(audience.tables![0]!.rows[0]?.[1]).toBe('換受眾');
    const spendUp: [number, number, number, number, number] = [5000, 100, 1300, 6, 1.6];
    const budget = run(adFatigue, { data: report([flat, flat, flat, flat, spendUp, spendUp]) });
    expect(budget.tables![0]!.rows[0]?.[1]).toBe('降預算');
  });
  test('recommends a new angle when click rate drops without frequency rising', () => {
    const drop: [number, number, number, number, number] = [5000, 70, 1000, 6, 1.2];
    const rows = run(adFatigue, { data: report([flat, flat, flat, flat, drop, drop]) }).tables![0]!
      .rows;
    expect(rows[0]?.[1]).toBe('換切角');
  });
  test('refuses to judge small, reshuffled or zeroed data', () => {
    const small = run(adFatigue, { data: report(Array(6).fill(flat)), minImpressions: '20000' });
    expect(small.tables![0]!.rows[0]?.[6]).toContain('曝光少於');
    const big: [number, number, number, number, number] = [5000, 100, 3000, 30, 1.2];
    const budget = run(adFatigue, { data: report([flat, flat, flat, big, big, big]) });
    expect(budget.tables![0]!.rows[0]?.[6]).toContain('預算改動太大');
    const zero: [number, number, number, number, number] = [5000, 100, 1000, 0, 1.2];
    const zeroed = run(adFatigue, { data: report([flat, flat, flat, zero, zero, zero]) });
    expect(zeroed.tables![0]!.rows[0]?.[1]).toBe('檢查追蹤與結帳');
    const steady = run(adFatigue, { data: report(Array(6).fill(flat)) });
    expect(steady.tables![0]!.rows[0]?.[1]).toBe('維持');
    expect(steady.metrics[0]).toMatchObject({ value: '0 支', tone: 'good' });
  });
  test('rejects missing columns and names', () => {
    expect(() => run(adFatigue, { data: '日期,廣告名稱,曝光次數\n1,A,3' })).toThrow('連結點擊次數');
    expect(() => run(adFatigue, { data: report([flat]).replace(',A,', ',,') })).toThrow(
      '沒有廣告名稱',
    );
  });
});

describe('search terms review', () => {
  test('finds negative candidates, winners and monthly waste', () => {
    const result = run(searchTermsReview);
    expect(result.metrics.map((m) => m.value)).toEqual(['NT$4,714', '4 個', '3 個', '22.4%']);
    expect(result.tables![0]!.rows.map((r) => r[3])).toEqual([
      '零轉換且花費 ≥ NT$1,000',
      '零轉換且花費 ≥ NT$1,000',
      '零轉換且含低意圖字「免費」',
      '零轉換且含低意圖字「清洗」',
    ]);
    // CPA median of 400, 300, 900, 866.67, 1500 → 866.67; equal counts as winner
    expect(result.tables![1]!.rows.map((r) => r[0])).toEqual([
      '保溫瓶 500ml',
      '保溫瓶 推薦',
      '真空保溫瓶',
    ]);
  });
  test('ignores terms below the waste threshold without low-intent words', () => {
    const result = run(searchTermsReview, {
      data: '搜尋字詞,費用,轉換\n保溫瓶,999,0\n保溫瓶,10,1',
      wasteCost: '1000',
    });
    expect(result.metrics[1]?.value).toBe('0 個');
    expect(result.metrics[0]?.tone).toBe('good');
  });
  test('notes reports without conversions', () => {
    const result = run(searchTermsReview, { data: '搜尋字詞,費用,轉換\n甲,100,0' });
    expect(result.notes?.join('')).toContain('沒有任何轉換');
  });
  test('rejects missing columns', () => {
    expect(() => run(searchTermsReview, { data: '搜尋字詞,點擊\n甲,1' })).toThrow('費用');
  });
});

describe('kol deal', () => {
  test('estimates orders, net profit and the break-even order count', () => {
    const result = run(kolDeal);
    // 50,000 × 20% × 2% × 3% = 6 orders; revenue 7,200; gross 3,600; fee 6,000 + commission 1,440
    expect(result.metrics.map((m) => m.value)).toEqual([
      '-NT$3,840',
      'NT$7,500',
      '35%',
      '17 筆',
      '-51.6%',
    ]);
    expect(result.notes?.join('')).toContain('比保底的 17 筆少');
  });
  test('drops the fee or the commission by mode', () => {
    const commission = run(kolDeal, { mode: 'commission' });
    expect(commission.metrics[0]?.value).toBe('NT$2,160');
    expect(commission.metrics[3]?.value).toBe('不需要');
    const fixed = run(kolDeal, { mode: 'fixed', fee: '1000' });
    // 3,600 − 1,000
    expect(fixed.metrics[0]?.value).toBe('NT$2,600');
    expect(fixed.metrics[3]?.value).toBe('2 筆');
  });
  test('flags commission above the ceiling and commission eating the margin', () => {
    expect(run(kolDeal, { commission: '40' }).notes?.[0]).toContain('超過上限 35%');
    const result = run(kolDeal, { commission: '50' });
    expect(result.metrics[3]?.value).toBe('無法回本');
    expect(result.notes?.join('')).toContain('賣越多虧越多');
  });
  test('rejects out-of-range input', () => {
    expect(() => run(kolDeal, { followers: '0' })).toThrow(InputError);
    expect(() => run(kolDeal, { engagement: '101' })).toThrow('不能大於 100');
  });
});

describe('promo compare', () => {
  test('compares five strategies per order', () => {
    const result = run(promoCompare);
    const rows = result.tables![0]!.rows;
    expect(rows.map((r) => `${r[0]}:${r[4]}:${r[7]}`)).toEqual([
      '不做活動:NT$660:500 筆',
      '全店折扣:NT$480:688 筆',
      '滿額折抵:NT$680:486 筆',
      '買 X 送 Y:NT$520:635 筆',
      '組合包:NT$840:393 筆',
      '限時折扣:NT$570:579 筆',
    ]);
    expect(rows[3]?.[8]).toBe('讓利超過毛利一半');
    expect(result.metrics[0]).toMatchObject({ value: '組合包', note: '需要 393 筆訂單' });
  });
  test('flags loss-making plans', () => {
    const result = run(promoCompare, { storewide: '60', free: '3', buy: '1' });
    const rows = result.tables![0]!.rows;
    expect(rows[1]?.[8]).toBe('每單虧本');
    expect(rows[1]?.[7]).toBe('無法打平');
    expect(rows[3]?.[8]).toBe('每單虧本');
  });
  test('flags plans needing 50% more orders', () => {
    const rows = run(promoCompare, { storewide: '30' }).tables![0]!.rows;
    // profit 1.5 × (560 − 360) = 300 → 1,100 orders
    expect(rows[1]?.[8]).toContain('訂單要多 5 成以上才打平');
  });
  test('rejects cost above price and oversized coupons', () => {
    expect(() => run(promoCompare, { cost: '800' })).toThrow('成本');
    expect(() => run(promoCompare, { thresholdOff: '1600' })).toThrow('滿額折抵');
  });
});

describe('tier discount', () => {
  test('builds three tiers from average order value and margin room', () => {
    const result = run(tierDiscount);
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual([
      '滿 NT$1,200 折 NT$60',
      '滿 NT$1,500 折 NT$150',
      '滿 NT$2,000 折 NT$300',
    ]);
    const rows = result.tables![0]!.rows;
    expect(rows[3]?.slice(5)).toEqual(['NT$600', '35.3%', '+NT$150']);
  });
  test('rounds thresholds to the chosen unit', () => {
    const result = run(tierDiscount, { aov: '870', round: '50' });
    // 1,044 → 1,050; 1,305 → 1,350; 1,740 → 1,750
    expect(result.tables![0]!.rows.slice(1).map((r) => r[1])).toEqual([
      'NT$1,050',
      'NT$1,350',
      'NT$1,750',
    ]);
  });
  test('warns when a tier earns less than a normal order', () => {
    const result = run(tierDiscount, { margin: '20', floor: '0' });
    // tier 1: 1,200 × 20% − 80 = 160 < 200
    expect(result.notes?.[0]).toContain('反而少賺');
  });
  test('rejects a floor at or above the margin', () => {
    expect(() => run(tierDiscount, { floor: '45' })).toThrow('讓利空間');
  });
});

describe('promo calendar', () => {
  test('lists 2027 events with lunar dates and preparation status', () => {
    const result = run(promoCalendar, { today: '2026-12-20' });
    const rows = result.tables![0]!.rows;
    expect(rows.find((r) => r[0] === '春節')?.slice(1, 5)).toEqual([
      '2027-02-06（六）',
      '大型',
      '2026-12-26（六）',
      '6 天後開始準備',
    ]);
    expect(rows.find((r) => r[0] === '母親節')?.[1]).toBe('2027-05-09（日）');
    expect(rows.find((r) => r[0] === '黑色星期五')?.[1]).toBe('2027-11-26（五）');
    expect(rows.find((r) => r[0] === '中秋節')?.[1]).toBe('2027-09-15（三）');
    expect(result.metrics[0]?.value).toBe('元旦 2027-01-01（五）');
  });
  test('marks events in preparation and finished events', () => {
    const result = run(promoCalendar, { year: '2026', today: '2026-12-20' });
    const rows = result.tables![0]!.rows;
    expect(rows.find((r) => r[0] === '雙 11')?.[4]).toBe('已結束');
    expect(rows.find((r) => r[0] === '聖誕節')?.[4]).toBe('準備中，剩 5 天');
    expect(result.metrics[1]).toMatchObject({ value: '1 個', tone: 'warn' });
    // 2026 dates from the DGPA calendar
    expect(rows.find((r) => r[0] === '端午節')?.[1]).toBe('2026-06-19（五）');
    const done = run(promoCalendar, { year: '2026', today: '2026-12-31' });
    expect(done.metrics[0]?.value).toBe('2026 年的檔期都已結束');
  });
  test('filters by category and keeps large events', () => {
    const rows = run(promoCalendar, { category: 'food', today: '2026-12-20' }).tables![0]!.rows;
    expect(rows.map((r) => r[0])).toContain('中元節');
    expect(rows.map((r) => r[0])).toContain('618');
    expect(rows.map((r) => r[0])).not.toContain('520');
    expect(rows.find((r) => r[0] === '端午節')?.[5]).toBe('是');
  });
  test('rejects unsupported years and invalid dates', () => {
    expect(() => run(promoCalendar, { year: '2028' })).toThrow('目前只有');
    expect(() => run(promoCalendar, { today: '2026-02-30' })).toThrow('不是有效的日期');
    expect(() => run(promoCalendar, { today: '12/20' })).toThrow('YYYY-MM-DD');
  });
});
