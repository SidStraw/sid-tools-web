import {
  formatMoney,
  formatNumber,
  formatPercent,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type Metric,
  type ToolSpec,
} from '../format';
import { addDays, diffDays, formatDate, parseDate, taipeiToday } from './shared';

// ---------- 促銷方案利潤比較 ----------

const compareFields = [
  { key: 'price', label: '商品平均售價', kind: 'money', default: '800', unit: '元', min: 1 },
  { key: 'cost', label: '商品平均成本', kind: 'money', default: '360', unit: '元', min: 0 },
  { key: 'orders', label: '不做活動的訂單數', kind: 'integer', default: '500', unit: '筆', min: 1 },
  {
    key: 'items',
    label: '每單平均件數',
    kind: 'number',
    default: '1.5',
    unit: '件',
    min: 1,
    max: 100,
  },
  {
    key: 'storewide',
    label: '全店折扣',
    kind: 'percent',
    default: '15',
    unit: '% off',
    min: 0,
    max: 100,
  },
  { key: 'threshold', label: '滿額門檻', kind: 'money', default: '1600', unit: '元', min: 1 },
  { key: 'thresholdOff', label: '滿額折抵', kind: 'money', default: '200', unit: '元', min: 0 },
  { key: 'buy', label: '買 X 件', kind: 'integer', default: '2', unit: '件', min: 1, max: 50 },
  { key: 'free', label: '送 Y 件', kind: 'integer', default: '1', unit: '件', min: 0, max: 50 },
  {
    key: 'bundleSize',
    label: '組合包件數',
    kind: 'integer',
    default: '3',
    unit: '件',
    min: 2,
    max: 50,
  },
  {
    key: 'bundleOff',
    label: '組合包折扣',
    kind: 'percent',
    default: '20',
    unit: '% off',
    min: 0,
    max: 100,
  },
  {
    key: 'flashOff',
    label: '限時折扣',
    kind: 'percent',
    default: '30',
    unit: '% off',
    min: 0,
    max: 100,
  },
  {
    key: 'flashShare',
    label: '限時時段訂單占比',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: 0,
    max: 100,
    hint: '整檔訂單中有多少落在限時時段。',
  },
] as const satisfies readonly FieldSpec[];

