import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type Metric,
  type ResultTable,
  type Tone,
  type ToolSpec,
} from '../format';
import { CHECKED, cellNumber, isNumeric, parseRows, type Row } from './shared';

/** Drops a leading header row when its numeric column holds text. */
function dataRows(rows: Row[], numericIndex: number): Row[] {
  const [first, ...rest] = rows;
  if (first && !isNumeric(first.cells[numericIndex])) return rest;
  return rows;
}

type Loose = { label: string; value: string; tone?: Tone | undefined; note?: string | undefined };

/** Builds a Metric, dropping tone and note when they are undefined. */
const metric = ({ label, value, tone, note }: Loose): Metric => ({
  label,
  value,
  ...(tone ? { tone } : {}),
  ...(note ? { note } : {}),
});
const toMetrics = (list: Loose[]): Metric[] => list.map(metric);

const signedMoney = (value: number) => (value > 0 ? `+${formatMoney(value)}` : formatMoney(value));

const change = (now: number, before: number) =>
  before === 0
    ? signedMoney(now - before)
    : `${signedMoney(now - before)}（${now >= before ? '+' : ''}${formatPercent((now - before) / Math.abs(before))}）`;

/* ------------------------------------------------------------------ */
/* 電商損益表                                                           */
/* ------------------------------------------------------------------ */

const pnlFields = [
  {
    key: 'revenue',
    label: '各通路營收',
    kind: 'textarea',
    rows: 5,
    default: '官網,320000,280000\n蝦皮,450000,470000\n實體市集,60000,',
    hint: '每行一個通路：名稱、本月營收、上月營收（可留空）。金額不加千分位逗號。',
  },
  { key: 'cogs', label: '本月銷貨成本', kind: 'money', default: '390000', unit: '元', min: 0 },
  {
    key: 'prevCogs',
    label: '上月銷貨成本',
    kind: 'money',
    default: '345000',
    unit: '元',
    min: 0,
    hint: '沒有上月數字就填 0。',
  },
  {
    key: 'expenses',
    label: '營業費用',
    kind: 'textarea',
    rows: 8,
    default:
      '平台手續費,63000,61000\n物流運費,42000,40000\n包材,9000,8500\n廣告,98000,72000\n人事,120000,120000\n租金水電,25000,25000\n其他,8000,9000',
    hint: '每行一個項目：名稱、本月、上月（可留空）。',
  },
  {
    key: 'other',
    label: '本月業外收支',
    kind: 'number',
    default: '0',
    unit: '元',
    min: -1e10,
    max: 1e10,
    hint: '利息、補助等本業以外的收入填正數，支出填負數。',
  },
  {
    key: 'prevOther',
    label: '上月業外收支',
    kind: 'number',
    default: '0',
    unit: '元',
    min: -1e10,
    max: 1e10,
  },
] as const satisfies readonly FieldSpec[];

interface Line {
  name: string;
  now: number;
  before: number;
  hasBefore: boolean;
}

function readLines(text: string, label: string): Line[] {
  const rows = dataRows(parseRows(text), 1);
  if (rows.length === 0) throw new InputError(`請填寫「${label}」。`);
  return rows.map((row) => {
    const name = row.cells[0] ?? '';
    if (name === '') throw new InputError(`「${label}」第 ${row.line} 行缺少名稱。`);
    const now = cellNumber(row, 1, '本月', { min: 0 });
    const before = cellNumber(row, 2, '上月', { min: 0, optional: true });
    return {
      name,
      now,
      before: Number.isNaN(before) ? 0 : before,
      hasBefore: !Number.isNaN(before),
    };
  });
}

