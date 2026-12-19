import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  tableCsv,
  type FieldSpec,
  type ToolSpec,
} from '../format';
import {
  detectDayFirst,
  formatDay,
  formatMonth,
  monthIndex,
  parseDate,
  readCellDate,
  weekdayNames,
  type LocalDate,
} from './dates';
import { amountNames, dateNames, limitRows } from './orders';
import { sum } from './stats';
import {
  cell,
  mapColumns,
  parseNumberCell,
  parseTable,
  readCellNumber,
  splitBlocks,
} from './table';

const growth = (now: number, prev: number) =>
  prev !== 0 ? (now - prev) / Math.abs(prev) : Number.NaN;
const formatGrowth = (value: number) =>
  Number.isFinite(value) ? `${value >= 0 ? '+' : ''}${formatPercent(value)}` : '—';

const channelSample = `月份,通路,營收,訂單數
2026-10,官網,320000,260
2026-10,蝦皮,410000,620
2026-10,momo,180000,150
2026-11,官網,350000,280
2026-11,蝦皮,520000,790
2026-11,momo,170000,140
2026-12,官網,380000,300
2026-12,蝦皮,460000,700
2026-12,momo,210000,170`;

const channelFields = [
  {
    key: 'data',
    label: '營收資料',
    kind: 'textarea',
    default: channelSample,
    rows: 10,
    hint: '需要日期、通路、營收三欄，訂單數可省略；日期可以只寫到月份。',
  },
  {
    key: 'period',
    label: '彙整單位',
    kind: 'select',
    default: 'month',
    options: [
      { value: 'day', label: '日' },
      { value: 'week', label: '週（週一開始）' },
      { value: 'month', label: '月' },
    ],
  },
] as const satisfies readonly FieldSpec[];

function periodOf(date: LocalDate, unit: string): { key: number; label: string } {
  if (unit === 'day') return { key: date.dayNumber, label: formatDay(date.dayNumber) };
  if (unit === 'week') {
    const monday = date.dayNumber - ((date.weekday + 6) % 7);
    return { key: monday, label: `${formatDay(monday)} 當週` };
  }
  const index = monthIndex(date);
  return { key: index, label: formatMonth(index) };
}

export const channelRevenue: ToolSpec = {
  id: 'channel-revenue',
  fields: channelFields,
  compute(values) {
    const unit = readText(values, 'period');
    const table = parseTable(readText(values, 'data'), '營收資料');
    const cols = mapColumns(
      table,
      [
        { key: 'date', label: '日期', names: ['月份', '週', ...dateNames] },
        { key: 'channel', label: '通路', names: ['通路', '平台', '管道', 'channel', 'platform'] },
        { key: 'revenue', label: '營收', names: [...amountNames, '銷售額', '業績'] },
        { key: 'orders', label: '訂單數', names: ['訂單數', '訂單', 'orders'], optional: true },
      ],
      '營收資料',
    );
    const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, cols.date)));
    const rows = table.rows.map(({ line, cells }) => ({
      period: periodOf(readCellDate(cell(cells, cols.date), '日期', line, dayFirst), unit),
      channel: cell(cells, cols.channel) || '（未填）',
      revenue: readCellNumber(cells, cols.revenue, '營收', line),
      orders: cols.orders >= 0 ? readCellNumber(cells, cols.orders, '訂單數', line, 0) : Number.NaN,
    }));
    const hasOrders = cols.orders >= 0;
    const periods = [...new Map(rows.map((r) => [r.period.key, r.period.label]))].sort(
      (a, b) => a[0] - b[0],
    );
    const channels = [...new Set(rows.map((r) => r.channel))];
    const cellSum = (period: number | null, channel: string | null, pick: 'revenue' | 'orders') =>
      sum(
        rows
          .filter(
            (r) =>
              (period === null || r.period.key === period) &&
              (channel === null || r.channel === channel),
          )
          .map((r) => (pick === 'orders' && !hasOrders ? 0 : r[pick])),
      );
    const latest = periods.at(-1)!;
    const previous = periods.at(-2);
    const latestTotal = cellSum(latest[0], null, 'revenue');
    const prevTotal = previous ? cellSum(previous[0], null, 'revenue') : Number.NaN;
    const allTotal = cellSum(null, null, 'revenue');
    const channelRows = channels
      .map((c) => {
        const now = cellSum(latest[0], c, 'revenue');
        const prev = previous ? cellSum(previous[0], c, 'revenue') : Number.NaN;
        const orders = cellSum(latest[0], c, 'orders');
        const all = cellSum(null, c, 'revenue');
        return { c, now, prev, orders, all, g: growth(now, prev) };
      })
      .sort((a, b) => b.now - a.now);
    const trend = periods.map(([key, label]) => {
      const total = cellSum(key, null, 'revenue');
      return [
        label,
        ...channels.map((c) => formatMoney(cellSum(key, c, 'revenue'))),
        formatMoney(total),
      ];
    });
    const limitedTrend = limitRows([...trend].reverse(), '期間');
    const notes: string[] = [];
    if (previous) {
      const movers = channelRows.filter((r) => Number.isFinite(r.g));
      const up = movers.reduce<(typeof movers)[number] | undefined>(
        (a, b) => (!a || b.g > a.g ? b : a),
        undefined,
      );
      const down = movers.reduce<(typeof movers)[number] | undefined>(
        (a, b) => (!a || b.g < a.g ? b : a),
        undefined,
      );
      if (up && up.g > 0)
        notes.push(
          `成長最多的是「${up.c}」：${formatGrowth(up.g)}（${formatMoney(up.now - up.prev)}）。`,
        );
      if (down && down.g < 0)
        notes.push(
          `衰退最多的是「${down.c}」：${formatGrowth(down.g)}（${formatMoney(down.now - down.prev)}）。`,
        );
    }
    const top = channelRows[0]!;
    if (latestTotal > 0 && top.now / latestTotal >= 0.5)
      notes.push(
        `「${top.c}」占最新一期營收 ${formatPercent(top.now / latestTotal)}，過度依賴單一通路，平台規則一變就會影響整體。`,
      );
    const best = periods.reduce((a, b) =>
      cellSum(b[0], null, 'revenue') > cellSum(a[0], null, 'revenue') ? b : a,
    );
    if (periods.length >= 3)
      notes.push(
        `營收最高的一期是 ${best[1]}：${formatMoney(cellSum(best[0], null, 'revenue'))}。`,
      );
    if (limitedTrend.note) notes.push(limitedTrend.note);
    const latestOrders = cellSum(latest[0], null, 'orders');
    return {
      metrics: [
        { label: `${latest[1]} 營收`, value: formatMoney(latestTotal) },
        {
          label: '和上一期比較',
          value: formatGrowth(growth(latestTotal, prevTotal)),
          ...(Number.isFinite(prevTotal) && { tone: latestTotal >= prevTotal ? 'good' : 'bad' }),
        },
        {
          label: '客單價',
          value: hasOrders && latestOrders > 0 ? formatMoney(latestTotal / latestOrders) : '—',
        },
        { label: '全部期間營收', value: formatMoney(allTotal), note: `${periods.length} 期` },
        { label: '通路數', value: `${channels.length} 個` },
      ],
      tables: [
        {
          caption: `各通路（${latest[1]}）`,
          headers: [
            '通路',
            '營收',
            '占比',
            '訂單數',
            '客單價',
            '和上一期比較',
            '全部期間營收',
            '全部期間占比',
          ],
          rows: channelRows.map((r) => [
            r.c,
            formatMoney(r.now),
            latestTotal > 0 ? formatPercent(r.now / latestTotal) : '—',
            hasOrders ? formatNumber(r.orders) : '—',
            hasOrders && r.orders > 0 ? formatMoney(r.now / r.orders) : '—',
            formatGrowth(r.g),
            formatMoney(r.all),
            allTotal > 0 ? formatPercent(r.all / allTotal) : '—',
          ]),
        },
        {
          caption: '營收趨勢（新到舊）',
          headers: ['期間', ...channels, '合計'],
          rows: limitedTrend.rows,
        },
      ],
      notes,
    };
  },
  limits: [
    '同一期間、同一通路的多列會加總。週以週一為第一天。',
    '和上一期比較 = (最新一期 − 上一期) ÷ 上一期；客單價 = 營收 ÷ 訂單數。',
    '各平台匯出的營收口徑不同（含不含運費、折扣、退貨），合併前請先統一。',
  ],
};