export const promoCompare: ToolSpec = {
  id: 'promo-compare',
  fields: compareFields,
  compute(values) {
    const n = (key: (typeof compareFields)[number]['key']) =>
      readNumber(values, compareFields, key);
    const price = n('price');
    const cost = n('cost');
    const orders = n('orders');
    const items = n('items');
    if (cost >= price) throw new InputError('「商品平均成本」要低於售價，否則不做活動也在虧錢。');
    const threshold = n('threshold');
    const thresholdOff = n('thresholdOff');
    if (thresholdOff >= threshold) throw new InputError('「滿額折抵」要小於滿額門檻。');
    const buy = n('buy');
    const free = n('free');
    const bundleSize = n('bundleSize');
    const flashShare = n('flashShare');

    const baseProfit = items * (price - cost);
    const plan = (name: string, setting: string, units: number, revenue: number) => {
      const profit = revenue - units * cost;
      const discount = 1 - revenue / (units * price);
      return { name, setting, units, revenue, profit, discount };
    };
    const flashRevenue = items * price * (1 - n('flashOff'));
    const plans = [
      plan('不做活動', '原價', items, items * price),
      plan(
        '全店折扣',
        `全館 ${formatPercent(n('storewide'), 0)} off`,
        items,
        items * price * (1 - n('storewide')),
      ),
      plan(
        '滿額折抵',
        `滿 ${formatMoney(threshold)} 折 ${formatMoney(thresholdOff)}`,
        threshold / price,
        threshold - thresholdOff,
      ),
      plan('買 X 送 Y', `買 ${buy} 送 ${free}`, buy + free, buy * price),
      plan(
        '組合包',
        `${bundleSize} 件 ${formatPercent(n('bundleOff'), 0)} off`,
        bundleSize,
        bundleSize * price * (1 - n('bundleOff')),
      ),
      {
        ...plan(
          '限時折扣',
          `${formatPercent(flashShare, 0)} 訂單打 ${formatPercent(n('flashOff'), 0)} off`,
          items,
          flashShare * flashRevenue + (1 - flashShare) * items * price,
        ),
      },
    ];
    const margin = (price - cost) / price;
    const rows = plans.map((p) => {
      const needed = p.profit > 0 ? Math.ceil((orders * baseProfit) / p.profit) : Infinity;
      const risks: string[] = [];
      if (p.profit <= 0) risks.push('每單虧本');
      else if (p.discount >= margin / 2) risks.push('讓利超過毛利一半');
      if (Number.isFinite(needed) && needed > orders * 1.5) risks.push('訂單要多 5 成以上才打平');
      return { ...p, needed, risks };
    });
    const candidates = rows.slice(1).filter((r) => Number.isFinite(r.needed));
    const best = candidates.sort((a, b) => a.needed - b.needed)[0];
    const metrics: Metric[] = [
      best
        ? {
            label: '打平門檻最低的方案',
            value: best.name,
            tone: 'good',
            note: `需要 ${formatNumber(best.needed)} 筆訂單`,
          }
        : { label: '打平門檻最低的方案', value: '每個方案都虧本', tone: 'bad' },
      {
        label: '不做活動的總毛利',
        value: formatMoney(orders * baseProfit),
        note: `${formatNumber(orders)} 筆 × ${formatMoney(baseProfit)}`,
      },
      { label: '商品毛利率', value: formatPercent(margin) },
    ];
    return {
      metrics,
      tables: [
        {
          caption: '方案比較（每單）',
          headers: [
            '方案',
            '設定',
            '件數',
            '營收',
            '毛利',
            '毛利率',
            '實際折扣',
            '打平需要的訂單',
            '風險',
          ],
          rows: rows.map((r) => [
            r.name,
            r.setting,
            formatNumber(r.units),
            formatMoney(r.revenue),
            formatMoney(r.profit),
            r.revenue > 0 ? formatPercent(r.profit / r.revenue) : '—',
            formatPercent(r.discount),
            Number.isFinite(r.needed) ? `${formatNumber(r.needed)} 筆` : '無法打平',
            r.risks.join('、') || '—',
          ]),
        },
        {
          caption: '風險規則',
          headers: ['規則', '條件'],
          rows: [
            ['每單虧本', '每單毛利 ≤ 0'],
            ['讓利超過毛利一半', `實際折扣 ≥ 商品毛利率的一半（${formatPercent(margin / 2)}）`],
            ['訂單要多 5 成以上才打平', '打平需要的訂單 > 不做活動訂單 × 1.5'],
          ],
        },
      ],
      notes: rows
        .filter((r) => r.name !== '不做活動' && r.profit > baseProfit)
        .map(
          (r) =>
            `${r.name}每單件數比平常多，每單毛利 ${formatMoney(r.profit)} 高於平常的 ${formatMoney(baseProfit)}，前提是顧客真的會多買。`,
        ),
    };
  },
  limits: [
    '「打平需要的訂單」= 不做活動的總毛利 ÷ 方案每單毛利，代表活動要做到幾筆訂單，總毛利才和不做活動一樣。',
    '滿額折抵假設參加的訂單剛好湊到門檻；買 X 送 Y 和組合包假設每單剛好買一組。',
    '沒有估算參與率和流量成長，請依過去活動數據判斷能不能達到打平訂單數。',
    '廣告費、贈品和運費沒有算進去。',
  ],
};

// ---------- 滿額階梯折扣 ----------

const tierFields = [
  { key: 'aov', label: '平均客單價', kind: 'money', default: '1000', unit: '元', min: 1 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 1, max: 100 },
  {
    key: 'floor',
    label: '每單最低毛利率',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 0,
    max: 99,
    hint: '第三階折完後，毛利率不低於這個數字。',
  },
  {
    key: 'round',
    label: '門檻取整',
    kind: 'select',
    default: '100',
    options: [
      { value: '100', label: '百位數' },
      { value: '50', label: '50 元' },
      { value: '10', label: '十位數' },
    ],
  },
] as const satisfies readonly FieldSpec[];

const tierMultipliers = [1.2, 1.5, 2] as const;

