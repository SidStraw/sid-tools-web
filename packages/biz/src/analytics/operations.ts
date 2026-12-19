import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type Tone,
  type ToolSpec,
} from '../format';
import { median, sum } from './stats';
import { cell, mapColumns, parseTable, readCellNumber, readCellPercent } from './table';

const stageFields = [
  { key: 'visitors', label: '到站訪客', kind: 'integer', default: '20000', unit: '人', min: 1 },
  { key: 'views', label: '看商品頁', kind: 'integer', default: '11000', unit: '人', min: 0 },
  { key: 'carts', label: '加入購物車', kind: 'integer', default: '700', unit: '人', min: 0 },
  { key: 'checkouts', label: '進入結帳', kind: 'integer', default: '400', unit: '人', min: 0 },
  { key: 'purchases', label: '完成付款', kind: 'integer', default: '220', unit: '人', min: 0 },
  { key: 'aov', label: '客單價', kind: 'money', default: '1500', unit: '元', min: 0 },
  {
    key: 't1',
    label: '目標：訪客到商品頁',
    kind: 'percent',
    default: '55',
    unit: '%',
    min: 0.1,
    max: 100,
    hint: '四個目標通過率的預設值都是範例，請換成你的目標或過去平均。',
  },
  {
    key: 't2',
    label: '目標：商品頁到購物車',
    kind: 'percent',
    default: '12',
    unit: '%',
    min: 0.1,
    max: 100,
  },
  {
    key: 't3',
    label: '目標：購物車到結帳',
    kind: 'percent',
    default: '50',
    unit: '%',
    min: 0.1,
    max: 100,
  },
  {
    key: 't4',
    label: '目標：結帳到付款',
    kind: 'percent',
    default: '60',
    unit: '%',
    min: 0.1,
    max: 100,
  },
  {
    key: 'gap',
    label: '瓶頸門檻',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
    hint: '通過率比目標低這個比例以上就列為瓶頸。',
  },
] as const satisfies readonly FieldSpec[];

const stepChecks = [
  '檢查廣告和落地頁內容是否一致、首頁是否清楚導向熱門商品、頁面載入速度。',
  '檢查商品圖、規格、運費和到貨時間是否清楚，價格和評價是否在首屏看得到。',
  '檢查購物車頁是否突然出現運費或額外費用、是否要求先註冊。',
  '檢查付款方式是否足夠、表單欄位是否太多、手機版是否容易操作。',
];