const weeklyChannelSample = `通路,本期營收,上期營收
官網,210000,180000
蝦皮,230000,240000
LINE,80000,60000`;

const weeklyFields = [
  { key: 'revenueNow', label: '本期營收', kind: 'money', default: '520000', unit: '元', min: 0 },
  { key: 'revenuePrev', label: '上期營收', kind: 'money', default: '480000', unit: '元', min: 0 },
  { key: 'ordersNow', label: '本期訂單數', kind: 'integer', default: '410', unit: '筆', min: 0 },
  { key: 'ordersPrev', label: '上期訂單數', kind: 'integer', default: '400', unit: '筆', min: 0 },
  { key: 'refundNow', label: '本期退貨金額', kind: 'money', default: '15600', unit: '元', min: 0 },
  { key: 'refundPrev', label: '上期退貨金額', kind: 'money', default: '9600', unit: '元', min: 0 },
  { key: 'adNow', label: '本期廣告花費', kind: 'money', default: '90000', unit: '元', min: 0 },
  { key: 'adPrev', label: '上期廣告花費', kind: 'money', default: '85000', unit: '元', min: 0 },
  { key: 'newNow', label: '本期新客數', kind: 'integer', default: '180', unit: '人', min: 0 },
  { key: 'newPrev', label: '上期新客數', kind: 'integer', default: '190', unit: '人', min: 0 },
  {
    key: 'returningNow',
    label: '本期回購客數',
    kind: 'integer',
    default: '150',
    unit: '人',
    min: 0,
  },
  {
    key: 'returningPrev',
    label: '上期回購客數',
    kind: 'integer',
    default: '130',
    unit: '人',
    min: 0,
  },
  {
    key: 'channels',
    label: '各通路營收',
    kind: 'textarea',
    default: weeklyChannelSample,
    rows: 5,
    hint: '需要通路、本期營收、上期營收三欄；不需要可以清空。',
  },
  {
    key: 'threshold',
    label: '標示變化門檻',
    kind: 'percent',
    default: '10',
    unit: '%',
    min: 1,
    max: 100,
  },
  {
    key: 'events',
    label: '本期重點事件',
    kind: 'text',
    default: '',
    placeholder: '例如：12/12 檔期、官網改版',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const weeklyOpsReport: ToolSpec = {
  id: 'weekly-ops-report',
  fields: weeklyFields,
  compute(values) {
    const read = (key: (typeof weeklyFields)[number]['key']) =>
      readNumber(values, weeklyFields, key);
    const threshold = read('threshold');
    const rev = [read('revenueNow'), read('revenuePrev')] as const;
    const orders = [read('ordersNow'), read('ordersPrev')] as const;
    const refund = [read('refundNow'), read('refundPrev')] as const;
    const ad = [read('adNow'), read('adPrev')] as const;
    const fresh = [read('newNow'), read('newPrev')] as const;
    const back = [read('returningNow'), read('returningPrev')] as const;
    const ratio = (a: number, b: number) => (b > 0 ? a / b : Number.NaN);
    const aov = [ratio(rev[0], orders[0]), ratio(rev[1], orders[1])] as const;
    const roas = [ratio(rev[0], ad[0]), ratio(rev[1], ad[1])] as const;
    const refundRate = [ratio(refund[0], rev[0]), ratio(refund[1], rev[1])] as const;
    const backShare = [
      ratio(back[0], fresh[0] + back[0]),
      ratio(back[1], fresh[1] + back[1]),
    ] as const;
    const rows: {
      name: string;
      now: number;
      prev: number;
      show: (v: number) => string;
      good: 'up' | 'down';
      rate?: boolean;
    }[] = [
      { name: '營收', now: rev[0], prev: rev[1], show: formatMoney, good: 'up' },
      { name: '訂單數', now: orders[0], prev: orders[1], show: (v) => formatNumber(v), good: 'up' },
      { name: '客單價', now: aov[0], prev: aov[1], show: formatMoney, good: 'up' },
      { name: '退貨金額', now: refund[0], prev: refund[1], show: formatMoney, good: 'down' },
      {
        name: '退貨率',
        now: refundRate[0],
        prev: refundRate[1],
        show: (v) => formatPercent(v),
        good: 'down',
        rate: true,
      },
      { name: '廣告花費', now: ad[0], prev: ad[1], show: formatMoney, good: 'down' },
      { name: 'ROAS', now: roas[0], prev: roas[1], show: formatTimes, good: 'up' },
      { name: '新客數', now: fresh[0], prev: fresh[1], show: (v) => formatNumber(v), good: 'up' },
      { name: '回購客數', now: back[0], prev: back[1], show: (v) => formatNumber(v), good: 'up' },
      {
        name: '回購客占比',
        now: backShare[0],
        prev: backShare[1],
        show: (v) => formatPercent(v),
        good: 'up',
        rate: true,
      },
    ];
    const change = (r: (typeof rows)[number]) =>
      r.rate
        ? Number.isFinite(r.now - r.prev)
          ? `${r.now - r.prev >= 0 ? '+' : ''}${formatNumber((r.now - r.prev) * 100)} 個百分點`
          : '—'
        : formatGrowth(growth(r.now, r.prev));
    const channelText = readText(values, 'channels');
    const channelRows: string[][] = [];
    let channelTotal = 0;
    const flagged: string[] = [];
    if (channelText) {
      const table = parseTable(channelText, '各通路營收');
      const cols = mapColumns(
        table,
        [
          { key: 'name', label: '通路', names: ['通路', '平台', '管道', 'channel'] },
          { key: 'now', label: '本期營收', names: ['本期營收', '本期', 'this period'] },
          { key: 'prev', label: '上期營收', names: ['上期營收', '上期', 'last period'] },
        ],
        '各通路營收',
      );
      const list = table.rows.map(({ line, cells }) => ({
        name: cell(cells, cols.name) || `第 ${line} 列`,
        now: readCellNumber(cells, cols.now, '本期營收', line),
        prev: readCellNumber(cells, cols.prev, '上期營收', line, 0),
      }));
      channelTotal = sum(list.map((c) => c.now));
      for (const c of list) {
        const g = growth(c.now, c.prev);
        channelRows.push([
          c.name,
          formatMoney(c.now),
          formatMoney(c.prev),
          channelTotal > 0 ? formatPercent(c.now / channelTotal) : '—',
          formatGrowth(g),
        ]);
        if (Number.isFinite(g) && Math.abs(g) >= threshold)
          flagged.push(
            `「${c.name}」營收${g > 0 ? '成長' : '衰退'} ${formatPercent(Math.abs(g))}。`,
          );
      }
    }
    const notes: string[] = [];
    for (const r of rows) {
      const diff = r.rate ? r.now - r.prev : growth(r.now, r.prev);
      if (!Number.isFinite(diff)) continue;
      const big = r.rate ? Math.abs(diff) >= threshold / 10 : Math.abs(diff) >= threshold;
      if (!big) continue;
      const better = r.good === 'up' ? diff > 0 : diff < 0;
      notes.push(
        `${better ? '進步' : '注意'}：${r.name}${diff > 0 ? '增加' : '減少'} ${r.rate ? `${formatNumber(Math.abs(diff) * 100)} 個百分點` : formatPercent(Math.abs(diff))}（${r.show(r.prev)} → ${r.show(r.now)}）。`,
      );
    }
    notes.push(...flagged);
    if (channelText && channelTotal !== rev[0])
      notes.push(
        `各通路營收合計 ${formatMoney(channelTotal)}，和本期營收相差 ${formatMoney(rev[0] - channelTotal)}。`,
      );
    const events = readText(values, 'events');
    if (events) notes.push(`重點事件：${events}`);
    if (!notes.length) notes.push(`各項指標的變化都在 ${formatPercent(threshold, 0)} 以內。`);
    const revGrowth = growth(rev[0], rev[1]);
    return {
      metrics: [
        {
          label: '本期營收',
          value: formatMoney(rev[0]),
          ...(Number.isFinite(revGrowth) && {
            tone: revGrowth >= 0 ? 'good' : 'bad',
            note: `和上期比較 ${formatGrowth(revGrowth)}`,
          }),
        },
        { label: '客單價', value: formatMoney(aov[0]), note: formatGrowth(growth(aov[0], aov[1])) },
        { label: 'ROAS', value: formatTimes(roas[0]) },
        { label: '退貨率', value: formatPercent(refundRate[0]) },
        { label: '回購客占比', value: formatPercent(backShare[0]) },
      ],
      tables: [
        {
          caption: '本期與上期',
          headers: ['指標', '本期', '上期', '變化'],
          rows: rows.map((r) => [r.name, r.show(r.now), r.show(r.prev), change(r)]),
        },
        ...(channelRows.length
          ? [
              {
                caption: '各通路營收',
                headers: ['通路', '本期', '上期', '本期占比', '變化'],
                rows: channelRows,
              },
            ]
          : []),
      ],
      notes,
    };
  },
  limits: [
    '客單價 = 營收 ÷ 訂單數；ROAS = 營收 ÷ 廣告花費；退貨率 = 退貨金額 ÷ 營收；回購客占比 = 回購客數 ÷ (新客數 + 回購客數)。',
    '金額和人數的變化以百分比計算，比率的變化以百分點計算；比率變化達門檻的十分之一個百分點（預設 1 個百分點）就會標示。',
    'ROAS 用全站營收計算，不是廣告平台歸因的營收。',
  ],
};

const heatmapSample = `下單時間,金額
2026/11/02 21:15,1200
2026-11-03T20:40:00+08:00,860
2026/11/04 12:10,450
2026/11/05 下午 9:05,1500
2026/11/06 21:30,700
2026/11/07 13:20,980
115/11/08 22:10,1320
2026/11/09 20:55,640
2026/11/10 12:30,520
2026/11/11 00:15,2100
2026/11/11 21:05,1800
2026/11/12 09:40,390
2026/11/13 21:45,1100
2026/11/14 14:00,760
2026/11/16 20:20,930
2026-11-18,600`;

const heatmapFields = [
  {
    key: 'orders',
    label: '訂單資料',
    kind: 'textarea',
    default: heatmapSample,
    rows: 10,
    hint: '需要下單時間一欄，金額可省略。只有日期的訂單只算月份和星期。',
  },
] as const satisfies readonly FieldSpec[];

export const orderTimeHeatmap: ToolSpec = {
  id: 'order-time-heatmap',
  fields: heatmapFields,
  compute(values) {
    const table = parseTable(readText(values, 'orders'), '訂單資料');
    const cols = mapColumns(
      table,
      [
        { key: 'time', label: '下單時間', names: ['下單時間', ...dateNames] },
        { key: 'amount', label: '金額', names: amountNames, optional: true },
      ],
      '訂單資料',
    );
    const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, cols.time)));
    const orders = table.rows.map(({ line, cells }) => ({
      date: readCellDate(cell(cells, cols.time), '下單時間', line, dayFirst),
      amount: cols.amount >= 0 ? readCellNumber(cells, cols.amount, '金額', line, 0) : 0,
    }));
    const hasAmount = cols.amount >= 0;
    const timed = orders.filter((o) => o.date.hour !== undefined);
    const tally = <K extends number>(
      list: typeof orders,
      key: (o: (typeof orders)[number]) => K,
    ) => {
      const map = new Map<K, { count: number; amount: number }>();
      for (const o of list) {
        const k = key(o);
        const v = map.get(k) ?? { count: 0, amount: 0 };
        v.count++;
        v.amount += o.amount;
        map.set(k, v);
      }
      return map;
    };
    const months = tally(orders, (o) => monthIndex(o.date));
    const weekdays = tally(orders, (o) => o.date.weekday);
    const hours = tally(timed, (o) => o.date.hour!);
    const slots = tally(timed, (o) => o.date.weekday * 24 + o.date.hour!);
    const peak = <K extends number>(
      map: Map<K, { count: number; amount: number }>,
      by: 'count' | 'amount' = 'count',
    ) => [...map].sort((a, b) => b[1][by] - a[1][by] || a[0] - b[0])[0];
    const low = <K extends number>(map: Map<K, { count: number; amount: number }>) =>
      [...map].sort((a, b) => a[1].count - b[1].count || a[0] - b[0])[0];
    const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
    const topSlots = [...slots].sort((a, b) => b[1].count - a[1].count || a[0] - b[0]).slice(0, 3);
    const slotName = (k: number) => `星期${weekdayNames[Math.floor(k / 24)]} ${k % 24}:00`;
    const span =
      Math.max(...orders.map((o) => o.date.dayNumber)) -
      Math.min(...orders.map((o) => o.date.dayNumber)) +
      1;
    const notes: string[] = [];
    if (orders.length < 100 || span < 60)
      notes.push(
        `樣本少：${orders.length} 筆訂單、涵蓋 ${span} 天，結果容易受單一檔期影響（建議至少 100 筆、60 天）。`,
      );
    const peakHour = peak(hours);
    if (peakHour)
      notes.push(
        `推播建議排在 ${(peakHour[0] + 23) % 24}:00，也就是下單最多的 ${peakHour[0]}:00 前一小時。`,
      );
    const peakAmountHour = peak(hours, 'amount');
    if (hasAmount && peakHour && peakAmountHour && peakAmountHour[0] !== peakHour[0])
      notes.push(
        `訂單數最多在 ${peakHour[0]}:00，營收最高卻在 ${peakAmountHour[0]}:00，高客單的顧客習慣在不同時段下單。`,
      );
    const peakDay = peak(weekdays);
    if (peakDay)
      notes.push(`星期${weekdayNames[peakDay[0]]}訂單最多，備貨和客服人力可以往這天前移。`);
    const untimed = orders.length - timed.length;
    if (untimed) notes.push(`${untimed} 筆訂單只有日期，沒有算進時段統計。`);
    const row = (label: string, v: { count: number; amount: number } | undefined) => [
      label,
      formatNumber(v?.count ?? 0),
      formatPercent((v?.count ?? 0) / orders.length),
      hasAmount ? formatMoney(v?.amount ?? 0) : '—',
    ];
    const peakMonth = peak(months);
    const lowMonth = low(months);
    return {
      metrics: [
        {
          label: '下單最多的時段',
          value: topSlots[0] ? slotName(topSlots[0][0]) : '—',
          note: topSlots[0] ? `${topSlots[0][1].count} 筆` : '沒有時間資料',
        },
        { label: '下單最多的小時', value: peakHour ? `${peakHour[0]}:00` : '—' },
        { label: '下單最多的星期', value: peakDay ? `星期${weekdayNames[peakDay[0]]}` : '—' },
        {
          label: '最旺月份',
          value: peakMonth ? formatMonth(peakMonth[0]) : '—',
          ...(lowMonth && months.size > 1 && { note: `最淡 ${formatMonth(lowMonth[0])}` }),
        },
        { label: '訂單數', value: `${formatNumber(orders.length)} 筆` },
      ],
      tables: [
        {
          caption: '星期 × 小時訂單數',
          headers: ['星期', ...Array.from({ length: 24 }, (_, h) => String(h))],
          rows: weekdayOrder.map((d) => [
            weekdayNames[d]!,
            ...Array.from({ length: 24 }, (_, h) => String(slots.get(d * 24 + h)?.count ?? 0)),
          ]),
        },
        {
          caption: '前三佳時段',
          headers: ['時段', '訂單數', '營收'],
          rows: topSlots.map(([k, v]) => [
            slotName(k),
            formatNumber(v.count),
            hasAmount ? formatMoney(v.amount) : '—',
          ]),
        },
        {
          caption: '各小時',
          headers: ['小時', '訂單數', '占比', '營收'],
          rows: Array.from({ length: 24 }, (_, h) => h)
            .filter((h) => hours.has(h))
            .map((h) => row(`${h}:00`, hours.get(h))),
        },
        {
          caption: '各星期',
          headers: ['星期', '訂單數', '占比', '營收'],
          rows: weekdayOrder.map((d) => row(`星期${weekdayNames[d]}`, weekdays.get(d))),
        },
        {
          caption: '各月份',
          headers: ['月份', '訂單數', '占比', '營收'],
          rows: [...months]
            .sort((a, b) => a[0] - b[0])
            .slice(-20)
            .map(([k, v]) => row(formatMonth(k), v)),
        },
      ],
      notes,
    };
  },
  limits: [
    '時間照字面值計算，不換時區（+08:00、Z 都只取寫出來的時間）。',
    '支援 2026/12/05 14:30、ISO 8601、2026年12月5日、民國 115/12/05、下午 2:30、MM/DD/YYYY；整欄有第一段大於 12 的值時改用 DD/MM/YYYY。',
    '無法分辨取消、退貨和檔期，請先排除再貼上。',
    '少於 100 筆或涵蓋不到 60 天時標示樣本少。',
  ],
};