export const tierDiscount: ToolSpec = {
  id: 'tier-discount',
  fields: tierFields,
  compute(values) {
    const aov = readNumber(values, tierFields, 'aov');
    const margin = readNumber(values, tierFields, 'margin');
    const floor = readNumber(values, tierFields, 'floor');
    const round = Number(readText(values, 'round')) || 100;
    if (floor >= margin) throw new InputError('「每單最低毛利率」要低於毛利率，才有讓利空間。');
    const room = margin - floor;
    const baseProfit = aov * margin;
    const tiers = tierMultipliers.map((m, i) => {
      const threshold = Math.ceil((aov * m) / round) * round;
      const off = Math.floor((threshold * room * ((i + 1) / 3)) / 10) * 10;
      const profit = threshold * margin - off;
      return {
        m,
        threshold,
        off,
        profit,
        afterMargin: profit / (threshold - off),
        rate: off / threshold,
      };
    });
    return {
      metrics: [
        {
          label: '第一階',
          value: `滿 ${formatMoney(tiers[0]!.threshold)} 折 ${formatMoney(tiers[0]!.off)}`,
        },
        {
          label: '第二階',
          value: `滿 ${formatMoney(tiers[1]!.threshold)} 折 ${formatMoney(tiers[1]!.off)}`,
        },
        {
          label: '第三階',
          value: `滿 ${formatMoney(tiers[2]!.threshold)} 折 ${formatMoney(tiers[2]!.off)}`,
        },
        { label: '讓利空間', value: formatPercent(room), note: '毛利率 − 最低毛利率' },
      ],
      tables: [
        {
          caption: '階梯利潤對照',
          headers: [
            '階梯',
            '門檻',
            '折抵',
            '折抵率',
            '要多買',
            '每單毛利',
            '折後毛利率',
            '和平常相比',
          ],
          rows: [
            [
              '平常',
              formatMoney(aov),
              '—',
              '—',
              '—',
              formatMoney(baseProfit),
              formatPercent(margin),
              '—',
            ],
            ...tiers.map((t, i) => [
              `第 ${i + 1} 階`,
              formatMoney(t.threshold),
              formatMoney(t.off),
              formatPercent(t.rate),
              formatMoney(t.threshold - aov),
              formatMoney(t.profit),
              formatPercent(t.afterMargin),
              `${t.profit >= baseProfit ? '+' : ''}${formatMoney(t.profit - baseProfit)}`,
            ]),
          ],
        },
        {
          caption: '規則',
          headers: ['項目', '規則'],
          rows: [
            [
              '門檻',
              `平均客單價 × 1.2、1.5、2，無條件進位到${round === 100 ? '百位數' : round === 50 ? ' 50 元' : '十位數'}`,
            ],
            ['折抵', '門檻 × 讓利空間 × 1/3、2/3、3/3，無條件捨去到十位數'],
            ['每單毛利', '門檻 × 毛利率 − 折抵'],
          ],
        },
      ],
      notes: tiers.some((t) => t.profit < baseProfit)
        ? ['有階梯的每單毛利比平常低，顧客原本就會買到這個金額時，活動反而少賺。']
        : ['三個階梯的每單毛利都比平常高，前提是顧客為了折扣多買到門檻。'],
    };
  },
  limits: [
    '假設顧客剛好買到門檻金額，商品毛利率和平常相同。',
    '沒有估算參與率。原本客單價就高於門檻的顧客也會拿到折扣，這部分是讓利成本。',
    '買 X 送 Y 和第 N 件折扣請用促銷方案利潤比較試算。',
  ],
};

// ---------- 電商促銷檔期日曆 ----------

type Size = 'large' | 'medium' | 'small';

interface Event {
  name: string;
  date: (year: number) => Date | undefined;
  size: Size;
  focus: readonly string[];
}

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

/** n-th weekday (0 = Sunday) of a month. */
function nthWeekday(year: number, month: number, weekday: number, n: number): Date {
  const first = utc(year, month, 1);
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return utc(year, month, 1 + offset + (n - 1) * 7);
}

/**
 * Lunar-calendar festivals. Spring Festival, Dragon Boat and Mid-Autumn come
 * from the DGPA office calendars (ROC 115 and 116); Qixi and Ghost Festival
 * come from the Central Weather Administration calendar tables.
 */
export const lunarDates: Readonly<
  Record<
    number,
    { springFestival: string; dragonBoat: string; qixi: string; ghost: string; midAutumn: string }
  >
> = {
  2026: {
    springFestival: '2026-02-17',
    dragonBoat: '2026-06-19',
    qixi: '2026-08-19',
    ghost: '2026-08-27',
    midAutumn: '2026-09-25',
  },
  2027: {
    springFestival: '2027-02-06',
    dragonBoat: '2027-06-09',
    qixi: '2027-08-08',
    ghost: '2027-08-16',
    midAutumn: '2027-09-15',
  },
};

