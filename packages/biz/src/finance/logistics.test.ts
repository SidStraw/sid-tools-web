import { describe, expect, test } from 'vite-plus/test';
import { defaultValues, InputError, type ToolSpec } from '../format';
import {
  crossBorderProfit,
  fulfillmentCapacity,
  landedCost,
  orderArrivals,
  shippingCompare,
  simulateFulfillment,
  stockPlanner,
} from './logistics';

const run = (spec: ToolSpec, overrides: Record<string, string> = {}) =>
  spec.compute({ ...defaultValues(spec.fields), ...overrides });

describe('landed cost', () => {
  test('computes CIF, taxes and per-unit landed cost', () => {
    // Goods at 32: A 8.5×100×32 = 27,200; B 22×40×32 = 28,160; C 30×20×32 = 19,200 → 74,560.
    // CIF = 74,560 + 3,000 + 200 = 77,760. Freight+insurance split by value.
    // Duty: A 28,367.38 × 5% = 1,418.37; C 20,024.03 × 10% = 2,002.40 → 3,420.77.
    // Excise: C (20,024.03 + 2,002.40) × 10% = 2,202.64.
    // VAT: (77,760 + 3,420.77 + 2,202.64) × 5% = 4,169.17. Trade fee 31.10 ≤ 100 → exempt.
    // Landed = 77,760 + 9,792.59 + 1,500 + 800 = 89,852.59; per unit ÷ 160 = 561.58.
    const result = run(landedCost);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$89,853',
      'NT$77,760',
      'NT$9,793',
      '10.9%',
      'NT$562',
    ]);
    expect(result.tables?.[0]?.rows.map((r) => r[6])).toEqual(['NT$321', 'NT$793', 'NT$1,302']);
    expect(result.notes?.join('')).toContain('推廣貿易服務費算出來在 100 元以下');
    expect(result.notes?.join('')).toContain('扣抵後到岸成本是 NT$85,683');
  });
  test('allocates charges by quantity when asked', () => {
    // Charges 5,500 ÷ 160 units = 34.375 each. A: (27,200 + 3,437.5 + 1,418.37 + 0 + 1,489.65) ÷ 100 = 335.45.
    const result = run(landedCost, { allocation: 'quantity' });
    expect(result.tables?.[0]?.rows.map((r) => r[6])).toEqual(['NT$335', 'NT$775', 'NT$1,265']);
    expect(result.metrics[0]?.value).toBe('NT$89,853');
  });
  test('a different exchange rate changes the total', () => {
    expect(run(landedCost, { rate: '30' }).metrics[0]?.value).toBe('NT$84,606');
  });
  test('exempts shipments at or below NT$2,000 unless switched off', () => {
    const base = {
      items: 'X,50,1,10,0',
      freight: '300',
      insurance: '0',
      brokerage: '0',
      domestic: '0',
    };
    // CIF = 50 × 32 + 300 = 1,900 ≤ 2,000 → no taxes.
    const exempt = run(landedCost, base);
    expect(exempt.metrics[0]?.value).toBe('NT$1,900');
    expect(exempt.metrics[2]?.value).toBe('NT$0');
    expect(exempt.notes?.[0]).toContain('免徵');
    // Duty 190; VAT (1,900 + 190) × 5% = 104.5; total 2,194.5.
    const taxed = run(landedCost, { ...base, lowValue: 'false' });
    expect(taxed.metrics[0]?.value).toBe('NT$2,195');
  });
  test('charges the trade promotion fee above NT$100', () => {
    // CIF 1,000 × 10 × 30 = 300,000; VAT 15,000; fee 300,000 × 0.04% = 120.
    const result = run(landedCost, {
      items: '品名,單價,數量,關稅,貨物稅\nX,1000,10,0',
      rate: '30',
      freight: '0',
      insurance: '0',
      brokerage: '0',
      domestic: '0',
    });
    expect(result.metrics[0]?.value).toBe('NT$315,120');
    expect(result.tables?.[1]?.rows[5]?.[1]).toBe('NT$120');
  });
  test('rejects missing or malformed item rows', () => {
    expect(() => run(landedCost, { items: '' })).toThrow('至少填一項');
    expect(() => run(landedCost, { items: 'X,abc,1,0' })).toThrow('第 1 行的「外幣單價」要填數字');
    expect(() => run(landedCost, { items: 'X,1,1.5,0' })).toThrow('整數');
    expect(() => run(landedCost, { items: 'X,1,1' })).toThrow('缺少「關稅稅率」');
    expect(() => run(landedCost, { items: 'X,0,1,0' })).toThrow('貨價合計要大於 0');
    expect(() => run(landedCost, { rate: '0' })).toThrow(InputError);
  });
});