const mergeSample = `訂單編號,下單日期,金額,Email,手機,平台
SP001,2026-11-01,890,amy@example.com,0912345678,蝦皮
SP001,2026-11-01,890,amy@example.com,0912345678,蝦皮
SP002,2026-11-03,450,,0922333444,蝦皮
---
訂單編號,下單日期,金額,Email,手機,平台
WEB101,2026/11/05,1200,AMY@example.com,,官網
WEB102,2026/11/06,300,ben@example.com,0922-333-444,官網
WEB102,2026/11/06,500,ben@example.com,0922-333-444,官網
WEB103,2026/11/08,650,cat@example.com,,官網
---
訂單編號,下單日期,金額,Email,手機,平台
SP002,2026-11-03,450,,0922333444,蝦皮
MO501,2026-11-10,1500,dan@example.com,0933***555,momo
1.23457E+14,2026-11-11,700,eve@example.com,,momo`;

const mergeFields = [
  {
    key: 'files',
    label: '訂單表格',
    kind: 'textarea',
    default: mergeSample,
    rows: 14,
    hint: '每個平台的表格各含標題列，表格之間用一行 --- 分隔。需要訂單編號、日期、金額三欄。',
  },
  {
    key: 'amountMode',
    label: '一單多列的金額',
    kind: 'select',
    default: 'auto',
    options: [
      { value: 'auto', label: '自動判斷（金額都一樣算整單金額）' },
      { value: 'order', label: '每列都是整單金額，只算一次' },
      { value: 'line', label: '每列是商品小計，相加' },
    ],
  },
] as const satisfies readonly FieldSpec[];

