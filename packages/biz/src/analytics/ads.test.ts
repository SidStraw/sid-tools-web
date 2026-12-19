import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import {
  adPostEngagement,
  attributionModels,
  lineAdsObjective,
  metaAdsetDiagnosis,
  pathWeights,
} from './ads';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const column = (rows: readonly (readonly string[])[] | undefined, name: string, index: number) =>
  rows?.find((r) => r[0] === name)?.[index];

describe('ad-post-engagement', () => {
  test('splits posts by the engagement and cost-per-engagement medians', () => {
    // Engagement median (900 + 1,100) ÷ 2 = 1,000; CPE median (2.00 + 2.50) ÷ 2 = 2.25.
    const result = run(adPostEngagement);
    const rows = result.tables?.[0]?.rows ?? [];
    expect(rows.map((r) => [r[1], r[6]])).toEqual([
      ['開箱影片', '加碼複製'],
      ['新品預告', '有共鳴但成本高'],
      ['客人回饋', '加碼複製'],
      ['使用教學', '加碼複製'],
      ['早鳥優惠', '建議暫停'],
      ['限時折扣', '建議暫停'],
      ['幕後花絮', '便宜但互動少'],
      ['節日問候', '建議暫停'],
    ]);
    expect(rows[0]?.slice(2, 6)).toEqual(['2,400', 'NT$1.25', '4.00%', '7.5%']);
    expect(rows[0]?.[7]).toBe('https://www.facebook.com/1234567890/posts/111');
    // 17,800 ÷ 9,000 = 1.98.
    expect(result.metrics[1]?.value).toBe('NT$1.98');
  });
  test('handles posts without engagement and optional columns', () => {
    const result = run(adPostEngagement, {
      report: '廣告名稱\t花費\t曝光\t互動\nA\t100\t1000\t50\nB\t100\t1000\t0',
    });
    const rows = result.tables?.[0]?.rows ?? [];
    expect(rows[1]?.slice(3)).toEqual(['—', '0.00%', '—', '建議暫停', '—']);
  });
  test('asks for missing columns', () => {
    expect(() => run(adPostEngagement, { report: '名稱,花費,曝光\nA,1,2' })).toThrow(
      '找不到「互動」欄',
    );
  });
});

describe('meta-adset-diagnosis', () => {
  test('classifies ad sets and keeps total budget constant', () => {
    const result = run(metaAdsetDiagnosis);
    const rows = result.tables?.[0]?.rows;
    expect(result.metrics[0]?.value).toBe('3.81 倍');
    expect(rows?.map((r) => r[6])).toEqual([
      '換素材',
      '維持',
      '減碼或暫停',
      '減碼或暫停',
      '加碼',
      '加碼',
      '花費不足先觀察',
    ]);
    // Freed 26,000 − 20% raises 7,200 = 18,800, split by purchase value 142,500 : 30,000.
    expect(column(rows, '廣泛受眾', 7)).toBe('NT$51,530');
    expect(column(rows, '影片觀看再行銷', 7)).toBe('NT$10,470');
  });
  test('frequency and click-through thresholds change the advice', () => {
    const rows = run(metaAdsetDiagnosis, { frequency: '4', ctr: '0.5' }).tables?.[0]?.rows;
    expect(column(rows, '再行銷_30天', 6)).toBe('加碼');
    expect(column(rows, '類似受眾_1%', 6)).toBe('維持');
  });
  test('rejects a scale threshold below the target', () => {
    expect(() => run(metaAdsetDiagnosis, { scale: '2' })).toThrow('不能小於');
  });
});

describe('line-ads-objective', () => {
  test('ranks campaigns by target ÷ actual cost and reallocates budget', () => {
    const result = run(lineAdsObjective);
    const rows = result.tables?.[0]?.rows;
    // 60 ÷ 50 = 1.20 exactly counts as a winner; 300 ÷ 700 = 0.43 pauses.
    expect(rows?.map((r) => [r[0], r[5], r[6]])).toEqual([
      ['轉換_A', '1.33', '贏家加碼'],
      ['加好友_A', '1.20', '贏家加碼'],
      ['聊天_A', '1.13', '維持'],
      ['加好友_B', '0.60', '減碼'],
      ['聊天_B', '0.50', '樣本不足'],
      ['轉換_B', '0.43', '暫停'],
    ]);
    // Saved 360 split 600 : 720 → 763.6 and 916.4.
    expect(column(rows, '加好友_A', 8)).toBe('NT$764');
    expect(column(rows, '轉換_A', 8)).toBe('NT$916');
    expect(result.metrics[2]?.value).toBe('NT$2,600');
    expect(column(result.tables?.[1]?.rows, '加好友_A', 3)).toBe('16.7%');
  });
  test('leaves savings unassigned when nobody wins', () => {
    const result = run(lineAdsObjective, { friendCost: '30', roas: '10' });
    expect(result.metrics[0]?.value).toBe('沒有');
    expect(result.notes?.some((n) => n.includes('先不分配'))).toBe(true);
  });
  test('requires a known objective', () => {
    const report =
      '活動名稱,目標,花費,曝光,點擊,上線天數,每日預算,成果數\nA,品牌知名度,1,1,1,5,1,1';
    expect(() => run(lineAdsObjective, { report })).toThrow('第 2 列的「目標」');
  });
});

describe('attribution-models', () => {
  test('path weights follow the standard definitions', () => {
    const w = pathWeights([0, 1, 2, 3], 3, 7, 0.4);
    [0.4, 0.1, 0.1, 0.4].forEach((v, i) => expect(w.position[i]).toBeCloseTo(v, 12));
    expect(w.linear).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect(w.first).toEqual([1, 0, 0, 0]);
    expect(w.last).toEqual([0, 0, 0, 1]);
    // A touch one half-life earlier gets half the weight: 0.5 : 1 → 1/3 and 2/3.
    const decay = pathWeights([0, 7], 7, 7, 0.4).decay;
    expect(decay[0]).toBeCloseTo(1 / 3);
    expect(decay[1]).toBeCloseTo(2 / 3);
    expect(pathWeights([5, 6], 6, 7, 0.4).position).toEqual([0.5, 0.5]);
  });
  test('credits the sample paths under each model', () => {
    const result = run(attributionModels);
    const rows = result.tables?.[0]?.rows;
    // Last: LINE 1,200 + 2,000; first: FB 1,200 + 2,000; linear FB 400 + 500; position FB 480 + 800.
    expect(rows?.find((r) => r[0] === 'LINE')?.slice(1, 4)).toEqual(['NT$3,200', 'NT$0', 'NT$900']);
    expect(rows?.find((r) => r[0] === 'FB 廣告')?.slice(1, 6)).toEqual([
      'NT$0',
      'NT$3,200',
      'NT$900',
      'NT$489',
      'NT$1,280',
    ]);
    expect(rows?.find((r) => r[0] === 'Google 搜尋')?.[5]).toBe('NT$2,140');
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual([
      '4',
      'NT$5,500',
      '2.5 個接觸點',
    ]);
  });
  test('the lookback window drops old touches', () => {
    const rows = run(attributionModels, { lookback: '10' }).tables?.[0]?.rows;
    expect(column(rows, 'FB 廣告', 2)).toBe('NT$1,200');
    expect(column(rows, 'IG', 2)).toBe('NT$2,800');
  });
  test('needs at least one conversion', () => {
    expect(() =>
      run(attributionModels, {
        touches: 'user_id,channel,timestamp,conversion_value\nU1,FB,2026-12-01,0',
      }),
    ).toThrow('沒有轉換金額大於 0');
  });
});
