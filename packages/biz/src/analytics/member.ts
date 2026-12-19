import {
  formatMoney,
  formatNumber,
  formatPercent,
  formatTimes,
  InputError,
  readNumber,
  readText,
  type FieldSpec,
  type Metric,
  type Tone,
  type ToolSpec,
} from '../format';

const upliftFields = [
  { key: 'members', label: '會員數', kind: 'integer', default: '5000', unit: '人', min: 1 },
  {
    key: 'rate',
    label: '目前年回購率',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: 0,
    max: 100,
    hint: '一年內再次購買的會員比例。',
  },
  {
    key: 'uplift',
    label: '預計提升',
    kind: 'number',
    default: '3',
    unit: '個百分點',
    min: 0.1,
    max: 100,
    step: 0.5,
  },
  {
    key: 'times',
    label: '回購者每年回購次數',
    kind: 'number',
    default: '2',
    unit: '次',
    min: 0.1,
    max: 365,
    step: 0.5,
  },
  { key: 'aov', label: '客單價', kind: 'money', default: '1200', unit: '元', min: 1 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '45', unit: '%', min: 0, max: 100 },
  {
    key: 'cost',
    label: '留客方案年成本',
    kind: 'money',
    default: '150000',
    unit: '元',
    min: 0,
    hint: '優惠、贈品、簡訊和人力等全部費用。',
  },
] as const satisfies readonly FieldSpec[];

export const repurchaseUplift: ToolSpec = {
  id: 'repurchase-uplift',
  fields: upliftFields,
  compute(values) {
    const members = readNumber(values, upliftFields, 'members');
    const rate = readNumber(values, upliftFields, 'rate');
    const uplift = readNumber(values, upliftFields, 'uplift');
    const times = readNumber(values, upliftFields, 'times');
    const aov = readNumber(values, upliftFields, 'aov');
    const margin = readNumber(values, upliftFields, 'margin');
    const cost = readNumber(values, upliftFields, 'cost');
    if (rate * 100 + uplift > 100) throw new InputError('目前年回購率加上預計提升不能超過 100%。');
    const revenuePerPoint = members * 0.01 * times * aov;
    const profitPerPoint = revenuePerPoint * margin;
    const scenario = (points: number) => {
      const revenue = revenuePerPoint * points;
      const profit = profitPerPoint * points;
      const net = profit - cost;
      return { revenue, profit, net, roi: cost > 0 ? net / cost : Number.NaN };
    };
    const main = scenario(uplift);
    const breakeven = profitPerPoint > 0 ? cost / profitPerPoint : Infinity;
    const rows = [...new Set([1, 2, 3, 5, uplift])]
      .sort((a, b) => a - b)
      .map((p) => {
        const s = scenario(p);
        return [
          `${formatNumber(p)} 個百分點`,
          formatPercent(rate + p / 100),
          formatMoney(s.revenue),
          formatMoney(s.profit),
          formatMoney(s.net),
          Number.isFinite(s.roi) ? formatPercent(s.roi) : '—',
        ];
      });
    const notes = [
      Number.isFinite(breakeven)
        ? main.net >= 0
          ? `提升 ${formatNumber(uplift)} 個百分點，扣掉方案成本後多賺 ${formatMoney(main.net)}。`
          : `至少要提升 ${formatNumber(breakeven)} 個百分點才能打平，目前預估差 ${formatNumber(breakeven - uplift)} 個百分點。`
        : '毛利率是 0，回購再多也無法回收方案成本。',
    ];
    if (Number.isFinite(breakeven) && rate * 100 + breakeven > 100)
      notes.push('打平所需的回購率超過 100%，這個方案的成本太高。');
    return {
      metrics: [
        {
          label: '淨增毛利',
          value: formatMoney(main.net),
          tone: main.net >= 0 ? 'good' : 'bad',
          note: '增加的毛利 − 方案成本',
        },
        { label: '方案 ROI', value: Number.isFinite(main.roi) ? formatPercent(main.roi) : '—' },
        {
          label: '打平所需提升',
          value: Number.isFinite(breakeven) ? `${formatNumber(breakeven)} 個百分點` : '無法打平',
        },
        { label: '每 1 個百分點的年營收', value: formatMoney(revenuePerPoint) },
        { label: '每 1 個百分點的年毛利', value: formatMoney(profitPerPoint) },
        { label: '增加的年營收', value: formatMoney(main.revenue) },
      ],
      tables: [
        {
          caption: '不同提升幅度',
          headers: ['提升', '回購率', '增加營收', '增加毛利', '淨增毛利', 'ROI'],
          rows,
        },
      ],
      notes,
    };
  },
  limits: [
    '增加營收 = 會員數 × 提升的百分點 × 每年回購次數 × 客單價；增加毛利 = 增加營收 × 毛利率。',
    '淨增毛利 = 增加毛利 − 方案成本；ROI = 淨增毛利 ÷ 方案成本；打平所需提升 = 方案成本 ÷ 每 1 個百分點的毛利。',
    '假設新增的回購者和現有回購者的次數、客單價相同，也沒有扣掉原本就會回購的人。',
  ],
};