export const pnlStatement: ToolSpec = {
  id: 'pnl-statement',
  fields: pnlFields,
  compute(values) {
    const revenue = readLines(readText(values, 'revenue'), '各通路營收');
    const expenses = readLines(readText(values, 'expenses'), '營業費用');
    const cogs = readNumber(values, pnlFields, 'cogs');
    const prevCogs = readNumber(values, pnlFields, 'prevCogs');
    const other = readNumber(values, pnlFields, 'other');
    const prevOther = readNumber(values, pnlFields, 'prevOther');
    const sum = (lines: Line[], key: 'now' | 'before') => lines.reduce((t, l) => t + l[key], 0);

    const sales = sum(revenue, 'now');
    const prevSales = sum(revenue, 'before');
    if (sales === 0) throw new InputError('本月營收合計要大於 0。');
    const hasPrev = revenue.some((l) => l.hasBefore) && prevSales > 0;
    const gross = sales - cogs;
    const prevGross = prevSales - prevCogs;
    const opex = sum(expenses, 'now');
    const prevOpex = sum(expenses, 'before');
    const operating = gross - opex;
    const prevOperating = prevGross - prevOpex;
    const net = operating + other;
    const prevNet = prevOperating + prevOther;

    const share = (v: number) => formatPercent(v / sales);
    const row = (name: string, now: number, before: number): string[] =>
      hasPrev
        ? [name, formatMoney(now), share(now), formatMoney(before), change(now, before)]
        : [name, formatMoney(now), share(now)];
    const table: ResultTable = {
      caption: hasPrev ? '損益表（本月與上月）' : '損益表（本月）',
      headers: hasPrev ? ['項目', '本月', '占營收', '上月', '增減'] : ['項目', '本月', '占營收'],
      rows: [
        ...revenue.map((l) => row(`營收：${l.name}`, l.now, l.before)),
        row('營業收入合計', sales, prevSales),
        row('銷貨成本', cogs, prevCogs),
        row('毛利', gross, prevGross),
        ...expenses.map((l) => row(`費用：${l.name}`, l.now, l.before)),
        row('營業費用合計', opex, prevOpex),
        row('營業利益', operating, prevOperating),
        row('業外收支', other, prevOther),
        row('稅前淨利', net, prevNet),
      ],
    };

    const metrics = (
      [
        {
          label: '稅前淨利',
          value: formatMoney(net),
          tone: net >= 0 ? 'good' : 'bad',
          note: hasPrev ? `上月 ${formatMoney(prevNet)}` : undefined,
        },
        { label: '淨利率', value: formatPercent(net / sales) },
        { label: '營業收入', value: formatMoney(sales) },
        { label: '毛利率', value: formatPercent(gross / sales), note: formatMoney(gross) },
        {
          label: '營業利益率',
          value: formatPercent(operating / sales),
          note: formatMoney(operating),
        },
        { label: '營業費用率', value: formatPercent(opex / sales) },
      ] satisfies Loose[]
    ).map(metric);

    const notes: string[] = [];
    if (net < 0) notes.push(`本月稅前虧損 ${formatMoney(-net)}。`);
    if (gross < 0) notes.push('銷貨成本高於營收，每賣一件都在虧。');
    const largest = expenses.reduce((a, b) => (b.now > a.now ? b : a));
    if (largest.now > 0)
      notes.push(`最大的營業費用是「${largest.name}」，占營收 ${share(largest.now)}。`);
    if (hasPrev) {
      const grown = expenses
        .filter((l) => l.hasBefore)
        .reduce<Line | undefined>(
          (a, b) => (b.now - b.before > (a ? a.now - a.before : 0) ? b : a),
          undefined,
        );
      if (grown)
        notes.push(
          `「${grown.name}」比上月增加 ${formatMoney(grown.now - grown.before)}，是增加最多的費用。`,
        );
      if (prevSales > 0) {
        const diff = (operating / sales - prevOperating / prevSales) * 100;
        if (Math.abs(diff) >= 0.05)
          notes.push(
            `營業利益率比上月${diff > 0 ? '上升' : '下降'} ${Math.abs(diff).toFixed(1)} 個百分點。`,
          );
      }
    }

    return { metrics, tables: [table], notes };
  },
  limits: [
    '金額都填未稅數字。稅前淨利沒有扣營利事業所得稅。',
    '銷貨成本是賣出商品的進貨成本，不是當月的進貨總額；庫存變動要自己先調整。',
    '上月欄位留空的項目以 0 計算；營收的上月欄位全部留空時，只顯示本月。',
  ],
};

/* ------------------------------------------------------------------ */
/* 預收課程堂數                                                         */
/* ------------------------------------------------------------------ */

