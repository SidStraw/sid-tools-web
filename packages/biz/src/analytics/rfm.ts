import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import { formatDay } from './dates';
import {
  groupCustomers,
  limitRows,
  overallCycle,
  readOrders,
  referenceDay,
  type Customer,
} from './orders';
import { customerCycle, sampleOrders } from './retention';
import { rankScore } from './stats';
import { cell } from './table';

interface Segment {
  name: string;
  rule: string;
  action: string;
  test: (r: number, f: number, m: number) => boolean;
}

/** Ordered rules; the first match wins and the last one catches everything left. */
export const segments: readonly Segment[] = [
  {
    name: '核心顧客',
    rule: 'R≥4、F≥4、M≥4',
    action: '提供新品搶先買或專屬客服，不必用折扣刺激。',
    test: (r, f, m) => r >= 4 && f >= 4 && m >= 4,
  },
  {
    name: '忠實顧客',
    rule: 'R≥3、F≥4',
    action: '推薦加價購或組合商品，提高客單價。',
    test: (r, f) => r >= 3 && f >= 4,
  },
  {
    name: '高價值待挽回',
    rule: 'R≤2、F≥4',
    action: '一對一聯繫或寄送專屬回購禮，了解不再購買的原因。',
    test: (r, f) => r <= 2 && f >= 4,
  },
  {
    name: '新顧客',
    rule: 'R≥4、F=1',
    action: '首購後依回購週期提醒第二次購買，附上使用教學。',
    test: (r, f) => r >= 4 && f === 1,
  },
  {
    name: '潛力顧客',
    rule: 'R≥4、F=2～3',
    action: '推薦常一起購買的商品，引導養成固定購買。',
    test: (r) => r >= 4,
  },
  {
    name: '需要關注',
    rule: 'R=3、F≤3',
    action: '寄送和過去購買相關的內容或小額優惠。',
    test: (r) => r === 3,
  },
  {
    name: '有流失風險',
    rule: 'R=2、F≥3',
    action: '寄送限期回購優惠，提醒點數或會員權益。',
    test: (r, f) => r === 2 && f >= 3,
  },
  {
    name: '快要沉睡',
    rule: 'R=2、F≤2',
    action: '用熱銷商品或新品重新引起興趣。',
    test: (r) => r === 2,
  },
  {
    name: '沉睡顧客',
    rule: 'R=1、F≥2',
    action: '寄送喚醒優惠，回應率低就降低溝通頻率。',
    test: (_, f) => f >= 2,
  },
  {
    name: '已流失',
    rule: 'R=1、F=1',
    action: '只在大型檔期接觸，避免投入過多成本。',
    test: () => true,
  },
];

export function segmentOf(r: number, f: number, m: number): Segment {
  return segments.find((s) => s.test(r, f, m))!;
}

function parseCuts(raw: string, label: string): number[] {
  const cuts = raw
    .split(/[,，、\s]+/)
    .filter(Boolean)
    .map(Number);
  if (cuts.length !== 4 || cuts.some((c) => !Number.isFinite(c) || c < 0))
    throw new InputError(`「${label}」要填 4 個由小到大的數字，用逗號分隔。`);
  if (cuts.some((c, i) => i > 0 && c <= cuts[i - 1]!))
    throw new InputError(`「${label}」的 4 個數字要由小到大。`);
  return cuts;
}

/** Score 1–5 from four ascending cut points; higher values score higher. */
function cutScore(value: number, cuts: readonly number[]) {
  return 1 + cuts.filter((c) => value >= c).length;
}

export interface Scored {
  c: Customer;
  recency: number;
  r: number;
  f: number;
  m: number;
}

const rfmFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: sampleOrders,
    rows: 10,
    hint: '需要顧客、日期、金額三欄，一列一筆訂單。',
  },
  {
    key: 'asOf',
    label: '計算基準日',
    kind: 'date',
    default: '',
    hint: '空白時用資料中最晚的訂單日期。',
  },
  {
    key: 'method',
    label: '評分方式',
    kind: 'select',
    default: 'quintile',
    options: [
      { value: 'quintile', label: '五分位（依排名分成 5 等份）' },
      { value: 'custom', label: '自訂門檻' },
    ],
  },
  {
    key: 'rCuts',
    label: 'R 門檻',
    kind: 'text',
    default: '30, 60, 90, 180',
    unit: '天',
    hint: '自訂門檻時使用：距今天數小於等於第 1 個數字得 5 分，依序遞減。',
  },
  {
    key: 'fCuts',
    label: 'F 門檻',
    kind: 'text',
    default: '2, 3, 4, 6',
    unit: '次',
    hint: '購買次數達到第 1 個數字得 2 分，達到第 4 個數字得 5 分。',
  },
  {
    key: 'mCuts',
    label: 'M 門檻',
    kind: 'text',
    default: '1000, 2000, 4000, 8000',
    unit: '元',
  },
] as const satisfies readonly FieldSpec[];