const loyaltyFields = [
  { key: 'aov', label: '平均客單價', kind: 'money', default: '800', unit: '元', min: 1 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '50', unit: '%', min: 1, max: 100 },
  {
    key: 'cycle',
    label: '回購週期',
    kind: 'integer',
    default: '30',
    unit: '天',
    min: 1,
    max: 730,
  },
  {
    key: 'unit',
    label: '每點消費金額',
    kind: 'money',
    default: '100',
    unit: '元',
    min: 1,
    hint: '消費滿多少元得 1 點。',
  },
  {
    key: 'rate',
    label: '基本回饋率',
    kind: 'percent',
    default: '5',
    unit: '%',
    min: 0.1,
    max: 50,
    step: 0.5,
    hint: '第一階獎勵價值占累計消費的比例。',
  },
  {
    key: 'reward',
    label: '獎勵形式',
    kind: 'select',
    default: 'coupon',
    options: [
      { value: 'coupon', label: '折價券（成本 = 面額）' },
      { value: 'gift', label: '贈品（成本 = 售價 × (1 − 毛利率)）' },
    ],
  },
  {
    key: 'orders',
    label: '每月訂單數',
    kind: 'integer',
    default: '1000',
    unit: '筆',
    min: 0,
  },
  {
    key: 'redeem',
    label: '預估兌換率',
    kind: 'percent',
    default: '40',
    unit: '%',
    min: 0,
    max: 100,
    hint: '預設是範例，請用你過去的兌換紀錄。',
  },
] as const satisfies readonly FieldSpec[];

/** Purchases needed for each tier and the reward rate multiplier applied to it. */
const loyaltyTiers = [
  { name: '第一階', visits: 3, multiplier: 1 },
  { name: '第二階', visits: 6, multiplier: 1.2 },
  { name: '第三階', visits: 10, multiplier: 1.5 },
] as const;