const prepaidFields = [
  {
    key: 'plans',
    label: '課程方案',
    kind: 'textarea',
    rows: 4,
    default: '單堂體驗,800,1,1,300\n10堂方案,7200,11,6,300\n20堂方案,13000,22,12,300',
    hint: '每行一個方案：名稱、售價、總堂數（含贈送）、效期月數、每堂成本。',
  },
  {
    key: 'sales',
    label: '售出紀錄',
    kind: 'textarea',
    rows: 7,
    default:
      '王小明,10堂方案,2026-07-05,6\n陳美玲,10堂方案,2026-06-28,9\n林大華,20堂方案,2026-03-15,10\n張雅婷,20堂方案,2026-11-02,1\n李志豪,單堂體驗,2026-12-01,0\n黃怡君,10堂方案,2026-05-10,9',
    hint: '每行一筆：客戶、方案名稱、購買日、已上堂數。',
  },
  {
    key: 'asOf',
    label: '基準日',
    kind: 'date',
    default: '2026-12-20',
    hint: '用來判斷到期與 30 天內到期。',
  },
] as const satisfies readonly FieldSpec[];

interface Plan {
  name: string;
  price: number;
  sessions: number;
  months: number;
  cost: number;
}

/** Parses YYYY-MM-DD or YYYY/MM/DD into a UTC day number, or NaN. */
function parseDay(text: string): number {
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text.trim());
  if (!match) return Number.NaN;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const date = new Date(time);
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return Number.NaN;
  return time / 86_400_000;
}

/** Adds whole months; a day missing in the target month becomes its last day. */
export function addMonths(day: number, months: number): number {
  const date = new Date(day * 86_400_000);
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay)) / 86_400_000;
}

const showDay = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);

