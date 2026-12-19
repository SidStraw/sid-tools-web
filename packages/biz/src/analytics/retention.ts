import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ResultTable,
  type ToolSpec,
} from '../format';
import { formatDay, formatMonth, monthIndex } from './dates';
import {
  groupCustomers,
  intervals,
  limitRows,
  overallCycle,
  readOrders,
  referenceDay,
  type Customer,
} from './orders';
import { median, quantile } from './stats';
import { cell } from './table';

/** Sample orders shared by the customer tools: 19 orders from 9 members, Jul–Dec 2026. */
export const sampleOrders = `會員,日期,金額
C01,2026-07-03,1200
C02,2026-07-10,800
C03,2026-07-18,2500
C01,2026-08-05,900
C04,2026-08-02,600
C02,2026-08-20,650
C05,2026-08-25,3200
C01,2026-09-04,1500
C06,2026-09-09,450
C04,2026-09-15,750
C05,2026-10-10,2800
C07,2026-10-15,980
C01,2026-11-05,1300
C07,2026-11-14,1020
C08,2026-11-20,1500
C05,2026-11-28,3000
C02,2026-12-01,700
C01,2026-12-04,1250
C09,2026-12-10,680`;

const ordersHint = '需要顧客、日期、金額三欄，可以直接從試算表複製貼上。';

/** Average gap of a customer with two or more purchase days, else the fallback. */
export function customerCycle(customer: Customer, fallback: number): number {
  return customer.days.length >= 2
    ? (customer.last - customer.first) / (customer.days.length - 1)
    : fallback;
}

const churnFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: sampleOrders,
    rows: 10,
    hint: ordersHint,
  },
  {
    key: 'asOf',
    label: '計算基準日',
    kind: 'date',
    default: '',
    hint: '空白時用資料中最晚的訂單日期。',
  },
  {
    key: 'medium',
    label: '中風險門檻',
    kind: 'number',
    default: '1.5',
    unit: '倍週期',
    min: 0.1,
    max: 50,
    step: 0.1,
    hint: '距離上次購買超過回購週期的幾倍算中風險。',
  },
  {
    key: 'high',
    label: '高風險門檻',
    kind: 'number',
    default: '3',
    unit: '倍週期',
    min: 0.1,
    max: 50,
    step: 0.1,
  },
] as const satisfies readonly FieldSpec[];

const churnActions = {
  高: '寄送有期限的回購優惠，並附上次購買商品的補貨提醒。',
  中: '推薦和上次購買相關的商品，提醒會員點數或權益。',
  低: '維持一般溝通頻率，不需要額外優惠。',
} as const;

