import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from './format';
import {
  bundlePricing,
  listingCheck,
  menuMatrix,
  productSchema,
  productStage,
  reorderPoint,
  titleScore,
} from './rules';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });
const table = (spec: ToolSpec, caption: string, overrides: Record<string, string> = {}) =>
  run(spec, overrides).tables!.find((t) => t.caption === caption)!;

describe('title score', () => {
  test('gives full marks when every rule passes', () => {
    const result = run(titleScore);
    expect(result.metrics[0]?.value).toBe('100 分');
    expect(result.metrics[1]?.value).toBe('37 字');
    expect(result.metrics[2]?.value).toBe('3 / 3');
  });
  test('scores each rule with its reason', () => {
    const rows = table(titleScore, '逐項評分', {
      title: '特價 熱銷 保溫瓶 保溫瓶 保溫瓶 不鏽鋼 山嵐',
      keywords: '保溫瓶、500ml',
      minLength: '30',
    }).rows;
    // keyword 1 of 2 → 10; length 24 of 30 → 16; brand at index 22 → 10; no spec → 0;
    // 特價、熱銷 and 保溫瓶 ×3 → 3 violations → 0
    expect(rows.map((r) => r[2])).toEqual(['10 / 20', '16 / 20', '10 / 20', '0 / 20', '0 / 20']);
    expect(rows[0]?.[3]).toContain('缺少：500ml');
    expect(rows[4]?.[3]).toContain('特價、熱銷');
    expect(rows[4]?.[3]).toContain('重複堆疊：保溫瓶');
    expect(
      run(titleScore, {
        title: '特價 熱銷 保溫瓶 保溫瓶 保溫瓶 不鏽鋼 山嵐',
        keywords: '保溫瓶、500ml',
        minLength: '30',
      }).metrics[0],
    ).toMatchObject({ value: '36 分', tone: 'bad' });
  });
  test('skips the brand rule when no brand is given and rescales', () => {
    const result = run(titleScore, {
      brand: '',
      title: '保溫瓶 500ml 316不鏽鋼 真空雙層 辦公通勤 大容量好攜帶',
    });
    const rows = result.tables![0]!.rows;
    expect(rows[2]?.[2]).toBe('不計分');
    expect(result.metrics[0]?.value).toBe('100 分');
  });
  test('zero length points above the maximum and keyword matching ignores case and spaces', () => {
    const rows = table(titleScore, '逐項評分', {
      maxLength: '30',
      keywords: '316不鏽鋼、500ML',
    }).rows;
    expect(rows[0]?.[2]).toBe('20 / 20');
    expect(rows[1]?.[2]).toBe('0 / 20');
    expect(rows[1]?.[3]).toContain('超過上限 7 字');
  });
  test('rejects missing title, keywords and inverted limits', () => {
    expect(() => run(titleScore, { title: ' ' })).toThrow('商品標題');
    expect(() => run(titleScore, { keywords: '、,' })).toThrow('目標關鍵字');
    expect(() => run(titleScore, { minLength: '80' })).toThrow(InputError);
  });
});

describe('product schema', () => {
  test('builds title versions and valid JSON-LD', () => {
    const result = run(productSchema);
    expect(result.metrics[0]?.value).toBe('山嵐 真空保溫瓶 SL-200 500ml 316 不鏽鋼 辦公通勤');
    expect(result.metrics[1]?.value).toBe('8 / 8');
    const json = JSON.parse(result.tables![2]!.rows[1]![1]!);
    expect(json).toMatchObject({
      '@type': 'Product',
      sku: 'SL-200',
      brand: { name: '山嵐' },
      offers: { price: '890', priceCurrency: 'TWD', availability: 'https://schema.org/InStock' },
    });
  });
  test('flags missing fields and omits empty properties', () => {
    const result = run(productSchema, {
      brand: '',
      model: '',
      url: 'shop.example.com',
      price: '0',
      availability: 'OutOfStock',
    });
    expect(result.metrics[1]).toMatchObject({ value: '4 / 8', tone: 'warn' });
    const json = JSON.parse(result.tables![2]!.rows[1]![1]!);
    expect(json.brand).toBeUndefined();
    expect(json.sku).toBeUndefined();
    expect(json.offers.availability).toBe('https://schema.org/OutOfStock');
  });
  test('flags promotional words in the name', () => {
    const rows = table(productSchema, '逐項檢查', { name: '限時特價保溫瓶' }).rows;
    expect(rows.find((r) => r[0] === '名稱沒有促銷字')?.slice(1)).toEqual([
      '不符合',
      '找到：特價、限時',
    ]);
  });
  test('requires a product name', () => {
    expect(() => run(productSchema, { name: '' })).toThrow('商品名稱');
    expect(() => run(productSchema, { availability: 'Gone' })).toThrow('庫存狀態');
  });
});