export const prepaidSessions: ToolSpec = {
  id: 'prepaid-sessions',
  fields: prepaidFields,
  compute(values) {
    const plans = new Map<string, Plan>();
    for (const row of dataRows(parseRows(readText(values, 'plans')), 1)) {
      const name = row.cells[0] ?? '';
      if (name === '') throw new InputError(`「課程方案」第 ${row.line} 行缺少名稱。`);
      if (plans.has(name)) throw new InputError(`方案「${name}」重複了，名稱要不一樣。`);
      plans.set(name, {
        name,
        price: cellNumber(row, 1, '售價', { min: 0 }),
        sessions: cellNumber(row, 2, '總堂數', { min: 1 }),
        months: cellNumber(row, 3, '效期月數', { min: 1, max: 120 }),
        cost: cellNumber(row, 4, '每堂成本', { min: 0 }),
      });
      const plan = plans.get(name)!;
      if (!Number.isInteger(plan.sessions) || !Number.isInteger(plan.months))
        throw new InputError(`「課程方案」第 ${row.line} 行的堂數和效期月數要填整數。`);
    }
    if (plans.size === 0) throw new InputError('請填寫「課程方案」。');

    const asOf = parseDay(readText(values, 'asOf'));
    if (Number.isNaN(asOf)) throw new InputError('「基準日」要填有效的日期。');

    interface Sold {
      customer: string;
      plan: Plan;
      expires: number;
      remaining: number;
    }
    const sold: Sold[] = [];
    for (const row of dataRows(parseRows(readText(values, 'sales')), 3)) {
      const customer = row.cells[0] ?? '';
      const plan = plans.get(row.cells[1] ?? '');
      if (!plan)
        throw new InputError(
          `「售出紀錄」第 ${row.line} 行的方案「${row.cells[1] ?? ''}」不在方案清單裡。`,
        );
      const bought = parseDay(row.cells[2] ?? '');
      if (Number.isNaN(bought))
        throw new InputError(`「售出紀錄」第 ${row.line} 行的購買日要寫成 2026-07-05。`);
      const used = cellNumber(row, 3, '已上堂數', { min: 0 });
      if (!Number.isInteger(used))
        throw new InputError(`「售出紀錄」第 ${row.line} 行的已上堂數要填整數。`);
      if (used > plan.sessions)
        throw new InputError(
          `「售出紀錄」第 ${row.line} 行的已上堂數超過方案的 ${plan.sessions} 堂。`,
        );
      sold.push({
        customer,
        plan,
        expires: addMonths(bought, plan.months),
        remaining: plan.sessions - used,
      });
    }
    if (sold.length === 0) throw new InputError('請填寫「售出紀錄」。');

    const unit = (p: Plan) => p.price / p.sessions;
    const open = sold.filter((s) => s.remaining > 0);
    const amount = (list: Sold[]) => list.reduce((t, s) => t + s.remaining * unit(s.plan), 0);
    const count = (list: Sold[]) => list.reduce((t, s) => t + s.remaining, 0);
    const soon = open
      .filter((s) => s.expires >= asOf && s.expires <= asOf + 30)
      .sort((a, b) => a.expires - b.expires);
    const expired = open.filter((s) => s.expires < asOf).sort((a, b) => a.expires - b.expires);
    const total = amount(open);

    const listRow = (s: Sold) => [
      s.customer || '（未填）',
      s.plan.name,
      showDay(s.expires),
      formatNumber(s.remaining, ' 堂'),
      formatMoney(s.remaining * unit(s.plan)),
    ];
    const tables: ResultTable[] = [
      {
        caption: '各方案未履約',
        headers: ['方案', '每堂單價', '每堂毛利', '售出套數', '未上堂數', '未履約金額'],
        rows: [...plans.values()].map((p) => {
          const mine = sold.filter((s) => s.plan === p);
          return [
            p.name,
            formatMoney(unit(p)),
            formatMoney(unit(p) - p.cost),
            formatNumber(mine.length, ' 套'),
            formatNumber(count(mine), ' 堂'),
            formatMoney(amount(mine)),
          ];
        }),
      },
    ];
    if (soon.length)
      tables.push({
        caption: '30 天內到期名單',
        headers: ['客戶', '方案', '到期日', '剩餘堂數', '剩餘金額'],
        rows: soon.map(listRow),
      });
    if (expired.length)
      tables.push({
        caption: '已過期仍有剩餘堂數',
        headers: ['客戶', '方案', '到期日', '剩餘堂數', '剩餘金額'],
        rows: expired.map(listRow),
      });

    const notes: string[] = [];
    if (soon.length)
      notes.push(`${soon.length} 位客戶 30 天內到期，還有 ${count(soon)} 堂沒上，記得提醒預約。`);
    if (expired.length)
      notes.push(
        `${expired.length} 筆已過期但還有 ${count(expired)} 堂、${formatMoney(amount(expired))}，要履約還是退費，請依你的契約和行業的定型化契約規定處理。`,
      );
    for (const p of plans.values())
      if (unit(p) < p.cost)
        notes.push(`「${p.name}」每堂單價 ${formatMoney(unit(p))} 低於每堂成本，每上一堂都在虧。`);

    return {
      metrics: toMetrics([
        { label: '未履約金額', value: formatMoney(total), note: '還沒上課的預收款' },
        { label: '未上堂數', value: formatNumber(count(open), ' 堂') },
        {
          label: '30 天內到期',
          value: formatNumber(soon.length, ' 人'),
          tone: soon.length ? 'warn' : undefined,
          note: soon.length ? `${count(soon)} 堂、${formatMoney(amount(soon))}` : undefined,
        },
        {
          label: '已過期未上',
          value: formatNumber(count(expired), ' 堂'),
          tone: expired.length ? 'warn' : undefined,
          note: expired.length ? formatMoney(amount(expired)) : undefined,
        },
        { label: '售出套數', value: formatNumber(sold.length, ' 套') },
      ]),
      tables,
      notes,
    };
  },
  limits: [
    '每堂單價 = 售價 ÷ 含贈送的總堂數，贈送堂數也分攤售價。',
    '到期日 = 購買日加上效期月數；該月沒有同一天時算到月底，到期日當天還能上課。',
    '未履約金額包含已過期的剩餘堂數。會計上何時轉列收入、能不能設效期，依你的會計師意見和行業規定。',
  ],
};

/* ------------------------------------------------------------------ */
/* 營業稅                                                               */
/* ------------------------------------------------------------------ */

/** Monthly business-tax thresholds in effect from 2025-01-01. */
const GOODS_THRESHOLD = 100_000;
const SERVICE_THRESHOLD = 50_000;
const INVOICE_THRESHOLD = 200_000;
const GENERAL_RATE = 0.05;
const SMALL_RATE = 0.01;