const scientific = /^\d+(\.\d+)?e\+?\d+$/i;

class UnionFind {
  private parent = new Map<string, string>();
  find(x: string): string {
    if (!this.parent.has(x)) this.parent.set(x, x);
    const p = this.parent.get(x)!;
    if (p === x) return x;
    const root = this.find(p);
    this.parent.set(x, root);
    return root;
  }
  union(a: string, b: string) {
    this.parent.set(this.find(a), this.find(b));
  }
}

function normalizePhone(raw: string): string {
  if (/[*xX＊]/.test(raw)) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('886')) digits = `0${digits.slice(3)}`;
  return digits.length >= 8 ? digits : '';
}

export const orderMerge: ToolSpec = {
  id: 'order-merge',
  fields: mergeFields,
  compute(values) {
    const mode = readText(values, 'amountMode');
    const blocks = splitBlocks(readText(values, 'files'));
    if (blocks.length === 0) throw new InputError('請貼上至少一份訂單表格。');
    interface Merged {
      file: number;
      platform: string;
      id: string;
      date: LocalDate;
      lines: number[];
      email: string;
      phone: string;
      account: string;
      key: string;
    }
    const merged: Merged[] = [];
    const duplicates: string[][] = [];
    const anomalies: string[][] = [];
    const recon: string[][] = [];
    const seen = new Map<string, number>();
    blocks.forEach((text, b) => {
      const name = `第 ${b + 1} 份表格`;
      const table = parseTable(text, name);
      const cols = mapColumns(
        table,
        [
          {
            key: 'id',
            label: '訂單編號',
            names: [
              '訂單編號',
              '訂單號碼',
              '訂單號',
              '訂單ID',
              'order id',
              'order_id',
              'order number',
            ],
          },
          { key: 'date', label: '日期', names: dateNames },
          { key: 'amount', label: '金額', names: [...amountNames, '商品小計', '小計', '訂單總額'] },
          {
            key: 'email',
            label: 'Email',
            names: ['email', 'e-mail', '電子郵件', '信箱'],
            optional: true,
          },
          {
            key: 'phone',
            label: '手機',
            names: ['手機', '電話', '手機號碼', '收件人電話', 'phone', 'mobile'],
            optional: true,
          },
          {
            key: 'account',
            label: '買家帳號',
            names: ['買家帳號', '會員帳號', '帳號', 'buyer', 'username'],
            optional: true,
          },
          {
            key: 'platform',
            label: '平台',
            names: ['平台', '通路', 'platform', 'channel'],
            optional: true,
          },
        ],
        name,
      );
      const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, cols.date)));
      const inFile = new Map<string, Merged & { amounts: number[] }>();
      const order: (Merged & { amounts: number[] })[] = [];
      for (const { line, cells } of table.rows) {
        const id = cell(cells, cols.id);
        const date = parseDate(cell(cells, cols.date), dayFirst);
        const amount = parseNumberCell(cell(cells, cols.amount));
        if (!id || !date || amount === null || Number.isNaN(amount)) {
          anomalies.push([
            name,
            String(line),
            id || '（空白）',
            !id
              ? '缺少訂單編號'
              : !date
                ? `日期無法辨識：${cell(cells, cols.date) || '（空白）'}`
                : `金額無法辨識：${cell(cells, cols.amount) || '（空白）'}`,
          ]);
          continue;
        }
        const platform = cell(cells, cols.platform) || name;
        const sci = scientific.test(id);
        if (sci) anomalies.push([name, String(line), id, '訂單編號被轉成科學記號，不拿來比對重複']);
        const key = sci ? `${b}:${line}` : `${platform}\u0000${id}`;
        const existing = inFile.get(key);
        if (existing) {
          existing.amounts.push(amount);
          existing.lines.push(line);
          continue;
        }
        const entry = {
          file: b,
          platform,
          id,
          date,
          lines: [line],
          amounts: [amount],
          email: cell(cells, cols.email).toLowerCase(),
          phone: normalizePhone(cell(cells, cols.phone)),
          account: cell(cells, cols.account)
            ? `${platform}:${cell(cells, cols.account).toLowerCase()}`
            : '',
          key,
        };
        inFile.set(key, entry);
        order.push(entry);
      }
      let kept = 0;
      let keptAmount = 0;
      let dupCount = 0;
      for (const entry of order) {
        const same = entry.amounts.every((a) => a === entry.amounts[0]);
        const total =
          mode === 'order' || (mode === 'auto' && same) ? entry.amounts[0]! : sum(entry.amounts);
        if (seen.has(entry.key)) {
          dupCount++;
          duplicates.push([
            entry.platform,
            entry.id,
            name,
            `第 ${seen.get(entry.key)! + 1} 份表格`,
          ]);
          continue;
        }
        seen.set(entry.key, b);
        merged.push({ ...entry, lines: [total] });
        kept++;
        keptAmount += total;
      }
      recon.push([
        name,
        formatNumber(table.rows.length),
        formatNumber(order.length),
        formatNumber(dupCount),
        formatNumber(kept),
        formatMoney(keptAmount),
      ]);
    });
    if (merged.length === 0) throw new InputError('沒有可以合併的訂單，請確認日期和金額欄。');
    const phoneLinks = new Map<string, Set<string>>();
    for (const m of merged)
      if (m.phone) {
        const set = phoneLinks.get(m.phone) ?? new Set<string>();
        if (m.email) set.add(`e:${m.email}`);
        if (m.account) set.add(`a:${m.account}`);
        phoneLinks.set(m.phone, set);
      }
    const usablePhone = (p: string) => !!p && (phoneLinks.get(p)?.size ?? 0) <= 5;
    const uf = new UnionFind();
    merged.forEach((m, i) => {
      const self = `o:${i}`;
      uf.find(self);
      if (m.email) uf.union(self, `e:${m.email}`);
      if (usablePhone(m.phone)) uf.union(self, `p:${m.phone}`);
      if (m.account) uf.union(self, `a:${m.account}`);
    });
    const customers = new Map<string, Merged[]>();
    merged.forEach((m, i) => {
      const root = uf.find(`o:${i}`);
      customers.set(root, [...(customers.get(root) ?? []), m]);
    });
    const people = [...customers.values()].map((list) => {
      const label =
        list.find((m) => m.email)?.email ??
        list.find((m) => usablePhone(m.phone))?.phone ??
        list.find((m) => m.account)?.account ??
        `未識別 ${list[0]!.platform} ${list[0]!.id}`;
      const amount = sum(list.map((m) => m.lines[0]!));
      const last = Math.max(...list.map((m) => m.date.dayNumber));
      return { label, list, amount, last };
    });
    const personOf = new Map<Merged, string>();
    for (const p of people) for (const m of p.list) personOf.set(m, p.label);
    const total = sum(merged.map((m) => m.lines[0]!));
    const orderRows = limitRows(
      [...merged].sort((a, b) => a.date.time - b.date.time),
      '合併後訂單',
    );
    const rfmRows = limitRows(
      [...people].sort((a, b) => b.amount - a.amount),
      '顧客',
    );
    const crossPlatform = people.filter(
      (p) => new Set(p.list.map((m) => m.platform)).size > 1,
    ).length;
    const notes = [
      `${blocks.length} 份表格合併成 ${merged.length} 筆訂單、${people.length} 位顧客，其中 ${crossPlatform} 位在兩個以上的平台買過。`,
      '「合併後訂單」表格的會員、日期、金額三欄可以複製到 RFM 會員分群、同期群回購分析和會員單一視圖。',
    ];
    for (const note of [orderRows.note, rfmRows.note]) if (note) notes.push(note);
    const shared = [...phoneLinks].filter(([, s]) => s.size > 5).length;
    if (shared)
      notes.push(
        `${shared} 支電話連到超過 5 個不同 email 或帳號，可能是公司或代收電話，沒有拿來認人。`,
      );
    return {
      metrics: [
        { label: '合併後訂單', value: `${formatNumber(merged.length)} 筆` },
        { label: '顧客數', value: `${formatNumber(people.length)} 人` },
        { label: '移除重複訂單', value: `${formatNumber(duplicates.length)} 筆` },
        { label: '總金額', value: formatMoney(total) },
        {
          label: '異常列',
          value: `${formatNumber(anomalies.length)} 列`,
          tone: anomalies.length ? 'warn' : 'good',
        },
      ],
      tables: [
        {
          caption: '逐份對帳',
          headers: ['表格', '原始列數', '訂單數', '重複', '保留', '保留金額'],
          rows: recon,
        },
        {
          caption: '合併後訂單',
          headers: ['會員', '日期', '金額', '訂單編號', '平台'],
          rows: orderRows.rows.map((m) => [
            personOf.get(m)!,
            formatDay(m.date.dayNumber),
            String(m.lines[0]),
            m.id,
            m.platform,
          ]),
        },
        {
          caption: '顧客彙總（RFM 三欄）',
          headers: ['會員', '最後購買日', '訂單數', '累計金額'],
          rows: rfmRows.rows.map((p) => [
            p.label,
            formatDay(p.last),
            formatNumber(p.list.length),
            formatMoney(p.amount),
          ]),
        },
        {
          caption: '重複訂單',
          headers: ['平台', '訂單編號', '出現在', '保留'],
          rows: duplicates.slice(0, 20),
        },
        {
          caption: '異常列',
          headers: ['表格', '列', '訂單編號', '原因'],
          rows: anomalies.slice(0, 20),
        },
      ],
      notes,
      code: [
        {
          label: '全部合併後訂單（CSV）',
          text: tableCsv({
            caption: '',
            headers: ['會員', '日期', '金額', '訂單編號', '平台'],
            rows: [...merged]
              .sort((a, b) => a.date.time - b.date.time)
              .map((m) => [
                personOf.get(m)!,
                formatDay(m.date.dayNumber),
                String(m.lines[0]),
                m.id,
                m.platform,
              ]),
          }).replace(/^\uFEFF/, ''),
          filename: 'merged-orders.csv',
        },
      ],
    };
  },
  limits: [
    '同一份表格中，平台和訂單編號相同的多列合成一筆。金額自動判斷：每列金額都一樣視為整單金額只算一次，不一樣視為商品小計相加。',
    '跨表格平台和訂單編號都相同才算重複，保留先出現的表格。沒有平台欄時，每份表格視為不同平台。',
    '認人：email（不分大小寫）、手機（去掉符號，+886 轉成 0）、同平台的買家帳號相同就視為同一人，同一筆訂單同時有 email 和手機時兩者會連起來。遮蔽的電話和姓名不使用；一支電話連到超過 5 個不同 email 或帳號時不拿來連。',
    '被 Excel 轉成科學記號的訂單編號不拿來比對重複。部分退款不扣除。',
    '只處理貼上的文字（UTF-8），不支援直接上傳 xlsx 或 Big5 檔案。表格最多列出 20 列。',
  ],
};