const lunar = (key: keyof (typeof lunarDates)[number]) => (year: number) => {
  const text = lunarDates[year]?.[key];
  return text ? parseDate(text, key) : undefined;
};

const events: readonly Event[] = [
  { name: '元旦', date: (y) => utc(y, 1, 1), size: 'small', focus: [] },
  { name: '春節', date: lunar('springFestival'), size: 'large', focus: ['food', 'beauty'] },
  { name: '西洋情人節', date: (y) => utc(y, 2, 14), size: 'medium', focus: ['beauty', 'fashion'] },
  { name: '白色情人節', date: (y) => utc(y, 3, 14), size: 'small', focus: ['beauty'] },
  { name: '兒童節', date: (y) => utc(y, 4, 4), size: 'small', focus: ['baby'] },
  {
    name: '母親節',
    date: (y) => nthWeekday(y, 5, 0, 2),
    size: 'large',
    focus: ['beauty', 'food', 'fashion'],
  },
  { name: '520', date: (y) => utc(y, 5, 20), size: 'small', focus: ['beauty', 'fashion'] },
  { name: '端午節', date: lunar('dragonBoat'), size: 'medium', focus: ['food'] },
  { name: '618', date: (y) => utc(y, 6, 18), size: 'large', focus: ['tech', 'beauty'] },
  { name: '七夕', date: lunar('qixi'), size: 'small', focus: ['beauty', 'fashion'] },
  { name: '父親節', date: (y) => utc(y, 8, 8), size: 'medium', focus: ['tech', 'fashion'] },
  { name: '中元節', date: lunar('ghost'), size: 'medium', focus: ['food'] },
  { name: '99 購物節', date: (y) => utc(y, 9, 9), size: 'medium', focus: ['tech', 'baby'] },
  { name: '中秋節', date: lunar('midAutumn'), size: 'medium', focus: ['food'] },
  {
    name: '雙 11',
    date: (y) => utc(y, 11, 11),
    size: 'large',
    focus: ['beauty', 'tech', 'fashion', 'baby', 'food'],
  },
  {
    name: '黑色星期五',
    date: (y) => addDays(nthWeekday(y, 11, 4, 4), 1),
    size: 'medium',
    focus: ['tech', 'fashion'],
  },
  {
    name: '雙 12',
    date: (y) => utc(y, 12, 12),
    size: 'large',
    focus: ['beauty', 'tech', 'fashion', 'baby'],
  },
  {
    name: '聖誕節',
    date: (y) => utc(y, 12, 25),
    size: 'medium',
    focus: ['food', 'beauty', 'fashion'],
  },
];

const categories = {
  all: '全部',
  beauty: '美妝保養',
  tech: '3C 家電',
  food: '食品禮盒',
  fashion: '服飾配件',
  baby: '母嬰親子',
} as const;

const sizeLabel: Record<Size, string> = { large: '大型', medium: '中型', small: '小型' };

const calendarFields = [
  {
    key: 'year',
    label: '年份',
    kind: 'select',
    default: '2027',
    options: Object.keys(lunarDates).map((y) => ({ value: y, label: `${y} 年` })),
  },
  {
    key: 'category',
    label: '商品類型',
    kind: 'select',
    default: 'all',
    options: Object.entries(categories).map(([value, label]) => ({ value, label })),
  },
  { key: 'today', label: '今天', kind: 'date', default: '', hint: '留空就用今天的日期。' },
  {
    key: 'large',
    label: '大型檔期準備週數',
    kind: 'integer',
    default: '6',
    unit: '週',
    min: 0,
    max: 26,
  },
  {
    key: 'medium',
    label: '中型檔期準備週數',
    kind: 'integer',
    default: '3',
    unit: '週',
    min: 0,
    max: 26,
  },
  {
    key: 'small',
    label: '小型檔期準備週數',
    kind: 'integer',
    default: '1',
    unit: '週',
    min: 0,
    max: 26,
  },
] as const satisfies readonly FieldSpec[];