const taxFields = [
  {
    key: 'type',
    label: '計稅方式',
    kind: 'select',
    default: 'auto',
    options: [
      { value: 'auto', label: '依每月銷售額判斷' },
      { value: 'general', label: '一般稅額（開立統一發票）' },
      { value: 'small', label: '小規模營業人（查定課徵）' },
    ],
  },
  {
    key: 'goods',
    label: '每月銷售貨物金額',
    kind: 'money',
    default: '150000',
    unit: '元',
    min: 0,
    hint: '不含營業稅的金額。',
  },
  { key: 'services', label: '每月銷售勞務金額', kind: 'money', default: '0', unit: '元', min: 0 },
  {
    key: 'inputTax',
    label: '每月進項稅額',
    kind: 'money',
    default: '3000',
    unit: '元',
    min: 0,
    hint: '進貨和費用發票上的 5% 營業稅合計。',
  },
] as const satisfies readonly FieldSpec[];

export const businessTax: ToolSpec = {
  id: 'business-tax',
  fields: taxFields,
  compute(values) {
    const type = readText(values, 'type');
    const goods = readNumber(values, taxFields, 'goods');
    const services = readNumber(values, taxFields, 'services');
    const inputTax = readNumber(values, taxFields, 'inputTax');
    const sales = goods + services;
    const ratio = goods / GOODS_THRESHOLD + services / SERVICE_THRESHOLD;
    const reached = ratio >= 1;
    const method =
      type === 'general' || type === 'small'
        ? type
        : !reached
          ? 'exempt'
          : sales >= INVOICE_THRESHOLD
            ? 'general'
            : 'small';

    const generalNet = sales * GENERAL_RATE - inputTax;
    const smallTax = Math.max(0, sales * SMALL_RATE - inputTax * 0.1);
    const monthly =
      method === 'general' ? Math.max(0, generalNet) : method === 'small' ? smallTax : 0;
    const credit = method === 'general' && generalNet < 0 ? -generalNet : 0;

    const methodLabel = {
      exempt: '未達起徵點，免徵營業稅',
      general: '一般稅額，稅率 5%',
      small: '小規模營業人，稅率 1%',
    }[method];
    const metrics: Metric[] = (
      [
        { label: '每月應納營業稅', value: formatMoney(monthly) },
        {
          label: method === 'small' ? '每季稅額' : '每期稅額',
          value: method === 'exempt' ? '—' : formatMoney(monthly * (method === 'small' ? 3 : 2)),
          note:
            method === 'small'
              ? '國稅局每季發單'
              : method === 'general'
                ? '每 2 個月申報一次'
                : undefined,
        },
        { label: '計稅方式', value: methodLabel },
        {
          label: '達起徵點比例',
          value: formatPercent(ratio, 0),
          tone: reached ? 'warn' : 'good',
          note: '貨物 10 萬、勞務 5 萬為 100%',
        },
        { label: '稅額占銷售額', value: sales > 0 ? formatPercent(monthly / sales, 2) : '—' },
      ] satisfies Loose[]
    ).map(metric);
    if (credit > 0)
      metrics.push({ label: '留抵稅額', value: formatMoney(credit), note: '可留到下期扣抵' });

    const notes: string[] = [];
    if (!reached)
      notes.push(
        `每月銷售額還沒達到起徵點（目前 ${formatPercent(ratio, 0)}），個人網路賣家暫時不用辦稅籍登記，收入仍要併入綜合所得稅申報。`,
      );
    else
      notes.push(
        '每月銷售額已達起徵點，要向國稅局辦理稅籍登記，並在銷售頁面揭露統一編號和營業人名稱。',
      );
    if (method === 'small' && sales < INVOICE_THRESHOLD)
      notes.push(
        `每月銷售額再增加 ${formatMoney(INVOICE_THRESHOLD - sales)} 就會達到 20 萬元，要改開統一發票、按 5% 計稅。`,
      );
    if (method === 'general' && type === 'auto' && reached)
      notes.push('每月銷售額達 20 萬元，要使用統一發票，銷項稅額可以扣掉進項稅額。');
    if (type !== 'auto' && reached && method !== (sales >= INVOICE_THRESHOLD ? 'general' : 'small'))
      notes.push('你選的計稅方式和依銷售額判斷的結果不同，實際以國稅局核定為準。');
    if (type === 'general' && !reached)
      notes.push('銷售額未達起徵點，但你選了一般稅額，結果照 5% 計算。');

    const tables: ResultTable[] =
      reached || type !== 'auto'
        ? [
            {
              caption: '兩種計稅方式對照（每月）',
              headers: ['項目', '一般稅額', '小規模營業人'],
              rows: [
                ['銷售額', formatMoney(sales), formatMoney(sales)],
                ['稅率', '5%', '1%'],
                ['稅額', formatMoney(sales * GENERAL_RATE), formatMoney(sales * SMALL_RATE)],
                [
                  '進項扣抵',
                  `${formatMoney(inputTax)}（全額）`,
                  `${formatMoney(inputTax * 0.1)}（10%）`,
                ],
                ['應納', formatMoney(Math.max(0, generalNet)), formatMoney(smallTax)],
              ],
            },
          ]
        : [];

    return { metrics, tables, notes };
  },
  limits: [
    '起徵點自 2025 年 1 月 1 日起為每月銷售貨物 10 萬元、銷售勞務 5 萬元；同時賣貨物和勞務時，兩者占各自起徵點的比例加總達 100% 就要課稅。',
    '依銷售額判斷時：達起徵點但未滿 20 萬元以小規模營業人 1% 估算；20 萬元以上以一般稅額 5% 估算。實際適用哪一種由國稅局核定。',
    '小規模營業人取得進項憑證並申報，可用進項稅額的 10% 扣減查定稅額。',
    '不含特種稅額（例如酒家、銀行業）、零稅率外銷和免稅貨物。查定銷售額由國稅局核定，可能和你的實際銷售額不同。',
  ],
  sources: [
    {
      label: '財政部稅務入口網：網路交易課稅問答',
      url: 'https://www.etax.nat.gov.tw/etwmain/tax-info/network-transaction-taxtation-area/q-and-a',
      checked: CHECKED,
    },
    {
      label: '加值型及非加值型營業稅法（第 13、15、25 條）',
      url: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0340080',
      checked: CHECKED,
    },
  ],
};

