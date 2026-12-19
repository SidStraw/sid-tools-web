import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, type ToolSpec } from '../format';
import {
  aiVisibilityScore,
  checkEventName,
  ga4EventPlan,
  ga4PageDiagnosis,
  gscDropDiagnosis,
  gscQuickWins,
} from './search';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('gsc-drop-diagnosis', () => {
  test('classifies each lost click by the documented rules', () => {
    const result = run(gscDropDiagnosis);
    // 手沖: rank 4.2 → 9.5 (+5.3, +126%); 濾杯: CTR 4% → 2.5%; 冷萃: impressions −50%;
    // 耳掛: both drop, impressions explain 1,000 × 2% = 20 vs CTR 1,500 × 0.67% = 10 → demand.
    expect(result.tables?.[1]?.rows.map((r) => [r[0], r[1]])).toEqual([
      ['手沖咖啡豆', '排名下滑'],
      ['咖啡濾杯推薦', '點閱率下滑'],
      ['冷萃咖啡做法', '需求下降'],
      ['耳掛咖啡', '需求下降'],
      ['磨豆機推薦', '消失'],
    ]);
    expect(result.tables?.[0]?.rows.map((r) => r[2])).toEqual(['50', '30', '60', '30', '0']);
    expect(result.metrics.slice(0, 3).map((m) => m.value)).toEqual([
      '-155 次',
      '需求下降',
      '170 次點擊',
    ]);
    expect(result.notes?.at(-1)).toBe('其他：新出現 1 項、上升 1 項、持平 1 項、樣本太少 1 項。');
  });
  test('a stricter rank threshold moves the rank drop to the next rule', () => {
    const rows = run(gscDropDiagnosis, { places: '6' }).tables?.[1]?.rows;
    expect(rows?.[0]?.slice(0, 2)).toEqual(['手沖咖啡豆', '點閱率下滑']);
  });
  test('detects cannibalisation when the later export has query and page columns', () => {
    const after =
      '查詢,網頁,點擊,曝光,排名\n手沖咖啡豆,/a,40,1500,8\n手沖咖啡豆,/b,30,1400,11\n冷萃咖啡做法,/c,30,750,5.6';
    const result = run(gscDropDiagnosis, { after });
    expect(result.tables?.[2]?.rows).toEqual([
      ['手沖咖啡豆', '/a', '51.7%'],
      ['', '/b', '48.3%'],
    ]);
  });
  test('asks for a query or page column', () => {
    expect(() => run(gscDropDiagnosis, { before: '點擊,曝光,排名\n1,2,3' })).toThrow(
      '找不到「查詢」或「網頁」欄',
    );
  });
});

describe('gsc-quick-wins', () => {
  test('estimates clicks from your own CTR at positions 4–10', () => {
    const result = run(gscQuickWins);
    // Target CTR (120 + 90 + 40) ÷ (3,000 + 2,500 + 4,000) = 2.63%; gains 106.6 + 76.7 + 55.8 + 41.4 = 280.5
    // per 28 days → 300.5 per 30 days.
    expect(result.metrics.map((m) => m.value)).toEqual(['301 次', '4 個', '2.63%', '1 個']);
    expect(result.tables?.[0]?.rows.map((r) => [r[0], r[5]])).toEqual([
      ['耳掛咖啡推薦', '107'],
      ['咖啡豆保存方法', '77'],
      ['磨豆機推薦', '56'],
      ['義式咖啡機比較', '41'],
    ]);
    // 拿鐵熱量 1% < half of the 4–6 bucket CTR (160 ÷ 7,000 = 2.29%).
    expect(result.tables?.[1]?.rows[0]).toEqual(['拿鐵熱量', '6.2', '1.00%', '2.29%']);
  });
  test('top-3 target and range filters', () => {
    expect(run(gscQuickWins, { band: '1-3' }).metrics[2]?.value).toBe('7.50%');
    expect(run(gscQuickWins, { from: '15', to: '20' }).metrics[1]?.value).toBe('2 個');
    expect(() => run(gscQuickWins, { from: '20', to: '11' })).toThrow('不能小於');
    expect(() => run(gscQuickWins, { report: '查詢,點擊,曝光,排名\nA,1,100,15' })).toThrow(
      '沒有排名 4～10 名',
    );
  });
});