const returnSample = `商品,原因,日期,數量
亞麻襯衫,尺寸不合,2026-10-03,1
亞麻襯衫,尺寸不合,2026-10-12,2
亞麻襯衫,顏色和照片不同,2026-11-02,1
棉質T恤,尺寸不合,2026-11-05,1
棉質T恤,品質瑕疵,2026-11-18,1
帆布托特包,運送破損,2026-10-20,1
帆布托特包,不喜歡,2026-12-01,1
羊毛圍巾,品質瑕疵,2026-12-03,2
羊毛圍巾,寄錯商品,2026-12-08,1
亞麻襯衫,尺寸不合,2026-12-10,1`;

const salesSample = `商品,銷售數量
亞麻襯衫,60
棉質T恤,120
帆布托特包,45
羊毛圍巾,30`;

const returnFields = [
  {
    key: 'returns',
    label: '退貨紀錄',
    kind: 'textarea',
    default: returnSample,
    rows: 10,
    hint: '需要商品、原因、日期三欄；數量欄可省略，省略時每列算 1 件。',
  },
  {
    key: 'sales',
    label: '同期銷售數量',
    kind: 'textarea',
    default: salesSample,
    rows: 5,
    hint: '需要商品和銷售數量兩欄，用來算退貨率；不需要可以清空。',
  },
  {
    key: 'target',
    label: '目標退貨率',
    kind: 'percent',
    default: '5',
    unit: '%',
    min: 0,
    max: 100,
    hint: '預設是範例，請用你的品類經驗值。',
  },
] as const satisfies readonly FieldSpec[];