describe('listing check', () => {
  test('lists each problem with row, column and fix', () => {
    const result = run(listingCheck);
    const problems = result.tables![0]!.rows.map((r) => `${r[0]}|${r[1]}|${r[2]}`);
    expect(problems).toEqual([
      '4|商品名稱|3 字，少於下限 10 字',
      '4|售價|售價是 0',
      '4|圖片數|0 張，少於 1 張',
      '4|規格|用「、」分隔，多數商品用「/」',
      '5|商品編號|和第 2 行重複',
      '5|售價|售價 590 高於原價 490',
      '7|售價|售價 12,000 高於原價 1,290',
      '7|售價|和中位數 890 元差超過 10 倍',
    ]);
    expect(result.metrics[0]).toMatchObject({ value: '8 個', tone: 'bad' });
    expect(result.metrics[2]?.value).toBe('3 筆');
  });
  test('checks price outliers only with five valid prices', () => {
    const rules = table(listingCheck, '檢查規則', { outlier: '5' }).rows;
    // valid prices 890, 990, 590, 650, 12000 → median 890; 12000 > 890 × 5
    expect(rules.find((r) => r[0] === '售價離群')?.[2]).toBe('1 個');
    const few = table(listingCheck, '檢查規則', {
      data: '商品編號,商品名稱,售價\nA1,山嵐 真空保溫瓶 500ml,890\nA2,山嵐 真空保溫瓶 750ml,99999',
    }).rows;
    expect(few.find((r) => r[0] === '售價離群')?.[1]).toContain('少於 5 筆');
  });
  test('applies a price ceiling and duplicate titles', () => {
    const result = run(listingCheck, {
      priceMax: '1000',
      data: '編號,名稱,售價\nB1,山嵐 真空保溫瓶 500ml,1200\nB2,山嵐 真空保溫瓶 500ml,900',
    });
    const problems = result.tables![0]!.rows.map((r) => r[2]);
    expect(problems).toEqual(['超過上限 1,000 元', '和第 2 行相同']);
  });
  test('passes a clean list', () => {
    const result = run(listingCheck, { data: '編號,名稱,售價\nC1,山嵐 真空保溫瓶 500ml,890' });
    expect(result.metrics[0]).toMatchObject({ value: '0 個', tone: 'good' });
    expect(result.notes).toContain('所有商品都通過檢查。');
  });
  test('rejects missing headers and inverted limits', () => {
    expect(() => run(listingCheck, { data: '名稱,售價\n保溫瓶,890' })).toThrow('商品編號');
    expect(() => run(listingCheck, { data: '編號,名稱,售價' })).toThrow('只有標題列');
    expect(() => run(listingCheck, { data: '' })).toThrow('請貼上');
    expect(() => run(listingCheck, { imageMin: '10', imageMax: '9' })).toThrow(InputError);
  });
});

describe('reorder point', () => {
  test('computes safety stock, reorder point, status and ABC class', () => {
    const rows = table(reorderPoint, '補貨建議').rows;
    // 保溫瓶 500ml: safety 84, ROP 12×14+84 = 252, stock 150 → 該下單, order 252+360−150 = 462
    expect(rows[0]).toEqual(['保溫瓶 500ml', '84', '252', '150', '12 天', '該下單', '462', 'A']);
    // 隨行杯: safety 140, ROP 280, stock 90 → 立即補貨
    expect(rows[2]?.[5]).toBe('立即補貨');
    // 杯刷: safety 56, ROP 136, stock 300 → 充足
    expect(rows[4]?.slice(5)).toEqual(['充足', '—', 'C']);
  });
  test('splits ABC by cumulative revenue before each item', () => {
    // monthly revenue: 隨行杯 354,000, 500ml 320,400, 750ml 178,200, 燜燒罐 116,100, 杯刷 28,800
    // total 997,500 → before shares 0, 35.5%, 67.6%, 85.5%, 97.1%
    const rows = table(reorderPoint, '補貨建議').rows;
    expect(rows.map((r) => r[7])).toEqual(['A', 'A', 'A', 'B', 'C']);
  });
  test('reports metrics and skips ABC without prices', () => {
    const result = run(reorderPoint, { data: '商品,日均銷量,補貨天數,現有庫存\n甲,0,7,10' });
    expect(result.metrics[0]?.value).toBe('0 項');
    expect(result.metrics[2]).toMatchObject({ value: '—', note: '沒有單價，無法分類' });
    expect(result.tables![0]!.rows[0]?.[4]).toBe('沒有銷量');
  });
  test('rejects bad cells and inverted ABC shares', () => {
    expect(() =>
      run(reorderPoint, { data: '商品,日均銷量,補貨天數,現有庫存\n甲,abc,7,10' }),
    ).toThrow('第 2 行的「日均銷量」要填數字。');
    expect(() =>
      run(reorderPoint, { data: '商品,日均銷量,補貨天數,現有庫存\n甲,-1,7,10' }),
    ).toThrow('負數');
    expect(() => run(reorderPoint, { aShare: '95', bShare: '90' })).toThrow(InputError);
  });
});