describe('cross-border profit', () => {
  test('ranks markets by per-unit profit', () => {
    // Singapore: 39 × 24 = 936; GST 936 × 9% = 84.24; fees 936 × 15% = 140.4; FX 14.04.
    // Profit = 936 − 300 − 30 − 200 − 84.24 − 140.4 − 14.04 = 167.32, margin 17.9%.
    const result = run(crossBorderProfit);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '新加坡 NT$167',
      '17.9%',
      '7 / 7 個',
      'NT$330',
    ]);
    // Japan: 3,980 × 0.21 = 835.8 → 835.8 − 330 − 250 − 83.58 − 108.65 − 12.54 = 51.03.
    expect(result.tables?.[0]?.rows[0]).toEqual([
      '日本',
      'NT$836',
      'NT$250',
      'NT$84',
      'NT$109',
      'NT$13',
      'NT$51',
      '6.1%',
    ]);
    expect(result.notes?.[0]).toContain('日本、韓國、泰國、美國、歐洲有賺錢，但利潤率低於目標 15%');
  });
  test('product cost shifts every market', () => {
    // Singapore 167.32 − 100 = 67.32; US 156.30 − 100 = 56.30.
    expect(run(crossBorderProfit, { cost: '400' }).metrics[0]?.value).toBe('新加坡 NT$67');
  });
  test('flags losing markets', () => {
    const result = run(crossBorderProfit, { cost: '700' });
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.metrics[2]?.value).toBe('0 / 7 個');
    expect(result.notes?.[0]).toContain('每賣一件會虧錢');
  });
  test('duty compounds into import tax', () => {
    // 100 × 10 = 1,000; duty 100; tax (1,000 + 100) × 10% = 110; no other costs → 790.
    const result = run(crossBorderProfit, {
      cost: '0',
      handling: '0',
      payment: '0',
      fx: '0',
      markets: '甲,10,100,0,10,10,0',
    });
    expect(result.metrics[0]?.value).toBe('甲 NT$790');
  });
  test('rejects bad market rows', () => {
    expect(() => run(crossBorderProfit, { markets: '' })).toThrow('至少填一個市場');
    expect(() => run(crossBorderProfit, { markets: '甲,10,100,0,10,120,0' })).toThrow(
      '「進口稅」不能大於 100',
    );
  });
});