/* ------------------------------------------------------------------ */
/* 匯款對帳                                                             */
/* ------------------------------------------------------------------ */

const MAX_ROWS = 20_000;

const remitFields = [
  {
    key: 'orders',
    label: '訂單清單',
    kind: 'textarea',
    rows: 7,
    default:
      'A1001,王小明,1280,12345\nA1002,陳美玲,560,23456\nA1003,林大華,2400,34567\nA1004,張雅婷,990,\nA1005,李志豪,1500,45678\nA1006,黃怡君,750,56789',
    hint: '每行一筆：訂單編號、姓名、應付金額、匯款帳號後五碼（可留空）。',
  },
  {
    key: 'deposits',
    label: '銀行入帳明細',
    kind: 'textarea',
    rows: 7,
    default:
      '2026-12-18,1280,12345,網銀轉帳\n2026-12-18,560,23456,ATM\n2026-12-19,560,23456,ATM\n2026-12-19,2000,34567,網銀轉帳\n2026-12-19,990,,臨櫃\n2026-12-20,300,99999,',
    hint: '每行一筆：日期、入帳金額、帳號後五碼（可留空）、備註。可以直接從試算表貼上。',
  },
] as const satisfies readonly FieldSpec[];

type OrderStatus = 'paid' | 'amount' | 'split' | 'mismatch' | 'ambiguous' | 'unpaid';

interface Order {
  id: string;
  name: string;
  due: number;
  last5: string;
  status: OrderStatus;
  received: number;
  detail: string;
}

interface Deposit {
  line: number;
  date: string;
  amount: number;
  last5: string;
  memo: string;
  used: boolean;
  status?: 'duplicate' | 'ambiguous' | 'orphan';
  detail?: string;
}

const last5Of = (text: string | undefined) => (text ?? '').replace(/\D/g, '').slice(-5);
const cents = (v: number) => Math.round(v * 100);