export const conversionFunnel: ToolSpec = {
  id: 'conversion-funnel',
  fields: stageFields,
  compute(values) {
    const read = (key: (typeof stageFields)[number]['key']) => readNumber(values, stageFields, key);
    const names = ['到站訪客', '看商品頁', '加入購物車', '進入結帳', '完成付款'];
    const counts = [
      read('visitors'),
      read('views'),
      read('carts'),
      read('checkouts'),
      read('purchases'),
    ];
    for (let i = 1; i < counts.length; i++)
      if (counts[i]! > counts[i - 1]!)
        throw new InputError(`「${names[i]}」不能多於上一關「${names[i - 1]}」。`);
    const targets = [read('t1'), read('t2'), read('t3'), read('t4')];
    const aov = read('aov');
    const threshold = read('gap');
    const steps = targets.map((target, i) => {
      const from = counts[i]!;
      const rate = from > 0 ? counts[i + 1]! / from : 0;
      return {
        name: `${names[i]} → ${names[i + 1]}`,
        to: names[i + 1]!,
        rate,
        target,
        gap: (target - rate) / target,
        lost: from - counts[i + 1]!,
        index: i,
      };
    });
    const worst = steps.reduce((a, b) => (b.gap > a.gap ? b : a));
    const bottleneck = worst.gap >= threshold ? worst : undefined;
    const leakiest = steps.reduce((a, b) => (1 - b.rate > 1 - a.rate ? b : a));
    let extraOrders = 0;
    if (bottleneck && bottleneck.rate > 0)
      extraOrders = counts[4]! * (bottleneck.target / bottleneck.rate - 1);
    else if (bottleneck)
      extraOrders =
        counts[bottleneck.index]! *
        steps.slice(bottleneck.index).reduce((p, s, k) => p * (k === 0 ? s.target : s.rate), 1);
    const notes = [
      `「${leakiest.to}」這一步流失最多：${formatPercent(1 - leakiest.rate)}（${formatNumber(leakiest.lost)} 人）。`,
    ];
    if (bottleneck) {
      notes.push(
        `瓶頸在「${bottleneck.name}」：通過率 ${formatPercent(bottleneck.rate)}，比目標 ${formatPercent(bottleneck.target)} 低 ${formatPercent(bottleneck.gap)}。`,
      );
      notes.push(`先查這一關：${stepChecks[bottleneck.index]}`);
    } else notes.push(`每一關和目標的落差都不到 ${formatPercent(threshold, 0)}，沒有明顯瓶頸。`);
    const status = (gap: number): string =>
      gap >= threshold ? '瓶頸' : gap > 0 ? '略低於目標' : '達標';
    return {
      metrics: [
        {
          label: '瓶頸關卡',
          value: bottleneck ? bottleneck.name : '沒有明顯瓶頸',
          tone: bottleneck ? 'bad' : 'good',
        },
        { label: '整體轉換率', value: formatPercent(counts[4]! / counts[0]!, 2) },
        {
          label: '修好瓶頸可多的訂單',
          value: bottleneck ? `${formatNumber(Math.round(extraOrders))} 筆` : '—',
        },
        {
          label: '修好瓶頸可多的營收',
          value: bottleneck && aov > 0 ? formatMoney(extraOrders * aov) : '—',
        },
      ],
      tables: [
        {
          caption: '各關通過率',
          headers: ['關卡', '通過率', '目標', '落差', '流失人數', '狀態'],
          rows: steps.map((s) => [
            s.name,
            formatPercent(s.rate),
            formatPercent(s.target),
            s.gap > 0 ? formatPercent(s.gap) : '—',
            formatNumber(s.lost),
            status(s.gap),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '通過率 = 這一關人數 ÷ 上一關人數；落差 = (目標 − 通過率) ÷ 目標，是相對落差。',
    '落差最大且達瓶頸門檻的關卡為瓶頸。',
    '可多的訂單：把瓶頸關卡的通過率拉到目標，後面各關維持目前的通過率，推算多出的付款人數；營收 = 多的訂單 × 客單價。',
    '目標通過率由你提供，本工具不提供產業基準。',
  ],
};

const backcastSample = `通路,月流量,轉換率,客單價
官網,20000,1.5%,1200
蝦皮,35000,2%,650
LINE 官方帳號,5000,4%,900`;

const backcastFields = [
  { key: 'target', label: '目標月營收', kind: 'money', default: '1500000', unit: '元', min: 1 },
  {
    key: 'channels',
    label: '各通路現況',
    kind: 'textarea',
    default: backcastSample,
    rows: 6,
    hint: '需要通路、月流量、轉換率、客單價四欄；轉換率填 2 或 2% 都代表 2%。',
  },
] as const satisfies readonly FieldSpec[];

export const revenueTargetBackcast: ToolSpec = {
  id: 'revenue-target-backcast',
  fields: backcastFields,
  compute(values) {
    const target = readNumber(values, backcastFields, 'target');
    const table = parseTable(readText(values, 'channels'), '各通路現況');
    const cols = mapColumns(
      table,
      [
        { key: 'name', label: '通路', names: ['通路', '管道', '平台', 'channel'] },
        {
          key: 'traffic',
          label: '月流量',
          names: ['月流量', '流量', '訪客數', '工作階段', 'traffic', 'sessions'],
        },
        { key: 'cvr', label: '轉換率', names: ['轉換率', 'cvr', 'conversion rate'] },
        { key: 'aov', label: '客單價', names: ['客單價', '平均客單價', 'aov'] },
      ],
      '各通路現況',
    );
    const channels = table.rows.map(({ line, cells }) => {
      const traffic = readCellNumber(cells, cols.traffic, '月流量', line);
      const cvr = readCellPercent(cells, cols.cvr, '轉換率', line);
      const aov = readCellNumber(cells, cols.aov, '客單價', line);
      if (cvr > 1) throw new InputError(`第 ${line} 列的「轉換率」不能超過 100%。`);
      return {
        name: cell(cells, cols.name) || `第 ${line} 列`,
        traffic,
        cvr,
        aov,
        revenue: traffic * cvr * aov,
      };
    });
    const current = sum(channels.map((c) => c.revenue));
    if (current === 0)
      throw new InputError('各通路目前的營收合計是 0，請確認流量、轉換率和客單價。');
    const multiple = target / current;
    const gap = target - current;
    const one = multiple;
    const two = Math.sqrt(multiple);
    const three = Math.cbrt(multiple);
    const ranked = channels
      .map((c) => ({ c, alone: c.revenue > 0 ? (c.revenue + gap) / c.revenue : Infinity }))
      .sort((a, b) => a.alone - b.alone);
    const reached = multiple <= 1;
    const judgement = reached
      ? '已經達標'
      : multiple <= 1.2
        ? '一個月內有機會'
        : multiple <= 2
          ? '要多個槓桿一起動'
          : '單靠優化很難達成';
    const tone: Tone = reached || multiple <= 1.2 ? 'good' : multiple <= 2 ? 'warn' : 'bad';
    const notes = reached
      ? [`現況合計 ${formatMoney(current)}，已經超過目標 ${formatMoney(-gap)}。`]
      : [
          `目標是現況的 ${formatTimes(multiple)}。只動一個槓桿要乘以 ${formatTimes(one)}；兩個一起動各乘以 ${formatTimes(two)}；流量、轉換率、客單價三個一起動各乘以 ${formatTimes(three)}。`,
          `只靠單一通路補缺口時，「${ranked[0]!.c.name}」需要的倍數最小（${formatTimes(ranked[0]!.alone)}）。`,
        ];
    if (multiple > 2)
      notes.push(
        '目標超過現況兩倍，單靠優化流量、轉換率或客單價很難一個月內達成，需要新通路、新商品或檔期。',
      );
    return {
      metrics: [
        { label: '判斷', value: judgement, tone },
        { label: '目標倍數', value: formatTimes(multiple), note: '目標 ÷ 現況' },
        { label: '現況月營收', value: formatMoney(current) },
        { label: '缺口', value: reached ? '—' : formatMoney(gap) },
        { label: '三槓桿各需提升', value: reached ? '—' : formatPercent(three - 1) },
      ],
      tables: [
        {
          caption: '各通路現況與單一槓桿所需數值（所有通路一起調整）',
          headers: ['通路', '現況營收', '占比', '月流量', '轉換率', '客單價', '單一通路補缺口倍數'],
          rows: ranked.map(({ c, alone }) => [
            c.name,
            formatMoney(c.revenue),
            formatPercent(c.revenue / current),
            reached
              ? formatNumber(c.traffic)
              : `${formatNumber(c.traffic)} → ${formatNumber(Math.ceil(c.traffic * one))}`,
            reached
              ? formatPercent(c.cvr, 2)
              : `${formatPercent(c.cvr, 2)} → ${formatPercent(c.cvr * one, 2)}`,
            reached ? formatMoney(c.aov) : `${formatMoney(c.aov)} → ${formatMoney(c.aov * one)}`,
            reached ? '—' : Number.isFinite(alone) ? formatTimes(alone) : '—',
          ]),
        },
        {
          caption: '三個槓桿一起動時各通路的目標',
          headers: ['通路', '月流量', '轉換率', '客單價'],
          rows: channels.map((c) => [
            c.name,
            formatNumber(Math.ceil(c.traffic * (reached ? 1 : three))),
            formatPercent(c.cvr * (reached ? 1 : three), 2),
            formatMoney(c.aov * (reached ? 1 : three)),
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '通路營收 = 月流量 × 轉換率 × 客單價；目標倍數 = 目標 ÷ 現況合計。',
    '槓桿是乘法：只動一個槓桿要乘以目標倍數；兩個一起動各乘以倍數的平方根；三個一起動各乘以立方根（例如各加兩成 = 1.2³ ≈ 1.73 倍）。',
    '單一通路補缺口倍數 = (該通路營收 + 缺口) ÷ 該通路營收，越小越容易。',
    '判斷：倍數 1.2 以內為一個月內有機會，2 倍以內要多個槓桿一起動，超過 2 倍單靠優化很難達成。這是本工具的提醒線。',
  ],
};

const slotSample = `時段,每週時數,每週營收,在班人數
平日早上 10-14,20,60000,2
平日下午 14-18,20,12000,2
平日晚上 18-22,20,21000,3
假日 10-22,24,150000,4`;

const storeFields = [
  { key: 'area', label: '坪數', kind: 'number', default: '30', unit: '坪', min: 0.1 },
  { key: 'rent', label: '月租金', kind: 'money', default: '90000', unit: '元', min: 0 },
  { key: 'fixed', label: '其他固定成本', kind: 'money', default: '30000', unit: '元／月', min: 0 },
  {
    key: 'variable',
    label: '變動成本率',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
    hint: '進貨、食材、包材等隨營收增加的成本。',
  },
  {
    key: 'labor',
    label: '每人每小時人力成本',
    kind: 'money',
    default: '200',
    unit: '元',
    min: 0,
  },
  {
    key: 'slots',
    label: '各時段營收',
    kind: 'textarea',
    default: slotSample,
    rows: 6,
    hint: '需要時段、每週時數、每週營收、在班人數四欄。',
  },
] as const satisfies readonly FieldSpec[];

export const storeEfficiency: ToolSpec = {
  id: 'store-efficiency',
  fields: storeFields,
  compute(values) {
    const area = readNumber(values, storeFields, 'area');
    const rent = readNumber(values, storeFields, 'rent');
    const fixed = readNumber(values, storeFields, 'fixed');
    const variable = readNumber(values, storeFields, 'variable');
    const labor = readNumber(values, storeFields, 'labor');
    const table = parseTable(readText(values, 'slots'), '各時段營收');
    const cols = mapColumns(
      table,
      [
        { key: 'name', label: '時段', names: ['時段', '名稱', '時間'] },
        { key: 'hours', label: '每週時數', names: ['每週時數', '時數', '營業時數'] },
        { key: 'revenue', label: '每週營收', names: ['每週營收', '營收', '平均營收'] },
        { key: 'staff', label: '在班人數', names: ['在班人數', '人數', '人力'] },
      ],
      '各時段營收',
    );
    const slots = table.rows.map(({ line, cells }) => {
      const hours = readCellNumber(cells, cols.hours, '每週時數', line);
      if (hours <= 0) throw new InputError(`第 ${line} 列的「每週時數」要大於 0。`);
      const revenue = readCellNumber(cells, cols.revenue, '每週營收', line);
      const staff = readCellNumber(cells, cols.staff, '在班人數', line);
      return { name: cell(cells, cols.name) || `第 ${line} 列`, hours, revenue, staff };
    });
    const totalHours = sum(slots.map((s) => s.hours));
    const weeklyFixed = ((rent + fixed) * 12) / 52;
    const rows = slots.map((s) => {
      const laborCost = s.staff * s.hours * labor;
      const contribution = s.revenue * (1 - variable) - laborCost;
      const share = (weeklyFixed * s.hours) / totalHours;
      const color = contribution < 0 ? '紅' : contribution < share ? '黃' : '綠';
      return { s, laborCost, contribution, share, color };
    });
    const weeklyRevenue = sum(slots.map((s) => s.revenue));
    const personHours = sum(slots.map((s) => s.staff * s.hours));
    const weeklyContribution = sum(rows.map((r) => r.contribution));
    const monthlyRevenue = (weeklyRevenue * 52) / 12;
    const monthlyProfit = ((weeklyContribution - weeklyFixed) * 52) / 12;
    const reds = rows.filter((r) => r.color === '紅');
    const yellows = rows.filter((r) => r.color === '黃');
    const notes: string[] = [];
    for (const r of reds)
      notes.push(
        `${r.s.name}：扣掉變動成本和人力後每週虧 ${formatMoney(-r.contribution)}，可以減少在班人數或縮短營業時間。`,
      );
    for (const r of yellows)
      notes.push(
        `${r.s.name}：有賺到人力成本，但每週還差 ${formatMoney(r.share - r.contribution)} 才能分攤租金和固定成本。`,
      );
    if (!reds.length && !yellows.length) notes.push('每個時段都能分攤固定成本。');
    return {
      metrics: [
        {
          label: '坪效',
          value: `${formatMoney(monthlyRevenue / area)}／坪`,
          note: '平均月營收 ÷ 坪數',
        },
        {
          label: '每月營業利益',
          value: formatMoney(monthlyProfit),
          tone: monthlyProfit >= 0 ? 'good' : 'bad',
        },
        { label: '平均月營收', value: formatMoney(monthlyRevenue) },
        { label: '每小時營收', value: formatMoney(weeklyRevenue / totalHours) },
        {
          label: '每人時營收',
          value: personHours > 0 ? formatMoney(weeklyRevenue / personHours) : '—',
        },
        { label: '紅色時段', value: `${reds.length} 個`, tone: reds.length ? 'bad' : 'good' },
      ],
      tables: [
        {
          caption: '各時段貢獻（每週）',
          headers: [
            '時段',
            '營收',
            '每小時營收',
            '每人時營收',
            '人力成本',
            '貢獻',
            '應分攤固定成本',
            '標示',
          ],
          rows: rows.map((r) => [
            r.s.name,
            formatMoney(r.s.revenue),
            formatMoney(r.s.revenue / r.s.hours),
            r.s.staff > 0 ? formatMoney(r.s.revenue / (r.s.staff * r.s.hours)) : '—',
            formatMoney(r.laborCost),
            formatMoney(r.contribution),
            formatMoney(r.share),
            r.color,
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '平均月營收 = 每週營收 × 52 ÷ 12；坪效 = 平均月營收 ÷ 坪數。',
    '每小時營收 = 營收 ÷ 營業時數；每人時營收 = 營收 ÷ (在班人數 × 時數)。',
    '時段貢獻 = 營收 × (1 − 變動成本率) − 人力成本；租金和固定成本換算成每週後，依營業時數平均分攤到各時段。',
    '紅色：貢獻為負；黃色：貢獻為正但不足以分攤固定成本；綠色：足以分攤。坪效沒有通用的業界標準，請和自己過去的數字比較。',
  ],
};

const options = (labels: readonly string[]) =>
  labels.map((label, i) => ({ value: String(i), label }));

const dimensions = ['呈現', '曝光', '口碑', '內容', '留存', '數據'] as const;
type Dimension = (typeof dimensions)[number];
const dimensionNames: Record<Dimension, string> = {
  呈現: '門面與商品呈現',
  曝光: '線上曝光',
  口碑: '評價口碑',
  內容: '內容經營',
  留存: '顧客留存',
  數據: '數據追蹤',
};

const questions = [
  {
    key: 'q1',
    dim: '呈現',
    label: '門面或商品頁更新頻率',
    options: ['半年以上沒更新', '每季', '每月', '每週'],
    default: '2',
  },
  {
    key: 'q2',
    dim: '呈現',
    label: '商品資訊完整度',
    options: ['只有價格和照片', '有規格說明', '有規格和常見問題', '規格、問答和使用情境都有'],
    default: '2',
  },
  {
    key: 'q3',
    dim: '曝光',
    label: 'Google 商家或搜尋曝光',
    options: ['沒有經營', '有建立但很少更新', '資訊完整並定期更新', '定期更新並追蹤搜尋成效'],
    default: '1',
  },
  {
    key: 'q4',
    dim: '曝光',
    label: '廣告或社群觸及',
    options: ['沒有', '偶爾', '每月固定', '每月固定並追蹤成效'],
    default: '2',
  },
  {
    key: 'q5',
    dim: '口碑',
    label: '評價經營',
    options: ['很少評價', '有評價但沒有回覆', '會回覆負評', '主動邀評並回覆所有評價'],
    default: '1',
  },
  {
    key: 'q6',
    dim: '口碑',
    label: '平均評分',
    options: ['低於 4.0', '4.0～4.4', '4.5～4.7', '4.8 以上'],
    default: '2',
  },
  {
    key: 'q7',
    dim: '內容',
    label: '內容發布頻率',
    options: ['幾乎沒有', '每月 1～2 篇', '每週 1 篇', '每週 2 篇以上'],
    default: '1',
  },
  {
    key: 'q8',
    dim: '留存',
    label: '會員或好友名單',
    options: ['沒有名單', '有名單但很少聯繫', '每月聯繫', '依購買紀錄分群聯繫'],
    default: '1',
  },
  {
    key: 'q9',
    dim: '留存',
    label: '回購經營',
    options: ['沒有規劃', '有優惠但沒有規劃時機', '有固定回購提醒', '依回購週期自動提醒'],
    default: '1',
  },
  {
    key: 'q10',
    dim: '數據',
    label: '營運數據追蹤',
    options: ['沒有記錄', '月底看營收', '每週看營收和客單價', '每週追蹤轉換和回購等指標'],
    default: '2',
  },
] as const satisfies readonly {
  key: string;
  dim: Dimension;
  label: string;
  options: readonly string[];
  default: string;
}[];

const checkupFields = [
  {
    key: 'type',
    label: '店型',
    kind: 'select',
    default: 'online',
    options: [
      { value: 'online', label: '電商' },
      { value: 'store', label: '實體店' },
    ],
  },
  ...questions.map((q) => ({
    key: q.key,
    label: q.label,
    kind: 'select' as const,
    default: q.default,
    options: options(q.options),
  })),
] satisfies FieldSpec[];

const advice: Record<Dimension, Record<'online' | 'store', string>> = {
  呈現: {
    online: '每月檢查銷量前 10 名的商品頁，補上尺寸、使用情境和常見問題。',
    store: '整理門口招牌和櫥窗，讓路過的人三秒內看懂你賣什麼。',
  },
  曝光: {
    online: '每月固定投放一組廣告並記錄成效，同時更新 Google 商家或商品搜尋資訊。',
    store: '補齊 Google 商家的營業時間、照片和菜單或商品，每週發一則動態。',
  },
  口碑: {
    online: '出貨後 7 天寄送評價邀請，並在 48 小時內回覆每則負評。',
    store: '在結帳處放評價 QR Code，每則評價都回覆。',
  },
  內容: {
    online: '每週發一篇商品使用教學或顧客案例，重複使用在社群和電子報。',
    store: '每週拍一段店內日常或新品短片，發在社群和 Google 商家。',
  },
  留存: {
    online: '首購後依回購週期寄提醒，第二單提供小額優惠。',
    store: '結帳時邀請加入 LINE 官方帳號，依消費紀錄發送回購提醒。',
  },
  數據: {
    online: '每週記錄營收、訂單數、客單價、轉換率和回購率，和上週比較。',
    store: '每週記錄來客數、客單價和各時段營收，找出最需要調整的時段。',
  },
};

export const storeCheckup: ToolSpec = {
  id: 'store-checkup',
  fields: checkupFields,
  compute(values) {
    const type = readText(values, 'type') === 'store' ? 'store' : 'online';
    const scores = questions.map((q) => {
      const value = Number(readText(values, q.key));
      if (!Number.isInteger(value) || value < 0 || value > 3)
        throw new InputError(`請選擇「${q.label}」。`);
      return { q, value };
    });
    const total = Math.round((sum(scores.map((s) => s.value)) / (questions.length * 3)) * 100);
    const grade = total >= 90 ? '優秀' : total >= 70 ? '良好' : total >= 50 ? '待改善' : '優先處理';
    const dims = dimensions.map((d) => {
      const list = scores.filter((s) => s.q.dim === d);
      return { d, score: (sum(list.map((s) => s.value)) / (list.length * 3)) * 100 };
    });
    const weakest = [...dims]
      .sort((a, b) => a.score - b.score)
      .filter((x) => x.score < 100)
      .slice(0, 3);
    const lowItems = scores.filter((s) => s.value === 0).map((s) => s.q.label);
    const notes = weakest.map(
      (w) => `${dimensionNames[w.d]}（${Math.round(w.score)} 分）：${advice[w.d][type]}`,
    );
    if (lowItems.length) notes.push(`還沒開始的項目：${lowItems.join('、')}。`);
    return {
      metrics: [
        {
          label: '健康分數',
          value: `${total} 分`,
          tone: total >= 70 ? 'good' : total >= 50 ? 'warn' : 'bad',
          note: grade,
        },
        {
          label: '最強的面向',
          value: dimensionNames[[...dims].sort((a, b) => b.score - a.score)[0]!.d],
        },
        { label: '最需要加強', value: weakest[0] ? dimensionNames[weakest[0].d] : '沒有' },
        { label: '中位數面向分數', value: `${Math.round(median(dims.map((d) => d.score)))} 分` },
      ],
      tables: [
        {
          caption: '六個面向',
          headers: ['面向', '分數'],
          rows: dims.map((d) => [dimensionNames[d.d], `${Math.round(d.score)} 分`]),
        },
      ],
      notes: notes.length ? notes : ['每個面向都拿到滿分。'],
    };
  },
  limits: [
    '每題 4 個選項依序得 0～3 分，總分 = 得分 ÷ 30 × 100；面向分數 = 該面向得分 ÷ 該面向滿分 × 100。',
    '90 分以上優秀、70～89 良好、50～69 待改善、50 分以下優先處理。這是本工具的自我檢查分級，不是同業比較。',
    '建議依分數最低的三個面向列出，並依店型調整內容。',
  ],
};

const competitorSample = `名稱,售價,評分,評價數,月銷量
我們的濾掛咖啡,399,4.7,320,850
晨光濾掛,349,4.5,1200,2100
木子濾掛,429,4.8,560,900
小鎮咖啡,299,4.2,2300,3000
山頂烘焙,459,4.6,150,300`;

const competitorFields = [
  {
    key: 'products',
    label: '商品資料',
    kind: 'textarea',
    default: competitorSample,
    rows: 8,
    hint: '第一列放你的商品，其餘放競品；需要名稱、售價、評分、評價數、月銷量五欄。',
  },
] as const satisfies readonly FieldSpec[];

export const competitorCompare: ToolSpec = {
  id: 'competitor-compare',
  fields: competitorFields,
  compute(values) {
    const table = parseTable(readText(values, 'products'), '商品資料');
    const cols = mapColumns(
      table,
      [
        { key: 'name', label: '名稱', names: ['名稱', '商品', '品牌', '商品名稱', 'name'] },
        { key: 'price', label: '售價', names: ['售價', '價格', '單價', 'price'] },
        { key: 'rating', label: '評分', names: ['評分', '星等', '平均評分', 'rating'] },
        { key: 'reviews', label: '評價數', names: ['評價數', '評論數', '評價', 'reviews'] },
        { key: 'sales', label: '月銷量', names: ['月銷量', '銷量', '月銷售量', 'sales'] },
      ],
      '商品資料',
    );
    if (table.rows.length < 2) throw new InputError('至少要有你的商品和一個競品。');
    if (table.rows.length > 51) throw new InputError('最多比較 50 個競品。');
    const items = table.rows.map(({ line, cells }) => {
      const price = readCellNumber(cells, cols.price, '售價', line);
      const rating = readCellNumber(cells, cols.rating, '評分', line);
      const reviews = readCellNumber(cells, cols.reviews, '評價數', line, 0);
      const sales = readCellNumber(cells, cols.sales, '月銷量', line, 0);
      return {
        name: cell(cells, cols.name) || `第 ${line} 列`,
        price,
        rating,
        reviews,
        sales,
        revenue: price * sales,
      };
    });
    const self = items[0]!;
    const rivals = items.slice(1);
    const totalSales = sum(items.map((i) => i.sales));
    const totalRevenue = sum(items.map((i) => i.revenue));
    const rank = (pick: (i: (typeof items)[number]) => number, lowerFirst = false) =>
      1 + items.filter((i) => (lowerFirst ? pick(i) < pick(self) : pick(i) > pick(self))).length;
    const med = (pick: (i: (typeof items)[number]) => number) => median(rivals.map(pick));
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const compare = (
      label: string,
      mine: number,
      theirs: number,
      higherBetter: boolean,
      show: (v: number) => string,
    ) => {
      if (mine === theirs) return;
      const better = higherBetter ? mine > theirs : mine < theirs;
      (better ? strengths : weaknesses).push(`${label} ${show(mine)}，競品中位數 ${show(theirs)}`);
    };
    compare(
      '評分',
      self.rating,
      med((i) => i.rating),
      true,
      (v) => v.toFixed(2),
    );
    compare(
      '月銷量',
      self.sales,
      med((i) => i.sales),
      true,
      (v) => formatNumber(v),
    );
    compare(
      '評價數',
      self.reviews,
      med((i) => i.reviews),
      true,
      (v) => formatNumber(v),
    );
    compare(
      '售價',
      self.price,
      med((i) => i.price),
      false,
      (v) => formatMoney(v),
    );
    const opportunities = rivals
      .filter((r) => r.sales > self.sales && r.rating < self.rating)
      .map((r) => `「${r.name}」賣得比你多但評分較低（${r.rating}），可以在商品頁強調你的評價。`);
    const threats = rivals
      .filter((r) => r.rating >= self.rating && (r.sales > self.sales || r.price < self.price))
      .map(
        (r) =>
          `「${r.name}」評分不比你低（${r.rating}），${r.price < self.price ? '價格也比較便宜' : '銷量也比較高'}。`,
      );
    const swot = [
      ['優勢', strengths.join('；') || '沒有明顯高於競品中位數的項目'],
      ['劣勢', weaknesses.join('；') || '沒有明顯低於競品中位數的項目'],
      ['機會', opportunities.join(' ') || '沒有銷量較高但評分較低的競品'],
      ['威脅', threats.join(' ') || '沒有評分不輸你又更便宜或賣更好的競品'],
    ];
    const priceIndex = self.price / med((i) => i.price);
    const notes = [
      `你的價格是競品中位數的 ${priceIndex.toFixed(2)} 倍，月銷量占這群商品的 ${formatPercent(self.sales / totalSales)}。`,
    ];
    if (priceIndex > 1 && self.rating <= med((i) => i.rating))
      notes.push('價格高於競品但評分沒有比較好，顧客不容易看出差異，請強化商品頁的差異化說明。');
    if (priceIndex < 1 && self.sales < med((i) => i.sales))
      notes.push('價格比競品便宜但銷量偏低，問題可能在曝光或商品頁，不在價格。');
    return {
      metrics: [
        {
          label: '你的銷量市占',
          value: formatPercent(self.sales / totalSales),
          note: '只算列出的商品',
        },
        {
          label: '你的營收市占',
          value: totalRevenue > 0 ? formatPercent(self.revenue / totalRevenue) : '—',
        },
        {
          label: '銷量排名',
          value: `第 ${rank((i) => i.sales)} 名`,
          note: `共 ${items.length} 個商品`,
        },
        { label: '評分排名', value: `第 ${rank((i) => i.rating)} 名` },
        { label: '價格排名', value: `第 ${rank((i) => i.price, true)} 便宜` },
      ],
      tables: [
        {
          caption: '商品比較',
          headers: [
            '商品',
            '售價',
            '評分',
            '評價數',
            '月銷量',
            '銷量市占',
            '估計月營收',
            '營收市占',
          ],
          rows: [...items]
            .sort((a, b) => b.sales - a.sales)
            .map((i) => [
              i === self ? `${i.name}（你）` : i.name,
              formatMoney(i.price),
              i.rating.toFixed(1),
              formatNumber(i.reviews),
              formatNumber(i.sales),
              formatPercent(i.sales / totalSales),
              formatMoney(i.revenue),
              totalRevenue > 0 ? formatPercent(i.revenue / totalRevenue) : '—',
            ]),
        },
        { caption: 'SWOT', headers: ['項目', '內容'], rows: swot },
      ],
      notes,
    };
  },
  limits: [
    '市占只計算你列出的商品：銷量市占 = 月銷量 ÷ 全部月銷量；估計月營收 = 售價 × 月銷量。',
    '優勢和劣勢：你的評分、月銷量、評價數、售價和競品中位數比較。售價低於中位數算優勢。',
    '機會：銷量比你高但評分比你低的競品；威脅：評分不低於你，而且更便宜或賣得更多的競品。',
    '平台顯示的銷量和評價數可能有延遲或灌水，請以多次觀察的趨勢為準。',
  ],
};