export const loyaltyCardPlan: ToolSpec = {
  id: 'loyalty-card-plan',
  fields: loyaltyFields,
  compute(values) {
    const aov = readNumber(values, loyaltyFields, 'aov');
    const margin = readNumber(values, loyaltyFields, 'margin');
    const cycle = readNumber(values, loyaltyFields, 'cycle');
    const unit = readNumber(values, loyaltyFields, 'unit');
    const rate = readNumber(values, loyaltyFields, 'rate');
    const orders = readNumber(values, loyaltyFields, 'orders');
    const redeem = readNumber(values, loyaltyFields, 'redeem');
    const gift = readText(values, 'reward') === 'gift';
    if (unit > aov)
      throw new InputError('「每點消費金額」不能大於平均客單價，否則一般訂單拿不到點數。');
    const pointsPerOrder = Math.floor(aov / unit);
    const costFactor = gift ? 1 - margin : 1;
    const tiers = loyaltyTiers.map((t) => {
      const spend = t.visits * aov;
      const value = Math.round(spend * rate * t.multiplier);
      const cost = value * costFactor;
      return {
        ...t,
        points: t.visits * pointsPerOrder,
        spend,
        value,
        cost,
        share: cost / (spend * margin),
      };
    });
    const validDays = Math.ceil((cycle * loyaltyTiers[2].visits * 1.5) / 30) * 30;
    const monthly = orders * aov * rate * redeem * costFactor;
    const worst = Math.max(...tiers.map((t) => t.share));
    const notes = [
      `顧客平均每單拿 ${pointsPerOrder} 點，照回購週期約 ${formatNumber(cycle * loyaltyTiers[0].visits)} 天可以換到第一階獎勵。`,
      `第三階的獎勵成本占那段消費毛利的 ${formatPercent(tiers[2]!.share)}。`,
    ];
    if (worst >= 1) notes.push('有一階的獎勵成本超過那段消費的毛利，請調低回饋率。');
    const push = [
      [
        '回購提醒',
        `購買後第 ${Math.round(cycle * 0.8)} 天`,
        '在回購週期走到 80% 時提醒，附上目前點數。',
      ],
      ['差一次升階', '點數達下一階門檻減一單時', '告訴顧客再買一次就能兌換。'],
      ['點數到期', `到期前 30 天（有效期 ${validDays} 天）`, '列出可以兌換的獎勵。'],
      ['兌換後', '兌換後第 7 天', '說明下一階的獎勵和所需點數。'],
    ];
    return {
      metrics: [
        { label: '每月獎勵成本', value: formatMoney(monthly), note: '以基本回饋率估算' },
        { label: '每年獎勵成本', value: formatMoney(monthly * 12) },
        { label: '每單得點', value: `${pointsPerOrder} 點` },
        { label: '點數有效期', value: `${validDays} 天` },
        {
          label: '最高獎勵成本占毛利',
          value: formatPercent(worst),
          tone: (worst >= 1 ? 'bad' : worst >= 0.5 ? 'warn' : 'good') satisfies Tone,
        },
      ],
      tables: [
        {
          caption: '兌換門檻與獎勵',
          headers: [
            '階段',
            '約需購買',
            '門檻點數',
            '累計消費',
            '獎勵價值',
            '獎勵成本',
            '占該段毛利',
          ],
          rows: tiers.map((t) => [
            t.name,
            `${t.visits} 次`,
            `${t.points} 點`,
            formatMoney(t.spend),
            formatMoney(t.value),
            formatMoney(t.cost),
            formatPercent(t.share),
          ]),
        },
        { caption: '推播時機', headers: ['時機', '時間點', '內容'], rows: push },
      ],
      notes,
    };
  },
  limits: [
    '三階門檻依購買次數設計：3、6、10 次，門檻點數 = 次數 × 每單得點（客單價 ÷ 每點消費金額，無條件捨去）。',
    '獎勵價值 = 累計消費 × 基本回饋率 × 階段加成（1、1.2、1.5 倍），讓越後面的獎勵越划算。',
    '點數有效期 = 回購週期 × 10 次 × 1.5，進位到 30 天。',
    '每月獎勵成本 = 每月訂單數 × 客單價 × 基本回饋率 × 兌換率 × 成本係數；兌換到較高階的人越多，實際成本會越高。',
    '「占該段毛利」超過 50% 標黃、超過 100% 標紅，這是本工具的提醒線，不是業界標準。',
  ],
};

type Status = { tone: Tone; label: string };
const statusOf = (ratio: number): Status =>
  ratio >= 1
    ? { tone: 'good', label: '達標' }
    : ratio >= 0.8
      ? { tone: 'warn', label: '接近' }
      : { tone: 'bad', label: '未達' };