describe('shipping compare', () => {
  test('picks the cheapest carrier that fits', () => {
    // 30 + 20 + 15 = 65 cm, 1.5 kg: home delivery 90-cm tier 170, convenience store 60, post 120.
    const result = run(shippingCompare);
    expect(result.metrics.map((m) => m.value)).toEqual([
      'NT$60（超商店到店）',
      '65 公分',
      '1.5 公斤',
      'NT$30,000',
    ]);
    expect(result.tables?.[0]?.rows.map((r) => r[3])).toEqual(['NT$170', 'NT$60', 'NT$120']);
    // (170 − 60) × 500 = 55,000.
    expect(result.notes?.join('')).toContain('每月省 NT$55,000');
  });
  test('oversized parcels drop out of smaller services', () => {
    // 30 + 20 + 60 = 110 cm > 105 → store pickup out; home 120-cm tier 210; post 120.
    const result = run(shippingCompare, { height: '60' });
    expect(result.metrics[0]?.value).toBe('NT$120（郵局包裹）');
    expect(result.tables?.[0]?.rows[1]?.[2]).toBe('超過上限');
    expect(result.notes?.[0]).toContain('超商店到店');
  });
  test('uses volumetric weight when a divisor is set', () => {
    // 40 × 40 × 40 ÷ 6000 = 10.67 kg > 2 kg → 20-kg tier 300.
    const result = run(shippingCompare, {
      length: '40',
      width: '40',
      height: '40',
      weight: '2',
      rates: '快遞,200,10,200,6000,2\n快遞,200,20,300,6000,2',
    });
    expect(result.metrics[0]?.value).toBe('NT$300（快遞）');
    expect(result.tables?.[0]?.rows[0]?.[1]).toBe('10.67 公斤');
    expect(result.notes?.join('')).toContain('按材積計費');
  });
  test('reports when nothing fits and rejects bad input', () => {
    const result = run(shippingCompare, { weight: '30' });
    expect(result.metrics[0]?.value).toBe('沒有可用的物流');
    expect(result.metrics[3]?.value).toBe('—');
    expect(() => run(shippingCompare, { length: '0' })).toThrow('都要大於 0');
    expect(() => run(shippingCompare, { rates: '' })).toThrow('至少填一個計費級距');
    expect(() => run(shippingCompare, { rates: '甲,60,x,100' })).toThrow('「重量上限」要填數字');
  });
});

describe('fulfillment capacity', () => {
  test('splits orders between first, middle and last days', () => {
    expect(orderArrivals(3000, 4, 0.4, 0.2)).toEqual([1200, 600, 600, 600]);
    expect(orderArrivals(1000, 2, 0.7, 0.2)).toEqual([700, 300]);
    expect(orderArrivals(500, 1, 0.4, 0.2)).toEqual([500]);
    // 3.3, 3.4, 3.3 round to 3, 3, 3; the last day takes the leftover 1.
    expect(orderArrivals(10, 3, 0.33, 0.33)).toEqual([3, 3, 4]);
    expect(() => orderArrivals(100, 3, 0.6, 0.5)).toThrow('不能超過 100%');
  });
  test('simulates FIFO shipping across a weekend', () => {
    // 4 packers × 20/h: 480 before cutoff, 160 overtime. Sale starts Wednesday.
    // Wed 1,200 in: 480 ship Wed, 160 ship Thu, 560 left. Thu: 480 old ship Thu,
    // 80 old + 80 new ship Fri, 520 left. Fri: 480 ship Fri, 40 Thu orders + 120 Fri orders
    // packed in overtime ship Monday → Thursday orders wait 4 days.
    // Sat 600 in, no work Sat/Sun → backlog 480 + 600 = 1,080. Mon/Tue clear the rest.
    const result = run(fulfillmentCapacity);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '4 天',
      '640 單',
      '480 單',
      '1,080 單',
      '第 7 天（週二）',
      '5 人',
    ]);
    expect(result.metrics[0]?.tone).toBe('bad');
    expect(result.notes?.[1]).toBe('打包人數加到 5 人就守得住承諾。');
    expect(result.notes?.[2]).toMatch(/最多接 [\d,]+ 單/);
    expect(result.tables?.[0]?.rows).toHaveLength(7);
    expect(result.tables?.[0]?.rows[3]).toEqual(['第 4 天（週六）', '600', '0', '0', '1,080']);
  });
  test('five packers keep a three-day promise', () => {
    const result = run(fulfillmentCapacity, { people: '5' });
    expect(result.metrics[0]?.value).toBe('3 天');
    expect(result.metrics[0]?.tone).toBe('good');
  });
  test('weekend orders cannot be fixed by more staff', () => {
    // Saturday-only sale with Mon–Fri shipping: earliest shipment is Monday, 2 days later.
    const result = run(fulfillmentCapacity, {
      startDay: '5',
      days: '1',
      promise: '1',
      orders: '100',
    });
    expect(result.metrics[0]?.value).toBe('2 天');
    expect(result.metrics[5]?.value).toBe('加人也守不住');
    expect(result.notes?.[1]).toContain('增加出貨日');
  });
  test('the simulation tracks waits per order batch', () => {
    const sim = simulateFulfillment({
      people: 1,
      perHour: 10,
      cutoffHours: 1,
      overtimeHours: 0,
      workDays: 7,
      startDay: 0,
      arrivals: [30],
    });
    // 10 per day: shipped on days 0, 1, 2.
    expect(sim.maxWait).toBe(2);
    expect(sim.lastShipDay).toBe(2);
    expect(sim.maxBacklog).toBe(20);
  });
  test('rejects input with no capacity', () => {
    expect(() => run(fulfillmentCapacity, { perHour: '0' })).toThrow('要大於 0');
    expect(() => run(fulfillmentCapacity, { cutoffHours: '0', overtimeHours: '0' })).toThrow(
      '至少要有一項大於 0',
    );
    expect(() => run(fulfillmentCapacity, { people: '0' })).toThrow('不能小於 1');
    expect(() => run(fulfillmentCapacity, { firstShare: '90' })).toThrow('不能超過 100%');
  });
});

