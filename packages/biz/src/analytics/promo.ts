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
import { formatDay, readCellDate, readDateField } from './dates';
import { groupCustomers, readOrders, type Customer, type Order } from './orders';
import { cell, mapColumns, parseNumberCell, parseTable } from './table';

const sample = `顧客,日期,金額,狀態
P1,2026-08-02,1000,完成
P2,2026-08-03,800,完成
P3,2026-08-05,1200,完成
P4,2026-08-06,600,完成
P5,2026-08-07,700,完成
P1,2026-09-10,900,完成
P3,2026-10-20,1100,完成
P2,2026-12-10,750,完成
N1,2026-07-10,1500,完成
N2,2026-07-15,900,完成
N3,2026-08-15,1100,完成
N4,2026-08-25,1300,完成
N5,2026-09-01,800,完成
N1,2026-08-20,1400,完成
N2,2026-08-01,950,完成
N3,2026-10-01,1000,完成
N4,2026-09-05,700,已取消
N5,2026-11-15,850,完成`;

const windows = [90, 60, 30] as const;
const minGroup = 10;
const smallGroup = 30;
const invalidStatus = /取消|退貨|退款|退單|cancel|refund|return/i;

const fields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: sample,
    rows: 10,
    hint: '需要顧客、日期、金額三欄；狀態和成本欄可省略，狀態含「取消」「退貨」「退款」的訂單不計。',
  },
  {
    key: 'campaigns',
    label: '檔期',
    kind: 'textarea',
    default: '檔期,開始日,結束日\n週年慶,2026-08-01,2026-08-07',
    rows: 3,
    hint: '一列一檔，需要檔期、開始日、結束日三欄。',
  },
  {
    key: 'campaignMargin',
    label: '檔期毛利率',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: -100,
    max: 100,
    hint: '沒有成本欄時，檔期新客首購用這個毛利率。',
  },
  {
    key: 'normalMargin',
    label: '平常毛利率',
    kind: 'percent',
    default: '45',
    unit: '%',
    min: -100,
    max: 100,
  },
  {
    key: 'since',
    label: '新客起算日',
    kind: 'date',
    default: '',
    hint: '這天以前就買過的人算舊客；空白時用資料中最早的日期。',
  },
] as const satisfies readonly FieldSpec[];

interface Group {
  name: string;
  members: Customer[];
  margin: number;
}

function repeatWithin(c: Customer, days: number) {
  return c.days.some((d) => d > c.first && d <= c.first + days);
}