describe('ga4-page-diagnosis', () => {
  test('splits pages by the session and conversion-rate medians', () => {
    const result = run(ga4PageDiagnosis);
    // Session median (1,800 + 2,400) ÷ 2 = 2,100; CVR median (1% + 2%) ÷ 2 = 1.5%; overall 375 ÷ 21,900.
    expect(result.metrics.map((m) => m.value)).toEqual([
      '1.71%',
      '3 頁',
      '3 頁',
      '3 頁',
      '2,100',
      '1.50%',
    ]);
    expect(result.tables?.[0]?.rows.map((r) => [r[0], r[5]])).toEqual([
      ['/blog/brewing-guide', '42'],
      ['/blog/latte-calories', '26'],
      ['/products/coffee-beans', '15.5'],
    ]);
    expect(result.tables?.[1]?.rows.map((r) => r[0])).toEqual([
      '/products/gift-box',
      '/sale',
      '/products/grinder',
    ]);
    expect(result.notes).toHaveLength(5);
  });
  test('uses engagement rate when there is no bounce rate', () => {
    const report = '網頁路徑,工作階段,轉換,參與率\n/a,1000,10,20%\n/b,500,20,80%';
    const result = run(ga4PageDiagnosis, { report });
    expect(result.tables?.find((t) => t.caption === '高跳出頁面')?.rows[0]?.slice(0, 1)).toEqual([
      '/a',
    ]);
  });
  test('needs at least two pages above the session floor', () => {
    expect(() => run(ga4PageDiagnosis, { minSessions: '5000' })).toThrow('不到 2 個');
  });
});

describe('ga4-event-plan', () => {
  test('lists ecommerce events in priority order and checks existing names', () => {
    const result = run(ga4EventPlan);
    expect(result.metrics.map((m) => m.value)).toEqual(['15 個', '2 個', '3 個']);
    expect(result.tables?.[0]?.rows[0]?.slice(0, 2)).toEqual(['1', 'view_item']);
    expect(result.tables?.[1]?.rows.map((r) => r[1])).toEqual([
      '錯誤',
      '建議',
      '通過',
      '錯誤',
      '通過',
    ]);
  });
  test('lead sites track generate_lead as a key event', () => {
    const result = run(ga4EventPlan, {
      site: 'lead',
      account: 'false',
      search: 'false',
      existing: '',
    });
    expect(result.tables?.[0]?.rows).toEqual([
      [
        '1',
        'generate_lead',
        '表單送出成功（感謝頁或成功訊息）',
        'currency、value、lead_source',
        '是',
      ],
    ]);
    expect(result.metrics[2]?.value).toBe('未檢查');
  });
  test('event name rules', () => {
    expect(checkEventName('AddToCart')).toMatchObject({
      level: '建議',
      message: expect.stringContaining('add_to_cart'),
    });
    expect(checkEventName('page_view').level).toBe('錯誤');
    expect(checkEventName('sign-up').level).toBe('錯誤');
    expect(checkEventName('1st_visit').level).toBe('錯誤');
    expect(checkEventName('a'.repeat(41)).level).toBe('錯誤');
    expect(checkEventName('ga_custom').message).toContain('ga_');
    expect(checkEventName('MyEvent').message).toContain('小寫');
    expect(checkEventName('加入購物車').message).toContain('英文');
    expect(checkEventName('coupon_copy').level).toBe('通過');
  });
});

describe('ai-visibility-score', () => {
  test('counts appearances, first mentions and share of voice', () => {
    const result = run(aiVisibilityScore);
    // Brand mentions 2 + 0 + 2 + 0 = 4 of 9 total.
    expect(result.metrics.map((m) => m.value)).toEqual(['50.0%', '25.0%', '44.4%', '4 題']);
    expect(result.tables?.[0]?.rows.map((r) => [r[2], r[4]])).toEqual([
      ['第一個被提到', '山嵐咖啡'],
      ['沒有出現', '晨光咖啡'],
      ['有提到', '木子咖啡'],
      ['沒有出現', '—'],
    ]);
    expect(result.tables?.[1]?.rows[1]).toEqual(['晨光咖啡', '75.0%', '25.0%', '3', '33.3%']);
  });
  test('accepts competitor aliases and requires a brand', () => {
    const result = run(aiVisibilityScore, {
      competitors: '晨光咖啡/Morning',
      answers: 'Morning 和山嵐咖啡都不錯',
    });
    expect(result.tables?.[0]?.rows[0]?.[4]).toBe('晨光咖啡');
    expect(() => run(aiVisibilityScore, { brand: ' ' })).toThrow('請填寫「你的品牌名稱」');
  });
});