export const churnRisk: ToolSpec = {
  id: 'churn-risk',
  fields: churnFields,
  compute(values) {
    const medium = readNumber(values, churnFields, 'medium');
    const high = readNumber(values, churnFields, 'high');
    if (high <= medium) throw new InputError('「高風險門檻」要大於「中風險門檻」。');
    const { orders } = readOrders(readText(values, 'orders'));
    const asOf = referenceDay(readText(values, 'asOf'), '計算基準日', orders);
    const customers = groupCustomers(orders);
    const cycle = overallCycle(customers);
    if (!Number.isFinite(cycle) || cycle <= 0)
      throw new InputError('資料中沒有人買過兩次以上，無法算出回購週期。');
    const scored = customers
      .map((c) => {
        const own = customerCycle(c, cycle);
        const since = asOf - c.last;
        const ratio = since / own;
        const level = ratio >= high ? '高' : ratio >= medium ? '中' : '低';
        return { c, own, since, ratio, level } as const;
      })
      .sort((a, b) => b.ratio - a.ratio);
    const count = (level: string) => scored.filter((s) => s.level === level).length;
    const atRisk = scored.filter((s) => s.level !== '低');
    const highRevenue = scored.filter((s) => s.level === '高').reduce((t, s) => t + s.c.total, 0);
    const total = scored.length;
    const limited = limitRows(atRisk, '中高風險會員');
    const notes = [
      `整體回購週期（相鄰兩次購買間隔的中位數）是 ${formatNumber(cycle)} 天。`,
      ...(['高', '中', '低'] as const).map(
        (level) => `${level}風險（${count(level)} 人）：${churnActions[level]}`,
      ),
    ];
    if (highRevenue > 0)
      notes.push(`高風險會員過去累計消費 ${formatMoney(highRevenue)}，優先挽回這一群。`);
    if (limited.note) notes.push(limited.note);
    return {
      metrics: [
        {
          label: '高風險會員',
          value: `${count('高')} 人`,
          tone: count('高') / total > 0.3 ? 'bad' : count('高') > 0 ? 'warn' : 'good',
          note: formatPercent(count('高') / total),
        },
        {
          label: '中風險會員',
          value: `${count('中')} 人`,
          note: formatPercent(count('中') / total),
        },
        {
          label: '低風險會員',
          value: `${count('低')} 人`,
          note: formatPercent(count('低') / total),
        },
        { label: '整體回購週期', value: `${formatNumber(cycle)} 天` },
        { label: '計算基準日', value: formatDay(asOf) },
      ],
      tables: [
        {
          caption: '中高風險會員（依倍數排序）',
          headers: ['會員', '最後購買日', '距今天數', '回購週期', '倍數', '風險', '累計消費'],
          rows: limited.rows.map((s) => [
            s.c.id,
            formatDay(s.c.last),
            `${s.since} 天`,
            `${formatNumber(s.own)} 天`,
            `${s.ratio.toFixed(1)} 倍`,
            s.level,
            formatMoney(s.c.total),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '每位會員的回購週期：買過兩天以上的人用自己的平均間隔（(最後購買日 − 首購日) ÷ (購買天數 − 1)）；只買過一次的人用全體的回購週期。',
    '全體回購週期是所有相鄰兩次購買間隔的中位數。同一天的多筆訂單算一次。',
    '倍數 = 距離上次購買的天數 ÷ 回購週期，超過門檻就列為中或高風險。',
    '只看購買時間，沒有用到瀏覽、開信等互動資料。',
  ],
};

const cohortFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: sampleOrders,
    rows: 10,
    hint: '需要顧客和日期兩欄，金額可省略。',
  },
  {
    key: 'months',
    label: '追蹤月數',
    kind: 'integer',
    default: '5',
    unit: '個月',
    min: 1,
    max: 12,
  },
] as const satisfies readonly FieldSpec[];

export const cohortRetention: ToolSpec = {
  id: 'cohort-retention',
  fields: cohortFields,
  compute(values) {
    const months = readNumber(values, cohortFields, 'months');
    const { orders } = readOrders(readText(values, 'orders'), { amount: 'optional' });
    const customers = groupCustomers(orders);
    const lastMonth = Math.max(...orders.map((o) => monthIndex(o.date)));
    const monthsOf = (c: Customer) => new Set(c.orders.map((o) => monthIndex(o.date)));
    const cohorts = new Map<number, Customer[]>();
    for (const c of customers) {
      const first = monthIndex(c.orders[0]!.date);
      cohorts.set(first, [...(cohorts.get(first) ?? []), c]);
    }
    const sorted = [...cohorts].sort((a, b) => a[0] - b[0]);
    const rates = sorted.map(([start, members]) => {
      const sets = members.map(monthsOf);
      return Array.from({ length: months }, (_, i) => {
        const target = start + i + 1;
        if (target > lastMonth) return null;
        return sets.filter((s) => s.has(target)).length / members.length;
      });
    });
    const average = Array.from({ length: months }, (_, i) => {
      let weighted = 0;
      let size = 0;
      sorted.forEach(([, members], row) => {
        const rate = rates[row]![i];
        if (rate === null || rate === undefined) return;
        weighted += rate * members.length;
        size += members.length;
      });
      return size > 0 ? weighted / size : null;
    });
    const withM1 = sorted
      .map(([start, members], row) => ({ start, size: members.length, m1: rates[row]![0] }))
      .filter((r): r is { start: number; size: number; m1: number } => typeof r.m1 === 'number');
    const best = withM1.reduce<(typeof withM1)[number] | undefined>(
      (a, b) => (!a || b.m1 > a.m1 ? b : a),
      undefined,
    );
    const worst = withM1.reduce<(typeof withM1)[number] | undefined>(
      (a, b) => (!a || b.m1 < a.m1 ? b : a),
      undefined,
    );
    const notes: string[] = [];
    if (best && worst && best.start !== worst.start)
      notes.push(
        `${formatMonth(best.start)} 首購的會員次月回購率最高（${formatPercent(best.m1)}），${formatMonth(worst.start)} 最低（${formatPercent(worst.m1)}）。可以對照這兩個月的檔期和獲客管道。`,
      );
    const known = average.filter((v): v is number => v !== null);
    if (known.length >= 2) {
      const drop = known[0]! - known.at(-1)!;
      notes.push(
        `平均回購率從第 1 個月的 ${formatPercent(known[0]!)} 變成第 ${known.length} 個月的 ${formatPercent(known.at(-1)!)}，${drop >= 0 ? `減少 ${formatPercent(drop)}` : `增加 ${formatPercent(-drop)}`}。`,
      );
    }
    const small = sorted.filter(([, m]) => m.length < 30).length;
    if (small > 0) notes.push(`${small} 個同期群不到 30 人，回購率容易因為一兩個人大幅變動。`);
    const headers = [
      '首購月份',
      '人數',
      ...Array.from({ length: months }, (_, i) => `第 ${i + 1} 月`),
    ];
    const table: ResultTable = {
      caption: '各同期群的月回購率',
      headers,
      rows: [
        ...sorted.map(([start, members], row) => [
          formatMonth(start),
          formatNumber(members.length),
          ...rates[row]!.map((r) => (r === null ? '—' : formatPercent(r, 0))),
        ]),
        [
          '加權平均',
          formatNumber(customers.length),
          ...average.map((r) => (r === null ? '—' : formatPercent(r, 0))),
        ],
      ],
    };
    return {
      metrics: [
        {
          label: '第 1 個月平均回購率',
          value: average[0] === null || average[0] === undefined ? '—' : formatPercent(average[0]),
        },
        {
          label: `第 ${months} 個月平均回購率`,
          value: average.at(-1) === null ? '—' : formatPercent(average.at(-1)!),
        },
        { label: '同期群數', value: `${sorted.length} 個` },
        { label: '顧客數', value: `${formatNumber(customers.length)} 人` },
      ],
      tables: [table],
      notes,
    };
  },
  limits: [
    '依顧客第一筆訂單的月份分群。第 n 月回購率 = 首購月份往後第 n 個日曆月有下單的人數 ÷ 該群人數。',
    '資料還沒涵蓋到的月份顯示「—」，不算進平均。',
    '加權平均依各群人數加權，只算有資料的同期群。',
    '資料開始前就是舊客的人，會被誤判成第一個月的新客；請貼上從開店或足夠早以前開始的訂單。',
  ],
};

const sampleCategoryOrders = `會員,日期,金額,品類
C01,2026-07-03,1200,保養
C01,2026-08-02,900,保養
C01,2026-09-01,1500,保養
C01,2026-10-03,1100,保養
C02,2026-07-10,800,咖啡
C02,2026-07-31,650,咖啡
C02,2026-08-21,700,咖啡
C02,2026-09-14,720,咖啡
C03,2026-08-05,450,咖啡
C03,2026-08-26,480,咖啡
C04,2026-07-20,2500,保養
C04,2026-09-25,2300,保養
C05,2026-09-02,680,咖啡
C05,2026-09-30,700,咖啡
C05,2026-10-20,690,咖啡`;

const repurchaseFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: sampleCategoryOrders,
    rows: 10,
    hint: '需要顧客和日期兩欄；有品類欄時會分品類計算。',
  },
  {
    key: 'asOf',
    label: '計算基準日',
    kind: 'date',
    default: '',
    hint: '空白時用資料中最晚的訂單日期。',
  },
  {
    key: 'lead',
    label: '推播時間點',
    kind: 'percent',
    default: '80',
    unit: '% 週期',
    min: 10,
    max: 150,
    hint: '80 代表在回購週期走到 80% 時推播。',
  },
] as const satisfies readonly FieldSpec[];

export const repurchaseCycle: ToolSpec = {
  id: 'repurchase-cycle',
  fields: repurchaseFields,
  compute(values) {
    const lead = readNumber(values, repurchaseFields, 'lead');
    const { orders, extra } = readOrders(readText(values, 'orders'), {
      amount: 'optional',
      extra: [
        {
          key: 'category',
          label: '品類',
          names: ['品類', '類別', '商品類別', '分類', 'category'],
          optional: true,
        },
      ],
    });
    const asOf = referenceDay(readText(values, 'asOf'), '計算基準日', orders);
    const categoryIndex = extra.category ?? -1;
    const byCategory = new Map<string, typeof orders>();
    for (const o of orders) {
      const key = categoryIndex >= 0 ? cell(o.cells, categoryIndex) || '未分類' : '全部';
      byCategory.set(key, [...(byCategory.get(key) ?? []), o]);
    }
    const categoryRows: string[][] = [];
    const cycles = new Map<string, number>();
    for (const [name, list] of [...byCategory].sort((a, b) => a[0].localeCompare(b[0]))) {
      const gaps = groupCustomers(list).flatMap((c) => intervals(c.days));
      const cycle = median(gaps);
      if (Number.isFinite(cycle)) cycles.set(name, cycle);
      categoryRows.push([
        name,
        formatNumber(gaps.length),
        gaps.length ? `${formatNumber(cycle)} 天` : '—',
        gaps.length
          ? `${formatNumber(quantile(gaps, 0.25))}～${formatNumber(quantile(gaps, 0.75))} 天`
          : '—',
        gaps.length ? `第 ${Math.round(cycle * lead)} 天` : '—',
      ]);
    }
    const allGaps = groupCustomers(orders).flatMap((c) => intervals(c.days));
    if (allGaps.length === 0) throw new InputError('資料中沒有人買過兩次以上，無法算出回購週期。');
    const overall = median(allGaps);
    const schedule = groupCustomers(orders)
      .map((c) => {
        const lastOrder = c.orders.at(-1)!;
        const category =
          categoryIndex >= 0 ? cell(lastOrder.cells, categoryIndex) || '未分類' : '全部';
        const cycle = cycles.get(category) ?? overall;
        const push = c.last + Math.round(cycle * lead);
        const expected = c.last + Math.round(cycle);
        const status = push < asOf ? '已過推播日' : push - asOf <= 7 ? '7 天內' : '之後';
        return { c, category, push, expected, status };
      })
      .sort((a, b) => a.push - b.push);
    const due = schedule.filter((s) => s.status !== '之後').length;
    const limited = limitRows(schedule, '推播名單');
    const notes = [
      `相鄰兩次購買間隔的中位數是 ${formatNumber(overall)} 天，一半的回購落在 ${formatNumber(quantile(allGaps, 0.25))}～${formatNumber(quantile(allGaps, 0.75))} 天之間。`,
    ];
    if (due > 0) notes.push(`有 ${due} 位顧客已到或 7 天內就到推播時間。`);
    if (allGaps.length < 30) notes.push(`只有 ${allGaps.length} 個回購間隔，週期估計還不穩定。`);
    if (limited.note) notes.push(limited.note);
    return {
      metrics: [
        { label: '回購週期', value: `${formatNumber(overall)} 天`, note: '間隔中位數' },
        { label: '建議推播時間', value: `購買後第 ${Math.round(overall * lead)} 天` },
        { label: '近期該推播', value: `${due} 人` },
        { label: '回購間隔樣本', value: `${formatNumber(allGaps.length)} 個` },
      ],
      tables: [
        {
          caption: '各品類回購週期',
          headers: ['品類', '間隔樣本', '週期中位數', '中間一半落在', '推播時間'],
          rows: categoryRows,
        },
        {
          caption: '推播時間表',
          headers: ['顧客', '品類', '上次購買', '推播日', '預計回購日', '狀態'],
          rows: limited.rows.map((s) => [
            s.c.id,
            s.category,
            formatDay(s.c.last),
            formatDay(s.push),
            formatDay(s.expected),
            s.status,
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '回購間隔 = 同一位顧客相鄰兩個購買日相差的天數，同一天的多筆訂單算一次。週期取中位數，不受少數特別長的間隔影響。',
    '有品類欄時，只計算同一品類內的相鄰購買；顧客的推播日依最後一筆訂單的品類週期計算。',
    '推播日 = 上次購買日 + 週期 × 推播時間點，四捨五入到整天。',
  ],
};