export const promoNewCustomer: ToolSpec = {
  id: 'promo-new-customer',
  fields,
  compute(values) {
    const campaignMargin = readNumber(values, fields, 'campaignMargin');
    const normalMargin = readNumber(values, fields, 'normalMargin');
    const { orders: all, extra } = readOrders(readText(values, 'orders'), {
      extra: [
        { key: 'status', label: '狀態', names: ['狀態', '訂單狀態', 'status'], optional: true },
        { key: 'cost', label: '成本', names: ['成本', '商品成本', 'cost'], optional: true },
      ],
    });
    const statusIndex = extra.status ?? -1;
    const costIndex = extra.cost ?? -1;
    const orders = all.filter((o) => !invalidStatus.test(cell(o.cells, statusIndex)));
    if (orders.length === 0) throw new InputError('排除取消和退貨後沒有訂單。');
    const campaignTable = parseTable(readText(values, 'campaigns'), '檔期');
    const cols = mapColumns(
      campaignTable,
      [
        { key: 'name', label: '檔期', names: ['檔期', '活動', '名稱', 'campaign', 'name'] },
        { key: 'start', label: '開始日', names: ['開始日', '開始', '起日', 'start'] },
        { key: 'end', label: '結束日', names: ['結束日', '結束', '迄日', 'end'] },
      ],
      '檔期',
    );
    const campaigns = campaignTable.rows.map(({ line, cells }) => {
      const start = readCellDate(cell(cells, cols.start), '開始日', line).dayNumber;
      const end = readCellDate(cell(cells, cols.end), '結束日', line).dayNumber;
      if (end < start) throw new InputError(`檔期第 ${line} 列的結束日早於開始日。`);
      return { name: cell(cells, cols.name) || `檔期 ${line - 1}`, start, end };
    });
    const since =
      readDateField(readText(values, 'since'), '新客起算日')?.dayNumber ??
      Math.min(...orders.map((o) => o.date.dayNumber));
    const dataEnd = Math.max(...orders.map((o) => o.date.dayNumber));
    const fresh = groupCustomers(orders).filter((c) => c.first >= since);
    const inCampaign = (c: Customer) =>
      campaigns.find((k) => c.first >= k.start && c.first <= k.end);
    const baseline: Group = {
      name: '平常新客',
      members: fresh.filter((c) => !inCampaign(c)),
      margin: normalMargin,
    };
    const groups: Group[] = campaigns.map((k) => ({
      name: k.name,
      members: fresh.filter((c) => inCampaign(c) === k),
      margin: campaignMargin,
    }));
    const eligible = (g: Group, w: number) => g.members.filter((c) => c.first + w <= dataEnd);
    const rate = (g: Group, w: number) => {
      const list = eligible(g, w);
      return list.length ? list.filter((c) => repeatWithin(c, w)).length / list.length : Number.NaN;
    };
    const profit = (o: Order, margin: number) => {
      const cost = costIndex >= 0 ? parseNumberCell(cell(o.cells, costIndex)) : null;
      return cost !== null && Number.isFinite(cost) ? o.amount - cost : o.amount * margin;
    };
    const perPerson = (g: Group, w: number) => {
      const list = eligible(g, w);
      if (!list.length) return Number.NaN;
      const total = list.reduce((t, c) => {
        const [first, ...rest] = c.orders;
        const later = rest.filter(
          (o) => o.date.dayNumber > c.first && o.date.dayNumber <= c.first + w,
        );
        return (
          t + profit(first!, g.margin) + later.reduce((s, o) => s + profit(o, normalMargin), 0)
        );
      }, 0);
      return total / list.length;
    };
    const firstAov = (g: Group) =>
      g.members.length
        ? g.members.reduce((t, c) => t + c.orders[0]!.amount, 0) / g.members.length
        : Number.NaN;

    const notes: string[] = [];
    const verdicts = groups.map((g) => {
      let window: number | undefined = windows.find(
        (w) => eligible(g, w).length >= minGroup && eligible(baseline, w).length >= minGroup,
      );
      const enough = window !== undefined;
      window ??= windows.find((w) => eligible(g, w).length > 0 && eligible(baseline, w).length > 0);
      if (window === undefined) return { g, window: undefined } as const;
      const ratio = rate(g, window) / rate(baseline, window);
      const comparison = !Number.isFinite(ratio)
        ? '無法比較'
        : ratio >= 0.8
          ? '沒有比較差'
          : ratio < 0.5
            ? '明顯比較差'
            : '差一些';
      const earn = perPerson(g, window);
      const verdict =
        comparison === '沒有比較差' && earn > 0
          ? '值得再辦'
          : comparison === '明顯比較差' && earn <= 0
            ? '不建議再辦'
            : '調整後再辦';
      if (!enough)
        notes.push(`「${g.name}」或平常新客看滿比較天數的不到 ${minGroup} 人，判斷只供參考。`);
      else if (
        eligible(g, window).length < smallGroup ||
        eligible(baseline, window).length < smallGroup
      )
        notes.push(`「${g.name}」的比較組不到 ${smallGroup} 人，樣本偏少。`);
      notes.push(
        `${g.name}：檔期新客 ${window} 天回購率是平常新客的 ${Number.isFinite(ratio) ? ratio.toFixed(2) : '—'} 倍（${comparison}），平均每人毛利 ${formatMoney(earn)}，${verdict}。`,
      );
      return { g, window, ratio, comparison, earn, verdict } as const;
    });
    const firstVerdict = verdicts[0];
    const rateRows = [...groups, baseline].map((g) => [
      g.name,
      formatNumber(g.members.length),
      ...windows
        .slice()
        .reverse()
        .map((w) => {
          const r = rate(g, w);
          return Number.isFinite(r) ? `${formatPercent(r)}（${eligible(g, w).length} 人）` : '—';
        }),
      formatMoney(firstAov(g)),
    ]);
    return {
      metrics: [
        {
          label: firstVerdict ? `${firstVerdict.g.name}判斷` : '判斷',
          value: firstVerdict?.window ? firstVerdict.verdict : '資料不足',
          tone: !firstVerdict?.window
            ? 'warn'
            : firstVerdict.verdict === '值得再辦'
              ? 'good'
              : firstVerdict.verdict === '不建議再辦'
                ? 'bad'
                : 'warn',
        },
        {
          label: '回購比',
          value:
            firstVerdict?.window && Number.isFinite(firstVerdict.ratio)
              ? `${firstVerdict.ratio.toFixed(2)} 倍`
              : '—',
          ...(firstVerdict?.window && {
            note: `${firstVerdict.window} 天回購率，檔期 ÷ 平常`,
          }),
        },
        {
          label: '檔期新客平均每人毛利',
          value: firstVerdict?.window ? formatMoney(firstVerdict.earn) : '—',
        },
        { label: '平常新客', value: `${baseline.members.length} 人` },
        { label: '資料截止日', value: formatDay(dataEnd) },
      ],
      tables: [
        {
          caption: '30／60／90 天回購率（括號內是看滿天數的人數）',
          headers: ['組別', '新客數', '30 天', '60 天', '90 天', '首購客單'],
          rows: rateRows,
        },
        {
          caption: '各檔判斷',
          headers: ['檔期', '比較天數', '回購比', '比較結果', '平均每人毛利', '判斷'],
          rows: verdicts.map((v) =>
            v.window
              ? [
                  v.g.name,
                  `${v.window} 天`,
                  Number.isFinite(v.ratio) ? v.ratio.toFixed(2) : '—',
                  v.comparison,
                  formatMoney(v.earn),
                  v.verdict,
                ]
              : [v.g.name, '—', '—', '—', '—', '資料不足'],
          ),
        },
      ],
      notes: notes.length ? notes : ['沒有可以比較的檔期新客。'],
    };
  },
  limits: [
    '新客 = 第一筆有效訂單在新客起算日之後的顧客；首購落在檔期內算檔期新客，其餘算平常新客。',
    '回購 = 首購隔天以後、在比較天數內還有有效訂單。只計算首購後已經看滿比較天數的人。',
    '比較天數從 90、60、30 天依序找，兩組都至少 10 人看滿的最長天數；都不到 10 人時用有資料的最長天數並標示只供參考。',
    '回購比 = 檔期新客回購率 ÷ 平常新客回購率：0.8 以上沒有比較差，低於 0.5 明顯比較差，其間差一些。這些門檻是本工具的判斷線，不是業界標準。',
    '平均每人毛利 = (首購毛利 + 比較天數內回購毛利) ÷ 人數；有成本欄時用金額 − 成本，否則首購用各組毛利率、回購用平常毛利率。不含廣告費。',
    '判斷：沒有比較差且有賺為值得再辦，明顯比較差且沒賺為不建議再辦，其他為調整後再辦。',
  ],
};