const kpiFields = [
  { key: 'revenue', label: '總營收', kind: 'money', default: '1260000', unit: '元', min: 0 },
  { key: 'orders', label: '總訂單數', kind: 'integer', default: '3000', unit: '筆', min: 1 },
  { key: 'buyers', label: '購買人數', kind: 'integer', default: '2000', unit: '人', min: 1 },
  {
    key: 'repeat',
    label: '買過 2 次以上的人數',
    kind: 'integer',
    default: '560',
    unit: '人',
    min: 0,
  },
  { key: 'newMembers', label: '新會員數', kind: 'integer', default: '800', unit: '人', min: 0 },
  {
    key: 'active',
    label: '30 天內有購買的會員',
    kind: 'integer',
    default: '1800',
    unit: '人',
    min: 0,
  },
  { key: 'members', label: '會員總數', kind: 'integer', default: '6000', unit: '人', min: 1 },
  { key: 'marketing', label: '行銷費用', kind: 'money', default: '240000', unit: '元', min: 0 },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '40', unit: '%', min: 0, max: 100 },
  {
    key: 'years',
    label: '平均會員往來年數',
    kind: 'number',
    default: '2.5',
    unit: '年',
    min: 0.1,
    max: 30,
    step: 0.5,
  },
  {
    key: 'repeatTarget',
    label: '回購率目標',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
  },
  {
    key: 'activeTarget',
    label: '活躍率目標',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
  },
  {
    key: 'ratioTarget',
    label: 'LTV:CAC 目標',
    kind: 'number',
    default: '3',
    unit: '倍',
    min: 0.1,
    max: 100,
    step: 0.5,
    hint: '常見的經驗值是 3 倍，可以依你的產業調整。',
  },
] as const satisfies readonly FieldSpec[];

export const memberKpi: ToolSpec = {
  id: 'member-kpi',
  fields: kpiFields,
  compute(values) {
    const read = (key: (typeof kpiFields)[number]['key']) => readNumber(values, kpiFields, key);
    const revenue = read('revenue');
    const orders = read('orders');
    const buyers = read('buyers');
    const repeat = read('repeat');
    const newMembers = read('newMembers');
    const active = read('active');
    const members = read('members');
    const marketing = read('marketing');
    const margin = read('margin');
    const years = read('years');
    const repeatTarget = read('repeatTarget');
    const activeTarget = read('activeTarget');
    const ratioTarget = read('ratioTarget');
    if (repeat > buyers) throw new InputError('「買過 2 次以上的人數」不能大於「購買人數」。');
    if (buyers > orders) throw new InputError('「購買人數」不能大於「總訂單數」。');
    if (active > members) throw new InputError('「30 天內有購買的會員」不能大於「會員總數」。');
    if (newMembers > members) throw new InputError('「新會員數」不能大於「會員總數」。');
    const aov = revenue / orders;
    const repeatRate = repeat / buyers;
    const cac = newMembers > 0 ? marketing / newMembers : Number.NaN;
    const activeRate = active / members;
    const newShare = newMembers / members;
    const perYear = (orders / buyers) * 4;
    const ltv = aov * perYear * years;
    const grossLtv = ltv * margin;
    const ratio = cac > 0 ? grossLtv / cac : Number.NaN;
    const repeatStatus = statusOf(repeatRate / repeatTarget);
    const activeStatus = statusOf(activeRate / activeTarget);
    const ratioStatus: Status = !Number.isFinite(ratio)
      ? { tone: 'warn', label: '無法計算' }
      : ratio >= ratioTarget
        ? { tone: 'good', label: '達標' }
        : ratio >= 1
          ? { tone: 'warn', label: '有賺但未達目標' }
          : { tone: 'bad', label: '獲客在虧錢' };
    const actions: { gap: number; text: string }[] = [];
    if (Number.isFinite(ratio) && ratio < ratioTarget)
      actions.push({
        gap: ratio < 1 ? 2 : 1 - ratio / ratioTarget,
        text: `LTV:CAC 只有 ${ratio.toFixed(1)} 倍：先停掉取得成本最高的廣告，並把預算移到回購經營。`,
      });
    if (repeatRate < repeatTarget)
      actions.push({
        gap: 1 - repeatRate / repeatTarget,
        text: `回購率比目標低 ${formatNumber((repeatTarget - repeatRate) * 100)} 個百分點：首購後依回購週期寄提醒，第二次購買給小額優惠。`,
      });
    if (activeRate < activeTarget)
      actions.push({
        gap: 1 - activeRate / activeTarget,
        text: `活躍率比目標低 ${formatNumber((activeTarget - activeRate) * 100)} 個百分點：找出 60 天沒買的會員，用新品或補貨提醒喚回。`,
      });
    actions.sort((a, b) => b.gap - a.gap);
    const metric = (label: string, value: string, status?: Status, note?: string): Metric => ({
      label,
      value,
      ...(status && { tone: status.tone }),
      ...(note && { note }),
    });
    return {
      metrics: [
        metric(
          'LTV:CAC',
          Number.isFinite(ratio) ? `${ratio.toFixed(1)} : 1` : '—',
          ratioStatus,
          '毛利 LTV ÷ CAC',
        ),
        metric('回購率', formatPercent(repeatRate), repeatStatus),
        metric('30 天活躍率', formatPercent(activeRate), activeStatus),
        metric('客單價（AOV）', formatMoney(aov)),
        metric('獲客成本（CAC）', Number.isFinite(cac) ? formatMoney(cac) : '—'),
        metric('LTV（營收）', formatMoney(ltv), undefined, `毛利口徑 ${formatMoney(grossLtv)}`),
        metric('新會員占比', formatPercent(newShare)),
      ],
      tables: [
        {
          caption: '指標與公式',
          headers: ['指標', '數值', '目標', '狀態', '公式'],
          rows: [
            ['客單價', formatMoney(aov), '—', '—', '總營收 ÷ 總訂單數'],
            [
              '回購率',
              formatPercent(repeatRate),
              formatPercent(repeatTarget),
              repeatStatus.label,
              '買過 2 次以上的人數 ÷ 購買人數',
            ],
            ['CAC', Number.isFinite(cac) ? formatMoney(cac) : '—', '—', '—', '行銷費用 ÷ 新會員數'],
            [
              '30 天活躍率',
              formatPercent(activeRate),
              formatPercent(activeTarget),
              activeStatus.label,
              '30 天內有購買的會員 ÷ 會員總數',
            ],
            ['新會員占比', formatPercent(newShare), '—', '—', '新會員數 ÷ 會員總數'],
            ['年購買次數', formatNumber(perYear), '—', '—', '總訂單數 ÷ 購買人數 × 4'],
            ['LTV', formatMoney(ltv), '—', '—', '客單價 × 年購買次數 × 往來年數'],
            [
              'LTV:CAC',
              Number.isFinite(ratio) ? formatTimes(ratio) : '—',
              formatTimes(ratioTarget),
              ratioStatus.label,
              'LTV × 毛利率 ÷ CAC',
            ],
          ],
        },
      ],
      notes: actions.length
        ? actions.map((a, i) => `優先順序 ${i + 1}：${a.text}`)
        : ['三項指標都達到你設定的目標。'],
    };
  },
  limits: [
    '請填同一段 3 個月期間的數字；年購買次數用 3 個月的每人訂單數乘以 4 推算，有淡旺季時會有偏差。',
    'LTV 是營收口徑；LTV:CAC 用毛利口徑（LTV × 毛利率）計算，比較接近實際回收。',
    '狀態：達到目標為達標，達到目標的 80% 為接近，其餘為未達。LTV:CAC 低於 1 代表獲客在虧錢。',
    '目標值由你決定，本工具不提供產業基準。',
  ],
};