describe('stock planner', () => {
  test('computes safety stock, reorder point and event quantity', () => {
    // σ = 0.4 × 20 = 8; SS = 1.6449 × 8 × √14 (3.7417) = 49.24 → 50; ROP = 280 + 49.24 → 330.
    // Order = 20 × 30 = 600. Days left (500 − 330) ÷ 20 = 8.5.
    // Event: μ = (300 + 2,000 + 900) ÷ 6 = 533.33, σ = 100, CR = 200 ÷ 280 = 0.714,
    // z = 0.566 → 533.33 + 56.6 = 589.9 → 590.
    const result = run(stockPlanner);
    expect(result.metrics.map((m) => m.value)).toEqual([
      '330 件',
      '50 件',
      '600 件',
      '8.5 天',
      '590 件',
    ]);
    // 90%: z 1.28 → SS 38.36 → 39, ROP 319. 99%: z 2.33 → SS 69.63 → 70, ROP 350.
    expect(result.tables?.[0]?.rows).toEqual([
      ['90%', '1.28', '39 件', '319 件'],
      ['95%', '1.64', '50 件', '330 件'],
      ['97.5%', '1.96', '59 件', '339 件'],
      ['99%', '2.33', '70 件', '350 件'],
    ]);
  });
  test('doubling daily sales doubles the buffer', () => {
    // σ = 16 → SS 98.47 → 99; ROP 560 + 98.47 → 659.
    expect(run(stockPlanner, { daily: '40' }).metrics[0]?.value).toBe('659 件');
  });
  test('flags stock already below the reorder point', () => {
    const result = run(stockPlanner, { stock: '300' });
    expect(result.metrics[3]?.value).toBe('現在');
    expect(result.metrics[3]?.tone).toBe('bad');
    expect(result.notes?.[1]).toContain('現在就要叫貨');
  });
  test('cheap overstock pushes the event quantity up; zero demand needs no reorder', () => {
    // CR = 200 ÷ 200 = 1 → stock the optimistic case.
    expect(run(stockPlanner, { overstock: '0' }).metrics[4]?.value).toBe('900 件');
    // Equal estimates → no spread → mean.
    expect(run(stockPlanner, { low: '500', high: '500' }).metrics[4]?.value).toBe('500 件');
    const idle = run(stockPlanner, { daily: '0' });
    expect(idle.metrics[0]?.value).toBe('0 件');
    expect(idle.metrics[3]?.value).toBe('—');
  });
  test('rejects inconsistent estimates and invalid choices', () => {
    expect(() => run(stockPlanner, { low: '600' })).toThrow('悲觀 ≤ 最可能 ≤ 樂觀');
    expect(() => run(stockPlanner, { margin: '0', overstock: '0' })).toThrow('不能都是 0');
    expect(() => run(stockPlanner, { variability: 'x' })).toThrow('銷量波動');
    expect(() => run(stockPlanner, { service: '50' })).toThrow('服務水準');
    expect(() => run(stockPlanner, { daily: '-1' })).toThrow('不能小於 0');
  });
});