describe('product stage', () => {
  test('detects decline and builds a clearance path', () => {
    const result = run(productStage);
    // recent 3: 640, 600, 520 → 586.67; previous 3: 820, 790, 760 → 790; growth −25.7%
    expect(result.metrics[0]?.value).toBe('衰退期');
    expect(result.metrics[1]?.value).toBe('-25.7%');
    // stock days 2400 / (586.67 / 30) = 122.7
    expect(result.metrics[2]?.value).toBe('123 天');
    const path = result.tables!.find((t) => t.caption === '清倉折扣路徑')!.rows;
    expect(path.map((r) => r[1])).toEqual(['15% off', '30% off', '45% off']);
  });
  test('classifies growth, maturity and introduction', () => {
    const growth = '月份,銷量\n1,100\n2,110\n3,120\n4,150\n5,160\n6,170';
    expect(run(productStage, { data: growth }).metrics[0]?.value).toBe('成長期');
    const flat = '月份,銷量\n1,100\n2,100\n3,100\n4,95\n5,100\n6,105';
    expect(run(productStage, { data: flat }).metrics[0]?.value).toBe('成熟期');
    expect(run(productStage, { data: '1,10\n2,30\n3,50' }).metrics[0]?.value).toBe('導入期');
  });
  test('handles boundary growth at exactly the threshold', () => {
    // previous 100, recent 115 → exactly +15% counts as growth
    expect(run(productStage, { data: '1,100\n2,115', introMonths: '0' }).metrics[0]?.value).toBe(
      '成長期',
    );
    // exactly −10% counts as decline
    expect(run(productStage, { data: '1,100\n2,90', introMonths: '0' }).metrics[0]?.value).toBe(
      '衰退期',
    );
  });
  test('rejects too little data', () => {
    expect(() => run(productStage, { data: '月份,銷量\n1,100' })).toThrow('至少要有 2 個月');
    expect(() => run(productStage, { data: '1,100\n2,abc' })).toThrow('要填數字');
  });
});

describe('menu matrix', () => {
  test('classifies items with weighted average margin and 70% popularity', () => {
    const result = run(menuMatrix);
    // total qty 1890; weighted CM = (125×620+110×380+110×210+85×450+85×90+45×140)/1890 = 102.96
    expect(result.metrics[1]?.value).toBe('NT$103');
    // popularity line 1/6 × 0.7 = 11.7%
    expect(result.metrics[2]?.value).toBe('11.7%');
    const quadrants = result.tables![0]!.rows.map((r) => `${r[0]}:${r[6]}`);
    expect(quadrants).toEqual([
      '招牌牛肉麵:明星',
      '番茄蛋麵:明星',
      '紅燒排骨飯:潛力',
      '麻醬涼麵:主力',
      '滷味拼盤:待檢討',
      '酸辣湯:待檢討',
    ]);
    expect(result.metrics[3]?.value).toBe('2／1／1／2');
  });
  test('supports median thresholds', () => {
    const result = run(menuMatrix, { method: 'median' });
    // median CM = 97.5; median qty 295 → 15.6%
    expect(result.metrics[1]?.value).toBe('NT$98');
    expect(result.metrics[2]?.value).toBe('15.6%');
  });
  test('notes items sold below cost', () => {
    const result = run(menuMatrix, { data: '品項,成本,售價,月銷量\n甲,100,80,10\n乙,20,60,10' });
    expect(result.notes?.[0]).toContain('甲 的售價低於成本');
  });
  test('rejects single items and zero sales', () => {
    expect(() => run(menuMatrix, { data: '品項,成本,售價,月銷量\n甲,1,2,3' })).toThrow(
      '至少要有 2 個品項',
    );
    expect(() => run(menuMatrix, { data: '品項,成本,售價,月銷量\n甲,1,2,0\n乙,1,2,0' })).toThrow(
      '都是 0',
    );
  });
});

describe('bundle pricing', () => {
  test('finds the largest discount that keeps the target margin', () => {
    const result = run(bundlePricing);
    // list 1200, cost 395. 15% off → 1020, margin 61.3% ≥ 50%
    expect(result.metrics[0]).toMatchObject({
      value: 'NT$1,020',
      note: '比單買便宜 15%',
      tone: 'good',
    });
    expect(result.metrics[2]?.value).toBe('61.3%');
  });
  test('stops below the max discount when the margin runs out', () => {
    const result = run(bundlePricing, { target: '60', maxDiscount: '30' });
    // need price ≥ 395 / 0.4 = 987.5 → 17% off = 996 (67.1%… no) — check: 17% → 996 margin 60.3%; 18% → 984 margin 59.9%
    expect(result.metrics[0]?.value).toBe('NT$996');
    expect(result.metrics[0]?.note).toBe('比單買便宜 17%');
    const rows = result.tables![0]!.rows;
    expect(rows[3]?.[4]).toBe('是');
    expect(rows[4]?.[4]).toBe('否');
  });
  test('reports when even full price misses the target', () => {
    const result = run(bundlePricing, { target: '90' });
    expect(result.metrics[0]).toMatchObject({ value: '達不到目標毛利', tone: 'bad' });
  });
  test('rejects a single item', () => {
    expect(() => run(bundlePricing, { data: '商品,成本,售價\n甲,1,2' })).toThrow('至少要有 2 項');
  });
});