const healthFields = [
  { key: 'members', label: '會員總數', kind: 'integer', default: '8000', unit: '人', min: 1 },
  {
    key: 'active',
    label: '月活躍率',
    kind: 'percent',
    default: '25',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'churn',
    label: '月流失率',
    kind: 'percent',
    default: '6',
    unit: '%',
    min: 0,
    max: 100,
  },
  {
    key: 'repeat',
    label: '回購率',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 0,
    max: 100,
  },
  { key: 'ltv', label: '平均 LTV', kind: 'money', default: '3000', unit: '元', min: 0 },
  { key: 'cac', label: '平均獲客成本', kind: 'money', default: '600', unit: '元', min: 0 },
  {
    key: 'activeTarget',
    label: '月活躍率警戒線',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
    hint: '警戒線都是可以替換的假設值，請依你的產業調整。',
  },
  {
    key: 'churnLimit',
    label: '月流失率上限',
    kind: 'percent',
    default: '5',
    unit: '%',
    min: 0.1,
    max: 100,
  },
  {
    key: 'repeatTarget',
    label: '回購率警戒線',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
  },
  {
    key: 'ratioTarget',
    label: 'LTV:CAC 警戒線',
    kind: 'number',
    default: '3',
    unit: '倍',
    min: 0.1,
    max: 100,
    step: 0.5,
  },
  {
    key: 'issue',
    label: '目前最大的問題',
    kind: 'text',
    default: '',
    placeholder: '例如：新客很多但很少回購',
    wide: true,
  },
] as const satisfies readonly FieldSpec[];