/** Pairs bank deposits with orders; each deposit settles at most one order. */
function matchRemittances(orders: Order[], deposits: Deposit[]): void {
  const open = () => orders.filter((o) => o.status === 'unpaid');
  const free = () => deposits.filter((d) => !d.used);
  // 1. Same last five digits and same amount.
  for (const d of free()) {
    if (!d.last5) continue;
    const order = open().find((o) => o.last5 === d.last5 && cents(o.due) === cents(d.amount));
    if (!order) continue;
    d.used = true;
    Object.assign(order, { status: 'paid', received: d.amount, detail: `${d.date} 入帳` });
  }
  // 2. A second deposit matching an order that is already paid.
  for (const d of free()) {
    if (!d.last5) continue;
    const order = orders.find(
      (o) => o.status === 'paid' && o.last5 === d.last5 && cents(o.due) === cents(d.amount),
    );
    if (!order) continue;
    Object.assign(d, {
      used: true,
      status: 'duplicate',
      detail: `和 ${order.id} 金額、後五碼相同`,
    });
  }
  // 3. Same last five digits, different amount: split payments or a mismatch.
  for (const order of open()) {
    if (!order.last5) continue;
    const mine = free().filter((d) => d.last5 === order.last5);
    if (mine.length === 0) continue;
    const total = mine.reduce((t, d) => t + d.amount, 0);
    for (const d of mine) d.used = true;
    const diff = total - order.due;
    if (mine.length > 1 && cents(diff) === 0)
      Object.assign(order, {
        status: 'split',
        received: total,
        detail: `分 ${mine.length} 次匯入，合計剛好`,
      });
    else
      Object.assign(order, {
        status: 'mismatch',
        received: total,
        detail: diff < 0 ? `少付 ${formatMoney(-diff)}` : `多付 ${formatMoney(diff)}`,
      });
  }
  // 4. Orders without last five digits, matched by a unique amount.
  const byAmount = new Map<number, Deposit[]>();
  for (const d of free())
    byAmount.set(cents(d.amount), [...(byAmount.get(cents(d.amount)) ?? []), d]);
  for (const [amount, list] of byAmount) {
    const candidates = open().filter((o) => !o.last5 && cents(o.due) === amount);
    if (candidates.length === 0) continue;
    if (candidates.length === 1 && list.length === 1) {
      const [d] = list as [Deposit];
      d.used = true;
      Object.assign(candidates[0]!, {
        status: 'amount',
        received: d.amount,
        detail: `${d.date} 入帳，只靠金額配對`,
      });
      continue;
    }
    const ids = candidates.map((o) => o.id).join('、');
    for (const d of list)
      Object.assign(d, { used: true, status: 'ambiguous', detail: `可能是 ${ids}` });
    for (const o of candidates)
      Object.assign(o, { status: 'ambiguous', detail: `有 ${list.length} 筆同金額入帳分不出來` });
  }
  // 5. Whatever is left.
  for (const d of free())
    Object.assign(d, { used: true, status: 'orphan', detail: '找不到對應訂單' });
}

const statusLabel: Record<OrderStatus, string> = {
  paid: '已付',
  amount: '已付（請確認）',
  split: '分次付清（請確認）',
  mismatch: '金額不符',
  ambiguous: '無法判定',
  unpaid: '未付',
};