export const promoCalendar: ToolSpec = {
  id: 'promo-calendar',
  fields: calendarFields,
  compute(values) {
    const year = Number(readText(values, 'year'));
    if (!lunarDates[year])
      throw new InputError(`目前只有 ${Object.keys(lunarDates).join('、')} 年的資料。`);
    const category = (
      readText(values, 'category') in categories ? readText(values, 'category') : 'all'
    ) as keyof typeof categories;
    const todayText = readText(values, 'today');
    const today = todayText ? parseDate(todayText, '今天') : taipeiToday();
    const weeks: Record<Size, number> = {
      large: readNumber(values, calendarFields, 'large'),
      medium: readNumber(values, calendarFields, 'medium'),
      small: readNumber(values, calendarFields, 'small'),
    };
    const list = events
      .map((e) => {
        const date = e.date(year)!;
        const prep = addDays(date, -weeks[e.size] * 7);
        const untilEvent = diffDays(today, date);
        const untilPrep = diffDays(today, prep);
        const status =
          untilEvent < 0
            ? '已結束'
            : untilPrep <= 0
              ? `準備中，剩 ${untilEvent} 天`
              : `${untilPrep} 天後開始準備`;
        const focus = category !== 'all' && e.focus.includes(category);
        return { ...e, day: date, prep, untilEvent, untilPrep, status, focus };
      })
      .filter((e) => category === 'all' || e.focus || e.size === 'large')
      .sort((a, b) => a.day.getTime() - b.day.getTime());
    const upcoming = list.filter((e) => e.untilEvent >= 0);
    const next = upcoming[0];
    const preparing = upcoming.filter((e) => e.untilPrep <= 0);
    const metrics: Metric[] = [
      next
        ? {
            label: '下一個檔期',
            value: `${next.name} ${formatDate(next.day)}`,
            note: `還有 ${next.untilEvent} 天`,
          }
        : { label: '下一個檔期', value: `${year} 年的檔期都已結束` },
      {
        label: '準備中的檔期',
        value: `${preparing.length} 個`,
        tone: preparing.length ? 'warn' : 'good',
      },
      { label: '列出的檔期', value: `${list.length} 個` },
    ];
    return {
      metrics,
      tables: [
        {
          caption: `${year} 年檔期`,
          headers: [
            '檔期',
            '日期',
            '規模',
            '開始準備',
            '狀態',
            ...(category === 'all' ? [] : [`${categories[category]}重點`]),
          ],
          rows: list.map((e) => [
            e.name,
            formatDate(e.day),
            sizeLabel[e.size],
            formatDate(e.prep),
            e.status,
            ...(category === 'all' ? [] : [e.focus ? '是' : '—']),
          ]),
        },
        {
          caption: '準備期規則',
          headers: ['規模', '檔期', '提前準備'],
          rows: (['large', 'medium', 'small'] as const).map((s) => [
            sizeLabel[s],
            events
              .filter((e) => e.size === s)
              .map((e) => e.name)
              .join('、'),
            `${weeks[s]} 週`,
          ]),
        },
      ],
      notes: preparing.map((e) => `${e.name}已進入準備期，距離檔期 ${e.untilEvent} 天。`),
    };
  },
  limits: [
    '春節、端午節、中秋節的日期取自行政院人事行政總處 115 年（2026）與 116 年（2027）政府行政機關辦公日曆表；七夕和中元節取自中央氣象署 2026、2027 年日曆資料表。目前只涵蓋這兩年，117 年（2028）辦公日曆表公告後再加入。',
    '母親節以 5 月第二個星期日計算，黑色星期五以 11 月第四個星期四的隔天計算，其餘是固定日期。',
    '檔期規模、準備週數和品類重點是本站整理的常見排法，不是統計結果；選了商品類型時，只列出該類重點檔期和所有大型檔期。',
    '平台自己的活動（例如品牌週年慶、會員日）日期每年不同，請自行加入規劃。',
  ],
  sources: [
    {
      label: '行政院人事行政總處：116 年政府行政機關辦公日曆表',
      url: 'https://www.dgpa.gov.tw/information?uid=30&pid=13114',
      checked: '2026-12-20',
    },
    {
      label: '政府資料開放平臺：政府行政機關辦公日曆表',
      url: 'https://data.gov.tw/dataset/14718',
      checked: '2026-12-20',
    },
    {
      label: '中央氣象署：2026 年日曆資料表',
      url: 'https://www.cwa.gov.tw/Data/astronomy/2026cal.pdf',
      checked: '2026-12-20',
    },
    {
      label: '中央氣象署：2027 年日曆資料表',
      url: 'https://www.cwa.gov.tw/Data/astronomy/2027cal.pdf',
      checked: '2026-12-20',
    },
  ],
};

export const promoTools: readonly ToolSpec[] = [promoCompare, tierDiscount, promoCalendar];