export const memberHealthReport: ToolSpec = {
  id: 'member-health-report',
  fields: healthFields,
  compute(values) {
    const read = (key: (typeof healthFields)[number]['key']) =>
      readNumber(values, healthFields, key);
    const members = read('members');
    const active = read('active');
    const churn = read('churn');
    const repeat = read('repeat');
    const ltv = read('ltv');
    const cac = read('cac');
    const ratio = cac > 0 ? ltv / cac : Infinity;
    const ratioTarget = read('ratioTarget');
    const kpis = [
      {
        name: '月活躍率',
        value: formatPercent(active),
        line: `≥ ${formatPercent(read('activeTarget'))}`,
        score: Math.min(active / read('activeTarget'), 1),
        action: '找出 30～60 天沒有購買的會員，用新品或補貨提醒喚回。',
        impact: `達到警戒線約多 ${formatNumber(Math.max(0, Math.round(members * (read('activeTarget') - active))))} 位活躍會員。`,
      },
      {
        name: '月流失率',
        value: formatPercent(churn),
        line: `≤ ${formatPercent(read('churnLimit'))}`,
        score: churn === 0 ? 1 : Math.min(read('churnLimit') / churn, 1),
        action: '在會員超過回購週期 1.5 倍前寄出限期優惠，並追蹤流失原因。',
        impact: `每降 1 個百分點，每月少流失 ${formatNumber(Math.round(members * 0.01))} 人，約保住 ${formatMoney(members * 0.01 * ltv)} 的 LTV。`,
      },
      {
        name: '回購率',
        value: formatPercent(repeat),
        line: `≥ ${formatPercent(read('repeatTarget'))}`,
        score: Math.min(repeat / read('repeatTarget'), 1),
        action: '首購後依回購週期提醒第二次購買，第二單給小額優惠。',
        impact: `達到警戒線約多 ${formatNumber(Math.max(0, Math.round(members * (read('repeatTarget') - repeat))))} 位回購會員。`,
      },
      {
        name: 'LTV:CAC',
        value: Number.isFinite(ratio) ? formatTimes(ratio) : '—',
        line: `≥ ${formatTimes(ratioTarget)}`,
        score: Math.min(ratio / ratioTarget, 1),
        action: '停掉取得成本最高的廣告，把預算移到既有會員經營。',
        impact: `CAC 降到 ${formatMoney(ltv / ratioTarget)} 就能達到警戒線。`,
      },
    ];
    const light = (s: number) => (s >= 1 ? '綠燈' : s >= 0.8 ? '黃燈' : '紅燈');
    const score = Math.round(kpis.reduce((t, k) => t + k.score * 25, 0));
    const grade = score >= 80 ? '健康' : score >= 60 ? '需要注意' : '需要立即處理';
    const weak = kpis.filter((k) => k.score < 1).sort((a, b) => a.score - b.score);
    const strong = kpis.filter((k) => k.score >= 1).map((k) => k.name);
    const issue = readText(values, 'issue');
    const notes = [
      strong.length ? `達標：${strong.join('、')}。` : '四項指標都沒有達到警戒線。',
      ...weak.slice(0, 3).map((k, i) => `行動 ${i + 1}（${k.name}）：${k.action}${k.impact}`),
    ];
    if (churn > 0)
      notes.push(
        `以月流失率 ${formatPercent(churn)} 推算，會員平均留存約 ${formatNumber(1 / churn)} 個月。`,
      );
    if (issue) notes.push(`你提到的問題：${issue}`);
    return {
      metrics: [
        {
          label: '健康度分數',
          value: `${score} 分`,
          tone: score >= 80 ? 'good' : score >= 60 ? 'warn' : 'bad',
          note: grade,
        },
        { label: '綠燈', value: `${kpis.filter((k) => k.score >= 1).length} 項` },
        { label: '黃燈', value: `${kpis.filter((k) => k.score < 1 && k.score >= 0.8).length} 項` },
        { label: '紅燈', value: `${kpis.filter((k) => k.score < 0.8).length} 項` },
      ],
      tables: [
        {
          caption: 'KPI 燈號',
          headers: ['指標', '數值', '警戒線', '燈號', '得分'],
          rows: kpis.map((k) => [
            k.name,
            k.value,
            k.line,
            light(k.score),
            `${formatNumber(k.score * 25)} / 25`,
          ]),
        },
      ],
      notes,
    };
  },
  limits: [
    '四項指標各占 25 分，得分 = 25 × min(實際 ÷ 警戒線, 1)；月流失率反過來用 警戒線 ÷ 實際。',
    '總分 80 分以上為健康，60～79 分需要注意，其餘需要立即處理。這是本工具的計分方式，不是業界標準。',
    '燈號：達到警戒線為綠燈，達到 80% 為黃燈，其餘為紅燈。',
    '平均留存月數 = 1 ÷ 月流失率，假設每月流失率固定。',
  ],
};