export const remitMatch: ToolSpec = {
  id: 'remit-match',
  fields: remitFields,
  compute(values) {
    const orderRows = dataRows(parseRows(readText(values, 'orders')), 2);
    const depositRows = dataRows(parseRows(readText(values, 'deposits')), 1);
    if (orderRows.length === 0) throw new InputError('請填寫「訂單清單」。');
    if (depositRows.length === 0) throw new InputError('請填寫「銀行入帳明細」。');
    if (orderRows.length > MAX_ROWS || depositRows.length > MAX_ROWS)
      throw new InputError(`每邊最多 ${formatNumber(MAX_ROWS)} 筆，請分批對帳。`);

    const seen = new Set<string>();
    const orders: Order[] = orderRows.map((row) => {
      const id = row.cells[0] ?? '';
      if (id === '') throw new InputError(`「訂單清單」第 ${row.line} 行缺少訂單編號。`);
      if (seen.has(id)) throw new InputError(`訂單編號「${id}」重複了。`);
      seen.add(id);
      return {
        id,
        name: row.cells[1] ?? '',
        due: cellNumber(row, 2, '應付金額', { min: 0 }),
        last5: last5Of(row.cells[3]),
        status: 'unpaid',
        received: 0,
        detail: '',
      };
    });
    const deposits: Deposit[] = depositRows.map((row) => ({
      line: row.line,
      date: row.cells[0] ?? '',
      amount: cellNumber(row, 1, '入帳金額', { min: 0 }),
      last5: last5Of(row.cells[2]),
      memo: row.cells[3] ?? '',
      used: false,
    }));

    matchRemittances(orders, deposits);

    const by = (s: OrderStatus) => orders.filter((o) => o.status === s);
    const unpaid = by('unpaid');
    const unpaidTotal = unpaid.reduce((t, o) => t + o.due, 0);
    const confirm = [...by('amount'), ...by('split')];
    const dep = (s: NonNullable<Deposit['status']>) => deposits.filter((d) => d.status === s);

    const tables: ResultTable[] = [
      {
        caption: '訂單對帳結果',
        headers: ['訂單編號', '姓名', '應付', '狀態', '已收', '說明'],
        rows: orders.map((o) => [
          o.id,
          o.name,
          formatMoney(o.due),
          statusLabel[o.status],
          o.received ? formatMoney(o.received) : '—',
          o.detail,
        ]),
      },
    ];
    const extra = [...dep('duplicate'), ...dep('ambiguous'), ...dep('orphan')];
    if (extra.length)
      tables.push({
        caption: '沒有配到訂單的入帳',
        headers: ['日期', '金額', '後五碼', '狀態', '說明'],
        rows: extra.map((d) => [
          d.date,
          formatMoney(d.amount),
          d.last5 || '—',
          d.status === 'duplicate'
            ? '重複匯款'
            : d.status === 'ambiguous'
              ? '無法判定'
              : '找不到訂單',
          [d.detail, d.memo].filter(Boolean).join('；'),
        ]),
      });

    const notes: string[] = [];
    if (unpaid.length)
      notes.push(`未付名單：${unpaid.map((o) => `${o.id} ${o.name}`.trim()).join('、')}。`);
    if (confirm.length)
      notes.push(
        `${confirm.map((o) => o.id).join('、')} 只靠金額或分次合計配對，請對照入帳明細確認。`,
      );
    if (dep('duplicate').length)
      notes.push(`有 ${dep('duplicate').length} 筆疑似重複匯款，請聯絡客人退款或保留為購物金。`);
    if (by('mismatch').length)
      notes.push(
        `${by('mismatch')
          .map((o) => `${o.id}${o.detail}`)
          .join('、')}。`,
      );

    return {
      metrics: toMetrics([
        {
          label: '未付訂單',
          value: formatNumber(unpaid.length, ' 筆'),
          tone: unpaid.length ? 'warn' : 'good',
          note: formatMoney(unpaidTotal),
        },
        {
          label: '已付',
          value: formatNumber(by('paid').length, ' 筆'),
          note: '金額與後五碼都相同',
        },
        { label: '需要確認', value: formatNumber(confirm.length, ' 筆') },
        {
          label: '金額不符',
          value: formatNumber(by('mismatch').length, ' 筆'),
          tone: by('mismatch').length ? 'bad' : undefined,
        },
        {
          label: '重複匯款',
          value: formatNumber(dep('duplicate').length, ' 筆'),
          tone: dep('duplicate').length ? 'warn' : undefined,
        },
        { label: '找不到訂單', value: formatNumber(dep('orphan').length, ' 筆') },
        { label: '無法判定', value: formatNumber(dep('ambiguous').length, ' 筆') },
      ]),
      tables,
      notes,
    };
  },
  limits: [
    '配對順序：金額和後五碼都相同 → 同一筆再匯一次算重複匯款 → 後五碼相同但金額不同算金額不符（多筆合計剛好算分次付清）→ 訂單沒填後五碼時，金額唯一才配對 → 剩下的入帳算找不到訂單、剩下的訂單算未付。',
    '一筆入帳只會配一張訂單。後五碼只取數字的最後 5 碼，所以貼完整帳號或遮罩帳號都可以。',
    '欄位順序要照提示排列。用逗號分隔時金額不能有千分位逗號；從試算表貼上（Tab 分隔）就沒有這個限制。第一行是標題列時會自動略過。',
  ],
};

export const tools: readonly ToolSpec[] = [pnlStatement, prepaidSessions, businessTax, remitMatch];