const reasonRules: readonly (readonly [string, RegExp, string])[] = [
  ['出貨錯誤', /寄錯|漏寄|少寄|錯誤商品|出錯/, '出貨前加一道條碼或照片核對。'],
  ['物流問題', /運送|物流|配送|延遲|破損|壓壞/, '加強包材和緩衝，易碎品改用專用箱。'],
  ['尺寸不合', /尺寸|大小|太大|太小|合身|size/i, '補上詳細尺寸表、模特兒身高體重和實穿建議。'],
  ['描述不符', /不符|色差|顏色|照片|描述|和圖/, '重拍自然光照片，說明文字標出材質和實際顏色。'],
  ['品質問題', /瑕疵|品質|損壞|故障|破洞|壞/, '出貨前抽檢，並回報供應商改善。'],
  ['主觀因素', /不喜歡|改變心意|不需要|買錯|不想要/, '商品頁補充使用情境，減少衝動購買後的落差。'],
];

export const returnRate: ToolSpec = {
  id: 'return-rate',
  fields: returnFields,
  compute(values) {
    const target = readNumber(values, returnFields, 'target');
    const table = parseTable(readText(values, 'returns'), '退貨紀錄');
    const cols = mapColumns(
      table,
      [
        { key: 'product', label: '商品', names: ['商品', '商品名稱', '品名', 'product', 'sku'] },
        { key: 'reason', label: '原因', names: ['原因', '退貨原因', 'reason'] },
        { key: 'date', label: '日期', names: ['月份', '退貨日期', ...dateNames] },
        {
          key: 'qty',
          label: '數量',
          names: ['數量', '退貨數量', '件數', 'qty', 'quantity'],
          optional: true,
        },
      ],
      '退貨紀錄',
    );
    const dayFirst = detectDayFirst(table.rows.map((r) => cell(r.cells, cols.date)));
    const records = table.rows.map(({ line, cells }) => {
      const reason = cell(cells, cols.reason) || '未填';
      const rule = reasonRules.find(([, re]) => re.test(reason));
      return {
        product: cell(cells, cols.product) || '（未填）',
        reason,
        group: rule?.[0] ?? '其他',
        month: monthIndex(readCellDate(cell(cells, cols.date), '日期', line, dayFirst)),
        qty: cols.qty >= 0 ? readCellNumber(cells, cols.qty, '數量', line, 1) : 1,
      };
    });
    const totalReturns = sum(records.map((r) => r.qty));
    const salesText = readText(values, 'sales');
    const sales = new Map<string, number>();
    if (salesText) {
      const st = parseTable(salesText, '同期銷售數量');
      const sc = mapColumns(
        st,
        [
          { key: 'product', label: '商品', names: ['商品', '商品名稱', '品名', 'product', 'sku'] },
          {
            key: 'qty',
            label: '銷售數量',
            names: ['銷售數量', '銷量', '數量', '售出數量', 'sales', 'qty'],
          },
        ],
        '同期銷售數量',
      );
      for (const { line, cells } of st.rows)
        sales.set(
          cell(cells, sc.product),
          (sales.get(cell(cells, sc.product)) ?? 0) +
            readCellNumber(cells, sc.qty, '銷售數量', line),
        );
    }
    const totalSales = sum([...sales.values()]);
    const groupBy = <K>(key: (r: (typeof records)[number]) => K) => {
      const map = new Map<K, number>();
      for (const r of records) map.set(key(r), (map.get(key(r)) ?? 0) + r.qty);
      return map;
    };
    const reasons = [...groupBy((r) => r.group)].sort((a, b) => b[1] - a[1]);
    const products = [...groupBy((r) => r.product)]
      .map(([p, qty]) => ({ p, qty, rate: sales.get(p) ? qty / sales.get(p)! : Number.NaN }))
      .sort((a, b) =>
        Number.isFinite(b.rate) && Number.isFinite(a.rate) ? b.rate - a.rate : b.qty - a.qty,
      );
    const months = [...groupBy((r) => r.month)].sort((a, b) => a[0] - b[0]);
    const overall = totalSales > 0 ? totalReturns / totalSales : Number.NaN;
    const topReason = reasons[0]!;
    const productTop = new Map<string, string>();
    for (const p of products) {
      const byReason = new Map<string, number>();
      for (const r of records.filter((x) => x.product === p.p))
        byReason.set(r.group, (byReason.get(r.group) ?? 0) + r.qty);
      productTop.set(p.p, [...byReason].sort((a, b) => b[1] - a[1])[0]![0]);
    }
    const notes = [
      `最主要的退貨原因是「${topReason[0]}」，占 ${formatPercent(topReason[1] / totalReturns)}。${reasonRules.find(([n]) => n === topReason[0])?.[2] ?? '把「其他」的原因寫得更具體，才能找出改善方向。'}`,
    ];
    const over = products.filter((p) => Number.isFinite(p.rate) && p.rate > target);
    if (over.length)
      notes.push(
        `退貨率超過目標 ${formatPercent(target)} 的商品：${over.map((p) => `${p.p}（${formatPercent(p.rate)}）`).join('、')}。`,
      );
    const missingSales = products.filter((p) => !Number.isFinite(p.rate)).map((p) => p.p);
    if (salesText && missingSales.length)
      notes.push(`${missingSales.map((n) => `「${n}」`).join('、')}沒有銷售數量，無法算退貨率。`);
    if (months.length >= 2) {
      const [, first] = months[0]!;
      const [, last] = months.at(-1)!;
      notes.push(
        `退貨件數從 ${formatMonth(months[0]![0])} 的 ${first} 件變成 ${formatMonth(months.at(-1)![0])} 的 ${last} 件。`,
      );
    }
    return {
      metrics: [
        {
          label: '整體退貨率',
          value: Number.isFinite(overall) ? formatPercent(overall) : '—',
          ...(Number.isFinite(overall) && {
            tone: overall <= target ? 'good' : 'bad',
            note: `目標 ${formatPercent(target)}`,
          }),
        },
        { label: '退貨件數', value: `${formatNumber(totalReturns)} 件` },
        { label: '最主要原因', value: topReason[0] },
        { label: '退貨最多的商品', value: [...products].sort((a, b) => b.qty - a.qty)[0]!.p },
      ],
      tables: [
        {
          caption: '退貨原因',
          headers: ['原因分類', '件數', '占比', '改善方向'],
          rows: reasons.map(([g, qty]) => [
            g,
            formatNumber(qty),
            formatPercent(qty / totalReturns),
            reasonRules.find(([n]) => n === g)?.[2] ?? '請把原因寫得更具體。',
          ]),
        },
        {
          caption: '商品退貨排行',
          headers: ['商品', '退貨件數', '銷售數量', '退貨率', '主要原因'],
          rows: products
            .slice(0, 20)
            .map((p) => [
              p.p,
              formatNumber(p.qty),
              sales.has(p.p) ? formatNumber(sales.get(p.p)!) : '—',
              Number.isFinite(p.rate) ? formatPercent(p.rate) : '—',
              productTop.get(p.p) ?? '—',
            ]),
        },
        {
          caption: '每月退貨件數',
          headers: ['月份', '件數'],
          rows: months.slice(-20).map(([m, qty]) => [formatMonth(m), formatNumber(qty)]),
        },
      ],
      notes,
    };
  },
  limits: [
    '退貨率 = 退貨件數 ÷ 同期銷售數量，依商品名稱完全相同對應。',
    '原因依關鍵字歸類：出貨錯誤、物流問題、尺寸不合、描述不符、品質問題、主觀因素，其餘為其他；比對順序由前到後。',
    '目標退貨率由你設定。各品類的退貨率差異很大，本工具不提供業界基準。',
  ],
};