const scoreFields = [
  { key: 'aov', label: '平均客單價', kind: 'money', default: '1200', unit: '元', min: 1 },
  {
    key: 'perYear',
    label: '每年購買次數',
    kind: 'number',
    default: '3',
    unit: '次',
    min: 0.1,
    max: 365,
    step: 0.5,
  },
  { key: 'margin', label: '毛利率', kind: 'percent', default: '40', unit: '%', min: 0, max: 100 },
  {
    key: 'churn',
    label: '年流失率',
    kind: 'percent',
    default: '30',
    unit: '%',
    min: 1,
    max: 100,
    hint: '用來推算平均往來年數 = 1 ÷ 年流失率。',
  },
  {
    key: 'cycle',
    label: '平均回購週期',
    kind: 'integer',
    default: '60',
    unit: '天',
    min: 1,
    max: 730,
  },
  {
    key: 'threshold',
    label: '高價值 CLV 門檻',
    kind: 'money',
    default: '5000',
    unit: '元',
    min: 0,
  },
  { key: 'firstCol', label: '首購日所在欄', kind: 'text', default: 'B' },
  { key: 'lastCol', label: '最後購買日所在欄', kind: 'text', default: 'C' },
  { key: 'countCol', label: '訂單數所在欄', kind: 'text', default: 'D' },
  { key: 'totalCol', label: '累計消費所在欄', kind: 'text', default: 'E' },
] as const satisfies readonly FieldSpec[];

const columnLetter = (raw: string, label: string) => {
  const letter = raw.trim().toUpperCase();
  if (!/^[A-Z]{1,3}$/.test(letter)) throw new InputError(`「${label}」要填欄位字母，例如 B。`);
  return letter;
};

const nextColumn = (letter: string, offset: number) => {
  let n = offset;
  let place = 1;
  for (let i = letter.length - 1; i >= 0; i--, place *= 26)
    n += (letter.charCodeAt(i) - 64) * place;
  let out = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
};