export const rfmSegments: ToolSpec = {
  id: 'rfm-segments',
  fields: rfmFields,
  compute(values) {
    const { orders } = readOrders(readText(values, 'orders'));
    const asOf = referenceDay(readText(values, 'asOf'), '計算基準日', orders);
    const customers = groupCustomers(orders);
    const recencies = customers.map((c) => asOf - c.last);
    const counts = customers.map((c) => c.count);
    const totals = customers.map((c) => c.total);
    const custom = readText(values, 'method') === 'custom';
    let score: (c: Customer) => { r: number; f: number; m: number };
    if (custom) {
      const rCuts = parseCuts(readText(values, 'rCuts'), 'R 門檻');
      const fCuts = parseCuts(readText(values, 'fCuts'), 'F 門檻');
      const mCuts = parseCuts(readText(values, 'mCuts'), 'M 門檻');
      score = (c) => ({
        r: 5 - rCuts.filter((cut) => asOf - c.last > cut).length,
        f: cutScore(c.count, fCuts),
        m: cutScore(c.total, mCuts),
      });
    } else {
      score = (c) => ({
        r: rankScore(asOf - c.last, recencies, 5, true),
        f: rankScore(c.count, counts),
        m: rankScore(c.total, totals),
      });
    }
    const scored: Scored[] = customers.map((c) => ({ c, recency: asOf - c.last, ...score(c) }));
    const revenue = totals.reduce((a, b) => a + b, 0);
    const groupRows = segments
      .map((s) => {
        const members = scored.filter((x) => segmentOf(x.r, x.f, x.m) === s);
        const sumOf = (pick: (x: Scored) => number) => members.reduce((t, x) => t + pick(x), 0);
        return { s, members, money: sumOf((x) => x.c.total), sumOf };
      })
      .filter((g) => g.members.length > 0);
    const ranked = [...scored].sort((a, b) => b.c.total - a.c.total);
    const limited = limitRows(ranked, '會員');
    const top = groupRows.reduce((a, b) => (b.money > a.money ? b : a));
    const champions = groupRows.find((g) => g.s.name === '核心顧客');
    const notes = [
      `「${top.s.name}」貢獻最多營收：${formatMoney(top.money)}，占 ${formatPercent(top.money / revenue)}。`,
    ];
    const atRisk = groupRows.find((g) => g.s.name === '高價值待挽回');
    if (atRisk)
      notes.push(
        `有 ${atRisk.members.length} 位常買的會員已經很久沒回來，過去累計消費 ${formatMoney(atRisk.money)}，優先聯繫。`,
      );
    if (customers.length < 50)
      notes.push(`只有 ${customers.length} 位會員，五分位每一級的人數很少，分數容易跳動。`);
    if (limited.note) notes.push(limited.note);
    return {
      metrics: [
        {
          label: '核心顧客',
          value: `${champions?.members.length ?? 0} 人`,
          ...(champions && { note: `營收占 ${formatPercent(champions.money / revenue)}` }),
        },
        { label: '會員數', value: `${formatNumber(customers.length)} 人` },
        { label: '總營收', value: formatMoney(revenue) },
        { label: '分群數', value: `${groupRows.length} 群` },
        { label: '計算基準日', value: formatDay(asOf) },
      ],
      tables: [
        {
          caption: '各客群',
          headers: [
            '客群',
            '條件',
            '人數',
            '營收占比',
            '平均距今天數',
            '平均次數',
            '平均消費',
            '建議做法',
          ],
          rows: groupRows.map((g) => [
            g.s.name,
            g.s.rule,
            formatNumber(g.members.length),
            formatPercent(g.money / revenue),
            `${formatNumber(g.sumOf((x) => x.recency) / g.members.length)} 天`,
            formatNumber(g.sumOf((x) => x.c.count) / g.members.length),
            formatMoney(g.money / g.members.length),
            g.s.action,
          ]),
        },
        {
          caption: '會員 RFM 分數（依消費金額排序）',
          headers: ['會員', '距今天數', '購買次數', '累計消費', 'R', 'F', 'M', '客群'],
          rows: limited.rows.map((x) => [
            x.c.id,
            `${x.recency} 天`,
            formatNumber(x.c.count),
            formatMoney(x.c.total),
            String(x.r),
            String(x.f),
            String(x.m),
            segmentOf(x.r, x.f, x.m).name,
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    'R = 基準日 − 最後購買日（天），F = 訂單筆數，M = 累計金額。每一列視為一筆訂單。',
    '五分位：依排名把會員分成 5 等份。分數 = 1 + ⌊5 × 表現比自己差的人數 ÷ 總人數⌋，同數值的人同分；R 天數越少分數越高。',
    '自訂門檻：R 距今天數超過幾個門檻就扣幾分；F、M 達到幾個門檻就加幾分，最低 1 分、最高 5 分。',
    '分群依 R 和 F 為主，條件由上往下比對，第一個符合的就是該會員的客群。',
  ],
};

const scvSample = `email,日期,金額,通路
amy@example.com,2026-03-02,1800,官網
amy@example.com,2026-05-10,2200,蝦皮
amy@example.com,2026-08-15,1900,官網
amy@example.com,2026-11-20,2400,官網
ben@example.com,2026-04-11,650,蝦皮
ben@example.com,2026-06-02,700,蝦皮
cathy@example.com,2026-02-18,3200,門市
cathy@example.com,2026-04-01,2800,官網
dan@example.com,2026-10-25,990,官網
eva@example.com,2026-01-09,1500,門市
eva@example.com,2026-02-20,1200,門市
eva@example.com,2026-03-30,1600,蝦皮
frank@example.com,2026-12-01,560,蝦皮
Amy@Example.com,2026-12-05,2100,蝦皮`;

const scvFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: scvSample,
    rows: 10,
    hint: '需要 email、日期、金額三欄，通路欄可省略。',
  },
  {
    key: 'asOf',
    label: '計算基準日',
    kind: 'date',
    default: '',
    hint: '空白時用資料中最晚的訂單日期。',
  },
  {
    key: 'margin',
    label: '毛利率',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'years',
    label: '預期往來年數',
    kind: 'number',
    default: '3',
    unit: '年',
    min: 0.1,
    max: 30,
    step: 0.5,
  },
] as const satisfies readonly FieldSpec[];

const tertile = ['低', '中', '高'] as const;

export const singleCustomerView: ToolSpec = {
  id: 'single-customer-view',
  fields: scvFields,
  compute(values) {
    const margin = readNumber(values, scvFields, 'margin');
    const years = readNumber(values, scvFields, 'years');
    const { orders, extra } = readOrders(readText(values, 'orders'), {
      extra: [
        {
          key: 'channel',
          label: '通路',
          names: ['通路', '平台', '來源', 'channel', 'source'],
          optional: true,
        },
      ],
    });
    for (const o of orders) o.customer = o.customer.toLowerCase();
    const asOf = referenceDay(readText(values, 'asOf'), '計算基準日', orders);
    const customers = groupCustomers(orders);
    const cycle = overallCycle(customers);
    if (!Number.isFinite(cycle) || cycle <= 0)
      throw new InputError('資料中沒有人買過兩次以上，無法算出回購週期。');
    const recencies = customers.map((c) => asOf - c.last);
    const counts = customers.map((c) => c.count);
    const channelIndex = extra.channel ?? -1;
    const people = customers.map((c) => {
      const since = asOf - c.last;
      const own = customerCycle(c, cycle);
      const ratio = since / own;
      const tenureDays = Math.max(asOf - c.first, 90);
      const perYear = (c.count / tenureDays) * 365;
      const aov = c.total / c.count;
      const clv = aov * perYear * years * margin;
      const risk = Math.min(100, Math.round((ratio / 3) * 100));
      const stage =
        ratio > 3
          ? '流失'
          : ratio > 1.5
            ? '沉睡'
            : c.count === 1
              ? '新客'
              : c.count <= 3
                ? '成長'
                : '忠誠';
      const channels =
        channelIndex >= 0
          ? [...new Set(c.orders.map((o) => cell(o.cells, channelIndex)).filter(Boolean))].join(
              '、',
            )
          : '';
      return {
        c,
        since,
        aov,
        clv,
        risk,
        stage,
        channels,
        rLevel: rankScore(since, recencies, 3, true),
        fLevel: rankScore(c.count, counts, 3),
      };
    });
    const stages = ['新客', '成長', '忠誠', '沉睡', '流失'] as const;
    const stageRows = stages.map((s) => {
      const list = people.filter((p) => p.stage === s);
      return [
        s,
        formatNumber(list.length),
        formatPercent(list.length / people.length),
        formatMoney(list.reduce((t, p) => t + p.c.total, 0)),
      ];
    });
    const grid = [3, 2, 1].map((f) => [
      `F ${tertile[f - 1]}`,
      ...[1, 2, 3].map((r) =>
        formatNumber(people.filter((p) => p.fLevel === f && p.rLevel === r).length),
      ),
    ]);
    const vip = limitRows(
      [...people].sort((a, b) => b.clv - a.clv),
      '會員',
    );
    const winback = limitRows(
      people.filter((p) => p.stage === '沉睡').sort((a, b) => b.c.total - a.c.total),
      '沉睡名單',
    );
    const totalClv = people.reduce((t, p) => t + p.clv, 0);
    const notes = [
      `${orders.length} 筆訂單合併成 ${people.length} 位會員，email 不分大小寫。`,
      `整體回購週期 ${formatNumber(cycle)} 天；距離上次購買超過 1.5 倍週期算沉睡，超過 3 倍算流失。`,
    ];
    const sleeping = people.filter((p) => p.stage === '沉睡').length;
    if (sleeping > 0) notes.push(`${sleeping} 位會員進入沉睡，名單在最後一個表格。`);
    for (const note of [vip.note, winback.note]) if (note) notes.push(note);
    const personRow = (p: (typeof people)[number]) => [
      p.c.id,
      formatDay(p.c.last),
      formatNumber(p.c.count),
      formatMoney(p.c.total),
      formatMoney(p.clv),
      String(p.risk),
      p.stage,
      p.channels || '—',
    ];
    const personHeaders = [
      'email',
      '最後購買',
      '次數',
      '累計消費',
      '預估 CLV',
      '流失風險',
      '階段',
      '通路',
    ];
    return {
      metrics: [
        { label: '會員數', value: `${formatNumber(people.length)} 人` },
        { label: '平均預估 CLV', value: formatMoney(totalClv / people.length), note: '毛利口徑' },
        {
          label: '沉睡與流失',
          value: `${people.filter((p) => p.stage === '沉睡' || p.stage === '流失').length} 人`,
        },
        { label: '整體回購週期', value: `${formatNumber(cycle)} 天` },
        { label: '計算基準日', value: formatDay(asOf) },
      ],
      tables: [
        {
          caption: '生命週期階段',
          headers: ['階段', '人數', '占比', '累計消費'],
          rows: stageRows,
        },
        {
          caption: 'RF 九宮格（人數）',
          headers: ['', 'R 低（很久沒買）', 'R 中', 'R 高（最近有買）'],
          rows: grid,
        },
        { caption: 'VIP 榜（依預估 CLV）', headers: personHeaders, rows: vip.rows.map(personRow) },
        {
          caption: '沉睡會員挽回名單',
          headers: personHeaders,
          rows: winback.rows.map(personRow),
        },
      ],
      notes,
    };
  },
  limits: [
    '以 email 合併訂單（去掉前後空白、不分大小寫），一人一列。',
    '預估 CLV = 平均客單 × 年購買次數 × 預期往來年數 × 毛利率。年購買次數 = 訂單數 ÷ 往來天數 × 365，往來天數最少算 90 天，避免新客被高估。',
    '流失風險 = 距離上次購買天數 ÷ (回購週期 × 3) × 100，上限 100。回購週期：買過兩天以上的人用自己的平均間隔，其他人用全體間隔中位數。',
    '生命週期：超過 3 倍週期為流失，超過 1.5 倍為沉睡；其餘依購買次數分成新客（1 次）、成長（2～3 次）、忠誠（4 次以上）。',
    '九宮格的 R、F 依排名分成三等份。',
  ],
};