export const customerScoreFormulas: ToolSpec = {
  id: 'customer-score-formulas',
  fields: scoreFields,
  compute(values) {
    const aov = readNumber(values, scoreFields, 'aov');
    const perYear = readNumber(values, scoreFields, 'perYear');
    const margin = readNumber(values, scoreFields, 'margin');
    const churn = readNumber(values, scoreFields, 'churn');
    const cycle = readNumber(values, scoreFields, 'cycle');
    const threshold = readNumber(values, scoreFields, 'threshold');
    const b = columnLetter(readText(values, 'firstCol'), '首購日所在欄');
    const c = columnLetter(readText(values, 'lastCol'), '最後購買日所在欄');
    const d = columnLetter(readText(values, 'countCol'), '訂單數所在欄');
    const e = columnLetter(readText(values, 'totalCol'), '累計消費所在欄');
    if (new Set([b, c, d, e]).size < 4) throw new InputError('四個欄位字母不能重複。');
    const lastInput = [b, c, d, e]
      .sort((x, y) => x.length - y.length || x.localeCompare(y))
      .at(-1)!;
    const clvCol = nextColumn(lastInput, 1);
    const riskCol = nextColumn(lastInput, 2);
    const years = 1 / churn;
    const clv = aov * perYear * margin * years;
    const marginText = String(Math.round(margin * 10000) / 10000);
    const yearsText = String(Math.round(years * 100) / 100);
    const segmentFormula = `=IF(${riskCol}2>=100,"已流失",IF(${clvCol}2>=${threshold},IF(${riskCol}2<50,"高價值活躍","高價值將流失"),IF(${riskCol}2<50,"一般活躍","一般將流失")))`;
    const formulas = [
      ['平均客單', `=IFERROR(${e}2/${d}2,0)`, formatMoney(aov)],
      ['年購買次數', `=IFERROR(${d}2/MAX((TODAY()-${b}2)/365,0.25),0)`, formatNumber(perYear)],
      [
        `CLV（放在 ${clvCol} 欄）`,
        `=IFERROR(${e}2/${d}2,0)*IFERROR(${d}2/MAX((TODAY()-${b}2)/365,0.25),0)*${marginText}*${yearsText}`,
        formatMoney(clv),
      ],
      [
        `流失風險（放在 ${riskCol} 欄）`,
        `=MIN(100,ROUND((TODAY()-${c}2)/${cycle}/3*100,0))`,
        `上次購買後第 ${cycle} 天為 33`,
      ],
      [
        '下次下單日',
        `=IF(${d}2>1,${c}2+(${c}2-${b}2)/(${d}2-1),${c}2+${cycle})`,
        `上次購買後第 ${cycle} 天`,
      ],
      [
        '距下次下單天數',
        `=IF(${d}2>1,${c}2+(${c}2-${b}2)/(${d}2-1),${c}2+${cycle})-TODAY()`,
        '負數代表已經超過',
      ],
      ['客群', segmentFormula, clv >= threshold ? '高價值' : '一般'],
    ];
    const playbook = [
      [
        '高價值活躍',
        `CLV ≥ ${formatMoney(threshold)}，風險 < 50`,
        '新品搶先通知、專屬客服，不用折扣。',
        '回購率、客單價',
      ],
      [
        '高價值將流失',
        `CLV ≥ ${formatMoney(threshold)}，風險 50～99`,
        '一對一聯繫或寄回購禮，詢問不再購買的原因。',
        '挽回率',
      ],
      [
        '一般活躍',
        `CLV < ${formatMoney(threshold)}，風險 < 50`,
        '推薦組合或加價購，提高客單價。',
        '客單價、加購率',
      ],
      [
        '一般將流失',
        `CLV < ${formatMoney(threshold)}，風險 50～99`,
        '寄送限期優惠，提醒點數到期。',
        '優惠使用率',
      ],
      ['已流失', '風險 = 100', '只在大型檔期接觸，控制溝通成本。', '喚回率'],
    ];
    return {
      metrics: [
        { label: '範例 CLV', value: formatMoney(clv), note: '客單 × 年次數 × 毛利率 × 往來年數' },
        { label: '平均往來年數', value: `${formatNumber(years)} 年` },
        { label: '流失風險達 100', value: `上次購買後 ${formatNumber(cycle * 3)} 天` },
        { label: '範例客群', value: clv >= threshold ? '高價值' : '一般' },
      ],
      tables: [
        {
          caption: `試算表公式（第 2 列，往下複製）`,
          headers: ['欄位', '公式', '用你的數字試算'],
          rows: formulas,
        },
        { caption: '五群行動劇本', headers: ['客群', '條件', '做法', '觀察指標'], rows: playbook },
      ],
      notes: [
        `公式假設資料從第 2 列開始，${b}、${c} 欄是日期格式。CLV 和流失風險要放在 ${clvCol}、${riskCol} 欄，客群公式才會讀到。`,
        '建議每週重算一次。先挑一小群照劇本做、一小群不做，一個月後比較兩群的回購率。',
      ],
    };
  },
  limits: [
    'CLV = 平均客單 × 年購買次數 × 毛利率 × 平均往來年數；平均往來年數 = 1 ÷ 年流失率。公式裡的年購買次數用每位顧客自己的紀錄，往來時間最少算 0.25 年。',
    '流失風險 = 距離上次購買天數 ÷ (回購週期 × 3) × 100，上限 100。',
    '下次下單日：買過兩次以上用自己的平均間隔，其餘用你填的平均回購週期。',
    'Excel 和 Google 試算表都支援這些函式。',
  ],
};
